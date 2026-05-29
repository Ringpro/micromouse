# Agent Guide

Canonical instructions for coding agents (Claude Code, Copilot, Cursor, etc.)
working in this repo. Tool-specific files (`CLAUDE.md`,
`.github/copilot-instructions.md`) point here.

## What this project is

A **browser-based Micromouse simulator** for hackathons and classes. Vite +
TypeScript, no backend. Participants edit one controller file and run it against
bundled mazes. Full context:

- [docs/PRODUCT_SPEC.md](./docs/PRODUCT_SPEC.md) — vision, users, scope.
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — modules and the pure-core seam.
- [docs/MOUSE_API.md](./docs/MOUSE_API.md) — participant-facing contract.
- [docs/SIMULATION_MODEL.md](./docs/SIMULATION_MODEL.md) — discrete movement rules.
- [docs/MAZE_FORMATS.md](./docs/MAZE_FORMATS.md) — maze input formats + bundling.
- [docs/ROADMAP.md](./docs/ROADMAP.md) — phased plan toward a hosted platform.

## Repo map

| Path | What it is |
| --- | --- |
| `src/sim/` | Simulator + pure simulation logic (the valuable core). |
| `src/ui/` | Canvas renderer, controls, store, render loop. |
| `src/participant/` | `MyController.ts` (the one file teams edit) + baselines + registry. |
| `src/worker/` | Web Worker sandbox running the controller. |
| `src/mazes/` | Maze catalog + bundled `.txt` mazes (globbed at build). |
| `tests/` | Vitest unit tests. |
| `docs/` | Specs (source of truth for intended behavior). |

## Hard rules

1. **Keep the participant surface tiny.** Teams should only ever need to edit
   `src/participant/MyController.ts`. Don't expand what they must touch.
2. **Protect the pure-core seam.** Never import browser globals (`window`,
   `document`, `Worker`, `requestAnimationFrame`) into `src/sim/`'s pure layer
   (`gridMaze.ts`, `mouseApi.ts`, movement/crash/goal logic). This portability
   is what enables Phase 2 — see [docs/ROADMAP.md](./docs/ROADMAP.md).
3. **Treat the `Mouse` API (`src/sim/gridTypes.ts`) as a versioned contract.**
   Change it deliberately and update [docs/MOUSE_API.md](./docs/MOUSE_API.md) in
   the same change.
4. **Keep the simulation deterministic.** Same maze + same controller → same
   result. Timing may affect visuals only, never simulated outcomes.
5. **Update the relevant doc when you change behavior.** Specs in `docs/` are
   the source of truth; keep them in sync with the code.

## Conventions

- TypeScript strict mode; respect `noUncheckedIndexedAccess`.
- Prefer small, pure, unit-testable helpers for movement/sensor rules.
- Controllers must be fast per `step()` — no heavy or infinite loops (the Worker
  enforces a per-step timeout).
- Note for tests: the simulator uses a browser `Worker`. Unit tests should
  target the pure helpers and avoid instantiating the full simulator unless a
  workerless mode is added.

## Before you finish

Run the full check (see [CONTRIBUTING.md](./CONTRIBUTING.md)):

```bash
npm run typecheck && npm run lint && npm run test && npm run build
```

## Known follow-ups

Tracked in [docs/ROADMAP.md](./docs/ROADMAP.md): deterministic scoring,
extracting a pure `step` reducer, and freezing a serializable replay format.
These are the cheap-now / expensive-later items — prefer doing them before
Phase 2.
