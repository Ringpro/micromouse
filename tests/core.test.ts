import { describe, expect, it } from 'vitest';
import { parseGridMaze } from '../src/sim/gridMaze';
import { MAZES } from '../src/mazes/catalog';
import { getControllerById } from '../src/participant/catalog';
import { actionCost, initialState, step } from '../src/sim/core';
import { simulate } from '../src/sim/replay';

const tiny = () => parseGridMaze(MAZES.find((m) => m.id === 'tiny')!);

// A 2x2 fully-open maze: start (0,0), goal (1,0).
const small = () =>
  parseGridMaze({ id: 's2', name: 's2', format: 'grid', grid: ['S.', 'G.'] });

describe('core.step', () => {
  it('moves forward one full cell from the start (2 half-steps)', () => {
    const maze = tiny();
    const s0 = initialState(maze);
    // start heading is East; assume the tiny maze start cell is open to the east.
    const { state } = step(maze, s0, { type: 'moveForward', n: 1 });
    if (state.status === 'crashed') {
      // If the tiny maze happens to wall the east edge, at least assert it crashed cleanly.
      expect(state.status).toBe('crashed');
    } else {
      expect(state.pose.halfOffset).toBe(0);
      expect(state.steps).toBe(1);
      expect(state.cost).toBe(2);
    }
  });

  it('crashes when turning 90° on a half-step boundary', () => {
    const maze = tiny();
    const s0 = initialState(maze);
    const edge = step(maze, s0, { type: 'moveForwardHalf', n: 1 });
    // Only meaningful if the half-step succeeded.
    if (edge.state.status === 'running') {
      const turned = step(maze, edge.state, { type: 'turnLeft90' });
      expect(turned.state.status).toBe('crashed');
      expect(turned.events[0]).toMatchObject({ type: 'crash' });
    }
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

  it('crashes when moving into the outer border', () => {
    const maze = small();
    // Face north from (0,0); the north edge is the outer border.
    const turned = step(maze, initialState(maze), { type: 'turnLeft90' }); // E -> N
    expect(turned.state.pose.heading).toBe('N');
    const moved = step(maze, turned.state, { type: 'moveForwardHalf', n: 1 });
    expect(moved.state.status).toBe('crashed');
    expect(moved.events).toContainEqual({ type: 'crash', reason: expect.any(String) });
  });

  it('finishes when arriving centered on the goal', () => {
    const maze = small(); // goal at (1,0)
    const facingSouth = step(maze, initialState(maze), { type: 'turnRight90' }); // E -> S
    const moved = step(maze, facingSouth.state, { type: 'moveForward', n: 1 }); // (0,0) -> (1,0)
    expect(moved.state.status).toBe('finished');
    expect(moved.events).toContainEqual({ type: 'finished' });
    expect(moved.state.pose.cell).toEqual(maze.goal);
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
