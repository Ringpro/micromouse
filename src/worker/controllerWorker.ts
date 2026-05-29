import type { GridMaze, MouseAction, MousePose } from '../sim/gridTypes';
import type { ControllerStepInput } from '../sim/types';
import type { MouseController } from '../participant/MyController';
import { getControllerById } from '../participant/catalog';
import { createMouseApi } from '../sim/mouseApi';

type WorkerRequest =
  | { type: 'init' }
  | { type: 'setController'; controllerId: string }
  | { type: 'step'; requestId: number; input: ControllerStepInput; maze: GridMaze; pose: MousePose }
  | { type: 'ping' };

type WorkerResponse =
  | { type: 'ready' }
  | { type: 'pong' }
  | { type: 'action'; requestId: number; action: MouseAction | null }
  | { type: 'error'; message: string };

function post(msg: WorkerResponse) {
  (self as unknown as Worker).postMessage(msg);
}

let active: MouseController = getControllerById('my');

(self as unknown as Worker).onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;

  try {
    if (msg.type === 'ping') {
      post({ type: 'pong' });
      return;
    }

    if (msg.type === 'init') {
      active.init?.();
      post({ type: 'ready' });
      return;
    }

    if (msg.type === 'setController') {
      active = getControllerById(msg.controllerId);
      post({ type: 'ready' });
      return;
    }

    if (msg.type === 'step') {
      const mouse = createMouseApi(() => ({ maze: msg.maze, pose: msg.pose }));
      const action = active.step(mouse);
      post({ type: 'action', requestId: msg.requestId, action: (action ?? null) as MouseAction | null });
      return;
    }

    post({ type: 'error', message: 'Unknown message' });
  } catch (e) {
    post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
  }
};
