import { useCallback, useEffect, useRef, useState } from 'react';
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

type PetMood = 'idle' | 'walk' | 'happy' | 'thinking' | 'focus' | 'picked';

const PET_QUIPS = [
  'boing~',
  'nori power ✨',
  'rice ball roll~',
  'one tiny step!',
  'you got this~',
  'stay cozy!',
  'hydrate check 💧',
];

const PICKED_QUIPS = ['wheee~', 'picked up!', 'softly pls~', 'where to? 🍙'];
const LANDED_QUIPS = ['cozy spot! ✨', 'nice view~', 'settled in!', 'plop~'];

const SIGNAL_MESSAGES: Record<PetReactionKind, { mood: PetMood; bubble: string }> = {
  chat_reply: { mood: 'happy', bubble: 'ooh, got it!' },
  step_win: { mood: 'happy', bubble: 'crushed it! ✨' },
  sprint_start: { mood: 'focus', bubble: 'deep focus 🍙' },
  sprint_done: { mood: 'happy', bubble: 'yay!! proud of u' },
  sip: { mood: 'happy', bubble: 'sip logged ☕' },
  swap: { mood: 'idle', bubble: 'nice reset~ 🌿' },
  note: { mood: 'happy', bubble: 'saved safely!' },
  cheers: { mood: 'happy', bubble: 'sending cheers 💛' },
};

function clampPercent(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function NoriPet({
  isDarkScene,
  isSprintRunning,
  isChatLoading,
  soundVolume,
  dopamineCuesEnabled,
  signal,
}: NoriPetProps) {
  const [hovered, setHovered] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // 2D viewport percentage coordinates (x: 6..94, y: 12..90)
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 12, y: 86 });
  const [facing, setFacing] = useState<'right' | 'left'>('right');
  const [mood, setMood] = useState<PetMood>('idle');
  const [bubble, setBubble] = useState<string | null>('hi! drag or tap me');
  const [jumpKey, setJumpKey] = useState(0);
  const [heartKey, setHeartKey] = useState(0);

  const bubbleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moodTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const walkStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastInteractionRef = useRef(Date.now());
  const pauseWanderUntilRef = useRef(0);
  const posRef = useRef(pos);
  posRef.current = pos;

  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
    moved: boolean;
  } | null>(null);

  const showBubble = useCallback((text: string, durationMs = 2600) => {
    setBubble(text);
    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = setTimeout(() => {
      setBubble(null);
    }, durationMs);
  }, []);

  const triggerHappyJump = useCallback(
    (text: string, nextMood: PetMood = 'happy', keepMoodMs = 1500) => {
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
    const t = setTimeout(() => setBubble(null), 3600);
    return () => clearTimeout(t);
  }, []);

  // Occasional cute eye blink
  useEffect(() => {
    const interval = setInterval(() => {
      if (isDragging) return;
      setBlinking(true);
      setTimeout(() => setBlinking(false), 160);
    }, 4200);
    return () => clearInterval(interval);
  }, [isDragging]);

  // React to AI chat loading state
  useEffect(() => {
    if (isDragging) return;
    if (isChatLoading) {
      setMood('thinking');
      showBubble('listening...', 8000);
    } else if (mood === 'thinking') {
      setMood(isSprintRunning ? 'focus' : 'idle');
    }
  }, [isChatLoading, isDragging, isSprintRunning, mood, showBubble]);

  // React to workspace signals
  useEffect(() => {
    if (!signal || isDragging) return;
    const cfg = SIGNAL_MESSAGES[signal.kind];
    triggerHappyJump(signal.text || cfg.bubble, cfg.mood);
  }, [signal, isDragging, triggerHappyJump]);

  // Sync focus mood when sprint runs or stops
  useEffect(() => {
    if (isChatLoading || isDragging) return;
    setMood((prev) => {
      if (prev === 'happy' || prev === 'walk' || prev === 'picked') return prev;
      return isSprintRunning ? 'focus' : 'idle';
    });
  }, [isSprintRunning, isChatLoading, isDragging]);

  // React when user switches back to this browser tab or types in inputs
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !isDragging) {
        triggerHappyJump('welcome back! 👋', 'happy', 1400);
      }
    };

    const onWindowKey = (e: KeyboardEvent) => {
      if (isChatLoading || isDragging) return;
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
  }, [isChatLoading, isDragging, isSprintRunning, showBubble, triggerHappyJump]);

  // Slow, calm 2D mochi bouncing anywhere across the screen
  useEffect(() => {
    if (hovered || isChatLoading || isDragging) return;

    const wanderInterval = setInterval(() => {
      if (Date.now() < pauseWanderUntilRef.current) return;
      if (isSprintRunning && Math.random() > 0.35) return;

      const current = posRef.current;
      const stepX = 5 + Math.random() * 8;
      const stepY = 4 + Math.random() * 8;
      const dirX = Math.random() > 0.5 ? 1 : -1;
      const dirY = Math.random() > 0.5 ? 1 : -1;

      let nextX = current.x + dirX * stepX;
      if (nextX < 8) nextX = current.x + stepX;
      if (nextX > 90) nextX = current.x - stepX;
      nextX = clampPercent(Math.round(nextX), 8, 90);

      let nextY = current.y + dirY * stepY;
      if (nextY < 14) nextY = current.y + stepY;
      if (nextY > 88) nextY = current.y - stepY;
      nextY = clampPercent(Math.round(nextY), 14, 88);

      if (Math.abs(nextX - current.x) < 2 && Math.abs(nextY - current.y) < 2) return;

      setFacing(nextX >= current.x ? 'right' : 'left');
      setMood('walk');
      setPos({ x: nextX, y: nextY });

      if (walkStopTimerRef.current) clearTimeout(walkStopTimerRef.current);
      walkStopTimerRef.current = setTimeout(() => {
        setMood(isSprintRunning ? 'focus' : 'idle');
      }, 6500);
    }, 11500);

    return () => clearInterval(wanderInterval);
  }, [hovered, isChatLoading, isDragging, isSprintRunning]);

  const handlePetTap = useCallback(() => {
    if (dopamineCuesEnabled) {
      playDopamineSound('tactile_pop', Math.min(0.28, soundVolume || 0.2));
    }
    const quip = PET_QUIPS[Math.floor(Math.random() * PET_QUIPS.length)] ?? 'boing~';
    triggerHappyJump(quip, 'happy', 1500);
  }, [dopamineCuesEnabled, soundVolume, triggerHappyJump]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (walkStopTimerRef.current) clearTimeout(walkStopTimerRef.current);

    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX: posRef.current.x,
      startPosY: posRef.current.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dxPx = e.clientX - drag.startClientX;
    const dyPx = e.clientY - drag.startClientY;

    if (!drag.moved && Math.hypot(dxPx, dyPx) > 6) {
      drag.moved = true;
      setIsDragging(true);
      setMood('picked');
      const pickQuip = PICKED_QUIPS[Math.floor(Math.random() * PICKED_QUIPS.length)] ?? 'wheee~';
      showBubble(pickQuip, 4000);
    }

    if (!drag.moved) return;

    const vw = Math.max(window.innerWidth, 320);
    const vh = Math.max(window.innerHeight, 320);
    const nextX = clampPercent(drag.startPosX + (dxPx / vw) * 100, 5, 94);
    const nextY = clampPercent(drag.startPosY + (dyPx / vh) * 100, 10, 91);

    if (Math.abs(dxPx) > 4) {
      setFacing(dxPx >= 0 ? 'right' : 'left');
    }
    setPos({ x: nextX, y: nextY });
  };

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragStateRef.current = null;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (drag.moved) {
      setIsDragging(false);
      pauseWanderUntilRef.current = Date.now() + 9000;
      const landQuip = LANDED_QUIPS[Math.floor(Math.random() * LANDED_QUIPS.length)] ?? 'cozy spot! ✨';
      triggerHappyJump(landQuip, 'happy', 1200);
      if (dopamineCuesEnabled) {
        playDopamineSound('tactile_pop', Math.min(0.22, soundVolume || 0.18));
      }
    } else {
      handlePetTap();
    }
  };

  const effectiveMood: PetMood = isDragging ? 'picked' : mood;
  const spriteAnimClass =
    effectiveMood === 'picked'
      ? 'nori-pet-picked'
      : effectiveMood === 'walk'
        ? 'nori-pet-walk'
        : effectiveMood === 'happy'
          ? 'nori-pet-jump'
          : 'nori-pet-idle';

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-none select-none overflow-hidden"
      aria-live="polite"
    >
      <div
        className="absolute w-16 -translate-x-1/2 -translate-y-1/2 pointer-events-auto"
        style={{
          left: `${pos.x}%`,
          top: `${pos.y}%`,
          transition: isDragging
            ? 'none'
            : 'left 6500ms cubic-bezier(0.37, 0, 0.63, 1), top 6500ms cubic-bezier(0.37, 0, 0.63, 1)',
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Speech Bubble */}
        {bubble && (
          <div
            key={`${bubble}-${jumpKey}`}
            className={`nori-animate-pop absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md border shadow-sm ${
              isDarkScene
                ? 'bg-black/70 border-white/20 text-[#FAF8F5]'
                : 'bg-white/95 border-[#7C9A82]/30 text-[#2A2E2B]'
            }`}
          >
            {bubble}
          </div>
        )}

        {/* Floating Heart / Sparkle when petted or placed */}
        {heartKey > 0 && (
          <span
            key={heartKey}
            aria-hidden="true"
            className="nori-pet-heart pointer-events-none absolute -top-4 right-1 text-xs"
          >
            {effectiveMood === 'focus' ? '🍃' : '💛'}
          </span>
        )}

        {/* Pickable & Interactive Nori Onigiri Pet */}
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          aria-label="Nori the onigiri pet — click to pet or drag anywhere on screen"
          title="Nori · tap or drag anywhere!"
          style={{ touchAction: 'none' }}
          className={`group relative w-16 h-16 flex items-end justify-center focus:outline-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Soft Ground Shadow (shrinks slightly when picked up) */}
          <span
            aria-hidden="true"
            className={`absolute bottom-1 w-10 h-2 rounded-full bg-black/25 blur-[2px] transition-all ${
              isDragging ? 'scale-75 opacity-60 translate-y-2' : 'group-hover:scale-110'
            }`}
          />

          <div
            key={effectiveMood === 'happy' ? `jump-${jumpKey}` : 'steady'}
            className={`relative ${spriteAnimClass}`}
            style={{
              transform: facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)',
            }}
          >
            <svg
              viewBox="0 0 68 64"
              className="w-15 h-14 drop-shadow-[0_4px_10px_rgba(0,0,0,0.22)]"
              aria-hidden="true"
            >
              {/* Soft Outer Sticker Halo */}
              <path
                d="M34 5.5 C46.5 5.5, 58.5 26, 60 42.5 C61 54.5, 50.5 59, 34 59 C17.5 59, 7 54.5, 8 42.5 C9.5 26, 21.5 5.5, 34 5.5 Z"
                fill="#FFFFFF"
                opacity="0.92"
              />

              {/* Plump Triangular Onigiri Rice Body */}
              <path
                d="M34 8 C45 8, 56 27, 57.5 42 C58.5 52.5, 48.5 56.5, 34 56.5 C19.5 56.5, 9.5 52.5, 10.5 42 C12 27, 23 8, 34 8 Z"
                fill="#FFFFFF"
                stroke="#181A1C"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />

              {/* Subtle Soft-Gray Inner Crescent Shading on Right Side */}
              <path
                d="M36 10.2 C44.5 11.5, 53.5 28, 54.8 41.5 C55.6 49.5, 49.2 53.6, 40.5 54.3 C47 51.8, 51.2 46.8, 50.5 40 C49 27.5, 42.5 13.8, 36 10.2 Z"
                fill="#E3E6EA"
              />

              {/* Shiny Black Nori Seaweed Wrap at Bottom Center */}
              <rect
                x="20.5"
                y="37.5"
                width="27"
                height="18.8"
                rx="7.5"
                fill="#1D1F22"
                stroke="#111214"
                strokeWidth="1.5"
              />
              {/* Glossy Nori Highlight */}
              <path
                d="M24.2 41.5 C23 44.5, 23 48.5, 24.2 51.5"
                fill="none"
                stroke="#5A5E64"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="24.2" cy="39.5" r="1.1" fill="#5A5E64" />

              {/* Cute Double Pink Diagonal Cheek Marks */}
              <g stroke="#F06A78" strokeWidth="1.9" strokeLinecap="round">
                <line x1="15.5" y1="36.2" x2="16.5" y2="33.4" />
                <line x1="18.2" y1="36.5" x2="19.2" y2="33.7" />
                <line x1="48.8" y1="36.5" x2="49.8" y2="33.7" />
                <line x1="51.5" y1="36.2" x2="52.5" y2="33.4" />
              </g>

              {/* Expressive Face Above Nori Wrap */}
              {blinking ? (
                <>
                  <path
                    d="M22.5 29.5 Q25 31.8 27.5 29.5"
                    fill="none"
                    stroke="#181A1C"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M40.5 29.5 Q43 31.8 45.5 29.5"
                    fill="none"
                    stroke="#181A1C"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </>
              ) : effectiveMood === 'thinking' ? (
                <>
                  <circle cx="25" cy="29" r="2.5" fill="#181A1C" />
                  <circle cx="43" cy="29" r="2.5" fill="#181A1C" />
                  <circle cx="25.9" cy="28" r="0.9" fill="#FFFFFF" />
                  <circle cx="43.9" cy="28" r="0.9" fill="#FFFFFF" />
                </>
              ) : (
                <>
                  {/* Iconic (> <) Kawaii Onigiri Eyes */}
                  <path
                    d="M21.5 26 L27.5 29 L21.5 32"
                    fill="none"
                    stroke="#181A1C"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M46.5 26 L40.5 29 L46.5 32"
                    fill="none"
                    stroke="#181A1C"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {effectiveMood === 'focus' && (
                    <circle cx="53.5" cy="18.5" r="2.6" fill="#7C9A82" />
                  )}
                </>
              )}

              {/* Cute Tiny 'w' or 'o' Mouth */}
              {effectiveMood === 'thinking' ? (
                <circle cx="34" cy="31.5" r="1.5" fill="#181A1C" />
              ) : (
                <path
                  d="M31.2 29.8 Q32.6 32.2 34 30.2 Q35.4 32.2 36.8 29.8"
                  fill="none"
                  stroke="#181A1C"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>
          </div>
        </button>
      </div>
    </div>
  );
}
