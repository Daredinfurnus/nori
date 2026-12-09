import type { EnergyLevel, SessionChatResponse } from '../types/nori.ts';
import { buildDeterministicSessionReply } from './sessionEngine.ts';
import { normalizeSessionChatResponse, sanitizePlainText, MAX_CHAT_MESSAGE_CHARS } from './validation.ts';

export async function requestNoriSession(params: {
  message: string;
  sessionId: string;
  energyLevel: EnergyLevel;
  targetBedtime: string;
  history?: Array<{ role: 'user' | 'nori'; text: string }>;
}): Promise<SessionChatResponse> {
  const cleanMessage = sanitizePlainText(params.message, MAX_CHAT_MESSAGE_CHARS);

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return buildDeterministicSessionReply(cleanMessage, {
      energyLevel: params.energyLevel,
      targetBedtime: params.targetBedtime,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);

  try {
    const response = await fetch('/api/session-chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Nori-Session': params.sessionId,
      },
      body: JSON.stringify({
        message: cleanMessage,
        sessionId: params.sessionId,
        history: params.history?.slice(-6),
        context: {
          energyLevel: params.energyLevel,
          targetBedtime: params.targetBedtime,
        },
      }),
      signal: controller.signal,
    });

    // Rate limited (429) or backend unavailable -> transparent local fallback
    if (response.status === 429 || !response.ok) {
      return buildDeterministicSessionReply(cleanMessage, {
        energyLevel: params.energyLevel,
        targetBedtime: params.targetBedtime,
      });
    }

    const data: unknown = await response.json();
    const source =
      typeof data === 'object' &&
      data !== null &&
      'source' in data &&
      (data.source === 'gemini' || data.source === 'groq' || data.source === 'fallback')
        ? data.source
        : 'fallback';

    const normalized = normalizeSessionChatResponse(data, source);
    if (normalized) {
      return normalized;
    }
  } catch {
    // Offline, aborted, or network failure -> deterministic fallback
  } finally {
    clearTimeout(timer);
  }

  return buildDeterministicSessionReply(cleanMessage, {
    energyLevel: params.energyLevel,
    targetBedtime: params.targetBedtime,
  });
}
