import type { GridMaze, Heading, MouseAction, MousePose } from './gridTypes';
import {
  headingLeft,
  headingRight,
  headingLeft45,
  headingRight45,
  headingToDelta,
  wallAt,
} from './gridMaze';

/**
 * Pure, deterministic simulation core.
 *
 * This module contains NO browser dependencies (no `window`, `Worker`,
 * `requestAnimationFrame`, DOM). Given a maze, a state, and an action it
 * produces the next state deterministically. The same maze + the same sequence
 * of actions always yields the same result, on any machine.
 *
 * The animation/timing and the Worker sandbox live in other modules; keep them
 * out of here (see docs/ARCHITECTURE.md — the "pure-core seam").
 */

export type RunStatus = 'running' | 'finished' | 'crashed' | 'max-steps' | 'stalled';

export type SimState = {
  pose: MousePose;
  status: RunStatus;
  /** Number of actions applied. */
  steps: number;
  /** Deterministic cost metric (lower is better). See {@link actionCost}. */
  cost: number;
};

export type SimEvent = { type: 'crash'; reason: string } | { type: 'finished' };

export type StepResult = { state: SimState; events: SimEvent[] };

/** The mouse starts facing North (classic Micromouse convention). */
export const START_HEADING: Heading = 'N';

export function initialState(maze: GridMaze): SimState {
  return {
    pose: { cell: { ...maze.start }, heading: START_HEADING, halfOffset: 0 },
    status: 'running',
    steps: 0,
    cost: 0,
  };
}

/** True when the mouse is centred on any cell of the goal region. */
export function isAtGoal(maze: GridMaze, pose: MousePose): boolean {
  if (pose.halfOffset !== 0) return false;
  return maze.goals.some((g) => g.r === pose.cell.r && g.c === pose.cell.c);
}

function isDiagonal(h: Heading): boolean {
  return h === 'NE' || h === 'SE' || h === 'SW' || h === 'NW';
}

/**
 * Whether a single half-step forward is currently legal (no wall, in bounds,
 * and respecting the diagonal/edge rules of the "Option B" model).
 */
export function canMoveHalfForward(maze: GridMaze, pose: MousePose): boolean {
  const { dr, dc } = headingToDelta(pose.heading);
  const diag = isDiagonal(pose.heading);

  // Diagonal motion is only allowed while on an edge (halfOffset === 1).
  if (diag && pose.halfOffset === 0) return false;

  if (pose.halfOffset === 0) {
    // center -> edge
    return !wallAt(maze, pose.cell, pose.heading);
  }

  // edge -> next cell center
  const nextCell = { r: pose.cell.r + dr, c: pose.cell.c + dc };
  if (nextCell.r < 0 || nextCell.c < 0 || nextCell.r >= maze.height || nextCell.c >= maze.width) {
    return false;
  }

  // Diagonal: be conservative about corner cutting — both component cardinal
  // edges of the current cell must be open.
  if (diag) {
    const w = maze.walls[pose.cell.r]![pose.cell.c]!;
    if (pose.heading === 'NE') return !w.N && !w.E;
    if (pose.heading === 'SE') return !w.S && !w.E;
    if (pose.heading === 'SW') return !w.S && !w.W;
    return !w.N && !w.W; // NW
  }

  return true;
}

/**
 * Deterministic cost of an action (lower is better). This replaces the old
 * wall-clock scoring so results are comparable across machines and frame rates.
 *
 * - movement: 1 per half-step travelled
 * - any turn (45° or 90°): 1
 *
 * This is intentionally simple and may evolve (e.g. weighting turns) — it is a
 * pure function so any change is deterministic and testable.
 */
export function actionCost(a: MouseAction): number {
  switch (a.type) {
    case 'moveForward':
      return a.n * 2;
    case 'moveForwardHalf':
      return a.n;
    case 'turnLeft90':
    case 'turnRight90':
    case 'turnLeft45':
    case 'turnRight45':
      return 1;
  }
}

/**
 * Apply one action to the state. Pure: returns a NEW state plus any events.
 * If the action is illegal, the returned state has `status: 'crashed'` and a
 * crash event explaining why (partial movement up to the blocking wall is kept,
 * matching the original simulator behavior).
 */
export function step(maze: GridMaze, state: SimState, action: MouseAction): StepResult {
  if (state.status !== 'running') return { state, events: [] };

  let pose = state.pose;

  const crash = (reason: string): StepResult => ({
    state: { ...state, pose, status: 'crashed' },
    events: [{ type: 'crash', reason }],
  });

  // Returns a crash StepResult if blocked, otherwise null (and advances `pose`).
  const moveHalves = (n: number): StepResult | null => {
    for (let i = 0; i < n; i++) {
      if (!canMoveHalfForward(maze, pose)) {
        return crash('move blocked by wall');
      }
      if (pose.halfOffset === 0) {
        pose = { ...pose, halfOffset: 1 };
      } else {
        const { dr, dc } = headingToDelta(pose.heading);
        pose = { ...pose, cell: { r: pose.cell.r + dr, c: pose.cell.c + dc }, halfOffset: 0 };
      }
    }
    return null;
  };

  switch (action.type) {
    case 'turnLeft90':
    case 'turnRight90': {
      if (pose.halfOffset !== 0) return crash('cannot turn 90° while on a half-step boundary');
      pose = {
        ...pose,
        heading: action.type === 'turnLeft90' ? headingLeft(pose.heading) : headingRight(pose.heading),
      };
      break;
    }
    case 'turnLeft45':
    case 'turnRight45': {
      pose = {
        ...pose,
        heading:
          action.type === 'turnLeft45' ? headingLeft45(pose.heading) : headingRight45(pose.heading),
      };
      break;
    }
    case 'moveForward': {
      if (action.n < 1) return crash('moveForward: n < 1');
      const blocked = moveHalves(action.n * 2);
      if (blocked) return blocked;
      break;
    }
    case 'moveForwardHalf': {
      if (action.n < 1) return crash('moveForwardHalf: n < 1');
      const blocked = moveHalves(action.n);
      if (blocked) return blocked;
      break;
    }
  }

  const events: SimEvent[] = [];
  let status: RunStatus = 'running';
  if (isAtGoal(maze, pose)) {
    status = 'finished';
    events.push({ type: 'finished' });
  }

  return {
    state: {
      pose,
      status,
      steps: state.steps + 1,
      cost: state.cost + actionCost(action),
    },
    events,
  };
}
