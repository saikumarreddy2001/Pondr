import { format, subDays, parseISO, startOfDay, differenceInCalendarDays } from "date-fns";
import type {
  CategoryBreakdown,
  HeatmapDay,
  InsightCard,
  InsightsSnapshot,
  Session,
} from "@/types";
import { CATEGORY_MAP, type CategoryId } from "@/constants/categories";
import { groqChat, isGroqConfigured } from "./groq";
import { INSIGHTS_AGENT_PROMPT } from "@/constants/prompts";

export function buildHeatmap(sessions: Session[], days = 84): HeatmapDay[] {
  const counts = new Map<string, number>();
  for (const s of sessions) {
    const day = format(parseISO(s.createdAt), "yyyy-MM-dd");
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const today = startOfDay(new Date());
  const out: HeatmapDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = subDays(today, i);
    const key = format(d, "yyyy-MM-dd");
    out.push({ date: key, count: counts.get(key) ?? 0 });
  }
  return out;
}

export function buildCategoryBreakdown(sessions: Session[]): CategoryBreakdown[] {
  if (sessions.length === 0) return [];
  const counts = new Map<CategoryId, number>();
  for (const s of sessions) {
    counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
  }
  const total = sessions.length;
  const items: CategoryBreakdown[] = [];
  counts.forEach((count, category) => {
    items.push({ category, count, percent: Math.round((count / total) * 100) });
  });
  return items.sort((a, b) => b.count - a.count);
}

export function computeStreak(sessions: Session[]): number {
  if (sessions.length === 0) return 0;
  const days = new Set(
    sessions.map((s) => format(parseISO(s.createdAt), "yyyy-MM-dd")),
  );
  let streak = 0;
  let cursor = startOfDay(new Date());
  while (days.has(format(cursor, "yyyy-MM-dd"))) {
    streak += 1;
    cursor = subDays(cursor, 1);
  }
  return streak;
}

export function sessionsThisWeek(sessions: Session[]): number {
  const weekAgo = subDays(new Date(), 7);
  return sessions.filter((s) => parseISO(s.createdAt) >= weekAgo).length;
}

export function decisionsMade(sessions: Session[]): number {
  return sessions.filter((s) => s.status === "completed" || s.actionPlan).length;
}

function pickInsightCards(sessions: Session[]): InsightCard[] {
  const cards: InsightCard[] = [];
  if (sessions.length === 0) {
    cards.push({
      id: "start",
      title: "Start your first session",
      body: "Once you've thought through a few problems, Pondr will surface patterns you'd never notice on your own.",
      icon: "sparkles",
      tone: "primary",
    });
    return cards;
  }

  const morningCount = sessions.filter((s) => {
    const h = parseISO(s.createdAt).getHours();
    return h >= 5 && h < 12;
  }).length;
  const eveningCount = sessions.filter((s) => {
    const h = parseISO(s.createdAt).getHours();
    return h >= 18 || h < 5;
  }).length;
  if (morningCount > eveningCount) {
    cards.push({
      id: "morning",
      title: "You think clearer in the mornings",
      body: `You've done ${morningCount} of your sessions before noon. Your action plans land better when you decide early.`,
      icon: "sunny",
      tone: "accent",
    });
  } else if (eveningCount > morningCount) {
    cards.push({
      id: "evening",
      title: "Evenings are when you process",
      body: `${eveningCount} sessions after 6pm. Use the morning to act on what evening-you decided.`,
      icon: "moon",
      tone: "secondary",
    });
  }

  const breakdown = buildCategoryBreakdown(sessions);
  if (breakdown.length > 0) {
    const top = breakdown[0];
    const meta = CATEGORY_MAP[top.category];
    cards.push({
      id: `top-${top.category}`,
      title: `${meta.label} is on your mind`,
      body: `${top.percent}% of your recent sessions are about ${meta.label.toLowerCase()}. That's worth a deeper look.`,
      icon: "compass",
      tone: "primary",
    });
  }

  const completed = sessions.filter((s) => s.actionPlan).length;
  if (completed > 0) {
    cards.push({
      id: "completed",
      title: `${completed} action plan${completed === 1 ? "" : "s"} this month`,
      body: "Each plan is a decision you stopped postponing. Momentum is the point.",
      icon: "checkmark-done",
      tone: "success",
    });
  }

  const streak = computeStreak(sessions);
  if (streak >= 2) {
    cards.push({
      id: "streak",
      title: `${streak}-day thinking streak`,
      body: "Streaks build the muscle. Even a 5-minute check-in keeps it alive.",
      icon: "flame",
      tone: "accent",
    });
  }

  return cards.slice(0, 4);
}

function fallbackMonthlySummary(sessions: Session[]): string {
  if (sessions.length === 0) {
    return "You haven't run a session yet this month. Your future self is waiting for the first one — start with whatever is loudest in your head right now.";
  }
  const breakdown = buildCategoryBreakdown(sessions);
  const topCat = breakdown[0] ? CATEGORY_MAP[breakdown[0].category].label.toLowerCase() : "your life";
  const completed = sessions.filter((s) => s.actionPlan).length;
  return `This month you've taken ${sessions.length} session${sessions.length === 1 ? "" : "s"} and shipped ${completed} action plan${completed === 1 ? "" : "s"}, mostly around ${topCat}. The pattern is clear: when you slow down to ask better questions, the next move shows up faster. Keep noticing what you avoid — that's usually where the next breakthrough is.`;
}

async function generateMonthlySummary(sessions: Session[]): Promise<string> {
  if (!isGroqConfigured() || sessions.length === 0) {
    return fallbackMonthlySummary(sessions);
  }
  const breakdown = buildCategoryBreakdown(sessions);
  const topCategories = breakdown
    .slice(0, 3)
    .map((b) => `${CATEGORY_MAP[b.category].label} (${b.percent}%)`)
    .join(", ");
  const recentTitles = sessions
    .slice(0, 8)
    .map((s) => `- ${s.title}`)
    .join("\n");
  const completed = sessions.filter((s) => s.actionPlan).length;

  try {
    const text = await groqChat(
      [
        { role: "system", content: INSIGHTS_AGENT_PROMPT },
        {
          role: "user",
          content: `Session count: ${sessions.length}\nCompleted action plans: ${completed}\nTop categories: ${topCategories}\nRecent session titles:\n${recentTitles}`,
        },
      ],
      { temperature: 0.6, maxTokens: 220 },
    );
    if (text && text.length > 0) return text;
  } catch {
    // fall through
  }
  return fallbackMonthlySummary(sessions);
}

export async function buildInsightsSnapshot(sessions: Session[]): Promise<InsightsSnapshot> {
  const heatmap = buildHeatmap(sessions);
  const categoryBreakdown = buildCategoryBreakdown(sessions);
  const insightCards = pickInsightCards(sessions);
  const monthlySummary = await generateMonthlySummary(sessions);
  const streakDays = computeStreak(sessions);
  return { heatmap, categoryBreakdown, insightCards, monthlySummary, streakDays };
}

export function daysSince(iso: string): number {
  return differenceInCalendarDays(new Date(), parseISO(iso));
}
