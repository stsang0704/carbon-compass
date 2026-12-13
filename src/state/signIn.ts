import { supabase } from "../lib/supabase";
import { normalizeUsername, usernameError } from "../model/username";

const mismatch = "Those details don't match an account.";

export async function signInWithIdentifier(identifier: string, password: string): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const value = identifier.trim();
  if (!value || !password) return mismatch;
  if (value.includes("@")) return signInWithEmail(value, password);
  const format = usernameError(value);
  if (format) return format;
  return signInWithUsername(normalizeUsername(value) ?? "", password);
}

async function signInWithEmail(email: string, password: string): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (!error) return null;
  if (error.message === "Email not confirmed") return "Confirm your email before logging in. Check your inbox for the link.";
  return mismatch;
}

async function signInWithUsername(username: string, password: string): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return "Supabase is not configured.";
  let response: Response;
  try {
    response = await fetch(`${url}/functions/v1/username-login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      body: JSON.stringify({ username, password }),
    });
  } catch {
    return "Username sign-in needs the login setup in Supabase. You can still sign in with your email.";
  }
  const body = await response.json().catch(() => null) as { error?: unknown; access_token?: unknown; refresh_token?: unknown } | null;
  if (response.status === 404) return "Username sign-in needs the login setup in Supabase. You can still sign in with your email.";
  if (!response.ok) return typeof body?.error === "string" ? body.error : mismatch;
  if (typeof body?.access_token !== "string" || typeof body.refresh_token !== "string") return mismatch;
  const { error } = await supabase.auth.setSession({
    access_token: body.access_token,
    refresh_token: body.refresh_token,
  });
  return error ? mismatch : null;
}
