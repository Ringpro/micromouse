import type { MazeDef, SimSnapshot } from './types';
import type { GridMaze, MouseAction, MousePose } from './gridTypes';
import { MAZES } from '../mazes/catalog';
import {
  parseGridMaze,
  headingLeft,
  headingRight,
  headingLeft45,
  headingRight45,
  headingToDelta,
  wallAt,
} from './gridMaze';
import { CONTROLLERS } from '../participant/catalog';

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
   * Discrete grid-step simulator.
   *
   * Movement model (Option B):
   * - `halfOffset=0` means centered in a cell.
   * - `halfOffset=1` means you're on the *edge* between current cell and the next cell in your heading.
   * - `moveForwardHalf()` toggles center<->edge (or edge<->center) for cardinal headings.
   * - `moveForward()` advances by 2 half-steps; from an edge it moves to the next edge.
   * - 45° turns are only allowed from an edge (halfOffset=1).
   * - Diagonal movement is only possible from an edge, using a diagonal heading.
   */
export function createSimulator(opts: { mazeId: string; onEvent: (e: string) => void }): SimulatorPublicApi {
  const defsById = new Map<string, MazeDef>(MAZES.map((m) => [m.id, m]));

  let speed = 1;
  let tick = 0;
  let status: SimSnapshot['status'] = 'idle';

  let grid: GridMaze = parseGridMaze(defsById.get(opts.mazeId) ?? MAZES[0]!);
  let pose: MousePose = { cell: { ...grid.start }, heading: 'E', halfOffset: 0 };

  let score = 0;
  let controllerId = 'my';

  // Worker sandbox (runs controller logic off the main thread)
  const worker = new Worker(new URL('../worker/controllerWorker.ts', import.meta.url), { type: 'module' });
  let pending: ((action: MouseAction | null) => void) | null = null;
  let pendingId: number | null = null;
  let nextRequestId = 1;

  type WorkerInbound =
    | { type: 'action'; requestId?: number; action?: MouseAction | null }
    | { type: 'error'; message: string }
    | { type: 'ready' | 'pong' };

  worker.onmessage = (ev: MessageEvent<WorkerInbound>) => {
    if (ev.data?.type === 'action' && pending) {
      if (pendingId != null && ev.data.requestId != null && ev.data.requestId !== pendingId) return;
      const resolve = pending;
      pending = null;
      pendingId = null;
      resolve((ev.data.action ?? null) as MouseAction | null);
      return;
    }

    if (ev.data?.type === 'error') {
      opts.onEvent(`[controller] ERROR: ${ev.data.message}`);
      // unblock any awaits with "no action"
      if (pending) {
        const resolve = pending;
        pending = null;
        pendingId = null;
        resolve(null);
      }
    }
  };

  worker.postMessage({ type: 'init' });
  worker.postMessage({ type: 'setController', controllerId });

  // Current executing action (for animation)
  let action: SimSnapshot['action'] = null;

  function requestNextAction(): Promise<MouseAction | null> {
    // Only one in-flight call at a time.
    if (pending) return Promise.resolve(null);

    const requestId = nextRequestId++;

    return new Promise<MouseAction | null>((resolve) => {
      pending = resolve;
      pendingId = requestId;

      worker.postMessage({
        type: 'step',
        requestId,
        input: { tick },
        maze: grid,
        pose,
      });

      // Timeout so a broken controller can't deadlock the sim.
      setTimeout(() => {
        if (!pending || pendingId !== requestId) return;
        pending = null;
        pendingId = null;
        opts.onEvent('[controller] step() timed out; skipping action');
        resolve(null);
      }, 50);
    });
  }

  let rafId: number | null = null;
  let lastT: number | null = null;

  function getSnapshot(): SimSnapshot {
    return {
      tick,
      status,
      maze: grid,
      mouse: {
        cell: { ...pose.cell },
        heading: pose.heading,
        halfOffset: pose.halfOffset,
      },
      action,
      score,
    };
  }

  function isAtGoal(): boolean {
    return pose.cell.r === grid.goal.r && pose.cell.c === grid.goal.c && pose.halfOffset === 0;
  }

  function crash(reason: string) {
    status = 'crashed';
    opts.onEvent(`[sim] CRASH: ${reason}`);
  }

  function canMoveHalfForward(): boolean {
    const { dr, dc } = headingToDelta(pose.heading);

    const isDiagonal = pose.heading === 'NE' || pose.heading === 'SE' || pose.heading === 'SW' || pose.heading === 'NW';

    // Diagonal moves are only allowed while on an edge.
    if (isDiagonal && pose.halfOffset === 0) return false;

    if (pose.halfOffset === 0) {
      // center -> edge
      return !wallAt(grid, pose.cell, pose.heading);
    }

    // edge -> next center
    const nextCell = { r: pose.cell.r + dr, c: pose.cell.c + dc };
    if (nextCell.r < 0 || nextCell.c < 0 || nextCell.r >= grid.height || nextCell.c >= grid.width) return false;

    // Diagonal: be conservative about corner cutting.
    // From an edge, moving diagonally enters the diagonal cell center. Require: both intervening cardinal edges are open.
    if (isDiagonal) {
      const w = grid.walls[pose.cell.r]![pose.cell.c]!;
      if (pose.heading === 'NE') return !w.N && !w.E;
      if (pose.heading === 'SE') return !w.S && !w.E;
      if (pose.heading === 'SW') return !w.S && !w.W;
      return !w.N && !w.W; // NW
    }

    // Crossing was already checked when entering edge; but we also ensure destination cell exists.
    return true;
  }

  function applyMoveForwardHalf(n: number) {
    for (let i = 0; i < n; i++) {
      if (!canMoveHalfForward()) {
        crash('moveForwardHalf blocked by wall');
        return;
      }
      if (pose.halfOffset === 0) {
        pose = { ...pose, halfOffset: 1 };
      } else {
        const { dr, dc } = headingToDelta(pose.heading);
        pose = { ...pose, cell: { r: pose.cell.r + dr, c: pose.cell.c + dc }, halfOffset: 0 };
      }
    }
  }

  function applyTurn(turn: 'left' | 'right') {
    if (pose.halfOffset !== 0) {
      crash('cannot turn while on half-step boundary');
      return;
    }
    pose = {
      ...pose,
      heading: turn === 'left' ? headingLeft(pose.heading) : headingRight(pose.heading),
    };
  }

  function applyTurn45(turn: 'left' | 'right') {
    pose = {
      ...pose,
      heading: turn === 'left' ? headingLeft45(pose.heading) : headingRight45(pose.heading),
    };
  }

  function beginAction(a: MouseAction) {
    // Duration purely for animation feel.
    const base =
      a.type === 'turnLeft90' || a.type === 'turnRight90'
        ? 0.18
        : a.type === 'turnLeft45' || a.type === 'turnRight45'
          ? 0.12
        : a.type === 'moveForward'
          ? 0.22 * a.n * 2
          : 0.22 * a.n;

    action = { action: a, remaining: base };
  }

  function finishAction(a: MouseAction) {
    if (status !== 'running') return;

    if (a.type === 'turnLeft90') {
      applyTurn('left');
    } else if (a.type === 'turnRight90') {
      applyTurn('right');
    } else if (a.type === 'turnLeft45') {
      applyTurn45('left');
    } else if (a.type === 'turnRight45') {
      applyTurn45('right');
    } else if (a.type === 'moveForward') {
      if (a.n < 1) {
        crash('moveForward: n < 1');
        return;
      }
      applyMoveForwardHalf(a.n * 2);
    } else if (a.type === 'moveForwardHalf') {
      if (a.n < 1) {
        crash('moveForwardHalf: n < 1');
        return;
      }
      applyMoveForwardHalf(a.n);
    }

    if (isAtGoal()) {
      status = 'finished';
      opts.onEvent(`[sim] FINISHED in ${tick} ticks, score=${score.toFixed(0)}`);
    }
  }

  async function simStep(dt: number) {
    if (status !== 'running') return;
    tick++;
    score += dt * 100;

    // Count down current action
    if (action) {
      action = { ...action, remaining: Math.max(0, action.remaining - dt) };
      if (action.remaining <= 0) {
        const finished = action.action;
        action = null;
        finishAction(finished);
      }
      return;
    }

    // Request next action
    const next = await requestNextAction();
    if (!next) return;
    beginAction(next);
  }

  function loop(t: number) {
    if (lastT == null) lastT = t;
    const rawDt = (t - lastT) / 1000;
    lastT = t;
    const dt = Math.min(0.05, rawDt) * speed;

    void (async () => {
      // single step per frame; discrete actions already provide pacing
      await simStep(dt);
      if (status === 'running') rafId = requestAnimationFrame(loop);
    })();
  }

  function start() {
    if (status === 'running') return;
    if (status === 'finished' || status === 'crashed') reset();
    status = 'running';
    opts.onEvent('[sim] START');
    lastT = null;
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    if (status !== 'running') return;
    status = 'stopped';
    opts.onEvent('[sim] STOP');
    if (rafId != null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function reset() {
    opts.onEvent('[sim] RESET');
    tick = 0;
    score = 0;
    status = 'idle';
    action = null;
    pose = { cell: { ...grid.start }, heading: 'E', halfOffset: 0 };
  }

  function setSpeed(mult: number) {
    speed = Math.max(0.25, Math.min(4, mult));
  }

  function setMaze(mazeId: string) {
    const def = defsById.get(mazeId);
    if (!def) return;
    grid = parseGridMaze(def);
    reset();
  }

  function getMazeCatalog() {
    return MAZES.map((m) => ({ id: m.id, name: m.name }));
  }

  function getControllerCatalog() {
    return CONTROLLERS.map((c) => ({ id: c.id, name: c.name }));
  }

  function setController(id: string) {
    controllerId = id;
    opts.onEvent(`[controller] selected=${id}`);
    worker.postMessage({ type: 'setController', controllerId: id });
    // reset controller state
    worker.postMessage({ type: 'init' });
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
    getSnapshot: getSnapshot,
  };
}
