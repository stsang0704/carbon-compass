import { supabase } from "../lib/supabase";
import type { Category } from "../model/types";

const bucket = "story-photos";
const maxBytes = 5 * 1024 * 1024;

const extensions: Record<string, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type CommunityStory = {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  caption: string;
  category: Category;
  photoUrl: string | null;
  createdAt: string;
};

type StoryRow = {
  id: string;
  author_id: string;
  author_name: string;
  title: string;
  caption: string;
  category: string;
  photo_path: string | null;
  created_at: string;
};

export function photoFileError(file: File): string | null {
  if (!extensions[file.type]) return "Use a JPEG, PNG, or WebP photo.";
  if (file.size > maxBytes) return "Choose a photo under 5 MB.";
  return null;
}

export async function fetchCommunityStories(): Promise<{ stories: CommunityStory[]; error: string | null }> {
  if (!supabase) return { stories: [], error: null };
  const { data, error } = await supabase
    .from("community_stories")
    .select("id, author_id, author_name, title, caption, category, photo_path, created_at")
    .order("created_at", { ascending: false });
  if (error) return { stories: [], error: error.message };
  return hydrateCommunityStories(data ?? []);
}

export async function fetchAuthorStories(authorId: string): Promise<{ stories: CommunityStory[]; error: string | null }> {
  if (!supabase) return { stories: [], error: "Supabase is not configured." };
  const { data, error } = await supabase
    .from("community_stories")
    .select("id, author_id, author_name, title, caption, category, photo_path, created_at")
    .eq("author_id", authorId)
    .order("created_at", { ascending: false });
  if (error) return { stories: [], error: error.message };
  return hydrateCommunityStories(data ?? []);
}

export async function hydrateCommunityStories(rows: unknown[]): Promise<{ stories: CommunityStory[]; error: string | null }> {
  if (!supabase) return { stories: [], error: "Supabase is not configured." };
  const parsed = rows.flatMap(parseStoryRow);
  const paths = parsed.flatMap((row) => (row.photo_path ? [row.photo_path] : []));
  const signed = new Map<string, string>();
  let signError: string | null = null;
  if (paths.length > 0) {
    const { data: files, error: signedError } = await supabase.storage.from(bucket).createSignedUrls(paths, 60 * 60);
    if (signedError) signError = signedError.message;
    for (const file of files ?? []) {
      if (file.path && file.signedUrl) signed.set(file.path, file.signedUrl);
      else if (file.error) signError = file.error;
    }
  }
  return {
    stories: parsed.filter(isStoryCategory).map((row) => ({
      id: row.id,
      authorId: row.author_id,
      authorName: row.author_name || "Someone",
      title: row.title,
      caption: row.caption,
      category: row.category,
      photoUrl: row.photo_path ? signed.get(row.photo_path) ?? null : null,
      createdAt: row.created_at,
    })),
    error: signError,
  };
}

export async function publishCommunityStory(input: {
  userId: string;
  authorName: string;
  title: string;
  caption: string;
  category: Category;
  photo: File | null;
}): Promise<{ story: CommunityStory | null; error: string | null }> {
  if (!supabase) return { story: null, error: "Supabase is not configured." };
  const title = input.title.trim();
  const caption = input.caption.trim();
  if (!title) return { story: null, error: "Add a short title before sharing." };
  if (title.length > 80) return { story: null, error: "Keep the title under 80 characters." };
  if (caption.length > 280) return { story: null, error: "Keep the caption under 280 characters." };
  if (input.photo) {
    const fileError = photoFileError(input.photo);
    if (fileError) return { story: null, error: fileError };
  }

  const id = crypto.randomUUID();
  const extension = input.photo ? extensions[input.photo.type] : null;
  const photoPath = extension ? `${input.userId}/${id}.${extension}` : null;

  if (input.photo && photoPath) {
    const { error: uploadError } = await supabase.storage.from(bucket).upload(photoPath, input.photo, {
      contentType: input.photo.type,
      upsert: false,
    });
    if (uploadError) return { story: null, error: uploadError.message };
  }

  const { error: anchorError } = await supabase.from("sample_stories").insert({
    id,
    is_sample: false,
    author_id: input.userId,
  });
  if (anchorError) {
    await removePhoto(photoPath);
    return { story: null, error: setupHint(anchorError.message) };
  }

  const { data: saved, error: storyError } = await supabase
    .from("community_stories")
    .insert({
      id,
      author_id: input.userId,
      author_name: input.authorName.slice(0, 80),
      title,
      caption,
      category: input.category,
      photo_path: photoPath,
    })
    .select("id, author_id, author_name, title, caption, category, photo_path, created_at")
    .single();
  const row = saved as StoryRow | null;
  if (storyError || !row || !isStoryCategory(row)) {
    await supabase.from("sample_stories").delete().eq("id", id);
    await removePhoto(photoPath);
    return { story: null, error: setupHint(storyError?.message ?? "The post was not saved.") };
  }
  let photoUrl: string | null = null;
  if (row.photo_path) {
    const { data } = await supabase.storage.from(bucket).createSignedUrl(row.photo_path, 60 * 60);
    photoUrl = data?.signedUrl ?? null;
  }

  return {
    story: {
      id: row.id,
      authorId: row.author_id,
      authorName: row.author_name || "You",
      title: row.title,
      caption: row.caption,
      category: row.category,
      photoUrl,
      createdAt: row.created_at,
    },
    error: null,
  };
}

export async function deleteCommunityStory(id: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: "Supabase is not configured." };
  const { data, error: readError } = await supabase
    .from("community_stories")
    .select("photo_path")
    .eq("id", id)
    .maybeSingle();
  if (readError) return { error: readError.message };
  const path = data && typeof data.photo_path === "string" ? data.photo_path : null;
  const { data: removed, error: anchorError } = await supabase.from("sample_stories").delete().eq("id", id).select("id");
  if (anchorError) {
    if (/row-level security|permission/i.test(anchorError.message)) {
      return { error: "Deleting a post that has other people's comments needs the recap delete setup in Supabase. Your post is still there." };
    }
    return { error: anchorError.message };
  }
  if (!removed || removed.length === 0) return { error: "You can only delete your own post." };
  if (path) await supabase.storage.from(bucket).remove([path]);
  return { error: null };
}

function parseStoryRow(value: unknown): StoryRow[] {
  if (!value || typeof value !== "object") return [];
  const row = value as Partial<StoryRow>;
  if (typeof row.id !== "string" || typeof row.author_id !== "string" || typeof row.title !== "string") return [];
  if (typeof row.category !== "string" || typeof row.created_at !== "string") return [];
  return [{
    id: row.id,
    author_id: row.author_id,
    author_name: typeof row.author_name === "string" ? row.author_name : "",
    title: row.title,
    caption: typeof row.caption === "string" ? row.caption : "",
    category: row.category,
    photo_path: typeof row.photo_path === "string" ? row.photo_path : null,
    created_at: row.created_at,
  }];
}

function isStoryCategory(row: StoryRow): row is StoryRow & { category: Category } {
  return row.category === "food" || row.category === "travel" || row.category === "home" || row.category === "stuff";
}

async function removePhoto(path: string | null) {
  if (!supabase || !path) return;
  await supabase.storage.from(bucket).remove([path]);
}

function setupHint(message: string): string {
  if (/community_stories|sample_stories|story-photos|row-level security|permission/i.test(message)) {
    return "Photo sharing needs the story photo setup in Supabase. The sample stories are unchanged.";
  }
  return message;
}
