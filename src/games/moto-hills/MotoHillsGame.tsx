import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Fuel,
  Play,
  RotateCcw,
  RotateCw,
  Shirt,
  Star,
  Wrench,
} from 'lucide-react';
import { CritterLockerModal } from '../../shared/components/CritterLockerModal';
import { CritterSprite } from '../../shared/components/CritterSprite';
import { GameShell } from '../../shared/components/GameShell';
import { getCritterProfile } from '../../shared/critters/catalog';
import { getGameMeta } from '../../shared/gameRegistry';
import { sound } from '../../shared/sound';
import {
  getDateSeed,
  getNextUnlockTarget,
  getTodayDateString,
  loadSaveData,
  recordRunResult,
  saveSaveData,
} from '../../shared/storage';
import type { AchievementDef, CritterSaveData, GameState } from '../../shared/types';
import {
  drawMotoBackdrop,
  drawMotoBike,
  drawMotoFloatTexts,
  drawMotoParticles,
  drawMotoPickups,
  drawMotoTerrain,
  MOTO_HEIGHT,
  MOTO_WIDTH,
} from './renderer';
import {
  getTerrainHeight,
  getTerrainSlope,
  loadMotoUpgrades,
  MOTO_TRACKS,
  saveMotoUpgrades,
} from './tracks';
import type { MotoFloatText, MotoParticle, MotoPickup, MotoTrackId, MotoUpgrades } from './types';

interface MotoHillsGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const DAILY_TARGET_SCORE = 750;
const CHECKPOINT_INTERVAL = 2200;
const FIRST_FUEL_X = 4000;
const FUEL_INTERVAL = 4300;

export const MotoHillsGame: React.FC<MotoHillsGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('moto-hills');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [upgrades, setUpgrades] = useState<MotoUpgrades>(() => loadMotoUpgrades());
  const [trackId, setTrackId] = useState<MotoTrackId>('forest');
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [fuelPct, setFuelPct] = useState(100);
  const [runCoins, setRunCoins] = useState(0);
  const [combo, setCombo] = useState(1);
  const [crashReason, setCrashReason] = useState<'tip' | 'fuel'>('tip');
  const [isNewBest, setIsNewBest] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState<AchievementDef[]>([]);
  const [dailyWonNow, setDailyWonNow] = useState(false);
  const [showLocker, setShowLocker] = useState(false);

  const stateRef = useRef<GameState>('TITLE_MENU');
  const saveRef = useRef<CritterSaveData>(saveData);
  const trackRef = useRef<MotoTrackId>(trackId);
  const upgradesRef = useRef<MotoUpgrades>(upgrades);
  const dailyRef = useRef<boolean>(dailyMode);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    saveRef.current = saveData;
  }, [saveData]);

  useEffect(() => {
    trackRef.current = trackId;
  }, [trackId]);

  useEffect(() => {
    upgradesRef.current = upgrades;
  }, [upgrades]);

  useEffect(() => {
    dailyRef.current = dailyMode;
  }, [dailyMode]);

  const inputRef = useRef({
    gas: false,
    brake: false,
    leanLeft: false,
    leanRight: false,
  });

  const simRef = useRef({
    x: 180,
    y: 340,
    vx: 0,
    vy: 0,
    angle: 0,
    angVel: 0,
    wheelSpin: 0,
    suspFront: 0,
    suspRear: 0,
    camX: 0,
    fuel: 100,
    maxFuel: 100,
    airTime: 0,
    airFlipAccum: 0,
    wasGrounded: true,
    nextCheckpointX: CHECKPOINT_INTERVAL,
    nextFuelX: FIRST_FUEL_X,
    nextCoinX: 650,
    seedOffset: 0,
    distScore: 0,
    stuntScore: 0,
    coinsThisRun: 0,
    combo: 1,
    flipsCount: 0,
    elapsedTime: 0,
    idSeq: 1,
    pickups: [] as MotoPickup[],
    particles: [] as MotoParticle[],
    floatTexts: [] as MotoFloatText[],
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
      vy: -36,
      text,
      color,
      life: 1.1,
      maxLife: 1.1,
    });
  }, []);

  const spawnExhaust = useCallback((x: number, y: number, color: string, count: number) => {
    const s = simRef.current;
    for (let i = 0; i < count; i++) {
      s.particles.push({
        x,
        y,
        vx: -60 + (Math.random() - 0.5) * 80,
        vy: -20 - Math.random() * 60,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        size: 3.5 + Math.random() * 2.5,
        color,
      });
    }
  }, []);

  const resetSimulation = useCallback(() => {
    const s = simRef.current;
    const up = upgradesRef.current;
    s.seedOffset = dailyRef.current ? (getDateSeed(`moto-${getTodayDateString()}`) % 5000) : 0;
    s.x = 180;
    s.y = getTerrainHeight(180, trackRef.current, s.seedOffset) - 37;
    s.vx = 0;
    s.vy = 0;
    s.angle = 0;
    s.angVel = 0;
    s.wheelSpin = 0;
    s.suspFront = 0;
    s.suspRear = 0;
    s.camX = 0;
    s.maxFuel = 100 + (up.fuel - 1) * 18;
    s.fuel = s.maxFuel;
    s.airTime = 0;
    s.airFlipAccum = 0;
    s.wasGrounded = true;
    s.nextCheckpointX = CHECKPOINT_INTERVAL;
    s.nextFuelX = FIRST_FUEL_X;
    s.nextCoinX = 650;
    s.distScore = 0;
    s.stuntScore = 0;
    s.coinsThisRun = 0;
    s.combo = 1;
    s.flipsCount = 0;
    s.elapsedTime = 0;
    s.pickups = [];
    s.particles = [];
    s.floatTexts = [];
    inputRef.current = { gas: false, brake: false, leanLeft: false, leanRight: false };

    setScore(0);
    setFuelPct(100);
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
    sound.startMusic('moto-hills');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const restartGame = useCallback(() => {
    sound.unlockAudio();
    resetSimulation();
    sound.play('start');
    sound.startMusic('moto-hills');
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const togglePause = useCallback(() => {
    sound.unlockAudio();
    if (stateRef.current === 'PLAYING') {
      sound.play('pause');
      sound.stopMusic();
      sound.setEngineHum(false, 0);
      stateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      sound.play('start');
      sound.startMusic('moto-hills');
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  useEffect(() => {
    return () => {
      sound.stopMusic();
      sound.setEngineHum(false, 0);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        inputRef.current.gas = true;
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        inputRef.current.brake = true;
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyQ') {
        e.preventDefault();
        inputRef.current.leanLeft = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'KeyE') {
        e.preventDefault();
        inputRef.current.leanRight = true;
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
      if (e.code === 'ArrowRight' || e.code === 'KeyD') inputRef.current.gas = false;
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') inputRef.current.brake = false;
      else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyQ') inputRef.current.leanLeft = false;
      else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'KeyE') inputRef.current.leanRight = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [restartGame, startGame, togglePause]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;
    let lastTime = performance.now();
    let hudAccum = 0;

    const finishRun = (reason: 'tip' | 'fuel') => {
      const s = simRef.current;
      sound.stopMusic();
      sound.setEngineHum(false, 0);
      const totalScore = Math.floor(s.distScore) + s.stuntScore;
      const stars = computeStars(totalScore);
      const res = recordRunResult({
        gameId: 'moto-hills',
        score: totalScore,
        coinsEarned: s.coinsThisRun,
        starsEarned: stars,
        nearMissCount: s.flipsCount,
        isDailyChallenge: dailyRef.current,
        dailyTargetScore: DAILY_TARGET_SCORE,
      });
      if (res.isNewBest) sound.play('record');
      setCrashReason(reason);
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
      const trackCfg = MOTO_TRACKS[trackRef.current];
      const up = upgradesRef.current;

      if (currentState === 'TITLE_MENU') {
        s.elapsedTime += dt;
        s.y = getTerrainHeight(s.x, trackRef.current, s.seedOffset) - 37;
      } else if (currentState === 'PLAYING') {
        s.elapsedTime += dt;

        // Spawn ahead generously
        while (s.nextFuelX < s.x + MOTO_WIDTH + 600) {
          s.pickups.push({ id: s.idSeq++, kind: 'fuel', x: s.nextFuelX, collected: false });
          s.nextFuelX += FUEL_INTERVAL;
        }
        while (s.nextCheckpointX < s.x + MOTO_WIDTH + 600) {
          s.pickups.push({
            id: s.idSeq++,
            kind: 'checkpoint',
            x: s.nextCheckpointX,
            collected: false,
          });
          s.nextCheckpointX += CHECKPOINT_INTERVAL;
        }
        while (s.nextCoinX < s.x + MOTO_WIDTH + 400) {
          s.pickups.push({ id: s.idSeq++, kind: 'coin', x: s.nextCoinX, collected: false });
          s.nextCoinX += 340;
        }

        const subSteps = 2;
        const subDt = dt / subSteps;
        const maxSpeed = 480 + (up.engine - 1) * 45;
        const engineForce = 680 + (up.engine - 1) * 90;

        for (let step = 0; step < subSteps; step++) {
          const inp = inputRef.current;
          const fuelRate = inp.gas || inp.brake ? 2.55 : 0.45;
          s.fuel = Math.max(0, s.fuel - fuelRate * subDt);
          if (s.fuel <= 0 && Math.abs(s.vx) < 28) {
            sound.play('bump');
            finishRun('fuel');
            break;
          }

          s.vy += trackCfg.gravity * subDt;

          const rearX = s.x - Math.cos(s.angle) * 26;
          const frontX = s.x + Math.cos(s.angle) * 28;
          const rearGround = getTerrainHeight(rearX, trackRef.current, s.seedOffset);
          const frontGround = getTerrainHeight(frontX, trackRef.current, s.seedOffset);
          const centerGround = getTerrainHeight(s.x, trackRef.current, s.seedOffset);
          const grounded = s.y + 37 >= centerGround - 3 || s.y + Math.sin(s.angle) * 26 + 37 >= rearGround;

          if (grounded) {
            const slope = getTerrainSlope(s.x, trackRef.current, s.seedOffset);
            const targetAngle = Math.atan(slope);

            if (!s.wasGrounded) {
              // Just landed!
              sound.play('footstep');
              const rotDiff = Math.abs(s.angle - targetAngle);
              const flips = Math.floor(Math.abs(s.airFlipAccum) / (Math.PI * 1.55));
              if (flips > 0 && rotDiff < 0.9) {
                s.flipsCount += flips;
                s.combo = Math.min(5, s.combo + 1);
                const pts = flips * 150 * s.combo;
                s.stuntScore += pts;
                sound.playCombo(s.combo);
                addFloat(s.x, s.y - 60, `${flips}x Flip! +${pts}`, '#FACC15');
              } else if (s.airTime > 0.65 && rotDiff < 0.45) {
                const pts = 55;
                s.stuntScore += pts;
                addFloat(s.x, s.y - 54, `Clean Landing! +${pts}`, '#4ADE80');
              }
              s.airTime = 0;
              s.airFlipAccum = 0;
            }

            if (s.fuel > 0 && inp.gas) {
              s.vx += engineForce * trackCfg.grip * subDt;
            } else if (inp.brake) {
              s.vx -= 560 * trackCfg.grip * subDt;
            } else {
              s.vx *= Math.pow(0.84, subDt * 10);
            }
            s.vx = Math.max(-220, Math.min(maxSpeed, s.vx));

            s.y = centerGround - 37;
            s.vy = Math.min(0, s.vy);
            const suspStiff = 12 + (up.suspension - 1) * 3;
            const angleErr = targetAngle - s.angle;
            s.angVel += angleErr * suspStiff * subDt * 12;
            s.angVel *= Math.pow(0.42, subDt * 10);

            if (inp.leanLeft) s.angVel -= 4.5 * subDt;
            if (inp.leanRight) s.angVel += 4.5 * subDt;
            s.suspFront = Math.max(-6, Math.min(6, (frontGround - (s.y + 37)) * 0.25));
            s.suspRear = Math.max(-6, Math.min(6, (rearGround - (s.y + 37)) * 0.25));
          } else {
            s.airTime += subDt;
            const leanTorque = (inp.leanRight ? 1 : 0) - (inp.leanLeft ? 1 : 0);
            s.angVel += leanTorque * 7.8 * subDt;
            s.angVel *= Math.pow(0.82, subDt * 10);
            s.airFlipAccum += s.angVel * subDt;
            s.suspFront *= 0.9;
            s.suspRear *= 0.9;
          }

          s.x += s.vx * subDt;
          if (s.x < 80) {
            s.x = 80;
            s.vx = Math.max(0, s.vx);
          }
          s.y += s.vy * subDt;
          s.angle += s.angVel * subDt;
          s.wheelSpin += (s.vx * subDt) / 15;
          s.wasGrounded = grounded;

          // Normalize angle and check rider head bonk
          while (s.angle > Math.PI) s.angle -= Math.PI * 2;
          while (s.angle < -Math.PI) s.angle += Math.PI * 2;

          if (grounded && Math.abs(s.angle) > Math.PI * 0.62) {
            sound.play('bump');
            finishRun('tip');
            break;
          }
        }

        sound.setEngineHum(true, Math.abs(s.vx) / 480);
        if (inputRef.current.gas && Math.random() < 0.35) {
          spawnExhaust(s.x - 28, s.y + 12, '#CBD5E1', 1);
        }

        s.distScore = Math.max(s.distScore, Math.floor((s.x - 180) * 0.16));
        s.camX += (s.x - 260 - s.camX) * Math.min(1, dt * 8);

        for (const p of s.pickups) {
          if (p.collected) continue;
          const py = getTerrainHeight(p.x, trackRef.current, s.seedOffset) - 26;
          if (Math.hypot(s.x - p.x, s.y - py) < 52) {
            p.collected = true;
            if (p.kind === 'fuel') {
              s.fuel = s.maxFuel;
              sound.play('powerup');
              addFloat(p.x, py - 24, 'Fuel Full!', '#EF4444');
            } else if (p.kind === 'coin') {
              s.coinsThisRun += 1;
              s.stuntScore += 25;
              sound.play('coin');
            } else if (p.kind === 'checkpoint') {
              s.stuntScore += 100;
              s.fuel = Math.min(s.maxFuel, s.fuel + 30);
              sound.play('fanfare');
              addFloat(p.x, py - 44, 'Checkpoint! +100', '#22C55E');
            }
          }
        }
        s.pickups = s.pickups.filter((p) => p.x > s.camX - 240);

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

        hudAccum += dt;
        if (hudAccum >= 0.1) {
          hudAccum = 0;
          setScore(Math.floor(s.distScore) + s.stuntScore);
          setFuelPct(Math.round((s.fuel / s.maxFuel) * 100));
          setRunCoins(s.coinsThisRun);
          setCombo(s.combo);
        }
      }

      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(MOTO_WIDTH * dpr);
      const targetH = Math.round(MOTO_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      drawMotoBackdrop(ctx, trackRef.current, s.camX, s.elapsedTime);
      drawMotoTerrain(ctx, trackRef.current, s.camX, s.seedOffset);
      drawMotoPickups(ctx, s.pickups, trackRef.current, s.camX, s.seedOffset, s.elapsedTime);
      drawMotoParticles(ctx, s.particles, s.camX);
      drawMotoBike(
        ctx,
        s.x,
        s.y,
        s.angle,
        s.wheelSpin,
        s.suspFront,
        s.suspRear,
        saveRef.current.selectedCharacter,
        saveRef.current.equippedAccessories,
        s.elapsedTime,
        s.camX,
      );
      drawMotoFloatTexts(ctx, s.floatTexts, s.camX);
      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [addFloat, computeStars, spawnExhaust]);

  const handleBuyUpgrade = (key: keyof MotoUpgrades) => {
    sound.unlockAudio();
    const level = upgrades[key];
    if (level >= 4) return;
    const cost = level * 45;
    if (saveData.coins < cost) {
      sound.play('bump');
      return;
    }
    const nextSave = { ...saveData, coins: saveData.coins - cost };
    saveSaveData(nextSave);
    setSaveData(nextSave);

    const nextUp = { ...upgrades, [key]: level + 1 };
    saveMotoUpgrades(nextUp);
    setUpgrades(nextUp);
    sound.play('fanfare');
  };

  const activeCritter = getCritterProfile(saveData.selectedCharacter);
  const currentStars = computeStars(score);
  const nextUnlock = getNextUnlockTarget(saveData);

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['moto-hills'] ?? 0}
      coins={saveData.coins + (gameState === 'PLAYING' ? runCoins : 0)}
      combo={combo}
      starsEarned={currentStars}
      extraHud={
        <>
          <span aria-hidden="true" className="text-[#8C7A6B] hidden md:inline">·</span>
          <span className={`hidden md:inline-flex items-center gap-1 ${fuelPct < 25 ? 'text-[#DC2626]' : 'text-[#EA580C]'}`}>
            <Fuel className="w-3.5 h-3.5" /> {fuelPct}%
          </span>
        </>
      }
      onStart={startGame}
      onPauseToggle={togglePause}
      onRestart={restartGame}
      onHome={onHome}
    >
      <div className="relative cartoon-card overflow-hidden bg-[#FED7AA]">
        <canvas
          ref={canvasRef}
          className="block w-full aspect-[960/500] max-h-[64vh] mx-auto touch-none select-none"
          aria-label="Moto Hills game canvas"
        />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-xl w-full text-center">
              <div className="flex justify-center mb-1">
                <CritterSprite
                  characterId={saveData.selectedCharacter}
                  anim="happy"
                  size={74}
                  accessories={saveData.equippedAccessories}
                />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mb-1">
                Moto Hills with {activeCritter.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Ride over bouncy forest, moon, and alpine hills, land flips cleanly, and grab fuel cans along the trail!
              </p>

              {/* Track Selector */}
              <div className="grid grid-cols-3 gap-2 mb-3">
                {(Object.keys(MOTO_TRACKS) as MotoTrackId[]).map((tid) => (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => {
                      sound.play('pop');
                      setTrackId(tid);
                    }}
                    className={`py-2 px-2 rounded-xl border-2 border-[#2B1E1A] text-xs font-bold cursor-pointer ${
                      trackId === tid ? 'bg-[#FB923C] text-white' : 'bg-white text-[#2B1E1A]'
                    }`}
                  >
                    {MOTO_TRACKS[tid].name}
                  </button>
                ))}
              </div>

              {/* Bike Upgrades */}
              <div className="grid grid-cols-3 gap-2 mb-3 text-left">
                {(['engine', 'suspension', 'fuel'] as (keyof MotoUpgrades)[]).map((key) => {
                  const lvl = upgrades[key];
                  const cost = lvl * 45;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleBuyUpgrade(key)}
                      disabled={lvl >= 4}
                      className="p-2.5 rounded-xl border-2 border-[#2B1E1A] bg-[#FFFBEB] hover:bg-[#FEF3C7] text-xs cursor-pointer disabled:opacity-75"
                    >
                      <div className="font-bold capitalize flex items-center justify-between">
                        <span>{key}</span>
                        <Wrench className="w-3 h-3" />
                      </div>
                      <div className="text-[11px] text-[#5C4D44]">Lv {lvl}/4</div>
                      <div className="font-mono font-bold text-[#B45309]">
                        {lvl >= 4 ? 'Max' : `Up ${cost}c`}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 bg-[#F3EFE6] rounded-xl border-2 border-[#2B1E1A] mb-3">
                <button
                  type="button"
                  onClick={() => setDailyMode(false)}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                    !dailyMode ? 'bg-white text-[#2B1E1A] shadow-sm' : 'text-[#5C4D44]'
                  }`}
                >
                  Free Ride
                </button>
                <button
                  type="button"
                  onClick={() => setDailyMode(true)}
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
                  className="cartoon-btn flex-1 min-h-[52px] bg-[#F97316] hover:bg-[#EA580C] text-white font-display text-lg font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Start Ride</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLocker(true)}
                  className="cartoon-btn min-h-[52px] bg-white text-[#2B1E1A] font-bold py-3 px-5 rounded-xl text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
              <h2 className="font-display text-2xl font-bold mb-2">Pit Stop</h2>
              <p className="text-sm text-[#5C4D44] mb-5">{activeCritter.name} is checking tires.</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="cartoon-btn flex-1 min-h-[48px] bg-[#F97316] text-white font-bold rounded-xl py-2.5 cursor-pointer"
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
                {isNewBest
                  ? 'New Track Record!'
                  : dailyWonNow
                    ? 'Daily Ride Won!'
                    : crashReason === 'fuel'
                      ? 'Out of Fuel!'
                      : 'Tumbled in the Grass!'}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C4D44] mb-3">
                Score: {score} · Coins: +{runCoins} · Best: {saveData.highScores['moto-hills'] ?? score}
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
                  className="cartoon-btn flex-1 min-h-[50px] bg-[#F97316] hover:bg-[#EA580C] text-white font-display font-bold py-3 px-5 rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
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

      {/* Big Thumb-Friendly Moto Pedals & Lean Buttons */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 relative z-10">
        <button
          type="button"
          onPointerDown={(e) => {
            sound.unlockAudio();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            inputRef.current.brake = true;
          }}
          onPointerUp={() => { inputRef.current.brake = false; }}
          onPointerCancel={() => { inputRef.current.brake = false; }}
          onLostPointerCapture={() => { inputRef.current.brake = false; }}
          className="cartoon-btn min-h-[62px] bg-[#FEE2E2] hover:bg-[#FECACA] text-[#2B1E1A] px-4 py-3.5 rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Brake</span>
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
            inputRef.current.leanLeft = true;
          }}
          onPointerUp={() => { inputRef.current.leanLeft = false; }}
          onPointerCancel={() => { inputRef.current.leanLeft = false; }}
          onLostPointerCapture={() => { inputRef.current.leanLeft = false; }}
          className="cartoon-btn min-h-[62px] bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#2B1E1A] px-4 py-3.5 rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer"
        >
          <RotateCcw className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Lean Back</span>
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
            inputRef.current.leanRight = true;
          }}
          onPointerUp={() => { inputRef.current.leanRight = false; }}
          onPointerCancel={() => { inputRef.current.leanRight = false; }}
          onLostPointerCapture={() => { inputRef.current.leanRight = false; }}
          className="cartoon-btn min-h-[62px] bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#2B1E1A] px-4 py-3.5 rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer"
        >
          <RotateCw className="w-5 h-5 pointer-events-none" />
          <span className="pointer-events-none">Lean Front</span>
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
            inputRef.current.gas = true;
          }}
          onPointerUp={() => { inputRef.current.gas = false; }}
          onPointerCancel={() => { inputRef.current.gas = false; }}
          onLostPointerCapture={() => { inputRef.current.gas = false; }}
          className="cartoon-btn min-h-[62px] bg-[#4ADE80] hover:bg-[#22C55E] text-[#2B1E1A] px-4 py-3.5 rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer"
        >
          <span className="pointer-events-none">Gas</span>
          <ArrowRight className="w-5 h-5 pointer-events-none" />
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
