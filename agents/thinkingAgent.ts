import type { GroqMessage } from "@/services/groq";
import { groqChat, isGroqConfigured, GROQ_FAST_MODEL } from "@/services/groq";
import {
  formatTavilyForLLM,
  isTavilyConfigured,
  tavilySearch,
} from "@/services/tavily";
import {
  ASSISTANT_SYSTEM_PROMPT,
  THINKING_SYSTEM_PROMPT,
  TITLE_GENERATOR_PROMPT,
} from "@/constants/prompts";
import type { ActionPlan, AIPersonality, Message } from "@/types";
import { CATEGORY_MAP, type CategoryId } from "@/constants/categories";
import { generateFollowUpQuestion } from "./questionAgent";
import { generateActionPlan } from "./plannerAgent";
import { detectBlindspots } from "./blindspotAgent";

function detectSearchTopic(text: string): "general" | "news" | "finance" {
  const t = text.toLowerCase();
  if (/\b(stock|share price|market|nasdaq|nifty|sensex|s&p|exchange rate|crypto|bitcoin|ethereum|btc|eth|usd|inr|eur|gbp|forex|invest)\b/.test(t)) {
    return "finance";
  }
  if (/\b(news|headline|breaking|happened|announced|released|launched|election|war|crisis)\b/.test(t)) {
    return "news";
  }
  return "general";
}

function detectTimeRange(text: string): "day" | "week" | "month" | undefined {
  const t = text.toLowerCase();
  if (/\b(today|tonight|tomorrow|right now|currently|now)\b/.test(t)) return "day";
  if (/\bthis week\b/.test(t)) return "week";
  if (/\bthis month\b/.test(t)) return "month";
  return undefined;
}

async function injectWebContext(
  systemPrompt: string,
  userQuery: string,
): Promise<string> {
  if (!isTavilyConfigured()) return systemPrompt;
  try {
    if (typeof console !== "undefined") {
      console.log(`[search] querying Tavily for: "${userQuery.slice(0, 100)}"`);
    }
    const topic = detectSearchTopic(userQuery);
    const timeRange = detectTimeRange(userQuery);
    const result = await tavilySearch(userQuery, {
      searchDepth: "basic",
      maxResults: 5,
      includeAnswer: true,
      topic,
      timeRange,
    });
    if (typeof console !== "undefined") {
      console.log(`[search] got ${result.results?.length ?? 0} results, answer=${result.answer ? "yes" : "no"}`);
    }
    const formatted = formatTavilyForLLM(result);
    return `${systemPrompt}\n\n========== LIVE WEB SEARCH RESULTS (use these to answer the user's most recent question; cite a source naturally) ==========\n${formatted}\n========== end search results ==========\n\nIMPORTANT: Use the search results above to give the user a specific, factual answer. Do not say "I don't have real-time data". Do not ask coaching follow-up questions.`;
  } catch (e) {
    if (typeof console !== "undefined") {
      console.warn("[search] Tavily failed (continuing without it):", (e as Error).message);
    }
    return systemPrompt;
  }
}

export const MAX_QUESTIONS = 5;

export interface ThinkingTurnInput {
  history: Message[];
  category: CategoryId;
  personality?: AIPersonality;
}

export interface ThinkingTurnResult {
  reply: string;
  questionNumber: number;
  shouldOfferPlan: boolean;
}

function personalityHint(personality: AIPersonality | undefined): string {
  switch (personality) {
    case "friend":
      return "Lean warm and casual, like a trusted friend who happens to think clearly.";
    case "analyst":
      return "Lean precise and analytical. Name tradeoffs. Quantify when you can.";
    case "coach":
    default:
      return "Lean coach mode: warm, direct, asks great questions, never preachy.";
  }
}

function countUserMessages(history: Message[]): number {
  return history.filter((m) => m.role === "user").length;
}

function toGroq(history: Message[]): GroqMessage[] {
  return history.map((m) => ({
    role: m.role === "user" ? "user" : "assistant",
    content: m.content,
  }));
}

function fallbackTurn(
  history: Message[],
  _category: CategoryId,
  reason: string,
): ThinkingTurnResult {
  const questionNumber = countUserMessages(history);
  const shouldOfferPlan = questionNumber >= MAX_QUESTIONS - 1;
  const isRateLimit = /429|rate limit/i.test(reason);
  const message = isRateLimit
    ? `I'm being rate-limited by the AI provider right now. Please wait a few seconds and try again. (Free Groq tier has a per-minute cap — usually clears in 30-60 seconds.)`
    : `Sorry — I couldn't reach my brain just now (${reason}). Please try again in a moment. If it keeps happening, check your internet and your Groq API key in .env.`;
  return {
    reply: message,
    questionNumber: questionNumber + 1,
    shouldOfferPlan,
  };
}

function truncate(s: string, n: number): string {
  const t = s.trim().replace(/\s+/g, " ");
  return t.length <= n ? t : `${t.slice(0, n - 1)}…`;
}

const FACTUAL_PATTERNS = [
  /\b(weather|forecast|temperature|rain|snow|humidity|wind|climate)\b/i,
  /\b(stock|share price|market|nasdaq|nifty|sensex|s&p|exchange rate|crypto|bitcoin|ethereum|usd|inr|eur|gbp)\b/i,
  /\b(score|scores|won|winner|win|final|finals|match|game|games|playoff|championship|standings|trophy|cup|league|tournament|ipl|nba|nfl|fifa|world cup|cricket)\b/i,
  /\b(news|headline|breaking|happened|announce|announced|release|released|launch|launched|update|updates)\b/i,
  /\b(today|tonight|tomorrow|yesterday|right now|currently|now|this week|this month|this year|latest|recent|recently)\b/i,
  /\b(who('?s| is| was| are)|what('?s| is| are| was| were)|when (did|is|was|will)|where (is|are|was|were)|how (much|many|tall|old|far|big|long|fast))\b/i,
  /\b(translate|convert|calculate|spell|define|definition of|meaning of)\b/i,
  /\b(president|prime minister|ceo|capital of|population of|currency of|time in|timezone)\b/i,
];

const THINKING_CUES = [
  /\b(should i|i should|i'm thinking|i'm torn|i don't know if|i can't decide|stuck|conflicted|overwhelmed)\b/i,
  /\b(i feel|i've been feeling|i'm feeling|been struggling|been thinking about|keeps coming up)\b/i,
  /\b(my (boss|partner|wife|husband|girlfriend|boyfriend|friend|family|mom|dad|kids?|team))\b/i,
];

function looksFactual(text: string): boolean {
  const t = text.trim();
  if (t.length === 0) return false;
  if (THINKING_CUES.some((re) => re.test(t))) return false;
  if (FACTUAL_PATTERNS.some((re) => re.test(t))) return true;
  if (/\?\s*$/.test(t) && t.length < 200) return true;
  return false;
}

const LIVE_DATA_PATTERNS = [
  /\b(today|tonight|tomorrow|yesterday|right now|currently|now|this week|this month|this year|latest|recent|recently|live)\b/i,
  /\b(weather|forecast|temperature|rain|snow|humidity|wind|climate)\b/i,
  /\b(stock|share price|market|nasdaq|nifty|sensex|s&p|exchange rate|crypto|bitcoin|ethereum|btc|eth|price|rate)\b/i,
  /\b(score|scores|won|winner|final|finals|match|game|playoff|championship|standings|ipl|nba|nfl|fifa|world cup)\b/i,
  /\b(news|headline|breaking|happened|announced|released|launched)\b/i,
  /\b(president|prime minister|ceo|elected|election|won the)\b/i,
];

function needsLiveData(text: string): boolean {
  const t = text.trim();
  if (t.length === 0) return false;
  return LIVE_DATA_PATTERNS.some((re) => re.test(t));
}

function lastUserMessage(history: Message[]): string {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role === "user") return history[i].content;
  }
  return "";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractRetryAfterSeconds(body: unknown): number | null {
  if (!body || typeof body !== "object") return null;
  const obj = body as { error?: { message?: string } };
  const msg = obj?.error?.message ?? "";
  // Groq's 429 message contains "Please try again in 12.345s"
  const m = /try again in ([\d.]+)s/i.exec(msg);
  if (m) {
    const seconds = parseFloat(m[1]);
    if (Number.isFinite(seconds)) return Math.min(Math.max(seconds, 1), 60);
  }
  return null;
}

async function callGroqWithRetry(
  messages: GroqMessage[],
  opts: { temperature: number; maxTokens: number; model?: string },
  label: string,
): Promise<string> {
  let lastErr: Error | null = null;
  const MAX_ATTEMPTS = 3;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const reply = await groqChat(messages, opts);
      if (reply && reply.trim().length > 0) return reply.trim();
      lastErr = new Error("empty response from model");
    } catch (e) {
      lastErr = e as Error;
      const status = (e as { status?: number }).status;
      const body = (e as { body?: unknown }).body;
      if (typeof console !== "undefined") {
        console.warn(
          `[${label}] groq attempt ${attempt}/${MAX_ATTEMPTS} failed: ${lastErr.message}${
            status ? ` (status=${status})` : ""
          }`,
        );
      }
      if (status === 401 || status === 403) break;
      if (attempt < MAX_ATTEMPTS) {
        let waitMs = 800 * attempt;
        if (status === 429) {
          const retryAfter = extractRetryAfterSeconds(body);
          waitMs = retryAfter ? retryAfter * 1000 + 250 : 4000 * attempt;
          if (typeof console !== "undefined") {
            console.log(`[${label}] 429 rate-limited, waiting ${Math.round(waitMs / 1000)}s before retry…`);
          }
        }
        await sleep(waitMs);
      }
    }
  }
  throw lastErr ?? new Error("groq call failed");
}

export async function nextThinkingTurn(input: ThinkingTurnInput): Promise<ThinkingTurnResult> {
  const questionNumber = countUserMessages(input.history);
  const shouldOfferPlan = questionNumber >= MAX_QUESTIONS - 1;

  if (!isGroqConfigured()) {
    return fallbackTurn(input.history, input.category, "Groq API key missing in .env");
  }

  const cat = CATEGORY_MAP[input.category];
  const latest = lastUserMessage(input.history);
  const hasThinkingCues = THINKING_CUES.some((re) => re.test(latest));
  const isGeneralCategory = input.category === "general";
  const useAssistantMode = isGeneralCategory ? !hasThinkingCues : looksFactual(latest);
  const shouldSearch = useAssistantMode && needsLiveData(latest);

  let baseSystem: string;
  if (useAssistantMode) {
    baseSystem = `${ASSISTANT_SYSTEM_PROMPT}\n\nContext (do not mention to user):\n- The user picked the "${cat.label}" entry point.\n- Personality voice: ${personalityHint(input.personality)}\n- This is message #${questionNumber + 1} in the thread.\n\nReminder: the user is asking a direct question. Answer it directly, factually, and in 1–4 sentences. Cite a source naturally if you used web search results. Do NOT respond with coaching language like "I got it, let me slow down" or "tell me more" — they're not asking for that.`;
  } else {
    const modeHint = `Default to THINKING-PARTNER MODE: reflect what you heard in one sentence, then ask ONE focused open-ended question. ${shouldOfferPlan ? `You've heard enough to draft an action plan — end your reply by inviting them to tap "I'm done thinking" when they're ready, and ask one final focused question.` : "Keep going one question at a time."} If they pivot to a factual aside mid-thread, briefly answer it and return to the thinking thread.`;
    baseSystem = `${THINKING_SYSTEM_PROMPT}\n\nSession context (do not mention to user):\n- Category they picked: ${cat.label} — ${cat.description}\n- Personality: ${personalityHint(input.personality)}\n- Messages from user so far: ${questionNumber}\n\nFor THIS turn:\n${modeHint}`;
  }

  if (typeof console !== "undefined") {
    console.log(
      `[thinkingAgent] turn=${questionNumber + 1} category=${input.category} mode=${useAssistantMode ? "ASSISTANT" : "THINKING"} willSearch=${shouldSearch} latest="${latest.slice(0, 80)}"`,
    );
  }

  const systemPrompt = shouldSearch
    ? await injectWebContext(baseSystem, latest)
    : baseSystem;

  try {
    const reply = await callGroqWithRetry(
      [{ role: "system", content: systemPrompt }, ...toGroq(input.history)],
      {
        temperature: useAssistantMode ? 0.4 : 0.7,
        maxTokens: 500,
        model: GROQ_FAST_MODEL,
      },
      "thinkingAgent",
    );
    if (typeof console !== "undefined") {
      console.log(`[thinkingAgent] reply (${reply.length} chars): ${reply.slice(0, 160).replace(/\s+/g, " ")}`);
    }
    return {
      reply,
      questionNumber: questionNumber + 1,
      shouldOfferPlan,
    };
  } catch (e) {
    return fallbackTurn(input.history, input.category, (e as Error).message);
  }
}

export interface GenerateOpeningInput {
  category: CategoryId;
  personality?: AIPersonality;
  userName?: string;
  seedMessage?: string;
}

export async function generateOpening(input: GenerateOpeningInput): Promise<string> {
  const cat = CATEGORY_MAP[input.category];
  const isGeneralCategory = input.category === "general";
  if (!isGroqConfigured()) {
    const name = input.userName ? `, ${input.userName}` : "";
    return isGeneralCategory
      ? `Hey${name}! Ask me anything — weather, news, scores, prices, definitions, how-tos, you name it. I can pull live info from the web too.`
      : `Hey${name}. I'm here — ask me anything, or share what's on your mind. ${cat.label} is on the table, but we can go wherever.`;
  }
  const systemPrompt = isGeneralCategory
    ? `${ASSISTANT_SYSTEM_PROMPT}\n\nThis is the FIRST message of a new "Ask anything" session. The user has not asked anything yet. Personality voice: ${personalityHint(input.personality)}. Write a SHORT 1-2 sentence greeting (no more) that invites them to ask anything — facts, live info, weather, news, scores, prices, definitions, translations, code. DO NOT call any tools yet. DO NOT ask "what's on your mind" or offer to "think through" anything. Just a quick friendly opener.`
    : `${THINKING_SYSTEM_PROMPT}\n\nThis is the FIRST message of a new session. The user picked the category "${cat.label}" (${cat.description}) but they might just want to ask a question, not work through a decision. Personality directive: ${personalityHint(input.personality)}. Greet them in 1 short sentence, then invite them to either share what's on their mind OR ask you anything. Keep the whole greeting under 3 sentences total. Don't push them toward "thinking through a problem" if it might just be a question.`;
  try {
    const reply = await callGroqWithRetry(
      [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: input.seedMessage
            ? `I want to think through: ${input.seedMessage}`
            : "I'm ready to start.",
        },
      ],
      { temperature: 0.8, maxTokens: 200, model: GROQ_FAST_MODEL },
      "opening",
    );
    if (reply && reply.length > 0) return reply;
  } catch (e) {
    if (typeof console !== "undefined") {
      console.warn("[opening] failed, using static greeting:", (e as Error).message);
    }
  }
  const name = input.userName ? `, ${input.userName}` : "";
  return isGeneralCategory
    ? `Hey${name}! Ask me anything — facts, live info, weather, news, scores, prices, you name it.`
    : `Hey${name}. I'm here — ask me anything, or share what's on your mind.`;
}

export async function generateSessionTitle(firstMessage: string): Promise<string> {
  const baseFallback = truncate(firstMessage, 48) || "Thinking session";
  if (!isGroqConfigured()) return baseFallback;
  try {
    const text = await groqChat(
      [
        { role: "system", content: TITLE_GENERATOR_PROMPT },
        { role: "user", content: firstMessage },
      ],
      { temperature: 0.4, maxTokens: 30, model: GROQ_FAST_MODEL },
    );
    const cleaned = text.replace(/^["'\s]+|["'\.\s]+$/g, "");
    return cleaned.length > 0 ? cleaned.slice(0, 60) : baseFallback;
  } catch {
    return baseFallback;
  }
}

export interface FinalizeSessionInput {
  history: Message[];
  category: CategoryId;
}

export async function finalizeSession(
  input: FinalizeSessionInput,
): Promise<Omit<ActionPlan, "id" | "sessionId" | "userId" | "createdAt">> {
  const [plan, blindSpots] = await Promise.all([
    generateActionPlan({ history: input.history, category: input.category }),
    detectBlindspots({ history: input.history }),
  ]);
  const merged = {
    ...plan,
    blindSpots: mergeBlindSpots(plan.blindSpots, blindSpots),
  };
  return merged;
}

function mergeBlindSpots(
  a: ActionPlan["blindSpots"],
  b: ActionPlan["blindSpots"],
): ActionPlan["blindSpots"] {
  const seen = new Set<string>();
  const out: ActionPlan["blindSpots"] = [];
  for (const item of [...a, ...b]) {
    const key = item.item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= 5) break;
  }
  return out;
}

export { generateFollowUpQuestion };
