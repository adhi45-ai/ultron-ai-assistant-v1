/**
 * Pure wake-word matching and gating utilities for "Hey Ultron".
 * Kept free of browser globals so it can be unit-tested directly in Node.
 */

export const WAKE_PHRASE = "Hey Ultron";
export const WAKE_COOLDOWN_MS = 3000;

/**
 * Matches "Hey Ultron" plus minor Web Speech API phonetic variants
 * (e.g., "hay ultron", "hey altron", "hey ultran") while avoiding
 * overly loose matches that would cause false activations.
 */
const WAKE_WORD_REGEX = /\b(?:hey|hay)\s+(?:ultron|altron|ultran)\b/i;

const WAKE_WORD_RAW_REGEX = /(?:^|[\s,.;:!?])(?:hey|hay)[\s,.;:!?]+(?:ultron|altron|ultran)(?=$|[\s,.;:!?])/i;

export interface WakeWordMatch {
  matched: boolean;
  trailingCommand: string;
}

export function normalizeTranscript(input: string): string {
  return input
    .toLowerCase()
    .replace(/[.,!?;:"'()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchWakeWord(transcript: string): WakeWordMatch {
  const trimmed = transcript.trim();
  if (!trimmed) {
    return { matched: false, trailingCommand: "" };
  }

  const rawMatch = WAKE_WORD_RAW_REGEX.exec(trimmed);
  if (rawMatch && rawMatch.index !== undefined) {
    const afterMatch = trimmed
      .slice(rawMatch.index + rawMatch[0].length)
      .replace(/^[\s,.;:!?-]+/, "")
      .trim();

    return {
      matched: true,
      trailingCommand: afterMatch,
    };
  }

  // Fallback on normalized text for unusual punctuation
  const normalized = normalizeTranscript(trimmed);
  const normMatch = WAKE_WORD_REGEX.exec(normalized);
  if (!normMatch || normMatch.index === undefined) {
    return { matched: false, trailingCommand: "" };
  }

  const trailingCommand = normalized
    .slice(normMatch.index + normMatch[0].length)
    .trim();

  return {
    matched: true,
    trailingCommand,
  };
}

export interface WakeWordGateState {
  enabled: boolean;
  isListeningForCommand: boolean;
  isThinking: boolean;
  isSpeaking: boolean;
  lastTriggeredAt: number;
  now: number;
  cooldownMs?: number;
}

/**
 * Ensures wake-word activation never fires repeatedly while already
 * capturing a question, contacting Groq, speaking aloud, or within cooldown.
 */
export function canTriggerWakeWord(state: WakeWordGateState): boolean {
  if (!state.enabled) return false;
  if (state.isListeningForCommand) return false;
  if (state.isThinking) return false;
  if (state.isSpeaking) return false;

  const cooldown = state.cooldownMs ?? WAKE_COOLDOWN_MS;
  if (state.lastTriggeredAt > 0 && state.now - state.lastTriggeredAt < cooldown) {
    return false;
  }

  return true;
}
