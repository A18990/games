import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Cloud,
  Play,
  RotateCcw,
  Shield,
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
  CLOUD_HEIGHT,
  CLOUD_WIDTH,
  drawCloudFloatTexts,
  drawCloudParticles,
  drawCloudPlatform,
  drawCloudPlayer,
  drawSkyBackdrop,
  drawSkyCollectible,
  getSkyZone,
} from './renderer';
import type {
  CloudFloatText,
  CloudKind,
  CloudParticle,
  CloudPlatform,
  SkyCollectible,
  SkyZone,
} from './types';

interface CloudJumperGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const GRAVITY = 1040;
const BOUNCE_VY = -740;
const SPRING_VY = -1050;
const STEER_SPEED = 465;
const DAILY_TARGET_SCORE = 650;

export const CloudJumperGame: React.FC<CloudJumperGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('cloud-jumper');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [combo, setCombo] = useState(1);
  const [altitudeM, setAltitudeM] = useState(0);
  const [skyZone, setSkyZone] = useState<SkyZone>('morning');
  const [hasShield, setHasShield] = useState(false);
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

  const inputRef = useRef({
    left: false,
    right: false,
    tapLeftTimer: 0,
    tapRightTimer: 0,
    dragActive: false,
    dragTargetX: CLOUD_WIDTH / 2,
  });

  const simRef = useRef({
    playerX: CLOUD_WIDTH / 2,
    playerY: CLOUD_HEIGHT - 85,
    playerVx: 0,
    playerVy: 0,
    facing: 1 as 1 | -1,
    cameraY: 0,
    startY: CLOUD_HEIGHT - 85,
    highestY: CLOUD_HEIGHT - 85,
    highestSpawnedY: CLOUD_HEIGHT - 60,
    lastSafeCloudCenterX: CLOUD_WIDTH / 2,
    altitudeScore: 0,
    bonusScore: 0,
    coinsThisRun: 0,
    combo: 1,
    feathersGrabbed: 0,
    hasShield: false,
    balloonTimer: 0,
    elapsedTime: 0,
    hurtFalling: false,
    idSeq: 1,
    rng: Math.random,
    clouds: [] as CloudPlatform[],
    items: [] as SkyCollectible[],
    particles: [] as CloudParticle[],
    floatTexts: [] as CloudFloatText[],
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

  const spawnPuff = useCallback((x: number, y: number, color: string, count: number) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      s.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 160,
        vy: -30 - Math.random() * 110,
        life: 0.4 + Math.random() * 0.25,
        maxLife: 0.65,
        size: 4 + Math.random() * 3,
        color,
      });
    }
  }, []);

  const addFloat = useCallback((x: number, y: number, text: string, color: string) => {
    simRef.current.floatTexts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      life: 1.0,
      maxLife: 1.0,
    });
  }, []);

  const generateCloudsUpTo = useCallback((targetY: number) => {
    const s = simRef.current;
    const r = s.rng;

    while (s.highestSpawnedY > targetY) {
      const alt = Math.max(0, Math.floor((s.startY - s.highestSpawnedY) * 0.12));
      // Comfortable vertical spacing (82px..126px) well inside bounce apex (~263px) so every cloud is reliably reachable
      const stepY = 82 + r() * Math.min(44, 24 + alt * 0.02);
      const ny = s.highestSpawnedY - stepY;
      const w = Math.max(96, 126 - Math.min(24, alt * 0.018));

      // Keep successive solid clouds within comfortable horizontal hop distance (-185..+185px)
      const deltaX = (r() * 2 - 1) * 185;
      let centerX = s.lastSafeCloudCenterX + deltaX;
      if (centerX < 36 + w / 2) centerX = Math.min(CLOUD_WIDTH - 40 - w / 2, Math.max(36 + w / 2, s.lastSafeCloudCenterX + 120));
      else if (centerX > CLOUD_WIDTH - 36 - w / 2) centerX = Math.max(36 + w / 2, s.lastSafeCloudCenterX - 120);
      const nx = Math.max(28, Math.min(CLOUD_WIDTH - w - 28, centerX - w / 2));

      let kind: CloudKind = 'fluffy';
      const roll = r();
      if (alt > 60 && roll < 0.22) kind = 'moving';
      else if (roll >= 0.22 && roll < 0.35) kind = 'spring';
      else if (alt > 120 && roll >= 0.35 && roll < 0.48) kind = 'crumble';

      s.clouds.push({
        id: s.idSeq++,
        kind,
        x: nx,
        y: ny,
        w,
        h: 22,
        vx: kind === 'moving' ? (r() < 0.5 ? -1 : 1) * (82 + Math.min(85, alt * 0.06)) : 0,
        broken: false,
        bounceAnim: 0,
      });

      if (kind !== 'crumble') {
        s.lastSafeCloudCenterX = nx + w / 2;
      } else {
        // Guarantee a nearby reachable solid cloud whenever spawning a crumbling cloud
        const safeShift = nx + w / 2 < CLOUD_WIDTH / 2 ? 155 : -155;
        const safeX = Math.max(28, Math.min(CLOUD_WIDTH - 138, nx + safeShift));
        s.clouds.push({
          id: s.idSeq++,
          kind: 'fluffy',
          x: safeX,
          y: ny + (r() - 0.5) * 16,
          w: 112,
          h: 22,
          vx: 0,
          broken: false,
          bounceAnim: 0,
        });
        s.lastSafeCloudCenterX = safeX + 56;
      }

      if (kind !== 'crumble') {
        const itemRoll = r();
        if (itemRoll < 0.36) {
          s.items.push({
            id: s.idSeq++,
            kind: 'feather',
            x: nx + w / 2,
            y: ny - 34,
            radius: 14,
            bobPhase: r() * Math.PI * 2,
            collected: false,
          });
        } else if (itemRoll < 0.58) {
          s.items.push({
            id: s.idSeq++,
            kind: 'coin',
            x: nx + w / 2,
            y: ny - 32,
            radius: 12,
            bobPhase: r() * Math.PI * 2,
            collected: false,
          });
        } else if (itemRoll < 0.65) {
          s.items.push({
            id: s.idSeq++,
            kind: r() < 0.55 ? 'balloon' : 'shield',
            x: nx + w / 2,
            y: ny - 36,
            radius: 15,
            bobPhase: r() * Math.PI * 2,
            collected: false,
          });
        }
      }

      s.highestSpawnedY = ny;
    }
  }, []);

  const resetSimulation = useCallback(() => {
    const s = simRef.current;
    s.rng = dailyRef.current
      ? createSeededRng(getDateSeed(`cloud-jumper-${getTodayDateString()}`))
      : Math.random;

    s.playerX = CLOUD_WIDTH / 2;
    s.playerY = CLOUD_HEIGHT - 85;
    s.playerVx = 0;
    s.playerVy = BOUNCE_VY * 0.9;
    s.facing = 1;
    s.cameraY = 0;
    s.startY = CLOUD_HEIGHT - 85;
    s.highestY = CLOUD_HEIGHT - 85;
    s.highestSpawnedY = CLOUD_HEIGHT - 80;
    s.lastSafeCloudCenterX = CLOUD_WIDTH / 2;
    s.altitudeScore = 0;
    s.bonusScore = 0;
    s.coinsThisRun = 0;
    s.combo = 1;
    s.feathersGrabbed = 0;
    s.hasShield = false;
    s.balloonTimer = 0;
    s.elapsedTime = 0;
    s.hurtFalling = false;
    s.clouds = [
      {
        id: s.idSeq++,
        kind: 'fluffy',
        x: CLOUD_WIDTH / 2 - 105,
        y: CLOUD_HEIGHT - 64,
        w: 210,
        h: 24,
        vx: 0,
        broken: false,
        bounceAnim: 0,
      },
    ];
    s.items = [];
    s.particles = [];
    s.floatTexts = [];
    inputRef.current = {
      left: false,
      right: false,
      tapLeftTimer: 0,
      tapRightTimer: 0,
      dragActive: false,
      dragTargetX: CLOUD_WIDTH / 2,
    };

    generateCloudsUpTo(-CLOUD_HEIGHT);

    setScore(0);
    setRunCoins(0);
    setCombo(1);
    setAltitudeM(0);
    setSkyZone('morning');
    setHasShield(false);
    setIsNewBest(false);
    setEarnedBadges([]);
    setDailyWonNow(false);
  }, [generateCloudsUpTo]);

  const startGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('cloud-jumper');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const restartGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('cloud-jumper');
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
      sound.startMusic('cloud-jumper');
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  useEffect(() => {
    return () => sound.stopMusic();
  }, []);

  // Keyboard Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        inputRef.current.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        inputRef.current.right = true;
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

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') inputRef.current.left = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') inputRef.current.right = false;
    };

    const onBlur = () => {
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.dragActive = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [restartGame, startGame, togglePause]);

  // Main 60FPS Game Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;
    let lastTime = performance.now();
    let hudAccum = 0;

    const finishRun = () => {
      const s = simRef.current;
      sound.stopMusic();
      const totalScore = Math.floor(s.altitudeScore) + s.bonusScore;
      const stars = computeStars(totalScore);
      const res = recordRunResult({
        gameId: 'cloud-jumper',
        score: totalScore,
        coinsEarned: s.coinsThisRun,
        starsEarned: stars,
        nearMissCount: s.feathersGrabbed,
        isDailyChallenge: dailyRef.current,
        dailyTargetScore: DAILY_TARGET_SCORE,
      });
      if (res.isNewBest) sound.play('record');
      setScore(totalScore);
      setIsNewBest(res.isNewBest);
      setEarnedBadges(res.newlyUnlockedAchievements);
      setDailyWonNow(res.dailyChallengeWonNow);
      setSaveData(res.save);
      stateRef.current = 'GAME_OVER';
      setGameState('GAME_OVER');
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
        s.playerY = CLOUD_HEIGHT - 95 - Math.abs(Math.sin(s.elapsedTime * 3.5)) * 70;
      } else if (currentState === 'PLAYING') {
        s.elapsedTime += dt;

        // Horizontal steering (continuous holds + quick tap/click pulse)
        if (inputRef.current.tapLeftTimer > 0) {
          inputRef.current.tapLeftTimer = Math.max(0, inputRef.current.tapLeftTimer - dt);
        }
        if (inputRef.current.tapRightTimer > 0) {
          inputRef.current.tapRightTimer = Math.max(0, inputRef.current.tapRightTimer - dt);
        }
        const leftActive = inputRef.current.left || inputRef.current.tapLeftTimer > 0;
        const rightActive = inputRef.current.right || inputRef.current.tapRightTimer > 0;
        let dir = (rightActive ? 1 : 0) - (leftActive ? 1 : 0);
        if (inputRef.current.dragActive) {
          const dx = inputRef.current.dragTargetX - s.playerX;
          dir = Math.abs(dx) > 10 ? Math.max(-1, Math.min(1, dx / 70)) : 0;
        }
        const targetVx = dir * STEER_SPEED;
        s.playerVx += (targetVx - s.playerVx) * Math.min(1, dt * 16);
        if (Math.abs(dir) > 0.1) s.facing = dir > 0 ? 1 : -1;

        s.playerX += s.playerVx * dt;
        // Seamless Sky Edge Screen Wrap!
        if (s.playerX < -22) s.playerX = CLOUD_WIDTH + 22;
        else if (s.playerX > CLOUD_WIDTH + 22) s.playerX = -22;

        // Balloon boost or standard gravity
        if (s.balloonTimer > 0) {
          s.balloonTimer = Math.max(0, s.balloonTimer - dt);
          s.playerVy = -680;
        } else {
          s.playerVy += GRAVITY * dt;
        }

        const prevY = s.playerY;
        s.playerY += s.playerVy * dt;

        // Track maximum altitude climbed
        if (s.playerY < s.highestY) {
          s.highestY = s.playerY;
          s.altitudeScore = Math.max(0, Math.floor((s.startY - s.highestY) * 0.25));
        }

        // Smooth camera upward scroll (follows highest 38% line of screen)
        const targetCamY = s.playerY - CLOUD_HEIGHT * 0.4;
        if (targetCamY < s.cameraY) {
          s.cameraY += (targetCamY - s.cameraY) * Math.min(1, dt * 10);
        }

        generateCloudsUpTo(s.cameraY - CLOUD_HEIGHT);

        // Moving clouds & Cloud bounce collisions (when falling)
        for (const c of s.clouds) {
          if (c.bounceAnim > 0) c.bounceAnim = Math.max(0, c.bounceAnim - dt);
          if (c.kind === 'moving' && !c.broken) {
            c.x += c.vx * dt;
            if (c.x < 16) {
              c.x = 16;
              c.vx = Math.abs(c.vx);
            } else if (c.x + c.w > CLOUD_WIDTH - 16) {
              c.x = CLOUD_WIDTH - 16 - c.w;
              c.vx = -Math.abs(c.vx);
            }
          }

          if (
            !c.broken &&
            s.playerVy > 0 &&
            prevY <= c.y + 14 &&
            s.playerY >= c.y &&
            s.playerX + 22 > c.x &&
            s.playerX - 22 < c.x + c.w
          ) {
            if (c.kind === 'crumble') {
              c.broken = true;
              sound.play('whoosh');
              spawnPuff(c.x + c.w / 2, c.y + 8, '#CBD5E1', 9);
            } else if (c.kind === 'spring') {
              s.playerY = c.y;
              s.playerVy = SPRING_VY;
              c.bounceAnim = 0.25;
              s.combo = Math.min(5, s.combo + 1);
              sound.play('bounce');
              spawnPuff(s.playerX, c.y, '#F472B6', 8);
              addFloat(s.playerX, c.y - 24, 'Spring Boost!', '#EC4899');
            } else {
              s.playerY = c.y;
              s.playerVy = BOUNCE_VY;
              c.bounceAnim = 0.2;
              sound.play('boing');
              spawnPuff(s.playerX, c.y, '#FFFFFF', 5);
            }
          }
        }
        s.clouds = s.clouds.filter((c) => c.y - s.cameraY < CLOUD_HEIGHT + 90);

        // Collectibles
        for (const item of s.items) {
          if (item.collected) continue;
          if (Math.hypot(s.playerX - item.x, s.playerY - 24 - item.y) < 34) {
            item.collected = true;
            if (item.kind === 'feather') {
              s.feathersGrabbed += 1;
              s.combo = Math.min(5, s.combo + 1);
              const pts = 30 * s.combo;
              s.bonusScore += pts;
              sound.playCombo(s.combo);
              addFloat(item.x, item.y - 14, `Feather! +${pts}`, '#FACC15');
              spawnPuff(item.x, item.y, '#FACC15', 7);
            } else if (item.kind === 'coin') {
              s.coinsThisRun += 1;
              s.bonusScore += 15;
              sound.play('coin');
              spawnPuff(item.x, item.y, '#FDE047', 5);
            } else if (item.kind === 'balloon') {
              s.balloonTimer = 1.9;
              sound.play('powerup');
              addFloat(item.x, item.y - 16, 'Balloon Lift!', '#FB7185');
              spawnPuff(item.x, item.y, '#FB7185', 9);
            } else if (item.kind === 'shield') {
              s.hasShield = true;
              setHasShield(true);
              sound.play('powerup');
              addFloat(item.x, item.y - 16, 'Cloud Shield!', '#38BDF8');
              spawnPuff(item.x, item.y, '#38BDF8', 8);
            }
          }
        }
        s.items = s.items.filter((i) => !i.collected && i.y - s.cameraY < CLOUD_HEIGHT + 80);

        // Bottom Sky Boundary Check (Bubble Shield saves once!)
        if (s.playerY - s.cameraY > CLOUD_HEIGHT + 42) {
          if (s.hasShield) {
            s.hasShield = false;
            setHasShield(false);
            s.playerY = s.cameraY + CLOUD_HEIGHT - 40;
            s.playerVy = SPRING_VY * 1.05;
            sound.play('shieldBreak');
            addFloat(s.playerX, s.playerY - 40, 'Shield Saved!', '#38BDF8');
            spawnPuff(s.playerX, s.playerY, '#38BDF8', 12);
          } else {
            sound.play('bump');
            finishRun();
          }
        }

        // Particles & Floating Texts
        for (const p of s.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 320 * dt;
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
          const alt = Math.max(0, Math.floor((s.startY - s.highestY) * 0.12));
          setScore(s.altitudeScore + s.bonusScore);
          setRunCoins(s.coinsThisRun);
          setCombo(s.combo);
          setAltitudeM(alt);
          setSkyZone(getSkyZone(alt));
        }
      }

      // Render Frame
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(CLOUD_WIDTH * dpr);
      const targetH = Math.round(CLOUD_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const alt = Math.max(0, Math.floor((s.startY - s.highestY) * 0.12));
      drawSkyBackdrop(ctx, getSkyZone(alt), s.cameraY, s.elapsedTime);
      for (const c of s.clouds) drawCloudPlatform(ctx, c, s.cameraY);
      for (const item of s.items) drawSkyCollectible(ctx, item, s.cameraY, s.elapsedTime);

      drawCloudPlayer(
        ctx,
        saveRef.current.selectedCharacter,
        s.playerX,
        s.playerY,
        s.playerVy,
        s.facing,
        s.cameraY,
        s.elapsedTime,
        saveRef.current.equippedAccessories,
        s.hasShield,
        s.balloonTimer,
        s.hurtFalling || currentState === 'GAME_OVER',
      );

      drawCloudParticles(ctx, s.particles, s.cameraY);
      drawCloudFloatTexts(ctx, s.floatTexts, s.cameraY);

      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [addFloat, computeStars, generateCloudsUpTo, spawnPuff]);

  const updateDragFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    inputRef.current.dragTargetX = ((e.clientX - rect.left) / rect.width) * CLOUD_WIDTH;
  };

  const activeCritter = getCritterProfile(saveData.selectedCharacter);
  const currentStars = computeStars(score);
  const nextUnlock = getNextUnlockTarget(saveData);
  const zoneLabels: Record<SkyZone, string> = {
    morning: 'Morning Sky',
    sunset: 'Sunset Clouds',
    twilight: 'Starry Twilight',
    cosmic: 'Cosmic Sky',
  };

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['cloud-jumper'] ?? 0}
      coins={saveData.coins + (gameState === 'PLAYING' ? runCoins : 0)}
      combo={combo}
      starsEarned={currentStars}
      extraHud={
        <>
          <span aria-hidden="true" className="text-[#8C7A6B] hidden md:inline">·</span>
          <span className="hidden md:inline text-[#0369A1]">{altitudeM}m · {zoneLabels[skyZone]}</span>
        </>
      }
      onStart={startGame}
      onPauseToggle={togglePause}
      onRestart={restartGame}
      onHome={onHome}
    >
      {/* Active Shield indicator */}
      {gameState === 'PLAYING' && hasShield && (
        <div className="mb-2 flex items-center gap-2 text-sm font-bold text-[#0284C7]">
          <Shield className="w-4 h-4" />
          <span>Cloud Bubble Shield Ready</span>
        </div>
      )}

      {/* Stage */}
      <div className="relative cartoon-card overflow-hidden bg-[#7DD3FC]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            if (stateRef.current !== 'PLAYING') return;
            sound.unlockAudio();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore synthetic pointer events
            }
            inputRef.current.dragActive = true;
            updateDragFromPointer(e);
          }}
          onPointerMove={(e) => {
            if (!inputRef.current.dragActive) return;
            updateDragFromPointer(e);
          }}
          onPointerUp={() => {
            inputRef.current.dragActive = false;
          }}
          onPointerCancel={() => {
            inputRef.current.dragActive = false;
          }}
          onLostPointerCapture={() => {
            inputRef.current.dragActive = false;
          }}
          className="block w-full max-w-2xl aspect-[680/580] max-h-[56vh] mx-auto touch-none select-none cursor-pointer"
          aria-label="Cloud Jumper game canvas"
        />

        {/* TITLE OVERLAY */}
        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 bg-[#0F172A]/35 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-md w-full text-center">
              <div className="flex justify-center mb-2">
                <CritterSprite
                  characterId={saveData.selectedCharacter}
                  anim="happy"
                  size={84}
                  accessories={saveData.equippedAccessories}
                />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mb-1">
                Cloud Jumper with {activeCritter.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-4">
                Steer left &amp; right across bouncy, moving, and spring clouds. Grab balloons &amp; golden feathers on your way to Cosmic Sky!
              </p>

              <div className="grid grid-cols-2 gap-2 p-1 bg-[#F3EFE6] rounded-xl border-2 border-[#2B1E1A] mb-4">
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setDailyMode(false);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                    !dailyMode ? 'bg-white text-[#2B1E1A] shadow-sm' : 'text-[#5C4D44]'
                  }`}
                >
                  Endless Climb
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.unlockAudio();
                    sound.play('pop');
                    setDailyMode(true);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                    dailyMode ? 'bg-[#FACC15] text-[#2B1E1A] shadow-sm' : 'text-[#5C4D44]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Daily ({DAILY_TARGET_SCORE}pt Goal)
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={startGame}
                  className="cartoon-btn flex-1 min-h-[52px] bg-[#0EA5E9] hover:bg-[#0284C7] text-white font-display text-lg font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>{dailyMode ? 'Start Daily' : 'Start Climb'}</span>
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
          <div className="absolute inset-0 z-20 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="cartoon-card bg-[#FFFDF7] p-6 max-w-sm w-full text-center">
              <h2 className="font-display text-2xl font-bold mb-2">Cloud Break</h2>
              <p className="text-sm text-[#5C4D44] mb-5">
                {activeCritter.name} is resting on a soft puff at {altitudeM}m.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#0EA5E9] hover:bg-[#0284C7] text-white font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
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
                {isNewBest ? 'New Sky Record!' : dailyWonNow ? 'Daily Climb Won!' : 'Tumbled Through a Cloud!'}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Reached {altitudeM}m · {zoneLabels[skyZone]} · Coins: +{runCoins}
              </p>

              <div className="grid grid-cols-3 gap-2 mb-4 p-3 rounded-2xl bg-[#F8F4EC] border-2 border-[#2B1E1A] font-mono tabular-nums">
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
                  <div className="text-lg font-bold">{score}</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Height</div>
                  <div className="text-lg font-bold text-[#0284C7]">{altitudeM}m</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Best</div>
                  <div className="text-lg font-bold text-[#059669]">
                    {saveData.highScores['cloud-jumper'] ?? score}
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
                  className="cartoon-btn flex-1 min-h-[50px] bg-[#0EA5E9] hover:bg-[#0284C7] text-white font-display text-base font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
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

      {/* Big Thumb-Friendly Left / Right Controls */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 relative z-10">
        <div className="flex items-center gap-3 w-full sm:w-auto flex-1">
          <button
            type="button"
            onPointerDown={(e) => {
              sound.unlockAudio();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore synthetic pointer events
              }
              inputRef.current.left = true;
              inputRef.current.tapLeftTimer = 0.18;
              inputRef.current.tapRightTimer = 0;
            }}
            onPointerUp={() => {
              inputRef.current.left = false;
            }}
            onPointerCancel={() => {
              inputRef.current.left = false;
            }}
            onLostPointerCapture={() => {
              inputRef.current.left = false;
            }}
            onClick={() => {
              sound.unlockAudio();
              inputRef.current.tapLeftTimer = 0.18;
              inputRef.current.tapRightTimer = 0;
            }}
            className="cartoon-btn flex-1 min-h-[64px] bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#2B1E1A] px-8 py-4 rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-6 h-6 pointer-events-none" />
            <span className="pointer-events-none">Steer Left</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              sound.unlockAudio();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore synthetic pointer events
              }
              inputRef.current.right = true;
              inputRef.current.tapRightTimer = 0.18;
              inputRef.current.tapLeftTimer = 0;
            }}
            onPointerUp={() => {
              inputRef.current.right = false;
            }}
            onPointerCancel={() => {
              inputRef.current.right = false;
            }}
            onLostPointerCapture={() => {
              inputRef.current.right = false;
            }}
            onClick={() => {
              sound.unlockAudio();
              inputRef.current.tapRightTimer = 0.18;
              inputRef.current.tapLeftTimer = 0;
            }}
            className="cartoon-btn flex-1 min-h-[64px] bg-[#FDE047] hover:bg-[#FACC15] text-[#2B1E1A] px-8 py-4 rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer whitespace-nowrap"
          >
            <span className="pointer-events-none">Steer Right</span>
            <ArrowRight className="w-6 h-6 pointer-events-none" />
          </button>
        </div>

        <p className="hidden md:flex items-center gap-1.5 text-sm font-semibold text-[#5C4D44]">
          <Cloud className="w-4 h-4 text-[#0284C7]" />
          <span>Left/Right Keys or Drag to steer · Edges wrap around!</span>
        </p>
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
