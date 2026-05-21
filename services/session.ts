import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  ActionPlan,
  Message,
  Session,
  SessionStatus,
  UserProfile,
} from "@/types";
import type { CategoryId } from "@/constants/categories";

const SESSIONS_KEY = "pondr:sessions";
const PROFILE_KEY = "pondr:profile";

const LEGACY_KEY_PAIRS: Array<readonly [string, string]> = [
  ["clarityai:sessions", "pondr:sessions"],
  ["clarityai:profile", "pondr:profile"],
  ["clarityai:localAuth", "pondr:localAuth"],
];
const MIGRATION_FLAG_KEY = "pondr:migration:legacyClarityAIv1";

let migrationPromise: Promise<void> | null = null;

/**
 * One-shot migration from the legacy `clarityai:*` AsyncStorage keys to the
 * new `pondr:*` keys. Safe to call repeatedly — the migration only runs once
 * per device (guarded by `MIGRATION_FLAG_KEY`). For each pair, the legacy
 * value is copied to the new key only if the new key is currently empty, so
 * existing Pondr installs are never clobbered. The legacy key is then
 * removed.
 */
export async function migrateLegacyStorageKeys(): Promise<void> {
  if (migrationPromise) return migrationPromise;
  migrationPromise = (async () => {
    try {
      const done = await AsyncStorage.getItem(MIGRATION_FLAG_KEY);
      if (done) return;
      for (const [oldKey, newKey] of LEGACY_KEY_PAIRS) {
        try {
          const legacyValue = await AsyncStorage.getItem(oldKey);
          if (legacyValue == null) continue;
          const existing = await AsyncStorage.getItem(newKey);
          if (existing == null || existing.length === 0) {
            await AsyncStorage.setItem(newKey, legacyValue);
          }
          await AsyncStorage.removeItem(oldKey);
        } catch {
          // best-effort per-key; keep going
        }
      }
      await AsyncStorage.setItem(MIGRATION_FLAG_KEY, "1");
    } catch {
      // ignore — we'll retry next launch if it failed before the flag set
      migrationPromise = null;
    }
  })();
  return migrationPromise;
}

function uuid(): string {
  const ts = Date.now().toString(16);
  const rnd = Math.floor(Math.random() * 1e16).toString(16);
  return `${ts}-${rnd}`;
}

async function readSessions(): Promise<Session[]> {
  try {
    const raw = await AsyncStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Session[];
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

async function writeSessions(sessions: Session[]): Promise<void> {
  try {
    await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  } catch {
    // ignore
  }
}

export async function loadAllSessions(): Promise<Session[]> {
  const sessions = await readSessions();
  return sessions.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function loadSession(id: string): Promise<Session | null> {
  const sessions = await readSessions();
  return sessions.find((s) => s.id === id) ?? null;
}

export interface CreateSessionInput {
  userId: string;
  category: CategoryId;
  seedMessage?: string;
}

export async function createSession(input: CreateSessionInput): Promise<Session> {
  const now = new Date().toISOString();
  const session: Session = {
    id: uuid(),
    userId: input.userId,
    title: "New thinking session",
    category: input.category,
    status: "active",
    durationSeconds: 0,
    messageCount: 0,
    createdAt: now,
    completedAt: null,
    messages: input.seedMessage
      ? [
          {
            id: uuid(),
            sessionId: "pending",
            role: "user",
            content: input.seedMessage,
            createdAt: now,
          },
        ]
      : [],
  };
  if (session.messages.length > 0) {
    session.messages = session.messages.map((m) => ({ ...m, sessionId: session.id }));
    session.messageCount = session.messages.length;
  }
  const all = await readSessions();
  all.unshift(session);
  await writeSessions(all);
  return session;
}

export async function appendMessage(
  sessionId: string,
  message: Omit<Message, "id" | "sessionId" | "createdAt"> & { createdAt?: string },
): Promise<Message> {
  const all = await readSessions();
  const idx = all.findIndex((s) => s.id === sessionId);
  if (idx === -1) {
    throw new Error(`Session ${sessionId} not found`);
  }
  const msg: Message = {
    id: uuid(),
    sessionId,
    role: message.role,
    content: message.content,
    audioUrl: message.audioUrl ?? null,
    createdAt: message.createdAt ?? new Date().toISOString(),
  };
  all[idx].messages.push(msg);
  all[idx].messageCount = all[idx].messages.length;
  await writeSessions(all);
  return msg;
}

export async function updateSession(
  sessionId: string,
  patch: Partial<Pick<Session, "title" | "status" | "durationSeconds" | "completedAt" | "outcome">>,
): Promise<Session | null> {
  const all = await readSessions();
  const idx = all.findIndex((s) => s.id === sessionId);
  if (idx === -1) return null;
  all[idx] = { ...all[idx], ...patch };
  await writeSessions(all);
  return all[idx];
}

export async function completeSession(
  sessionId: string,
  durationSeconds: number,
  status: SessionStatus = "completed",
): Promise<Session | null> {
  return updateSession(sessionId, {
    status,
    completedAt: new Date().toISOString(),
    durationSeconds,
    outcome: status === "completed" ? "resolved" : undefined,
  });
}

export async function saveActionPlan(
  sessionId: string,
  plan: Omit<ActionPlan, "id" | "sessionId" | "userId" | "createdAt">,
  userId: string,
): Promise<ActionPlan> {
  const all = await readSessions();
  const idx = all.findIndex((s) => s.id === sessionId);
  if (idx === -1) throw new Error(`Session ${sessionId} not found`);
  const full: ActionPlan = {
    ...plan,
    id: uuid(),
    sessionId,
    userId,
    createdAt: new Date().toISOString(),
  };
  all[idx].actionPlan = full;
  all[idx].title = plan.title || all[idx].title;
  all[idx].status = "completed";
  if (!all[idx].completedAt) all[idx].completedAt = new Date().toISOString();
  await writeSessions(all);
  return full;
}

export async function deleteSession(sessionId: string): Promise<void> {
  const all = await readSessions();
  await writeSessions(all.filter((s) => s.id !== sessionId));
}

export async function searchSessions(query: string): Promise<Session[]> {
  const all = await loadAllSessions();
  if (!query.trim()) return all;
  const q = query.toLowerCase();
  return all.filter((s) => {
    if (s.title.toLowerCase().includes(q)) return true;
    return s.messages.some((m) => m.content.toLowerCase().includes(q));
  });
}

export async function getProfile(): Promise<UserProfile | null> {
  try {
    const raw = await AsyncStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export async function clearAllLocalData(): Promise<void> {
  await AsyncStorage.multiRemove([SESSIONS_KEY, PROFILE_KEY]);
}
