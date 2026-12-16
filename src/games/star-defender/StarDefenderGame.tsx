import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Heart,
  Play,
  RotateCcw,
  Shield,
  Shirt,
  Star,
  Zap,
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
  circleOverlap,
  createPlayerVolley,
  createStarfield,
  rollPickupDrop,
  spawnWaveEnemies,
} from './engine';
import { drawStarDefenderScene } from './renderer';
import {
  MAX_HEARTS,
  PLAYER_Y,
  STAR_CANVAS_H,
  STAR_CANVAS_W,
  type BgStar,
  type EnemyOrb,
  type PlayerBolt,
  type SpaceJellyEnemy,
  type SpacePickup,
  type StarFloatText,
  type StarParticle,
  type WeaponTier,
} from './types';

interface StarDefenderGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const DAILY_TARGET_SCORE = 1000;
const SHIP_SPEED = 450;

export const StarDefenderGame: React.FC<StarDefenderGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('star-defender');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [hasShield, setHasShield] = useState(false);
  const [weaponTier, setWeaponTier] = useState<WeaponTier>(1);
  const [combo, setCombo] = useState(1);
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

  const inputRef = useRef<{
    left: boolean;
    right: boolean;
    pointerTargetX: number | null;
  }>({
    left: false,
    right: false,
    pointerTargetX: null,
  });

  const simRef = useRef<{
    stars: BgStar[];
    shipX: number;
    enemies: SpaceJellyEnemy[];
    bolts: PlayerBolt[];
    enemyOrbs: EnemyOrb[];
    pickups: SpacePickup[];
    particles: StarParticle[];
    floatTexts: StarFloatText[];
    score: number;
    wave: number;
    hearts: number;
    hasShield: boolean;
    weaponTier: WeaponTier;
    weaponTimer: number;
    combo: number;
    comboTimer: number;
    bestCombo: number;
    coinsThisRun: number;
    fireTimer: number;
    turboCooldown: number;
    invulnTimer: number;
    wavePauseTimer: number;
    elapsedTime: number;
    rng: () => number;
  }>({
    stars: createStarfield(70),
    shipX: STAR_CANVAS_W / 2,
    enemies: spawnWaveEnemies(1, Math.random),
    bolts: [],
    enemyOrbs: [],
    pickups: [],
    particles: [],
    floatTexts: [],
    score: 0,
    wave: 1,
    hearts: MAX_HEARTS,
    hasShield: false,
    weaponTier: 1,
    weaponTimer: 0,
    combo: 1,
    comboTimer: 0,
    bestCombo: 1,
    coinsThisRun: 0,
    fireTimer: 0,
    turboCooldown: 0,
    invulnTimer: 0,
    wavePauseTimer: 0,
    elapsedTime: 0,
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

  const addFloat = useCallback((x: number, y: number, text: string, color: string) => {
    simRef.current.floatTexts.push({
      x,
      y,
      vy: -34,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
    });
  }, []);

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 8) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 70 + Math.random() * 140;
      s.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3.5 + Math.random() * 3.5,
        color,
        life: 0.42 + Math.random() * 0.25,
        maxLife: 0.67,
      });
    }
  }, []);

  const finishRun = useCallback(() => {
    if (stateRef.current === 'GAME_OVER') return;
    sound.stopMusic();
    sound.play('fanfare');

    const s = simRef.current;
    const finalScore = s.score;
    const coinsAwarded = Math.max(4, s.coinsThisRun + Math.floor(finalScore / 130));
    const stars = computeStars(finalScore);

    const res = recordRunResult({
      gameId: 'star-defender',
      score: finalScore,
      coinsEarned: coinsAwarded,
      starsEarned: stars,
      nearMissCount: s.bestCombo >= 3 ? 3 : 0,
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
      sound.startMusic('star-defender');

      const useDaily = forceDaily ?? dailyRef.current;
      setDailyMode(useDaily);
      dailyRef.current = useDaily;

      const rng = useDaily
        ? createSeededRng(getDateSeed(`${getTodayDateString()}-star`))
        : Math.random;

      const s = simRef.current;
      s.rng = rng;
      s.shipX = STAR_CANVAS_W / 2;
      s.enemies = spawnWaveEnemies(1, rng);
      s.bolts = [];
      s.enemyOrbs = [];
      s.pickups = [];
      s.particles = [];
      s.floatTexts = [];
      s.score = 0;
      s.wave = 1;
      s.hearts = MAX_HEARTS;
      s.hasShield = false;
      s.weaponTier = 1;
      s.weaponTimer = 0;
      s.combo = 1;
      s.comboTimer = 0;
      s.bestCombo = 1;
      s.coinsThisRun = 0;
      s.fireTimer = 0.08;
      s.turboCooldown = 0;
      s.invulnTimer = 0;
      s.wavePauseTimer = 0;

      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.pointerTargetX = null;

      setScore(0);
      setWave(1);
      setHearts(MAX_HEARTS);
      setHasShield(false);
      setWeaponTier(1);
      setCombo(1);
      setRunCoins(0);
      setIsNewBest(false);
      setEarnedBadges([]);
      setDailyWonNow(false);

      addFloat(STAR_CANVAS_W / 2, 240, 'WAVE 1 · POP THE JELLIES!', '#FACC15');
      setGameState('PLAYING');
      stateRef.current = 'PLAYING';
    },
    [addFloat],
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
      sound.startMusic('star-defender');
      setGameState('PLAYING');
    }
  }, []);

  const fireTurboBlast = useCallback(() => {
    if (stateRef.current !== 'PLAYING') return;
    const s = simRef.current;
    if (s.turboCooldown > 0) return;
    s.turboCooldown = 0.55;
    s.bolts.push(...createPlayerVolley(s.shipX, PLAYER_Y, Math.max(2, s.weaponTier) as WeaponTier, true));
    sound.play('rocket');
  }, []);

  // Stop music cleanly on unmount
  useEffect(() => {
    return () => sound.stopMusic();
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        inputRef.current.left = true;
        inputRef.current.pointerTargetX = null;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        inputRef.current.right = true;
        inputRef.current.pointerTargetX = null;
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (stateRef.current === 'TITLE_MENU') startGame();
        else if (stateRef.current === 'GAME_OVER') restartGame();
        else if (stateRef.current === 'PLAYING') fireTurboBlast();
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
      inputRef.current.pointerTargetX = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [fireTurboBlast, restartGame, startGame, togglePause]);

  // Smooth pointer tracking inside canvas
  const updatePointerTarget = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const gx = ((clientX - rect.left) * STAR_CANVAS_W) / Math.max(1, rect.width);
    inputRef.current.pointerTargetX = Math.max(44, Math.min(STAR_CANVAS_W - 44, gx));
  };

  // Main 60FPS Shooter Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;
    let lastTime = performance.now();

    const damageShip = (reason: string) => {
      const s = simRef.current;
      if (s.invulnTimer > 0) return;

      if (s.hasShield) {
        s.hasShield = false;
        s.invulnTimer = 1.1;
        setHasShield(false);
        sound.play('shieldBreak');
        spawnBurst(s.shipX, PLAYER_Y, '#38BDF8', 12);
        addFloat(s.shipX, PLAYER_Y - 34, 'SHIELD SAVED!', '#38BDF8');
        return;
      }

      s.hearts -= 1;
      s.combo = 1;
      s.invulnTimer = 1.4;
      setHearts(s.hearts);
      setCombo(1);
      sound.play('explosion');
      spawnBurst(s.shipX, PLAYER_Y, '#FB7185', 14);
      addFloat(s.shipX, PLAYER_Y - 34, reason, '#FB7185');

      if (s.hearts <= 0) {
        finishRun();
      }
    };

    const tick = (now: number) => {
      if (cancelled) return;
      rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const s = simRef.current;
      const currentState = stateRef.current;

      if (currentState !== 'PAUSED') {
        s.elapsedTime += dt;
        for (const st of s.stars) {
          st.y += st.speed * dt;
          if (st.y > STAR_CANVAS_H) {
            st.y = -4;
            st.x = Math.random() * STAR_CANVAS_W;
          }
        }
      }

      if (currentState === 'PLAYING') {
        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        if (s.turboCooldown > 0) s.turboCooldown = Math.max(0, s.turboCooldown - dt);

        if (s.weaponTier > 1) {
          s.weaponTimer -= dt;
          if (s.weaponTimer <= 0) {
            s.weaponTier = 1;
            setWeaponTier(1);
          }
        }
        if (s.combo > 1) {
          s.comboTimer -= dt;
          if (s.comboTimer <= 0) {
            s.combo = 1;
            setCombo(1);
          }
        }

        // Ship steering
        if (inputRef.current.left && !inputRef.current.right) {
          s.shipX = Math.max(44, s.shipX - SHIP_SPEED * dt);
        } else if (inputRef.current.right && !inputRef.current.left) {
          s.shipX = Math.min(STAR_CANVAS_W - 44, s.shipX + SHIP_SPEED * dt);
        } else if (inputRef.current.pointerTargetX !== null) {
          const diff = inputRef.current.pointerTargetX - s.shipX;
          const maxStep = 560 * dt;
          if (Math.abs(diff) <= maxStep) s.shipX = inputRef.current.pointerTargetX;
          else s.shipX += Math.sign(diff) * maxStep;
        }

        // Auto-fire blaster
        s.fireTimer -= dt;
        if (s.fireTimer <= 0 && s.enemies.length > 0) {
          s.fireTimer = s.weaponTier > 1 ? 0.21 : 0.26;
          s.bolts.push(...createPlayerVolley(s.shipX, PLAYER_Y, s.weaponTier, false));
          sound.play('pop');
        }

        // Update player bolts
        for (const b of s.bolts) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
        }
        s.bolts = s.bolts.filter((b) => b.y > -24 && b.x > -20 && b.x < STAR_CANVAS_W + 20);

        // Update enemies & boss attacks
        for (const e of s.enemies) {
          if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
          if (e.kind === 'boss') {
            e.x += e.vx * dt;
            if (e.x > STAR_CANVAS_W - 76 || e.x < 76) {
              e.vx = -e.vx;
              e.x = Math.max(76, Math.min(STAR_CANVAS_W - 76, e.x));
            }
            e.fireCooldown -= dt;
            if (e.fireCooldown <= 0) {
              e.fireCooldown = Math.max(0.85, 1.5 - s.wave * 0.03);
              const orbSpd = 185 + Math.min(80, s.wave * 5);
              for (const angDeg of [-22, 0, 22]) {
                const rad = (angDeg * Math.PI) / 180;
                s.enemyOrbs.push({
                  x: e.x,
                  y: e.y + 34,
                  vx: Math.sin(rad) * orbSpd,
                  vy: Math.cos(rad) * orbSpd,
                  radius: 8,
                  color: '#FACC15',
                });
              }
            }
          } else {
            const amp = e.kind === 'weaver' ? 38 : 22;
            e.x = Math.max(
              34,
              Math.min(
                STAR_CANVAS_W - 34,
                e.baseX + Math.sin(s.elapsedTime * 1.65 + e.phase) * amp,
              ),
            );
            e.y += e.vy * dt;

            e.fireCooldown -= dt;
            if (e.fireCooldown <= 0) {
              e.fireCooldown = Math.max(1.8, 3.8 - s.wave * 0.12 + s.rng() * 2.2);
              s.enemyOrbs.push({
                x: e.x,
                y: e.y + e.radius * 0.7,
                vx: 0,
                vy: 165 + Math.min(90, s.wave * 8),
                radius: 6.5,
                color: '#FB7185',
              });
            }
          }
        }

        // Bolt vs Enemy collisions
        const survivingBolts: PlayerBolt[] = [];
        for (const b of s.bolts) {
          let hit = false;
          for (const e of s.enemies) {
            if (circleOverlap(b.x, b.y, b.radius, e.x, e.y, e.radius * 0.92)) {
              e.hp -= b.damage;
              e.hitFlash = 0.09;
              hit = true;
              spawnBurst(b.x, b.y, e.color, 4);
              if (e.hp <= 0) {
                const pts =
                  (e.kind === 'boss' ? 280 : e.kind === 'armored' ? 50 : e.kind === 'weaver' ? 30 : 20) *
                  Math.min(4, s.combo);
                s.score += pts;
                s.combo = Math.min(6, s.combo + 1);
                s.comboTimer = 2.6;
                s.bestCombo = Math.max(s.bestCombo, s.combo);
                setScore(s.score);
                setCombo(s.combo);

                sound.play(e.kind === 'boss' ? 'explosion' : 'splat');
                spawnBurst(e.x, e.y, e.color, e.kind === 'boss' ? 24 : 9);
                addFloat(
                  e.x,
                  e.y,
                  e.kind === 'boss' ? `BOSS POPPED! +${pts}` : `+${pts}`,
                  e.kind === 'boss' ? '#FACC15' : '#FFFFFF',
                );

                const drop = rollPickupDrop(e, s.rng);
                if (drop) {
                  s.pickups.push({
                    x: e.x,
                    y: e.y,
                    vy: 115,
                    kind: drop,
                    radius: 13,
                  });
                }
                if (e.kind === 'boss') {
                  s.coinsThisRun += 6;
                  setRunCoins(s.coinsThisRun);
                }
              } else {
                sound.play('bounce');
              }
              break;
            }
          }
          if (!hit) survivingBolts.push(b);
        }
        s.bolts = survivingBolts;
        s.enemies = s.enemies.filter((e) => e.hp > 0);

        // Enemies reaching ship zone
        const remainingEnemies: SpaceJellyEnemy[] = [];
        for (const e of s.enemies) {
          if (circleOverlap(e.x, e.y, e.radius * 0.85, s.shipX, PLAYER_Y, 24)) {
            spawnBurst(e.x, e.y, e.color, 10);
            damageShip('BONK!');
          } else if (e.y > PLAYER_Y + 26) {
            damageShip('BREACH!');
          } else {
            remainingEnemies.push(e);
          }
        }
        s.enemies = remainingEnemies;

        // Enemy orbs vs Ship
        const remainingOrbs: EnemyOrb[] = [];
        for (const orb of s.enemyOrbs) {
          orb.x += orb.vx * dt;
          orb.y += orb.vy * dt;
          if (orb.y > STAR_CANVAS_H + 20) continue;
          if (circleOverlap(orb.x, orb.y, orb.radius, s.shipX, PLAYER_Y, 21)) {
            damageShip('ZAP!');
          } else {
            remainingOrbs.push(orb);
          }
        }
        s.enemyOrbs = remainingOrbs;

        // Pickups vs Ship
        const remainingPickups: SpacePickup[] = [];
        for (const pk of s.pickups) {
          pk.y += pk.vy * dt;
          if (pk.y > STAR_CANVAS_H + 24) continue;
          if (circleOverlap(pk.x, pk.y, pk.radius + 6, s.shipX, PLAYER_Y, 28)) {
            if (pk.kind === 'coin') {
              s.coinsThisRun += 2;
              s.score += 25;
              setScore(s.score);
              setRunCoins(s.coinsThisRun);
              sound.play('coin');
              addFloat(pk.x, pk.y, '+2 Coins', '#FACC15');
            } else if (pk.kind === 'weapon') {
              s.weaponTier = Math.min(3, s.weaponTier + 1) as WeaponTier;
              s.weaponTimer = 14;
              setWeaponTier(s.weaponTier);
              sound.play('powerup');
              addFloat(
                pk.x,
                pk.y,
                s.weaponTier === 3 ? 'TRIPLE BLASTER!' : 'TWIN BLASTER!',
                '#FACC15',
              );
            } else if (pk.kind === 'shield') {
              s.hasShield = true;
              setHasShield(true);
              sound.play('powerup');
              addFloat(pk.x, pk.y, 'BUBBLE SHIELD!', '#38BDF8');
            } else if (pk.kind === 'heart') {
              if (s.hearts < MAX_HEARTS) {
                s.hearts += 1;
                setHearts(s.hearts);
                addFloat(pk.x, pk.y, '+1 HEART!', '#FB7185');
              } else {
                s.score += 50;
                setScore(s.score);
                addFloat(pk.x, pk.y, 'OVERCHARGE +50', '#FB7185');
              }
              sound.play('powerup');
            }
          } else {
            remainingPickups.push(pk);
          }
        }
        s.pickups = remainingPickups;

        // Wave progression when all enemies popped
        if (s.enemies.length === 0 && stateRef.current === 'PLAYING') {
          if (s.wavePauseTimer <= 0) {
            s.wavePauseTimer = 0.85;
            s.wave += 1;
            s.score += 45;
            s.coinsThisRun += 2;
            setWave(s.wave);
            setScore(s.score);
            setRunCoins(s.coinsThisRun);
            sound.play('fanfare');
            addFloat(
              STAR_CANVAS_W / 2,
              240,
              s.wave % 4 === 0 ? `BOSS WAVE ${s.wave}!` : `WAVE ${s.wave}!`,
              '#FACC15',
            );
          } else {
            s.wavePauseTimer -= dt;
            if (s.wavePauseTimer <= 0) {
              s.enemies = spawnWaveEnemies(s.wave, s.rng);
            }
          }
        }

        // Particles & float texts
        for (const pt of s.particles) {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
        }
        s.particles = s.particles.filter((pt) => pt.life > 0);

        for (const ft of s.floatTexts) {
          ft.y += ft.vy * dt;
          ft.life -= dt;
        }
        s.floatTexts = s.floatTexts.filter((ft) => ft.life > 0);
      }

      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(STAR_CANVAS_W * dpr);
      const targetH = Math.round(STAR_CANVAS_H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      drawStarDefenderScene(
        ctx,
        s.stars,
        s.enemies,
        s.bolts,
        s.enemyOrbs,
        s.pickups,
        s.shipX,
        saveRef.current.selectedCharacter,
        saveRef.current.equippedAccessories,
        s.hasShield,
        s.invulnTimer,
        s.wave,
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
  }, [addFloat, finishRun, spawnBurst]);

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
      bestScore={saveData.highScores['star-defender'] ?? 0}
      coins={saveData.coins}
      combo={combo}
      starsEarned={starsEarned}
      extraHud={
        <span className="hidden md:inline-flex items-center gap-2 text-xs font-bold">
          <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
          <span className="text-[#2563EB]">Wave {wave}</span>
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
        <div className="relative w-full max-w-[840px] aspect-[840/540] rounded-2xl border-[3px] border-[#2B1E1A] shadow-[0_7px_0_#2B1E1A] overflow-hidden bg-[#0F172A]">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              sound.unlockAudio();
              updatePointerTarget(e.clientX);
            }}
            onPointerMove={(e) => {
              if (stateRef.current === 'PLAYING' && (e.buttons > 0 || e.pointerType === 'mouse')) {
                updatePointerTarget(e.clientX);
              }
            }}
            onPointerLeave={() => {
              inputRef.current.pointerTargetX = null;
            }}
            className="w-full h-full block touch-none select-none cursor-crosshair"
          />

          {/* Compact live corner status while playing */}
          {gameState === 'PLAYING' && (
            <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between">
              <div className="bg-[#FFFDF7]/95 border-2 border-[#2B1E1A] rounded-xl px-3 py-1.5 text-xs font-bold font-mono tabular-nums flex items-center gap-2">
                <span className="text-[#2563EB]">Wave {wave}</span>
                <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
                <span>Tier {weaponTier}</span>
                {hasShield && (
                  <>
                    <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
                    <span className="inline-flex items-center gap-1 text-[#0284C7]">
                      <Shield className="w-3.5 h-3.5" />
                      Shield
                    </span>
                  </>
                )}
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
            <div className="absolute inset-0 bg-[#0F172A]/60 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-md w-full text-center space-y-4">
                <div className="flex items-center justify-center gap-3">
                  <CritterSprite
                    characterId={saveData.selectedCharacter}
                    accessories={saveData.equippedAccessories}
                    anim="happy"
                    size={74}
                  />
                  <div className="text-left">
                    <p className="text-xs font-extrabold text-[#2563EB]">Space Shooter</p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                      Star Defender
                    </h2>
                    <p className="text-xs text-[#6E5D53] font-semibold">
                      Captain {equippedCritter.name}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[#57473E] font-semibold">
                  Pilot your cozy starfighter with auto-firing star-beams, scoop Twin/Triple upgrades & Bubble Shields, and defeat King Cosmic Jelly bosses!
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
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-[#EFF6FF] text-[#2B1E1A] hover:bg-[#DBEAFE]'
                    }`}
                  >
                    Galaxy Waves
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
                        : 'bg-[#EFF6FF] text-[#2B1E1A] hover:bg-[#DBEAFE]'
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
            <div className="absolute inset-0 bg-[#0F172A]/60 backdrop-blur-[2px] flex items-center justify-center p-4">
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
            <div className="absolute inset-0 bg-[#0F172A]/65 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="cartoon-card bg-[#FFFDF7] p-5 max-w-md w-full text-center space-y-3.5">
                <div className="flex items-center justify-center gap-3">
                  <CritterSprite
                    characterId={saveData.selectedCharacter}
                    accessories={saveData.equippedAccessories}
                    anim={starsEarned >= 2 ? 'win' : 'hurt'}
                    size={70}
                  />
                  <div className="text-left">
                    <p className="text-xs font-extrabold text-[#2563EB]">Reached Wave {wave}</p>
                    <h3 className="font-display text-2xl font-bold">
                      {isNewBest ? 'New High Score!' : 'Star Mission Complete'}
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
                      {saveData.highScores['star-defender'] ?? score}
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

        {/* Bottom On-Screen Flight & Turbo Controls */}
        <div className="w-full max-w-[840px] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onPointerDown={() => {
                inputRef.current.left = true;
                inputRef.current.pointerTargetX = null;
              }}
              onPointerUp={() => {
                inputRef.current.left = false;
              }}
              onPointerLeave={() => {
                inputRef.current.left = false;
              }}
              onPointerCancel={() => {
                inputRef.current.left = false;
              }}
              className="cartoon-btn bg-white hover:bg-[#DBEAFE] text-[#2B1E1A] px-5 py-2.5 min-h-[48px] rounded-xl font-bold flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap"
            >
              <ArrowLeft className="w-5 h-5 pointer-events-none" />
              <span>Left</span>
            </button>
            <button
              type="button"
              onClick={fireTurboBlast}
              className="cartoon-btn bg-[#FACC15] hover:bg-[#EAB308] text-[#2B1E1A] px-5 py-2.5 min-h-[48px] rounded-xl font-bold flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap"
            >
              <Zap className="w-5 h-5 pointer-events-none" />
              <span>Turbo Blast</span>
            </button>
            <button
              type="button"
              onPointerDown={() => {
                inputRef.current.right = true;
                inputRef.current.pointerTargetX = null;
              }}
              onPointerUp={() => {
                inputRef.current.right = false;
              }}
              onPointerLeave={() => {
                inputRef.current.right = false;
              }}
              onPointerCancel={() => {
                inputRef.current.right = false;
              }}
              className="cartoon-btn bg-white hover:bg-[#DBEAFE] text-[#2B1E1A] px-5 py-2.5 min-h-[48px] rounded-xl font-bold flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap"
            >
              <span>Right</span>
              <ArrowRight className="w-5 h-5 pointer-events-none" />
            </button>
          </div>

          <p className="text-xs font-bold text-[#6E5D53] text-center sm:text-right">
            Mouse / Touch Drag or Arrows to Steer · Auto-Fire On · Space for Turbo Blast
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
