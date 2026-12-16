import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Flame,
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
import type { AchievementDef, CritterAnimState, CritterSaveData, GameState } from '../../shared/types';
import {
  drawCatchFloatTexts,
  drawCatchParticles,
  drawCritterBasket,
  drawFallingItem,
  drawOrchardBackdrop,
} from './renderer';
import {
  BASKET_W,
  BASKET_Y,
  CATCH_HEIGHT,
  CATCH_WIDTH,
  type CatchFloatText,
  type CatchParticle,
  type FallingItem,
  type FallingKind,
} from './types';

interface FruitCatchGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const MOVE_SPEED = 355;
const FEVER_TARGET = 8;
const DAILY_TARGET_SCORE = 550;

export const FruitCatchGame: React.FC<FruitCatchGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('fruit-catch');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [combo, setCombo] = useState(1);
  const [lives, setLives] = useState(3);
  const [fruitsCaught, setFruitsCaught] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [feverLeftSec, setFeverLeftSec] = useState(0);
  const [feverPct, setFeverPct] = useState(0);
  const [lifeLostLeft, setLifeLostLeft] = useState<number | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState<AchievementDef[]>([]);
  const [dailyWonNow, setDailyWonNow] = useState(false);
  const [showLocker, setShowLocker] = useState(false);

  const stateRef = useRef<GameState>('TITLE_MENU');
  const saveRef = useRef<CritterSaveData>(saveData);
  const dailyRef = useRef<boolean>(dailyMode);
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
    lifeLostRef.current = lifeLostLeft !== null;
  }, [lifeLostLeft]);

  const inputRef = useRef({
    left: false,
    right: false,
    tapLeftTimer: 0,
    tapRightTimer: 0,
    dragActive: false,
    pointerTargetX: null as number | null,
  });

  const simRef = useRef({
    playerX: CATCH_WIDTH / 2,
    facing: 1 as 1 | -1,
    lives: 3,
    score: 0,
    coinsThisRun: 0,
    fruitsCaught: 0,
    streak: 0,
    bestStreak: 0,
    combo: 1,
    feverCharge: 0,
    feverTimer: 0,
    invulnTimer: 0,
    catchBounce: 0,
    reactTimer: 0,
    critterAnim: 'idle' as CritterAnimState,
    spawnTimer: 0.55,
    lastFruitX: CATCH_WIDTH / 2,
    elapsedTime: 0,
    idSeq: 1,
    rng: Math.random,
    items: [] as FallingItem[],
    particles: [] as CatchParticle[],
    floatTexts: [] as CatchFloatText[],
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
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.45;
      const spd = 70 + Math.random() * 140;
      s.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 35,
        size: 3.5 + Math.random() * 2.5,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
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

  const resetSimulation = useCallback(() => {
    const s = simRef.current;
    s.rng = dailyRef.current
      ? createSeededRng(getDateSeed(`fruit-catch-${getTodayDateString()}`))
      : Math.random;

    s.playerX = CATCH_WIDTH / 2;
    s.facing = 1;
    s.lives = 3;
    s.score = 0;
    s.coinsThisRun = 0;
    s.fruitsCaught = 0;
    s.streak = 0;
    s.bestStreak = 0;
    s.combo = 1;
    s.feverCharge = 0;
    s.feverTimer = 0;
    s.invulnTimer = 0;
    s.catchBounce = 0;
    s.reactTimer = 0;
    s.critterAnim = 'idle';
    s.spawnTimer = 0.55;
    s.lastFruitX = CATCH_WIDTH / 2;
    s.elapsedTime = 0;
    s.items = [];
    s.particles = [];
    s.floatTexts = [];
    inputRef.current = {
      left: false,
      right: false,
      tapLeftTimer: 0,
      tapRightTimer: 0,
      dragActive: false,
      pointerTargetX: null,
    };

    lifeLostRef.current = false;
    setLifeLostLeft(null);
    setScore(0);
    setRunCoins(0);
    setCombo(1);
    setLives(3);
    setFruitsCaught(0);
    setStreak(0);
    setBestStreak(0);
    setFeverLeftSec(0);
    setFeverPct(0);
    setIsNewBest(false);
    setEarnedBadges([]);
    setDailyWonNow(false);
  }, []);

  const continueNextChance = useCallback(() => {
    sound.unlockAudio();
    const s = simRef.current;
    s.items = [];
    s.invulnTimer = 1.4;
    s.spawnTimer = 0.65;
    s.critterAnim = 'idle';
    inputRef.current.left = false;
    inputRef.current.right = false;
    inputRef.current.dragActive = false;
    lifeLostRef.current = false;
    setLifeLostLeft(null);
    sound.play('start');
  }, []);

  const startGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('fruit-catch');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const restartGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('fruit-catch');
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
      sound.startMusic('fruit-catch');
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
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        inputRef.current.pointerTargetX = null;
        inputRef.current.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        inputRef.current.pointerTargetX = null;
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
  }, [continueNextChance, restartGame, startGame, togglePause]);

  // Main 60FPS Orchard Loop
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
      const stars = computeStars(s.score);
      const res = recordRunResult({
        gameId: 'fruit-catch',
        score: s.score,
        coinsEarned: s.coinsThisRun,
        starsEarned: stars,
        nearMissCount: s.bestStreak,
        isDailyChallenge: dailyRef.current,
        dailyTargetScore: DAILY_TARGET_SCORE,
      });
      if (res.isNewBest) sound.play('record');
      setScore(s.score);
      setBestStreak(s.bestStreak);
      setIsNewBest(res.isNewBest);
      setEarnedBadges(res.newlyUnlockedAchievements);
      setDailyWonNow(res.dailyChallengeWonNow);
      setSaveData(res.save);
      stateRef.current = 'GAME_OVER';
      setGameState('GAME_OVER');
    };

    const spawnItem = () => {
      const s = simRef.current;
      const r = s.rng();
      const difficulty = Math.min(1.65, 1 + s.elapsedTime * 0.0085);
      const fever = s.feverTimer > 0;
      const rockChance = fever ? 0 : Math.min(0.28, 0.14 + s.elapsedTime * 0.002);

      let kind: FallingKind = 'berry';
      const roll = s.rng();
      if (roll < rockChance) {
        kind = 'grenade';
      } else if (roll < rockChance + 0.09) {
        kind = 'golden';
      } else {
        const fruitRoll = s.rng();
        if (fruitRoll < 0.34) kind = 'berry';
        else if (fruitRoll < 0.64) kind = 'apple';
        else if (fruitRoll < 0.85) kind = 'orange';
        else kind = 'melon';
      }

      // Keep fruits reachable within +/-280px of previous fruit while grenades spawn anywhere
      let spawnX = 48 + r * (CATCH_WIDTH - 96);
      if (kind !== 'grenade') {
        const shifted = s.lastFruitX + (r * 2 - 1) * 280;
        spawnX = Math.max(48, Math.min(CATCH_WIDTH - 48, shifted));
        s.lastFruitX = spawnX;
      }

      const baseSpeed = fever ? 175 : 126 * difficulty;
      s.items.push({
        id: s.idSeq++,
        kind,
        x: spawnX,
        y: -26,
        vx: (s.rng() - 0.5) * (kind === 'grenade' ? 24 : 34),
        vy: baseSpeed + s.rng() * 34,
        radius: kind === 'melon' ? 19 : 16,
        rot: (s.rng() - 0.5) * 0.4,
        vRot: (s.rng() - 0.5) * 1.8,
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
        s.playerX = CATCH_WIDTH / 2 + Math.sin(s.elapsedTime * 1.5) * 85;
        s.facing = Math.cos(s.elapsedTime * 1.5) >= 0 ? 1 : -1;
      } else if (currentState === 'PLAYING' && !lifeLostRef.current) {
        s.elapsedTime += dt;
        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        if (s.catchBounce > 0) s.catchBounce = Math.max(0, s.catchBounce - dt * 6);
        if (s.feverTimer > 0) {
          s.feverTimer = Math.max(0, s.feverTimer - dt);
          if (s.feverTimer === 0) {
            s.feverCharge = 0;
          }
        }
        if (s.reactTimer > 0) {
          s.reactTimer = Math.max(0, s.reactTimer - dt);
          if (s.reactTimer === 0) s.critterAnim = 'idle';
        }

        if (inputRef.current.tapLeftTimer > 0) {
          inputRef.current.tapLeftTimer = Math.max(0, inputRef.current.tapLeftTimer - dt);
        }
        if (inputRef.current.tapRightTimer > 0) {
          inputRef.current.tapRightTimer = Math.max(0, inputRef.current.tapRightTimer - dt);
        }
        const leftActive = inputRef.current.left || inputRef.current.tapLeftTimer > 0;
        const rightActive = inputRef.current.right || inputRef.current.tapRightTimer > 0;
        const moveDir = (rightActive ? 1 : 0) - (leftActive ? 1 : 0);
        if (moveDir !== 0) {
          inputRef.current.pointerTargetX = null;
          s.playerX += moveDir * MOVE_SPEED * dt;
          s.facing = moveDir > 0 ? 1 : -1;
          if (s.reactTimer <= 0) s.critterAnim = 'run';
        } else if (inputRef.current.pointerTargetX !== null) {
          const dx = inputRef.current.pointerTargetX - s.playerX;
          if (Math.abs(dx) > 2) {
            const maxStep = MOVE_SPEED * 1.15 * dt;
            const step = Math.abs(dx) <= maxStep ? dx : Math.sign(dx) * maxStep;
            s.playerX += step;
            s.facing = dx > 0 ? 1 : -1;
            if (s.reactTimer <= 0) s.critterAnim = 'run';
          } else if (s.reactTimer <= 0) {
            s.critterAnim = 'idle';
          }
        } else if (s.reactTimer <= 0 && !inputRef.current.dragActive) {
          s.critterAnim = 'idle';
        }
        s.playerX = Math.max(BASKET_W / 2 + 16, Math.min(CATCH_WIDTH - BASKET_W / 2 - 16, s.playerX));

        // Spawn falling items at a readable, fair rhythm
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          spawnItem();
          const minDelay = s.feverTimer > 0 ? 0.42 : Math.max(0.52, 0.96 - s.elapsedTime * 0.0045);
          s.spawnTimer = minDelay + s.rng() * (s.feverTimer > 0 ? 0.16 : 0.28);
        }

        // Update falling items + Basket Catch Detection
        for (let i = s.items.length - 1; i >= 0; i--) {
          const item = s.items[i];
          item.x += item.vx * dt;
          item.y += item.vy * dt;
          item.rot += item.vRot * dt;
          if (item.x < 24 || item.x > CATCH_WIDTH - 24) item.vx *= -1;
          if (item.kind === 'grenade' && s.rng() < 0.22) {
            s.particles.push({
              x: item.x + (s.rng() - 0.5) * 8,
              y: item.y - 22,
              vx: (s.rng() - 0.5) * 26,
              vy: -30 - s.rng() * 25,
              size: 2.2 + s.rng() * 1.8,
              color: s.rng() < 0.5 ? '#F97316' : '#FDE047',
              life: 0.24,
              maxLife: 0.24,
            });
          }

          // Check basket rim catch zone
          const inY = item.y + item.radius >= BASKET_Y - 6 && item.y - item.radius <= BASKET_Y + 26;
          const inX = Math.abs(item.x - s.playerX) <= BASKET_W / 2 + item.radius * 0.55;

          if (inY && inX) {
            s.items.splice(i, 1);

            if (item.kind === 'grenade') {
              if (s.invulnTimer <= 0) {
                s.lives -= 1;
                s.streak = 0;
                s.combo = 1;
                s.feverCharge = Math.max(0, s.feverCharge - 3);
                s.critterAnim = 'hurt';
                s.reactTimer = 0.85;
                setLives(s.lives);
                setScore(s.score);
                setFruitsCaught(s.fruitsCaught);
                setRunCoins(s.coinsThisRun);
                setStreak(0);
                setCombo(1);
                setFeverPct(Math.round((s.feverCharge / FEVER_TARGET) * 100));
                sound.play('explosion');
                spawnBurst(item.x, BASKET_Y, '#EF4444', 10);
                spawnBurst(item.x, BASKET_Y - 8, '#F97316', 8);
                addFloat(item.x, BASKET_Y - 22, 'BOOM! -1 Heart', '#EF4444');

                if (s.lives <= 0) {
                  finishRun();
                  break;
                } else {
                  // Pause cleanly for 3-chance checkpoint so player keeps score & sees remaining lives
                  s.items = [];
                  lifeLostRef.current = true;
                  setLifeLostLeft(s.lives);
                  break;
                }
              }
            } else {
              // Fruit caught!
              s.fruitsCaught += 1;
              s.streak += 1;
              s.bestStreak = Math.max(s.bestStreak, s.streak);
              s.combo = Math.min(5, 1 + Math.floor(s.streak / 3));
              s.catchBounce = 1;
              s.critterAnim = 'happy';
              s.reactTimer = 0.45;

              const basePts =
                item.kind === 'golden'
                  ? 60
                  : item.kind === 'melon'
                    ? 35
                    : item.kind === 'orange'
                      ? 25
                      : item.kind === 'apple'
                        ? 20
                        : 15;
              const feverMult = s.feverTimer > 0 ? 2 : 1;
              const pts = basePts * s.combo * feverMult;
              s.score += pts;

              if (item.kind === 'golden') {
                s.coinsThisRun += 2;
                sound.play('coin');
                addFloat(item.x, BASKET_Y - 18, `Starfruit! +${pts}`, '#EAB308');
              } else {
                if (s.streak % 3 === 0 || s.feverTimer > 0) s.coinsThisRun += 1;
                sound.playCombo(s.combo);
                addFloat(
                  item.x,
                  BASKET_Y - 16,
                  s.feverTimer > 0 ? `FEVER +${pts}` : `+${pts}`,
                  s.feverTimer > 0 ? '#EA580C' : '#16A34A',
                );
              }

              spawnBurst(
                item.x,
                BASKET_Y,
                item.kind === 'golden' ? '#FACC15' : '#FB7185',
                6,
              );

              if (s.feverTimer <= 0) {
                s.feverCharge += item.kind === 'golden' ? 2 : 1;
                if (s.feverCharge >= FEVER_TARGET) {
                  s.feverTimer = 7.0;
                  s.feverCharge = FEVER_TARGET;
                  s.items = s.items.filter((other) => {
                    if (other.kind === 'grenade') {
                      spawnBurst(other.x, other.y, '#FDE047', 6);
                      return false;
                    }
                    return true;
                  });
                  sound.play('powerup');
                  addFloat(CATCH_WIDTH / 2, CATCH_HEIGHT * 0.42, 'FEVER MODE! 2x Points!', '#EA580C');
                }
              }
            }
            continue;
          }

          // Missed below ground
          if (item.y - item.radius > CATCH_HEIGHT + 24) {
            s.items.splice(i, 1);
            if (item.kind !== 'grenade' && s.streak > 0) {
              s.streak = 0;
              s.combo = 1;
            }
          }
        }

        // Particles & float texts
        for (const p of s.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 300 * dt;
          p.life -= dt;
        }
        s.particles = s.particles.filter((p) => p.life > 0);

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
          setFruitsCaught(s.fruitsCaught);
          setCombo(s.combo);
          setStreak(s.streak);
          setBestStreak(s.bestStreak);
          setFeverLeftSec(Math.ceil(s.feverTimer));
          setFeverPct(Math.round((s.feverCharge / FEVER_TARGET) * 100));
        }
      }

      // Render Frame
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(CATCH_WIDTH * dpr);
      const targetH = Math.round(CATCH_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const feverActive = s.feverTimer > 0;
      drawOrchardBackdrop(ctx, s.elapsedTime, feverActive);

      for (const item of s.items) {
        drawFallingItem(ctx, item, s.elapsedTime);
      }

      const blinkHide = s.invulnTimer > 0 && Math.floor(s.invulnTimer * 14) % 2 === 1;
      if (!blinkHide) {
        drawCritterBasket(
          ctx,
          s.playerX,
          s.facing,
          saveRef.current.selectedCharacter,
          saveRef.current.equippedAccessories,
          currentState === 'GAME_OVER' ? 'hurt' : s.critterAnim,
          s.elapsedTime,
          feverActive,
          s.catchBounce,
        );
      }

      drawCatchParticles(ctx, s.particles);
      drawCatchFloatTexts(ctx, s.floatTexts);

      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [addFloat, computeStars, spawnBurst]);

  const moveBasketToPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const worldX = ((e.clientX - rect.left) / rect.width) * CATCH_WIDTH;
    const clampedX = Math.max(BASKET_W / 2 + 16, Math.min(CATCH_WIDTH - BASKET_W / 2 - 16, worldX));
    inputRef.current.pointerTargetX = clampedX;
  };

  const activeCritter = getCritterProfile(saveData.selectedCharacter);
  const currentStars = computeStars(score);
  const nextUnlock = getNextUnlockTarget(saveData);

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['fruit-catch'] ?? 0}
      coins={saveData.coins + (gameState === 'PLAYING' ? runCoins : 0)}
      combo={combo}
      starsEarned={currentStars}
      extraHud={
        <>
          <span aria-hidden="true" className="text-[#8C7A6B] hidden md:inline">·</span>
          <span className="hidden md:inline text-[#E11D48]">Streak {streak}</span>
          <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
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
        </>
      }
      onStart={startGame}
      onPauseToggle={togglePause}
      onRestart={restartGame}
      onHome={onHome}
    >
      {/* Prominent Visible Scoreboard + Fever & 3-Hearts Bar */}
      <div className="mb-2.5 cartoon-card-soft bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 font-mono tabular-nums">
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
            <div className="text-xl sm:text-2xl font-bold text-[#2B1E1A] leading-none">{score}</div>
          </div>
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Caught</div>
            <div className="text-lg sm:text-xl font-bold text-[#16A34A] leading-none">{fruitsCaught}</div>
          </div>
          <div>
            <div className="text-xs font-sans font-bold text-[#6E5D53]">Streak</div>
            <div className="text-lg sm:text-xl font-bold text-[#EA580C] leading-none">
              {streak} <span className="text-sm">({combo}x)</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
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
          </div>

          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#EA580C]" />
            <div className="w-28 sm:w-32 h-3.5 rounded-full bg-[#FFE4E6] border-2 border-[#2B1E1A] overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  feverLeftSec > 0 ? 'bg-[#FACC15]' : 'bg-[#FB7185]'
                }`}
                style={{ width: `${feverLeftSec > 0 ? 100 : feverPct}%` }}
              />
            </div>
            <span className="text-xs font-bold text-[#EA580C] w-16 whitespace-nowrap">
              {feverLeftSec > 0 ? `2x (${feverLeftSec}s)` : `${feverPct}%`}
            </span>
          </div>
        </div>
      </div>

      {/* Stage */}
      <div className="relative cartoon-card overflow-hidden bg-[#FFE4E6]">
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
            inputRef.current.dragActive = true;
            moveBasketToPointer(e);
          }}
          onPointerMove={(e) => {
            if (stateRef.current !== 'PLAYING' || lifeLostRef.current) return;
            if (e.pointerType === 'mouse' || inputRef.current.dragActive) {
              moveBasketToPointer(e);
            }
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
          className="block w-full max-w-3xl aspect-[760/560] max-h-[50vh] mx-auto touch-none select-none cursor-pointer"
          aria-label="Fruit Catch game canvas"
        />

        {/* TITLE OVERLAY */}
        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 bg-[#0F172A]/35 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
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
                Fruit Catch with {activeCritter.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-4">
                Fill your woven picnic basket with berries, apples, melons &amp; golden starfruits! Dodge burning grenades — 8 catches in a row sparks 2x Fever Mode!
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
                  Orchard Run (3 Hearts)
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
                  Daily ({DAILY_TARGET_SCORE}pt)
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={startGame}
                  className="cartoon-btn flex-1 min-h-[52px] bg-[#FB7185] hover:bg-[#F43F5E] text-white font-display text-lg font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>{dailyMode ? 'Start Daily' : 'Start Harvest'}</span>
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
        {gameState === 'PLAYING' && lifeLostLeft !== null && (
          <div className="absolute inset-0 z-20 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-sm w-full text-center">
              <div className="flex justify-center gap-2 mb-2">
                {[1, 2, 3].map((h) => (
                  <Heart
                    key={h}
                    className={`w-7 h-7 ${
                      h <= lifeLostLeft
                        ? 'fill-[#FB7185] text-[#2B1E1A]'
                        : 'fill-transparent text-[#CBD5E1]'
                    }`}
                  />
                ))}
              </div>
              <h2 className="font-display text-2xl font-bold mb-1">
                Bonk! {lifeLostLeft === 1 ? '1 Chance Left!' : `${lifeLostLeft} Chances Left!`}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-4">
                Your score (<span className="font-mono font-bold text-[#2B1E1A]">{score}</span>) is safe! Continue from here or start fresh from 3 hearts.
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
              <h2 className="font-display text-2xl font-bold mb-2">Picnic Break</h2>
              <p className="text-sm text-[#5C4D44] mb-5">
                {activeCritter.name} is snacking on a berry · {lives} heart{lives === 1 ? '' : 's'} left.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#FB7185] hover:bg-[#F43F5E] text-white font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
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
                  ? 'New Orchard Record!'
                  : dailyWonNow
                    ? 'Daily Harvest Won!'
                    : 'Basket Full!'}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Best Streak: {bestStreak} · Coins: +{runCoins}
              </p>

              <div className="grid grid-cols-3 gap-2 mb-4 p-3 rounded-2xl bg-[#F8F4EC] border-2 border-[#2B1E1A] font-mono tabular-nums">
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
                  <div className="text-lg font-bold">{score}</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Streak</div>
                  <div className="text-lg font-bold text-[#E11D48]">{bestStreak}</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Best</div>
                  <div className="text-lg font-bold text-[#059669]">
                    {saveData.highScores['fruit-catch'] ?? score}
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
                  className="cartoon-btn flex-1 min-h-[50px] bg-[#FB7185] hover:bg-[#F43F5E] text-white font-display text-base font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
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

      {/* Big Thumb-Friendly Basket Steering Controls */}
      <div className="mt-3 flex items-center gap-3 relative z-10">
        <button
          type="button"
          onPointerDown={(e) => {
            sound.unlockAudio();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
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
          className="cartoon-btn flex-1 min-h-[62px] bg-[#FFE4E6] hover:bg-[#FECDD3] text-[#2B1E1A] px-6 py-4 rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-6 h-6 pointer-events-none" />
          <span className="pointer-events-none">Move Left</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            sound.unlockAudio();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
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
          className="cartoon-btn flex-1 min-h-[62px] bg-[#FEF08A] hover:bg-[#FDE047] text-[#2B1E1A] px-6 py-4 rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer whitespace-nowrap"
        >
          <span className="pointer-events-none">Move Right</span>
          <ArrowRight className="w-6 h-6 pointer-events-none" />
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
