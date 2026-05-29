# CLAUDE.md

This file orients Claude Code in this repo.

**Read [AGENTS.md](./AGENTS.md) first — it is the canonical agent guide.** It
covers the project overview, repo map, hard rules (tiny participant surface,
the pure-core seam, the versioned `Mouse` contract, determinism), conventions,
and the pre-finish checks.

Deeper references live in [`docs/`](./docs/):
[PRODUCT_SPEC](./docs/PRODUCT_SPEC.md), [ARCHITECTURE](./docs/ARCHITECTURE.md),
[MOUSE_API](./docs/MOUSE_API.md), [SIMULATION_MODEL](./docs/SIMULATION_MODEL.md),
[MAZE_FORMATS](./docs/MAZE_FORMATS.md), [ROADMAP](./docs/ROADMAP.md).

Quick verification before wrapping up:

```bash
npm run typecheck && npm run lint && npm run test && npm run build
```
