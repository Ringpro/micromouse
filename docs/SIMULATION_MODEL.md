# Simulation Model

The simulator is **discrete and deterministic**. It does not model continuous
physics; it models grid cells, edge walls, and stepwise motion. Implementation:
[`src/sim/simulator.ts`](../src/sim/simulator.ts) and
[`src/sim/gridMaze.ts`](../src/sim/gridMaze.ts).

## The maze

- A `width × height` grid of cells.
- **Walls are edges**, not blocked cells — the true Micromouse representation.
  Each cell tracks `{ N, E, S, W }` wall booleans (`EdgeWalls` in
  [`gridTypes.ts`](../src/sim/gridTypes.ts)).
- A `start` cell and a **goal region** of one or more cells (`maze.goals`).
  Real Micromouse uses the centre 2×2, so competition mazes have four goal
  cells; `maze.goal` is a representative cell (`goals[0]`).

## Pose: the "Option B" center/edge model

The mouse pose is `{ cell, heading, halfOffset }`:

- `heading` is one of 8 directions: `N, NE, E, SE, S, SW, W, NW`.
- `halfOffset = 0` → centered in `cell`.
- `halfOffset = 1` → on the **edge** between `cell` and the next cell along
  `heading` (one half-step forward).

This half-step model is what lets the simulator represent diagonal travel
cleanly.

### Forward motion

- `moveForwardHalf()` advances **one half-step**:
  - center → edge (checks the wall ahead), or
  - edge → next cell's center.
- `moveForward()` advances **two half-steps** (center → next center, or edge →
  next edge).

### Turning

- `turnLeft()` / `turnRight()` are 90°. **Only legal at a cell center**
  (`halfOffset = 0`); turning 90° on an edge crashes.
- `turnLeft45()` / `turnRight45()` are 45° and may be used to set up diagonals.

### Diagonal motion

- Diagonal headings (`NE, SE, SW, NW`) only move while **on an edge**. A
  diagonal heading at a center cannot move forward until you `moveForwardHalf()`
  to an edge.
- Diagonal moves are conservative about corner-cutting: both adjacent cardinal
  edges of the cell must be open.

Example diagonal sequence:

```ts
mouse.moveForwardHalf(); mouse.turnRight45();
mouse.moveForward();     mouse.moveForwardHalf();
mouse.turnRight45();     mouse.moveForwardHalf();
```

## Crashing

A run transitions to `crashed` (with a logged reason) when a controller:

- tries to move through a wall, or off the grid;
- tries to turn 90° while on a half-step boundary;
- emits a malformed action (e.g. `moveForward` with `n < 1`).

Crashes are first-class and intentional — the event log explains *why*.

## Finishing

A run is `finished` when the mouse is centered (`halfOffset = 0`) on **any** cell
of the goal region.

## Run lifecycle

The pure core ([`src/sim/core.ts`](../src/sim/core.ts)) uses `RunStatus`:

```
running → (finished | crashed | max-steps | stalled)
```

A run produced by `simulate()` ([`src/sim/replay.ts`](../src/sim/replay.ts))
ends as:

- `finished` — reached the goal centered.
- `crashed` — illegal move, or the controller threw.
- `max-steps` — exceeded the action limit.
- `stalled` — the controller returned no action too many times in a row.

For playback, `simulator.ts` maps `max-steps`/`stalled` onto the UI's `stopped`
status. `reset()` returns to `idle` with the mouse at `start` facing **North**
(`START_HEADING` in `core.ts`) — the classic Micromouse convention.

## Scoring

Scoring is **deterministic and action-based** (`actionCost` in
[`core.ts`](../src/sim/core.ts)) — independent of frame rate or the playback
speed slider:

- movement: **1 per half-step** travelled (`moveForward(n)` = `2n`,
  `moveForwardHalf(n)` = `n`)
- any turn (45° or 90°): **1**

Cost accumulates over the run and is reported as `replay.cost` (lower is
better). The same maze + controller always yields the same cost on any machine,
so it is suitable as a comparable metric. The exact weighting is provisional and
may evolve (e.g. real Micromouse-style speed-run timing); because it is a pure
function, any change stays deterministic and testable.

## Determinism contract

Given the same maze and the same controller, a run should produce the same
sequence of poses and the same terminal status. Animation timing affects only
visuals. Keep it that way when extending the simulator.
