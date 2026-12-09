import { useState } from 'react';
import { StickyNote, Plus, ArrowUpRight, Trash2, Check } from 'lucide-react';
import type { ParkingLotItem } from '../types/nori.ts';
import { MAX_PARKING_LOT_CHARS, MAX_PARKING_LOT_ITEMS } from '../lib/detox.ts';

interface ParkingLotCardProps {
  items: ParkingLotItem[];
  onAddItem: (text: string) => void;
  onToggleDone: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onPromoteToNudge: (id: string) => void;
}

export function ParkingLotCard({
  items,
  onAddItem,
  onToggleDone,
  onDeleteItem,
  onPromoteToNudge,
}: ParkingLotCardProps) {
  const [draft, setDraft] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onAddItem(trimmed);
    setDraft('');
  };

  const openCount = items.filter((i) => !i.done).length;

  return (
    <section className="nori-glass-card rounded-2xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="nori-hover-wiggle w-7 h-7 rounded-xl bg-[#E08E79]/18 text-[var(--nori-peach-ink)] flex items-center justify-center">
            <StickyNote className="w-3.5 h-3.5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--nori-ink)]">Important Stuff &amp; Notes</h2>
            <p className="text-[11px] text-[var(--nori-muted)]">
              Save important reminders or quick notes you don&apos;t want to forget
            </p>
          </div>
        </div>
        {items.length > 0 && (
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full nori-glass-inset text-[var(--nori-muted)]">
            {openCount} pinned
          </span>
        )}
      </div>

      {/* Fast 1-line Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          maxLength={MAX_PARKING_LOT_CHARS}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="e.g. Exam Friday 9am, email advisor, bring lab ID..."
          disabled={items.length >= MAX_PARKING_LOT_ITEMS}
          className="flex-1 px-3 py-2 rounded-xl nori-glass-control text-xs sm:text-sm placeholder:opacity-55 focus:outline-none focus:ring-2 focus:ring-[#7C9A82]/35"
        />
        <button
          type="submit"
          disabled={!draft.trim() || items.length >= MAX_PARKING_LOT_ITEMS}
          className="nori-btn-spring inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#7C9A82] hover:bg-[#6A8870] disabled:opacity-45 text-white text-xs font-semibold cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Save
        </button>
      </form>

      {/* Saved Important Notes List */}
      {items.length > 0 ? (
        <ul className="space-y-1.5 max-h-56 overflow-y-auto nori-scroll pr-0.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="nori-animate-pop flex items-center justify-between gap-2 px-3 py-2 rounded-xl nori-glass-inset"
            >
              <button
                type="button"
                onClick={() => onToggleDone(item.id)}
                className="flex items-start gap-2 min-w-0 text-left cursor-pointer flex-1"
              >
                <span
                  className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition ${
                    item.done
                      ? 'bg-[#7C9A82] border-[#7C9A82] text-white'
                      : 'nori-glass-control'
                  }`}
                >
                  {item.done && <Check className="w-3 h-3" />}
                </span>
                <span
                  className={`text-xs break-words ${
                    item.done ? 'line-through opacity-55' : 'text-[var(--nori-ink)]'
                  }`}
                >
                  {item.text}
                </span>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                {!item.done && (
                  <button
                    type="button"
                    onClick={() => onPromoteToNudge(item.id)}
                    title="Turn into an active 3-minute micro-step"
                    className="nori-btn-spring inline-flex items-center gap-1 px-2 py-1 rounded-lg nori-glass-control hover:border-[#7C9A82] text-[11px] font-medium text-[var(--nori-sage-ink)] cursor-pointer"
                  >
                    <ArrowUpRight className="w-3 h-3" />
                    <span className="hidden sm:inline">To Step</span>
                    <span className="sm:hidden">Step</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Delete note ${item.text}`}
                  onClick={() => onDeleteItem(item.id)}
                  className="p-1 rounded-lg opacity-65 hover:text-[#E08E79] hover:opacity-100 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11px] text-[var(--nori-muted)]">
          Nothing saved yet—jot down important reminders, deadlines, or quick notes so you won&apos;t forget.
        </p>
      )}
    </section>
  );
}
