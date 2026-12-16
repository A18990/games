import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Flame,
  Heart,
  Play,
  RotateCcw,
  Shield,
  Shirt,
  Sparkles,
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
import type { AchievementDef, CharacterId, CritterSaveData, GameState } from '../../shared/types';
import {
  drawHeroJetpack,
  drawJetFloatTexts,
  drawJetParticles,
  drawSkyBackdrop,
  drawSkyBolt,
  drawSkyEnemy,
  drawSkyPickup,
} from './renderer';
import {
  JET_CEILING_Y,
  JET_GROUND_Y,
  JET_HEIGHT,
  JET_WIDTH,
  SKY_WORLDS,
  type EnemyKind,
  type JetFloatText,
  type JetParticle,
  type SkyBolt,
  type SkyEnemy,
  type SkyPickup,
  type SkyPickupKind,
  type SkyWorldId,
} from './types';

interface JetpackSquadGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const GRAVITY = 880;
const JET_THRUST = -1380;
const MOVE_X_SPEED = 330;
const DAILY_TARGET_SCORE = 850;
const RIVAL_CHARS: CharacterId[] = ['fox', 'owl', 'frog', 'penguin', 'bunny', 'kitten'];

export const JetpackSquadGame: React.FC<JetpackSquadGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('jetpack-squad');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [skyWorld, setSkyWorld] = useState<SkyWorldId>('valley');
  const [autoFire, setAutoFire] = useState<boolean>(true);
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [combo, setCombo] = useState(1);
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [knockouts, setKnockouts] = useState(0);
  const [hasShield, setHasShield] = useState(false);
  const [tripleSec, setTripleSec] = useState(0);
  const [magnetSec, setMagnetSec] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState<AchievementDef[]>([]);
  const [dailyWonNow, setDailyWonNow] = useState(false);
  const [showLocker, setShowLocker] = useState(false);

  const stateRef = useRef<GameState>('TITLE_MENU');
  const saveRef = useRef<CritterSaveData>(saveData);
  const worldRef = useRef<SkyWorldId>(skyWorld);
  const autoFireRef = useRef<boolean>(autoFire);
  const dailyRef = useRef<boolean>(dailyMode);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);
  useEffect(() => {
    saveRef.current = saveData;
  }, [saveData]);
  useEffect(() => {
    worldRef.current = skyWorld;
  }, [skyWorld]);
  useEffect(() => {
    autoFireRef.current = autoFire;
  }, [autoFire]);
  useEffect(() => {
    dailyRef.current = dailyMode;
  }, [dailyMode]);

  const inputRef = useRef({
    jet: false,
    canvasHold: false,
    left: false,
    right: false,
    fire: false,
  });

  const simRef = useRef({
    playerX: 165,
    playerY: JET_GROUND_Y - 40,
    playerVy: 0,
    lives: 3,
    score: 0,
    coinsThisRun: 0,
    knockouts: 0,
    wave: 1,
    combo: 1,
    comboTimer: 0,
    hasShield: false,
    tripleTimer: 0,
    magnetTimer: 0,
    invulnTimer: 0,
    fireCooldown: 0,
    muzzleFlash: 0,
    shakeTimer: 0,
    scrollX: 0,
    elapsedTime: 0,
    enemySpawnTimer: 0.7,
    pickupSpawnTimer: 1.4,
    nextBossScore: 450,
    idSeq: 1,
    rng: Math.random,
    enemies: [] as SkyEnemy[],
    bolts: [] as SkyBolt[],
    pickups: [] as SkyPickup[],
    particles: [] as JetParticle[],
    floatTexts: [] as JetFloatText[],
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
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 70 + Math.random() * 170;
      s.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.5 + Math.random() * 3.5,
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
      life: 1.05,
      maxLife: 1.05,
    });
  }, []);

  const resetSimulation = useCallback(() => {
    const s = simRef.current;
    s.rng = dailyRef.current
      ? createSeededRng(getDateSeed(`jetpack-squad-${getTodayDateString()}`))
      : Math.random;

    s.playerX = 165;
    s.playerY = JET_GROUND_Y - 40;
    s.playerVy = 0;
    s.lives = 3;
    s.score = 0;
    s.coinsThisRun = 0;
    s.knockouts = 0;
    s.wave = 1;
    s.combo = 1;
    s.comboTimer = 0;
    s.hasShield = false;
    s.tripleTimer = 0;
    s.magnetTimer = 0;
    s.invulnTimer = 0;
    s.fireCooldown = 0;
    s.muzzleFlash = 0;
    s.shakeTimer = 0;
    s.scrollX = 0;
    s.elapsedTime = 0;
    s.enemySpawnTimer = 0.6;
    s.pickupSpawnTimer = 1.2;
    s.nextBossScore = 450;
    s.enemies = [];
    s.bolts = [];
    s.pickups = [];
    s.particles = [];
    s.floatTexts = [];
    inputRef.current = { jet: false, canvasHold: false, left: false, right: false, fire: false };

    setScore(0);
    setRunCoins(0);
    setCombo(1);
    setLives(3);
    setWave(1);
    setKnockouts(0);
    setHasShield(false);
    setTripleSec(0);
    setMagnetSec(0);
    setIsNewBest(false);
    setEarnedBadges([]);
    setDailyWonNow(false);
  }, []);

  const startGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('jetpack-squad');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const restartGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('jetpack-squad');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const togglePause = useCallback(() => {
    sound.unlockAudio();
    if (stateRef.current === 'PLAYING') {
      sound.play('pause');
      sound.stopMusic();
      sound.setJetpackHiss(false);
      stateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      sound.play('start');
      sound.startMusic('jetpack-squad');
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  useEffect(() => {
    return () => {
      sound.stopMusic();
      sound.setJetpackHiss(false);
    };
  }, []);

  // Keyboard Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (stateRef.current === 'TITLE_MENU') {
          startGame();
        } else if (stateRef.current === 'GAME_OVER') {
          restartGame();
        } else {
          inputRef.current.jet = true;
        }
      } else if (e.code === 'Enter' && stateRef.current === 'GAME_OVER') {
        e.preventDefault();
        restartGame();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        inputRef.current.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        inputRef.current.right = true;
      } else if (e.code === 'KeyF' || e.code === 'KeyJ' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        inputRef.current.fire = true;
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
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        inputRef.current.jet = false;
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        inputRef.current.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        inputRef.current.right = false;
      } else if (e.code === 'KeyF' || e.code === 'KeyJ' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        inputRef.current.fire = false;
      }
    };

    const onBlur = () => {
      inputRef.current = { jet: false, canvasHold: false, left: false, right: false, fire: false };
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

  // Main 60FPS Side-Scrolling Jetpack Loop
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
      sound.setJetpackHiss(false);
      const stars = computeStars(s.score);
      const res = recordRunResult({
        gameId: 'jetpack-squad',
        score: s.score,
        coinsEarned: s.coinsThisRun,
        starsEarned: stars,
        nearMissCount: s.knockouts,
        isDailyChallenge: dailyRef.current,
        dailyTargetScore: DAILY_TARGET_SCORE,
      });
      if (res.isNewBest) sound.play('record');
      setScore(s.score);
      setKnockouts(s.knockouts);
      setRunCoins(s.coinsThisRun);
      setIsNewBest(res.isNewBest);
      setEarnedBadges(res.newlyUnlockedAchievements);
      setDailyWonNow(res.dailyChallengeWonNow);
      setSaveData(res.save);
      stateRef.current = 'GAME_OVER';
      setGameState('GAME_OVER');
    };

    const spawnEnemy = (kind: EnemyKind) => {
      const s = simRef.current;
      const r = s.rng;
      const charPick = RIVAL_CHARS.filter((c) => c !== saveRef.current.selectedCharacter);
      const characterId = charPick[Math.floor(r() * charPick.length)] ?? 'fox';
      const baseY = 115 + r() * (JET_GROUND_Y - 190);
      const maxHp =
        kind === 'boss' ? 12 + s.wave * 3 : kind === 'bomber' ? 3 + Math.floor(s.wave / 3) : 2;
      s.enemies.push({
        id: s.idSeq++,
        kind,
        characterId,
        x: JET_WIDTH + 60,
        y: baseY,
        baseY,
        vx: kind === 'boss' ? -115 : kind === 'bomber' ? -(120 + r() * 35) : -(155 + r() * 45),
        bobAmp: kind === 'boss' ? 75 : 32 + r() * 28,
        bobSpeed: kind === 'boss' ? 1.5 : 1.9 + r() * 1.1,
        phase: r() * Math.PI * 2,
        radius: kind === 'boss' ? 42 : 26,
        hp: maxHp,
        maxHp,
        fireTimer: kind === 'boss' ? 1.2 : 1.0 + r() * 1.1,
        telegraphTimer: 0,
        hurtFlash: 0,
        targetX: kind === 'boss' ? JET_WIDTH - 140 : 620 + r() * 210,
      });
    };

    const spawnCoinArcOrPower = () => {
      const s = simRef.current;
      const r = s.rng;
      if (r() < 0.28) {
        const powerRoll = r();
        const kind: SkyPickupKind =
          powerRoll < 0.34
            ? 'shield'
            : powerRoll < 0.65
              ? 'triple'
              : powerRoll < 0.86
                ? 'magnet'
                : 'heart';
        s.pickups.push({
          id: s.idSeq++,
          kind,
          x: JET_WIDTH + 40,
          y: 120 + r() * (JET_GROUND_Y - 195),
          radius: 17,
          bobPhase: r() * Math.PI * 2,
          collected: false,
        });
      } else {
        const count = 4 + Math.floor(r() * 3);
        const arcY = 135 + r() * (JET_GROUND_Y - 220);
        for (let i = 0; i < count; i++) {
          s.pickups.push({
            id: s.idSeq++,
            kind: 'coin',
            x: JET_WIDTH + 45 + i * 38,
            y: arcY - Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 34,
            radius: 12,
            bobPhase: i * 0.5,
            collected: false,
          });
        }
      }
    };

    const firePlayerBlaster = () => {
      const s = simRef.current;
      s.muzzleFlash = 0.08;
      if (s.tripleTimer > 0) {
        sound.play('shotgun');
        for (const vy of [-135, 0, 135]) {
          s.bolts.push({
            id: s.idSeq++,
            fromPlayer: true,
            x: s.playerX + 40,
            y: s.playerY - 2,
            vx: 680,
            vy,
            radius: 8,
            damage: 1,
            color: '#C084FC',
            life: 1.5,
          });
        }
      } else {
        sound.play('pop');
        s.bolts.push({
          id: s.idSeq++,
          fromPlayer: true,
          x: s.playerX + 40,
          y: s.playerY - 2,
          vx: 690,
          vy: 0,
          radius: 8,
          damage: 1,
          color: '#38BDF8',
          life: 1.5,
        });
      }
    };

    const hitPlayer = () => {
      const s = simRef.current;
      if (s.invulnTimer > 0) return;
      if (s.hasShield) {
        s.hasShield = false;
        s.invulnTimer = 1.3;
        s.shakeTimer = 0.25;
        setHasShield(false);
        sound.play('shieldBreak');
        spawnBurst(s.playerX, s.playerY, '#38BDF8', 12);
        addFloat(s.playerX, s.playerY - 46, 'Shield Saved!', '#38BDF8');
        return;
      }

      s.lives -= 1;
      s.combo = 1;
      s.invulnTimer = 1.6;
      s.shakeTimer = 0.35;
      setLives(s.lives);
      setCombo(1);
      sound.play('explosion');
      spawnBurst(s.playerX, s.playerY, '#FB7185', 14);
      addFloat(s.playerX, s.playerY - 48, 'OUCH! -1 Heart', '#EF4444');

      if (s.lives <= 0) {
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

      if (currentState === 'TITLE_MENU') {
        s.elapsedTime += dt;
        s.scrollX += 90 * dt;
        s.playerY = 235 + Math.sin(s.elapsedTime * 2.5) * 28;
      } else if (currentState === 'PLAYING') {
        s.elapsedTime += dt;
        const speedMult = 1 + Math.min(0.6, s.score / 2200);
        s.scrollX += 210 * speedMult * dt;

        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        if (s.tripleTimer > 0) s.tripleTimer = Math.max(0, s.tripleTimer - dt);
        if (s.magnetTimer > 0) s.magnetTimer = Math.max(0, s.magnetTimer - dt);
        if (s.muzzleFlash > 0) s.muzzleFlash = Math.max(0, s.muzzleFlash - dt);
        if (s.shakeTimer > 0) s.shakeTimer = Math.max(0, s.shakeTimer - dt);
        if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - dt);
        if (s.comboTimer > 0) {
          s.comboTimer = Math.max(0, s.comboTimer - dt);
          if (s.comboTimer === 0) s.combo = 1;
        }

        // Silky Jetpack Thrust + Hover Physics
        const jetting = inputRef.current.jet || inputRef.current.canvasHold;
        sound.setJetpackHiss(jetting);

        if (jetting) {
          s.playerVy += JET_THRUST * dt;
          if (Math.random() < 0.55) {
            s.particles.push({
              x: s.playerX - 24,
              y: s.playerY + 14,
              vx: -110 - Math.random() * 60,
              vy: 80 + Math.random() * 80,
              size: 4 + Math.random() * 3,
              color: Math.random() < 0.5 ? '#FDE047' : '#FB923C',
              life: 0.25,
              maxLife: 0.25,
            });
          }
        } else {
          s.playerVy += GRAVITY * dt;
        }

        // Gentle vertical damping for effortless hovering & control
        s.playerVy *= Math.pow(0.9, dt * 10);
        s.playerVy = Math.max(-390, Math.min(420, s.playerVy));
        s.playerY += s.playerVy * dt;

        if (s.playerY < JET_CEILING_Y) {
          s.playerY = JET_CEILING_Y;
          s.playerVy = Math.max(0, s.playerVy);
        }
        if (s.playerY > JET_GROUND_Y - 26) {
          s.playerY = JET_GROUND_Y - 26;
          s.playerVy = Math.min(0, s.playerVy);
        }

        // Horizontal dodge within left sky lane
        const moveX = (inputRef.current.right ? 1 : 0) - (inputRef.current.left ? 1 : 0);
        if (moveX !== 0) {
          s.playerX += moveX * MOVE_X_SPEED * dt;
          s.playerX = Math.max(76, Math.min(440, s.playerX));
        }

        // Blaster firing (Auto-Fire or manual Blast button)
        if ((autoFireRef.current || inputRef.current.fire) && s.fireCooldown <= 0) {
          firePlayerBlaster();
          s.fireCooldown = s.tripleTimer > 0 ? 0.19 : 0.23;
        }

        // Distance score trickle
        s.score += 12 * dt;

        // Spawn Enemies independently of whether player moves!
        const hasBoss = s.enemies.some((e) => e.kind === 'boss');
        if (s.score >= s.nextBossScore && !hasBoss) {
          s.nextBossScore += 550;
          s.wave += 1;
          spawnEnemy('boss');
          addFloat(JET_WIDTH * 0.65, 95, `WAVE ${s.wave} SKY BOSS!`, '#FACC15');
          sound.play('rocket');
        }

        s.enemySpawnTimer -= dt;
        if (s.enemySpawnTimer <= 0 && s.enemies.length < 5) {
          const kind: EnemyKind = s.wave >= 2 && s.rng() < 0.35 ? 'bomber' : 'scout';
          spawnEnemy(kind);
          s.enemySpawnTimer = Math.max(0.85, 1.85 - s.wave * 0.1) + s.rng() * 0.6;
        }

        s.pickupSpawnTimer -= dt;
        if (s.pickupSpawnTimer <= 0) {
          spawnCoinArcOrPower();
          s.pickupSpawnTimer = 2.0 + s.rng() * 1.1;
        }

        // Update Enemies (active flight + clear telegraphed firing!)
        for (let i = s.enemies.length - 1; i >= 0; i--) {
          const en = s.enemies[i];
          if (en.hurtFlash > 0) en.hurtFlash = Math.max(0, en.hurtFlash - dt);

          if (en.kind === 'boss') {
            if (en.x > en.targetX) {
              en.x += en.vx * dt;
            }
          } else {
            en.x += en.vx * dt;
          }

          en.y = en.baseY + Math.sin(s.elapsedTime * en.bobSpeed + en.phase) * en.bobAmp;
          en.y = Math.max(JET_CEILING_Y + 24, Math.min(JET_GROUND_Y - 40, en.y));

          // Telegraph -> Fire!
          if (en.x < JET_WIDTH - 30 && en.x > s.playerX + 40) {
            if (en.telegraphTimer > 0) {
              en.telegraphTimer -= dt;
              if (en.telegraphTimer <= 0) {
                if (en.kind === 'boss') {
                  sound.play('rocket');
                  for (const vy of [-110, 0, 110]) {
                    s.bolts.push({
                      id: s.idSeq++,
                      fromPlayer: false,
                      x: en.x - en.radius,
                      y: en.y,
                      vx: -265,
                      vy,
                      radius: 10,
                      damage: 1,
                      color: '#EF4444',
                      life: 4.5,
                    });
                  }
                } else {
                  const dy = s.playerY - en.y;
                  const dx = Math.min(-120, s.playerX - en.x);
                  const len = Math.hypot(dx, dy) || 1;
                  const spd = en.kind === 'bomber' ? 255 : 230;
                  s.bolts.push({
                    id: s.idSeq++,
                    fromPlayer: false,
                    x: en.x - en.radius,
                    y: en.y,
                    vx: (dx / len) * spd,
                    vy: (dy / len) * spd,
                    radius: en.kind === 'bomber' ? 9.5 : 8,
                    damage: 1,
                    color: '#F97316',
                    life: 4.5,
                  });
                }
              }
            } else {
              en.fireTimer -= dt;
              if (en.fireTimer <= 0) {
                en.telegraphTimer = 0.45;
                en.fireTimer = en.kind === 'boss' ? 1.8 : 2.1 + s.rng() * 0.9;
              }
            }
          }

          // Ramming check
          if (Math.hypot(en.x - s.playerX, en.y - s.playerY) < en.radius + 22) {
            if (en.kind !== 'boss') {
              s.enemies.splice(i, 1);
              spawnBurst(en.x, en.y, '#FB923C', 10);
            }
            hitPlayer();
            if (stateRef.current !== 'PLAYING') break;
            continue;
          }

          if (en.x < -70) {
            s.enemies.splice(i, 1);
          }
        }

        // Update Bolts
        for (let i = s.bolts.length - 1; i >= 0; i--) {
          const b = s.bolts[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.life -= dt;

          if (b.life <= 0 || b.x < -40 || b.x > JET_WIDTH + 40 || b.y < 0 || b.y > JET_HEIGHT) {
            s.bolts.splice(i, 1);
            continue;
          }

          if (b.fromPlayer) {
            let hit = false;
            for (let ei = s.enemies.length - 1; ei >= 0; ei--) {
              const en = s.enemies[ei];
              if (Math.hypot(b.x - en.x, b.y - en.y) <= b.radius + en.radius) {
                hit = true;
                en.hp -= b.damage;
                en.hurtFlash = 0.09;
                spawnBurst(b.x, b.y, b.color, 4);

                if (en.hp <= 0) {
                  s.enemies.splice(ei, 1);
                  s.knockouts += 1;
                  s.combo = Math.min(5, s.combo + 1);
                  s.comboTimer = 4.0;
                  const pts = (en.kind === 'boss' ? 180 : en.kind === 'bomber' ? 45 : 30) * s.combo;
                  s.score += pts;
                  const coinDrop = en.kind === 'boss' ? 8 : 2;
                  s.coinsThisRun += coinDrop;
                  sound.play(en.kind === 'boss' ? 'fanfare' : 'explosion');
                  spawnBurst(en.x, en.y, '#FACC15', en.kind === 'boss' ? 20 : 11);
                  addFloat(
                    en.x,
                    en.y - 16,
                    en.kind === 'boss' ? `BOSS KO! +${pts}` : `KO! +${pts}`,
                    '#FACC15',
                  );
                }
                break;
              }
            }
            if (hit) s.bolts.splice(i, 1);
          } else {
            if (Math.hypot(b.x - s.playerX, b.y - s.playerY) < b.radius + 20) {
              s.bolts.splice(i, 1);
              hitPlayer();
              if (stateRef.current !== 'PLAYING') break;
            }
          }
        }

        // Update Pickups (Coins + Powerups)
        for (let i = s.pickups.length - 1; i >= 0; i--) {
          const pk = s.pickups[i];
          pk.x -= 210 * speedMult * dt;
          if (s.magnetTimer > 0 && pk.kind === 'coin') {
            const dx = s.playerX - pk.x;
            const dy = s.playerY - pk.y;
            const d = Math.hypot(dx, dy);
            if (d < 260 && d > 1) {
              pk.x += (dx / d) * 460 * dt;
              pk.y += (dy / d) * 460 * dt;
            }
          }

          if (Math.hypot(pk.x - s.playerX, pk.y - s.playerY) < pk.radius + 28) {
            s.pickups.splice(i, 1);
            if (pk.kind === 'coin') {
              s.coinsThisRun += 1;
              s.score += 15;
              sound.play('coin');
              spawnBurst(pk.x, pk.y, '#FACC15', 5);
            } else if (pk.kind === 'shield') {
              s.hasShield = true;
              setHasShield(true);
              sound.play('powerup');
              addFloat(pk.x, pk.y - 16, 'Bubble Shield!', '#38BDF8');
            } else if (pk.kind === 'triple') {
              s.tripleTimer = 9;
              sound.play('powerup');
              addFloat(pk.x, pk.y - 16, '3X Blaster!', '#C084FC');
            } else if (pk.kind === 'magnet') {
              s.magnetTimer = 9;
              sound.play('powerup');
              addFloat(pk.x, pk.y - 16, 'Coin Magnet!', '#FB923C');
            } else if (pk.kind === 'heart') {
              s.lives = Math.min(3, s.lives + 1);
              setLives(s.lives);
              sound.play('powerup');
              addFloat(pk.x, pk.y - 16, '+1 Heart!', '#FB7185');
            }
            continue;
          }

          if (pk.x < -40) s.pickups.splice(i, 1);
        }

        // Particles & Floating Texts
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

        hudAccum += dt;
        if (hudAccum >= 0.08) {
          hudAccum = 0;
          setScore(Math.floor(s.score));
          setRunCoins(s.coinsThisRun);
          setCombo(s.combo);
          setWave(s.wave);
          setKnockouts(s.knockouts);
          setTripleSec(Math.ceil(s.tripleTimer));
          setMagnetSec(Math.ceil(s.magnetTimer));
        }
      }

      // Render Frame
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(JET_WIDTH * dpr);
      const targetH = Math.round(JET_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      if (s.shakeTimer > 0) {
        ctx.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      }

      drawSkyBackdrop(ctx, worldRef.current, s.scrollX, s.elapsedTime);
      for (const pk of s.pickups) drawSkyPickup(ctx, pk, s.elapsedTime);
      for (const en of s.enemies) drawSkyEnemy(ctx, en, s.elapsedTime);
      for (const b of s.bolts) drawSkyBolt(ctx, b);

      const jettingNow =
        currentState === 'TITLE_MENU' ||
        (currentState === 'PLAYING' && (inputRef.current.jet || inputRef.current.canvasHold));
      drawHeroJetpack(
        ctx,
        saveRef.current.selectedCharacter,
        s.playerX,
        s.playerY,
        s.playerVy,
        jettingNow,
        s.playerY >= JET_GROUND_Y - 28,
        s.hasShield,
        s.tripleTimer,
        s.invulnTimer,
        s.muzzleFlash,
        s.elapsedTime,
        saveRef.current.equippedAccessories,
      );

      drawJetParticles(ctx, s.particles);
      drawJetFloatTexts(ctx, s.floatTexts);

      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [addFloat, computeStars, spawnBurst]);

  const activeCritter = getCritterProfile(saveData.selectedCharacter);
  const currentStars = computeStars(score);
  const nextUnlock = getNextUnlockTarget(saveData);

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['jetpack-squad'] ?? 0}
      coins={saveData.coins + (gameState === 'PLAYING' ? runCoins : 0)}
      combo={combo}
      starsEarned={currentStars}
      extraHud={
        <>
          <span aria-hidden="true" className="text-[#8C7A6B] hidden md:inline">·</span>
          <span className="hidden md:inline text-[#6366F1]">Wave {wave} · {knockouts} KOs</span>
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
      {/* Top Control Strip: World Picker + Auto-Fire Toggle + Active Powerups */}
      <div className="mb-2.5 cartoon-card-soft bg-white px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Sky World">
          <span className="text-xs font-bold text-[#5C4D44] mr-1">Sky:</span>
          {SKY_WORLDS.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => {
                sound.unlockAudio();
                sound.play('pop');
                setSkyWorld(w.id);
              }}
              className={`min-h-[36px] px-2.5 py-1 rounded-xl border-2 border-[#2B1E1A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                skyWorld === w.id ? 'bg-[#E0E7FF] ring-2 ring-[#6366F1]' : 'bg-[#F8F4EC] hover:bg-white'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-[#2B1E1A]"
                style={{ backgroundColor: w.swatch }}
              />
              <span>{w.name}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasShield && (
            <span className="text-xs font-bold text-[#0284C7] inline-flex items-center gap-1">
              <Shield className="w-3.5 h-3.5" /> Shield
            </span>
          )}
          {tripleSec > 0 && (
            <span className="text-xs font-bold text-[#9333EA] inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> 3X ({tripleSec}s)
            </span>
          )}
          {magnetSec > 0 && (
            <span className="text-xs font-bold text-[#EA580C] inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" /> Magnet ({magnetSec}s)
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              sound.unlockAudio();
              sound.play('pop');
              setAutoFire((a) => !a);
            }}
            className={`min-h-[36px] px-3 py-1 rounded-xl border-2 border-[#2B1E1A] text-xs font-bold cursor-pointer whitespace-nowrap ${
              autoFire ? 'bg-[#4ADE80] text-[#2B1E1A]' : 'bg-[#F3EFE6] text-[#5C4D44]'
            }`}
          >
            Auto-Fire: {autoFire ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Stage */}
      <div className="relative cartoon-card overflow-hidden bg-[#60A5FA]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            if (stateRef.current !== 'PLAYING') return;
            sound.unlockAudio();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            inputRef.current.canvasHold = true;
          }}
          onPointerUp={() => {
            inputRef.current.canvasHold = false;
          }}
          onPointerCancel={() => {
            inputRef.current.canvasHold = false;
          }}
          onLostPointerCapture={() => {
            inputRef.current.canvasHold = false;
          }}
          className="block w-full aspect-[960/540] max-h-[54vh] mx-auto touch-none select-none cursor-pointer"
          aria-label="Jetpack Squad sky battle canvas"
        />

        {/* TITLE OVERLAY */}
        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 bg-[#1E1B4B]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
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
                Jetpack Squad with {activeCritter.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-4">
                Hold Fly or Space to soar smoothly! Blast sky drones &amp; giant bosses, collect coin arcs, and grab Bubble Shields &amp; 3X Blasters!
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
                  Sky Adventure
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
                  className="cartoon-btn flex-1 min-h-[52px] bg-[#6366F1] hover:bg-[#4F46E5] text-white font-display text-lg font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>{dailyMode ? 'Start Daily' : 'Take Flight!'}</span>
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
              <h2 className="font-display text-2xl font-bold mb-2">Sky Break</h2>
              <p className="text-sm text-[#5C4D44] mb-5">
                Wave {wave} · {lives} heart{lives === 1 ? '' : 's'} remaining.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#6366F1] hover:bg-[#4F46E5] text-white font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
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
                {isNewBest ? 'New Sky Record!' : dailyWonNow ? 'Daily Flight Won!' : 'Jetpack Cooldown!'}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Wave {wave} · {knockouts} KOs · Coins: +{runCoins}
              </p>

              <div className="grid grid-cols-3 gap-2 mb-4 p-3 rounded-2xl bg-[#F8F4EC] border-2 border-[#2B1E1A] font-mono tabular-nums">
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
                  <div className="text-lg font-bold">{score}</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">KOs</div>
                  <div className="text-lg font-bold text-[#6366F1]">{knockouts}</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Best</div>
                  <div className="text-lg font-bold text-[#059669]">
                    {saveData.highScores['jetpack-squad'] ?? score}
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
                  className="cartoon-btn flex-1 min-h-[50px] bg-[#6366F1] hover:bg-[#4F46E5] text-white font-display text-base font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Fly Again</span>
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

      {/* Simple, Responsive Thumb-Friendly Flight & Blaster Controls */}
      <div className="mt-3 flex flex-wrap items-center gap-2.5 relative z-10">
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
          }}
          onPointerUp={() => { inputRef.current.left = false; }}
          onPointerCancel={() => { inputRef.current.left = false; }}
          onLostPointerCapture={() => { inputRef.current.left = false; }}
          className="cartoon-btn min-h-[60px] px-4 sm:px-5 py-3 bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#2B1E1A] rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-1.5 select-none touch-none cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Left</span>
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
          }}
          onPointerUp={() => { inputRef.current.right = false; }}
          onPointerCancel={() => { inputRef.current.right = false; }}
          onLostPointerCapture={() => { inputRef.current.right = false; }}
          className="cartoon-btn min-h-[60px] px-4 sm:px-5 py-3 bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#2B1E1A] rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-1.5 select-none touch-none cursor-pointer whitespace-nowrap"
        >
          <span className="pointer-events-none">Right</span>
          <ArrowRight className="w-5 h-5 pointer-events-none" />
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
            if (stateRef.current === 'TITLE_MENU') {
              startGame();
            } else {
              inputRef.current.jet = true;
            }
          }}
          onPointerUp={() => { inputRef.current.jet = false; }}
          onPointerCancel={() => { inputRef.current.jet = false; }}
          onLostPointerCapture={() => { inputRef.current.jet = false; }}
          className="cartoon-btn flex-1 min-w-[160px] min-h-[60px] bg-[#FDE047] hover:bg-[#FACC15] text-[#2B1E1A] px-5 py-3 rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer whitespace-nowrap"
        >
          <Zap className="w-5 h-5 fill-current pointer-events-none" />
          <span className="pointer-events-none">Hold to Fly ▲</span>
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
            inputRef.current.fire = true;
          }}
          onPointerUp={() => { inputRef.current.fire = false; }}
          onPointerCancel={() => { inputRef.current.fire = false; }}
          onLostPointerCapture={() => { inputRef.current.fire = false; }}
          className="cartoon-btn min-h-[60px] px-6 py-3 bg-[#FB7185] hover:bg-[#F43F5E] text-white rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-1.5 select-none touch-none cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Blast!</span>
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
