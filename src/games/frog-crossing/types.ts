export const FROG_CANVAS_W = 840;
export const FROG_CANVAS_H = 540;
export const TILE_SIZE = 60;
export const GRID_COLS = 14; // cols 1..12 playable, col 0 & 13 border scenery
export const PLAYABLE_MIN_COL = 1;
export const PLAYABLE_MAX_COL = 12;

export type LaneKind = 'grass' | 'road' | 'rail' | 'river' | 'goal';

export interface LaneVehicle {
  x: number; // world px from left edge of canvas (0..840)
  width: number;
  speed: number; // px/sec (signed)
  color: string;
  accent: string;
  variant: 'car' | 'van' | 'taxi' | 'train';
}

export interface RiverLog {
  x: number;
  width: number;
  speed: number;
  kind: 'log' | 'lily';
}

export interface LaneCoin {
  col: number;
  collected: boolean;
}

export interface CrossingLane {
  row: number; // 0 = start, increases upward (forward)
  kind: LaneKind;
  dir: 1 | -1;
  speed: number;
  obstacles: number[]; // impassable tree/bush cols on grass
  vehicles: LaneVehicle[];
  logs: RiverLog[];
  coins: LaneCoin[];
  // Rail telegraph state
  railCycleTimer: number;
  railCooldown: number;
  railWarnDuration: number;
  railActiveTrain: boolean;
}

export interface FrogPlayer {
  row: number;
  col: number; // integer grid col when landed (or floating while riding log, snapped/rounded carefully)
  worldX: number; // smooth visual px center
  worldY: number; // smooth visual world row (interpolated)
  hopProgress: number; // 0..1 (1 = landed)
  hopStartX: number;
  hopStartRow: number;
  hopTargetX: number;
  hopTargetRow: number;
  facing: 'up' | 'down' | 'left' | 'right';
  invulnTimer: number;
}

export interface FrogParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FrogFloatText {
  x: number;
  worldRow: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}
