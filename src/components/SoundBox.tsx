import { useState } from 'react';
import {
  Volume2,
  VolumeX,
  CloudRain,
  Waves,
  Flame,
  Music2,
  Brain,
  Coffee,
  Sparkles,
  Bell,
  BellOff,
} from 'lucide-react';
import { AMBIENT_SOUND_OPTIONS } from '../lib/ambientAudio.ts';
import { DOPAMINE_SOUND_OPTIONS, playDopamineSound } from '../lib/chimeAudio.ts';
import type { AmbientSoundType, DopamineSoundType } from '../types/nori.ts';

interface SoundBoxProps {
  ambientSound: AmbientSoundType;
  ambientVolume: number;
  chimeEnabled: boolean;
  dopamineCuesEnabled: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  onChangeSound: (sound: AmbientSoundType) => void;
  onChangeVolume: (vol: number) => void;
  onToggleChime: () => void;
  onToggleDopamineCues: () => void;
  onEnableBrowserAlerts: () => void;
}

function AmbientIcon({ id }: { id: AmbientSoundType }) {
  if (id === 'off') return <VolumeX className="w-3.5 h-3.5" />;
  if (id === 'rain') return <CloudRain className="w-3.5 h-3.5" />;
  if (id === 'brown') return <Waves className="w-3.5 h-3.5" />;
  if (id === 'fireplace') return <Flame className="w-3.5 h-3.5" />;
  if (id === 'lofi_pad') return <Music2 className="w-3.5 h-3.5" />;
  if (id === 'alpha_focus') return <Brain className="w-3.5 h-3.5" />;
  return <Coffee className="w-3.5 h-3.5" />;
}

export function SoundBox({
  ambientSound,
  ambientVolume,
  chimeEnabled,
  dopamineCuesEnabled,
  notificationPermission,
  onChangeSound,
  onChangeVolume,
  onToggleChime,
  onToggleDopamineCues,
  onEnableBrowserAlerts,
}: SoundBoxProps) {
  const [tab, setTab] = useState<'study' | 'dopamine'>('study');
  const [lastTriggered, setLastTriggered] = useState<DopamineSoundType | null>(null);

  const activeAmbient = AMBIENT_SOUND_OPTIONS.find((s) => s.id === ambientSound);

  const handlePlayDopamine = (id: DopamineSoundType) => {
    playDopamineSound(id, ambientVolume || 0.35);
    setLastTriggered(id);
    setTimeout(() => {
      setLastTriggered((curr) => (curr === id ? null : curr));
    }, 650);
  };

  return (
    <div className="rounded-xl nori-glass-inset p-3 space-y-2.5">
      {/* Sound Box Header + Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Volume2 className="w-3.5 h-3.5 text-[#7C9A82]" />
          <span className="text-xs font-bold text-[var(--nori-ink)]">Nori Sound Box</span>
          {ambientSound !== 'off' && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#7C9A82]/20 text-[var(--nori-sage-ink)] font-medium">
              {activeAmbient?.label}
            </span>
          )}
        </div>

        <div className="inline-flex rounded-lg nori-glass-control p-0.5">
          <button
            type="button"
            onClick={() => setTab('study')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
              tab === 'study'
                ? 'bg-[#7C9A82] text-white'
                : 'text-[var(--nori-muted)] hover:text-[var(--nori-ink)]'
            }`}
          >
            Calming Study
          </button>
          <button
            type="button"
            onClick={() => setTab('dopamine')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
              tab === 'dopamine'
                ? 'bg-[#E08E79] text-white'
                : 'text-[var(--nori-muted)] hover:text-[var(--nori-ink)]'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            Dopamine Sparks
          </button>
        </div>
      </div>

      {/* Tab 1: Calming Study Loops */}
      {tab === 'study' ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {AMBIENT_SOUND_OPTIONS.map((opt) => {
              const active = ambientSound === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.description}
                  onClick={() => onChangeSound(opt.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-medium transition cursor-pointer border ${
                    active
                      ? 'bg-[#7C9A82] border-[#7C9A82] text-white shadow-2xs'
                      : 'nori-glass-control text-[var(--nori-muted)] hover:border-[#7C9A82]/60'
                  }`}
                >
                  <AmbientIcon id={opt.id} />
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 pt-0.5">
            <span className="text-[11px] text-[var(--nori-muted)] shrink-0">
              {ambientSound === 'off' ? 'Master Vol' : activeAmbient?.description}
            </span>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={ambientVolume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              className="flex-1 accent-[#7C9A82] cursor-pointer"
              aria-label="Sound Box volume"
            />
            <span className="text-[11px] font-semibold text-[var(--nori-ink)] w-8 text-right tabular-nums">
              {Math.round(ambientVolume * 100)}%
            </span>
          </div>
        </div>
      ) : (
        /* Tab 2: Dopamine Release Soundboard */
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            {DOPAMINE_SOUND_OPTIONS.map((fx) => {
              const pulsing = lastTriggered === fx.id;
              return (
                <button
                  key={fx.id}
                  type="button"
                  onClick={() => handlePlayDopamine(fx.id)}
                  title={fx.hint}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-left transition cursor-pointer ${
                    pulsing
                      ? 'bg-[#E08E79]/25 border-[#E08E79] text-[var(--nori-peach-ink)] scale-[0.99]'
                      : 'nori-glass-control hover:border-[#E08E79]/60'
                  }`}
                >
                  <span className="text-[11px] font-semibold truncate">{fx.label}</span>
                  <Sparkles
                    className={`w-3 h-3 shrink-0 ${
                      pulsing ? 'text-[#E08E79]' : 'text-[#E08E79]'
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <p className="text-[10px] text-[var(--nori-muted)]">
            Tap any sound for an instant zero-guilt micro-reward lift (100% Web Audio synthesized).
          </p>
        </div>
      )}

      {/* Chime & Alert Toggles Footer */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[var(--nori-border)]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleChime}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
              chimeEnabled
                ? 'bg-[#7C9A82]/20 border-[#7C9A82]/35 text-[var(--nori-sage-ink)]'
                : 'nori-glass-control text-[var(--nori-muted)]'
            }`}
          >
            {chimeEnabled ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
            <span>{chimeEnabled ? 'Sprint chime on' : 'Sprint chime off'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDopamineCues}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
              dopamineCuesEnabled
                ? 'bg-[#E08E79]/20 border-[#E08E79]/40 text-[var(--nori-peach-ink)]'
                : 'nori-glass-control text-[var(--nori-muted)]'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>{dopamineCuesEnabled ? 'Step win spark on' : 'Step win spark off'}</span>
          </button>
        </div>

        {notificationPermission === 'default' && (
          <button
            type="button"
            onClick={onEnableBrowserAlerts}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium nori-glass-control hover:border-[#7C9A82] transition cursor-pointer"
          >
            <Bell className="w-3 h-3 text-[#E08E79]" />
            Browser alerts
          </button>
        )}
        {notificationPermission === 'granted' && (
          <span className="text-[10px] font-medium text-[var(--nori-sage-ink)]">Alerts enabled</span>
        )}
        {notificationPermission === 'denied' && (
          <span className="text-[10px] text-[var(--nori-muted)]">Alerts blocked</span>
        )}
      </div>
    </div>
  );
}
