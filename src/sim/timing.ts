import type { MouseAction } from './gridTypes';

/**
 * Animation duration (in seconds) for an action during playback.
 *
 * This is a PRESENTATION concern only — it controls how long the renderer
 * spends interpolating an action. It has no effect on the simulated result
 * (which is computed deterministically by the pure core). Shared by the
 * playback engine and the renderer so their interpolation stays in lockstep.
 */
export function actionDurationSeconds(a: MouseAction): number {
  switch (a.type) {
    case 'turnLeft90':
    case 'turnRight90':
      return 0.18;
    case 'turnLeft45':
    case 'turnRight45':
      return 0.12;
    case 'moveForward':
      return 0.22 * a.n * 2;
    case 'moveForwardHalf':
      return 0.22 * a.n;
  }
}
