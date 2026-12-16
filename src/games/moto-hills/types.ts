export type MotoTrackId = 'forest' | 'moon' | 'mountain';

export interface MotoUpgrades {
  engine: number; // 1..4
  suspension: number; // 1..4
  fuel: number; // 1..4
}

export interface MotoPickup {
  id: number;
  kind: 'fuel' | 'coin' | 'checkpoint';
  x: number;
  collected: boolean;
}

export interface MotoFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface MotoParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}
