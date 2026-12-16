import { CRITTER_OUTLINE, drawCritter } from '../../shared/critters/drawCritter';
import type { CharacterId, CritterAnimState, EquippedAccessories } from '../../shared/types';
import {
  type BladePoint,
  type FlyingObject,
  type FruitHalf,
  type JuiceDrop,
  type JuiceSplat,
  SLICE_FRUIT_INFO,
  SLICE_HEIGHT,
  type SliceFloatText,
  type SliceItemKind,
  SLICE_WIDTH,
} from './types';

const INK = CRITTER_OUTLINE;

export function drawSliceBackdrop(
  ctx: CanvasRenderingContext2D,
  time: number,
  frenzyActive: boolean,
  freezeActive: boolean,
  shakeX: number,
  shakeY: number,
): void {
  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Warm dojo plank wood gradient
  const bg = ctx.createLinearGradient(0, 0, 0, SLICE_HEIGHT);
  if (freezeActive) {
    bg.addColorStop(0, '#E0F2FE');
    bg.addColorStop(0.55, '#BAE6FD');
    bg.addColorStop(1, '#7DD3FC');
  } else if (frenzyActive) {
    bg.addColorStop(0, '#FEF08A');
    bg.addColorStop(0.55, '#FDE68A');
    bg.addColorStop(1, '#FDBA74');
  } else {
    bg.addColorStop(0, '#FFFBEB');
    bg.addColorStop(0.55, '#FEF3C7');
    bg.addColorStop(1, '#FDE68A');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(-16, -16, SLICE_WIDTH + 32, SLICE_HEIGHT + 32);

  // Subtle horizontal orchard-dojo wooden planks
  const plankH = 90;
  ctx.strokeStyle = freezeActive ? 'rgba(14, 116, 144, 0.16)' : 'rgba(146, 64, 14, 0.16)';
  ctx.lineWidth = 2.5;
  for (let y = plankH; y < SLICE_HEIGHT; y += plankH) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(SLICE_WIDTH, y);
    ctx.stroke();

    // Alternating board joints
    const jointX = ((y / plankH) % 2 === 0 ? 0.34 : 0.68) * SLICE_WIDTH;
    ctx.beginPath();
    ctx.moveTo(jointX, y - plankH);
    ctx.lineTo(jointX, y);
    ctx.stroke();
  }

  // Soft sunlit center highlight
  const spot = ctx.createRadialGradient(
    SLICE_WIDTH / 2,
    SLICE_HEIGHT * 0.45,
    40,
    SLICE_WIDTH / 2,
    SLICE_HEIGHT * 0.45,
    360,
  );
  spot.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  spot.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, SLICE_WIDTH, SLICE_HEIGHT);

  // Cozy orchard leaves peeking at top corners
  ctx.save();
  const sway = Math.sin(time * 1.6) * 3;
  ctx.fillStyle = freezeActive ? '#38BDF8' : '#22C55E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  for (const [cx, cy, r] of [
    [26 + sway, 14, 42],
    [82 + sway * 0.6, 2, 34],
    [SLICE_WIDTH - 26 - sway, 14, 42],
    [SLICE_WIDTH - 82 - sway * 0.6, 2, 34],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Animated Frost / Frenzy rim highlight
  if (freezeActive || frenzyActive) {
    ctx.save();
    ctx.strokeStyle = freezeActive ? '#0EA5E9' : '#F97316';
    ctx.lineWidth = 8;
    ctx.globalAlpha = 0.45 + 0.2 * Math.sin(time * 8);
    ctx.strokeRect(4, 4, SLICE_WIDTH - 8, SLICE_HEIGHT - 8);
    ctx.restore();
  }

  ctx.restore();
}

export function drawDojoCritter(
  ctx: CanvasRenderingContext2D,
  characterId: CharacterId,
  accessories: EquippedAccessories,
  anim: CritterAnimState,
  time: number,
  swingTimer: number,
): void {
  const x = 68;
  const bottomY = SLICE_HEIGHT - 16;

  // Small wooden fruit stand pedestal
  ctx.save();
  ctx.fillStyle = '#D97706';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(18, SLICE_HEIGHT - 28, 100, 32, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  drawCritter(ctx, {
    characterId,
    x,
    bottomY,
    anim,
    time,
    scale: 0.78,
    facing: 1,
    accessories,
  });

  // Little bamboo practice wand/katana held by the cheering critter
  ctx.save();
  const baseAngle = swingTimer > 0 ? -0.9 + Math.sin(swingTimer * 26) * 0.9 : -0.35 + Math.sin(time * 3) * 0.08;
  ctx.translate(x + 22, bottomY - 26);
  ctx.rotate(baseAngle);
  ctx.fillStyle = '#FDE047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(0, -3, 28, 6, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.roundRect(-7, -4, 9, 8, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawJuiceSplats(ctx: CanvasRenderingContext2D, splats: JuiceSplat[]): void {
  for (const sp of splats) {
    const alpha = Math.min(0.42, (sp.life / sp.maxLife) * 0.48);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = sp.color;
    for (const b of sp.blobs) {
      ctx.beginPath();
      ctx.arc(sp.x + b.dx, sp.y + b.dy, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function renderFruitShape(
  ctx: CanvasRenderingContext2D,
  kind: Exclude<SliceItemKind, 'grenade'>,
  radius: number,
  isCutFlesh = false,
): void {
  const info = SLICE_FRUIT_INFO[kind];
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  if (kind === 'strawberry') {
    ctx.fillStyle = isCutFlesh ? info.flesh : info.juice;
    ctx.beginPath();
    ctx.moveTo(0, radius);
    ctx.bezierCurveTo(radius * 1.05, radius * 0.4, radius, -radius * 0.85, 0, -radius * 0.85);
    ctx.bezierCurveTo(-radius, -radius * 0.85, -radius * 1.05, radius * 0.4, 0, radius);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!isCutFlesh) {
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(0, -radius * 0.86, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      for (const [sx, sy] of [[-6, -2], [6, -2], [0, 7], [-4, 9], [4, 9]]) {
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.ellipse(0, 2, radius * 0.42, radius * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'apple') {
    ctx.fillStyle = isCutFlesh ? info.flesh : info.juice;
    ctx.beginPath();
    ctx.arc(0, 2, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!isCutFlesh) {
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(6, -radius + 2, 9, 4.5, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(-8, -6, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.ellipse(-3, 2, 2, 4, 0.2, 0, Math.PI * 2);
      ctx.ellipse(3, 2, 2, 4, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'orange') {
    ctx.fillStyle = isCutFlesh ? info.flesh : info.juice;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!isCutFlesh) {
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.ellipse(-4, -radius, 8, 4, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(-8, -8, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#FFF7ED';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (radius - 4), Math.sin(a) * (radius - 4));
        ctx.stroke();
      }
    }
  } else if (kind === 'kiwi') {
    ctx.fillStyle = isCutFlesh ? info.flesh : '#92400E';
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (isCutFlesh) {
      ctx.fillStyle = '#ECFCCB';
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.38, radius * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * radius * 0.56, Math.sin(a) * radius * 0.48, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#84CC16';
      ctx.beginPath();
      ctx.ellipse(-6, -radius * 0.82, 7, 3.5, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (kind === 'melon') {
    ctx.fillStyle = isCutFlesh ? info.flesh : info.juice;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!isCutFlesh) {
      ctx.strokeStyle = '#15803D';
      ctx.lineWidth = 4;
      for (const ox of [-13, 0, 13]) {
        ctx.beginPath();
        ctx.moveTo(ox, -radius + 6);
        ctx.quadraticCurveTo(ox * 1.25, 0, ox, radius - 6);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = INK;
      for (const [sx, sy] of [[-11, -6], [10, -7], [-8, 10], [9, 9], [0, -13]]) {
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (kind === 'golden') {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, radius + 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isCutFlesh ? info.flesh : info.juice;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? radius : radius * 0.52;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Frost Berry (icy blue glowing berry)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, radius + 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isCutFlesh ? info.flesh : info.juice;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-7, -7, 4.5, 0, Math.PI * 2);
    ctx.arc(6, 5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawFlyingObject(
  ctx: CanvasRenderingContext2D,
  item: FlyingObject,
  time: number,
): void {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.rot);

  if (item.kind === 'grenade') {
    // High-visibility Burning Grenade with pulsing danger aura & animated fuse flame
    const pulse = 0.5 + 0.5 * Math.sin(time * 14 + item.id);
    const flicker = Math.sin(time * 28 + item.id * 1.9);

    ctx.save();
    ctx.fillStyle = `rgba(239, 68, 68, ${0.24 + pulse * 0.24})`;
    ctx.beginPath();
    ctx.arc(0, 2, item.radius + 9 + pulse * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(239, 68, 68, ${0.7 + pulse * 0.25})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 2, item.radius + 7 + pulse * 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Pull ring & safety lever
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(-14, -18, 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.roundRect(8, -21, 9, 17, 3);
    ctx.fill();
    ctx.stroke();

    // Grenade body
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.ellipse(0, 4, 21, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crimson warning belt + bold "!"
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-19, -2, 38, 11, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.font = 'bold 14px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 4);

    // Fuse collar
    ctx.fillStyle = '#94A3B8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-8, -23, 16, 7, 3);
    ctx.fill();
    ctx.stroke();

    // Fuse & tall burning flame
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.quadraticCurveTo(4, -31, 9, -32);
    ctx.stroke();

    const fx = 10;
    const fy = -33;
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(fx - 9, fy + 2);
    ctx.quadraticCurveTo(fx - 5, fy - 18 - flicker * 4, fx + flicker * 2, fy - 22 - pulse * 5);
    ctx.quadraticCurveTo(fx + 9, fy - 14, fx + 9, fy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(fx, fy - 4, 6.5 + pulse * 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(fx, fy - 3, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FDE047';
    for (const [sx, sy] of [
      [fx - 10 + flicker * 2, fy - 14],
      [fx + 10 - flicker * 2, fy - 16],
      [fx + 2, fy - 25 - pulse * 4],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    renderFruitShape(ctx, item.kind, item.radius, false);
  }

  ctx.restore();
}

export function drawFruitHalf(ctx: CanvasRenderingContext2D, half: FruitHalf): void {
  ctx.save();
  ctx.translate(half.x, half.y);
  ctx.rotate(half.rot);

  ctx.beginPath();
  if (half.side === -1) {
    ctx.rect(-half.radius - 10, -half.radius - 10, (half.radius + 10) * 2, half.radius + 10);
  } else {
    ctx.rect(-half.radius - 10, 0, (half.radius + 10) * 2, half.radius + 10);
  }
  ctx.clip();

  renderFruitShape(ctx, half.kind, half.radius, true);

  // Clean cut line highlight
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-half.radius, 0);
  ctx.lineTo(half.radius, 0);
  ctx.stroke();

  ctx.restore();
}

export function drawJuiceDrops(ctx: CanvasRenderingContext2D, drops: JuiceDrop[]): void {
  for (const d of drops) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, d.life / d.maxLife);
    ctx.fillStyle = d.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawBladeTrail(
  ctx: CanvasRenderingContext2D,
  points: BladePoint[],
  frenzyActive: boolean,
): void {
  if (points.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const ratio = Math.max(0, Math.min(1, p1.life / 0.16));
    const width = 2 + ratio * 13;

    ctx.strokeStyle = frenzyActive ? '#F97316' : '#38BDF8';
    ctx.globalAlpha = ratio * 0.55;
    ctx.lineWidth = width + 6;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = ratio * 0.95;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSliceFloatTexts(ctx: CanvasRenderingContext2D, texts: SliceFloatText[]): void {
  for (const ft of texts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    const size = Math.round(18 * (ft.scale ?? 1));
    ctx.font = `bold ${size}px "Fredoka", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = INK;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}
