import type { DopamineSoundType } from '../types/nori.ts';

export type ChimeKind = 'focus_done' | 'break_done';

export interface DopamineSoundOption {
  id: DopamineSoundType;
  label: string;
  hint: string;
}

export const DOPAMINE_SOUND_OPTIONS: DopamineSoundOption[] = [
  { id: 'sparkle_win', label: 'Sparkle Win', hint: 'Bright pentatonic reward lift' },
  { id: 'level_up', label: 'Cozy Level-Up', hint: 'Playful rising marimba chime' },
  { id: 'zen_bell', label: 'Zen Bell', hint: 'Warm harmonic resonance' },
  { id: 'tactile_pop', label: 'Tactile Pop', hint: 'Crisp double-pop celebration' },
];

interface SynthNote {
  freq: number;
  endFreq?: number;
  delay: number;
  duration: number;
  type?: OscillatorType;
  gainScale?: number;
}

function playSynthSequence(notes: SynthNote[], volume = 0.35): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  const safeVolume = Math.max(0.02, Math.min(1, Number.isFinite(volume) ? volume : 0.35));

  let ctx: AudioContext;
  try {
    ctx = new AudioCtx();
  } catch {
    return;
  }

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    let maxEndOffset = 0;

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + note.delay;
      const end = start + note.duration;
      maxEndOffset = Math.max(maxEndOffset, note.delay + note.duration);

      osc.type = note.type ?? 'sine';
      osc.frequency.setValueAtTime(note.freq, start);
      if (note.endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, note.endFreq), end);
      }

      const peak = safeVolume * (note.gainScale ?? 0.28);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.02);
    }

    setTimeout(() => {
      void ctx.close().catch(() => {
        // Ignore close errors
      });
    }, Math.ceil((maxEndOffset + 0.2) * 1000));
  } catch {
    void ctx.close().catch(() => {
      // Ignore cleanup errors
    });
  }
}

/**
 * Plays a gentle synthesized sine chime using the Web Audio API (no external audio URLs)
 * and closes the temporary AudioContext cleanly once the chime finishes.
 */
export function playGentleChime(kind: ChimeKind, volume = 0.35): void {
  const notes: SynthNote[] =
    kind === 'focus_done'
      ? [
          { freq: 523.25, delay: 0, duration: 0.45 }, // C5
          { freq: 659.25, delay: 0.16, duration: 0.55 }, // E5
          { freq: 783.99, delay: 0.32, duration: 0.75 }, // G5
        ]
      : [
          { freq: 587.33, delay: 0, duration: 0.42 }, // D5
          { freq: 783.99, delay: 0.18, duration: 0.65 }, // G5
        ];

  playSynthSequence(notes, volume);
}

/**
 * Plays uplifting synthesized dopamine-release micro-reward cues (zero external audio URLs).
 */
export function playDopamineSound(kind: DopamineSoundType, volume = 0.35): void {
  if (kind === 'sparkle_win') {
    playSynthSequence(
      [
        { freq: 523.25, delay: 0, duration: 0.18, type: 'triangle', gainScale: 0.25 },
        { freq: 659.25, delay: 0.08, duration: 0.2, type: 'triangle', gainScale: 0.26 },
        { freq: 783.99, delay: 0.16, duration: 0.25, type: 'sine', gainScale: 0.28 },
        { freq: 1046.5, delay: 0.24, duration: 0.48, type: 'sine', gainScale: 0.3 },
      ],
      volume,
    );
    return;
  }

  if (kind === 'level_up') {
    playSynthSequence(
      [
        { freq: 587.33, delay: 0, duration: 0.16, type: 'triangle', gainScale: 0.26 },
        { freq: 739.99, delay: 0.09, duration: 0.18, type: 'triangle', gainScale: 0.26 },
        { freq: 880.0, delay: 0.18, duration: 0.22, type: 'triangle', gainScale: 0.26 },
        { freq: 1174.66, delay: 0.27, duration: 0.45, type: 'sine', gainScale: 0.3 },
      ],
      volume,
    );
    return;
  }

  if (kind === 'zen_bell') {
    playSynthSequence(
      [
        { freq: 440.0, delay: 0, duration: 1.1, type: 'sine', gainScale: 0.3 },
        { freq: 880.0, delay: 0, duration: 0.75, type: 'sine', gainScale: 0.12 },
        { freq: 1318.5, delay: 0.02, duration: 0.55, type: 'sine', gainScale: 0.08 },
      ],
      volume,
    );
    return;
  }

  // tactile_pop
  playSynthSequence(
    [
      { freq: 340, endFreq: 760, delay: 0, duration: 0.09, type: 'sine', gainScale: 0.32 },
      { freq: 520, endFreq: 1046.5, delay: 0.1, duration: 0.14, type: 'sine', gainScale: 0.3 },
    ],
    volume,
  );
}

/**
 * Triggers a browser Notification only when permission is already granted.
 * Never auto-requests permission on load.
 */
export function notifyPhaseComplete(title: string, body: string): boolean {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  try {
    new Notification(title, { body });
    return true;
  } catch {
    return false;
  }
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}
