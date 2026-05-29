import { describe, expect, it } from 'vitest';
import { parseGridMaze } from '../src/sim/gridMaze';
import { MAZES } from '../src/mazes/catalog';
import { getControllerById } from '../src/participant/catalog';
import { simulate } from '../src/sim/replay';

describe('right-hand baseline (via the real core)', () => {
  it('reaches the goal on the tiny maze', () => {
    const maze = parseGridMaze(MAZES.find((m) => m.id === 'tiny')!);
    const ctrl = getControllerById('right-hand');

    const replay = simulate(maze, ctrl, { maxSteps: 2000 });

    expect(replay.result).toBe('finished');
    // Last pose should be centered on the goal cell.
    const last = replay.frames[replay.frames.length - 1]!;
    expect(last.poseAfter.cell).toEqual(maze.goal);
    expect(last.poseAfter.halfOffset).toBe(0);
  });
});
