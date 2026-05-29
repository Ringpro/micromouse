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

- **`gridTypes.ts`** — the participant-facing contract: `Mouse`, `MouseAction`,
  `GridMaze`, `MousePose`, `Heading`. This is the canonical API surface (see
  [MOUSE_API.md](./MOUSE_API.md)).
- **`gridMaze.ts`** — maze parsing (all formats) and pure heading/wall helpers
  (`headingLeft/Right/45`, `headingToDelta`, `wallAt`).
- **`mouseApi.ts`** — builds the `Mouse` object handed to controllers. Pure: it
  reads a state snapshot and computes sensor values; it has no browser
  dependency.
- **`simulator.ts`** — owns mutable run state (pose, tick, status, score), the
  action lifecycle, crash/goal detection, and the Worker + animation glue.

### `ui/` — presentation

- **`store.ts`** — UI state (selected maze/controller, event log, speed).
- **`renderer.ts`** — draws the maze, walls, and mouse onto a canvas.
- **`renderLoop.ts` / `app.ts`** — wire controls to the simulator and drive
  rendering. Visual layout mirrors the mockups in `ui-design/`.

### `worker/` — the sandbox

`controllerWorker.ts` runs `controller.step(mouse)` in a Web Worker. The UI
thread sends `{ maze, pose }` snapshots and awaits an action. Benefits:

- A participant's infinite loop or heavy computation cannot freeze the UI.
- The simulator enforces a per-step timeout (a stuck step is skipped).

## The pure-core seam (important for the roadmap)

The simulation logic is split into two layers:

- **Pure layer** — `gridMaze.ts`, `mouseApi.ts`, and the movement/crash/goal
  functions. No `window`, `Worker`, `requestAnimationFrame`, or DOM. Given a
  maze, a pose, and an action, it deterministically produces the next state.
- **Glue layer** — the Worker plumbing and the animation/timing in
  `simulator.ts` (`requestAnimationFrame`, action durations).

Keeping this seam clean is a deliberate constraint: it means the same
simulation core can later run **headless** (e.g. in a Node process speaking a
stdin/stdout protocol) to power a hosted, multi-language competition platform —
without rewriting the simulator. See [ROADMAP.md](./ROADMAP.md).

**Guideline:** never import browser globals into the pure layer, and keep
`Mouse` (in `gridTypes.ts`) as a stable, versioned contract.

## Determinism

A run is intended to be a pure function of `(maze, controller)`. Two known
caveats to be aware of when extending the code:

- Animation timing uses wall-clock `dt`; it must affect only *visuals*, never
  the simulated outcome.
- Scoring should be derived from steps/actions, not elapsed real time, so that
  results are comparable across machines and frame rates. (Tracked in
  [ROADMAP.md](./ROADMAP.md).)

## Build & tooling

- **Vite** for dev server and production bundling.
- **TypeScript** in strict mode (`tsconfig.app.json`), typecheck-only (no emit).
- **Vitest** for unit tests.
- **ESLint + Prettier** for lint/format.

See [CONTRIBUTING.md](../CONTRIBUTING.md) for the developer workflow.
