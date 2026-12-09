import type {
  AmbientSoundType,
  CaffeineLogEntry,
  ChatMessage,
  DriftTriggerTag,
  EnergyLevel,
  GuestProfile,
  MicroStepItem,
  MomentumStats,
  NoriWorkspaceState,
  ParkingLotItem,
  TriggerCounts,
  WindDownChecklistItem,
} from '../types/nori.ts';
import {
  MAX_PARKING_LOT_CHARS,
  MAX_PARKING_LOT_ITEMS,
  createDefaultWindDownChecklist,
  createEmptyTriggerCounts,
} from './detox.ts';
import {
  MAX_CAFFEINE_MG,
  MAX_GOAL_CHARS,
  MAX_MICRO_STEPS,
  MAX_MICRO_STEP_CHARS,
  MAX_NICKNAME_CHARS,
  MAX_SPRINT_MINUTES,
  MIN_SPRINT_MINUTES,
  clampNumber,
  normalizeStoredSessionPatch,
  sanitizePlainText,
} from './validation.ts';

const STORAGE_KEY = 'nori.workspace.v1';
const MAX_STORED_JSON_CHARS = 200_000;

export const AVATAR_CHOICES = ['🌿', '🍵', '🧸', '☁️', '🦊', '🪴', '🌙', '🍙'];

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultWorkspaceState(): NoriWorkspaceState {
  const today = getLocalDateKey();
  return {
    profile: {
      id: createId('guest'),
      nickname: 'Cozy Guest',
      avatar: '🌿',
      cloudSyncEnabled: false,
    },
    energyLevel: 'medium',
    goal: 'Start with one gentle 3-minute win',
    sprintMinutes: 25,
    microSteps: [
      { id: createId('step'), text: 'Open just the one tab or file you need', done: false },
      { id: createId('step'), text: 'Write 3 messy bullet points to break the ice', done: false },
      { id: createId('step'), text: 'Do one calm 10-minute focus pass', done: false },
    ],
    caffeineLogs: [],
    targetBedtime: '23:30',
    momentum: {
      sprintsCompleted: 0,
      nudgesCrushed: 0,
      streakDays: 1,
      lastActiveDate: today,
      cheersSent: 0,
      swapsCompleted: 0,
      plannedBreaksTaken: 0,
    },
    ambientSound: 'off',
    ambientVolume: 0.35,
    chimeEnabled: true,
    dopamineCuesEnabled: true,
    triggerCounts: createEmptyTriggerCounts(),
    activeTrigger: null,
    parkingLot: [],
    windDownChecklist: createDefaultWindDownChecklist(),
    chatHistory: [
      {
        id: createId('msg'),
        role: 'nori',
        text: "Hey friend, I'm Nori. Tell me how your energy feels, what you're tackling, or any caffeine you've had—I'll shape a cozy session for you.",
        timestamp: Date.now(),
        source: 'fallback',
      },
    ],
  };
}

/**
 * Storage provider interface designed so Supabase Auth/Postgres/Realtime
 * can be swapped in later without rewriting any React UI components.
 */
export interface NoriStorageProvider {
  readonly mode: 'local' | 'cloud';
  loadWorkspace(): NoriWorkspaceState;
  saveWorkspace(state: NoriWorkspaceState): void;
  resetWorkspace(): NoriWorkspaceState;
}

export function normalizeLoadedState(raw: unknown): NoriWorkspaceState {
  const fallback = createDefaultWorkspaceState();
  if (!raw || typeof raw !== 'object') return fallback;

  const obj = raw as Partial<NoriWorkspaceState>;
  const today = getLocalDateKey();

  const profile: GuestProfile = {
    id:
      typeof obj.profile?.id === 'string' && obj.profile.id.length > 0
        ? sanitizePlainText(obj.profile.id, 48)
        : fallback.profile.id,
    nickname:
      typeof obj.profile?.nickname === 'string' && obj.profile.nickname.trim().length > 0
        ? sanitizePlainText(obj.profile.nickname, MAX_NICKNAME_CHARS)
        : fallback.profile.nickname,
    avatar:
      typeof obj.profile?.avatar === 'string' && AVATAR_CHOICES.includes(obj.profile.avatar)
        ? obj.profile.avatar
        : fallback.profile.avatar,
    cloudSyncEnabled: Boolean(obj.profile?.cloudSyncEnabled),
  };

  const energyLevel: EnergyLevel =
    obj.energyLevel === 'low' || obj.energyLevel === 'medium' || obj.energyLevel === 'high'
      ? obj.energyLevel
      : fallback.energyLevel;

  const goal =
    typeof obj.goal === 'string'
      ? sanitizePlainText(obj.goal, MAX_GOAL_CHARS) || fallback.goal
      : fallback.goal;

  const sprintMinutes = clampNumber(
    Number(obj.sprintMinutes),
    MIN_SPRINT_MINUTES,
    MAX_SPRINT_MINUTES,
    fallback.sprintMinutes,
  );

  const microSteps: MicroStepItem[] = Array.isArray(obj.microSteps)
    ? obj.microSteps
        .filter((s): s is MicroStepItem => Boolean(s && typeof s.text === 'string'))
        .map((s) => ({
          id: typeof s.id === 'string' ? sanitizePlainText(s.id, 48) : createId('step'),
          text: sanitizePlainText(s.text, MAX_MICRO_STEP_CHARS),
          done: Boolean(s.done),
        }))
        .filter((s) => s.text.length > 0)
        .slice(0, MAX_MICRO_STEPS)
    : fallback.microSteps;

  const cutoffMs = Date.now() - 36 * 60 * 60 * 1000;
  const caffeineLogs: CaffeineLogEntry[] = Array.isArray(obj.caffeineLogs)
    ? obj.caffeineLogs
        .filter(
          (c): c is CaffeineLogEntry =>
            Boolean(
              c &&
                typeof c.mg === 'number' &&
                Number.isFinite(c.mg) &&
                typeof c.consumedAt === 'number' &&
                Number.isFinite(c.consumedAt),
            ),
        )
        .filter((c) => c.consumedAt >= cutoffMs && c.consumedAt <= Date.now() + 60000)
        .map((c) => ({
          id: typeof c.id === 'string' ? sanitizePlainText(c.id, 48) : createId('caf'),
          drinkType: c.drinkType ?? 'coffee',
          label: sanitizePlainText(c.label || 'Drink', 32),
          mg: clampNumber(c.mg, 0, MAX_CAFFEINE_MG, 65),
          consumedAt: c.consumedAt,
        }))
        .slice(0, 20)
    : [];

  const targetBedtime =
    typeof obj.targetBedtime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(obj.targetBedtime)
      ? obj.targetBedtime
      : fallback.targetBedtime;

  const prevMomentum = obj.momentum;
  const lastActiveDate =
    typeof prevMomentum?.lastActiveDate === 'string' ? prevMomentum.lastActiveDate : today;
  const streakDays = computeUpdatedStreak(
    clampNumber(Number(prevMomentum?.streakDays ?? 1), 0, 3650, 1),
    lastActiveDate,
    today,
  );

  const momentum: MomentumStats = {
    sprintsCompleted: clampNumber(Number(prevMomentum?.sprintsCompleted ?? 0), 0, 100000, 0),
    nudgesCrushed: clampNumber(Number(prevMomentum?.nudgesCrushed ?? 0), 0, 100000, 0),
    streakDays,
    lastActiveDate: today,
    cheersSent: clampNumber(Number(prevMomentum?.cheersSent ?? 0), 0, 100000, 0),
    swapsCompleted: clampNumber(Number(prevMomentum?.swapsCompleted ?? 0), 0, 100000, 0),
    plannedBreaksTaken: clampNumber(Number(prevMomentum?.plannedBreaksTaken ?? 0), 0, 100000, 0),
  };

  const validSounds: AmbientSoundType[] = [
    'off',
    'rain',
    'brown',
    'fireplace',
    'lofi_pad',
    'alpha_focus',
    'cafe',
  ];
  const ambientSound: AmbientSoundType =
    typeof obj.ambientSound === 'string' && validSounds.includes(obj.ambientSound as AmbientSoundType)
      ? (obj.ambientSound as AmbientSoundType)
      : 'off';

  const ambientVolume =
    typeof obj.ambientVolume === 'number' && Number.isFinite(obj.ambientVolume)
      ? Math.max(0, Math.min(1, obj.ambientVolume))
      : 0.35;

  const chimeEnabled =
    typeof obj.chimeEnabled === 'boolean' ? obj.chimeEnabled : true;

  const dopamineCuesEnabled =
    typeof obj.dopamineCuesEnabled === 'boolean' ? obj.dopamineCuesEnabled : true;

  const emptyTriggers = createEmptyTriggerCounts();
  const rawTriggers = obj.triggerCounts as Partial<TriggerCounts> | undefined;
  const triggerCounts: TriggerCounts = {
    tired: clampNumber(Number(rawTriggers?.tired ?? 0), 0, 100000, emptyTriggers.tired),
    stuck: clampNumber(Number(rawTriggers?.stuck ?? 0), 0, 100000, emptyTriggers.stuck),
    bored: clampNumber(Number(rawTriggers?.bored ?? 0), 0, 100000, emptyTriggers.bored),
    avoiding: clampNumber(Number(rawTriggers?.avoiding ?? 0), 0, 100000, emptyTriggers.avoiding),
    overwhelmed: clampNumber(
      Number(rawTriggers?.overwhelmed ?? 0),
      0,
      100000,
      emptyTriggers.overwhelmed,
    ),
  };

  const validTriggers: DriftTriggerTag[] = ['tired', 'stuck', 'bored', 'avoiding', 'overwhelmed'];
  const activeTrigger: DriftTriggerTag | null =
    typeof obj.activeTrigger === 'string' && validTriggers.includes(obj.activeTrigger as DriftTriggerTag)
      ? (obj.activeTrigger as DriftTriggerTag)
      : null;

  const parkingLot: ParkingLotItem[] = Array.isArray(obj.parkingLot)
    ? obj.parkingLot
        .filter((item): item is ParkingLotItem => Boolean(item && typeof item.text === 'string'))
        .map((item) => ({
          id: typeof item.id === 'string' ? sanitizePlainText(item.id, 48) : createId('park'),
          text: sanitizePlainText(item.text, MAX_PARKING_LOT_CHARS),
          done: Boolean(item.done),
          createdAt:
            typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
              ? item.createdAt
              : Date.now(),
        }))
        .filter((item) => item.text.length > 0)
        .slice(0, MAX_PARKING_LOT_ITEMS)
    : [];

  const defaultChecklist = createDefaultWindDownChecklist();
  const windDownChecklist: WindDownChecklistItem[] = Array.isArray(obj.windDownChecklist)
    ? obj.windDownChecklist
        .filter((item): item is WindDownChecklistItem =>
          Boolean(item && typeof item.label === 'string'),
        )
        .map((item) => ({
          id: typeof item.id === 'string' ? sanitizePlainText(item.id, 32) : createId('wd'),
          label: sanitizePlainText(item.label, 80),
          done: Boolean(item.done),
        }))
        .filter((item) => item.label.length > 0)
        .slice(0, 6)
    : defaultChecklist;

  const chatHistory: ChatMessage[] = Array.isArray(obj.chatHistory)
    ? obj.chatHistory
        .filter((m): m is ChatMessage => Boolean(m && typeof m.text === 'string'))
        .slice(-24)
        .map((m): ChatMessage => ({
          id: typeof m.id === 'string' ? sanitizePlainText(m.id, 48) : createId('msg'),
          role: m.role === 'user' ? 'user' : 'nori',
          text: sanitizePlainText(m.text, 600),
          timestamp:
            typeof m.timestamp === 'number' && Number.isFinite(m.timestamp)
              ? m.timestamp
              : Date.now(),
          patch: m.patch ? normalizeStoredSessionPatch(m.patch) : undefined,
          source:
            m.source === 'gemini' || m.source === 'groq' || m.source === 'fallback'
              ? m.source
              : undefined,
          applied: Boolean(m.applied),
        }))
        .filter((m) => m.text.length > 0)
    : fallback.chatHistory;

  return {
    profile,
    energyLevel,
    goal,
    sprintMinutes,
    microSteps: microSteps.length > 0 ? microSteps : fallback.microSteps,
    caffeineLogs,
    targetBedtime,
    momentum,
    ambientSound,
    ambientVolume,
    chimeEnabled,
    dopamineCuesEnabled,
    triggerCounts,
    activeTrigger,
    parkingLot,
    windDownChecklist: windDownChecklist.length > 0 ? windDownChecklist : defaultChecklist,
    chatHistory: chatHistory.length > 0 ? chatHistory : fallback.chatHistory,
  };
}

export function computeUpdatedStreak(currentStreak: number, lastDate: string, today: string): number {
  if (lastDate === today) return Math.max(1, currentStreak);
  const last = new Date(`${lastDate}T00:00:00`);
  const now = new Date(`${today}T00:00:00`);
  if (Number.isNaN(last.getTime()) || Number.isNaN(now.getTime())) return 1;
  const diffDays = Math.round((now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) return currentStreak + 1;
  return 1;
}

class LocalStorageNoriProvider implements NoriStorageProvider {
  public readonly mode = 'local' as const;

  public loadWorkspace(): NoriWorkspaceState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultWorkspaceState();
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw || raw.length > MAX_STORED_JSON_CHARS) return createDefaultWorkspaceState();
      return normalizeLoadedState(JSON.parse(raw));
    } catch {
      return createDefaultWorkspaceState();
    }
  }

  public saveWorkspace(state: NoriWorkspaceState): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded gracefully
    }
  }

  public resetWorkspace(): NoriWorkspaceState {
    const fresh = createDefaultWorkspaceState();
    this.saveWorkspace(fresh);
    return fresh;
  }
}

export const storageService: NoriStorageProvider = new LocalStorageNoriProvider();
