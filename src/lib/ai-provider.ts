import type { AIProviderName, ChatApiRequest } from "@/lib/types";

const ULTRON_SYSTEM_PROMPT =
  "You are ULTRON, a sharp, calm, futuristic personal AI voice assistant built for a college software engineering project. " +
  "Be accurate, helpful, and direct. Keep answers well-structured and concise so they read cleanly on screen and sound natural when spoken aloud, " +
  "unless the user asks for deep detail or code.";

const GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
const OPENAI_CHAT_COMPLETIONS_URL = "https://api.openai.com/v1/chat/completions";
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const REQUEST_TIMEOUT_MS = 30_000;

export interface ResolvedProvider {
  provider: AIProviderName;
  model: string | null;
  availableProviders: {
    groq: boolean;
    openai: boolean;
  };
}

export class ProviderConfigError extends Error {
  readonly code = "API_KEY_MISSING" as const;
  readonly hint: string;

  constructor(message: string, hint: string) {
    super(message);
    this.name = "ProviderConfigError";
    this.hint = hint;
  }
}

export class ProviderRequestError extends Error {
  readonly code: "INVALID_API_KEY" | "PROVIDER_ERROR";
  readonly status: number;
  readonly hint?: string;

  constructor(
    message: string,
    status = 502,
    code: "INVALID_API_KEY" | "PROVIDER_ERROR" = "PROVIDER_ERROR",
    hint?: string
  ) {
    super(message);
    this.name = "ProviderRequestError";
    this.status = status;
    this.code = code;
    this.hint = hint;
  }
}

function assertServerSide(): void {
  if (typeof window !== "undefined") {
    throw new Error("ai-provider must only execute on the server.");
  }
}

function redactSecret(text: string, secret: string): string {
  if (!secret || !text.includes(secret)) return text;
  return text.split(secret).join("[REDACTED]");
}

/**
 * Inspects server environment variables to determine which AI provider is active.
 * Never returns API key contents.
 */
export function resolveAIProvider(): ResolvedProvider {
  assertServerSide();

  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim());
  const forced = process.env.AI_PROVIDER?.trim().toLowerCase();

  let provider: AIProviderName = "none";

  if (forced === "groq") {
    provider = hasGroq ? "groq" : "none";
  } else if (forced === "openai") {
    provider = hasOpenAI ? "openai" : "none";
  } else if (hasGroq) {
    provider = "groq";
  } else if (hasOpenAI) {
    provider = "openai";
  }

  let model: string | null = null;
  if (provider === "groq") {
    model = process.env.GROQ_MODEL?.trim() || null;
  } else if (provider === "openai") {
    model = process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
  }

  return {
    provider,
    model,
    availableProviders: {
      groq: hasGroq,
      openai: hasOpenAI,
    },
  };
}

interface OpenAICompatibleConfig {
  providerLabel: string;
  endpoint: string;
  keyEnvVar: string;
  modelEnvVar: string;
}

async function callOpenAICompatible(
  messages: ChatApiRequest["messages"],
  model: string,
  apiKey: string,
  config: OpenAICompatibleConfig
): Promise<string> {
  let response: Response;

  try {
    response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: ULTRON_SYSTEM_PROMPT },
          ...messages,
        ],
        temperature: 0.7,
        max_tokens: 1024,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    const errName = (err as { name?: string })?.name;
    if (errName === "TimeoutError" || errName === "AbortError") {
      throw new ProviderRequestError(
        `${config.providerLabel} API request timed out after ${REQUEST_TIMEOUT_MS / 1000}s.`,
        504,
        "PROVIDER_ERROR",
        `Retry your request or verify ${config.providerLabel} API availability.`
      );
    }

    throw new ProviderRequestError(
      `Unable to reach the ${config.providerLabel} API.`,
      502,
      "PROVIDER_ERROR",
      "Check the server's internet connection and try again."
    );
  }

  if (!response.ok) {
    let detail = `${config.providerLabel} API returned HTTP ${response.status}.`;
    try {
      const errorJson = (await response.json()) as {
        error?: { message?: string };
      };
      if (errorJson?.error?.message) {
        detail = redactSecret(errorJson.error.message, apiKey);
      }
    } catch {
      // Keep default HTTP detail
    }

    if (response.status === 401 || response.status === 403) {
      throw new ProviderRequestError(
        `Invalid ${config.providerLabel} API key or insufficient permissions. ${detail}`,
        response.status,
        "INVALID_API_KEY",
        `Verify ${config.keyEnvVar} in .env.local and restart the Next.js server.`
      );
    }

    if (response.status === 429) {
      throw new ProviderRequestError(
        detail,
        429,
        "PROVIDER_ERROR",
        `You hit a ${config.providerLabel} rate limit or quota. Wait briefly and try again.`
      );
    }

    if (response.status === 400 || response.status === 404) {
      throw new ProviderRequestError(
        detail,
        response.status,
        "PROVIDER_ERROR",
        `Verify ${config.modelEnvVar} in .env.local is a valid, active model name.`
      );
    }

    throw new ProviderRequestError(
      detail,
      response.status >= 400 && response.status < 500 ? response.status : 502,
      "PROVIDER_ERROR",
      `Verify ${config.keyEnvVar}, ${config.modelEnvVar}, and your ${config.providerLabel} quota in .env.local.`
    );
  }

  let data: {
    choices?: Array<{
      message?: { content?: string };
    }>;
  };

  try {
    data = (await response.json()) as typeof data;
  } catch {
    throw new ProviderRequestError(
      `${config.providerLabel} returned an invalid JSON response.`,
      502,
      "PROVIDER_ERROR"
    );
  }

  const text = data.choices?.[0]?.message?.content?.trim();

  if (!text) {
    throw new ProviderRequestError(
      `${config.providerLabel} returned an empty response.`,
      502,
      "PROVIDER_ERROR"
    );
  }

  return text;
}

async function callGroq(
  messages: ChatApiRequest["messages"],
  model: string,
  apiKey: string
): Promise<string> {
  return callOpenAICompatible(messages, model, apiKey, {
    providerLabel: "Groq",
    endpoint: GROQ_CHAT_COMPLETIONS_URL,
    keyEnvVar: "GROQ_API_KEY",
    modelEnvVar: "GROQ_MODEL",
  });
}

async function callOpenAI(
  messages: ChatApiRequest["messages"],
  model: string,
  apiKey: string
): Promise<string> {
  return callOpenAICompatible(messages, model, apiKey, {
    providerLabel: "OpenAI",
    endpoint: OPENAI_CHAT_COMPLETIONS_URL,
    keyEnvVar: "OPENAI_API_KEY",
    modelEnvVar: "OPENAI_MODEL",
  });
}

export async function generateAIReply(messages: ChatApiRequest["messages"]): Promise<{
  reply: string;
  provider: Exclude<AIProviderName, "none">;
  model: string;
  latencyMs: number;
}> {
  assertServerSide();

  const config = resolveAIProvider();
  if (config.provider === "none") {
    throw new ProviderConfigError(
      "GROQ_API_KEY is not configured on the server.",
      "Add GROQ_API_KEY and GROQ_MODEL to .env.local, then restart the Next.js server."
    );
  }

  if (config.provider === "groq") {
    const apiKey = process.env.GROQ_API_KEY?.trim() ?? "";
    if (!apiKey) {
      throw new ProviderConfigError(
        "GROQ_API_KEY is missing or empty.",
        "Set GROQ_API_KEY in .env.local and restart the Next.js server."
      );
    }

    if (!config.model) {
      throw new ProviderConfigError(
        "GROQ_MODEL is not configured on the server.",
        "Set GROQ_MODEL in .env.local and restart the Next.js server."
      );
    }

    const startedAt = Date.now();
    const reply = await callGroq(messages, config.model, apiKey);
    return {
      reply,
      provider: "groq",
      model: config.model,
      latencyMs: Date.now() - startedAt,
    };
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim() ?? "";
  if (!apiKey) {
    throw new ProviderConfigError(
      "OPENAI_API_KEY is missing or empty.",
      "Set OPENAI_API_KEY in .env.local and restart the Next.js server."
    );
  }

  const model = config.model ?? DEFAULT_OPENAI_MODEL;
  const startedAt = Date.now();
  const reply = await callOpenAI(messages, model, apiKey);
  return {
    reply,
    provider: "openai",
    model,
    latencyMs: Date.now() - startedAt,
  };
}
