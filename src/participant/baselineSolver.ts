import type { Cell } from '../sim/types';
import type { Heading, Mouse, MouseAction } from '../sim/gridTypes';
import { headingLeft, headingRight, headingToDelta } from '../sim/gridMaze';

type CellKey = string;
const keyOf = (cell: Cell): CellKey => `${cell.r},${cell.c}`;

function deltaForHeading(h: Heading): { dr: number; dc: number } {
  // Baseline solver currently only plans on cardinals, but headings are now 8-way.
  // Delegate to shared helper so this stays type-correct.
  return headingToDelta(h);
}

function headingForMove(from: Cell, to: Cell): Heading {
  const dr = to.r - from.r;
  const dc = to.c - from.c;
  if (dr === -1 && dc === 0) return 'N';
  if (dr === 0 && dc === 1) return 'E';
  if (dr === 1 && dc === 0) return 'S';
  return 'W';
}

export type SolverOptions = {
  /** Reserved for future use (e.g. speed/strategy tweaks). */
  recomputeEvery?: number;
};

/**
 * Baseline solver for the grid-step API:
 * - explores with a simple wall-follow preference (right-hand)
 * - builds an adjacency graph of visited open cells
 * - periodically runs BFS to find a path to the goal cell
 *
 * Limitations:
 * - The Mouse API doesn't expose absolute pose, so we track pose internally by updating it
 *   when we emit actions (assuming the sim will crash on invalid moves).
 */
export function createBaselineSolver(opts: SolverOptions = {}) {
  void opts;

  // Discovered connectivity graph between *cell centers*.
  const neighbors = new Map<CellKey, Set<CellKey>>();

  // Internal pose estimate.
  let cell: Cell = { r: 0, c: 0 };
  let heading: Heading = 'E';
  let initialized = false;

  // Exploration bookkeeping
  const visited = new Set<CellKey>();
  const stack: CellKey[] = [];
  let pendingMove = false;

  function ensureNode(k: CellKey) {
    if (!neighbors.has(k)) neighbors.set(k, new Set());
  }

  function addEdge(a: Cell, b: Cell) {
    const ak = keyOf(a);
    const bk = keyOf(b);
    ensureNode(ak);
    ensureNode(bk);
    neighbors.get(ak)!.add(bk);
    neighbors.get(bk)!.add(ak);
  }

  function neighborCell(from: Cell, h: Heading): Cell {
    const { dr, dc } = deltaForHeading(h);
    return { r: from.r + dr, c: from.c + dc };
  }

  function parseKey(k: CellKey): Cell {
    const [rs, cs] = k.split(',');
    return { r: Number(rs), c: Number(cs) };
  }

  function updateGraphUsingWalls(mouse: Mouse) {
    // Only update when at cell center.
    const here = { ...cell };
    const hk = keyOf(here);
    ensureNode(hk);

    if (mouse.distFront() > 0) addEdge(here, neighborCell(here, heading));
    if (mouse.distLeft() > 0) addEdge(here, neighborCell(here, headingLeft(heading)));
    if (mouse.distRight() > 0) addEdge(here, neighborCell(here, headingRight(heading)));
  }

  function planStepToward(target: Cell): MouseAction {
    const targetH = headingForMove(cell, target);
    if (heading === targetH) {
      pendingMove = false;
      return { type: 'moveForward', n: 1 };
    }
    pendingMove = true;
    if (headingRight(heading) === targetH) {
      heading = headingRight(heading);
      return { type: 'turnRight90' };
    }
    heading = headingLeft(heading);
    return { type: 'turnLeft90' };
  }

  return {
    init() {
      neighbors.clear();
      cell = { r: 0, c: 0 };
      heading = 'E';
      initialized = false;
      visited.clear();
      stack.length = 0;
      pendingMove = false;
    },
    step(mouse: Mouse): MouseAction | void {
      if (mouse.goalState() === 'here') {
        // No-op once we've finished. The simulator will mark status finished.
        return;
      }

      // First call: assume we start at (0,0) facing east.
      // This matches the simulator's initial pose behavior.
      if (!initialized) {
        initialized = true;
        cell = { r: 0, c: 0 };
        heading = 'E';
        visited.add(keyOf(cell));
        stack.push(keyOf(cell));
      }

      // If we are on a half-step boundary, finish moving forward.
      // (Under this sim, moveForward always ends at center, but controllers can get called mid-action.)
      // We avoid turning logic that could cause a crash.
      // Since we can't observe halfOffset, we simply never emit turns immediately after moveForwardHalf.

      updateGraphUsingWalls(mouse);

      // If we turned last step intending to move forward, do it now.
      if (pendingMove) {
        pendingMove = false;
        if (mouse.distFront() > 0) {
          cell = neighborCell(cell, heading);
          visited.add(keyOf(cell));
          stack.push(keyOf(cell));
          return mouse.moveForward();
        }
        // blocked unexpectedly; continue planning
      }

      // Depth-first exploration with backtracking:
      // - Prefer unvisited neighbor cells (right/front/left order to feel like "right-hand")
      // - If none, backtrack to previous stack cell
      {
        const rightH = headingRight(heading);
        const leftH = headingLeft(heading);

        const candidates: Array<{ h: Heading; to: Cell }> = [];
  if (mouse.distRight() > 0) candidates.push({ h: rightH, to: neighborCell(cell, rightH) });
  if (mouse.distFront() > 0) candidates.push({ h: heading, to: neighborCell(cell, heading) });
  if (mouse.distLeft() > 0) candidates.push({ h: leftH, to: neighborCell(cell, leftH) });

        const next = candidates.find((c) => !visited.has(keyOf(c.to)));
        if (next) {
          // Turn toward next, then move
          if (heading !== next.h) {
            pendingMove = true;
            heading = next.h;
            return next.h === rightH ? mouse.turnRight() : mouse.turnLeft();
          }
          cell = next.to;
          visited.add(keyOf(cell));
          stack.push(keyOf(cell));
          return mouse.moveForward();
        }

        // Backtrack if possible
        if (stack.length >= 2) {
          const prevKey = stack[stack.length - 2]!;
          const prevCell = parseKey(prevKey);
          // Pop current; we're going back
          stack.pop();
          return planStepToward(prevCell);
        }
      }

      // If we didn't return from the DFS/backtracking logic above, just pause.
      return;
    },
  };
}
