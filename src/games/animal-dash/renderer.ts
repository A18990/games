import { CRITTER_OUTLINE, drawCritter } from '../../shared/critters/drawCritter';
import type { CharacterId, CritterAnimState, EquippedAccessories } from '../../shared/types';
import type { DashBiome, DashCollectible, DashFloatText, DashObstacle, DashParticle } from './types';

export const DASH_WIDTH = 960;
export const DASH_HEIGHT = 480;
export const DASH_GROUND_Y = 392;

const BIOME_PALETTES: Record<
  DashBiome,
  { skyTop: string; skyBottom: string; hillBack: string; hillFront: string; ground: string; grass: string }
> = {
  day: {
    skyTop: '#7DD3FC',
    skyBottom: '#FEF9C3',
    hillBack: '#A7F3D0',
    hillFront: '#6EE7B7',
    ground: '#D97706',
    grass: '#22C55E',
  },
  sunset: {
    skyTop: '#FB7185',
    skyBottom: '#FDE68A',
    hillBack: '#FDBA74',
    hillFront: '#F97316',
    ground: '#9A3412',
    grass: '#EA580C',
  },
  night: {
    skyTop: '#1E1B4B',
    skyBottom: '#4338CA',
    hillBack: '#312E81',
    hillFront: '#3730A3',
    ground: '#334155',
    grass: '#475569',
  },
  snow: {
    skyTop: '#BAE6FD',
    skyBottom: '#F8FAFC',
    hillBack: '#E2E8F0',
    hillFront: '#CBD5E1',
    ground: '#94A3B8',
    grass: '#FFFFFF',
  },
  desert: {
    skyTop: '#38BDF8',
    skyBottom: '#FDE68A',
    hillBack: '#FCD34D',
    hillFront: '#F59E0B',
    ground: '#B45309',
    grass: '#FBBF24',
  },
};

export function getBiomeForDistance(dist: number): DashBiome {
  const cycle = Math.floor(dist / 240) % 5;
  return (['day', 'sunset', 'night', 'snow', 'desert'] as DashBiome[])[cycle];
}

export function drawDashBackdrop(
  ctx: CanvasRenderingContext2D,
  biome: DashBiome,
  scrollX: number,
  time: number,
): void {
  const pal = BIOME_PALETTES[biome];
  const grad = ctx.createLinearGradient(0, 0, 0, DASH_GROUND_Y);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, DASH_WIDTH, DASH_GROUND_Y);

  // Sun / Moon / Stars
  if (biome === 'night') {
    ctx.fillStyle = '#FEF08A';
    for (let i = 0; i < 20; i++) {
      const sx = ((i * 97 - scrollX * 0.05) % DASH_WIDTH + DASH_WIDTH) % DASH_WIDTH;
      const sy = 26 + ((i * 53) % 160);
      const twinkle = 1.6 + Math.sin(time * 3 + i) * 0.9;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.8, twinkle), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FEF9C3';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(820, 74, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = biome === 'sunset' ? '#FB923C' : '#FACC15';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(820, 78, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Drifting clouds
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 270 - scrollX * 0.14) % (DASH_WIDTH + 180) + (DASH_WIDTH + 180)) % (DASH_WIDTH + 180) - 90;
    const cy = 58 + (i % 2) * 38;
    ctx.fillStyle = biome === 'night' ? 'rgba(199,210,254,0.22)' : 'rgba(255,255,255,0.85)';
    ctx.strokeStyle = biome === 'night' ? 'rgba(255,255,255,0.2)' : CRITTER_OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 44, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 22, cy + 4, 24, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 22, cy + 4, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Parallax hills
  for (let layer = 0; layer < 2; layer++) {
    const speed = layer === 0 ? 0.24 : 0.45;
    const baseY = layer === 0 ? DASH_GROUND_Y - 58 : DASH_GROUND_Y - 24;
    const period = 240;
    const offset = ((scrollX * speed) % period + period) % period;
    ctx.fillStyle = layer === 0 ? pal.hillBack : pal.hillFront;
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-period, DASH_GROUND_Y);
    for (let x = -period - offset; x <= DASH_WIDTH + period; x += period) {
      ctx.quadraticCurveTo(x + period * 0.5, baseY - (layer === 0 ? 64 : 44), x + period, DASH_GROUND_Y);
    }
    ctx.lineTo(DASH_WIDTH, DASH_GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Ground & scrolling grass trim
  ctx.fillStyle = pal.ground;
  ctx.fillRect(0, DASH_GROUND_Y, DASH_WIDTH, DASH_HEIGHT - DASH_GROUND_Y);

  ctx.fillStyle = pal.grass;
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.fillRect(0, DASH_GROUND_Y, DASH_WIDTH, 20);
  ctx.beginPath();
  ctx.moveTo(0, DASH_GROUND_Y);
  ctx.lineTo(DASH_WIDTH, DASH_GROUND_Y);
  ctx.stroke();

  const pebbleSpacing = 80;
  const pOff = ((scrollX) % pebbleSpacing + pebbleSpacing) % pebbleSpacing;
  ctx.fillStyle = 'rgba(43, 30, 26, 0.16)';
  for (let x = -pOff; x < DASH_WIDTH + pebbleSpacing; x += pebbleSpacing) {
    ctx.beginPath();
    ctx.ellipse(x + 20, DASH_GROUND_Y + 42, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawDashObstacle(
  ctx: CanvasRenderingContext2D,
  obs: DashObstacle,
  time: number,
): void {
  const cx = obs.x + obs.w / 2;
  const bottomY = obs.y + obs.h;
  ctx.save();
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  if (obs.kind === 'log') {
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.ellipse(obs.x + obs.w - 10, obs.y + obs.h / 2, 7, obs.h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (obs.kind === 'turtle') {
    // Cozy sleeping turtle
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.arc(cx + 4, bottomY - 4, obs.w * 0.42, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#86EFAC';
    ctx.beginPath();
    ctx.arc(obs.x + 11, bottomY - 12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Closed sleepy eye + "Z"
    ctx.beginPath();
    ctx.moveTo(obs.x + 6, bottomY - 13);
    ctx.lineTo(obs.x + 13, bottomY - 13);
    ctx.stroke();
  } else if (obs.kind === 'hedgehog') {
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      const r = i % 2 === 0 ? 28 : 20;
      const px = cx + Math.cos(a) * r;
      const py = bottomY - 4 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.arc(obs.x + 12, bottomY - 11, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = CRITTER_OUTLINE;
    ctx.beginPath();
    ctx.arc(obs.x + 9, bottomY - 12, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Low-flying cheerful bird
    const wing = Math.sin(time * 13 + obs.flapPhase) * 11;
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.ellipse(cx, obs.y + obs.h / 2, 20, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.ellipse(cx + 3, obs.y + obs.h / 2 - 4 + wing * 0.45, 11, 7, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(obs.x + 4, obs.y + obs.h / 2 - 2);
    ctx.lineTo(obs.x - 7, obs.y + obs.h / 2 + 2);
    ctx.lineTo(obs.x + 4, obs.y + obs.h / 2 + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx - 8, obs.y + obs.h / 2 - 3, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CRITTER_OUTLINE;
    ctx.beginPath();
    ctx.arc(cx - 9, obs.y + obs.h / 2 - 3, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawDashCollectible(
  ctx: CanvasRenderingContext2D,
  item: DashCollectible,
  time: number,
): void {
  if (item.collected) return;
  const bob = Math.sin(time * 5 + item.bobPhase) * 5;
  const x = item.x;
  const y = item.y + bob;

  ctx.save();
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';

  if (item.kind === 'star') {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 15 : 7;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (item.kind === 'coin') {
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#CA8A04';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'magnet') {
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('U', x, y + 1);
  } else if (item.kind === 'shield') {
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x - 4, y - 4, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Slow-time clock
    ctx.fillStyle = '#A78BFA';
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 7);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 6, y + 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawDashPlayer(
  ctx: CanvasRenderingContext2D,
  characterId: CharacterId,
  x: number,
  bottomY: number,
  anim: CritterAnimState,
  time: number,
  accessories: EquippedAccessories,
  hasShield: boolean,
  hasMagnet: boolean,
  invulnTimer: number,
): void {
  if (invulnTimer > 0 && Math.floor(invulnTimer * 14) % 2 === 0) return;

  ctx.save();
  // Ground shadow
  const airDist = Math.max(0, DASH_GROUND_Y - bottomY);
  const shadowScale = Math.max(0.35, 1 - airDist / 260);
  ctx.fillStyle = 'rgba(43, 30, 26, 0.2)';
  ctx.beginPath();
  ctx.ellipse(x, DASH_GROUND_Y + 4, 24 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (hasMagnet) {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(x, bottomY - 28, 42 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawCritter(ctx, {
    characterId,
    x,
    bottomY,
    anim,
    time,
    scale: 1.15,
    facing: 1,
    accessories,
  });

  if (hasShield) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.strokeStyle = '#0EA5E9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, bottomY - 28, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawDashParticles(ctx: CanvasRenderingContext2D, particles: DashParticle[]): void {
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

export function drawDashFloatTexts(ctx: CanvasRenderingContext2D, texts: DashFloatText[]): void {
  for (const ft of texts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = 'bold 16px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}
