import { addDays, formatISO } from "date-fns";
import type { ActionPlan, BlindSpot, Message, Priority } from "@/types";
import { groqChatJSON, isGroqConfigured } from "@/services/groq";
import { PLANNER_AGENT_PROMPT } from "@/constants/prompts";

export interface PlannerAgentInput {
  history: Message[];
  category: string;
}

type DraftPlan = Omit<ActionPlan, "id" | "sessionId" | "userId" | "createdAt">;

interface RawActionStep {
  step: string;
  priority: string;
  timeframe: string;
  details: string;
}

interface RawPlan {
  title?: string;
  summary?: string;
  keyInsights?: string[];
  blindSpots?: BlindSpot[];
  actionSteps?: RawActionStep[];
  nextReview?: string;
  successMetric?: string;
}

function normalizePriority(value: string | undefined): Priority {
  const v = (value ?? "").toLowerCase();
  if (v === "high" || v === "medium" || v === "low") return v;
  return "medium";
}

function fallbackPlan(history: Message[], category: string): DraftPlan {
  const firstUser = history.find((m) => m.role === "user")?.content ?? "Your situation";
  const trimmed = firstUser.length > 60 ? `${firstUser.slice(0, 57)}…` : firstUser;
  return {
    title: `Plan: ${trimmed}`,
    summary:
      "We slowed down, mapped the situation, surfaced what you hadn't named, and locked in the next concrete moves. The path forward is small, specific, and yours.",
    keyInsights: [
      "You already know more than you were giving yourself credit for.",
      "The decision feels bigger than it is because it's blended with several smaller ones.",
      "Speed comes from clarity, not from rushing.",
    ],
    blindSpots: [
      {
        item: "Worst case scenario",
        explanation:
          "You haven't fully named the downside. Naming it usually shrinks it and makes the upside obvious.",
      },
      {
        item: "Opportunity cost",
        explanation:
          "Every yes is a no to something else. Make sure you know what you're saying no to.",
      },
    ],
    actionSteps: [
      {
        step: "Write the decision in one sentence",
        priority: "high",
        timeframe: "Today",
        details:
          "If you can't write it in one sentence, you don't have a decision yet — you have a feeling. Force the sentence.",
      },
      {
        step: "Talk to one person who's done it before",
        priority: "medium",
        timeframe: "This week",
        details:
          "Pick someone two steps ahead, not ten. Ask what they wish they'd known one week before they decided.",
      },
      {
        step: "Set a decision deadline and put it on your calendar",
        priority: "medium",
        timeframe: "Within 7 days",
        details:
          "A deadline turns abstract worry into a concrete plan. Pick the date now, even if you change it later.",
      },
    ],
    nextReview: formatISO(addDays(new Date(), 7), { representation: "date" }),
    successMetric: `Two weeks from now, you can describe your ${category} situation calmly and point to the next move with confidence.`,
  };
}

export async function generateActionPlan(input: PlannerAgentInput): Promise<DraftPlan> {
  if (!isGroqConfigured() || input.history.length === 0) {
    return fallbackPlan(input.history, input.category);
  }
  try {
    const raw = await groqChatJSON<RawPlan>(
      [
        { role: "system", content: PLANNER_AGENT_PROMPT },
        ...input.history.map((m) => ({
          role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
          content: m.content,
        })),
        {
          role: "user",
          content: `Category: ${input.category}. Output only the JSON action plan now.`,
        },
      ],
      { temperature: 0.55, maxTokens: 1600 },
    );

    const fallback = fallbackPlan(input.history, input.category);
    const next = raw.nextReview && /\d{4}-\d{2}-\d{2}/.test(raw.nextReview)
      ? raw.nextReview
      : fallback.nextReview;

    return {
      title: (raw.title ?? fallback.title).trim().slice(0, 80),
      summary: (raw.summary ?? fallback.summary).trim(),
      keyInsights:
        Array.isArray(raw.keyInsights) && raw.keyInsights.length > 0
          ? raw.keyInsights.slice(0, 6).map((k) => String(k).trim())
          : fallback.keyInsights,
      blindSpots:
        Array.isArray(raw.blindSpots) && raw.blindSpots.length > 0
          ? raw.blindSpots
              .slice(0, 6)
              .map((b) => ({ item: String(b.item).trim(), explanation: String(b.explanation).trim() }))
          : fallback.blindSpots,
      actionSteps:
        Array.isArray(raw.actionSteps) && raw.actionSteps.length > 0
          ? raw.actionSteps.slice(0, 8).map((s) => ({
              step: String(s.step).trim(),
              priority: normalizePriority(s.priority),
              timeframe: String(s.timeframe ?? "This week").trim(),
              details: String(s.details ?? "").trim(),
            }))
          : fallback.actionSteps,
      nextReview: next,
      successMetric: (raw.successMetric ?? fallback.successMetric).trim(),
    };
  } catch {
    return fallbackPlan(input.history, input.category);
  }
}
