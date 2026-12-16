import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Coins,
  Gamepad2,
  Lock,
  Play,
  Search,
  Shirt,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameThumbnail } from '../shared/art/GameThumbnails';
import { CritterLockerModal } from '../shared/components/CritterLockerModal';
import { CritterSprite } from '../shared/components/CritterSprite';
import { CRITTER_CAST, getCritterProfile } from '../shared/critters/catalog';
import { GAME_REGISTRY } from '../shared/gameRegistry';
import { sound } from '../shared/sound';
import {
  ACHIEVEMENTS,
  claimMissionReward,
  loadSaveData,
  selectCharacter,
  unlockCharacter,
} from '../shared/storage';
import type { CritterSaveData, GameCategory, GameMeta } from '../shared/types';

interface HomePageProps {
  onPlayGame: (gameId: GameMeta['id'], dailyMode?: boolean) => void;
}

const CATEGORIES: { id: GameCategory; label: string }[] = [
  { id: 'all', label: 'All Games' },
  { id: 'action', label: 'Action' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'shooter', label: 'Shooter' },
  { id: 'puzzle', label: 'Puzzle' },
];

export const HomePage: React.FC<HomePageProps> = ({ onPlayGame }) => {
  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [muted, setMuted] = useState<boolean>(() => sound.getState().muted);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<GameCategory>('all');
  const [showLocker, setShowLocker] = useState(false);
  const [previewGame, setPreviewGame] = useState<GameMeta | null>(null);

  const activeCritter = getCritterProfile(saveData.selectedCharacter);

  const totalBestScore = useMemo(() => {
    return Object.values(saveData.highScores).reduce((sum, val) => sum + (val ?? 0), 0);
  }, [saveData.highScores]);

  const totalStars = useMemo(() => {
    return Object.values(saveData.bestStars).reduce((sum, val) => sum + (val ?? 0), 0);
  }, [saveData.bestStars]);

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GAME_REGISTRY.filter((game) => {
      if (category !== 'all' && game.category !== category) return false;
      if (!q) return true;
      return (
        game.title.toLowerCase().includes(q) ||
        game.tagline.toLowerCase().includes(q) ||
        game.category.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const handleToggleMute = () => {
    const nextMuted = sound.toggleMute();
    setMuted(nextMuted);
    setSaveData(loadSaveData());
  };

  const handleQuickCritterClick = (c: (typeof CRITTER_CAST)[number]) => {
    sound.unlockAudio();
    if (saveData.unlockedCharacters.includes(c.id)) {
      sound.play('pop');
      setSaveData(selectCharacter(c.id));
    } else if (saveData.coins >= c.cost) {
      const res = unlockCharacter(c.id, c.cost);
      if (res.ok) {
        sound.play('fanfare');
        setSaveData(res.save);
      }
    } else {
      sound.play('bump');
      setShowLocker(true);
    }
  };

  const handleClaimMission = (missionId: string) => {
    sound.unlockAudio();
    const res = claimMissionReward(missionId);
    if (res.claimed) {
      sound.play('coin');
      setSaveData(res.save);
    }
  };

  const handleCardClick = (game: GameMeta) => {
    sound.unlockAudio();
    sound.play('pop');
    if (game.available) {
      onPlayGame(game.id, false);
    } else {
      setPreviewGame(game);
    }
  };

  const dailyDoneToday = saveData.dailyChallengeCompletedDate === saveData.dailyDate;

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-[#2B1E1A] flex flex-col">
      {/* Strict 3-Zone Header: Brand — Nav Links — Single Primary CTA */}
      <header className="sticky top-0 z-30 border-b-2 border-[#2B1E1A] bg-white/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-10 h-10 rounded-xl bg-[#4ADE80] border-2 border-[#2B1E1A] flex items-center justify-center shadow-[0_2px_0_#2B1E1A]">
              <Gamepad2 className="w-5 h-5 text-[#2B1E1A]" />
            </span>
            <span className="font-display text-2xl font-bold tracking-tight">Critter Arcade</span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-bold text-[#5C4D44]" aria-label="Primary navigation">
            <a href="#games" className="hover:text-[#2B1E1A] transition-colors whitespace-nowrap">Games</a>
            <a href="#cast" className="hover:text-[#2B1E1A] transition-colors whitespace-nowrap">Critters</a>
            <a href="#missions" className="hover:text-[#2B1E1A] transition-colors whitespace-nowrap">Missions</a>
            <a href="#trophies" className="hover:text-[#2B1E1A] transition-colors whitespace-nowrap">Badges</a>
          </nav>

          <button
            type="button"
            onClick={() => {
              sound.unlockAudio();
              sound.play('pop');
              onPlayGame('noodle-snake', false);
            }}
            className="cartoon-btn bg-[#10B981] hover:bg-[#059669] text-white px-5 py-2.5 min-h-[44px] rounded-xl text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Play Latest</span>
          </button>
        </div>
      </header>

      <main id="top" className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-10 flex-1">
        {/* Hero Banner */}
        <section className="cartoon-card bg-gradient-to-br from-[#ECFDF5] via-[#FFFBEB] to-[#E0F2FE] p-6 sm:p-8 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="max-w-2xl space-y-4">
            <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight tracking-tight">
              Bright, bouncy 2D games with your favorite critters.
            </h1>
            <p className="text-sm sm:text-base text-[#4A3B34] max-w-xl">
              Jump, soar, ride hills, bounce sky-high on fluffy clouds, and battle jetpack bots to earn coins for 8 animal heroes and fun hats, scarves &amp; helmets.
            </p>

            {/* Inline status strip without static pills */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm font-bold text-[#4A3B34]">
              <span className="inline-flex items-center gap-1.5 text-[#B45309] font-mono tabular-nums">
                <Coins className="w-4 h-4 text-[#D97706]" />
                {saveData.coins} Coins
              </span>
              <span aria-hidden="true" className="text-[#B8A99A]">·</span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <Star className="w-4 h-4 fill-[#FACC15] text-[#2B1E1A]" />
                {totalStars} Stars
              </span>
              <span aria-hidden="true" className="text-[#B8A99A]">·</span>
              <span className="inline-flex items-center gap-1.5 text-[#059669] font-mono tabular-nums">
                <Trophy className="w-4 h-4" />
                {totalBestScore} Total Best
              </span>
              <span aria-hidden="true" className="text-[#B8A99A]">·</span>
              <span>Playing as {activeCritter.name}</span>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  sound.unlockAudio();
                  sound.play('pop');
                  onPlayGame('animal-dash', false);
                }}
                className="cartoon-btn min-h-[52px] bg-[#10B981] hover:bg-[#059669] text-white font-display font-bold text-lg px-6 py-3 rounded-2xl inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>Play Animal Dash</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.unlockAudio();
                  sound.play('pop');
                  setShowLocker(true);
                }}
                className="cartoon-btn min-h-[52px] bg-[#FFF3D6] hover:bg-[#FDE68A] text-[#2B1E1A] font-bold text-base px-5 py-3 rounded-2xl inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Shirt className="w-5 h-5" />
                <span>Critter Wardrobe</span>
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                className="cartoon-btn min-h-[52px] bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] font-bold text-base px-4 py-3 rounded-2xl inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {muted ? <VolumeX className="w-5 h-5 text-[#E11D48]" /> : <Volume2 className="w-5 h-5" />}
                <span>{muted ? 'Unmute' : 'Sound On'}</span>
              </button>
            </div>
          </div>

          {/* Live animated Critter Hero Showcase */}
          <div className="cartoon-card bg-white/95 p-5 flex flex-col items-center text-center min-w-[230px]">
            <CritterSprite
              characterId={saveData.selectedCharacter}
              anim="happy"
              size={128}
              accessories={saveData.equippedAccessories}
            />
            <div className="font-display text-2xl font-bold mt-1">{activeCritter.name}</div>
            <div className="text-xs font-bold text-[#6E5D53] mb-3">
              {activeCritter.species} · {activeCritter.trait}
            </div>
            <button
              type="button"
              onClick={() => {
                sound.unlockAudio();
                sound.play('pop');
                setShowLocker(true);
              }}
              className="cartoon-btn bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#2B1E1A] font-bold text-xs px-4 py-2 rounded-xl cursor-pointer whitespace-nowrap"
            >
              Swap Character &amp; Hat
            </button>
          </div>
        </section>

        {/* Games Grid Section */}
        <section id="games" className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold">Playable Arcade Games</h2>
              <p className="text-sm text-[#5C4D44]">
                6 playable games right now: Animal Dash, Wing Hop, Moto Hills, Jetpack Squad, Cloud Jumper &amp; Noodle Snake — plus more coming soon!
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#6E5D53] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search games..."
                  aria-label="Search games"
                  className="pl-9 pr-3 py-2 min-h-[44px] rounded-xl border-2 border-[#2B1E1A] bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      sound.unlockAudio();
                      sound.play('pop');
                      setCategory(cat.id);
                    }}
                    className={`px-3.5 py-2 min-h-[44px] rounded-xl border-2 border-[#2B1E1A] text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
                      category === cat.id
                        ? 'bg-[#2B1E1A] text-white'
                        : 'bg-white hover:bg-[#F3EFE6] text-[#2B1E1A]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredGames.map((game) => {
              const best = saveData.highScores[game.id] ?? 0;
              const stars = saveData.bestStars[game.id] ?? 0;

              return (
                <article
                  key={game.id}
                  className={`cartoon-card overflow-hidden flex flex-col ${
                    game.available ? 'bg-white' : 'bg-[#FAF7F0] opacity-90'
                  }`}
                >
                  <div
                    className="relative aspect-[16/10] w-full border-b-2 border-[#2B1E1A] overflow-hidden cursor-pointer"
                    onClick={() => handleCardClick(game)}
                  >
                    <GameThumbnail gameId={game.id} title={game.title} />
                    {!game.available && (
                      <div className="absolute inset-0 bg-[#2B1E1A]/25 flex items-center justify-center">
                        <span className="px-4 py-1.5 rounded-xl bg-white border-2 border-[#2B1E1A] font-display font-bold text-sm shadow-[0_3px_0_#2B1E1A]">
                          Coming Soon
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h3 className="font-display text-2xl font-bold">{game.title}</h3>
                        <span className="text-xs font-bold uppercase tracking-wide text-[#6E5D53]">
                          {game.category}
                        </span>
                      </div>
                      <p className="text-sm text-[#5C4D44] mb-3">{game.tagline}</p>

                      {game.available ? (
                        <div className="flex items-center justify-between text-xs font-bold text-[#4A3B34] font-mono tabular-nums">
                          <span>Best: {best}</span>
                          <span className="inline-flex items-center gap-0.5" aria-label={`${stars} of 3 stars`}>
                            {[1, 2, 3].map((n) => (
                              <Star
                                key={n}
                                className={`w-4 h-4 ${
                                  n <= stars
                                    ? 'fill-[#FACC15] text-[#2B1E1A]'
                                    : 'fill-transparent text-[#D6CFC5]'
                                }`}
                              />
                            ))}
                          </span>
                        </div>
                      ) : (
                        <div className="text-xs font-bold text-[#6E5D53]">{game.controlsSummary}</div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCardClick(game)}
                      className={`cartoon-btn w-full min-h-[52px] px-5 py-3 rounded-2xl font-display text-lg font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                        game.available
                          ? 'bg-[#10B981] hover:bg-[#059669] text-white'
                          : 'bg-[#F3EFE6] hover:bg-[#E7E0D3] text-[#2B1E1A]'
                      }`}
                    >
                      {game.available ? (
                        <>
                          <Play className="w-5 h-5 fill-current" />
                          <span>Play {game.title}</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" />
                          <span>Preview Stage</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Quick 8-Critter Switcher */}
        <section id="cast" className="cartoon-card bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-2xl font-bold">Quick Critter Switcher</h2>
              <p className="text-sm text-[#5C4D44]">
                Tap any unlocked friend to play as them everywhere, or unlock new critters with your arcade coins.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.unlockAudio();
                sound.play('pop');
                setShowLocker(true);
              }}
              className="cartoon-btn min-h-[46px] bg-[#FFF3D6] hover:bg-[#FDE68A] px-4 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Shirt className="w-4 h-4" />
              <span>Hats &amp; Scarves</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {CRITTER_CAST.map((c) => {
              const unlocked = saveData.unlockedCharacters.includes(c.id);
              const selected = saveData.selectedCharacter === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleQuickCritterClick(c)}
                  className={`cartoon-card-soft p-3 flex flex-col items-center text-center cursor-pointer ${
                    selected
                      ? 'bg-[#ECFDF5] ring-2 ring-[#10B981]'
                      : unlocked
                        ? 'bg-[#FFFDF7] hover:bg-[#F8F4EC]'
                        : 'bg-[#F5F2EB] opacity-85 hover:opacity-100'
                  }`}
                >
                  <CritterSprite
                    characterId={c.id}
                    anim={selected ? 'happy' : 'idle'}
                    size={62}
                    accessories={selected ? saveData.equippedAccessories : undefined}
                  />
                  <div className="font-display font-bold text-sm">{c.name}</div>
                  <div className="text-[11px] font-bold text-[#6E5D53]">
                    {selected ? (
                      <span className="text-[#059669] inline-flex items-center gap-0.5">
                        <Check className="w-3 h-3" /> Active
                      </span>
                    ) : unlocked ? (
                      c.species
                    ) : (
                      <span className="text-[#B45309] font-mono tabular-nums">{c.cost}c</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Daily Missions + Daily Challenge */}
        <section id="missions" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 cartoon-card bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-[#F59E0B]" />
              <h2 className="font-display text-2xl font-bold">Today’s Missions ({saveData.dailyDate})</h2>
            </div>
            <div className="space-y-3">
              {saveData.dailyMissions.map((m) => {
                const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                const ready = m.progress >= m.target && !m.claimed;
                return (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-2xl border-2 border-[#2B1E1A] bg-[#FFFDF7] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex items-center justify-between text-sm font-bold mb-1">
                        <span>{m.title}</span>
                        <span className="font-mono tabular-nums text-xs text-[#6E5D53]">
                          {m.progress}/{m.target}
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#E5DDD0] overflow-hidden">
                        <div className="h-full bg-[#10B981]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => handleClaimMission(m.id)}
                      className={`cartoon-btn min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold font-mono tabular-nums whitespace-nowrap ${
                        m.claimed
                          ? 'bg-[#DCFCE7] text-[#15803D] cursor-default'
                          : ready
                            ? 'bg-[#FACC15] hover:bg-[#EAB308] text-[#2B1E1A] cursor-pointer'
                            : 'bg-[#F3EFE6] text-[#8C7A6B] cursor-not-allowed'
                      }`}
                    >
                      {m.claimed ? 'Claimed' : ready ? `Claim +${m.rewardCoins}c` : `+${m.rewardCoins}c`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daily Challenge Card */}
          <div className="cartoon-card bg-gradient-to-br from-[#FEF3C7] to-[#FFEDD5] p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-[#B45309] mb-1">
                <Calendar className="w-4 h-4" />
                <span>Date-Seeded Layout</span>
              </div>
              <h2 className="font-display text-2xl font-bold mb-2">Daily Challenge</h2>
              <p className="text-sm text-[#4A3B34] mb-3">
                Everyone shares today’s exact obstacle &amp; cloud layout! Beat the goal score for +60 bonus coins.
              </p>
              <div className="text-xs font-bold text-[#5C4D44] font-mono tabular-nums">
                Daily Best: {saveData.dailyChallengeBest} · {dailyDoneToday ? 'Completed Today!' : 'Ready'}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  sound.unlockAudio();
                  sound.play('pop');
                  onPlayGame('noodle-snake', true);
                }}
                className="cartoon-btn w-full min-h-[50px] bg-[#22C55E] hover:bg-[#16A34A] text-white font-display font-bold text-base py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Daily Noodle Snake</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.unlockAudio();
                  sound.play('pop');
                  onPlayGame('cloud-jumper', true);
                }}
                className="cartoon-btn w-full min-h-[48px] bg-white hover:bg-[#FFFDF7] text-[#2B1E1A] font-bold text-sm py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Daily Cloud Jumper</span>
              </button>
            </div>
          </div>
        </section>

        {/* Achievements & Personal Bests */}
        <section id="trophies" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="cartoon-card bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Award className="w-5 h-5 text-[#6366F1]" />
              <h2 className="font-display text-2xl font-bold">Achievement Badges</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ACHIEVEMENTS.map((ach) => {
                const earned = saveData.unlockedAchievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`p-3 rounded-xl border-2 border-[#2B1E1A] ${
                      earned ? 'bg-[#EEF2FF]' : 'bg-[#FAF7F0] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="font-bold text-sm">{ach.title}</span>
                      <span className="font-mono tabular-nums text-xs font-bold text-[#B45309]">
                        {earned ? 'Earned' : `+${ach.rewardCoins}c`}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C4D44]">{ach.description}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="cartoon-card bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Trophy className="w-5 h-5 text-[#10B981]" />
              <h2 className="font-display text-2xl font-bold">Personal Best Ledger</h2>
            </div>
            <div className="space-y-2.5">
              {GAME_REGISTRY.filter((g) => g.available).map((g) => (
                <div
                  key={g.id}
                  className="p-3 rounded-xl border-2 border-[#2B1E1A] bg-[#FFFDF7] flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-sm">{g.title}</div>
                    <div className="text-xs text-[#6E5D53]">{g.controlsSummary}</div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-bold text-base text-[#059669]">
                      {saveData.highScores[g.id] ?? 0}
                    </div>
                    <div className="text-xs text-[#6E5D53]">
                      {saveData.bestStars[g.id] ?? 0}/3 Stars
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-[#2B1E1A] bg-white py-4 px-4 sm:px-6 text-center text-xs font-bold text-[#6E5D53]">
        Critter Arcade · Original 2D Canvas Games · All progress &amp; coins saved locally on your device
      </footer>

      {showLocker && (
        <CritterLockerModal
          saveData={saveData}
          onUpdateSave={setSaveData}
          onClose={() => setShowLocker(false)}
        />
      )}

      {previewGame && (
        <div
          className="fixed inset-0 z-50 bg-[#2B1E1A]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-title"
        >
          <div className="cartoon-card bg-[#FFFDF7] max-w-md w-full p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 id="preview-title" className="font-display text-2xl font-bold">
                {previewGame.title} (Coming Next)
              </h3>
              <button
                type="button"
                onClick={() => setPreviewGame(null)}
                className="p-2 rounded-xl border-2 border-[#2B1E1A] bg-white hover:bg-[#F3EFE6] cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-2xl border-2 border-[#2B1E1A] overflow-hidden aspect-[16/10] mb-4">
              <GameThumbnail gameId={previewGame.id} title={previewGame.title} />
            </div>
            <p className="text-sm text-[#4A3B34] mb-3">{previewGame.tagline}</p>
            <ul className="space-y-1 text-xs text-[#5C4D44] list-disc pl-5 mb-4">
              {previewGame.howToPlay.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setPreviewGame(null)}
              className="cartoon-btn w-full min-h-[48px] bg-[#2B1E1A] text-white font-bold rounded-xl py-2.5 cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
