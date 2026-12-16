export type ZooBoardSize = '4x3' | '4x4' | '5x4' | '6x4';

export interface ZooBoardConfig {
  id: ZooBoardSize;
  label: string;
  cols: number;
  rows: number;
  pairs: number;
  clearBonus: number;
  parMoves: number;
}

export const ZOO_BOARD_CONFIGS: Record<ZooBoardSize, ZooBoardConfig> = {
  '4x3': {
    id: '4x3',
    label: '4x3 Cozy',
    cols: 4,
    rows: 3,
    pairs: 6,
    clearBonus: 220,
    parMoves: 10,
  },
  '4x4': {
    id: '4x4',
    label: '4x4 Classic',
    cols: 4,
    rows: 4,
    pairs: 8,
    clearBonus: 340,
    parMoves: 14,
  },
  '5x4': {
    id: '5x4',
    label: '5x4 Safari',
    cols: 5,
    rows: 4,
    pairs: 10,
    clearBonus: 440,
    parMoves: 18,
  },
  '6x4': {
    id: '6x4',
    label: '6x4 Mega',
    cols: 6,
    rows: 4,
    pairs: 12,
    clearBonus: 560,
    parMoves: 22,
  },
};

export function getBoardSizeForLevel(level: number): ZooBoardSize {
  if (level <= 1) return '4x3';
  if (level === 2) return '4x4';
  if (level === 3) return '5x4';
  return '6x4';
}

export function getMismatchDelayMs(level: number): number {
  if (level <= 2) return 720;
  if (level === 3) return 580;
  if (level === 4) return 460;
  return 380;
}

export interface ZooSpeciesDef {
  id: string;
  name: string;
  tierArt: number;
  tint: string;
}

export const ZOO_SPECIES: ZooSpeciesDef[] = [
  { id: 'chick', name: 'Chick', tierArt: 1, tint: '#FEF9C3' },
  { id: 'duck', name: 'Duckling', tierArt: 2, tint: '#FEF08A' },
  { id: 'hamster', name: 'Hamster', tierArt: 3, tint: '#FFEDD5' },
  { id: 'bunny', name: 'Bunny', tierArt: 4, tint: '#FFE4E6' },
  { id: 'kitten', name: 'Kitten', tierArt: 5, tint: '#FECDD3' },
  { id: 'puppy', name: 'Puppy', tierArt: 6, tint: '#FDE68A' },
  { id: 'fox', name: 'Fox', tierArt: 7, tint: '#FDBA74' },
  { id: 'owl', name: 'Owl', tierArt: 8, tint: '#EDE9FE' },
  { id: 'penguin', name: 'Penguin', tierArt: 9, tint: '#E0F2FE' },
  { id: 'panda', name: 'Panda', tierArt: 10, tint: '#F1F5F9' },
  { id: 'bear', name: 'Bear', tierArt: 11, tint: '#FEF3C7' },
  { id: 'dino', name: 'Dino', tierArt: 12, tint: '#DCFCE7' },
];

export interface ZooCard {
  uid: number;
  speciesId: string;
  name: string;
  tierArt: number;
  tint: string;
  matched: boolean;
}
