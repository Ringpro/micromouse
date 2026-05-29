import type { SimSnapshot } from '../sim/types';
import { headingToDelta } from '../sim/gridMaze';
import type { Heading } from '../sim/gridTypes';

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

function headingToAngleRad(h: Heading): number {
  // Canvas coordinates: +x right, +y down.
  // Our grid headings use N(-y), E(+x), S(+y), W(-x).
  switch (h) {
    case 'E':
      return 0;
    case 'SE':
      return Math.PI / 4;
    case 'S':
      return Math.PI / 2;
    case 'SW':
      return (3 * Math.PI) / 4;
    case 'W':
      return Math.PI;
    case 'NW':
      return (-3 * Math.PI) / 4;
    case 'N':
      return -Math.PI / 2;
    case 'NE':
      return -Math.PI / 4;
  }
}

function lerpAngle(a: number, b: number, t: number) {
  // shortest-path interpolation
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  snap: SimSnapshot,
  size: { w: number; h: number }
) {
  ctx.clearRect(0, 0, size.w, size.h);

  const pad = 18;
  const gridW = size.w - pad * 2;
  const gridH = size.h - pad * 2;

  const rows = snap.maze.height;
  const cols = snap.maze.width;

  const cell = Math.floor(Math.min(gridW / cols, gridH / rows));
  const ox = Math.floor((size.w - cell * cols) / 2);
  const oy = Math.floor((size.h - cell * rows) / 2);

  // Maze background grid
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = ox + c * cell;
      const y = oy + r * cell;
      ctx.fillStyle = 'rgba(255,255,255,0.02)';
      ctx.fillRect(x, y, cell, cell);
      ctx.strokeRect(x, y, cell, cell);
    }
  }

  // Edge walls
  ctx.save();
  ctx.translate(ox, oy);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
  const w = snap.maze.walls[r]?.[c];
      if (!w) continue;

      const x = c * cell;
      const y = r * cell;

      // N
  if (w.N) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + cell, y);
        ctx.stroke();
      }
      // E
  if (w.E) {
        ctx.beginPath();
        ctx.moveTo(x + cell, y);
        ctx.lineTo(x + cell, y + cell);
        ctx.stroke();
      }
      // S
  if (w.S) {
        ctx.beginPath();
        ctx.moveTo(x, y + cell);
        ctx.lineTo(x + cell, y + cell);
        ctx.stroke();
      }
      // W
  if (w.W) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + cell);
        ctx.stroke();
      }
    }
  }

  ctx.restore();

  // Start/goal
  drawCellOutline(ctx, snap.maze.start, { ox, oy, cell }, 'rgba(103, 232, 249, 0.75)');
  drawCellOutline(ctx, snap.maze.goal, { ox, oy, cell }, 'rgba(34, 197, 94, 0.75)');

  // Mouse (render-time interpolation)
  const rr = 0.28 * cell;

  // We let the discrete sim state remain authoritative, and render in-between based on action progress.
  // Remaining goes from duration -> 0; so progress is 1 - remaining/duration.
  let t = 1;
  let dxCells = 0;
  let dyCells = 0;
  let angle = headingToAngleRad(snap.mouse.heading);

  if (snap.action) {
    const a = snap.action.action;

    // Mirror simulator duration rules so interpolation lines up.
    const duration =
      a.type === 'turnLeft90' || a.type === 'turnRight90'
        ? 0.18
        : a.type === 'turnLeft45' || a.type === 'turnRight45'
          ? 0.12
        : a.type === 'moveForward'
          ? 0.22 * a.n * 2
          : 0.22 * a.n;

    t = duration > 0 ? clamp01(1 - snap.action.remaining / duration) : 1;

    if (a.type === 'moveForward' || a.type === 'moveForwardHalf') {
      const steps = a.type === 'moveForward' ? a.n * 2 : a.n;
      const totalHalf = steps; // each half-step = 0.5 cells.
      const halfStart = snap.mouse.halfOffset;
      // From current center/edge, advance by t * half-steps.
      const halfProgress = Math.min(totalHalf, t * totalHalf);
      const halfTotalFromStart = halfStart + halfProgress;
      const cellsProgress = halfTotalFromStart * 0.5;
      const { dr, dc } = headingToDelta(snap.mouse.heading);
      dxCells = dc * cellsProgress;
      dyCells = dr * cellsProgress;
    }

    if (a.type === 'turnLeft90' || a.type === 'turnRight90' || a.type === 'turnLeft45' || a.type === 'turnRight45') {
      const start = headingToAngleRad(snap.mouse.heading);

      const rot = (h: Heading, dir: 'L45' | 'R45' | 'L90' | 'R90'): Heading => {
        const order: Heading[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        const idx = order.indexOf(h);
        const step = dir === 'L45' ? -1 : dir === 'R45' ? 1 : dir === 'L90' ? -2 : 2;
        return order[(idx + step + order.length) % order.length]!;
      };

      const endHeading =
        a.type === 'turnLeft45'
          ? rot(snap.mouse.heading, 'L45')
          : a.type === 'turnRight45'
            ? rot(snap.mouse.heading, 'R45')
            : a.type === 'turnLeft90'
              ? rot(snap.mouse.heading, 'L90')
              : rot(snap.mouse.heading, 'R90');
      const end = headingToAngleRad(endHeading);
      angle = lerpAngle(start, end, t);
    }
  }

  const mx = ox + (snap.mouse.cell.c + 0.5 + dxCells) * cell;
  const my = oy + (snap.mouse.cell.r + 0.5 + dyCells) * cell;

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(mx, my, rr, 0, Math.PI * 2);
  ctx.fill();

  // Heading indicator
  ctx.strokeStyle = 'rgba(255, 99, 132, 0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mx, my);
  ctx.lineTo(mx + Math.cos(angle) * rr * 1.2, my + Math.sin(angle) * rr * 1.2);
  ctx.stroke();

  // HUD
  ctx.fillStyle = 'rgba(231, 236, 255, 0.92)';
  ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.fillText(`Tick: ${snap.tick}`, 14, 18);
  ctx.fillText(`State: ${snap.status}`, 14, 34);
  ctx.fillText(
    `Pose: (${snap.mouse.cell.r}, ${snap.mouse.cell.c}) half=${snap.mouse.halfOffset} heading=${snap.mouse.heading}`,
    14,
    50
  );
  if (snap.action) {
    ctx.fillText(`Action: ${snap.action.action.type} remaining=${snap.action.remaining.toFixed(2)}s`, 14, 66);
  }
  ctx.fillText(`Score: ${snap.score.toFixed(0)}`, 14, 82);
}

function drawCellOutline(
  ctx: CanvasRenderingContext2D,
  cellPos: { r: number; c: number },
  grid: { ox: number; oy: number; cell: number },
  color: string
) {
  const x = grid.ox + cellPos.c * grid.cell;
  const y = grid.oy + cellPos.r * grid.cell;

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 2, y + 2, grid.cell - 4, grid.cell - 4);
}
