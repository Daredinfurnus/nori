import type { CaffeineDrinkType, CaffeineLogEntry } from '../types/nori.ts';

export const CAFFEINE_HALF_LIFE_HOURS = 5;
export const SAFE_BEDTIME_CAFFEINE_MG = 35; // gentle wind-down threshold at bedtime

export interface DrinkPreset {
  type: CaffeineDrinkType;
  label: string;
  mg: number;
  emoji: string;
}

export const DRINK_PRESETS: DrinkPreset[] = [
  { type: 'chai', label: 'Chai', mg: 45, emoji: '🫖' },
  { type: 'matcha', label: 'Matcha', mg: 70, emoji: '🍵' },
  { type: 'espresso', label: 'Espresso', mg: 65, emoji: '☕' },
  { type: 'coffee', label: 'Coffee', mg: 95, emoji: '🤎' },
  { type: 'energy_drink', label: 'Energy Drink', mg: 150, emoji: '⚡' },
];

export function getDrinkLabel(type: CaffeineDrinkType): string {
  const preset = DRINK_PRESETS.find((d) => d.type === type);
  if (preset) return preset.label;
  if (type === 'tea') return 'Tea';
  return 'Caffeine';
}

/**
 * Standard 5-hour half-life decay: mg * (0.5 ** (hours_elapsed / 5)).
 */
export function remainingCaffeineMg(
  initialMg: number,
  consumedAtMs: number,
  atTimeMs: number,
): number {
  if (
    !Number.isFinite(initialMg) ||
    !Number.isFinite(consumedAtMs) ||
    !Number.isFinite(atTimeMs) ||
    initialMg <= 0
  ) {
    return 0;
  }
  const hoursElapsed = (atTimeMs - consumedAtMs) / (1000 * 60 * 60);
  if (!Number.isFinite(hoursElapsed) || hoursElapsed < 0) return 0;
  return initialMg * Math.pow(0.5, hoursElapsed / CAFFEINE_HALF_LIFE_HOURS);
}

export function totalActiveCaffeineAt(
  logs: CaffeineLogEntry[],
  atTimeMs: number,
): number {
  return logs.reduce(
    (sum, entry) => sum + remainingCaffeineMg(entry.mg, entry.consumedAt, atTimeMs),
    0,
  );
}

/**
 * Resolves "HH:MM" into the next upcoming timestamp from `nowMs`
 * (or later today if still ahead).
 */
export function resolveNextBedtimeMs(targetBedtime: string, nowMs: number): number {
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(targetBedtime.trim());
  const now = new Date(safeNowMs);
  const hours = match ? Number(match[1]) : 23;
  const minutes = match ? Number(match[2]) : 0;

  const candidate = new Date(now);
  candidate.setHours(hours, minutes, 0, 0);

  if (candidate.getTime() <= safeNowMs) {
    candidate.setDate(candidate.getDate() + 1);
  }
  return candidate.getTime();
}

export interface CurvePoint {
  timeMs: number;
  hoursFromNow: number;
  mg: number;
  label: string;
}

export function formatTimeShort(ms: number): string {
  return new Date(ms).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function buildCaffeineCurve(
  logs: CaffeineLogEntry[],
  nowMs: number,
  bedtimeMs: number,
): CurvePoint[] {
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const safeBedtimeMs =
    Number.isFinite(bedtimeMs) && bedtimeMs > safeNowMs ? bedtimeMs : safeNowMs + 8 * 3600000;
  const spanHours = Math.max(8, Math.min(16, (safeBedtimeMs - safeNowMs) / 3600000 + 2));
  const steps = 16;
  const points: CurvePoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const hoursFromNow = (spanHours * i) / steps;
    const t = safeNowMs + hoursFromNow * 3600000;
    points.push({
      timeMs: t,
      hoursFromNow,
      mg: Math.round(totalActiveCaffeineAt(logs, t) * 10) / 10,
      label: formatTimeShort(t),
    });
  }
  return points;
}

export interface WindDownAssessment {
  currentMg: number;
  bedtimeMg: number;
  bedtimeMs: number;
  lastSafeCupMs: number;
  lastSafeCupLabel: string;
  canHaveCupNow: boolean;
  tone: 'calm' | 'caution' | 'winddown';
  guidance: string;
}

/**
 * Computes bedtime caffeine level and "Last Safe Cup" cutoff for a reference 70mg cup
 * (e.g., matcha/espresso) to decay down to SAFE_BEDTIME_CAFFEINE_MG by bedtime.
 */
export function assessWindDown(
  logs: CaffeineLogEntry[],
  targetBedtime: string,
  nowMs: number,
  referenceCupMg = 70,
): WindDownAssessment {
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const safeRefMg =
    Number.isFinite(referenceCupMg) && referenceCupMg > 0 ? referenceCupMg : 70;
  const bedtimeMs = resolveNextBedtimeMs(targetBedtime, safeNowMs);
  const currentMg = Math.round(totalActiveCaffeineAt(logs, safeNowMs));
  const bedtimeMg = Math.round(totalActiveCaffeineAt(logs, bedtimeMs));

  // Solve: referenceCupMg * 0.5^(h / 5) <= SAFE_BEDTIME_CAFFEINE_MG - bedtimeMg
  const headroom = Math.max(10, SAFE_BEDTIME_CAFFEINE_MG - bedtimeMg);
  const ratio = Math.min(1, headroom / safeRefMg);
  const hoursNeeded =
    ratio <= 0 ? 12 : CAFFEINE_HALF_LIFE_HOURS * (Math.log(1 / ratio) / Math.log(2));
  const clampedHours = Math.min(14, Math.max(3, hoursNeeded));

  const lastSafeCupMs = bedtimeMs - clampedHours * 3600000;
  const canHaveCupNow = safeNowMs <= lastSafeCupMs && bedtimeMg < SAFE_BEDTIME_CAFFEINE_MG;

  let tone: WindDownAssessment['tone'] = 'calm';
  let guidance = 'You are in a gentle window—hydration or decaf tea will keep tonight cozy.';

  if (bedtimeMg > 60) {
    tone = 'winddown';
    guidance = `About ${bedtimeMg}mg may still be active at bedtime. Switch to water, herbal tea, or chamomile from here.`;
  } else if (bedtimeMg > SAFE_BEDTIME_CAFFEINE_MG || !canHaveCupNow) {
    tone = 'caution';
    guidance = `You're past your last safe caffeine window for ${targetBedtime}. Cozy decaf or warm water is your friend now.`;
  } else {
    tone = 'calm';
    guidance = `A light cup before ${formatTimeShort(lastSafeCupMs)} should settle cleanly by ${targetBedtime}.`;
  }

  return {
    currentMg,
    bedtimeMg,
    bedtimeMs,
    lastSafeCupMs,
    lastSafeCupLabel: formatTimeShort(lastSafeCupMs),
    canHaveCupNow,
    tone,
    guidance,
  };
}
