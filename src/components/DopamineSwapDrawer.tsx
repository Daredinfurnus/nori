import { useMemo } from 'react';
import {
  Sparkles,
  X,
  Timer,
  Plus,
  Compass,
  Wind,
  CheckCircle2,
  Lightbulb,
} from 'lucide-react';
import type {
  DopamineSwapCategory,
  DriftTriggerTag,
  TriggerCounts,
} from '../types/nori.ts';
import {
  DOPAMINE_SWAP_MENU,
  DRIFT_TRIGGERS,
  SWAP_CATEGORIES,
  buildTriggerInsight,
  type DopamineSwapOption,
} from '../lib/detox.ts';

interface DopamineSwapDrawerProps {
  open: boolean;
  onClose: () => void;
  activeTrigger: DriftTriggerTag | null;
  triggerCounts: TriggerCounts;
  onLogTrigger: (tag: DriftTriggerTag) => void;
  onDoSwap: (option: DopamineSwapOption, mode: 'timer' | 'micro_step' | 'log_only') => void;
}

function CategoryIcon({ category }: { category: DopamineSwapCategory }) {
  if (category === 'no_screen') return <Wind className="w-3.5 h-3.5 text-[#7C9A82]" />;
  if (category === 'curiosity') return <Compass className="w-3.5 h-3.5 text-[#E08E79]" />;
  return <CheckCircle2 className="w-3.5 h-3.5 text-[#7C9A82]" />;
}

export function DopamineSwapDrawer({
  open,
  onClose,
  activeTrigger,
  triggerCounts,
  onLogTrigger,
  onDoSwap,
}: DopamineSwapDrawerProps) {
  const insight = useMemo(() => buildTriggerInsight(triggerCounts), [triggerCounts]);

  if (!open) return null;

  return (
    <div
      className="nori-animate-fade fixed inset-0 z-50 flex justify-end bg-[#2A2E2B]/25 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Dopamine Swap and Drift Check-In"
    >
      <div className="nori-animate-slide-right w-full max-w-lg bg-[#FAF8F5] h-full shadow-2xl border-l border-[#7C9A82]/20 flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="px-5 py-4 bg-white border-b border-[#7C9A82]/15 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#E08E79]/15 text-[#A9533E] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#2A2E2B]">
                Dopamine Swap — Boredom-to-Reward Menu
              </h2>
              <p className="text-xs text-[#666E68]">
                Zero-guilt resets when you feel like tab-hopping or scrolling
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close Dopamine Swap drawer"
            onClick={onClose}
            className="p-2 rounded-xl text-[#666E68] hover:text-[#2A2E2B] hover:bg-[#FAF8F5] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="nori-scroll flex-1 overflow-y-auto p-5 space-y-5">
          {/* Friction & Trigger Check-In */}
          <div className="bg-white rounded-2xl border border-[#7C9A82]/18 p-4 space-y-3 shadow-xs">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#5E7D64]">
                Why Am I Drifting? (Optional Check-In)
              </h3>
              <p className="text-xs text-[#666E68] mt-0.5">
                Tap what fits right now—just noticing helps break autopilot.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DRIFT_TRIGGERS.map((trig) => {
                const count = triggerCounts[trig.id] ?? 0;
                const isSelected = activeTrigger === trig.id;
                return (
                  <button
                    key={trig.id}
                    type="button"
                    onClick={() => onLogTrigger(trig.id)}
                    className={`nori-btn-spring inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                      isSelected
                        ? 'bg-[#E08E79]/15 border-[#E08E79] text-[#8E3F2B]'
                        : 'bg-[#FAF8F5] border-[#7C9A82]/20 text-[#2A2E2B] hover:border-[#7C9A82]/50'
                    }`}
                  >
                    <span>{trig.label}</span>
                    {count > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-white text-[10px] font-semibold text-[#666E68]">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {insight && (
              <div className="nori-animate-pop rounded-xl bg-[#7C9A82]/10 border border-[#7C9A82]/25 p-3 flex items-start gap-2 text-xs text-[#2A2E2B]">
                <Lightbulb className="w-4 h-4 text-[#5E7D64] shrink-0 mt-0.5" />
                <p>{insight}</p>
              </div>
            )}
          </div>

          {/* 3 Calm Swap Categories */}
          {SWAP_CATEGORIES.map((cat) => {
            const items = DOPAMINE_SWAP_MENU.filter((opt) => opt.category === cat.id);
            return (
              <div key={cat.id} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <CategoryIcon category={cat.id} />
                  <div>
                    <h3 className="text-xs font-bold text-[#2A2E2B]">{cat.label}</h3>
                    <p className="text-[11px] text-[#666E68]">{cat.subtitle}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  {items.map((opt) => (
                    <div
                      key={opt.id}
                      className="bg-white rounded-2xl border border-[#7C9A82]/15 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#2A2E2B]">{opt.title}</span>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#FAF8F5] border border-[#7C9A82]/15 text-[#666E68]">
                            {opt.durationMinutes}m
                          </span>
                        </div>
                        <p className="text-[11px] text-[#666E68]">{opt.description}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onDoSwap(opt, 'timer')}
                          className="nori-btn-spring inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#7C9A82] hover:bg-[#6A8870] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <Timer className="w-3 h-3" />
                          Do This Instead ({opt.durationMinutes}m)
                        </button>
                        {opt.category === 'tiny_win' && (
                          <button
                            type="button"
                            onClick={() => onDoSwap(opt, 'micro_step')}
                            className="nori-btn-spring inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#E08E79]/15 border border-[#7C9A82]/25 text-[#2A2E2B] text-[11px] font-medium cursor-pointer"
                          >
                            <Plus className="w-3 h-3 text-[#E08E79]" />
                            To Nudge
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
