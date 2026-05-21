import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

export function isSupabaseConfigured(): boolean {
  return SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;
}

class NoopStorage {
  async getItem(_k: string): Promise<string | null> {
    return null;
  }
  async setItem(_k: string, _v: string): Promise<void> {
    return;
  }
  async removeItem(_k: string): Promise<void> {
    return;
  }
}

let _client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (_client) return _client;
  _client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      storage: AsyncStorage as unknown as Storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        "x-client-info": "pondr-mobile/1.0.0",
      },
    },
  });
  return _client;
}

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface SignUpInput extends AuthCredentials {
  fullName: string;
}

export interface AuthSessionLike {
  userId: string;
  email: string | null;
}

export async function signInWithEmail(creds: AuthCredentials): Promise<AuthSessionLike> {
  const sb = getSupabase();
  if (!sb) {
    throw new Error("Supabase not configured. Add your Supabase env vars.");
  }
  const { data, error } = await sb.auth.signInWithPassword(creds);
  if (error) throw new Error(error.message);
  const u = data.user;
  if (!u) throw new Error("Login succeeded but no user was returned.");
  return { userId: u.id, email: u.email ?? null };
}

export async function signUpWithEmail(input: SignUpInput): Promise<AuthSessionLike> {
  const sb = getSupabase();
  if (!sb) {
    throw new Error("Supabase not configured. Add your Supabase env vars.");
  }
  const { data, error } = await sb.auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { full_name: input.fullName } },
  });
  if (error) throw new Error(error.message);
  const u = data.user;
  if (!u) throw new Error("Signup may require email confirmation.");

  try {
    await sb.from("users_profile").upsert({ id: u.id, full_name: input.fullName });
  } catch {
    // ignore – profile will be created on first auth-with-profile fetch
  }

  return { userId: u.id, email: u.email ?? null };
}

export async function signOut(): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  await sb.auth.signOut();
}

export async function getCurrentSession(): Promise<AuthSessionLike | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  const u = data.session?.user;
  if (!u) return null;
  return { userId: u.id, email: u.email ?? null };
}

export { NoopStorage };
