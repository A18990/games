import type { CharacterId } from '../../shared/types';

export const JET_WIDTH = 960;
export const JET_HEIGHT = 540;
export const JET_CEILING_Y = 46;
export const JET_GROUND_Y = 472;

export type SkyWorldId = 'valley' | 'candy' | 'twilight';

export interface SkyWorldTheme {
  id: SkyWorldId;
  name: string;
  skyTop: string;
  skyBottom: string;
  hillFar: string;
  hillNear: string;
  groundTop: string;
  groundDirt: string;
  swatch: string;
}

export const SKY_WORLDS: SkyWorldTheme[] = [
  {
    id: 'valley',
    name: 'Sunny Valley',
    skyTop: '#60A5FA',
    skyBottom: '#E0F2FE',
    hillFar: '#93C5FD',
    hillNear: '#86EFAC',
    groundTop: '#4ADE80',
    groundDirt: '#D97706',
    swatch: '#38BDF8',
  },
  {
    id: 'candy',
    name: 'Candy Clouds',
    skyTop: '#F472B6',
    skyBottom: '#FEF3C7',
    hillFar: '#FBCFE8',
    hillNear: '#FDE68A',
    groundTop: '#FB7185',
    groundDirt: '#F59E0B',
    swatch: '#F472B6',
  },
  {
    id: 'twilight',
    name: 'Starry Dusk',
    skyTop: '#312E81',
    skyBottom: '#818CF8',
    hillFar: '#4338CA',
    hillNear: '#4F46E5',
    groundTop: '#34D399',
    groundDirt: '#475569',
    swatch: '#6366F1',
  },
];

export type EnemyKind = 'scout' | 'bomber' | 'boss';

export interface SkyEnemy {
  id: number;
  kind: EnemyKind;
  characterId: CharacterId;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  bobAmp: number;
  bobSpeed: number;
  phase: number;
  radius: number;
  hp: number;
  maxHp: number;
  fireTimer: number;
  telegraphTimer: number;
  hurtFlash: number;
  targetX: number;
}

export interface SkyBolt {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  life: number;
}

export type SkyPickupKind = 'coin' | 'shield' | 'triple' | 'magnet' | 'heart';

export interface SkyPickup {
  id: number;
  kind: SkyPickupKind;
  x: number;
  y: number;
  radius: number;
  bobPhase: number;
  collected: boolean;
}

export interface JetParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface JetFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}
