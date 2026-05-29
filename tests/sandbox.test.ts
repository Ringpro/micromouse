import { describe, expect, it } from 'vitest';
import { createMouseApi } from '../src/sim/mouseApi';
import { parseGridMaze } from '../src/sim/gridMaze';

/**
 * Fairness contract: a controller only ever receives the `Mouse` API. It must
 * not be able to read ground truth (the wall map or the goal coordinates)
 * through it. This locks that boundary so a refactor can't accidentally leak
 * the answer key into the sandbox.
 */
describe('sandbox boundary', () => {
  const maze = parseGridMaze({
    id: 'b',
    name: 'b',
    format: 'grid',
    grid: ['S.', '.G'],
  });
  const mouse = createMouseApi(() => ({
    maze,
    pose: { cell: { ...maze.start }, heading: 'E', halfOffset: 0 },
  }));

  it('exposes only the documented Mouse surface', () => {
    const keys = Object.keys(mouse).sort();
    expect(keys).toEqual(
      [
        'distBack',
        'distFront',
        'distLeft',
        'distRight',
        'goalState',
        'mazeHeight',
        'mazeWidth',
        'moveForward',
        'moveForwardHalf',
        'turnLeft',
        'turnLeft45',
        'turnRight',
        'turnRight45',
        'wallBack',
        'wallFront',
        'wallLeft',
        'wallRight',
      ].sort()
    );
  });

  it('does not expose the wall map, goal, or maze object', () => {
    const m = mouse as unknown as Record<string, unknown>;
    expect(m.walls).toBeUndefined();
    expect(m.goal).toBeUndefined();
    expect(m.maze).toBeUndefined();
    expect(m.start).toBeUndefined();
  });

  it('goalState reveals only here / not-here, never coordinates', () => {
    expect(mouse.goalState()).toBe('not-here');
    const onGoal = createMouseApi(() => ({
      maze,
      pose: { cell: { ...maze.goal }, heading: 'E', halfOffset: 0 },
    }));
    expect(onGoal.goalState()).toBe('here');
  });
});
