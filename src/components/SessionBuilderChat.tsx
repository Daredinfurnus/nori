import { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  Play,
  SlidersHorizontal,
  Check,
  Clock,
  Coffee,
  Moon,
  BatteryLow,
  BatteryMedium,
  BatteryFull,
  Plus,
  X,
} from 'lucide-react';
import type { ChatMessage, EnergyLevel, SessionPatch } from '../types/nori.ts';
import {
  MAX_CHAT_MESSAGE_CHARS,
  MAX_MICRO_STEPS,
  MAX_SPRINT_MINUTES,
  MIN_SPRINT_MINUTES,
  clampNumber,
} from '../lib/validation.ts';
import { getDrinkLabel } from '../lib/caffeine.ts';

interface SessionBuilderChatProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onApplyPatch: (messageId: string, patch: SessionPatch, startImmediately: boolean) => void;
}

const EXAMPLE_PROMPTS = [
  "I'm exhausted after lectures, have 30 mins before dinner, need to start my lab report, had chai 2 hrs ago, sleeping at 11:30 PM.",
  'Steady energy, 25 mins to clean up my study notes and prep 2 flashcards. Had matcha 45 mins ago.',
  'Locked in! 45 mins to ship my coding assignment before 10:30 PM bedtime.',
];

function EnergyPill({ level }: { level: EnergyLevel }) {
  if (level === 'low') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#E08E79]/15 text-[#A9533E]">
        <BatteryLow className="w-3 h-3" /> Low energy
      </span>
    );
  }
  if (level === 'high') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#7C9A82]/15 text-[#46634B]">
        <BatteryFull className="w-3 h-3" /> Locked in
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#7C9A82]/12 text-[#57735C]">
      <BatteryMedium className="w-3 h-3" /> Steady
    </span>
  );
}

function SessionPatchPreview({
  messageId,
  patch,
  applied,
  onApplyPatch,
}: {
  messageId: string;
  patch: SessionPatch;
  applied?: boolean;
  onApplyPatch: (messageId: string, patch: SessionPatch, startImmediately: boolean) => void;
}) {
  const [tweaking, setTweaking] = useState(false);
  const [draft, setDraft] = useState<SessionPatch>(patch);
  const [includeCaffeine, setIncludeCaffeine] = useState(Boolean(patch.caffeine_event));
  const [newStep, setNewStep] = useState('');

  useEffect(() => {
    setDraft(patch);
    setIncludeCaffeine(Boolean(patch.caffeine_event));
  }, [patch]);

  const buildFinalPatch = (): SessionPatch => {
    const next: SessionPatch = {
      ...draft,
      sprint_minutes: clampNumber(
        draft.sprint_minutes,
        MIN_SPRINT_MINUTES,
        MAX_SPRINT_MINUTES,
        25,
      ),
      micro_steps: draft.micro_steps.filter((s) => s.trim().length > 0).slice(0, MAX_MICRO_STEPS),
    };
    if (!includeCaffeine) {
      delete next.caffeine_event;
    }
    return next;
  };

  return (
    <div className="mt-2.5 rounded-2xl nori-glass-inset p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <EnergyPill level={draft.energy_level} />
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium nori-glass-control">
            <Clock className="w-3 h-3 text-[#7C9A82]" />
            {draft.sprint_minutes}m sprint
          </span>
          {draft.caffeine_event && includeCaffeine && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium nori-glass-control">
              <Coffee className="w-3 h-3 text-[#E08E79]" />
              {getDrinkLabel(draft.caffeine_event.drink_type)} ({draft.caffeine_event.mg}mg)
            </span>
          )}
          {draft.target_bedtime && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium nori-glass-control">
              <Moon className="w-3 h-3 text-[#7C9A82]" />
              Bed {draft.target_bedtime}
            </span>
          )}
          {draft.suggested_swap && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#E08E79]/18 border border-[#E08E79]/35 text-[var(--nori-peach-ink)]">
              Swap: {draft.suggested_swap.title} ({draft.suggested_swap.duration_minutes}m)
            </span>
          )}
          {draft.parking_lot_item && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium nori-glass-control text-[var(--nori-sage-ink)]">
              Save note: {draft.parking_lot_item}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setTweaking((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--nori-sage-ink)] hover:opacity-80 transition cursor-pointer"
        >
          <SlidersHorizontal className="w-3 h-3" />
          {tweaking ? 'Done tweaking' : 'Tweak'}
        </button>
      </div>

      {draft.goal_label && !tweaking && (
        <p className="text-xs font-semibold text-[var(--nori-ink)]">Goal: {draft.goal_label}</p>
      )}

      {!tweaking ? (
        <ul className="space-y-1.5">
          {draft.micro_steps.map((step, idx) => (
            <li key={`${messageId}-step-${idx}`} className="flex items-start gap-2 text-xs text-[var(--nori-ink)]">
              <span className="mt-0.5 w-4 h-4 rounded-full bg-[#7C9A82]/20 text-[var(--nori-sage-ink)] flex items-center justify-center text-[10px] font-bold shrink-0">
                {idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="space-y-2.5 pt-1 border-t border-[#7C9A82]/15">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--nori-muted)] mb-1">
                Energy
              </label>
              <select
                value={draft.energy_level}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    energy_level: e.target.value as EnergyLevel,
                  }))
                }
                className="nori-glass-control w-full px-2.5 py-1.5 rounded-xl text-xs text-[var(--nori-ink)]"
              >
                <option value="low" className="bg-white text-[#2A2E2B]">Low / Drained</option>
                <option value="medium" className="bg-white text-[#2A2E2B]">Steady / Medium</option>
                <option value="high" className="bg-white text-[#2A2E2B]">Locked In</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--nori-muted)] mb-1">
                Sprint minutes (5–60)
              </label>
              <input
                type="number"
                min={MIN_SPRINT_MINUTES}
                max={MAX_SPRINT_MINUTES}
                value={draft.sprint_minutes}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    sprint_minutes: clampNumber(
                      Number(e.target.value),
                      MIN_SPRINT_MINUTES,
                      MAX_SPRINT_MINUTES,
                      25,
                    ),
                  }))
                }
                className="nori-glass-control w-full px-2.5 py-1.5 rounded-xl text-xs text-[var(--nori-ink)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--nori-muted)] mb-1">
              Goal label
            </label>
            <input
              type="text"
              value={draft.goal_label ?? ''}
              maxLength={100}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, goal_label: e.target.value }))
              }
              className="nori-glass-control w-full px-2.5 py-1.5 rounded-xl text-xs text-[var(--nori-ink)]"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-[var(--nori-muted)]">Micro-steps</span>
            {draft.micro_steps.map((step, idx) => (
              <div key={`${messageId}-edit-${idx}`} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={step}
                  maxLength={140}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      micro_steps: prev.micro_steps.map((s, i) =>
                        i === idx ? e.target.value : s,
                      ),
                    }))
                  }
                  className="nori-glass-control flex-1 px-2.5 py-1 rounded-xl text-xs text-[var(--nori-ink)]"
                />
                {draft.micro_steps.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove step"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        micro_steps: prev.micro_steps.filter((_, i) => i !== idx),
                      }))
                    }
                    className="p-1 rounded-lg text-[var(--nori-muted)] hover:text-[#E08E79] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
            {draft.micro_steps.length < MAX_MICRO_STEPS && (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newStep}
                  maxLength={140}
                  placeholder="Add a tiny step..."
                  onChange={(e) => setNewStep(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newStep.trim()) {
                      e.preventDefault();
                      setDraft((prev) => ({
                        ...prev,
                        micro_steps: [...prev.micro_steps, newStep.trim()].slice(0, MAX_MICRO_STEPS),
                      }));
                      setNewStep('');
                    }
                  }}
                  className="nori-glass-control flex-1 px-2.5 py-1 rounded-xl border-dashed text-xs text-[var(--nori-ink)] placeholder:text-[var(--nori-muted)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newStep.trim()) return;
                    setDraft((prev) => ({
                      ...prev,
                      micro_steps: [...prev.micro_steps, newStep.trim()].slice(0, MAX_MICRO_STEPS),
                    }));
                    setNewStep('');
                  }}
                  className="p-1.5 rounded-lg bg-[#7C9A82]/20 text-[var(--nori-sage-ink)] hover:bg-[#7C9A82]/30 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {draft.caffeine_event && (
            <label className="flex items-center gap-2 text-xs text-[var(--nori-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={includeCaffeine}
                onChange={(e) => setIncludeCaffeine(e.target.checked)}
                className="rounded accent-[#7C9A82]"
              />
              Log {getDrinkLabel(draft.caffeine_event.drink_type)} (~{draft.caffeine_event.mg}mg)
            </label>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onApplyPatch(messageId, buildFinalPatch(), true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7C9A82] hover:bg-[#6A8870] text-white text-xs font-semibold transition shadow-xs cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          Start Session
        </button>
        <button
          type="button"
          onClick={() => onApplyPatch(messageId, buildFinalPatch(), false)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl nori-glass-control hover:border-[#7C9A82] text-xs font-medium transition cursor-pointer"
        >
          {applied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#7C9A82]" />
              Applied
            </>
          ) : (
            'Apply to Workspace'
          )}
        </button>
      </div>
    </div>
  );
}

export function SessionBuilderChat({
  messages,
  isLoading,
  onSendMessage,
  onApplyPatch,
}: SessionBuilderChatProps) {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  return (
    <section className="nori-glass-card rounded-2xl flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--nori-border)] flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="nori-hover-wiggle w-7 h-7 rounded-xl bg-[#7C9A82]/20 text-[var(--nori-sage-ink)] flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--nori-ink)]">Nori AI Session Builder</h2>
            <p className="text-[11px] text-[var(--nori-muted)]">
              Chat naturally or brain-dump your time, energy &amp; drinks
            </p>
          </div>
        </div>
      </div>

      {/* Quick Starter Chips */}
      <div className="px-3.5 pt-2.5 pb-1 flex flex-wrap gap-1.5">
        {EXAMPLE_PROMPTS.map((sample, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setInput(sample)}
            className="nori-btn-spring text-left text-[11px] px-2.5 py-1 rounded-xl nori-glass-inset hover:border-[#7C9A82]/60 text-[var(--nori-muted)] cursor-pointer line-clamp-1 max-w-full"
            title={sample}
          >
            {idx === 0 ? 'Exhausted + lab report + chai + 11:30 PM' : idx === 1 ? 'Steady 25m notes + matcha' : 'Locked in 45m coding'}
          </button>
        ))}
      </div>

      {/* Chat Messages */}
      <div
        ref={scrollRef}
        className="nori-scroll px-3.5 py-2.5 space-y-2.5 max-h-[300px] min-h-[185px] overflow-y-auto"
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`nori-animate-pop flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[#7C9A82] text-white rounded-br-md'
                  : 'nori-glass-inset rounded-bl-md'
              }`}
            >
              <p className="whitespace-pre-wrap break-words">{msg.text}</p>

              {msg.role === 'nori' && msg.source && (
                <span
                  className="inline-block mt-1 text-[10px] font-medium text-[var(--nori-muted)]"
                  title={
                    msg.source === 'fallback'
                      ? 'Using built-in local chatbot. Configure a server-side AI key in .env to enable live LLM responses.'
                      : undefined
                  }
                >
                  {msg.source === 'fallback'
                    ? 'Nori Local Chatbot'
                    : `Nori AI (${msg.source})`}
                </span>
              )}

              {msg.role === 'nori' && msg.patch && (
                <SessionPatchPreview
                  messageId={msg.id}
                  patch={msg.patch}
                  applied={msg.applied}
                  onApplyPatch={onApplyPatch}
                />
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-start nori-animate-pop">
            <div className="rounded-2xl rounded-bl-md px-4 py-2.5 nori-glass-inset text-xs text-[var(--nori-muted)] inline-flex items-center gap-2">
              <span>Nori is thinking</span>
              <span className="inline-flex items-center gap-1" aria-hidden="true">
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C9A82] nori-typing-dot" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C9A82] nori-typing-dot" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-[#E08E79] nori-typing-dot" style={{ animationDelay: '300ms' }} />
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="p-3 border-t border-[var(--nori-border)] nori-glass-inset flex flex-col gap-1"
      >
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            maxLength={MAX_CHAT_MESSAGE_CHARS}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSubmit(e);
              }
            }}
            placeholder="Say hi, ask a question, or brain-dump your task, time & drinks..."
            className="flex-1 resize-none rounded-xl nori-glass-control px-3 py-1.5 text-xs sm:text-sm placeholder:opacity-55 focus:outline-none focus:ring-2 focus:ring-[#7C9A82]/40"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            aria-label="Send message to Nori"
            className="nori-btn-spring h-9 px-3.5 rounded-xl bg-[#7C9A82] hover:bg-[#6A8870] disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
        <div className="flex items-center justify-between text-[11px] text-[var(--nori-muted)] px-1">
          <span>Zero-guilt planning · Works offline too</span>
          <span>
            {input.length}/{MAX_CHAT_MESSAGE_CHARS}
          </span>
        </div>
      </form>
    </section>
  );
}
