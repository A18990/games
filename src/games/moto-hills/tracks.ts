import type { MotoTrackId, MotoUpgrades } from './types';

export interface MotoTrackConfig {
  id: MotoTrackId;
  name: string;
  gravity: number;
  grip: number;
  skyTop: string;
  skyBottom: string;
  hillBack: string;
  groundFill: string;
  groundTrim: string;
  amplitudeScale: number;
}

export const MOTO_TRACKS: Record<MotoTrackId, MotoTrackConfig> = {
  forest: {
    id: 'forest',
    name: 'Sunny Forest',
    gravity: 1120,
    grip: 1.0,
    skyTop: '#7DD3FC',
    skyBottom: '#FEF9C3',
    hillBack: '#A7F3D0',
    groundFill: '#92400E',
    groundTrim: '#22C55E',
    amplitudeScale: 0.9,
  },
  moon: {
    id: 'moon',
    name: 'Moon Craters',
    gravity: 690,
    grip: 0.88,
    skyTop: '#1E1B4B',
    skyBottom: '#312E81',
    hillBack: '#475569',
    groundFill: '#64748B',
    groundTrim: '#CBD5E1',
    amplitudeScale: 0.86,
  },
  mountain: {
    id: 'mountain',
    name: 'Alpine Ridge',
    gravity: 1180,
    grip: 0.96,
    skyTop: '#38BDF8',
    skyBottom: '#E0F2FE',
    hillBack: '#BAE6FD',
    groundFill: '#78716C',
    groundTrim: '#F8FAFC',
    amplitudeScale: 0.97,
  },
};

const UPGRADES_KEY = 'critter_moto_upgrades_v1';

export function loadMotoUpgrades(): MotoUpgrades {
  if (typeof window === 'undefined') return { engine: 1, suspension: 1, fuel: 1 };
  try {
    const raw = window.localStorage.getItem(UPGRADES_KEY);
    if (!raw) return { engine: 1, suspension: 1, fuel: 1 };
    const parsed = JSON.parse(raw) as Partial<MotoUpgrades>;
    return {
      engine: Math.max(1, Math.min(4, Math.floor(parsed.engine ?? 1))),
      suspension: Math.max(1, Math.min(4, Math.floor(parsed.suspension ?? 1))),
      fuel: Math.max(1, Math.min(4, Math.floor(parsed.fuel ?? 1))),
    };
  } catch {
    return { engine: 1, suspension: 1, fuel: 1 };
  }
}

export function saveMotoUpgrades(up: MotoUpgrades): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UPGRADES_KEY, JSON.stringify(up));
  } catch {
    // Ignore storage quota issues safely
  }
}

/**
 * Smooth continuous hill terrain height (Y grows downward).
 * Max slope is intentionally bounded (< 0.72) so every hill is climbable.
 */
export function getTerrainHeight(x: number, trackId: MotoTrackId, seedOffset = 0): number {
  if (x <= 420) return 380;
  const dist = x - 420;
  const amp = MOTO_TRACKS[trackId].amplitudeScale;
  const difficulty = Math.min(1.22, 0.72 + dist / 14000);
  const s = dist + seedOffset;

  const wave1 = Math.sin(s * 0.0048) * 52;
  const wave2 = Math.sin(s * 0.0105 + 1.1) * 26;
  const wave3 = Math.sin(s * 0.0024 - 0.5) * 38;
  const blend = Math.min(1, dist / 350);

  return 380 - (wave1 + wave2 + wave3) * amp * difficulty * blend;
}

export function getTerrainSlope(x: number, trackId: MotoTrackId, seedOffset = 0): number {
  const dx = 4;
  return (
    (getTerrainHeight(x + dx, trackId, seedOffset) -
      getTerrainHeight(x - dx, trackId, seedOffset)) /
    (dx * 2)
  );
}
