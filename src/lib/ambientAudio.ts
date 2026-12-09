import type { AmbientSoundType } from '../types/nori.ts';

export interface AmbientSoundOption {
  id: AmbientSoundType;
  label: string;
  description: string;
}

export const AMBIENT_SOUND_OPTIONS: AmbientSoundOption[] = [
  { id: 'off', label: 'Off', description: 'Silent workspace' },
  { id: 'rain', label: 'Soft Rain', description: 'Gentle rainfall & soft droplets' },
  { id: 'brown', label: 'Brown Noise', description: 'Deep warm focus blanket' },
  { id: 'fireplace', label: 'Fireplace', description: 'Cozy hearth rumble & crackles' },
  { id: 'lofi_pad', label: 'Warm Pad', description: 'Soft ambient chord drone' },
  { id: 'alpha_focus', label: 'Alpha 10Hz', description: 'Gentle stereo focus hum' },
  { id: 'cafe', label: 'Quiet Café', description: 'Soft distant room murmur' },
];

/**
 * Pure Web Audio API ambient sound synthesizer (zero external audio URLs).
 */
export class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private currentType: AmbientSoundType = 'off';
  private volume = 0.35;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private stopCurrentNodes(): void {
    for (const node of this.activeNodes) {
      if (
        'stop' in node &&
        typeof (node as AudioBufferSourceNode).stop === 'function'
      ) {
        try {
          (node as AudioBufferSourceNode).stop();
        } catch {
          // already stopped
        }
      }
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeNodes = [];
  }

  private createNoiseBuffer(
    ctx: AudioContext,
    mode: 'brown' | 'rain' | 'fireplace' | 'cafe',
  ): AudioBuffer {
    const durationSec = 5;
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * durationSec;
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      if (mode === 'brown') {
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 3.2;
        }
      } else if (mode === 'rain') {
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          let sample = (b0 + b1 + b2 + white * 0.1848) * 0.14;
          if (Math.random() < 0.0008) {
            sample += (Math.random() * 2 - 1) * 0.26;
          }
          data[i] = Math.max(-0.95, Math.min(0.95, sample));
        }
      } else if (mode === 'fireplace') {
        let lastOut = 0;
        let crackleEnv = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.018 * white) / 1.018;
          if (Math.random() < 0.00045) {
            crackleEnv = 0.45 + Math.random() * 0.35;
          }
          crackleEnv *= 0.992;
          const crackle = crackleEnv * (Math.random() * 2 - 1) * 0.45;
          data[i] = Math.max(-0.95, Math.min(0.95, lastOut * 2.8 + crackle));
        }
      } else {
        // Quiet cafe: soft low-mid pink murmur with gentle amplitude swell
        let b0 = 0;
        let b1 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.995 * b0 + white * 0.06;
          b1 = 0.94 * b1 + white * 0.15;
          const swell = 0.75 + 0.25 * Math.sin((i / sampleRate) * 0.7 + channel);
          data[i] = Math.max(-0.9, Math.min(0.9, (b0 + b1) * 0.28 * swell));
        }
      }
    }
    return buffer;
  }

  private startPadSound(ctx: AudioContext, dest: AudioNode): void {
    // Warm Fmaj7 chord drone (F3, A3, C4, E4) with gentle lowpass breathing
    const freqs = [174.61, 220.0, 261.63, 329.63];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.7;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const subGain = ctx.createGain();
    subGain.gain.value = 0.14;
    filter.connect(subGain);
    subGain.connect(dest);

    this.activeNodes.push(lfo, lfoGain, filter, subGain);

    for (const freq of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() - 0.5) * 8;
      osc.connect(filter);
      osc.start();
      this.activeNodes.push(osc);
    }
  }

  private startAlphaFocusSound(ctx: AudioContext, dest: AudioNode): void {
    // 10Hz alpha binaural hum (200Hz L / 210Hz R) layered over subtle brown bed
    const merger = ctx.createChannelMerger(2);
    const oscL = ctx.createOscillator();
    const oscR = ctx.createOscillator();
    const toneGain = ctx.createGain();

    oscL.type = 'sine';
    oscR.type = 'sine';
    oscL.frequency.value = 200;
    oscR.frequency.value = 210;
    toneGain.gain.value = 0.18;

    oscL.connect(merger, 0, 0);
    oscR.connect(merger, 0, 1);
    merger.connect(toneGain);
    toneGain.connect(dest);

    oscL.start();
    oscR.start();

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.createNoiseBuffer(ctx, 'brown');
    noiseSrc.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 280;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.35;

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(dest);
    noiseSrc.start(0);

    this.activeNodes.push(oscL, oscR, merger, toneGain, noiseSrc, noiseFilter, noiseGain);
  }

  public setSound(type: AmbientSoundType, volume = this.volume): void {
    this.volume = Math.max(0, Math.min(1, volume));

    if (type === 'off') {
      this.currentType = 'off';
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0, now, 0.08);
      }
      setTimeout(() => {
        if (this.currentType === 'off') {
          this.stopCurrentNodes();
        }
      }, 250);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    if (this.currentType === type && this.activeNodes.length > 0) {
      this.setVolume(this.volume);
      return;
    }

    this.stopCurrentNodes();
    this.currentType = type;

    if (type === 'lofi_pad') {
      this.startPadSound(ctx, this.masterGain);
    } else if (type === 'alpha_focus') {
      this.startAlphaFocusSound(ctx, this.masterGain);
    } else {
      const source = ctx.createBufferSource();
      source.buffer = this.createNoiseBuffer(ctx, type);
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      if (type === 'brown' || type === 'fireplace') {
        filter.type = 'lowpass';
        filter.frequency.value = type === 'fireplace' ? 680 : 340;
        filter.Q.value = 0.7;
      } else if (type === 'cafe') {
        filter.type = 'bandpass';
        filter.frequency.value = 520;
        filter.Q.value = 0.6;
      } else {
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.45;
      }

      source.connect(filter);
      filter.connect(this.masterGain);
      source.start(0);

      this.activeNodes.push(source, filter);
    }

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.volume * 0.55, now, 0.2);
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.masterGain && this.currentType !== 'off') {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.volume * 0.55, now, 0.08);
    }
  }

  public dispose(): void {
    this.currentType = 'off';
    this.stopCurrentNodes();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

export const ambientAudio = new AmbientSoundEngine();
