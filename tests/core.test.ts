import { describe, expect, it } from 'vitest';
import { parseGridMaze } from '../src/sim/gridMaze';
import { MAZES } from '../src/mazes/catalog';
import { getControllerById } from '../src/participant/catalog';
import { actionCost, initialState, isAtGoal, step, type SimState } from '../src/sim/core';
import type { Heading } from '../src/sim/gridTypes';
import { simulate } from '../src/sim/replay';

const tiny = () => parseGridMaze(MAZES.find((m) => m.id === 'tiny')!);

// A 2x2 fully-open maze: start (0,0), goal (1,0).
const small = () =>
  parseGridMaze({ id: 's2', name: 's2', format: 'grid', grid: ['S.', 'G.'] });

// Explicit state with a chosen heading, so these tests don't depend on the
// start-heading convention.
function at(cell: { r: number; c: number }, heading: Heading, halfOffset: 0 | 1 = 0): SimState {
  return { pose: { cell, heading, halfOffset }, status: 'running', steps: 0, cost: 0 };
}

describe('core.step', () => {
  it('starts facing North (Micromouse convention)', () => {
    expect(initialState(small()).pose.heading).toBe('N');
  });

  it('moves forward one full cell on a cardinal heading (2 half-steps)', () => {
    const maze = small();
    const { state } = step(maze, at({ r: 0, c: 0 }, 'E'), { type: 'moveForward', n: 1 });
    expect(state.status).toBe('running');
    expect(state.pose).toMatchObject({ cell: { r: 0, c: 1 }, halfOffset: 0 });
    expect(state.steps).toBe(1);
    expect(state.cost).toBe(2);
  });

  it('crashes when turning 90° on a half-step boundary', () => {
    const maze = small();
    const edge = step(maze, at({ r: 0, c: 0 }, 'E'), { type: 'moveForwardHalf', n: 1 });
    expect(edge.state.pose.halfOffset).toBe(1);
    const turned = step(maze, edge.state, { type: 'turnLeft90' });
    expect(turned.state.status).toBe('crashed');
    expect(turned.events[0]).toMatchObject({ type: 'crash' });
  });

  it('crashes when moving into the outer border', () => {
    const maze = small();
    const moved = step(maze, at({ r: 0, c: 0 }, 'N'), { type: 'moveForwardHalf', n: 1 });
    expect(moved.state.status).toBe('crashed');
    expect(moved.events).toContainEqual({ type: 'crash', reason: expect.any(String) });
  });

  it('finishes when arriving centered on the goal', () => {
    const maze = small(); // goal at (1,0)
    const moved = step(maze, at({ r: 0, c: 0 }, 'S'), { type: 'moveForward', n: 1 }); // (0,0)->(1,0)
    expect(moved.state.status).toBe('finished');
    expect(moved.events).toContainEqual({ type: 'finished' });
    expect(moved.state.pose.cell).toEqual(maze.goal);
  });

  it('is a no-op once the run has ended', () => {
    const maze = tiny();
    const ended = { ...initialState(maze), status: 'crashed' as const };
    const { state, events } = step(maze, ended, { type: 'moveForward', n: 1 });
    expect(state).toBe(ended);
    expect(events).toHaveLength(0);
  });

  it('actionCost is deterministic and movement-based', () => {
    expect(actionCost({ type: 'moveForward', n: 3 })).toBe(6);
    expect(actionCost({ type: 'moveForwardHalf', n: 3 })).toBe(3);
    expect(actionCost({ type: 'turnLeft90' })).toBe(1);
    expect(actionCost({ type: 'turnRight45' })).toBe(1);
  });
});

describe('goal region', () => {
  // A maze whose bottom row is a 2-cell goal region.
  const maze = parseGridMaze({ id: 'gr', name: 'gr', format: 'grid', grid: ['S.', 'GG'] });

  it('parses every G into the goal region', () => {
    expect(maze.goals).toHaveLength(2);
  });

  it('treats any centred goal cell as the goal', () => {
    expect(isAtGoal(maze, { cell: { r: 1, c: 0 }, heading: 'N', halfOffset: 0 })).toBe(true);
    expect(isAtGoal(maze, { cell: { r: 1, c: 1 }, heading: 'N', halfOffset: 0 })).toBe(true);
    expect(isAtGoal(maze, { cell: { r: 0, c: 0 }, heading: 'N', halfOffset: 0 })).toBe(false);
    // Not "at goal" while on a half-step boundary.
    expect(isAtGoal(maze, { cell: { r: 1, c: 0 }, heading: 'N', halfOffset: 1 })).toBe(false);
  });
});

describe('determinism', () => {
  it('produces identical replays for the same maze + controller', () => {
    const maze = tiny();
    const a = simulate(maze, getControllerById('right-hand'), { maxSteps: 2000 });
    const b = simulate(maze, getControllerById('right-hand'), { maxSteps: 2000 });

    expect(a.result).toBe(b.result);
    expect(a.steps).toBe(b.steps);
    expect(a.cost).toBe(b.cost);
    expect(a.frames.length).toBe(b.frames.length);
    expect(JSON.stringify(a.frames)).toBe(JSON.stringify(b.frames));
  });
});

describe('simulate runner guards', () => {
  it('marks a controller that never acts as stalled', () => {
    const noop = { step: () => undefined };
    const replay = simulate(tiny(), noop, { maxNoOp: 10 });
    expect(replay.result).toBe('stalled');
    expect(replay.frames).toHaveLength(0);
  });

  it('captures a controller that throws', () => {
    const thrower = {
      step: () => {
        throw new Error('boom');
      },
    };
    const replay = simulate(tiny(), thrower);
    expect(replay.result).toBe('crashed');
    expect(replay.error).toContain('boom');
  });

  it('cuts a non-terminating controller off at maxSteps', () => {
    const spinner = { step: (m: { turnLeft: () => unknown }) => m.turnLeft() };
    const replay = simulate(tiny(), spinner, { maxSteps: 10 });
    expect(replay.result).toBe('max-steps');
    expect(replay.frames).toHaveLength(10);
    expect(replay.steps).toBe(10);
  });
});
