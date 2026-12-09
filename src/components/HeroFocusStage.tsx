import { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  Pencil,
  ArrowRight,
  Shuffle,
  Volume2,
  VolumeX,
  Sparkles,
  X,
  ChevronDown,
  Coffee,
  Maximize2,
  Minimize2,
  Check,
} from 'lucide-react';
import { STUDY_SCENES, getSceneForSound } from '../lib/scenes.ts';
import { clampNumber } from '../lib/validation.ts';
import { DOPAMINE_SOUND_OPTIONS, playDopamineSound, type ChimeKind } from '../lib/chimeAudio.ts';
import type {
  AmbientSoundType,
  EnergyLevel,
  MicroStepItem,
} from '../types/nori.ts';
import type { SprintTimerMode } from './CozySprintRoom.tsx';

interface HeroFocusStageProps {
  mode: SprintTimerMode;
  rewardLabel: string | null;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  sprintMinutes: number;
  plannedBreakArmedMinutes: number | null;
  ambientSound: AmbientSoundType;
  ambientVolume: number;
  isMuted: boolean;
  zenMode: boolean;
  completionBanner: ChimeKind | 'reward_done' | null;
  goal: string;
  energyLevel: EnergyLevel;
  nextStep: MicroStepItem | undefined;
  onToggleMode: (mode: 'focus' | 'break') => void;
  onStartPause: () => void;
  onReset: () => void;
  onAddFiveMinutes: () => void;
  onSetDurationMinutes: (minutes: number) => void;
  onChangeSound: (sound: AmbientSoundType) => void;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onToggleZenMode: () => void;
  onCrushStep: (stepId: string) => void;
  onChangeEnergy: (level: EnergyLevel) => void;
  onOpenSwapDrawer: () => void;
  onDismissCompletionBanner: () => void;
  onStartBreak: () => void;
  onStartNextNudge: () => void;
  onScrollToTools: () => void;
}

function formatMMSS(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function HeroFocusStage({
  mode,
  rewardLabel,
  secondsLeft,
  totalSeconds,
  isRunning,
  sprintMinutes,
  plannedBreakArmedMinutes,
  ambientSound,
  ambientVolume,
  isMuted,
  zenMode,
  completionBanner,
  goal,
  energyLevel,
  nextStep,
  onToggleMode,
  onStartPause,
  onReset,
  onAddFiveMinutes,
  onSetDurationMinutes,
  onChangeSound,
  onChangeVolume,
  onToggleMute,
  onToggleZenMode,
  onCrushStep,
  onChangeEnergy,
  onOpenSwapDrawer,
  onDismissCompletionBanner,
  onStartBreak,
  onStartNextNudge,
  onScrollToTools,
}: HeroFocusStageProps) {
  const [editingTime, setEditingTime] = useState(false);
  const [draftMinutes, setDraftMinutes] = useState(String(sprintMinutes));
  const [showSparks, setShowSparks] = useState(false);

  const scene = getSceneForSound(ambientSound);
  const isDark = scene.isDarkScene;
  const progress =
    totalSeconds > 0 ? Math.min(1, Math.max(0, (totalSeconds - secondsLeft) / totalSeconds)) : 0;

  const openTimeEditor = () => {
    setDraftMinutes(String(Math.max(1, Math.ceil(secondsLeft / 60))));
    setEditingTime(true);
  };

  const applyDraftMinutes = (val: number) => {
    const clamped = clampNumber(val, 1, 120, sprintMinutes);
    onSetDurationMinutes(clamped);
    setEditingTime(false);
  };

  const durationPresets = mode === 'focus' ? [15, 25, 45, 60] : [5, 10, 15];

  return (
    <section
      className={`relative flex flex-col justify-between transition-all duration-500 ${
        zenMode ? 'min-h-screen py-6 sm:py-8' : 'min-h-[calc(100vh-76px)] py-4 sm:py-6'
      }`}
    >
      {/* Top Bar: Exit Zen pill (in Zen Mode) + Centered Mode & Scene Ambient Line */}
      <div className="relative flex flex-col items-center gap-2.5">
        {zenMode && (
          <div className="w-full flex items-center justify-between gap-2 mb-1 nori-animate-pop">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium backdrop-blur-md border ${
                isDark
                  ? 'bg-black/40 border-white/15 text-[#FAF8F5]/85'
                  : 'bg-white/80 border-[#7C9A82]/20 text-[#2A2E2B]'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#7C9A82]" />
              Deep Zen Mode
            </span>
            <button
              type="button"
              onClick={onToggleZenMode}
              className={`nori-btn-spring inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold backdrop-blur-md border cursor-pointer ${
                isDark
                  ? 'bg-black/45 border-white/20 text-[#FAF8F5] hover:bg-white/15'
                  : 'bg-white/85 border-[#7C9A82]/25 text-[#2A2E2B] hover:border-[#7C9A82]'
              }`}
              title="Exit Deep Zen Mode (Esc)"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Exit Zen</span>
            </button>
          </div>
        )}
        <div
          className={`inline-flex items-center gap-1 rounded-full p-1 backdrop-blur-md border transition-colors ${
            isDark
              ? 'bg-black/35 border-white/15 text-[#FAF8F5]'
              : 'bg-white/80 border-[#7C9A82]/20 text-[#2A2E2B]'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setEditingTime(false);
              onToggleMode('focus');
            }}
            className={`px-3.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
              mode === 'focus'
                ? isDark
                  ? 'bg-[#FAF8F5] text-[#1A1D1B]'
                  : 'bg-[#7C9A82] text-white'
                : isDark
                  ? 'text-[#FAF8F5]/75 hover:text-white'
                  : 'text-[#666E68] hover:text-[#2A2E2B]'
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
            className={`inline-flex items-center gap-1 px-3.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
              mode === 'break' || mode === 'reward'
                ? 'bg-[#E08E79] text-white'
                : isDark
                  ? 'text-[#FAF8F5]/75 hover:text-white'
                  : 'text-[#666E68] hover:text-[#2A2E2B]'
            }`}
          >
            <Coffee className="w-3 h-3" />
            {mode === 'reward' ? 'Planned Break' : 'Break 5m'}
          </button>
        </div>

        <div
          className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-[11px] tracking-wide backdrop-blur-md border ${
            isDark
              ? 'bg-black/30 border-white/12 text-[#FAF8F5]/85'
              : 'bg-white/75 border-[#7C9A82]/20 text-[#555D57]'
          }`}
        >
          <span className="uppercase tracking-[0.14em] font-semibold text-[10px]">
            {scene.placeName}
          </span>
          <span className="opacity-45">·</span>
          <span className="italic opacity-85">
            {mode === 'reward' && rewardLabel ? rewardLabel : scene.ambientPrompt}
          </span>
        </div>

        {/* Zen Mode: Smoothly Animated Top Goal & Current Step Heading */}
        {zenMode && (
          <div
            key={nextStep?.id ?? 'zen-goal-only'}
            className="nori-zen-rise mt-2 text-center max-w-2xl px-4 space-y-1"
          >
            <p
              className={`text-[11px] uppercase tracking-[0.16em] font-semibold ${
                isDark ? 'text-[#FAF8F5]/60' : 'text-[#5C655E]'
              }`}
            >
              {goal}
            </p>
            <div className="inline-flex items-center justify-center gap-2">
              <h2
                className={`text-base sm:text-lg font-medium tracking-tight ${
                  isDark
                    ? 'text-[#FAF8F5] drop-shadow-[0_2px_10px_rgba(0,0,0,0.4)]'
                    : 'text-[#2A2E2B]'
                }`}
              >
                {nextStep ? nextStep.text : 'Focus deeply—take one calm breath'}
              </h2>
              {nextStep && (
                <button
                  type="button"
                  onClick={() => onCrushStep(nextStep.id)}
                  title="Mark step done"
                  aria-label="Mark current step done"
                  className={`nori-btn-spring w-6 h-6 rounded-full border inline-flex items-center justify-center cursor-pointer shrink-0 ${
                    isDark
                      ? 'border-white/25 bg-white/10 hover:bg-[#7C9A82] hover:border-[#7C9A82] text-[#FAF8F5]'
                      : 'border-[#7C9A82]/35 bg-white/75 hover:bg-[#7C9A82] hover:text-white text-[#46634B]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Center Editorial Countdown & Active Nudge */}
      <div className="my-auto py-5 flex flex-col items-center text-center gap-4">
        {completionBanner !== null && (
          <div
            role="status"
            className={`nori-animate-pop max-w-lg w-full rounded-2xl px-4 py-3 backdrop-blur-md border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-left ${
              isDark
                ? 'bg-black/55 border-white/20 text-[#FAF8F5]'
                : 'bg-white/90 border-[#7C9A82]/30 text-[#2A2E2B] shadow-md'
            }`}
          >
            <div className="text-xs">
              <p className="font-semibold">
                {completionBanner === 'focus_done'
                  ? 'Sprint complete—nice steady progress.'
                  : completionBanner === 'reward_done'
                    ? 'Guilt-free break complete.'
                    : 'Break complete.'}
              </p>
              <p className="opacity-75 mt-0.5">
                {completionBanner === 'focus_done'
                  ? plannedBreakArmedMinutes
                    ? `Ready for your planned ${plannedBreakArmedMinutes}m break.`
                    : 'Take a 5m breather or ease into your next tiny step.'
                  : `Timer reset to ${sprintMinutes}m whenever you feel ready.`}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {completionBanner === 'focus_done' && (
                <button
                  type="button"
                  onClick={onStartBreak}
                  className="px-3 py-1.5 rounded-full bg-[#E08E79] text-white text-xs font-semibold cursor-pointer"
                >
                  Start Break
                </button>
              )}
              <button
                type="button"
                onClick={onStartNextNudge}
                className="px-3 py-1.5 rounded-full bg-[#7C9A82] text-white text-xs font-semibold cursor-pointer"
              >
                Next Sprint
              </button>
              <button
                type="button"
                aria-label="Dismiss banner"
                onClick={onDismissCompletionBanner}
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Giant Editorial Clock (Click to Edit) */}
        {!editingTime ? (
          <button
            type="button"
            onClick={openTimeEditor}
            title="Click to edit duration"
            className="group relative inline-flex items-center justify-center px-6 py-1 rounded-3xl cursor-pointer nori-btn-spring"
          >
            {isRunning && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-4 inset-y-0 rounded-full blur-2xl nori-animate-breathe ${
                  mode === 'focus' ? 'bg-[#7C9A82]/35' : 'bg-[#E08E79]/35'
                }`}
              />
            )}
            <span
              className={`relative text-7xl sm:text-8xl font-light tracking-tight tabular-nums select-none transition-colors ${
                isDark ? 'text-[#FAF8F5] drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)]' : 'text-[#2A2E2B]'
              }`}
              aria-live="polite"
            >
              {formatMMSS(secondsLeft)}
            </span>
            <Pencil
              className={`relative w-4 h-4 ml-2 opacity-0 group-hover:opacity-80 transition ${
                isDark ? 'text-[#FAF8F5]' : 'text-[#5E7D64]'
              }`}
            />
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyDraftMinutes(Number(draftMinutes));
            }}
            className={`nori-animate-pop rounded-2xl p-3.5 backdrop-blur-md border space-y-2 ${
              isDark
                ? 'bg-black/55 border-white/20 text-[#FAF8F5]'
                : 'bg-white/90 border-[#7C9A82]/30 text-[#2A2E2B] shadow-md'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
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
                className="w-20 px-2.5 py-1.5 rounded-xl bg-white text-[#2A2E2B] text-center text-lg font-semibold focus:outline-none"
              />
              <span className="text-xs opacity-80">min</span>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-xl bg-[#7C9A82] text-white text-xs font-semibold cursor-pointer"
              >
                Set
              </button>
              <button
                type="button"
                onClick={() => setEditingTime(false)}
                className="px-2 py-1.5 text-xs opacity-75 hover:opacity-100 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Thin Progress Line */}
        <div
          className={`w-56 sm:w-72 h-1 rounded-full overflow-hidden ${
            isDark ? 'bg-white/15' : 'bg-[#7C9A82]/15'
          }`}
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              mode === 'focus'
                ? isDark
                  ? 'bg-[#FAF8F5]/85'
                  : 'bg-[#7C9A82]'
                : 'bg-[#E08E79]'
            }`}
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>

        {/* Duration Preset Pills (hidden in Deep Zen for pure calm) */}
        {!zenMode && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {durationPresets.map((mins) => {
              const isActive = Math.round(totalSeconds / 60) === mins && mode !== 'reward';
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => applyDraftMinutes(mins)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide nori-btn-spring cursor-pointer backdrop-blur-md border ${
                    isActive
                      ? isDark
                        ? 'bg-white/25 border-white/40 text-white'
                        : 'bg-[#7C9A82] border-[#7C9A82] text-white'
                      : isDark
                        ? 'bg-black/30 border-white/15 text-[#FAF8F5]/80 hover:bg-white/15'
                        : 'bg-white/75 border-[#7C9A82]/20 text-[#4A524C] hover:border-[#7C9A82]'
                  }`}
                >
                  {mins} MIN
                </button>
              );
            })}
            <button
              type="button"
              onClick={onAddFiveMinutes}
              title="Add 5 minutes"
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer backdrop-blur-md border ${
                isDark
                  ? 'bg-black/30 border-white/15 text-[#FAF8F5]/80 hover:bg-white/15'
                  : 'bg-white/75 border-[#7C9A82]/20 text-[#4A524C] hover:border-[#7C9A82]'
              }`}
            >
              +5m
            </button>
            <button
              type="button"
              onClick={openTimeEditor}
              title="Custom minutes"
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer backdrop-blur-md border ${
                isDark
                  ? 'bg-black/30 border-white/15 text-[#FAF8F5]/80 hover:bg-white/15'
                  : 'bg-white/75 border-[#7C9A82]/20 text-[#4A524C] hover:border-[#7C9A82]'
              }`}
            >
              <Plus className="w-3 h-3 inline" />
            </button>
          </div>
        )}

        {/* Primary CTA Row */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={onStartPause}
            className={`inline-flex items-center gap-2 px-7 py-3 rounded-full text-xs sm:text-sm font-semibold tracking-wider uppercase nori-btn-spring shadow-lg cursor-pointer ${
              isDark
                ? 'bg-[#FAF8F5] text-[#1A1D1B] hover:bg-white'
                : mode === 'focus'
                  ? 'bg-[#7C9A82] text-white hover:bg-[#6A8870]'
                  : 'bg-[#E08E79] text-white hover:bg-[#CE7B65]'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4" /> Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" /> Start Session
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onReset}
            aria-label="Reset timer"
            title="Reset timer"
            className={`nori-hover-wiggle p-3 rounded-full backdrop-blur-md border nori-btn-spring cursor-pointer ${
              isDark
                ? 'bg-black/35 border-white/15 text-[#FAF8F5] hover:bg-white/15'
                : 'bg-white/80 border-[#7C9A82]/25 text-[#2A2E2B] hover:border-[#7C9A82]'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {!zenMode && (
            <>
              <button
                type="button"
                onClick={onOpenSwapDrawer}
                title="Dopamine Swap & Drift Check-In"
                className={`nori-hover-wiggle inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full backdrop-blur-md border text-xs font-semibold nori-btn-spring cursor-pointer ${
                  isDark
                    ? 'bg-black/35 border-white/15 text-[#FAF8F5] hover:bg-white/15'
                    : 'bg-white/80 border-[#E08E79]/35 text-[#8E3F2B] hover:bg-[#E08E79]/10'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5 text-[#E08E79]" />
                Swap
              </button>

              <button
                type="button"
                onClick={onToggleZenMode}
                aria-pressed={zenMode}
                title="Enter Deep Zen Fullscreen"
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full backdrop-blur-md border text-xs font-semibold nori-btn-spring cursor-pointer ${
                  isDark
                    ? 'bg-black/35 border-white/15 text-[#FAF8F5] hover:bg-white/15'
                    : 'bg-white/80 border-[#7C9A82]/25 text-[#2A2E2B] hover:border-[#7C9A82]'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Deep Zen</span>
              </button>
            </>
          )}
        </div>

        {/* Serene Goal + Next Tiny Step Pill (shown outside Zen Mode) */}
        {!zenMode && (
          <div
            className={`max-w-xl w-full rounded-2xl px-4 py-2.5 backdrop-blur-md border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-left ${
              isDark
                ? 'bg-black/35 border-white/15 text-[#FAF8F5]'
                : 'bg-white/80 border-[#7C9A82]/20 text-[#2A2E2B]'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] opacity-75">
                <span className="truncate max-w-[200px] font-medium">{goal}</span>
                <span>·</span>
                {(['low', 'medium', 'high'] as EnergyLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onChangeEnergy(lvl)}
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold capitalize transition cursor-pointer ${
                      energyLevel === lvl
                        ? isDark
                          ? 'bg-white/25 text-white'
                          : 'bg-[#7C9A82]/20 text-[#3B5640]'
                        : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
              <p className="text-xs sm:text-sm font-medium mt-0.5 truncate">
                {nextStep ? nextStep.text : 'All tiny steps done—scroll down to add more'}
              </p>
            </div>

            {nextStep && (
              <button
                type="button"
                onClick={() => onCrushStep(nextStep.id)}
                className={`group inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold nori-btn-spring cursor-pointer shrink-0 ${
                  isDark
                    ? 'bg-[#7C9A82] hover:bg-[#6A8870] text-white'
                    : 'bg-[#7C9A82] hover:bg-[#6A8870] text-white'
                }`}
              >
                <span>Crushed it</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom Floating Scene & Sound Bar (Changing sound changes background too!) */}
      <div className="flex flex-col items-center gap-2.5">
        {/* Optional Quick Dopamine Sparks Popover */}
        {showSparks && (
          <div
            className={`nori-animate-pop rounded-2xl px-3 py-2 backdrop-blur-md border flex flex-wrap items-center justify-center gap-1.5 ${
              isDark
                ? 'bg-black/60 border-white/20 text-[#FAF8F5]'
                : 'bg-white/90 border-[#7C9A82]/25 text-[#2A2E2B] shadow-md'
            }`}
          >
            {DOPAMINE_SOUND_OPTIONS.map((fx) => (
              <button
                key={fx.id}
                type="button"
                onClick={() => {
                  if (!isMuted) {
                    playDopamineSound(fx.id, ambientVolume || 0.35);
                  }
                }}
                className={`nori-hover-wiggle nori-btn-spring inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  isDark
                    ? 'bg-white/12 hover:bg-[#E08E79]/40 text-[#FAF8F5]'
                    : 'bg-[#FAF8F5] hover:bg-[#E08E79]/15 text-[#2A2E2B]'
                }`}
              >
                <Sparkles className="w-3 h-3 text-[#E08E79]" />
                {fx.label}
              </button>
            ))}
          </div>
        )}

        <div
          className={`w-full max-w-4xl rounded-full px-2.5 py-1.5 backdrop-blur-xl border flex flex-wrap items-center justify-center gap-1 shadow-lg ${
            isDark
              ? 'bg-black/45 border-white/15 text-[#FAF8F5]'
              : 'bg-white/85 border-[#7C9A82]/20 text-[#2A2E2B]'
          }`}
          role="group"
          aria-label="Study scene and ambient sound selector"
        >
          {STUDY_SCENES.map((item) => {
            const active = ambientSound === item.sound;
            return (
              <button
                key={item.sound}
                type="button"
                title={`${item.placeName} · ${item.soundLabel}`}
                onClick={() => onChangeSound(item.sound)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium nori-btn-spring cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-white/22 text-white shadow-xs'
                      : 'bg-[#7C9A82] text-white shadow-xs'
                    : isDark
                      ? 'text-[#FAF8F5]/70 hover:text-white hover:bg-white/10'
                      : 'text-[#555D57] hover:text-[#2A2E2B] hover:bg-[#7C9A82]/10'
                }`}
              >
                {item.placeName}
              </button>
            );
          })}

          <div className="flex items-center gap-1.5 pl-2 ml-1 border-l border-current/15">
            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={isMuted}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              title={isMuted ? 'Unmute all sounds' : 'Mute all sounds'}
              className={`nori-btn-spring p-1.5 rounded-full cursor-pointer ${
                isMuted
                  ? 'bg-[#E08E79] text-white shadow-xs'
                  : 'opacity-80 hover:opacity-100 hover:bg-current/10'
              }`}
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : ambientVolume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              aria-label="Scene ambient volume"
              className={`w-16 accent-[#7C9A82] cursor-pointer transition-opacity ${
                isMuted ? 'opacity-50' : ''
              }`}
            />
            <button
              type="button"
              onClick={() => setShowSparks((v) => !v)}
              title="Dopamine release sounds"
              className={`p-1.5 rounded-full transition cursor-pointer ${
                showSparks ? 'bg-[#E08E79] text-white' : 'hover:bg-current/10'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {!zenMode && (
          <button
            type="button"
            onClick={onScrollToTools}
            className={`inline-flex items-center gap-1 text-[11px] font-medium opacity-75 hover:opacity-100 transition cursor-pointer ${
              isDark ? 'text-[#FAF8F5]' : 'text-[#555D57]'
            }`}
          >
            <span>AI Coach · Sip &amp; Sleep · Important Stuff</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </section>
  );
}
