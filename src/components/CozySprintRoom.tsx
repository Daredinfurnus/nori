import { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  Heart,
  Users,
  Coffee,
  Sparkles,
  X,
  Shuffle,
  Clock,
  ChevronDown,
  ChevronUp,
  Pencil,
} from 'lucide-react';
import { SoundBox } from './SoundBox.tsx';
import type { ChimeKind } from '../lib/chimeAudio.ts';
import { PLANNED_BREAK_PRESETS } from '../lib/detox.ts';
import { clampNumber } from '../lib/validation.ts';
import type {
  AmbientSoundType,
  EnergyLevel,
  GuestProfile,
  StudyRoomMate,
} from '../types/nori.ts';

export type SprintTimerMode = 'focus' | 'break' | 'reward';

interface CozySprintRoomProps {
  mode: SprintTimerMode;
  rewardLabel: string | null;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  sprintMinutes: number;
  plannedBreakArmedMinutes: number | null;
  ambientSound: AmbientSoundType;
  ambientVolume: number;
  chimeEnabled: boolean;
  dopamineCuesEnabled: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  completionBanner: ChimeKind | 'reward_done' | null;
  profile: GuestProfile;
  goal: string;
  energyLevel: EnergyLevel;
  roomMates: StudyRoomMate[];
  onToggleMode: (mode: 'focus' | 'break') => void;
  onStartPause: () => void;
  onReset: () => void;
  onAddFiveMinutes: () => void;
  onSetDurationMinutes: (minutes: number) => void;
  onChangeSound: (sound: AmbientSoundType) => void;
  onChangeVolume: (vol: number) => void;
  onToggleChime: () => void;
  onToggleDopamineCues: () => void;
  onEnableBrowserAlerts: () => void;
  onDismissCompletionBanner: () => void;
  onStartBreak: () => void;
  onStartNextNudge: () => void;
  onStartPlannedBreakNow: (minutes: number) => void;
  onArmPlannedBreak: (minutes: number | null) => void;
  onOpenSwapDrawer: () => void;
  onSendCheers: (mateId: string) => void;
}

function formatMMSS(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CozySprintRoom({
  mode,
  rewardLabel,
  secondsLeft,
  totalSeconds,
  isRunning,
  sprintMinutes,
  plannedBreakArmedMinutes,
  ambientSound,
  ambientVolume,
  chimeEnabled,
  dopamineCuesEnabled,
  notificationPermission,
  completionBanner,
  profile,
  goal,
  energyLevel,
  roomMates,
  onToggleMode,
  onStartPause,
  onReset,
  onAddFiveMinutes,
  onSetDurationMinutes,
  onChangeSound,
  onChangeVolume,
  onToggleChime,
  onToggleDopamineCues,
  onEnableBrowserAlerts,
  onDismissCompletionBanner,
  onStartBreak,
  onStartNextNudge,
  onStartPlannedBreakNow,
  onArmPlannedBreak,
  onOpenSwapDrawer,
  onSendCheers,
}: CozySprintRoomProps) {
  const [showRoom, setShowRoom] = useState(false);
  const [editingTime, setEditingTime] = useState(false);
  const [draftMinutes, setDraftMinutes] = useState(String(sprintMinutes));
  const progress =
    totalSeconds > 0 ? Math.min(1, Math.max(0, (totalSeconds - secondsLeft) / totalSeconds)) : 0;
  const remainingMinutes = Math.max(1, Math.ceil(secondsLeft / 60));

  const openTimeEditor = () => {
    setDraftMinutes(String(Math.max(1, Math.ceil(secondsLeft / 60))));
    setEditingTime(true);
  };

  const applyDraftMinutes = (minutesValue: number) => {
    const clamped = clampNumber(minutesValue, 1, 120, sprintMinutes);
    onSetDurationMinutes(clamped);
    setEditingTime(false);
  };

  const durationPresets = mode === 'focus' ? [10, 15, 25, 45, 60] : [5, 10, 15];

  return (
    <section className="nori-glass-card rounded-2xl p-4 space-y-3">
      {/* Timer Header + Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--nori-ink)]">Nori Cozy Sprint &amp; Live Room</h2>
          <p className="text-xs text-[var(--nori-muted)]">
            {mode === 'focus'
              ? `${sprintMinutes}m gentle focus block`
              : mode === 'reward'
                ? rewardLabel || 'Guilt-free conscious break window'
                : '5m cozy stretch & hydration break'}
          </p>
        </div>

        <div className="inline-flex rounded-xl nori-glass-inset p-1">
          <button
            type="button"
            onClick={() => {
              setEditingTime(false);
              onToggleMode('focus');
            }}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'focus'
                ? 'bg-[#7C9A82] text-white shadow-xs'
                : 'text-[var(--nori-muted)] hover:text-[var(--nori-ink)]'
            }`}
          >
            Focus
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTime(false);
              onToggleMode('break');
            }}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'break'
                ? 'bg-[#E08E79] text-white shadow-xs'
                : 'text-[var(--nori-muted)] hover:text-[var(--nori-ink)]'
            }`}
          >
            <Coffee className="w-3 h-3" /> Break (5m)
          </button>
        </div>
      </div>

      {/* Cozy Completion Banner */}
      {completionBanner !== null && (
        <div
          role="status"
          className="rounded-2xl bg-[#7C9A82]/12 border border-[#7C9A82]/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#E08E79] shrink-0 mt-0.5" />
            <div className="text-xs text-[var(--nori-ink)] space-y-0.5">
              <p className="font-bold">
                {completionBanner === 'focus_done'
                  ? 'Sprint complete! Nice gentle progress.'
                  : completionBanner === 'reward_done'
                    ? 'Guilt-free window complete! Ready to ease back in?'
                    : 'Break complete! Whenever you feel ready.'}
              </p>
              <p className="text-[var(--nori-muted)]">
                {completionBanner === 'focus_done'
                  ? plannedBreakArmedMinutes
                    ? `Your planned ${plannedBreakArmedMinutes}m guilt-free break is ready whenever you want.`
                    : 'Your timer is ready for a 5m breather—or dive straight into your next tiny step.'
                  : `Timer reset to your ${sprintMinutes}m focus block—zero rush.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {completionBanner === 'focus_done' && (
              <button
                type="button"
                onClick={onStartBreak}
                className="px-3 py-1.5 rounded-xl bg-[#E08E79] hover:bg-[#CE7B65] text-white text-xs font-semibold transition cursor-pointer"
              >
                Start 5m Break
              </button>
            )}
            <button
              type="button"
              onClick={onStartNextNudge}
              className="px-3 py-1.5 rounded-xl bg-[#7C9A82] hover:bg-[#6A8870] text-white text-xs font-semibold transition cursor-pointer"
            >
              Start Next Nudge
            </button>
            <button
              type="button"
              aria-label="Dismiss completion banner"
              onClick={onDismissCompletionBanner}
              className="p-1.5 rounded-xl text-[var(--nori-muted)] hover:text-[var(--nori-ink)] hover:bg-white/20 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Countdown Card */}
      <div className="rounded-xl nori-glass-inset p-3.5 flex flex-col items-center text-center gap-3">
        <div className="w-full max-w-xs space-y-1.5">
          {!editingTime ? (
            <button
              type="button"
              onClick={openTimeEditor}
              title="Click to edit timer minutes"
              className="group inline-flex items-center justify-center gap-2 px-3 py-0.5 rounded-xl hover:bg-white/15 transition cursor-pointer"
            >
              <span
                className="text-4xl font-bold tracking-tight text-[var(--nori-ink)] tabular-nums"
                aria-live="polite"
              >
                {formatMMSS(secondsLeft)}
              </span>
              <Pencil className="w-3.5 h-3.5 text-[var(--nori-muted)] group-hover:text-[var(--nori-sage-ink)] transition" />
            </button>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyDraftMinutes(Number(draftMinutes));
              }}
              className="space-y-2 py-1"
            >
              <div className="flex items-center justify-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={120}
                  autoFocus
                  value={draftMinutes}
                  onChange={(e) => setDraftMinutes(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setEditingTime(false);
                  }}
                  aria-label="Timer minutes"
                  className="w-20 px-2.5 py-1.5 rounded-xl nori-glass-control text-center text-lg font-bold focus:outline-none focus:ring-2 focus:ring-[#7C9A82]/40"
                />
                <span className="text-xs font-medium text-[var(--nori-muted)]">min</span>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-[#7C9A82] hover:bg-[#6A8870] text-white text-xs font-semibold cursor-pointer"
                >
                  Set
                </button>
                <button
                  type="button"
                  onClick={() => setEditingTime(false)}
                  className="px-2 py-1.5 rounded-xl text-xs text-[var(--nori-muted)] hover:text-[var(--nori-ink)] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1">
                {durationPresets.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => applyDraftMinutes(mins)}
                    className="px-2 py-0.5 rounded-lg nori-glass-control hover:border-[#7C9A82] text-[11px] font-semibold cursor-pointer"
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </form>
          )}
          <div className="w-full h-2 rounded-full bg-[#7C9A82]/20 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                mode === 'focus' ? 'bg-[#7C9A82]' : 'bg-[#E08E79]'
              }`}
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <p className="text-xs text-[var(--nori-muted)] truncate">
            {mode === 'focus'
              ? goal
              : mode === 'reward'
                ? rewardLabel || 'Enjoy your planned guilt-free break'
                : 'Step back, sip water, relax your shoulders'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onStartPause}
            className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition shadow-xs cursor-pointer ${
              mode === 'focus'
                ? 'bg-[#7C9A82] hover:bg-[#6A8870]'
                : 'bg-[#E08E79] hover:bg-[#CE7B65]'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4" /> Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" /> Start
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl nori-glass-control hover:border-[#7C9A82] text-xs font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>

          <button
            type="button"
            onClick={onAddFiveMinutes}
            className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-xl nori-glass-control hover:border-[#7C9A82] text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> 5m
          </button>

          <button
            type="button"
            onClick={onOpenSwapDrawer}
            className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-xl bg-[#E08E79]/15 border border-[#E08E79]/35 hover:bg-[#E08E79]/25 text-xs font-semibold text-[var(--nori-peach-ink)] transition cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" /> Swap
          </button>
        </div>
      </div>

      {/* Planned Scroll / Guilt-Free Reward Window */}
      <div className="rounded-xl nori-glass-inset p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#E08E79]" />
            <span className="text-xs font-bold text-[var(--nori-ink)]">
              Planned Scroll / Guilt-Free Break
            </span>
          </div>
          {plannedBreakArmedMinutes !== null && (
            <button
              type="button"
              onClick={() => onArmPlannedBreak(null)}
              className="text-[11px] font-medium text-[var(--nori-peach-ink)] hover:underline cursor-pointer"
            >
              Armed: {plannedBreakArmedMinutes}m after sprint (clear)
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PLANNED_BREAK_PRESETS.map((mins) => (
            <button
              key={`now-${mins}`}
              type="button"
              onClick={() => onStartPlannedBreakNow(mins)}
              className="px-2.5 py-1 rounded-lg nori-glass-control hover:border-[#E08E79] text-[11px] font-semibold transition cursor-pointer"
            >
              {mins}m now
            </button>
          ))}
          {PLANNED_BREAK_PRESETS.map((mins) => (
            <button
              key={`arm-${mins}`}
              type="button"
              onClick={() =>
                onArmPlannedBreak(plannedBreakArmedMinutes === mins ? null : mins)
              }
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                plannedBreakArmedMinutes === mins
                  ? 'bg-[#E08E79]/20 border-[#E08E79] text-[var(--nori-peach-ink)]'
                  : 'nori-glass-inset text-[var(--nori-muted)] hover:border-[#7C9A82]'
              }`}
            >
              {mins}m later
            </button>
          ))}
        </div>
      </div>

      {/* Nori Sound Box (Calming Study & Dopamine Sparks) */}
      <SoundBox
        ambientSound={ambientSound}
        ambientVolume={ambientVolume}
        chimeEnabled={chimeEnabled}
        dopamineCuesEnabled={dopamineCuesEnabled}
        notificationPermission={notificationPermission}
        onChangeSound={onChangeSound}
        onChangeVolume={onChangeVolume}
        onToggleChime={onToggleChime}
        onToggleDopamineCues={onToggleDopamineCues}
        onEnableBrowserAlerts={onEnableBrowserAlerts}
      />

      {/* Collapsible Cozy Study Room */}
      <div className="rounded-xl nori-glass-inset">
        <button
          type="button"
          onClick={() => setShowRoom((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-[var(--nori-ink)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#7C9A82]" />
            <span>Cozy Study Room ({roomMates.length + 1})</span>
            <span className="text-[10px] font-normal text-[var(--nori-muted)]">· Local placeholder</span>
          </span>
          {showRoom ? (
            <ChevronUp className="w-3.5 h-3.5 text-[var(--nori-muted)]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--nori-muted)]" />
          )}
        </button>

        {showRoom && (
          <div className="px-3 pb-3 pt-1.5 space-y-1.5 border-t border-[var(--nori-border)]">
            {/* Current User Row */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#7C9A82]/15 border border-[#7C9A82]/30">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-base leading-none">{profile.avatar}</span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-[var(--nori-ink)] truncate">
                      {profile.nickname} (You)
                    </span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full nori-glass-control text-[var(--nori-sage-ink)] font-medium">
                      {isRunning ? 'Active' : 'Ready'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--nori-muted)] truncate">{goal}</p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="text-xs font-semibold text-[var(--nori-sage-ink)] tabular-nums">
                  {remainingMinutes}m left
                </span>
                <div className="text-[10px] text-[var(--nori-muted)] capitalize">{energyLevel}</div>
              </div>
            </div>

            {/* Room Companions */}
            {roomMates.map((mate) => (
              <div
                key={mate.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl nori-glass-control"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-base leading-none">{mate.avatar}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-[var(--nori-ink)] truncate">
                        {mate.name}
                      </span>
                      <span className="text-[10px] text-[var(--nori-muted)] tabular-nums">
                        · {mate.remainingMinutes}m
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--nori-muted)] truncate">{mate.taskLabel}</p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={Boolean(mate.cheeredByMe)}
                  onClick={() => onSendCheers(mate.id)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition shrink-0 border ${
                    mate.cheeredByMe
                      ? 'bg-[#E08E79]/20 border-[#E08E79]/40 text-[var(--nori-peach-ink)] cursor-default'
                      : 'nori-glass-inset hover:border-[#E08E79]/50 cursor-pointer'
                  }`}
                >
                  <Heart
                    className={`w-3 h-3 ${
                      mate.cheeredByMe ? 'fill-[#E08E79] text-[#E08E79]' : 'text-[#E08E79]'
                    }`}
                  />
                  <span>{mate.cheeredByMe ? 'Cheered' : 'Cheer'}</span>
                  <span className="text-[10px] opacity-80">({mate.cheersCount})</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
