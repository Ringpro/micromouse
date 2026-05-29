import type { MazeDef } from '../sim/types';

/**
 * Maze catalog.
 *
 * Two sources:
 * - INLINE_MAZES: a few small hand-authored example mazes, defined in code and
 *   always available synchronously.
 * - bundled `.txt` mazes under `bundled/**`: a large library globbed at build
 *   time. These are loaded **lazily** (one chunk each, fetched on selection) so
 *   they do NOT bloat the initial bundle. Only their id/name are known up front.
 */

// Lazy importers — values are `() => Promise<string>`, so the raw maze text is
// only fetched when a maze is actually selected.
const bundledTxt = import.meta.glob('./bundled/**/*.txt', {
  query: '?raw',
  import: 'default',
}) as Record<string, () => Promise<string>>;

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

export type MazeCatalogEntry = { id: string; name: string };

type BundledEntry = MazeCatalogEntry & { importer: () => Promise<string> };

const BUNDLED_INDEX: BundledEntry[] = Object.entries(bundledTxt)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, importer]) => {
    const rel = bundledRelPath(path);
    const relNoExt = rel.replace(/\.[^.]+$/, '');
    const parts = relNoExt.split('/').map(titleizeSegment).filter(Boolean);
    const name = parts.join(' / ');
    const idSafe = relNoExt.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/\//g, ':');
    return { id: `bundle:${idSafe}`, name: `Bundled: ${name}`, importer };
  });

/** Hand-authored example mazes — always available synchronously. */
export const MAZES: MazeDef[] = [
  {
    id: 'tiny',
    name: 'Tiny (warm-up)',
    format: 'grid',
    grid: ['###########', '#S..#....G#', '#..##.###.#', '#.....#...#', '###########'],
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
  {
    id: 'tiny-mazefiles',
    name: 'Tiny (mazefiles format demo)',
    format: 'mazefiles',
    // Format from https://github.com/micromouseonline/mazefiles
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
];

const inlineById = new Map<string, MazeDef>(MAZES.map((m) => [m.id, m]));
const bundledById = new Map<string, BundledEntry>(BUNDLED_INDEX.map((b) => [b.id, b]));

/** Default maze shown on first load (must be an inline maze). */
export const DEFAULT_MAZE_ID = 'tiny';

/**
 * Lightweight {id, name} list of every maze (inline + bundled) for the UI.
 * No maze text is loaded to build this.
 */
export const MAZE_CATALOG: MazeCatalogEntry[] = [
  ...MAZES.map((m) => ({ id: m.id, name: m.name })),
  ...BUNDLED_INDEX.map((b) => ({ id: b.id, name: b.name })),
];

/** Synchronously get a hand-authored maze def (used for the initial maze). */
export function getInlineMaze(id: string): MazeDef | undefined {
  return inlineById.get(id);
}

function rawToMazefilesDef(id: string, name: string, raw: string): MazeDef {
  return {
    id,
    name,
    format: 'mazefiles',
    lines: raw.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n'),
  };
}

/**
 * Load a maze definition by id. Inline mazes resolve immediately; bundled mazes
 * are fetched lazily. Returns `null` for an unknown id.
 */
export async function loadMazeDef(id: string): Promise<MazeDef | null> {
  const inline = inlineById.get(id);
  if (inline) return inline;

  const bundled = bundledById.get(id);
  if (!bundled) return null;

  const raw = await bundled.importer();
  return rawToMazefilesDef(bundled.id, bundled.name, raw);
}
