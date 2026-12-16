import { ACCESSORY_CATALOG, CRITTER_CAST } from './critters/catalog';
import type {
  AccessoryId,
  AccessorySlot,
  AchievementDef,
  CharacterId,
  CritterSaveData,
  DailyMission,
  GameId,
} from './types';

const STORAGE_KEY = 'critter_arcade_save_v2';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-dash',
    title: 'First Trailblazer',
    description: 'Complete your very first run in Animal Dash.',
    rewardCoins: 30,
  },
  {
    id: 'coin-stash',
    title: 'Coin Collector',
    description: 'Reach 250 total coins in your wallet.',
    rewardCoins: 40,
  },
  {
    id: 'near-miss-pro',
    title: 'Close Shave',
    description: 'Score 3 or more near-miss dodges or streaks in a single run.',
    rewardCoins: 50,
  },
  {
    id: 'fashion-critter',
    title: 'Dressed to Dash',
    description: 'Unlock and equip any hat, scarf, or helmet.',
    rewardCoins: 35,
  },
  {
    id: 'three-star',
    title: 'Triple Star Hero',
    description: 'Earn a 3-star rating in any game.',
    rewardCoins: 60,
  },
  {
    id: 'daily-champ',
    title: 'Daily Challenger',
    description: 'Beat today’s Daily Challenge target score.',
    rewardCoins: 75,
  },
];

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDateSeed(dateStr: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildDailyMissions(dateStr: string): DailyMission[] {
  const rng = createSeededRng(getDateSeed(dateStr));
  const runTarget = 2 + Math.floor(rng() * 3);
  const coinTarget = 12 + Math.floor(rng() * 14);
  const scoreTarget = 250 + Math.floor(rng() * 3) * 100;

  return [
    {
      id: `runs-${dateStr}`,
      title: `Play ${runTarget} arcade runs`,
      target: runTarget,
      progress: 0,
      rewardCoins: 35,
      claimed: false,
      metric: 'runs',
    },
    {
      id: `coins-${dateStr}`,
      title: `Collect ${coinTarget} coins in games`,
      target: coinTarget,
      progress: 0,
      rewardCoins: 45,
      claimed: false,
      metric: 'coins',
    },
    {
      id: `score-${dateStr}`,
      title: `Reach ${scoreTarget} points in one run`,
      target: scoreTarget,
      progress: 0,
      rewardCoins: 55,
      claimed: false,
      metric: 'score',
    },
  ];
}

function createDefaultSave(): CritterSaveData {
  const today = getTodayDateString();
  return {
    coins: 120,
    highScores: {},
    bestStars: {},
    unlockedCharacters: ['dino', 'bunny'],
    selectedCharacter: 'dino',
    unlockedAccessories: [],
    equippedAccessories: { hat: 'none', scarf: 'none', helmet: 'none' },
    sfxVolume: 0.75,
    musicVolume: 0.45,
    muted: false,
    unlockedAchievements: [],
    dailyDate: today,
    dailyMissions: buildDailyMissions(today),
    dailyChallengeBest: 0,
    dailyChallengeCompletedDate: null,
  };
}

function normalizeSave(raw: Partial<CritterSaveData> | null | undefined): CritterSaveData {
  const def = createDefaultSave();
  if (!raw || typeof raw !== 'object') return def;

  const today = getTodayDateString();
  const isSameDay =
    raw.dailyDate === today && Array.isArray(raw.dailyMissions) && raw.dailyMissions.length === 3;

  const unlockedChars = Array.isArray(raw.unlockedCharacters)
    ? Array.from(new Set<CharacterId>(['dino', 'bunny', ...raw.unlockedCharacters]))
    : def.unlockedCharacters;

  const selectedChar: CharacterId =
    raw.selectedCharacter && unlockedChars.includes(raw.selectedCharacter)
      ? raw.selectedCharacter
      : 'dino';

  const highScores: Partial<Record<GameId, number>> = {};
  if (raw.highScores && typeof raw.highScores === 'object') {
    for (const [k, v] of Object.entries(raw.highScores)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        highScores[k as GameId] = Math.floor(v);
      }
    }
  }

  const bestStars: Partial<Record<GameId, number>> = {};
  if (raw.bestStars && typeof raw.bestStars === 'object') {
    for (const [k, v] of Object.entries(raw.bestStars)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        bestStars[k as GameId] = Math.min(3, Math.floor(v));
      }
    }
  }

  const unlockedAcc = Array.isArray(raw.unlockedAccessories)
    ? Array.from(new Set<AccessoryId>(raw.unlockedAccessories))
    : [];

  const equipped = raw.equippedAccessories ?? def.equippedAccessories;

  return {
    coins:
      typeof raw.coins === 'number' && Number.isFinite(raw.coins) && raw.coins >= 0
        ? Math.floor(raw.coins)
        : def.coins,
    highScores,
    bestStars,
    unlockedCharacters: unlockedChars,
    selectedCharacter: selectedChar,
    unlockedAccessories: unlockedAcc,
    equippedAccessories: {
      hat: equipped.hat ?? 'none',
      scarf: equipped.scarf ?? 'none',
      helmet: equipped.helmet ?? 'none',
    },
    sfxVolume:
      typeof raw.sfxVolume === 'number' && Number.isFinite(raw.sfxVolume)
        ? Math.max(0, Math.min(1, raw.sfxVolume))
        : def.sfxVolume,
    musicVolume:
      typeof raw.musicVolume === 'number' && Number.isFinite(raw.musicVolume)
        ? Math.max(0, Math.min(1, raw.musicVolume))
        : def.musicVolume,
    muted: Boolean(raw.muted),
    unlockedAchievements: Array.isArray(raw.unlockedAchievements) ? raw.unlockedAchievements : [],
    dailyDate: today,
    dailyMissions: isSameDay ? raw.dailyMissions! : buildDailyMissions(today),
    dailyChallengeBest:
      typeof raw.dailyChallengeBest === 'number' && Number.isFinite(raw.dailyChallengeBest)
        ? raw.dailyChallengeBest
        : 0,
    dailyChallengeCompletedDate:
      typeof raw.dailyChallengeCompletedDate === 'string' ? raw.dailyChallengeCompletedDate : null,
  };
}

export function loadSaveData(): CritterSaveData {
  if (typeof window === 'undefined') return createDefaultSave();
  try {
    const text = window.localStorage.getItem(STORAGE_KEY);
    if (!text) return createDefaultSave();
    return normalizeSave(JSON.parse(text));
  } catch {
    return createDefaultSave();
  }
}

export function saveSaveData(data: CritterSaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function updateAudioSettings(partial: {
  sfxVolume?: number;
  musicVolume?: number;
  muted?: boolean;
}): CritterSaveData {
  const save = loadSaveData();
  if (partial.sfxVolume !== undefined) save.sfxVolume = partial.sfxVolume;
  if (partial.musicVolume !== undefined) save.musicVolume = partial.musicVolume;
  if (partial.muted !== undefined) save.muted = partial.muted;
  saveSaveData(save);
  return save;
}

export function selectCharacter(id: CharacterId): CritterSaveData {
  const save = loadSaveData();
  if (save.unlockedCharacters.includes(id)) {
    save.selectedCharacter = id;
    saveSaveData(save);
  }
  return save;
}

export function unlockCharacter(
  id: CharacterId,
  cost: number,
): { ok: boolean; save: CritterSaveData } {
  const save = loadSaveData();
  if (save.unlockedCharacters.includes(id)) {
    save.selectedCharacter = id;
    saveSaveData(save);
    return { ok: true, save };
  }
  if (save.coins < cost) return { ok: false, save };
  save.coins -= cost;
  save.unlockedCharacters.push(id);
  save.selectedCharacter = id;
  saveSaveData(save);
  return { ok: true, save };
}

export function unlockAndEquipAccessory(
  id: AccessoryId,
  slot: AccessorySlot,
  cost: number,
): { ok: boolean; save: CritterSaveData } {
  const save = loadSaveData();
  if (id === 'none' || save.unlockedAccessories.includes(id)) {
    save.equippedAccessories[slot] = save.equippedAccessories[slot] === id ? 'none' : id;
    saveSaveData(save);
    return { ok: true, save };
  }
  if (save.coins < cost) return { ok: false, save };
  save.coins -= cost;
  save.unlockedAccessories.push(id);
  save.equippedAccessories[slot] = id;
  if (!save.unlockedAchievements.includes('fashion-critter')) {
    save.unlockedAchievements.push('fashion-critter');
    save.coins += 35;
  }
  saveSaveData(save);
  return { ok: true, save };
}

export function claimMissionReward(missionId: string): {
  claimed: boolean;
  save: CritterSaveData;
} {
  const save = loadSaveData();
  const mission = save.dailyMissions.find((m) => m.id === missionId);
  if (!mission || mission.claimed || mission.progress < mission.target) {
    return { claimed: false, save };
  }
  mission.claimed = true;
  save.coins += mission.rewardCoins;
  saveSaveData(save);
  return { claimed: true, save };
}

export interface NextUnlockTarget {
  kind: 'Critter' | 'Outfit';
  name: string;
  cost: number;
  currentCoins: number;
  percent: number;
}

export function getNextUnlockTarget(save: CritterSaveData): NextUnlockTarget | null {
  const lockedChar = CRITTER_CAST.filter((c) => !save.unlockedCharacters.includes(c.id)).sort(
    (a, b) => a.cost - b.cost,
  )[0];
  const lockedAcc = ACCESSORY_CATALOG.filter((a) => !save.unlockedAccessories.includes(a.id)).sort(
    (a, b) => a.cost - b.cost,
  )[0];

  const pick =
    lockedChar && lockedAcc
      ? lockedChar.cost <= lockedAcc.cost
        ? { kind: 'Critter' as const, name: lockedChar.name, cost: lockedChar.cost }
        : { kind: 'Outfit' as const, name: lockedAcc.name, cost: lockedAcc.cost }
      : lockedChar
        ? { kind: 'Critter' as const, name: lockedChar.name, cost: lockedChar.cost }
        : lockedAcc
          ? { kind: 'Outfit' as const, name: lockedAcc.name, cost: lockedAcc.cost }
          : null;

  if (!pick) return null;
  return {
    ...pick,
    currentCoins: save.coins,
    percent: Math.min(100, Math.round((save.coins / Math.max(1, pick.cost)) * 100)),
  };
}

export function recordRunResult(params: {
  gameId: GameId;
  score: number;
  coinsEarned: number;
  starsEarned: number;
  nearMissCount?: number;
  isDailyChallenge?: boolean;
  dailyTargetScore?: number;
}): {
  save: CritterSaveData;
  isNewBest: boolean;
  newlyUnlockedAchievements: AchievementDef[];
  dailyChallengeWonNow: boolean;
} {
  const save = loadSaveData();
  const prevBest = save.highScores[params.gameId] ?? 0;
  const isNewBest = params.score > prevBest;
  if (isNewBest) {
    save.highScores[params.gameId] = Math.floor(params.score);
  }
  const prevStars = save.bestStars[params.gameId] ?? 0;
  save.bestStars[params.gameId] = Math.max(prevStars, Math.min(3, params.starsEarned));

  save.coins += Math.max(0, Math.floor(params.coinsEarned));

  for (const m of save.dailyMissions) {
    if (m.metric === 'runs') m.progress = Math.min(m.target, m.progress + 1);
    else if (m.metric === 'coins')
      m.progress = Math.min(m.target, m.progress + Math.max(0, Math.floor(params.coinsEarned)));
    else if (m.metric === 'score') m.progress = Math.max(m.progress, Math.floor(params.score));
  }

  let dailyChallengeWonNow = false;
  if (params.isDailyChallenge) {
    save.dailyChallengeBest = Math.max(save.dailyChallengeBest, Math.floor(params.score));
    const target = params.dailyTargetScore ?? 450;
    if (
      params.score >= target &&
      save.dailyChallengeCompletedDate !== save.dailyDate
    ) {
      save.dailyChallengeCompletedDate = save.dailyDate;
      save.coins += 60;
      dailyChallengeWonNow = true;
    }
  }

  const newlyUnlockedAchievements: AchievementDef[] = [];
  const grantAch = (id: string) => {
    if (save.unlockedAchievements.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    save.unlockedAchievements.push(id);
    save.coins += def.rewardCoins;
    newlyUnlockedAchievements.push(def);
  };

  if (params.gameId === 'animal-dash') grantAch('first-dash');
  if (save.coins >= 250) grantAch('coin-stash');
  if ((params.nearMissCount ?? 0) >= 3) grantAch('near-miss-pro');
  if (params.starsEarned >= 3) grantAch('three-star');
  if (dailyChallengeWonNow) grantAch('daily-champ');

  saveSaveData(save);
  return { save, isNewBest, newlyUnlockedAchievements, dailyChallengeWonNow };
}
