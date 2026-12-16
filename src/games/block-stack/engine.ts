import {
  PIECE_SHAPES,
  STACK_COLS,
  STACK_ROWS,
  type ActivePiece,
  type TetrominoKind,
} from './types';

export type BoardGrid = (TetrominoKind | null)[][];

const ALL_PIECES: TetrominoKind[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

export function createEmptyStackBoard(): BoardGrid {
  return Array.from({ length: STACK_ROWS }, () => Array<TetrominoKind | null>(STACK_COLS).fill(null));
}

export function createSevenBag(rng: () => number): TetrominoKind[] {
  const bag = [...ALL_PIECES];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function getPieceCells(piece: ActivePiece): Array<[number, number]> {
  const shape = PIECE_SHAPES[piece.kind][((piece.rot % 4) + 4) % 4];
  return shape.map(([dx, dy]) => [piece.x + dx, piece.y + dy]);
}

export function canPlacePiece(board: BoardGrid, piece: ActivePiece): boolean {
  const cells = getPieceCells(piece);
  for (const [cx, cy] of cells) {
    if (cx < 0 || cx >= STACK_COLS) return false;
    if (cy >= STACK_ROWS) return false;
    if (cy >= 0 && board[cy][cx] !== null) return false;
  }
  return true;
}

export function tryMovePiece(
  board: BoardGrid,
  piece: ActivePiece,
  dx: number,
  dy: number,
): ActivePiece | null {
  const candidate: ActivePiece = { ...piece, x: piece.x + dx, y: piece.y + dy };
  return canPlacePiece(board, candidate) ? candidate : null;
}

export function tryRotatePiece(
  board: BoardGrid,
  piece: ActivePiece,
  dir: 1 | -1 = 1,
): ActivePiece | null {
  const nextRot = (piece.rot + dir + 4) % 4;
  const kicks: ReadonlyArray<readonly [number, number]> =
    piece.kind === 'I'
      ? [
          [0, 0],
          [-1, 0],
          [1, 0],
          [-2, 0],
          [2, 0],
          [0, -1],
        ]
      : [
          [0, 0],
          [-1, 0],
          [1, 0],
          [0, -1],
          [-1, -1],
          [1, -1],
        ];

  for (const [kx, ky] of kicks) {
    const candidate: ActivePiece = {
      ...piece,
      rot: nextRot,
      x: piece.x + kx,
      y: piece.y + ky,
    };
    if (canPlacePiece(board, candidate)) {
      return candidate;
    }
  }
  return null;
}

export function getGhostPieceY(board: BoardGrid, piece: ActivePiece): number {
  let y = piece.y;
  while (canPlacePiece(board, { ...piece, y: y + 1 })) {
    y += 1;
  }
  return y;
}

export function lockPieceAndClearLines(
  board: BoardGrid,
  piece: ActivePiece,
): {
  nextBoard: BoardGrid;
  clearedIndices: number[];
  toppedOut: boolean;
} {
  const nextBoard = board.map((row) => [...row]);
  let toppedOut = false;

  for (const [cx, cy] of getPieceCells(piece)) {
    if (cy < 0) {
      toppedOut = true;
      continue;
    }
    if (cy < STACK_ROWS && cx >= 0 && cx < STACK_COLS) {
      nextBoard[cy][cx] = piece.kind;
    }
  }

  const clearedIndices: number[] = [];
  const survivingRows: (TetrominoKind | null)[][] = [];

  for (let r = 0; r < STACK_ROWS; r++) {
    if (nextBoard[r].every((cell) => cell !== null)) {
      clearedIndices.push(r);
    } else {
      survivingRows.push(nextBoard[r]);
    }
  }

  while (survivingRows.length < STACK_ROWS) {
    survivingRows.unshift(Array<TetrominoKind | null>(STACK_COLS).fill(null));
  }

  return {
    nextBoard: survivingRows,
    clearedIndices,
    toppedOut,
  };
}

export function getGravityInterval(level: number): number {
  // Smooth, readable fall speed curve from 0.72s (Level 1) down to 0.11s (Level 15+)
  return Math.max(0.11, 0.74 - (level - 1) * 0.045);
}
