import type { MouseController } from './MyController';
import { controller as myController } from './MyController';
import { createBaselineSolver } from './baselineSolver';

/**
 * Controller registry: add more controllers here.
 *
 * - Keep `my` pointing to `MyController.ts` so participants only edit one file.
 * - You can add more controllers (baselines, demos, previous winners, etc.)
 */
export const CONTROLLERS: Array<{ id: string; name: string; controller: MouseController }> = [
  { id: 'my', name: 'MyController (edit me)', controller: myController },
  {
    id: 'solver',
    name: 'Baseline: Explorer + BFS-ish',
    controller: createBaselineSolver(),
  },
  {
    id: 'forward',
    name: 'Baseline: Go forward',
    controller: {
      step(mouse) {
        if (mouse.distFront() > 0) return mouse.moveForward();
        return mouse.turnLeft();
      },
    },
  },
  {
    id: 'right-hand',
    name: 'Baseline: Right-hand wall follower',
    controller: (() => {
      let pendingMove = false;
      let turnAroundStep: 0 | 1 = 0;

      return {
        init() {
          pendingMove = false;
          turnAroundStep = 0;
        },
        step(mouse) {
          // Proper right-hand wall follower for grid mazes:
          // If right is open: turn right, then move forward.
          // Else if front is open: move forward.
          // Else if left is open: turn left, then move forward.
          // Else: turn around.

          if (mouse.goalState() === 'here') return;

          // If we turned last step intending to move, try the move now.
          if (pendingMove) {
            pendingMove = false;
            if (mouse.distFront() > 0) return mouse.moveForward();
            // If blocked, fall through and re-evaluate.
          }

          // Handle 180° turn across two steps.
          if (turnAroundStep === 1) {
            turnAroundStep = 0;
            return mouse.turnRight();
          }

          if (mouse.distRight() > 0) {
            pendingMove = true;
            return mouse.turnRight();
          }
          if (mouse.distFront() > 0) {
            return mouse.moveForward();
          }
          if (mouse.distLeft() > 0) {
            pendingMove = true;
            return mouse.turnLeft();
          }

          // Dead end: start a 180°
          turnAroundStep = 1;
          return mouse.turnRight();
        },
      } satisfies MouseController;
    })(),
  },
];

export function getControllerById(id: string): MouseController {
  const found = CONTROLLERS.find((c) => c.id === id);
  return found?.controller ?? CONTROLLERS[0]!.controller;
}
