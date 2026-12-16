export type DashBiome = 'day' | 'sunset' | 'night' | 'snow' | 'desert';

export type DashObstacleKind = 'log' | 'turtle' | 'hedgehog' | 'bird';

export type DashPowerupKind = 'magnet' | 'shield' | 'slow';

export interface DashObstacle {
  id: number;
  kind: DashObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  passed: boolean;
  nearMissChecked: boolean;
  flapPhase: number;
}

export interface DashCollectible {
  id: number;
  kind: 'star' | 'coin' | DashPowerupKind;
  x: number;
  y: number;
  radius: number;
  bobPhase: number;
  collected: boolean;
}

export interface DashParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface DashFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}
