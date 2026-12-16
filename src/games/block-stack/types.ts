export const STACK_COLS = 10;
export const STACK_ROWS = 20;
export const BLOCK_CANVAS_W = 560;
export const BLOCK_CANVAS_H = 540;

export type TetrominoKind = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

export type BlockStackMode = 'endless' | 'sprint';

export interface ActivePiece {
  kind: TetrominoKind;
  rot: number; // 0..3
  x: number;
  y: number;
}

export interface StackParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface StackFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface TetrominoStyle {
  fill: string;
  highlight: string;
  label: string;
}

export const TETROMINO_STYLES: Record<TetrominoKind, TetrominoStyle> = {
  I: { fill: '#38BDF8', highlight: '#BAE6FD', label: 'Sky Stick' },
  O: { fill: '#FACC15', highlight: '#FEF08A', label: 'Sun Cube' },
  T: { fill: '#A78BFA', highlight: '#DDD6FE', label: 'Berry Tee' },
  S: { fill: '#4ADE80', highlight: '#BBF7D0', label: 'Clover S' },
  Z: { fill: '#FB7185', highlight: '#FECDD3', label: 'Coral Z' },
  J: { fill: '#60A5FA', highlight: '#BFDBFE', label: 'Blue Jay' },
  L: { fill: '#FB923C', highlight: '#FED7AA', label: 'Fox L' },
};

// 4 rotation states per piece as [dx, dy] offsets from piece origin
export const PIECE_SHAPES: Record<TetrominoKind, ReadonlyArray<ReadonlyArray<readonly [number, number]>>> = {
  I: [
    [[0, 1], [1, 1], [2, 1], [3, 1]],
    [[2, 0], [2, 1], [2, 2], [2, 3]],
    [[0, 2], [1, 2], [2, 2], [3, 2]],
    [[1, 0], [1, 1], [1, 2], [1, 3]],
  ],
  O: [
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
  ],
  T: [
    [[1, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [1, 2]],
    [[1, 0], [0, 1], [1, 1], [1, 2]],
  ],
  S: [
    [[1, 0], [2, 0], [0, 1], [1, 1]],
    [[1, 0], [1, 1], [2, 1], [2, 2]],
    [[1, 1], [2, 1], [0, 2], [1, 2]],
    [[0, 0], [0, 1], [1, 1], [1, 2]],
  ],
  Z: [
    [[0, 0], [1, 0], [1, 1], [2, 1]],
    [[2, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [1, 2], [2, 2]],
    [[1, 0], [0, 1], [1, 1], [0, 2]],
  ],
  J: [
    [[0, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [2, 2]],
    [[1, 0], [1, 1], [0, 2], [1, 2]],
  ],
  L: [
    [[2, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 2]],
    [[0, 1], [1, 1], [2, 1], [0, 2]],
    [[0, 0], [1, 0], [1, 1], [1, 2]],
  ],
};
