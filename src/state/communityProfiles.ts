import { parseAvatar, type AvatarConfig } from "../model/avatar";
import { normalizeUsername, usernameError, visibleName } from "../model/username";
import { supabase } from "../lib/supabase";
import { hydrateCommunityStories, type CommunityStory } from "./communityStories";

export type PublicProfileCard = {
  id: string;
  displayName: string;
  username: string | null;
  avatar: AvatarConfig | null;
  bio: string;
  joinedAt: string | null;
  showMoments: boolean;
};

export type OwnCommunityProfile = PublicProfileCard & {
  showBio: boolean;
  showJoined: boolean;
  contributeCollective: boolean;
  collectiveAvailable: boolean;
};

export type ActivityComment = {
  id: string;
  storyId: string;
  body: string;
  createdAt: string;
  storyTitle: string | null;
  storyPreview: string | null;
};

const setup = "Community profiles need the profile setup in Supabase. Your footprint and existing posts are unchanged.";

export function isProfileUserId(id: string | null | undefined): id is string {
  return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

export function profileSetupMessage(message: string): string {
  if (/community_profiles_username_format/i.test(message)) return "Use 3–20 letters, numbers, or underscores, with no spaces.";
  if (/duplicate key|unique/i.test(message) && /username/i.test(message)) return "That username is unavailable.";
  if (/username/i.test(message) && /does not exist|schema cache/i.test(message)) {
    return "Friends need the friendship setup in Supabase. Your profile, posts, and footprint are unchanged.";
  }
  if (/community_profiles|community_profile_cards|profile_moments|my_activity_comments|schema cache/i.test(message)) return setup;
  return message;
}

export async function fetchPublicProfiles(ids: string[]): Promise<{ profiles: PublicProfileCard[]; error: string | null }> {
  if (!supabase) return { profiles: [], error: "Supabase is not configured." };
  const unique = [...new Set(ids.filter(isProfileUserId))].slice(0, 40);
  if (unique.length === 0) return { profiles: [], error: null };
  const { data, error } = await supabase.rpc("community_profile_cards", { ids: unique });
  if (error) return { profiles: [], error: profileSetupMessage(error.message) };
  return { profiles: (Array.isArray(data) ? data : []).flatMap(parsePublicCard), error: null };
}

export async function fetchOwnCommunityProfile(userId: string): Promise<{ profile: OwnCommunityProfile | null; error: string | null }> {
  if (!supabase) return { profile: null, error: "Supabase is not configured." };
  const withBoth = await supabase
    .from("community_profiles")
    .select("id, display_name, username, avatar, bio, show_bio, show_joined, show_moments, contribute_collective")
    .eq("id", userId)
    .maybeSingle();
  let data = (withBoth.data ?? null) as Record<string, unknown> | null;
  let error = withBoth.error;
  let usernameAvailable = !withBoth.error;
  let collectiveAvailable = !withBoth.error;
  if (withBoth.error && /username/i.test(withBoth.error.message)) {
    usernameAvailable = false;
    const withCollective = await supabase
      .from("community_profiles")
      .select("id, display_name, avatar, bio, show_bio, show_joined, show_moments, contribute_collective")
      .eq("id", userId)
      .maybeSingle();
    data = (withCollective.data ?? null) as Record<string, unknown> | null;
    error = withCollective.error;
    collectiveAvailable = !withCollective.error;
    if (withCollective.error && /contribute_collective/i.test(withCollective.error.message)) {
      collectiveAvailable = false;
      const basic = await supabase
        .from("community_profiles")
        .select("id, display_name, avatar, bio, show_bio, show_joined, show_moments")
        .eq("id", userId)
        .maybeSingle();
      data = (basic.data ?? null) as Record<string, unknown> | null;
      error = basic.error;
    }
  } else if (withBoth.error && /contribute_collective/i.test(withBoth.error.message)) {
    collectiveAvailable = false;
    usernameAvailable = true;
    const withUsername = await supabase
      .from("community_profiles")
      .select("id, display_name, username, avatar, bio, show_bio, show_joined, show_moments")
      .eq("id", userId)
      .maybeSingle();
    data = (withUsername.data ?? null) as Record<string, unknown> | null;
    error = withUsername.error;
    if (withUsername.error && /username/i.test(withUsername.error.message)) {
      usernameAvailable = false;
      const basic = await supabase
        .from("community_profiles")
        .select("id, display_name, avatar, bio, show_bio, show_joined, show_moments")
        .eq("id", userId)
        .maybeSingle();
      data = (basic.data ?? null) as Record<string, unknown> | null;
      error = basic.error;
    }
  }
  if (error) return { profile: null, error: profileSetupMessage(error.message) };
  if (!data) return { profile: null, error: null };
  const row = data;
  return {
    profile: {
      id: userId,
      displayName: text(row.display_name),
      username: usernameAvailable ? optionalUsername(row.username) : null,
      avatar: row.avatar ? parseAvatar(row.avatar) : null,
      bio: text(row.bio).slice(0, 150),
      joinedAt: null,
      showMoments: row.show_moments === true,
      showBio: row.show_bio === true,
      showJoined: row.show_joined === true,
      contributeCollective: row.contribute_collective === true,
      collectiveAvailable,
    },
    error: null,
  };
}

export async function saveCommunityDetails(input: {
  userId: string;
  displayName: string;
  bio: string;
  avatar: AvatarConfig;
}): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const bio = input.bio.trim().slice(0, 150);
  const { error } = await supabase.from("community_profiles").upsert(
    {
      id: input.userId,
      display_name: input.displayName.slice(0, 80),
      bio,
      avatar: input.avatar,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  return error ? profileSetupMessage(error.message) : null;
}

export async function checkUsernameAvailable(candidate: string): Promise<string | null> {
  const format = usernameError(candidate);
  if (format) return format;
  const name = normalizeUsername(candidate);
  if (!name) return null;
  if (!supabase) return "Supabase is not configured.";
  const { data, error } = await supabase.rpc("username_available", { candidate: name });
  if (error) {
    if (/username_available|schema cache/i.test(error.message)) {
      return "Usernames need the username setup in Supabase. Your account is unchanged.";
    }
    return error.message;
  }
  return data === true ? null : "That username is unavailable.";
}

export async function saveUsername(userId: string, username: string | null): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const { error } = await supabase
    .from("community_profiles")
    .update({ username, updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) return profileSetupMessage(error.message);
  const { error: metaError } = await supabase.auth.updateUser({ data: { username: username ?? "" } });
  return metaError ? metaError.message : null;
}

export async function syncCommunityIdentity(input: {
  userId: string;
  displayName: string;
  avatar: AvatarConfig;
}): Promise<void> {
  if (!supabase) return;
  const name = input.displayName.trim();
  const safeName = name.includes("@") ? "" : name;
  await supabase.from("community_profiles").upsert(
    {
      id: input.userId,
      display_name: safeName.slice(0, 80),
      avatar: input.avatar,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
}

export async function savePrivacy(input: {
  userId: string;
  displayName: string;
  showBio: boolean;
  showJoined: boolean;
  showMoments: boolean;
}): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const { error } = await supabase.from("community_profiles").upsert(
    {
      id: input.userId,
      display_name: input.displayName.slice(0, 80),
      show_bio: input.showBio,
      show_joined: input.showJoined,
      show_moments: input.showMoments,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  return error ? profileSetupMessage(error.message) : null;
}

export async function fetchProfileMoments(authorId: string): Promise<{ stories: CommunityStory[]; error: string | null }> {
  if (!supabase) return { stories: [], error: "Supabase is not configured." };
  const { data, error } = await supabase.rpc("profile_moments", { target: authorId });
  if (error) return { stories: [], error: profileSetupMessage(error.message) };
  return hydrateCommunityStories(Array.isArray(data) ? data : []);
}

export async function fetchMyComments(): Promise<{ comments: ActivityComment[]; error: string | null }> {
  if (!supabase) return { comments: [], error: "Supabase is not configured." };
  const { data, error } = await supabase.rpc("my_activity_comments");
  if (error) return { comments: [], error: profileSetupMessage(error.message) };
  const comments = (Array.isArray(data) ? data : []).flatMap(parseActivityComment);
  return { comments, error: null };
}

function parsePublicCard(value: unknown): PublicProfileCard[] {
  if (!value || typeof value !== "object") return [];
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string") return [];
  return [{
    id: row.id,
    displayName: visibleName(row.display_name, row.username) || "Member",
    username: optionalUsername(row.username),
    avatar: row.avatar ? parseAvatar(row.avatar) : null,
    bio: text(row.bio).slice(0, 150),
    joinedAt: typeof row.joined_at === "string" ? row.joined_at : null,
    showMoments: row.show_moments === true,
  }];
}

function parseActivityComment(value: unknown): ActivityComment[] {
  if (!value || typeof value !== "object") return [];
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.story_id !== "string" || typeof row.body !== "string") return [];
  return [{
    id: row.id,
    storyId: row.story_id,
    body: row.body,
    createdAt: typeof row.created_at === "string" ? row.created_at : "",
    storyTitle: typeof row.story_title === "string" ? row.story_title : null,
    storyPreview: typeof row.story_preview === "string" ? row.story_preview : null,
  }];
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function optionalUsername(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim().toLowerCase() : null;
}
