import type { GridMaze } from '../sim/gridTypes';
import { getControllerById } from '../participant/catalog';
import { simulate, type Replay } from '../sim/replay';

/**
 * Controller sandbox.
 *
 * The participant's controller runs here, off the main thread. On a `run`
 * request the worker simulates the entire run with the deterministic core and
 * posts back a complete {@link Replay}. The main thread then animates that
 * replay, so a slow/heavy controller never blocks the UI. (If a controller
 * hangs inside a single `step()`, the main thread's run-timeout terminates and
 * recreates this worker.)
 */

type WorkerRequest =
  | { type: 'run'; requestId: number; maze: GridMaze; controllerId: string }
  | { type: 'ping' };

type WorkerResponse =
  | { type: 'replay'; requestId: number; replay: Replay }
  | { type: 'error'; requestId: number; message: string }
  | { type: 'pong' };

function post(msg: WorkerResponse) {
  (self as unknown as Worker).postMessage(msg);
}

(self as unknown as Worker).onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;

  if (msg.type === 'ping') {
    post({ type: 'pong' });
    return;
  }

  if (msg.type === 'run') {
    try {
      const controller = getControllerById(msg.controllerId);
      const replay = simulate(msg.maze, controller);
      post({ type: 'replay', requestId: msg.requestId, replay });
    } catch (e) {
      post({
        type: 'error',
        requestId: msg.requestId,
        message: e instanceof Error ? e.message : String(e),
      });
    }
  }
};
