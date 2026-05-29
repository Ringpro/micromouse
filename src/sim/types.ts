export type Cell = { r: number; c: number };

export type MazeDefGrid = {
  id: string;
  name: string;
  format: 'grid';
  /**
   * ASCII grid input (legacy authoring format)
   * - '#': blocked
   * - '.': open
   * - 'S': start
   * - 'G': goal
   */
  grid: string[];
};

export type MazeDefEdges = {
  id: string;
  name: string;
  format: 'edges';
  width: number;
  height: number;
  start: Cell;
  goal: Cell;
  /** walls per cell as edge booleans */
  walls: { N: boolean; E: boolean; S: boolean; W: boolean }[][];
};

export type MazeDefMmsMap = {
  id: string;
  name: string;
  /**
   * MMS "map" format (ASCII art, walls are any non-space character).
   *
   * Example:
   * +---+---+
   * |   |   |
   * +   +   +
   */
  format: 'mms-map';
  map: string[];
  start: Cell;
  goal: Cell;
};

export type MazeDefMmsNum = {
  id: string;
  name: string;
  /**
   * MMS "num" format: list of cells with NESW wall flags.
   * Each entry: [x, y, n, e, s, w]
   */
  format: 'mms-num';
  width: number;
  height: number;
  cells: Array<[x: number, y: number, n: 0 | 1, e: 0 | 1, s: 0 | 1, w: 0 | 1]>;
  start: Cell;
  goal: Cell;
};

export type MazeDefMazefiles = {
  id: string;
  name: string;
  /**
   * micromouseonline/mazefiles format.
   * - Posts are 'o'
   * - Horizontal walls are '---' between posts
   * - Vertical walls are '|' between posts
   * - 'S' and 'G' appear in the center of a cell
   */
  format: 'mazefiles';
  lines: string[];
};

export type MazeDef = MazeDefGrid | MazeDefEdges | MazeDefMmsMap | MazeDefMmsNum | MazeDefMazefiles;

// NOTE: Continuous simulation types were replaced by the discrete grid-step API.
// Participant-facing API lives in src/sim/gridTypes.ts (Mouse, MouseAction, GridMaze).

import type { GridMaze, Heading, MouseAction } from './gridTypes';

export type MouseState = {
  cell: Cell;
  heading: Heading;
  halfOffset: 0 | 1;
};

export type ControllerStepInput = {
  tick: number;
  /** Optional info to help controllers debug; does not affect determinism. */
  lastResult?: 'ack' | 'crash';
};

export type ControllerStepOutput = MouseAction | void;

export type SimStatus = 'idle' | 'running' | 'crashed' | 'finished' | 'stopped';

export type SimSnapshot = {
  tick: number;
  status: SimStatus;
  maze: GridMaze;
  mouse: MouseState;
  /** Currently executing action (if any) and remaining time (seconds). */
  action: null | { action: MouseAction; remaining: number };
  score: number;
};
