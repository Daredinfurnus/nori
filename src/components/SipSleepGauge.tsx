import { useMemo, useState } from 'react';
import { Coffee, Moon, ShieldCheck, Trash2, Clock, Check, RotateCcw } from 'lucide-react';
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

interface SipSleepGaugeProps {
  caffeineLogs: CaffeineLogEntry[];
  targetBedtime: string;
  windDownChecklist: WindDownChecklistItem[];
  onAddCaffeine: (drinkType: CaffeineDrinkType, label: string, mg: number, minutesAgo: number) => void;
  onRemoveCaffeine: (id: string) => void;
  onClearCaffeine: () => void;
  onChangeBedtime: (hhmm: string) => void;
  onToggleWindDownItem: (id: string) => void;
  onResetWindDownChecklist: () => void;
}

const TIME_AGO_OPTIONS = [
  { label: 'Just now', minutes: 0 },
  { label: '30m ago', minutes: 30 },
  { label: '1h ago', minutes: 60 },
  { label: '2h ago', minutes: 120 },
  { label: '4h ago', minutes: 240 },
];

export function SipSleepGauge({
  caffeineLogs,
  targetBedtime,
  windDownChecklist,
  onAddCaffeine,
  onRemoveCaffeine,
  onClearCaffeine,
  onChangeBedtime,
  onToggleWindDownItem,
  onResetWindDownChecklist,
}: SipSleepGaugeProps) {
  const [minutesAgo, setMinutesAgo] = useState(0);
  const nowMs = Date.now();

  const assessment = useMemo(
    () => assessWindDown(caffeineLogs, targetBedtime, nowMs),
    [caffeineLogs, targetBedtime, nowMs],
  );

  const curvePoints = useMemo(
    () => buildCaffeineCurve(caffeineLogs, nowMs, assessment.bedtimeMs),
    [caffeineLogs, nowMs, assessment.bedtimeMs],
  );

  // SVG chart dimensions
  const width = 420;
  const height = 150;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 26;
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

  return (
    <section className="bg-white rounded-2xl border border-[#7C9A82]/18 shadow-sm p-5 space-y-4">
      {/* Header + Bedtime Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Coffee className="w-4 h-4 text-[#E08E79]" />
            <h2 className="text-sm font-bold text-[#2A2E2B]">Sip &amp; Sleep Wind-Down Gauge</h2>
          </div>
          <p className="text-xs text-[#666E68]">
            5-hour caffeine half-life curve &amp; gentle bedtime cutoff
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/20 text-xs font-semibold text-[#2A2E2B]">
          <Moon className="w-3.5 h-3.5 text-[#7C9A82]" />
          <span>Bedtime</span>
          <input
            type="time"
            value={targetBedtime}
            onChange={(e) => {
              if (e.target.value) onChangeBedtime(e.target.value);
            }}
            className="bg-transparent text-xs font-bold text-[#2A2E2B] focus:outline-none cursor-pointer"
          />
        </label>
      </div>

      {/* Quick Drink Buttons + Time Ago */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#666E68]">
            Quick Log Drink
          </span>
          <div className="flex flex-wrap items-center gap-1">
            <Clock className="w-3 h-3 text-[#666E68] mr-0.5" />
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
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {DRINK_PRESETS.map((drink) => (
            <button
              key={drink.type}
              type="button"
              onClick={() => onAddCaffeine(drink.type, drink.label, drink.mg, minutesAgo)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#7C9A82]/12 border border-[#7C9A82]/20 text-xs font-semibold text-[#2A2E2B] transition cursor-pointer"
            >
              <span>{drink.emoji}</span>
              <span>{drink.label}</span>
              <span className="text-[11px] font-normal text-[#666E68]">~{drink.mg}mg</span>
            </button>
          ))}
        </div>
      </div>

      {/* Key Metrics Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="min-w-0 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/15 p-3">
          <div className="text-[11px] text-[#666E68]">Active now</div>
          <div className="text-lg font-bold text-[#2A2E2B] tabular-nums">
            {assessment.currentMg}
            <span className="text-xs font-medium text-[#666E68] ml-0.5">mg</span>
          </div>
        </div>
        <div className="min-w-0 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/15 p-3">
          <div className="text-[11px] text-[#666E68] truncate">At {targetBedtime}</div>
          <div className="text-lg font-bold text-[#2A2E2B] tabular-nums">
            {assessment.bedtimeMg}
            <span className="text-xs font-medium text-[#666E68] ml-0.5">mg</span>
          </div>
        </div>
        <div className="min-w-0 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/15 p-3">
          <div className="text-[11px] text-[#666E68] truncate">Last Safe Cup</div>
          <div className="text-sm sm:text-base font-bold text-[#4E6B53] truncate">
            {assessment.lastSafeCupLabel}
          </div>
        </div>
      </div>

      {/* Guidance Pill */}
      <div className={`rounded-xl border px-3.5 py-2.5 flex items-start gap-2 text-xs ${toneStyle}`}>
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
        <p>{assessment.guidance}</p>
      </div>

      {/* React JSX SVG Decay Curve */}
      <div className="rounded-2xl bg-[#FAF8F5] border border-[#7C9A82]/15 p-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Active caffeine decay curve until bedtime"
        >
          {/* Gentle threshold line */}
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

          {/* Bedtime vertical marker */}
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

          {/* Baseline axis */}
          <line
            x1={padLeft}
            y1={padTop + plotH}
            x2={width - padRight}
            y2={padTop + plotH}
            stroke="#C7D1C9"
            strokeWidth="1"
          />

          {/* Area & Decay Line */}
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

          {/* Bedtime dot */}
          <circle
            cx={bedtimeX}
            cy={bedtimeY}
            r="4"
            fill="#E08E79"
            stroke="#FAF8F5"
            strokeWidth="1.5"
          />

          {/* Y axis labels */}
          <text x="2" y={padTop + 6} fill="#666E68" fontSize="9">
            {Math.round(maxMg)}mg
          </text>
          <text x="8" y={padTop + plotH} fill="#666E68" fontSize="9">
            0mg
          </text>

          {/* X axis labels */}
          <text x={padLeft} y={height - 6} fill="#666E68" fontSize="9">
            Now
          </text>
          <text x={width - padRight - 42} y={height - 6} fill="#666E68" fontSize="9">
            {curvePoints[curvePoints.length - 1]?.label ?? ''}
          </text>
        </svg>
      </div>

      {/* Logged Sips */}
      {caffeineLogs.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#666E68]">Today&apos;s sips</span>
            <button
              type="button"
              onClick={onClearCaffeine}
              className="text-[11px] font-medium text-[#666E68] hover:text-[#E08E79] cursor-pointer"
            >
              Clear all
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {caffeineLogs.map((entry) => (
              <span
                key={entry.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FAF8F5] border border-[#7C9A82]/15 text-xs text-[#2A2E2B]"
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

      {/* Last 30-Min Evening Wind-Down Mini-Checklist */}
      <div className="rounded-2xl bg-[#FAF8F5] border border-[#7C9A82]/15 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Moon className="w-3.5 h-3.5 text-[#7C9A82]" />
            <span className="text-xs font-bold text-[#2A2E2B]">Last 30-Min Wind-Down</span>
          </div>
          <button
            type="button"
            onClick={onResetWindDownChecklist}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#666E68] hover:text-[#2A2E2B] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>

        <div className="space-y-1.5">
          {windDownChecklist.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onToggleWindDownItem(item.id)}
              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl bg-white border border-[#7C9A82]/12 hover:border-[#7C9A82]/35 text-left transition cursor-pointer"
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
      </div>
    </section>
  );
}
