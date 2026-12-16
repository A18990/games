import { CRITTER_OUTLINE, drawCritter } from '../../shared/critters/drawCritter';
import type { CharacterId, EquippedAccessories } from '../../shared/types';
import {
  PLAYER_Y,
  STAR_CANVAS_H,
  STAR_CANVAS_W,
  type BgStar,
  type EnemyOrb,
  type PlayerBolt,
  type SpaceJellyEnemy,
  type SpacePickup,
  type StarFloatText,
  type StarParticle,
} from './types';

function drawSpaceJelly(
  ctx: CanvasRenderingContext2D,
  e: SpaceJellyEnemy,
  elapsedTime: number,
): void {
  const wobble = Math.sin(elapsedTime * 5 + e.phase) * 0.06;
  const r = e.radius;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(1 + wobble, 1 - wobble);

  const bodyFill = e.hitFlash > 0 ? '#FFFFFF' : e.color;

  // Wiggling jelly tentacles underneath
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = e.kind === 'boss' ? 3.2 : 2.4;
  ctx.fillStyle = bodyFill;
  const tentacleCount = e.kind === 'boss' ? 5 : 3;
  for (let i = 0; i < tentacleCount; i++) {
    const frac = i / (tentacleCount - 1) - 0.5;
    const tx = frac * r * 1.1;
    const sway = Math.sin(elapsedTime * 7 + e.phase + i) * 4;
    ctx.beginPath();
    ctx.moveTo(tx - 4, r * 0.35);
    ctx.quadraticCurveTo(tx + sway, r * 0.95, tx + sway * 0.7, r * 1.02);
    ctx.quadraticCurveTo(tx + 5 + sway * 0.4, r * 0.9, tx + 4, r * 0.35);
    ctx.fill();
    ctx.stroke();
  }

  // Main squishy dome
  ctx.fillStyle = bodyFill;
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = e.kind === 'boss' ? 3.6 : 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, Math.PI, 0, false);
  ctx.quadraticCurveTo(r * 0.96, r * 0.48, 0, r * 0.48);
  ctx.quadraticCurveTo(-r * 0.96, r * 0.48, -r * 0.88, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top gloss
  if (e.hitFlash <= 0) {
    ctx.fillStyle = e.accent;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.ellipse(-r * 0.28, -r * 0.42, r * 0.28, r * 0.13, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Crown for armored & boss jellies
  if (e.kind === 'armored' || e.kind === 'boss') {
    const cw = e.kind === 'boss' ? 26 : 12;
    const ch = e.kind === 'boss' ? 20 : 10;
    const topY = -r * 0.85;
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-cw, topY + 2);
    ctx.lineTo(-cw * 0.65, topY - ch);
    ctx.lineTo(0, topY - ch * 0.35);
    ctx.lineTo(cw * 0.65, topY - ch);
    ctx.lineTo(cw, topY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Cute expressive face
  const eyeDist = r * 0.34;
  const eyeRad = e.kind === 'boss' ? 5.5 : 3;
  ctx.fillStyle = CRITTER_OUTLINE;
  ctx.beginPath();
  ctx.arc(-eyeDist, -r * 0.08, eyeRad, 0, Math.PI * 2);
  ctx.arc(eyeDist, -r * 0.08, eyeRad, 0, Math.PI * 2);
  ctx.fill();

  // Eye shine
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-eyeDist - 1, -r * 0.12, eyeRad * 0.4, 0, Math.PI * 2);
  ctx.arc(eyeDist - 1, -r * 0.12, eyeRad * 0.4, 0, Math.PI * 2);
  ctx.fill();

  // Mouth
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = e.kind === 'boss' ? 3 : 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, r * 0.1, r * 0.22, 0.2, Math.PI - 0.2);
  ctx.stroke();

  ctx.restore();

  // HP Bar for multi-HP armored / boss enemies
  if (e.kind === 'boss') {
    const bw = 180;
    const bh = 12;
    const bx = e.x - bw / 2;
    const by = e.y - r - 30;
    ctx.save();
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.roundRect(bx + 2, by + 2, Math.max(0, (bw - 4) * (e.hp / e.maxHp)), bh - 4, 4);
    ctx.fill();
    ctx.restore();
  } else if (e.maxHp > 1 && e.hp < e.maxHp) {
    const bw = 34;
    const bh = 5;
    const bx = e.x - bw / 2;
    const by = e.y - r - 12;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#4ADE80';
    ctx.fillRect(bx + 1, by + 1, Math.max(0, (bw - 2) * (e.hp / e.maxHp)), bh - 2);
  }
}

function drawPlayerStarship(
  ctx: CanvasRenderingContext2D,
  shipX: number,
  shipY: number,
  characterId: CharacterId,
  accessories: EquippedAccessories,
  hasShield: boolean,
  invulnTimer: number,
  elapsedTime: number,
): void {
  if (invulnTimer > 0 && Math.floor(invulnTimer * 14) % 2 === 1) return;

  ctx.save();
  ctx.translate(shipX, shipY);

  // Thruster flames
  const flicker = 10 + Math.sin(elapsedTime * 36) * 4;
  ctx.fillStyle = '#FB923C';
  ctx.beginPath();
  ctx.moveTo(-12, 22);
  ctx.lineTo(-6, 22 + flicker);
  ctx.lineTo(0, 22);
  ctx.moveTo(0, 22);
  ctx.lineTo(6, 22 + flicker);
  ctx.lineTo(12, 22);
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(-6, 24, 4, 0, Math.PI * 2);
  ctx.arc(6, 24, 4, 0, Math.PI * 2);
  ctx.fill();

  // Blue starfighter wings
  ctx.fillStyle = '#2563EB';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.lineTo(34, 16);
  ctx.lineTo(18, 22);
  ctx.lineTo(-18, 22);
  ctx.lineTo(-34, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Twin side blaster cannons
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.roundRect(-27, -2, 7, 16, 3);
  ctx.roundRect(20, -2, 7, 16, 3);
  ctx.fill();
  ctx.stroke();

  // Cream cozy fuselage nose
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.ellipse(0, -2, 16, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Critter inside cockpit canopy!
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, -2, 13, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#BAE6FD';
  ctx.fillRect(-15, -18, 30, 32);
  drawCritter(ctx, {
    characterId,
    x: 0,
    bottomY: 13,
    scale: 0.44,
    anim: 'happy',
    time: elapsedTime,
    facing: 1,
    accessories,
  });
  ctx.restore();

  // Canopy glass rim
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -2, 13, 0, Math.PI * 2);
  ctx.stroke();

  // Bubble shield ring
  if (hasShield) {
    const pulse = 1 + Math.sin(elapsedTime * 7) * 0.05;
    ctx.strokeStyle = '#38BDF8';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 42 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawPickup(ctx: CanvasRenderingContext2D, pk: SpacePickup, elapsedTime: number): void {
  const bob = Math.sin(elapsedTime * 6 + pk.x) * 2;
  ctx.save();
  ctx.translate(pk.x, pk.y + bob);

  if (pk.kind === 'coin') {
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, pk.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-3, -3, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const badgeBg =
    pk.kind === 'weapon' ? '#FACC15' : pk.kind === 'shield' ? '#38BDF8' : '#FB7185';
  ctx.fillStyle = badgeBg;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-pk.radius, -pk.radius, pk.radius * 2, pk.radius * 2, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  ctx.font = '800 13px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    pk.kind === 'weapon' ? '★' : pk.kind === 'shield' ? '◈' : '♥',
    0,
    1,
  );
  ctx.restore();
}

export function drawStarDefenderScene(
  ctx: CanvasRenderingContext2D,
  stars: BgStar[],
  enemies: SpaceJellyEnemy[],
  bolts: PlayerBolt[],
  enemyOrbs: EnemyOrb[],
  pickups: SpacePickup[],
  shipX: number,
  characterId: CharacterId,
  accessories: EquippedAccessories,
  hasShield: boolean,
  invulnTimer: number,
  wave: number,
  elapsedTime: number,
  particles: StarParticle[],
  floatTexts: StarFloatText[],
): void {
  // Cozy Cosmic Sky Backdrop shifting gently by sector
  const sector = Math.floor((wave - 1) / 4) % 3;
  const bg = ctx.createLinearGradient(0, 0, 0, STAR_CANVAS_H);
  if (sector === 0) {
    bg.addColorStop(0, '#0F172A');
    bg.addColorStop(1, '#1E3A8A');
  } else if (sector === 1) {
    bg.addColorStop(0, '#1E1B4B');
    bg.addColorStop(1, '#4C1D95');
  } else {
    bg.addColorStop(0, '#0F172A');
    bg.addColorStop(1, '#065F46');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STAR_CANVAS_W, STAR_CANVAS_H);

  // Soft distant ringed planet silhouette
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = '#93C5FD';
  ctx.beginPath();
  ctx.arc(690, 130, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#DBEAFE';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(690, 130, 96, 20, -0.25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Twinkling scrolling starfield
  for (const st of stars) {
    ctx.fillStyle = `rgba(255, 255, 255, ${st.alpha})`;
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player Star-Beams
  for (const b of bolts) {
    ctx.save();
    ctx.fillStyle = b.color;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(b.x - 4, b.y - 10, 8, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Enemy Jelly Orbs
  for (const orb of enemyOrbs) {
    ctx.save();
    ctx.fillStyle = orb.color;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Space Jelly Enemies & Bosses
  for (const e of enemies) {
    drawSpaceJelly(ctx, e, elapsedTime);
  }

  // Pickups
  for (const pk of pickups) {
    drawPickup(ctx, pk, elapsedTime);
  }

  // Player Starship + Pilot Critter
  drawPlayerStarship(
    ctx,
    shipX,
    PLAYER_Y,
    characterId,
    accessories,
    hasShield,
    invulnTimer,
    elapsedTime,
  );

  // Burst particles
  for (const pt of particles) {
    const a = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Float texts
  for (const ft of floatTexts) {
    const a = Math.max(0, Math.min(1, ft.life / ft.maxLife));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '800 18px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#0F172A';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}
