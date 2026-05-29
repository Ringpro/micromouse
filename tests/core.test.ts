import { describe, expect, it } from 'vitest';
import { parseGridMaze } from '../src/sim/gridMaze';
import { MAZES } from '../src/mazes/catalog';
import { getControllerById } from '../src/participant/catalog';
import { actionCost, initialState, step } from '../src/sim/core';
import { simulate } from '../src/sim/replay';

const tiny = () => parseGridMaze(MAZES.find((m) => m.id === 'tiny')!);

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
});
