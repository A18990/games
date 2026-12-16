export interface BambooGate {
  id: number;
  x: number;
  gapY: number;
  baseGapY: number;
  gapHeight: number;
  width: number;
  passed: boolean;
  movingAmp: number;
  movingSpeed: number;
  phase: number;
}

export interface WingWindZone {
  id: number;
  x: number;
  w: number;
  forceY: number; // negative = updraft, positive = downdraft
}

export interface WingCoin {
  id: number;
  x: number;
  y: number;
  collected: boolean;
  bobPhase: number;
}

export interface WingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface WingFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}
