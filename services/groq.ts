const GROQ_BASE_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_TRANSCRIPTIONS_URL = "https://api.groq.com/openai/v1/audio/transcriptions";

// Heavy reasoning model — used for structured JSON outputs (action plans, blind spots, titles).
// Has stricter rate limits on the free tier (~6k TPM), so we only use it for rare, batch-y calls.
export const GROQ_REASONING_MODEL = "llama-3.3-70b-versatile";

// Fast small model — used for the live conversation. Much higher rate limits (~30k TPM on free),
// sub-second responses, and plenty smart for chat + Tavily-augmented Q&A (since the facts come
// from search results we inject into the prompt, the model just has to summarize them).
export const GROQ_FAST_MODEL = "llama-3.1-8b-instant";

// Default for ad-hoc calls — keep the heavy one so JSON outputs stay reliable. Chat overrides this.
const DEFAULT_MODEL = GROQ_REASONING_MODEL;
const DEFAULT_TRANSCRIBE_MODEL = "whisper-large-v3-turbo";

export interface GroqMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  name?: string;
  tool_calls?: GroqToolCall[];
  tool_call_id?: string;
}

export interface GroqToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export interface GroqTool {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface GroqOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  responseFormat?: "text" | "json_object";
  tools?: GroqTool[];
  toolChoice?: "auto" | "none" | "required";
  signal?: AbortSignal;
}

export interface GroqError extends Error {
  status?: number;
  body?: unknown;
}

export interface GroqRawMessage {
  content: string | null;
  tool_calls?: GroqToolCall[];
  role: string;
}

function getApiKey(): string | null {
  const k = process.env.EXPO_PUBLIC_GROQ_API_KEY;
  if (!k || k.trim().length === 0) return null;
  return k.trim();
}

export function isGroqConfigured(): boolean {
  return getApiKey() !== null;
}

export async function groqChatRaw(
  messages: GroqMessage[],
  options: GroqOptions = {},
): Promise<GroqRawMessage> {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw Object.assign(new Error("Groq API key missing. Add EXPO_PUBLIC_GROQ_API_KEY to your .env."), {
      status: 0,
    }) as GroqError;
  }

  const body: Record<string, unknown> = {
    model: options.model ?? DEFAULT_MODEL,
    messages,
    temperature: options.temperature ?? 0.7,
    max_tokens: options.maxTokens ?? 1024,
  };
  if (options.responseFormat === "json_object") {
    body.response_format = { type: "json_object" };
  }
  if (options.tools && options.tools.length > 0) {
    body.tools = options.tools;
    body.tool_choice = options.toolChoice ?? "auto";
  }

  let res: Response;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  if (options.signal) {
    options.signal.addEventListener("abort", () => controller.abort());
  }
  try {
    res = await fetch(GROQ_BASE_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    const e = err as Error;
    const msg =
      e.name === "AbortError" ? "Groq request timed out after 30s." : `Groq network error: ${e.message}`;
    throw Object.assign(new Error(msg), { status: 0 }) as GroqError;
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    let payload: unknown = null;
    let detail = "";
    try {
      payload = await res.json();
      if (payload && typeof payload === "object") {
        const obj = payload as { error?: { message?: string } | string; message?: string };
        if (typeof obj.error === "string") detail = obj.error;
        else if (obj.error && typeof obj.error.message === "string") detail = obj.error.message;
        else if (typeof obj.message === "string") detail = obj.message;
      }
    } catch {
      try {
        detail = await res.text();
      } catch {
        // ignore
      }
    }
    if (typeof console !== "undefined") {
      console.warn("[groq.chat] failed", res.status, res.statusText, payload ?? detail);
    }
    const err: GroqError = Object.assign(
      new Error(
        `Groq API ${res.status}${detail ? ` — ${detail.slice(0, 200)}` : ` ${res.statusText}`}`,
      ),
      { status: res.status, body: payload },
    );
    throw err;
  }

  const data = (await res.json()) as {
    choices?: {
      message?: {
        content?: string | null;
        role?: string;
        tool_calls?: GroqToolCall[];
      };
    }[];
  };
  const msg = data?.choices?.[0]?.message;
  return {
    content: msg?.content ?? null,
    tool_calls: msg?.tool_calls,
    role: msg?.role ?? "assistant",
  };
}

export async function groqChat(
  messages: GroqMessage[],
  options: GroqOptions = {},
): Promise<string> {
  const msg = await groqChatRaw(messages, options);
  return (msg.content ?? "").trim();
}

export async function groqChatJSON<T>(
  messages: GroqMessage[],
  options: Omit<GroqOptions, "responseFormat"> = {},
): Promise<T> {
  const raw = await groqChat(messages, { ...options, responseFormat: "json_object" });
  return safeJSON<T>(raw);
}

export interface TranscribeOptions {
  model?: string;
  language?: string;
  signal?: AbortSignal;
}

export async function transcribeAudio(
  fileUri: string,
  options: TranscribeOptions = {},
): Promise<string> {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw Object.assign(new Error("Groq API key missing — can't transcribe voice."), {
      status: 0,
    }) as GroqError;
  }
  if (!fileUri) {
    throw new Error("No audio file to transcribe.");
  }

  const lower = fileUri.toLowerCase();
  let name = "recording.m4a";
  let type = "audio/m4a";
  if (lower.endsWith(".caf")) {
    name = "recording.caf";
    type = "audio/x-caf";
  } else if (lower.endsWith(".wav")) {
    name = "recording.wav";
    type = "audio/wav";
  } else if (lower.endsWith(".mp4")) {
    name = "recording.mp4";
    type = "audio/mp4";
  } else if (lower.endsWith(".mp3")) {
    name = "recording.mp3";
    type = "audio/mpeg";
  } else if (lower.endsWith(".webm")) {
    name = "recording.webm";
    type = "audio/webm";
  }

  const form = new FormData();
  const isWeb =
    typeof window !== "undefined" &&
    typeof window.document !== "undefined" &&
    (fileUri.startsWith("blob:") || fileUri.startsWith("http"));
  if (isWeb) {
    // Browser: fetch the blob behind the URI and append a real Blob to the form.
    // React Native's {uri, name, type} shape is not understood by browsers.
    try {
      const blob = await fetch(fileUri).then((r) => r.blob());
      form.append("file", blob, name);
    } catch (e) {
      throw new Error(
        `Failed to load recorded audio blob for upload: ${(e as Error).message}`,
      );
    }
  } else {
    form.append("file", {
      uri: fileUri,
      name,
      type,
    } as unknown as Blob);
  }
  form.append("model", options.model ?? DEFAULT_TRANSCRIBE_MODEL);
  if (options.language) {
    form.append("language", options.language);
  } else {
    form.append("language", "en");
  }
  form.append("response_format", "json");
  form.append("temperature", "0");

  let res: Response;
  try {
    res = await fetch(GROQ_TRANSCRIPTIONS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        // Let fetch set the multipart boundary itself.
      },
      body: form as unknown as BodyInit,
      signal: options.signal,
    });
  } catch (err) {
    const e = err as Error;
    throw Object.assign(new Error(`Groq transcribe network error: ${e.message}`), {
      status: 0,
    }) as GroqError;
  }

  if (!res.ok) {
    let payload: unknown = null;
    let detail = "";
    try {
      payload = await res.json();
      if (payload && typeof payload === "object") {
        const obj = payload as { error?: { message?: string } | string; message?: string };
        if (typeof obj.error === "string") detail = obj.error;
        else if (obj.error && typeof obj.error.message === "string") detail = obj.error.message;
        else if (typeof obj.message === "string") detail = obj.message;
      }
    } catch {
      try {
        detail = await res.text();
      } catch {
        // ignore
      }
    }
    if (typeof console !== "undefined") {
      console.warn("[groq.transcribe] failed", res.status, res.statusText, payload ?? detail);
    }
    throw Object.assign(
      new Error(
        `Groq transcribe ${res.status}${detail ? ` — ${detail.slice(0, 200)}` : ` ${res.statusText}`}`,
      ),
      { status: res.status, body: payload },
    ) as GroqError;
  }

  const data = (await res.json()) as { text?: string };
  return (data.text ?? "").trim();
}

export function safeJSON<T>(raw: string): T {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const first = candidate.indexOf("{");
    const last = candidate.lastIndexOf("}");
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(candidate.slice(first, last + 1)) as T;
      } catch (e) {
        throw new Error(`Failed to parse JSON from model output: ${(e as Error).message}`);
      }
    }
    throw new Error("Model output did not contain JSON.");
  }
}
