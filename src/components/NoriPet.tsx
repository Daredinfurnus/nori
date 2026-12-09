import { useCallback, useEffect, useRef, useState } from 'react';
import { Moon, Sun, X } from 'lucide-react';
import { playDopamineSound } from '../lib/chimeAudio.ts';

export type PetReactionKind =
  | 'chat_reply'
  | 'step_win'
  | 'sprint_start'
  | 'sprint_done'
  | 'sip'
  | 'swap'
  | 'note'
  | 'cheers';

export interface PetSignal {
  id: number;
  kind: PetReactionKind;
  text?: string;
}

interface NoriPetProps {
  isDarkScene: boolean;
  isSprintRunning: boolean;
  isChatLoading: boolean;
  soundVolume: number;
  dopamineCuesEnabled: boolean;
  signal: PetSignal | null;
}

type PetMood = 'idle' | 'walk' | 'happy' | 'thinking' | 'focus' | 'sleep';

const PET_QUIPS = [
  'mew~',
  'boop!',
  'one tiny step!',
  'you got this~',
  'sprout power ✨',
  'stay cozy!',
  'hydrate check 💧',
];

const SIGNAL_MESSAGES: Record<PetReactionKind, { mood: PetMood; bubble: string }> = {
  chat_reply: { mood: 'happy', bubble: 'ooh, got it!' },
  step_win: { mood: 'happy', bubble: 'crushed it! ✨' },
  sprint_start: { mood: 'focus', bubble: 'focus mode 🍃' },
  sprint_done: { mood: 'happy', bubble: 'yay!! proud of u' },
  sip: { mood: 'happy', bubble: 'sip logged ☕' },
  swap: { mood: 'idle', bubble: 'nice reset~ 🌿' },
  note: { mood: 'happy', bubble: 'saved safely!' },
  cheers: { mood: 'happy', bubble: 'sending cheers 💛' },
};

export function NoriPet({
  isDarkScene,
  isSprintRunning,
  isChatLoading,
  soundVolume,
  dopamineCuesEnabled,
  signal,
}: NoriPetProps) {
  const [minimized, setMinimized] = useState(false);
  const [sleeping, setSleeping] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [posX, setPosX] = useState(14);
  const [facing, setFacing] = useState<'right' | 'left'>('right');
  const [mood, setMood] = useState<PetMood>('idle');
  const [bubble, setBubble] = useState<string | null>('hi! tap me');
  const [jumpKey, setJumpKey] = useState(0);
  const [heartKey, setHeartKey] = useState(0);

  const bubbleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moodTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const walkStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastInteractionRef = useRef(Date.now());
  const posXRef = useRef(posX);
  posXRef.current = posX;

  const showBubble = useCallback((text: string, durationMs = 2600) => {
    setBubble(text);
    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = setTimeout(() => {
      setBubble(null);
    }, durationMs);
  }, []);

  const triggerHappyJump = useCallback(
    (text: string, nextMood: PetMood = 'happy', keepMoodMs = 1500) => {
      setSleeping(false);
      setMood(nextMood);
      setJumpKey((k) => k + 1);
      setHeartKey((k) => k + 1);
      showBubble(text, 2500);

      if (moodTimerRef.current) clearTimeout(moodTimerRef.current);
      moodTimerRef.current = setTimeout(() => {
        setMood(isSprintRunning ? 'focus' : 'idle');
      }, keepMoodMs);
    },
    [isSprintRunning, showBubble],
  );

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
      if (moodTimerRef.current) clearTimeout(moodTimerRef.current);
      if (walkStopTimerRef.current) clearTimeout(walkStopTimerRef.current);
    };
  }, []);

  // Initial welcome bubble auto-hide
  useEffect(() => {
    const t = setTimeout(() => setBubble(null), 3200);
    return () => clearTimeout(t);
  }, []);

  // Occasional cute eye blink
  useEffect(() => {
    const interval = setInterval(() => {
      if (sleeping) return;
      setBlinking(true);
      setTimeout(() => setBlinking(false), 160);
    }, 4200);
    return () => clearInterval(interval);
  }, [sleeping]);

  // React to AI chat loading state
  useEffect(() => {
    if (minimized) return;
    if (isChatLoading) {
      setSleeping(false);
      setMood('thinking');
      showBubble('listening...', 8000);
    } else if (mood === 'thinking') {
      setMood(isSprintRunning ? 'focus' : 'idle');
    }
  }, [isChatLoading, isSprintRunning, minimized, mood, showBubble]);

  // React to workspace signals (chat reply, step crush, caffeine sip, sprint start/done, etc.)
  useEffect(() => {
    if (!signal || minimized) return;
    const cfg = SIGNAL_MESSAGES[signal.kind];
    triggerHappyJump(signal.text || cfg.bubble, cfg.mood);
  }, [signal, minimized, triggerHappyJump]);

  // Sync focus mood when sprint runs or stops
  useEffect(() => {
    if (sleeping || isChatLoading) return;
    setMood((prev) => {
      if (prev === 'happy' || prev === 'walk') return prev;
      return isSprintRunning ? 'focus' : 'idle';
    });
  }, [isSprintRunning, sleeping, isChatLoading]);

  // React when user switches back to this browser tab or interacts after a pause
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !minimized && !sleeping) {
        triggerHappyJump('welcome back! 👋', 'happy', 1400);
      }
    };

    const onWindowKey = (e: KeyboardEvent) => {
      if (minimized || sleeping || isChatLoading) return;
      const now = Date.now();
      const target = e.target as HTMLElement | null;
      const isTypingInChat =
        target?.tagName === 'TEXTAREA' || target?.tagName === 'INPUT';
      if (isTypingInChat && now - lastInteractionRef.current > 12000) {
        lastInteractionRef.current = now;
        setMood('thinking');
        showBubble('ooh, typing~', 1800);
        if (moodTimerRef.current) clearTimeout(moodTimerRef.current);
        moodTimerRef.current = setTimeout(() => {
          setMood(isSprintRunning ? 'focus' : 'idle');
        }, 1600);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('keydown', onWindowKey);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onWindowKey);
    };
  }, [minimized, sleeping, isChatLoading, isSprintRunning, showBubble, triggerHappyJump]);

  // Autonomous cozy wandering along the bottom of the window tab
  useEffect(() => {
    if (minimized || sleeping || hovered || isChatLoading) return;

    const wanderInterval = setInterval(() => {
      // Walk less often while user is actively focusing so it feels serene
      if (isSprintRunning && Math.random() > 0.35) return;

      const current = posXRef.current;
      const delta = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 20);
      const next = Math.min(86, Math.max(8, Math.round(current + delta)));
      if (Math.abs(next - current) < 4) return;

      setFacing(next >= current ? 'right' : 'left');
      setMood('walk');
      setPosX(next);

      if (walkStopTimerRef.current) clearTimeout(walkStopTimerRef.current);
      walkStopTimerRef.current = setTimeout(() => {
        setMood(isSprintRunning ? 'focus' : 'idle');
      }, 2500);
    }, 6200);

    return () => clearInterval(wanderInterval);
  }, [minimized, sleeping, hovered, isChatLoading, isSprintRunning]);

  const handlePetClick = () => {
    if (dopamineCuesEnabled) {
      playDopamineSound('tactile_pop', Math.min(0.28, soundVolume || 0.2));
    }
    const quip = PET_QUIPS[Math.floor(Math.random() * PET_QUIPS.length)] ?? 'mew~';
    triggerHappyJump(quip, 'happy', 1500);
  };

  if (minimized) {
    return (
      <div className="fixed bottom-3 left-3 z-40">
        <button
          type="button"
          onClick={() => {
            setMinimized(false);
            triggerHappyJump('im back! 🍃', 'happy');
          }}
          className={`nori-btn-spring inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold backdrop-blur-md border shadow-md cursor-pointer ${
            isDarkScene
              ? 'bg-black/55 border-white/20 text-[#FAF8F5] hover:bg-black/70'
              : 'bg-white/85 border-[#7C9A82]/30 text-[#2A2E2B] hover:border-[#7C9A82]'
          }`}
          title="Summon Mochi pet"
        >
          <span aria-hidden="true">🌱</span>
          <span>Mochi</span>
        </button>
      </div>
    );
  }

  const effectiveMood: PetMood = sleeping ? 'sleep' : mood;
  const spriteAnimClass =
    effectiveMood === 'walk'
      ? 'nori-pet-walk'
      : effectiveMood === 'happy'
        ? 'nori-pet-jump'
        : 'nori-pet-idle';

  return (
    <div
      className="fixed bottom-2 inset-x-0 z-40 pointer-events-none select-none"
      aria-live="polite"
    >
      <div
        className="relative w-16 pointer-events-auto"
        style={{
          left: `${posX}%`,
          transition: 'left 2500ms cubic-bezier(0.37, 0, 0.63, 1)',
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Speech Bubble */}
        {bubble && (
          <div
            key={`${bubble}-${jumpKey}`}
            className={`nori-animate-pop absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md border shadow-sm ${
              isDarkScene
                ? 'bg-black/70 border-white/20 text-[#FAF8F5]'
                : 'bg-white/95 border-[#7C9A82]/30 text-[#2A2E2B]'
            }`}
          >
            {bubble}
          </div>
        )}

        {/* Floating Heart / Sparkle when petted or celebrating */}
        {heartKey > 0 && (
          <span
            key={heartKey}
            aria-hidden="true"
            className="nori-pet-heart pointer-events-none absolute -top-4 right-1 text-xs"
          >
            {effectiveMood === 'focus' ? '🍃' : '💛'}
          </span>
        )}

        {/* Tiny Hover Controls (Nap / Hide) */}
        {hovered && (
          <div className="nori-animate-pop absolute -top-7 right-0 flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setSleeping((prev) => {
                  const next = !prev;
                  showBubble(next ? 'zzz...' : 'morning! ☀️', 1800);
                  return next;
                });
              }}
              aria-label={sleeping ? 'Wake Mochi pet' : 'Let Mochi pet nap'}
              title={sleeping ? 'Wake up' : 'Take a nap'}
              className={`p-1 rounded-full border backdrop-blur-md text-[10px] cursor-pointer shadow-xs ${
                isDarkScene
                  ? 'bg-black/65 border-white/20 text-[#FAF8F5]'
                  : 'bg-white/90 border-[#7C9A82]/30 text-[#2A2E2B]'
              }`}
            >
              {sleeping ? <Sun className="w-2.5 h-2.5" /> : <Moon className="w-2.5 h-2.5" />}
            </button>
            <button
              type="button"
              onClick={() => setMinimized(true)}
              aria-label="Hide Mochi pet"
              title="Minimize pet"
              className={`p-1 rounded-full border backdrop-blur-md text-[10px] cursor-pointer shadow-xs ${
                isDarkScene
                  ? 'bg-black/65 border-white/20 text-[#FAF8F5]'
                  : 'bg-white/90 border-[#7C9A82]/30 text-[#2A2E2B]'
              }`}
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </div>
        )}

        {/* Interactive Pet Button */}
        <button
          type="button"
          onClick={handlePetClick}
          aria-label="Mochi the Nori study pet — click to interact"
          title="Mochi · tap to say hi!"
          className="group relative w-16 h-16 flex items-end justify-center cursor-pointer focus:outline-none"
        >
          {/* Soft Ground Shadow */}
          <span
            aria-hidden="true"
            className="absolute bottom-1 w-10 h-2 rounded-full bg-black/25 blur-[2px] transition-transform group-hover:scale-110"
          />

          <div
            key={effectiveMood === 'happy' ? `jump-${jumpKey}` : 'steady'}
            className={`relative ${spriteAnimClass}`}
            style={{
              transform: facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)',
            }}
          >
            <svg
              viewBox="0 0 64 64"
              className="w-14 h-14 drop-shadow-[0_4px_8px_rgba(0,0,0,0.22)]"
              aria-hidden="true"
            >
              {/* Sprout Stem & Leaf */}
              <g className="nori-pet-leaf">
                <path
                  d="M32 16 C32 11, 34 8, 37 6"
                  fill="none"
                  stroke="#5E7D64"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M37 6 C43 4, 46 8, 41 11 C38 12.5, 35 10, 37 6 Z"
                  fill="#7C9A82"
                  stroke="#4E6B53"
                  strokeWidth="1"
                />
                <path
                  d="M33 9 C28 6, 25 9, 28 11.5 C30 13, 33 11, 33 9 Z"
                  fill="#95B59B"
                />
              </g>

              {/* Cute Cat Ears */}
              <path
                d="M17 26 L19 14 L27 21 Z"
                fill="#FAF8F5"
                stroke="#7C9A82"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M47 26 L45 14 L37 21 Z"
                fill="#FAF8F5"
                stroke="#7C9A82"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path d="M19.5 23.5 L20.5 17.5 L24.5 21 Z" fill="#F2B8A8" />
              <path d="M44.5 23.5 L43.5 17.5 L39.5 21 Z" fill="#F2B8A8" />

              {/* Plump Mochi Body */}
              <rect
                x="13"
                y="20"
                width="38"
                height="32"
                rx="17"
                fill="#FAF8F5"
                stroke="#7C9A82"
                strokeWidth="2"
              />

              {/* Soft Matcha Belly Patch */}
              <ellipse cx="32" cy="44" rx="11" ry="6" fill="#E6EFE7" />

              {/* Rosy Cheeks */}
              <ellipse cx="20.5" cy="36.5" rx="3.2" ry="1.8" fill="#E08E79" opacity="0.65" />
              <ellipse cx="43.5" cy="36.5" rx="3.2" ry="1.8" fill="#E08E79" opacity="0.65" />

              {/* Eyes by Mood */}
              {effectiveMood === 'sleep' || blinking ? (
                <>
                  <path
                    d="M21 32 Q24 34.5 27 32"
                    fill="none"
                    stroke="#2A2E2B"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M37 32 Q40 34.5 43 32"
                    fill="none"
                    stroke="#2A2E2B"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </>
              ) : effectiveMood === 'happy' ? (
                <>
                  <path
                    d="M21 33 Q24 29 27 33"
                    fill="none"
                    stroke="#2A2E2B"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <path
                    d="M37 33 Q40 29 43 33"
                    fill="none"
                    stroke="#2A2E2B"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                </>
              ) : effectiveMood === 'focus' ? (
                <>
                  <circle cx="24" cy="32" r="2.6" fill="#2A2E2B" />
                  <circle cx="40" cy="32" r="2.6" fill="#2A2E2B" />
                  <circle cx="25" cy="31" r="0.9" fill="#FFFFFF" />
                  <circle cx="41" cy="31" r="0.9" fill="#FFFFFF" />
                  {/* Tiny round study glasses */}
                  <circle
                    cx="24"
                    cy="32"
                    r="5.2"
                    fill="none"
                    stroke="#5E7D64"
                    strokeWidth="1.4"
                  />
                  <circle
                    cx="40"
                    cy="32"
                    r="5.2"
                    fill="none"
                    stroke="#5E7D64"
                    strokeWidth="1.4"
                  />
                  <line
                    x1="29.2"
                    y1="32"
                    x2="34.8"
                    y2="32"
                    stroke="#5E7D64"
                    strokeWidth="1.4"
                  />
                </>
              ) : effectiveMood === 'thinking' ? (
                <>
                  <circle cx="24.5" cy="31.5" r="2.8" fill="#2A2E2B" />
                  <circle cx="40.5" cy="31.5" r="2.8" fill="#2A2E2B" />
                  <circle cx="25.5" cy="30.5" r="1" fill="#FFFFFF" />
                  <circle cx="41.5" cy="30.5" r="1" fill="#FFFFFF" />
                </>
              ) : (
                <>
                  <circle cx="24" cy="32" r="2.7" fill="#2A2E2B" />
                  <circle cx="40" cy="32" r="2.7" fill="#2A2E2B" />
                  <circle cx="25" cy="30.9" r="1" fill="#FFFFFF" />
                  <circle cx="41" cy="30.9" r="1" fill="#FFFFFF" />
                </>
              )}

              {/* Cute Mouth */}
              {effectiveMood === 'thinking' ? (
                <circle cx="32" cy="37" r="1.6" fill="#2A2E2B" />
              ) : effectiveMood === 'sleep' ? (
                <path
                  d="M30 37.5 Q32 39 34 37.5"
                  fill="none"
                  stroke="#2A2E2B"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M28.5 36.2 Q30.3 38.5 32 36.4 Q33.7 38.5 35.5 36.2"
                  fill="none"
                  stroke="#2A2E2B"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Little Paws */}
              <ellipse
                cx="22"
                cy="51.5"
                rx="4.2"
                ry="2.5"
                fill="#FAF8F5"
                stroke="#7C9A82"
                strokeWidth="1.6"
              />
              <ellipse
                cx="42"
                cy="51.5"
                rx="4.2"
                ry="2.5"
                fill="#FAF8F5"
                stroke="#7C9A82"
                strokeWidth="1.6"
              />
            </svg>
          </div>
        </button>
      </div>
    </div>
  );
}
