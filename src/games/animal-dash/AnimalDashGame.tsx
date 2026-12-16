import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Calendar, Play, RotateCcw, Shield, Shirt, Sparkles, Star } from 'lucide-react';
import { CritterLockerModal } from '../../shared/components/CritterLockerModal';
import { CritterSprite } from '../../shared/components/CritterSprite';
import { GameShell } from '../../shared/components/GameShell';
import { attachRunnerTouchControls } from '../../shared/controls';
import { CRITTER_CAST, getCritterProfile } from '../../shared/critters/catalog';
import { getGameMeta } from '../../shared/gameRegistry';
import { sound } from '../../shared/sound';
import {
  createSeededRng,
  getDateSeed,
  getNextUnlockTarget,
  getTodayDateString,
  loadSaveData,
  recordRunResult,
  selectCharacter,
} from '../../shared/storage';
import type { AchievementDef, CritterAnimState, CritterSaveData, GameState } from '../../shared/types';
import {
  DASH_GROUND_Y,
  DASH_HEIGHT,
  DASH_WIDTH,
  drawDashBackdrop,
  drawDashCollectible,
  drawDashFloatTexts,
  drawDashObstacle,
  drawDashParticles,
  drawDashPlayer,
  getBiomeForDistance,
} from './renderer';
import type {
  DashBiome,
  DashCollectible,
  DashFloatText,
  DashObstacle,
  DashObstacleKind,
  DashParticle,
  DashPowerupKind,
} from './types';

interface AnimalDashGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const PLAYER_X = 165;
const GRAVITY = 1950;
const JUMP_VY = -730;
const DOUBLE_JUMP_VY = -660;
const DAILY_TARGET_SCORE = 450;

export const AnimalDashGame: React.FC<AnimalDashGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('animal-dash');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [combo, setCombo] = useState(1);
  const [biome, setBiome] = useState<DashBiome>('day');
  const [powerups, setPowerups] = useState<{ shield: boolean; magnet: number; slow: number }>({
    shield: false,
    magnet: 0,
    slow: 0,
  });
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

  const simRef = useRef({
    playerY: DASH_GROUND_Y,
    playerVy: 0,
    jumpsUsed: 0,
    ducking: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    anim: 'idle' as CritterAnimState,
    hurtTimer: 0,
    invulnTimer: 0,
    hasShield: false,
    magnetTimer: 0,
    slowTimer: 0,
    speed: 350,
    scrollX: 0,
    distanceScore: 0,
    bonusScore: 0,
    coinsThisRun: 0,
    combo: 1,
    nearMissCount: 0,
    spawnTimer: 1.0,
    stepTimer: 0,
    elapsedTime: 0,
    idSeq: 1,
    rng: Math.random,
    obstacles: [] as DashObstacle[],
    collectibles: [] as DashCollectible[],
    particles: [] as DashParticle[],
    floatTexts: [] as DashFloatText[],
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

  const spawnDust = useCallback((x: number, y: number, color: string, count: number) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      s.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 180,
        vy: -40 - Math.random() * 140,
        life: 0.4 + Math.random() * 0.25,
        maxLife: 0.65,
        size: 3.5 + Math.random() * 3,
        color,
      });
    }
  }, []);

  const addFloat = useCallback((x: number, y: number, text: string, color: string) => {
    simRef.current.floatTexts.push({
      x,
      y,
      vy: -45,
      text,
      color,
      life: 1.0,
      maxLife: 1.0,
    });
  }, []);

  const resetSimulation = useCallback(() => {
    const s = simRef.current;
    s.rng = dailyRef.current
      ? createSeededRng(getDateSeed(`animal-dash-${getTodayDateString()}`))
      : Math.random;
    s.playerY = DASH_GROUND_Y;
    s.playerVy = 0;
    s.jumpsUsed = 0;
    s.ducking = false;
    s.coyoteTimer = 0;
    s.jumpBufferTimer = 0;
    s.anim = 'run';
    s.hurtTimer = 0;
    s.invulnTimer = 0;
    s.hasShield = false;
    s.magnetTimer = 0;
    s.slowTimer = 0;
    s.speed = 355;
    s.scrollX = 0;
    s.distanceScore = 0;
    s.bonusScore = 0;
    s.coinsThisRun = 0;
    s.combo = 1;
    s.nearMissCount = 0;
    s.spawnTimer = 0.9;
    s.stepTimer = 0;
    s.elapsedTime = 0;
    s.obstacles = [];
    s.collectibles = [];
    s.particles = [];
    s.floatTexts = [];

    setScore(0);
    setRunCoins(0);
    setCombo(1);
    setBiome('day');
    setPowerups({ shield: false, magnet: 0, slow: 0 });
    setIsNewBest(false);
    setEarnedBadges([]);
    setDailyWonNow(false);
  }, []);

  const startGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('animal-dash');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const restartGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('animal-dash');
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
      sound.startMusic('animal-dash');
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  const triggerJump = useCallback(() => {
    if (stateRef.current === 'TITLE_MENU') {
      startGame();
      return;
    }
    if (stateRef.current !== 'PLAYING') return;
    const s = simRef.current;
    s.ducking = false;
    if (s.playerY >= DASH_GROUND_Y - 2 || s.coyoteTimer > 0) {
      s.playerVy = JUMP_VY;
      s.jumpsUsed = 1;
      s.coyoteTimer = 0;
      sound.play('boing');
      spawnDust(PLAYER_X, DASH_GROUND_Y, '#FEF08A', 6);
    } else if (s.jumpsUsed < 2) {
      s.playerVy = DOUBLE_JUMP_VY;
      s.jumpsUsed = 2;
      sound.play('doubleJump');
      spawnDust(PLAYER_X, s.playerY - 12, '#FFFFFF', 7);
    } else {
      s.jumpBufferTimer = 0.14;
    }
  }, [spawnDust, startGame]);

  const setDuck = useCallback((down: boolean) => {
    const s = simRef.current;
    if (down && stateRef.current === 'PLAYING' && !s.ducking) {
      sound.play('whoosh');
      if (s.playerY < DASH_GROUND_Y - 4) {
        s.playerVy = Math.max(s.playerVy, 480);
      }
    }
    s.ducking = down;
  }, []);

  useEffect(() => {
    return () => sound.stopMusic();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return attachRunnerTouchControls(canvas, {
      onTapOrSwipeUp: triggerJump,
      onSwipeDownStart: () => setDuck(true),
      onSwipeDownEnd: () => setDuck(false),
    });
  }, [setDuck, triggerJump]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (stateRef.current === 'GAME_OVER') {
          restartGame();
        } else {
          triggerJump();
        }
      } else if (e.code === 'Enter' && stateRef.current === 'GAME_OVER') {
        e.preventDefault();
        restartGame();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setDuck(true);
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
      if (e.code === 'ArrowDown' || e.code === 'KeyS') setDuck(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [restartGame, setDuck, togglePause, triggerJump]);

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
      const totalScore = Math.floor(s.distanceScore) + s.bonusScore;
      const stars = computeStars(totalScore);
      const res = recordRunResult({
        gameId: 'animal-dash',
        score: totalScore,
        coinsEarned: s.coinsThisRun,
        starsEarned: stars,
        nearMissCount: s.nearMissCount,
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

    const spawnWave = () => {
      const s = simRef.current;
      const r = s.rng;
      const kindRoll = r();
      let kind: DashObstacleKind = 'log';
      if (kindRoll < 0.28) kind = 'log';
      else if (kindRoll < 0.54) kind = 'turtle';
      else if (kindRoll < 0.78) kind = 'hedgehog';
      else kind = 'bird';

      const w = kind === 'log' ? 56 : kind === 'bird' ? 44 : 48;
      const h = kind === 'bird' ? 32 : kind === 'log' ? 38 : 36;
      const y = kind === 'bird' ? (r() < 0.65 ? DASH_GROUND_Y - 76 : DASH_GROUND_Y - 122) : DASH_GROUND_Y - h;

      s.obstacles.push({
        id: s.idSeq++,
        kind,
        x: DASH_WIDTH + 40,
        y,
        w,
        h,
        passed: false,
        nearMissChecked: false,
        flapPhase: r() * Math.PI * 2,
      });

      // Collectible arc or power-up
      const cRoll = r();
      if (cRoll < 0.65) {
        const count = 2 + Math.floor(r() * 3);
        for (let i = 0; i < count; i++) {
          s.collectibles.push({
            id: s.idSeq++,
            kind: i === count - 1 && r() < 0.35 ? 'star' : 'coin',
            x: DASH_WIDTH + 60 + i * 38,
            y: y - 52 - Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 32,
            radius: 14,
            bobPhase: r() * Math.PI * 2,
            collected: false,
          });
        }
      } else if (cRoll < 0.8) {
        const pKinds: DashPowerupKind[] = ['magnet', 'shield', 'slow'];
        s.collectibles.push({
          id: s.idSeq++,
          kind: pKinds[Math.floor(r() * pKinds.length)],
          x: DASH_WIDTH + 160,
          y: DASH_GROUND_Y - 98,
          radius: 17,
          bobPhase: r() * Math.PI * 2,
          collected: false,
        });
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
        s.scrollX += 110 * dt;
        s.anim = 'idle';
      } else if (currentState === 'PLAYING') {
        s.elapsedTime += dt;
        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        if (s.hurtTimer > 0) s.hurtTimer = Math.max(0, s.hurtTimer - dt);
        if (s.magnetTimer > 0) s.magnetTimer = Math.max(0, s.magnetTimer - dt);
        if (s.slowTimer > 0) s.slowTimer = Math.max(0, s.slowTimer - dt);

        const timeScale = s.slowTimer > 0 ? 0.65 : 1;
        const distMult = 1 + Math.min(0.85, s.distanceScore / 900);
        s.speed = (360 + distMult * 150) * timeScale;
        s.scrollX += s.speed * dt;
        s.distanceScore += (s.speed * dt) / 28;

        // Player jump physics
        if (s.playerY >= DASH_GROUND_Y - 1) {
          s.coyoteTimer = 0.09;
        } else {
          s.coyoteTimer = Math.max(0, s.coyoteTimer - dt);
        }
        if (s.jumpBufferTimer > 0) s.jumpBufferTimer = Math.max(0, s.jumpBufferTimer - dt);

        s.playerVy += GRAVITY * dt;
        s.playerY += s.playerVy * dt;
        if (s.playerY >= DASH_GROUND_Y) {
          s.playerY = DASH_GROUND_Y;
          s.playerVy = 0;
          s.jumpsUsed = 0;
          if (s.jumpBufferTimer > 0) {
            s.jumpBufferTimer = 0;
            s.playerVy = JUMP_VY;
            s.jumpsUsed = 1;
            sound.play('boing');
          }
        }

        if (s.hurtTimer > 0) s.anim = 'hurt';
        else if (s.playerY < DASH_GROUND_Y - 3) s.anim = 'jump';
        else if (s.ducking) s.anim = 'duck';
        else s.anim = 'run';

        if (s.playerY >= DASH_GROUND_Y - 1 && !s.ducking) {
          s.stepTimer -= dt;
          if (s.stepTimer <= 0) {
            s.stepTimer = 0.24;
            sound.play('footstep');
          }
        }

        s.spawnTimer -= dt * timeScale;
        if (s.spawnTimer <= 0) {
          spawnWave();
          s.spawnTimer = Math.max(0.78, 1.35 - Math.min(0.45, s.distanceScore / 1400)) + s.rng() * 0.45;
        }

        const pTop = s.ducking && s.playerY >= DASH_GROUND_Y - 4 ? s.playerY - 34 : s.playerY - 52;
        const pBox = { x: PLAYER_X - 16, y: pTop, w: 32, h: s.playerY - pTop - 2 };

        for (const obs of s.obstacles) {
          obs.x -= s.speed * dt;
          const oBox = { x: obs.x + 6, y: obs.y + 6, w: obs.w - 12, h: obs.h - 10 };

          const hit =
            pBox.x < oBox.x + oBox.w &&
            pBox.x + pBox.w > oBox.x &&
            pBox.y < oBox.y + oBox.h &&
            pBox.y + pBox.h > oBox.y;

          if (hit && s.invulnTimer <= 0) {
            if (s.hasShield) {
              s.hasShield = false;
              s.invulnTimer = 1.2;
              sound.play('shieldBreak');
              addFloat(PLAYER_X, s.playerY - 64, 'Shield Saved!', '#38BDF8');
              spawnDust(PLAYER_X, s.playerY - 28, '#38BDF8', 10);
            } else {
              sound.play('bump');
              s.anim = 'hurt';
              finishRun();
              break;
            }
          }

          if (!obs.passed && obs.x + obs.w < PLAYER_X - 18) {
            obs.passed = true;
            if (!obs.nearMissChecked) {
              obs.nearMissChecked = true;
              const clearance = Math.abs(s.playerY - obs.y);
              if (clearance < 26 || (obs.kind === 'bird' && s.ducking)) {
                s.nearMissCount += 1;
                s.combo = Math.min(5, s.combo + 1);
                const pts = 25 * s.combo;
                s.bonusScore += pts;
                sound.playCombo(s.combo);
                addFloat(PLAYER_X, s.playerY - 68, `Close Shave! +${pts}`, '#FB7185');
              }
            }
          }
        }
        s.obstacles = s.obstacles.filter((o) => o.x + o.w > -60);

        for (const col of s.collectibles) {
          if (col.collected) continue;
          col.x -= s.speed * dt;
          if (s.magnetTimer > 0 && (col.kind === 'coin' || col.kind === 'star')) {
            const dx = PLAYER_X - col.x;
            const dy = s.playerY - 28 - col.y;
            const d = Math.hypot(dx, dy);
            if (d < 230 && d > 1) {
              col.x += (dx / d) * 480 * dt;
              col.y += (dy / d) * 480 * dt;
            }
          }
          if (Math.hypot(PLAYER_X - col.x, s.playerY - 28 - col.y) < 34) {
            col.collected = true;
            if (col.kind === 'coin') {
              s.coinsThisRun += 1;
              s.bonusScore += 15;
              sound.play('coin');
            } else if (col.kind === 'star') {
              s.coinsThisRun += 2;
              s.bonusScore += 35 * s.combo;
              sound.playCombo(s.combo);
              addFloat(col.x, col.y - 16, `Star! +${35 * s.combo}`, '#FACC15');
            } else if (col.kind === 'magnet') {
              s.magnetTimer = 6.5;
              sound.play('powerup');
              addFloat(col.x, col.y - 16, 'Coin Magnet!', '#EF4444');
            } else if (col.kind === 'shield') {
              s.hasShield = true;
              sound.play('powerup');
              addFloat(col.x, col.y - 16, 'Bubble Shield!', '#38BDF8');
            } else if (col.kind === 'slow') {
              s.slowTimer = 5.0;
              sound.play('powerup');
              addFloat(col.x, col.y - 16, 'Slow-Time!', '#A78BFA');
            }
            spawnDust(col.x, col.y, '#FDE047', 6);
          }
        }
        s.collectibles = s.collectibles.filter((c) => !c.collected && c.x > -60);

        for (const p of s.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 400 * dt;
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
          setScore(Math.floor(s.distanceScore) + s.bonusScore);
          setRunCoins(s.coinsThisRun);
          setCombo(s.combo);
          setBiome(getBiomeForDistance(s.distanceScore));
          setPowerups({ shield: s.hasShield, magnet: s.magnetTimer, slow: s.slowTimer });
        }
      }

      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(DASH_WIDTH * dpr);
      const targetH = Math.round(DASH_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      drawDashBackdrop(ctx, getBiomeForDistance(s.distanceScore), s.scrollX, s.elapsedTime);
      for (const col of s.collectibles) drawDashCollectible(ctx, col, s.elapsedTime);
      for (const obs of s.obstacles) drawDashObstacle(ctx, obs, s.elapsedTime);
      drawDashPlayer(
        ctx,
        saveRef.current.selectedCharacter,
        PLAYER_X,
        s.playerY,
        s.anim,
        s.elapsedTime,
        saveRef.current.equippedAccessories,
        s.hasShield,
        s.magnetTimer > 0,
        s.invulnTimer,
      );
      drawDashParticles(ctx, s.particles);
      drawDashFloatTexts(ctx, s.floatTexts);
      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [addFloat, computeStars, spawnDust]);

  const activeCritter = getCritterProfile(saveData.selectedCharacter);
  const currentStars = computeStars(score);
  const nextUnlock = getNextUnlockTarget(saveData);

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['animal-dash'] ?? 0}
      coins={saveData.coins + (gameState === 'PLAYING' ? runCoins : 0)}
      combo={combo}
      starsEarned={currentStars}
      extraHud={
        <>
          <span aria-hidden="true" className="text-[#8C7A6B] hidden md:inline">·</span>
          <span className="hidden md:inline capitalize text-[#059669]">{biome} Trail</span>
        </>
      }
      onStart={startGame}
      onPauseToggle={togglePause}
      onRestart={restartGame}
      onHome={onHome}
    >
      {gameState === 'PLAYING' && (powerups.shield || powerups.magnet > 0 || powerups.slow > 0) && (
        <div className="mb-2 flex flex-wrap items-center gap-3 text-sm font-bold">
          {powerups.shield && (
            <span className="inline-flex items-center gap-1 text-[#0284C7]">
              <Shield className="w-4 h-4" /> Bubble Shield Ready
            </span>
          )}
          {powerups.magnet > 0 && (
            <span className="inline-flex items-center gap-1 text-[#DC2626]">
              <Sparkles className="w-4 h-4" /> Magnet {powerups.magnet.toFixed(1)}s
            </span>
          )}
          {powerups.slow > 0 && (
            <span className="inline-flex items-center gap-1 text-[#7C3AED]">
              <Sparkles className="w-4 h-4" /> Slow-Time {powerups.slow.toFixed(1)}s
            </span>
          )}
        </div>
      )}

      <div className="relative cartoon-card overflow-hidden bg-[#7DD3FC]">
        <canvas
          ref={canvasRef}
          className="block w-full aspect-[960/480] max-h-[65vh] mx-auto touch-none select-none cursor-pointer"
          aria-label="Animal Dash game canvas"
        />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#0F172A]/35 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-lg w-full text-center">
              <div className="flex justify-center mb-2">
                <CritterSprite
                  characterId={saveData.selectedCharacter}
                  anim="happy"
                  size={84}
                  accessories={saveData.equippedAccessories}
                />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mb-1">
                Dash with {activeCritter.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Jump, double-jump, and duck past friendly forest, snow &amp; desert obstacles!
              </p>

              {/* Quick Critter Switcher */}
              <div className="flex flex-wrap justify-center gap-2 mb-4">
                {CRITTER_CAST.filter((c) => saveData.unlockedCharacters.includes(c.id)).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      sound.unlockAudio();
                      sound.play('pop');
                      setSaveData(selectCharacter(c.id));
                    }}
                    className={`p-1.5 rounded-xl border-2 border-[#2B1E1A] cursor-pointer ${
                      saveData.selectedCharacter === c.id ? 'bg-[#ECFDF5] ring-2 ring-[#10B981]' : 'bg-white'
                    }`}
                    title={`Play as ${c.name}`}
                  >
                    <CritterSprite characterId={c.id} size={36} />
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 bg-[#F3EFE6] rounded-xl border-2 border-[#2B1E1A] mb-4">
                <button
                  type="button"
                  onClick={() => {
                    sound.play('pop');
                    setDailyMode(false);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                    !dailyMode ? 'bg-white text-[#2B1E1A] shadow-sm' : 'text-[#5C4D44]'
                  }`}
                >
                  Endless Run
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.play('pop');
                    setDailyMode(true);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1 ${
                    dailyMode ? 'bg-[#FACC15] text-[#2B1E1A] shadow-sm' : 'text-[#5C4D44]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Daily ({DAILY_TARGET_SCORE}pt)
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={startGame}
                  className="cartoon-btn flex-1 min-h-[52px] bg-[#10B981] hover:bg-[#059669] text-white font-display text-lg font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>{dailyMode ? 'Start Daily' : 'Start Dash'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.play('pop');
                    setShowLocker(true);
                  }}
                  className="cartoon-btn min-h-[52px] bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] font-bold py-3 px-5 rounded-xl text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Shirt className="w-4 h-4" />
                  <span>Wardrobe</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="cartoon-card bg-[#FFFDF7] p-6 max-w-sm w-full text-center">
              <h2 className="font-display text-2xl font-bold mb-2">Trail Break</h2>
              <p className="text-sm text-[#5C4D44] mb-5">{activeCritter.name} is catching a breath.</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#10B981] text-white font-bold rounded-xl py-2.5 cursor-pointer"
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
          <div className="absolute inset-0 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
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
                {isNewBest ? 'New Trail Record!' : dailyWonNow ? 'Daily Goal Won!' : 'Bonk! Cozy Tumble'}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Score: {score} · Coins: +{runCoins} · Best: {saveData.highScores['animal-dash'] ?? score}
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
                  className="cartoon-btn flex-1 min-h-[50px] bg-[#10B981] hover:bg-[#059669] text-white font-display font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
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

      {/* Big Thumb-Friendly Controls */}
      <div className="mt-4 flex flex-wrap items-center gap-3 relative z-10">
        <button
          type="button"
          onPointerDown={(e) => {
            sound.unlockAudio();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            setDuck(true);
          }}
          onPointerUp={() => setDuck(false)}
          onPointerCancel={() => setDuck(false)}
          onLostPointerCapture={() => setDuck(false)}
          className="cartoon-btn flex-1 min-h-[60px] bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#2B1E1A] px-6 py-3.5 rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer"
        >
          <ArrowDown className="w-6 h-6 pointer-events-none" />
          <span className="pointer-events-none">Hold Duck</span>
        </button>

        <button
          type="button"
          onPointerDown={() => {
            sound.unlockAudio();
            triggerJump();
          }}
          onKeyDown={(e) => {
            if (e.code === 'Enter') {
              e.preventDefault();
              sound.unlockAudio();
              triggerJump();
            }
          }}
          className="cartoon-btn flex-1 min-h-[60px] bg-[#4ADE80] hover:bg-[#22C55E] text-[#2B1E1A] px-6 py-3.5 rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-2 select-none touch-manipulation cursor-pointer"
        >
          <ArrowUp className="w-6 h-6 pointer-events-none" />
          <span className="pointer-events-none">Jump / 2x Jump</span>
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
