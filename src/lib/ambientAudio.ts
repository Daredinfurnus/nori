import type { AmbientSoundType } from '../types/nori.ts';

/**
 * Pure Web Audio API ambient sound synthesizer (zero external audio URLs).
 * Generates Soft Rain (band-passed pink-ish noise + gentle droplet shimmer)
 * and Brown Noise (warm low-pass integrated noise).
 */
export class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeSource: AudioNode | null = null;
  private secondaryNodes: AudioNode[] = [];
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
    if (this.activeSource && 'stop' in this.activeSource && typeof (this.activeSource as AudioBufferSourceNode).stop === 'function') {
      try {
        (this.activeSource as AudioBufferSourceNode).stop();
      } catch {
        // already stopped
      }
    }
    this.activeSource?.disconnect();
    this.activeSource = null;

    for (const node of this.secondaryNodes) {
      if ('stop' in node && typeof (node as AudioBufferSourceNode).stop === 'function') {
        try {
          (node as AudioBufferSourceNode).stop();
        } catch {
          // ignore
        }
      }
      node.disconnect();
    }
    this.secondaryNodes = [];
  }

  private createNoiseBuffer(ctx: AudioContext, mode: 'brown' | 'rain'): AudioBuffer {
    const durationSec = 4;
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
      } else {
        // Pink-ish rain bed with subtle soft droplet pops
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
            sample += (Math.random() * 2 - 1) * 0.28;
          }
          data[i] = Math.max(-0.95, Math.min(0.95, sample));
        }
      }
    }
    return buffer;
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

    if (this.currentType === type && this.activeSource) {
      this.setVolume(this.volume);
      return;
    }

    this.stopCurrentNodes();
    this.currentType = type;

    const source = ctx.createBufferSource();
    source.buffer = this.createNoiseBuffer(ctx, type);
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    if (type === 'brown') {
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      filter.Q.value = 0.7;
    } else {
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 0.45;
    }

    source.connect(filter);
    filter.connect(this.masterGain);
    source.start(0);

    this.activeSource = source;
    this.secondaryNodes = [filter];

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
