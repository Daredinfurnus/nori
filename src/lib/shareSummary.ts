import { sanitizePlainText } from './validation.ts';

export interface SprintSummaryInput {
  nickname: string;
  completedSprints: number;
  nudgesCrushed: number;
  swapsCompleted?: number;
  plannedBreaksTaken?: number;
  goalLabel?: string;
  lastDrinkLabel?: string;
  lastDrinkConsumedAtMs?: number;
  targetBedtime?: string;
  nowMs?: number;
}

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  const safeCount = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  return `${safeCount} ${safeCount === 1 ? singular : plural}`;
}

export function formatElapsedTime(consumedAtMs: number, nowMs: number): string {
  if (!Number.isFinite(consumedAtMs) || !Number.isFinite(nowMs)) return 'just now';
  const diffMinutes = Math.max(0, Math.floor((nowMs - consumedAtMs) / 60_000));
  if (diffMinutes < 1) return 'just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const hours = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;
  if (mins === 0) return `${hours}h ago`;
  return `${hours}h ${mins}m ago`;
}

/**
 * Builds a privacy-safe, plain-text summary of today's focus momentum.
 * Never includes chat history, private notes, or internal identifiers.
 */
export function buildSprintSummaryText(input: SprintSummaryInput): string {
  const nowMs = input.nowMs ?? Date.now();
  const safeName = sanitizePlainText(input.nickname || 'Cozy Guest', 32) || 'Cozy Guest';
  const sprints = pluralize(input.completedSprints, 'sprint');
  const nudges = pluralize(input.nudgesCrushed, 'nudge');

  const lines: string[] = [`Nori Check-In — ${safeName}`, `Momentum: ${sprints}, ${nudges} crushed`];

  const resetParts: string[] = [];
  if (typeof input.swapsCompleted === 'number' && input.swapsCompleted > 0) {
    resetParts.push(pluralize(input.swapsCompleted, 'reset swap'));
  }
  if (typeof input.plannedBreaksTaken === 'number' && input.plannedBreaksTaken > 0) {
    resetParts.push(pluralize(input.plannedBreaksTaken, 'planned break'));
  }
  if (resetParts.length > 0) {
    lines.push(`Resets: ${resetParts.join(', ')}`);
  }

  const safeGoal = input.goalLabel ? sanitizePlainText(input.goalLabel, 120) : '';
  if (safeGoal) {
    lines.push(`Focus: ${safeGoal}`);
  }

  const safeDrink = input.lastDrinkLabel ? sanitizePlainText(input.lastDrinkLabel, 32) : '';
  if (safeDrink && typeof input.lastDrinkConsumedAtMs === 'number' && Number.isFinite(input.lastDrinkConsumedAtMs)) {
    const elapsed = formatElapsedTime(input.lastDrinkConsumedAtMs, nowMs);
    lines.push(`Latest sip: ${safeDrink} (${elapsed})`);
  }

  const bedtime = input.targetBedtime?.trim();
  if (bedtime && /^([01]\d|2[0-3]):[0-5]\d$/.test(bedtime)) {
    lines.push(`Target bedtime: ${bedtime}`);
  }

  return lines.join(' · ');
}

/**
 * Copies summary text via navigator.clipboard when available, returning false
 * gracefully if clipboard permissions are blocked.
 */
export async function copySummaryToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand check below
    }
  }

  if (typeof document !== 'undefined' && typeof document.execCommand === 'function') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return Boolean(copied);
    } catch {
      return false;
    }
  }

  return false;
}
