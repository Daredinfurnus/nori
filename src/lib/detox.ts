import type {
  DopamineSwapCategory,
  DriftTriggerTag,
  TriggerCounts,
  WindDownChecklistItem,
} from '../types/nori.ts';
import { clampNumber, sanitizePlainText } from './validation.ts';

export const MIN_SWAP_MINUTES = 2;
export const MAX_SWAP_MINUTES = 15;
export const MIN_PLANNED_BREAK_MINUTES = 5;
export const MAX_PLANNED_BREAK_MINUTES = 15;
export const PLANNED_BREAK_PRESETS = [5, 10, 15] as const;
export const MAX_PARKING_LOT_ITEMS = 25;
export const MAX_PARKING_LOT_CHARS = 120;

export interface DopamineSwapOption {
  id: string;
  title: string;
  category: DopamineSwapCategory;
  description: string;
  durationMinutes: number;
}

export const SWAP_CATEGORIES: Array<{
  id: DopamineSwapCategory;
  label: string;
  subtitle: string;
}> = [
  {
    id: 'no_screen',
    label: '2-Min No-Screen Reset',
    subtitle: 'Rest your eyes and nervous system',
  },
  {
    id: 'curiosity',
    label: 'Healthy Curiosity / Novelty',
    subtitle: 'Intentional novelty instead of infinite feeds',
  },
  {
    id: 'tiny_win',
    label: 'Tiny Win',
    subtitle: 'Quick momentum you can finish right away',
  },
];

export const DOPAMINE_SWAP_MENU: DopamineSwapOption[] = [
  {
    id: 'swap-stretch',
    title: 'Stretch shoulders & neck',
    category: 'no_screen',
    description: 'Roll shoulders back, unclench jaw, look out a window.',
    durationMinutes: 2,
  },
  {
    id: 'swap-water',
    title: 'Drink a full glass of water',
    category: 'no_screen',
    description: 'Step away from your desk for a calm hydration refill.',
    durationMinutes: 2,
  },
  {
    id: 'swap-breathe',
    title: '5 slow breaths away from screens',
    category: 'no_screen',
    description: 'Stand up and take 5 unhurried breaths.',
    durationMinutes: 3,
  },
  {
    id: 'swap-article',
    title: 'Read one short article or essay',
    category: 'curiosity',
    description: 'Pick one finite piece with an actual ending.',
    durationMinutes: 5,
  },
  {
    id: 'swap-song',
    title: 'Listen to one full song mindfully',
    category: 'curiosity',
    description: 'Enjoy one track start-to-finish without tab-hopping.',
    durationMinutes: 4,
  },
  {
    id: 'swap-sketch',
    title: 'Jot or sketch a creative idea',
    category: 'curiosity',
    description: 'Capture one playful thought on paper or scratchpad.',
    durationMinutes: 3,
  },
  {
    id: 'swap-tidy',
    title: 'Tidy one small spot on your desk',
    category: 'tiny_win',
    description: 'Clear a mug, stack two notebooks, or wipe one corner.',
    durationMinutes: 2,
  },
  {
    id: 'swap-checkin',
    title: 'Send one quick friendly check-in',
    category: 'tiny_win',
    description: 'Reply to one real person, then close messaging.',
    durationMinutes: 3,
  },
  {
    id: 'swap-nudge',
    title: 'Launch a 3-minute Nori nudge',
    category: 'tiny_win',
    description: 'Turn this swap straight into a tiny starter micro-step.',
    durationMinutes: 3,
  },
];

export const DRIFT_TRIGGERS: Array<{
  id: DriftTriggerTag;
  label: string;
  suggestion: string;
}> = [
  {
    id: 'tired',
    label: 'Tired / Brain fried',
    suggestion: 'a short no-screen breather or water break',
  },
  {
    id: 'stuck',
    label: 'Stuck on task',
    suggestion: 'breaking the next step down to 2 minutes',
  },
  {
    id: 'bored',
    label: 'Just bored',
    suggestion: 'picking one finite curiosity swap or gentle timer',
  },
  {
    id: 'avoiding',
    label: 'Avoiding something',
    suggestion: 'an ultra-tiny low-stakes opener just to break the ice',
  },
  {
    id: 'overwhelmed',
    label: 'Overwhelmed',
    suggestion: 'parking extra thoughts and focusing on just one tiny step',
  },
];

export function createEmptyTriggerCounts(): TriggerCounts {
  return {
    tired: 0,
    stuck: 0,
    bored: 0,
    avoiding: 0,
    overwhelmed: 0,
  };
}

export function createDefaultWindDownChecklist(): WindDownChecklistItem[] {
  return [
    { id: 'wd-phone', label: 'Park phone across the room', done: false },
    { id: 'wd-dim', label: 'Dim screen / enable night shift', done: false },
    { id: 'wd-goal', label: "Pick tomorrow's #1 gentle goal", done: false },
  ];
}

export function clampSwapMinutes(minutes: number, fallback = 3): number {
  return clampNumber(minutes, MIN_SWAP_MINUTES, MAX_SWAP_MINUTES, fallback);
}

export function clampPlannedBreakMinutes(minutes: number, fallback = 10): number {
  return clampNumber(minutes, MIN_PLANNED_BREAK_MINUTES, MAX_PLANNED_BREAK_MINUTES, fallback);
}

export function sanitizeParkingLotText(raw: string): string {
  return sanitizePlainText(raw, MAX_PARKING_LOT_CHARS);
}

/**
 * Produces a warm, plain-English observation once at least 2 trigger check-ins exist.
 * Zero guilt—frames patterns as gentle clues rather than failures.
 */
export function buildTriggerInsight(counts: TriggerCounts): string | null {
  const entries = DRIFT_TRIGGERS.map((t) => ({
    ...t,
    count: Math.max(0, Math.floor(counts[t.id] ?? 0)),
  })).filter((item) => item.count > 0);

  const total = entries.reduce((sum, item) => sum + item.count, 0);
  if (total < 2 || entries.length === 0) {
    return null;
  }

  entries.sort((a, b) => b.count - a.count);
  const top = entries[0];
  const second = entries[1];

  if (second && second.count > 0) {
    return `Most of your pauses lately happen when you're '${top.label}' or '${second.label}'—smaller nudges or a break might help more than pushing harder.`;
  }

  return `Most of your pauses lately happen when you're '${top.label}'—trying ${top.suggestion} might help more than pushing harder.`;
}
