import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Eye,
  PawPrint,
  Play,
  RotateCcw,
  Shirt,
  Sparkles,
  Star,
} from 'lucide-react';
import { CritterLockerModal } from '../../shared/components/CritterLockerModal';
import { CritterSprite } from '../../shared/components/CritterSprite';
import { GameShell } from '../../shared/components/GameShell';
import { getCritterProfile } from '../../shared/critters/catalog';
import { getGameMeta } from '../../shared/gameRegistry';
import { sound } from '../../shared/sound';
import {
  createSeededRng,
  getDateSeed,
  getNextUnlockTarget,
  getTodayDateString,
  loadSaveData,
  recordRunResult,
} from '../../shared/storage';
import type { AchievementDef, CritterSaveData, GameState } from '../../shared/types';
import { CritterTileArt } from '../merge-critters/CritterTileArt';
import {
  getBoardSizeForLevel,
  getMismatchDelayMs,
  ZOO_BOARD_CONFIGS,
  ZOO_SPECIES,
  type ZooBoardSize,
  type ZooCard,
} from './types';

interface MemoryZooGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const DAILY_TARGET_SCORE = 550;

function shuffleArray<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildDeck(size: ZooBoardSize, rng: () => number): ZooCard[] {
  const cfg = ZOO_BOARD_CONFIGS[size];
  const picked = shuffleArray(ZOO_SPECIES, rng).slice(0, cfg.pairs);
  const raw: ZooCard[] = [];
  let uid = 1;
  for (const sp of picked) {
    for (let copy = 0; copy < 2; copy++) {
      raw.push({
        uid: uid++,
        speciesId: sp.id,
        name: sp.name,
        tierArt: sp.tierArt,
        tint: sp.tint,
        matched: false,
      });
    }
  }
  return shuffleArray(raw, rng);
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const MemoryZooGame: React.FC<MemoryZooGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('memory-zoo');

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [zooLevel, setZooLevel] = useState<number>(1);
  const [boardSize, setBoardSize] = useState<ZooBoardSize>('4x3');
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [cards, setCards] = useState<ZooCard[]>(() => buildDeck('4x3', Math.random));
  const [flippedUids, setFlippedUids] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const [pairsFound, setPairsFound] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [peeksLeft, setPeeksLeft] = useState(1);
  const [isPeeking, setIsPeeking] = useState(false);
  const [matchBanner, setMatchBanner] = useState<string | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState<AchievementDef[]>([]);
  const [dailyWonNow, setDailyWonNow] = useState(false);
  const [showLocker, setShowLocker] = useState(false);

  const activeSize: ZooBoardSize = dailyMode ? '4x4' : boardSize;
  const config = ZOO_BOARD_CONFIGS[activeSize];
  const mismatchDelayMs = dailyMode ? 650 : getMismatchDelayMs(zooLevel);

  const stateRef = useRef<GameState>('TITLE_MENU');
  const mismatchTimerRef = useRef<number | null>(null);
  const peekTimerRef = useRef<number | null>(null);
  const cardBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  const clearTimers = useCallback(() => {
    if (mismatchTimerRef.current !== null) {
      window.clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = null;
    }
    if (peekTimerRef.current !== null) {
      window.clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      sound.stopMusic();
    };
  }, [clearTimers]);

  useEffect(() => {
    if (!matchBanner) return;
    const t = window.setTimeout(() => setMatchBanner(null), 1600);
    return () => window.clearTimeout(t);
  }, [matchBanner]);

  // 1-second active clock
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const interval = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [gameState]);

  const computeStars = useCallback(
    (pts: number) => {
      const [s1, s2, s3] = gameMeta.starThresholds;
      if (pts >= s3) return 3;
      if (pts >= s2) return 2;
      if (pts >= s1) return 1;
      return 0;
    },
    [gameMeta.starThresholds],
  );

  const setupRound = useCallback(
    (useDaily: boolean, targetLevel: number, explicitSize?: ZooBoardSize) => {
      clearTimers();
      const chosenSize: ZooBoardSize = useDaily
        ? '4x4'
        : explicitSize ?? getBoardSizeForLevel(targetLevel);
      const rng = useDaily
        ? createSeededRng(getDateSeed(`memory-zoo-${getTodayDateString()}`))
        : Math.random;

      setZooLevel(useDaily ? 1 : targetLevel);
      setBoardSize(chosenSize);
      setCards(buildDeck(chosenSize, rng));
      setFlippedUids([]);
      setScore(0);
      setMoves(0);
      setPairsFound(0);
      setStreak(0);
      setBestStreak(0);
      setRunCoins(0);
      setElapsedSec(0);
      setPeeksLeft(1);
      setIsPeeking(false);
      setMatchBanner(useDaily ? 'Daily Zoo Challenge!' : `Level ${targetLevel} · Fresh Shuffle!`);
      setIsNewBest(false);
      setEarnedBadges([]);
      setDailyWonNow(false);
    },
    [clearTimers],
  );

  const finishRound = useCallback(
    (finalScore: number, finalCoins: number, finalBestStreak: number) => {
      clearTimers();
      sound.stopMusic();
      const stars = computeStars(finalScore);
      const res = recordRunResult({
        gameId: 'memory-zoo',
        score: finalScore,
        coinsEarned: finalCoins,
        starsEarned: stars,
        nearMissCount: finalBestStreak,
        isDailyChallenge: dailyMode,
        dailyTargetScore: DAILY_TARGET_SCORE,
      });
      if (res.isNewBest) sound.play('record');
      else sound.play('fanfare');
      setScore(finalScore);
      setRunCoins(finalCoins);
      setIsNewBest(res.isNewBest);
      setEarnedBadges(res.newlyUnlockedAchievements);
      setDailyWonNow(res.dailyChallengeWonNow);
      setSaveData(res.save);
      stateRef.current = 'GAME_OVER';
      setGameState('GAME_OVER');
    },
    [clearTimers, computeStars, dailyMode],
  );

  const startGame = useCallback(() => {
    sound.unlockAudio();
    setupRound(dailyMode, zooLevel, boardSize);
    sound.play('start');
    sound.startMusic('memory-zoo');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [boardSize, dailyMode, setupRound, zooLevel]);

  const restartGame = useCallback(() => {
    sound.unlockAudio();
    // Fresh start resets to Level 1 (4x3 Cozy) with a new random shuffle
    setupRound(dailyMode, 1, dailyMode ? '4x4' : '4x3');
    sound.play('start');
    sound.startMusic('memory-zoo');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [dailyMode, setupRound]);

  const startNextLevel = useCallback(() => {
    sound.unlockAudio();
    const nextLvl = zooLevel + 1;
    const nextSize = getBoardSizeForLevel(nextLvl);
    setupRound(false, nextLvl, nextSize);
    sound.play('start');
    sound.startMusic('memory-zoo');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [setupRound, zooLevel]);

  const togglePause = useCallback(() => {
    sound.unlockAudio();
    if (stateRef.current === 'PLAYING') {
      sound.play('pause');
      sound.stopMusic();
      stateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      sound.play('start');
      sound.startMusic('memory-zoo');
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  const triggerPeek = useCallback(() => {
    if (stateRef.current !== 'PLAYING' || peeksLeft <= 0 || isPeeking) return;
    sound.unlockAudio();
    if (mismatchTimerRef.current !== null) {
      window.clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = null;
    }
    setFlippedUids([]);
    setPeeksLeft(0);
    setIsPeeking(true);
    setMatchBanner('Quick Zoo Peek!');
    sound.play('powerup');
    const peekDuration = Math.max(1050, 1650 - (zooLevel - 1) * 140);
    peekTimerRef.current = window.setTimeout(() => {
      setIsPeeking(false);
      peekTimerRef.current = null;
    }, peekDuration);
  }, [isPeeking, peeksLeft, zooLevel]);

  const handleCardPress = useCallback(
    (card: ZooCard) => {
      if (stateRef.current !== 'PLAYING' || isPeeking || card.matched) return;
      sound.unlockAudio();

      let currentFlipped = flippedUids;
      if (currentFlipped.length === 2) {
        if (mismatchTimerRef.current !== null) {
          window.clearTimeout(mismatchTimerRef.current);
          mismatchTimerRef.current = null;
        }
        currentFlipped = [];
      }

      if (currentFlipped.includes(card.uid)) return;

      const nextFlipped = [...currentFlipped, card.uid];
      setFlippedUids(nextFlipped);
      sound.play('pop');

      if (nextFlipped.length < 2) return;

      const [uidA, uidB] = nextFlipped;
      const cardA = cards.find((c) => c.uid === uidA);
      const cardB = cards.find((c) => c.uid === uidB);
      if (!cardA || !cardB) return;

      const nextMoves = moves + 1;
      setMoves(nextMoves);

      if (cardA.speciesId === cardB.speciesId) {
        const nextStreak = streak + 1;
        const nextBestStreak = Math.max(bestStreak, nextStreak);
        const levelMult = 1 + (zooLevel - 1) * 0.15;
        const pairPoints = Math.round((55 + nextStreak * 25) * levelMult);
        const nextScore = score + pairPoints;
        const nextPairs = pairsFound + 1;
        const coinsGain = nextStreak >= 3 ? 2 : 1;
        const nextCoins = runCoins + coinsGain;

        const nextCards = cards.map((c) =>
          c.uid === uidA || c.uid === uidB ? { ...c, matched: true } : c,
        );

        setCards(nextCards);
        setFlippedUids([]);
        setStreak(nextStreak);
        setBestStreak(nextBestStreak);
        setScore(nextScore);
        setPairsFound(nextPairs);
        setRunCoins(nextCoins);
        setMatchBanner(
          nextStreak >= 2 ? `${cardA.name} Pair! ${nextStreak}x Streak` : `${cardA.name} Matched!`,
        );
        sound.playCombo(Math.min(8, nextStreak));

        if (nextPairs >= config.pairs) {
          const timeWindow = Math.max(config.pairs * 5, config.pairs * 8 - (zooLevel - 1) * 5);
          const speedBonus = Math.max(0, (timeWindow - elapsedSec) * 6);
          const parTarget = Math.max(config.pairs + 2, config.parMoves + 6 - Math.min(4, zooLevel - 1));
          const efficiencyBonus = Math.max(0, (parTarget - nextMoves) * 18);
          const stageClearBonus = config.clearBonus + (zooLevel - 1) * 80;
          const finalScore = nextScore + stageClearBonus + speedBonus + efficiencyBonus;
          const finalCoins = nextCoins + config.pairs + Math.min(6, zooLevel - 1);
          window.setTimeout(() => {
            finishRound(finalScore, finalCoins, nextBestStreak);
          }, 360);
        }
      } else {
        setStreak(0);
        sound.play('whoosh');
        mismatchTimerRef.current = window.setTimeout(() => {
          setFlippedUids([]);
          mismatchTimerRef.current = null;
        }, mismatchDelayMs);
      }
    },
    [
      bestStreak,
      cards,
      config.clearBonus,
      config.pairs,
      config.parMoves,
      elapsedSec,
      finishRound,
      flippedUids,
      isPeeking,
      mismatchDelayMs,
      moves,
      pairsFound,
      runCoins,
      score,
      streak,
      zooLevel,
    ],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current === 'TITLE_MENU' && e.code === 'Space') {
        e.preventDefault();
        startGame();
        return;
      }
      if (stateRef.current === 'PLAYING') {
        if (e.code === 'KeyH') {
          e.preventDefault();
          triggerPeek();
        } else if (e.code === 'KeyP' || e.code === 'Escape') {
          e.preventDefault();
          togglePause();
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          restartGame();
        }
      } else if (stateRef.current === 'PAUSED') {
        if (e.code === 'KeyP' || e.code === 'Escape') {
          e.preventDefault();
          togglePause();
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          restartGame();
        }
      } else if (stateRef.current === 'GAME_OVER') {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          if (dailyMode) restartGame();
          else startNextLevel();
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          restartGame();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dailyMode, restartGame, startGame, startNextLevel, togglePause, triggerPeek]);

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const cols = config.cols;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % cards.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + cards.length) % cards.length;
    else if (e.key === 'ArrowDown') nextIdx = (idx + cols) % cards.length;
    else if (e.key === 'ArrowUp') nextIdx = (idx - cols + cards.length) % cards.length;

    if (nextIdx >= 0) {
      e.preventDefault();
      cardBtnRefs.current[nextIdx]?.focus();
    }
  };

  const activeCritter = getCritterProfile(saveData.selectedCharacter);
  const currentStars = computeStars(score);
  const nextUnlock = getNextUnlockTarget(saveData);

  const gridColsClass =
    activeSize === '6x4'
      ? 'grid-cols-4 sm:grid-cols-6'
      : activeSize === '5x4'
        ? 'grid-cols-4 sm:grid-cols-5'
        : 'grid-cols-4';

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['memory-zoo'] ?? 0}
      coins={saveData.coins + (gameState === 'PLAYING' ? runCoins : 0)}
      combo={Math.max(1, streak)}
      starsEarned={currentStars}
      extraHud={
        <>
          <span aria-hidden="true" className="text-[#8C7A6B] hidden md:inline">·</span>
          <span className="hidden md:inline text-[#0D9488]">
            Lvl {zooLevel} · Pairs {pairsFound}/{config.pairs}
          </span>
        </>
      }
      onStart={startGame}
      onPauseToggle={togglePause}
      onRestart={restartGame}
      onHome={onHome}
    >
      {/* Prominent Scoreboard + Stage + Peek Bar */}
      <div className="mb-3 cartoon-card-soft bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 font-mono tabular-nums">
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Level</div>
            <div className="text-xl sm:text-2xl font-bold text-[#0D9488] leading-none">
              {dailyMode ? 'Daily' : `Lvl ${zooLevel}`}
            </div>
          </div>
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
            <div className="text-xl sm:text-2xl font-bold text-[#2B1E1A] leading-none">{score}</div>
          </div>
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Pairs</div>
            <div className="text-lg sm:text-xl font-bold text-[#0D9488] leading-none">
              {pairsFound}/{config.pairs}
            </div>
          </div>
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Moves</div>
            <div className="text-lg sm:text-xl font-bold text-[#2563EB] leading-none">{moves}</div>
          </div>
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Time</div>
            <div className="text-lg sm:text-xl font-bold text-[#2B1E1A] leading-none inline-flex items-center gap-1">
              <Clock className="w-4 h-4 text-[#0D9488]" />
              {formatClock(elapsedSec)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {matchBanner && (
            <span className="text-xs sm:text-sm font-bold text-[#0D9488] inline-flex items-center gap-1">
              <Sparkles className="w-4 h-4" />
              {matchBanner}
            </span>
          )}
          <button
            type="button"
            disabled={gameState !== 'PLAYING' || peeksLeft <= 0 || isPeeking}
            onClick={triggerPeek}
            className="cartoon-btn min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer bg-[#CCFBF1] hover:bg-[#99F6E4] text-[#115E59] disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Eye className="w-4 h-4" />
            <span>Peek ({peeksLeft} Left)</span>
          </button>
        </div>
      </div>

      {/* Card Grid Arena */}
      <div className="relative cartoon-card bg-[#CCFBF1] p-3.5 sm:p-5">
        <div
          className={`grid ${gridColsClass} gap-2.5 sm:gap-3.5 max-w-3xl mx-auto`}
          role="grid"
          aria-label="Memory Zoo card grid"
        >
          {cards.map((card, idx) => {
            const isFaceUp = card.matched || isPeeking || flippedUids.includes(card.uid);
            return (
              <button
                key={card.uid}
                ref={(el) => {
                  cardBtnRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => handleCardPress(card)}
                onKeyDown={(e) => handleCardKeyDown(e, idx)}
                disabled={gameState !== 'PLAYING' || card.matched}
                aria-label={
                  isFaceUp ? `Card ${idx + 1}, ${card.name}` : `Card ${idx + 1}, face down`
                }
                style={{ backgroundColor: isFaceUp ? card.tint : '#14B8A6' }}
                className={`relative rounded-2xl border-2 border-[#2B1E1A] p-2 flex flex-col items-center justify-center transition-transform duration-150 select-none cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FACC15] ${
                  activeSize === '6x4' || activeSize === '5x4'
                    ? 'min-h-[76px] sm:min-h-[92px]'
                    : 'min-h-[86px] sm:min-h-[110px]'
                } ${
                  card.matched
                    ? 'ring-2 ring-[#059669] opacity-95 cursor-default'
                    : isFaceUp
                      ? 'shadow-[0_3px_0_#2B1E1A] scale-[1.02]'
                      : 'shadow-[0_4px_0_#2B1E1A] hover:-translate-y-0.5 active:translate-y-0.5'
                }`}
              >
                {isFaceUp ? (
                  <>
                    <CritterTileArt
                      tier={card.tierArt}
                      className={
                        activeSize === '6x4' || activeSize === '5x4'
                          ? 'w-9 h-9 sm:w-11 sm:h-11'
                          : 'w-11 h-11 sm:w-14 sm:h-14'
                      }
                    />
                    <span className="text-xs font-bold text-[#2B1E1A] mt-1 leading-none truncate max-w-full">
                      {card.name}
                    </span>
                    {card.matched && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#10B981] border-2 border-[#2B1E1A] flex items-center justify-center"
                      >
                        <Check className="w-3 h-3 text-white stroke-[3]" />
                      </span>
                    )}
                  </>
                ) : (
                  <div className="w-full h-full rounded-xl border-2 border-dashed border-white/55 flex items-center justify-center py-2">
                    <PawPrint className="w-7 h-7 sm:w-9 sm:h-9 text-white/90" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* TITLE OVERLAY */}
        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 bg-[#0F172A]/35 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto rounded-[inherit]">
            <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-md w-full text-center">
              <div className="flex justify-center mb-2">
                <CritterSprite
                  characterId={saveData.selectedCharacter}
                  anim="happy"
                  size={76}
                  accessories={saveData.equippedAccessories}
                />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mb-1">
                Memory Zoo with {activeCritter.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-4">
                Start at Level 1 and unlock bigger boards and faster challenges every stage, with a fresh shuffle every round!
              </p>

              <div className="grid grid-cols-5 gap-1 p-1 bg-[#F3EFE6] rounded-xl border-2 border-[#2B1E1A] mb-4">
                {([1, 2, 3, 4] as const).map((lvl) => {
                  const sz = getBoardSizeForLevel(lvl);
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        sound.unlockAudio();
                        sound.play('pop');
                        setDailyMode(false);
                        setZooLevel(lvl);
                        setBoardSize(sz);
                        setCards(buildDeck(sz, Math.random));
                      }}
                      className={`py-2 px-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                        !dailyMode && zooLevel === lvl
                          ? 'bg-white text-[#2B1E1A] shadow-sm'
                          : 'text-[#5C4D44]'
                      }`}
                    >
                      L{lvl} {sz}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setDailyMode(true);
                  }}
                  className={`py-2 px-1 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                    dailyMode ? 'bg-[#FACC15] text-[#2B1E1A] shadow-sm' : 'text-[#5C4D44]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Daily
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={startGame}
                  className="cartoon-btn flex-1 min-h-[52px] bg-[#14B8A6] hover:bg-[#0D9488] text-white font-display text-lg font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>{dailyMode ? 'Start Daily' : `Start Level ${zooLevel}`}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setShowLocker(true);
                  }}
                  className="cartoon-btn min-h-[52px] bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] font-bold py-3 px-5 rounded-xl text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Shirt className="w-4 h-4" />
                  <span>Critter</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PAUSED OVERLAY */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 z-20 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto rounded-[inherit]">
            <div className="cartoon-card bg-[#FFFDF7] p-6 max-w-sm w-full text-center">
              <h2 className="font-display text-2xl font-bold mb-2">Zoo Nap</h2>
              <p className="text-sm text-[#5C4D44] mb-5">
                Level {zooLevel} ({config.label}) · {pairsFound} of {config.pairs} pairs matched.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#14B8A6] hover:bg-[#0D9488] text-white font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  onClick={restartGame}
                  className="cartoon-btn flex-1 min-h-[48px] bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Fresh Start</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GAME OVER / STAGE CLEARED OVERLAY */}
        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 z-20 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto rounded-[inherit]">
            <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-md w-full text-center">
              <div className="flex justify-center gap-2 mb-2">
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`w-7 h-7 ${
                      n <= currentStars
                        ? 'fill-[#FACC15] text-[#2B1E1A]'
                        : 'fill-transparent text-[#D6CFC5]'
                    }`}
                  />
                ))}
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-bold mb-1">
                {isNewBest
                  ? `Level ${zooLevel} Record!`
                  : dailyWonNow
                    ? 'Daily Zoo Cleared!'
                    : `Level ${zooLevel} Cleared!`}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                {config.label} · Moves: {moves} · Time: {formatClock(elapsedSec)} · Coins: +{runCoins}
              </p>

              <div className="grid grid-cols-3 gap-2 mb-4 p-3 rounded-2xl bg-[#F8F4EC] border-2 border-[#2B1E1A] font-mono tabular-nums">
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
                  <div className="text-lg font-bold">{score}</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Streak</div>
                  <div className="text-lg font-bold text-[#0D9488]">{bestStreak}x</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Best</div>
                  <div className="text-lg font-bold text-[#059669]">
                    {saveData.highScores['memory-zoo'] ?? score}
                  </div>
                </div>
              </div>

              {earnedBadges.length > 0 && (
                <div className="mb-3 p-2.5 rounded-xl bg-[#FFFBEB] border-2 border-[#2B1E1A] text-xs font-bold text-[#B45309]">
                  Badge Unlocked: {earnedBadges.map((b) => b.title).join(', ')}!
                </div>
              )}

              {nextUnlock && (
                <div className="mb-4 text-left p-3 rounded-xl bg-white border-2 border-[#2B1E1A]">
                  <div className="flex items-center justify-between text-xs font-bold mb-1">
                    <span>Next {nextUnlock.kind}: {nextUnlock.name}</span>
                    <span className="font-mono tabular-nums text-[#B45309]">
                      {nextUnlock.currentCoins}/{nextUnlock.cost}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#E5DDD0] overflow-hidden">
                    <div className="h-full bg-[#FACC15]" style={{ width: `${nextUnlock.percent}%` }} />
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                {!dailyMode && (
                  <button
                    type="button"
                    onClick={startNextLevel}
                    className="cartoon-btn flex-1 min-h-[50px] bg-[#14B8A6] hover:bg-[#0D9488] text-white font-display text-base font-bold py-3 px-4 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <span>Level {zooLevel + 1}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={restartGame}
                  className={`cartoon-btn min-h-[50px] font-display text-base font-bold py-3 px-4 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    dailyMode
                      ? 'flex-1 bg-[#14B8A6] hover:bg-[#0D9488] text-white'
                      : 'bg-[#FFF3D6] hover:bg-[#FDE68A] text-[#2B1E1A]'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{dailyMode ? 'Play Again' : 'New Start'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    onHome();
                  }}
                  className="cartoon-btn min-h-[50px] bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] font-bold py-3 px-4 rounded-xl text-sm cursor-pointer whitespace-nowrap"
                >
                  Home
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {showLocker && (
        <CritterLockerModal
          saveData={saveData}
          onUpdateSave={setSaveData}
          onClose={() => setShowLocker(false)}
        />
      )}
    </GameShell>
  );
};
