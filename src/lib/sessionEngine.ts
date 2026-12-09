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

function detectEnergy(lower: string, fallback: EnergyLevel = 'medium'): EnergyLevel {
  if (
    /\b(exhausted|drained|tired|sleepy|burnt out|burned out|fried|foggy|low energy|sluggish|wiped|dead|overwhelmed|cant focus|can't focus)\b/.test(
      lower,
    )
  ) {
    return 'low';
  }
  if (
    /\b(locked in|wired|energized|pumped|sharp|high energy|ready to crush|hyperfocused|motivated|great)\b/.test(
      lower,
    )
  ) {
    return 'high';
  }
  return fallback;
}

function detectSprintMinutes(lower: string, energy: EnergyLevel): number {
  const minMatch = /(\d{1,3})\s*(min|mins|minute|minutes)\b/.exec(lower);
  if (minMatch) {
    return clampNumber(Number(minMatch[1]), MIN_SPRINT_MINUTES, MAX_SPRINT_MINUTES, 25);
  }
  const hrMatch = /(\d+(?:\.\d+)?)\s*(hr|hrs|hour|hours)\b/.exec(lower);
  if (hrMatch) {
    return clampNumber(Number(hrMatch[1]) * 60, MIN_SPRINT_MINUTES, MAX_SPRINT_MINUTES, 45);
  }
  if (/\bhalf an hour\b|\bhalf hour\b/.test(lower)) {
    return 30;
  }
  if (energy === 'low') return 15;
  if (energy === 'high') return 35;
  return 25;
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
  // Match phrases like "sleeping at 11:30 PM", "bed at 11pm", "sleep by 23:30"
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
    // "sleeping at 11" usually means 23:00
    hour += 12;
  }

  if (hour < 0 || hour > 23) return undefined;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function extractGoalLabel(raw: string): string {
  const cleaned = sanitizePlainText(raw, 200);
  const taskPatterns = [
    /(?:need to|have to|want to|gotta|trying to)\s+(?:(?:start|begin|finish|work on|write|study|do|tackle)\s+)?(?:my\s+|the\s+|a\s+)?([^,.!?]+)/i,
    /(?:start(?:ing)?|finish(?:ing)?|work(?:ing)? on|write|study(?:ing)?)\s+(?:my\s+|the\s+|a\s+)?([^,.!?]+)/i,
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
  if (/\bexam|quiz|midterm|study\b/i.test(cleaned)) return 'Study review';
  if (/\bcode|coding|bug|feature|project\b/i.test(cleaned)) return 'Focused build block';
  if (/\binbox|email|emails\b/i.test(cleaned)) return 'Inbox triage';
  return 'Gentle focus session';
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
  if (
    /\b(doomscroll|scroll|distracted|restless|tab[\s-]*hop|tiktok|reels|youtube|procrastinat|cant focus|can't focus|bored)\b/.test(
      lower,
    )
  ) {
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

export function buildDeterministicSessionReply(
  rawMessage: string,
  context?: { energyLevel?: EnergyLevel; targetBedtime?: string },
): SessionChatResponse {
  const cleaned = sanitizePlainText(rawMessage, 600);
  const lower = cleaned.toLowerCase();

  const energy = detectEnergy(lower, context?.energyLevel ?? 'medium');
  const sprint_minutes = detectSprintMinutes(lower, energy);
  const caffeine_event = detectCaffeineEvent(lower);
  const target_bedtime = detectBedtime(lower) ?? context?.targetBedtime;
  const goal_label = extractGoalLabel(cleaned);
  const micro_steps = buildTailoredMicroSteps(goal_label, energy);
  const suggested_swap = detectSuggestedSwap(lower, energy);
  const parking_lot_item = detectParkingLotItem(cleaned);

  const energyTone =
    energy === 'low'
      ? `Sounds like you've already carried a lot today, so let's keep this extra gentle with a ${sprint_minutes}-minute low-friction start.`
      : energy === 'high'
        ? `Love that momentum—let's channel it into a focused ${sprint_minutes}-minute sprint on ${goal_label}.`
        : `Got it! Let's ease into a steady ${sprint_minutes}-minute sprint on ${goal_label} with small, calm steps.`;

  const extraNote = caffeine_event
    ? ` I've logged your ${caffeine_event.drink_type.replace('_', ' ')} and updated your wind-down curve${target_bedtime ? ` toward ${target_bedtime}` : ''}.`
    : suggested_swap
      ? ` I also queued a gentle ${suggested_swap.duration_minutes}-minute swap if you want a quick reset first.`
      : target_bedtime
        ? ` I've also set your target bedtime to ${target_bedtime} so your wind-down gauge stays accurate.`
        : ' Click Start Session whenever you feel ready—zero pressure.';

  const reply = `${energyTone}${extraNote}`;

  return {
    reply,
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
