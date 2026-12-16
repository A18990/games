import { CRITTER_OUTLINE, drawCritter } from '../../shared/critters/drawCritter';
import type { CharacterId, EquippedAccessories } from '../../shared/types';
import { getTerrainHeight, MOTO_TRACKS } from './tracks';
import type { MotoFloatText, MotoParticle, MotoPickup, MotoTrackId } from './types';

export const MOTO_WIDTH = 960;
export const MOTO_HEIGHT = 500;

export function drawMotoBackdrop(
  ctx: CanvasRenderingContext2D,
  trackId: MotoTrackId,
  camX: number,
  time: number,
): void {
  const cfg = MOTO_TRACKS[trackId];
  const grad = ctx.createLinearGradient(0, 0, 0, MOTO_HEIGHT);
  grad.addColorStop(0, cfg.skyTop);
  grad.addColorStop(1, cfg.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, MOTO_WIDTH, MOTO_HEIGHT);

  if (trackId === 'moon') {
    ctx.fillStyle = '#FEF9C3';
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 89 - camX * 0.04) % MOTO_WIDTH + MOTO_WIDTH) % MOTO_WIDTH;
      const sy = 24 + ((i * 59) % 190);
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + Math.sin(time * 2 + i) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(790, 82, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(790, 76, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Background hills
  const period = 280;
  const off = ((camX * 0.25) % period + period) % period;
  ctx.fillStyle = cfg.hillBack;
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-period, MOTO_HEIGHT);
  for (let x = -period - off; x <= MOTO_WIDTH + period; x += period) {
    ctx.quadraticCurveTo(x + period * 0.5, 220, x + period, 340);
  }
  ctx.lineTo(MOTO_WIDTH, MOTO_HEIGHT);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function drawMotoTerrain(
  ctx: CanvasRenderingContext2D,
  trackId: MotoTrackId,
  camX: number,
  seedOffset: number,
): void {
  const cfg = MOTO_TRACKS[trackId];
  ctx.save();
  ctx.fillStyle = cfg.groundFill;
  ctx.beginPath();
  ctx.moveTo(0, MOTO_HEIGHT);
  for (let sx = 0; sx <= MOTO_WIDTH; sx += 12) {
    const wy = getTerrainHeight(camX + sx, trackId, seedOffset);
    ctx.lineTo(sx, wy);
  }
  ctx.lineTo(MOTO_WIDTH, MOTO_HEIGHT);
  ctx.closePath();
  ctx.fill();

  // Top grass/snow/regolith ribbon
  ctx.strokeStyle = cfg.groundTrim;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let sx = 0; sx <= MOTO_WIDTH; sx += 12) {
    const wy = getTerrainHeight(camX + sx, trackId, seedOffset) + 4;
    if (sx === 0) ctx.moveTo(sx, wy);
    else ctx.lineTo(sx, wy);
  }
  ctx.stroke();

  // Crisp cartoon top outline
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let sx = 0; sx <= MOTO_WIDTH; sx += 12) {
    const wy = getTerrainHeight(camX + sx, trackId, seedOffset);
    if (sx === 0) ctx.moveTo(sx, wy);
    else ctx.lineTo(sx, wy);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawMotoPickups(
  ctx: CanvasRenderingContext2D,
  pickups: MotoPickup[],
  trackId: MotoTrackId,
  camX: number,
  seedOffset: number,
  time: number,
): void {
  for (const p of pickups) {
    if (p.collected && p.kind !== 'checkpoint') continue;
    const sx = p.x - camX;
    if (sx < -60 || sx > MOTO_WIDTH + 60) continue;
    const wy = getTerrainHeight(p.x, trackId, seedOffset);

    ctx.save();
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 3;
    if (p.kind === 'fuel') {
      const bob = Math.sin(time * 5 + p.x * 0.02) * 4;
      ctx.translate(sx, wy - 28 + bob);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.roundRect(-14, -16, 28, 32, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.roundRect(-7, -23, 14, 7, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FUEL', 0, 4);
    } else if (p.kind === 'coin') {
      const bob = Math.sin(time * 6 + p.x * 0.02) * 4;
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(sx, wy - 26 + bob, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Checkpoint banner
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(sx - 3, wy - 76, 6, 76);
      ctx.strokeRect(sx - 3, wy - 76, 6, 76);
      ctx.fillStyle = p.collected ? '#22C55E' : '#FACC15';
      ctx.beginPath();
      ctx.moveTo(sx + 3, wy - 74);
      ctx.lineTo(sx + 42, wy - 62);
      ctx.lineTo(sx + 3, wy - 48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawMotoBike(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  wheelSpin: number,
  suspFront: number,
  suspRear: number,
  characterId: CharacterId,
  accessories: EquippedAccessories,
  time: number,
  camX: number,
): void {
  const sx = x - camX;
  ctx.save();
  ctx.translate(sx, y);
  ctx.rotate(angle);

  // Rear & Front wheels
  for (const [wx, wy] of [
    [-26, 22 + suspRear],
    [28, 22 + suspFront],
  ]) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(wheelSpin);
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F97316';
    ctx.fillRect(-2, -12, 4, 5);
    ctx.restore();
  }

  // Suspension forks
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.lineTo(-26, 22 + suspRear);
  ctx.moveTo(18, 2);
  ctx.lineTo(28, 22 + suspFront);
  ctx.stroke();

  // Critter Rider seated
  drawCritter(ctx, {
    characterId,
    x: -4,
    bottomY: 6,
    anim: 'happy',
    time,
    scale: 0.92,
    facing: 1,
    accessories,
  });

  // Cartoon Scooter/Moto Body
  ctx.fillStyle = '#F97316';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-28, 8);
  ctx.lineTo(-6, -4);
  ctx.lineTo(24, -4);
  ctx.lineTo(30, 10);
  ctx.lineTo(-20, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Headlight
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(28, 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawMotoParticles(
  ctx: CanvasRenderingContext2D,
  particles: MotoParticle[],
  camX: number,
): void {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - camX, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawMotoFloatTexts(
  ctx: CanvasRenderingContext2D,
  texts: MotoFloatText[],
  camX: number,
): void {
  for (const ft of texts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = 'bold 17px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.strokeText(ft.text, ft.x - camX, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x - camX, ft.y);
    ctx.restore();
  }
}
