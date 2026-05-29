import { describe, expect, it } from 'vitest';
import { parseGridMaze, headingLeft, headingRight, headingToDelta, wallAt } from '../src/sim/gridMaze';
import { MAZES } from '../src/mazes/catalog';
import { createMouseApi } from '../src/sim/mouseApi';
import { getControllerById } from '../src/participant/catalog';
import type { MouseAction, MousePose } from '../src/sim/gridTypes';

function applyAction(maze: ReturnType<typeof parseGridMaze>, pose: MousePose, a: MouseAction): MousePose {
  if (a.type === 'turnLeft90') {
    if (pose.halfOffset !== 0) throw new Error('cannot turn while half-stepped');
    return { ...pose, heading: headingLeft(pose.heading) };
  }
  if (a.type === 'turnRight90') {
    if (pose.halfOffset !== 0) throw new Error('cannot turn while half-stepped');
    return { ...pose, heading: headingRight(pose.heading) };
  }

  const nHalf = a.type === 'moveForward' ? a.n * 2 : a.n;
  let cur = { ...pose };
  for (let i = 0; i < nHalf; i++) {
    const { dr, dc } = headingToDelta(cur.heading);
    if (cur.halfOffset === 0) {
      if (wallAt(maze, cur.cell, cur.heading)) throw new Error('hit wall');
      cur = { ...cur, halfOffset: 1 };
    } else {
      const next = { r: cur.cell.r + dr, c: cur.cell.c + dc };
      if (next.r < 0 || next.c < 0 || next.r >= maze.height || next.c >= maze.width) throw new Error('oob');
      cur = { ...cur, cell: next, halfOffset: 0 };
    }
  }
  return cur;
}

describe('right-hand baseline', () => {
  it('reaches goal on tiny maze', () => {
    const maze = parseGridMaze(MAZES.find((m) => m.id === 'tiny')!);
    const ctrl = getControllerById('right-hand');
    ctrl.init?.();

    let pose: MousePose = { cell: { ...maze.start }, heading: 'E', halfOffset: 0 };

    for (let step = 0; step < 400; step++) {
      const mouse = createMouseApi(() => ({ maze, pose }));
      if (mouse.goalState() === 'here') return;
      const act = ctrl.step(mouse);
      if (!act) continue;
      pose = applyAction(maze, pose, act);
    }

    const mouse = createMouseApi(() => ({ maze, pose }));
    expect(mouse.goalState()).toBe('here');
  });
});
