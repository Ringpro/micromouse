import type { Cell } from './types';

export type Heading = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export type EdgeWalls = {
  /** wall on north edge of cell */
  N: boolean;
  E: boolean;
  S: boolean;
  W: boolean;
};

export type GridMaze = {
  id: string;
  name: string;
  width: number;
  height: number;
  start: Cell;
  /**
   * Representative goal cell (== `goals[0]`). Kept for convenience/display.
   * Use `goals` for the full goal region.
   */
  goal: Cell;
  /**
   * The goal region: one or more cells. Real Micromouse uses the centre 2×2,
   * so competition mazes typically have four goal cells. Reaching any of them
   * (centred) completes the run.
   */
  goals: Cell[];
  /** walls per cell */
  walls: EdgeWalls[][]; // [r][c]
};

export type MousePose = {
  cell: Cell;
  heading: Heading;
  /** 0=center of cell, 1=half-step forward (on boundary between cells) */
  halfOffset: 0 | 1;
};

export type Mouse = {
  mazeWidth(): number;
  mazeHeight(): number;

  /**
   * Minimal goal hint that doesn't leak coordinates.
   * - 'here': you are currently at the goal cell (and centered)
   * - 'not-here': you are not at the goal
   */
  goalState(): 'here' | 'not-here';

  /**
   * ToF-style distances (in half-steps) to the nearest wall/boundary.
   *
   * - Returns 0 if you're already facing a wall at the immediate edge in that direction.
   * - Returns 1 if you can move one half-step before hitting a wall.
   * - etc.
   */
  distFront(): number;
  distRight(): number;
  distLeft(): number;
  distBack(): number;

  /** @deprecated Prefer distFront() / distRight() / distLeft() / distBack() */
  wallFront(nHalfSteps?: number): boolean;
  /** @deprecated Prefer distFront() / distRight() / distLeft() / distBack() */
  wallRight(nHalfSteps?: number): boolean;
  /** @deprecated Prefer distFront() / distRight() / distLeft() / distBack() */
  wallLeft(nHalfSteps?: number): boolean;
  /** @deprecated Prefer distFront() / distRight() / distLeft() / distBack() */
  wallBack(nHalfSteps?: number): boolean;

  moveForward(n?: number): MouseAction;
  moveForwardHalf(n?: number): MouseAction;

  turnRight(): MouseAction;
  turnLeft(): MouseAction;

  /** Turn 45° clockwise. Only allowed when on an edge (halfOffset=1). */
  turnRight45(): MouseAction;
  /** Turn 45° counter-clockwise. Only allowed when on an edge (halfOffset=1). */
  turnLeft45(): MouseAction;
};

export type MouseAction =
  | { type: 'moveForward'; n: number }
  | { type: 'moveForwardHalf'; n: number }
  | { type: 'turnRight90' }
  | { type: 'turnLeft90' }
  | { type: 'turnRight45' }
  | { type: 'turnLeft45' };
