import type { MazeDef } from '../sim/types';

// Bundle mazefiles-format mazes (.txt) into the app at build time.
// Add more files under src/mazes/bundled/**/*.txt
const bundledTxt = import.meta.glob('./bundled/**/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function bundledRelPath(p: string): string {
  const norm = p.replace(/\\/g, '/');
  const idx = norm.lastIndexOf('/bundled/');
  return idx >= 0 ? norm.slice(idx + '/bundled/'.length) : norm;
}

function titleizeSegment(s: string): string {
  return s
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const BUNDLED_MAZES: MazeDef[] = Object.entries(bundledTxt)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, raw]) => {
    const rel = bundledRelPath(path);
    const relNoExt = rel.replace(/\.[^.]+$/, '');
    const parts = relNoExt.split('/').map(titleizeSegment).filter(Boolean);
    const name = parts.join(' / ');
    const idSafe = relNoExt.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/\//g, ':');
    return {
      id: `bundle:${idSafe}`,
      name: `Bundled: ${name}`,
      format: 'mazefiles',
      lines: raw.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n'),
    } satisfies MazeDef;
  });

export const MAZES: MazeDef[] = [
  ...BUNDLED_MAZES,
  {
    id: 'tiny-mazefiles',
    name: 'Tiny (mazefiles format demo)',
    format: 'mazefiles',
    // Format from https://github.com/micromouseonline/mazefiles
    // - Posts are 'o'
    // - Horizontal walls are '---'
    // - Vertical walls are '|'
    // - 'S' and 'G' are in the center of a cell
    lines: [
      'o---o---o---o---o',
      '| S             |',
      'o   o   o   o   o',
      '|             G |',
      'o---o---o---o---o',
    ],
  },
  {
    id: 'tiny-mms-map',
    name: 'Tiny (MMS map format demo)',
    format: 'mms-map',
    // A 4x3 open maze with only outer border walls.
    // Any non-space char is treated as a wall; this uses the classic +---+ style.
    map: [
      '+---+---+---+---+',
      '|               |',
      '+   +   +   +   +',
      '|               |',
      '+   +   +   +   +',
      '|               |',
      '+---+---+---+---+',
    ],
    start: { r: 1, c: 0 },
    goal: { r: 1, c: 3 },
  },
  {
    id: 'tiny-edges',
    name: 'Tiny (edge-wall format demo)',
    format: 'edges',
    width: 4,
    height: 3,
    start: { r: 1, c: 0 },
    goal: { r: 1, c: 3 },
    // A simple corridor with outer border walls.
    walls: [
      [
        { N: true, E: false, S: false, W: true },
        { N: true, E: false, S: false, W: false },
        { N: true, E: false, S: false, W: false },
        { N: true, E: true, S: false, W: false },
      ],
      [
        { N: false, E: false, S: false, W: true },
        { N: false, E: false, S: false, W: false },
        { N: false, E: false, S: false, W: false },
        { N: false, E: true, S: false, W: false },
      ],
      [
        { N: false, E: false, S: true, W: true },
        { N: false, E: false, S: true, W: false },
        { N: false, E: false, S: true, W: false },
        { N: false, E: true, S: true, W: false },
      ],
    ],
  },
  {
    id: 'tiny',
    name: 'Tiny (warm-up)',
    format: 'grid',
    grid: [
      '###########',
      '#S..#....G#',
      '#..##.###.#',
      '#.....#...#',
      '###########',
    ],
  },
  {
    id: 'loops',
    name: 'Loops',
    format: 'grid',
    grid: [
      '###############',
      '#S....#.......#',
      '###.#.#.#####.#',
      '#...#.#.....#.#',
      '#.###.#####.#.#',
      '#.....#...#...#',
      '#.#####.#.###.#',
      '#.......#....G#',
      '###############',
    ],
  },
  {
    id: 'office',
    name: 'Office corridors',
    format: 'grid',
    grid: [
      '#################',
      '#S....#.........#',
      '#.###.#.#######.#',
      '#...#.#.......#.#',
      '###.#.#######.#.#',
      '#...#.....#...#.#',
      '#.#######.#.###.#',
      '#.......#.#.....#',
      '#.#####.#.#####.#',
      '#.....#.#.....#G#',
      '#################',
    ],
  },
];
