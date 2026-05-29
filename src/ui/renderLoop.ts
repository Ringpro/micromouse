import type { SimulatorPublicApi } from '../sim/simulator';
import { renderScene } from './renderer';

export function renderLoop(opts: { canvas: HTMLCanvasElement; sim: SimulatorPublicApi }) {
  const ctx = opts.canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  const context = ctx;

  function frame() {
    const snapshot = opts.sim.getSnapshot();
    renderScene(context, snapshot, {
      w: opts.canvas.width,
      h: opts.canvas.height,
    });
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
