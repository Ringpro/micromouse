import type { GridMaze, Heading, Mouse, MouseAction, MousePose } from './gridTypes';
import { headingBack, headingLeft, headingRight, headingToDelta, wallAt } from './gridMaze';

export function createMouseApi(getState: () => { maze: GridMaze; pose: MousePose }): Mouse {
  function mazeWidth() {
    return getState().maze.width;
  }

  function mazeHeight() {
    return getState().maze.height;
  }

  function goalState(): 'here' | 'not-here' {
    const { maze, pose } = getState();
    const isHere = pose.halfOffset === 0 && pose.cell.r === maze.goal.r && pose.cell.c === maze.goal.c;
    return isHere ? 'here' : 'not-here';
  }

  function headingForRelative(pose: MousePose, rel: 'front' | 'left' | 'right' | 'back'): Heading {
    let h: Heading = pose.heading;
    if (rel === 'left') h = headingLeft(h);
    if (rel === 'right') h = headingRight(h);
    if (rel === 'back') h = headingBack(h);
    return h;
  }

  function distRelative(rel: 'front' | 'left' | 'right' | 'back'): number {
    const { maze, pose } = getState();
    const h = headingForRelative(pose, rel);

    const isDiagonal = h === 'NE' || h === 'SE' || h === 'SW' || h === 'NW';

    // In Option B, diagonal motion only exists while on an edge.
    // From a center with a diagonal heading (shouldn't happen in normal play), treat as blocked.
    if (isDiagonal && pose.halfOffset === 0) return 0;

    // Distance in half-steps until the next blocked edge/out-of-bounds.
    // 0 means blocked immediately at the edge in that direction.
    let cell = { ...pose.cell };
    let halfOffset: 0 | 1 = pose.halfOffset;
    const { dr, dc } = headingToDelta(h);

    let dist = 0;
    // Hard cap to avoid accidental infinite loops (should never trigger).
    const cap = maze.width * maze.height * 2 + 2;

    for (let i = 0; i < cap; i++) {
      if (halfOffset === 0) {
        // Crossing the edge between current cell and next cell.
        if (wallAt(maze, cell, h)) return dist;
        halfOffset = 1;
        dist += 1;
      } else {
        // Moving from edge to next cell center.
        const next = { r: cell.r + dr, c: cell.c + dc };
        if (next.r < 0 || next.c < 0 || next.r >= maze.height || next.c >= maze.width) return dist;
        cell = next;
        halfOffset = 0;
        dist += 1;
      }
    }
    return dist;
  }

  function wallRelative(rel: 'front' | 'left' | 'right' | 'back', nHalfSteps = 1): boolean {
    const n = Math.max(1, Math.floor(nHalfSteps));
    return distRelative(rel) < n;
  }

  function moveForward(n = 1): MouseAction {
    return { type: 'moveForward', n: Math.max(1, Math.floor(n)) };
  }

  function moveForwardHalf(n = 1): MouseAction {
    return { type: 'moveForwardHalf', n: Math.max(1, Math.floor(n)) };
  }

  function turnRight(): MouseAction {
    return { type: 'turnRight90' };
  }

  function turnLeft(): MouseAction {
    return { type: 'turnLeft90' };
  }

  function turnRight45(): MouseAction {
    return { type: 'turnRight45' };
  }

  function turnLeft45(): MouseAction {
    return { type: 'turnLeft45' };
  }

  return {
    mazeWidth,
    mazeHeight,
    goalState,

    distFront: () => distRelative('front'),
    distRight: () => distRelative('right'),
    distLeft: () => distRelative('left'),
    distBack: () => distRelative('back'),

    wallFront: (n?: number) => wallRelative('front', n ?? 1),
    wallRight: (n?: number) => wallRelative('right', n ?? 1),
    wallLeft: (n?: number) => wallRelative('left', n ?? 1),
    wallBack: (n?: number) => wallRelative('back', n ?? 1),

    moveForward,
    moveForwardHalf,

    turnRight,
    turnLeft,

    turnRight45,
    turnLeft45,
  };
}
