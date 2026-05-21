import { useCallback, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import {
  getCurrentSession,
  signInWithEmail,
  signOut as supabaseSignOut,
  signUpWithEmail,
  isSupabaseConfigured,
} from "@/services/supabase";
import { getProfile, saveProfile } from "@/services/session";
import type { UserProfile } from "@/types";

const LOCAL_AUTH_KEY = "pondr:localAuth";

export interface AuthState {
  ready: boolean;
  userId: string | null;
  email: string | null;
  profile: UserProfile | null;
}

interface LocalAuth {
  userId: string;
  email: string | null;
  fullName: string;
}

interface AuthStore extends AuthState {
  setState: (patch: Partial<AuthState>) => void;
}

const useAuthStore = create<AuthStore>((set) => ({
  ready: false,
  userId: null,
  email: null,
  profile: null,
  setState: (patch) => set(patch),
}));

function defaultProfile(userId: string, fullName: string): UserProfile {
  return {
    id: userId,
    fullName,
    avatarUrl: null,
    aiPersonality: "coach",
    voiceSpeed: 1.0,
    streakCount: 0,
    totalSessions: 0,
    memberSince: new Date().toISOString(),
  };
}

async function readLocalAuth(): Promise<LocalAuth | null> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_AUTH_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LocalAuth;
  } catch {
    return null;
  }
}

async function writeLocalAuth(auth: LocalAuth): Promise<void> {
  await AsyncStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(auth));
}

async function clearLocalAuth(): Promise<void> {
  await AsyncStorage.removeItem(LOCAL_AUTH_KEY);
}

let bootstrapped = false;

async function bootstrap(): Promise<void> {
  if (bootstrapped) return;
  bootstrapped = true;
  const set = useAuthStore.getState().setState;
  try {
    if (isSupabaseConfigured()) {
      const session = await getCurrentSession();
      if (session) {
        const profile =
          (await getProfile()) ?? defaultProfile(session.userId, session.email ?? "Friend");
        set({ ready: true, userId: session.userId, email: session.email, profile });
        return;
      }
    }
    const local = await readLocalAuth();
    if (local) {
      const profile =
        (await getProfile()) ?? defaultProfile(local.userId, local.fullName);
      set({ ready: true, userId: local.userId, email: local.email, profile });
      return;
    }
    set({ ready: true, userId: null, email: null, profile: null });
  } catch {
    set({ ready: true, userId: null, email: null, profile: null });
  }
}

export function useAuth() {
  const state = useAuthStore((s) => ({
    ready: s.ready,
    userId: s.userId,
    email: s.email,
    profile: s.profile,
  }));

  useEffect(() => {
    void bootstrap();
  }, []);

  const refresh = useCallback(async () => {
    bootstrapped = false;
    await bootstrap();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const set = useAuthStore.getState().setState;
    if (isSupabaseConfigured()) {
      const session = await signInWithEmail({ email, password });
      const profile =
        (await getProfile()) ?? defaultProfile(session.userId, email.split("@")[0] ?? "Friend");
      await saveProfile(profile);
      set({ ready: true, userId: session.userId, email: session.email, profile });
      return;
    }
    const userId = `local-${Date.now()}`;
    const fullName = email.split("@")[0] ?? "Friend";
    const profile = defaultProfile(userId, fullName);
    await saveProfile(profile);
    await writeLocalAuth({ userId, email, fullName });
    set({ ready: true, userId, email, profile });
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, fullName: string) => {
      const set = useAuthStore.getState().setState;
      if (isSupabaseConfigured()) {
        const session = await signUpWithEmail({ email, password, fullName });
        const profile = defaultProfile(session.userId, fullName);
        await saveProfile(profile);
        set({ ready: true, userId: session.userId, email: session.email, profile });
        return;
      }
      const userId = `local-${Date.now()}`;
      const profile = defaultProfile(userId, fullName);
      await saveProfile(profile);
      await writeLocalAuth({ userId, email, fullName });
      set({ ready: true, userId, email, profile });
    },
    [],
  );

  const signOut = useCallback(async () => {
    const set = useAuthStore.getState().setState;
    try {
      if (isSupabaseConfigured()) {
        await supabaseSignOut();
      }
      await clearLocalAuth();
    } finally {
      set({ ready: true, userId: null, email: null, profile: null });
    }
  }, []);

  const updateProfile = useCallback(async (patch: Partial<UserProfile>) => {
    const current = useAuthStore.getState();
    if (!current.profile) return;
    const next = { ...current.profile, ...patch };
    await saveProfile(next);
    current.setState({ profile: next });
  }, []);

  return { ...state, signIn, signUp, signOut, refresh, updateProfile };
}
