export type CloudKind = 'fluffy' | 'moving' | 'spring' | 'crumble';

export type SkyZone = 'morning' | 'sunset' | 'twilight' | 'cosmic';

export interface CloudPlatform {
  id: number;
  kind: CloudKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  broken: boolean;
  bounceAnim: number;
}

export interface SkyCollectible {
  id: number;
  kind: 'feather' | 'coin' | 'balloon' | 'shield';
  x: number;
  y: number;
  radius: number;
  bobPhase: number;
  collected: boolean;
}

export interface CloudParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface CloudFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}
