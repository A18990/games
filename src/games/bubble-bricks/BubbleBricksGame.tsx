import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Heart,
  Play,
  RotateCcw,
  Shirt,
  Sparkles,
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
import { BUBBLE_LEVELS, buildLevelBricks } from './levels';
import {
  drawBrickFloatTexts,
  drawBrickParticles,
  drawBubbleBrick,
  drawPearlBall,
  drawPowerBubble,
  drawReefBackdrop,
  drawShellPaddle,
} from './renderer';
import {
  BALL_RADIUS,
  BASE_PADDLE_W,
  BRICK_HEIGHT,
  BRICK_WIDTH,
  PADDLE_H,
  PADDLE_Y,
  WIDE_PADDLE_W,
  type Brick,
  type BrickFloatText,
  type BrickParticle,
  type PearlBall,
  type PowerBubble,
  type PowerKind,
} from './types';

interface BubbleBricksGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const PADDLE_SPEED = 540;
const DAILY_TARGET_SCORE = 900;

export const BubbleBricksGame: React.FC<BubbleBricksGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('bubble-bricks');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [startLevelIdx, setStartLevelIdx] = useState<number>(0);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [combo, setCombo] = useState(1);
  const [lives, setLives] = useState(3);
  const [currentLevelIdx, setCurrentLevelIdx] = useState(0);
  const [wideLeftSec, setWideLeftSec] = useState(0);
  const [powerLeftSec, setPowerLeftSec] = useState(0);
  const [wonAllLevels, setWonAllLevels] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState<AchievementDef[]>([]);
  const [dailyWonNow, setDailyWonNow] = useState(false);
  const [showLocker, setShowLocker] = useState(false);

  const stateRef = useRef<GameState>('TITLE_MENU');
  const saveRef = useRef<CritterSaveData>(saveData);
  const dailyRef = useRef<boolean>(dailyMode);
  const startLevelRef = useRef<number>(startLevelIdx);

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
    startLevelRef.current = startLevelIdx;
  }, [startLevelIdx]);

  const inputRef = useRef({
    left: false,
    right: false,
    tapLeftTimer: 0,
    tapRightTimer: 0,
    dragActive: false,
  });

  const simRef = useRef({
    levelIdx: 0,
    paddleX: BRICK_WIDTH / 2,
    paddleW: BASE_PADDLE_W,
    lives: 3,
    score: 0,
    coinsThisRun: 0,
    chainCombo: 1,
    maxChain: 1,
    wideTimer: 0,
    powerTimer: 0,
    bounceFlash: 0,
    critterReactTimer: 0,
    critterAnim: 'idle' as CritterAnimState,
    elapsedTime: 0,
    idSeq: 1,
    rng: Math.random,
    bricks: buildLevelBricks(0, 1) as Brick[],
    balls: [] as PearlBall[],
    powerUps: [] as PowerBubble[],
    particles: [] as BrickParticle[],
    floatTexts: [] as BrickFloatText[],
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
        vy: Math.sin(angle) * spd,
        size: 3.5 + Math.random() * 3,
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
      vy: -36,
      text,
      color,
      life: 1.05,
      maxLife: 1.05,
    });
  }, []);

  const makeDockedBall = useCallback((paddleX: number): PearlBall => {
    const s = simRef.current;
    return {
      id: s.idSeq++,
      x: paddleX,
      y: PADDLE_Y - BALL_RADIUS - 1,
      vx: 0,
      vy: 0,
      radius: BALL_RADIUS,
      stuckToPaddle: true,
      stuckOffsetX: 0,
      trail: [],
    };
  }, []);

  const launchStuckBalls = useCallback(() => {
    if (stateRef.current !== 'PLAYING') return;
    const s = simRef.current;
    const lvl = BUBBLE_LEVELS[s.levelIdx] ?? BUBBLE_LEVELS[0];
    let launchedAny = false;
    for (const b of s.balls) {
      if (b.stuckToPaddle) {
        const angle = -Math.PI / 2 + (s.rng() * 2 - 1) * 0.26;
        b.vx = Math.cos(angle) * lvl.ballSpeed;
        b.vy = Math.sin(angle) * lvl.ballSpeed;
        b.stuckToPaddle = false;
        launchedAny = true;
      }
    }
    if (launchedAny) {
      sound.play('boing');
      s.bounceFlash = 0.14;
    }
  }, []);

  const loadLevel = useCallback(
    (levelIdx: number, resetScoreAndLives: boolean) => {
      const s = simRef.current;
      const clampedIdx = Math.max(0, Math.min(BUBBLE_LEVELS.length - 1, levelIdx));
      s.levelIdx = clampedIdx;
      s.paddleX = BRICK_WIDTH / 2;
      s.paddleW = BASE_PADDLE_W;
      s.wideTimer = 0;
      s.powerTimer = 0;
      s.chainCombo = 1;
      s.powerUps = [];
      s.particles = [];
      s.floatTexts = [];
      s.bricks = buildLevelBricks(clampedIdx, s.idSeq);
      s.idSeq += s.bricks.length + 10;
      s.balls = [makeDockedBall(s.paddleX)];

      if (resetScoreAndLives) {
        s.rng = dailyRef.current
          ? createSeededRng(getDateSeed(`bubble-bricks-${getTodayDateString()}`))
          : Math.random;
        s.lives = 3;
        s.score = 0;
        s.coinsThisRun = 0;
        s.maxChain = 1;
        s.elapsedTime = 0;
        setScore(0);
        setRunCoins(0);
        setLives(3);
        setWonAllLevels(false);
        setIsNewBest(false);
        setEarnedBadges([]);
        setDailyWonNow(false);
      }

      setCurrentLevelIdx(clampedIdx);
      setCombo(1);
      setWideLeftSec(0);
      setPowerLeftSec(0);
      const lvlDef = BUBBLE_LEVELS[clampedIdx];
      addFloat(
        BRICK_WIDTH / 2,
        BRICK_HEIGHT * 0.58,
        `Stage ${lvlDef.level}: ${lvlDef.name}`,
        '#EC4899',
      );
    },
    [addFloat, makeDockedBall],
  );

  const startGame = useCallback(() => {
    sound.unlockAudio();
    const initialLvl = dailyRef.current ? 0 : startLevelRef.current;
    loadLevel(initialLvl, true);
    inputRef.current = {
      left: false,
      right: false,
      tapLeftTimer: 0,
      tapRightTimer: 0,
      dragActive: false,
    };
    sound.play('start');
    sound.startMusic('bubble-bricks');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [loadLevel]);

  const restartGame = useCallback(() => {
    sound.unlockAudio();
    const initialLvl = dailyRef.current ? 0 : startLevelRef.current;
    loadLevel(initialLvl, true);
    inputRef.current = {
      left: false,
      right: false,
      tapLeftTimer: 0,
      tapRightTimer: 0,
      dragActive: false,
    };
    sound.play('start');
    sound.startMusic('bubble-bricks');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [loadLevel]);

  const togglePause = useCallback(() => {
    sound.unlockAudio();
    if (stateRef.current === 'PLAYING') {
      sound.play('pause');
      sound.stopMusic();
      stateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      sound.play('start');
      sound.startMusic('bubble-bricks');
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  useEffect(() => {
    return () => sound.stopMusic();
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        inputRef.current.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        inputRef.current.right = true;
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (stateRef.current === 'TITLE_MENU' && e.code === 'Space') {
          e.preventDefault();
          startGame();
        } else if (stateRef.current === 'PLAYING') {
          e.preventDefault();
          sound.unlockAudio();
          launchStuckBalls();
        }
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
  }, [launchStuckBalls, restartGame, startGame, togglePause]);

  // Main 60FPS Reef Physics Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;

    const finishRun = (clearedAll: boolean) => {
      const s = simRef.current;
      sound.stopMusic();
      const lifeBonus = clearedAll ? s.lives * 100 : 0;
      const totalScore = s.score + lifeBonus;
      const stars = computeStars(totalScore);
      const res = recordRunResult({
        gameId: 'bubble-bricks',
        score: totalScore,
        coinsEarned: s.coinsThisRun + (clearedAll ? 25 : 0),
        starsEarned: stars,
        nearMissCount: s.maxChain,
        isDailyChallenge: dailyRef.current,
        dailyTargetScore: DAILY_TARGET_SCORE,
      });
      if (clearedAll || res.isNewBest) {
        sound.play(clearedAll ? 'fanfare' : 'record');
      }
      setScore(totalScore);
      setWonAllLevels(clearedAll);
      setIsNewBest(res.isNewBest);
      setEarnedBadges(res.newlyUnlockedAchievements);
      setDailyWonNow(res.dailyChallengeWonNow);
      setSaveData(res.save);
      stateRef.current = 'GAME_OVER';
      setGameState('GAME_OVER');
    };

    const spawnPowerBubble = (x: number, y: number, guaranteedPower: boolean) => {
      const s = simRef.current;
      const roll = s.rng();
      let kind: PowerKind | null = null;
      if (guaranteedPower) {
        kind = roll < 0.42 ? 'multiball' : roll < 0.78 ? 'wide' : 'power';
      } else if (roll < 0.14) {
        const sub = s.rng();
        kind = sub < 0.34 ? 'wide' : sub < 0.66 ? 'multiball' : sub < 0.84 ? 'coin' : 'power';
      }
      if (!kind) return;
      s.powerUps.push({
        id: s.idSeq++,
        kind,
        x,
        y,
        vy: 145,
        radius: 15,
        bobPhase: s.rng() * Math.PI * 2,
      });
    };

    const applyPower = (kind: PowerKind, px: number, py: number) => {
      const s = simRef.current;
      s.critterAnim = 'happy';
      s.critterReactTimer = 0.75;

      if (kind === 'wide') {
        s.wideTimer = 11;
        sound.play('powerup');
        addFloat(px, py - 18, 'Wide Shell!', '#0284C7');
      } else if (kind === 'power') {
        s.powerTimer = 6.5;
        sound.play('powerup');
        addFloat(px, py - 18, 'Star Pearl!', '#EAB308');
      } else if (kind === 'coin') {
        s.coinsThisRun += 3;
        s.score += 45;
        sound.play('coin');
        addFloat(px, py - 18, '+3 Coins!', '#16A34A');
      } else if (kind === 'multiball') {
        sound.play('powerup');
        const source = s.balls[0];
        const lvl = BUBBLE_LEVELS[s.levelIdx] ?? BUBBLE_LEVELS[0];
        if (source) {
          if (source.stuckToPaddle) {
            source.stuckToPaddle = false;
            source.vx = 0;
            source.vy = -lvl.ballSpeed;
          }
          const angles = [-0.42, 0.42];
          for (const da of angles) {
            if (s.balls.length >= 5) break;
            const baseA = Math.atan2(source.vy, source.vx);
            const nextA = baseA + da;
            const spd = Math.hypot(source.vx, source.vy) || lvl.ballSpeed;
            let nvx = Math.cos(nextA) * spd;
            let nvy = Math.sin(nextA) * spd;
            if (Math.abs(nvy) < spd * 0.3) nvy = -spd * 0.55;
            s.balls.push({
              id: s.idSeq++,
              x: source.x,
              y: source.y,
              vx: nvx,
              vy: nvy,
              radius: BALL_RADIUS,
              stuckToPaddle: false,
              stuckOffsetX: 0,
              trail: [],
            });
          }
        }
        addFloat(px, py - 18, 'Multi-Pearl x3!', '#9333EA');
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const s = simRef.current;
      const currentState = stateRef.current;

      if (currentState === 'TITLE_MENU') {
        s.elapsedTime += dt;
        s.paddleX = BRICK_WIDTH / 2 + Math.sin(s.elapsedTime * 1.4) * 110;
        if (s.balls[0]) {
          s.balls[0].x = s.paddleX;
          s.balls[0].y = PADDLE_Y - BALL_RADIUS - 1;
        }
      } else if (currentState === 'PLAYING') {
        s.elapsedTime += dt;
        if (s.bounceFlash > 0) s.bounceFlash = Math.max(0, s.bounceFlash - dt);
        if (s.wideTimer > 0) s.wideTimer = Math.max(0, s.wideTimer - dt);
        if (s.powerTimer > 0) s.powerTimer = Math.max(0, s.powerTimer - dt);
        if (s.critterReactTimer > 0) {
          s.critterReactTimer = Math.max(0, s.critterReactTimer - dt);
          if (s.critterReactTimer === 0) s.critterAnim = 'idle';
        }

        const targetW = s.wideTimer > 0 ? WIDE_PADDLE_W : BASE_PADDLE_W;
        s.paddleW += (targetW - s.paddleW) * Math.min(1, dt * 12);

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
          s.paddleX += moveDir * PADDLE_SPEED * dt;
        }
        const halfPaddle = s.paddleW / 2;
        s.paddleX = Math.max(halfPaddle + 10, Math.min(BRICK_WIDTH - halfPaddle - 10, s.paddleX));

        for (const brick of s.bricks) {
          if (brick.hitFlash > 0) brick.hitFlash = Math.max(0, brick.hitFlash - dt);
        }

        const lvlDef = BUBBLE_LEVELS[s.levelIdx] ?? BUBBLE_LEVELS[0];

        // Sub-stepped Pearl Ball Physics
        for (const ball of s.balls) {
          if (ball.stuckToPaddle) {
            ball.x = s.paddleX + ball.stuckOffsetX;
            ball.y = PADDLE_Y - ball.radius - 1;
            ball.trail = [];
            continue;
          }

          ball.trail.push({ x: ball.x, y: ball.y });
          if (ball.trail.length > 7) ball.trail.shift();

          const spd = Math.hypot(ball.vx, ball.vy) || lvlDef.ballSpeed;
          const steps = Math.max(1, Math.ceil((spd * dt) / 5));
          const subDt = dt / steps;

          for (let step = 0; step < steps; step++) {
            ball.x += ball.vx * subDt;
            ball.y += ball.vy * subDt;

            // Left / Right walls
            if (ball.x - ball.radius < 6) {
              ball.x = 6 + ball.radius;
              ball.vx = Math.abs(ball.vx);
              sound.play('pop');
            } else if (ball.x + ball.radius > BRICK_WIDTH - 6) {
              ball.x = BRICK_WIDTH - 6 - ball.radius;
              ball.vx = -Math.abs(ball.vx);
              sound.play('pop');
            }

            // Ceiling bounce
            if (ball.y - ball.radius < 6) {
              ball.y = 6 + ball.radius;
              ball.vy = Math.abs(ball.vy);
              sound.play('pop');
            }

            // Seashell paddle bounce
            if (
              ball.vy > 0 &&
              ball.y + ball.radius >= PADDLE_Y &&
              ball.y - ball.radius <= PADDLE_Y + PADDLE_H &&
              ball.x + ball.radius >= s.paddleX - halfPaddle - 4 &&
              ball.x - ball.radius <= s.paddleX + halfPaddle + 4
            ) {
              const hitOffset = Math.max(
                -1,
                Math.min(1, (ball.x - s.paddleX) / Math.max(24, halfPaddle)),
              );
              const bounceAngle = -Math.PI / 2 + hitOffset * 0.92;
              const targetSpd = Math.min(590, Math.max(lvlDef.ballSpeed, spd));
              ball.vx = Math.cos(bounceAngle) * targetSpd;
              ball.vy = Math.sin(bounceAngle) * targetSpd;
              ball.y = PADDLE_Y - ball.radius - 1;
              s.chainCombo = 1;
              s.bounceFlash = 0.14;
              sound.play('boing');
              spawnBurst(ball.x, PADDLE_Y, '#F9A8D4', 4);
            }

            // Brick collisions
            for (let bi = s.bricks.length - 1; bi >= 0; bi--) {
              const br = s.bricks[bi];
              const closestX = Math.max(br.x, Math.min(ball.x, br.x + br.w));
              const closestY = Math.max(br.y, Math.min(ball.y, br.y + br.h));
              const dx = ball.x - closestX;
              const dy = ball.y - closestY;
              if (dx * dx + dy * dy <= ball.radius * ball.radius) {
                const dmg = s.powerTimer > 0 ? 2 : 1;
                const willBreak = br.hp - dmg <= 0;

                // Star Pearl pierces cleanly through bricks it destroys!
                if (!(s.powerTimer > 0 && willBreak)) {
                  const overlapLeft = ball.x + ball.radius - br.x;
                  const overlapRight = br.x + br.w - (ball.x - ball.radius);
                  const overlapTop = ball.y + ball.radius - br.y;
                  const overlapBottom = br.y + br.h - (ball.y - ball.radius);
                  const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
                  if (minOverlap === overlapLeft) {
                    ball.vx = -Math.abs(ball.vx);
                    ball.x = br.x - ball.radius - 0.5;
                  } else if (minOverlap === overlapRight) {
                    ball.vx = Math.abs(ball.vx);
                    ball.x = br.x + br.w + ball.radius + 0.5;
                  } else if (minOverlap === overlapTop) {
                    ball.vy = -Math.abs(ball.vy);
                    ball.y = br.y - ball.radius - 0.5;
                  } else {
                    ball.vy = Math.abs(ball.vy);
                    ball.y = br.y + br.h + ball.radius + 0.5;
                  }

                  // Prevent horizontal stall loops
                  const curSpd = Math.hypot(ball.vx, ball.vy) || lvlDef.ballSpeed;
                  if (Math.abs(ball.vy) < curSpd * 0.28) {
                    const signY = ball.vy >= 0 ? 1 : -1;
                    ball.vy = signY * curSpd * 0.34;
                    const remX = Math.sqrt(Math.max(1, curSpd * curSpd - ball.vy * ball.vy));
                    ball.vx = (ball.vx >= 0 ? 1 : -1) * remX;
                  }
                }

                br.hp -= dmg;
                br.hitFlash = 0.08;
                s.chainCombo = Math.min(6, s.chainCombo + 1);
                s.maxChain = Math.max(s.maxChain, s.chainCombo);
                sound.playCombo(s.chainCombo);

                if (br.hp <= 0) {
                  const bx = br.x + br.w / 2;
                  const by = br.y + br.h / 2;
                  s.bricks.splice(bi, 1);

                  const pts = (br.maxHp * 15 + (br.special ? 15 : 0)) * s.chainCombo;
                  s.score += pts;

                  if (br.special === 'coin') {
                    s.coinsThisRun += 2;
                    sound.play('coin');
                    addFloat(bx, by, `+2 Coins · +${pts}`, '#16A34A');
                  } else if (s.chainCombo >= 3) {
                    addFloat(bx, by, `Chain x${s.chainCombo}! +${pts}`, '#EC4899');
                  }

                  spawnBurst(bx, by, '#FFFFFF', 7);
                  spawnPowerBubble(bx, by, br.special === 'power');
                } else {
                  s.score += 10;
                  spawnBurst(closestX, closestY, '#BAE6FD', 4);
                }

                if (!(s.powerTimer > 0 && willBreak)) {
                  break;
                }
              }
            }
          }
        }

        // Drop missed balls below bottom reef
        s.balls = s.balls.filter((b) => b.y - b.radius <= BRICK_HEIGHT + 16);

        if (s.balls.length === 0) {
          s.lives -= 1;
          setLives(s.lives);
          s.chainCombo = 1;
          s.wideTimer = 0;
          s.powerTimer = 0;
          s.critterAnim = 'hurt';
          s.critterReactTimer = 0.9;
          sound.play('bump');

          if (s.lives <= 0) {
            finishRun(false);
          } else {
            s.balls = [makeDockedBall(s.paddleX)];
            addFloat(s.paddleX, PADDLE_Y - 28, `${s.lives} Pearl${s.lives > 1 ? 's' : ''} Left!`, '#E11D48');
          }
        }

        // Power-up Bubble Falls & Catch
        for (let i = s.powerUps.length - 1; i >= 0; i--) {
          const pu = s.powerUps[i];
          pu.y += pu.vy * dt;
          if (
            pu.y + pu.radius >= PADDLE_Y &&
            pu.y - pu.radius <= PADDLE_Y + PADDLE_H + 8 &&
            pu.x + pu.radius >= s.paddleX - halfPaddle &&
            pu.x - pu.radius <= s.paddleX + halfPaddle
          ) {
            s.powerUps.splice(i, 1);
            applyPower(pu.kind, pu.x, PADDLE_Y);
            continue;
          }
          if (pu.y - pu.radius > BRICK_HEIGHT + 20) {
            s.powerUps.splice(i, 1);
          }
        }

        // Level Clear Check!
        if (stateRef.current === 'PLAYING' && s.bricks.length === 0) {
          const levelBonus = 120 + (s.levelIdx + 1) * 15;
          s.score += levelBonus;
          s.coinsThisRun += 4;
          s.critterAnim = 'win';
          s.critterReactTimer = 1.2;

          if (s.levelIdx + 1 >= BUBBLE_LEVELS.length) {
            finishRun(true);
          } else {
            sound.play('fanfare');
            loadLevel(s.levelIdx + 1, false);
          }
        }

        // Particles & floating texts
        for (const p of s.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 260 * dt;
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
          setCombo(s.chainCombo);
          setWideLeftSec(Math.ceil(s.wideTimer));
          setPowerLeftSec(Math.ceil(s.powerTimer));
        }
      }

      // Render Frame
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(BRICK_WIDTH * dpr);
      const targetH = Math.round(BRICK_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      drawReefBackdrop(ctx, s.elapsedTime, s.levelIdx);
      for (const brick of s.bricks) drawBubbleBrick(ctx, brick);
      for (const pu of s.powerUps) drawPowerBubble(ctx, pu, s.elapsedTime);

      drawShellPaddle(
        ctx,
        s.paddleX,
        s.paddleW,
        saveRef.current.selectedCharacter,
        saveRef.current.equippedAccessories,
        currentState === 'GAME_OVER' ? (s.lives > 0 ? 'win' : 'hurt') : s.critterAnim,
        s.elapsedTime,
        s.wideTimer,
        s.powerTimer,
        s.bounceFlash,
      );

      for (const ball of s.balls) {
        drawPearlBall(ctx, ball, s.powerTimer > 0);
      }

      drawBrickParticles(ctx, s.particles);
      drawBrickFloatTexts(ctx, s.floatTexts);

      // Subtle launch prompt if pearl is docked on paddle
      if (currentState === 'PLAYING' && s.balls.some((b) => b.stuckToPaddle)) {
        ctx.save();
        ctx.font = 'bold 16px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#2B1E1A';
        const promptY = PADDLE_Y - 34;
        ctx.strokeText('Tap Canvas, Launch, or Space to Shoot!', BRICK_WIDTH / 2, promptY);
        ctx.fillStyle = '#FFFDF7';
        ctx.fillText('Tap Canvas, Launch, or Space to Shoot!', BRICK_WIDTH / 2, promptY);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [addFloat, computeStars, loadLevel, makeDockedBall, spawnBurst]);

  const movePaddleToPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const worldX = ((e.clientX - rect.left) / rect.width) * BRICK_WIDTH;
    const half = simRef.current.paddleW / 2;
    simRef.current.paddleX = Math.max(half + 10, Math.min(BRICK_WIDTH - half - 10, worldX));
  };

  const activeCritter = getCritterProfile(saveData.selectedCharacter);
  const currentStars = computeStars(score);
  const nextUnlock = getNextUnlockTarget(saveData);
  const activeLevelDef = BUBBLE_LEVELS[currentLevelIdx] ?? BUBBLE_LEVELS[0];
  const selectedStartDef = BUBBLE_LEVELS[startLevelIdx] ?? BUBBLE_LEVELS[0];

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['bubble-bricks'] ?? 0}
      coins={saveData.coins + (gameState === 'PLAYING' ? runCoins : 0)}
      combo={combo}
      starsEarned={currentStars}
      extraHud={
        <>
          <span aria-hidden="true" className="text-[#8C7A6B] hidden md:inline">·</span>
          <span className="hidden md:inline text-[#DB2777]">
            Lvl {activeLevelDef.level}/20
          </span>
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
      {/* Active Power-Up Status Bar */}
      {gameState === 'PLAYING' && (wideLeftSec > 0 || powerLeftSec > 0) && (
        <div className="mb-2 flex flex-wrap items-center gap-3 text-sm font-bold">
          {wideLeftSec > 0 && (
            <span className="text-[#0284C7]">Wide Shell: {wideLeftSec}s</span>
          )}
          {powerLeftSec > 0 && (
            <span className="text-[#D97706]">Star Pearl Pierce: {powerLeftSec}s</span>
          )}
        </div>
      )}

      {/* Stage */}
      <div className="relative cartoon-card overflow-hidden bg-[#BAE6FD]">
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
            movePaddleToPointer(e);
            launchStuckBalls();
          }}
          onPointerMove={(e) => {
            if (stateRef.current !== 'PLAYING') return;
            if (e.pointerType === 'mouse' || inputRef.current.dragActive) {
              movePaddleToPointer(e);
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
          className="block w-full max-w-3xl aspect-[760/560] max-h-[54vh] mx-auto touch-none select-none cursor-pointer"
          aria-label="Bubble Bricks game canvas"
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
                Bubble Bricks with {activeCritter.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Bounce glowing pearls across 20 colorful reef levels! Catch Multi-Ball, Wide Shell, and Star Pearl power bubbles.
              </p>

              {/* Mode Picker */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#F3EFE6] rounded-xl border-2 border-[#2B1E1A] mb-3">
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
                  20 Reef Levels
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

              {/* Start Stage Picker (1..20) */}
              {!dailyMode && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FDF2F8] border-2 border-[#2B1E1A] mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      sound.unlockAudio();
                      sound.play('pop');
                      setStartLevelIdx((prev) => (prev - 1 + BUBBLE_LEVELS.length) % BUBBLE_LEVELS.length);
                    }}
                    className="cartoon-btn w-9 h-9 bg-white hover:bg-[#FCE7F3] rounded-lg inline-flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Previous level"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm truncate">
                      Stage {selectedStartDef.level}/20 · {selectedStartDef.name}
                    </div>
                    <div className="text-[11px] text-[#6E5D53] truncate">{selectedStartDef.subtitle}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sound.unlockAudio();
                      sound.play('pop');
                      setStartLevelIdx((prev) => (prev + 1) % BUBBLE_LEVELS.length);
                    }}
                    className="cartoon-btn w-9 h-9 bg-white hover:bg-[#FCE7F3] rounded-lg inline-flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Next level"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={startGame}
                  className="cartoon-btn flex-1 min-h-[52px] bg-[#EC4899] hover:bg-[#DB2777] text-white font-display text-lg font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>{dailyMode ? 'Start Daily' : 'Start Reef'}</span>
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
              <h2 className="font-display text-2xl font-bold mb-2">Lagoon Break</h2>
              <p className="text-sm text-[#5C4D44] mb-5">
                Stage {activeLevelDef.level}: {activeLevelDef.name} · {lives} pearl{lives === 1 ? '' : 's'} left.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#EC4899] hover:bg-[#DB2777] text-white font-bold py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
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

        {/* GAME OVER / VICTORY OVERLAY */}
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
                {wonAllLevels
                  ? 'All 20 Reefs Cleared!'
                  : isNewBest
                    ? 'New Reef Record!'
                    : dailyWonNow
                      ? 'Daily Reef Won!'
                      : 'Out of Pearls!'}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Reached Stage {activeLevelDef.level}/20 · Coins: +{runCoins}
              </p>

              <div className="grid grid-cols-3 gap-2 mb-4 p-3 rounded-2xl bg-[#F8F4EC] border-2 border-[#2B1E1A] font-mono tabular-nums">
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Score</div>
                  <div className="text-lg font-bold">{score}</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Stage</div>
                  <div className="text-lg font-bold text-[#DB2777]">{activeLevelDef.level}/20</div>
                </div>
                <div>
                  <div className="text-xs font-sans font-bold text-[#6E5D53]">Best</div>
                  <div className="text-lg font-bold text-[#059669]">
                    {saveData.highScores['bubble-bricks'] ?? score}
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
                  className="cartoon-btn flex-1 min-h-[50px] bg-[#EC4899] hover:bg-[#DB2777] text-white font-display text-base font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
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

      {/* Big Thumb-Friendly Paddle & Launch Controls */}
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
          className="cartoon-btn flex-1 min-h-[60px] bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#2B1E1A] px-4 py-3.5 rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-6 h-6 pointer-events-none" />
          <span className="pointer-events-none">Slide Left</span>
        </button>

        <button
          type="button"
          onPointerDown={() => {
            sound.unlockAudio();
            launchStuckBalls();
          }}
          onClick={() => {
            sound.unlockAudio();
            launchStuckBalls();
          }}
          className="cartoon-btn min-h-[60px] px-5 sm:px-7 py-3.5 bg-[#F472B6] hover:bg-[#EC4899] text-white rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-2 select-none touch-manipulation cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Launch</span>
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
          className="cartoon-btn flex-1 min-h-[60px] bg-[#FDE047] hover:bg-[#FACC15] text-[#2B1E1A] px-4 py-3.5 rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer whitespace-nowrap"
        >
          <span className="pointer-events-none">Slide Right</span>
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
