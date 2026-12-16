import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Calendar, Feather, Play, RotateCcw, Shirt, Star } from 'lucide-react';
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
  drawBambooGate,
  drawWindZone,
  drawWingBackdrop,
  drawWingCoin,
  drawWingFloatTexts,
  drawWingFlyer,
  drawWingParticles,
  WING_GROUND_Y,
  WING_WIDTH,
  WING_HEIGHT,
} from './renderer';
import type { BambooGate, WingCoin, WingFloatText, WingParticle, WingWindZone } from './types';

interface WingHopGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const FLYER_X = 210;
const GRAVITY = 1280;
const FLAP_VY = -435;
const DAILY_TARGET_SCORE = 25;

export const WingHopGame: React.FC<WingHopGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('wing-hop');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [combo, setCombo] = useState(1);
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
    playerY: 220,
    playerVy: 0,
    scrollX: 0,
    score: 0,
    coinsThisRun: 0,
    combo: 1,
    perfectPasses: 0,
    elapsedTime: 0,
    spawnTimer: 0.9,
    idSeq: 1,
    rng: Math.random,
    gates: [] as BambooGate[],
    winds: [] as WingWindZone[],
    coins: [] as WingCoin[],
    particles: [] as WingParticle[],
    floatTexts: [] as WingFloatText[],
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

  const spawnFeather = useCallback((x: number, y: number, color: string, count: number) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      s.particles.push({
        x,
        y,
        vx: -80 + (Math.random() - 0.5) * 140,
        vy: (Math.random() - 0.5) * 120,
        life: 0.45 + Math.random() * 0.2,
        maxLife: 0.65,
        size: 4 + Math.random() * 2.5,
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
      life: 0.95,
      maxLife: 0.95,
    });
  }, []);

  const resetSimulation = useCallback(() => {
    const s = simRef.current;
    s.rng = dailyRef.current
      ? createSeededRng(getDateSeed(`wing-hop-${getTodayDateString()}`))
      : Math.random;
    s.playerY = 230;
    s.playerVy = -180;
    s.scrollX = 0;
    s.score = 0;
    s.coinsThisRun = 0;
    s.combo = 1;
    s.perfectPasses = 0;
    s.elapsedTime = 0;
    s.spawnTimer = 0.7;
    s.gates = [];
    s.winds = [];
    s.coins = [];
    s.particles = [];
    s.floatTexts = [];

    setScore(0);
    setRunCoins(0);
    setCombo(1);
    setIsNewBest(false);
    setEarnedBadges([]);
    setDailyWonNow(false);
  }, []);

  const startGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('wing-hop');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const restartGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('wing-hop');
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
      sound.startMusic('wing-hop');
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  const flap = useCallback(() => {
    if (stateRef.current === 'TITLE_MENU') {
      startGame();
      return;
    }
    if (stateRef.current !== 'PLAYING') return;
    simRef.current.playerVy = FLAP_VY;
    sound.play('whoosh');
    spawnFeather(FLYER_X - 10, simRef.current.playerY + 6, '#FFFFFF', 4);
  }, [spawnFeather, startGame]);

  useEffect(() => {
    return () => sound.stopMusic();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (stateRef.current === 'GAME_OVER') {
          restartGame();
        } else {
          flap();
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
  }, [flap, restartGame, togglePause]);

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
        gameId: 'wing-hop',
        score: s.score,
        coinsEarned: s.coinsThisRun,
        starsEarned: stars,
        nearMissCount: s.perfectPasses,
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
        s.playerY = 230 + Math.sin(s.elapsedTime * 3) * 20;
      } else if (currentState === 'PLAYING') {
        s.elapsedTime += dt;
        const speed = 250 + Math.min(110, s.score * 2.2);
        s.scrollX += speed * dt;

        let windForce = 0;
        for (const wz of s.winds) {
          wz.x -= speed * dt;
          if (FLYER_X >= wz.x && FLYER_X <= wz.x + wz.w) windForce += wz.forceY;
        }
        s.winds = s.winds.filter((wz) => wz.x + wz.w > -40);

        s.playerVy += (GRAVITY + windForce) * dt;
        s.playerY += s.playerVy * dt;

        if (s.playerY < 26) {
          s.playerY = 26;
          s.playerVy = Math.max(0, s.playerVy);
        }

        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const r = s.rng;
          const gapHeight = Math.max(138, 174 - Math.min(34, s.score * 0.7));
          const gapY = 125 + r() * (WING_GROUND_Y - 250);
          const canMove = s.score >= 8 && r() < 0.45;
          s.gates.push({
            id: s.idSeq++,
            x: WING_WIDTH + 30,
            gapY,
            baseGapY: gapY,
            gapHeight,
            width: 58,
            passed: false,
            movingAmp: canMove ? 32 + r() * 22 : 0,
            movingSpeed: 1.8 + r() * 1.1,
            phase: r() * Math.PI * 2,
          });

          if (r() < 0.7) {
            s.coins.push({
              id: s.idSeq++,
              x: WING_WIDTH + 59,
              y: gapY,
              collected: false,
              bobPhase: r() * Math.PI * 2,
            });
          }

          if (s.score >= 14 && r() < 0.35) {
            s.winds.push({
              id: s.idSeq++,
              x: WING_WIDTH + 160,
              w: 110,
              forceY: r() < 0.5 ? -520 : 460,
            });
          }

          s.spawnTimer = 1.48;
        }

        const pr = 17;
        for (const g of s.gates) {
          g.x -= speed * dt;
          if (g.movingAmp > 0) {
            g.gapY = g.baseGapY + Math.sin(s.elapsedTime * g.movingSpeed + g.phase) * g.movingAmp;
          }

          const topEnd = g.gapY - g.gapHeight / 2;
          const botStart = g.gapY + g.gapHeight / 2;
          if (
            FLYER_X + pr > g.x &&
            FLYER_X - pr < g.x + g.width &&
            (s.playerY - pr < topEnd || s.playerY + pr > botStart)
          ) {
            sound.play('bump');
            finishRun();
            break;
          }

          if (!g.passed && g.x + g.width < FLYER_X) {
            g.passed = true;
            const centerDist = Math.abs(s.playerY - g.gapY);
            if (centerDist < 28) {
              s.score += 2;
              s.perfectPasses += 1;
              s.combo = Math.min(5, s.combo + 1);
              sound.playCombo(s.combo);
              addFloat(FLYER_X, s.playerY - 30, 'Center! +2', '#FACC15');
            } else {
              s.score += 1;
              s.combo = 1;
              sound.play('coin');
            }
            setScore(s.score);
            setCombo(s.combo);
          }
        }
        s.gates = s.gates.filter((g) => g.x + g.width > -50);

        for (const c of s.coins) {
          if (c.collected) continue;
          c.x -= speed * dt;
          if (Math.hypot(FLYER_X - c.x, s.playerY - c.y) < 30) {
            c.collected = true;
            s.coinsThisRun += 1;
            sound.play('coin');
            setRunCoins(s.coinsThisRun);
            spawnFeather(c.x, c.y, '#FACC15', 5);
          }
        }
        s.coins = s.coins.filter((c) => !c.collected && c.x > -40);

        if (stateRef.current === 'PLAYING' && s.playerY + pr >= WING_GROUND_Y) {
          sound.play('bump');
          finishRun();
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
      const targetW = Math.round(WING_WIDTH * dpr);
      const targetH = Math.round(WING_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      drawWingBackdrop(ctx, s.scrollX);
      for (const wz of s.winds) drawWindZone(ctx, wz, s.elapsedTime);
      for (const g of s.gates) drawBambooGate(ctx, g);
      for (const c of s.coins) drawWingCoin(ctx, c, s.elapsedTime);
      drawWingFlyer(
        ctx,
        saveRef.current.selectedCharacter,
        FLYER_X,
        s.playerY,
        s.playerVy,
        s.elapsedTime,
        saveRef.current.equippedAccessories,
        currentState === 'GAME_OVER' ? 'hurt' : 'jump',
      );
      drawWingParticles(ctx, s.particles);
      drawWingFloatTexts(ctx, s.floatTexts);
      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [addFloat, computeStars, spawnFeather]);

  const activeCritter = getCritterProfile(saveData.selectedCharacter);
  const currentStars = computeStars(score);
  const nextUnlock = getNextUnlockTarget(saveData);
  const medalLabel = score >= 50 ? 'Gold Owl Medal' : score >= 25 ? 'Silver Owl Medal' : score >= 10 ? 'Bronze Owl Medal' : null;

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['wing-hop'] ?? 0}
      coins={saveData.coins + (gameState === 'PLAYING' ? runCoins : 0)}
      combo={combo}
      starsEarned={currentStars}
      extraHud={
        medalLabel ? (
          <>
            <span aria-hidden="true" className="text-[#8C7A6B] hidden md:inline">·</span>
            <span className="hidden md:inline-flex items-center gap-1 text-[#0284C7]">
              <Award className="w-3.5 h-3.5" /> {medalLabel}
            </span>
          </>
        ) : undefined
      }
      onStart={startGame}
      onPauseToggle={togglePause}
      onRestart={restartGame}
      onHome={onHome}
    >
      <div className="relative cartoon-card overflow-hidden bg-[#7DD3FC]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            e.preventDefault();
            sound.unlockAudio();
            flap();
          }}
          className="block w-full aspect-[920/520] max-h-[65vh] mx-auto touch-none select-none cursor-pointer"
          aria-label="Wing Hop game canvas"
        />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#0F172A]/35 backdrop-blur-[2px] flex items-center justify-center p-4">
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
                Wing Hop with {activeCritter.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-4">
                Tap to flutter cleanly between bamboo gates. Hit the center for +2 points &amp; unlock Owl Medals at 10, 25, and 50!
              </p>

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
                  Endless Flight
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
                  className="cartoon-btn flex-1 min-h-[52px] bg-[#0EA5E9] hover:bg-[#0284C7] text-white font-display text-lg font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Start Flight</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLocker(true)}
                  className="cartoon-btn min-h-[52px] bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] font-bold py-3 px-5 rounded-xl text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Shirt className="w-4 h-4" />
                  <span>Critter</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="cartoon-card bg-[#FFFDF7] p-6 max-w-sm w-full text-center">
              <h2 className="font-display text-2xl font-bold mb-2">Perch Break</h2>
              <p className="text-sm text-[#5C4D44] mb-5">{activeCritter.name} is resting on a branch.</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#0EA5E9] text-white font-bold rounded-xl py-2.5 cursor-pointer"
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
                {isNewBest ? 'New Flight Record!' : dailyWonNow ? 'Daily Flight Won!' : 'Soft Bamboo Bonk!'}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Score: {score} {medalLabel ? `· ${medalLabel}` : ''} · Coins: +{runCoins}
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
                  className="cartoon-btn flex-1 min-h-[50px] bg-[#0EA5E9] hover:bg-[#0284C7] text-white font-display font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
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

      {/* Big Thumb-Friendly Flap Button */}
      <div className="mt-4 relative z-10">
        <button
          type="button"
          onPointerDown={() => {
            sound.unlockAudio();
            flap();
          }}
          className="cartoon-btn w-full min-h-[64px] bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#2B1E1A] px-6 py-4 rounded-2xl font-display font-bold text-xl inline-flex items-center justify-center gap-2 select-none touch-manipulation cursor-pointer"
        >
          <Feather className="w-6 h-6 pointer-events-none" />
          <span className="pointer-events-none">Tap / Space to Flap</span>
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
