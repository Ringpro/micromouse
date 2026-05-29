import type { Cell } from './types';
import type { GridMaze, MouseAction, MousePose } from './gridTypes';
import type { MouseController } from '../participant/MyController';
import { createMouseApi } from './mouseApi';
import { initialState, isAtGoal, step, type RunStatus } from './core';

/**
 * Deterministic runner: drives a controller against the pure core to produce a
 * full {@link Replay}. This is a pure, synchronous function — no browser deps —
 * so it can run in a Web Worker, in Node tests, or (later) in a headless server
 * engine, always producing the same result for the same maze + controller.
 */

export type SensorReading = {
  front: number;
  left: number;
  right: number;
  back: number;
  goal: 'here' | 'not-here';
};

export type ReplayFrame = {
  index: number;
  /** Pose before the action (what playback animates from). */
  poseBefore: MousePose;
  /** Pose after the action (what playback animates to). */
  poseAfter: MousePose;
  /** What the controller sensed at `poseBefore`. */
  sensors: SensorReading;
  /** The action taken this frame. */
  action: MouseAction;
  /** Human-readable events emitted by this step (e.g. crash reason). */
  events: string[];
  /** Cumulative deterministic cost after this frame. */
  cost: number;
};

export type ReplayMazeMeta = {
  id: string;
  name: string;
  width: number;
  height: number;
  start: Cell;
  goal: Cell;
  goals: Cell[];
};

export type Replay = {
  maze: ReplayMazeMeta;
  frames: ReplayFrame[];
  result: RunStatus;
  /** Total deterministic cost (lower is better). */
  cost: number;
  /** Total actions applied. */
  steps: number;
  /** Set when the controller threw an exception. */
  error?: string;
};

export type SimulateOptions = {
  /** Max actions before the run is cut off with `result: 'max-steps'`. */
  maxSteps?: number;
  /** Max consecutive no-op (void) returns before `result: 'stalled'`. */
  maxNoOp?: number;
};

function eventToString(e: { type: 'crash'; reason: string } | { type: 'finished' }): string {
  return e.type === 'crash' ? `CRASH: ${e.reason}` : 'FINISHED';
}

export function simulate(
  maze: GridMaze,
  controller: MouseController,
  opts: SimulateOptions = {}
): Replay {
  const maxSteps = opts.maxSteps ?? 50_000;
  const maxNoOp = opts.maxNoOp ?? 1000;

  const meta: ReplayMazeMeta = {
    id: maze.id,
    name: maze.name,
    width: maze.width,
    height: maze.height,
    start: { ...maze.start },
    goal: { ...maze.goal },
    goals: maze.goals.map((g) => ({ ...g })),
  };

  try {
    controller.init?.();
  } catch (e) {
    return {
      maze: meta,
      frames: [],
      result: 'crashed',
      cost: 0,
      steps: 0,
      error: `init() threw: ${e instanceof Error ? e.message : String(e)}`,
    };
  }

  let state = initialState(maze);
  const frames: ReplayFrame[] = [];
  let noop = 0;
  let error: string | undefined;

  // Edge case: controller starts already on the goal.
  if (isAtGoal(maze, state.pose)) {
    state = { ...state, status: 'finished' };
  }

  while (state.status === 'running' && frames.length < maxSteps) {
    const poseBefore = state.pose;
    const mouse = createMouseApi(() => ({ maze, pose: state.pose }));
    const sensors: SensorReading = {
      front: mouse.distFront(),
      left: mouse.distLeft(),
      right: mouse.distRight(),
      back: mouse.distBack(),
      goal: mouse.goalState(),
    };

    let action: MouseAction | null;
    try {
      action = controller.step(mouse) ?? null;
    } catch (e) {
      error = `step() threw: ${e instanceof Error ? e.message : String(e)}`;
      state = { ...state, status: 'crashed' };
      break;
    }

    if (!action) {
      noop++;
      if (noop > maxNoOp) {
        state = { ...state, status: 'stalled' };
        break;
      }
      continue;
    }
    noop = 0;

    const { state: next, events } = step(maze, state, action);
    frames.push({
      index: frames.length,
      poseBefore,
      poseAfter: next.pose,
      sensors,
      action,
      events: events.map(eventToString),
      cost: next.cost,
    });
    state = next;
  }

  if (state.status === 'running') state = { ...state, status: 'max-steps' };

  return {
    maze: meta,
    frames,
    result: state.status,
    cost: state.cost,
    steps: state.steps,
    error,
  };
}
