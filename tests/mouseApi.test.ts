import { describe, expect, it } from 'vitest';
import { createMouseApi } from '../src/sim/mouseApi';
import { parseGridMaze } from '../src/sim/gridMaze';
import { MAZES } from '../src/mazes/catalog';

describe('mouse API', () => {
  it("goalState() is 'here' only at goal center", () => {
    const maze = parseGridMaze(MAZES[0]!);

    const mouseAtStart = createMouseApi(() => ({
      maze,
      pose: { cell: { ...maze.start }, heading: 'E', halfOffset: 0 },
    }));
    expect(mouseAtStart.goalState()).toBe('not-here');

    const mouseAtGoalHalf = createMouseApi(() => ({
      maze,
      pose: { cell: { ...maze.goal }, heading: 'E', halfOffset: 1 },
    }));
    expect(mouseAtGoalHalf.goalState()).toBe('not-here');

    const mouseAtGoal = createMouseApi(() => ({
      maze,
      pose: { cell: { ...maze.goal }, heading: 'E', halfOffset: 0 },
    }));
    expect(mouseAtGoal.goalState()).toBe('here');
  });
});
