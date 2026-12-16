import type { CharacterId, CritterAnimState, EquippedAccessories } from '../types';
import { getCritterProfile } from './catalog';

export const CRITTER_OUTLINE = '#2B1E1A';

export interface DrawCritterOptions {
  characterId: CharacterId;
  x: number;
  bottomY: number;
  anim: CritterAnimState;
  time: number;
  scale?: number;
  facing?: 1 | -1;
  accessories?: EquippedAccessories;
}

export function drawCritter(
  ctx: CanvasRenderingContext2D,
  opts: DrawCritterOptions,
): void {
  const profile = getCritterProfile(opts.characterId);
  const scale = opts.scale ?? 1;
  const facing = opts.facing ?? 1;
  const t = opts.time;

  // Squash & stretch animation curves
  let sx = 1;
  let sy = 1;
  let bobY = 0;
  let tilt = 0;

  if (opts.anim === 'run') {
    const step = Math.sin(t * 16);
    sx = 1 + step * 0.06;
    sy = 1 - step * 0.06;
    bobY = -Math.abs(step) * 4;
    tilt = step * 0.05;
  } else if (opts.anim === 'jump') {
    sx = 0.9;
    sy = 1.12;
    tilt = -0.06;
  } else if (opts.anim === 'duck') {
    sx = 1.24;
    sy = 0.72;
    bobY = 4;
  } else if (opts.anim === 'happy' || opts.anim === 'win') {
    const hop = Math.abs(Math.sin(t * 6));
    bobY = -hop * 5;
    sx = 1 + (1 - hop) * 0.05;
    sy = 1 - (1 - hop) * 0.04;
  } else if (opts.anim === 'hurt') {
    sx = 1.1;
    sy = 0.9;
    tilt = Math.sin(t * 28) * 0.12;
  } else {
    const breath = Math.sin(t * 3.4);
    sx = 1 + breath * 0.025;
    sy = 1 - breath * 0.025;
  }

  ctx.save();
  ctx.translate(opts.x, opts.bottomY + bobY);
  ctx.scale(facing * scale * sx, scale * sy);
  ctx.rotate(tilt);

  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Tail behind body
  if (opts.characterId === 'dino' || opts.characterId === 'fox' || opts.characterId === 'kitten') {
    ctx.fillStyle = profile.bodyColor;
    ctx.beginPath();
    ctx.ellipse(-16, -12, 10, 6, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (opts.characterId === 'fox') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-22, -15, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Feet / Legs
  const stride = opts.anim === 'run' ? Math.sin(t * 16) * 6 : 0;
  ctx.fillStyle = opts.characterId === 'penguin' || opts.characterId === 'owl' ? '#F59E0B' : profile.bodyColor;
  ctx.beginPath();
  ctx.ellipse(-7 + stride, -4, 6.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(7 - stride, -4, 6.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Small stubby body
  ctx.fillStyle = profile.bodyColor;
  ctx.beginPath();
  ctx.ellipse(0, -16, 15, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belly patch
  ctx.fillStyle = profile.bellyColor;
  ctx.beginPath();
  ctx.ellipse(2, -15, 9, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Optional Cozy Scarf around neck
  const scarf = opts.accessories?.scarf;
  if (scarf && scarf !== 'none') {
    const scarfColor =
      scarf === 'red-scarf' ? '#F43F5E' : scarf === 'sky-scarf' ? '#38BDF8' : '#FBBF24';
    ctx.fillStyle = scarfColor;
    ctx.beginPath();
    ctx.roundRect(-14, -29, 28, 7, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-13, -24, 7, 11, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Species Ears / Crest behind/on head
  if (opts.characterId === 'bunny') {
    ctx.fillStyle = profile.bodyColor;
    ctx.beginPath();
    ctx.ellipse(-7, -56, 5.5, 13, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(6, -56, 5.5, 13, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FBCFE8';
    ctx.beginPath();
    ctx.ellipse(-7, -56, 2.8, 8, -0.15, 0, Math.PI * 2);
    ctx.ellipse(6, -56, 2.8, 8, 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (opts.characterId === 'fox' || opts.characterId === 'kitten') {
    ctx.fillStyle = profile.bodyColor;
    ctx.beginPath();
    ctx.moveTo(-14, -44);
    ctx.lineTo(-18, -58);
    ctx.lineTo(-4, -50);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, -50);
    ctx.lineTo(17, -58);
    ctx.lineTo(14, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (opts.characterId === 'panda') {
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(-13, -49, 6.5, 0, Math.PI * 2);
    ctx.arc(13, -49, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (opts.characterId === 'dino') {
    ctx.fillStyle = profile.accentColor;
    for (const [sxPos, syPos] of [
      [-15, -42],
      [-17, -33],
      [-10, -49],
    ]) {
      ctx.beginPath();
      ctx.arc(sxPos, syPos, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (opts.characterId === 'owl') {
    ctx.fillStyle = profile.accentColor;
    ctx.beginPath();
    ctx.moveTo(-14, -46);
    ctx.lineTo(-19, -54);
    ctx.lineTo(-8, -50);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, -50);
    ctx.lineTo(19, -54);
    ctx.lineTo(14, -46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (opts.characterId === 'frog') {
    ctx.fillStyle = profile.bodyColor;
    ctx.beginPath();
    ctx.arc(-9, -50, 7, 0, Math.PI * 2);
    ctx.arc(9, -50, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Big Cute Head
  ctx.fillStyle = profile.bodyColor;
  ctx.beginPath();
  ctx.ellipse(0, -37, 18.5, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Species facial details
  if (opts.characterId === 'panda') {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(-6, -37, 5, 4.2, -0.25, 0, Math.PI * 2);
    ctx.ellipse(8, -37, 5, 4.2, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (opts.characterId === 'penguin') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(2, -35, 12.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Big Shiny Blinking Eyes
  const blinkCycle = t % 3.8;
  const blinking = blinkCycle > 3.66;
  const eyePositions = opts.characterId === 'frog' ? [[-9, -50], [9, -50]] : [[-5.5, -38], [8.5, -38]];

  for (const [ex, ey] of eyePositions) {
    if (opts.anim === 'hurt') {
      ctx.strokeStyle = CRITTER_OUTLINE;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ex - 3, ey - 3);
      ctx.lineTo(ex + 3, ey + 3);
      ctx.moveTo(ex + 3, ey - 3);
      ctx.lineTo(ex - 3, ey + 3);
      ctx.stroke();
    } else if (blinking) {
      ctx.strokeStyle = CRITTER_OUTLINE;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ex - 3.5, ey);
      ctx.lineTo(ex + 3.5, ey);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex, ey, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = CRITTER_OUTLINE;
      ctx.beginPath();
      ctx.arc(ex + 0.8, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + 1.8, ey - 1.3, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rosy Cheeks
  ctx.fillStyle = profile.cheekColor;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.ellipse(-10, -32, 3.4, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(12, -32, 3.4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Nose / Beak / Happy Mouth
  if (opts.characterId === 'penguin' || opts.characterId === 'owl') {
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(1, -34);
    ctx.lineTo(7, -32);
    ctx.lineTo(1, -29);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(2.5, -31.5, 3, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  // Helmet (over head)
  const helmet = opts.accessories?.helmet;
  if (helmet === 'space-helmet') {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.34)';
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -37, 22.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (helmet === 'bike-helmet') {
    ctx.fillStyle = '#F97316';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -40, 19.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Hat (on top of head)
  const hat = opts.accessories?.hat;
  if (hat === 'crown') {
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, -52);
    ctx.lineTo(-12, -64);
    ctx.lineTo(-4, -57);
    ctx.lineTo(0, -67);
    ctx.lineTo(4, -57);
    ctx.lineTo(12, -64);
    ctx.lineTo(10, -52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'party-hat') {
    ctx.fillStyle = '#EC4899';
    ctx.beginPath();
    ctx.moveTo(-9, -51);
    ctx.lineTo(0, -70);
    ctx.lineTo(9, -51);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, -71, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'wizard-hat') {
    ctx.fillStyle = '#6366F1';
    ctx.beginPath();
    ctx.ellipse(0, -52, 16, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-9, -52);
    ctx.lineTo(2, -73);
    ctx.lineTo(9, -52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'flower-crown') {
    for (const fx of [-9, 0, 9]) {
      ctx.fillStyle = fx === 0 ? '#F472B6' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(fx, -53, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}
