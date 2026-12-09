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

type PetMood = 'idle' | 'walk' | 'happy' | 'thinking' | 'focus' | 'sleep' | 'picked';

const PET_QUIPS = [
  'boing~',
  'squish!',
  'one tiny step~',
  'you got this!',
  'mochi power ✨',
  'stay cozy~',
  'hydrate check 💧',
];

const PICKED_QUIPS = ['wheee~', 'picked up!', 'softly pls~', 'where to? ✨'];
const LANDED_QUIPS = ['cozy spot! ✨', 'nice view~', 'settled in!', 'plop~'];

const SIGNAL_MESSAGES: Record<PetReactionKind, { mood: PetMood; bubble: string }> = {
  chat_reply: { mood: 'happy', bubble: 'ooh, got it!' },
  step_win: { mood: 'happy', bubble: 'crushed it! ✨' },
  sprint_start: { mood: 'focus', bubble: 'headband on!' },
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
  const [minimized, setMinimized] = useState(false);
  const [sleeping, setSleeping] = useState(false);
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
    const t = setTimeout(() => setBubble(null), 3600);
    return () => clearTimeout(t);
  }, []);

  // Occasional cute eye blink
  useEffect(() => {
    const interval = setInterval(() => {
      if (sleeping || isDragging) return;
      setBlinking(true);
      setTimeout(() => setBlinking(false), 160);
    }, 4200);
    return () => clearInterval(interval);
  }, [sleeping, isDragging]);

  // React to AI chat loading state
  useEffect(() => {
    if (minimized || isDragging) return;
    if (isChatLoading) {
      setSleeping(false);
      setMood('thinking');
      showBubble('listening...', 8000);
    } else if (mood === 'thinking') {
      setMood(isSprintRunning ? 'focus' : 'idle');
    }
  }, [isChatLoading, isDragging, isSprintRunning, minimized, mood, showBubble]);

  // React to workspace signals
  useEffect(() => {
    if (!signal || minimized || isDragging) return;
    const cfg = SIGNAL_MESSAGES[signal.kind];
    triggerHappyJump(signal.text || cfg.bubble, cfg.mood);
  }, [signal, minimized, isDragging, triggerHappyJump]);

  // Sync focus mood when sprint runs or stops
  useEffect(() => {
    if (sleeping || isChatLoading || isDragging) return;
    setMood((prev) => {
      if (prev === 'happy' || prev === 'walk' || prev === 'picked') return prev;
      return isSprintRunning ? 'focus' : 'idle';
    });
  }, [isSprintRunning, sleeping, isChatLoading, isDragging]);

  // React when user switches back to this browser tab or types in inputs
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !minimized && !sleeping && !isDragging) {
        triggerHappyJump('welcome back! 👋', 'happy', 1400);
      }
    };

    const onWindowKey = (e: KeyboardEvent) => {
      if (minimized || sleeping || isChatLoading || isDragging) return;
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
  }, [minimized, sleeping, isChatLoading, isDragging, isSprintRunning, showBubble, triggerHappyJump]);

  // Slow, calm 2D mochi bouncing anywhere across the screen
  useEffect(() => {
    if (minimized || sleeping || hovered || isChatLoading || isDragging) return;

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
  }, [minimized, sleeping, hovered, isChatLoading, isDragging, isSprintRunning]);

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
      setSleeping(false);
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

  if (minimized) {
    return (
      <div className="fixed bottom-3 left-3 z-40">
        <button
          type="button"
          onClick={() => {
            setMinimized(false);
            triggerHappyJump('im back! 🍡', 'happy');
          }}
          className={`nori-btn-spring inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold backdrop-blur-md border shadow-md cursor-pointer ${
            isDarkScene
              ? 'bg-black/55 border-white/20 text-[#FAF8F5] hover:bg-black/70'
              : 'bg-white/85 border-[#7C9A82]/30 text-[#2A2E2B] hover:border-[#7C9A82]'
          }`}
          title="Summon Mochi pet"
        >
          <span aria-hidden="true">🍡</span>
          <span>Mochi</span>
        </button>
      </div>
    );
  }

  const effectiveMood: PetMood = isDragging ? 'picked' : sleeping ? 'sleep' : mood;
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

        {/* Tiny Hover Controls (Nap / Hide) */}
        {hovered && !isDragging && (
          <div className="nori-animate-pop absolute -top-7 right-0 flex items-center gap-1">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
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
              onPointerDown={(e) => e.stopPropagation()}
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

        {/* Pickable & Interactive Mochi Pet */}
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          aria-label="Mochi the Nori study pet — click to pet or drag anywhere on screen"
          title="Mochi · tap or drag anywhere!"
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
              {/* Tied Study Headband Ribbon Tails */}
              <g className="nori-pet-leaf">
                <path
                  d="M49 23 L61 15 L63 22 L51 26 Z"
                  fill="#FFFDFB"
                  stroke="#B87A9A"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <path
                  d="M50 26 L63 27 L61 33 L49 29 Z"
                  fill="#FFFDFB"
                  stroke="#B87A9A"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
              </g>

              {/* Soft Squishy Sakura-Pink Mochi Body */}
              <path
                d="M12 37 C12 21, 21 15, 33 15 C45 15, 54 21, 54 37 C54 48, 46 53, 33 53 C20 53, 12 48, 12 37 Z"
                fill="#FFD8E6"
                stroke="#B87A9A"
                strokeWidth="2.1"
              />

              {/* Subtle Top Highlight */}
              <ellipse cx="26" cy="20.5" rx="7" ry="2.3" fill="#FFF5F8" opacity="0.7" />

              {/* White Focus Headband */}
              <path
                d="M13 28.5 C21 20.5, 45 20.5, 53 28.5 L53.5 32.5 C44 26.8, 22 26.8, 12.5 32.5 Z"
                fill="#FFFDFB"
                stroke="#B87A9A"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              {/* Headband Sun Dot */}
              <circle
                cx="33"
                cy="25"
                r="3.2"
                fill={effectiveMood === 'focus' ? '#E05A47' : '#EA6B56'}
              />

              {/* Hatched Cute Blush Marks */}
              <g stroke="#D98BA8" strokeWidth="1.5" strokeLinecap="round" opacity="0.85">
                <line x1="17" y1="44.5" x2="18.8" y2="41.8" />
                <line x1="19.5" y1="45" x2="21.3" y2="42.3" />
                <line x1="22" y1="45" x2="23.8" y2="42.3" />
                <line x1="42.2" y1="42.3" x2="44" y2="45" />
                <line x1="44.7" y1="42.3" x2="46.5" y2="45" />
                <line x1="47.2" y1="41.8" x2="49" y2="44.5" />
              </g>

              {/* Big Kawaii Glossy Eyes by Mood */}
              {effectiveMood === 'sleep' || blinking ? (
                <>
                  <path
                    d="M20.5 38 Q24 41 27.5 38"
                    fill="none"
                    stroke="#3C2924"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <path
                    d="M38.5 38 Q42 41 45.5 38"
                    fill="none"
                    stroke="#3C2924"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                </>
              ) : effectiveMood === 'picked' ? (
                <>
                  {/* Cute (> <) squished eyes when picked up */}
                  <path
                    d="M21 35 L26 37.5 L21 40"
                    fill="none"
                    stroke="#3C2924"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M45 35 L40 37.5 L45 40"
                    fill="none"
                    stroke="#3C2924"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              ) : effectiveMood === 'happy' ? (
                <>
                  <path
                    d="M20.5 39.5 Q24 34.5 27.5 39.5"
                    fill="none"
                    stroke="#3C2924"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                  />
                  <path
                    d="M38.5 39.5 Q42 34.5 45.5 39.5"
                    fill="none"
                    stroke="#3C2924"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <>
                  <ellipse cx="24" cy="37.5" rx="4.1" ry="4.7" fill="#3C2924" />
                  <circle cx="22.7" cy="35.6" r="1.6" fill="#FFFFFF" />
                  <circle cx="25.6" cy="39.4" r="0.9" fill="#FFFFFF" />
                  <ellipse cx="42" cy="37.5" rx="4.1" ry="4.7" fill="#3C2924" />
                  <circle cx="40.7" cy="35.6" r="1.6" fill="#FFFFFF" />
                  <circle cx="43.6" cy="39.4" r="0.9" fill="#FFFFFF" />
                  {effectiveMood === 'focus' && (
                    <>
                      <circle
                        cx="24"
                        cy="37.5"
                        r="6.2"
                        fill="none"
                        stroke="#7C9A82"
                        strokeWidth="1.4"
                      />
                      <circle
                        cx="42"
                        cy="37.5"
                        r="6.2"
                        fill="none"
                        stroke="#7C9A82"
                        strokeWidth="1.4"
                      />
                      <line
                        x1="30.2"
                        y1="37.5"
                        x2="35.8"
                        y2="37.5"
                        stroke="#7C9A82"
                        strokeWidth="1.4"
                      />
                    </>
                  )}
                </>
              )}

              {/* Cute Tiny Mochi Mouth */}
              {effectiveMood === 'thinking' || effectiveMood === 'picked' ? (
                <circle cx="33" cy="42.2" r="1.7" fill="#B87A9A" />
              ) : effectiveMood === 'sleep' ? (
                <path
                  d="M31 42.5 Q33 44 35 42.5"
                  fill="none"
                  stroke="#B87A9A"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M31 41 L35 41 L33 43.8 Z"
                  fill="#D687A8"
                  stroke="#B87A9A"
                  strokeWidth="1"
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
