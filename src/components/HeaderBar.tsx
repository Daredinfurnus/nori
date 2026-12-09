import { useEffect, useRef, useState } from 'react';
import {
  Flame,
  Leaf,
  Lock,
  Pencil,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  Heart,
  Share2,
  Check,
  X,
} from 'lucide-react';
import type { GuestProfile, MomentumStats } from '../types/nori.ts';
import { AVATAR_CHOICES } from '../lib/storage.ts';
import { MAX_NICKNAME_CHARS, sanitizePlainText } from '../lib/validation.ts';
import { copySummaryToClipboard } from '../lib/shareSummary.ts';

interface HeaderBarProps {
  profile: GuestProfile;
  momentum: MomentumStats;
  summaryText: string;
  onUpdateProfile: (next: Partial<GuestProfile>) => void;
  onResetWorkspace: () => void;
}

export function HeaderBar({
  profile,
  momentum,
  summaryText,
  onUpdateProfile,
  onResetWorkspace,
}: HeaderBarProps) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.nickname);
  const [draftAvatar, setDraftAvatar] = useState(profile.avatar);
  const [copied, setCopied] = useState(false);
  const [fallbackSummary, setFallbackSummary] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopySummary = async () => {
    const ok = await copySummaryToClipboard(summaryText);
    if (ok) {
      setFallbackSummary(null);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } else {
      setCopied(false);
      setFallbackSummary(summaryText);
    }
  };

  const handleSave = () => {
    const cleanName = sanitizePlainText(draftName, MAX_NICKNAME_CHARS) || 'Cozy Guest';
    onUpdateProfile({
      nickname: cleanName,
      avatar: draftAvatar,
    });
    setDraftName(cleanName);
    setEditing(false);
  };

  return (
    <header className="w-full border-b border-[#7C9A82]/15 bg-[#FAF8F5]/90 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
        {/* Brand + Profile Pill */}
        <div className="flex items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#7C9A82] text-[#FAF8F5] flex items-center justify-center shadow-sm shrink-0">
              <Leaf className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-[#2A2E2B]">Nori</h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#7C9A82]/12 text-[#4E6B53] shrink-0">
                  <Lock className="w-3 h-3" />
                  Local-first
                </span>
              </div>
              <p className="text-xs text-[#666E68] truncate">Cozy focus, energy &amp; wind-down companion</p>
            </div>
          </div>

          {/* Guest Profile Pill */}
          <div className="relative md:hidden">
            <button
              type="button"
              onClick={() => {
                setDraftName(profile.nickname);
                setDraftAvatar(profile.avatar);
                setEditing((v) => !v);
              }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white border border-[#7C9A82]/20 shadow-xs text-sm font-medium text-[#2A2E2B] hover:border-[#7C9A82]/50 transition"
            >
              <span>{profile.avatar}</span>
              <span className="max-w-[110px] truncate">{profile.nickname}</span>
              <Pencil className="w-3.5 h-3.5 text-[#666E68]" />
            </button>
          </div>
        </div>

        {/* Gentle Momentum Bar + Desktop Profile */}
        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 sm:gap-2.5">
          <div
            className="flex flex-wrap items-center gap-2 bg-white/85 border border-[#7C9A82]/15 rounded-2xl px-3 py-1.5 shadow-xs"
            aria-label="Gentle Momentum Bar"
          >
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#2A2E2B] pr-2 border-r border-[#7C9A82]/15">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#7C9A82]" />
              <span>{momentum.sprintsCompleted}</span>
              <span className="text-[#666E68] hidden sm:inline">sprints</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#2A2E2B] pr-2 border-r border-[#7C9A82]/15">
              <Sparkles className="w-3.5 h-3.5 text-[#E08E79]" />
              <span>{momentum.nudgesCrushed}</span>
              <span className="text-[#666E68] hidden sm:inline">nudges</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#2A2E2B] pr-2 border-r border-[#7C9A82]/15">
              <Flame className="w-3.5 h-3.5 text-[#E08E79]" />
              <span>{momentum.streakDays}d</span>
              <span className="text-[#666E68] hidden sm:inline">streak</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#2A2E2B] pr-2 border-r border-[#7C9A82]/15">
              <Heart className="w-3.5 h-3.5 text-[#E08E79]" />
              <span>{momentum.cheersSent}</span>
              <span className="text-[#666E68] hidden sm:inline">cheers</span>
            </div>
            <div
              className="flex items-center gap-1 text-xs font-medium text-[#2A2E2B]"
              title="Conscious resets: dopamine swaps & planned guilt-free breaks"
            >
              <span className="text-[#5E7D64] font-semibold">
                {momentum.swapsCompleted + momentum.plannedBreaksTaken}
              </span>
              <span className="text-[#666E68] hidden sm:inline">resets</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white border border-[#7C9A82]/25 hover:border-[#7C9A82] shadow-xs text-xs font-semibold text-[#2A2E2B] transition cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#7C9A82]" />
                <span className="text-[#4E6B53]">Copied!</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 text-[#7C9A82]" />
                <span>Copy Day Summary</span>
              </>
            )}
          </button>

          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => {
                setDraftName(profile.nickname);
                setDraftAvatar(profile.avatar);
                setEditing((v) => !v);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-white border border-[#7C9A82]/20 shadow-xs text-sm font-medium text-[#2A2E2B] hover:border-[#7C9A82]/50 transition cursor-pointer"
            >
              <span className="text-base leading-none">{profile.avatar}</span>
              <span className="max-w-[140px] truncate">{profile.nickname}</span>
              <Pencil className="w-3.5 h-3.5 text-[#666E68]" />
            </button>
          </div>
        </div>
      </div>

      {/* Clipboard Fallback Bar (if clipboard permission is blocked) */}
      {fallbackSummary !== null && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-2.5">
          <div className="bg-white rounded-2xl border border-[#7C9A82]/25 px-3.5 py-2.5 shadow-sm flex items-center gap-2">
            <span className="text-xs font-medium text-[#666E68] shrink-0">
              Select &amp; copy:
            </span>
            <input
              type="text"
              readOnly
              value={fallbackSummary}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Shareable sprint summary"
              className="flex-1 bg-[#FAF8F5] rounded-xl border border-[#7C9A82]/20 px-2.5 py-1 text-xs text-[#2A2E2B] focus:outline-none"
            />
            <button
              type="button"
              aria-label="Dismiss summary fallback"
              onClick={() => setFallbackSummary(null)}
              className="p-1 rounded-lg text-[#666E68] hover:text-[#2A2E2B] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Inline Profile Editor Popover */}
      {editing && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-2.5">
          <div className="bg-white rounded-2xl border border-[#7C9A82]/25 p-4 shadow-md flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-3 flex-1">
              <div>
                <label className="block text-xs font-semibold text-[#666E68] mb-1">
                  Guest Nickname
                </label>
                <input
                  type="text"
                  value={draftName}
                  maxLength={MAX_NICKNAME_CHARS}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSave();
                  }}
                  className="w-full sm:max-w-xs px-3 py-2 rounded-xl border border-[#7C9A82]/25 bg-[#FAF8F5] text-sm text-[#2A2E2B] focus:outline-none focus:ring-2 focus:ring-[#7C9A82]/40"
                  placeholder="Cozy Guest"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#666E68] mb-1.5">
                  Pick your cozy vibe
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_CHOICES.map((avatar) => (
                    <button
                      key={avatar}
                      type="button"
                      onClick={() => setDraftAvatar(avatar)}
                      className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center border transition cursor-pointer ${
                        draftAvatar === avatar
                          ? 'bg-[#7C9A82]/15 border-[#7C9A82] scale-105'
                          : 'bg-[#FAF8F5] border-transparent hover:border-[#7C9A82]/30'
                      }`}
                    >
                      {avatar}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetWorkspace();
                  setEditing(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#666E68] hover:text-[#2A2E2B] hover:bg-[#FAF8F5] transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset local data
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#666E68] hover:bg-[#FAF8F5] transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#7C9A82] text-white hover:bg-[#6A8870] transition cursor-pointer shadow-xs"
              >
                Save Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
