import { describe, expect, it } from "vitest";
import { isShownNotification, notificationText, splitNotifications } from "./notifications";

const now = Date.parse("2026-12-12T16:00:00.000Z");

describe("notification sections", () => {
  it("hides likes and keeps conversation and connection kinds", () => {
    expect(isShownNotification("like")).toBe(false);
    expect(isShownNotification("heart")).toBe(false);
    expect(isShownNotification("encourage")).toBe(false);
    expect(isShownNotification("comment")).toBe(true);
    expect(isShownNotification("reply")).toBe(true);
    expect(isShownNotification("friend_request")).toBe(true);
    expect(isShownNotification("friend_accept")).toBe(true);
  });

  it("puts unread items in New and read items in Earlier or the archive", () => {
    const rows = [
      { id: "new-old", kind: "comment", createdAt: "2026-10-01T00:00:00.000Z", readAt: null },
      { id: "new-recent", kind: "reply", createdAt: "2026-12-12T15:00:00.000Z", readAt: null },
      { id: "earlier", kind: "friend_accept", createdAt: "2026-12-01T00:00:00.000Z", readAt: "2026-12-02T00:00:00.000Z" },
      { id: "archive", kind: "friend_request", createdAt: "2026-10-01T00:00:00.000Z", readAt: "2026-10-02T00:00:00.000Z" },
      { id: "like", kind: "like", createdAt: "2026-12-12T15:30:00.000Z", readAt: null },
    ];
    const split = splitNotifications(rows, now);
    expect(split.fresh.map((row) => row.id)).toEqual(["new-recent", "new-old"]);
    expect(split.earlier.map((row) => row.id)).toEqual(["earlier"]);
    expect(split.archive.map((row) => row.id)).toEqual(["archive"]);
  });

  it("describes connections, comments, and replies", () => {
    expect(notificationText("friend_request", "Alex")).toBe("Alex sent you a connection request");
    expect(notificationText("friend_accept", "Alex")).toBe("Alex accepted your friend request.");
    expect(notificationText("comment", "Alex")).toBe("Alex commented on your post");
    expect(notificationText("reply", "Alex")).toBe("Alex replied to you");
  });
});
