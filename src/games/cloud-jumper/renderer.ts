import { CRITTER_OUTLINE, drawCritter } from '../../shared/critters/drawCritter';
import type { CharacterId, CritterAnimState, EquippedAccessories } from '../../shared/types';
import type {
  CloudFloatText,
  CloudParticle,
  CloudPlatform,
  SkyCollectible,
  SkyZone,
} from './types';

export const CLOUD_WIDTH = 680;
export const CLOUD_HEIGHT = 580;
const INK = CRITTER_OUTLINE;

export function getSkyZone(altitudeMeters: number): SkyZone {
  if (altitudeMeters >= 900) return 'cosmic';
  if (altitudeMeters >= 550) return 'twilight';
  if (altitudeMeters >= 240) return 'sunset';
  return 'morning';
}

export function drawSkyBackdrop(
  ctx: CanvasRenderingContext2D,
  zone: SkyZone,
  cameraY: number,
  time: number,
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, CLOUD_HEIGHT);
  if (zone === 'morning') {
    grad.addColorStop(0, '#38BDF8');
    grad.addColorStop(0.55, '#BAE6FD');
    grad.addColorStop(1, '#F0F9FF');
  } else if (zone === 'sunset') {
    grad.addColorStop(0, '#7C3AED');
    grad.addColorStop(0.5, '#FB7185');
    grad.addColorStop(1, '#FDE68A');
  } else if (zone === 'twilight') {
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(0.55, '#312E81');
    grad.addColorStop(1, '#6366F1');
  } else {
    grad.addColorStop(0, '#090D16');
    grad.addColorStop(0.5, '#4C1D95');
    grad.addColorStop(1, '#EC4899');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CLOUD_WIDTH, CLOUD_HEIGHT);

  // Stars in twilight & cosmic heights
  if (zone === 'twilight' || zone === 'cosmic') {
    for (let i = 0; i < 42; i++) {
      const sx = (i * 173 + 29) % CLOUD_WIDTH;
      const sy = (((i * 97 - cameraY * 0.15) % CLOUD_HEIGHT) + CLOUD_HEIGHT) % CLOUD_HEIGHT;
      const tw = 0.4 + 0.6 * Math.sin(time * 2.8 + i);
      ctx.save();
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 2.6 : 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Cheerful sun
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(CLOUD_WIDTH - 110, 90, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint background parallax puffs
  ctx.fillStyle = zone === 'morning' || zone === 'sunset' ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.09)';
  for (let i = 0; i < 5; i++) {
    const px = ((i * 220 + 60) % (CLOUD_WIDTH + 80)) - 40;
    const py = (((i * 150 - cameraY * 0.25) % (CLOUD_HEIGHT + 120)) + CLOUD_HEIGHT + 120) % (CLOUD_HEIGHT + 120) - 60;
    ctx.beginPath();
    ctx.ellipse(px, py, 64, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawCloudPlatform(
  ctx: CanvasRenderingContext2D,
  c: CloudPlatform,
  cameraY: number,
): void {
  const sy = c.y - cameraY;
  if (sy < -45 || sy > CLOUD_HEIGHT + 45 || c.broken) return;

  const squish = c.bounceAnim > 0 ? Math.sin(c.bounceAnim * Math.PI * 5) * 3 : 0;

  ctx.save();
  ctx.translate(c.x + c.w / 2, sy + c.h / 2 + squish);

  let fill = '#FFFFFF';
  let belly = '#E0F2FE';
  if (c.kind === 'moving') {
    fill = '#FEF08A';
    belly = '#FDE047';
  } else if (c.kind === 'spring') {
    fill = '#FBCFE8';
    belly = '#F472B6';
  } else if (c.kind === 'crumble') {
    fill = '#CBD5E1';
    belly = '#94A3B8';
  }

  // Fluffy 3-bump cloud outline
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  const hw = c.w / 2;
  const hh = c.h / 2;

  ctx.beginPath();
  ctx.roundRect(-hw, -hh + 3, c.w, c.h - 2, 12);
  ctx.fill();
  ctx.stroke();

  // Top puffs
  ctx.beginPath();
  ctx.arc(-hw * 0.45, -hh + 4, 13, Math.PI, 0);
  ctx.arc(0, -hh, 17, Math.PI, 0);
  ctx.arc(hw * 0.45, -hh + 4, 13, Math.PI, 0);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();

  // Soft bottom shading arc
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.roundRect(-hw + 8, 1, c.w - 16, 6, 3);
  ctx.fill();

  // Spring coil on spring clouds!
  if (c.kind === 'spring') {
    ctx.fillStyle = '#EC4899';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-16, -hh - 13, 32, 9, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Sleepy storm zig-zag hint on crumble clouds
  if (c.kind === 'crumble') {
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-4, -5);
    ctx.lineTo(4, 3);
    ctx.lineTo(12, -2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawSkyCollectible(
  ctx: CanvasRenderingContext2D,
  item: SkyCollectible,
  cameraY: number,
  time: number,
): void {
  if (item.collected) return;
  const sy = item.y - cameraY + Math.sin(time * 4.5 + item.bobPhase) * 4;
  if (sy < -40 || sy > CLOUD_HEIGHT + 40) return;

  ctx.save();
  ctx.translate(item.x, sy);

  if (item.kind === 'feather') {
    ctx.rotate(Math.sin(time * 3 + item.bobPhase) * 0.15);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 7, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (item.kind === 'balloon') {
    // Rainbow Hot-Air Boost Balloon
    ctx.fillStyle = '#F43F5E';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -4, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(-4, -7, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.lineTo(0, 19);
    ctx.stroke();
  } else if (item.kind === 'shield') {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawCloudPlayer(
  ctx: CanvasRenderingContext2D,
  characterId: CharacterId,
  x: number,
  y: number,
  vy: number,
  facing: 1 | -1,
  cameraY: number,
  time: number,
  accessories: EquippedAccessories,
  hasShield: boolean,
  balloonTimer: number,
  hurt: boolean,
): void {
  const sy = y - cameraY;

  ctx.save();
  ctx.translate(x, sy);

  // Rainbow Balloon carrying the critter when active!
  if (balloonTimer > 0) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(0, -82);
    ctx.stroke();

    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(0, -104, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(-6, -109, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  const anim: CritterAnimState = hurt ? 'hurt' : balloonTimer > 0 ? 'happy' : vy < 0 ? 'jump' : 'idle';
  drawCritter(ctx, {
    characterId,
    x: 0,
    bottomY: 0,
    anim,
    time,
    scale: 1.12,
    facing,
    accessories,
  });

  if (hasShield) {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    ctx.arc(0, -28, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawCloudParticles(
  ctx: CanvasRenderingContext2D,
  particles: CloudParticle[],
  cameraY: number,
): void {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y - cameraY, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawCloudFloatTexts(
  ctx: CanvasRenderingContext2D,
  texts: CloudFloatText[],
  cameraY: number,
): void {
  for (const ft of texts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = 'bold 18px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.strokeText(ft.text, ft.x, ft.y - cameraY);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y - cameraY);
    ctx.restore();
  }
}
