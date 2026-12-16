export const CATCH_WIDTH = 760;
export const CATCH_HEIGHT = 560;
export const BASKET_Y = CATCH_HEIGHT - 84;
export const BASKET_W = 116;
export const BASKET_H = 38;

export type FallingKind = 'berry' | 'apple' | 'orange' | 'melon' | 'golden' | 'grenade';

export interface FallingItem {
  id: number;
  kind: FallingKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rot: number;
  vRot: number;
}

export interface CatchParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface CatchFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}
