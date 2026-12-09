import { useMemo, useState } from 'react';
import {
  Coffee,
  Moon,
  ShieldCheck,
  Trash2,
  Clock,
  Check,
  RotateCcw,
  Plus,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  CaffeineDrinkType,
  CaffeineLogEntry,
  WindDownChecklistItem,
} from '../types/nori.ts';
import {
  DRINK_PRESETS,
  SAFE_BEDTIME_CAFFEINE_MG,
  assessWindDown,
  buildCaffeineCurve,
  formatTimeShort,
} from '../lib/caffeine.ts';
import { MAX_CAFFEINE_MG, MAX_MINUTES_AGO, clampNumber, sanitizePlainText } from '../lib/validation.ts';

interface SipSleepGaugeProps {
  caffeineLogs: CaffeineLogEntry[];
  targetBedtime: string;
  windDownChecklist: WindDownChecklistItem[];
  onAddCaffeine: (drinkType: CaffeineDrinkType, label: string, mg: number, minutesAgo: number) => void;
  onRemoveCaffeine: (id: string) => void;
  onClearCaffeine: () => void;
  onChangeBedtime: (hhmm: string) => void;
  onToggleWindDownItem: (id: string) => void;
  onAddWindDownItem: (label: string) => void;
  onResetWindDownChecklist: () => void;
}

const TIME_AGO_OPTIONS = [
  { label: 'Now', minutes: 0 },
  { label: '30m', minutes: 30 },
  { label: '1h', minutes: 60 },
  { label: '2h', minutes: 120 },
  { label: '4h', minutes: 240 },
];

const BEDTIME_PRESETS = ['22:30', '23:00', '23:30', '00:30'];

export function SipSleepGauge({
  caffeineLogs,
  targetBedtime,
  windDownChecklist,
  onAddCaffeine,
  onRemoveCaffeine,
  onClearCaffeine,
  onChangeBedtime,
  onToggleWindDownItem,
  onAddWindDownItem,
  onResetWindDownChecklist,
}: SipSleepGaugeProps) {
  const [minutesAgo, setMinutesAgo] = useState(0);
  const [showCustomDrink, setShowCustomDrink] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMg, setCustomMg] = useState('50');
  const [showChecklist, setShowChecklist] = useState(false);
  const [newChecklistLabel, setNewChecklistLabel] = useState('');

  const nowMs = Date.now();

  const assessment = useMemo(
    () => assessWindDown(caffeineLogs, targetBedtime, nowMs),
    [caffeineLogs, targetBedtime, nowMs],
  );

  const curvePoints = useMemo(
    () => buildCaffeineCurve(caffeineLogs, nowMs, assessment.bedtimeMs),
    [caffeineLogs, nowMs, assessment.bedtimeMs],
  );

  // Compact SVG chart dimensions
  const width = 420;
  const height = 114;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 22;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxMg = Math.max(
    100,
    SAFE_BEDTIME_CAFFEINE_MG * 2,
    ...curvePoints.map((p) => p.mg * 1.15),
  );
  const minTime = curvePoints[0]?.timeMs ?? nowMs;
  const maxTime = curvePoints[curvePoints.length - 1]?.timeMs ?? nowMs + 8 * 3600000;
  const timeSpan = Math.max(1, maxTime - minTime);

  const toX = (t: number) => padLeft + ((t - minTime) / timeSpan) * plotW;
  const toY = (mg: number) => padTop + plotH - (Math.min(maxMg, Math.max(0, mg)) / maxMg) * plotH;

  const linePath = curvePoints
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(pt.timeMs).toFixed(1)} ${toY(pt.mg).toFixed(1)}`)
    .join(' ');

  const areaPath =
    curvePoints.length > 0
      ? `${linePath} L ${toX(curvePoints[curvePoints.length - 1].timeMs).toFixed(1)} ${(
          padTop + plotH
        ).toFixed(1)} L ${toX(curvePoints[0].timeMs).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const thresholdY = toY(SAFE_BEDTIME_CAFFEINE_MG);
  const bedtimeX = toX(assessment.bedtimeMs);
  const bedtimeY = toY(assessment.bedtimeMg);

  const toneStyle =
    assessment.tone === 'winddown'
      ? 'bg-[#E08E79]/15 border-[#E08E79]/35 text-[#8E3F2B]'
      : assessment.tone === 'caution'
        ? 'bg-[#E08E79]/10 border-[#E08E79]/25 text-[#7A4436]'
        : 'bg-[#7C9A82]/12 border-[#7C9A82]/25 text-[#425E47]';

  const handleAddCustomDrink = (e: React.FormEvent) => {
    e.preventDefault();
    const label = sanitizePlainText(customName, 32) || 'Custom drink';
    const mg = clampNumber(Number(customMg), 0, MAX_CAFFEINE_MG, 50);
    const ago = clampNumber(minutesAgo, 0, MAX_MINUTES_AGO, 0);
    const inferredType: CaffeineDrinkType = /\bchai\b/i.test(label)
      ? 'chai'
      : /\bmatcha\b/i.test(label)
        ? 'matcha'
        : /\bespresso\b/i.test(label)
          ? 'espresso'
          : /\bcoffee|latte|brew\b/i.test(label)
            ? 'coffee'
            : /\btea\b/i.test(label)
              ? 'tea'
              : 'custom';
    onAddCaffeine(inferredType, label, mg, ago);
    setCustomName('');
    setShowCustomDrink(false);
  };

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizePlainText(newChecklistLabel, 80);
    if (!clean) return;
    onAddWindDownItem(clean);
    setNewChecklistLabel('');
  };

  const doneWindDownCount = windDownChecklist.filter((i) => i.done).length;

  return (
    <section className="bg-white rounded-2xl border border-[#7C9A82]/18 shadow-sm p-4 space-y-3">
      {/* Header + Clearly Editable Bedtime Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-2">
            <Coffee className="w-4 h-4 text-[#E08E79]" />
            <h2 className="text-sm font-bold text-[#2A2E2B]">Sip &amp; Sleep Wind-Down</h2>
          </div>
          <p className="text-[11px] text-[#666E68]">
            5h half-life curve · click presets or add custom mg
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/30 focus-within:ring-2 focus-within:ring-[#7C9A82]/40 text-xs font-semibold text-[#2A2E2B]">
            <Moon className="w-3.5 h-3.5 text-[#7C9A82]" />
            <span className="text-[11px] text-[#666E68]">Bed</span>
            <input
              type="time"
              aria-label="Target bedtime"
              value={targetBedtime}
              onChange={(e) => {
                if (e.target.value) onChangeBedtime(e.target.value);
              }}
              className="bg-white rounded-lg border border-[#7C9A82]/25 px-1.5 py-0.5 text-xs font-bold text-[#2A2E2B] focus:outline-none cursor-pointer"
            />
          </label>
          <div className="hidden sm:flex items-center gap-1">
            {BEDTIME_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChangeBedtime(preset)}
                className={`px-1.5 py-1 rounded-lg text-[10px] font-medium transition cursor-pointer ${
                  targetBedtime === preset
                    ? 'bg-[#7C9A82] text-white'
                    : 'bg-[#FAF8F5] text-[#666E68] hover:text-[#2A2E2B]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Drink Buttons + Time Ago (Presets + Custom Mins) */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <Clock className="w-3 h-3 text-[#666E68]" />
            {TIME_AGO_OPTIONS.map((opt) => (
              <button
                key={opt.minutes}
                type="button"
                onClick={() => setMinutesAgo(opt.minutes)}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                  minutesAgo === opt.minutes
                    ? 'bg-[#7C9A82] text-white'
                    : 'bg-[#FAF8F5] text-[#666E68] hover:text-[#2A2E2B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <label className="inline-flex items-center gap-1 text-[11px] text-[#666E68] ml-1">
              <input
                type="number"
                min={0}
                max={MAX_MINUTES_AGO}
                value={minutesAgo}
                onChange={(e) =>
                  setMinutesAgo(clampNumber(Number(e.target.value), 0, MAX_MINUTES_AGO, 0))
                }
                aria-label="Minutes ago"
                className="w-12 px-1.5 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#7C9A82]/25 text-[11px] font-semibold text-[#2A2E2B] text-center focus:outline-none focus:ring-1 focus:ring-[#7C9A82]"
              />
              <span>m ago</span>
            </label>
          </div>

          <button
            type="button"
            onClick={() => setShowCustomDrink((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${
              showCustomDrink
                ? 'bg-[#7C9A82] border-[#7C9A82] text-white'
                : 'bg-[#FAF8F5] border-[#7C9A82]/25 text-[#4E6B53] hover:border-[#7C9A82]'
            }`}
          >
            <Plus className="w-3 h-3" />
            Custom mg
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DRINK_PRESETS.map((drink) => (
            <button
              key={drink.type}
              type="button"
              onClick={() => onAddCaffeine(drink.type, drink.label, drink.mg, minutesAgo)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#7C9A82]/12 border border-[#7C9A82]/20 text-xs font-semibold text-[#2A2E2B] transition cursor-pointer"
            >
              <span>{drink.emoji}</span>
              <span>{drink.label}</span>
              <span className="text-[11px] font-normal text-[#666E68]">{drink.mg}mg</span>
            </button>
          ))}
        </div>

        {/* Manual Custom Drink + mg Form */}
        {showCustomDrink && (
          <form
            onSubmit={handleAddCustomDrink}
            className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/25"
          >
            <input
              type="text"
              value={customName}
              maxLength={32}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Drink (e.g. Tea, Chai, Cold Brew)"
              className="flex-1 min-w-[130px] px-2.5 py-1.5 rounded-lg bg-white border border-[#7C9A82]/25 text-xs text-[#2A2E2B] focus:outline-none focus:ring-2 focus:ring-[#7C9A82]/35"
            />
            <label className="inline-flex items-center gap-1 text-xs text-[#666E68]">
              <input
                type="number"
                min={0}
                max={MAX_CAFFEINE_MG}
                value={customMg}
                onChange={(e) => setCustomMg(e.target.value)}
                aria-label="Caffeine milligrams"
                className="w-16 px-2 py-1.5 rounded-lg bg-white border border-[#7C9A82]/25 text-xs font-semibold text-[#2A2E2B] focus:outline-none focus:ring-2 focus:ring-[#7C9A82]/35"
              />
              <span>mg</span>
            </label>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#7C9A82] hover:bg-[#6A8870] text-white text-xs font-semibold transition cursor-pointer"
            >
              Add
            </button>
          </form>
        )}
      </div>

      {/* Compact Key Metrics Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="min-w-0 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/15 px-2.5 py-2">
          <div className="text-[10px] text-[#666E68]">Active now</div>
          <div className="text-base font-bold text-[#2A2E2B] tabular-nums">
            {assessment.currentMg}
            <span className="text-[11px] font-medium text-[#666E68] ml-0.5">mg</span>
          </div>
        </div>
        <div className="min-w-0 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/15 px-2.5 py-2">
          <div className="text-[10px] text-[#666E68] truncate">At {targetBedtime}</div>
          <div className="text-base font-bold text-[#2A2E2B] tabular-nums">
            {assessment.bedtimeMg}
            <span className="text-[11px] font-medium text-[#666E68] ml-0.5">mg</span>
          </div>
        </div>
        <div className="min-w-0 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/15 px-2.5 py-2">
          <div className="text-[10px] text-[#666E68] truncate">Last Safe Cup</div>
          <div className="text-sm font-bold text-[#4E6B53] truncate">
            {assessment.lastSafeCupLabel}
          </div>
        </div>
      </div>

      {/* Guidance Pill */}
      <div className={`rounded-xl border px-3 py-2 flex items-start gap-2 text-[11px] ${toneStyle}`}>
        <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <p>{assessment.guidance}</p>
      </div>

      {/* Compact React JSX SVG Decay Curve */}
      <div className="rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/15 p-2.5">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Active caffeine decay curve until bedtime"
        >
          <line
            x1={padLeft}
            y1={thresholdY}
            x2={width - padRight}
            y2={thresholdY}
            stroke="#E08E79"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
          <text
            x={padLeft + 4}
            y={thresholdY - 4}
            fill="#A9533E"
            fontSize="9"
            fontWeight="600"
          >
            {SAFE_BEDTIME_CAFFEINE_MG}mg wind-down line
          </text>

          <line
            x1={bedtimeX}
            y1={padTop}
            x2={bedtimeX}
            y2={padTop + plotH}
            stroke="#7C9A82"
            strokeDasharray="3 3"
            strokeWidth="1.2"
          />
          <text
            x={Math.min(width - 54, bedtimeX + 4)}
            y={padTop + 10}
            fill="#4E6B53"
            fontSize="9"
            fontWeight="600"
          >
            Bed {targetBedtime}
          </text>

          <line
            x1={padLeft}
            y1={padTop + plotH}
            x2={width - padRight}
            y2={padTop + plotH}
            stroke="#C7D1C9"
            strokeWidth="1"
          />

          {areaPath && <path d={areaPath} fill="#7C9A82" fillOpacity="0.16" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#7C9A82"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          <circle
            cx={bedtimeX}
            cy={bedtimeY}
            r="3.5"
            fill="#E08E79"
            stroke="#FAF8F5"
            strokeWidth="1.5"
          />

          <text x="2" y={padTop + 6} fill="#666E68" fontSize="9">
            {Math.round(maxMg)}mg
          </text>
          <text x="8" y={padTop + plotH} fill="#666E68" fontSize="9">
            0mg
          </text>

          <text x={padLeft} y={height - 4} fill="#666E68" fontSize="9">
            Now
          </text>
          <text x={width - padRight - 42} y={height - 4} fill="#666E68" fontSize="9">
            {curvePoints[curvePoints.length - 1]?.label ?? ''}
          </text>
        </svg>
      </div>

      {/* Logged Sips */}
      {caffeineLogs.length > 0 && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[#666E68]">Today&apos;s sips</span>
            <button
              type="button"
              onClick={onClearCaffeine}
              className="font-medium text-[#666E68] hover:text-[#E08E79] cursor-pointer"
            >
              Clear all
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {caffeineLogs.map((entry) => (
              <span
                key={entry.id}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#7C9A82]/15 text-[11px] text-[#2A2E2B]"
              >
                <span className="font-medium">{entry.label}</span>
                <span className="text-[#666E68]">
                  {entry.mg}mg · {formatTimeShort(entry.consumedAt)}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${entry.label}`}
                  onClick={() => onRemoveCaffeine(entry.id)}
                  className="text-[#8E9690] hover:text-[#E08E79] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible & Customizable Evening Wind-Down Checklist */}
      <div className="rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/15">
        <button
          type="button"
          onClick={() => setShowChecklist((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-[#2A2E2B] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Moon className="w-3.5 h-3.5 text-[#7C9A82]" />
            <span>
              Evening Wind-Down ({doneWindDownCount}/{windDownChecklist.length})
            </span>
          </span>
          {showChecklist ? (
            <ChevronUp className="w-3.5 h-3.5 text-[#666E68]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[#666E68]" />
          )}
        </button>

        {showChecklist && (
          <div className="px-3 pb-3 space-y-2 border-t border-[#7C9A82]/12 pt-2">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onResetWindDownChecklist}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#666E68] hover:text-[#2A2E2B] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            <div className="space-y-1">
              {windDownChecklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onToggleWindDownItem(item.id)}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-[#7C9A82]/12 hover:border-[#7C9A82]/35 text-left transition cursor-pointer"
                >
                  <span
                    className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition ${
                      item.done
                        ? 'bg-[#7C9A82] border-[#7C9A82] text-white'
                        : 'bg-[#FAF8F5] border-[#7C9A82]/35'
                    }`}
                  >
                    {item.done && <Check className="w-3 h-3" />}
                  </span>
                  <span
                    className={`text-xs ${
                      item.done ? 'line-through text-[#8E9690]' : 'text-[#2A2E2B]'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              ))}
            </div>

            {windDownChecklist.length < 6 && (
              <form onSubmit={handleAddChecklist} className="flex items-center gap-1.5 pt-0.5">
                <input
                  type="text"
                  value={newChecklistLabel}
                  maxLength={80}
                  onChange={(e) => setNewChecklistLabel(e.target.value)}
                  placeholder="Add custom wind-down step..."
                  className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-[#7C9A82]/20 text-xs text-[#2A2E2B] focus:outline-none focus:ring-1 focus:ring-[#7C9A82]"
                />
                <button
                  type="submit"
                  disabled={!newChecklistLabel.trim()}
                  className="px-2.5 py-1 rounded-lg bg-[#7C9A82] disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
                >
                  Add
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
