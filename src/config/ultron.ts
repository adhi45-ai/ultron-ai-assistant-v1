import type { AssistantStatus } from "@/lib/types";

export const ULTRON_META = {
  name: "ULTRON",
  subtitle: "Neural Command Interface",
  version: "v1.0.0",
  maxMessageLength: 4000,
  maxHistoryMessages: 24,
  storageKeyMessages: "ultron_conversation_v1",
  storageKeyPrefs: "ultron_preferences_v1",
} as const;

export const STATUS_COPY: Record<
  AssistantStatus,
  {
    label: string;
    shortLabel: string;
    description: string;
  }
> = {
  idle: {
    label: "STANDBY",
    shortLabel: "Standby",
    description: "Ready for voice or text command.",
  },
  listening: {
    label: "LISTENING",
    shortLabel: "Listening",
    description: "Capturing microphone input…",
  },
  thinking: {
    label: "THINKING",
    shortLabel: "Thinking",
    description: "Processing through server AI route…",
  },
  speaking: {
    label: "SPEAKING",
    shortLabel: "Speaking",
    description: "Synthesizing voice response…",
  },
  error: {
    label: "ERROR",
    shortLabel: "Error",
    description: "Action required — inspect diagnostic.",
  },
};

export const QUICK_COMMANDS = [
  {
    label: "System Brief",
    prompt: "Give me a concise briefing of how a modern transformer LLM works.",
  },
  {
    label: "Study Plan",
    prompt: "Build a focused 7-day study plan for Data Structures & Algorithms.",
  },
  {
    label: "Code Help",
    prompt: "Explain async/await vs Promises in TypeScript with a short example.",
  },
  {
    label: "Viva Prep",
    prompt: "Ask me 3 technical viva questions about Next.js App Router and API security.",
  },
] as const;

export const DEFAULT_PREFERENCES = {
  autoSpeak: true,
  speechRate: 1.0,
  speechPitch: 0.92,
  selectedVoiceURI: "",
  soundPulseEnabled: true,
  wakeWordEnabled: false,
};
