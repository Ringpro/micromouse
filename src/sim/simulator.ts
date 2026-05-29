import type { MazeDef, SimSnapshot, SimStatus } from './types';
import type { GridMaze, MousePose } from './gridTypes';
import type { Replay } from './replay';
import { MAZES } from '../mazes/catalog';
import { parseGridMaze } from './gridMaze';
import { CONTROLLERS } from '../participant/catalog';
import { actionDurationSeconds } from './timing';

export type SimulatorPublicApi = {
  start: () => void;
  stop: () => void;
  reset: () => void;
  setSpeed: (mult: number) => void;
  setMaze: (mazeId: string) => void;
  setController: (controllerId: string) => void;
  getMazeCatalog: () => Array<{ id: string; name: string }>;
  getControllerCatalog: () => Array<{ id: string; name: string }>;
  getSnapshot: () => SimSnapshot;
};

/**
 * Playback engine.
 *
 * The deterministic run is computed up-front by the Web Worker (which drives the
 * controller against the pure core and returns a {@link Replay}). This module's
 * job is purely PRESENTATION: animate that replay at the chosen speed. Speed
 * affects playback only — never the simulated result.
 *
 * The public API and the {@link SimSnapshot} shape are unchanged from the old
 * frame-by-frame simulator, so the UI and renderer need no changes.
 */
export function createSimulator(opts: { mazeId: string; onEvent: (e: string) => void }): SimulatorPublicApi {
  const RUN_TIMEOUT_MS = 5000;
  const defsById = new Map<string, MazeDef>(MAZES.map((m) => [m.id, m]));

  let grid: GridMaze = parseGridMaze(defsById.get(opts.mazeId) ?? MAZES[0]!);
  let controllerId = 'my';
  let speed = 1;

  // Current computed run, and whether it is stale w.r.t. grid/controller.
  let replay: Replay | null = null;
  let stale = true;

  // Playback cursor.
  let frameIndex = 0;
  let elapsed = 0; // seconds into the current frame's animation
  let playing = false;
  let displayStatus: SimStatus = 'idle';

  // Worker run bookkeeping.
  let worker = makeWorker();
  let pendingRun = false;
  let runSeq = 0;
  let runTimer: ReturnType<typeof setTimeout> | null = null;

  function makeWorker(): Worker {
    const w = new Worker(new URL('../worker/controllerWorker.ts', import.meta.url), { type: 'module' });
    w.onmessage = handleWorkerMessage;
    return w;
  }

  function recreateWorker() {
    try {
      worker.terminate();
    } catch {
      // ignore
    }
    worker = makeWorker();
  }

  function handleWorkerMessage(ev: MessageEvent<unknown>) {
    const data = ev.data as
      | { type: 'replay'; requestId: number; replay: Replay }
      | { type: 'error'; requestId: number; message: string }
      | { type: 'pong' };

    if (!data || typeof data !== 'object') return;

    if (data.type === 'replay') {
      if (!pendingRun || data.requestId !== runSeq) return;
      pendingRun = false;
      clearRunTimer();
      replay = data.replay;
      stale = false;
      frameIndex = 0;
      elapsed = 0;
      playing = true;
      displayStatus = 'running';
      emitReplaySummary(replay);
      ensureRaf();
      return;
    }

    if (data.type === 'error') {
      if (!pendingRun || data.requestId !== runSeq) return;
      pendingRun = false;
      clearRunTimer();
      playing = false;
      displayStatus = 'crashed';
      opts.onEvent(`[controller] ERROR: ${data.message}`);
    }
  }

  function emitReplaySummary(r: Replay) {
    if (r.error) opts.onEvent(`[controller] ERROR: ${r.error}`);
    switch (r.result) {
      case 'finished':
        opts.onEvent(`[sim] FINISHED in ${r.steps} steps, cost=${r.cost}`);
        break;
      case 'crashed': {
        const last = r.frames[r.frames.length - 1];
        const reason = last?.events.find((e) => e.startsWith('CRASH:'));
        opts.onEvent(`[sim] CRASH after ${r.steps} steps${reason ? ` — ${reason.slice('CRASH: '.length)}` : ''}`);
        break;
      }
      case 'max-steps':
        opts.onEvent(`[sim] STOPPED: reached step limit (${r.steps})`);
        break;
      case 'stalled':
        opts.onEvent(`[sim] STOPPED: controller returned no action (${r.steps} steps)`);
        break;
      default:
        break;
    }
  }

  function clearRunTimer() {
    if (runTimer != null) {
      clearTimeout(runTimer);
      runTimer = null;
    }
  }

  function requestRun() {
    pendingRun = true;
    displayStatus = 'running';
    const id = ++runSeq;
    opts.onEvent(`[sim] RUN controller=${controllerId} maze=${grid.id}`);
    worker.postMessage({ type: 'run', requestId: id, maze: grid, controllerId });

    clearRunTimer();
    runTimer = setTimeout(() => {
      if (!pendingRun || id !== runSeq) return;
      pendingRun = false;
      runTimer = null;
      playing = false;
      displayStatus = 'crashed';
      opts.onEvent('[controller] run timed out (possible infinite loop); restarting sandbox');
      recreateWorker();
    }, RUN_TIMEOUT_MS);
  }

  // --- Playback loop -------------------------------------------------------

  let rafId: number | null = null;
  let lastT: number | null = null;

  function loop(t: number) {
    if (lastT == null) lastT = t;
    const dt = Math.min(0.05, (t - lastT) / 1000);
    lastT = t;

    tickPlayback(dt);

    if (playing) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
      lastT = null;
    }
  }

  function ensureRaf() {
    if (rafId == null) {
      lastT = null;
      rafId = requestAnimationFrame(loop);
    }
  }

  function stopRaf() {
    if (rafId != null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastT = null;
  }

  function tickPlayback(dt: number) {
    if (!playing || !replay) return;
    const frames = replay.frames;
    if (frames.length === 0) {
      endPlayback();
      return;
    }

    elapsed += dt * speed;
    let dur = actionDurationSeconds(frames[frameIndex]!.action);
    while (frameIndex < frames.length && elapsed >= dur) {
      elapsed -= dur;
      frameIndex++;
      if (frameIndex < frames.length) dur = actionDurationSeconds(frames[frameIndex]!.action);
    }

    if (frameIndex >= frames.length) endPlayback();
  }

  function endPlayback() {
    playing = false;
    if (replay) {
      displayStatus =
        replay.result === 'finished' ? 'finished' : replay.result === 'crashed' ? 'crashed' : 'stopped';
    }
  }

  // --- Snapshot ------------------------------------------------------------

  function startPose(): MousePose {
    return { cell: { ...grid.start }, heading: 'E', halfOffset: 0 };
  }

  function getSnapshot(): SimSnapshot {
    if (!replay) {
      const pose = startPose();
      return {
        tick: 0,
        status: displayStatus,
        maze: grid,
        mouse: { cell: { ...pose.cell }, heading: pose.heading, halfOffset: pose.halfOffset },
        action: null,
        score: 0,
      };
    }

    const frames = replay.frames;

    if (frameIndex >= frames.length) {
      const last = frames[frames.length - 1];
      const pose = last ? last.poseAfter : startPose();
      return {
        tick: frames.length,
        status: displayStatus,
        maze: grid,
        mouse: { cell: { ...pose.cell }, heading: pose.heading, halfOffset: pose.halfOffset },
        action: null,
        score: replay.cost,
      };
    }

    const f = frames[frameIndex]!;
    const dur = actionDurationSeconds(f.action);
    const remaining = Math.max(0, dur - elapsed);
    return {
      tick: frameIndex,
      status: playing ? 'running' : displayStatus,
      maze: grid,
      mouse: {
        cell: { ...f.poseBefore.cell },
        heading: f.poseBefore.heading,
        halfOffset: f.poseBefore.halfOffset,
      },
      action: { action: f.action, remaining },
      score: f.cost,
    };
  }

  // --- Public controls -----------------------------------------------------

  function start() {
    if (playing) return;
    if (!replay || stale) {
      requestRun();
      return;
    }
    // Replay already computed: resume, or restart if it has finished playing.
    if (frameIndex >= replay.frames.length) {
      frameIndex = 0;
      elapsed = 0;
    }
    playing = true;
    displayStatus = 'running';
    ensureRaf();
  }

  function stop() {
    if (!playing) return;
    playing = false;
    displayStatus = 'stopped';
    stopRaf();
    opts.onEvent('[sim] PAUSE');
  }

  function reset() {
    playing = false;
    stopRaf();
    frameIndex = 0;
    elapsed = 0;
    displayStatus = 'idle';
    opts.onEvent('[sim] RESET');
  }

  function setSpeed(mult: number) {
    speed = Math.max(0.25, Math.min(4, mult));
  }

  function invalidateRun() {
    replay = null;
    stale = true;
    pendingRun = false;
    clearRunTimer();
    playing = false;
    stopRaf();
    frameIndex = 0;
    elapsed = 0;
    displayStatus = 'idle';
  }

  function setMaze(mazeId: string) {
    const def = defsById.get(mazeId);
    if (!def) return;
    grid = parseGridMaze(def);
    invalidateRun();
  }

  function setController(id: string) {
    controllerId = id;
    opts.onEvent(`[controller] selected=${id}`);
    invalidateRun();
  }

  function getMazeCatalog() {
    return MAZES.map((m) => ({ id: m.id, name: m.name }));
  }

  function getControllerCatalog() {
    return CONTROLLERS.map((c) => ({ id: c.id, name: c.name }));
  }

  return {
    start,
    stop,
    reset,
    setSpeed,
    setMaze,
    setController,
    getMazeCatalog,
    getControllerCatalog,
    getSnapshot,
  };
}
