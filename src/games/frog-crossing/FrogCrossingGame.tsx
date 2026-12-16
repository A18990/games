import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Calendar,
  Heart,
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
  checkVehicleCollision,
  colToCenterX,
  createLane,
  findSafeLogUnderPlayer,
  isColOutOfPlayableBounds,
  stageFromRow,
  updateLaneEntities,
  xToNearestPlayableCol,
} from './engine';
import { drawFrogCrossingScene, rowToScreenCenterY } from './renderer';
import {
  FROG_CANVAS_H,
  FROG_CANVAS_W,
  PLAYABLE_MAX_COL,
  PLAYABLE_MIN_COL,
  TILE_SIZE,
  type CrossingLane,
  type FrogFloatText,
  type FrogParticle,
  type FrogPlayer,
} from './types';

interface FrogCrossingGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

type HopDir = 'up' | 'down' | 'left' | 'right';

const DAILY_TARGET_SCORE = 400;
const MAX_HEARTS = 3;
const HOP_DURATION = 0.115;

export const FrogCrossingGame: React.FC<FrogCrossingGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('frog-crossing');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [stage, setStage] = useState(1);
  const [furthestRow, setFurthestRow] = useState(0);
  const [runCoins, setRunCoins] = useState(0);

  const [isNewBest, setIsNewBest] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState<AchievementDef[]>([]);
  const [dailyWonNow, setDailyWonNow] = useState(false);
  const [showLocker, setShowLocker] = useState(false);

  const stateRef = useRef<GameState>('TITLE_MENU');
  const saveRef = useRef<CritterSaveData>(saveData);
  const dailyRef = useRef<boolean>(dailyMode);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);
  useEffect(() => {
    saveRef.current = saveData;
  }, [saveData]);
  useEffect(() => {
    dailyRef.current = dailyMode;
  }, [dailyMode]);

  const simRef = useRef<{
    lanes: CrossingLane[];
    player: FrogPlayer;
    cameraRow: number;
    maxRowReached: number;
    lastSafeRow: number;
    clearedGoals: Set<number>;
    hearts: number;
    score: number;
    coinsThisRun: number;
    stage: number;
    queuedHop: HopDir | null;
    rng: () => number;
    elapsedTime: number;
    particles: FrogParticle[];
    floatTexts: FrogFloatText[];
  }>({
    lanes: [],
    player: {
      row: 0,
      col: 6,
      worldX: colToCenterX(6),
      worldY: 0,
      hopProgress: 1,
      hopStartX: colToCenterX(6),
      hopStartRow: 0,
      hopTargetX: colToCenterX(6),
      hopTargetRow: 0,
      facing: 'up',
      invulnTimer: 0,
    },
    cameraRow: 0,
    maxRowReached: 0,
    lastSafeRow: 0,
    clearedGoals: new Set<number>(),
    hearts: MAX_HEARTS,
    score: 0,
    coinsThisRun: 0,
    stage: 1,
    queuedHop: null,
    rng: Math.random,
    elapsedTime: 0,
    particles: [],
    floatTexts: [],
  });

  const pointerDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    handledSwipe: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    handledSwipe: false,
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

  const ensureLanesUpTo = useCallback((maxRowNeeded: number) => {
    const s = simRef.current;
    while (s.lanes.length <= maxRowNeeded) {
      const nextRow = s.lanes.length;
      const prevKind = s.lanes[nextRow - 1]?.kind;
      const lane = createLane(nextRow, s.rng, prevKind);
      // Warm up entities slightly so roads/rivers aren't empty on spawn
      updateLaneEntities(lane, 1.5);
      s.lanes.push(lane);
    }
  }, []);

  const initWorld = useCallback(
    (useDaily: boolean) => {
      const s = simRef.current;
      s.rng = useDaily
        ? createSeededRng(getDateSeed(`${getTodayDateString()}-frog`))
        : Math.random;
      s.lanes = [];
      ensureLanesUpTo(26);

      const startX = colToCenterX(6);
      s.player = {
        row: 0,
        col: 6,
        worldX: startX,
        worldY: 0,
        hopProgress: 1,
        hopStartX: startX,
        hopStartRow: 0,
        hopTargetX: startX,
        hopTargetRow: 0,
        facing: 'up',
        invulnTimer: 0,
      };
      s.cameraRow = 0;
      s.maxRowReached = 0;
      s.lastSafeRow = 0;
      s.clearedGoals = new Set<number>();
      s.hearts = MAX_HEARTS;
      s.score = 0;
      s.coinsThisRun = 0;
      s.stage = 1;
      s.queuedHop = null;
      s.particles = [];
      s.floatTexts = [];

      setScore(0);
      setHearts(MAX_HEARTS);
      setStage(1);
      setFurthestRow(0);
      setRunCoins(0);
    },
    [ensureLanesUpTo],
  );

  // Initialize preview lanes on mount for lively Title backdrop
  useEffect(() => {
    initWorld(initialDailyMode);
  }, [initWorld, initialDailyMode]);

  const finishRun = useCallback(() => {
    if (stateRef.current === 'GAME_OVER') return;
    sound.stopMusic();
    sound.play('fanfare');

    const s = simRef.current;
    const finalScore = s.score;
    const coinsAwarded = Math.max(3, s.coinsThisRun + Math.floor(finalScore / 90));
    const stars = computeStars(finalScore);

    const res = recordRunResult({
      gameId: 'frog-crossing',
      score: finalScore,
      coinsEarned: coinsAwarded,
      starsEarned: stars,
      nearMissCount: s.stage >= 3 ? 3 : 0,
      isDailyChallenge: dailyRef.current,
      dailyTargetScore: DAILY_TARGET_SCORE,
    });

    setSaveData(res.save);
    setRunCoins(coinsAwarded);
    setIsNewBest(res.isNewBest);
    setEarnedBadges(res.newlyUnlockedAchievements);
    setDailyWonNow(res.dailyChallengeWonNow);
    if (res.isNewBest) sound.play('record');
    setGameState('GAME_OVER');
  }, [computeStars]);

  const startGame = useCallback(
    (forceDaily?: boolean) => {
      sound.unlockAudio();
      sound.play('start');
      sound.startMusic('frog-crossing');

      const useDaily = forceDaily ?? dailyRef.current;
      setDailyMode(useDaily);
      dailyRef.current = useDaily;

      setIsNewBest(false);
      setEarnedBadges([]);
      setDailyWonNow(false);

      initWorld(useDaily);
      setGameState('PLAYING');
      stateRef.current = 'PLAYING';
    },
    [initWorld],
  );

  const restartGame = useCallback(() => {
    startGame(dailyRef.current);
  }, [startGame]);

  const togglePause = useCallback(() => {
    if (stateRef.current === 'PLAYING') {
      sound.play('pause');
      sound.stopMusic();
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      sound.play('pop');
      sound.startMusic('frog-crossing');
      setGameState('PLAYING');
    }
  }, []);

  const addFloat = useCallback((x: number, worldRow: number, text: string, color: string) => {
    simRef.current.floatTexts.push({
      x,
      worldRow,
      vy: 0,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
    });
  }, []);

  const spawnBurst = useCallback((x: number, worldRow: number, color: string, count = 10) => {
    const s = simRef.current;
    const screenY = rowToScreenCenterY(worldRow, s.cameraRow);
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 70 + Math.random() * 110;
      s.particles.push({
        x,
        y: screenY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: 4 + Math.random() * 3.5,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }, []);

  const hurtPlayer = useCallback(
    (reasonText: string, burstColor: string) => {
      const s = simRef.current;
      if (s.player.invulnTimer > 0) return;

      spawnBurst(s.player.worldX, s.player.worldY, burstColor, 12);
      sound.play(burstColor === '#38BDF8' ? 'splat' : 'explosion');

      s.hearts -= 1;
      setHearts(s.hearts);
      s.queuedHop = null;

      if (s.hearts <= 0) {
        finishRun();
        return;
      }

      // Respawn cleanly at last safe grass/goal row!
      const safeRow = Math.max(0, s.lastSafeRow);
      const safeLane = s.lanes[safeRow];
      let safeCol = 6;
      if (safeLane && safeLane.obstacles.includes(safeCol)) {
        for (let c = 4; c <= 9; c++) {
          if (!safeLane.obstacles.includes(c)) {
            safeCol = c;
            break;
          }
        }
      }
      const rx = colToCenterX(safeCol);
      s.player = {
        row: safeRow,
        col: safeCol,
        worldX: rx,
        worldY: safeRow,
        hopProgress: 1,
        hopStartX: rx,
        hopStartRow: safeRow,
        hopTargetX: rx,
        hopTargetRow: safeRow,
        facing: 'up',
        invulnTimer: 1.5,
      };
      s.cameraRow = Math.max(0, safeRow - 1.5);
      addFloat(rx, safeRow + 0.5, reasonText, '#FB7185');
    },
    [addFloat, finishRun, spawnBurst],
  );

  const attemptHop = useCallback(
    (dir: HopDir) => {
      if (stateRef.current !== 'PLAYING') return;
      const s = simRef.current;

      if (s.player.hopProgress < 1) {
        if (s.player.hopProgress > 0.35) {
          s.queuedHop = dir;
        }
        return;
      }

      const currentCol = xToNearestPlayableCol(s.player.worldX);
      let targetRow = s.player.row;
      let targetCol = currentCol;

      if (dir === 'up') targetRow += 1;
      else if (dir === 'down') targetRow = Math.max(Math.max(0, s.maxRowReached - 4), s.player.row - 1);
      else if (dir === 'left') targetCol = Math.max(PLAYABLE_MIN_COL, currentCol - 1);
      else if (dir === 'right') targetCol = Math.min(PLAYABLE_MAX_COL, currentCol + 1);

      s.player.facing = dir;

      if (targetRow === s.player.row && targetCol === currentCol) {
        sound.play('bump');
        return;
      }

      ensureLanesUpTo(targetRow + 16);
      const targetLane = s.lanes[targetRow];
      // Prevent hopping onto grass bush/tree obstacle (if destination is grass/goal; rivers use free pixel coords!)
      if (targetLane && (targetLane.kind === 'grass' || targetLane.kind === 'goal')) {
        if (targetLane.obstacles.includes(targetCol)) {
          sound.play('bump');
          return;
        }
      }

      // Compute horizontal pixel target (when hopping vertically off a drifting river log onto grass, snap cleanly to col center; when hopping horizontally on river, step by TILE_SIZE!)
      let targetX = colToCenterX(targetCol);
      const currentLane = s.lanes[s.player.row];
      if (
        (dir === 'left' || dir === 'right') &&
        currentLane?.kind === 'river'
      ) {
        targetX = s.player.worldX + (dir === 'right' ? TILE_SIZE : -TILE_SIZE);
      }

      s.player.hopStartX = s.player.worldX;
      s.player.hopStartRow = s.player.row;
      s.player.hopTargetX = targetX;
      s.player.hopTargetRow = targetRow;
      s.player.row = targetRow;
      s.player.col = xToNearestPlayableCol(targetX);
      s.player.hopProgress = 0;
      sound.play('boing');
    },
    [ensureLanesUpTo],
  );

  // Stop music cleanly on unmount
  useEffect(() => {
    return () => sound.stopMusic();
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (stateRef.current === 'TITLE_MENU') startGame();
        else if (stateRef.current === 'GAME_OVER') restartGame();
        else if (stateRef.current === 'PLAYING') attemptHop('up');
      } else if (e.code === 'Enter' && stateRef.current === 'GAME_OVER') {
        e.preventDefault();
        restartGame();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        attemptHop('up');
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        attemptHop('down');
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        attemptHop('left');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        attemptHop('right');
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
  }, [attemptHop, restartGame, startGame, togglePause]);

  // Canvas pointer tap / swipe handler
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    sound.unlockAudio();
    if (stateRef.current !== 'PLAYING') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointerDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      handledSwipe: false,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointerDragRef.current.active || pointerDragRef.current.handledSwipe) return;
    const dx = e.clientX - pointerDragRef.current.startX;
    const dy = e.clientY - pointerDragRef.current.startY;
    if (Math.hypot(dx, dy) < 20) return;

    pointerDragRef.current.handledSwipe = true;
    pointerDragRef.current.active = false;
    if (Math.abs(dx) > Math.abs(dy)) {
      attemptHop(dx > 0 ? 'right' : 'left');
    } else {
      attemptHop(dy > 0 ? 'down' : 'up');
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointerDragRef.current.active) return;
    const wasSwipe = pointerDragRef.current.handledSwipe;
    pointerDragRef.current.active = false;
    if (wasSwipe || stateRef.current !== 'PLAYING') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) * FROG_CANVAS_W) / Math.max(1, rect.width);
    const clickY = ((e.clientY - rect.top) * FROG_CANVAS_H) / Math.max(1, rect.height);

    const s = simRef.current;
    const playerScreenY = rowToScreenCenterY(s.player.worldY, s.cameraRow);
    const dx = clickX - s.player.worldX;
    const dy = clickY - playerScreenY;

    if (Math.abs(dx) > Math.abs(dy) * 1.15 && Math.abs(dx) > 28) {
      attemptHop(dx > 0 ? 'right' : 'left');
    } else if (dy > 34) {
      attemptHop('down');
    } else {
      attemptHop('up');
    }
  };

  // Main 60FPS Simulation & Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (cancelled) return;
      rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const s = simRef.current;
      const currentState = stateRef.current;

      if (currentState !== 'PAUSED') {
        s.elapsedTime += dt;
        // Animate visible lanes in Title & Playing for lively scenery!
        const minVis = Math.max(0, Math.floor(s.cameraRow) - 2);
        const maxVis = Math.min(s.lanes.length - 1, Math.floor(s.cameraRow) + 13);
        for (let r = minVis; r <= maxVis; r++) {
          updateLaneEntities(s.lanes[r], dt);
        }
      }

      if (currentState === 'PLAYING') {
        if (s.player.invulnTimer > 0) {
          s.player.invulnTimer = Math.max(0, s.player.invulnTimer - dt);
        }

        // Advance active hop
        if (s.player.hopProgress < 1) {
          s.player.hopProgress = Math.min(1, s.player.hopProgress + dt / HOP_DURATION);
          const p = s.player.hopProgress;
          s.player.worldX = s.player.hopStartX + (s.player.hopTargetX - s.player.hopStartX) * p;
          s.player.worldY = s.player.hopStartRow + (s.player.hopTargetRow - s.player.hopStartRow) * p;

          if (p >= 1) {
            s.player.worldX = s.player.hopTargetX;
            s.player.worldY = s.player.hopTargetRow;
            s.player.col = xToNearestPlayableCol(s.player.worldX);

            const landedLane = s.lanes[s.player.row];
            if (landedLane) {
              // Track safe respawn row
              if (landedLane.kind === 'grass' || landedLane.kind === 'goal') {
                s.lastSafeRow = Math.max(s.lastSafeRow, s.player.row);
              }

              // Collect coins
              for (const cn of landedLane.coins) {
                if (!cn.collected && Math.abs(s.player.worldX - colToCenterX(cn.col)) < 32) {
                  cn.collected = true;
                  s.coinsThisRun += 2;
                  s.score += 25;
                  sound.play('coin');
                  addFloat(s.player.worldX, s.player.row + 0.4, '+25', '#FACC15');
                }
              }

              // Progress points & Stage clear
              if (s.player.row > s.maxRowReached) {
                const gained = (s.player.row - s.maxRowReached) * 10;
                s.maxRowReached = s.player.row;
                s.score += gained;
                s.stage = stageFromRow(s.maxRowReached);
                setFurthestRow(s.maxRowReached);
                setStage(s.stage);
              }

              if (landedLane.kind === 'goal' && !s.clearedGoals.has(landedLane.row)) {
                s.clearedGoals.add(landedLane.row);
                s.score += 60;
                s.coinsThisRun += 3;
                if (s.hearts < MAX_HEARTS) {
                  s.hearts += 1;
                  setHearts(s.hearts);
                }
                sound.play('powerup');
                spawnBurst(s.player.worldX, s.player.row, '#4ADE80', 14);
                addFloat(s.player.worldX, s.player.row + 0.6, 'STAGE CLEAR! +60', '#4ADE80');
              }

              setScore(s.score);
              setRunCoins(s.coinsThisRun);

              // River check immediately on landing!
              if (landedLane.kind === 'river') {
                const log = findSafeLogUnderPlayer(landedLane, s.player.worldX);
                if (!log) {
                  hurtPlayer('SPLASH!', '#38BDF8');
                }
              }
            }

            if (s.queuedHop && stateRef.current === 'PLAYING') {
              const nextDir = s.queuedHop;
              s.queuedHop = null;
              attemptHop(nextDir);
            }
          }
        } else {
          // Standing on a lane: handle log riding + traffic collision!
          const curLane = s.lanes[s.player.row];
          if (curLane) {
            if (curLane.kind === 'river') {
              const log = findSafeLogUnderPlayer(curLane, s.player.worldX);
              if (!log) {
                hurtPlayer('SPLASH!', '#38BDF8');
              } else {
                s.player.worldX += log.speed * dt;
                s.player.col = xToNearestPlayableCol(s.player.worldX);
                if (isColOutOfPlayableBounds(s.player.worldX)) {
                  hurtPlayer('WASHED AWAY!', '#38BDF8');
                }
              }
            } else if (curLane.kind === 'road' || curLane.kind === 'rail') {
              if (checkVehicleCollision(curLane, s.player.worldX)) {
                hurtPlayer('OUCH!', '#FB7185');
              }
            }
          }
        }

        // Smooth camera tracking upward
        const desiredCam = Math.max(0, s.player.worldY - 2.2);
        s.cameraRow += (desiredCam - s.cameraRow) * Math.min(1, dt * 8);

        // Update particles & float texts
        for (const pt of s.particles) {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 260 * dt;
          pt.life -= dt;
        }
        s.particles = s.particles.filter((pt) => pt.life > 0);

        for (const ft of s.floatTexts) {
          ft.life -= dt;
        }
        s.floatTexts = s.floatTexts.filter((ft) => ft.life > 0);
      }

      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(FROG_CANVAS_W * dpr);
      const targetH = Math.round(FROG_CANVAS_H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      drawFrogCrossingScene(
        ctx,
        s.lanes,
        s.player,
        s.cameraRow,
        saveRef.current.selectedCharacter,
        saveRef.current.equippedAccessories,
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
  }, [addFloat, attemptHop, hurtPlayer, spawnBurst]);

  const starsEarned = computeStars(score);
  const equippedCritter = getCritterProfile(saveData.selectedCharacter);
  const nextUnlock = getNextUnlockTarget(saveData);
  const todayStr = getTodayDateString();
  const dailyDoneToday = saveData.dailyChallengeCompletedDate === todayStr;

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['frog-crossing'] ?? 0}
      coins={saveData.coins}
      combo={stage}
      starsEarned={starsEarned}
      extraHud={
        <span className="hidden md:inline-flex items-center gap-2 text-xs font-bold">
          <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
          <span className="text-[#16A34A]">Stage {stage}</span>
          <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
          <span className="inline-flex items-center gap-0.5 text-[#E11D48]" aria-label={`${hearts} hearts left`}>
            {Array.from({ length: MAX_HEARTS }, (_, idx) => (
              <Heart
                key={idx}
                className={`w-3.5 h-3.5 ${
                  idx < hearts ? 'fill-[#E11D48] text-[#2B1E1A]' : 'fill-transparent text-[#B8A99A]'
                }`}
              />
            ))}
          </span>
        </span>
      }
      onStart={() => startGame()}
      onPauseToggle={togglePause}
      onRestart={restartGame}
      onHome={onHome}
    >
      <div className="w-full max-w-5xl mx-auto px-4 py-4 flex flex-col items-center gap-4">
        {/* Main Playfield Canvas */}
        <div className="relative w-full max-w-[840px] aspect-[840/540] rounded-2xl border-[3px] border-[#2B1E1A] shadow-[0_7px_0_#2B1E1A] overflow-hidden bg-[#DCFCE7]">
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            className="w-full h-full block touch-none select-none cursor-pointer"
          />

          {/* Live compact corner meters while playing */}
          {gameState === 'PLAYING' && (
            <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between">
              <div className="bg-[#FFFDF7]/95 border-2 border-[#2B1E1A] rounded-xl px-3 py-1.5 text-xs font-bold font-mono tabular-nums flex items-center gap-2">
                <span className="text-[#15803D]">Stage {stage}</span>
                <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
                <span>{furthestRow} hops</span>
              </div>
              <div className="bg-[#FFFDF7]/95 border-2 border-[#2B1E1A] rounded-xl px-3 py-1.5 flex items-center gap-1">
                {Array.from({ length: MAX_HEARTS }, (_, idx) => (
                  <Heart
                    key={idx}
                    className={`w-4 h-4 ${
                      idx < hearts ? 'fill-[#E11D48] text-[#2B1E1A]' : 'fill-transparent text-[#B8A99A]'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* TITLE OVERLAY */}
          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-[#2B1E1A]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-md w-full text-center space-y-4">
                <div className="flex items-center justify-center gap-3">
                  <CritterSprite
                    characterId={saveData.selectedCharacter}
                    accessories={saveData.equippedAccessories}
                    anim="jump"
                    size={74}
                  />
                  <div className="text-left">
                    <p className="text-xs font-extrabold text-[#16A34A]">Action Lane Hopper</p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                      Frog Crossing
                    </h2>
                    <p className="text-xs text-[#6E5D53] font-semibold">
                      Starring {equippedCritter.name}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[#57473E] font-semibold">
                  Hop across toy-car roads, watch for red railway signals, and ride drifting river logs to reach each Safe Pond Sanctuary!
                </p>

                <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      sound.play('pop');
                      setDailyMode(false);
                    }}
                    className={`cartoon-btn px-3 py-2.5 min-h-[44px] rounded-xl cursor-pointer whitespace-nowrap ${
                      !dailyMode
                        ? 'bg-[#16A34A] text-white'
                        : 'bg-[#F0FDF4] text-[#2B1E1A] hover:bg-[#DCFCE7]'
                    }`}
                  >
                    Pond Hopper
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.play('pop');
                      setDailyMode(true);
                    }}
                    className={`cartoon-btn px-3 py-2.5 min-h-[44px] rounded-xl flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      dailyMode
                        ? 'bg-[#D97706] text-white'
                        : 'bg-[#F0FDF4] text-[#2B1E1A] hover:bg-[#DCFCE7]'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 pointer-events-none" />
                    <span>Daily Seed</span>
                  </button>
                </div>

                {dailyMode && (
                  <p className="text-xs font-bold text-[#92400E]">
                    Daily Goal: {DAILY_TARGET_SCORE} pts · {dailyDoneToday ? 'Cleared today!' : '+60 bonus coins'}
                  </p>
                )}

                <div className="flex items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => startGame(dailyMode)}
                    className="cartoon-btn bg-[#10B981] hover:bg-[#059669] text-white px-6 py-3 min-h-[46px] rounded-xl font-display text-lg font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-5 h-5 fill-current pointer-events-none" />
                    <span>Start Game</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.play('pop');
                      setShowLocker(true);
                    }}
                    className="cartoon-btn bg-[#FFF3D6] hover:bg-[#FFE7B0] text-[#2B1E1A] px-4 py-3 min-h-[46px] rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Shirt className="w-4 h-4 pointer-events-none" />
                    <span>Critter</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PAUSE OVERLAY */}
          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 bg-[#2B1E1A]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="cartoon-card bg-[#FFFDF7] p-6 max-w-xs w-full text-center space-y-4">
                <h3 className="font-display text-2xl font-bold">Game Paused</h3>
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={togglePause}
                    className="cartoon-btn bg-[#10B981] hover:bg-[#059669] text-white px-5 py-2.5 min-h-[44px] rounded-xl font-bold cursor-pointer"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={restartGame}
                    className="cartoon-btn bg-[#FFF3D6] hover:bg-[#FFE7B0] text-[#2B1E1A] px-5 py-2.5 min-h-[44px] rounded-xl font-bold cursor-pointer"
                  >
                    Restart
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* GAME OVER OVERLAY */}
          {gameState === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-[#2B1E1A]/55 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="cartoon-card bg-[#FFFDF7] p-5 max-w-md w-full text-center space-y-3.5">
                <div className="flex items-center justify-center gap-3">
                  <CritterSprite
                    characterId={saveData.selectedCharacter}
                    accessories={saveData.equippedAccessories}
                    anim={starsEarned >= 2 ? 'win' : 'hurt'}
                    size={70}
                  />
                  <div className="text-left">
                    <p className="text-xs font-extrabold text-[#16A34A]">
                      Stage {stage} · {furthestRow} Hops
                    </p>
                    <h3 className="font-display text-2xl font-bold">
                      {isNewBest ? 'New High Score!' : 'Pond Crossing Complete'}
                    </h3>
                    <div className="flex items-center gap-1 mt-1">
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`w-5 h-5 ${
                            n <= starsEarned
                              ? 'fill-[#FACC15] text-[#2B1E1A]'
                              : 'fill-transparent text-[#B8A99A]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-[#F8F4EC] border-2 border-[#2B1E1A] rounded-xl p-2.5 text-sm font-mono tabular-nums">
                  <div>
                    <div className="text-[11px] font-sans font-bold text-[#6E5D53]">Score</div>
                    <div className="font-bold text-base">{score}</div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans font-bold text-[#6E5D53]">Best</div>
                    <div className="font-bold text-base text-[#059669]">
                      {saveData.highScores['frog-crossing'] ?? score}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans font-bold text-[#6E5D53]">Coins</div>
                    <div className="font-bold text-base text-[#D97706]">+{runCoins}</div>
                  </div>
                </div>

                {(dailyWonNow || earnedBadges.length > 0) && (
                  <div className="bg-[#ECFDF5] border-2 border-[#10B981] rounded-xl px-3 py-2 text-xs font-bold text-[#065F46]">
                    {dailyWonNow && <div>Daily Challenge Complete! +60 Coins</div>}
                    {earnedBadges.map((b) => (
                      <div key={b.id}>Badge Unlocked: {b.title} (+{b.rewardCoins} coins)</div>
                    ))}
                  </div>
                )}

                {nextUnlock && (
                  <div className="text-xs font-bold text-[#57473E]">
                    Next {nextUnlock.kind}: {nextUnlock.name} ({nextUnlock.currentCoins}/{nextUnlock.cost} coins)
                  </div>
                )}

                <div className="flex items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={restartGame}
                    className="cartoon-btn bg-[#10B981] hover:bg-[#059669] text-white px-5 py-2.5 min-h-[46px] rounded-xl font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4 pointer-events-none" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={onHome}
                    className="cartoon-btn bg-[#FFF3D6] hover:bg-[#FFE7B0] text-[#2B1E1A] px-4 py-2.5 min-h-[46px] rounded-xl font-bold cursor-pointer whitespace-nowrap"
                  >
                    Arcade Home
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Dedicated On-Screen Hop Pad + Concise Legend */}
        <div className="w-full max-w-[840px] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => attemptHop('left')}
              aria-label="Hop Left"
              className="cartoon-btn bg-white hover:bg-[#DCFCE7] text-[#2B1E1A] px-4 py-2.5 min-h-[48px] min-w-[56px] rounded-xl font-bold flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5 pointer-events-none" />
            </button>
            <button
              type="button"
              onClick={() => attemptHop('down')}
              aria-label="Hop Back"
              className="cartoon-btn bg-white hover:bg-[#DCFCE7] text-[#2B1E1A] px-4 py-2.5 min-h-[48px] min-w-[56px] rounded-xl font-bold flex items-center justify-center cursor-pointer"
            >
              <ArrowDown className="w-5 h-5 pointer-events-none" />
            </button>
            <button
              type="button"
              onClick={() => attemptHop('up')}
              className="cartoon-btn bg-[#16A34A] hover:bg-[#15803D] text-white px-5 py-2.5 min-h-[48px] rounded-xl font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowUp className="w-5 h-5 pointer-events-none" />
              <span>Hop Forward</span>
            </button>
            <button
              type="button"
              onClick={() => attemptHop('right')}
              aria-label="Hop Right"
              className="cartoon-btn bg-white hover:bg-[#DCFCE7] text-[#2B1E1A] px-4 py-2.5 min-h-[48px] min-w-[56px] rounded-xl font-bold flex items-center justify-center cursor-pointer"
            >
              <ArrowRight className="w-5 h-5 pointer-events-none" />
            </button>
          </div>

          <p className="text-xs font-bold text-[#6E5D53] text-center sm:text-right">
            Arrows / WASD / Space · Tap or Swipe Board · Reach Stage Goals Every 16 Rows
          </p>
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
