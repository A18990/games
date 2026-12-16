import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Calendar,
  Play,
  RotateCcw,
  Shirt,
  Sparkles,
  Star,
  Undo2,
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
import { CritterTileArt } from './CritterTileArt';
import { canBoardMove, createInitialBoard, slideBoard, spawnRandomTile } from './engine';
import {
  CRITTER_TIERS,
  getTierMeta,
  type MergeMode,
  type MergeTile,
  type SlideDirection,
} from './types';

interface MergeCrittersGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const DAILY_TARGET_SCORE = 600;

interface UndoSnapshot {
  tiles: MergeTile[];
  score: number;
  moves: number;
  highestTier: number;
  coinsThisRun: number;
}

export const MergeCrittersGame: React.FC<MergeCrittersGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('merge-critters');

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [mergeMode, setMergeMode] = useState<MergeMode>('classic4');
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [tiles, setTiles] = useState<MergeTile[]>([]);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [highestTier, setHighestTier] = useState(1);
  const [discoveredTiers, setDiscoveredTiers] = useState<number[]>([1]);
  const [undoLeft, setUndoLeft] = useState(1);
  const [undoSnap, setUndoSnap] = useState<UndoSnapshot | null>(null);
  const [bearCelebrated, setBearCelebrated] = useState(false);
  const [showBearModal, setShowBearModal] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState<AchievementDef[]>([]);
  const [dailyWonNow, setDailyWonNow] = useState(false);
  const [showLocker, setShowLocker] = useState(false);

  const gridSize = !dailyMode && mergeMode === 'cozy5' ? 5 : 4;

  const rngRef = useRef<() => number>(Math.random);
  const nextIdRef = useRef<number>(1);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const stateRef = useRef<GameState>('TITLE_MENU');

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    if (!bannerMsg) return;
    const t = window.setTimeout(() => setBannerMsg(null), 1800);
    return () => window.clearTimeout(t);
  }, [bannerMsg]);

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

  const finishRun = useCallback(
    (finalScore: number, finalCoins: number, finalBestTier: number) => {
      sound.stopMusic();
      const stars = computeStars(finalScore);
      const res = recordRunResult({
        gameId: 'merge-critters',
        score: finalScore,
        coinsEarned: finalCoins,
        starsEarned: stars,
        nearMissCount: finalBestTier,
        isDailyChallenge: dailyMode,
        dailyTargetScore: DAILY_TARGET_SCORE,
      });
      if (res.isNewBest) sound.play('record');
      else sound.play('fanfare');
      setIsNewBest(res.isNewBest);
      setEarnedBadges(res.newlyUnlockedAchievements);
      setDailyWonNow(res.dailyChallengeWonNow);
      setSaveData(res.save);
      setShowBearModal(false);
      stateRef.current = 'GAME_OVER';
      setGameState('GAME_OVER');
    },
    [computeStars, dailyMode],
  );

  const setupNewBoard = useCallback(
    (useDaily: boolean, mode: MergeMode) => {
      const size = !useDaily && mode === 'cozy5' ? 5 : 4;
      const rng = useDaily
        ? createSeededRng(getDateSeed(`merge-critters-${getTodayDateString()}`))
        : Math.random;
      rngRef.current = rng;
      const init = createInitialBoard(size, rng);
      nextIdRef.current = init.nextId;

      const tiers = Array.from(new Set(init.tiles.map((t) => t.tier)));
      const maxTier = Math.max(1, ...tiers);

      setTiles(init.tiles);
      setScore(0);
      setMoves(0);
      setRunCoins(0);
      setHighestTier(maxTier);
      setDiscoveredTiers(tiers);
      setUndoLeft(1);
      setUndoSnap(null);
      setBearCelebrated(false);
      setShowBearModal(false);
      setBannerMsg(null);
      setIsNewBest(false);
      setEarnedBadges([]);
      setDailyWonNow(false);
    },
    [],
  );

  // Initialize title preview board once on mount
  useEffect(() => {
    setupNewBoard(initialDailyMode, 'classic4');
    return () => sound.stopMusic();
  }, [initialDailyMode, setupNewBoard]);

  const startGame = useCallback(() => {
    sound.unlockAudio();
    setupNewBoard(dailyMode, mergeMode);
    sound.play('start');
    sound.startMusic('merge-critters');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [dailyMode, mergeMode, setupNewBoard]);

  const restartGame = useCallback(() => {
    sound.unlockAudio();
    setupNewBoard(dailyMode, mergeMode);
    sound.play('start');
    sound.startMusic('merge-critters');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [dailyMode, mergeMode, setupNewBoard]);

  const togglePause = useCallback(() => {
    sound.unlockAudio();
    if (showBearModal) return;
    if (stateRef.current === 'PLAYING') {
      sound.play('pause');
      sound.stopMusic();
      stateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      sound.play('start');
      sound.startMusic('merge-critters');
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, [showBearModal]);

  const handleSlide = useCallback(
    (dir: SlideDirection) => {
      if (stateRef.current !== 'PLAYING' || showBearModal) return;
      sound.unlockAudio();

      const slid = slideBoard(tiles, gridSize, dir, nextIdRef.current);
      if (!slid.moved) {
        sound.play('whoosh');
        return;
      }

      // Save 1-per-game undo snapshot cleanly
      if (undoLeft > 0) {
        setUndoSnap({
          tiles: tiles.map((t) => ({ ...t, isNew: false, justMerged: false })),
          score,
          moves,
          highestTier,
          coinsThisRun: runCoins,
        });
      }

      const spawned = spawnRandomTile(slid.tiles, gridSize, slid.nextId, rngRef.current);
      nextIdRef.current = spawned.nextId;

      const nextScore = score + slid.pointsEarned;
      const nextMoves = moves + 1;
      const earnedCoins =
        slid.mergeCount > 0 ? Math.floor(slid.mergeCount / 2) + (slid.highestMergedTier >= 6 ? 1 : 0) : 0;
      let nextCoins = runCoins + earnedCoins;

      const newMax = Math.max(highestTier, slid.highestMergedTier);
      const evolvedNewFriend = newMax > highestTier;

      if (slid.mergeCount > 0) {
        sound.playCombo(Math.min(8, slid.highestMergedTier));
      } else {
        sound.play('pop');
      }

      if (evolvedNewFriend) {
        const evolvedMeta = getTierMeta(newMax);
        setBannerMsg(`New Friend: ${evolvedMeta.name} (${evolvedMeta.value})!`);
        setDiscoveredTiers((prev) => (prev.includes(newMax) ? prev : [...prev, newMax]));
        if (newMax >= 5) nextCoins += 2;
      }

      setTiles(spawned.tiles);
      setScore(nextScore);
      setMoves(nextMoves);
      setRunCoins(nextCoins);
      setHighestTier(newMax);

      if (newMax >= 11 && !bearCelebrated) {
        setBearCelebrated(true);
        setShowBearModal(true);
        nextCoins += 15;
        setRunCoins(nextCoins);
        sound.play('fanfare');
        return;
      }

      if (!canBoardMove(spawned.tiles, gridSize)) {
        finishRun(nextScore, nextCoins, newMax);
      }
    },
    [
      bearCelebrated,
      finishRun,
      gridSize,
      highestTier,
      moves,
      runCoins,
      score,
      showBearModal,
      tiles,
      undoLeft,
    ],
  );

  const handleUndo = useCallback(() => {
    if (stateRef.current !== 'PLAYING' || showBearModal) return;
    if (undoLeft <= 0 || !undoSnap) return;
    sound.unlockAudio();
    sound.play('whoosh');
    setTiles(undoSnap.tiles);
    setScore(undoSnap.score);
    setMoves(undoSnap.moves);
    setHighestTier(undoSnap.highestTier);
    setRunCoins(undoSnap.coinsThisRun);
    setUndoLeft(0);
    setUndoSnap(null);
    setBannerMsg('Move Undone!');
  }, [showBearModal, undoLeft, undoSnap]);

  // Keyboard Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current === 'TITLE_MENU' && e.code === 'Space') {
        e.preventDefault();
        startGame();
        return;
      }
      if (stateRef.current === 'PLAYING') {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          handleSlide('up');
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          handleSlide('down');
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          handleSlide('left');
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          handleSlide('right');
        } else if (e.code === 'KeyZ' || e.code === 'KeyU') {
          e.preventDefault();
          handleUndo();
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
      } else if (stateRef.current === 'GAME_OVER' && e.code === 'KeyR') {
        e.preventDefault();
        restartGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSlide, handleUndo, restartGame, startGame, togglePause]);

  const activeCritter = getCritterProfile(saveData.selectedCharacter);
  const highestMeta = getTierMeta(highestTier);
  const currentStars = computeStars(score);
  const nextUnlock = getNextUnlockTarget(saveData);

  const tileGapPct = gridSize === 5 ? 2.4 : 3.0;
  const tileCellPct = (100 - tileGapPct * (gridSize + 1)) / gridSize;

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['merge-critters'] ?? 0}
      coins={saveData.coins + (gameState === 'PLAYING' ? runCoins : 0)}
      starsEarned={currentStars}
      extraHud={
        <>
          <span aria-hidden="true" className="text-[#8C7A6B] hidden md:inline">·</span>
          <span className="hidden md:inline text-[#EA580C]">
            Top: {highestMeta.name} ({highestMeta.value})
          </span>
        </>
      }
      onStart={startGame}
      onPauseToggle={togglePause}
      onRestart={restartGame}
      onHome={onHome}
    >
      {/* Prominent Scoreboard + Undo Strip */}
      <div className="mb-3 cartoon-card-soft bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 font-mono tabular-nums">
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
            <div className="text-xl sm:text-2xl font-bold text-[#2B1E1A] leading-none">{score}</div>
          </div>
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Moves</div>
            <div className="text-lg sm:text-xl font-bold text-[#2563EB] leading-none">{moves}</div>
          </div>
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Highest Critter</div>
            <div className="text-sm sm:text-base font-sans font-bold text-[#EA580C] leading-tight">
              {highestMeta.name} · <span className="font-mono">{highestMeta.value}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {bannerMsg && (
            <span className="text-xs sm:text-sm font-bold text-[#16A34A] inline-flex items-center gap-1">
              <Sparkles className="w-4 h-4" />
              {bannerMsg}
            </span>
          )}
          <button
            type="button"
            disabled={gameState !== 'PLAYING' || undoLeft <= 0 || !undoSnap || showBearModal}
            onClick={handleUndo}
            className="cartoon-btn min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer bg-[#FFF3D6] hover:bg-[#FDE68A] text-[#2B1E1A] disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Undo2 className="w-4 h-4" />
            <span>Undo ({undoLeft} Left)</span>
          </button>
        </div>
      </div>

      {/* Main Two-Zone Puzzle Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] gap-4 items-start">
        {/* Left: Interactive Puzzle Board */}
        <div className="relative cartoon-card bg-[#D97706] p-3 sm:p-4 w-full max-w-[440px] mx-auto">
          <div
            onPointerDown={(e) => {
              if (stateRef.current !== 'PLAYING' || showBearModal) return;
              sound.unlockAudio();
              swipeStartRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={(e) => {
              const start = swipeStartRef.current;
              swipeStartRef.current = null;
              if (!start || stateRef.current !== 'PLAYING' || showBearModal) return;
              const dx = e.clientX - start.x;
              const dy = e.clientY - start.y;
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
              if (Math.abs(dx) > Math.abs(dy)) {
                handleSlide(dx > 0 ? 'right' : 'left');
              } else {
                handleSlide(dy > 0 ? 'down' : 'up');
              }
            }}
            onPointerCancel={() => {
              swipeStartRef.current = null;
            }}
            className="relative w-full aspect-square rounded-2xl bg-[#FDE68A] border-2 border-[#2B1E1A] touch-none select-none overflow-hidden"
            aria-label="Merge Critters puzzle grid"
          >
            {/* Empty Cell Background Slots */}
            {Array.from({ length: gridSize * gridSize }).map((_, idx) => {
              const r = Math.floor(idx / gridSize);
              const c = idx % gridSize;
              const left = tileGapPct + c * (tileCellPct + tileGapPct);
              const top = tileGapPct + r * (tileCellPct + tileGapPct);
              return (
                <div
                  key={`cell-${r}-${c}`}
                  className="absolute rounded-xl bg-[#FFFBEB]/80 border-2 border-[#D97706]/40"
                  style={{
                    left: `${left}%`,
                    top: `${top}%`,
                    width: `${tileCellPct}%`,
                    height: `${tileCellPct}%`,
                  }}
                />
              );
            })}

            {/* Active Animal Tiles */}
            {tiles.map((tile) => {
              const meta = getTierMeta(tile.tier);
              const left = tileGapPct + tile.col * (tileCellPct + tileGapPct);
              const top = tileGapPct + tile.row * (tileCellPct + tileGapPct);
              return (
                <div
                  key={tile.id}
                  style={{
                    left: `${left}%`,
                    top: `${top}%`,
                    width: `${tileCellPct}%`,
                    height: `${tileCellPct}%`,
                    backgroundColor: meta.bg,
                  }}
                  className={`absolute rounded-xl border-2 border-[#2B1E1A] shadow-[0_3px_0_#2B1E1A] flex flex-col items-center justify-center p-1 transition-all duration-150 ease-out ${
                    tile.justMerged ? 'scale-105 ring-2 ring-[#F59E0B]' : 'scale-100'
                  }`}
                >
                  <CritterTileArt
                    tier={tile.tier}
                    className={
                      gridSize === 5 ? 'w-7 h-7 sm:w-9 sm:h-9' : 'w-9 h-9 sm:w-12 sm:h-12'
                    }
                  />
                  <div
                    className="font-mono tabular-nums font-bold text-xs sm:text-sm leading-none mt-0.5"
                    style={{ color: meta.textColor }}
                  >
                    {meta.value}
                  </div>
                  <div
                    className="hidden sm:block text-[10px] font-bold leading-none mt-0.5 truncate max-w-full"
                    style={{ color: meta.textColor }}
                  >
                    {meta.name}
                  </div>
                </div>
              );
            })}
          </div>

          {/* TITLE OVERLAY */}
          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 z-20 bg-[#0F172A]/35 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto rounded-[inherit]">
              <div className="cartoon-card bg-[#FFFDF7] p-5 max-w-sm w-full text-center">
                <div className="flex justify-center mb-2">
                  <CritterSprite
                    characterId={saveData.selectedCharacter}
                    anim="happy"
                    size={74}
                    accessories={saveData.equippedAccessories}
                  />
                </div>
                <h2 className="font-display text-2xl font-bold mb-1">
                  Merge Critters
                </h2>
                <p className="text-xs sm:text-sm text-[#5C4D44] mb-3.5">
                  Slide matching animals together to evolve Chicks into Sleepy Bears! You get 1 Undo per run.
                </p>

                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F3EFE6] rounded-xl border-2 border-[#2B1E1A] mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      sound.unlockAudio();
                      sound.play('pop');
                      setDailyMode(false);
                      setMergeMode('classic4');
                    }}
                    className={`py-2 px-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                      !dailyMode && mergeMode === 'classic4'
                        ? 'bg-white text-[#2B1E1A] shadow-sm'
                        : 'text-[#5C4D44]'
                    }`}
                  >
                    4x4 Classic
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.unlockAudio();
                      sound.play('pop');
                      setDailyMode(false);
                      setMergeMode('cozy5');
                    }}
                    className={`py-2 px-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                      !dailyMode && mergeMode === 'cozy5'
                        ? 'bg-white text-[#2B1E1A] shadow-sm'
                        : 'text-[#5C4D44]'
                    }`}
                  >
                    5x5 Cozy
                  </button>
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
                    className="cartoon-btn flex-1 min-h-[50px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-display text-lg font-bold py-2.5 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <span>{dailyMode ? 'Start Daily' : 'Start Puzzle'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.unlockAudio();
                      sound.play('pop');
                      setShowLocker(true);
                    }}
                    className="cartoon-btn min-h-[50px] bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] font-bold py-2.5 px-4 rounded-xl text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Shirt className="w-4 h-4" />
                    <span>Critter</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SLEEPY BEAR 2048 MILESTONE */}
          {gameState === 'PLAYING' && showBearModal && (
            <div className="absolute inset-0 z-20 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto rounded-[inherit]">
              <div className="cartoon-card bg-[#FFFDF7] p-5 max-w-sm w-full text-center">
                <div className="flex justify-center mb-2">
                  <CritterTileArt tier={11} className="w-16 h-16" />
                </div>
                <h2 className="font-display text-2xl font-bold mb-1">
                  Sleepy Bear Evolved!
                </h2>
                <p className="text-xs sm:text-sm text-[#5C4D44] mb-4">
                  You merged all the way to 2048 and earned +15 bonus coins! Keep sliding for Cosmic Dino (4096) or finish now.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      sound.play('pop');
                      setShowBearModal(false);
                    }}
                    className="cartoon-btn flex-1 min-h-[48px] bg-[#22C55E] hover:bg-[#16A34A] text-white font-display font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Keep Playing</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => finishRun(score, runCoins, highestTier)}
                    className="cartoon-btn min-h-[48px] bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] font-bold py-2.5 px-4 rounded-xl text-sm cursor-pointer whitespace-nowrap"
                  >
                    Finish Run
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PAUSED OVERLAY */}
          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 z-20 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto rounded-[inherit]">
              <div className="cartoon-card bg-[#FFFDF7] p-6 max-w-sm w-full text-center">
                <h2 className="font-display text-2xl font-bold mb-2">Puzzle Nap</h2>
                <p className="text-sm text-[#5C4D44] mb-5">
                  {activeCritter.name} is admiring your {highestMeta.name} tile.
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={togglePause}
                    className="cartoon-btn flex-1 min-h-[48px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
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
                    <span>Restart</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* GAME OVER OVERLAY */}
          {gameState === 'GAME_OVER' && (
            <div className="absolute inset-0 z-20 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto rounded-[inherit]">
              <div className="cartoon-card bg-[#FFFDF7] p-5 max-w-sm w-full text-center">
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

                <h2 className="font-display text-2xl font-bold mb-1">
                  {isNewBest
                    ? 'New Puzzle Record!'
                    : dailyWonNow
                      ? 'Daily Puzzle Won!'
                      : 'Board Full!'}
                </h2>
                <p className="text-xs text-[#5C4D44] mb-3">
                  Best Critter: {highestMeta.name} ({highestMeta.value}) · Coins: +{runCoins}
                </p>

                <div className="grid grid-cols-3 gap-2 mb-4 p-3 rounded-2xl bg-[#F8F4EC] border-2 border-[#2B1E1A] font-mono tabular-nums">
                  <div>
                    <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
                    <div className="text-lg font-bold">{score}</div>
                  </div>
                  <div>
                    <div className="text-xs font-sans font-bold text-[#6E5D53]">Moves</div>
                    <div className="text-lg font-bold text-[#2563EB]">{moves}</div>
                  </div>
                  <div>
                    <div className="text-xs font-sans font-bold text-[#6E5D53]">Best</div>
                    <div className="text-lg font-bold text-[#059669]">
                      {saveData.highScores['merge-critters'] ?? score}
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

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={restartGame}
                    className="cartoon-btn flex-1 min-h-[48px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-display font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Retry</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.unlockAudio();
                      sound.play('pop');
                      setShowLocker(true);
                    }}
                    className="cartoon-btn min-h-[48px] bg-[#FFF3D6] hover:bg-[#FDE68A] text-[#2B1E1A] font-bold py-2.5 px-3.5 rounded-xl text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Shirt className="w-4 h-4" />
                    <span>Critter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.unlockAudio();
                      sound.play('pop');
                      onHome();
                    }}
                    className="cartoon-btn min-h-[48px] bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] font-bold py-2.5 px-3.5 rounded-xl text-sm cursor-pointer whitespace-nowrap"
                  >
                    Home
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Slide Controls + Critter Evolution Collection Book */}
        <div className="flex flex-col gap-4">
          {/* Big Thumb-Friendly Slide Controls */}
          <div className="cartoon-card-soft bg-white p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold text-[#2B1E1A]">
                Slide Tiles
              </h3>
              <span className="text-xs text-[#6E5D53]">
                Swipe board, press Arrows/WASD, or tap below
              </span>
            </div>
            <div className="max-w-[260px] mx-auto grid grid-cols-3 gap-2.5">
              <div />
              <button
                type="button"
                onClick={() => handleSlide('up')}
                aria-label="Slide Up"
                className="cartoon-btn min-h-[56px] bg-[#FEF08A] hover:bg-[#FDE047] text-[#2B1E1A] rounded-2xl flex items-center justify-center select-none touch-none cursor-pointer"
              >
                <ArrowUp className="w-6 h-6 pointer-events-none" />
              </button>
              <div />
              <button
                type="button"
                onClick={() => handleSlide('left')}
                aria-label="Slide Left"
                className="cartoon-btn min-h-[56px] bg-[#FFEDD5] hover:bg-[#FED7AA] text-[#2B1E1A] rounded-2xl flex items-center justify-center select-none touch-none cursor-pointer"
              >
                <ArrowLeft className="w-6 h-6 pointer-events-none" />
              </button>
              <button
                type="button"
                onClick={() => handleSlide('down')}
                aria-label="Slide Down"
                className="cartoon-btn min-h-[56px] bg-[#FFE4E6] hover:bg-[#FECDD3] text-[#2B1E1A] rounded-2xl flex items-center justify-center select-none touch-none cursor-pointer"
              >
                <ArrowDown className="w-6 h-6 pointer-events-none" />
              </button>
              <button
                type="button"
                onClick={() => handleSlide('right')}
                aria-label="Slide Right"
                className="cartoon-btn min-h-[56px] bg-[#DCFCE7] hover:bg-[#BBF7D0] text-[#2B1E1A] rounded-2xl flex items-center justify-center select-none touch-none cursor-pointer"
              >
                <ArrowRight className="w-6 h-6 pointer-events-none" />
              </button>
            </div>
          </div>

          {/* Evolution Collection Book */}
          <div className="cartoon-card-soft bg-white p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold text-[#2B1E1A] inline-flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[#EA580C]" />
                <span>Critter Collection Book</span>
              </h3>
              <span className="text-xs font-mono tabular-nums font-bold text-[#6E5D53]">
                {discoveredTiers.length}/{CRITTER_TIERS.length}
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {CRITTER_TIERS.map((entry) => {
                const unlocked = discoveredTiers.includes(entry.tier);
                return (
                  <div
                    key={entry.tier}
                    style={{ backgroundColor: unlocked ? entry.bg : '#F8FAFC' }}
                    className={`rounded-xl border-2 border-[#2B1E1A] p-2 flex flex-col items-center text-center transition-opacity ${
                      unlocked ? 'opacity-100' : 'opacity-50'
                    }`}
                  >
                    <div className={unlocked ? '' : 'grayscale opacity-40'}>
                      <CritterTileArt tier={entry.tier} className="w-8 h-8" />
                    </div>
                    <div className="font-mono tabular-nums text-xs font-bold mt-1 leading-none">
                      {entry.value}
                    </div>
                    <div className="text-[11px] font-bold truncate max-w-full mt-0.5">
                      {unlocked ? entry.name : '???'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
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
