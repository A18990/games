import { loadSaveData, updateAudioSettings } from './storage';
import type { GameId } from './types';

export type SoundEffect =
  | 'pop'
  | 'boing'
  | 'doubleJump'
  | 'coin'
  | 'bump'
  | 'fanfare'
  | 'record'
  | 'whoosh'
  | 'footstep'
  | 'powerup'
  | 'shieldBreak'
  | 'start'
  | 'pause'
  | 'rocket'
  | 'shotgun'
  | 'explosion'
  | 'bounce'
  | 'slice'
  | 'splat';

export interface AudioStateSnapshot {
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxVolume: number;
  private musicVolume: number;
  private muted: boolean;
  private listeners = new Set<(state: AudioStateSnapshot) => void>();

  private musicTimer: number | null = null;
  private musicStep = 0;
  private activeMusicGame: GameId | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private jetGain: GainNode | null = null;
  private jetStarted = false;

  constructor() {
    const save = loadSaveData();
    this.sfxVolume = save.sfxVolume;
    this.musicVolume = save.musicVolume;
    this.muted = save.muted;
  }

  subscribe(listener: (state: AudioStateSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getState(): AudioStateSnapshot {
    return { sfxVolume: this.sfxVolume, musicVolume: this.musicVolume, muted: this.muted };
  }

  private emit(): void {
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  unlockAudio(): void {
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    updateAudioSettings({ sfxVolume: this.sfxVolume });
    this.emit();
  }

  setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    updateAudioSettings({ musicVolume: this.musicVolume });
    this.emit();
  }

  toggleMute(): boolean {
    this.unlockAudio();
    this.muted = !this.muted;
    updateAudioSettings({ muted: this.muted });
    this.emit();
    if (!this.muted) {
      this.play('pop');
    } else {
      this.setEngineHum(false, 0);
      this.setJetpackHiss(false);
    }
    return this.muted;
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    startTime: number,
    duration: number,
    peakGain: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, peakGain), startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  play(effect: SoundEffect, comboStep = 1): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const v = this.sfxVolume;

    switch (effect) {
      case 'pop':
        this.tone(ctx, 'sine', 540, 680, now, 0.06, 0.14 * v);
        break;
      case 'boing':
        this.tone(ctx, 'sine', 260, 620, now, 0.14, 0.2 * v);
        break;
      case 'doubleJump':
        this.tone(ctx, 'triangle', 420, 880, now, 0.14, 0.18 * v);
        break;
      case 'whoosh':
        this.tone(ctx, 'triangle', 360, 150, now, 0.1, 0.14 * v);
        break;
      case 'footstep':
        this.tone(ctx, 'triangle', 140, 95, now, 0.035, 0.05 * v);
        break;
      case 'coin':
        this.tone(ctx, 'triangle', 740, 740, now, 0.06, 0.16 * v);
        this.tone(ctx, 'triangle', 1046.5, 1046.5, now + 0.055, 0.12, 0.16 * v);
        break;
      case 'bump':
        this.tone(ctx, 'sine', 300, 110, now, 0.16, 0.22 * v);
        this.tone(ctx, 'sine', 160, 220, now + 0.14, 0.12, 0.14 * v);
        break;
      case 'shieldBreak':
        this.tone(ctx, 'sine', 660, 280, now, 0.18, 0.18 * v);
        break;
      case 'powerup':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.tone(ctx, 'sine', f, f * 1.02, now + idx * 0.05, 0.1, 0.15 * v);
        });
        break;
      case 'fanfare':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
          this.tone(ctx, 'triangle', f, f, now + idx * 0.075, 0.18, 0.18 * v);
        });
        break;
      case 'record':
        [587.33, 740, 880, 1174.66].forEach((f, idx) => {
          this.tone(ctx, 'triangle', f, f, now + idx * 0.08, 0.22, 0.2 * v);
        });
        break;
      case 'start':
        this.tone(ctx, 'sine', 440, 440, now, 0.08, 0.15 * v);
        this.tone(ctx, 'sine', 587.33, 587.33, now + 0.07, 0.13, 0.16 * v);
        break;
      case 'pause':
        this.tone(ctx, 'sine', 440, 440, now, 0.06, 0.12 * v);
        this.tone(ctx, 'sine', 330, 330, now + 0.06, 0.1, 0.12 * v);
        break;
      case 'rocket':
        this.tone(ctx, 'sawtooth', 260, 110, now, 0.16, 0.14 * v);
        this.tone(ctx, 'triangle', 420, 220, now, 0.12, 0.14 * v);
        break;
      case 'shotgun':
        this.tone(ctx, 'square', 320, 140, now, 0.07, 0.12 * v);
        this.tone(ctx, 'triangle', 620, 260, now + 0.015, 0.08, 0.14 * v);
        break;
      case 'explosion':
        this.tone(ctx, 'sawtooth', 160, 48, now, 0.24, 0.2 * v);
        this.tone(ctx, 'triangle', 260, 85, now + 0.03, 0.2, 0.18 * v);
        break;
      case 'bounce':
        this.tone(ctx, 'sine', 240, 760, now, 0.18, 0.2 * v);
        break;
      case 'slice':
        this.tone(ctx, 'triangle', 760, 260, now, 0.085, 0.16 * v);
        this.tone(ctx, 'sine', 1120, 480, now, 0.06, 0.1 * v);
        break;
      case 'splat':
        this.tone(ctx, 'sine', 380, 180, now, 0.09, 0.18 * v);
        this.tone(ctx, 'triangle', 620, 920, now + 0.015, 0.07, 0.13 * v);
        break;
    }

    void comboStep;
  }

  playCombo(step: number): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
    const freq = pentatonic[Math.min(pentatonic.length - 1, Math.max(0, step - 1))];
    const now = ctx.currentTime;
    this.tone(ctx, 'triangle', freq, freq * 1.04, now, 0.14, 0.18 * this.sfxVolume);
  }

  startMusic(gameId: GameId): void {
    this.activeMusicGame = gameId;
    if (this.musicTimer !== null) return;

    const loops: Partial<Record<GameId, number[]>> = {
      'animal-dash': [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 880, 783.99],
      'wing-hop': [440, 523.25, 659.25, 523.25, 392, 440, 523.25, 392],
      'moto-hills': [329.63, 392, 440, 523.25, 440, 392, 329.63, 293.66],
      'jetpack-squad': [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 783.99],
      'cloud-jumper': [587.33, 783.99, 880, 1046.5, 880, 783.99, 659.25, 783.99],
      'noodle-snake': [392, 493.88, 587.33, 783.99, 659.25, 587.33, 493.88, 587.33],
      'bubble-bricks': [523.25, 587.33, 659.25, 783.99, 659.25, 880, 783.99, 659.25],
      'fruit-catch': [440, 523.25, 587.33, 659.25, 587.33, 523.25, 440, 392],
      'fruit-slice': [523.25, 659.25, 783.99, 880, 783.99, 659.25, 587.33, 783.99],
      'merge-critters': [392, 523.25, 659.25, 523.25, 440, 587.33, 783.99, 659.25],
      'memory-zoo': [523.25, 659.25, 587.33, 783.99, 659.25, 880, 783.99, 523.25],
      'block-stack': [440, 523.25, 659.25, 587.33, 523.25, 783.99, 659.25, 523.25],
      'jelly-match': [587.33, 739.99, 880, 739.99, 659.25, 783.99, 987.77, 880],
      'frog-crossing': [392, 523.25, 659.25, 783.99, 659.25, 523.25, 440, 587.33],
      'star-defender': [523.25, 659.25, 783.99, 1046.5, 880, 783.99, 659.25, 783.99],
    };

    this.musicTimer = window.setInterval(() => {
      if (this.muted || this.musicVolume <= 0.01 || !this.activeMusicGame) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const notes = loops[this.activeMusicGame] ?? loops['animal-dash']!;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep += 1;
      this.tone(ctx, 'sine', freq, freq, ctx.currentTime, 0.18, 0.06 * this.musicVolume);
    }, 260);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.activeMusicGame = null;
    this.setEngineHum(false, 0);
    this.setJetpackHiss(false);
  }

  setEngineHum(active: boolean, speedRatio: number): void {
    if (typeof window === 'undefined') return;
    if (!active || this.muted || this.sfxVolume <= 0.01) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
      }
      return;
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (!this.engineOsc || !this.engineGain) {
      this.engineOsc = ctx.createOscillator();
      this.engineGain = ctx.createGain();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 72;
      this.engineGain.gain.value = 0.0001;
      this.engineOsc.connect(this.engineGain);
      this.engineGain.connect(ctx.destination);
      this.engineOsc.start();
    }
    const freq = 62 + Math.min(1.6, Math.max(0, speedRatio)) * 75;
    this.engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.05);
    this.engineGain.gain.setTargetAtTime(0.035 * this.sfxVolume, ctx.currentTime, 0.05);
  }

  setJetpackHiss(active: boolean): void {
    if (typeof window === 'undefined') return;
    if (!active || this.muted || this.sfxVolume <= 0.01) {
      if (this.jetGain && this.ctx) {
        this.jetGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
      }
      return;
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (!this.jetStarted) {
      this.jetStarted = true;
      const osc = ctx.createOscillator();
      this.jetGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 185;
      this.jetGain.gain.value = 0.0001;
      osc.connect(this.jetGain);
      this.jetGain.connect(ctx.destination);
      osc.start();
    }
    if (this.jetGain) {
      this.jetGain.gain.setTargetAtTime(0.04 * this.sfxVolume, ctx.currentTime, 0.03);
    }
  }
}

export const sound = new SoundEngine();
