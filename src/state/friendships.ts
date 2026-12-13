import { parseAvatar, type AvatarConfig } from "../model/avatar";
import { visibleName } from "../model/username";
import { isProfileUserId } from "./communityProfiles";
import { supabase } from "../lib/supabase";

export type MemberCard = {
  id: string;
  displayName: string;
  username: string | null;
  avatar: AvatarConfig | null;
};

export type FriendState = "incoming" | "outgoing" | "friends";

export type FriendLink = MemberCard & {
  state: FriendState;
  createdAt: string;
};

const setup = "Friends need the friendship setup in Supabase. Your profile, posts, and footprint are unchanged.";

export function friendshipSetupMessage(message: string): string {
  if (/friendships|search_members|send_friend_request|accept_friend_request|remove_friendship|my_friendships|incoming_friend_request_count|username|schema cache/i.test(message)) {
    return setup;
  }
  if (/duplicate key|unique/i.test(message)) return "That username is unavailable.";
  if (/already friends|already sent|already exists|no longer waiting|no longer here|cannot add yourself|not available/i.test(message)) {
    return message.replace(/^.*Exception:\s*/i, "");
  }
  return message;
}

export async function searchMembers(query: string): Promise<{ people: MemberCard[]; error: string | null }> {
  if (!supabase) return { people: [], error: "Supabase is not configured." };
  const term = query.trim();
  if (!term) return { people: [], error: null };
  const { data, error } = await supabase.rpc("search_members", { query: term });
  if (error) return { people: [], error: friendshipSetupMessage(error.message) };
  return { people: (Array.isArray(data) ? data : []).flatMap(parseMember), error: null };
}

export async function fetchFriendships(): Promise<{ links: FriendLink[]; error: string | null }> {
  if (!supabase) return { links: [], error: "Supabase is not configured." };
  const { data, error } = await supabase.rpc("my_friendships");
  if (error) return { links: [], error: friendshipSetupMessage(error.message) };
  return { links: (Array.isArray(data) ? data : []).flatMap(parseLink), error: null };
}

export async function incomingFriendRequestCount(): Promise<{ count: number; error: string | null }> {
  if (!supabase) return { count: 0, error: "Supabase is not configured." };
  const { data, error } = await supabase.rpc("incoming_friend_request_count");
  if (error) return { count: 0, error: friendshipSetupMessage(error.message) };
  return { count: typeof data === "number" ? data : 0, error: null };
}

export async function sendFriendRequest(userId: string): Promise<string | null> {
  return call("send_friend_request", userId);
}

export async function acceptFriendRequest(userId: string): Promise<string | null> {
  return call("accept_friend_request", userId);
}

export async function removeFriendship(userId: string): Promise<string | null> {
  return call("remove_friendship", userId);
}

async function call(name: "send_friend_request" | "accept_friend_request" | "remove_friendship", userId: string): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const { error } = await supabase.rpc(name, { target: userId });
  return error ? friendshipSetupMessage(error.message) : null;
}

function parseMember(value: unknown): MemberCard[] {
  if (!value || typeof value !== "object") return [];
  const row = value as Record<string, unknown>;
  if (!isProfileUserId(typeof row.id === "string" ? row.id : null)) return [];
  return [{
    id: row.id as string,
    displayName: visibleName(row.display_name, row.username) || "Member",
    username: username(row.username),
    avatar: row.avatar ? parseAvatar(row.avatar) : null,
  }];
}

function parseLink(value: unknown): FriendLink[] {
  const [person] = parseMember(value);
  if (!person || !value || typeof value !== "object") return [];
  const row = value as Record<string, unknown>;
  const state = row.state;
  if (state !== "incoming" && state !== "outgoing" && state !== "friends") return [];
  return [{
    ...person,
    state,
    createdAt: typeof row.created_at === "string" ? row.created_at : "",
  }];
}

function username(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim().toLowerCase() : null;
}
