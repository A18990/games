export const SLICE_WIDTH = 760;
export const SLICE_HEIGHT = 540;
export const SLICE_GRAVITY = 540;

export type SliceMode = 'classic' | 'blitz';

export type SliceItemKind =
  | 'strawberry'
  | 'apple'
  | 'orange'
  | 'kiwi'
  | 'melon'
  | 'golden'
  | 'freeze'
  | 'grenade';

export interface FlyingObject {
  id: number;
  kind: SliceItemKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rot: number;
  vRot: number;
  sliced: boolean;
}

export interface FruitHalf {
  kind: Exclude<SliceItemKind, 'grenade'>;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  cutAngle: number;
  side: -1 | 1;
  radius: number;
}

export interface JuiceSplat {
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
  blobs: Array<{ dx: number; dy: number; r: number }>;
}

export interface JuiceDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface BladePoint {
  x: number;
  y: number;
  life: number;
}

export interface SliceFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale?: number;
}

export const SLICE_FRUIT_INFO: Record<
  Exclude<SliceItemKind, 'grenade'>,
  { radius: number; points: number; juice: string; flesh: string; label: string }
> = {
  strawberry: { radius: 22, points: 15, juice: '#FB7185', flesh: '#FFE4E6', label: 'Berry' },
  apple: { radius: 25, points: 20, juice: '#EF4444', flesh: '#FEF3C7', label: 'Apple' },
  orange: { radius: 26, points: 20, juice: '#FB923C', flesh: '#FDBA74', label: 'Orange' },
  kiwi: { radius: 24, points: 25, juice: '#84CC16', flesh: '#D9F99D', label: 'Kiwi' },
  melon: { radius: 33, points: 35, juice: '#22C55E', flesh: '#FB7185', label: 'Melon' },
  golden: { radius: 27, points: 75, juice: '#FACC15', flesh: '#FEF08A', label: 'Starfruit' },
  freeze: { radius: 25, points: 40, juice: '#38BDF8', flesh: '#E0F2FE', label: 'Frost Berry' },
};
