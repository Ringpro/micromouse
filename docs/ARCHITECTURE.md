# Architecture

## Overview

The app is a single-page Vite + TypeScript application. There is **no backend**.
Everything runs in the browser: the simulation, the renderer, and the
participant's controller (sandboxed in a Web Worker).

```
┌─────────────────────────────────────────────────────────────┐
│ Browser                                                       │
│                                                               │
│  UI thread                              Worker thread         │
│  ┌───────────────────────────┐          ┌──────────────────┐  │
│  │ ui/ (app, store,          │  step()  │ worker/          │  │
│  │      renderer, renderLoop)│ ───────► │ controllerWorker │  │
│  │                           │          │                  │  │
│  │ sim/ (simulator,          │ ◄─────── │  participant/    │  │
│  │      gridMaze, mouseApi,  │  action  │  MyController    │  │
│  │      pure movement logic) │          │  (sandboxed)     │  │
│  └───────────────────────────┘          └──────────────────┘  │
│            │                                                   │
│            ▼                                                   │
│      mazes/ (catalog + bundled .txt, parsed at build time)    │
└─────────────────────────────────────────────────────────────┘
```

## Source layout

| Path | Responsibility |
| --- | --- |
| `src/main.ts` | Entry point; mounts the app onto `#app`. |
| `src/sim/` | The simulator and all pure simulation logic. |
| `src/ui/` | Canvas renderer, controls, store, render loop. |
| `src/participant/` | `MyController.ts` (the one file teams edit) + baseline controllers + the controller registry. |
| `src/worker/` | Web Worker that runs the controller off the main thread. |
| `src/mazes/` | Maze catalog + bundled `.txt` mazes (globbed at build time). |
| `tests/` | Vitest unit tests for movement, sensors, and controllers. |

## Key modules

### `sim/` — the simulation core

The simulator is organized as three layers: a **pure deterministic core**, a
**runner** that turns a controller into a replay, and a **playback** layer.

- **`gridTypes.ts`** — the participant-facing contract: `Mouse`, `MouseAction`,
  `GridMaze`, `MousePose`, `Heading`. This is the canonical API surface (see
  [MOUSE_API.md](./MOUSE_API.md)).
- **`gridMaze.ts`** — maze parsing (all formats) and pure heading/wall helpers
  (`headingLeft/Right/45`, `headingToDelta`, `wallAt`).
- **`core.ts`** — the pure deterministic core: `step(maze, state, action)`,
  `sense`/goal/crash logic, and `actionCost`. No browser dependencies. Given a
  maze, a state, and an action it always produces the same next state.
- **`replay.ts`** — `simulate(maze, controller)` drives the controller against
  the core to produce a serializable **`Replay`** (frames + result + cost).
  Pure and synchronous; runs in the Worker, in Node tests, or headless.
- **`mouseApi.ts`** — builds the `Mouse` object handed to controllers. Pure: it
  reads a state snapshot and computes sensor values; no browser dependency.
- **`timing.ts`** — `actionDurationSeconds`, a presentation-only helper shared
  by playback and the renderer so their interpolation stays in lockstep.
- **`simulator.ts`** — the **playback engine**. It asks the Worker to compute a
  `Replay`, then animates it at the chosen speed. Speed affects playback only,
  never the result. Preserves the `SimSnapshot` shape the UI/renderer expect.

### `ui/` — presentation

- **`store.ts`** — UI state (selected maze/controller, event log, speed).
- **`renderer.ts`** — draws the maze, walls, and mouse onto a canvas.
- **`renderLoop.ts` / `app.ts`** — wire controls to the simulator and drive
  rendering. Visual layout mirrors the mockups in `ui-design/`.

### `worker/` — the sandbox

On a **run** request the Worker simulates the *entire* run with `simulate()`
and posts back a complete `Replay`. Benefits:

- A participant's heavy computation cannot freeze the UI — it runs off-thread.
- If a controller hangs inside a single `step()`, the playback engine's
  run-timeout terminates and recreates the Worker.
- The Worker is effectively a headless engine already, which is the shape Phase
  2 needs (see [ROADMAP.md](./ROADMAP.md)).

## Sandbox & fairness

A controller only ever receives the `Mouse` API (sensors + actions). It cannot
read ground truth — the wall map or the goal coordinates — through it:

- The maze is a private local inside `simulate()`; it is captured in the
  `Mouse` closure as behavior, never exposed as data. `goalState()` returns only
  `here` / `not-here`, never coordinates.
- This boundary is locked by a regression test (`tests/sandbox.test.ts`).

Scope of the guarantee (Phase 1): the controller is bundled client-side, so a
participant *could* import other modules (e.g. the maze catalog) in their own
code. True isolation of untrusted submissions is a Phase 2 concern (server-side
execution). Within the intended "edit `MyController.ts`" workflow, the sensor
boundary holds.

> Note: an earlier design `postMessage`'d the full maze (walls + goal) into the
> Worker on *every step*, where controller code could read it. The pure-core
> refactor removed that: the controller now runs *inside* the Worker against the
> `Mouse` API, and the maze crosses the boundary once per run as data the
> controller cannot reach.

## The pure-core seam (important for the roadmap)

The simulation logic is split into two layers:

- **Pure layer** — `core.ts`, `replay.ts`, `gridMaze.ts`, `mouseApi.ts`. No
  `window`, `Worker`, `requestAnimationFrame`, or DOM. Given a maze + a
  controller it deterministically produces a `Replay`.
- **Glue layer** — the Worker plumbing and the animation/playback in
  `simulator.ts` (`requestAnimationFrame`) plus `timing.ts`.

Keeping this seam clean is a deliberate constraint: the pure layer already runs
**headless** (it runs unchanged in the Worker and in Node tests), so it can
later power a hosted, multi-language competition platform — e.g. a Node process
speaking a stdin/stdout protocol — without rewriting the simulator. See
[ROADMAP.md](./ROADMAP.md).

**Guideline:** never import browser globals into the pure layer, and keep
`Mouse` (in `gridTypes.ts`) as a stable, versioned contract.

## Determinism

A run is a pure function of `(maze, controller)`: `simulate()` produces an
identical `Replay` for the same inputs on any machine (there is a test for
this). Two rules keep it that way:

- Animation timing (`timing.ts`, wall-clock `dt` in `simulator.ts`) affects only
  *visuals* — never the simulated outcome.
- Scoring is derived from actions, not elapsed time: `actionCost` in `core.ts`
  (1 per half-step moved, 1 per turn). See [SIMULATION_MODEL.md](./SIMULATION_MODEL.md).

## Build & tooling

- **Vite** for dev server and production bundling.
- **TypeScript** in strict mode (`tsconfig.app.json`), typecheck-only (no emit).
- **Vitest** for unit tests.
- **ESLint + Prettier** for lint/format.

See [CONTRIBUTING.md](../CONTRIBUTING.md) for the developer workflow.
