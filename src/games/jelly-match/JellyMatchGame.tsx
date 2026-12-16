import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Lightbulb,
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
  applyGravityAndRefill,
  createPlayableBoard,
  evaluateSwap,
  expandClearCascade,
  findMatchGroups,
  findValidMove,
  getLevelConfig,
  isAdjacent,
  shufflePlayableBoard,
  type JellyBoard,
} from './engine';
import { drawJellyBoardScene } from './renderer';
import {
  BOARD_COLS,
  BOARD_ROWS,
  BOARD_X,
  BOARD_Y,
  CELL_PX,
  JELLY_CANVAS_H,
  JELLY_CANVAS_W,
  JELLY_FLAVORS,
  type BoardAnimPhase,
  type GridCoord,
  type JellyBeamFx,
  type JellyFlavor,
  type JellyFloatText,
  type JellyParticle,
  type JellySpecial,
  type LevelConfig,
  type LevelGoalQuota,
} from './types';

interface JellyMatchGameProps {
  initialDailyMode?: boolean;
  onHome: () => void;
}

const DAILY_TARGET_SCORE = 900;
const SWAP_DURATION = 0.14;
const CLEAR_DURATION = 0.22;
const DROP_DURATION = 0.23;

interface PendingCascade {
  clearingCells: GridCoord[];
  spawnedSpecials: Array<{ coord: GridCoord; flavor: JellyFlavor; special: JellySpecial }>;
}

export const JellyMatchGame: React.FC<JellyMatchGameProps> = ({
  initialDailyMode = false,
  onHome,
}) => {
  const gameMeta = getGameMeta('jelly-match');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [saveData, setSaveData] = useState<CritterSaveData>(() => loadSaveData());
  const [dailyMode, setDailyMode] = useState<boolean>(initialDailyMode);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [levelScore, setLevelScore] = useState(0);
  const [targetScore, setTargetScore] = useState(450);
  const [movesLeft, setMovesLeft] = useState(18);
  const [quotas, setQuotas] = useState<LevelGoalQuota[]>(() => getLevelConfig(1, Math.random).quotas);
  const [combo, setCombo] = useState(1);
  const [runCoins, setRunCoins] = useState(0);
  const [levelCleared, setLevelCleared] = useState(false);
  const [levelBonusPts, setLevelBonusPts] = useState(0);
  const [bestCombo, setBestCombo] = useState(1);

  const [isNewBest, setIsNewBest] = useState(false);
  const [earnedBadges, setEarnedBadges] = useState<AchievementDef[]>([]);
  const [dailyWonNow, setDailyWonNow] = useState(false);
  const [showLocker, setShowLocker] = useState(false);

  const stateRef = useRef<GameState>('TITLE_MENU');
  const saveRef = useRef<CritterSaveData>(saveData);
  const dailyRef = useRef<boolean>(dailyMode);
  const levelClearedRef = useRef<boolean>(levelCleared);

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
    levelClearedRef.current = levelCleared;
  }, [levelCleared]);

  const idCounterRef = useRef({ current: 100 });

  const simRef = useRef({
    board: createPlayableBoard(5, Math.random, idCounterRef.current) as JellyBoard,
    levelConfig: getLevelConfig(1, Math.random) as LevelConfig,
    quotas: [] as LevelGoalQuota[],
    level: 1,
    totalScore: 0,
    levelScore: 0,
    movesLeft: 18,
    comboStep: 1,
    bestCombo: 1,
    coinsThisRun: 0,
    phase: 'idle' as BoardAnimPhase,
    phaseTimer: 0,
    phaseDuration: 0.14,
    swapA: null as GridCoord | null,
    swapB: null as GridCoord | null,
    pendingClear: null as PendingCascade | null,
    clearingSet: new Set<string>(),
    selected: null as GridCoord | null,
    cursor: null as GridCoord | null,
    hintPair: null as [GridCoord, GridCoord] | null,
    hintTimer: 0,
    shuffleBannerTimer: 0,
    dropStartOffsets: new Map<number, number>(),
    elapsedTime: 0,
    critterAnim: 'idle' as CritterAnimState,
    reactTimer: 0,
    rng: Math.random,
    particles: [] as JellyParticle[],
    beams: [] as JellyBeamFx[],
    floatTexts: [] as JellyFloatText[],
  });

  const dragRef = useRef<{
    active: boolean;
    coord: GridCoord | null;
    startPxX: number;
    startPxY: number;
    swiped: boolean;
  }>({
    active: false,
    coord: null,
    startPxX: 0,
    startPxY: 0,
    swiped: false,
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

  const syncHudFromSim = useCallback(() => {
    const s = simRef.current;
    setScore(s.totalScore);
    setLevel(s.level);
    setLevelScore(s.levelScore);
    setTargetScore(s.levelConfig.targetScore);
    setMovesLeft(s.movesLeft);
    setQuotas(s.quotas.map((q) => ({ ...q })));
    setCombo(s.comboStep);
    setRunCoins(s.coinsThisRun);
    setBestCombo(s.bestCombo);
  }, []);

  const addFloatText = useCallback((x: number, y: number, text: string, color: string) => {
    simRef.current.floatTexts.push({
      x,
      y,
      vy: -36,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
    });
  }, []);

  const spawnBurstAtCell = useCallback((coord: GridCoord, flavor: JellyFlavor, count = 7) => {
    const s = simRef.current;
    const cx = BOARD_X + (coord.c + 0.5) * CELL_PX;
    const cy = BOARD_Y + (coord.r + 0.5) * CELL_PX;
    const meta = JELLY_FLAVORS[flavor] ?? JELLY_FLAVORS[0];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 75 + Math.random() * 140;
      s.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        size: 4 + Math.random() * 4,
        color: i % 2 === 0 ? meta.fill : meta.highlight,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }, []);

  const setupLevel = useCallback(
    (lvl: number, carryTotalScore: number, carryCoins: number, carryBestCombo: number, useDailySeed: boolean) => {
      const rng = useDailySeed
        ? createSeededRng(getDateSeed(`${getTodayDateString()}-jelly-${lvl}`))
        : Math.random;
      const config = getLevelConfig(lvl, rng);
      const s = simRef.current;
      s.rng = rng;
      s.level = lvl;
      s.levelConfig = config;
      s.quotas = config.quotas.map((q) => ({ ...q, collected: 0 }));
      s.board = createPlayableBoard(config.flavorCount, rng, idCounterRef.current);
      s.totalScore = carryTotalScore;
      s.levelScore = 0;
      s.movesLeft = config.moves;
      s.comboStep = 1;
      s.bestCombo = carryBestCombo;
      s.coinsThisRun = carryCoins;
      s.phase = 'idle';
      s.phaseTimer = 0;
      s.swapA = null;
      s.swapB = null;
      s.pendingClear = null;
      s.clearingSet.clear();
      s.selected = null;
      s.hintPair = null;
      s.hintTimer = 0;
      s.shuffleBannerTimer = 0;
      s.dropStartOffsets.clear();
      s.critterAnim = 'idle';
      s.reactTimer = 0;
      s.particles = [];
      s.beams = [];
      s.floatTexts = [];

      setLevelCleared(false);
      setLevelBonusPts(0);
      syncHudFromSim();
    },
    [syncHudFromSim],
  );

  const finishRun = useCallback(() => {
    if (stateRef.current === 'GAME_OVER') return;
    sound.stopMusic();
    sound.play('fanfare');

    const s = simRef.current;
    const finalScore = s.totalScore;
    const coinsAwarded = Math.max(4, s.coinsThisRun + Math.floor(finalScore / 120));
    const stars = computeStars(finalScore);

    const res = recordRunResult({
      gameId: 'jelly-match',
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
      sound.startMusic('jelly-match');

      const useDaily = forceDaily ?? dailyRef.current;
      setDailyMode(useDaily);
      dailyRef.current = useDaily;

      setIsNewBest(false);
      setEarnedBadges([]);
      setDailyWonNow(false);

      setupLevel(1, 0, 0, 1, useDaily);
      setGameState('PLAYING');
      stateRef.current = 'PLAYING';
    },
    [setupLevel],
  );

  const advanceNextLevel = useCallback(() => {
    sound.unlockAudio();
    sound.play('start');
    const s = simRef.current;
    setupLevel(s.level + 1, s.totalScore, s.coinsThisRun, s.bestCombo, dailyRef.current);
    setGameState('PLAYING');
    stateRef.current = 'PLAYING';
  }, [setupLevel]);

  const restartGame = useCallback(() => {
    startGame(dailyRef.current);
  }, [startGame]);

  const togglePause = useCallback(() => {
    if (levelClearedRef.current) return;
    if (stateRef.current === 'PLAYING') {
      sound.play('pause');
      sound.stopMusic();
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      sound.play('pop');
      sound.startMusic('jelly-match');
      setGameState('PLAYING');
    }
  }, []);

  const triggerHint = useCallback(() => {
    if (stateRef.current !== 'PLAYING' || levelClearedRef.current) return;
    const s = simRef.current;
    if (s.phase !== 'idle') return;
    const move = findValidMove(s.board);
    if (move) {
      sound.play('pop');
      s.hintPair = move;
      s.hintTimer = 2.6;
    } else {
      s.board = shufflePlayableBoard(s.board, s.levelConfig.flavorCount, s.rng, idCounterRef.current);
      s.shuffleBannerTimer = 1.2;
      sound.play('whoosh');
    }
  }, []);

  const beginClearPhase = useCallback(
    (
      initialCoords: GridCoord[],
      spawnedSpecials: Array<{ coord: GridCoord; flavor: JellyFlavor; special: JellySpecial }>,
      extraBeams: { kind: 'row' | 'col' | 'ray'; from: GridCoord; to: GridCoord; color: string }[] = [],
      calloutText?: string,
    ) => {
      const s = simRef.current;
      const resolution = expandClearCascade(
        s.board,
        initialCoords,
        spawnedSpecials,
        s.comboStep,
        s.rng,
      );

      s.totalScore += resolution.comboPoints;
      s.levelScore += resolution.comboPoints;
      s.bestCombo = Math.max(s.bestCombo, s.comboStep);
      s.coinsThisRun += Math.max(1, Math.floor(resolution.clearedCells.length / 3) + (s.comboStep > 1 ? 1 : 0));

      for (const q of s.quotas) {
        const gained = resolution.flavorCounts[q.flavor] ?? 0;
        if (gained > 0) {
          q.collected = Math.min(q.target, q.collected + gained);
        }
      }

      s.clearingSet.clear();
      for (const c of resolution.clearedCells) {
        s.clearingSet.add(`${c.r},${c.c}`);
        const tile = s.board[c.r]?.[c.c];
        if (tile) {
          spawnBurstAtCell(c, tile.flavor, resolution.beams.length > 0 ? 5 : 7);
        }
      }

      const allBeams = [...extraBeams, ...resolution.beams];
      for (const b of allBeams) {
        s.beams.push({
          kind: b.kind,
          x1: BOARD_X + (b.from.c + 0.5) * CELL_PX,
          y1: BOARD_Y + (b.from.r + 0.5) * CELL_PX,
          x2: BOARD_X + (b.to.c + 0.5) * CELL_PX,
          y2: BOARD_Y + (b.to.r + 0.5) * CELL_PX,
          color: b.color,
          life: 0.28,
          maxLife: 0.28,
        });
      }

      if (allBeams.length > 0) {
        sound.play('whoosh');
      }
      sound.playCombo(s.comboStep);

      const centerCell =
        resolution.clearedCells[Math.floor(resolution.clearedCells.length / 2)] ??
        spawnedSpecials[0]?.coord ?? { r: 3, c: 3 };
      const fxX = BOARD_X + (centerCell.c + 0.5) * CELL_PX;
      const fxY = BOARD_Y + (centerCell.r + 0.3) * CELL_PX;
      const label =
        calloutText ??
        (s.comboStep >= 3
          ? `Cascade x${s.comboStep}! +${resolution.comboPoints}`
          : s.comboStep === 2
            ? `Sweet x2! +${resolution.comboPoints}`
            : `+${resolution.comboPoints}`);
      addFloatText(fxX, fxY, label, s.comboStep >= 2 ? '#FACC15' : '#FFFFFF');

      s.critterAnim = s.comboStep >= 2 ? 'win' : 'happy';
      s.reactTimer = 0.7;

      s.pendingClear = {
        clearingCells: resolution.clearedCells,
        spawnedSpecials: resolution.spawnedSpecials,
      };
      s.phase = 'clearing';
      s.phaseTimer = 0;
      s.phaseDuration = CLEAR_DURATION;
      syncHudFromSim();
    },
    [addFloatText, spawnBurstAtCell, syncHudFromSim],
  );

  const attemptSwap = useCallback(
    (a: GridCoord, b: GridCoord) => {
      if (stateRef.current !== 'PLAYING' || levelClearedRef.current) return;
      const s = simRef.current;
      if (s.phase !== 'idle') return;
      if (!isAdjacent(a, b)) return;

      s.selected = null;
      s.hintPair = null;
      s.swapA = a;
      s.swapB = b;
      s.phase = 'swapping';
      s.phaseTimer = 0;
      s.phaseDuration = SWAP_DURATION;
      sound.play('pop');
    },
    [],
  );

  const coordFromPointer = useCallback((clientX: number, clientY: number): GridCoord | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = JELLY_CANVAS_W / Math.max(1, rect.width);
    const scaleY = JELLY_CANVAS_H / Math.max(1, rect.height);
    const gx = (clientX - rect.left) * scaleX - BOARD_X;
    const gy = (clientY - rect.top) * scaleY - BOARD_Y;
    const c = Math.floor(gx / CELL_PX);
    const r = Math.floor(gy / CELL_PX);
    if (r < 0 || r >= BOARD_ROWS || c < 0 || c >= BOARD_COLS) return null;
    return { r, c };
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      sound.unlockAudio();
      if (stateRef.current !== 'PLAYING' || levelClearedRef.current) return;
      if (simRef.current.phase !== 'idle') return;

      const coord = coordFromPointer(e.clientX, e.clientY);
      if (!coord) return;

      e.currentTarget.setPointerCapture?.(e.pointerId);
      dragRef.current = {
        active: true,
        coord,
        startPxX: e.clientX,
        startPxY: e.clientY,
        swiped: false,
      };
    },
    [coordFromPointer],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!dragRef.current.active || dragRef.current.swiped || !dragRef.current.coord) return;
      if (stateRef.current !== 'PLAYING' || levelClearedRef.current) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const pxPerCell = (CELL_PX * rect.width) / JELLY_CANVAS_W;
      const threshold = Math.max(14, pxPerCell * 0.34);

      const dx = e.clientX - dragRef.current.startPxX;
      const dy = e.clientY - dragRef.current.startPxY;
      if (Math.hypot(dx, dy) < threshold) return;

      const start = dragRef.current.coord;
      let target: GridCoord;
      if (Math.abs(dx) > Math.abs(dy)) {
        target = { r: start.r, c: start.c + (dx > 0 ? 1 : -1) };
      } else {
        target = { r: start.r + (dy > 0 ? 1 : -1), c: start.c };
      }

      dragRef.current.swiped = true;
      dragRef.current.active = false;
      if (target.r >= 0 && target.r < BOARD_ROWS && target.c >= 0 && target.c < BOARD_COLS) {
        attemptSwap(start, target);
      }
    },
    [attemptSwap],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!dragRef.current.active) return;
      const wasSwiped = dragRef.current.swiped;
      const startCoord = dragRef.current.coord;
      dragRef.current.active = false;
      dragRef.current.coord = null;

      if (wasSwiped || !startCoord) return;
      if (stateRef.current !== 'PLAYING' || levelClearedRef.current) return;
      const s = simRef.current;
      if (s.phase !== 'idle') return;

      const tapCoord = coordFromPointer(e.clientX, e.clientY) ?? startCoord;
      s.cursor = tapCoord;

      if (!s.selected) {
        s.selected = tapCoord;
        sound.play('pop');
      } else if (s.selected.r === tapCoord.r && s.selected.c === tapCoord.c) {
        s.selected = null;
      } else if (isAdjacent(s.selected, tapCoord)) {
        attemptSwap(s.selected, tapCoord);
      } else {
        s.selected = tapCoord;
        sound.play('pop');
      }
    },
    [attemptSwap, coordFromPointer],
  );

  // Stop music cleanly on unmount
  useEffect(() => {
    return () => sound.stopMusic();
  }, []);

  // Optional keyboard navigation & Space/Enter controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        if (stateRef.current === 'TITLE_MENU') {
          e.preventDefault();
          startGame();
          return;
        }
        if (stateRef.current === 'GAME_OVER') {
          e.preventDefault();
          restartGame();
          return;
        }
        if (levelClearedRef.current) {
          e.preventDefault();
          advanceNextLevel();
          return;
        }
        if (stateRef.current === 'PLAYING' && simRef.current.phase === 'idle') {
          e.preventDefault();
          const s = simRef.current;
          if (!s.cursor) s.cursor = { r: 3, c: 3 };
          if (!s.selected) {
            s.selected = { ...s.cursor };
            sound.play('pop');
          } else if (s.selected.r === s.cursor.r && s.selected.c === s.cursor.c) {
            s.selected = null;
          } else if (isAdjacent(s.selected, s.cursor)) {
            attemptSwap(s.selected, s.cursor);
          } else {
            s.selected = { ...s.cursor };
            sound.play('pop');
          }
        }
      } else if (e.code === 'Enter') {
        if (stateRef.current === 'GAME_OVER') {
          e.preventDefault();
          restartGame();
        } else if (levelClearedRef.current) {
          e.preventDefault();
          advanceNextLevel();
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (stateRef.current === 'PLAYING' || stateRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      } else if (e.code === 'KeyH' && stateRef.current === 'PLAYING') {
        e.preventDefault();
        triggerHint();
      } else if (stateRef.current === 'PLAYING' && simRef.current.phase === 'idle' && !levelClearedRef.current) {
        const s = simRef.current;
        const cur = s.cursor ?? { r: 3, c: 3 };
        let next: GridCoord | null = null;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') next = { r: Math.max(0, cur.r - 1), c: cur.c };
        else if (e.code === 'ArrowDown' || e.code === 'KeyS')
          next = { r: Math.min(BOARD_ROWS - 1, cur.r + 1), c: cur.c };
        else if (e.code === 'ArrowLeft' || e.code === 'KeyA')
          next = { r: cur.r, c: Math.max(0, cur.c - 1) };
        else if (e.code === 'ArrowRight' || e.code === 'KeyD')
          next = { r: cur.r, c: Math.min(BOARD_COLS - 1, cur.c + 1) };

        if (next) {
          e.preventDefault();
          s.cursor = next;
          if (s.selected && isAdjacent(s.selected, next) && e.shiftKey) {
            attemptSwap(s.selected, next);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [advanceNextLevel, attemptSwap, restartGame, startGame, togglePause, triggerHint]);

  // Main 60FPS Animation & Cascade Loop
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
      }

      if (currentState === 'PLAYING' && !levelClearedRef.current) {
        if (s.reactTimer > 0) {
          s.reactTimer = Math.max(0, s.reactTimer - dt);
          if (s.reactTimer === 0) s.critterAnim = 'idle';
        }
        if (s.hintTimer > 0) {
          s.hintTimer = Math.max(0, s.hintTimer - dt);
          if (s.hintTimer === 0) s.hintPair = null;
        }
        if (s.shuffleBannerTimer > 0) {
          s.shuffleBannerTimer = Math.max(0, s.shuffleBannerTimer - dt);
        }

        // Phase state machine
        if (s.phase === 'swapping' && s.swapA && s.swapB) {
          s.phaseTimer += dt;
          const p = Math.min(1, s.phaseTimer / s.phaseDuration);
          const ease = 1 - Math.pow(1 - p, 2);
          const tileA = s.board[s.swapA.r][s.swapA.c];
          const tileB = s.board[s.swapB.r][s.swapB.c];
          const dr = s.swapB.r - s.swapA.r;
          const dc = s.swapB.c - s.swapA.c;
          if (tileA) {
            tileA.offsetX = dc * ease;
            tileA.offsetY = dr * ease;
          }
          if (tileB) {
            tileB.offsetX = -dc * ease;
            tileB.offsetY = -dr * ease;
          }

          if (p >= 1) {
            if (tileA) {
              tileA.offsetX = 0;
              tileA.offsetY = 0;
            }
            if (tileB) {
              tileB.offsetX = 0;
              tileB.offsetY = 0;
            }

            const evalRes = evaluateSwap(s.board, s.swapA, s.swapB);
            if (!evalRes.valid) {
              sound.play('bump');
              s.phase = 'reverting';
              s.phaseTimer = 0;
              s.phaseDuration = SWAP_DURATION;
            } else {
              // Commit swap!
              s.board[s.swapA.r][s.swapA.c] = tileB;
              s.board[s.swapB.r][s.swapB.c] = tileA;
              s.movesLeft = Math.max(0, s.movesLeft - 1);
              s.comboStep = 1;

              if (evalRes.transformedTiles) {
                for (const tr of evalRes.transformedTiles) {
                  const t = s.board[tr.coord.r]?.[tr.coord.c];
                  if (t) t.special = tr.special;
                }
              }

              const callout =
                evalRes.specialSwap === 'double-rainbow'
                  ? 'MEGA RAINBOW CLEAR!'
                  : evalRes.specialSwap === 'rainbow-striped'
                    ? 'RAINBOW STORM!'
                    : evalRes.specialSwap === 'rainbow-color'
                      ? 'RAINBOW BLAST!'
                      : evalRes.specialSwap === 'double-striped'
                        ? 'CROSS BLAST!'
                        : undefined;

              beginClearPhase(
                evalRes.initialClearCoords,
                evalRes.spawnedSpecials,
                evalRes.extraBeams,
                callout,
              );
            }
          }
        } else if (s.phase === 'reverting' && s.swapA && s.swapB) {
          s.phaseTimer += dt;
          const p = Math.min(1, s.phaseTimer / s.phaseDuration);
          const ease = 1 - p;
          const tileA = s.board[s.swapA.r][s.swapA.c];
          const tileB = s.board[s.swapB.r][s.swapB.c];
          const dr = s.swapB.r - s.swapA.r;
          const dc = s.swapB.c - s.swapA.c;
          if (tileA) {
            tileA.offsetX = dc * ease;
            tileA.offsetY = dr * ease;
          }
          if (tileB) {
            tileB.offsetX = -dc * ease;
            tileB.offsetY = -dr * ease;
          }
          if (p >= 1) {
            if (tileA) {
              tileA.offsetX = 0;
              tileA.offsetY = 0;
            }
            if (tileB) {
              tileB.offsetX = 0;
              tileB.offsetY = 0;
            }
            s.swapA = null;
            s.swapB = null;
            s.phase = 'idle';
          }
        } else if (s.phase === 'clearing') {
          s.phaseTimer += dt;
          const p = Math.min(1, s.phaseTimer / s.phaseDuration);
          for (const key of s.clearingSet) {
            const [rStr, cStr] = key.split(',');
            const tile = s.board[Number(rStr)]?.[Number(cStr)];
            if (tile) tile.scale = Math.max(0.05, 1 - p);
          }

          if (p >= 1) {
            const pending = s.pendingClear;
            if (pending) {
              for (const c of pending.clearingCells) {
                s.board[c.r][c.c] = null;
              }
              for (const sp of pending.spawnedSpecials) {
                const existing = s.board[sp.coord.r]?.[sp.coord.c];
                if (existing) {
                  existing.flavor = sp.flavor;
                  existing.special = sp.special;
                  existing.scale = 1.24;
                }
              }
            }
            s.pendingClear = null;
            s.clearingSet.clear();

            applyGravityAndRefill(s.board, s.levelConfig.flavorCount, s.rng, idCounterRef.current);
            s.dropStartOffsets.clear();
            for (let r = 0; r < BOARD_ROWS; r++) {
              for (let c = 0; c < BOARD_COLS; c++) {
                const tile = s.board[r][c];
                if (tile && tile.offsetY !== 0) {
                  s.dropStartOffsets.set(tile.id, tile.offsetY);
                }
              }
            }
            s.phase = 'dropping';
            s.phaseTimer = 0;
            s.phaseDuration = DROP_DURATION;
          }
        } else if (s.phase === 'dropping') {
          s.phaseTimer += dt;
          const p = Math.min(1, s.phaseTimer / s.phaseDuration);
          const remain = 1 - (1 - Math.pow(1 - p, 2.2));
          for (let r = 0; r < BOARD_ROWS; r++) {
            for (let c = 0; c < BOARD_COLS; c++) {
              const tile = s.board[r][c];
              if (!tile) continue;
              const startOff = s.dropStartOffsets.get(tile.id);
              if (startOff !== undefined) {
                tile.offsetY = startOff * remain;
              }
              if (tile.scale > 1) {
                tile.scale = 1 + (tile.scale - 1) * remain;
              }
            }
          }

          if (p >= 1) {
            for (let r = 0; r < BOARD_ROWS; r++) {
              for (let c = 0; c < BOARD_COLS; c++) {
                const tile = s.board[r][c];
                if (tile) {
                  tile.offsetX = 0;
                  tile.offsetY = 0;
                  tile.scale = 1;
                }
              }
            }
            s.dropStartOffsets.clear();

            // Check cascade chain reactions
            const cascadeGroups = findMatchGroups(s.board);
            if (cascadeGroups.length > 0) {
              s.comboStep += 1;
              const coords: GridCoord[] = [];
              const spawned: Array<{ coord: GridCoord; flavor: JellyFlavor; special: JellySpecial }> = [];
              for (const g of cascadeGroups) {
                coords.push(...g.cells);
                if (g.spawnSpecial !== 'none') {
                  spawned.push({ coord: g.spawnAt, flavor: g.flavor, special: g.spawnSpecial });
                }
              }
              beginClearPhase(coords, spawned);
            } else {
              // Board has settled
              s.comboStep = 1;
              s.phase = 'idle';
              syncHudFromSim();

              const quotasDone = s.quotas.every((q) => q.collected >= q.target);
              const scoreDone = s.levelScore >= s.levelConfig.targetScore;

              if (quotasDone && scoreDone) {
                // Level Cleared! Award leftover moves bonus
                const bonus = s.movesLeft * 40;
                if (bonus > 0) {
                  s.totalScore += bonus;
                  s.levelScore += bonus;
                  s.coinsThisRun += Math.max(2, Math.floor(s.movesLeft / 2));
                }
                s.critterAnim = 'win';
                sound.play('fanfare');
                for (let k = 0; k < 5; k++) {
                  spawnBurstAtCell(
                    {
                      r: Math.floor(Math.random() * BOARD_ROWS),
                      c: Math.floor(Math.random() * BOARD_COLS),
                    },
                    (k % 6) as JellyFlavor,
                    10,
                  );
                }
                setLevelBonusPts(bonus);
                setLevelCleared(true);
                levelClearedRef.current = true;
                syncHudFromSim();
              } else if (s.movesLeft <= 0) {
                finishRun();
              } else if (!findValidMove(s.board)) {
                s.board = shufflePlayableBoard(
                  s.board,
                  s.levelConfig.flavorCount,
                  s.rng,
                  idCounterRef.current,
                );
                s.shuffleBannerTimer = 1.2;
                sound.play('whoosh');
              }
            }
          }
        }

        // Update particles, beams, and float texts
        for (const pt of s.particles) {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 320 * dt;
          pt.life -= dt;
        }
        s.particles = s.particles.filter((pt) => pt.life > 0);

        for (const bm of s.beams) {
          bm.life -= dt;
        }
        s.beams = s.beams.filter((bm) => bm.life > 0);

        for (const ft of s.floatTexts) {
          ft.y += ft.vy * dt;
          ft.life -= dt;
        }
        s.floatTexts = s.floatTexts.filter((ft) => ft.life > 0);
      }

      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(JELLY_CANVAS_W * dpr);
      const targetH = Math.round(JELLY_CANVAS_H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      drawJellyBoardScene(
        ctx,
        s.board,
        currentState === 'PLAYING' ? s.selected : null,
        currentState === 'PLAYING' ? s.cursor : null,
        currentState === 'PLAYING' ? s.hintPair : null,
        s.clearingSet,
        s.elapsedTime,
        s.beams,
        s.particles,
        s.floatTexts,
        s.shuffleBannerTimer,
      );
      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [beginClearPhase, finishRun, spawnBurstAtCell, syncHudFromSim]);

  const starsEarned = computeStars(score);
  const equippedCritter = getCritterProfile(saveData.selectedCharacter);
  const nextUnlock = getNextUnlockTarget(saveData);
  const todayStr = getTodayDateString();
  const dailyDoneToday = saveData.dailyChallengeCompletedDate === todayStr;
  const levelProgressPct = Math.min(100, Math.round((levelScore / Math.max(1, targetScore)) * 100));

  return (
    <GameShell
      game={gameMeta}
      gameState={gameState}
      score={score}
      bestScore={saveData.highScores['jelly-match'] ?? 0}
      coins={saveData.coins}
      combo={combo}
      starsEarned={starsEarned}
      extraHud={
        <span className="hidden md:inline-flex items-center gap-2 text-xs text-[#E11D48] font-bold">
          <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
          <span>Lvl {level}</span>
          <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
          <span>Moves {movesLeft}</span>
        </span>
      }
      onStart={() => startGame()}
      onPauseToggle={togglePause}
      onRestart={restartGame}
      onHome={onHome}
    >
      <div className="w-full max-w-6xl mx-auto px-4 py-4 flex flex-col items-center gap-4">
        <div className="w-full flex flex-col lg:flex-row items-center lg:items-stretch justify-center gap-5">
          {/* Interactive 8x8 Canvas Stage */}
          <div className="relative w-full max-w-[540px] aspect-square rounded-2xl border-[3px] border-[#2B1E1A] shadow-[0_7px_0_#2B1E1A] overflow-hidden bg-[#FFE4E6] shrink-0">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-full block touch-none select-none cursor-pointer"
            />

            {/* TITLE OVERLAY */}
            {gameState === 'TITLE_MENU' && (
              <div className="absolute inset-0 bg-[#2B1E1A]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
                <div className="cartoon-card bg-[#FFFDF7] p-5 sm:p-6 max-w-md w-full text-center space-y-4">
                  <div className="flex items-center justify-center gap-3">
                    <CritterSprite
                      characterId={saveData.selectedCharacter}
                      accessories={saveData.equippedAccessories}
                      anim="happy"
                      size={74}
                    />
                    <div className="text-left">
                      <p className="text-xs font-extrabold text-[#E11D48]">Match-3 Puzzle</p>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                        Jelly Match
                      </h2>
                      <p className="text-xs text-[#6E5D53] font-semibold">
                        With {equippedCritter.name}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-[#57473E] font-semibold">
                    Tap two jellies or swipe to match 3+. Match 4 for Striped blasters and 5 or L/T for Rainbow Stars!
                  </p>

                  {/* Mode Selector */}
                  <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => {
                        sound.play('pop');
                        setDailyMode(false);
                      }}
                      className={`cartoon-btn px-3 py-2.5 min-h-[44px] rounded-xl cursor-pointer whitespace-nowrap ${
                        !dailyMode
                          ? 'bg-[#E11D48] text-white'
                          : 'bg-[#FFF5F7] text-[#2B1E1A] hover:bg-[#FFE4E6]'
                      }`}
                    >
                      Level Campaign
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
                          : 'bg-[#FFF5F7] text-[#2B1E1A] hover:bg-[#FFE4E6]'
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

            {/* LEVEL CLEARED OVERLAY */}
            {gameState === 'PLAYING' && levelCleared && (
              <div className="absolute inset-0 bg-[#2B1E1A]/50 backdrop-blur-[2px] flex items-center justify-center p-4">
                <div className="cartoon-card bg-[#FFFDF7] p-6 max-w-sm w-full text-center space-y-4">
                  <div className="flex justify-center">
                    <CritterSprite
                      characterId={saveData.selectedCharacter}
                      accessories={saveData.equippedAccessories}
                      anim="win"
                      size={74}
                    />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#10B981]">Sweet Victory</p>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold">
                      Level {level} Cleared!
                    </h3>
                  </div>

                  <div className="bg-[#FFF5F7] border-2 border-[#2B1E1A] rounded-xl p-3 grid grid-cols-2 gap-2 text-sm font-bold font-mono tabular-nums">
                    <div>
                      <div className="text-xs text-[#6E5D53] font-sans">Moves Bonus</div>
                      <div className="text-[#E11D48]">+{levelBonusPts}</div>
                    </div>
                    <div>
                      <div className="text-xs text-[#6E5D53] font-sans">Total Score</div>
                      <div className="text-[#059669]">{score}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={advanceNextLevel}
                    className="w-full cartoon-btn bg-[#E11D48] hover:bg-[#BE123C] text-white px-5 py-3 min-h-[46px] rounded-xl font-display text-lg font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Next Level ({level + 1})</span>
                    <ArrowRight className="w-5 h-5 pointer-events-none" />
                  </button>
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
                      Restart Level 1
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
                      anim={starsEarned >= 2 ? 'win' : 'happy'}
                      size={70}
                    />
                    <div className="text-left">
                      <p className="text-xs font-extrabold text-[#E11D48]">Out of Moves</p>
                      <h3 className="font-display text-2xl font-bold">
                        {isNewBest ? 'New High Score!' : `Reached Level ${level}`}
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
                        {saveData.highScores['jelly-match'] ?? score}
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

          {/* Side Objective & Mascot Panel */}
          <aside className="w-full max-w-[540px] lg:max-w-[330px] flex flex-col justify-between gap-4">
            {/* Level Goals & Moves Card */}
            <div className="cartoon-card bg-white p-4 space-y-4">
              <div className="flex items-center justify-between gap-3 border-b-2 border-[#F1EAE0] pb-3">
                <div>
                  <div className="text-xs font-bold text-[#6E5D53]">
                    {dailyMode ? 'Daily Challenge' : 'Level Campaign'}
                  </div>
                  <div className="font-display text-2xl font-bold text-[#2B1E1A] font-mono tabular-nums">
                    Level {level}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold text-[#6E5D53]">Moves Left</div>
                  <div
                    className={`font-display text-3xl font-bold font-mono tabular-nums ${
                      movesLeft <= 4 ? 'text-[#E11D48]' : 'text-[#059669]'
                    }`}
                  >
                    {movesLeft}
                  </div>
                </div>
              </div>

              {/* Level Score Progress */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#57473E]">Stage Points</span>
                  <span className="font-mono tabular-nums text-[#2B1E1A]">
                    {levelScore} / {targetScore}
                  </span>
                </div>
                <div className="w-full h-3.5 rounded-full bg-[#F5EFE6] border-2 border-[#2B1E1A] overflow-hidden">
                  <div
                    className="h-full bg-[#E11D48] transition-all duration-200"
                    style={{ width: `${levelProgressPct}%` }}
                  />
                </div>
              </div>

              {/* Color Quotas */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#57473E]">Jelly Quotas</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                  {quotas.map((q) => {
                    const meta = JELLY_FLAVORS[q.flavor];
                    const done = q.collected >= q.target;
                    return (
                      <div
                        key={q.flavor}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl border-2 border-[#2B1E1A] ${
                          done ? 'bg-[#ECFDF5]' : 'bg-[#FFFDF7]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-5 h-5 rounded-md border-2 border-[#2B1E1A] shrink-0"
                            style={{ backgroundColor: meta.fill }}
                            aria-hidden="true"
                          />
                          <span className="text-sm font-bold text-[#2B1E1A]">{meta.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5 font-mono tabular-nums text-sm font-bold">
                          <span className={done ? 'text-[#059669]' : 'text-[#2B1E1A]'}>
                            {q.collected}/{q.target}
                          </span>
                          {done && <CheckCircle2 className="w-4 h-4 text-[#059669]" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons: Hint + Restart */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={triggerHint}
                  disabled={gameState !== 'PLAYING' || levelCleared}
                  className="cartoon-btn bg-[#FEF3C7] hover:bg-[#FDE68A] disabled:opacity-50 text-[#2B1E1A] px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Lightbulb className="w-4 h-4 pointer-events-none" />
                  <span>Hint</span>
                </button>
                <button
                  type="button"
                  onClick={restartGame}
                  disabled={gameState === 'TITLE_MENU'}
                  className="cartoon-btn bg-[#FFF5F7] hover:bg-[#FFE4E6] disabled:opacity-50 text-[#2B1E1A] px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4 pointer-events-none" />
                  <span>New Run</span>
                </button>
              </div>
            </div>

            {/* Mascot Cheer & Power-Up Quick Legend */}
            <div className="cartoon-card bg-[#FFF5F7] p-4 flex items-center gap-3.5">
              <CritterSprite
                characterId={saveData.selectedCharacter}
                accessories={saveData.equippedAccessories}
                anim={
                  gameState === 'GAME_OVER'
                    ? 'hurt'
                    : levelCleared
                      ? 'win'
                      : combo >= 3
                        ? 'win'
                        : combo === 2
                          ? 'happy'
                          : 'idle'
                }
                size={68}
              />
              <div className="space-y-1 text-xs text-[#57473E] font-semibold leading-snug">
                <div className="font-display text-sm font-bold text-[#2B1E1A]">
                  Special Jelly Combos
                </div>
                <p>
                  <strong className="text-[#E11D48]">Match 4:</strong> Striped Row/Col blaster
                </p>
                <p>
                  <strong className="text-[#7C3AED]">Match 5 or L/T:</strong> Rainbow Star clear
                </p>
                <p className="text-[11px] text-[#6E5D53]">
                  Tap two jellies or swipe any direction to swap.
                </p>
              </div>
            </div>
          </aside>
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
