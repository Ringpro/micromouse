# GitHub Copilot Instructions

This repo is a **browser-based Micromouse simulator** (Vite + TypeScript, no
backend). Participants edit one controller file and run it against bundled
mazes.

**The canonical agent guide is [`../AGENTS.md`](../AGENTS.md). Read it first.**
It defines the repo map, the hard rules, and conventions. This file only
summarizes; `AGENTS.md` and `docs/` are the source of truth.

## Essentials

- Participants should only ever edit `src/participant/MyController.ts`. Keep that
  surface tiny.
- Never import browser globals into the pure simulation layer (`src/sim/`
  `gridMaze.ts`, `mouseApi.ts`, movement logic). Keeping it headless-portable is
  a deliberate constraint (see `docs/ROADMAP.md`).
- Treat the `Mouse` API in `src/sim/gridTypes.ts` as a versioned contract; update
  `docs/MOUSE_API.md` alongside any change.
- Keep the simulation deterministic; timing affects visuals only.
- When you change behavior, update the matching file in `docs/`.

## Verify before finishing

```bash
npm run typecheck && npm run lint && npm run test && npm run build
```
