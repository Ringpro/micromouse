import type { MazeDef } from './types';
import type { EdgeWalls, GridMaze, Heading } from './gridTypes';

function emptyWalls(width: number, height: number): EdgeWalls[][] {
  const walls: EdgeWalls[][] = [];
  for (let r = 0; r < height; r++) {
    const row: EdgeWalls[] = [];
    for (let c = 0; c < width; c++) row.push({ N: false, E: false, S: false, W: false });
    walls.push(row);
  }
  return walls;
}

function setOuterBorderWalls(walls: EdgeWalls[][]) {
  const height = walls.length;
  const width = walls[0]?.length ?? 0;
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const w = walls[r]![c]!;
      if (r === 0) w.N = true;
      if (r === height - 1) w.S = true;
      if (c === 0) w.W = true;
      if (c === width - 1) w.E = true;
    }
  }
}

function normalizeEdgeConsistency(walls: EdgeWalls[][]) {
  const height = walls.length;
  const width = walls[0]?.length ?? 0;
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const w = walls[r]![c]!;
      if (r > 0) walls[r - 1]![c]!.S = w.N;
      if (c > 0) walls[r]![c - 1]!.E = w.W;
      if (r + 1 < height) walls[r + 1]![c]!.N = w.S;
      if (c + 1 < width) walls[r]![c + 1]!.W = w.E;
    }
  }
}

function parseMmsMap(map: string[]): { width: number; height: number; walls: EdgeWalls[][] } {
  if (map.length < 3) throw new Error('mms-map: too few rows');
  const W = map[0]!.length;
  if (W < 3) throw new Error('mms-map: too few columns');
  for (const row of map) {
    if (row.length !== W) throw new Error('mms-map: ragged rows');
  }

  // MMS spec (as described): each cell is 5 chars wide and 3 chars tall.
  // Grid size derivation for the common +---+... style:
  // widthChars = width*(cellW) + (width+1) where cellW=3 when drawn as --- between +
  // BUT the provided description says 5 wide. We'll rely on the described sampling points instead:
  // For cell (x,y):
  //   north sampled at (row = y*2,     col = x*4 + 2)
  //   west  sampled at (row = y*2 + 1, col = x*4)
  //   east  sampled at (row = y*2 + 1, col = x*4 + 4)
  //   south sampled at (row = y*2 + 2, col = x*4 + 2)
  // This matches the classic +---+ map where cells are 4 chars wide between +'s.

  const height = Math.floor((map.length - 1) / 2);
  const width = Math.floor((W - 1) / 4);
  if (height <= 0 || width <= 0) throw new Error('mms-map: invalid dimensions');

  const walls = emptyWalls(width, height);

  const isWallChar = (ch: string) => ch !== ' ';
  const at = (r: number, c: number) => {
    if (r < 0 || c < 0 || r >= map.length || c >= W) return 'X';
    return map[r]![c]!;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const north = isWallChar(at(y * 2, x * 4 + 2));
      const west = isWallChar(at(y * 2 + 1, x * 4));
      const east = isWallChar(at(y * 2 + 1, x * 4 + 4));
      const south = isWallChar(at(y * 2 + 2, x * 4 + 2));
      walls[y]![x] = { N: north, E: east, S: south, W: west };
    }
  }

  // Ensure outer border is always walled.
  setOuterBorderWalls(walls);
  normalizeEdgeConsistency(walls);
  return { width, height, walls };
}

function parseMazefilesFormat(lines: string[]): {
  width: number;
  height: number;
  walls: EdgeWalls[][];
  start: { r: number; c: number };
  goals: { r: number; c: number }[];
  warnings: string[];
} {
  const src = lines.filter((l) => l.trimEnd().length > 0);
  if (src.length < 3) throw new Error('mazefiles: too few lines');

  const line0 = src[0]!;
  // Count posts in first line to infer width
  const posts = [...line0].filter((ch) => ch === 'o').length;
  if (posts < 2) throw new Error('mazefiles: cannot infer width (need at least 2 posts on first line)');
  const width = posts - 1;

  // Expect alternating post rows and cell rows.
  // height = (numPostRows - 1)
  const postRowCount = src.filter((l) => l.includes('o')).length;
  const height = postRowCount - 1;
  if (height <= 0) throw new Error('mazefiles: cannot infer height');

  const walls = emptyWalls(width, height);

  const get = (r: number, c: number) => {
    if (r < 0 || c < 0 || r >= src.length) return ' ';
    const row = src[r]!;
    if (c >= row.length) return ' ';
    return row[c]!;
  };

  // Find S and all G cells by scanning the cell interiors. Competition mazes
  // mark the centre 2×2 with four G's, which yields a 4-cell goal region.
  let start: { r: number; c: number } | null = null;
  const goals: { r: number; c: number }[] = [];
  const warnings: string[] = [];

  for (let y = 0; y < height; y++) {
    const cellRow = y * 2 + 1;
    for (let x = 0; x < width; x++) {
      // In mazefiles examples, cell interior spans 3 chars between vertical walls.
      // Center of cell is at (cellRow, x*4 + 2).
      const ch = get(cellRow, x * 4 + 2);
      if (ch === 'S') start = { r: y, c: x };
      if (ch === 'G') goals.push({ r: y, c: x });
    }
  }

  if (!start) {
    // Many training mazes omit S. Default to bottom-left (classic micromouse convention).
    start = { r: height - 1, c: 0 };
    warnings.push(`mazefiles: missing S; defaulting start to (${start.r},${start.c})`);
  }
  if (goals.length === 0) {
    // Default to center-ish cell.
    const g = { r: Math.floor(height / 2), c: Math.floor(width / 2) };
    goals.push(g);
    warnings.push(`mazefiles: missing G; defaulting goal to (${g.r},${g.c})`);
  }

  // Parse walls.
  // Horizontal walls are three '-' between posts on post rows at (y*2, x*4+1..x*4+3)
  // Vertical walls are '|' on cell rows at (y*2+1, x*4) (west) and (y*2+1, x*4+4) (east)
  for (let y = 0; y < height; y++) {
    const northRow = y * 2;
    const southRow = y * 2 + 2;
    const midRow = y * 2 + 1;
    for (let x = 0; x < width; x++) {
      const hasNorth =
        get(northRow, x * 4 + 1) === '-' || get(northRow, x * 4 + 2) === '-' || get(northRow, x * 4 + 3) === '-';
      const hasSouth =
        get(southRow, x * 4 + 1) === '-' || get(southRow, x * 4 + 2) === '-' || get(southRow, x * 4 + 3) === '-';

      const hasWest = get(midRow, x * 4) === '|';
      const hasEast = get(midRow, x * 4 + 4) === '|';

      walls[y]![x] = { N: hasNorth, E: hasEast, S: hasSouth, W: hasWest };
    }
  }

  setOuterBorderWalls(walls);
  normalizeEdgeConsistency(walls);

  return { width, height, walls, start, goals, warnings };
}

/**
 * Parses an ASCII maze of open cells and produces a GridMaze with edge walls.
 *
 * Input format (current):
 * - '#' = blocked cell (not traversable)
 * - '.' = open
 * - 'S' = start (open)
 * - 'G' = goal (open)
 *
 * Edge-wall conversion:
 * - The outer border is walled.
 * - Between two adjacent open cells: no wall.
 * - If either side is blocked OR out-of-bounds: wall.
 */
export function parseGridMaze(def: MazeDef): GridMaze {
  if (def.format === 'mazefiles') {
    const parsed = parseMazefilesFormat(def.lines);
    for (const w of parsed.warnings) {
      // Non-fatal parse warnings: show in console so users understand defaults.
      // (The UI log will still capture simulator/controller errors.)
      console.warn(`[maze:${def.id}] ${w}`);
    }
    return {
      id: def.id,
      name: def.name,
      width: parsed.width,
      height: parsed.height,
      start: parsed.start,
      goal: parsed.goals[0]!,
      goals: parsed.goals,
      walls: parsed.walls,
    };
  }

  if (def.format === 'mms-map') {
    const parsed = parseMmsMap(def.map);
    return {
      id: def.id,
      name: def.name,
      width: parsed.width,
      height: parsed.height,
      start: { ...def.start },
      goal: { ...def.goal },
      goals: [{ ...def.goal }],
      walls: parsed.walls,
    };
  }

  if (def.format === 'mms-num') {
    const height = def.height;
    const width = def.width;
    if (height <= 0 || width <= 0) throw new Error(`Maze ${def.id} has invalid dimensions`);
    const walls = emptyWalls(width, height);

    for (const [x, y, n, e, s, w] of def.cells) {
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      walls[y]![x] = { N: n === 1, E: e === 1, S: s === 1, W: w === 1 };
    }

    setOuterBorderWalls(walls);
    normalizeEdgeConsistency(walls);

    return {
      id: def.id,
      name: def.name,
      width,
      height,
      start: { ...def.start },
      goal: { ...def.goal },
      goals: [{ ...def.goal }],
      walls,
    };
  }

  // New format: explicit edge-walls (already in Micromouse style)
  if (def.format === 'edges') {
    const height = def.height;
    const width = def.width;
    if (height <= 0 || width <= 0) throw new Error(`Maze ${def.id} has invalid dimensions`);
    if (def.walls.length !== height) throw new Error(`Maze ${def.id} has wrong wall row count`);
    for (const row of def.walls) {
      if (row.length !== width) throw new Error(`Maze ${def.id} has wrong wall column count`);
    }

    return {
      id: def.id,
      name: def.name,
      width,
      height,
      start: { ...def.start },
      goal: { ...def.goal },
      goals: [{ ...def.goal }],
      walls: def.walls,
    };
  }

  // Legacy format: ASCII grid -> edge-walls
  const height = def.grid.length;
  if (height === 0) throw new Error(`Maze ${def.id} has no rows`);
  const width = def.grid[0]!.length;
  if (width === 0) throw new Error(`Maze ${def.id} has empty rows`);

  for (const row of def.grid) {
    if (row.length !== width) throw new Error(`Maze ${def.id} has ragged rows`);
  }

  let start: { r: number; c: number } | null = null;
  const goals: { r: number; c: number }[] = [];

  const open: boolean[][] = def.grid.map((row, r) =>
    [...row].map((ch, c) => {
      if (ch === '#') return false;
      if (ch === 'S') start = { r, c };
      if (ch === 'G') goals.push({ r, c });
      return true;
    })
  );

  if (!start) throw new Error(`Maze ${def.id} missing 'S'`);
  if (goals.length === 0) throw new Error(`Maze ${def.id} missing 'G'`);

  const walls: EdgeWalls[][] = [];
  for (let r = 0; r < height; r++) {
    const row: EdgeWalls[] = [];
    for (let c = 0; c < width; c++) {
      const hereOpen = open[r]![c]!;
      const northOpen = r > 0 ? open[r - 1]![c]! : false;
      const southOpen = r + 1 < height ? open[r + 1]![c]! : false;
      const westOpen = c > 0 ? open[r]![c - 1]! : false;
      const eastOpen = c + 1 < width ? open[r]![c + 1]! : false;

      // If the cell itself is blocked, surround it in walls.
      const cellWalls: EdgeWalls = {
        N: !hereOpen || !northOpen,
        S: !hereOpen || !southOpen,
        W: !hereOpen || !westOpen,
        E: !hereOpen || !eastOpen,
      };

      // Outer border always walls
      if (r === 0) cellWalls.N = true;
      if (r === height - 1) cellWalls.S = true;
      if (c === 0) cellWalls.W = true;
      if (c === width - 1) cellWalls.E = true;

      row.push(cellWalls);
    }
    walls.push(row);
  }

  return {
    id: def.id,
    name: def.name,
    width,
    height,
    start,
    goal: goals[0]!,
    goals,
    walls,
  };
}

export function headingRight(h: Heading): Heading {
  // 90° clockwise
  return h === 'N'
    ? 'E'
    : h === 'NE'
      ? 'SE'
      : h === 'E'
        ? 'S'
        : h === 'SE'
          ? 'SW'
          : h === 'S'
            ? 'W'
            : h === 'SW'
              ? 'NW'
              : h === 'W'
                ? 'N'
                : 'NE';
}

export function headingLeft(h: Heading): Heading {
  // 90° counter-clockwise
  return h === 'N'
    ? 'W'
    : h === 'NW'
      ? 'SW'
      : h === 'W'
        ? 'S'
        : h === 'SW'
          ? 'SE'
          : h === 'S'
            ? 'E'
            : h === 'SE'
              ? 'NE'
              : h === 'E'
                ? 'N'
                : 'NW';
}

export function headingBack(h: Heading): Heading {
  // 180°
  return h === 'N'
    ? 'S'
    : h === 'NE'
      ? 'SW'
      : h === 'E'
        ? 'W'
        : h === 'SE'
          ? 'NW'
          : h === 'S'
            ? 'N'
            : h === 'SW'
              ? 'NE'
              : h === 'W'
                ? 'E'
                : 'SE';
}

export function headingRight45(h: Heading): Heading {
  // 45° clockwise
  return h === 'N'
    ? 'NE'
    : h === 'NE'
      ? 'E'
      : h === 'E'
        ? 'SE'
        : h === 'SE'
          ? 'S'
          : h === 'S'
            ? 'SW'
            : h === 'SW'
              ? 'W'
              : h === 'W'
                ? 'NW'
                : 'N';
}

export function headingLeft45(h: Heading): Heading {
  // 45° counter-clockwise
  return h === 'N'
    ? 'NW'
    : h === 'NW'
      ? 'W'
      : h === 'W'
        ? 'SW'
        : h === 'SW'
          ? 'S'
          : h === 'S'
            ? 'SE'
            : h === 'SE'
              ? 'E'
              : h === 'E'
                ? 'NE'
                : 'N';
}

export function headingToDelta(h: Heading): { dr: number; dc: number } {
  if (h === 'N') return { dr: -1, dc: 0 };
  if (h === 'NE') return { dr: -1, dc: 1 };
  if (h === 'E') return { dr: 0, dc: 1 };
  if (h === 'SE') return { dr: 1, dc: 1 };
  if (h === 'S') return { dr: 1, dc: 0 };
  if (h === 'SW') return { dr: 1, dc: -1 };
  if (h === 'W') return { dr: 0, dc: -1 };
  return { dr: -1, dc: -1 }; // NW
}

export function wallAt(maze: GridMaze, cell: { r: number; c: number }, heading: Heading): boolean {
  if (cell.r < 0 || cell.c < 0 || cell.r >= maze.height || cell.c >= maze.width) return true;
  const w = maze.walls[cell.r]![cell.c]!;

  // Cardinal directions are direct edge lookups.
  if (heading === 'N' || heading === 'E' || heading === 'S' || heading === 'W') return w[heading];

  // Diagonals: treat as blocked if either of the two component edges are walled.
  // This is used by sensor rays and any conservative wall checks.
  if (heading === 'NE') return w.N || w.E;
  if (heading === 'SE') return w.S || w.E;
  if (heading === 'SW') return w.S || w.W;
  return w.N || w.W; // NW
}
