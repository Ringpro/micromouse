import { describe, expect, it } from 'vitest';
import { parseGridMaze } from '../src/sim/gridMaze';
import { step, type SimState } from '../src/sim/core';
import type { Heading } from '../src/sim/gridTypes';

// A 5x5 fully-open maze: every interior edge is open, only the outer border is
// walled. Cell (2,2) therefore has all four neighbours reachable.
const openMaze = () =>
  parseGridMaze({
    id: 'open5',
    name: 'open5',
    format: 'grid',
    grid: ['S....', '.....', '.....', '.....', '....G'],
  });

function state(cell: { r: number; c: number }, heading: Heading, halfOffset: 0 | 1): SimState {
  return { pose: { cell, heading, halfOffset }, status: 'running', steps: 0, cost: 0 };
}

describe('Option B diagonal rules (real core)', () => {
  it('blocks diagonal movement from a cell center', () => {
    const maze = openMaze();
    const s = state({ r: 2, c: 2 }, 'NE', 0);
    const { state: next } = step(maze, s, { type: 'moveForwardHalf', n: 1 });
    expect(next.status).toBe('crashed');
  });

  it('allows a 45° turn from a cell center without crashing', () => {
    const maze = openMaze();
    const s = state({ r: 2, c: 2 }, 'N', 0);
    const { state: next } = step(maze, s, { type: 'turnRight45' });
    expect(next.status).toBe('running');
    expect(next.pose.heading).toBe('NE');
  });

  it('allows a diagonal half-step from an edge into the diagonal cell', () => {
    const maze = openMaze();
    // center -> edge (heading E)
    const a = step(maze, state({ r: 2, c: 2 }, 'E', 0), { type: 'moveForwardHalf', n: 1 });
    expect(a.state.status).toBe('running');
    expect(a.state.pose.halfOffset).toBe(1);

    // turn 45° on the edge -> SE
    const b = step(maze, a.state, { type: 'turnRight45' });
    expect(b.state.status).toBe('running');
    expect(b.state.pose.heading).toBe('SE');

    // diagonal half-step -> lands centered on the SE cell
    const c = step(maze, b.state, { type: 'moveForwardHalf', n: 1 });
    expect(c.state.status).toBe('running');
    expect(c.state.pose).toMatchObject({ cell: { r: 3, c: 3 }, halfOffset: 0 });
  });

  it('moves a full cell on a cardinal heading (2 half-steps)', () => {
    const maze = openMaze();
    const { state: next } = step(maze, state({ r: 2, c: 2 }, 'E', 0), { type: 'moveForward', n: 1 });
    expect(next.status).toBe('running');
    expect(next.pose).toMatchObject({ cell: { r: 2, c: 3 }, halfOffset: 0 });
  });
});
