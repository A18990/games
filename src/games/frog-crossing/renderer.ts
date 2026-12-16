import { CRITTER_OUTLINE, drawCritter } from '../../shared/critters/drawCritter';
import type { CharacterId, CritterAnimState, EquippedAccessories } from '../../shared/types';
import { isRailWarningActive } from './engine';
import {
  FROG_CANVAS_H,
  FROG_CANVAS_W,
  PLAYABLE_MAX_COL,
  PLAYABLE_MIN_COL,
  TILE_SIZE,
  type CrossingLane,
  type FrogFloatText,
  type FrogParticle,
  type FrogPlayer,
  type LaneVehicle,
  type RiverLog,
} from './types';

export function rowToScreenCenterY(row: number, cameraRow: number): number {
  return FROG_CANVAS_H - (row - cameraRow + 1.4) * TILE_SIZE;
}

function drawTreeOrBush(ctx: CanvasRenderingContext2D, cx: number, cy: number, variant: number): void {
  ctx.save();
  // Shadow
  ctx.fillStyle = 'rgba(43, 30, 26, 0.2)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 19, 19, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (variant % 2 === 0) {
    // Trunk
    ctx.fillStyle = '#92400E';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(cx - 6, cy + 2, 12, 18, 4);
    ctx.fill();
    ctx.stroke();

    // Leafy canopy
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.arc(cx, cy - 5, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.arc(cx - 5, cy - 10, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Cozy flowering bush
    ctx.fillStyle = '#22C55E';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx - 9, cy + 4, 12, 0, Math.PI * 2);
    ctx.arc(cx + 9, cy + 4, 12, 0, Math.PI * 2);
    ctx.arc(cx, cy - 4, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tiny berries/flowers
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(cx - 6, cy + 2, 3, 0, Math.PI * 2);
    ctx.arc(cx + 7, cy - 1, 3, 0, Math.PI * 2);
    ctx.arc(cx, cy - 9, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVehicle(ctx: CanvasRenderingContext2D, v: LaneVehicle, cy: number): void {
  const dir = v.speed >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(v.x + v.width / 2, cy);
  if (dir < 0) ctx.scale(-1, 1);

  if (v.variant === 'train') {
    const hw = v.width / 2;
    const h = 42;
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.roundRect(-hw + 4, -h / 2 + 6, v.width - 8, h, 10);
    ctx.fill();

    // Train body (coaches + engine front on right)
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-hw, -h / 2, v.width, h, 10);
    ctx.fill();
    ctx.stroke();

    // Golden stripe
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-hw + 4, -5, v.width - 14, 10);

    // Windows along train
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2;
    for (let wx = -hw + 16; wx < hw - 52; wx += 42) {
      ctx.beginPath();
      ctx.roundRect(wx, -15, 26, 30, 5);
      ctx.fill();
      ctx.stroke();
    }

    // Engine cab nose
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(hw - 42, -16, 26, 32, 6);
    ctx.fill();
    ctx.stroke();

    // Bright headlight beam
    ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
    ctx.beginPath();
    ctx.moveTo(hw, -8);
    ctx.lineTo(hw + 46, -22);
    ctx.lineTo(hw + 46, 22);
    ctx.lineTo(hw, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  const hw = v.width / 2;
  const hh = 19;

  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.beginPath();
  ctx.roundRect(-hw + 2, -hh + 5, v.width - 4, hh * 2, 10);
  ctx.fill();

  // Wheels
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.roundRect(-hw + 8, -hh - 3, 14, 6, 3);
  ctx.roundRect(hw - 22, -hh - 3, 14, 6, 3);
  ctx.roundRect(-hw + 8, hh - 3, 14, 6, 3);
  ctx.roundRect(hw - 22, hh - 3, 14, 6, 3);
  ctx.fill();

  // Chassis
  ctx.fillStyle = v.color;
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-hw, -hh, v.width, hh * 2, 10);
  ctx.fill();
  ctx.stroke();

  // Roof / windshield
  ctx.fillStyle = '#E0F2FE';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-hw + 14, -hh + 5, v.width - 30, (hh - 5) * 2, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = v.accent;
  ctx.beginPath();
  ctx.roundRect(-hw + 18, -hh + 8, v.width - 46, (hh - 8) * 2, 4);
  ctx.fill();

  if (v.variant === 'taxi') {
    ctx.fillStyle = '#2B1E1A';
    ctx.fillRect(-6, -5, 12, 10);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-4, -3, 8, 6);
  }

  // Headlights
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(hw - 4, -10, 3.2, 0, Math.PI * 2);
  ctx.arc(hw - 4, 10, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawRiverLog(ctx: CanvasRenderingContext2D, log: RiverLog, cy: number): void {
  ctx.save();
  if (log.kind === 'lily') {
    const cx = log.x + log.width / 2;
    const rad = log.width * 0.42;
    ctx.fillStyle = 'rgba(14, 116, 144, 0.32)';
    ctx.beginPath();
    ctx.arc(cx, cy + 4, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4ADE80';
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rad, 0.28, Math.PI * 2 - 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tiny pink lotus bloom
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(cx - 8, cy - 6, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  const h = 38;
  // Water shadow
  ctx.fillStyle = 'rgba(14, 116, 144, 0.34)';
  ctx.beginPath();
  ctx.roundRect(log.x + 2, cy - h / 2 + 5, log.width, h, 14);
  ctx.fill();

  // Log body
  ctx.fillStyle = '#B45309';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(log.x, cy - h / 2, log.width, h, 14);
  ctx.fill();
  ctx.stroke();

  // Lighter wood bark highlights
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(log.x + 14, cy - 7);
  ctx.lineTo(log.x + log.width - 18, cy - 7);
  ctx.moveTo(log.x + 24, cy + 7);
  ctx.lineTo(log.x + log.width - 14, cy + 7);
  ctx.stroke();

  // Cut ring end
  ctx.fillStyle = '#FDE68A';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(log.x + log.width - 9, cy, 6, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawFrogCrossingScene(
  ctx: CanvasRenderingContext2D,
  lanes: CrossingLane[],
  player: FrogPlayer,
  cameraRow: number,
  characterId: CharacterId,
  accessories: EquippedAccessories,
  elapsedTime: number,
  particles: FrogParticle[],
  floatTexts: FrogFloatText[],
): void {
  // Base meadow background
  ctx.fillStyle = '#86EFAC';
  ctx.fillRect(0, 0, FROG_CANVAS_W, FROG_CANVAS_H);

  // Draw lanes bottom-to-top
  for (const lane of lanes) {
    const cy = rowToScreenCenterY(lane.row, cameraRow);
    const topY = cy - TILE_SIZE / 2;
    if (topY > FROG_CANVAS_H + TILE_SIZE || topY + TILE_SIZE < -TILE_SIZE) continue;

    if (lane.kind === 'grass') {
      ctx.fillStyle = lane.row % 2 === 0 ? '#86EFAC' : '#6EE7B7';
      ctx.fillRect(0, topY, FROG_CANVAS_W, TILE_SIZE + 1);
      // Soft grass blades
      ctx.fillStyle = '#22C55E';
      for (let gx = 90; gx < FROG_CANVAS_W - 60; gx += 120) {
        const off = (lane.row * 37) % 40;
        ctx.fillRect(gx + off, cy + 8, 4, 8);
        ctx.fillRect(gx + off + 6, cy + 10, 4, 6);
      }
    } else if (lane.kind === 'goal') {
      ctx.fillStyle = '#DCFCE7';
      ctx.fillRect(0, topY, FROG_CANVAS_W, TILE_SIZE + 1);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(0, topY, FROG_CANVAS_W, 5);
      ctx.fillRect(0, topY + TILE_SIZE - 5, FROG_CANVAS_W, 5);

      ctx.fillStyle = '#15803D';
      ctx.font = '800 15px Fredoka, Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`SAFE POND SANCTUARY · STAGE ${Math.floor(lane.row / 16) + 1}`, FROG_CANVAS_W / 2, cy);
    } else if (lane.kind === 'road') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, topY, FROG_CANVAS_W, TILE_SIZE + 1);
      // Top & bottom curbs
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(0, topY, FROG_CANVAS_W, 3);
      ctx.fillRect(0, topY + TILE_SIZE - 3, FROG_CANVAS_W, 3);
      // Dashed lane markings
      ctx.fillStyle = '#FACC15';
      for (let dx = 20; dx < FROG_CANVAS_W; dx += 52) {
        ctx.fillRect(dx, cy - 2, 26, 4);
      }
    } else if (lane.kind === 'river') {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(0, topY, FROG_CANVAS_W, TILE_SIZE + 1);
      // Animated water shimmer waves
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      const shift = ((elapsedTime * lane.speed * 0.4) % 90 + 90) % 90;
      for (let wx = -40 + shift; wx < FROG_CANVAS_W + 40; wx += 90) {
        ctx.beginPath();
        ctx.moveTo(wx, cy - 12);
        ctx.quadraticCurveTo(wx + 14, cy - 16, wx + 28, cy - 12);
        ctx.moveTo(wx + 32, cy + 12);
        ctx.quadraticCurveTo(wx + 46, cy + 8, wx + 60, cy + 12);
        ctx.stroke();
      }
    } else if (lane.kind === 'rail') {
      ctx.fillStyle = '#D6D3D1';
      ctx.fillRect(0, topY, FROG_CANVAS_W, TILE_SIZE + 1);
      // Wooden sleepers
      ctx.fillStyle = '#92400E';
      for (let sx = 12; sx < FROG_CANVAS_W; sx += 28) {
        ctx.fillRect(sx, topY + 8, 12, TILE_SIZE - 16);
      }
      // Steel rails
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, cy - 14, FROG_CANVAS_W, 5);
      ctx.fillRect(0, cy + 9, FROG_CANVAS_W, 5);

      // Telegraphed warning flash!
      if (isRailWarningActive(lane) && !lane.railActiveTrain) {
        const blink = Math.sin(elapsedTime * 22) > 0;
        if (blink) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
          ctx.fillRect(0, topY, FROG_CANVAS_W, TILE_SIZE);
        }
        // Left & right crossing signal lights
        for (const lx of [PLAYABLE_MIN_COL * TILE_SIZE - 18, (PLAYABLE_MAX_COL + 1) * TILE_SIZE + 18]) {
          ctx.fillStyle = blink ? '#EF4444' : '#7F1D1D';
          ctx.strokeStyle = CRITTER_OUTLINE;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(lx, cy, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Border forest trees on col 0 and col 13 (even along road/river edges!)
    if (lane.kind === 'grass' || lane.kind === 'goal') {
      drawTreeOrBush(ctx, 0.5 * TILE_SIZE, cy, lane.row);
      drawTreeOrBush(ctx, 13.5 * TILE_SIZE, cy, lane.row + 1);
    } else {
      ctx.fillStyle = 'rgba(43, 30, 26, 0.14)';
      ctx.fillRect(0, topY, PLAYABLE_MIN_COL * TILE_SIZE, TILE_SIZE);
      ctx.fillRect((PLAYABLE_MAX_COL + 1) * TILE_SIZE, topY, TILE_SIZE, TILE_SIZE);
    }

    // Grass obstacles
    for (const oc of lane.obstacles) {
      drawTreeOrBush(ctx, (oc + 0.5) * TILE_SIZE, cy, lane.row + oc);
    }

    // River logs/lilies
    for (const log of lane.logs) {
      drawRiverLog(ctx, log, cy);
    }

    // Collectible coins
    for (const cn of lane.coins) {
      if (cn.collected) continue;
      const cx = (cn.col + 0.5) * TILE_SIZE;
      const bob = Math.sin(elapsedTime * 5 + lane.row) * 3;
      ctx.save();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = CRITTER_OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(cx - 3, cy + bob - 3, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Vehicles & Express Trains
    for (const v of lane.vehicles) {
      drawVehicle(ctx, v, cy);
    }
  }

  // Draw Player Critter with parabolic hop arc!
  const playerScreenY = rowToScreenCenterY(player.worldY, cameraRow);
  const hopArc = player.hopProgress < 1 ? Math.sin(player.hopProgress * Math.PI) * 20 : 0;
  const blinkSkip = player.invulnTimer > 0 && Math.floor(player.invulnTimer * 14) % 2 === 1;

  if (!blinkSkip) {
    ctx.save();
    // Ground shadow stays on lane
    ctx.fillStyle = 'rgba(43, 30, 26, 0.25)';
    const shScale = 1 - hopArc * 0.015;
    ctx.beginPath();
    ctx.ellipse(player.worldX, playerScreenY + 18, 17 * shScale, 7 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    const animState: CritterAnimState =
      player.hopProgress < 1 ? 'jump' : 'idle';
    drawCritter(ctx, {
      characterId,
      x: player.worldX,
      bottomY: playerScreenY + 18 - hopArc,
      scale: 0.72,
      anim: animState,
      time: elapsedTime,
      facing: player.facing === 'left' ? -1 : 1,
      accessories,
    });
    ctx.restore();
  }

  // Particles
  for (const pt of particles) {
    const a = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Float texts
  for (const ft of floatTexts) {
    const a = Math.max(0, Math.min(1, ft.life / ft.maxLife));
    const fy = rowToScreenCenterY(ft.worldRow, cameraRow) - (1 - a) * 24;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '800 19px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2B1E1A';
    ctx.strokeText(ft.text, ft.x, fy);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, fy);
    ctx.restore();
  }
}
