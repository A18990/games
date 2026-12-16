export const BOARD_ROWS = 8;
export const BOARD_COLS = 8;
export const CELL_PX = 60;
export const BOARD_X = 30;
export const BOARD_Y = 30;
export const BOARD_W = BOARD_COLS * CELL_PX;
export const BOARD_H = BOARD_ROWS * CELL_PX;
export const JELLY_CANVAS_W = BOARD_W + BOARD_X * 2;
export const JELLY_CANVAS_H = BOARD_H + BOARD_Y * 2;

export type JellyFlavor = 0 | 1 | 2 | 3 | 4 | 5;

export type JellySpecial = 'none' | 'striped-h' | 'striped-v' | 'rainbow';

export interface JellyTile {
  id: number;
  flavor: JellyFlavor;
  special: JellySpecial;
  /** Visual pixel/cell offset during swap/drop animation */
  offsetX: number;
  offsetY: number;
  scale: number;
  wobblePhase: number;
}

export interface GridCoord {
  r: number;
  c: number;
}

export interface LevelGoalQuota {
  flavor: JellyFlavor;
  target: number;
  collected: number;
}

export interface LevelConfig {
  level: number;
  moves: number;
  targetScore: number;
  flavorCount: number;
  quotas: LevelGoalQuota[];
}

export interface JellyFlavorMeta {
  flavor: JellyFlavor;
  name: string;
  fill: string;
  darkFill: string;
  highlight: string;
  shape: 'heart' | 'round' | 'star' | 'leaf' | 'cube' | 'crown';
}

export const JELLY_FLAVORS: JellyFlavorMeta[] = [
  {
    flavor: 0,
    name: 'Berry',
    fill: '#FB7185',
    darkFill: '#E11D48',
    highlight: '#FFE4E6',
    shape: 'heart',
  },
  {
    flavor: 1,
    name: 'Mango',
    fill: '#FB923C',
    darkFill: '#EA580C',
    highlight: '#FFEDD5',
    shape: 'round',
  },
  {
    flavor: 2,
    name: 'Lemon',
    fill: '#FACC15',
    darkFill: '#CA8A04',
    highlight: '#FEF9C3',
    shape: 'star',
  },
  {
    flavor: 3,
    name: 'Mint',
    fill: '#34D399',
    darkFill: '#059669',
    highlight: '#D1FAE5',
    shape: 'leaf',
  },
  {
    flavor: 4,
    name: 'Blueberry',
    fill: '#38BDF8',
    darkFill: '#0284C7',
    highlight: '#E0F2FE',
    shape: 'cube',
  },
  {
    flavor: 5,
    name: 'Grape',
    fill: '#A78BFA',
    darkFill: '#7C3AED',
    highlight: '#EDE9FE',
    shape: 'crown',
  },
];

export interface JellyParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface JellyBeamFx {
  kind: 'row' | 'col' | 'ray';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface JellyFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export type BoardAnimPhase =
  | 'idle'
  | 'swapping'
  | 'reverting'
  | 'clearing'
  | 'dropping'
  | 'shuffling'
  | 'level-bonus';
