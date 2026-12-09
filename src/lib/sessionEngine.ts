import type {
  CaffeineDrinkType,
  CaffeineEventPatch,
  EnergyLevel,
  SessionChatResponse,
  SuggestedSwapPatch,
} from '../types/nori.ts';
import {
  MAX_CAFFEINE_MG,
  MAX_MINUTES_AGO,
  MAX_SPRINT_MINUTES,
  MIN_SPRINT_MINUTES,
  clampNumber,
  normalizeSessionPatch,
  sanitizePlainText,
} from './validation.ts';

interface DrinkMatch {
  type: CaffeineDrinkType;
  mg: number;
  keywords: string[];
}

const DRINK_TABLE: DrinkMatch[] = [
  { type: 'energy_drink', mg: 150, keywords: ['energy drink', 'red bull', 'monster', 'celsius'] },
  { type: 'coffee', mg: 95, keywords: ['coffee', 'cold brew', 'latte', 'americano', 'cappuccino', 'iced coffee'] },
  { type: 'matcha', mg: 70, keywords: ['matcha'] },
  { type: 'espresso', mg: 65, keywords: ['espresso', 'cortado', 'macchiato'] },
  { type: 'chai', mg: 45, keywords: ['chai', 'masala chai'] },
  { type: 'tea', mg: 40, keywords: ['green tea', 'black tea', 'oolong', 'tea'] },
];

const LOW_ENERGY_REGEX =
  /\b(exhausted|drained|tired|sleepy|burnt out|burned out|fried|foggy|low energy|sluggish|wiped|dead|overwhelmed|cant focus|can't focus)\b/;
const HIGH_ENERGY_REGEX =
  /\b(locked in|wired|energized|pumped|sharp|high energy|ready to crush|hyperfocused|motivated|great)\b/;
const DISTRACTION_REGEX =
  /\b(doomscroll|scroll|distracted|restless|tab[\s-]*hop|tiktok|reels|youtube|procrastinat|cant focus|can't focus|bored|avoiding|stuck)\b/;

function detectExplicitEnergy(lower: string): EnergyLevel | null {
  if (LOW_ENERGY_REGEX.test(lower)) return 'low';
  if (HIGH_ENERGY_REGEX.test(lower)) return 'high';
  if (/\b(steady|medium energy|okay energy|alright)\b/.test(lower)) return 'medium';
  return null;
}

function detectExplicitMinutes(lower: string): number | null {
  const minMatch = /(\d{1,3})\s*(min|mins|minute|minutes|m)\b/.exec(lower);
  if (minMatch) {
    return clampNumber(Number(minMatch[1]), MIN_SPRINT_MINUTES, MAX_SPRINT_MINUTES, 25);
  }
  const hrMatch = /(\d+(?:\.\d+)?)\s*(hr|hrs|hour|hours|h)\b/.exec(lower);
  if (hrMatch) {
    return clampNumber(Number(hrMatch[1]) * 60, MIN_SPRINT_MINUTES, MAX_SPRINT_MINUTES, 45);
  }
  if (/\bhalf an hour\b|\bhalf hour\b/.test(lower)) {
    return 30;
  }
  return null;
}

function detectMinutesAgo(segment: string): number {
  const minAgo = /(\d{1,4})\s*(min|mins|minute|minutes)\s*ago\b/.exec(segment);
  if (minAgo) {
    return clampNumber(Number(minAgo[1]), 0, MAX_MINUTES_AGO, 0);
  }
  const hrAgo = /(\d+(?:\.\d+)?)\s*(hr|hrs|hour|hours)\s*ago\b/.exec(segment);
  if (hrAgo) {
    return clampNumber(Number(hrAgo[1]) * 60, 0, MAX_MINUTES_AGO, 60);
  }
  if (/\bhalf an hour ago\b/.test(segment)) return 30;
  if (/\bjust had\b|\bjust drank\b|\bdrinking now\b|\bright now\b/.test(segment)) return 5;
  return 30;
}

function detectCaffeineEvent(lower: string): CaffeineEventPatch | undefined {
  for (const drink of DRINK_TABLE) {
    const matchedKeyword = drink.keywords.find((kw) => lower.includes(kw));
    if (matchedKeyword) {
      const idx = lower.indexOf(matchedKeyword);
      const nearby = lower.slice(Math.max(0, idx - 25), Math.min(lower.length, idx + 55));
      const explicitMg = /(\d{2,3})\s*mg\b/.exec(nearby);
      const mg = explicitMg
        ? clampNumber(Number(explicitMg[1]), 0, MAX_CAFFEINE_MG, drink.mg)
        : drink.mg;
      const minutes_ago = detectMinutesAgo(nearby);
      return {
        drink_type: drink.type,
        mg,
        minutes_ago,
      };
    }
  }
  return undefined;
}

function detectBedtime(lower: string): string | undefined {
  const contextMatch =
    /(?:sleep(?:ing)?|bed(?:time)?|wind\s*down|asleep)\s*(?:at|by|around)?\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/.exec(
      lower,
    );
  const fallbackMatch =
    /\b(\d{1,2}):(\d{2})\s*(am|pm)\b/.exec(lower) ||
    /\b(\d{1,2})\s*(pm|am)\b/.exec(lower);

  const match = contextMatch ?? fallbackMatch;
  if (!match) return undefined;

  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3]?.toLowerCase();

  if (minute < 0 || minute > 59) return undefined;

  if (meridiem === 'pm' && hour >= 1 && hour <= 11) {
    hour += 12;
  } else if (meridiem === 'am' && hour === 12) {
    hour = 0;
  } else if (!meridiem && contextMatch && hour >= 7 && hour <= 11) {
    hour += 12;
  }

  if (hour < 0 || hour > 23) return undefined;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function extractExplicitGoalLabel(raw: string): string | null {
  const cleaned = sanitizePlainText(raw, 200);
  const taskPatterns = [
    /(?:need to|have to|want to|gotta|trying to|plan(?:ning)? to)\s+(?:(?:start|begin|finish|work on|write|study|do|tackle|organize|clean|prep|ship)\s+)?(?:my\s+|the\s+|a\s+)?([^,.!?]+)/i,
    /(?:start(?:ing)?|finish(?:ing)?|work(?:ing)? on|write|writing|study(?:ing)?|organize|clean(?:ing)?|prep(?:ping)?|ship(?:ping)?)\s+(?:my\s+|the\s+|a\s+)?([^,.!?]+)/i,
    /(?:for|about)\s+(?:my\s+|the\s+)?([^,.!?]+)/i,
  ];

  for (const pattern of taskPatterns) {
    const match = pattern.exec(cleaned);
    if (match?.[1]) {
      const candidate = match[1]
        .replace(/\b(before|after|because|and had|had|sleeping|sleep|bedtime)\b.*$/i, '')
        .trim();
      if (candidate.length >= 3 && candidate.length <= 60) {
        return candidate.charAt(0).toUpperCase() + candidate.slice(1);
      }
    }
  }

  if (/\blab report\b/i.test(cleaned)) return 'Lab report';
  if (/\bessay|paper\b/i.test(cleaned)) return 'Writing draft';
  if (/\bexam|quiz|midterm|study|homework|assignment|flashcard\b/i.test(cleaned)) {
    return 'Study review';
  }
  if (/\bcode|coding|bug|feature|project|app\b/i.test(cleaned)) return 'Focused build block';
  if (/\binbox|email|emails\b/i.test(cleaned)) return 'Inbox triage';
  if (/\bclean|tidy|laundry|room|desk\b/i.test(cleaned)) return 'Quick tidy-up';
  if (/\bread|chapter|book|article\b/i.test(cleaned)) return 'Reading block';
  return null;
}

function buildTailoredMicroSteps(goal: string, energy: EnergyLevel): string[] {
  const g = goal.toLowerCase();

  if (/\blab|report|essay|paper|write|draft\b/.test(g)) {
    if (energy === 'low') {
      return [
        `Open your ${g} file and create a blank section header`,
        'List 3 rough bullet points—messy words totally count',
        'Paste any data or quotes you already have into the page',
      ];
    }
    if (energy === 'high') {
      return [
        `Open ${g} and outline the main sections in 2 minutes`,
        'Draft the first complete paragraph without editing',
        'Fill in key supporting details or figures',
        'Review transitions and mark the next stopping point',
      ];
    }
    return [
      `Open your ${g} document and review the prompt`,
      'Write 3 quick bullet points for your opening section',
      'Turn the first bullet into 3 steady sentences',
    ];
  }

  if (/\bstudy|exam|lecture|notes|flashcard|read|homework|math|problem\b/.test(g)) {
    if (energy === 'low') {
      return [
        `Open just one page or slide deck for ${g}`,
        'Skim headings and highlight 2 things that look familiar',
        'Write one tiny question to check before wrapping up',
      ];
    }
    return [
      `Pull up your notes for ${g} and pick one topic`,
      'Work through 2 practice items or key summaries',
      'Jot down 1 takeaway in your own words',
    ];
  }

  if (/\bcode|bug|app|feature|build|project|pr\b/.test(g)) {
    if (energy === 'low') {
      return [
        `Open the project and locate the file for ${g}`,
        'Write one tiny test or TODO comment for the next move',
        'Run the app or test suite once to get a clean baseline',
      ];
    }
    return [
      `Open the target file for ${g} and state the goal`,
      'Implement the smallest working slice first',
      'Verify it passes and leave a clean checkpoint note',
    ];
  }

  if (energy === 'low') {
    return [
      `Open everything you need for ${goal}—nothing else yet`,
      'Spend 2 minutes on the easiest tiny piece',
      'Leave a short breadcrumb note for your future self',
    ];
  }

  if (energy === 'high') {
    return [
      `Define a clear finish line for ${goal}`,
      'Complete the hardest 10-minute chunk first',
      'Wrap up loose ends and verify your progress',
    ];
  }

  return [
    `Set up your workspace for ${goal}`,
    'Finish the first small milestone cleanly',
    'Capture one quick next step before breaking',
  ];
}

function detectSuggestedSwap(lower: string, energy: EnergyLevel): SuggestedSwapPatch | undefined {
  if (DISTRACTION_REGEX.test(lower)) {
    if (energy === 'low') {
      return {
        title: '5 slow breaths away from screens + glass of water',
        category: 'no_screen',
        duration_minutes: 3,
      };
    }
    return {
      title: 'Tidy one small desk spot before starting',
      category: 'tiny_win',
      duration_minutes: 2,
    };
  }
  return undefined;
}

function detectParkingLotItem(raw: string): string | undefined {
  const match =
    /(?:keep thinking about|remind me to|need to remember to|park|save for later|later i want to|also want to look up)\s+([^,.!?]+)/i.exec(
      raw,
    );
  if (!match?.[1]) return undefined;
  const candidate = sanitizePlainText(match[1], 100);
  return candidate.length >= 3 ? candidate : undefined;
}

function pickVariant(seedText: string, options: string[]): string {
  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0;
  }
  return options[hash % options.length] ?? options[0];
}

export function buildDeterministicSessionReply(
  rawMessage: string,
  context?: { energyLevel?: EnergyLevel; targetBedtime?: string },
): SessionChatResponse {
  const cleaned = sanitizePlainText(rawMessage, 600);
  const lower = cleaned.toLowerCase();

  const explicitEnergy = detectExplicitEnergy(lower);
  const explicitMinutes = detectExplicitMinutes(lower);
  const caffeine_event = detectCaffeineEvent(lower);
  const mentionedBedtime = detectBedtime(lower);
  const explicitGoal = extractExplicitGoalLabel(cleaned);
  const suggested_swap = detectSuggestedSwap(lower, explicitEnergy ?? context?.energyLevel ?? 'medium');
  const parking_lot_item = detectParkingLotItem(cleaned);

  const hasSessionSignals = Boolean(
    explicitEnergy ||
      explicitMinutes !== null ||
      caffeine_event ||
      mentionedBedtime ||
      explicitGoal ||
      suggested_swap ||
      parking_lot_item ||
      /\b(session|sprint|focus|timer|plan|start)\b/.test(lower),
  );

  // 1. Conversational greetings (no forced sprint card)
  if (
    !hasSessionSignals &&
    /^(hi|hey|hello|yo|sup|hiya|hola|howdy|good\s+(morning|afternoon|evening)|what'?s\s+up)\b/.test(
      lower,
    )
  ) {
    return {
      reply: pickVariant(lower, [
        "Hey there! Good to have you here. Tell me what you're working on, how your energy feels, or any coffee/chai you've had—and I'll build a gentle session for you.",
        "Hi! Welcome in. Whenever you're ready, share one thing you'd like to start (even for 10 minutes) or ask me anything about focus, caffeine, or winding down.",
      ]),
      source: 'fallback',
    };
  }

  // 2. Help / capabilities Q&A
  if (
    !hasSessionSignals &&
    /\b(what can you do|how do you work|how does nori work|help|features|who are you)\b/.test(lower)
  ) {
    return {
      reply:
        "I'm Nori! Tell me your energy level, what you're trying to start, how much time you have, or what caffeinated drinks you've had, and I'll shape a sprint, micro-step queue, and wind-down curve. You can also ask for a Dopamine Swap or park side-thoughts in the Parking Lot.",
      source: 'fallback',
    };
  }

  // 3. Gratitude / small wins
  if (
    !hasSessionSignals &&
    /\b(thanks|thank you|ty|appreciate it|awesome|cool|nice|great job)\b/.test(lower)
  ) {
    return {
      reply: pickVariant(lower, [
        "You're very welcome! Take things at a comfortable pace—I'm here whenever you want to shape the next block.",
        'Anytime! Even tiny progress counts today. Let me know if you want another gentle nudge or a break timer.',
      ]),
      source: 'fallback',
    };
  }

  // 4. General caffeine / sleep Q&A without a specific drink log
  if (
    !caffeine_event &&
    !explicitGoal &&
    /\b(caffeine|half[\s-]*life|insomnia|sleep|wind\s*down)\b/.test(lower)
  ) {
    return {
      reply:
        'Caffeine has roughly a 5-hour half-life, so half of a cup is still active 5 hours later. You can tap any drink in the Sip & Sleep gauge below and pick your bedtime to see your exact Last Safe Cup cutoff!',
      source: 'fallback',
    };
  }

  // 5. Short/casual/unclear chat with no actionable task/session cues -> friendly conversational prompt
  if (!hasSessionSignals) {
    return {
      reply: pickVariant(lower, [
        `I heard "${cleaned}"—want to tell me a bit more? Share how your energy feels right now or one small task you're eyeing, and we can turn it into an easy 10–25 minute start.`,
        'I am listening! If you want a focus plan, tell me what you need to tackle and how tired or sharp you feel—or hit Dopamine Swap if you just need a 2-minute reset.',
        'Got it! Whenever you want to kick off a session, just tell me the task, how many minutes you have, or any drinks/bedtime you want tracked.',
      ]),
      source: 'fallback',
    };
  }

  // 6. Actionable session/task/mood/caffeine/bedtime response with structured session_patch
  const energy = explicitEnergy ?? context?.energyLevel ?? 'medium';
  const sprint_minutes =
    explicitMinutes !== null
      ? explicitMinutes
      : energy === 'low'
        ? 15
        : energy === 'high'
          ? 35
          : 25;
  const target_bedtime = mentionedBedtime ?? context?.targetBedtime;
  const goal_label = explicitGoal ?? 'Gentle focus session';
  const micro_steps = buildTailoredMicroSteps(goal_label, energy);

  const energyTone =
    energy === 'low'
      ? `Sounds like you've already carried a lot today, so let's keep this extra gentle with a ${sprint_minutes}-minute low-friction start.`
      : energy === 'high'
        ? `Love that momentum—let's channel it into a focused ${sprint_minutes}-minute sprint on ${goal_label}.`
        : `Got it! Let's ease into a steady ${sprint_minutes}-minute sprint on ${goal_label} with small, calm steps.`;

  const extraNote = caffeine_event
    ? ` I've logged your ${caffeine_event.drink_type.replace('_', ' ')} and updated your wind-down curve${mentionedBedtime ? ` toward ${mentionedBedtime}` : ''}.`
    : suggested_swap
      ? ` I also queued a gentle ${suggested_swap.duration_minutes}-minute swap if you want a quick reset first.`
      : mentionedBedtime
        ? ` I've also set your target bedtime to ${mentionedBedtime} so your wind-down gauge stays accurate.`
        : ' Click Start Session whenever you feel ready—zero pressure.';

  return {
    reply: `${energyTone}${extraNote}`,
    session_patch: normalizeSessionPatch({
      energy_level: energy,
      sprint_minutes,
      micro_steps,
      goal_label,
      caffeine_event,
      target_bedtime,
      suggested_swap,
      parking_lot_item,
    }),
    source: 'fallback',
  };
}
