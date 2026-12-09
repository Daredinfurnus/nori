export type EnergyLevel = 'low' | 'medium' | 'high';

export type AmbientSoundType =
  | 'off'
  | 'rain'
  | 'brown'
  | 'fireplace'
  | 'lofi_pad'
  | 'alpha_focus'
  | 'cafe';

export type DopamineSoundType =
  | 'sparkle_win'
  | 'level_up'
  | 'zen_bell'
  | 'tactile_pop';

export type DopamineSwapCategory = 'no_screen' | 'curiosity' | 'tiny_win';

export type DriftTriggerTag =
  | 'tired'
  | 'stuck'
  | 'bored'
  | 'avoiding'
  | 'overwhelmed';

export type TriggerCounts = Record<DriftTriggerTag, number>;

export interface SuggestedSwapPatch {
  title: string;
  category: DopamineSwapCategory;
  duration_minutes: number;
}

export interface ParkingLotItem {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
}

export interface WindDownChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export type CaffeineDrinkType =
  | 'chai'
  | 'matcha'
  | 'espresso'
  | 'coffee'
  | 'energy_drink'
  | 'tea'
  | 'custom';

export interface CaffeineEventPatch {
  drink_type: CaffeineDrinkType;
  mg: number;
  minutes_ago: number;
}

export interface SessionPatch {
  energy_level: EnergyLevel;
  sprint_minutes: number;
  micro_steps: string[];
  goal_label?: string;
  caffeine_event?: CaffeineEventPatch;
  target_bedtime?: string; // "HH:MM" 24-hour format
  suggested_swap?: SuggestedSwapPatch;
  parking_lot_item?: string;
}

export interface SessionChatResponse {
  reply: string;
  session_patch?: SessionPatch;
  source: 'gemini' | 'groq' | 'fallback';
}

export interface GuestProfile {
  id: string;
  nickname: string;
  avatar: string;
  cloudSyncEnabled: boolean;
}

export interface MicroStepItem {
  id: string;
  text: string;
  done: boolean;
}

export interface CaffeineLogEntry {
  id: string;
  drinkType: CaffeineDrinkType;
  label: string;
  mg: number;
  consumedAt: number; // epoch ms
}

export interface MomentumStats {
  sprintsCompleted: number;
  nudgesCrushed: number;
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  cheersSent: number;
  swapsCompleted: number;
  plannedBreaksTaken: number;
}

export interface StudyRoomMate {
  id: string;
  name: string;
  avatar: string;
  taskLabel: string;
  remainingMinutes: number;
  energyLevel: EnergyLevel;
  cheersCount: number;
  cheeredByMe?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'nori';
  text: string;
  timestamp: number;
  patch?: SessionPatch;
  source?: 'gemini' | 'groq' | 'fallback';
  applied?: boolean;
}

export interface NoriWorkspaceState {
  profile: GuestProfile;
  energyLevel: EnergyLevel;
  goal: string;
  sprintMinutes: number;
  microSteps: MicroStepItem[];
  caffeineLogs: CaffeineLogEntry[];
  targetBedtime: string; // "HH:MM"
  momentum: MomentumStats;
  ambientSound: AmbientSoundType;
  ambientVolume: number;
  chimeEnabled: boolean;
  dopamineCuesEnabled: boolean;
  triggerCounts: TriggerCounts;
  activeTrigger: DriftTriggerTag | null;
  parkingLot: ParkingLotItem[];
  windDownChecklist: WindDownChecklistItem[];
  chatHistory: ChatMessage[];
}
