export const BRICK_WIDTH = 760;
export const BRICK_HEIGHT = 560;

export const PADDLE_Y = BRICK_HEIGHT - 44;
export const BASE_PADDLE_W = 124;
export const WIDE_PADDLE_W = 186;
export const PADDLE_H = 20;
export const BALL_RADIUS = 9.5;

export type PowerKind = 'wide' | 'multiball' | 'power' | 'coin';

export type BrickTint = 'rose' | 'sunny' | 'aqua' | 'mint' | 'violet' | 'coral' | 'pearl';

export interface Brick {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  tint: BrickTint;
  special?: 'coin' | 'power';
  hitFlash: number;
}

export interface PearlBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  stuckToPaddle: boolean;
  stuckOffsetX: number;
  trail: Array<{ x: number; y: number }>;
}

export interface PowerBubble {
  id: number;
  kind: PowerKind;
  x: number;
  y: number;
  vy: number;
  radius: number;
  bobPhase: number;
}

export interface BrickParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface BrickFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface BubbleLevelDef {
  level: number;
  name: string;
  subtitle: string;
  ballSpeed: number;
  rows: string[];
}
