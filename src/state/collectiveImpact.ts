import type { Answers } from "../model/types";
import type { CheckInSnapshot } from "../model/checkin";
import {
  emptyCollectiveSavings,
  estimatedSavings,
  presentCollectiveSavings,
  type CollectiveSavingsView,
} from "../model/collective";
import { supabase } from "../lib/supabase";

const setup = "Collective totals need the summary setup in Supabase. Your footprint, posts, and profile are unchanged.";

export function collectiveSetupMessage(message: string): string {
  if (/collective_savings|collective_month|collective_checkins|contribute_collective|schema cache/i.test(message)) return setup;
  return message;
}

export async function fetchCollectiveSavings(): Promise<{ view: CollectiveSavingsView; error: string | null }> {
  if (!supabase) return { view: emptyCollectiveSavings(), error: "Supabase is not configured." };
  const { data, error } = await supabase.rpc("collective_savings");
  if (error) return { view: emptyCollectiveSavings(), error: collectiveSetupMessage(error.message) };
  return { view: presentCollectiveSavings(data), error: null };
}

export async function saveCollectiveParticipation(input: {
  userId: string;
  displayName: string;
  enabled: boolean;
}): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const { error } = await supabase.from("community_profiles").upsert(
    {
      id: input.userId,
      display_name: input.displayName.slice(0, 80),
      contribute_collective: input.enabled,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  return error ? collectiveSetupMessage(error.message) : null;
}

/** Sends this person's estimated savings when they have opted in. Does nothing when the switch is off. */
export async function syncCollectiveContributions(
  userId: string,
  baseline: Answers,
  checkIns: CheckInSnapshot[],
): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const { data, error } = await supabase
    .from("community_profiles")
    .select("contribute_collective")
    .eq("id", userId)
    .maybeSingle();
  if (error) return collectiveSetupMessage(error.message);
  if (!data || data.contribute_collective !== true) return null;
  const savings = estimatedSavings(baseline, checkIns);
  if (!savings) return clearOwnCollectiveContributions(userId);
  const { error: writeError } = await supabase.from("collective_checkins").upsert(
    {
      user_id: userId,
      food_kg: savings.food,
      travel_kg: savings.travel,
      home_kg: savings.home,
      stuff_kg: savings.stuff,
    },
    { onConflict: "user_id" },
  );
  return writeError ? collectiveSetupMessage(writeError.message) : null;
}

export async function clearOwnCollectiveContributions(userId: string): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const { error } = await supabase.from("collective_checkins").delete().eq("user_id", userId);
  return error ? collectiveSetupMessage(error.message) : null;
}
