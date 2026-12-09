import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { HeaderBar } from './components/HeaderBar.tsx';
import { SessionBuilderChat } from './components/SessionBuilderChat.tsx';
import { NudgeStrip } from './components/NudgeStrip.tsx';
import { CozySprintRoom, type SprintTimerMode } from './components/CozySprintRoom.tsx';
import { SipSleepGauge } from './components/SipSleepGauge.tsx';
import { DopamineSwapDrawer } from './components/DopamineSwapDrawer.tsx';
import { ParkingLotCard } from './components/ParkingLotCard.tsx';
import { SceneBackdrop } from './components/SceneBackdrop.tsx';
import { HeroFocusStage } from './components/HeroFocusStage.tsx';
import { NoriPet, type PetReactionKind, type PetSignal } from './components/NoriPet.tsx';
import { getSceneForSound } from './lib/scenes.ts';
import {
  computeUpdatedStreak,
  getLocalDateKey,
  storageService,
} from './lib/storage.ts';
import {
  MAX_PARKING_LOT_ITEMS,
  clampPlannedBreakMinutes,
  clampSwapMinutes,
  createDefaultWindDownChecklist,
  sanitizeParkingLotText,
  type DopamineSwapOption,
} from './lib/detox.ts';
import { ambientAudio } from './lib/ambientAudio.ts';
import {
  notifyPhaseComplete,
  playDopamineSound,
  playGentleChime,
  type ChimeKind,
} from './lib/chimeAudio.ts';
import { buildSprintSummaryText } from './lib/shareSummary.ts';
import { requestNoriSession } from './lib/apiClient.ts';
import { getDrinkLabel } from './lib/caffeine.ts';
import {
  MAX_CAFFEINE_MG,
  MAX_GOAL_CHARS,
  MAX_MICRO_STEPS,
  MAX_MICRO_STEP_CHARS,
  MAX_MINUTES_AGO,
  MAX_SPRINT_MINUTES,
  MIN_SPRINT_MINUTES,
  clampNumber,
  sanitizePlainText,
} from './lib/validation.ts';
import type {
  AmbientSoundType,
  CaffeineDrinkType,
  DriftTriggerTag,
  EnergyLevel,
  GuestProfile,
  NoriWorkspaceState,
  SessionPatch,
  StudyRoomMate,
} from './types/nori.ts';

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

const INITIAL_ROOM_MATES: StudyRoomMate[] = [
  {
    id: 'mate-hana',
    name: 'Hana',
    avatar: '🍵',
    taskLabel: 'Outlining bio seminar slides',
    remainingMinutes: 18,
    energyLevel: 'low',
    cheersCount: 4,
  },
  {
    id: 'mate-milo',
    name: 'Milo',
    avatar: '🪴',
    taskLabel: 'Debugging Python API tests',
    remainingMinutes: 27,
    energyLevel: 'medium',
    cheersCount: 7,
  },
  {
    id: 'mate-sora',
    name: 'Sora',
    avatar: '☁️',
    taskLabel: 'Reading 2 chapters before dinner',
    remainingMinutes: 11,
    energyLevel: 'high',
    cheersCount: 3,
  },
];

export function App() {
  const [workspace, setWorkspace] = useState<NoriWorkspaceState>(() =>
    storageService.loadWorkspace(),
  );
  const [chatLoading, setChatLoading] = useState(false);

  // Sprint timer runtime state
  const [timerMode, setTimerMode] = useState<SprintTimerMode>('focus');
  const [rewardLabel, setRewardLabel] = useState<string | null>(null);
  const [rewardKind, setRewardKind] = useState<'planned_break' | 'swap'>('planned_break');
  const [plannedBreakArmedMinutes, setPlannedBreakArmedMinutes] = useState<number | null>(null);
  const [swapDrawerOpen, setSwapDrawerOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(workspace.sprintMinutes * 60);
  const [totalSeconds, setTotalSeconds] = useState(workspace.sprintMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [completionBanner, setCompletionBanner] = useState<ChimeKind | 'reward_done' | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [petSignal, setPetSignal] = useState<PetSignal | null>(null);
  const completedRunRef = useRef(false);
  const endTimeMsRef = useRef<number | null>(null);
  const cheeredMateIdsRef = useRef<Set<string>>(new Set());
  const [roomMates, setRoomMates] = useState<StudyRoomMate[]>(INITIAL_ROOM_MATES);

  const emitPetSignal = useCallback((kind: PetReactionKind, text?: string) => {
    setPetSignal({ id: Date.now() + Math.random(), kind, text });
  }, []);

  // Persist workspace to localStorage whenever it changes
  useEffect(() => {
    storageService.saveWorkspace(workspace);
  }, [workspace]);

  // Cleanup Web Audio on unmount
  useEffect(() => {
    return () => {
      ambientAudio.dispose();
    };
  }, []);

  // Wall-clock monotonic countdown tick (accurate even when browser throttles background tabs)
  useEffect(() => {
    if (!isRunning) {
      endTimeMsRef.current = null;
      return;
    }
    if (endTimeMsRef.current === null) {
      endTimeMsRef.current = Date.now() + Math.max(1, secondsLeft) * 1000;
    }
    const interval = setInterval(() => {
      const target = endTimeMsRef.current;
      if (target === null) return;
      const remaining = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setSecondsLeft(remaining);
    }, 500);

    return () => clearInterval(interval);
  }, [isRunning, secondsLeft]);

  // Guarded phase completion effect (fires at most once per completed sprint/break)
  useEffect(() => {
    if (!isRunning || secondsLeft !== 0 || completedRunRef.current) {
      return;
    }

    completedRunRef.current = true;
    setIsRunning(false);

    if (timerMode === 'focus') {
      if (workspace.chimeEnabled && !isMuted) {
        playGentleChime('focus_done', workspace.ambientVolume || 0.35);
      }
      notifyPhaseComplete(
        'Nori sprint complete',
        'Nice gentle work! Ready for a cozy 5-minute break whenever you are.',
      );
      setWorkspace((w) => {
        const today = getLocalDateKey();
        return {
          ...w,
          momentum: {
            ...w.momentum,
            sprintsCompleted: w.momentum.sprintsCompleted + 1,
            streakDays: computeUpdatedStreak(w.momentum.streakDays, w.momentum.lastActiveDate, today),
            lastActiveDate: today,
          },
        };
      });
      if (plannedBreakArmedMinutes !== null) {
        const breakSecs = clampPlannedBreakMinutes(plannedBreakArmedMinutes) * 60;
        setTimerMode('reward');
        setRewardKind('planned_break');
        setRewardLabel(`Planned ${plannedBreakArmedMinutes}m guilt-free break`);
        setTotalSeconds(breakSecs);
        setSecondsLeft(breakSecs);
        setPlannedBreakArmedMinutes(null);
      } else {
        setTimerMode('break');
        setRewardLabel(null);
        setTotalSeconds(5 * 60);
        setSecondsLeft(5 * 60);
      }
      setCompletionBanner('focus_done');
      emitPetSignal('sprint_done');
    } else if (timerMode === 'reward') {
      if (workspace.chimeEnabled && !isMuted) {
        playGentleChime('break_done', workspace.ambientVolume || 0.35);
      }
      notifyPhaseComplete(
        'Nori conscious break complete',
        'Hope that reset felt good! Ready to ease back in whenever you are.',
      );
      setWorkspace((w) => ({
        ...w,
        momentum: {
          ...w.momentum,
          plannedBreaksTaken:
            rewardKind === 'planned_break'
              ? w.momentum.plannedBreaksTaken + 1
              : w.momentum.plannedBreaksTaken,
          swapsCompleted:
            rewardKind === 'swap' ? w.momentum.swapsCompleted + 1 : w.momentum.swapsCompleted,
        },
      }));
      const focusSecs = workspace.sprintMinutes * 60;
      setTimerMode('focus');
      setRewardLabel(null);
      setTotalSeconds(focusSecs);
      setSecondsLeft(focusSecs);
      setCompletionBanner('reward_done');
    } else {
      if (workspace.chimeEnabled && !isMuted) {
        playGentleChime('break_done', workspace.ambientVolume || 0.35);
      }
      notifyPhaseComplete(
        'Nori break complete',
        `Your ${workspace.sprintMinutes}m focus block is ready whenever you feel like resuming.`,
      );
      const focusSecs = workspace.sprintMinutes * 60;
      setTimerMode('focus');
      setTotalSeconds(focusSecs);
      setSecondsLeft(focusSecs);
      setCompletionBanner('break_done');
    }
  }, [
    isRunning,
    secondsLeft,
    timerMode,
    rewardKind,
    plannedBreakArmedMinutes,
    isMuted,
    workspace.chimeEnabled,
    workspace.ambientVolume,
    workspace.sprintMinutes,
  ]);

  const handleUpdateProfile = useCallback((next: Partial<GuestProfile>) => {
    setWorkspace((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...next,
      },
    }));
  }, []);

  const handleResetWorkspace = useCallback(() => {
    const fresh = storageService.resetWorkspace();
    ambientAudio.setSound('off');
    completedRunRef.current = false;
    endTimeMsRef.current = null;
    cheeredMateIdsRef.current.clear();
    setCompletionBanner(null);
    setRewardLabel(null);
    setPlannedBreakArmedMinutes(null);
    setSwapDrawerOpen(false);
    setWorkspace(fresh);
    setTimerMode('focus');
    setSecondsLeft(fresh.sprintMinutes * 60);
    setTotalSeconds(fresh.sprintMinutes * 60);
    setIsRunning(false);
  }, []);

  const handleSendMessage = useCallback(
    async (rawText: string) => {
      const userText = sanitizePlainText(rawText, 600);
      if (!userText) return;

      const userMsgId = makeId('msg');
      setWorkspace((prev) => ({
        ...prev,
        chatHistory: [
          ...prev.chatHistory.slice(-22),
          {
            id: userMsgId,
            role: 'user',
            text: userText,
            timestamp: Date.now(),
          },
        ],
      }));

      const recentHistory = workspace.chatHistory
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));

      setChatLoading(true);
      try {
        const result = await requestNoriSession({
          message: userText,
          sessionId: workspace.profile.id,
          energyLevel: workspace.energyLevel,
          targetBedtime: workspace.targetBedtime,
          history: recentHistory,
        });

        setWorkspace((prev) => ({
          ...prev,
          chatHistory: [
            ...prev.chatHistory.slice(-22),
            {
              id: makeId('msg'),
              role: 'nori',
              text: result.reply,
              timestamp: Date.now(),
              patch: result.session_patch,
              source: result.source,
              applied: false,
            },
          ],
        }));
        emitPetSignal('chat_reply', result.session_patch ? 'plan ready! ✨' : 'hehe noted~');
      } finally {
        setChatLoading(false);
      }
    },
    [workspace.profile.id, workspace.energyLevel, workspace.targetBedtime, workspace.chatHistory],
  );

  const handleApplyPatch = useCallback(
    (messageId: string, patch: SessionPatch, startImmediately: boolean) => {
      const clampedMinutes = clampNumber(
        patch.sprint_minutes,
        MIN_SPRINT_MINUTES,
        MAX_SPRINT_MINUTES,
        25,
      );

      setWorkspace((prev) => {
        const nextSteps = patch.micro_steps
          .map((s) => sanitizePlainText(s, MAX_MICRO_STEP_CHARS))
          .filter(Boolean)
          .slice(0, MAX_MICRO_STEPS)
          .map((text) => ({
            id: makeId('step'),
            text,
            done: false,
          }));

        const nextCaffeineLogs = [...prev.caffeineLogs];
        if (patch.caffeine_event) {
          const mg = clampNumber(patch.caffeine_event.mg, 0, MAX_CAFFEINE_MG, 65);
          const minsAgo = clampNumber(patch.caffeine_event.minutes_ago, 0, MAX_MINUTES_AGO, 0);
          nextCaffeineLogs.unshift({
            id: makeId('caf'),
            drinkType: patch.caffeine_event.drink_type,
            label: getDrinkLabel(patch.caffeine_event.drink_type),
            mg,
            consumedAt: Date.now() - minsAgo * 60_000,
          });
        }

        let nextParkingLot = prev.parkingLot;
        if (patch.parking_lot_item) {
          const cleanPark = sanitizeParkingLotText(patch.parking_lot_item);
          if (cleanPark && !prev.parkingLot.some((p) => p.text === cleanPark)) {
            nextParkingLot = [
              { id: makeId('park'), text: cleanPark, done: false, createdAt: Date.now() },
              ...prev.parkingLot,
            ].slice(0, MAX_PARKING_LOT_ITEMS);
          }
        }

        return {
          ...prev,
          energyLevel: patch.energy_level,
          sprintMinutes: clampedMinutes,
          goal: patch.goal_label
            ? sanitizePlainText(patch.goal_label, MAX_GOAL_CHARS) || prev.goal
            : prev.goal,
          microSteps: nextSteps.length > 0 ? nextSteps : prev.microSteps,
          caffeineLogs: nextCaffeineLogs.slice(0, 20),
          targetBedtime: patch.target_bedtime ?? prev.targetBedtime,
          parkingLot: nextParkingLot,
          chatHistory: prev.chatHistory.map((m) =>
            m.id === messageId ? { ...m, applied: true } : m,
          ),
        };
      });

      completedRunRef.current = false;
      endTimeMsRef.current = startImmediately ? Date.now() + clampedMinutes * 60_000 : null;
      setCompletionBanner(null);
      setRewardLabel(null);
      setTimerMode('focus');
      setTotalSeconds(clampedMinutes * 60);
      setSecondsLeft(clampedMinutes * 60);
      setIsRunning(startImmediately);
    },
    [],
  );

  const handleChangeEnergy = useCallback((energyLevel: EnergyLevel) => {
    setWorkspace((prev) => ({ ...prev, energyLevel }));
  }, []);

  const handleChangeGoal = useCallback((goal: string) => {
    setWorkspace((prev) => ({ ...prev, goal: goal.slice(0, MAX_GOAL_CHARS) }));
  }, []);

  const handleCrushStep = useCallback(
    (stepId: string) => {
      const target = workspace.microSteps.find((s) => s.id === stepId);
      if (!target || target.done) return;
      if (workspace.dopamineCuesEnabled && !isMuted) {
        playDopamineSound('sparkle_win', workspace.ambientVolume || 0.35);
      }
      emitPetSignal('step_win');
      setWorkspace((prev) => {
        const currentTarget = prev.microSteps.find((s) => s.id === stepId);
        if (!currentTarget || currentTarget.done) return prev;
        return {
          ...prev,
          microSteps: prev.microSteps.map((s) => (s.id === stepId ? { ...s, done: true } : s)),
          momentum: {
            ...prev.momentum,
            nudgesCrushed: prev.momentum.nudgesCrushed + 1,
          },
        };
      });
    },
    [workspace.microSteps, workspace.dopamineCuesEnabled, workspace.ambientVolume, isMuted, emitPetSignal],
  );

  const handleAddStep = useCallback((text: string) => {
    const clean = sanitizePlainText(text, MAX_MICRO_STEP_CHARS);
    if (!clean) return;
    setWorkspace((prev) => {
      if (prev.microSteps.length >= MAX_MICRO_STEPS) return prev;
      if (prev.microSteps.some((s) => s.text.toLowerCase() === clean.toLowerCase() && !s.done)) {
        return prev;
      }
      return {
        ...prev,
        microSteps: [...prev.microSteps, { id: makeId('step'), text: clean, done: false }],
      };
    });
  }, []);

  const handleDeleteStep = useCallback((stepId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      microSteps: prev.microSteps.filter((s) => s.id !== stepId),
    }));
  }, []);

  const handleToggleMode = useCallback(
    (nextMode: 'focus' | 'break') => {
      completedRunRef.current = false;
      endTimeMsRef.current = null;
      setCompletionBanner(null);
      setRewardLabel(null);
      setIsRunning(false);
      setTimerMode(nextMode);
      const secs = nextMode === 'focus' ? workspace.sprintMinutes * 60 : 5 * 60;
      setTotalSeconds(secs);
      setSecondsLeft(secs);
    },
    [workspace.sprintMinutes],
  );

  const handleStartPause = useCallback(() => {
    if (isRunning) {
      endTimeMsRef.current = null;
      setIsRunning(false);
      return;
    }

    const fallbackSecs = timerMode === 'focus' ? workspace.sprintMinutes * 60 : 5 * 60;
    const activeSecs = secondsLeft > 0 ? secondsLeft : fallbackSecs;
    if (secondsLeft <= 0) {
      setTotalSeconds(activeSecs);
      setSecondsLeft(activeSecs);
    }
    completedRunRef.current = false;
    endTimeMsRef.current = Date.now() + activeSecs * 1000;
    setCompletionBanner(null);
    setIsRunning(true);
    emitPetSignal('sprint_start');
  }, [isRunning, secondsLeft, timerMode, workspace.sprintMinutes, emitPetSignal]);

  const handleResetTimer = useCallback(() => {
    completedRunRef.current = false;
    endTimeMsRef.current = null;
    setCompletionBanner(null);
    setIsRunning(false);
    const secs = timerMode === 'focus' ? workspace.sprintMinutes * 60 : 5 * 60;
    setTotalSeconds(secs);
    setSecondsLeft(secs);
  }, [timerMode, workspace.sprintMinutes]);

  const handleAddFiveMinutes = useCallback(() => {
    const maxTimerSeconds = 120 * 60;
    completedRunRef.current = false;
    setCompletionBanner(null);
    setSecondsLeft((prev) => {
      const next = Math.min(maxTimerSeconds, prev + 5 * 60);
      if (isRunning) {
        endTimeMsRef.current = Date.now() + next * 1000;
      }
      return next;
    });
    setTotalSeconds((prev) => Math.min(maxTimerSeconds, prev + 5 * 60));
  }, [isRunning]);

  const handleSetDurationMinutes = useCallback(
    (minutes: number) => {
      const safeMins = clampNumber(minutes, 1, 120, workspace.sprintMinutes);
      const secs = safeMins * 60;
      completedRunRef.current = false;
      endTimeMsRef.current = null;
      setCompletionBanner(null);
      setIsRunning(false);
      setTotalSeconds(secs);
      setSecondsLeft(secs);
      if (timerMode === 'focus') {
        const persistedSprint = clampNumber(
          safeMins,
          MIN_SPRINT_MINUTES,
          MAX_SPRINT_MINUTES,
          25,
        );
        setWorkspace((prev) => ({ ...prev, sprintMinutes: persistedSprint }));
      }
    },
    [timerMode, workspace.sprintMinutes],
  );

  const handleStartBreak = useCallback(() => {
    completedRunRef.current = false;
    setCompletionBanner(null);
    if (plannedBreakArmedMinutes !== null) {
      const secs = clampPlannedBreakMinutes(plannedBreakArmedMinutes) * 60;
      endTimeMsRef.current = Date.now() + secs * 1000;
      setTimerMode('reward');
      setRewardKind('planned_break');
      setRewardLabel(`Planned ${plannedBreakArmedMinutes}m guilt-free break`);
      setTotalSeconds(secs);
      setSecondsLeft(secs);
      setPlannedBreakArmedMinutes(null);
    } else {
      endTimeMsRef.current = Date.now() + 5 * 60_000;
      setTimerMode('break');
      setRewardLabel(null);
      setTotalSeconds(5 * 60);
      setSecondsLeft(5 * 60);
    }
    setIsRunning(true);
  }, [plannedBreakArmedMinutes]);

  const handleStartNextNudge = useCallback(() => {
    completedRunRef.current = false;
    setCompletionBanner(null);
    setRewardLabel(null);
    const secs = workspace.sprintMinutes * 60;
    endTimeMsRef.current = Date.now() + secs * 1000;
    setTimerMode('focus');
    setTotalSeconds(secs);
    setSecondsLeft(secs);
    setIsRunning(true);
  }, [workspace.sprintMinutes]);

  const handleStartPlannedBreakNow = useCallback((minutes: number) => {
    const safeMins = clampPlannedBreakMinutes(minutes);
    const secs = safeMins * 60;
    completedRunRef.current = false;
    endTimeMsRef.current = Date.now() + secs * 1000;
    setCompletionBanner(null);
    setPlannedBreakArmedMinutes(null);
    setTimerMode('reward');
    setRewardKind('planned_break');
    setRewardLabel(`Planned ${safeMins}m guilt-free break`);
    setTotalSeconds(secs);
    setSecondsLeft(secs);
    setIsRunning(true);
  }, []);

  const handleLogTrigger = useCallback((tag: DriftTriggerTag) => {
    setWorkspace((prev) => ({
      ...prev,
      activeTrigger: tag,
      triggerCounts: {
        ...prev.triggerCounts,
        [tag]: (prev.triggerCounts[tag] ?? 0) + 1,
      },
    }));
  }, []);

  const handleDoSwap = useCallback(
    (option: DopamineSwapOption, mode: 'timer' | 'micro_step' | 'log_only') => {
      const safeMins = clampSwapMinutes(option.durationMinutes);
      setSwapDrawerOpen(false);
      emitPetSignal('swap');

      if (mode === 'micro_step') {
        const clean = sanitizePlainText(option.title, MAX_MICRO_STEP_CHARS);
        setWorkspace((prev) => {
          const alreadyExists = prev.microSteps.some(
            (s) => s.text.toLowerCase() === clean.toLowerCase() && !s.done,
          );
          return {
            ...prev,
            microSteps: alreadyExists
              ? prev.microSteps
              : [{ id: makeId('step'), text: clean, done: false }, ...prev.microSteps].slice(
                  0,
                  MAX_MICRO_STEPS,
                ),
            momentum: {
              ...prev.momentum,
              swapsCompleted: prev.momentum.swapsCompleted + 1,
            },
          };
        });
        return;
      }

      if (mode === 'timer') {
        const secs = safeMins * 60;
        completedRunRef.current = false;
        endTimeMsRef.current = Date.now() + secs * 1000;
        setCompletionBanner(null);
        setTimerMode('reward');
        setRewardKind('swap');
        setRewardLabel(`Dopamine Swap: ${option.title}`);
        setTotalSeconds(secs);
        setSecondsLeft(secs);
        setIsRunning(true);
      } else {
        setWorkspace((prev) => ({
          ...prev,
          momentum: {
            ...prev.momentum,
            swapsCompleted: prev.momentum.swapsCompleted + 1,
          },
        }));
      }
    },
    [],
  );

  const handleAddParkingItem = useCallback((rawText: string) => {
    const clean = sanitizeParkingLotText(rawText);
    if (!clean) return;
    setWorkspace((prev) => {
      if (prev.parkingLot.length >= MAX_PARKING_LOT_ITEMS) return prev;
      if (prev.parkingLot.some((item) => item.text.toLowerCase() === clean.toLowerCase() && !item.done)) {
        return prev;
      }
      return {
        ...prev,
        parkingLot: [
          { id: makeId('park'), text: clean, done: false, createdAt: Date.now() },
          ...prev.parkingLot,
        ],
      };
    });
    emitPetSignal('note');
  }, [emitPetSignal]);

  const handleToggleParkingItem = useCallback((id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      parkingLot: prev.parkingLot.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item,
      ),
    }));
  }, []);

  const handleDeleteParkingItem = useCallback((id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      parkingLot: prev.parkingLot.filter((item) => item.id !== id),
    }));
  }, []);

  const handlePromoteParkingToNudge = useCallback((id: string) => {
    setWorkspace((prev) => {
      const target = prev.parkingLot.find((item) => item.id === id);
      if (!target) return prev;
      const stepText = sanitizePlainText(target.text, MAX_MICRO_STEP_CHARS);
      if (!stepText) return prev;
      return {
        ...prev,
        microSteps: [
          { id: makeId('step'), text: stepText, done: false },
          ...prev.microSteps,
        ].slice(0, MAX_MICRO_STEPS),
        parkingLot: prev.parkingLot.filter((item) => item.id !== id),
      };
    });
  }, []);

  const handleToggleWindDownItem = useCallback((id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      windDownChecklist: prev.windDownChecklist.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item,
      ),
    }));
  }, []);

  const handleAddWindDownItem = useCallback((label: string) => {
    const clean = sanitizePlainText(label, 80);
    if (!clean) return;
    setWorkspace((prev) => {
      if (prev.windDownChecklist.length >= 6) return prev;
      if (prev.windDownChecklist.some((item) => item.label.toLowerCase() === clean.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        windDownChecklist: [
          ...prev.windDownChecklist,
          { id: makeId('wd'), label: clean, done: false },
        ],
      };
    });
  }, []);

  const handleResetWindDownChecklist = useCallback(() => {
    setWorkspace((prev) => ({
      ...prev,
      windDownChecklist: createDefaultWindDownChecklist(),
    }));
  }, []);

  const handleChangeSound = useCallback(
    (sound: AmbientSoundType) => {
      ambientAudio.setSound(sound, isMuted ? 0 : workspace.ambientVolume);
      setWorkspace((prev) => ({ ...prev, ambientSound: sound }));
    },
    [isMuted, workspace.ambientVolume],
  );

  const handleChangeVolume = useCallback(
    (vol: number) => {
      if (vol <= 0) {
        setIsMuted(true);
        ambientAudio.setVolume(0);
        return;
      }
      setIsMuted(false);
      ambientAudio.setVolume(vol);
      setWorkspace((prev) => ({ ...prev, ambientVolume: vol }));
    },
    [],
  );

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      ambientAudio.setVolume(nextMuted ? 0 : workspace.ambientVolume);
      return nextMuted;
    });
  }, [workspace.ambientVolume]);

  const handleToggleZenMode = useCallback(() => {
    setZenMode((prev) => {
      const nextZen = !prev;
      if (typeof document !== 'undefined') {
        if (nextZen && !document.fullscreenElement) {
          void document.documentElement.requestFullscreen?.().catch(() => {});
        } else if (!nextZen && document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => {});
        }
      }
      return nextZen;
    });
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setZenMode(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && zenMode) {
        setZenMode(false);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [zenMode]);

  const handleSendCheers = useCallback((mateId: string) => {
    if (cheeredMateIdsRef.current.has(mateId)) return;
    cheeredMateIdsRef.current.add(mateId);
    setRoomMates((prev) =>
      prev.map((m) =>
        m.id === mateId && !m.cheeredByMe
          ? { ...m, cheersCount: m.cheersCount + 1, cheeredByMe: true }
          : m,
      ),
    );
    setWorkspace((prev) => ({
      ...prev,
      momentum: {
        ...prev.momentum,
        cheersSent: prev.momentum.cheersSent + 1,
      },
    }));
    emitPetSignal('cheers');
  }, [emitPetSignal]);

  const handleAddCaffeine = useCallback(
    (drinkType: CaffeineDrinkType, label: string, mg: number, minutesAgo: number) => {
      const clampedMg = clampNumber(mg, 0, MAX_CAFFEINE_MG, 65);
      const clampedAgo = clampNumber(minutesAgo, 0, MAX_MINUTES_AGO, 0);
      setWorkspace((prev) => ({
        ...prev,
        caffeineLogs: [
          {
            id: makeId('caf'),
            drinkType,
            label: sanitizePlainText(label, 32),
            mg: clampedMg,
            consumedAt: Date.now() - clampedAgo * 60_000,
          },
          ...prev.caffeineLogs,
        ].slice(0, 20),
      }));
      emitPetSignal('sip');
    },
    [emitPetSignal],
  );

  const handleRemoveCaffeine = useCallback((id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      caffeineLogs: prev.caffeineLogs.filter((c) => c.id !== id),
    }));
  }, []);

  const handleClearCaffeine = useCallback(() => {
    setWorkspace((prev) => ({ ...prev, caffeineLogs: [] }));
  }, []);

  const handleChangeBedtime = useCallback((targetBedtime: string) => {
    setWorkspace((prev) => ({ ...prev, targetBedtime }));
  }, []);

  const latestDrink = useMemo(() => {
    if (workspace.caffeineLogs.length === 0) return undefined;
    return workspace.caffeineLogs.reduce((latest, entry) =>
      entry.consumedAt > latest.consumedAt ? entry : latest,
    );
  }, [workspace.caffeineLogs]);
  const summaryText = useMemo(
    () =>
      buildSprintSummaryText({
        nickname: workspace.profile.nickname,
        completedSprints: workspace.momentum.sprintsCompleted,
        nudgesCrushed: workspace.momentum.nudgesCrushed,
        swapsCompleted: workspace.momentum.swapsCompleted,
        plannedBreaksTaken: workspace.momentum.plannedBreaksTaken,
        goalLabel: workspace.goal,
        lastDrinkLabel: latestDrink?.label,
        lastDrinkConsumedAtMs: latestDrink?.consumedAt,
        targetBedtime: workspace.targetBedtime,
      }),
    [
      workspace.profile.nickname,
      workspace.momentum.sprintsCompleted,
      workspace.momentum.nudgesCrushed,
      workspace.momentum.swapsCompleted,
      workspace.momentum.plannedBreaksTaken,
      workspace.goal,
      latestDrink,
      workspace.targetBedtime,
    ],
  );

  const activeScene = getSceneForSound(workspace.ambientSound);
  const nextActiveStep = workspace.microSteps.find((s) => !s.done);
  const toolsRef = useRef<HTMLDivElement>(null);

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden flex flex-col transition-colors duration-500 ${
        activeScene.isDarkScene ? 'text-[#FAF8F5]' : 'text-[#2A2E2B]'
      }`}
    >
      <SceneBackdrop activeSound={workspace.ambientSound} />

      {!zenMode && (
        <HeaderBar
          profile={workspace.profile}
          momentum={workspace.momentum}
          summaryText={summaryText}
          isDarkScene={activeScene.isDarkScene}
          onUpdateProfile={handleUpdateProfile}
          onResetWorkspace={handleResetWorkspace}
        />
      )}

      <main
        className={`relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 ${
          zenMode ? 'pb-2' : 'pb-8 space-y-6'
        }`}
      >
        {/* Atmospheric Hero Focus Stage & Bottom Scene Switcher */}
        <HeroFocusStage
          mode={timerMode}
          rewardLabel={rewardLabel}
          secondsLeft={secondsLeft}
          totalSeconds={totalSeconds}
          isRunning={isRunning}
          sprintMinutes={workspace.sprintMinutes}
          plannedBreakArmedMinutes={plannedBreakArmedMinutes}
          ambientSound={workspace.ambientSound}
          ambientVolume={workspace.ambientVolume}
          isMuted={isMuted}
          zenMode={zenMode}
          completionBanner={completionBanner}
          goal={workspace.goal}
          energyLevel={workspace.energyLevel}
          nextStep={nextActiveStep}
          onToggleMode={handleToggleMode}
          onStartPause={handleStartPause}
          onReset={handleResetTimer}
          onAddFiveMinutes={handleAddFiveMinutes}
          onSetDurationMinutes={handleSetDurationMinutes}
          onChangeSound={handleChangeSound}
          onChangeVolume={handleChangeVolume}
          onToggleMute={handleToggleMute}
          onToggleZenMode={handleToggleZenMode}
          onCrushStep={handleCrushStep}
          onChangeEnergy={handleChangeEnergy}
          onOpenSwapDrawer={() => setSwapDrawerOpen(true)}
          onDismissCompletionBanner={() => setCompletionBanner(null)}
          onStartBreak={handleStartBreak}
          onStartNextNudge={handleStartNextNudge}
          onScrollToTools={() =>
            toolsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
        />

        {/* Workspace Tools Dock (hidden in Deep Zen Mode so only essentials stay visible) */}
        {!zenMode && (
          <div
            ref={toolsRef}
            data-scene-theme={activeScene.isDarkScene ? 'dark' : 'light'}
            className="nori-glass-dock rounded-3xl p-3.5 sm:p-5 space-y-4 transition-all duration-500"
          >
          {/* Full Micro-Step Queue & Energy Strip */}
          <NudgeStrip
            energyLevel={workspace.energyLevel}
            goal={workspace.goal}
            microSteps={workspace.microSteps}
            activeTrigger={workspace.activeTrigger}
            onChangeEnergy={handleChangeEnergy}
            onChangeGoal={handleChangeGoal}
            onCrushStep={handleCrushStep}
            onAddStep={handleAddStep}
            onDeleteStep={handleDeleteStep}
            onOpenSwapDrawer={() => setSwapDrawerOpen(true)}
          />

          {/* Responsive Space-Conscious 2-column Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-6 space-y-4">
              <SessionBuilderChat
                messages={workspace.chatHistory}
                isLoading={chatLoading}
                onSendMessage={handleSendMessage}
                onApplyPatch={handleApplyPatch}
              />

              <ParkingLotCard
                items={workspace.parkingLot}
                onAddItem={handleAddParkingItem}
                onToggleDone={handleToggleParkingItem}
                onDeleteItem={handleDeleteParkingItem}
                onPromoteToNudge={handlePromoteParkingToNudge}
              />
            </div>

            <div className="lg:col-span-6 space-y-4">
              <CozySprintRoom
                mode={timerMode}
                rewardLabel={rewardLabel}
                secondsLeft={secondsLeft}
                totalSeconds={totalSeconds}
                isRunning={isRunning}
                sprintMinutes={workspace.sprintMinutes}
                plannedBreakArmedMinutes={plannedBreakArmedMinutes}
                completionBanner={completionBanner}
                profile={workspace.profile}
                goal={workspace.goal}
                energyLevel={workspace.energyLevel}
                roomMates={roomMates}
                onToggleMode={handleToggleMode}
                onStartPause={handleStartPause}
                onReset={handleResetTimer}
                onAddFiveMinutes={handleAddFiveMinutes}
                onSetDurationMinutes={handleSetDurationMinutes}
                onDismissCompletionBanner={() => setCompletionBanner(null)}
                onStartBreak={handleStartBreak}
                onStartNextNudge={handleStartNextNudge}
                onStartPlannedBreakNow={handleStartPlannedBreakNow}
                onArmPlannedBreak={setPlannedBreakArmedMinutes}
                onOpenSwapDrawer={() => setSwapDrawerOpen(true)}
                onSendCheers={handleSendCheers}
              />

              <SipSleepGauge
                caffeineLogs={workspace.caffeineLogs}
                targetBedtime={workspace.targetBedtime}
                windDownChecklist={workspace.windDownChecklist}
                onAddCaffeine={handleAddCaffeine}
                onRemoveCaffeine={handleRemoveCaffeine}
                onClearCaffeine={handleClearCaffeine}
                onChangeBedtime={handleChangeBedtime}
                onToggleWindDownItem={handleToggleWindDownItem}
                onAddWindDownItem={handleAddWindDownItem}
                onResetWindDownChecklist={handleResetWindDownChecklist}
              />
            </div>
          </div>
          </div>
        )}
      </main>

      <DopamineSwapDrawer
        open={swapDrawerOpen}
        onClose={() => setSwapDrawerOpen(false)}
        activeTrigger={workspace.activeTrigger}
        triggerCounts={workspace.triggerCounts}
        onLogTrigger={handleLogTrigger}
        onDoSwap={handleDoSwap}
      />

      {!zenMode && (
        <footer
          className={`relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 py-3 pb-14 text-center text-xs ${
            activeScene.isDarkScene ? 'text-[#FAF8F5]/70' : 'text-[#666E68]'
          }`}
        >
          Nori keeps your notes &amp; session history private in your browser by default. Take one tiny step at a time.
        </footer>
      )}

      <NoriPet
        isDarkScene={activeScene.isDarkScene}
        isSprintRunning={isRunning && timerMode === 'focus'}
        isChatLoading={chatLoading}
        soundVolume={workspace.ambientVolume}
        dopamineCuesEnabled={workspace.dopamineCuesEnabled && !isMuted}
        signal={petSignal}
      />
    </div>
  );
}

export default App;
