export type AssistantStatus =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "error";

export type MessageRole = "user" | "assistant" | "system";

export type AIProviderName = "groq" | "openai" | "none";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  provider?: Exclude<AIProviderName, "none">;
  model?: string;
  latencyMs?: number;
  errorCode?: ApiErrorCode;
  isError?: boolean;
}

export type ApiErrorCode =
  | "API_KEY_MISSING"
  | "INVALID_API_KEY"
  | "INVALID_REQUEST"
  | "PROVIDER_ERROR"
  | "NETWORK_ERROR"
  | "ABORTED";

export interface ChatApiRequest {
  messages: Array<{
    role: "user" | "assistant";
    content: string;
  }>;
}

export interface ChatApiSuccessResponse {
  reply: string;
  provider: Exclude<AIProviderName, "none">;
  model: string;
  latencyMs: number;
}

export interface ChatApiErrorResponse {
  error: string;
  code: ApiErrorCode;
  hint?: string;
}

export interface SystemStatusResponse {
  configured: boolean;
  provider: AIProviderName;
  model: string | null;
  availableProviders: {
    groq: boolean;
    openai: boolean;
  };
  timestamp: string;
}

export type WakeWordStatus =
  | "off"
  | "requesting"
  | "armed"
  | "paused"
  | "triggered"
  | "error"
  | "unsupported";

export type MicPermissionState =
  | "unknown"
  | "granted"
  | "denied"
  | "prompt"
  | "unsupported";

export interface UltronPreferences {
  autoSpeak: boolean;
  speechRate: number;
  speechPitch: number;
  selectedVoiceURI: string;
  soundPulseEnabled: boolean;
  wakeWordEnabled: boolean;
}
