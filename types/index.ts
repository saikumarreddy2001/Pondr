import type { CategoryId } from "@/constants/categories";

export type Priority = "high" | "medium" | "low";

export type SessionStatus = "active" | "completed" | "abandoned";
export type SessionOutcome = "resolved" | "in_progress" | "action_taken";

export type AIPersonality = "coach" | "friend" | "analyst";

export interface UserProfile {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  aiPersonality: AIPersonality;
  voiceSpeed: number;
  streakCount: number;
  totalSessions: number;
  memberSince: string;
}

export interface Message {
  id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  audioUrl?: string | null;
  createdAt: string;
}

export interface Session {
  id: string;
  userId: string;
  title: string;
  category: CategoryId;
  status: SessionStatus;
  outcome?: SessionOutcome;
  durationSeconds: number;
  messageCount: number;
  createdAt: string;
  completedAt: string | null;
  messages: Message[];
  actionPlan?: ActionPlan | null;
}

export interface BlindSpot {
  item: string;
  explanation: string;
}

export interface ActionStep {
  step: string;
  priority: Priority;
  timeframe: string;
  details: string;
  completed?: boolean;
}

export interface ActionPlan {
  id: string;
  sessionId: string;
  userId: string;
  title: string;
  summary: string;
  keyInsights: string[];
  blindSpots: BlindSpot[];
  actionSteps: ActionStep[];
  nextReview: string;
  successMetric: string;
  createdAt: string;
}

export interface InsightCard {
  id: string;
  title: string;
  body: string;
  icon: string;
  tone: "primary" | "secondary" | "accent" | "success";
}

export interface HeatmapDay {
  date: string;
  count: number;
}

export interface CategoryBreakdown {
  category: CategoryId;
  count: number;
  percent: number;
}

export interface InsightsSnapshot {
  heatmap: HeatmapDay[];
  categoryBreakdown: CategoryBreakdown[];
  insightCards: InsightCard[];
  monthlySummary: string;
  streakDays: number;
}
