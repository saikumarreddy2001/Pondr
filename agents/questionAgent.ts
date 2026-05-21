import type { GroqMessage } from "@/services/groq";
import { groqChat, isGroqConfigured } from "@/services/groq";
import { QUESTION_AGENT_PROMPT } from "@/constants/prompts";
import type { Message } from "@/types";

export interface QuestionAgentInput {
  history: Message[];
  category: string;
}

const FALLBACK_QUESTIONS = [
  "What's the part of this you keep replaying in your head?",
  "If you fast-forward six months, what does the version you're proud of look like?",
  "What feels true that you haven't said out loud yet?",
  "What would have to be true for the scarier option to be the right one?",
  "What are you afraid you'll regret if you don't decide soon?",
];

function toGroqMessages(history: Message[]): GroqMessage[] {
  return history.map((m) => ({
    role: m.role === "user" ? "user" : "assistant",
    content: m.content,
  }));
}

export async function generateFollowUpQuestion(input: QuestionAgentInput): Promise<string> {
  if (!isGroqConfigured() || input.history.length === 0) {
    const idx = Math.min(input.history.length, FALLBACK_QUESTIONS.length - 1);
    return FALLBACK_QUESTIONS[idx];
  }
  try {
    const text = await groqChat(
      [
        { role: "system", content: QUESTION_AGENT_PROMPT },
        ...toGroqMessages(input.history),
        {
          role: "user",
          content: `Category: ${input.category}. Output exactly one question, no preamble.`,
        },
      ],
      { temperature: 0.7, maxTokens: 120 },
    );
    const cleaned = text.replace(/^["'\s]+|["'\s]+$/g, "");
    if (cleaned.length === 0) {
      return FALLBACK_QUESTIONS[0];
    }
    return cleaned;
  } catch {
    return FALLBACK_QUESTIONS[input.history.length % FALLBACK_QUESTIONS.length];
  }
}
