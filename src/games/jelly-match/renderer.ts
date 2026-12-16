import { CRITTER_OUTLINE } from '../../shared/critters/drawCritter';
import type { JellyBoard } from './engine';
import {
  BOARD_COLS,
  BOARD_H,
  BOARD_ROWS,
  BOARD_W,
  BOARD_X,
  BOARD_Y,
  CELL_PX,
  JELLY_CANVAS_H,
  JELLY_CANVAS_W,
  JELLY_FLAVORS,
  type GridCoord,
  type JellyBeamFx,
  type JellyFloatText,
  type JellyParticle,
  type JellyTile,
} from './types';

function drawJellyBodyPath(
  ctx: CanvasRenderingContext2D,
  shape: (typeof JELLY_FLAVORS)[number]['shape'],
  r: number,
): void {
  ctx.beginPath();
  if (shape === 'cube') {
    ctx.roundRect(-r * 0.92, -r * 0.88, r * 1.84, r * 1.76, 11);
  } else if (shape === 'heart') {
    ctx.moveTo(0, r * 0.92);
    ctx.bezierCurveTo(-r * 1.15, r * 0.35, -r * 1.05, -r * 0.95, -r * 0.35, -r * 0.92);
    ctx.quadraticCurveTo(0, -r * 0.62, 0, -r * 0.56);
    ctx.quadraticCurveTo(0, -r * 0.62, r * 0.35, -r * 0.92);
    ctx.bezierCurveTo(r * 1.05, -r * 0.95, r * 1.15, r * 0.35, 0, r * 0.92);
  } else if (shape === 'star') {
    const spikes = 6;
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i * Math.PI) / spikes - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 1.02 : r * 0.78;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (shape === 'leaf') {
    // Plump rounded dome with cute bunny-mint ear bumps
    ctx.roundRect(-r * 0.92, -r * 0.76, r * 1.84, r * 1.64, 15);
  } else if (shape === 'crown') {
    // Berry scalloped dome
    ctx.moveTo(-r * 0.88, r * 0.32);
    ctx.quadraticCurveTo(-r * 0.96, -r * 0.55, -r * 0.45, -r * 0.84);
    ctx.quadraticCurveTo(0, -r * 1.08, r * 0.45, -r * 0.84);
    ctx.quadraticCurveTo(r * 0.96, -r * 0.55, r * 0.88, r * 0.32);
    ctx.quadraticCurveTo(r * 0.78, r * 0.92, 0, r * 0.92);
    ctx.quadraticCurveTo(-r * 0.78, r * 0.92, -r * 0.88, r * 0.32);
    ctx.closePath();
  } else {
    // Round tangerine puff
    ctx.ellipse(0, r * 0.04, r * 0.94, r * 0.88, 0, 0, Math.PI * 2);
  }
}

export function drawSingleJelly(
  ctx: CanvasRenderingContext2D,
  tile: JellyTile,
  cx: number,
  cy: number,
  elapsedTime: number,
  isSelected: boolean,
  isClearing: boolean,
): void {
  const scale = tile.scale * (isSelected ? 1.09 + Math.sin(elapsedTime * 8) * 0.04 : 1);
  if (scale <= 0.02) return;

  const wobble = Math.sin(elapsedTime * 3.4 + tile.wobblePhase) * 0.03;
  const stretchX = scale * (1 + wobble);
  const stretchY = scale * (1 - wobble);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(stretchX, stretchY);
  if (isClearing) {
    ctx.globalAlpha = Math.max(0.1, tile.scale);
  }

  const r = CELL_PX * 0.38; // ~22.8px

  if (tile.special === 'rainbow') {
    // Rainbow Star Jelly!
    const spin = elapsedTime * 1.4;
    const rainbowColors = ['#FB7185', '#FB923C', '#FACC15', '#34D399', '#38BDF8', '#A78BFA'];

    // Soft outer halo
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2);
    ctx.fill();

    // 6 rainbow pie wedges inside star-orb
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 6; i++) {
      const a0 = spin + (i * Math.PI) / 3;
      const a1 = a0 + Math.PI / 3 + 0.04;
      ctx.fillStyle = rainbowColors[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r * 1.15, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Outer dark outline
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
    ctx.stroke();

    // Inner white star crest
    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 0.56 : r * 0.27;
      const sx = Math.cos(ang) * rad;
      const sy = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute starry eyes
    ctx.fillStyle = CRITTER_OUTLINE;
    ctx.beginPath();
    ctx.arc(-4.2, -1, 1.8, 0, Math.PI * 2);
    ctx.arc(4.2, -1, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 1.5, 3.2, 0.2, Math.PI - 0.2);
    ctx.stroke();

    ctx.restore();
    return;
  }

  const meta = JELLY_FLAVORS[tile.flavor];

  // Cute accent ears/stem behind main body for distinct silhouettes
  if (meta.shape === 'leaf') {
    ctx.fillStyle = '#10B981';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(-8, -r * 0.85, 5, 8, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(8, -r * 0.85, 5, 8, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (meta.shape === 'round') {
    ctx.fillStyle = '#22C55E';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(3, -r * 0.94, 6.5, 4, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (meta.shape === 'crown') {
    ctx.fillStyle = '#C4B5FD';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-7, -r * 0.78);
    ctx.lineTo(-4, -r * 1.12);
    ctx.lineTo(0, -r * 0.88);
    ctx.lineTo(4, -r * 1.12);
    ctx.lineTo(7, -r * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Drop shadow inside cell
  ctx.fillStyle = 'rgba(43, 30, 26, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.86, r * 0.76, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main jelly body
  drawJellyBodyPath(ctx, meta.shape, r);
  const grad = ctx.createLinearGradient(0, -r, 0, r);
  grad.addColorStop(0, meta.fill);
  grad.addColorStop(1, meta.darkFill);
  ctx.fillStyle = grad;
  ctx.fill();

  // Striped overlay clipped cleanly to body
  if (tile.special === 'striped-h' || tile.special === 'striped-v') {
    ctx.save();
    drawJellyBodyPath(ctx, meta.shape, r);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
    if (tile.special === 'striped-h') {
      for (let sy = -r; sy <= r; sy += 9) {
        ctx.fillRect(-r * 1.2, sy - 2.2, r * 2.4, 4.4);
      }
    } else {
      for (let sx = -r; sx <= r; sx += 9) {
        ctx.fillRect(sx - 2.2, -r * 1.2, 4.4, r * 2.4);
      }
    }
    ctx.restore();
  }

  // Crisp cartoon outline
  drawJellyBodyPath(ctx, meta.shape, r);
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.7;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Crisp top gloss arc
  ctx.fillStyle = meta.highlight;
  ctx.globalAlpha = isClearing ? 0.45 : 0.78;
  ctx.beginPath();
  ctx.ellipse(-r * 0.28, -r * 0.44, r * 0.34, r * 0.14, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = isClearing ? Math.max(0.1, tile.scale) : 1;

  // Expressive jelly face
  const eyeY = -1.5;
  ctx.fillStyle = CRITTER_OUTLINE;
  if (meta.shape === 'heart') {
    // Cheerful wink left eye + round right eye
    ctx.lineWidth = 2.1;
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-5.5, eyeY, 2.5, Math.PI + 0.2, -0.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(5.5, eyeY, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(-5.5, eyeY, 2.3, 0, Math.PI * 2);
    ctx.arc(5.5, eyeY, 2.3, 0, Math.PI * 2);
    ctx.fill();
    // Little white eye shine
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-6.2, eyeY - 0.8, 0.9, 0, Math.PI * 2);
    ctx.arc(4.8, eyeY - 0.8, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cheek blushes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-8.5, eyeY + 3.6, 2.8, 1.7, 0, 0, Math.PI * 2);
  ctx.ellipse(8.5, eyeY + 3.6, 2.8, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Happy mouth
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, eyeY + 2.5, 3.6, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Direction indicator badge for Striped jellies (non-hue-only affordance!)
  if (tile.special === 'striped-h' || tile.special === 'striped-v') {
    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (tile.special === 'striped-h') {
      ctx.roundRect(-11, r * 0.42, 22, 11, 5);
    } else {
      ctx.roundRect(r * 0.42, -11, 11, 22, 5);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = CRITTER_OUTLINE;
    if (tile.special === 'striped-h') {
      // Left & Right tiny triangles
      ctx.beginPath();
      ctx.moveTo(-8, r * 0.42 + 5.5);
      ctx.lineTo(-3.5, r * 0.42 + 2.5);
      ctx.lineTo(-3.5, r * 0.42 + 8.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8, r * 0.42 + 5.5);
      ctx.lineTo(3.5, r * 0.42 + 2.5);
      ctx.lineTo(3.5, r * 0.42 + 8.5);
      ctx.closePath();
      ctx.fill();
    } else {
      // Up & Down tiny triangles
      ctx.beginPath();
      ctx.moveTo(r * 0.42 + 5.5, -8);
      ctx.lineTo(r * 0.42 + 2.5, -3.5);
      ctx.lineTo(r * 0.42 + 8.5, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.42 + 5.5, 8);
      ctx.lineTo(r * 0.42 + 2.5, 3.5);
      ctx.lineTo(r * 0.42 + 8.5, 3.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawJellyBoardScene(
  ctx: CanvasRenderingContext2D,
  board: JellyBoard,
  selected: GridCoord | null,
  cursor: GridCoord | null,
  hintPair: [GridCoord, GridCoord] | null,
  clearingSet: Set<string>,
  elapsedTime: number,
  beams: JellyBeamFx[],
  particles: JellyParticle[],
  floatTexts: JellyFloatText[],
  shuffleBannerTimer: number,
): void {
  // Soft Rose-Cream Bakery Backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, JELLY_CANVAS_H);
  bg.addColorStop(0, '#FFF5F7');
  bg.addColorStop(1, '#FFE4E6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, JELLY_CANVAS_W, JELLY_CANVAS_H);

  // Outer tray shadow & solid board base
  ctx.fillStyle = '#2B1E1A';
  ctx.beginPath();
  ctx.roundRect(BOARD_X - 8, BOARD_Y - 4, BOARD_W + 16, BOARD_H + 16, 20);
  ctx.fill();

  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(BOARD_X - 8, BOARD_Y - 8, BOARD_W + 16, BOARD_H + 16, 20);
  ctx.fill();
  ctx.stroke();

  // 8x8 subtle checkerboard cells
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H, 12);
  ctx.clip();
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#FFF1F2';
      ctx.fillRect(BOARD_X + c * CELL_PX, BOARD_Y + r * CELL_PX, CELL_PX, CELL_PX);
    }
  }
  ctx.restore();

  ctx.strokeStyle = '#FECDD3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H, 12);
  ctx.stroke();

  // Hint highlights
  if (hintPair) {
    const pulse = 0.55 + Math.sin(elapsedTime * 7) * 0.35;
    for (const h of hintPair) {
      const hx = BOARD_X + h.c * CELL_PX;
      const hy = BOARD_Y + h.r * CELL_PX;
      ctx.save();
      ctx.fillStyle = `rgba(250, 204, 21, ${0.28 * pulse})`;
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(hx + 3, hy + 3, CELL_PX - 6, CELL_PX - 6, 12);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Selected tile highlight
  if (selected) {
    const sx = BOARD_X + selected.c * CELL_PX;
    const sy = BOARD_Y + selected.r * CELL_PX;
    ctx.save();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(sx + 3, sy + 3, CELL_PX - 6, CELL_PX - 6, 13);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Jellies clipped nicely to board interior + subtle top entry headroom
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(BOARD_X - 2, BOARD_Y - 10, BOARD_W + 4, BOARD_H + 14, 14);
  ctx.clip();

  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const tile = board[r][c];
      if (!tile) continue;
      const cx = BOARD_X + (c + tile.offsetX + 0.5) * CELL_PX;
      const cy = BOARD_Y + (r + tile.offsetY + 0.5) * CELL_PX;
      const isSel = selected?.r === r && selected?.c === c;
      const isClr = clearingSet.has(`${r},${c}`);
      drawSingleJelly(ctx, tile, cx, cy, elapsedTime, isSel, isClr);
    }
  }

  // Special beams (Striped & Rainbow rays)
  for (const beam of beams) {
    const t = Math.max(0, Math.min(1, beam.life / beam.maxLife));
    ctx.save();
    ctx.globalAlpha = t;
    ctx.lineCap = 'round';
    if (beam.kind === 'row' || beam.kind === 'col') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 22 * t;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();

      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 9 * t;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = beam.color;
      ctx.lineWidth = 6 * t;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.4 * t;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();

  // Keyboard cursor outline (drawn over cells if active)
  if (cursor) {
    const kx = BOARD_X + cursor.c * CELL_PX;
    const ky = BOARD_Y + cursor.r * CELL_PX;
    ctx.save();
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.roundRect(kx + 4, ky + 4, CELL_PX - 8, CELL_PX - 8, 12);
    ctx.stroke();
    ctx.restore();
  }

  // Burst particles
  for (const p of particles) {
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Floating combo texts
  for (const ft of floatTexts) {
    const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 20px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2B1E1A';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // Auto-shuffle notice banner inside board
  if (shuffleBannerTimer > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(43, 30, 26, 0.86)';
    ctx.beginPath();
    ctx.roundRect(JELLY_CANVAS_W / 2 - 140, JELLY_CANVAS_H / 2 - 28, 280, 56, 16);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#FFFDF7';
    ctx.font = '800 18px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Reshuffling Jellies!', JELLY_CANVAS_W / 2, JELLY_CANVAS_H / 2);
    ctx.restore();
  }
}
