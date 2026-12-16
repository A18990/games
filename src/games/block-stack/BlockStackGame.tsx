import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Calendar,
  ChevronsDown,
  Clock,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Shirt,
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
import type { AchievementDef, CritterAnimState, CritterSaveData, GameState } from '../../shared/types';
import {
  canPlacePiece,
  createEmptyStackBoard,
  createSevenBag,
  getGhostPieceY,
  getGravityInterval,
  lockPieceAndClearLines,
  tryMovePiece,
  tryRotatePiece,
  type BoardGrid,
} from './engine';
import { BOARD_W, BOARD_X, BOARD_Y, CELL_SIZE, drawBlockStackScene } from './renderer';
import {
  BLOCK_CANVAS_H,
  BLOCK_CANVAS_W,
  TETROMINO_STYLES,
  type ActivePiece,
  type BlockStackMode,
  type StackFloatText,
  type StackParticle,
  type TetrominoKind,
} from './types';

interface BlockStackGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const DAILY_TARGET_SCORE = 750;
const SPRINT_DURATION_SEC = 120;

export const BlockStackGame: React.FC<BlockStackGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('block-stack');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [stackMode, setStackMode] = useState<BlockStackMode>('endless');
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [combo, setCombo] = useState(1);
  const [runCoins, setRunCoins] = useState(0);
  const [sprintLeftSec, setSprintLeftSec] = useState(SPRINT_DURATION_SEC);
  const [isNewBest, setIsNewBest] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState<AchievementDef[]>([]);
  const [dailyWonNow, setDailyWonNow] = useState(false);
  const [showLocker, setShowLocker] = useState(false);

  const stateRef = useRef<GameState>('TITLE_MENU');
  const saveRef = useRef<CritterSaveData>(saveData);
  const modeRef = useRef<BlockStackMode>(stackMode);
  const dailyRef = useRef<boolean>(dailyMode);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);
  useEffect(() => {
    saveRef.current = saveData;
  }, [saveData]);
  useEffect(() => {
    modeRef.current = stackMode;
  }, [stackMode]);
  useEffect(() => {
    dailyRef.current = dailyMode;
  }, [dailyMode]);

  const inputRef = useRef({
    softDrop: false,
  });

  const simRef = useRef({
    board: createEmptyStackBoard() as BoardGrid,
    activePiece: null as ActivePiece | null,
    holdPiece: null as TetrominoKind | null,
    holdLocked: false,
    bag: [] as TetrominoKind[],
    nextQueue: [] as TetrominoKind[],
    score: 0,
    lines: 0,
    level: 1,
    combo: 0,
    b2bQuad: false,
    coinsThisRun: 0,
    dropTimer: 0,
    sprintClock: SPRINT_DURATION_SEC,
    critterAnim: 'idle' as CritterAnimState,
    reactTimer: 0,
    elapsedTime: 0,
    rng: Math.random,
    particles: [] as StackParticle[],
    floatTexts: [] as StackFloatText[],
  });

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

  const addFloat = useCallback((x: number, y: number, text: string, color: string) => {
    simRef.current.floatTexts.push({
      x,
      y,
      vy: -40,
      text,
      color,
      life: 1.15,
      maxLife: 1.15,
    });
  }, []);

  const spawnRowBurst = useCallback((rows: number[], color: string) => {
    const s = simRef.current;
    for (const r of rows) {
      for (let c = 0; c < 10; c++) {
        s.particles.push({
          x: BOARD_X + c * CELL_SIZE + CELL_SIZE / 2,
          y: BOARD_Y + r * CELL_SIZE + CELL_SIZE / 2,
          vx: (Math.random() - 0.5) * 200,
          vy: -60 - Math.random() * 140,
          size: 4 + Math.random() * 3,
          color,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
        });
      }
    }
  }, []);

  const pullNextFromQueue = useCallback((): TetrominoKind => {
    const s = simRef.current;
    while (s.nextQueue.length < 4) {
      if (s.bag.length === 0) s.bag = createSevenBag(s.rng);
      s.nextQueue.push(s.bag.shift()!);
    }
    const next = s.nextQueue.shift()!;
    if (s.bag.length === 0) s.bag = createSevenBag(s.rng);
    s.nextQueue.push(s.bag.shift()!);
    return next;
  }, []);

  const finishRun = useCallback(() => {
    const s = simRef.current;
    sound.stopMusic();
    const stars = computeStars(s.score);
    const res = recordRunResult({
      gameId: 'block-stack',
      score: s.score,
      coinsEarned: s.coinsThisRun,
      starsEarned: stars,
      nearMissCount: s.lines,
      isDailyChallenge: dailyRef.current,
      dailyTargetScore: DAILY_TARGET_SCORE,
    });
    if (res.isNewBest) sound.play('record');
    setScore(s.score);
    setLines(s.lines);
    setLevel(s.level);
    setRunCoins(s.coinsThisRun);
    setIsNewBest(res.isNewBest);
    setEarnedBadges(res.newlyUnlockedAchievements);
    setDailyWonNow(res.dailyChallengeWonNow);
    setSaveData(res.save);
    stateRef.current = 'GAME_OVER';
    setGameState('GAME_OVER');
  }, [computeStars]);

  const spawnNextPiece = useCallback(
    (forcedKind?: TetrominoKind): boolean => {
      const s = simRef.current;
      const kind = forcedKind ?? pullNextFromQueue();
      const piece: ActivePiece = {
        kind,
        rot: 0,
        x: 3,
        y: -1,
      };
      if (!canPlacePiece(s.board, piece)) {
        const tryZero = { ...piece, y: 0 };
        if (!canPlacePiece(s.board, tryZero)) {
          s.activePiece = null;
          return false;
        }
        s.activePiece = tryZero;
      } else {
        s.activePiece = piece;
      }
      s.dropTimer = 0;
      return true;
    },
    [pullNextFromQueue],
  );

  const lockActivePiece = useCallback(() => {
    const s = simRef.current;
    if (!s.activePiece) return;

    const { nextBoard, clearedIndices, toppedOut } = lockPieceAndClearLines(
      s.board,
      s.activePiece,
    );
    s.board = nextBoard;
    s.holdLocked = false;

    if (clearedIndices.length > 0) {
      const n = clearedIndices.length;
      s.lines += n;
      s.combo += 1;
      const basePts = n === 1 ? 100 : n === 2 ? 300 : n === 3 ? 500 : 800;
      const isQuad = n === 4;
      const b2bMult = isQuad && s.b2bQuad ? 1.5 : 1;
      s.b2bQuad = isQuad;
      const comboBonus = Math.max(0, s.combo - 1) * 50;
      const gained = Math.round(basePts * s.level * b2bMult) + comboBonus;
      s.score += gained;
      s.coinsThisRun += n === 4 ? 5 : n;
      s.level = 1 + Math.floor(s.lines / 10);
      s.critterAnim = isQuad ? 'win' : 'happy';
      s.reactTimer = 0.8;

      const labels = ['', 'Single!', 'Double!', 'Triple!', 'CRITTER QUAD!'];
      const color = isQuad ? '#FACC15' : '#38BDF8';
      spawnRowBurst(clearedIndices, color);
      addFloat(BOARD_X + BOARD_W / 2, BOARD_Y + clearedIndices[0] * CELL_SIZE, `${labels[n]} +${gained}`, color);
      if (isQuad) {
        sound.play('fanfare');
      } else {
        sound.playCombo(Math.min(7, s.combo + n - 1));
      }
    } else {
      s.combo = 0;
      sound.play('footstep');
    }

    setScore(s.score);
    setLines(s.lines);
    setLevel(s.level);
    setCombo(Math.max(1, s.combo));
    setRunCoins(s.coinsThisRun);

    if (toppedOut || !spawnNextPiece()) {
      s.critterAnim = 'hurt';
      sound.play('bump');
      finishRun();
    }
  }, [addFloat, finishRun, spawnNextPiece, spawnRowBurst]);

  const resetSimulation = useCallback(() => {
    const s = simRef.current;
    s.rng = dailyRef.current
      ? createSeededRng(getDateSeed(`block-stack-${getTodayDateString()}`))
      : Math.random;
    s.board = createEmptyStackBoard();
    s.holdPiece = null;
    s.holdLocked = false;
    s.bag = createSevenBag(s.rng);
    s.nextQueue = [];
    for (let i = 0; i < 3; i++) {
      if (s.bag.length === 0) s.bag = createSevenBag(s.rng);
      s.nextQueue.push(s.bag.shift()!);
    }
    s.score = 0;
    s.lines = 0;
    s.level = 1;
    s.combo = 0;
    s.b2bQuad = false;
    s.coinsThisRun = 0;
    s.dropTimer = 0;
    s.sprintClock = SPRINT_DURATION_SEC;
    s.critterAnim = 'idle';
    s.reactTimer = 0;
    s.elapsedTime = 0;
    s.particles = [];
    s.floatTexts = [];
    inputRef.current.softDrop = false;

    spawnNextPiece();

    setScore(0);
    setLines(0);
    setLevel(1);
    setCombo(1);
    setRunCoins(0);
    setSprintLeftSec(SPRINT_DURATION_SEC);
    setIsNewBest(false);
    setEarnedBadges([]);
    setDailyWonNow(false);
  }, [spawnNextPiece]);

  const startGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('block-stack');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const restartGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('block-stack');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const togglePause = useCallback(() => {
    sound.unlockAudio();
    if (stateRef.current === 'PLAYING') {
      sound.play('pause');
      sound.stopMusic();
      stateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      sound.play('start');
      sound.startMusic('block-stack');
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  const moveHorizontal = useCallback((dx: -1 | 1) => {
    if (stateRef.current !== 'PLAYING') return;
    const s = simRef.current;
    if (!s.activePiece) return;
    const moved = tryMovePiece(s.board, s.activePiece, dx, 0);
    if (moved) {
      s.activePiece = moved;
      sound.play('pop');
    }
  }, []);

  const rotateActive = useCallback(() => {
    if (stateRef.current !== 'PLAYING') return;
    const s = simRef.current;
    if (!s.activePiece) return;
    const rotated = tryRotatePiece(s.board, s.activePiece, 1);
    if (rotated) {
      s.activePiece = rotated;
      sound.play('whoosh');
    }
  }, []);

  const stepDown = useCallback(
    (manualPts = 0) => {
      if (stateRef.current !== 'PLAYING') return;
      const s = simRef.current;
      if (!s.activePiece) return;
      const moved = tryMovePiece(s.board, s.activePiece, 0, 1);
      if (moved) {
        s.activePiece = moved;
        s.dropTimer = 0;
        if (manualPts > 0) {
          s.score += manualPts;
          setScore(s.score);
        }
      } else {
        lockActivePiece();
      }
    },
    [lockActivePiece],
  );

  const hardDrop = useCallback(() => {
    if (stateRef.current !== 'PLAYING') return;
    const s = simRef.current;
    if (!s.activePiece) return;
    const ghostY = getGhostPieceY(s.board, s.activePiece);
    const dist = Math.max(0, ghostY - s.activePiece.y);
    s.activePiece = { ...s.activePiece, y: ghostY };
    s.score += dist * 2;
    setScore(s.score);
    sound.play('boing');
    lockActivePiece();
  }, [lockActivePiece]);

  const holdActive = useCallback(() => {
    if (stateRef.current !== 'PLAYING') return;
    const s = simRef.current;
    if (!s.activePiece || s.holdLocked) return;

    const currentKind = s.activePiece.kind;
    if (s.holdPiece === null) {
      s.holdPiece = currentKind;
      if (!spawnNextPiece()) {
        finishRun();
        return;
      }
    } else {
      const swapKind = s.holdPiece;
      s.holdPiece = currentKind;
      if (!spawnNextPiece(swapKind)) {
        finishRun();
        return;
      }
    }
    s.holdLocked = true;
    sound.play('pop');
    addFloat(81, BOARD_Y + 120, `Held ${TETROMINO_STYLES[currentKind].label.split(' ')[0]}!`, '#7C3AED');
  }, [addFloat, finishRun, spawnNextPiece]);

  useEffect(() => {
    return () => sound.stopMusic();
  }, []);

  // Keyboard Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        moveHorizontal(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        moveHorizontal(1);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyX') {
        e.preventDefault();
        rotateActive();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        inputRef.current.softDrop = true;
        stepDown(1);
      } else if (e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        holdActive();
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (stateRef.current === 'TITLE_MENU') startGame();
        else if (stateRef.current === 'GAME_OVER') restartGame();
        else if (stateRef.current === 'PLAYING') hardDrop();
      } else if (e.code === 'Enter' && stateRef.current === 'GAME_OVER') {
        e.preventDefault();
        restartGame();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (stateRef.current === 'PLAYING' || stateRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      } else if (e.code === 'KeyR' && stateRef.current !== 'TITLE_MENU') {
        e.preventDefault();
        restartGame();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        inputRef.current.softDrop = false;
      }
    };

    const onBlur = () => {
      inputRef.current.softDrop = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [hardDrop, holdActive, moveHorizontal, restartGame, rotateActive, startGame, stepDown, togglePause]);

  // Main 60FPS Puzzle Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;
    let lastTime = performance.now();
    let hudAccum = 0;

    const tick = (now: number) => {
      if (cancelled) return;
      rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const s = simRef.current;
      const currentState = stateRef.current;

      if (currentState === 'TITLE_MENU') {
        s.elapsedTime += dt;
      } else if (currentState === 'PLAYING') {
        s.elapsedTime += dt;
        if (s.reactTimer > 0) {
          s.reactTimer = Math.max(0, s.reactTimer - dt);
          if (s.reactTimer === 0) s.critterAnim = 'idle';
        }

        if (modeRef.current === 'sprint' && !dailyRef.current) {
          s.sprintClock = Math.max(0, s.sprintClock - dt);
          if (s.sprintClock <= 0) {
            sound.play('fanfare');
            finishRun();
          }
        }

        if (stateRef.current === 'PLAYING') {
          const interval = inputRef.current.softDrop
            ? Math.min(0.06, getGravityInterval(s.level) * 0.25)
            : getGravityInterval(s.level);
          s.dropTimer += dt;
          if (s.dropTimer >= interval) {
            s.dropTimer = 0;
            stepDown(inputRef.current.softDrop ? 1 : 0);
          }
        }

        for (const p of s.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 380 * dt;
          p.life -= dt;
        }
        s.particles = s.particles.filter((p) => p.life > 0);

        for (const ft of s.floatTexts) {
          ft.y += ft.vy * dt;
          ft.life -= dt;
        }
        s.floatTexts = s.floatTexts.filter((ft) => ft.life > 0);

        hudAccum += dt;
        if (hudAccum >= 0.1) {
          hudAccum = 0;
          setSprintLeftSec(Math.ceil(s.sprintClock));
        }
      }

      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(BLOCK_CANVAS_W * dpr);
      const targetH = Math.round(BLOCK_CANVAS_H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      drawBlockStackScene(
        ctx,
        s.board,
        s.activePiece,
        s.holdPiece,
        s.holdLocked,
        s.nextQueue,
        saveRef.current.selectedCharacter,
        saveRef.current.equippedAccessories,
        currentState === 'GAME_OVER' ? 'hurt' : s.critterAnim,
        s.level,
        s.lines,
        s.elapsedTime,
        s.particles,
        s.floatTexts,
      );
      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [finishRun, stepDown]);

  const activeCritter = getCritterProfile(saveData.selectedCharacter);
  const currentStars = computeStars(score);
  const nextUnlock = getNextUnlockTarget(saveData);
  const isSprint = stackMode === 'sprint' && !dailyMode;

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['block-stack'] ?? 0}
      coins={saveData.coins + (gameState === 'PLAYING' ? runCoins : 0)}
      combo={combo}
      starsEarned={currentStars}
      extraHud={
        <>
          <span aria-hidden="true" className="text-[#8C7A6B] hidden md:inline">·</span>
          <span className="hidden md:inline text-[#7C3AED]">
            Lvl {level} · {lines} Lines
          </span>
          {isSprint && (
            <>
              <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
              <span className="inline-flex items-center gap-1 text-[#0284C7] font-mono">
                <Clock className="w-3.5 h-3.5" />
                {sprintLeftSec}s
              </span>
            </>
          )}
        </>
      }
      onStart={startGame}
      onPauseToggle={togglePause}
      onRestart={restartGame}
      onHome={onHome}
    >
      {/* Prominent Scoreboard Bar */}
      <div className="mb-2.5 cartoon-card-soft bg-white px-4 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-5 font-mono tabular-nums">
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
            <div className="text-xl sm:text-2xl font-bold text-[#2B1E1A] leading-none">{score}</div>
          </div>
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Lines</div>
            <div className="text-lg sm:text-xl font-bold text-[#7C3AED] leading-none">{lines}</div>
          </div>
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Level</div>
            <div className="text-lg sm:text-xl font-bold text-[#2563EB] leading-none">{level}</div>
          </div>
          {isSprint && (
            <div>
              <div className="text-xs font-sans font-bold text-[#6E5D53]">Clock</div>
              <div className="text-lg sm:text-xl font-bold text-[#E11D48] leading-none">
                {sprintLeftSec}s
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={togglePause}
          disabled={gameState !== 'PLAYING' && gameState !== 'PAUSED'}
          className="cartoon-btn min-h-[42px] px-3.5 py-1.5 rounded-xl bg-[#EDE9FE] hover:bg-[#DDD6FE] text-[#5B21B6] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
        >
          <Pause className="w-4 h-4" />
          <span>{gameState === 'PAUSED' ? 'Resume' : 'Pause'}</span>
        </button>
      </div>

      {/* Stage */}
      <div className="relative cartoon-card overflow-hidden bg-[#EDE9FE]">
        <canvas
          ref={canvasRef}
          className="block w-full max-w-2xl aspect-[560/540] max-h-[54vh] mx-auto touch-none select-none"
          aria-label="Block Stack Puzzle canvas"
        />

        {/* TITLE OVERLAY */}
        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 bg-[#1E1B4B]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-md w-full text-center">
              <div className="flex justify-center mb-2">
                <CritterSprite
                  characterId={saveData.selectedCharacter}
                  anim="happy"
                  size={80}
                  accessories={saveData.equippedAccessories}
                />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mb-1">
                Block Stack Puzzle
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-4">
                Rotate and tuck colorful critter blocks into full rows! Use Hold, Ghost Drop, and Next-3 preview to score big Quads.
              </p>

              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F3EFE6] rounded-xl border-2 border-[#2B1E1A] mb-4">
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setDailyMode(false);
                    setStackMode('endless');
                  }}
                  className={`py-2 px-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                    !dailyMode && stackMode === 'endless'
                      ? 'bg-white text-[#2B1E1A] shadow-sm'
                      : 'text-[#5C4D44]'
                  }`}
                >
                  Endless
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setDailyMode(false);
                    setStackMode('sprint');
                  }}
                  className={`py-2 px-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                    !dailyMode && stackMode === 'sprint'
                      ? 'bg-white text-[#2B1E1A] shadow-sm'
                      : 'text-[#5C4D44]'
                  }`}
                >
                  2m Sprint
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
                  className="cartoon-btn flex-1 min-h-[52px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-display text-lg font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>{dailyMode ? 'Start Daily' : 'Start Stacking'}</span>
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
          <div className="absolute inset-0 z-20 bg-[#1E1B4B]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="cartoon-card bg-[#FFFDF7] p-6 max-w-sm w-full text-center">
              <h2 className="font-display text-2xl font-bold mb-2">Puzzle Pause</h2>
              <p className="text-sm text-[#5C4D44] mb-5">
                {activeCritter.name} is lining up the next row · Level {level}.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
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
          <div className="absolute inset-0 z-20 bg-[#1E1B4B]/45 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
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
                  ? 'New Stack Record!'
                  : dailyWonNow
                    ? 'Daily Stack Won!'
                    : isSprint && sprintLeftSec <= 0
                      ? 'Sprint Complete!'
                      : 'Board Topped Out!'}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Level {level} · {lines} Lines Cleared · Coins: +{runCoins}
              </p>

              <div className="grid grid-cols-3 gap-2 mb-4 p-3 rounded-2xl bg-[#F8F4EC] border-2 border-[#2B1E1A] font-mono tabular-nums">
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
                  <div className="text-lg font-bold">{score}</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Lines</div>
                  <div className="text-lg font-bold text-[#7C3AED]">{lines}</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Best</div>
                  <div className="text-lg font-bold text-[#059669]">
                    {saveData.highScores['block-stack'] ?? score}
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
                <button
                  type="button"
                  onClick={restartGame}
                  className="cartoon-btn flex-1 min-h-[50px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-display text-base font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setShowLocker(true);
                  }}
                  className="cartoon-btn min-h-[50px] bg-[#FFF3D6] hover:bg-[#FDE68A] text-[#2B1E1A] font-bold py-3 px-4 rounded-xl text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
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
                  className="cartoon-btn min-h-[50px] bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] font-bold py-3 px-4 rounded-xl text-sm cursor-pointer whitespace-nowrap"
                >
                  Home
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Big Thumb-Friendly Block Stack Controls */}
      <div className="mt-3 grid grid-cols-3 gap-2.5 max-w-xl mx-auto relative z-10">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            sound.unlockAudio();
            moveHorizontal(-1);
          }}
          className="cartoon-btn min-h-[54px] bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#2B1E1A] rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-1.5 select-none touch-manipulation cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Left</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            sound.unlockAudio();
            rotateActive();
          }}
          className="cartoon-btn min-h-[54px] bg-[#EDE9FE] hover:bg-[#DDD6FE] text-[#2B1E1A] rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-1.5 select-none touch-manipulation cursor-pointer whitespace-nowrap"
        >
          <RotateCw className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Rotate</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            sound.unlockAudio();
            moveHorizontal(1);
          }}
          className="cartoon-btn min-h-[54px] bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#2B1E1A] rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-1.5 select-none touch-manipulation cursor-pointer whitespace-nowrap"
        >
          <span className="pointer-events-none">Right</span>
          <ArrowRight className="w-5 h-5 pointer-events-none" />
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            sound.unlockAudio();
            holdActive();
          }}
          className="cartoon-btn min-h-[54px] bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#2B1E1A] rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-1.5 select-none touch-manipulation cursor-pointer whitespace-nowrap"
        >
          <ArrowLeftRight className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Hold</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            sound.unlockAudio();
            inputRef.current.softDrop = true;
            stepDown(1);
          }}
          onPointerUp={() => { inputRef.current.softDrop = false; }}
          onPointerCancel={() => { inputRef.current.softDrop = false; }}
          onLostPointerCapture={() => { inputRef.current.softDrop = false; }}
          className="cartoon-btn min-h-[54px] bg-[#DCFCE7] hover:bg-[#BBF7D0] text-[#2B1E1A] rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-1.5 select-none touch-none cursor-pointer whitespace-nowrap"
        >
          <ArrowDown className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Drop</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            sound.unlockAudio();
            hardDrop();
          }}
          className="cartoon-btn min-h-[54px] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-1.5 select-none touch-manipulation cursor-pointer whitespace-nowrap"
        >
          <ChevronsDown className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Slam!</span>
        </button>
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
