# Mouse API

This is the contract your controller uses to sense the maze and act. It is the
canonical participant-facing surface, defined in
[`src/sim/gridTypes.ts`](../src/sim/gridTypes.ts) and implemented in
[`src/sim/mouseApi.ts`](../src/sim/mouseApi.ts).

> **Stability note:** treat this API as a versioned contract. The roadmap relies
> on it staying stable so the same controller protocol can work in a future
> headless/server engine. Change it deliberately.

## What you implement

A controller is an object with a `step` method and an optional `init`:

```ts
import type { Mouse, MouseAction } from '../sim/gridTypes';

export const controller = {
  init() {
    // optional: reset any internal state between runs
  },
  step(mouse: Mouse): MouseAction | void {
    // called repeatedly; return ONE action (or nothing) per call
  },
};
```

`step` is called once per simulator step. Return **one** action, or return
nothing to idle for that step. Keep `step` fast — it runs inside a Web Worker
with a per-step timeout, so no long/infinite loops.

## Sensing

### Goal hint

```ts
mouse.goalState(): 'here' | 'not-here'
```

Returns `'here'` only when the mouse is centered on **any** cell of the goal
region (real Micromouse uses the centre 2×2). Goal coordinates are intentionally
**not** exposed.

### Distance sensors (preferred)

ToF-style distance to the nearest wall, in **half-steps**:

```ts
mouse.distFront(): number
mouse.distLeft():  number
mouse.distRight(): number
mouse.distBack():  number
```

- `0` → blocked immediately (wall at the next edge).
- `1` → you can move one half-step before a wall.
- `2` → one full cell of clearance.
- …and so on.

Reading all four once per `step()` is usually enough to decide an action.

### Maze dimensions

```ts
mouse.mazeWidth(): number
mouse.mazeHeight(): number
```

### Legacy boolean wall checks (deprecated)

Kept for compatibility; implemented as `distX() < nHalfSteps`:

```ts
mouse.wallFront(nHalfSteps?: number): boolean  // default n = 1
mouse.wallLeft(nHalfSteps?: number): boolean
mouse.wallRight(nHalfSteps?: number): boolean
mouse.wallBack(nHalfSteps?: number): boolean
```

Prefer the `distX()` sensors in new code.

## Acting

Each of these returns a `MouseAction` you should `return` from `step()`:

```ts
mouse.moveForward(n = 1)      // advance n full cells (2 half-steps each)
mouse.moveForwardHalf(n = 1)  // advance n half-steps (center <-> edge)
mouse.turnLeft()              // 90° counter-clockwise
mouse.turnRight()             // 90° clockwise
mouse.turnLeft45()            // 45° counter-clockwise
mouse.turnRight45()           // 45° clockwise
```

Movement and turning obey the discrete "Option B" model (center/edge offsets,
diagonals on edges only). Read [SIMULATION_MODEL.md](./SIMULATION_MODEL.md)
before using half-steps, 45° turns, or diagonals.

## Rules of engagement

- **One action per `step()`.** Returning multiple is not possible — return one
  and you'll be called again.
- **Illegal moves crash the run.** Moving through a wall, or turning 90° while
  on a half-step boundary, ends the run with a logged reason.
- **No absolute pose.** You don't get `(x, y, heading)`. Track your own pose
  internally if your algorithm needs it (see the baseline solver).
- **Determinism.** Avoid randomness/time-dependence if you want reproducible,
  comparable runs.

## A minimal controller

```ts
export const controller = {
  step(mouse) {
    // Right-hand wall follower.
    if (mouse.distRight() > 0) return mouse.turnRight();
    if (mouse.distFront() > 0) return mouse.moveForward();
    return mouse.turnLeft();
  },
};
```

## Where to go next

1. Track your own pose and build an internal map.
2. Flood-fill / BFS to find the goal.
3. Compute a shortest path and do a fast second run.

See [`src/participant/baselineSolver.ts`](../src/participant/baselineSolver.ts)
for a worked example (DFS exploration + connectivity graph), and
[`src/participant/catalog.ts`](../src/participant/catalog.ts) to register
additional controllers for the UI dropdown.
