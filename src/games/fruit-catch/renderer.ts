import { CRITTER_OUTLINE, drawCritter } from '../../shared/critters/drawCritter';
import type { CharacterId, CritterAnimState, EquippedAccessories } from '../../shared/types';
import {
  BASKET_H,
  BASKET_W,
  BASKET_Y,
  CATCH_HEIGHT,
  CATCH_WIDTH,
  type CatchFloatText,
  type CatchParticle,
  type FallingItem,
} from './types';

const INK = CRITTER_OUTLINE;

export function drawOrchardBackdrop(
  ctx: CanvasRenderingContext2D,
  time: number,
  feverActive: boolean,
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, CATCH_HEIGHT);
  if (feverActive) {
    sky.addColorStop(0, '#FDE047');
    sky.addColorStop(0.55, '#FECDD3');
    sky.addColorStop(1, '#FEF9C3');
  } else {
    sky.addColorStop(0, '#FFE4E6');
    sky.addColorStop(0.55, '#FFFBEB');
    sky.addColorStop(1, '#DCFCE7');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CATCH_WIDTH, CATCH_HEIGHT);

  // Sun / Fever Rainbow Halo
  ctx.save();
  const sunX = 110;
  const sunY = 82;
  if (feverActive) {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.25)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 54 + Math.sin(time * 8) * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#FDE047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Rolling distant orchard hills
  ctx.save();
  ctx.fillStyle = '#86EFAC';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, CATCH_HEIGHT - 125);
  ctx.quadraticCurveTo(CATCH_WIDTH * 0.26, CATCH_HEIGHT - 172, CATCH_WIDTH * 0.56, CATCH_HEIGHT - 120);
  ctx.quadraticCurveTo(CATCH_WIDTH * 0.82, CATCH_HEIGHT - 86, CATCH_WIDTH, CATCH_HEIGHT - 132);
  ctx.lineTo(CATCH_WIDTH, CATCH_HEIGHT);
  ctx.lineTo(0, CATCH_HEIGHT);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Foreground meadow grass strip
  ctx.fillStyle = '#4ADE80';
  ctx.beginPath();
  ctx.rect(0, CATCH_HEIGHT - 56, CATCH_WIDTH, 56);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Cozy orchard tree canopies framing top corners
  ctx.save();
  const drawCanopy = (cx: number, cy: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  const sway = Math.sin(time * 1.4) * 3;
  drawCanopy(38 + sway, 18, 56, '#22C55E');
  drawCanopy(110 + sway * 0.7, 6, 46, '#4ADE80');
  drawCanopy(CATCH_WIDTH - 42 - sway, 18, 56, '#22C55E');
  drawCanopy(CATCH_WIDTH - 114 - sway * 0.7, 8, 46, '#4ADE80');
  ctx.restore();
}

export function drawFallingItem(ctx: CanvasRenderingContext2D, item: FallingItem, time = 0): void {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.rot);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;

  if (item.kind === 'berry') {
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.bezierCurveTo(16, 6, 15, -13, 0, -13);
    ctx.bezierCurveTo(-15, -13, -16, 6, 0, 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Leaf cap
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.ellipse(0, -14, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Seeds
    ctx.fillStyle = '#FEF08A';
    for (const [sx, sy] of [[-4, -2], [4, -2], [0, 5]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item.kind === 'apple') {
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(0, 2, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.ellipse(4, -14, 6, 3.2, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(-5, -3, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'orange') {
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(0, 1, 15.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.ellipse(-3, -15, 6, 3, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(-5, -4, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'melon') {
    // Crisp cartoon watermelon wedge
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.arc(0, -4, 19, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(0, -4, 14.5, 0.14 * Math.PI, 0.86 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = INK;
    for (const sx of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.arc(sx, 3, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item.kind === 'golden') {
    // Glowing Golden Starfruit
    ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 17 : 8.5;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // High-contrast Burning Grenade obstacle with pulsing danger aura & animated fuse flame
    const pulse = 0.5 + 0.5 * Math.sin(time * 14 + item.id);
    const flicker = Math.sin(time * 28 + item.id * 2.1);

    // Outer pulsing red danger halo so it stands out immediately against fruit
    ctx.save();
    ctx.fillStyle = `rgba(239, 68, 68, ${0.22 + pulse * 0.22})`;
    ctx.beginPath();
    ctx.arc(0, 2, 24 + pulse * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(239, 68, 68, ${0.65 + pulse * 0.3})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(0, 2, 23 + pulse * 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Metallic safety lever & pull ring on the side
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-11, -13, 4.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.roundRect(6, -15, 7, 13, 3);
    ctx.fill();
    ctx.stroke();

    // Grenade pineapple body (dark slate-charcoal with bold outline)
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.ellipse(0, 4, 15, 16.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ridged segments + crimson warning band for instant silhouette recognition
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-12, 4);
    ctx.lineTo(12, 4);
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 18);
    ctx.stroke();

    // Bright red/yellow hazard band across middle
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-13.5, -1, 27, 8, 3);
    ctx.fill();
    ctx.stroke();

    // Bold "!" warning glyph in bright yellow
    ctx.fillStyle = '#FEF08A';
    ctx.font = 'bold 11px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 3.2);

    // Top fuse collar
    ctx.fillStyle = '#94A3B8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-6, -16, 12, 6, 2);
    ctx.fill();
    ctx.stroke();

    // Curved burning fuse cord
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.quadraticCurveTo(3, -22, 7, -23);
    ctx.stroke();

    // Animated burning flame at fuse tip (outer red, mid orange, hot yellow core)
    const fx = 8;
    const fy = -24;
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx - 7, fy + 2);
    ctx.quadraticCurveTo(fx - 4, fy - 14 - flicker * 3, fx + flicker * 1.5, fy - 17 - pulse * 4);
    ctx.quadraticCurveTo(fx + 7, fy - 11, fx + 7, fy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(fx, fy - 3, 5.2 + pulse * 1.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(fx, fy - 2, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Crackling spark dots
    ctx.fillStyle = '#FDE047';
    for (const [sx, sy] of [
      [fx - 8 + flicker * 2, fy - 10],
      [fx + 8 - flicker * 2, fy - 12],
      [fx + 2, fy - 20 - pulse * 3],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawCritterBasket(
  ctx: CanvasRenderingContext2D,
  x: number,
  facing: 1 | -1,
  characterId: CharacterId,
  accessories: EquippedAccessories,
  anim: CritterAnimState,
  time: number,
  feverActive: boolean,
  catchBounce: number,
): void {
  const dropY = catchBounce * 4;

  // Critter stands cozily behind the woven basket
  drawCritter(ctx, {
    characterId,
    x,
    bottomY: BASKET_Y + 34 + dropY,
    anim,
    time,
    scale: 0.92,
    facing,
    accessories,
  });

  // Woven Picnic Basket right in front of the critter's paws
  ctx.save();
  ctx.translate(x, BASKET_Y + dropY);

  if (feverActive) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(-BASKET_W / 2 - 4, -4, BASKET_W + 8, BASKET_H + 8, 12);
    ctx.stroke();
  }

  ctx.fillStyle = '#D97706';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-BASKET_W / 2, 0);
  ctx.lineTo(BASKET_W / 2, 0);
  ctx.lineTo(BASKET_W / 2 - 12, BASKET_H);
  ctx.lineTo(-BASKET_W / 2 + 12, BASKET_H);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Woven basket crisscross texture
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 2;
  for (let wx = -32; wx <= 32; wx += 16) {
    ctx.beginPath();
    ctx.moveTo(wx, 5);
    ctx.lineTo(wx * 0.8, BASKET_H - 4);
    ctx.stroke();
  }

  // Rim
  ctx.fillStyle = '#FBBF24';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-BASKET_W / 2 - 4, -7, BASKET_W + 8, 12, 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawCatchParticles(ctx: CanvasRenderingContext2D, particles: CatchParticle[]): void {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawCatchFloatTexts(ctx: CanvasRenderingContext2D, texts: CatchFloatText[]): void {
  for (const ft of texts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = 'bold 16px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}
