// Username sign-in. Deploy with the Supabase CLI. The service-role key stays in
// the function environment and is never sent to the browser. The response
// contains session tokens only, not the email address.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const generic = "Those details don't match an account.";
const limited = "Too many attempts. Try again in a little while.";
const limit = 8;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers: cors });
  if (request.method !== "POST") return json({ error: generic }, 405);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !anonKey || !serviceKey) return json({ error: generic }, 500);

  let username = "";
  let password = "";
  try {
    const body = await request.json();
    username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    password = typeof body.password === "string" ? body.password : "";
  } catch {
    return json({ error: generic }, 400);
  }
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return json({ error: generic }, 401);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const [byName, byIp] = await Promise.all([
    admin.rpc("record_login_attempt", { subject: `user:${username}` }),
    admin.rpc("record_login_attempt", { subject: `ip:${ip}` }),
  ]);
  const attempts = Math.max(numberCount(byName.data), numberCount(byIp.data));
  const rpcError = byName.error ?? byIp.error;
  if (rpcError) {
    const detail = typeof rpcError.message === "string" ? rpcError.message : "";
    console.error("record_login_attempt failed", rpcError.code ?? "", detail.slice(0, 200));
    if (/could not find the function|schema cache|PGRST202/i.test(detail) || rpcError.code === "PGRST202") {
      return json({ error: "Username sign-in needs the login setup in Supabase. You can still sign in with your email." }, 503);
    }
    return json({ error: generic }, 503);
  }
  if (attempts > limit) return json({ error: limited }, 429);
  if (password.length < 6) return json({ error: generic }, 401);

  const { data: profile, error: profileError } = await admin
    .from("community_profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (profileError || !profile?.id) return json({ error: generic }, 401);

  const userResponse = await fetch(`${url}/auth/v1/admin/users/${profile.id}`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
  });
  if (!userResponse.ok) return json({ error: generic }, 401);
  const account = await userResponse.json();
  const email = typeof account.email === "string" ? account.email : "";
  if (!email) return json({ error: generic }, 401);

  const tokenResponse = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!tokenResponse.ok) return json({ error: generic }, 401);
  const token = await tokenResponse.json();
  if (typeof token.access_token !== "string" || typeof token.refresh_token !== "string") {
    return json({ error: generic }, 401);
  }
  return json({ access_token: token.access_token, refresh_token: token.refresh_token }, 200);
});

function numberCount(value: unknown): number {
  return typeof value === "number" ? value : 0;
}

function json(body: { error?: string; access_token?: string; refresh_token?: string }, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
