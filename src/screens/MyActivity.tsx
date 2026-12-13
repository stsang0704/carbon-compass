import { useEffect, useState } from "react";
import { MomentList } from "../components/MomentList";
import { PhoneShell } from "../components/PhoneShell";
import { StoryCommentsSheet } from "../components/StoryCommentsSheet";
import { recapMonths } from "../model/activityHistory";
import { monthLabel } from "../model/progress";
import type { AvatarConfig } from "../model/avatar";
import type { CheckInSnapshot } from "../model/checkin";
import { fetchAuthorStories, type CommunityStory } from "../state/communityStories";
import { fetchMyComments, type ActivityComment } from "../state/communityProfiles";
import { deleteStoryComment, fetchStoryComments, type StoryComment } from "../state/storyComments";

type Tab = "posts" | "comments" | "recaps";

export function MyActivity({
  userId,
  avatar,
  checkIns,
  baselineMonth,
  onBack,
  onOpenRecap,
  onOpenProfile,
}: {
  userId: string;
  avatar: AvatarConfig;
  checkIns: CheckInSnapshot[];
  baselineMonth: string | null;
  onBack: () => void;
  onOpenRecap: (month: string) => void;
  onOpenProfile: (userId: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("posts");
  const [stories, setStories] = useState<CommunityStory[]>([]);
  const [storyError, setStoryError] = useState("");
  const [storyLoading, setStoryLoading] = useState(true);
  const [comments, setComments] = useState<ActivityComment[]>([]);
  const [commentError, setCommentError] = useState("");
  const [commentLoading, setCommentLoading] = useState(true);
  const [openStory, setOpenStory] = useState<{ id: string; title: string } | null>(null);
  const [thread, setThread] = useState<StoryComment[]>([]);
  const [threadError, setThreadError] = useState<string | null>(null);
  const [confirmComment, setConfirmComment] = useState<string | null>(null);
  const months = recapMonths(checkIns, baselineMonth);

  useEffect(() => {
    let cancel = false;
    void fetchAuthorStories(userId).then((result) => {
      if (cancel) return;
      setStories(result.stories);
      setStoryError(result.error ?? "");
      setStoryLoading(false);
    });
    void fetchMyComments().then((result) => {
      if (cancel) return;
      setComments(result.comments);
      setCommentError(result.error ?? "");
      setCommentLoading(false);
    });
    return () => {
      cancel = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!openStory) return;
    let cancel = false;
    void fetchStoryComments([openStory.id]).then((result) => {
      if (cancel) return;
      setThread(result.comments);
      setThreadError(result.error);
    });
    return () => {
      cancel = true;
    };
  }, [openStory]);

  return (
    <PhoneShell
      className="account-screen"
      onBack={onBack}
      backLabel="Profile"
      hero={
        <>
          <p className="kicker">Private</p>
          <h2>My Activity</h2>
          <p className="lede">Only you can see this page.</p>
        </>
      }
    >
      <div className="activity-tabs" role="tablist" aria-label="Activity">
        {(["posts", "comments", "recaps"] as const).map((id) => (
          <button key={id} className={`activity-tab${tab === id ? " is-selected" : ""}`} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {id === "posts" ? "Posts" : id === "comments" ? "Comments" : "Recaps"}
          </button>
        ))}
      </div>
      {tab === "posts" ? (
        storyLoading ? <p className="quiet">Loading your posts…</p> : storyError ? <p className="auth-error">{storyError}</p> : (
          <MomentList
            stories={stories}
            userId={userId}
            avatar={avatar}
            canDelete
            onOpenProfile={onOpenProfile}
            empty="No posts yet. Sharing a change or a Month in Review puts it here and in Community."
          />
        )
      ) : null}
      {tab === "comments" ? (
        commentLoading ? <p className="quiet">Loading your comments…</p> : commentError ? <p className="auth-error">{commentError}</p> : comments.length === 0 ? (
          <p className="quiet">No comments yet. When you reply to a post, it will be listed here.</p>
        ) : (
          <div className="moment-list">
            {comments.map((comment) => (
              <article className="calc moment-card" key={comment.id}>
                <p className="quiet">{commentDate(comment.createdAt)}</p>
                <p>{comment.body}</p>
                <p className="quiet">{comment.storyTitle ? comment.storyTitle : "This post is no longer available."}</p>
                {comment.storyPreview ? <p className="moment-caption">{comment.storyPreview}</p> : null}
                <div className="story-row-actions">
                  <button
                    className="text-button"
                    type="button"
                    disabled={!comment.storyTitle}
                    onClick={() => setOpenStory({ id: comment.storyId, title: comment.storyTitle || "Post" })}
                  >
                    Open conversation
                  </button>
                  {confirmComment === comment.id ? (
                    <>
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => {
                          void deleteStoryComment(comment.id).then((result) => {
                            if (result.error) {
                              setCommentError(result.error);
                              return;
                            }
                            setComments((current) => current.filter((item) => item.id !== comment.id));
                            setConfirmComment(null);
                          });
                        }}
                      >
                        Delete comment
                      </button>
                      <button className="text-button" type="button" onClick={() => setConfirmComment(null)}>
                        Keep
                      </button>
                    </>
                  ) : (
                    <button className="text-button" type="button" onClick={() => setConfirmComment(comment.id)}>
                      Delete
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )
      ) : null}
      {tab === "recaps" ? (
        months.length === 0 ? (
          <p className="quiet">No monthly recap yet. After a check-in, that month stays here for you to revisit.</p>
        ) : (
          <div className="moment-list">
            {months.map((month) => (
              <article className="calc moment-card" key={month}>
                <p className="plant-title">{monthLabel(month)}</p>
                <p className="quiet">Saved from that month. Later habit updates do not rewrite it.</p>
                <button className="btn-secondary" type="button" onClick={() => onOpenRecap(month)}>
                  Revisit
                </button>
              </article>
            ))}
          </div>
        )
      ) : null}
      {openStory ? (
        <StoryCommentsSheet
          storyId={openStory.id}
          title={openStory.title}
          userId={userId}
          avatar={avatar}
          live={thread}
          demo={[]}
          loadError={threadError}
          onClose={() => setOpenStory(null)}
          onLiveChange={(next) => {
            setThread(next);
            const hidden = new Set(next.filter((comment) => comment.deletedAt).map((comment) => comment.id));
            setComments((current) => current.filter((item) => !hidden.has(item.id)));
          }}
          onOpenAuthor={onOpenProfile}
        />
      ) : null}
    </PhoneShell>
  );
}

function commentDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
