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
    <section className="bg-white rounded-2xl border border-[#7C9A82]/18 shadow-sm p-5 space-y-4">
      {/* Header + Energy Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#E08E79]" />
            <h2 className="text-sm font-bold text-[#2A2E2B]">Energy-Matched 3-Minute Nudge Strip</h2>
          </div>
          <p className="text-xs text-[#666E68] mt-0.5">{activeOption.hint}</p>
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                  active
                    ? opt.level === 'low'
                      ? 'bg-[#E08E79]/15 border-[#E08E79] text-[#9E4934]'
                      : 'bg-[#7C9A82] border-[#7C9A82] text-white'
                    : 'bg-[#FAF8F5] border-transparent text-[#555D57] hover:border-[#7C9A82]/30'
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#E08E79]/12 hover:bg-[#E08E79]/20 border border-[#E08E79]/35 text-[#8E3F2B] transition cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>{activeTriggerLabel ? `Swap · ${activeTriggerLabel}` : 'Dopamine Swap'}</span>
          </button>
        </div>
      </div>

      {/* Goal Input + Next Step Spotlight */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
        <div className="md:col-span-5 flex flex-col justify-between bg-[#FAF8F5] rounded-2xl p-3.5 border border-[#7C9A82]/15">
          <label className="text-[11px] font-semibold uppercase tracking-wide text-[#666E68] mb-1">
            Current Focus Goal
          </label>
          <input
            type="text"
            value={goal}
            maxLength={MAX_GOAL_CHARS}
            onChange={(e) => onChangeGoal(e.target.value)}
            placeholder="What are we gently starting?"
            className="w-full bg-white rounded-xl border border-[#7C9A82]/20 px-3 py-2 text-sm font-medium text-[#2A2E2B] focus:outline-none focus:ring-2 focus:ring-[#7C9A82]/40"
          />
          <span className="text-[11px] text-[#666E68] mt-2">
            {completedCount} of {microSteps.length} tiny steps complete
          </span>
        </div>

        <div className="md:col-span-7 bg-[#FAF8F5] rounded-2xl p-3.5 border border-[#7C9A82]/20 flex flex-col justify-between gap-3">
          {nextActiveStep ? (
            <>
              <div>
                <span className="inline-block text-[11px] font-semibold uppercase tracking-wide text-[#5E7D64]">
                  Next Tiny Step
                </span>
                <p className="text-sm sm:text-base font-semibold text-[#2A2E2B] mt-1">
                  {nextActiveStep.text}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleCrush}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#7C9A82] hover:bg-[#6A8870] text-white text-xs sm:text-sm font-semibold transition shadow-xs cursor-pointer"
                >
                  <span>Crushed it</span>
                  <ArrowRight className="w-4 h-4" />
                  <span>Next tiny step</span>
                </button>
                {celebrating && (
                  <span className="text-xs font-medium text-[#E08E79] animate-pulse">
                    Nice win! Keep it light.
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2">
              <div>
                <p className="text-sm font-semibold text-[#2A2E2B]">
                  All queued tiny steps crushed!
                </p>
                <p className="text-xs text-[#666E68]">
                  Take a warm breath, add another micro-step below, or ask Nori for the next block.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#7C9A82]/15 text-[#4E6B53] text-xs font-semibold shrink-0">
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
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition ${
                step.done
                  ? 'bg-[#7C9A82]/10 border-[#7C9A82]/20 text-[#666E68] line-through'
                  : nextActiveStep?.id === step.id
                    ? 'bg-[#E08E79]/10 border-[#E08E79]/40 text-[#2A2E2B] font-medium'
                    : 'bg-[#FAF8F5] border-[#7C9A82]/15 text-[#2A2E2B]'
              }`}
            >
              <span>{step.text}</span>
              <button
                type="button"
                aria-label={`Remove step ${step.text}`}
                onClick={() => onDeleteStep(step.id)}
                className="text-[#8E9690] hover:text-[#E08E79] transition cursor-pointer"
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
              className="flex-1 px-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/20 text-xs text-[#2A2E2B] focus:outline-none focus:ring-2 focus:ring-[#7C9A82]/35"
            />
            <button
              type="submit"
              disabled={!newStepText.trim()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#7C9A82]/15 border border-[#7C9A82]/25 text-xs font-medium text-[#2A2E2B] disabled:opacity-45 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
