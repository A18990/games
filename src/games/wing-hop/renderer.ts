import { CRITTER_OUTLINE, drawCritter } from '../../shared/critters/drawCritter';
import type { CharacterId, CritterAnimState, EquippedAccessories } from '../../shared/types';
import type { BambooGate, WingCoin, WingFloatText, WingParticle, WingWindZone } from './types';

export const WING_WIDTH = 920;
export const WING_HEIGHT = 520;
export const WING_GROUND_Y = 472;

export function drawWingBackdrop(ctx: CanvasRenderingContext2D, scrollX: number): void {
  const grad = ctx.createLinearGradient(0, 0, 0, WING_GROUND_Y);
  grad.addColorStop(0, '#7DD3FC');
  grad.addColorStop(0.7, '#BAE6FD');
  grad.addColorStop(1, '#ECFDF5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WING_WIDTH, WING_GROUND_Y);

  // Soft sun
  ctx.fillStyle = '#FDE047';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(780, 74, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Clouds
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 250 - scrollX * 0.16) % (WING_WIDTH + 160) + (WING_WIDTH + 160)) % (WING_WIDTH + 160) - 80;
    const cy = 62 + (i % 2) * 44;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 22, cy + 5, 22, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 22, cy + 5, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Soft distant grove hills
  const period = 260;
  const off = ((scrollX * 0.3) % period + period) % period;
  ctx.fillStyle = '#A7F3D0';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-period, WING_GROUND_Y);
  for (let x = -period - off; x <= WING_WIDTH + period; x += period) {
    ctx.quadraticCurveTo(x + period / 2, WING_GROUND_Y - 72, x + period, WING_GROUND_Y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Grassy ground
  ctx.fillStyle = '#4ADE80';
  ctx.fillRect(0, WING_GROUND_Y, WING_WIDTH, WING_HEIGHT - WING_GROUND_Y);
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, WING_GROUND_Y);
  ctx.lineTo(WING_WIDTH, WING_GROUND_Y);
  ctx.stroke();
}

export function drawWindZone(ctx: CanvasRenderingContext2D, zone: WingWindZone, time: number): void {
  const updraft = zone.forceY < 0;
  ctx.save();
  ctx.fillStyle = updraft ? 'rgba(56, 189, 248, 0.16)' : 'rgba(251, 146, 60, 0.16)';
  ctx.fillRect(zone.x, 0, zone.w, WING_GROUND_Y);
  ctx.strokeStyle = updraft ? '#0284C7' : '#EA580C';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const sx = zone.x + ((i + 0.5) * zone.w) / 4;
    const shift = ((time * (updraft ? -90 : 90) + i * 70) % 240 + 240) % 240;
    const sy = 60 + shift;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy + (updraft ? -28 : 28));
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBambooGate(ctx: CanvasRenderingContext2D, gate: BambooGate): void {
  const topH = Math.max(24, gate.gapY - gate.gapHeight / 2);
  const botY = gate.gapY + gate.gapHeight / 2;
  const botH = Math.max(24, WING_GROUND_Y - botY);

  ctx.save();
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3;

  // Top Bamboo
  ctx.fillStyle = '#22C55E';
  ctx.beginPath();
  ctx.roundRect(gate.x, -4, gate.width, topH + 4, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4ADE80';
  ctx.beginPath();
  ctx.roundRect(gate.x - 6, topH - 18, gate.width + 12, 18, 7);
  ctx.fill();
  ctx.stroke();

  // Bottom Bamboo
  ctx.fillStyle = '#22C55E';
  ctx.beginPath();
  ctx.roundRect(gate.x, botY, gate.width, botH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4ADE80';
  ctx.beginPath();
  ctx.roundRect(gate.x - 6, botY, gate.width + 12, 18, 7);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawWingCoin(ctx: CanvasRenderingContext2D, coin: WingCoin, time: number): void {
  if (coin.collected) return;
  const bob = Math.sin(time * 5 + coin.bobPhase) * 5;
  ctx.save();
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(coin.x, coin.y + bob, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawWingFlyer(
  ctx: CanvasRenderingContext2D,
  characterId: CharacterId,
  x: number,
  y: number,
  vy: number,
  time: number,
  accessories: EquippedAccessories,
  anim: CritterAnimState,
): void {
  const angle = Math.max(-0.42, Math.min(0.55, vy / 680));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  drawCritter(ctx, {
    characterId,
    x: 0,
    bottomY: 22,
    anim,
    time,
    scale: 1.12,
    facing: 1,
    accessories,
  });
  ctx.restore();
}

export function drawWingParticles(ctx: CanvasRenderingContext2D, particles: WingParticle[]): void {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawWingFloatTexts(ctx: CanvasRenderingContext2D, texts: WingFloatText[]): void {
  for (const ft of texts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = 'bold 17px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}
