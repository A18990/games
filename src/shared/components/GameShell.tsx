import React, { useEffect, useState } from 'react';
import {
  Coins,
  HelpCircle,
  Home,
  Music,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { sound, type AudioStateSnapshot } from '../sound';
import type { GameMeta, GameState } from '../types';

interface GameShellProps {
  game: GameMeta;
  gameState: GameState;
  score: number;
  bestScore: number;
  coins: number;
  combo?: number;
  starsEarned?: number;
  extraHud?: React.ReactNode;
  onStart: () => void;
  onPauseToggle: () => void;
  onRestart: () => void;
  onHome: () => void;
  children: React.ReactNode;
}

export const GameShell: React.FC<GameShellProps> = ({
  game,
  gameState,
  score,
  bestScore,
  coins,
  combo = 1,
  starsEarned = 0,
  extraHud,
  onStart,
  onPauseToggle,
  onRestart,
  onHome,
  children,
}) => {
  const [audio, setAudio] = useState<AudioStateSnapshot>(() => sound.getState());
  const [showHelp, setShowHelp] = useState(false);
  const [showAudioPanel, setShowAudioPanel] = useState(false);

  useEffect(() => {
    return sound.subscribe(setAudio);
  }, []);

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-[#2B1E1A] flex flex-col">
      <header className="w-full border-b-2 border-[#2B1E1A] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                sound.unlockAudio();
                sound.play('pop');
                onHome();
              }}
              className="cartoon-btn bg-[#FFF3D6] hover:bg-[#FFE7B0] text-[#2B1E1A] px-4 py-2.5 min-h-[46px] rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Home</span>
            </button>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight whitespace-nowrap">
              {game.title}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
            <div className="flex items-center gap-2.5 px-3.5 py-2 min-h-[46px] rounded-xl bg-[#F8F4EC] border-2 border-[#2B1E1A] text-xs sm:text-sm font-bold font-mono tabular-nums whitespace-nowrap shrink-0">
              <span>Score: {score}</span>
              <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
              <span className="text-[#059669]">Best: {bestScore}</span>
              <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
              <span className="inline-flex items-center gap-1 text-[#B45309]">
                <Coins className="w-3.5 h-3.5 text-[#D97706]" />
                {coins}
              </span>
              {combo > 1 && (
                <>
                  <span aria-hidden="true" className="text-[#8C7A6B]">·</span>
                  <span className="text-[#E11D48]">x{combo}</span>
                </>
              )}
              <span aria-hidden="true" className="text-[#8C7A6B] hidden sm:inline">·</span>
              <span className="hidden sm:inline-flex items-center gap-0.5" aria-label={`${starsEarned} of 3 stars`}>
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`w-3.5 h-3.5 ${
                      n <= starsEarned
                        ? 'fill-[#FACC15] text-[#2B1E1A]'
                        : 'fill-transparent text-[#B8A99A]'
                    }`}
                  />
                ))}
              </span>
              {extraHud}
            </div>

            {gameState === 'TITLE_MENU' && (
              <button
                type="button"
                onClick={() => {
                  sound.unlockAudio();
                  onStart();
                }}
                className="cartoon-btn bg-[#10B981] hover:bg-[#059669] text-white px-5 py-2.5 min-h-[46px] rounded-xl text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start</span>
              </button>
            )}

            {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
              <button
                type="button"
                onClick={() => {
                  sound.unlockAudio();
                  onPauseToggle();
                }}
                className="cartoon-btn bg-[#FBBF24] hover:bg-[#F59E0B] text-[#2B1E1A] px-4 py-2.5 min-h-[46px] rounded-xl text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {gameState === 'PAUSED' ? (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4 fill-current" />
                    <span>Pause</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                sound.unlockAudio();
                sound.play('pop');
                onRestart();
              }}
              className="cartoon-btn bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] px-4 py-2.5 min-h-[46px] rounded-xl text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Restart</span>
            </button>

            <button
              type="button"
              onClick={() => sound.toggleMute()}
              className="cartoon-btn bg-white hover:bg-[#F3EFE6] text-[#2B1E1A] px-4 py-2.5 min-h-[46px] rounded-xl text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={audio.muted ? 'Unmute audio' : 'Mute audio'}
            >
              {audio.muted ? <VolumeX className="w-4 h-4 text-[#E11D48]" /> : <Volume2 className="w-4 h-4" />}
              <span className="hidden md:inline">{audio.muted ? 'Muted' : 'Mute'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.unlockAudio();
                sound.play('pop');
                setShowAudioPanel((p) => !p);
              }}
              className="cartoon-btn bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#2B1E1A] px-4 py-2.5 min-h-[46px] rounded-xl text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              aria-expanded={showAudioPanel}
            >
              <Music className="w-4 h-4" />
              <span className="hidden md:inline">Audio</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.unlockAudio();
                sound.play('pop');
                setShowHelp((prev) => !prev);
              }}
              className="cartoon-btn bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#2B1E1A] px-4 py-2.5 min-h-[46px] rounded-xl text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              aria-expanded={showHelp}
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden md:inline">Tutorial</span>
            </button>
          </div>
        </div>
      </header>

      {showAudioPanel && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3">
          <div className="cartoon-card p-4 bg-[#F5F3FF] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6">
              <label className="flex items-center gap-3 text-sm font-bold">
                <span>Music Volume</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(audio.musicVolume * 100)}
                  onChange={(e) => sound.setMusicVolume(Number(e.target.value) / 100)}
                  className="accent-[#6366F1] cursor-pointer"
                />
                <span className="font-mono tabular-nums w-9">{Math.round(audio.musicVolume * 100)}%</span>
              </label>

              <label className="flex items-center gap-3 text-sm font-bold">
                <span>Effects Volume</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(audio.sfxVolume * 100)}
                  onChange={(e) => sound.setSfxVolume(Number(e.target.value) / 100)}
                  className="accent-[#10B981] cursor-pointer"
                />
                <span className="font-mono tabular-nums w-9">{Math.round(audio.sfxVolume * 100)}%</span>
              </label>
            </div>
            <button
              type="button"
              onClick={() => setShowAudioPanel(false)}
              className="p-1.5 rounded-lg hover:bg-[#DDD6FE] cursor-pointer"
              aria-label="Close audio panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3">
          <div className="cartoon-card p-4 sm:p-5 bg-[#FFFBEB] flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold mb-1.5">How to Play {game.title}</h2>
              <ul className="space-y-1 text-sm text-[#4A3B34] list-disc pl-5">
                {game.howToPlay.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="p-1.5 rounded-lg hover:bg-[#FDE68A] cursor-pointer"
              aria-label="Close tutorial"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-3 sm:py-4 flex flex-col">
        {children}
      </main>
    </div>
  );
};
