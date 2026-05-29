import type { Mouse, MouseAction } from '../sim/gridTypes';

export type MouseController = {
  init?: () => void;
  step: (mouse: Mouse) => MouseAction | void;
};

/**
 * This is the only file hackathon teams should edit.
 *
 * Tips:
 * - Start with a wall follower (left-hand or right-hand rule)
 * - Then upgrade to mapping + shortest path (flood fill, BFS)
 */
export const controller: RobotController = {
  step(mouse) {
    // Simple right-hand rule wall follower on the discrete API.
    // If you can go right, turn right. Else if you can go forward, go forward. Else turn left.
    if (mouse.distRight() > 0) return mouse.turnRight();
    if (mouse.distFront() > 0) return mouse.moveForward();
    return mouse.turnLeft();
  },
};

// Back-compat alias for older imports in the project (we'll update them gradually).
export type RobotController = MouseController;
