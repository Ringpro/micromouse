import { describe, expect, it } from 'vitest';
import { parseGridMaze } from '../src/sim/gridMaze';

describe('parseGridMaze', () => {
  it('parses start and goal from grid format', () => {
    const m = parseGridMaze({
      id: 't',
      name: 't',
      format: 'grid',
      grid: ['###', '#S#', '#G#', '###'],
    });

    expect(m.start).toEqual({ r: 1, c: 1 });
    expect(m.goal).toEqual({ r: 2, c: 1 });
    expect(m.walls[0]![0]).toBeTruthy();
  });

  it('throws if missing S or G in grid format', () => {
    expect(() =>
      parseGridMaze({ id: 'x', name: 'x', format: 'grid', grid: ['###', '#..', '###'] })
    ).toThrow();
  });

  it('parses mazefiles format even if S/G are missing (defaults applied)', () => {
    const maze = parseGridMaze({
      id: 'no-sg',
      name: 'No S/G',
      format: 'mazefiles',
      lines: [
        'o---o---o',
        '|       |',
        'o   o   o',
        '|       |',
        'o---o---o',
      ],
    });

    // width=2, height=2 -> default start bottom-left and goal center-ish.
    expect(maze.start).toEqual({ r: 1, c: 0 });
    expect(maze.goal).toEqual({ r: 1, c: 1 });
  });

  it('passes through explicit edge walls (edges format)', () => {
    const m = parseGridMaze({
      id: 'e',
      name: 'e',
      format: 'edges',
      width: 2,
      height: 2,
      start: { r: 0, c: 0 },
      goal: { r: 1, c: 1 },
      walls: [
        [
          { N: true, E: true, S: false, W: true },
          { N: true, E: true, S: false, W: true },
        ],
        [
          { N: false, E: true, S: true, W: true },
          { N: false, E: true, S: true, W: true },
        ],
      ],
    });

    expect(m.width).toBe(2);
    expect(m.height).toBe(2);
    expect(m.start).toEqual({ r: 0, c: 0 });
    expect(m.goal).toEqual({ r: 1, c: 1 });
    expect(m.walls[0]![0]!.E).toBe(true);
  });

  it('throws on edges format with mismatched dimensions', () => {
    expect(() =>
      parseGridMaze({
        id: 'bad',
        name: 'bad',
        format: 'edges',
        width: 2,
        height: 2,
        start: { r: 0, c: 0 },
        goal: { r: 1, c: 1 },
        walls: [[{ N: true, E: true, S: true, W: true }]], // only 1 row
      })
    ).toThrow();
  });

  it('parses per-cell walls and keeps edges consistent (mms-num format)', () => {
    const m = parseGridMaze({
      id: 'n',
      name: 'n',
      format: 'mms-num',
      width: 2,
      height: 2,
      start: { r: 0, c: 0 },
      goal: { r: 1, c: 1 },
      cells: [[0, 0, 0, 1, 0, 0]], // cell (x=0,y=0) has an east wall
    });

    // East wall of (0,0) and the matching west wall of its neighbour.
    expect(m.walls[0]![0]!.E).toBe(true);
    expect(m.walls[0]![1]!.W).toBe(true);
    // Outer border is always walled.
    expect(m.walls[0]![0]!.N).toBe(true);
    expect(m.walls[0]![0]!.W).toBe(true);
  });

  it('parses MMS ASCII art (mms-map format)', () => {
    const m = parseGridMaze({
      id: 'mp',
      name: 'mp',
      format: 'mms-map',
      map: [
        '+---+---+---+',
        '|       |   |',
        '+   +   +   +',
        '|   |       |',
        '+---+---+---+',
      ],
      start: { r: 0, c: 0 },
      goal: { r: 1, c: 2 },
    });

    expect(m.width).toBe(3);
    expect(m.height).toBe(2);
    expect(m.start).toEqual({ r: 0, c: 0 });
    expect(m.goal).toEqual({ r: 1, c: 2 });
  });
});
