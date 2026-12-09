import { useState } from 'react';
import { Inbox, Plus, ArrowUpRight, Trash2, Check } from 'lucide-react';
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
    <section className="bg-white rounded-2xl border border-[#7C9A82]/18 shadow-sm p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#7C9A82]/12 text-[#5E7D64] flex items-center justify-center">
            <Inbox className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#2A2E2B]">Parking Lot — Rabbit-Hole Catcher</h2>
            <p className="text-xs text-[#666E68]">
              Park random mid-sprint urges so you don&apos;t open 10 tabs
            </p>
          </div>
        </div>
        {items.length > 0 && (
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#7C9A82]/15 text-[#666E68]">
            {openCount} parked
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
          placeholder="e.g. look up flights, check that library, buy USB-C cable..."
          disabled={items.length >= MAX_PARKING_LOT_ITEMS}
          className="flex-1 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/20 text-xs sm:text-sm text-[#2A2E2B] placeholder:text-[#8E9690] focus:outline-none focus:ring-2 focus:ring-[#7C9A82]/35"
        />
        <button
          type="submit"
          disabled={!draft.trim() || items.length >= MAX_PARKING_LOT_ITEMS}
          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#7C9A82] hover:bg-[#6A8870] disabled:opacity-45 text-white text-xs font-semibold transition cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Park
        </button>
      </form>

      {/* Parked Items List */}
      {items.length > 0 ? (
        <ul className="space-y-1.5 max-h-52 overflow-y-auto nori-scroll pr-0.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/12"
            >
              <button
                type="button"
                onClick={() => onToggleDone(item.id)}
                className="flex items-center gap-2 min-w-0 text-left cursor-pointer flex-1"
              >
                <span
                  className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition ${
                    item.done
                      ? 'bg-[#7C9A82] border-[#7C9A82] text-white'
                      : 'bg-white border-[#7C9A82]/35'
                  }`}
                >
                  {item.done && <Check className="w-3 h-3" />}
                </span>
                <span
                  className={`text-xs truncate ${
                    item.done ? 'line-through text-[#8E9690]' : 'text-[#2A2E2B]'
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
                    title="Promote to active 3-minute micro-step"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-[#7C9A82]/25 hover:border-[#7C9A82] text-[11px] font-medium text-[#4E6B53] transition cursor-pointer"
                  >
                    <ArrowUpRight className="w-3 h-3" />
                    <span className="hidden sm:inline">Promote to Nudge</span>
                    <span className="sm:hidden">Nudge</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Delete parked item ${item.text}`}
                  onClick={() => onDeleteItem(item.id)}
                  className="p-1 rounded-lg text-[#8E9690] hover:text-[#E08E79] transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11px] text-[#666E68]">
          Nothing parked yet—drop side-thoughts here and come back to them guilt-free later.
        </p>
      )}
    </section>
  );
}
