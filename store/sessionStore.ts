import { create } from "zustand";
import type { ActionPlan, Message, Session, SessionStatus } from "@/types";
import type { CategoryId } from "@/constants/categories";

interface SessionState {
  active: Session | null;
  isThinking: boolean;
  isSpeaking: boolean;
  voiceMode: boolean;
  startedAt: number | null;

  setActive: (s: Session | null) => void;
  appendMessage: (m: Message) => void;
  replaceMessages: (m: Message[]) => void;
  setThinking: (v: boolean) => void;
  setSpeaking: (v: boolean) => void;
  toggleVoiceMode: () => void;
  setVoiceMode: (v: boolean) => void;
  setTitle: (title: string) => void;
  setActionPlan: (plan: ActionPlan | null) => void;
  setStatus: (status: SessionStatus) => void;
  reset: () => void;
  startTimer: () => void;
  elapsedSeconds: () => number;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  active: null,
  isThinking: false,
  isSpeaking: false,
  voiceMode: true,
  startedAt: null,

  setActive: (s) =>
    set({
      active: s,
      startedAt: s ? Date.now() : null,
    }),
  appendMessage: (m) =>
    set((state) => {
      if (!state.active) return state;
      const messages = [...state.active.messages, m];
      return {
        active: {
          ...state.active,
          messages,
          messageCount: messages.length,
        },
      };
    }),
  replaceMessages: (messages) =>
    set((state) =>
      state.active
        ? {
            active: {
              ...state.active,
              messages,
              messageCount: messages.length,
            },
          }
        : state,
    ),
  setThinking: (v) => set({ isThinking: v }),
  setSpeaking: (v) => set({ isSpeaking: v }),
  toggleVoiceMode: () => set((state) => ({ voiceMode: !state.voiceMode })),
  setVoiceMode: (v) => set({ voiceMode: v }),
  setTitle: (title) =>
    set((state) =>
      state.active ? { active: { ...state.active, title } } : state,
    ),
  setActionPlan: (plan) =>
    set((state) =>
      state.active ? { active: { ...state.active, actionPlan: plan } } : state,
    ),
  setStatus: (status) =>
    set((state) =>
      state.active ? { active: { ...state.active, status } } : state,
    ),
  reset: () =>
    set({
      active: null,
      isThinking: false,
      isSpeaking: false,
      voiceMode: true,
      startedAt: null,
    }),
  startTimer: () => set({ startedAt: Date.now() }),
  elapsedSeconds: () => {
    const t = get().startedAt;
    if (!t) return 0;
    return Math.max(0, Math.floor((Date.now() - t) / 1000));
  },
}));

export interface NewSessionDraft {
  category: CategoryId;
  seedMessage?: string;
}
