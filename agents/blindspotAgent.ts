import type { BlindSpot, Message } from "@/types";
import { groqChatJSON, isGroqConfigured } from "@/services/groq";
import { BLINDSPOT_AGENT_PROMPT } from "@/constants/prompts";

export interface BlindspotAgentInput {
  history: Message[];
}

interface BlindspotPayload {
  blindSpots: BlindSpot[];
}

const FALLBACK_BLINDSPOTS: BlindSpot[] = [
  {
    item: "Worst case scenario",
    explanation:
      "You haven't named what 'this goes badly' actually looks like. Naming it shrinks the fear and reveals what's actually recoverable.",
  },
  {
    item: "Opportunity cost",
    explanation:
      "Whatever you say yes to means saying no to something else. What does choosing this close the door on?",
  },
  {
    item: "Who else this affects",
    explanation:
      "The decision is yours, but other people will live with it. Whose perspective have you not yet asked for?",
  },
  {
    item: "Reversibility",
    explanation:
      "Is this a one-way door or a two-way door? Two-way doors deserve faster decisions than you're giving them.",
  },
];

export async function detectBlindspots(input: BlindspotAgentInput): Promise<BlindSpot[]> {
  if (!isGroqConfigured() || input.history.length === 0) {
    return FALLBACK_BLINDSPOTS.slice(0, 3);
  }
  try {
    const data = await groqChatJSON<BlindspotPayload>(
      [
        { role: "system", content: BLINDSPOT_AGENT_PROMPT },
        ...input.history.map((m) => ({
          role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
          content: m.content,
        })),
        { role: "user", content: "Now output the JSON of blind spots only." },
      ],
      { temperature: 0.5, maxTokens: 800 },
    );
    if (!data.blindSpots || data.blindSpots.length === 0) {
      return FALLBACK_BLINDSPOTS.slice(0, 3);
    }
    return data.blindSpots.slice(0, 6);
  } catch {
    return FALLBACK_BLINDSPOTS.slice(0, 3);
  }
}
