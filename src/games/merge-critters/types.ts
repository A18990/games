export type MergeMode = 'classic4' | 'cozy5';

export interface CritterTierMeta {
  tier: number;
  value: number;
  name: string;
  bg: string;
  accent: string;
  textColor: string;
}

export const CRITTER_TIERS: CritterTierMeta[] = [
  { tier: 1, value: 2, name: 'Chick', bg: '#FEF9C3', accent: '#FACC15', textColor: '#713F12' },
  { tier: 2, value: 4, name: 'Duckling', bg: '#FEF08A', accent: '#F59E0B', textColor: '#78350F' },
  { tier: 3, value: 8, name: 'Hamster', bg: '#FFEDD5', accent: '#FB923C', textColor: '#7C2D12' },
  { tier: 4, value: 16, name: 'Bunny', bg: '#FFE4E6', accent: '#FB7185', textColor: '#881337' },
  { tier: 5, value: 32, name: 'Kitten', bg: '#FECDD3', accent: '#F43F5E', textColor: '#881337' },
  { tier: 6, value: 64, name: 'Puppy', bg: '#FDE68A', accent: '#D97706', textColor: '#78350F' },
  { tier: 7, value: 128, name: 'Fox', bg: '#FDBA74', accent: '#EA580C', textColor: '#7C2D12' },
  { tier: 8, value: 256, name: 'Owl', bg: '#EDE9FE', accent: '#8B5CF6', textColor: '#4C1D95' },
  { tier: 9, value: 512, name: 'Penguin', bg: '#E0F2FE', accent: '#0EA5E9', textColor: '#0C4A6E' },
  { tier: 10, value: 1024, name: 'Panda', bg: '#F1F5F9', accent: '#334155', textColor: '#0F172A' },
  { tier: 11, value: 2048, name: 'Sleepy Bear', bg: '#FDE047', accent: '#B45309', textColor: '#451A03' },
  { tier: 12, value: 4096, name: 'Cosmic Dino', bg: '#DCFCE7', accent: '#16A34A', textColor: '#14532D' },
];

export function getTierMeta(tier: number): CritterTierMeta {
  return CRITTER_TIERS[Math.min(CRITTER_TIERS.length - 1, Math.max(0, tier - 1))];
}

export interface MergeTile {
  id: number;
  tier: number;
  row: number;
  col: number;
  isNew?: boolean;
  justMerged?: boolean;
}

export type SlideDirection = 'up' | 'down' | 'left' | 'right';
