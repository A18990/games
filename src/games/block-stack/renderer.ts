import { CRITTER_OUTLINE, drawCritter } from '../../shared/critters/drawCritter';
import type { CharacterId, CritterAnimState, EquippedAccessories } from '../../shared/types';
import { getGhostPieceY, getPieceCells, type BoardGrid } from './engine';
import {
  BLOCK_CANVAS_H,
  BLOCK_CANVAS_W,
  PIECE_SHAPES,
  STACK_COLS,
  STACK_ROWS,
  TETROMINO_STYLES,
  type ActivePiece,
  type StackFloatText,
  type StackParticle,
  type TetrominoKind,
} from './types';

export const CELL_SIZE = 24;
export const BOARD_W = STACK_COLS * CELL_SIZE; // 240
export const BOARD_H = STACK_ROWS * CELL_SIZE; // 480
export const BOARD_X = 160;
export const BOARD_Y = 30;

function drawMiniBlock(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  size: number,
  kind: TetrominoKind,
  alpha = 1,
): void {
  const style = TETROMINO_STYLES[kind];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = style.fill;
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(px + 1, py + 1, size - 2, size - 2, 5);
  ctx.fill();
  ctx.stroke();

  // Top glossy highlight bar
  ctx.fillStyle = style.highlight;
  ctx.beginPath();
  ctx.roundRect(px + 4, py + 3.5, size - 8, 4.5, 2);
  ctx.fill();
  ctx.restore();
}

function drawPreviewPiece(
  ctx: CanvasRenderingContext2D,
  kind: TetrominoKind | null,
  cx: number,
  cy: number,
  cellPx = 15,
): void {
  if (!kind) return;
  const cells = PIECE_SHAPES[kind][0];
  let minX = 99;
  let maxX = -99;
  let minY = 99;
  let maxY = -99;
  for (const [x, y] of cells) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const w = (maxX - minX + 1) * cellPx;
  const h = (maxY - minY + 1) * cellPx;
  const startX = cx - w / 2;
  const startY = cy - h / 2;

  for (const [x, y] of cells) {
    drawMiniBlock(
      ctx,
      startX + (x - minX) * cellPx,
      startY + (y - minY) * cellPx,
      cellPx,
      kind,
    );
  }
}

export function drawBlockStackScene(
  ctx: CanvasRenderingContext2D,
  board: BoardGrid,
  activePiece: ActivePiece | null,
  holdPiece: TetrominoKind | null,
  holdLocked: boolean,
  nextQueue: TetrominoKind[],
  characterId: CharacterId,
  accessories: EquippedAccessories,
  critterAnim: CritterAnimState,
  level: number,
  lines: number,
  elapsedTime: number,
  particles: StackParticle[],
  floatTexts: StackFloatText[],
): void {
  // Cozy Lavender-Violet Studio Backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, BLOCK_CANVAS_H);
  bg.addColorStop(0, '#EDE9FE');
  bg.addColorStop(1, '#DDD6FE');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, BLOCK_CANVAS_W, BLOCK_CANVAS_H);

  // Subtle decorative dots
  ctx.fillStyle = 'rgba(139, 92, 246, 0.1)';
  for (let gx = 24; gx < BLOCK_CANVAS_W; gx += 44) {
    for (let gy = 24; gy < BLOCK_CANVAS_H; gy += 44) {
      ctx.beginPath();
      ctx.arc(gx, gy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Left Panel: HOLD Box
  ctx.save();
  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(22, BOARD_Y, 118, 128, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5B21B6';
  ctx.font = 'bold 14px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOLD', 81, BOARD_Y + 24);
  if (holdPiece) {
    ctx.save();
    if (holdLocked) ctx.globalAlpha = 0.5;
    drawPreviewPiece(ctx, holdPiece, 81, BOARD_Y + 74, 17);
    ctx.restore();
  } else {
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('Empty (C)', 81, BOARD_Y + 76);
  }

  // Left Panel Bottom: Level & Lines Summary Card
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.roundRect(22, BOARD_Y + 148, 118, 116, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6E5D53';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('LEVEL', 81, BOARD_Y + 174);
  ctx.fillStyle = '#7C3AED';
  ctx.font = 'bold 24px Fredoka, sans-serif';
  ctx.fillText(`${level}`, 81, BOARD_Y + 200);
  ctx.fillStyle = '#6E5D53';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('LINES', 81, BOARD_Y + 226);
  ctx.fillStyle = '#2B1E1A';
  ctx.font = 'bold 22px Fredoka, sans-serif';
  ctx.fillText(`${lines}`, 81, BOARD_Y + 252);
  ctx.restore();

  // Cheering Critter Mascot sitting on left hill
  ctx.save();
  drawCritter(ctx, {
    characterId,
    x: 81,
    bottomY: BOARD_Y + BOARD_H - 12,
    anim: critterAnim,
    time: elapsedTime,
    scale: 1.0,
    facing: 1,
    accessories,
  });
  ctx.restore();

  // Center Well Board
  ctx.save();
  ctx.fillStyle = '#1E1B4B';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(BOARD_X - 4, BOARD_Y - 4, BOARD_W + 8, BOARD_H + 8, 14);
  ctx.fill();
  ctx.stroke();

  // Subtle Gridlines
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let c = 1; c < STACK_COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(BOARD_X + c * CELL_SIZE, BOARD_Y);
    ctx.lineTo(BOARD_X + c * CELL_SIZE, BOARD_Y + BOARD_H);
    ctx.stroke();
  }
  for (let r = 1; r < STACK_ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(BOARD_X, BOARD_Y + r * CELL_SIZE);
    ctx.lineTo(BOARD_X + BOARD_W, BOARD_Y + r * CELL_SIZE);
    ctx.stroke();
  }

  // Locked Cells
  for (let r = 0; r < STACK_ROWS; r++) {
    for (let c = 0; c < STACK_COLS; c++) {
      const cell = board[r][c];
      if (cell) {
        drawMiniBlock(ctx, BOARD_X + c * CELL_SIZE, BOARD_Y + r * CELL_SIZE, CELL_SIZE, cell);
      }
    }
  }

  // Ghost Piece + Active Piece
  if (activePiece) {
    const ghostY = getGhostPieceY(board, activePiece);
    const ghostCells = getPieceCells({ ...activePiece, y: ghostY });
    for (const [cx, cy] of ghostCells) {
      if (cy >= 0 && cy < STACK_ROWS) {
        const px = BOARD_X + cx * CELL_SIZE;
        const py = BOARD_Y + cy * CELL_SIZE;
        ctx.save();
        ctx.strokeStyle = TETROMINO_STYLES[activePiece.kind].highlight;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(px + 3, py + 3, CELL_SIZE - 6, CELL_SIZE - 6);
        ctx.restore();
      }
    }

    for (const [cx, cy] of getPieceCells(activePiece)) {
      if (cy >= 0 && cy < STACK_ROWS) {
        drawMiniBlock(
          ctx,
          BOARD_X + cx * CELL_SIZE,
          BOARD_Y + cy * CELL_SIZE,
          CELL_SIZE,
          activePiece.kind,
        );
      }
    }
  }
  ctx.restore();

  // Right Panel: NEXT 3 Queue
  ctx.save();
  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = CRITTER_OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(BOARD_X + BOARD_W + 20, BOARD_Y, 120, 290, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5B21B6';
  ctx.font = 'bold 14px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NEXT', BOARD_X + BOARD_W + 80, BOARD_Y + 26);

  for (let i = 0; i < Math.min(3, nextQueue.length); i++) {
    const slotY = BOARD_Y + 76 + i * 80;
    drawPreviewPiece(ctx, nextQueue[i], BOARD_X + BOARD_W + 80, slotY, 16);
  }
  ctx.restore();

  // Line-clear particles & floating texts
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const ft of floatTexts) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, ft.life / Math.max(0.2, ft.maxLife * 0.5));
    ctx.font = 'bold 18px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = CRITTER_OUTLINE;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}
