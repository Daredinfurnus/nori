export type ChimeKind = 'focus_done' | 'break_done';

/**
 * Plays a gentle synthesized sine chime using the Web Audio API (no external audio URLs)
 * and closes the temporary AudioContext cleanly once the chime finishes.
 */
export function playGentleChime(kind: ChimeKind, volume = 0.35): void {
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

    const notes =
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

    const now = ctx.currentTime;
    let maxEndOffset = 0;

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + note.delay;
      const end = start + note.duration;
      maxEndOffset = Math.max(maxEndOffset, note.delay + note.duration);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(safeVolume * 0.28, start + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.02);
    }

    setTimeout(() => {
      void ctx.close().catch(() => {
        // Ignore close errors if already closed
      });
    }, Math.ceil((maxEndOffset + 0.18) * 1000));
  } catch {
    void ctx.close().catch(() => {
      // Ignore cleanup errors
    });
  }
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
