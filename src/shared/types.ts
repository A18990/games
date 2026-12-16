export type GameId =
  | 'animal-dash'
  | 'wing-hop'
  | 'moto-hills'
  | 'jetpack-squad'
  | 'cloud-jumper'
  | 'noodle-snake'
  | 'bubble-bricks'
  | 'fruit-catch'
  | 'fruit-slice'
  | 'merge-critters'
  | 'memory-zoo'
  | 'block-stack'
  | 'jelly-match'
  | 'frog-crossing'
  | 'star-defender';

export type GameCategory = 'all' | 'action' | 'arcade' | 'puzzle' | 'shooter';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type CharacterId =
  | 'dino'
  | 'bunny'
  | 'panda'
  | 'fox'
  | 'penguin'
  | 'kitten'
  | 'owl'
  | 'frog';

export type CritterAnimState = 'idle' | 'run' | 'jump' | 'duck' | 'happy' | 'hurt' | 'win';

export type AccessorySlot = 'hat' | 'scarf' | 'helmet';

export type AccessoryId =
  | 'none'
  | 'crown'
  | 'party-hat'
  | 'wizard-hat'
  | 'flower-crown'
  | 'red-scarf'
  | 'sky-scarf'
  | 'gold-scarf'
  | 'space-helmet'
  | 'bike-helmet';

export type EquippedAccessories = Record<AccessorySlot, AccessoryId>;

export interface CritterProfile {
  id: CharacterId;
  name: string;
  species: string;
  trait: string;
  cost: number;
  bodyColor: string;
  bellyColor: string;
  accentColor: string;
  cheekColor: string;
}

export interface AccessoryDef {
  id: AccessoryId;
  name: string;
  slot: AccessorySlot;
  cost: number;
  color: string;
}

export interface DailyMission {
  id: string;
  title: string;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
  metric: 'runs' | 'coins' | 'score';
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
}

export interface CritterSaveData {
  coins: number;
  highScores: Partial<Record<GameId, number>>;
  bestStars: Partial<Record<GameId, number>>;
  unlockedCharacters: CharacterId[];
  selectedCharacter: CharacterId;
  unlockedAccessories: AccessoryId[];
  equippedAccessories: EquippedAccessories;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  unlockedAchievements: string[];
  dailyDate: string;
  dailyMissions: DailyMission[];
  dailyChallengeBest: number;
  dailyChallengeCompletedDate: string | null;
}

export interface GameMeta {
  id: GameId;
  title: string;
  category: Exclude<GameCategory, 'all'>;
  tagline: string;
  howToPlay: string[];
  accentColor: string;
  surfaceTint: string;
  available: boolean;
  controlsSummary: string;
  starThresholds: [number, number, number];
}
