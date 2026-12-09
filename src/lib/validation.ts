import { z } from 'zod';
import type {
  CaffeineDrinkType,
  DopamineSwapCategory,
  EnergyLevel,
  SessionChatResponse,
  SessionPatch,
} from '../types/nori.js';

export const MAX_CHAT_MESSAGE_CHARS = 600;
export const MAX_MICRO_STEPS = 5;
export const MAX_MICRO_STEP_CHARS = 140;
export const MIN_SPRINT_MINUTES = 5;
export const MAX_SPRINT_MINUTES = 60;
export const MAX_CAFFEINE_MG = 400;
export const MAX_MINUTES_AGO = 1440;
export const MAX_GOAL_CHARS = 120;
export const MAX_NICKNAME_CHARS = 32;
export const MAX_SWAP_TITLE_CHARS = 80;
export const MAX_PARKING_ITEM_CHARS = 120;

const BEDTIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Strips ASCII control characters (except spaces) and collapses noisy whitespace.
 * Keeps text strictly plain-text safe.
 */
export function sanitizePlainText(input: string, maxLength: number): string {
  const withoutControl = input
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (withoutControl.length <= maxLength) {
    return withoutControl;
  }
  return withoutControl.slice(0, maxLength).trim();
}

/**
 * Neutralizes XML/HTML-like delimiter tags inside untrusted user input before
 * placing it inside prompt delimiter tags.
 */
export function neutralizePromptDelimiters(input: string): string {
  return sanitizePlainText(input, MAX_CHAT_MESSAGE_CHARS)
    .replaceAll('<', '[')
    .replaceAll('>', ']');
}

export function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export const EnergyLevelSchema = z.enum(['low', 'medium', 'high']);

export const CaffeineDrinkTypeSchema = z.enum([
  'chai',
  'matcha',
  'espresso',
  'coffee',
  'energy_drink',
  'tea',
  'custom',
]);

export const ChatHistoryItemSchema = z.object({
  role: z.enum(['user', 'nori']),
  text: z
    .string()
    .max(1000)
    .transform((s) => sanitizePlainText(s, MAX_CHAT_MESSAGE_CHARS))
    .refine((s) => s.length > 0),
});

export const SessionChatRequestSchema = z.object({
  message: z
    .string()
    .max(4000, 'Message payload is too large.')
    .transform((s) => sanitizePlainText(s, MAX_CHAT_MESSAGE_CHARS))
    .refine((s) => s.length >= 1, 'Please share a quick note about what you want to do.'),
  sessionId: z
    .string()
    .max(80)
    .regex(/^[a-zA-Z0-9_-]*$/)
    .optional(),
  history: z.array(ChatHistoryItemSchema).max(6).optional(),
  context: z
    .object({
      energyLevel: EnergyLevelSchema.optional(),
      targetBedtime: z.string().regex(BEDTIME_REGEX).optional(),
    })
    .optional(),
});

export const DopamineSwapCategorySchema = z.enum(['no_screen', 'curiosity', 'tiny_win']);

const RawSuggestedSwapSchema = z.object({
  title: z
    .string()
    .transform((s) => sanitizePlainText(s, MAX_SWAP_TITLE_CHARS))
    .refine((s) => s.length > 0, 'Swap title cannot be empty'),
  category: DopamineSwapCategorySchema.catch('no_screen'),
  duration_minutes: z.coerce
    .number()
    .transform((n) => clampNumber(n, 2, 15, 3)),
});

const RawCaffeineEventSchema = z.object({
  drink_type: CaffeineDrinkTypeSchema.catch('coffee'),
  mg: z.coerce.number().transform((n) => clampNumber(n, 0, MAX_CAFFEINE_MG, 65)),
  minutes_ago: z.coerce.number().transform((n) => clampNumber(n, 0, MAX_MINUTES_AGO, 0)),
});

export const RawSessionPatchSchema = z.object({
  energy_level: EnergyLevelSchema.catch('medium'),
  sprint_minutes: z.coerce
    .number()
    .transform((n) => clampNumber(n, MIN_SPRINT_MINUTES, MAX_SPRINT_MINUTES, 25)),
  micro_steps: z
    .array(z.string())
    .transform((steps) =>
      steps
        .map((step) => sanitizePlainText(step, MAX_MICRO_STEP_CHARS))
        .filter((step) => step.length > 0)
        .slice(0, MAX_MICRO_STEPS),
    )
    .refine((steps) => steps.length >= 1, {
      message: 'At least one micro step is required',
    }),
  goal_label: z
    .string()
    .optional()
    .nullable()
    .transform((s) => (s ? sanitizePlainText(s, MAX_GOAL_CHARS) : undefined)),
  caffeine_event: RawCaffeineEventSchema.optional().nullable(),
  target_bedtime: z
    .string()
    .optional()
    .nullable()
    .transform((s) => {
      if (!s) return undefined;
      const cleaned = s.trim();
      return BEDTIME_REGEX.test(cleaned) ? cleaned : undefined;
    }),
  suggested_swap: RawSuggestedSwapSchema.optional().nullable(),
  parking_lot_item: z
    .string()
    .optional()
    .nullable()
    .transform((s) => {
      if (!s) return undefined;
      const cleaned = sanitizePlainText(s, MAX_PARKING_ITEM_CHARS);
      return cleaned.length > 0 ? cleaned : undefined;
    }),
});

export const RawLLMSessionOutputSchema = z.object({
  reply: z
    .string()
    .transform((s) => sanitizePlainText(s, 500))
    .refine((s) => s.length > 0, 'Reply cannot be empty'),
  session_patch: RawSessionPatchSchema.optional().nullable(),
});

const LooseLLMSessionReplySchema = z.object({
  reply: z
    .string()
    .transform((s) => sanitizePlainText(s, 500))
    .refine((s) => s.length > 0, 'Reply cannot be empty'),
  session_patch: z.unknown().optional(),
});

export function normalizeSessionPatch(patch: {
  energy_level: EnergyLevel;
  sprint_minutes: number;
  micro_steps: string[];
  goal_label?: string;
  caffeine_event?: {
    drink_type: CaffeineDrinkType;
    mg: number;
    minutes_ago: number;
  } | null;
  target_bedtime?: string | null;
  suggested_swap?: {
    title: string;
    category: DopamineSwapCategory;
    duration_minutes: number;
  } | null;
  parking_lot_item?: string | null;
}): SessionPatch {
  const cleanedSteps = patch.micro_steps
    .map((s) => sanitizePlainText(s, MAX_MICRO_STEP_CHARS))
    .filter(Boolean)
    .slice(0, MAX_MICRO_STEPS);

  const normalized: SessionPatch = {
    energy_level: patch.energy_level,
    sprint_minutes: clampNumber(
      patch.sprint_minutes,
      MIN_SPRINT_MINUTES,
      MAX_SPRINT_MINUTES,
      25,
    ),
    micro_steps:
      cleanedSteps.length > 0
        ? cleanedSteps
        : ['Open your workspace and spend 2 calm minutes on step one'],
  };

  if (patch.goal_label) {
    const cleanedGoal = sanitizePlainText(patch.goal_label, MAX_GOAL_CHARS);
    if (cleanedGoal) normalized.goal_label = cleanedGoal;
  }

  if (patch.caffeine_event) {
    normalized.caffeine_event = {
      drink_type: patch.caffeine_event.drink_type,
      mg: clampNumber(patch.caffeine_event.mg, 0, MAX_CAFFEINE_MG, 65),
      minutes_ago: clampNumber(patch.caffeine_event.minutes_ago, 0, MAX_MINUTES_AGO, 0),
    };
  }

  if (patch.target_bedtime && BEDTIME_REGEX.test(patch.target_bedtime.trim())) {
    normalized.target_bedtime = patch.target_bedtime.trim();
  }

  if (patch.suggested_swap) {
    const cleanTitle = sanitizePlainText(patch.suggested_swap.title, MAX_SWAP_TITLE_CHARS);
    if (cleanTitle) {
      normalized.suggested_swap = {
        title: cleanTitle,
        category: patch.suggested_swap.category,
        duration_minutes: clampNumber(patch.suggested_swap.duration_minutes, 2, 15, 3),
      };
    }
  }

  if (patch.parking_lot_item) {
    const cleanParking = sanitizePlainText(patch.parking_lot_item, MAX_PARKING_ITEM_CHARS);
    if (cleanParking) {
      normalized.parking_lot_item = cleanParking;
    }
  }

  return normalized;
}

export function normalizeSessionChatResponse(
  raw: unknown,
  source: SessionChatResponse['source'],
): SessionChatResponse | null {
  const strictParsed = RawLLMSessionOutputSchema.safeParse(raw);
  if (strictParsed.success) {
    return {
      reply: strictParsed.data.reply,
      ...(strictParsed.data.session_patch
        ? { session_patch: normalizeSessionPatch(strictParsed.data.session_patch) }
        : {}),
      source,
    };
  }

  // If the LLM returned a valid conversational reply with an empty/partial session_patch,
  // preserve the reply rather than discarding the live AI response.
  const looseParsed = LooseLLMSessionReplySchema.safeParse(raw);
  if (!looseParsed.success) return null;
  const patchParsed = RawSessionPatchSchema.safeParse(looseParsed.data.session_patch);
  return {
    reply: looseParsed.data.reply,
    ...(patchParsed.success ? { session_patch: normalizeSessionPatch(patchParsed.data) } : {}),
    source,
  };
}

export function normalizeStoredSessionPatch(raw: unknown): SessionPatch | undefined {
  const parsed = RawSessionPatchSchema.safeParse(raw);
  if (!parsed.success) return undefined;
  return normalizeSessionPatch(parsed.data);
}
