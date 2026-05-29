import { describe, expect, it } from 'vitest';
import { MAZES, MAZE_CATALOG, DEFAULT_MAZE_ID, getInlineMaze, loadMazeDef } from '../src/mazes/catalog';

describe('maze catalog', () => {
  it('exposes inline mazes synchronously', () => {
    expect(getInlineMaze('tiny')).toBeDefined();
    expect(getInlineMaze('__missing__')).toBeUndefined();
    expect(MAZES.some((m) => m.id === DEFAULT_MAZE_ID)).toBe(true);
  });

  it('lists every maze (inline + bundled) with id + name', () => {
    expect(MAZE_CATALOG.length).toBeGreaterThanOrEqual(MAZES.length);
    expect(MAZE_CATALOG.some((m) => m.id === 'tiny')).toBe(true);
    for (const entry of MAZE_CATALOG) {
      expect(typeof entry.id).toBe('string');
      expect(typeof entry.name).toBe('string');
    }
  });

  it('loadMazeDef resolves inline mazes without fetching, and null for unknown', async () => {
    await expect(loadMazeDef('tiny')).resolves.toMatchObject({ id: 'tiny' });
    await expect(loadMazeDef('__missing__')).resolves.toBeNull();
  });
});
