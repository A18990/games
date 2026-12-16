import type { MergeTile, SlideDirection } from './types';

export interface SlideResult {
  tiles: MergeTile[];
  moved: boolean;
  pointsEarned: number;
  highestMergedTier: number;
  mergeCount: number;
  nextId: number;
}

export function spawnRandomTile(
  tiles: MergeTile[],
  gridSize: number,
  nextId: number,
  rng: () => number,
): { tiles: MergeTile[]; nextId: number; spawned: boolean } {
  const occupied = new Set(tiles.map((t) => `${t.row},${t.col}`));
  const empty: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if (!occupied.has(`${r},${c}`)) {
        empty.push({ row: r, col: c });
      }
    }
  }
  if (empty.length === 0) return { tiles, nextId, spawned: false };

  const pick = empty[Math.floor(rng() * empty.length)];
  const tier = rng() < 0.88 ? 1 : 2;
  return {
    tiles: [
      ...tiles,
      {
        id: nextId,
        tier,
        row: pick.row,
        col: pick.col,
        isNew: true,
        justMerged: false,
      },
    ],
    nextId: nextId + 1,
    spawned: true,
  };
}

export function createInitialBoard(
  gridSize: number,
  rng: () => number,
): { tiles: MergeTile[]; nextId: number } {
  let tiles: MergeTile[] = [];
  let nextId = 1;
  for (let i = 0; i < 2; i++) {
    const res = spawnRandomTile(tiles, gridSize, nextId, rng);
    tiles = res.tiles;
    nextId = res.nextId;
  }
  return { tiles, nextId };
}

export function slideBoard(
  inputTiles: MergeTile[],
  gridSize: number,
  dir: SlideDirection,
  startNextId: number,
): SlideResult {
  const grid: Array<Array<MergeTile | null>> = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => null),
  );
  for (const t of inputTiles) {
    if (t.row >= 0 && t.row < gridSize && t.col >= 0 && t.col < gridSize) {
      grid[t.row][t.col] = { ...t, isNew: false, justMerged: false };
    }
  }

  let moved = false;
  let pointsEarned = 0;
  let highestMergedTier = 0;
  let mergeCount = 0;
  let nextId = startNextId;
  const outTiles: MergeTile[] = [];

  const getLineCoords = (index: number): Array<{ r: number; c: number }> => {
    const coords: Array<{ r: number; c: number }> = [];
    for (let step = 0; step < gridSize; step++) {
      if (dir === 'left') coords.push({ r: index, c: step });
      else if (dir === 'right') coords.push({ r: index, c: gridSize - 1 - step });
      else if (dir === 'up') coords.push({ r: step, c: index });
      else coords.push({ r: gridSize - 1 - step, c: index });
    }
    return coords;
  };

  for (let lineIdx = 0; lineIdx < gridSize; lineIdx++) {
    const coords = getLineCoords(lineIdx);
    const items: MergeTile[] = [];
    for (const { r, c } of coords) {
      const tile = grid[r][c];
      if (tile) items.push(tile);
    }

    let writeIdx = 0;
    let i = 0;
    while (i < items.length) {
      const target = coords[writeIdx];
      const curr = items[i];
      const next = i + 1 < items.length ? items[i + 1] : null;

      if (next && curr.tier === next.tier) {
        const newTier = Math.min(12, curr.tier + 1);
        const pts = Math.pow(2, newTier);
        pointsEarned += pts;
        mergeCount += 1;
        highestMergedTier = Math.max(highestMergedTier, newTier);
        moved = true;

        outTiles.push({
          id: nextId++,
          tier: newTier,
          row: target.r,
          col: target.c,
          isNew: false,
          justMerged: true,
        });
        i += 2;
      } else {
        if (curr.row !== target.r || curr.col !== target.c) {
          moved = true;
        }
        outTiles.push({
          id: curr.id,
          tier: curr.tier,
          row: target.r,
          col: target.c,
          isNew: false,
          justMerged: false,
        });
        i += 1;
      }
      writeIdx += 1;
    }
  }

  return {
    tiles: outTiles,
    moved,
    pointsEarned,
    highestMergedTier,
    mergeCount,
    nextId,
  };
}

export function canBoardMove(tiles: MergeTile[], gridSize: number): boolean {
  if (tiles.length < gridSize * gridSize) return true;
  const grid: number[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => 0),
  );
  for (const t of tiles) {
    if (t.row >= 0 && t.row < gridSize && t.col >= 0 && t.col < gridSize) {
      grid[t.row][t.col] = t.tier;
    }
  }
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const v = grid[r][c];
      if (v === 0) return true;
      if (r + 1 < gridSize && grid[r + 1][c] === v) return true;
      if (c + 1 < gridSize && grid[r][c + 1] === v) return true;
    }
  }
  return false;
}
