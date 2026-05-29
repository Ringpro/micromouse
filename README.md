# Micromouse Web Simulator

A browser-based [Micromouse](https://en.wikipedia.org/wiki/Micromouse) simulator
for hackathons, workshops, and classes. Write a maze-solving robot controller in
TypeScript, press **Run**, and watch it solve real competition mazes — no
backend, no install beyond Node.

> **Edit one file** — [`src/participant/MyController.ts`](src/participant/MyController.ts) —
> implement `step(mouse)`, and you're racing.

## Quick start

Requires [Node.js](https://nodejs.org/) (LTS).

```bash
npm install
npm run dev
```

Open the URL shown in the terminal. The simulator starts with a baseline
controller already running. Edit `src/participant/MyController.ts`, then press
**Run**.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server. |
| `npm run build` | Typecheck and produce a production build. |
| `npm run preview` | Preview the production build. |
| `npm run test` | Run unit tests (Vitest). |
| `npm run test:watch` | Run tests in watch mode. |
| `npm run typecheck` | TypeScript typecheck (no emit). |
| `npm run lint` | ESLint. |
| `npm run format` | Format with Prettier. |

## Writing a controller

A controller returns one action per `step()` using the `mouse` API:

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

The mouse exposes ToF-style distance sensors (`distFront/Left/Right/Back`, in
half-steps), a `goalState()` hint, and actions (`moveForward`, `moveForwardHalf`,
`turnLeft/Right`, `turnLeft45/Right45`). Full contract:
**[docs/MOUSE_API.md](docs/MOUSE_API.md)**.

To compare against baselines, pick a different controller in the UI dropdown.
Add your own in [`src/participant/catalog.ts`](src/participant/catalog.ts).

## Project structure

```
src/
  main.ts            Entry point
  sim/               Simulator + pure simulation logic (the core)
  ui/                Canvas renderer, controls, store, render loop
  participant/       MyController.ts (edit me) + baselines + registry
  worker/            Web Worker sandbox for the controller
  mazes/             Maze catalog + bundled .txt mazes
tests/               Vitest unit tests
docs/                Specifications (source of truth)
ui-design/           Static HTML UI mockups (reference only)
```

## How it works

- The simulation is **discrete and deterministic** — grid cells with edge walls,
  stepwise motion, clear crash reasons.
- The participant's controller runs in a **Web Worker** so it can't freeze the
  UI, with a per-step timeout.
- Mazes come from a catalog supporting several input formats, plus a large
  bundled library of real competition mazes.

See **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** and
**[docs/SIMULATION_MODEL.md](docs/SIMULATION_MODEL.md)** for details.

## Mazes

Multiple input formats are supported (`mazefiles`, `mms-map`, `mms-num`,
`edges`, `grid`), and you can bundle your own by dropping `.txt` files into
`src/mazes/bundled/`. See **[docs/MAZE_FORMATS.md](docs/MAZE_FORMATS.md)**.

## Documentation

| Doc | Contents |
| --- | --- |
| [PRODUCT_SPEC](docs/PRODUCT_SPEC.md) | Vision, target users, scope, success criteria. |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | Modules, data flow, the pure-core seam, tooling. |
| [MOUSE_API](docs/MOUSE_API.md) | The controller contract (sensors + actions). |
| [SIMULATION_MODEL](docs/SIMULATION_MODEL.md) | Discrete movement, diagonals, crashes, scoring. |
| [MAZE_FORMATS](docs/MAZE_FORMATS.md) | Maze input formats and bundling. |
| [ROADMAP](docs/ROADMAP.md) | Phased plan toward a hosted competition platform. |

For contributors and coding agents: [CONTRIBUTING.md](CONTRIBUTING.md) and
[AGENTS.md](AGENTS.md).

## Roadmap

This is intentionally a simple, local simulator today, built so it can later
grow into a hosted, multi-team competition platform without rewriting the
simulation core. See **[docs/ROADMAP.md](docs/ROADMAP.md)**.

## License

[MIT](LICENSE).
