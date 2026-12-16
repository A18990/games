import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Calendar,
  Flame,
  Play,
  RotateCcw,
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
import type { AchievementDef, CritterSaveData, GameState } from '../../shared/types';
import {
  cellCenter,
  drawGardenBackdrop,
  drawGardenRocks,
  drawNoodleCritter,
  drawSnakeFloatTexts,
  drawSnakeParticles,
  drawSnakeSnacks,
  SNAKE_COLS,
  SNAKE_HEIGHT,
  SNAKE_ROWS,
  SNAKE_WIDTH,
} from './renderer';
import {
  SNAKE_ENVIRONMENTS,
  SNAKE_SPEED_PRESETS,
  type GridPoint,
  type SnakeBoardMode,
  type SnakeDir,
  type SnakeEnvironment,
  type SnakeFloatText,
  type SnakeParticle,
  type SnakeSnack,
  type SnakeSpeedLevel,
} from './types';

interface NoodleSnakeGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const DAILY_TARGET_SCORE = 300;

function isOpposite(a: SnakeDir, b: SnakeDir): boolean {
  return (
    (a === 'up' && b === 'down') ||
    (a === 'down' && b === 'up') ||
    (a === 'left' && b === 'right') ||
    (a === 'right' && b === 'left')
  );
}

export const NoodleSnakeGame: React.FC<NoodleSnakeGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('noodle-snake');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [boardMode, setBoardMode] = useState<SnakeBoardMode>('meadow');
  const [environment, setEnvironment] = useState<SnakeEnvironment>('meadow');
  const [speedLevel, setSpeedLevel] = useState<SnakeSpeedLevel>(2);
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [combo, setCombo] = useState(1);
  const [noodleLength, setNoodleLength] = useState(4);
  const [isNewBest, setIsNewBest] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState<AchievementDef[]>([]);
  const [dailyWonNow, setDailyWonNow] = useState(false);
  const [showLocker, setShowLocker] = useState(false);

  const stateRef = useRef<GameState>('TITLE_MENU');
  const saveRef = useRef<CritterSaveData>(saveData);
  const modeRef = useRef<SnakeBoardMode>(boardMode);
  const envRef = useRef<SnakeEnvironment>(environment);
  const speedLevelRef = useRef<SnakeSpeedLevel>(speedLevel);
  const dailyRef = useRef<boolean>(dailyMode);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    saveRef.current = saveData;
  }, [saveData]);

  useEffect(() => {
    modeRef.current = boardMode;
  }, [boardMode]);

  useEffect(() => {
    envRef.current = environment;
  }, [environment]);

  useEffect(() => {
    speedLevelRef.current = speedLevel;
  }, [speedLevel]);

  useEffect(() => {
    dailyRef.current = dailyMode;
  }, [dailyMode]);

  const simRef = useRef({
    segments: [
      { x: 10, y: 9 },
      { x: 9, y: 9 },
      { x: 8, y: 9 },
      { x: 7, y: 9 },
    ] as GridPoint[],
    prevSegments: [
      { x: 10, y: 9 },
      { x: 9, y: 9 },
      { x: 8, y: 9 },
      { x: 7, y: 9 },
    ] as GridPoint[],
    dir: 'right' as SnakeDir,
    dirQueue: [] as SnakeDir[],
    growPending: 0,
    rocks: [] as GridPoint[],
    snacks: [{ id: 1, kind: 'apple', x: 17, y: 9, ttl: -1 }] as SnakeSnack[],
    particles: [] as SnakeParticle[],
    floatTexts: [] as SnakeFloatText[],
    stepTimer: 0,
    stepInterval: 0.145,
    slowTimer: 0,
    combo: 1,
    comboTimer: 0,
    applesEaten: 0,
    score: 0,
    coinsThisRun: 0,
    elapsedTime: 0,
    idSeq: 2,
    rng: Math.random,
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

  const spawnBurst = useCallback((x: number, y: number, color: string, count: number) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 60 + Math.random() * 120;
      s.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.4 + Math.random() * 0.25,
        maxLife: 0.65,
        size: 3.5 + Math.random() * 2.5,
        color,
      });
    }
  }, []);

  const addFloat = useCallback((x: number, y: number, text: string, color: string) => {
    simRef.current.floatTexts.push({
      x,
      y,
      vy: -38,
      text,
      color,
      life: 1.0,
      maxLife: 1.0,
    });
  }, []);

  const findFreeCell = useCallback((): GridPoint => {
    const s = simRef.current;
    const blocked = new Set<string>();
    for (const seg of s.segments) blocked.add(`${seg.x},${seg.y}`);
    for (const r of s.rocks) blocked.add(`${r.x},${r.y}`);
    for (const sn of s.snacks) blocked.add(`${sn.x},${sn.y}`);

    for (let attempt = 0; attempt < 200; attempt++) {
      const x = Math.floor(s.rng() * SNAKE_COLS);
      const y = Math.floor(s.rng() * SNAKE_ROWS);
      if (!blocked.has(`${x},${y}`)) return { x, y };
    }
    for (let y = 0; y < SNAKE_ROWS; y++) {
      for (let x = 0; x < SNAKE_COLS; x++) {
        if (!blocked.has(`${x},${y}`)) return { x, y };
      }
    }
    return { x: 0, y: 0 };
  }, []);

  const resetBoard = useCallback(() => {
    const s = simRef.current;
    s.rng = dailyRef.current
      ? createSeededRng(getDateSeed(`noodle-snake-${getTodayDateString()}`))
      : Math.random;

    const startSegs: GridPoint[] = [
      { x: 10, y: 9 },
      { x: 9, y: 9 },
      { x: 8, y: 9 },
      { x: 7, y: 9 },
    ];
    s.segments = startSegs.map((p) => ({ ...p }));
    s.prevSegments = startSegs.map((p) => ({ ...p }));
    s.dir = 'right';
    s.dirQueue = [];
    s.growPending = 0;
    s.rocks = [];
    s.snacks = [];
    s.particles = [];
    s.floatTexts = [];
    s.stepTimer = 0;
    const speedPreset =
      SNAKE_SPEED_PRESETS.find((p) => p.level === speedLevelRef.current) ?? SNAKE_SPEED_PRESETS[1];
    s.stepInterval = speedPreset.baseInterval;
    s.slowTimer = 0;
    s.combo = 1;
    s.comboTimer = 0;
    s.applesEaten = 0;
    s.score = 0;
    s.coinsThisRun = 0;
    s.elapsedTime = 0;

    if (modeRef.current === 'rocks' || dailyRef.current) {
      const rockCount = dailyRef.current ? 8 : 7;
      for (let i = 0; i < rockCount; i++) {
        const rx = 2 + Math.floor(s.rng() * (SNAKE_COLS - 4));
        const ry = 2 + Math.floor(s.rng() * (SNAKE_ROWS - 4));
        // Keep central starting lane completely safe
        if (Math.abs(ry - 9) <= 2 && rx >= 5 && rx <= 16) continue;
        s.rocks.push({ x: rx, y: ry });
      }
    }

    const firstApple = findFreeCell();
    s.snacks.push({ id: s.idSeq++, kind: 'apple', x: firstApple.x, y: firstApple.y, ttl: -1 });

    setScore(0);
    setRunCoins(0);
    setCombo(1);
    setNoodleLength(4);
    setIsNewBest(false);
    setEarnedBadges([]);
    setDailyWonNow(false);
  }, [findFreeCell]);

  const startGame = useCallback(() => {
    sound.unlockAudio();
    resetBoard();
    sound.play('start');
    sound.startMusic('noodle-snake');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetBoard]);

  const restartGame = useCallback(() => {
    sound.unlockAudio();
    resetBoard();
    sound.play('start');
    sound.startMusic('noodle-snake');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetBoard]);

  const togglePause = useCallback(() => {
    sound.unlockAudio();
    if (stateRef.current === 'PLAYING') {
      sound.play('pause');
      sound.stopMusic();
      stateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      sound.play('start');
      sound.startMusic('noodle-snake');
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  const queueDirection = useCallback((nextDir: SnakeDir) => {
    if (stateRef.current !== 'PLAYING') return;
    const s = simRef.current;
    const lastPlanned = s.dirQueue.length > 0 ? s.dirQueue[s.dirQueue.length - 1] : s.dir;
    if (nextDir === lastPlanned || isOpposite(nextDir, lastPlanned)) return;
    if (s.dirQueue.length < 2) {
      s.dirQueue.push(nextDir);
    }
  }, []);

  const lastDirTriggerRef = useRef<{ dir: SnakeDir; time: number } | null>(null);
  const handleDirButton = useCallback(
    (dir: SnakeDir) => {
      const now = performance.now();
      const prev = lastDirTriggerRef.current;
      if (prev && prev.dir === dir && now - prev.time < 100) {
        return;
      }
      lastDirTriggerRef.current = { dir, time: now };
      sound.unlockAudio();
      queueDirection(dir);
    },
    [queueDirection],
  );

  useEffect(() => {
    return () => sound.stopMusic();
  }, []);

  // Keyboard Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        queueDirection('up');
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        queueDirection('down');
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        queueDirection('left');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        queueDirection('right');
      } else if (e.code === 'Space') {
        if (stateRef.current === 'TITLE_MENU') {
          e.preventDefault();
          startGame();
        } else if (stateRef.current === 'GAME_OVER') {
          e.preventDefault();
          restartGame();
        }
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
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queueDirection, restartGame, startGame, togglePause]);

  // Swipe Controls on Canvas
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  // Main 60FPS Noodle Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;
    let lastTime = performance.now();

    const finishRun = () => {
      const s = simRef.current;
      sound.stopMusic();
      const stars = computeStars(s.score);
      const res = recordRunResult({
        gameId: 'noodle-snake',
        score: s.score,
        coinsEarned: s.coinsThisRun,
        starsEarned: stars,
        nearMissCount: s.applesEaten,
        isDailyChallenge: dailyRef.current,
        dailyTargetScore: DAILY_TARGET_SCORE,
      });
      if (res.isNewBest) sound.play('record');
      setScore(s.score);
      setIsNewBest(res.isNewBest);
      setEarnedBadges(res.newlyUnlockedAchievements);
      setDailyWonNow(res.dailyChallengeWonNow);
      setSaveData(res.save);
      stateRef.current = 'GAME_OVER';
      setGameState('GAME_OVER');
    };

    const advanceStep = () => {
      const s = simRef.current;
      if (s.dirQueue.length > 0) {
        s.dir = s.dirQueue.shift()!;
      }

      const head = s.segments[0];
      const nextHead: GridPoint = {
        x: head.x + (s.dir === 'right' ? 1 : s.dir === 'left' ? -1 : 0),
        y: head.y + (s.dir === 'down' ? 1 : s.dir === 'up' ? -1 : 0),
      };

      // Check border walls
      if (
        nextHead.x < 0 ||
        nextHead.x >= SNAKE_COLS ||
        nextHead.y < 0 ||
        nextHead.y >= SNAKE_ROWS
      ) {
        sound.play('bump');
        finishRun();
        return;
      }

      // Check garden rocks
      if (s.rocks.some((r) => r.x === nextHead.x && r.y === nextHead.y)) {
        sound.play('bump');
        finishRun();
        return;
      }

      // Check self-collision (tail tip is safe if not growing)
      const bodyEnd = s.growPending > 0 ? s.segments.length : s.segments.length - 1;
      for (let i = 0; i < bodyEnd; i++) {
        if (s.segments[i].x === nextHead.x && s.segments[i].y === nextHead.y) {
          sound.play('bump');
          finishRun();
          return;
        }
      }

      s.prevSegments = s.segments.map((p) => ({ ...p }));
      s.segments.unshift(nextHead);
      if (s.growPending > 0) {
        s.growPending -= 1;
        s.prevSegments.push({ ...s.prevSegments[s.prevSegments.length - 1] });
      } else {
        s.segments.pop();
      }
      setNoodleLength(s.segments.length);

      // Check snack pickup
      for (let i = s.snacks.length - 1; i >= 0; i--) {
        const sn = s.snacks[i];
        if (sn.x === nextHead.x && sn.y === nextHead.y) {
          s.snacks.splice(i, 1);
          const pos = cellCenter(nextHead);

          if (s.comboTimer > 0) s.combo = Math.min(5, s.combo + 1);
          else s.combo = 1;
          s.comboTimer = 4.4;

          const speedPreset =
            SNAKE_SPEED_PRESETS.find((p) => p.level === speedLevelRef.current) ??
            SNAKE_SPEED_PRESETS[1];

          if (sn.kind === 'apple') {
            s.applesEaten += 1;
            s.growPending += 1;
            const pts = Math.round(15 * s.combo * speedPreset.scoreMult);
            s.score += pts;
            if (s.applesEaten % 2 === 0) s.coinsThisRun += 1;
            sound.playCombo(s.combo);
            spawnBurst(pos.x, pos.y, '#FB7185', 7);
            addFloat(pos.x, pos.y - 14, `+${pts}`, '#FB7185');

            // Spawn replacement apple
            const nextApple = findFreeCell();
            s.snacks.push({
              id: s.idSeq++,
              kind: 'apple',
              x: nextApple.x,
              y: nextApple.y,
              ttl: -1,
            });

            // Every 4th apple, spawn a bonus Golden Mango or Chill Star
            if (s.applesEaten % 4 === 0) {
              const bonusPos = findFreeCell();
              s.snacks.push({
                id: s.idSeq++,
                kind: s.applesEaten % 8 === 0 ? 'star' : 'mango',
                x: bonusPos.x,
                y: bonusPos.y,
                ttl: 8.5,
              });
            }
          } else if (sn.kind === 'mango') {
            s.growPending += 1;
            const pts = Math.round(45 * s.combo * speedPreset.scoreMult);
            s.score += pts;
            s.coinsThisRun += 2;
            sound.play('coin');
            spawnBurst(pos.x, pos.y, '#FACC15', 10);
            addFloat(pos.x, pos.y - 16, `Golden Mango! +${pts}`, '#FACC15');
          } else {
            s.slowTimer = 5.0;
            const pts = Math.round(50 * speedPreset.scoreMult);
            s.score += pts;
            s.coinsThisRun += 2;
            sound.play('powerup');
            spawnBurst(pos.x, pos.y, '#38BDF8', 10);
            addFloat(pos.x, pos.y - 16, `Chill Breeze! +${pts}`, '#38BDF8');
          }

          s.stepInterval = Math.max(
            speedPreset.minInterval,
            speedPreset.baseInterval - s.applesEaten * 0.0016,
          );
          setScore(s.score);
          setRunCoins(s.coinsThisRun);
          setCombo(s.combo);
        }
      }
    };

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
        if (s.slowTimer > 0) s.slowTimer = Math.max(0, s.slowTimer - dt);
        if (s.comboTimer > 0) {
          s.comboTimer = Math.max(0, s.comboTimer - dt);
          if (s.comboTimer === 0 && s.combo > 1) {
            s.combo = 1;
            setCombo(1);
          }
        }

        for (let i = s.snacks.length - 1; i >= 0; i--) {
          if (s.snacks[i].ttl > 0) {
            s.snacks[i].ttl -= dt;
            if (s.snacks[i].ttl <= 0) s.snacks.splice(i, 1);
          }
        }

        const effectiveInterval = s.slowTimer > 0 ? s.stepInterval * 1.35 : s.stepInterval;
        s.stepTimer += dt;
        while (s.stepTimer >= effectiveInterval && stateRef.current === 'PLAYING') {
          s.stepTimer -= effectiveInterval;
          advanceStep();
        }

        for (const p of s.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
        }
        s.particles = s.particles.filter((p) => p.life > 0);
        for (const ft of s.floatTexts) {
          ft.y += ft.vy * dt;
          ft.life -= dt;
        }
        s.floatTexts = s.floatTexts.filter((ft) => ft.life > 0);
      }

      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(SNAKE_WIDTH * dpr);
      const targetH = Math.round(SNAKE_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const effectiveInterval = s.slowTimer > 0 ? s.stepInterval * 1.35 : s.stepInterval;
      const interp =
        currentState === 'PLAYING' ? Math.min(1, s.stepTimer / Math.max(0.01, effectiveInterval)) : 1;

      ctx.save();
      ctx.scale(dpr, dpr);
      drawGardenBackdrop(ctx, modeRef.current, envRef.current);
      drawGardenRocks(ctx, s.rocks, envRef.current);
      drawSnakeSnacks(ctx, s.snacks, s.elapsedTime);
      drawNoodleCritter(
        ctx,
        s.segments,
        s.prevSegments,
        interp,
        s.dir,
        saveRef.current.selectedCharacter,
        s.elapsedTime,
        currentState === 'GAME_OVER',
      );
      drawSnakeParticles(ctx, s.particles);
      drawSnakeFloatTexts(ctx, s.floatTexts);
      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [addFloat, computeStars, findFreeCell, spawnBurst]);

  const activeCritter = getCritterProfile(saveData.selectedCharacter);
  const currentStars = computeStars(score);
  const nextUnlock = getNextUnlockTarget(saveData);
  const activeSpeedPreset =
    SNAKE_SPEED_PRESETS.find((p) => p.level === speedLevel) ?? SNAKE_SPEED_PRESETS[1];
  const activeEnvInfo =
    SNAKE_ENVIRONMENTS.find((e) => e.id === environment) ?? SNAKE_ENVIRONMENTS[0];

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['noodle-snake'] ?? 0}
      coins={saveData.coins + (gameState === 'PLAYING' ? runCoins : 0)}
      combo={combo}
      starsEarned={currentStars}
      extraHud={
        <>
          <span aria-hidden="true" className="text-[#8C7A6B] hidden md:inline">·</span>
          <span className="hidden md:inline text-[#16A34A]">
            Len {noodleLength} · Lvl {activeSpeedPreset.level} {activeSpeedPreset.label} · {activeEnvInfo.name}
          </span>
        </>
      }
      onStart={startGame}
      onPauseToggle={togglePause}
      onRestart={restartGame}
      onHome={onHome}
    >
      {/* Always-Visible World & Speed Selection Bar */}
      <div className="mb-2.5 cartoon-card-soft bg-white p-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Snake Location">
          <span className="text-xs font-bold text-[#5C4D44] mr-1">Location:</span>
          {SNAKE_ENVIRONMENTS.map((envItem) => (
            <button
              key={envItem.id}
              type="button"
              onClick={() => {
                sound.unlockAudio();
                sound.play('pop');
                setEnvironment(envItem.id);
              }}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border-2 border-[#2B1E1A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                environment === envItem.id
                  ? 'bg-[#DCFCE7] ring-2 ring-[#16A34A] text-[#2B1E1A]'
                  : 'bg-[#F8F4EC] hover:bg-white text-[#5C4D44]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-[#2B1E1A] shrink-0"
                style={{ backgroundColor: envItem.swatch }}
              />
              <span>{envItem.name}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Snake Speed Level">
          <span className="text-xs font-bold text-[#5C4D44] mr-1">Speed:</span>
          {SNAKE_SPEED_PRESETS.map((preset) => (
            <button
              key={preset.level}
              type="button"
              onClick={() => {
                sound.unlockAudio();
                sound.play('pop');
                setSpeedLevel(preset.level);
                simRef.current.stepInterval = Math.max(
                  preset.minInterval,
                  preset.baseInterval - simRef.current.applesEaten * 0.0016,
                );
              }}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border-2 border-[#2B1E1A] text-xs font-bold cursor-pointer whitespace-nowrap ${
                speedLevel === preset.level
                  ? 'bg-[#FACC15] text-[#2B1E1A] shadow-sm'
                  : 'bg-[#F8F4EC] text-[#5C4D44] hover:bg-white'
              }`}
            >
              L{preset.level} {preset.label}
            </button>
          ))}
        </div>
      </div>

      {gameState === 'PLAYING' && combo > 1 && (
        <div className="mb-2 flex items-center gap-2 text-sm font-bold text-[#EA580C]">
          <Flame className="w-4 h-4" />
          <span>Snack Streak x{combo}! Eat fast to keep multiplier!</span>
        </div>
      )}

      <div className="relative cartoon-card overflow-hidden bg-[#DCFCE7]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            sound.unlockAudio();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore synthetic pointer events
            }
            swipeStartRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            if (!swipeStartRef.current || stateRef.current !== 'PLAYING') return;
            const dx = e.clientX - swipeStartRef.current.x;
            const dy = e.clientY - swipeStartRef.current.y;
            if (Math.hypot(dx, dy) > 26) {
              if (Math.abs(dx) > Math.abs(dy)) {
                queueDirection(dx > 0 ? 'right' : 'left');
              } else {
                queueDirection(dy > 0 ? 'down' : 'up');
              }
              swipeStartRef.current = { x: e.clientX, y: e.clientY };
            }
          }}
          onPointerUp={() => {
            swipeStartRef.current = null;
          }}
          onPointerCancel={() => {
            swipeStartRef.current = null;
          }}
          onLostPointerCapture={() => {
            swipeStartRef.current = null;
          }}
          className="block w-full max-w-3xl aspect-[760/580] max-h-[52vh] mx-auto touch-none select-none cursor-pointer"
          aria-label="Noodle Snake game canvas"
        />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 bg-[#0F172A]/35 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="cartoon-card bg-[#FFFDF7] p-4 sm:p-5 max-w-lg w-full text-center">
              <div className="flex items-center justify-center gap-3 mb-2">
                <CritterSprite
                  characterId={saveData.selectedCharacter}
                  anim="happy"
                  size={68}
                  accessories={saveData.equippedAccessories}
                />
                <div className="text-left">
                  <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
                    Noodle Snake with {activeCritter.name}
                  </h2>
                  <p className="text-xs text-[#5C4D44]">
                    Pick your world &amp; speed level, then gobble snacks!
                  </p>
                </div>
              </div>

              {/* Environment Selector */}
              <div className="mb-2.5 text-left">
                <div className="text-xs font-bold text-[#5C4D44] mb-1">Environment</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {SNAKE_ENVIRONMENTS.map((envItem) => (
                    <button
                      key={envItem.id}
                      type="button"
                      onClick={() => {
                        sound.unlockAudio();
                        sound.play('pop');
                        setEnvironment(envItem.id);
                      }}
                      className={`py-2 px-1.5 rounded-xl border-2 border-[#2B1E1A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        environment === envItem.id
                          ? 'bg-[#DCFCE7] ring-2 ring-[#16A34A]'
                          : 'bg-white hover:bg-[#F8F4EC]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-[#2B1E1A] shrink-0"
                        style={{ backgroundColor: envItem.swatch }}
                      />
                      <span>{envItem.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Speed Level Selector (1..5) */}
              <div className="mb-2.5 text-left">
                <div className="flex items-center justify-between text-xs font-bold text-[#5C4D44] mb-1">
                  <span>Speed Level</span>
                  <span className="text-[#16A34A]">
                    Level {activeSpeedPreset.level}: {activeSpeedPreset.label} ({activeSpeedPreset.scoreMult}x pts)
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {SNAKE_SPEED_PRESETS.map((preset) => (
                    <button
                      key={preset.level}
                      type="button"
                      onClick={() => {
                        sound.unlockAudio();
                        sound.play('pop');
                        setSpeedLevel(preset.level);
                      }}
                      className={`py-1.5 px-1 rounded-xl border-2 border-[#2B1E1A] text-xs font-bold cursor-pointer whitespace-nowrap ${
                        speedLevel === preset.level
                          ? 'bg-[#FACC15] text-[#2B1E1A]'
                          : 'bg-white text-[#5C4D44] hover:bg-[#F8F4EC]'
                      }`}
                    >
                      {preset.level} · {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 mb-3">
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setBoardMode('meadow');
                    setDailyMode(false);
                  }}
                  className={`py-2 rounded-xl border-2 border-[#2B1E1A] text-xs font-bold cursor-pointer whitespace-nowrap ${
                    !dailyMode && boardMode === 'meadow'
                      ? 'bg-[#BBF7D0] text-[#2B1E1A]'
                      : 'bg-white text-[#5C4D44]'
                  }`}
                >
                  Open Board
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setBoardMode('rocks');
                    setDailyMode(false);
                  }}
                  className={`py-2 rounded-xl border-2 border-[#2B1E1A] text-xs font-bold cursor-pointer whitespace-nowrap ${
                    !dailyMode && boardMode === 'rocks'
                      ? 'bg-[#BBF7D0] text-[#2B1E1A]'
                      : 'bg-white text-[#5C4D44]'
                  }`}
                >
                  With Obstacles
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setDailyMode((d) => !d);
                  }}
                  className={`py-2 rounded-xl border-2 border-[#2B1E1A] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                    dailyMode ? 'bg-[#FACC15] text-[#2B1E1A]' : 'bg-white text-[#5C4D44]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Daily</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={startGame}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#22C55E] hover:bg-[#16A34A] text-white font-display text-lg font-bold py-2.5 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Start Slither</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setShowLocker(true);
                  }}
                  className="cartoon-btn min-h-[48px] bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] font-bold py-2.5 px-5 rounded-xl text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Shirt className="w-4 h-4" />
                  <span>Critter</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 z-20 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="cartoon-card bg-[#FFFDF7] p-6 max-w-sm w-full text-center">
              <h2 className="font-display text-2xl font-bold mb-2">Noodle Nap</h2>
              <p className="text-sm text-[#5C4D44] mb-5">{activeCritter.name} curled up in the clover.</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#22C55E] text-white font-bold rounded-xl py-2.5 cursor-pointer"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={restartGame}
                  className="cartoon-btn flex-1 min-h-[48px] bg-white text-[#2B1E1A] font-bold rounded-xl py-2.5 cursor-pointer"
                >
                  Restart
                </button>
              </div>
            </div>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 z-20 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-md w-full text-center">
              <div className="flex justify-center gap-2 mb-2">
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`w-7 h-7 ${
                      n <= currentStars ? 'fill-[#FACC15] text-[#2B1E1A]' : 'fill-transparent text-[#D6CFC5]'
                    }`}
                  />
                ))}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mb-1">
                {isNewBest ? 'New Garden Record!' : dailyWonNow ? 'Daily Garden Won!' : 'Boop! Noodle Tangle!'}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Score: {score} · Noodle Length: {noodleLength} · Coins: +{runCoins}
              </p>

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
                  className="cartoon-btn flex-1 min-h-[50px] bg-[#22C55E] hover:bg-[#16A34A] text-white font-display font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLocker(true)}
                  className="cartoon-btn min-h-[50px] bg-[#FFF3D6] text-[#2B1E1A] font-bold py-3 px-4 rounded-xl text-sm cursor-pointer"
                >
                  Critter
                </button>
                <button
                  type="button"
                  onClick={onHome}
                  className="cartoon-btn min-h-[50px] bg-white text-[#2B1E1A] font-bold py-3 px-4 rounded-xl text-sm cursor-pointer"
                >
                  Home
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Big Thumb-Friendly Ergonomic D-Pad */}
      <div className="mt-3 flex flex-col items-center gap-2 relative z-10">
        <button
          type="button"
          onPointerDown={() => handleDirButton('up')}
          onClick={() => handleDirButton('up')}
          className="cartoon-btn w-36 min-h-[56px] bg-[#BBF7D0] hover:bg-[#86EFAC] text-[#2B1E1A] rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-1.5 select-none touch-manipulation cursor-pointer"
        >
          <ArrowUp className="w-6 h-6 pointer-events-none" />
          <span className="pointer-events-none">Up</span>
        </button>

        <div className="flex items-center justify-center gap-3 w-full max-w-md">
          <button
            type="button"
            onPointerDown={() => handleDirButton('left')}
            onClick={() => handleDirButton('left')}
            className="cartoon-btn flex-1 min-h-[58px] bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#2B1E1A] rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-1.5 select-none touch-manipulation cursor-pointer"
          >
            <ArrowLeft className="w-6 h-6 pointer-events-none" />
            <span className="pointer-events-none">Left</span>
          </button>

          <button
            type="button"
            onPointerDown={() => handleDirButton('down')}
            onClick={() => handleDirButton('down')}
            className="cartoon-btn flex-1 min-h-[58px] bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#2B1E1A] rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-1.5 select-none touch-manipulation cursor-pointer"
          >
            <ArrowDown className="w-6 h-6 pointer-events-none" />
            <span className="pointer-events-none">Down</span>
          </button>

          <button
            type="button"
            onPointerDown={() => handleDirButton('right')}
            onClick={() => handleDirButton('right')}
            className="cartoon-btn flex-1 min-h-[58px] bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#2B1E1A] rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-1.5 select-none touch-manipulation cursor-pointer"
          >
            <span className="pointer-events-none">Right</span>
            <ArrowRight className="w-6 h-6 pointer-events-none" />
          </button>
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
