import { describe, expect, it } from 'vitest';
import { parseGridMaze } from '../src/sim/gridMaze';
import { getControllerById } from '../src/participant/catalog';
import { simulate } from '../src/sim/replay';

describe('right-hand baseline (via the real core)', () => {
  it('solves a simply-connected maze (works from any start heading)', () => {
    // A loop-free maze: the right-hand rule is guaranteed to reach the goal
    // regardless of the (North) start heading.
    const maze = parseGridMaze({
      id: 'tree',
      name: 'tree',
      format: 'grid',
      grid: ['#####', '#S..#', '#.#.#', '#.#G#', '#####'],
    });

    const replay = simulate(maze, getControllerById('right-hand'), { maxSteps: 2000 });

    expect(replay.result).toBe('finished');
    const last = replay.frames[replay.frames.length - 1]!;
    expect(maze.goals).toContainEqual(last.poseAfter.cell);
    expect(last.poseAfter.halfOffset).toBe(0);
  });
});
