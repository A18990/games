import {
  STAR_CANVAS_W,
  type BgStar,
  type JellyEnemyKind,
  type PickupKind,
  type PlayerBolt,
  type SpaceJellyEnemy,
  type WeaponTier,
} from './types';

let enemyUid = 1;

export function createStarfield(count = 70): BgStar[] {
  const stars: BgStar[] = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * STAR_CANVAS_W,
      y: Math.random() * 540,
      size: 1.2 + Math.random() * 2.4,
      speed: 22 + Math.random() * 58,
      alpha: 0.35 + Math.random() * 0.6,
    });
  }
  return stars;
}

export function spawnWaveEnemies(
  wave: number,
  rng: () => number,
): SpaceJellyEnemy[] {
  const enemies: SpaceJellyEnemy[] = [];

  // Every 4th wave is a King Cosmic Jelly Boss + side escorts!
  if (wave % 4 === 0) {
    const bossTier = Math.floor(wave / 4);
    const bossHp = 26 + (bossTier - 1) * 14;
    enemies.push({
      id: enemyUid++,
      kind: 'boss',
      x: STAR_CANVAS_W / 2,
      y: 112,
      baseX: STAR_CANVAS_W / 2,
      vx: 85 + bossTier * 15,
      vy: 0,
      radius: 48,
      hp: bossHp,
      maxHp: bossHp,
      color: '#A855F7',
      accent: '#FACC15',
      phase: 0,
      fireCooldown: 1.3,
      hitFlash: 0,
    });

    // 4 cheerful escort jellies
    const escorts = 4;
    for (let i = 0; i < escorts; i++) {
      const ex = 150 + i * 180;
      enemies.push({
        id: enemyUid++,
        kind: 'weaver',
        x: ex,
        y: 190,
        baseX: ex,
        vx: 0,
        vy: 14,
        radius: 21,
        hp: 2 + Math.floor(bossTier / 2),
        maxHp: 2 + Math.floor(bossTier / 2),
        color: '#FB7185',
        accent: '#FFE4E6',
        phase: i * 1.1,
        fireCooldown: 2.2 + rng() * 1.4,
        hitFlash: 0,
      });
    }
    return enemies;
  }

  const rows = Math.min(4, 2 + Math.floor((wave + 1) / 2));
  const cols = Math.min(8, 5 + Math.floor(wave / 2));
  const spacingX = Math.min(86, Math.floor(640 / Math.max(1, cols - 1)));
  const startX = STAR_CANVAS_W / 2 - ((cols - 1) * spacingX) / 2;
  const descentSpeed = 12 + Math.min(20, wave * 2.2);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let kind: JellyEnemyKind = 'scout';
      let hp = 1;
      let color = '#38BDF8';
      let accent = '#E0F2FE';
      let radius = 20;

      if (r === 0 && wave >= 2) {
        kind = 'armored';
        hp = 3 + Math.floor(wave / 5);
        color = '#A78BFA';
        accent = '#FACC15';
        radius = 23;
      } else if (r === 1 || (wave >= 3 && (r + c) % 3 === 0)) {
        kind = 'weaver';
        hp = 2;
        color = '#FB7185';
        accent = '#FFE4E6';
        radius = 21;
      }

      const bx = startX + c * spacingX;
      enemies.push({
        id: enemyUid++,
        kind,
        x: bx,
        y: 66 + r * 54,
        baseX: bx,
        vx: 0,
        vy: descentSpeed,
        radius,
        hp,
        maxHp: hp,
        color,
        accent,
        phase: c * 0.55 + r * 0.8,
        fireCooldown: 1.8 + rng() * 3.2,
        hitFlash: 0,
      });
    }
  }

  return enemies;
}

export function createPlayerVolley(
  shipX: number,
  shipY: number,
  tier: WeaponTier,
  turbo = false,
): PlayerBolt[] {
  const speed = turbo ? -660 : -560;
  const dmg = turbo ? 2 : 1;
  const col = turbo ? '#FACC15' : '#60A5FA';

  if (tier === 1 && !turbo) {
    return [{ x: shipX, y: shipY - 26, vx: 0, vy: speed, radius: 6, damage: dmg, color: col }];
  }
  if (tier === 2 || (tier === 1 && turbo)) {
    return [
      { x: shipX - 13, y: shipY - 22, vx: -18, vy: speed, radius: 6, damage: dmg, color: col },
      { x: shipX + 13, y: shipY - 22, vx: 18, vy: speed, radius: 6, damage: dmg, color: col },
    ];
  }
  // Tier 3 triple spread
  return [
    { x: shipX, y: shipY - 28, vx: 0, vy: speed, radius: 6.5, damage: dmg, color: col },
    { x: shipX - 16, y: shipY - 20, vx: -95, vy: speed * 0.96, radius: 5.5, damage: dmg, color: col },
    { x: shipX + 16, y: shipY - 20, vx: 95, vy: speed * 0.96, radius: 5.5, damage: dmg, color: col },
  ];
}

export function rollPickupDrop(
  enemy: SpaceJellyEnemy,
  rng: () => number,
): PickupKind | null {
  if (enemy.kind === 'boss') return 'weapon';
  const chance = enemy.kind === 'armored' ? 0.42 : enemy.kind === 'weaver' ? 0.16 : 0.1;
  if (rng() > chance) return null;

  const r = rng();
  if (r < 0.38) return 'coin';
  if (r < 0.66) return 'weapon';
  if (r < 0.85) return 'shield';
  return 'heart';
}

export function circleOverlap(
  x1: number,
  y1: number,
  r1: number,
  x2: number,
  y2: number,
  r2: number,
): boolean {
  const dx = x1 - x2;
  const dy = y1 - y2;
  const rad = r1 + r2;
  return dx * dx + dy * dy <= rad * rad;
}
