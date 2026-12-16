export const STAR_CANVAS_W = 840;
export const STAR_CANVAS_H = 540;
export const PLAYER_Y = 482;
export const MAX_HEARTS = 3;

export type JellyEnemyKind = 'scout' | 'weaver' | 'armored' | 'boss';

export type WeaponTier = 1 | 2 | 3;

export type PickupKind = 'weapon' | 'shield' | 'heart' | 'coin';

export interface SpaceJellyEnemy {
  id: number;
  kind: JellyEnemyKind;
  x: number;
  y: number;
  baseX: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  color: string;
  accent: string;
  phase: number;
  fireCooldown: number;
  hitFlash: number;
}

export interface PlayerBolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
}

export interface EnemyOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
}

export interface SpacePickup {
  x: number;
  y: number;
  vy: number;
  kind: PickupKind;
  radius: number;
}

export interface StarParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface StarFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface BgStar {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
}
