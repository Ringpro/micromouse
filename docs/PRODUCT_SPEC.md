# Product Specification

## Vision

A **browser-based Micromouse simulator** designed for short, focused events
(hackathons, workshops, classes). Participants write a maze-solving robot
controller and watch it run against real competition mazes — with zero backend,
zero install beyond Node, and a deliberately tiny surface area to learn.

## Why it exists

Real Micromouse hardware is expensive and slow to iterate on. Existing
simulators are powerful but have a steep setup curve. This project optimizes for
a different point in the design space:

- **Time-to-first-run measured in minutes**, not hours.
- **One file to edit.** Everything else (simulator, UI, renderer, sandbox,
  mazes) is infrastructure participants should not need to touch.
- **Deterministic and debuggable.** Same controller + same maze → same result.
  Crashes report a clear reason.

## Target users

| User | Needs |
| --- | --- |
| **Hackathon participant** | Write a controller, run it, iterate quickly, compare against baselines. |
| **Event organizer / instructor** | Hand out a working repo, supply mazes, keep the participant surface small. |
| **Maintainer / contributor** | Extend the simulator, add maze formats, keep the core portable. |

## Core user journey

1. Clone the repo, `npm install`, `npm run dev`.
2. Open the local URL — the simulator is already running a baseline controller.
3. Edit `src/participant/MyController.ts`.
4. Press **Run**, watch the mouse solve (or crash), read the event log.
5. Iterate: upgrade from a wall-follower to mapping + shortest-path.

## Scope

### In scope (today)

- Deterministic, discrete, Micromouse-style grid simulation.
- A small participant-facing `Mouse` API (sensors + actions).
- Web Worker sandbox so a participant's code cannot freeze the UI.
- Multiple maze input formats + a large bundled maze library.
- Canvas visualization with playback controls and an event log.
- Baseline controllers for comparison.

### Out of scope (today — see [ROADMAP.md](./ROADMAP.md))

- Accounts, teams, authentication.
- Server-side execution of uploaded bots.
- Persistent leaderboards / scored tournaments.
- Non-TypeScript controller languages.

These are intentionally deferred. The architecture keeps the simulation core
portable so they remain *possible* later without a rewrite (see
[ARCHITECTURE.md](./ARCHITECTURE.md)).

## Success criteria

- A new participant can go from clone to a modified, running controller in
  under 10 minutes.
- A controller's outcome is reproducible across runs and machines.
- A broken controller (infinite loop, illegal move) fails safely with a clear
  message and never hangs the browser.
- Organizers can add mazes by dropping `.txt` files into a folder.

## Non-goals

- Physical accuracy of motor dynamics / continuous physics. The model is
  discrete by design (see [SIMULATION_MODEL.md](./SIMULATION_MODEL.md)).
- Being a full competition platform on day one.
