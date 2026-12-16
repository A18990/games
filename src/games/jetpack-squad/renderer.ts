import { CRITTER_OUTLINE, drawCritter } from '../../shared/critters/drawCritter';
import type { CharacterId, CritterAnimState, EquippedAccessories } from '../../shared/types';
import {
  JET_GROUND_Y,
  JET_HEIGHT,
  JET_WIDTH,
  SKY_WORLDS,
  type JetFloatText,
  type JetParticle,
  type SkyBolt,
  type SkyEnemy,
  type SkyPickup,
  type SkyWorldId,
} from './types';

export function drawSkyBackdrop(
  ctx: CanvasRenderingContext2D,
  worldId: SkyWorldId,
  scrollX: number,
  time: number,
): void {
  const theme = SKY_WORLDS.find((w) => w.id === worldId) ?? SKY_WORLDS[0];

  const grad = ctx.createLinearGradient(0, 0, 0, JET_HEIGHT);
  grad.addColorStop(0, theme.skyTop);
  grad.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, JET_WIDTH, JET_HEIGHT);

  // Sun or Moon + twinkling stars in twilight
  if (worldId === 'twilight') {
    ctx.fillStyle = '#FEF08A';
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 97 + 40) % JET_WIDTH);
      const sy = 26 + ((i * 53) % 210);
      const r = 1.6 + Math.sin(time * 3 + i) * 0.8;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.8, r), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(825, 86, 32, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF9C3';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(825, 84, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#FDE047';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.stroke();
  }

  // Fluffy parallax clouds
  ctx.fillStyle = worldId === 'twilight' ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.82)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 210 - scrollX * 0.22) % (JET_WIDTH + 180) + (JET_WIDTH + 180)) % (JET_WIDTH + 180) - 90;
    const cy = 62 + (i % 3) * 58;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 44, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 24, cy + 5, 24, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26, cy + 5, 26, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far rolling hills
  ctx.fillStyle = theme.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, JET_GROUND_Y);
  for (let x = 0; x <= JET_WIDTH + 40; x += 40) {
    const h = Math.sin((x + scrollX * 0.3) * 0.009) * 34 + Math.cos((x + scrollX * 0.3) * 0.005) * 20;
    ctx.lineTo(x, JET_GROUND_Y - 76 + h);
  }
  ctx.lineTo(JET_WIDTH, JET_GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Near rolling hills
  ctx.fillStyle = theme.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, JET_GROUND_Y);
  for (let x = 0; x <= JET_WIDTH + 30; x += 30) {
    const h = Math.sin((x + scrollX * 0.55) * 0.013 + 1.4) * 22;
    ctx.lineTo(x, JET_GROUND_Y - 34 + h);
  }
  ctx.lineTo(JET_WIDTH, JET_GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Ground strip with scrolling speed dashes
  ctx.fillStyle = theme.groundDirt;
  ctx.fillRect(0, JET_GROUND_Y, JET_WIDTH, JET_HEIGHT - JET_GROUND_Y);
  ctx.fillStyle = theme.groundTop;
  ctx.fillRect(0, JET_GROUND_Y, JET_WIDTH, 18);

  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, JET_GROUND_Y);
  ctx.lineTo(JET_WIDTH, JET_GROUND_Y);
  ctx.stroke();

  // Ground stripe ticks
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  const offset = (scrollX * 1.1) % 64;
  for (let x = -offset; x < JET_WIDTH + 64; x += 64) {
    ctx.fillRect(x, JET_GROUND_Y + 5, 28, 6);
  }
}

export function drawHeroJetpack(
  ctx: CanvasRenderingContext2D,
  characterId: CharacterId,
  x: number,
  y: number,
  vy: number,
  jetting: boolean,
  onGround: boolean,
  hasShield: boolean,
  tripleTimer: number,
  invulnTimer: number,
  muzzleFlash: number,
  time: number,
  accessories: EquippedAccessories,
): void {
  if (invulnTimer > 0 && Math.floor(invulnTimer * 14) % 2 === 1) return;

  ctx.save();
  ctx.translate(x, y);

  // Subtle tilt based on vertical velocity
  const tilt = Math.max(-0.22, Math.min(0.2, vy * 0.00042));
  ctx.rotate(tilt);

  // Jetpack flames when flying
  if (jetting) {
    const flicker = 16 + Math.sin(time * 42) * 6;
    ctx.beginPath();
    ctx.moveTo(-29, 8);
    ctx.lineTo(-22, 8 + flicker);
    ctx.lineTo(-14, 8);
    ctx.closePath();
    ctx.fillStyle = '#F97316';
    ctx.fill();
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-26, 8);
    ctx.lineTo(-22, 8 + flicker * 0.6);
    ctx.lineTo(-17, 8);
    ctx.closePath();
    ctx.fillStyle = '#FDE047';
    ctx.fill();
  }

  // Twin Rocket Jetpack Tank behind critter
  ctx.fillStyle = '#64748B';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-32, -22, 16, 30, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FACC15';
  ctx.fillRect(-30, -13, 12, 6);

  // Big crisp Critter Hero
  const anim: CritterAnimState = onGround ? 'run' : 'jump';
  drawCritter(ctx, {
    characterId,
    x: 0,
    bottomY: 22,
    anim,
    time,
    scale: 1.05,
    facing: 1,
    accessories,
  });

  // Chunky Blaster Cannon held forward
  ctx.fillStyle = tripleTimer > 0 ? '#A855F7' : '#38BDF8';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(10, -8, 28, 13, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.roundRect(32, -6, 8, 9, 3);
  ctx.fill();
  ctx.stroke();

  if (muzzleFlash > 0) {
    ctx.beginPath();
    ctx.arc(46, -1.5, 9 + muzzleFlash * 35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.fill();
  }

  // Bubble Shield glow
  if (hasShield) {
    ctx.beginPath();
    ctx.arc(0, -8, 44 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#38BDF8';
    ctx.stroke();
  }

  ctx.restore();

  // Clear crisp "YOU" marker directly above player
  ctx.save();
  ctx.translate(x, y - 62);
  ctx.fillStyle = '#38BDF8';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-20, -18, 40, 18, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2B1E1A';
  ctx.font = 'bold 11px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('YOU', 0, -8.5);
  ctx.restore();
}

export function drawSkyEnemy(
  ctx: CanvasRenderingContext2D,
  enemy: SkyEnemy,
  time: number,
): void {
  ctx.save();
  ctx.translate(enemy.x, enemy.y);

  // Enemy jet flames
  const flame = 10 + Math.sin(time * 32 + enemy.id) * 4;
  ctx.beginPath();
  ctx.moveTo(enemy.kind === 'boss' ? 28 : 16, 4);
  ctx.lineTo((enemy.kind === 'boss' ? 35 : 22), 4 + flame);
  ctx.lineTo(enemy.kind === 'boss' ? 42 : 28, 4);
  ctx.closePath();
  ctx.fillStyle = enemy.kind === 'boss' ? '#EF4444' : '#FB923C';
  ctx.fill();

  // Telegraph ring right before enemy fires
  if (enemy.telegraphTimer > 0) {
    const pulse = 1 - enemy.telegraphTimer / 0.45;
    ctx.beginPath();
    ctx.arc(-enemy.radius * 0.75, 0, 12 + pulse * 8, 0, Math.PI * 2);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const scale = enemy.kind === 'boss' ? 1.55 : enemy.kind === 'bomber' ? 1.02 : 0.86;
  drawCritter(ctx, {
    characterId: enemy.characterId,
    x: 0,
    bottomY: enemy.kind === 'boss' ? 32 : 18,
    anim: enemy.hurtFlash > 0 ? 'hurt' : 'jump',
    time,
    scale,
    facing: -1,
  });

  // Hurt white flash overlay
  if (enemy.hurtFlash > 0) {
    ctx.beginPath();
    ctx.arc(0, -6, enemy.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fill();
  }

  // Enemy blaster pointing left
  ctx.fillStyle = enemy.kind === 'boss' ? '#DC2626' : '#F97316';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-enemy.radius - 8, -7, enemy.kind === 'boss' ? 28 : 18, enemy.kind === 'boss' ? 14 : 10, 4);
  ctx.fill();
  ctx.stroke();

  // Boss crown + label
  if (enemy.kind === 'boss') {
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-16, -46);
    ctx.lineTo(-10, -60);
    ctx.lineTo(0, -51);
    ctx.lineTo(10, -60);
    ctx.lineTo(16, -46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Crisp Enemy HP Bar above
  if (enemy.hp < enemy.maxHp || enemy.kind === 'boss') {
    const bw = enemy.kind === 'boss' ? 84 : 44;
    const by = enemy.kind === 'boss' ? -72 : -44;
    ctx.fillStyle = '#2B1E1A';
    ctx.beginPath();
    ctx.roundRect(-bw / 2 - 2, by - 2, bw + 4, 10, 5);
    ctx.fill();

    const pct = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillStyle = enemy.kind === 'boss' ? '#FB7185' : '#4ADE80';
    if (pct > 0) {
      ctx.beginPath();
      ctx.roundRect(-bw / 2, by, bw * pct, 6, 3);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawSkyBolt(ctx: CanvasRenderingContext2D, bolt: SkyBolt): void {
  ctx.save();
  ctx.translate(bolt.x, bolt.y);
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.5;

  if (bolt.fromPlayer) {
    ctx.fillStyle = bolt.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, bolt.radius * 1.6, bolt.radius * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(3, -1.5, bolt.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Glowing danger orb for enemy shots
    ctx.beginPath();
    ctx.arc(0, 0, bolt.radius + 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
    ctx.fill();

    ctx.fillStyle = bolt.color;
    ctx.beginPath();
    ctx.arc(0, 0, bolt.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-2, -2, bolt.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSkyPickup(
  ctx: CanvasRenderingContext2D,
  pickup: SkyPickup,
  time: number,
): void {
  const bob = Math.sin(time * 4.5 + pickup.bobPhase) * 4;
  ctx.save();
  ctx.translate(pickup.x, pickup.y + bob);
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.8;

  if (pickup.kind === 'coin') {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 0, pickup.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(-3, -3, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const bgMap = {
      shield: '#38BDF8',
      triple: '#A855F7',
      magnet: '#F97316',
      heart: '#FB7185',
    };
    const labelMap = {
      shield: 'S',
      triple: '3X',
      magnet: 'M',
      heart: '♥',
    };
    ctx.fillStyle = bgMap[pickup.kind];
    ctx.beginPath();
    ctx.arc(0, 0, pickup.radius + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 12px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelMap[pickup.kind], 0, 1);
  }
  ctx.restore();
}

export function drawJetParticles(ctx: CanvasRenderingContext2D, particles: JetParticle[]): void {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawJetFloatTexts(ctx: CanvasRenderingContext2D, texts: JetFloatText[]): void {
  for (const ft of texts) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, ft.life / Math.max(0.2, ft.maxLife * 0.5));
    ctx.font = 'bold 16px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}
