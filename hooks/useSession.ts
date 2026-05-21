import { useCallback, useEffect } from "react";
import { useSessionStore } from "@/store/sessionStore";
import {
  appendMessage,
  completeSession,
  createSession,
  loadSession,
  saveActionPlan,
  updateSession,
} from "@/services/session";
import {
  finalizeSession,
  generateOpening,
  generateSessionTitle,
  nextThinkingTurn,
} from "@/agents/thinkingAgent";
import type { ActionPlan, AIPersonality, Message } from "@/types";
import type { CategoryId } from "@/constants/categories";

interface StartSessionOptions {
  userId: string;
  category: CategoryId;
  seedMessage?: string;
  personality?: AIPersonality;
  userName?: string;
}

export function useSession() {
  const store = useSessionStore();

  const loadById = useCallback(
    async (id: string) => {
      const session = await loadSession(id);
      if (session) {
        store.setActive(session);
      }
      return session;
    },
    [store],
  );

  const startSession = useCallback(
    async (options: StartSessionOptions) => {
      const session = await createSession({
        userId: options.userId,
        category: options.category,
        seedMessage: options.seedMessage,
      });
      store.setActive(session);
      store.setThinking(true);

      const opening = await generateOpening({
        category: options.category,
        personality: options.personality,
        userName: options.userName,
        seedMessage: options.seedMessage,
      });

      const aiMsg = await appendMessage(session.id, {
        role: "assistant",
        content: opening,
      });
      store.appendMessage(aiMsg);
      store.setThinking(false);

      if (options.seedMessage) {
        const t = await generateSessionTitle(options.seedMessage);
        await updateSession(session.id, { title: t });
        store.setTitle(t);
      }

      return session;
    },
    [store],
  );

  const sendUserMessage = useCallback(
    async (content: string, personality?: AIPersonality) => {
      const active = useSessionStore.getState().active;
      if (!active) return null;
      const trimmed = content.trim();
      if (!trimmed) return null;

      const userMsg = await appendMessage(active.id, {
        role: "user",
        content: trimmed,
      });
      store.appendMessage(userMsg);

      const needsTitle =
        active.title === "New thinking session" || active.title.startsWith("Plan: ");

      store.setThinking(true);
      try {
        const history = useSessionStore.getState().active?.messages ?? [];
        const turn = await nextThinkingTurn({
          history,
          category: active.category,
          personality,
        });
        const aiMsg = await appendMessage(active.id, {
          role: "assistant",
          content: turn.reply,
        });
        store.appendMessage(aiMsg);

        if (needsTitle) {
          (async () => {
            try {
              const t = await generateSessionTitle(trimmed);
              await updateSession(active.id, { title: t });
              store.setTitle(t);
            } catch {
              // ignore — title is cosmetic
            }
          })();
        }

        return { aiMsg, turn };
      } finally {
        store.setThinking(false);
      }
    },
    [store],
  );

  const endSessionWithPlan = useCallback(async (): Promise<ActionPlan | null> => {
    const active = useSessionStore.getState().active;
    if (!active) return null;
    store.setThinking(true);
    try {
      const draft = await finalizeSession({
        history: active.messages,
        category: active.category,
      });
      const elapsed = store.elapsedSeconds();
      await completeSession(active.id, elapsed, "completed");
      const plan = await saveActionPlan(active.id, draft, active.userId);
      store.setActionPlan(plan);
      store.setStatus("completed");
      return plan;
    } finally {
      store.setThinking(false);
    }
  }, [store]);

  const renameSession = useCallback(
    async (title: string) => {
      const active = useSessionStore.getState().active;
      if (!active) return;
      await updateSession(active.id, { title });
      store.setTitle(title);
    },
    [store],
  );

  useEffect(() => {
    return () => {
      // store cleanup happens on screen unmount via reset
    };
  }, []);

  return {
    active: store.active,
    isThinking: store.isThinking,
    isSpeaking: store.isSpeaking,
    voiceMode: store.voiceMode,
    messages: store.active?.messages ?? ([] as Message[]),
    toggleVoiceMode: store.toggleVoiceMode,
    setVoiceMode: store.setVoiceMode,
    setSpeaking: store.setSpeaking,
    elapsedSeconds: store.elapsedSeconds,
    loadById,
    startSession,
    sendUserMessage,
    endSessionWithPlan,
    renameSession,
    reset: store.reset,
  };
}
