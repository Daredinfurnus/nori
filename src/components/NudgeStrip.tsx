import { useState } from 'react';
import {
  BatteryLow,
  BatteryMedium,
  BatteryFull,
  Sparkles,
  ArrowRight,
  Plus,
  Trash2,
  Check,
  Shuffle,
} from 'lucide-react';
import type { DriftTriggerTag, EnergyLevel, MicroStepItem } from '../types/nori.ts';
import { DRIFT_TRIGGERS } from '../lib/detox.ts';
import { MAX_GOAL_CHARS, MAX_MICRO_STEPS, MAX_MICRO_STEP_CHARS } from '../lib/validation.ts';

interface NudgeStripProps {
  energyLevel: EnergyLevel;
  goal: string;
  microSteps: MicroStepItem[];
  activeTrigger: DriftTriggerTag | null;
  onChangeEnergy: (level: EnergyLevel) => void;
  onChangeGoal: (goal: string) => void;
  onCrushStep: (stepId: string) => void;
  onAddStep: (text: string) => void;
  onDeleteStep: (stepId: string) => void;
  onOpenSwapDrawer: () => void;
}

const ENERGY_OPTIONS: Array<{
  level: EnergyLevel;
  label: string;
  hint: string;
  icon: typeof BatteryLow;
}> = [
  {
    level: 'low',
    label: 'Low / Drained',
    hint: 'Tiny 2-min steps only—starting is the win',
    icon: BatteryLow,
  },
  {
    level: 'medium',
    label: 'Steady / Medium',
    hint: 'Calm, sustainable rhythm with gentle breaks',
    icon: BatteryMedium,
  },
  {
    level: 'high',
    label: 'Locked In',
    hint: 'Clear runway for deeper momentum blocks',
    icon: BatteryFull,
  },
];

export function NudgeStrip({
  energyLevel,
  goal,
  microSteps,
  activeTrigger,
  onChangeEnergy,
  onChangeGoal,
  onCrushStep,
  onAddStep,
  onDeleteStep,
  onOpenSwapDrawer,
}: NudgeStripProps) {
  const [newStepText, setNewStepText] = useState('');
  const [celebrating, setCelebrating] = useState(false);

  const nextActiveStep = microSteps.find((s) => !s.done);
  const completedCount = microSteps.filter((s) => s.done).length;
  const activeOption = ENERGY_OPTIONS.find((o) => o.level === energyLevel) ?? ENERGY_OPTIONS[1];
  const activeTriggerLabel = DRIFT_TRIGGERS.find((t) => t.id === activeTrigger)?.label;

  const handleCrush = () => {
    if (!nextActiveStep) return;
    onCrushStep(nextActiveStep.id);
    setCelebrating(true);
    setTimeout(() => setCelebrating(false), 1200);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStepText.trim();
    if (!trimmed) return;
    onAddStep(trimmed);
    setNewStepText('');
  };

  return (
    <section className="nori-glass-card rounded-2xl p-3.5 sm:p-4 space-y-3">
      {/* Header + Energy Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#E08E79]" />
            <h2 className="text-sm font-bold text-[var(--nori-ink)]">Energy-Matched 3-Minute Nudge Strip</h2>
          </div>
          <p className="text-[11px] text-[var(--nori-muted)] mt-0.5">{activeOption.hint}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Energy level selector">
          {ENERGY_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = energyLevel === opt.level;
            return (
              <button
                key={opt.level}
                type="button"
                onClick={() => onChangeEnergy(opt.level)}
                className={`nori-btn-spring inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border ${
                  active
                    ? opt.level === 'low'
                      ? 'bg-[#E08E79]/20 border-[#E08E79] text-[var(--nori-peach-ink)]'
                      : 'bg-[#7C9A82] border-[#7C9A82] text-white'
                    : 'nori-glass-inset text-[var(--nori-muted)] hover:border-[#7C9A82]/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {opt.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenSwapDrawer}
            className="nori-hover-wiggle nori-btn-spring inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#E08E79]/15 hover:bg-[#E08E79]/25 border border-[#E08E79]/40 text-[var(--nori-peach-ink)] cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>{activeTriggerLabel ? `Swap · ${activeTriggerLabel}` : 'Dopamine Swap'}</span>
          </button>
        </div>
      </div>

      {/* Goal Input + Next Step Spotlight */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
        <div className="md:col-span-5 flex flex-col justify-between nori-glass-inset rounded-xl p-3">
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-[var(--nori-muted)]">
              Current Focus Goal
            </label>
            <span className="text-[10px] text-[var(--nori-muted)]">
              {completedCount}/{microSteps.length} done
            </span>
          </div>
          <input
            type="text"
            value={goal}
            maxLength={MAX_GOAL_CHARS}
            onChange={(e) => onChangeGoal(e.target.value)}
            placeholder="What are we gently starting?"
            className="w-full nori-glass-control rounded-xl px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#7C9A82]/40"
          />
        </div>

        <div className="md:col-span-7 nori-glass-inset rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {nextActiveStep ? (
            <>
              <div className="min-w-0">
                <span className="inline-block text-[10px] font-semibold uppercase tracking-wide text-[var(--nori-sage-ink)]">
                  Next Tiny Step
                </span>
                <p className="text-xs sm:text-sm font-semibold text-[var(--nori-ink)] mt-0.5">
                  {nextActiveStep.text}
                </p>
                {celebrating && (
                  <span className="nori-animate-pop inline-block text-[11px] font-medium text-[#E08E79] mt-0.5">
                    ✨ Nice win! Keep it light.
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleCrush}
                className="group nori-btn-spring inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7C9A82] hover:bg-[#6A8870] text-white text-xs font-semibold shadow-xs cursor-pointer shrink-0"
              >
                <span>Crushed it</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                <span>Next step</span>
              </button>
            </>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 w-full">
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[var(--nori-ink)]">
                  All queued tiny steps crushed!
                </p>
                <p className="text-[11px] text-[var(--nori-muted)]">
                  Add another micro-step below or ask Nori for the next block.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#7C9A82]/20 text-[var(--nori-sage-ink)] text-xs font-semibold shrink-0">
                <Check className="w-3.5 h-3.5" /> Queue clear
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Micro-step Queue List */}
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {microSteps.map((step) => (
            <div
              key={step.id}
              className={`nori-animate-pop inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition ${
                step.done
                  ? 'bg-[#7C9A82]/15 border-[#7C9A82]/25 text-[var(--nori-muted)] line-through'
                  : nextActiveStep?.id === step.id
                    ? 'bg-[#E08E79]/15 border-[#E08E79]/45 text-[var(--nori-ink)] font-medium'
                    : 'nori-glass-inset'
              }`}
            >
              <span>{step.text}</span>
              <button
                type="button"
                aria-label={`Remove step ${step.text}`}
                onClick={() => onDeleteStep(step.id)}
                className="opacity-65 hover:text-[#E08E79] hover:opacity-100 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {microSteps.length < MAX_MICRO_STEPS && (
          <form onSubmit={handleAdd} className="flex items-center gap-2 max-w-md pt-1">
            <input
              type="text"
              value={newStepText}
              maxLength={MAX_MICRO_STEP_CHARS}
              onChange={(e) => setNewStepText(e.target.value)}
              placeholder="Add a 2-minute micro-step..."
              className="flex-1 px-3 py-1.5 rounded-xl nori-glass-control text-xs focus:outline-none focus:ring-2 focus:ring-[#7C9A82]/35"
            />
            <button
              type="submit"
              disabled={!newStepText.trim()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl nori-glass-control hover:border-[#7C9A82] text-xs font-medium disabled:opacity-45 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
