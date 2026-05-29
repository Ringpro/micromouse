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
});
