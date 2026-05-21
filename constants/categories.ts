export type CategoryId =
  | "general"
  | "career"
  | "finance"
  | "business"
  | "relationships"
  | "creative"
  | "personal"
  | "quick"
  | "other";

export interface Category {
  id: CategoryId;
  label: string;
  emoji: string;
  color: string;
  accent: string;
  description: string;
  starters: string[];
}

export const CATEGORIES: Category[] = [
  {
    id: "general",
    label: "Ask anything",
    emoji: "🌐",
    color: "#3B82F6",
    accent: "#60A5FA",
    description: "Quick questions, facts, live info, web search.",
    starters: [
      "What's the weather in Kansas right now?",
      "Who won the latest IPL final?",
      "Give me a quick summary of today's tech news.",
      "What's the current price of Bitcoin in USD?",
      "Translate 'good morning' to Japanese.",
    ],
  },
  {
    id: "career",
    label: "Career",
    emoji: "🎯",
    color: "#7C3AED",
    accent: "#A78BFA",
    description: "Roles, promotions, and pivots.",
    starters: [
      "I'm thinking about leaving my job, but I'm scared of the risk.",
      "Should I take this promotion that doubles my workload?",
      "I feel stuck in my career and don't know my next move.",
    ],
  },
  {
    id: "finance",
    label: "Finance",
    emoji: "💰",
    color: "#10B981",
    accent: "#34D399",
    description: "Money, investing, big purchases.",
    starters: [
      "Should I pay off debt aggressively or invest the difference?",
      "I'm thinking about buying a house — am I ready?",
      "How do I rethink my budget for the next year?",
    ],
  },
  {
    id: "business",
    label: "Business",
    emoji: "💼",
    color: "#06B6D4",
    accent: "#22D3EE",
    description: "Startups, strategy, growth.",
    starters: [
      "Should I quit my job to work on my startup full time?",
      "How do I price my product without leaving money on the table?",
      "I'm not sure if I should pivot or push harder on this idea.",
    ],
  },
  {
    id: "relationships",
    label: "Relationships",
    emoji: "❤️",
    color: "#EF4444",
    accent: "#F87171",
    description: "Family, friends, partners.",
    starters: [
      "There's tension in my relationship and I can't pinpoint why.",
      "How do I have a hard conversation with someone I love?",
      "I'm reconsidering a friendship that drains me.",
    ],
  },
  {
    id: "creative",
    label: "Creative",
    emoji: "🎨",
    color: "#F59E0B",
    accent: "#FBBF24",
    description: "Projects, art, ideas.",
    starters: [
      "I have a creative block and don't know how to break it.",
      "Should I share this project publicly or refine it more?",
      "What's keeping me from finishing what I've started?",
    ],
  },
  {
    id: "personal",
    label: "Personal",
    emoji: "🧘",
    color: "#8B5CF6",
    accent: "#C4B5FD",
    description: "Habits, wellbeing, identity.",
    starters: [
      "I want to change a habit but keep slipping back.",
      "I feel off lately and can't name what's wrong.",
      "What's one thing I should focus on this season of life?",
    ],
  },
  {
    id: "quick",
    label: "Quick Decision",
    emoji: "⚡",
    color: "#06B6D4",
    accent: "#67E8F9",
    description: "Decide fast, with clarity.",
    starters: [
      "I have to make a decision today and want to think it through.",
      "Help me pick between two options I'm stuck between.",
      "Give me a 5-minute decision framework for this.",
    ],
  },
  {
    id: "other",
    label: "Other",
    emoji: "🔮",
    color: "#9CA3AF",
    accent: "#D1D5DB",
    description: "Anything else on your mind.",
    starters: [
      "I just need to think out loud — start me off.",
      "Help me untangle something I've been sitting with.",
      "I'm not sure how to label this, but it's been on my mind.",
    ],
  },
];

export const CATEGORY_MAP: Record<CategoryId, Category> = CATEGORIES.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<CategoryId, Category>,
);

export interface PlanTier {
  id: "free" | "pro";
  name: string;
  priceMonthly: number;
  priceYearly: number;
  features: string[];
  limits: {
    sessionsPerWeek: number | "unlimited";
    historyDays: number | "unlimited";
    premiumVoices: boolean;
    exportPdf: boolean;
    priorityAi: boolean;
  };
}

export const PLAN_TIERS: PlanTier[] = [
  {
    id: "free",
    name: "Pondr Free",
    priceMonthly: 0,
    priceYearly: 0,
    features: [
      "3 sessions per week",
      "Voice mode (basic)",
      "Action plans",
      "7-day history",
    ],
    limits: {
      sessionsPerWeek: 3,
      historyDays: 7,
      premiumVoices: false,
      exportPdf: false,
      priorityAi: false,
    },
  },
  {
    id: "pro",
    name: "Pondr Pro",
    priceMonthly: 9.99,
    priceYearly: 59.99,
    features: [
      "Unlimited sessions",
      "Premium ElevenLabs voices",
      "Full history & search",
      "Advanced insights",
      "Export to PDF",
      "Priority AI (faster responses)",
    ],
    limits: {
      sessionsPerWeek: "unlimited",
      historyDays: "unlimited",
      premiumVoices: true,
      exportPdf: true,
      priorityAi: true,
    },
  },
];
