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
- A `start` cell and a `goal` cell.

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

A run is `finished` when the mouse is centered (`halfOffset = 0`) on the goal
cell.

## Run lifecycle

`SimStatus` (in [`src/sim/types.ts`](../src/sim/types.ts)) progresses through:

```
idle → running → (finished | crashed | stopped)
```

`reset()` returns to `idle` with the mouse at `start` facing east.

## Scoring (current state)

Score currently accumulates from elapsed wall-clock time per frame. This makes
it frame-rate / speed-multiplier dependent and therefore **not** suitable for
fair cross-machine comparison. Moving to deterministic step/action-cost scoring
is tracked in [ROADMAP.md](./ROADMAP.md). Until then, treat score as an
indicative number, not a leaderboard metric.

## Determinism contract

Given the same maze and the same controller, a run should produce the same
sequence of poses and the same terminal status. Animation timing affects only
visuals. Keep it that way when extending the simulator.
