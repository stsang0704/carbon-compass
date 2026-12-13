import type { AvatarConfig } from "../model/avatar";
import { isShownNotification, notificationKinds, type NotificationKind } from "../model/notifications";
import { visibleName } from "../model/username";
import { supabase } from "../lib/supabase";
import { fetchPublicProfiles, type PublicProfileCard } from "./communityProfiles";
import { fetchFriendships, incomingFriendRequestCount, type FriendLink } from "./friendships";

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  actorId: string | null;
  actorName: string;
  username: string | null;
  avatar: AvatarConfig | null;
  storyId: string | null;
  commentId: string | null;
  friendshipId: string | null;
  excerpt: string | null;
  createdAt: string;
  readAt: string | null;
  pendingRequest: boolean;
};

const columns = "id, recipient_id, actor_id, kind, story_id, comment_id, friendship_id, excerpt, created_at, read_at";

const setup = "Notifications need supabase/notifications.sql in the Supabase SQL editor. Your posts, comments, and friend requests are unchanged.";

export async function fetchNotifications(): Promise<{ items: AppNotification[]; error: string | null; unavailable: boolean }> {
  if (!supabase) return { items: [], error: "Supabase is not configured.", unavailable: true };
  const [{ data, error }, friends] = await Promise.all([
    supabase.from("notifications").select(columns).order("created_at", { ascending: false }),
    fetchFriendships(),
  ]);
  if (error) {
    if (missingNotifications(error.message)) {
      return { items: pendingFallback(friends.links), error: setup, unavailable: true };
    }
    return { items: [], error: error.message, unavailable: false };
  }
  const rows = (data ?? []).flatMap(parseRow);
  const profiles = await profilesFor(rows.flatMap((row) => (row.actorId ? [row.actorId] : [])));
  const byId = new Map(profiles.profiles.map((profile) => [profile.id, profile]));
  const pending = new Set(friends.links.filter((link) => link.state === "incoming").map((link) => link.id));
  return {
    items: rows.map((row) => {
      const person = row.actorId ? byId.get(row.actorId) : undefined;
      return {
        ...row,
        actorName: person ? visibleName(person.displayName, person.username) || "Someone" : "Someone",
        username: person?.username ?? null,
        avatar: person?.avatar ?? null,
        pendingRequest: row.kind === "friend_request" && row.actorId !== null && pending.has(row.actorId),
      };
    }),
    error: profiles.error,
    unavailable: false,
  };
}

export async function unreadNotificationCount(): Promise<{ count: number; error: string | null }> {
  if (!supabase) return { count: 0, error: "Supabase is not configured." };
  const { data, error } = await supabase.rpc("unread_notification_count");
  if (error) {
    if (missingNotifications(error.message)) return incomingFriendRequestCount();
    return { count: 0, error: error.message };
  }
  return { count: typeof data === "number" ? data : 0, error: null };
}

export async function markNotificationRead(id: string): Promise<string | null> {
  if (!supabase || id.startsWith("request-")) return null;
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null);
  if (error && missingNotifications(error.message)) return null;
  return error ? error.message : null;
}

export async function markAllNotificationsRead(): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null)
    .in("kind", [...notificationKinds]);
  if (error && missingNotifications(error.message)) return setup;
  return error ? error.message : null;
}

async function profilesFor(ids: string[]) {
  const unique = [...new Set(ids)];
  const profiles: PublicProfileCard[] = [];
  for (let index = 0; index < unique.length; index += 40) {
    const page = await fetchPublicProfiles(unique.slice(index, index + 40));
    if (page.error) return { profiles, error: page.error };
    profiles.push(...page.profiles);
  }
  return { profiles, error: null as string | null };
}

function pendingFallback(links: FriendLink[]): AppNotification[] {
  return links
    .filter((link) => link.state === "incoming")
    .map((link) => ({
      id: `request-${link.id}`,
      kind: "friend_request" as const,
      actorId: link.id,
      actorName: link.displayName,
      username: link.username,
      avatar: link.avatar,
      storyId: null,
      commentId: null,
      friendshipId: null,
      excerpt: null,
      createdAt: link.createdAt,
      readAt: null,
      pendingRequest: true,
    }));
}

function missingNotifications(message: string): boolean {
  return /notifications|unread_notification_count|schema cache/i.test(message);
}

function parseRow(value: unknown): Omit<AppNotification, "actorName" | "username" | "avatar" | "pendingRequest">[] {
  if (!value || typeof value !== "object") return [];
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.kind !== "string" || !isShownNotification(row.kind)) return [];
  if (typeof row.created_at !== "string") return [];
  return [{
    id: row.id,
    kind: row.kind,
    actorId: typeof row.actor_id === "string" ? row.actor_id : null,
    storyId: typeof row.story_id === "string" ? row.story_id : null,
    commentId: typeof row.comment_id === "string" ? row.comment_id : null,
    friendshipId: typeof row.friendship_id === "string" ? row.friendship_id : null,
    excerpt: typeof row.excerpt === "string" && row.excerpt.trim() ? row.excerpt.trim() : null,
    createdAt: row.created_at,
    readAt: typeof row.read_at === "string" ? row.read_at : null,
  }];
}
