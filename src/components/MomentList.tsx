import { useEffect, useState } from "react";
import { StoryCommentsSheet } from "./StoryCommentsSheet";
import type { AvatarConfig } from "../model/avatar";
import { monthLabel } from "../model/progress";
import { deleteCommunityStory, type CommunityStory } from "../state/communityStories";
import { fetchStoryComments, type StoryComment } from "../state/storyComments";

export function MomentList({
  stories,
  userId,
  avatar,
  canDelete,
  gallery = false,
  empty,
  onOpenProfile,
}: {
  stories: CommunityStory[];
  userId: string | null;
  avatar: AvatarConfig;
  canDelete: boolean;
  gallery?: boolean;
  empty: string;
  onOpenProfile?: (userId: string) => void;
}) {
  const [items, setItems] = useState(stories);
  const [openId, setOpenId] = useState<string | null>(null);
  const [comments, setComments] = useState<StoryComment[]>([]);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const open = items.find((story) => story.id === openId) ?? null;

  useEffect(() => {
    setItems(stories);
  }, [stories]);

  useEffect(() => {
    if (!openId) return;
    let cancel = false;
    void fetchStoryComments([openId]).then((result) => {
      if (cancel) return;
      setComments(result.comments);
      setCommentError(result.error);
    });
    return () => {
      cancel = true;
    };
  }, [openId]);

  if (items.length === 0) return <p className="quiet">{empty}</p>;

  return (
    <>
      <div className="moment-list">
        {items.map((story) => {
          const copy = gallery ? galleryCopy(story) : { date: storyDate(story.createdAt), title: story.title, caption: story.caption };
          return (
          <article className="calc moment-card" key={story.id}>
            <button className="moment-open" type="button" aria-label={story.title} onClick={() => setOpenId(story.id)}>
              {story.photoUrl ? <img className="cc-story-photo" src={story.photoUrl} alt="" /> : null}
              {copy.date ? <p className="quiet">{copy.date}</p> : null}
              {copy.title ? <p className="plant-title">{copy.title}</p> : null}
              {copy.caption ? <p className="moment-caption">{copy.caption}</p> : null}
            </button>
            {canDelete ? (
              <div className="cc-delete-row">
                {confirmId === story.id ? (
                  <>
                    <p>Delete this post? Comments on it will be removed too.</p>
                    <button
                      className="text-button"
                      type="button"
                      disabled={deleting}
                      onClick={() => {
                        setDeleting(true);
                        setDeleteError(null);
                        void deleteCommunityStory(story.id).then((result) => {
                          setDeleting(false);
                          if (result.error) {
                            setDeleteError(result.error);
                            return;
                          }
                          setItems((current) => current.filter((item) => item.id !== story.id));
                          setConfirmId(null);
                          if (openId === story.id) setOpenId(null);
                        });
                      }}
                    >
                      {deleting ? "Deleting…" : "Delete post"}
                    </button>
                    <button className="text-button" type="button" onClick={() => setConfirmId(null)} disabled={deleting}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <button className="text-button" type="button" onClick={() => setConfirmId(story.id)}>
                    Delete
                  </button>
                )}
                {deleteError && confirmId === story.id ? <p className="impact-share-error">{deleteError}</p> : null}
              </div>
            ) : null}
          </article>
          );
        })}
      </div>
      {open ? (
        <StoryCommentsSheet
          storyId={open.id}
          title={open.title}
          userId={userId}
          avatar={avatar}
          live={comments}
          demo={[]}
          loadError={commentError}
          onClose={() => setOpenId(null)}
          onLiveChange={setComments}
          onOpenAuthor={onOpenProfile}
        />
      ) : null}
    </>
  );
}

const monthTitle = /^(January|February|March|April|May|June|July|August|September|October|November|December) \d{4}$/;
const generatedCaption = /^(?:(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4}\. )?Small changes\. Collective impact\.$/;

function galleryCopy(story: CommunityStory): { date: string; title: string; caption: string } {
  const title = story.title.trim();
  const caption = story.caption.trim();
  const dated = storyDate(story.createdAt);
  const titleIsMonth = monthTitle.test(title);
  return {
    date: titleIsMonth && dated === title ? "" : dated,
    title: titleIsMonth && story.photoUrl ? "" : title,
    caption: generatedCaption.test(caption) ? "" : caption,
  };
}

function storyDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const month = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  return monthLabel(month);
}
