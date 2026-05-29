# Contributing

Thanks for helping improve the Micromouse Web Simulator! This guide covers the
developer workflow. For the project's design rules and the constraints that keep
it maintainable, read [AGENTS.md](AGENTS.md) and the specs in [`docs/`](docs/).

## Setup

Requires [Node.js](https://nodejs.org/) (LTS).

```bash
npm install
npm run dev
```

## Development workflow

Before opening a pull request, make sure all checks pass:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Format your changes with `npm run format`.

## Project layout

See the structure table in the [README](README.md#project-structure) and the
module breakdown in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). In short:

- `src/sim/` — the simulator and pure simulation logic (the core).
- `src/ui/` — rendering and controls.
- `src/participant/` — the controller participants edit, plus baselines.
- `src/worker/` — the Web Worker sandbox.
- `src/mazes/` — maze catalog and bundled mazes.

## Design rules (please respect these)

These keep the project simple and the core reusable:

1. **Keep the participant surface tiny.** Teams should only need to edit
   `src/participant/MyController.ts`.
2. **Don't import browser globals into the pure simulation layer** (`src/sim/`
   pure helpers). This portability is deliberate — see
   [docs/ROADMAP.md](docs/ROADMAP.md).
3. **Treat the `Mouse` API (`src/sim/gridTypes.ts`) as a versioned contract.**
   Update [docs/MOUSE_API.md](docs/MOUSE_API.md) in the same change.
4. **Keep simulation deterministic.** Timing may affect visuals only.
5. **Update the relevant `docs/` file when you change behavior.**

## Common contributions

### Add a controller

Implement a `MouseController` and register it in
[`src/participant/catalog.ts`](src/participant/catalog.ts) so it appears in the
UI dropdown. See [docs/MOUSE_API.md](docs/MOUSE_API.md).

### Add mazes

Drop `.txt` files into `src/mazes/bundled/**`, or add an entry to
[`src/mazes/catalog.ts`](src/mazes/catalog.ts) using any supported format. See
[docs/MAZE_FORMATS.md](docs/MAZE_FORMATS.md).

### Change the simulator

Read [docs/SIMULATION_MODEL.md](docs/SIMULATION_MODEL.md) first. Prefer small,
pure, unit-testable helpers, and add or update tests in `tests/`.

## Tests

Tests use [Vitest](https://vitest.dev/). The simulator uses a browser `Worker`,
so prefer testing the pure helpers (movement, sensors, controllers) rather than
instantiating the full simulator.

## Commit & PR

- Keep commits focused; write clear messages.
- Ensure the four checks above pass.
- Fill out the pull request template.
