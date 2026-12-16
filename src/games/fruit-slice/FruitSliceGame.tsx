import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  Flame,
  Heart,
  Play,
  RotateCcw,
  Shirt,
  Snowflake,
  Star,
  Swords,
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
import type {
  AchievementDef,
  CritterAnimState,
  CritterSaveData,
  GameState,
} from '../../shared/types';
import {
  drawBladeTrail,
  drawDojoCritter,
  drawFlyingObject,
  drawFruitHalf,
  drawJuiceDrops,
  drawJuiceSplats,
  drawSliceBackdrop,
  drawSliceFloatTexts,
} from './renderer';
import {
  type BladePoint,
  type FlyingObject,
  type FruitHalf,
  type JuiceDrop,
  type JuiceSplat,
  SLICE_FRUIT_INFO,
  SLICE_GRAVITY,
  SLICE_HEIGHT,
  SLICE_WIDTH,
  type SliceFloatText,
  type SliceItemKind,
  type SliceMode,
} from './types';

interface FruitSliceGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const DAILY_TARGET_SCORE = 600;
const FRENZY_TARGET = 12;

function segmentHitsCircle(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  radius: number,
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) {
    return Math.hypot(cx - ax, cy - ay) <= radius;
  }
  const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / lenSq));
  const px = ax + t * dx;
  const py = ay + t * dy;
  return Math.hypot(cx - px, cy - py) <= radius;
}

export const FruitSliceGame: React.FC<FruitSliceGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('fruit-slice');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [sliceMode, setSliceMode] = useState<SliceMode>('classic');
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [slicedCount, setSlicedCount] = useState(0);
  const [bestCombo, setBestCombo] = useState(1);
  const [lives, setLives] = useState(3);
  const [droppedInHeart, setDroppedInHeart] = useState(0);
  const [blitzLeftSec, setBlitzLeftSec] = useState(60);
  const [frenzyPct, setFrenzyPct] = useState(0);
  const [frenzyLeftSec, setFrenzyLeftSec] = useState(0);
  const [freezeLeftSec, setFreezeLeftSec] = useState(0);
  const [lifeLostInfo, setLifeLostInfo] = useState<{ left: number; reason: string } | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState<AchievementDef[]>([]);
  const [dailyWonNow, setDailyWonNow] = useState(false);
  const [showLocker, setShowLocker] = useState(false);

  const stateRef = useRef<GameState>('TITLE_MENU');
  const saveRef = useRef<CritterSaveData>(saveData);
  const dailyRef = useRef<boolean>(dailyMode);
  const modeRef = useRef<SliceMode>(sliceMode);
  const lifeLostRef = useRef<boolean>(false);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    saveRef.current = saveData;
  }, [saveData]);

  useEffect(() => {
    dailyRef.current = dailyMode;
  }, [dailyMode]);

  useEffect(() => {
    modeRef.current = sliceMode;
  }, [sliceMode]);

  useEffect(() => {
    lifeLostRef.current = lifeLostInfo !== null;
  }, [lifeLostInfo]);

  const pointerRef = useRef({
    active: false,
    prevX: SLICE_WIDTH / 2,
    prevY: SLICE_HEIGHT / 2,
    lastSwishAt: 0,
  });

  const simRef = useRef({
    score: 0,
    coinsThisRun: 0,
    slicedCount: 0,
    bestCombo: 1,
    lives: 3,
    droppedInHeart: 0,
    blitzClock: 60,
    frenzyCharge: 0,
    frenzyTimer: 0,
    freezeTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    swingTimer: 0,
    reactTimer: 0,
    critterAnim: 'idle' as CritterAnimState,
    waveTimer: 0.45,
    frenzySpawnTimer: 0,
    elapsedTime: 0,
    idSeq: 1,
    swipeStreak: 0,
    swipeWindowTimer: 0,
    swipeLastX: SLICE_WIDTH / 2,
    swipeLastY: SLICE_HEIGHT / 2,
    rng: Math.random,
    objects: [] as FlyingObject[],
    halves: [] as FruitHalf[],
    splats: [] as JuiceSplat[],
    drops: [] as JuiceDrop[],
    blade: [] as BladePoint[],
    floatTexts: [] as SliceFloatText[],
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

  const addFloat = useCallback(
    (x: number, y: number, text: string, color: string, scale = 1) => {
      simRef.current.floatTexts.push({
        x,
        y,
        vy: -42,
        text,
        color,
        life: 1.05,
        maxLife: 1.05,
        scale,
      });
    },
    [],
  );

  const addSplat = useCallback((x: number, y: number, color: string) => {
    const s = simRef.current;
    const blobs: Array<{ dx: number; dy: number; r: number }> = [
      { dx: 0, dy: 0, r: 20 + Math.random() * 10 },
    ];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
      const dist = 16 + Math.random() * 20;
      blobs.push({
        dx: Math.cos(a) * dist,
        dy: Math.sin(a) * dist,
        r: 6 + Math.random() * 9,
      });
    }
    s.splats.push({ x, y, color, life: 4.5, maxLife: 4.5, blobs });
    if (s.splats.length > 16) s.splats.shift();
  }, []);

  const spawnJuiceBurst = useCallback((x: number, y: number, color: string, count: number) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.45;
      const spd = 90 + Math.random() * 170;
      s.drops.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        size: 3.2 + Math.random() * 3.2,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }, []);

  const finishRun = useCallback(() => {
    const s = simRef.current;
    sound.stopMusic();
    const stars = computeStars(s.score);
    const res = recordRunResult({
      gameId: 'fruit-slice',
      score: s.score,
      coinsEarned: s.coinsThisRun,
      starsEarned: stars,
      nearMissCount: s.bestCombo,
      isDailyChallenge: dailyRef.current,
      dailyTargetScore: DAILY_TARGET_SCORE,
    });
    if (res.isNewBest) sound.play('record');
    else sound.play('fanfare');
    setScore(s.score);
    setSlicedCount(s.slicedCount);
    setBestCombo(s.bestCombo);
    setRunCoins(s.coinsThisRun);
    setIsNewBest(res.isNewBest);
    setEarnedBadges(res.newlyUnlockedAchievements);
    setDailyWonNow(res.dailyChallengeWonNow);
    setSaveData(res.save);
    stateRef.current = 'GAME_OVER';
    setGameState('GAME_OVER');
  }, [computeStars]);

  const flushSwipeCombo = useCallback(() => {
    const s = simRef.current;
    if (s.swipeStreak >= 3) {
      const bonus = s.swipeStreak * 15;
      s.score += bonus;
      s.coinsThisRun += Math.min(3, s.swipeStreak - 2);
      s.bestCombo = Math.max(s.bestCombo, s.swipeStreak);
      sound.playCombo(s.swipeStreak);
      addFloat(
        Math.max(90, Math.min(SLICE_WIDTH - 90, s.swipeLastX)),
        Math.max(85, s.swipeLastY - 24),
        `${s.swipeStreak}x Fruit Blitz! +${bonus}`,
        '#EA580C',
        1.25,
      );
      setScore(s.score);
      setBestCombo(s.bestCombo);
      setRunCoins(s.coinsThisRun);
    }
    s.swipeStreak = 0;
    s.swipeWindowTimer = 0;
  }, [addFloat]);

  const resetSimulation = useCallback(() => {
    const s = simRef.current;
    s.rng = dailyRef.current
      ? createSeededRng(getDateSeed(`fruit-slice-${getTodayDateString()}`))
      : Math.random;

    s.score = 0;
    s.coinsThisRun = 0;
    s.slicedCount = 0;
    s.bestCombo = 1;
    s.lives = 3;
    s.droppedInHeart = 0;
    s.blitzClock = 60;
    s.frenzyCharge = 0;
    s.frenzyTimer = 0;
    s.freezeTimer = 0;
    s.shakeTimer = 0;
    s.shakeIntensity = 0;
    s.swingTimer = 0;
    s.reactTimer = 0;
    s.critterAnim = 'idle';
    s.waveTimer = 0.4;
    s.frenzySpawnTimer = 0;
    s.elapsedTime = 0;
    s.swipeStreak = 0;
    s.swipeWindowTimer = 0;
    s.objects = [];
    s.halves = [];
    s.splats = [];
    s.drops = [];
    s.blade = [];
    s.floatTexts = [];
    pointerRef.current.active = false;

    lifeLostRef.current = false;
    setLifeLostInfo(null);
    setScore(0);
    setRunCoins(0);
    setSlicedCount(0);
    setBestCombo(1);
    setLives(3);
    setDroppedInHeart(0);
    setBlitzLeftSec(60);
    setFrenzyPct(0);
    setFrenzyLeftSec(0);
    setFreezeLeftSec(0);
    setIsNewBest(false);
    setEarnedBadges([]);
    setDailyWonNow(false);
  }, []);

  const continueNextChance = useCallback(() => {
    sound.unlockAudio();
    const s = simRef.current;
    s.objects = [];
    s.halves = [];
    s.blade = [];
    s.waveTimer = 0.55;
    s.critterAnim = 'idle';
    pointerRef.current.active = false;
    lifeLostRef.current = false;
    setLifeLostInfo(null);
    sound.play('start');
  }, []);

  const startGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('fruit-slice');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const restartGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('fruit-slice');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const togglePause = useCallback(() => {
    sound.unlockAudio();
    if (lifeLostRef.current) return;
    if (stateRef.current === 'PLAYING') {
      sound.play('pause');
      sound.stopMusic();
      stateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      sound.play('start');
      sound.startMusic('fruit-slice');
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  const applySliceSegment = useCallback(
    (ax: number, ay: number, bx: number, by: number, tapPadding = 0) => {
      const s = simRef.current;
      if (stateRef.current !== 'PLAYING' || lifeLostRef.current) return;

      const cutAngle = Math.atan2(by - ay, bx - ax);

      for (const obj of s.objects) {
        if (obj.sliced) continue;
        if (!segmentHitsCircle(ax, ay, bx, by, obj.x, obj.y, obj.radius + tapPadding)) {
          continue;
        }

        obj.sliced = true;

        if (obj.kind === 'grenade') {
          s.swipeStreak = 0;
          s.swipeWindowTimer = 0;
          s.shakeTimer = 0.42;
          s.shakeIntensity = 12;
          s.critterAnim = 'hurt';
          s.reactTimer = 0.9;
          sound.play('explosion');
          spawnJuiceBurst(obj.x, obj.y, '#EF4444', 14);
          spawnJuiceBurst(obj.x, obj.y, '#F97316', 10);
          spawnJuiceBurst(obj.x, obj.y, '#FDE047', 6);

          if (modeRef.current === 'blitz' && !dailyRef.current) {
            s.score = Math.max(0, s.score - 25);
            s.frenzyCharge = 0;
            setScore(s.score);
            setFrenzyPct(0);
            addFloat(obj.x, obj.y - 16, 'BOOM! -25', '#EF4444', 1.2);
          } else {
            s.lives -= 1;
            s.frenzyCharge = Math.max(0, s.frenzyCharge - 4);
            setLives(s.lives);
            setScore(s.score);
            setSlicedCount(s.slicedCount);
            setBestCombo(s.bestCombo);
            setRunCoins(s.coinsThisRun);
            setFrenzyPct(Math.round((s.frenzyCharge / FRENZY_TARGET) * 100));
            addFloat(obj.x, obj.y - 16, 'BOOM! -1 Heart', '#EF4444', 1.2);

            if (s.lives <= 0) {
              finishRun();
              return;
            } else {
              s.objects = [];
              lifeLostRef.current = true;
              setLifeLostInfo({
                left: s.lives,
                reason: 'You sliced a burning grenade!',
              });
              return;
            }
          }
          continue;
        }

        // Fruit sliced cleanly!
        const info = SLICE_FRUIT_INFO[obj.kind];
        const frenzyMult = s.frenzyTimer > 0 ? 2 : 1;
        const pts = info.points * frenzyMult;

        s.score += pts;
        s.slicedCount += 1;
        s.swingTimer = 0.28;
        s.critterAnim = 'happy';
        s.reactTimer = 0.45;
        s.swipeStreak += 1;
        s.swipeWindowTimer = 0.26;
        s.swipeLastX = obj.x;
        s.swipeLastY = obj.y;
        s.bestCombo = Math.max(s.bestCombo, s.swipeStreak);

        if (obj.kind === 'golden') {
          s.coinsThisRun += 3;
          sound.play('coin');
          addFloat(obj.x, obj.y - 14, `Starfruit! +${pts}`, '#EAB308', 1.15);
        } else if (obj.kind === 'freeze') {
          s.coinsThisRun += 1;
          s.freezeTimer = 4.5;
          sound.play('powerup');
          addFloat(obj.x, obj.y - 14, `Frost Slow! +${pts}`, '#0284C7', 1.15);
        } else {
          if (s.slicedCount % 4 === 0 || s.frenzyTimer > 0) s.coinsThisRun += 1;
          sound.play('splat');
          addFloat(
            obj.x,
            obj.y - 12,
            s.frenzyTimer > 0 ? `FRENZY +${pts}` : `+${pts}`,
            info.juice,
          );
        }

        // Split into two halves flying apart perpendicular to cut
        const perpX = -Math.sin(cutAngle);
        const perpY = Math.cos(cutAngle);
        for (const side of [-1, 1] as const) {
          s.halves.push({
            kind: obj.kind,
            x: obj.x + perpX * side * 7,
            y: obj.y + perpY * side * 7,
            vx: obj.vx + perpX * side * 125,
            vy: obj.vy + perpY * side * 90 - 45,
            rot: cutAngle,
            vRot: side * (2.6 + s.rng() * 2.4),
            cutAngle,
            side,
            radius: obj.radius,
          });
        }

        addSplat(obj.x, obj.y, info.juice);
        spawnJuiceBurst(obj.x, obj.y, info.juice, 9);

        if (s.frenzyTimer <= 0) {
          s.frenzyCharge += obj.kind === 'golden' ? 3 : 1;
          if (s.frenzyCharge >= FRENZY_TARGET) {
            s.frenzyTimer = 6.0;
            s.frenzyCharge = FRENZY_TARGET;
            s.frenzySpawnTimer = 0.05;
            sound.play('powerup');
            addFloat(SLICE_WIDTH / 2, SLICE_HEIGHT * 0.36, 'FRUIT FRENZY! 2x Points!', '#EA580C', 1.3);
          }
        }
      }

      s.objects = s.objects.filter((o) => !o.sliced);
    },
    [addFloat, addSplat, finishRun, spawnJuiceBurst],
  );

  // Quick-slash arc helper for keyboard or button accessibility
  const triggerZoneSlash = useCallback(
    (zone: 'left' | 'center' | 'right') => {
      if (stateRef.current !== 'PLAYING' || lifeLostRef.current) return;
      sound.unlockAudio();
      const s = simRef.current;
      const startX = zone === 'left' ? 70 : zone === 'center' ? 235 : 430;
      const endX = zone === 'left' ? 320 : zone === 'center' ? 525 : 690;
      const steps = 6;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = startX + (endX - startX) * t;
        const y = SLICE_HEIGHT * 0.62 - Math.sin(t * Math.PI) * 185;
        s.blade.push({ x, y, life: 0.18 });
        if (i > 0) {
          const pt = (i - 1) / steps;
          const px = startX + (endX - startX) * pt;
          const py = SLICE_HEIGHT * 0.62 - Math.sin(pt * Math.PI) * 185;
          applySliceSegment(px, py, x, y, 12);
        }
      }
      sound.play('slice');
      flushSwipeCombo();
    },
    [applySliceSegment, flushSwipeCombo],
  );

  useEffect(() => {
    return () => sound.stopMusic();
  }, []);

  // Keyboard Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lifeLostRef.current) {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          continueNextChance();
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          restartGame();
        }
        return;
      }
      if (e.code === 'Space' && stateRef.current === 'TITLE_MENU') {
        e.preventDefault();
        startGame();
      } else if (stateRef.current === 'PLAYING') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          triggerZoneSlash('left');
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
          e.preventDefault();
          triggerZoneSlash('center');
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          triggerZoneSlash('right');
        } else if (e.code === 'KeyP' || e.code === 'Escape') {
          e.preventDefault();
          togglePause();
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          restartGame();
        }
      } else if (e.code === 'Space' && stateRef.current === 'GAME_OVER') {
        e.preventDefault();
        restartGame();
      } else if (e.code === 'Enter' && stateRef.current === 'GAME_OVER') {
        e.preventDefault();
        restartGame();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (stateRef.current === 'PAUSED') {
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
  }, [continueNextChance, restartGame, startGame, togglePause, triggerZoneSlash]);

  // Main 60FPS Dojo Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;
    let lastTime = performance.now();
    let hudAccum = 0;

    const launchObject = (forcedKind?: SliceItemKind, sideCannon = false) => {
      const s = simRef.current;
      let kind: SliceItemKind;
      if (forcedKind) {
        kind = forcedKind;
      } else {
        const roll = s.rng();
        const grenadeChance =
          s.frenzyTimer > 0 ? 0 : Math.min(0.24, 0.12 + s.elapsedTime * 0.0018);
        if (roll < grenadeChance) {
          kind = 'grenade';
        } else if (roll < grenadeChance + 0.065) {
          kind = 'golden';
        } else if (roll < grenadeChance + 0.115) {
          kind = 'freeze';
        } else {
          const fruitRoll = s.rng();
          if (fruitRoll < 0.24) kind = 'strawberry';
          else if (fruitRoll < 0.48) kind = 'apple';
          else if (fruitRoll < 0.7) kind = 'orange';
          else if (fruitRoll < 0.87) kind = 'kiwi';
          else kind = 'melon';
        }
      }

      const startX = sideCannon
        ? s.rng() < 0.5
          ? 70
          : SLICE_WIDTH - 70
        : 95 + s.rng() * (SLICE_WIDTH - 190);
      const startY = sideCannon ? SLICE_HEIGHT * 0.65 + s.rng() * 80 : SLICE_HEIGHT + 30;
      const targetCenter = SLICE_WIDTH * (0.3 + s.rng() * 0.4);
      const vx = sideCannon
        ? (startX < SLICE_WIDTH / 2 ? 1 : -1) * (240 + s.rng() * 140)
        : (targetCenter - startX) * (0.45 + s.rng() * 0.35);
      const vy = sideCannon ? -(470 + s.rng() * 130) : -(580 + s.rng() * 125);
      const radius = kind === 'grenade' ? 27 : SLICE_FRUIT_INFO[kind].radius;

      s.objects.push({
        id: s.idSeq++,
        kind,
        x: startX,
        y: startY,
        vx,
        vy,
        radius,
        rot: (s.rng() - 0.5) * 0.5,
        vRot: (s.rng() - 0.5) * 3.4,
        sliced: false,
      });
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
      } else if (currentState === 'PLAYING' && !lifeLostRef.current) {
        s.elapsedTime += dt;
        const timeScale = s.freezeTimer > 0 ? 0.55 : 1;
        const simDt = dt * timeScale;

        if (s.shakeTimer > 0) s.shakeTimer = Math.max(0, s.shakeTimer - dt);
        if (s.swingTimer > 0) s.swingTimer = Math.max(0, s.swingTimer - dt);
        if (s.reactTimer > 0) {
          s.reactTimer = Math.max(0, s.reactTimer - dt);
          if (s.reactTimer === 0) s.critterAnim = 'idle';
        }
        if (s.freezeTimer > 0) s.freezeTimer = Math.max(0, s.freezeTimer - dt);
        if (s.frenzyTimer > 0) {
          s.frenzyTimer = Math.max(0, s.frenzyTimer - dt);
          if (s.frenzyTimer === 0) s.frenzyCharge = 0;
        }

        if (s.swipeWindowTimer > 0) {
          s.swipeWindowTimer -= dt;
          if (s.swipeWindowTimer <= 0) {
            flushSwipeCombo();
          }
        }

        // Blitz countdown clock
        if (modeRef.current === 'blitz' && !dailyRef.current) {
          if (s.freezeTimer <= 0) {
            s.blitzClock = Math.max(0, s.blitzClock - dt);
          }
          if (s.blitzClock <= 0) {
            flushSwipeCombo();
            finishRun();
          }
        }

        if (stateRef.current === 'PLAYING' && !lifeLostRef.current) {
        // Wave spawning
        if (s.frenzyTimer > 0) {
          s.frenzySpawnTimer -= dt;
          if (s.frenzySpawnTimer <= 0) {
            const fruits: Array<Exclude<SliceItemKind, 'grenade'>> = [
              'strawberry',
              'apple',
              'orange',
              'kiwi',
              'melon',
            ];
            const pick = fruits[Math.floor(s.rng() * fruits.length)];
            launchObject(pick, true);
            s.frenzySpawnTimer = 0.28 + s.rng() * 0.14;
          }
        } else {
          s.waveTimer -= simDt;
          if (s.waveTimer <= 0) {
            const maxWaveSize = Math.min(4, 2 + Math.floor(s.elapsedTime / 24));
            const count = 1 + Math.floor(s.rng() * maxWaveSize);
            let spawnedGrenadeInWave = false;
            for (let k = 0; k < count; k++) {
              if (spawnedGrenadeInWave) {
                const safeFruits: Array<Exclude<SliceItemKind, 'grenade'>> = [
                  'strawberry',
                  'apple',
                  'orange',
                  'kiwi',
                  'melon',
                ];
                launchObject(safeFruits[Math.floor(s.rng() * safeFruits.length)], false);
              } else {
                launchObject();
                if (s.objects[s.objects.length - 1]?.kind === 'grenade') {
                  spawnedGrenadeInWave = true;
                }
              }
            }
            const baseWait = Math.max(0.9, 1.55 - s.elapsedTime * 0.008);
            s.waveTimer = baseWait + s.rng() * 0.45;
          }
        }

        // Update flying objects
        for (let i = s.objects.length - 1; i >= 0; i--) {
          const obj = s.objects[i];
          obj.x += obj.vx * simDt;
          obj.y += obj.vy * simDt;
          obj.vy += SLICE_GRAVITY * simDt;
          obj.rot += obj.vRot * simDt;

          if (obj.x < 34 || obj.x > SLICE_WIDTH - 34) {
            obj.vx *= -0.85;
            obj.x = Math.max(34, Math.min(SLICE_WIDTH - 34, obj.x));
          }

          if (obj.kind === 'grenade' && s.rng() < 0.25) {
            s.drops.push({
              x: obj.x + (s.rng() - 0.5) * 10,
              y: obj.y - 28,
              vx: (s.rng() - 0.5) * 35,
              vy: -40 - s.rng() * 30,
              size: 2.5 + s.rng() * 2,
              color: s.rng() < 0.5 ? '#F97316' : '#FDE047',
              life: 0.24,
              maxLife: 0.24,
            });
          }

          // Fell off bottom unsliced
          if (obj.vy > 0 && obj.y - obj.radius > SLICE_HEIGHT + 36) {
            s.objects.splice(i, 1);
            if (
              obj.kind !== 'grenade' &&
              obj.kind !== 'golden' &&
              obj.kind !== 'freeze' &&
              s.frenzyTimer <= 0 &&
              (modeRef.current === 'classic' || dailyRef.current)
            ) {
              s.droppedInHeart += 1;
              if (s.droppedInHeart >= 3) {
                s.droppedInHeart = 0;
                s.lives -= 1;
                s.critterAnim = 'hurt';
                s.reactTimer = 0.8;
                setLives(s.lives);
                setDroppedInHeart(0);
                setScore(s.score);
                setSlicedCount(s.slicedCount);
                setBestCombo(s.bestCombo);
                setRunCoins(s.coinsThisRun);
                sound.play('bump');
                addFloat(obj.x, SLICE_HEIGHT - 36, '3 Drops! -1 Heart', '#EF4444', 1.15);

                if (s.lives <= 0) {
                  finishRun();
                  break;
                } else {
                  s.objects = [];
                  lifeLostRef.current = true;
                  setLifeLostInfo({
                    left: s.lives,
                    reason: '3 whole fruits dropped past the board!',
                  });
                  break;
                }
              }
            }
          }
        }

        // Update halves
        for (const h of s.halves) {
          h.x += h.vx * simDt;
          h.y += h.vy * simDt;
          h.vy += SLICE_GRAVITY * simDt;
          h.rot += h.vRot * simDt;
        }
        s.halves = s.halves.filter((h) => h.y - h.radius < SLICE_HEIGHT + 50);

        // Fade splats, drops, blade trail, float texts
        for (const sp of s.splats) sp.life -= dt;
        s.splats = s.splats.filter((sp) => sp.life > 0);

        for (const d of s.drops) {
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vy += 320 * dt;
          d.life -= dt;
        }
        s.drops = s.drops.filter((d) => d.life > 0);

        for (const b of s.blade) b.life -= dt;
        s.blade = s.blade.filter((b) => b.life > 0);

        for (const ft of s.floatTexts) {
          ft.y += ft.vy * dt;
          ft.life -= dt;
        }
        s.floatTexts = s.floatTexts.filter((ft) => ft.life > 0);

        hudAccum += dt;
        if (hudAccum >= 0.08) {
          hudAccum = 0;
          setScore(s.score);
          setRunCoins(s.coinsThisRun);
          setSlicedCount(s.slicedCount);
          setBestCombo(s.bestCombo);
          setDroppedInHeart(s.droppedInHeart);
          setBlitzLeftSec(Math.ceil(s.blitzClock));
          setFrenzyPct(Math.round((s.frenzyCharge / FRENZY_TARGET) * 100));
          setFrenzyLeftSec(Math.ceil(s.frenzyTimer));
          setFreezeLeftSec(Math.ceil(s.freezeTimer));
        }
        }
      }

      // Render Frame
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(SLICE_WIDTH * dpr);
      const targetH = Math.round(SLICE_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const shakeX = s.shakeTimer > 0 ? (Math.random() - 0.5) * s.shakeIntensity : 0;
      const shakeY = s.shakeTimer > 0 ? (Math.random() - 0.5) * s.shakeIntensity : 0;
      const frenzyActive = s.frenzyTimer > 0;
      const freezeActive = s.freezeTimer > 0;

      drawSliceBackdrop(ctx, s.elapsedTime, frenzyActive, freezeActive, shakeX, shakeY);
      drawJuiceSplats(ctx, s.splats);
      drawDojoCritter(
        ctx,
        saveRef.current.selectedCharacter,
        saveRef.current.equippedAccessories,
        currentState === 'GAME_OVER' ? 'hurt' : s.critterAnim,
        s.elapsedTime,
        s.swingTimer,
      );

      for (const h of s.halves) {
        drawFruitHalf(ctx, h);
      }
      for (const obj of s.objects) {
        drawFlyingObject(ctx, obj, s.elapsedTime);
      }

      drawJuiceDrops(ctx, s.drops);
      drawBladeTrail(ctx, s.blade, frenzyActive);
      drawSliceFloatTexts(ctx, s.floatTexts);

      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [addFloat, finishRun, flushSwipeCombo]);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: SLICE_WIDTH / 2, y: SLICE_HEIGHT / 2 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * SLICE_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * SLICE_HEIGHT,
    };
  };

  const activeCritter = getCritterProfile(saveData.selectedCharacter);
  const currentStars = computeStars(score);
  const nextUnlock = getNextUnlockTarget(saveData);
  const isClassic = sliceMode === 'classic' || dailyMode;

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['fruit-slice'] ?? 0}
      coins={saveData.coins + (gameState === 'PLAYING' ? runCoins : 0)}
      combo={bestCombo}
      starsEarned={currentStars}
      extraHud={
        <>
          <span aria-hidden="true" className="text-[#8C7A6B] hidden md:inline">·</span>
          <span className="hidden md:inline text-[#D97706]">Sliced {slicedCount}</span>
          <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
          {isClassic ? (
            <span className="inline-flex items-center gap-0.5 text-[#E11D48]" aria-label={`${lives} hearts left`}>
              {[1, 2, 3].map((h) => (
                <Heart
                  key={h}
                  className={`w-3.5 h-3.5 ${
                    h <= lives ? 'fill-[#FB7185] text-[#2B1E1A]' : 'fill-transparent text-[#CBD5E1]'
                  }`}
                />
              ))}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#0284C7] font-mono">
              <Clock className="w-3.5 h-3.5" />
              {blitzLeftSec}s
            </span>
          )}
        </>
      }
      onStart={startGame}
      onPauseToggle={togglePause}
      onRestart={restartGame}
      onHome={onHome}
    >
      {/* Prominent Visible Scoreboard + Lives/Clock & Frenzy Bar */}
      <div className="mb-2.5 cartoon-card-soft bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 font-mono tabular-nums">
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
            <div className="text-xl sm:text-2xl font-bold text-[#2B1E1A] leading-none">{score}</div>
          </div>
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Sliced</div>
            <div className="text-lg sm:text-xl font-bold text-[#16A34A] leading-none">{slicedCount}</div>
          </div>
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Best Blitz</div>
            <div className="text-lg sm:text-xl font-bold text-[#EA580C] leading-none">{bestCombo}x</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {isClassic ? (
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold text-[#6E5D53]">Lives</span>
              <div className="flex items-center gap-1" aria-label={`${lives} of 3 lives remaining`}>
                {[1, 2, 3].map((h) => (
                  <Heart
                    key={h}
                    className={`w-5 h-5 ${
                      h <= lives ? 'fill-[#FB7185] text-[#2B1E1A]' : 'fill-transparent text-[#CBD5E1]'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs font-mono font-bold text-[#6E5D53]">
                Drops {droppedInHeart}/3
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 font-mono font-bold text-base text-[#0284C7]">
              <Clock className="w-4 h-4" />
              <span>{blitzLeftSec}s</span>
              {freezeLeftSec > 0 && (
                <span className="inline-flex items-center gap-0.5 text-xs text-[#0EA5E9]">
                  <Snowflake className="w-3.5 h-3.5" />
                  {freezeLeftSec}s
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#EA580C]" />
            <div className="w-24 sm:w-28 h-3.5 rounded-full bg-[#FEF3C7] border-2 border-[#2B1E1A] overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  frenzyLeftSec > 0 ? 'bg-[#FACC15]' : 'bg-[#F97316]'
                }`}
                style={{ width: `${frenzyLeftSec > 0 ? 100 : frenzyPct}%` }}
              />
            </div>
            <span className="text-xs font-bold text-[#EA580C] w-16 whitespace-nowrap">
              {frenzyLeftSec > 0 ? `2x (${frenzyLeftSec}s)` : `${frenzyPct}%`}
            </span>
          </div>
        </div>
      </div>

      {/* Stage */}
      <div className="relative cartoon-card overflow-hidden bg-[#FEF3C7]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            if (stateRef.current !== 'PLAYING' || lifeLostRef.current) return;
            sound.unlockAudio();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            const pt = toCanvasCoords(e);
            pointerRef.current.active = true;
            pointerRef.current.prevX = pt.x;
            pointerRef.current.prevY = pt.y;
            simRef.current.blade.push({ x: pt.x, y: pt.y, life: 0.16 });
            applySliceSegment(pt.x - 10, pt.y - 10, pt.x + 10, pt.y + 10, 10);
          }}
          onPointerMove={(e) => {
            if (stateRef.current !== 'PLAYING' || lifeLostRef.current) return;
            if (!pointerRef.current.active) return;
            const pt = toCanvasCoords(e);
            const dist = Math.hypot(
              pt.x - pointerRef.current.prevX,
              pt.y - pointerRef.current.prevY,
            );
            simRef.current.blade.push({ x: pt.x, y: pt.y, life: 0.16 });
            if (dist >= 6) {
              const now = performance.now();
              if (dist > 22 && now - pointerRef.current.lastSwishAt > 135) {
                pointerRef.current.lastSwishAt = now;
                sound.play('slice');
              }
              applySliceSegment(
                pointerRef.current.prevX,
                pointerRef.current.prevY,
                pt.x,
                pt.y,
                6,
              );
              pointerRef.current.prevX = pt.x;
              pointerRef.current.prevY = pt.y;
            }
          }}
          onPointerUp={() => {
            pointerRef.current.active = false;
            flushSwipeCombo();
          }}
          onPointerCancel={() => {
            pointerRef.current.active = false;
            flushSwipeCombo();
          }}
          onLostPointerCapture={() => {
            pointerRef.current.active = false;
            flushSwipeCombo();
          }}
          className="block w-full max-w-3xl aspect-[760/540] max-h-[50vh] mx-auto touch-none select-none cursor-crosshair"
          aria-label="Fruit Slice game canvas"
        />

        {/* TITLE OVERLAY */}
        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 bg-[#0F172A]/35 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-md w-full text-center">
              <div className="flex justify-center mb-2">
                <CritterSprite
                  characterId={saveData.selectedCharacter}
                  anim="happy"
                  size={78}
                  accessories={saveData.equippedAccessories}
                />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mb-1">
                Fruit Slice with {activeCritter.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-4">
                Swipe across flying berries, melons, frost berries &amp; golden starfruits! Dodge burning grenades and slice 3+ fruits in one swipe for Fruit Blitz bonuses.
              </p>

              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F3EFE6] rounded-xl border-2 border-[#2B1E1A] mb-4">
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setDailyMode(false);
                    setSliceMode('classic');
                  }}
                  className={`py-2 px-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                    !dailyMode && sliceMode === 'classic'
                      ? 'bg-white text-[#2B1E1A] shadow-sm'
                      : 'text-[#5C4D44]'
                  }`}
                >
                  3 Hearts
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setDailyMode(false);
                    setSliceMode('blitz');
                  }}
                  className={`py-2 px-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                    !dailyMode && sliceMode === 'blitz'
                      ? 'bg-white text-[#2B1E1A] shadow-sm'
                      : 'text-[#5C4D44]'
                  }`}
                >
                  60s Blitz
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
                  className="cartoon-btn flex-1 min-h-[52px] bg-[#F59E0B] hover:bg-[#D97706] text-white font-display text-lg font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>{dailyMode ? 'Start Daily' : 'Start Slicing'}</span>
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

        {/* LIFE LOST CHECKPOINT OVERLAY (3-Chance System) */}
        {gameState === 'PLAYING' && lifeLostInfo !== null && (
          <div className="absolute inset-0 z-20 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-sm w-full text-center">
              <div className="flex justify-center gap-2 mb-2">
                {[1, 2, 3].map((h) => (
                  <Heart
                    key={h}
                    className={`w-7 h-7 ${
                      h <= lifeLostInfo.left
                        ? 'fill-[#FB7185] text-[#2B1E1A]'
                        : 'fill-transparent text-[#CBD5E1]'
                    }`}
                  />
                ))}
              </div>
              <h2 className="font-display text-2xl font-bold mb-1">
                {lifeLostInfo.left === 1 ? '1 Chance Left!' : `${lifeLostInfo.left} Chances Left!`}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-4">
                {lifeLostInfo.reason} Your score (<span className="font-mono font-bold text-[#2B1E1A]">{score}</span>) is safe — continue or start fresh!
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={continueNextChance}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#22C55E] hover:bg-[#16A34A] text-white font-display font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Continue</span>
                </button>
                <button
                  type="button"
                  onClick={restartGame}
                  className="cartoon-btn min-h-[48px] bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap text-sm"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Start Fresh</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PAUSED OVERLAY */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 z-20 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="cartoon-card bg-[#FFFDF7] p-6 max-w-sm w-full text-center">
              <h2 className="font-display text-2xl font-bold mb-2">Dojo Break</h2>
              <p className="text-sm text-[#5C4D44] mb-5">
                {activeCritter.name} is polishing the orchard blade · {slicedCount} fruits sliced.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#F59E0B] hover:bg-[#D97706] text-white font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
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
          <div className="absolute inset-0 z-20 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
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
                  ? 'New Dojo Record!'
                  : dailyWonNow
                    ? 'Daily Slice Won!'
                    : 'Great Slicing!'}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Sliced: {slicedCount} · Best Blitz: {bestCombo}x · Coins: +{runCoins}
              </p>

              <div className="grid grid-cols-3 gap-2 mb-4 p-3 rounded-2xl bg-[#F8F4EC] border-2 border-[#2B1E1A] font-mono tabular-nums">
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
                  <div className="text-lg font-bold">{score}</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Blitz</div>
                  <div className="text-lg font-bold text-[#EA580C]">{bestCombo}x</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Best</div>
                  <div className="text-lg font-bold text-[#059669]">
                    {saveData.highScores['fruit-slice'] ?? score}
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
                  className="cartoon-btn flex-1 min-h-[50px] bg-[#F59E0B] hover:bg-[#D97706] text-white font-display text-base font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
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

      {/* Quick-Slash Arc Controls (Swipe on board OR tap/press A-W-D / Left-Up-Right) */}
      <div className="mt-3 grid grid-cols-3 gap-2.5 relative z-10">
        <button
          type="button"
          onClick={() => triggerZoneSlash('left')}
          className="cartoon-btn min-h-[56px] bg-[#FFE4E6] hover:bg-[#FECDD3] text-[#2B1E1A] px-3 py-3 rounded-2xl font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-1.5 select-none touch-none cursor-pointer whitespace-nowrap"
        >
          <Swords className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Slash Left</span>
        </button>
        <button
          type="button"
          onClick={() => triggerZoneSlash('center')}
          className="cartoon-btn min-h-[56px] bg-[#FEF08A] hover:bg-[#FDE047] text-[#2B1E1A] px-3 py-3 rounded-2xl font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-1.5 select-none touch-none cursor-pointer whitespace-nowrap"
        >
          <Swords className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Slash Center</span>
        </button>
        <button
          type="button"
          onClick={() => triggerZoneSlash('right')}
          className="cartoon-btn min-h-[56px] bg-[#DCFCE7] hover:bg-[#BBF7D0] text-[#2B1E1A] px-3 py-3 rounded-2xl font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-1.5 select-none touch-none cursor-pointer whitespace-nowrap"
        >
          <Swords className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Slash Right</span>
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
