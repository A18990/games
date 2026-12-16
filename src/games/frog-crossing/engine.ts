import {
  FROG_CANVAS_W,
  PLAYABLE_MAX_COL,
  PLAYABLE_MIN_COL,
  TILE_SIZE,
  type CrossingLane,
  type LaneKind,
  type LaneVehicle,
  type RiverLog,
} from './types';

const CAR_PALETTES = [
  { color: '#FB7185', accent: '#FFE4E6', variant: 'car' as const },
  { color: '#FACC15', accent: '#FEF9C3', variant: 'taxi' as const },
  { color: '#38BDF8', accent: '#E0F2FE', variant: 'van' as const },
  { color: '#A78BFA', accent: '#EDE9FE', variant: 'car' as const },
  { color: '#FB923C', accent: '#FFEDD5', variant: 'van' as const },
];

export function stageFromRow(row: number): number {
  return Math.floor(Math.max(0, row) / 16) + 1;
}

export function createLane(
  row: number,
  rng: () => number,
  prevKind?: LaneKind,
): CrossingLane {
  const stage = stageFromRow(row);
  const diffScale = 1 + Math.min(0.9, (stage - 1) * 0.12);

  // Starting sanctuary rows 0..2 and Goal sanctuary every 16 rows
  if (row <= 2) {
    return {
      row,
      kind: 'grass',
      dir: 1,
      speed: 0,
      obstacles: row === 0 ? [1, 2, 11, 12] : [],
      vehicles: [],
      logs: [],
      coins: row === 2 ? [{ col: 6, collected: false }] : [],
      railCycleTimer: 0,
      railCooldown: 6,
      railWarnDuration: 1.25,
      railActiveTrain: false,
    };
  }

  if (row > 0 && row % 16 === 0) {
    return {
      row,
      kind: 'goal',
      dir: 1,
      speed: 0,
      obstacles: [],
      vehicles: [],
      logs: [],
      coins: [
        { col: 4, collected: false },
        { col: 9, collected: false },
      ],
      railCycleTimer: 0,
      railCooldown: 6,
      railWarnDuration: 1.25,
      railActiveTrain: false,
    };
  }

  // Row right after goal is always safe grass
  if (row % 16 === 1) {
    return {
      row,
      kind: 'grass',
      dir: 1,
      speed: 0,
      obstacles: [],
      vehicles: [],
      logs: [],
      coins: [],
      railCycleTimer: 0,
      railCooldown: 6,
      railWarnDuration: 1.25,
      railActiveTrain: false,
    };
  }

  // Choose next lane kind with good pacing (avoid 4+ consecutive same hazard or instant rail after rail)
  const roll = rng();
  let kind: LaneKind;
  if (prevKind === 'rail') {
    kind = roll < 0.45 ? 'grass' : 'road';
  } else if (roll < 0.24) {
    kind = 'grass';
  } else if (roll < 0.62) {
    kind = 'road';
  } else if (roll < 0.88) {
    kind = 'river';
  } else {
    kind = 'rail';
  }

  const dir: 1 | -1 = rng() < 0.5 ? 1 : -1;

  if (kind === 'grass') {
    const obstacles: number[] = [];
    for (let c = PLAYABLE_MIN_COL; c <= PLAYABLE_MAX_COL; c++) {
      // Keep center lanes friendly; sparse cozy bushes/stumps
      if (c >= 5 && c <= 8 && rng() < 0.85) continue;
      if (rng() < 0.22) obstacles.push(c);
    }
    const coins = rng() < 0.45 ? [{ col: 4 + Math.floor(rng() * 5), collected: false }] : [];
    // Ensure coin not on an obstacle
    const cleanCoins = coins.filter((cn) => !obstacles.includes(cn.col));
    return {
      row,
      kind,
      dir,
      speed: 0,
      obstacles,
      vehicles: [],
      logs: [],
      coins: cleanCoins,
      railCycleTimer: 0,
      railCooldown: 6,
      railWarnDuration: 1.25,
      railActiveTrain: false,
    };
  }

  if (kind === 'road') {
    const baseSpeed = (82 + rng() * 68) * diffScale;
    const speed = baseSpeed * dir;
    const count = 2 + (rng() < 0.45 ? 1 : 0);
    const totalSpan = FROG_CANVAS_W + 180;
    const gap = totalSpan / count;
    const vehicles: LaneVehicle[] = [];
    const offset = rng() * gap;
    for (let i = 0; i < count; i++) {
      const style = CAR_PALETTES[Math.floor(rng() * CAR_PALETTES.length)];
      const width = style.variant === 'van' ? 92 : 70;
      vehicles.push({
        x: ((offset + i * gap) % totalSpan) - 90,
        width,
        speed,
        color: style.color,
        accent: style.accent,
        variant: style.variant,
      });
    }
    const coins =
      rng() < 0.35
        ? [{ col: PLAYABLE_MIN_COL + 2 + Math.floor(rng() * 8), collected: false }]
        : [];
    return {
      row,
      kind,
      dir,
      speed,
      obstacles: [],
      vehicles,
      logs: [],
      coins,
      railCycleTimer: 0,
      railCooldown: 6,
      railWarnDuration: 1.25,
      railActiveTrain: false,
    };
  }

  if (kind === 'river') {
    const baseSpeed = (62 + rng() * 52) * diffScale;
    const speed = baseSpeed * dir;
    const useLilies = rng() < 0.28;
    const logs: RiverLog[] = [];
    if (useLilies) {
      const count = 4;
      const totalSpan = FROG_CANVAS_W + 140;
      const gap = totalSpan / count;
      const offset = rng() * gap;
      for (let i = 0; i < count; i++) {
        logs.push({
          x: ((offset + i * gap) % totalSpan) - 70,
          width: 72,
          speed,
          kind: 'lily',
        });
      }
    } else {
      const count = 3;
      const totalSpan = FROG_CANVAS_W + 220;
      const gap = totalSpan / count;
      const offset = rng() * gap;
      for (let i = 0; i < count; i++) {
        logs.push({
          x: ((offset + i * gap) % totalSpan) - 110,
          width: 126 + Math.floor(rng() * 44),
          speed,
          kind: 'log',
        });
      }
    }
    return {
      row,
      kind,
      dir,
      speed,
      obstacles: [],
      vehicles: [],
      logs,
      coins: [],
      railCycleTimer: 0,
      railCooldown: 6,
      railWarnDuration: 1.25,
      railActiveTrain: false,
    };
  }

  // Rail lane with telegraphed warning light + fast toy express train
  const railSpeed = (440 + Math.min(180, stage * 28)) * dir;
  const railCooldown = Math.max(3.2, 5.4 - stage * 0.25 + rng() * 1.8);
  return {
    row,
    kind: 'rail',
    dir,
    speed: railSpeed,
    obstacles: [],
    vehicles: [],
    logs: [],
    coins: rng() < 0.4 ? [{ col: 6, collected: false }] : [],
    railCycleTimer: rng() * (railCooldown * 0.6),
    railCooldown,
    railWarnDuration: 1.3,
    railActiveTrain: false,
  };
}

export function updateLaneEntities(lane: CrossingLane, dt: number): void {
  if (lane.kind === 'road') {
    const wrapLeft = -130;
    const wrapRight = FROG_CANVAS_W + 130;
    const span = wrapRight - wrapLeft;
    for (const v of lane.vehicles) {
      v.x += v.speed * dt;
      if (v.speed > 0 && v.x > wrapRight) v.x -= span;
      if (v.speed < 0 && v.x + v.width < wrapLeft) v.x += span;
    }
  } else if (lane.kind === 'river') {
    const wrapLeft = -200;
    const wrapRight = FROG_CANVAS_W + 200;
    const span = wrapRight - wrapLeft;
    for (const log of lane.logs) {
      log.x += log.speed * dt;
      if (log.speed > 0 && log.x > wrapRight) log.x -= span;
      if (log.speed < 0 && log.x + log.width < wrapLeft) log.x += span;
    }
  } else if (lane.kind === 'rail') {
    if (!lane.railActiveTrain) {
      lane.railCycleTimer += dt;
      if (lane.railCycleTimer >= lane.railCooldown) {
        lane.railActiveTrain = true;
        lane.railCycleTimer = 0;
        const trainWidth = 340;
        lane.vehicles = [
          {
            x: lane.dir > 0 ? -trainWidth - 30 : FROG_CANVAS_W + 30,
            width: trainWidth,
            speed: lane.speed,
            color: '#EF4444',
            accent: '#FACC15',
            variant: 'train',
          },
        ];
      }
    } else {
      const train = lane.vehicles[0];
      if (train) {
        train.x += train.speed * dt;
        if (
          (train.speed > 0 && train.x > FROG_CANVAS_W + 40) ||
          (train.speed < 0 && train.x + train.width < -40)
        ) {
          lane.railActiveTrain = false;
          lane.vehicles = [];
          lane.railCycleTimer = 0;
        }
      } else {
        lane.railActiveTrain = false;
      }
    }
  }
}

export function isRailWarningActive(lane: CrossingLane): boolean {
  if (lane.kind !== 'rail') return false;
  if (lane.railActiveTrain) return true;
  return lane.railCycleTimer >= lane.railCooldown - lane.railWarnDuration;
}

export function findSafeLogUnderPlayer(lane: CrossingLane, playerX: number): RiverLog | null {
  if (lane.kind !== 'river') return null;
  for (const log of lane.logs) {
    // Forgiving edge margin (+8px) so riding feels great
    if (playerX >= log.x - 8 && playerX <= log.x + log.width + 8) {
      return log;
    }
  }
  return null;
}

export function checkVehicleCollision(lane: CrossingLane, playerX: number): boolean {
  const frogHalfW = 16;
  for (const v of lane.vehicles) {
    if (playerX + frogHalfW > v.x + 5 && playerX - frogHalfW < v.x + v.width - 5) {
      return true;
    }
  }
  return false;
}

export function colToCenterX(col: number): number {
  return (col + 0.5) * TILE_SIZE;
}

export function xToNearestPlayableCol(x: number): number {
  const raw = Math.round(x / TILE_SIZE - 0.5);
  return Math.max(PLAYABLE_MIN_COL, Math.min(PLAYABLE_MAX_COL, raw));
}

export function isColOutOfPlayableBounds(x: number): boolean {
  return x < PLAYABLE_MIN_COL * TILE_SIZE - 12 || x > (PLAYABLE_MAX_COL + 1) * TILE_SIZE + 12;
}
