# Maze Formats

Mazes are registered in [`src/mazes/catalog.ts`](../src/mazes/catalog.ts) and
parsed by `parseGridMaze` in [`src/sim/gridMaze.ts`](../src/sim/gridMaze.ts).
Every format is normalized into the same internal `GridMaze` (edge-wall)
representation at load time. Type definitions live in
[`src/sim/types.ts`](../src/sim/types.ts).

## Choosing a format

| Format | Best for |
| --- | --- |
| `mazefiles` | Pasting real mazes from `micromouseonline/mazefiles`. |
| `mms-map` | Drawing a maze by hand as ASCII art. |
| `mms-num` | Per-cell wall lists exported from MMS. |
| `edges` | Programmatic / precise wall control. |
| `grid` | Quick legacy ASCII sketches. |

## `edges` — explicit edge walls

The native representation: walls are edges per cell.

```ts
{
  format: 'edges',
  width, height,
  start: { r, c }, goal: { r, c },
  walls: /* walls[r][c] = { N, E, S, W } */,
}
```

See `tiny-edges` in the catalog.

## `mms-map` — MMS ASCII art

Matches MMS's "Map" format; usually the easiest to author by hand.

```text
+---+---+---+
|       |   |
+   +   +   +
|   |       |
+---+---+---+
```

Rules:

- Any non-space character counts as a wall.
- Walls are sampled at the four edge positions around each cell:

```text
+ x +
x   x
+ x +
```

See `tiny-mms-map`.

## `mms-num` — MMS numeric list

Matches MMS's "Num" format. Each entry lists a cell and its walls:

```text
X Y N E S W
```

- `X, Y` — cell coordinates.
- `N E S W` — `1` if a wall exists on that side, else `0`.

## `mazefiles` — micromouseonline/mazefiles

Paste maze text files from <https://github.com/micromouseonline/mazefiles>.

```ts
{ format: 'mazefiles', lines: string[] }
```

Rules (from that repo):

- Posts are `o`.
- Horizontal walls are `---` between posts.
- Vertical walls are `|` between posts.
- Start/goal are `S` / `G` in the center of a cell. Every `G` is collected into
  the goal region — competition mazes mark the centre 2×2 with four `G`s.

See `tiny-mazefiles`.

## `grid` — legacy ASCII (cell-based)

A convenience format where whole cells are blocked/open. Converted to edge
walls at load time.

- `#` = blocked
- `.` = open
- `S` = start
- `G` = goal (place several `G`s to define a multi-cell goal region)

## Bundling a folder of `.txt` mazes

To make a set of mazes available **without uploads**, drop `.txt` files into:

```
src/mazes/bundled/**/*.txt
```

They are globbed at build time and appear in the maze dropdown as
`Bundled: <folder / filename>`. A large library of real competition mazes ships
under `src/mazes/bundled/classic/`.

**Loading is lazy.** Only each bundled maze's id/name is known up front; its text
is fetched as a separate small chunk the first time it is selected, so the
hundreds of bundled mazes do not bloat the initial bundle. Hand-authored mazes
in [`catalog.ts`](../src/mazes/catalog.ts) (the `MAZES` array) stay inline and
load synchronously. A maze that fails to parse is reported in the event log and
skipped — it never crashes the app.

> Some training mazes omit `S`/`G`. The parser applies defaults and emits a
> warning rather than failing.
