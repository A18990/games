import { BRICK_WIDTH, type Brick, type BrickTint, type BubbleLevelDef } from './types';

/**
 * Grid legend (10 columns per row):
 * '.' = empty
 * 'r' = 1-HP rose bubble
 * 'y' = 1-HP sunny bubble
 * 'a' = 1-HP aqua bubble
 * 'm' = 1-HP mint bubble
 * 'v' = 1-HP violet bubble
 * 'c' = 1-HP coral bubble
 * '2' = 2-HP clam shell brick
 * '3' = 3-HP crystal pearl brick
 * 'P' = 1-HP guaranteed power-up bubble brick
 * 'C' = 1-HP bonus coin brick
 */
export const BUBBLE_LEVELS: BubbleLevelDef[] = [
  {
    level: 1,
    name: 'Coral Arch',
    subtitle: 'Easy warm-up lagoon',
    ballSpeed: 375,
    rows: [
      '..rrrrrr..',
      '.yyyyyyyy.',
      'aaPaaaaPaa',
      'mmmmCCmmmm',
    ],
  },
  {
    level: 2,
    name: 'Twin Shells',
    subtitle: 'Double bubble domes',
    ballSpeed: 385,
    rows: [
      '.rrr..rrr.',
      'yPyy..yyPy',
      'aCCa..aCCa',
      '.mmm..mmm.',
      'vvvv..vvvv',
    ],
  },
  {
    level: 3,
    name: 'Rainbow Wave',
    subtitle: 'Surf the pastel tide',
    ballSpeed: 392,
    rows: [
      'rr..rr..rr',
      '.yyPyyPyy.',
      'aaCCaaCCaa',
      '.mmmmmmmm.',
      'vv......vv',
    ],
  },
  {
    level: 4,
    name: 'Starfish Cove',
    subtitle: 'First 2-hit clam shells',
    ballSpeed: 400,
    rows: [
      '....22....',
      '..rrCCrr..',
      'yyPmmmmPyy',
      '..aaaaaa..',
      '.vv....vv.',
    ],
  },
  {
    level: 5,
    name: 'Bubble Castle',
    subtitle: 'Twin coral towers',
    ballSpeed: 408,
    rows: [
      '22..CC..22',
      'rr.yyyy.rr',
      'aaPmmmmPaa',
      'cc.vvvv.cc',
      '22......22',
    ],
  },
  {
    level: 6,
    name: 'Kelp Columns',
    subtitle: 'Channel shots up the alleys',
    ballSpeed: 416,
    rows: [
      'm.a.22.a.m',
      'm.a.CC.a.m',
      'm.y.rr.y.m',
      'P.y.vv.y.P',
      'm.a.mm.a.m',
    ],
  },
  {
    level: 7,
    name: 'Pearl Diamond',
    subtitle: 'Crack the crystal center',
    ballSpeed: 424,
    rows: [
      '....33....',
      '...2CC2...',
      '..rPaaPr..',
      '.yyvvvvyy.',
      '..mmmmmm..',
    ],
  },
  {
    level: 8,
    name: 'Clam Fortress',
    subtitle: 'Armored shell front line',
    ballSpeed: 432,
    rows: [
      'rrrrrrrrrr',
      'yPyyyyyyPy',
      'aaCCaaCCaa',
      '22.2222.22',
      '..mmmmmm..',
    ],
  },
  {
    level: 9,
    name: 'Sunset Checker',
    subtitle: 'Alternating reef tiles',
    ballSpeed: 438,
    rows: [
      'r.y.r.y.r.',
      '.c.P.c.P.c',
      '2.a.C.a.2.',
      '.m.v.m.v.m',
      'y.r.2.r.y.',
    ],
  },
  {
    level: 10,
    name: 'Dolphin Leap',
    subtitle: 'Mid-reef boss arch',
    ballSpeed: 446,
    rows: [
      '.22333322.',
      'rrPaaaaPrr',
      'yy.CCCC.yy',
      '.mmmmmmmm.',
      'vv..22..vv',
    ],
  },
  {
    level: 11,
    name: 'Spiral Shell',
    subtitle: 'Curved nautilus chamber',
    ballSpeed: 452,
    rows: [
      '2222222222',
      '2..PPPP..a',
      '2.mCCCCm.a',
      '2.m.33.m.a',
      '2..rrrr..a',
    ],
  },
  {
    level: 12,
    name: 'Tidepool Maze',
    subtitle: 'Pocket bounces pay big',
    ballSpeed: 458,
    rows: [
      'c2c.33.c2c',
      'rPr.CC.rPr',
      'yyy.aa.yyy',
      '.mmm22mmm.',
      'vv..PP..vv',
    ],
  },
  {
    level: 13,
    name: 'Anemone Crown',
    subtitle: 'Spiky crown of pearls',
    ballSpeed: 464,
    rows: [
      '3..2..2..3',
      'rrPyyCCyyP',
      'aaaaaaaaaa',
      '.2mmmmmm2.',
      '..vvvvvv..',
    ],
  },
  {
    level: 14,
    name: 'Reef Bridge',
    subtitle: 'Dual power lanes',
    ballSpeed: 470,
    rows: [
      'rrrrrrrrrr',
      '22P2222P22',
      '..CCmmCC..',
      'aa.3333.aa',
      'yy......yy',
    ],
  },
  {
    level: 15,
    name: 'Prism Cascade',
    subtitle: 'Crystal steps & multi-balls',
    ballSpeed: 476,
    rows: [
      '3.2.P.2.3.',
      '.r.y.a.m.v',
      '2.C.3.C.2.',
      '.m.a.P.r.c',
      '222....222',
    ],
  },
  {
    level: 16,
    name: 'Sunken Lantern',
    subtitle: 'Glowing center core',
    ballSpeed: 482,
    rows: [
      '.22222222.',
      '2rPCCCCP2r',
      '2y.3333.y2',
      '2m.aaaa.m2',
      '.vvvvvvvv.',
    ],
  },
  {
    level: 17,
    name: 'Treasure Vault',
    subtitle: 'Coins tucked behind crystal',
    ballSpeed: 488,
    rows: [
      'CCCC33CCCC',
      '22P2222P22',
      'rr.mmmm.rr',
      'aa.yyyy.aa',
      '22.vvvv.22',
    ],
  },
  {
    level: 18,
    name: 'Octo Rings',
    subtitle: 'Eight armored bubbles',
    ballSpeed: 495,
    rows: [
      '2r2.33.2r2',
      'yPy.CC.yPy',
      '2a2.mm.2a2',
      '.ccP22Pcc.',
      'vv......vv',
    ],
  },
  {
    level: 19,
    name: 'Coral Cathedral',
    subtitle: 'Tall crystal spires',
    ballSpeed: 502,
    rows: [
      '3.3.CC.3.3',
      '2r2PaaP2r2',
      '2y2mmmm2y2',
      '2c2vvvv2c2',
      '22..22..22',
    ],
  },
  {
    level: 20,
    name: 'Royal Reef Crown',
    subtitle: 'Grand Lagoon Finale!',
    ballSpeed: 512,
    rows: [
      '3.2.33.2.3',
      'rP3CCCC3Pr',
      '2yyPaaPyy2',
      'mmmm22mmmm',
      'c2c.vv.c2c',
      '..22..22..',
    ],
  },
];

const CHAR_TO_TINT: Record<string, BrickTint> = {
  r: 'rose',
  y: 'sunny',
  a: 'aqua',
  m: 'mint',
  v: 'violet',
  c: 'coral',
  '2': 'aqua',
  '3': 'pearl',
  P: 'violet',
  C: 'sunny',
};

export function buildLevelBricks(levelIndex: number, startId = 1): Brick[] {
  const def = BUBBLE_LEVELS[Math.max(0, Math.min(BUBBLE_LEVELS.length - 1, levelIndex))];
  const cols = 10;
  const padX = 28;
  const gapX = 7;
  const gapY = 8;
  const totalGap = gapX * (cols - 1);
  const brickW = Math.floor((BRICK_WIDTH - padX * 2 - totalGap) / cols);
  const brickH = 27;
  const offsetX = Math.floor((BRICK_WIDTH - (brickW * cols + totalGap)) / 2);
  const offsetY = 58;

  const bricks: Brick[] = [];
  let seq = startId;

  def.rows.forEach((rowStr, rIdx) => {
    for (let cIdx = 0; cIdx < Math.min(cols, rowStr.length); cIdx++) {
      const ch = rowStr[cIdx];
      if (ch === '.' || !CHAR_TO_TINT[ch]) continue;

      const hp = ch === '3' ? 3 : ch === '2' ? 2 : 1;
      const special = ch === 'P' ? 'power' : ch === 'C' ? 'coin' : undefined;

      bricks.push({
        id: seq++,
        x: offsetX + cIdx * (brickW + gapX),
        y: offsetY + rIdx * (brickH + gapY),
        w: brickW,
        h: brickH,
        hp,
        maxHp: hp,
        tint: CHAR_TO_TINT[ch],
        special,
        hitFlash: 0,
      });
    }
  });

  return bricks;
}
