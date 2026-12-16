import {
  BOARD_COLS,
  BOARD_ROWS,
  JELLY_FLAVORS,
  type GridCoord,
  type JellyFlavor,
  type JellySpecial,
  type JellyTile,
  type LevelConfig,
  type LevelGoalQuota,
} from './types';

export type JellyBoard = (JellyTile | null)[][];

let fallbackId = 1;

export function makeJellyId(counter?: { current: number }): number {
  if (counter) {
    counter.current += 1;
    return counter.current;
  }
  fallbackId += 1;
  return fallbackId;
}

export function createTile(
  flavor: JellyFlavor,
  special: JellySpecial = 'none',
  counter?: { current: number },
  offsetY = 0,
): JellyTile {
  return {
    id: makeJellyId(counter),
    flavor,
    special,
    offsetX: 0,
    offsetY,
    scale: 1,
    wobblePhase: Math.random() * Math.PI * 2,
  };
}

export function cloneBoard(board: JellyBoard): JellyBoard {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function isAdjacent(a: GridCoord, b: GridCoord): boolean {
  const dr = Math.abs(a.r - b.r);
  const dc = Math.abs(a.c - b.c);
  return (dr === 1 && dc === 0) || (dr === 0 && dc === 1);
}

export function getLevelConfig(level: number, rng: () => number): LevelConfig {
  const flavorCount = level <= 2 ? 5 : 6;
  const moves =
    level === 1 ? 18 : level === 2 ? 20 : level <= 4 ? 20 : Math.max(16, 22 - Math.floor((level - 3) / 2));
  const targetScore = 450 + (level - 1) * 260;

  const quotaCount = level === 1 ? 1 : level <= 3 ? 2 : 3;
  const pool: JellyFlavor[] = Array.from({ length: flavorCount }, (_, i) => i as JellyFlavor);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const baseQuota = 10 + (level - 1) * 3;
  const quotas: LevelGoalQuota[] = pool.slice(0, quotaCount).map((flavor, idx) => ({
    flavor,
    target: baseQuota + idx * 2,
    collected: 0,
  }));

  return {
    level,
    moves,
    targetScore,
    flavorCount,
    quotas,
  };
}

export interface MatchGroup {
  cells: GridCoord[];
  flavor: JellyFlavor;
  spawnSpecial: JellySpecial;
  spawnAt: GridCoord;
}

interface RawRun {
  dir: 'h' | 'v';
  flavor: JellyFlavor;
  cells: GridCoord[];
}

function coordKey(c: GridCoord): string {
  return `${c.r},${c.c}`;
}

export function findMatchGroups(
  board: JellyBoard,
  preferredFocus?: GridCoord[],
): MatchGroup[] {
  const rawRuns: RawRun[] = [];

  // Horizontal runs
  for (let r = 0; r < BOARD_ROWS; r++) {
    let c = 0;
    while (c < BOARD_COLS) {
      const tile = board[r][c];
      if (!tile || tile.special === 'rainbow') {
        c += 1;
        continue;
      }
      let end = c + 1;
      while (
        end < BOARD_COLS &&
        board[r][end] &&
        board[r][end]!.special !== 'rainbow' &&
        board[r][end]!.flavor === tile.flavor
      ) {
        end += 1;
      }
      if (end - c >= 3) {
        const cells: GridCoord[] = [];
        for (let k = c; k < end; k++) cells.push({ r, c: k });
        rawRuns.push({ dir: 'h', flavor: tile.flavor, cells });
      }
      c = end;
    }
  }

  // Vertical runs
  for (let c = 0; c < BOARD_COLS; c++) {
    let r = 0;
    while (r < BOARD_ROWS) {
      const tile = board[r][c];
      if (!tile || tile.special === 'rainbow') {
        r += 1;
        continue;
      }
      let end = r + 1;
      while (
        end < BOARD_ROWS &&
        board[end][c] &&
        board[end][c]!.special !== 'rainbow' &&
        board[end][c]!.flavor === tile.flavor
      ) {
        end += 1;
      }
      if (end - r >= 3) {
        const cells: GridCoord[] = [];
        for (let k = r; k < end; k++) cells.push({ r: k, c });
        rawRuns.push({ dir: 'v', flavor: tile.flavor, cells });
      }
      r = end;
    }
  }

  if (rawRuns.length === 0) return [];

  // Merge overlapping runs of same flavor (handles T, L, Cross, 4-in-a-row, 5-in-a-row)
  const visited = new Array(rawRuns.length).fill(false);
  const groups: MatchGroup[] = [];

  for (let i = 0; i < rawRuns.length; i++) {
    if (visited[i]) continue;
    visited[i] = true;
    const queue = [rawRuns[i]];
    const componentRuns: RawRun[] = [rawRuns[i]];
    const cellMap = new Map<string, GridCoord>();
    for (const cell of rawRuns[i].cells) {
      cellMap.set(coordKey(cell), cell);
    }

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (let j = 0; j < rawRuns.length; j++) {
        if (visited[j] || rawRuns[j].flavor !== current.flavor) continue;
        const sharesCell = rawRuns[j].cells.some((c) => cellMap.has(coordKey(c)));
        if (sharesCell) {
          visited[j] = true;
          queue.push(rawRuns[j]);
          componentRuns.push(rawRuns[j]);
          for (const cell of rawRuns[j].cells) {
            cellMap.set(coordKey(cell), cell);
          }
        }
      }
    }

    const cells = Array.from(cellMap.values());
    const hasHoriz = componentRuns.some((run) => run.dir === 'h');
    const hasVert = componentRuns.some((run) => run.dir === 'v');
    const maxLen = Math.max(...componentRuns.map((run) => run.cells.length));

    let spawnSpecial: JellySpecial = 'none';
    if (maxLen >= 5 || (hasHoriz && hasVert)) {
      spawnSpecial = 'rainbow';
    } else if (maxLen === 4) {
      spawnSpecial = componentRuns[0].dir === 'h' ? 'striped-v' : 'striped-h';
    }

    let spawnAt = cells[Math.floor(cells.length / 2)];
    if (preferredFocus && preferredFocus.length > 0) {
      const hit = cells.find((cell) =>
        preferredFocus.some((pf) => pf.r === cell.r && pf.c === cell.c),
      );
      if (hit) spawnAt = hit;
    }

    groups.push({
      cells,
      flavor: componentRuns[0].flavor,
      spawnSpecial,
      spawnAt,
    });
  }

  return groups;
}

export interface BeamTrigger {
  kind: 'row' | 'col' | 'ray';
  from: GridCoord;
  to: GridCoord;
  color: string;
}

export interface ClearResolution {
  clearedCells: GridCoord[];
  spawnedSpecials: Array<{ coord: GridCoord; flavor: JellyFlavor; special: JellySpecial }>;
  beams: BeamTrigger[];
  comboPoints: number;
  flavorCounts: Record<JellyFlavor, number>;
}

/**
 * Expands any Striped or Rainbow specials inside an initial set of coords to clear.
 */
export function expandClearCascade(
  board: JellyBoard,
  initialCoords: GridCoord[],
  spawnedSpecials: Array<{ coord: GridCoord; flavor: JellyFlavor; special: JellySpecial }>,
  comboStep: number,
  rng: () => number,
): ClearResolution {
  const clearSet = new Map<string, GridCoord>();
  const triggeredSpecialSet = new Set<string>();
  const spawnProtectedSet = new Set<string>(
    spawnedSpecials.map((s) => coordKey(s.coord)),
  );
  const beams: BeamTrigger[] = [];
  const queue: GridCoord[] = [];

  for (const coord of initialCoords) {
    const k = coordKey(coord);
    if (!clearSet.has(k)) {
      clearSet.set(k, coord);
      queue.push(coord);
    }
  }

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const k = coordKey(cur);
    if (triggeredSpecialSet.has(k)) continue;
    const tile = board[cur.r]?.[cur.c];
    if (!tile || tile.special === 'none') continue;

    triggeredSpecialSet.add(k);
    const beamColor = JELLY_FLAVORS[tile.flavor]?.highlight ?? '#FFFFFF';

    if (tile.special === 'striped-h') {
      beams.push({
        kind: 'row',
        from: { r: cur.r, c: 0 },
        to: { r: cur.r, c: BOARD_COLS - 1 },
        color: beamColor,
      });
      for (let c = 0; c < BOARD_COLS; c++) {
        const nc = { r: cur.r, c };
        const nk = coordKey(nc);
        if (!clearSet.has(nk)) {
          clearSet.set(nk, nc);
          queue.push(nc);
        }
      }
    } else if (tile.special === 'striped-v') {
      beams.push({
        kind: 'col',
        from: { r: 0, c: cur.c },
        to: { r: BOARD_ROWS - 1, c: cur.c },
        color: beamColor,
      });
      for (let r = 0; r < BOARD_ROWS; r++) {
        const nc = { r, c: cur.c };
        const nk = coordKey(nc);
        if (!clearSet.has(nk)) {
          clearSet.set(nk, nc);
          queue.push(nc);
        }
      }
    } else if (tile.special === 'rainbow') {
      // Pick a flavor present on board if triggered by chain blast
      const presentFlavors: JellyFlavor[] = [];
      for (let r = 0; r < BOARD_ROWS; r++) {
        for (let c = 0; c < BOARD_COLS; c++) {
          const t = board[r][c];
          if (t && t.special !== 'rainbow') presentFlavors.push(t.flavor);
        }
      }
      const targetFlavor: JellyFlavor =
        presentFlavors.length > 0
          ? presentFlavors[Math.floor(rng() * presentFlavors.length)]
          : 0;
      const targetColor = JELLY_FLAVORS[targetFlavor].fill;
      for (let r = 0; r < BOARD_ROWS; r++) {
        for (let c = 0; c < BOARD_COLS; c++) {
          const t = board[r][c];
          if (t && t.flavor === targetFlavor) {
            const nc = { r, c };
            const nk = coordKey(nc);
            beams.push({ kind: 'ray', from: cur, to: nc, color: targetColor });
            if (!clearSet.has(nk)) {
              clearSet.set(nk, nc);
              queue.push(nc);
            }
          }
        }
      }
    }
  }

  const flavorCounts: Record<JellyFlavor, number> = {
    0: 0,
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  const finalCleared: GridCoord[] = [];
  for (const [k, coord] of clearSet.entries()) {
    const tile = board[coord.r]?.[coord.c];
    if (tile) {
      flavorCounts[tile.flavor] = (flavorCounts[tile.flavor] ?? 0) + 1;
    }
    if (!spawnProtectedSet.has(k)) {
      finalCleared.push(coord);
    }
  }

  const count = clearSet.size;
  const specialBonus = triggeredSpecialSet.size * 45;
  const comboMultiplier = Math.max(1, comboStep);
  const comboPoints = (count * 20 + specialBonus) * comboMultiplier;

  return {
    clearedCells: finalCleared,
    spawnedSpecials,
    beams,
    comboPoints,
    flavorCounts,
  };
}

export interface SwapEvaluation {
  valid: boolean;
  specialSwap?: 'double-rainbow' | 'rainbow-striped' | 'rainbow-color' | 'double-striped';
  initialClearCoords: GridCoord[];
  spawnedSpecials: Array<{ coord: GridCoord; flavor: JellyFlavor; special: JellySpecial }>;
  transformedTiles?: Array<{ coord: GridCoord; special: JellySpecial }>;
  extraBeams?: BeamTrigger[];
}

export function evaluateSwap(board: JellyBoard, a: GridCoord, b: GridCoord): SwapEvaluation {
  if (!isAdjacent(a, b)) return { valid: false, initialClearCoords: [], spawnedSpecials: [] };
  const tileA = board[a.r]?.[a.c];
  const tileB = board[b.r]?.[b.c];
  if (!tileA || !tileB) return { valid: false, initialClearCoords: [], spawnedSpecials: [] };

  const aRainbow = tileA.special === 'rainbow';
  const bRainbow = tileB.special === 'rainbow';
  const aStriped = tileA.special === 'striped-h' || tileA.special === 'striped-v';
  const bStriped = tileB.special === 'striped-h' || tileB.special === 'striped-v';

  // 1. Double Rainbow Star: clear entire board!
  if (aRainbow && bRainbow) {
    const all: GridCoord[] = [];
    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        all.push({ r, c });
      }
    }
    return {
      valid: true,
      specialSwap: 'double-rainbow',
      initialClearCoords: all,
      spawnedSpecials: [],
    };
  }

  // 2. Rainbow Star + Striped or Normal Jelly
  if (aRainbow || bRainbow) {
    const starCoord = aRainbow ? a : b;
    const otherCoord = aRainbow ? b : a;
    const otherTile = aRainbow ? tileB : tileA;
    const targetFlavor = otherTile.flavor;
    const color = JELLY_FLAVORS[targetFlavor].fill;

    const coords: GridCoord[] = [starCoord];
    const transformedTiles: Array<{ coord: GridCoord; special: JellySpecial }> = [];
    const extraBeams: BeamTrigger[] = [];

    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const t = board[r][c];
        if (t && t.flavor === targetFlavor && t.special !== 'rainbow') {
          const dest = { r, c };
          coords.push(dest);
          extraBeams.push({ kind: 'ray', from: starCoord, to: dest, color });
          if (otherTile.special === 'striped-h' || otherTile.special === 'striped-v') {
            transformedTiles.push({
              coord: dest,
              special: (r + c) % 2 === 0 ? 'striped-h' : 'striped-v',
            });
          }
        }
      }
    }
    // Ensure target swapped tile also included
    if (!coords.some((p) => p.r === otherCoord.r && p.c === otherCoord.c)) {
      coords.push(otherCoord);
    }

    return {
      valid: true,
      specialSwap:
        otherTile.special === 'striped-h' || otherTile.special === 'striped-v'
          ? 'rainbow-striped'
          : 'rainbow-color',
      initialClearCoords: coords,
      spawnedSpecials: [],
      transformedTiles,
      extraBeams,
    };
  }

  // 3. Two Striped Jellies swapped: full cross blast centered at destination b!
  if (aStriped && bStriped) {
    const crossCoords: GridCoord[] = [];
    for (let c = 0; c < BOARD_COLS; c++) crossCoords.push({ r: b.r, c });
    for (let r = 0; r < BOARD_ROWS; r++) crossCoords.push({ r, c: b.c });
    return {
      valid: true,
      specialSwap: 'double-striped',
      initialClearCoords: crossCoords,
      spawnedSpecials: [],
      extraBeams: [
        {
          kind: 'row',
          from: { r: b.r, c: 0 },
          to: { r: b.r, c: BOARD_COLS - 1 },
          color: '#FFFFFF',
        },
        {
          kind: 'col',
          from: { r: 0, c: b.c },
          to: { r: BOARD_ROWS - 1, c: b.c },
          color: '#FFFFFF',
        },
      ],
    };
  }

  // 4. Standard swap test
  const testBoard = cloneBoard(board);
  testBoard[a.r][a.c] = tileB;
  testBoard[b.r][b.c] = tileA;
  const groups = findMatchGroups(testBoard, [b, a]);
  if (groups.length === 0) {
    return { valid: false, initialClearCoords: [], spawnedSpecials: [] };
  }

  const allCoords: GridCoord[] = [];
  const spawnedSpecials: Array<{ coord: GridCoord; flavor: JellyFlavor; special: JellySpecial }> = [];
  for (const g of groups) {
    allCoords.push(...g.cells);
    if (g.spawnSpecial !== 'none') {
      spawnedSpecials.push({
        coord: g.spawnAt,
        flavor: g.flavor,
        special: g.spawnSpecial,
      });
    }
  }

  return {
    valid: true,
    initialClearCoords: allCoords,
    spawnedSpecials,
  };
}

export function applyGravityAndRefill(
  board: JellyBoard,
  flavorCount: number,
  rng: () => number,
  idCounter?: { current: number },
): void {
  for (let c = 0; c < BOARD_COLS; c++) {
    let writeRow = BOARD_ROWS - 1;
    for (let r = BOARD_ROWS - 1; r >= 0; r--) {
      const tile = board[r][c];
      if (tile) {
        if (writeRow !== r) {
          const dropDist = writeRow - r;
          tile.offsetY -= dropDist;
          board[writeRow][c] = tile;
          board[r][c] = null;
        }
        writeRow -= 1;
      }
    }

    const holes = writeRow + 1;
    for (let r = writeRow; r >= 0; r--) {
      const flavor = Math.floor(rng() * flavorCount) as JellyFlavor;
      const newTile = createTile(flavor, 'none', idCounter, -(holes + 0.4));
      board[r][c] = newTile;
    }
  }
}

export function findValidMove(board: JellyBoard): [GridCoord, GridCoord] | null {
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      if (c + 1 < BOARD_COLS) {
        const res = evaluateSwap(board, { r, c }, { r, c: c + 1 });
        if (res.valid) return [{ r, c }, { r, c: c + 1 }];
      }
      if (r + 1 < BOARD_ROWS) {
        const res = evaluateSwap(board, { r, c }, { r: r + 1, c });
        if (res.valid) return [{ r, c }, { r: r + 1, c }];
      }
    }
  }
  return null;
}

export function createPlayableBoard(
  flavorCount: number,
  rng: () => number,
  idCounter?: { current: number },
): JellyBoard {
  for (let attempt = 0; attempt < 40; attempt++) {
    const board: JellyBoard = Array.from({ length: BOARD_ROWS }, () =>
      Array.from({ length: BOARD_COLS }, () => null),
    );

    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const forbidden = new Set<number>();
        if (
          c >= 2 &&
          board[r][c - 1]?.flavor === board[r][c - 2]?.flavor &&
          board[r][c - 1]
        ) {
          forbidden.add(board[r][c - 1]!.flavor);
        }
        if (
          r >= 2 &&
          board[r - 1][c]?.flavor === board[r - 2][c]?.flavor &&
          board[r - 1][c]
        ) {
          forbidden.add(board[r - 1][c]!.flavor);
        }

        const choices: JellyFlavor[] = [];
        for (let f = 0; f < flavorCount; f++) {
          if (!forbidden.has(f)) choices.push(f as JellyFlavor);
        }
        const pick = choices[Math.floor(rng() * choices.length)] ?? (0 as JellyFlavor);
        board[r][c] = createTile(pick, 'none', idCounter, 0);
      }
    }

    if (findValidMove(board)) {
      return board;
    }
  }

  // Deterministic fallback guaranteed valid move
  const board: JellyBoard = Array.from({ length: BOARD_ROWS }, (_, r) =>
    Array.from({ length: BOARD_COLS }, (_, c) =>
      createTile(((r * 2 + c) % flavorCount) as JellyFlavor, 'none', idCounter, 0),
    ),
  );
  board[0][0] = createTile(0, 'none', idCounter, 0);
  board[0][1] = createTile(0, 'none', idCounter, 0);
  board[0][2] = createTile(1, 'none', idCounter, 0);
  board[1][2] = createTile(0, 'none', idCounter, 0);
  return board;
}

export function shufflePlayableBoard(
  board: JellyBoard,
  flavorCount: number,
  rng: () => number,
  idCounter?: { current: number },
): JellyBoard {
  // Preserve any specials on the board if possible while ensuring match-free + valid move
  const specials: JellySpecial[] = [];
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const t = board[r][c];
      if (t && t.special !== 'none') specials.push(t.special);
    }
  }
  const fresh = createPlayableBoard(flavorCount, rng, idCounter);
  for (let i = 0; i < specials.length && i < 6; i++) {
    const r = Math.floor(rng() * BOARD_ROWS);
    const c = Math.floor(rng() * BOARD_COLS);
    if (fresh[r][c]) {
      fresh[r][c]!.special = specials[i];
    }
  }
  return fresh;
}
