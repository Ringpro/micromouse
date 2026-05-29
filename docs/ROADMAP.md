# Roadmap

This project is intentionally a **simple, local, browser-only simulator today**,
with a deliberate path to grow into a **hosted, multi-team competition platform**
later. This document captures that phased plan and the decisions behind it.

## Guiding principle

Start simple now; keep the option open to evolve. The single most important
technical constraint is the **pure-core seam** described in
[ARCHITECTURE.md](./ARCHITECTURE.md): the simulation logic stays free of browser
globals so it can later run headless. Every change should respect that seam.

## Phase 1 — Local simulator (current)

A single Vite + TypeScript app. Participants edit one controller file and run it
in the browser against bundled mazes. No backend, no accounts.

**Status: in place.**

### Near-term hardening (do these while still in Phase 1)

These are cheap now and painful to retrofit later:

- [x] **Deterministic scoring.** Wall-clock scoring replaced with action-cost
      scoring (`actionCost` in `core.ts`). See [SIMULATION_MODEL.md](./SIMULATION_MODEL.md).
- [x] **Extract a pure `step(maze, state, action) → { state, events }` reducer**
      (`core.ts`). `simulator.ts` is now playback-only; the run is computed by
      the pure layer.
- [x] **Freeze a serializable replay/record format** — `Replay`/`ReplayFrame`
      in `replay.ts`, produced by `simulate()` and animated by the playback layer.
- [ ] Keep the `Mouse` contract in `gridTypes.ts` versioned and stable.
- [ ] Persist/export `Replay` to a file (the format exists; wiring is pending).

> The three checked items above were the keystone refactor: the simulation core
> is now pure, deterministic, replay-producing, and unit-tested — and already
> runs headless inside the Worker, which is the shape Phase 2 reuses.

## Phase 2 — Hosted competition platform (future)

Goal: teams sign up, upload a bot, runs execute server-side against hidden
mazes, results land on a leaderboard. This is a separate, larger effort and is
**not** started yet.

### Intended shape

- **Reuse the Phase 1 simulator as the authoritative engine**, run headless in a
  Node process that speaks a line-based stdin/stdout protocol to the uploaded
  bot. Do **not** maintain a second simulator implementation.
- The browser app remains the fast **local practice sandbox**; the platform
  handles official scored runs. Both share the same simulation core, so behavior
  cannot drift.
- Language-agnostic bots become possible because the bot runs as a subprocess
  behind the protocol, not as in-browser TypeScript.

### Likely building blocks

- Auth / teams.
- Upload + validation pipeline.
- Containerized run execution (local Docker first, cloud jobs later).
- Persistent run records + artifact (replay) storage.
- Scoring, ranking, leaderboard.

### Why not now

Phase 2 is a much bigger project with infrastructure, security, and persistence
concerns. Phasing lets the simulator deliver value immediately while keeping the
door open. The Phase 1 hardening items above are what keep that door cheap to
walk through.

## Non-goals (both phases)

- Continuous motor/physics simulation — the model is discrete by design.
- Competing with full-featured desktop simulators on breadth of features; the
  edge here is low friction and a clean, reusable core.
