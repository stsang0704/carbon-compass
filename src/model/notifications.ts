export const notificationKinds = ["friend_request", "friend_accept", "comment", "reply"] as const;

export type NotificationKind = (typeof notificationKinds)[number];

export const earlierWindowMs = 30 * 24 * 60 * 60 * 1000;

const hiddenKinds = new Set(["like", "heart", "encourage", "encouragement"]);

export type NotificationRecord = {
  kind: string;
  createdAt: string;
  readAt: string | null;
};

export function isShownNotification(kind: string): kind is NotificationKind {
  return (notificationKinds as readonly string[]).includes(kind) && !hiddenKinds.has(kind);
}

export function notificationText(kind: NotificationKind, name: string): string {
  if (kind === "friend_request") return `${name} sent you a connection request`;
  if (kind === "friend_accept") return `${name} accepted your friend request.`;
  if (kind === "reply") return `${name} replied to you`;
  return `${name} commented on your post`;
}

export function notificationTime(iso: string, now = Date.now()): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const minutes = Math.round((now - then) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(then).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function splitNotifications<T extends NotificationRecord>(
  rows: T[],
  now = Date.now(),
): { fresh: T[]; earlier: T[]; archive: T[] } {
  const visible = rows.filter((row) => isShownNotification(row.kind));
  const newest = (left: T, right: T) => Date.parse(right.createdAt) - Date.parse(left.createdAt);
  const cutoff = now - earlierWindowMs;
  const fresh = visible.filter((row) => !row.readAt).sort(newest);
  const read = visible.filter((row) => row.readAt);
  return {
    fresh,
    earlier: read.filter((row) => Date.parse(row.createdAt) >= cutoff).sort(newest),
    archive: read.filter((row) => !(Date.parse(row.createdAt) >= cutoff)).sort(newest),
  };
}
