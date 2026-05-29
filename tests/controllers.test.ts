import { describe, expect, it } from 'vitest';
import { CONTROLLERS, getControllerById } from '../src/participant/catalog';
import { createBaselineSolver } from '../src/participant/baselineSolver';
import { createMouseApi } from '../src/sim/mouseApi';
import { parseGridMaze } from '../src/sim/gridMaze';
import { MAZES } from '../src/mazes/catalog';

describe('controller catalog', () => {
  it('contains default controller', () => {
    expect(CONTROLLERS.some((c) => c.id === 'my')).toBe(true);
  });

  it('falls back when id not found', () => {
    const ctrl = getControllerById('__missing__');
    expect(typeof ctrl.step).toBe('function');
  });
});

describe('baseline solver', () => {
  it('returns a valid MouseAction', () => {
    const solver = createBaselineSolver();
    solver.init?.();

    const maze = parseGridMaze(MAZES[0]!);
    const mouse = createMouseApi(() => ({ maze, pose: { cell: { ...maze.start }, heading: 'E', halfOffset: 0 } }));

    const action = solver.step(mouse);
    expect(action).toBeTruthy();
    expect(['moveForward', 'moveForwardHalf', 'turnLeft90', 'turnRight90']).toContain(action.type);
  });
});
