import { getCritterProfile } from '../../shared/critters/catalog';
import { CRITTER_OUTLINE } from '../../shared/critters/drawCritter';
import type { CharacterId } from '../../shared/types';
import type {
  GridPoint,
  SnakeBoardMode,
  SnakeDir,
  SnakeEnvironment,
  SnakeFloatText,
  SnakeParticle,
  SnakeSnack,
} from './types';

export const SNAKE_COLS = 24;
export const SNAKE_ROWS = 18;
export const CELL_SIZE = 30;
export const BOARD_PAD = 20;
export const SNAKE_WIDTH = SNAKE_COLS * CELL_SIZE + BOARD_PAD * 2; // 760
export const SNAKE_HEIGHT = SNAKE_ROWS * CELL_SIZE + BOARD_PAD * 2; // 580

const INK = CRITTER_OUTLINE;

export function cellCenter(pt: GridPoint): { x: number; y: number } {
  return {
    x: BOARD_PAD + pt.x * CELL_SIZE + CELL_SIZE / 2,
    y: BOARD_PAD + pt.y * CELL_SIZE + CELL_SIZE / 2,
  };
}

const ENV_PALETTES: Record<
  SnakeEnvironment,
  { border: string; tileA: string; tileB: string; rockBorder: string; accentDot: string }
> = {
  meadow: {
    border: '#D97706',
    tileA: '#DCFCE7',
    tileB: '#BBF7D0',
    rockBorder: '#B45309',
    accentDot: 'rgba(255, 255, 255, 0.75)',
  },
  desert: {
    border: '#EA580C',
    tileA: '#FEF3C7',
    tileB: '#FDE68A',
    rockBorder: '#C2410C',
    accentDot: 'rgba(249, 115, 22, 0.25)',
  },
  snow: {
    border: '#0284C7',
    tileA: '#F0F9FF',
    tileB: '#DBEAFE',
    rockBorder: '#0369A1',
    accentDot: 'rgba(255, 255, 255, 0.9)',
  },
  night: {
    border: '#4338CA',
    tileA: '#1E293B',
    tileB: '#283548',
    rockBorder: '#3730A3',
    accentDot: 'rgba(250, 204, 21, 0.45)',
  },
};

export function drawGardenBackdrop(
  ctx: CanvasRenderingContext2D,
  mode: SnakeBoardMode,
  env: SnakeEnvironment = 'meadow',
): void {
  const pal = ENV_PALETTES[env];
  ctx.fillStyle = mode === 'rocks' ? pal.rockBorder : pal.border;
  ctx.fillRect(0, 0, SNAKE_WIDTH, SNAKE_HEIGHT);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, SNAKE_WIDTH - 4, SNAKE_HEIGHT - 4);

  // Checkerboard environment tiles
  for (let y = 0; y < SNAKE_ROWS; y++) {
    for (let x = 0; x < SNAKE_COLS; x++) {
      const even = (x + y) % 2 === 0;
      ctx.fillStyle = even ? pal.tileA : pal.tileB;
      ctx.fillRect(BOARD_PAD + x * CELL_SIZE, BOARD_PAD + y * CELL_SIZE, CELL_SIZE, CELL_SIZE);

      // Subtle decorative micro-speckle on fixed tiles for distinct world texture
      if ((x * 7 + y * 13) % 19 === 0) {
        ctx.fillStyle = pal.accentDot;
        ctx.beginPath();
        ctx.arc(
          BOARD_PAD + x * CELL_SIZE + 8,
          BOARD_PAD + y * CELL_SIZE + 9,
          2.2,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_PAD, BOARD_PAD, SNAKE_COLS * CELL_SIZE, SNAKE_ROWS * CELL_SIZE);
}

export function drawGardenRocks(
  ctx: CanvasRenderingContext2D,
  rocks: GridPoint[],
  env: SnakeEnvironment = 'meadow',
): void {
  for (const r of rocks) {
    const { x, y } = cellCenter(r);
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;

    if (env === 'desert') {
      // Cute Rounded Cactus
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.roundRect(x - 8, y - 12, 16, 24, 7);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(x - 13, y - 5, 6, 9, 3);
      ctx.roundRect(x + 7, y - 7, 6, 9, 3);
      ctx.fill();
      ctx.stroke();
    } else if (env === 'snow') {
      // Frosted Ice Crystal Block
      ctx.fillStyle = '#7DD3FC';
      ctx.beginPath();
      ctx.roundRect(x - 12, y - 11, 24, 22, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 7, 8, 3.5, -0.15, 0, Math.PI * 2);
      ctx.fill();
    } else if (env === 'night') {
      // Glowing Moonstone Boulder
      ctx.fillStyle = '#6366F1';
      ctx.beginPath();
      ctx.roundRect(x - 12, y - 11, 24, 22, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(x - 3, y - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Mossy Garden Stone
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.roundRect(x - 12, y - 11, 24, 22, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 7, 8, 4, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export function drawSnakeSnacks(
  ctx: CanvasRenderingContext2D,
  snacks: SnakeSnack[],
  time: number,
): void {
  for (const s of snacks) {
    const { x, y } = cellCenter(s);
    const pulse = 1 + Math.sin(time * 6 + s.id) * 0.08;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;

    if (s.kind === 'apple') {
      // Cute Strawberry/Apple
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(0, 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(2, -10, 5, 3, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-4, -2, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.kind === 'mango') {
      // Golden Bonus Mango
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(0, 1, 13, 10, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-4, -3, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Chill Star
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? 13 : 6;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function drawNoodleCritter(
  ctx: CanvasRenderingContext2D,
  segments: GridPoint[],
  prevSegments: GridPoint[],
  interp: number,
  dir: SnakeDir,
  characterId: CharacterId,
  time: number,
  isHurt: boolean,
): void {
  if (segments.length === 0) return;
  const profile = getCritterProfile(characterId);

  const pts = segments.map((seg, i) => {
    const prev = prevSegments[i] ?? seg;
    const cPrev = cellCenter(prev);
    const cCur = cellCenter(seg);
    return {
      x: cPrev.x + (cCur.x - cPrev.x) * interp,
      y: cPrev.y + (cCur.y - cPrev.y) * interp,
    };
  });

  // Noodle Spine Outline + Fill from Tail to Neck
  if (pts.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Thick cartoon outline
    ctx.strokeStyle = INK;
    ctx.lineWidth = 25;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();

    // Noodle Body Color
    ctx.strokeStyle = profile.bodyColor;
    ctx.lineWidth = 19;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();

    // Cute Belly Dots along noodle body
    for (let i = 1; i < pts.length; i++) {
      const radius = Math.max(3.5, 6.2 - (i / pts.length) * 2.4);
      ctx.fillStyle = i % 2 === 0 ? profile.bellyColor : profile.accentColor;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Big Cute Head at pts[0]
  const head = pts[0];
  const angle =
    dir === 'right' ? 0 : dir === 'down' ? Math.PI / 2 : dir === 'left' ? Math.PI : -Math.PI / 2;

  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(angle);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  // Little ears on head
  ctx.fillStyle = profile.accentColor;
  ctx.beginPath();
  ctx.arc(-5, -13, 5.5, 0, Math.PI * 2);
  ctx.arc(-5, 13, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head circle
  ctx.fillStyle = profile.bodyColor;
  ctx.beginPath();
  ctx.ellipse(2, 0, 15.5, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy Cheeks
  ctx.fillStyle = profile.cheekColor;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.arc(4, -9, 3, 0, Math.PI * 2);
  ctx.arc(4, 9, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Big Shiny Blinking Eyes
  const blinking = time % 3.6 > 3.48;
  for (const ey of [-6, 6]) {
    if (isHurt) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(4, ey - 2.5);
      ctx.lineTo(9, ey + 2.5);
      ctx.moveTo(9, ey - 2.5);
      ctx.lineTo(4, ey + 2.5);
      ctx.stroke();
    } else if (blinking) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(5, ey - 2);
      ctx.lineTo(5, ey + 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(6.5, ey, 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(7.5, ey, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(8.3, ey - 1, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawSnakeParticles(ctx: CanvasRenderingContext2D, particles: SnakeParticle[]): void {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawSnakeFloatTexts(ctx: CanvasRenderingContext2D, texts: SnakeFloatText[]): void {
  for (const ft of texts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = 'bold 16px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}
