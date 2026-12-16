import { drawCritter } from '../../shared/critters/drawCritter';
import type { CharacterId, CritterAnimState, EquippedAccessories } from '../../shared/types';
import {
  BRICK_HEIGHT,
  BRICK_WIDTH,
  PADDLE_H,
  PADDLE_Y,
  type Brick,
  type BrickFloatText,
  type BrickParticle,
  type BrickTint,
  type PearlBall,
  type PowerBubble,
  type PowerKind,
} from './types';

const OUTLINE = '#2B1E1A';

const TINT_PALETTE: Record<BrickTint, { fill: string; shade: string }> = {
  rose: { fill: '#FB7185', shade: '#E11D48' },
  sunny: { fill: '#FDE047', shade: '#EAB308' },
  aqua: { fill: '#38BDF8', shade: '#0284C7' },
  mint: { fill: '#4ADE80', shade: '#16A34A' },
  violet: { fill: '#C084FC', shade: '#9333EA' },
  coral: { fill: '#FB923C', shade: '#EA580C' },
  pearl: { fill: '#F1F5F9', shade: '#94A3B8' },
};

export function drawReefBackdrop(
  ctx: CanvasRenderingContext2D,
  time: number,
  levelIndex: number,
): void {
  // Shift lagoon hues subtly across the 20 levels (day reef -> sunset lagoon -> twilight pearl grotto)
  const phase = levelIndex % 3;
  const grad = ctx.createLinearGradient(0, 0, 0, BRICK_HEIGHT);
  if (phase === 0) {
    grad.addColorStop(0, '#BAE6FD');
    grad.addColorStop(0.55, '#E0F2FE');
    grad.addColorStop(1, '#CCFBF1');
  } else if (phase === 1) {
    grad.addColorStop(0, '#FDE68A');
    grad.addColorStop(0.5, '#FCE7F3');
    grad.addColorStop(1, '#E0F2FE');
  } else {
    grad.addColorStop(0, '#A5F3FC');
    grad.addColorStop(0.55, '#DDD6FE');
    grad.addColorStop(1, '#FCE7F3');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, BRICK_WIDTH, BRICK_HEIGHT);

  // Soft diagonal underwater sunbeams
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  for (let i = 0; i < 4; i++) {
    const beamX = 85 + i * 185 + Math.sin(time * 0.45 + i) * 14;
    ctx.beginPath();
    ctx.moveTo(beamX - 24, 0);
    ctx.lineTo(beamX + 38, 0);
    ctx.lineTo(beamX + 120, BRICK_HEIGHT);
    ctx.lineTo(beamX + 32, BRICK_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Rising ambient background bubbles
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const speed = 22 + (i % 4) * 7;
    const x = ((i * 73 + Math.sin(time * 1.1 + i) * 14) % (BRICK_WIDTH - 40)) + 20;
    const rawY = BRICK_HEIGHT - ((time * speed + i * 54) % (BRICK_HEIGHT + 40));
    const r = 4 + (i % 3) * 2.5;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, rawY, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Gentle cartoon sea-floor sand wave & swaying kelp silhouettes
  ctx.save();
  ctx.fillStyle = '#99F6E4';
  for (let k = 0; k < 5; k++) {
    const kx = 46 + k * 168;
    const sway = Math.sin(time * 1.8 + k) * 9;
    ctx.beginPath();
    ctx.moveTo(kx - 10, BRICK_HEIGHT);
    ctx.quadraticCurveTo(kx - 14 + sway, BRICK_HEIGHT - 44, kx + sway, BRICK_HEIGHT - 86);
    ctx.quadraticCurveTo(kx + 16 + sway, BRICK_HEIGHT - 44, kx + 10, BRICK_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#FDE68A';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, BRICK_HEIGHT - 16);
  ctx.quadraticCurveTo(BRICK_WIDTH * 0.25, BRICK_HEIGHT - 24, BRICK_WIDTH * 0.5, BRICK_HEIGHT - 15);
  ctx.quadraticCurveTo(BRICK_WIDTH * 0.75, BRICK_HEIGHT - 6, BRICK_WIDTH, BRICK_HEIGHT - 18);
  ctx.lineTo(BRICK_WIDTH, BRICK_HEIGHT);
  ctx.lineTo(0, BRICK_HEIGHT);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawBubbleBrick(ctx: CanvasRenderingContext2D, brick: Brick): void {
  const pal = TINT_PALETTE[brick.tint];
  ctx.save();
  if (brick.hitFlash > 0) {
    ctx.translate(brick.x + brick.w / 2, brick.y + brick.h / 2);
    ctx.scale(1.06, 0.92);
    ctx.translate(-(brick.x + brick.w / 2), -(brick.y + brick.h / 2));
  }

  // Bottom shadow edge
  ctx.fillStyle = pal.shade;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(brick.x, brick.y + 3, brick.w, brick.h, 9);
  ctx.fill();
  ctx.stroke();

  // Main bubble brick face
  ctx.fillStyle = brick.hitFlash > 0 ? '#FFFFFF' : pal.fill;
  ctx.beginPath();
  ctx.roundRect(brick.x, brick.y, brick.w, brick.h - 2, 9);
  ctx.fill();
  ctx.stroke();

  // Cartoon highlight shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.roundRect(brick.x + 6, brick.y + 4, brick.w - 18, 5, 3);
  ctx.fill();

  // Special / multi-hit visual indicators (accessible icons, never color-only)
  const cx = brick.x + brick.w / 2;
  const cy = brick.y + brick.h / 2 - 1;

  if (brick.special === 'power') {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const a2 = a1 + Math.PI / 5;
      const rx1 = cx + Math.cos(a1) * 7;
      const ry1 = cy + Math.sin(a1) * 7;
      const rx2 = cx + Math.cos(a2) * 3.3;
      const ry2 = cy + Math.sin(a2) * 3.3;
      if (i === 0) ctx.moveTo(rx1, ry1);
      else ctx.lineTo(rx1, ry1);
      ctx.lineTo(rx2, ry2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (brick.special === 'coin') {
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (brick.maxHp >= 2) {
    // Remaining armor pips / crack cue
    for (let i = 0; i < brick.hp; i++) {
      const px = cx - ((brick.hp - 1) * 8) / 2 + i * 8;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(px, cy + 1, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (brick.hp < brick.maxHp) {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(brick.x + 12, brick.y + 4);
      ctx.lineTo(brick.x + 19, brick.y + 12);
      ctx.lineTo(brick.x + 15, brick.y + 20);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawShellPaddle(
  ctx: CanvasRenderingContext2D,
  paddleX: number,
  paddleW: number,
  characterId: CharacterId,
  accessories: EquippedAccessories,
  critterAnim: CritterAnimState,
  time: number,
  wideTimer: number,
  powerTimer: number,
  bounceFlash: number,
): void {
  const half = paddleW / 2;
  const left = paddleX - half;
  const squashY = bounceFlash > 0 ? 3 : 0;

  // Critter captain riding just behind the seashell paddle
  drawCritter(ctx, {
    characterId,
    x: paddleX,
    bottomY: PADDLE_Y + 8 + squashY,
    anim: critterAnim,
    time,
    scale: 0.62,
    facing: 1,
    accessories,
  });

  ctx.save();
  // Active wide/power aura
  if (wideTimer > 0 || powerTimer > 0) {
    ctx.strokeStyle = powerTimer > 0 ? '#FACC15' : '#38BDF8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(left - 3, PADDLE_Y - 3 + squashY, paddleW + 6, PADDLE_H + 6, 14);
    ctx.stroke();
  }

  // Seashell paddle body
  ctx.fillStyle = wideTimer > 0 ? '#67E8F9' : '#F472B6';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(left, PADDLE_Y + squashY, paddleW, PADDLE_H, 11);
  ctx.fill();
  ctx.stroke();

  // Shell ribs
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  const ribCount = 5;
  for (let i = 1; i < ribCount; i++) {
    const rx = left + (paddleW * i) / ribCount;
    ctx.beginPath();
    ctx.moveTo(rx, PADDLE_Y + 4 + squashY);
    ctx.lineTo(rx, PADDLE_Y + PADDLE_H - 4 + squashY);
    ctx.stroke();
  }

  // Top gloss shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.roundRect(left + 10, PADDLE_Y + 3 + squashY, paddleW - 20, 4, 2);
  ctx.fill();
  ctx.restore();
}

export function drawPearlBall(
  ctx: CanvasRenderingContext2D,
  ball: PearlBall,
  powerActive: boolean,
): void {
  // Motion trail
  ball.trail.forEach((pt, idx) => {
    const alpha = ((idx + 1) / (ball.trail.length + 1)) * 0.42;
    const r = ball.radius * (0.45 + 0.45 * ((idx + 1) / (ball.trail.length + 1)));
    ctx.fillStyle = powerActive
      ? `rgba(250, 204, 21, ${alpha})`
      : `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.save();
  ctx.fillStyle = powerActive ? '#FDE047' : '#FFFDF7';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pearl glint
  ctx.fillStyle = powerActive ? '#FEF9C3' : '#BAE6FD';
  ctx.beginPath();
  ctx.arc(ball.x - 2.8, ball.y - 2.8, ball.radius * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const POWER_STYLES: Record<PowerKind, { bg: string; label: string; badge: string }> = {
  wide: { bg: '#38BDF8', label: 'WIDE', badge: 'W' },
  multiball: { bg: '#C084FC', label: 'MULTI', badge: 'x3' },
  power: { bg: '#FACC15', label: 'STAR', badge: '★' },
  coin: { bg: '#4ADE80', label: 'COIN', badge: '+3' },
};

export function drawPowerBubble(
  ctx: CanvasRenderingContext2D,
  item: PowerBubble,
  time: number,
): void {
  const st = POWER_STYLES[item.kind];
  const wobble = Math.sin(time * 5 + item.bobPhase) * 2.5;
  ctx.save();
  ctx.translate(item.x + wobble, item.y);

  ctx.fillStyle = st.bg;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bubble shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.arc(-5, -5, 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = OUTLINE;
  ctx.font = 'bold 12px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(st.badge, 0, 1);
  ctx.restore();
}

export function drawBrickParticles(
  ctx: CanvasRenderingContext2D,
  particles: BrickParticle[],
): void {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawBrickFloatTexts(
  ctx: CanvasRenderingContext2D,
  texts: BrickFloatText[],
): void {
  for (const ft of texts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
    ctx.font = 'bold 16px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}
