import { describe, expect, it } from "vitest";
import { groupComments, mentionHandle, type StoryComment } from "./storyComments";

function comment(partial: Partial<StoryComment> & Pick<StoryComment, "id">): StoryComment {
  return {
    storyId: "story",
    authorId: partial.authorId ?? "author",
    parentId: partial.parentId ?? null,
    body: partial.body ?? partial.id,
    authorName: partial.authorName ?? "Member",
    createdAt: partial.createdAt ?? partial.id,
    updatedAt: partial.updatedAt ?? partial.id,
    deletedAt: partial.deletedAt ?? null,
    demo: false,
    ...partial,
  };
}

describe("comment threads", () => {
  it("hides a deleted comment and keeps later replies at one level", () => {
    const threads = groupComments([
      comment({ id: "a", createdAt: "1", deletedAt: "now", body: "This comment was deleted" }),
      comment({ id: "b", parentId: "a", createdAt: "2" }),
      comment({ id: "c", parentId: "b", createdAt: "3" }),
    ]);

    expect(threads.map((thread) => thread.id)).toEqual(["b"]);
    expect(threads[0]?.replies.map((reply) => reply.id)).toEqual(["c"]);
    expect(threads[0]?.deletedAt).toBeNull();
  });

  it("keeps replies under a visible comment when a reply in the middle is deleted", () => {
    const threads = groupComments([
      comment({ id: "a", createdAt: "1" }),
      comment({ id: "b", parentId: "a", createdAt: "2", deletedAt: "now" }),
      comment({ id: "c", parentId: "b", createdAt: "3" }),
    ]);

    expect(threads).toHaveLength(1);
    expect(threads[0]?.id).toBe("a");
    expect(threads[0]?.replies.map((reply) => reply.id)).toEqual(["c"]);
  });

  it("drops a deleted comment that has no remaining replies", () => {
    expect(groupComments([comment({ id: "a", deletedAt: "now" })])).toEqual([]);
  });

  it("uses the username for a mention and falls back to the display name", () => {
    const person = comment({ id: "a", authorId: "person", authorName: "Camille" });
    expect(mentionHandle(person, { person: "camille" })).toBe("camille");
    expect(mentionHandle(person)).toBe("Camille");
  });
});
