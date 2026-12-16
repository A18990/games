export type SnakeDir = 'up' | 'down' | 'left' | 'right';

export type SnakeBoardMode = 'meadow' | 'rocks';

export type SnakeEnvironment = 'meadow' | 'desert' | 'snow' | 'night';

export type SnakeSpeedLevel = 1 | 2 | 3 | 4 | 5;

export interface SnakeSpeedPreset {
  level: SnakeSpeedLevel;
  label: string;
  baseInterval: number;
  minInterval: number;
  scoreMult: number;
}

export const SNAKE_SPEED_PRESETS: SnakeSpeedPreset[] = [
  { level: 1, label: 'Chill', baseInterval: 0.195, minInterval: 0.135, scoreMult: 1.0 },
  { level: 2, label: 'Cozy', baseInterval: 0.16, minInterval: 0.105, scoreMult: 1.15 },
  { level: 3, label: 'Zippy', baseInterval: 0.13, minInterval: 0.085, scoreMult: 1.35 },
  { level: 4, label: 'Turbo', baseInterval: 0.105, minInterval: 0.068, scoreMult: 1.6 },
  { level: 5, label: 'Crazy', baseInterval: 0.082, minInterval: 0.054, scoreMult: 2.0 },
];

export const SNAKE_ENVIRONMENTS: Array<{
  id: SnakeEnvironment;
  name: string;
  swatch: string;
}> = [
  { id: 'meadow', name: 'Meadow', swatch: '#4ADE80' },
  { id: 'desert', name: 'Desert', swatch: '#FBBF24' },
  { id: 'snow', name: 'Snow', swatch: '#38BDF8' },
  { id: 'night', name: 'Night', swatch: '#6366F1' },
];

export interface GridPoint {
  x: number;
  y: number;
}

export interface SnakeSnack {
  id: number;
  kind: 'apple' | 'mango' | 'star';
  x: number;
  y: number;
  ttl: number; // -1 for permanent apple
}

export interface SnakeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface SnakeFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}
