import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CategoryGlyph } from "../components/CategoryBreakdown";
import { CommentGlyph, CheckGlyph, HeartGlyph, PlusGlyph, Portrait, SceneArt } from "../components/Illustrations";
import { AvatarPortrait } from "../components/AvatarPortrait";
import { PhoneShell } from "../components/PhoneShell";
import type { AvatarConfig } from "../model/avatar";
import { ShareStorySheet } from "../components/ShareStorySheet";
import { StoryCommentsSheet } from "../components/StoryCommentsSheet";
import type { RecId } from "../data/recommendations";
import { CollectiveImpactCard } from "../components/CollectiveImpactCard";
import { communityPhotoSamples, homeActivities, type ActivityScene, type HomeActivity } from "../data/together";
import type { Category } from "../model/types";
import { visibleName } from "../model/username";
import { useAuth } from "../state/auth";
import { deleteCommunityStory, fetchCommunityStories, type CommunityStory } from "../state/communityStories";
import { fetchPublicProfiles, isProfileUserId } from "../state/communityProfiles";
import { fetchFriendships } from "../state/friendships";
import { demoThreads, fetchStoryComments, type StoryComment } from "../state/storyComments";

const categoryLabel: Record<Category, string> = {
  food: "Food",
  travel: "Travel",
  home: "Home",
  stuff: "Clothing",
};

type Props = {
  selected: RecId[];
  avatar: AvatarConfig;
  refreshKey: number;
  onTry: (id: RecId) => void;
  onBrowse: (category: Category) => void;
  onOpenProfile: (userId: string) => void;
  onFindFriends: () => void;
  focusStoryId: string | null;
  onFocusStoryHandled: () => void;
  restoreScroll: number;
};

const storyIds = [...new Set([...homeActivities, ...communityPhotoSamples].map((item) => item.postId))];

const sceneForCategory: Record<Category, ActivityScene> = {
  food: "salad",
  travel: "bike",
  home: "thermostat",
  stuff: "mend",
};

const recForCategory: Record<Category, RecId> = {
  food: "food-plant-meal",
  travel: "travel-walk",
  home: "home-thermostat",
  stuff: "clothes-repair",
};

type FeedCard = HomeActivity & {
  photoUrl?: string | null;
  authorId?: string;
};

export function Together({
  selected,
  avatar,
  refreshKey,
  onTry,
  onOpenProfile,
  onFindFriends,
  focusStoryId,
  onFocusStoryHandled,
  restoreScroll,
}: Props) {
  const { session } = useAuth();
  const rootRef = useRef<HTMLDivElement>(null);
  const [audience, setAudience] = useState<"everyone" | "friends">("everyone");
  const [friendIds, setFriendIds] = useState<Set<string>>(new Set());
  const [friendsReady, setFriendsReady] = useState(false);
  const [friendError, setFriendError] = useState<string | null>(null);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [hearted, setHearted] = useState<Record<string, boolean>>({});
  const [liveComments, setLiveComments] = useState<StoryComment[]>([]);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [openStory, setOpenStory] = useState<FeedCard | null>(null);
  const [stories, setStories] = useState<CommunityStory[]>([]);
  const [storiesLoaded, setStoriesLoaded] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [authorAvatars, setAuthorAvatars] = useState<Record<string, AvatarConfig>>({});
  const [shareHost, setShareHost] = useState<HTMLElement | null>(null);
  const mine = session?.user.id ?? "";
  const shared = stories.map(storyCard);
  const visibleShared = audience === "everyone"
    ? shared
    : shared.filter((card) => card.authorId === mine || friendIds.has(card.authorId ?? ""));
  const samples = audience === "everyone" ? communityPhotoSamples : [];
  const saved = audience === "everyone"
    ? homeActivities.filter((item) => item.feed === "community").map((item) => ({ ...item, sample: true }))
    : [];
  const cards: FeedCard[] = [...visibleShared, ...samples, ...saved];

  const seenFeed = useRef<"everyone" | "friends" | null>(null);
  useEffect(() => {
    const pane = rootRef.current?.closest(".view-pane");
    if (!(pane instanceof HTMLElement)) return;
    if (seenFeed.current === audience) return;
    const first = seenFeed.current === null;
    seenFeed.current = audience;
    if (first) {
      pane.scrollTop = restoreScroll;
      return;
    }
    pane.scrollTo({ top: 0 });
  }, [audience, restoreScroll]);

  useEffect(() => {
    const host = rootRef.current?.closest(".app-shell");
    setShareHost(host instanceof HTMLElement ? host : null);
  }, []);

  useEffect(() => {
    let cancel = false;
    void fetchCommunityStories().then((result) => {
      if (cancel) return;
      setStories(result.stories);
      setFeedError(result.error);
      setStoriesLoaded(true);
    });
    return () => {
      cancel = true;
    };
  }, [refreshKey]);

  useEffect(() => {
    if (refreshKey === 0) return;
    setAudience("everyone");
  }, [refreshKey]);

  useEffect(() => {
    if (!session) return;
    let cancel = false;
    void fetchFriendships().then((result) => {
      if (cancel) return;
      setFriendIds(new Set(result.links.filter((link) => link.state === "friends").map((link) => link.id)));
      setFriendError(result.error);
      setFriendsReady(true);
    });
    return () => {
      cancel = true;
    };
  }, [session, refreshKey]);

  const openedFocus = useRef<string | null>(null);
  useEffect(() => {
    if (!focusStoryId) {
      openedFocus.current = null;
      return;
    }
    if (!storiesLoaded || openedFocus.current === focusStoryId) return;
    const pool = [
      ...stories.map(storyCard),
      ...communityPhotoSamples,
      ...homeActivities.filter((item) => item.feed === "community").map((item) => ({ ...item, sample: true as const })),
    ];
    const card = pool.find((item) => item.postId === focusStoryId);
    openedFocus.current = focusStoryId;
    if (card) {
      setAudience("everyone");
      setOpenStory(card);
    }
    onFocusStoryHandled();
  }, [focusStoryId, stories, storiesLoaded, onFocusStoryHandled]);

  const commentKey = [...storyIds, ...stories.map((story) => story.id)].join("|");
  useEffect(() => {
    let cancel = false;
    void fetchStoryComments(commentKey.split("|").filter(Boolean)).then((result) => {
      if (cancel) return;
      setLiveComments(result.comments);
      setCommentError(result.error);
    });
    return () => {
      cancel = true;
    };
  }, [commentKey]);

  const profileKey = [...stories.map((story) => story.authorId), ...liveComments.map((comment) => comment.authorId)].filter(Boolean).join("|");
  useEffect(() => {
    const ids = [...new Set(profileKey.split("|").filter(Boolean))];
    if (ids.length === 0) return;
    let cancel = false;
    void fetchPublicProfiles(ids).then((result) => {
      if (cancel || result.error) return;
      const next: Record<string, AvatarConfig> = {};
      for (const card of result.profiles) {
        if (card.avatar) next[card.id] = card.avatar;
      }
      setAuthorAvatars(next);
    });
    return () => {
      cancel = true;
    };
  }, [profileKey]);

  return (
    <div className="cc-home" ref={rootRef}>
      <PhoneShell
        hero={
          <>
            <h2>Community</h2>
            <p className="lede">Small changes, shared journeys.</p>
          </>
        }
      >
        <CollectiveImpactCard />

        <section className="rec-section cc-trying" aria-labelledby="trying-heading">
          <h3 id="trying-heading">What others are trying</h3>
          {audience === "everyone" ? <p className="quiet">Posts marked Sample are examples.</p> : null}
          <div className="cc-trying-tools">
            <div className="cc-audience" role="tablist" aria-label="Whose posts">
              <button type="button" role="tab" aria-selected={audience === "everyone"} onClick={() => setAudience("everyone")}>
                Everyone
              </button>
              <button type="button" role="tab" aria-selected={audience === "friends"} onClick={() => setAudience("friends")}>
                My friends
              </button>
            </div>
            {session ? (
              <button className="btn-secondary cc-share-open" type="button" onClick={() => setSharing(true)}>
                <PlusGlyph />
                Share
              </button>
            ) : null}
          </div>
          {feedError ? <p className="quiet">{feedError}</p> : null}
          {audience === "friends" && friendError ? <p className="auth-error">{friendError}</p> : null}
          {audience === "friends" && !friendsReady && !friendError ? <p className="quiet">Loading friends…</p> : null}
          {audience === "friends" && friendsReady && !friendError && friendIds.size === 0 ? (
            <div className="friend-empty">
              <p>Find friends to share your sustainability journey with.</p>
              <button className="btn-primary" type="button" onClick={onFindFriends}>
                Find friends
              </button>
            </div>
          ) : null}
          {audience === "friends" && friendsReady && !friendError && friendIds.size > 0 && visibleShared.length === 0 ? (
            <p className="quiet">No posts from your friends yet.</p>
          ) : null}
          {audience === "everyone" || (friendsReady && !friendError && friendIds.size > 0) ? (
          <div className="cc-story-feed">
            {cards.map((card) => (
              <ActivityCard
                key={card.id}
                card={card}
                hearted={Boolean(hearted[card.id])}
                trying={selected.includes(card.recId)}
                avatar={card.authorId === session?.user.id ? avatar : card.authorId ? authorAvatars[card.authorId] ?? null : null}
                onOpenProfile={authorOpener(card, onOpenProfile)}
                canDelete={Boolean(card.authorId && card.authorId === session?.user.id && !card.sample)}
                onHeart={() => setHearted((current) => ({ ...current, [card.id]: !current[card.id] }))}
                onTry={() => onTry(card.recId)}
                onComments={() => setOpenStory(card)}
                onDelete={async () => {
                  const result = await deleteCommunityStory(card.postId);
                  if (result.error) return result.error;
                  setStories((current) => current.filter((story) => story.id !== card.postId));
                  setOpenStory((current) => (current?.postId === card.postId ? null : current));
                  return null;
                }}
              />
            ))}
          </div>
          ) : null}
        </section>
      </PhoneShell>
      {sharing && session
        ? createPortal(
            <ShareStorySheet
              userId={session.user.id}
              authorName={authorLabel(session.user.user_metadata?.display_name, session.user.user_metadata?.username)}
              onClose={() => setSharing(false)}
              onPublished={(story) => {
                setStories((current) => [story, ...current.filter((item) => item.id !== story.id)]);
                setAudience("everyone");
                setSharing(false);
              }}
            />,
            shareHost ?? rootRef.current ?? document.body,
          )
        : null}
      {openStory ? (
        <StoryCommentsSheet
          storyId={openStory.postId}
          title={openStory.title}
          userId={session?.user.id ?? null}
          avatar={avatar}
          live={liveComments}
          demo={demoThreads(openStory.postId)}
          loadError={commentError}
          onClose={() => setOpenStory(null)}
          onLiveChange={setLiveComments}
          authorAvatars={authorAvatars}
          onOpenAuthor={(authorId) => {
            setOpenStory(null);
            onOpenProfile(authorId);
          }}
        />
      ) : null}
    </div>
  );
}

function ActivityCard({
  card,
  hearted,
  trying,
  avatar,
  canDelete,
  onOpenProfile,
  onHeart,
  onTry,
  onComments,
  onDelete,
}: {
  card: FeedCard;
  hearted: boolean;
  trying: boolean;
  avatar: AvatarConfig | null;
  canDelete: boolean;
  onOpenProfile?: () => void;
  onHeart: () => void;
  onTry: () => void;
  onComments: () => void;
  onDelete: () => Promise<string | null>;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  return (
    <article className={`calc cc-activity cc-activity-${card.category}`}>
      <div className="cc-card-top">
        <div className="cc-card-copy">
          {onOpenProfile ? (
            <button
              className={`cc-letter cc-person${avatar ? " has-photo" : ""}`}
              type="button"
              aria-label={`View ${card.author}'s profile`}
              onClick={(event) => {
                event.stopPropagation();
                onOpenProfile();
              }}
            >
              {avatar ? <AvatarPortrait avatar={avatar} /> : card.letter}
            </button>
          ) : avatar ? (
            <span className="cc-letter has-photo">
              <AvatarPortrait avatar={avatar} />
            </span>
          ) : card.letter ? (
            <span className="cc-letter" aria-hidden="true">
              {card.letter}
            </span>
          ) : (
            <Portrait id={card.portrait} className="cc-card-portrait" />
          )}
          <div>
            {onOpenProfile ? (
              <button
                className="cc-person-name"
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onOpenProfile();
                }}
              >
                {card.author} is trying
              </button>
            ) : (
              <p className="quiet">{card.sample ? `Sample · ${card.author} is trying` : `${card.author} is trying`}</p>
            )}
            <p className="plant-title">{card.title}</p>
            <span className={`rec-share-tag cc-tag cc-tag-${card.category}`}>
              <CategoryGlyph id={card.category} size={14} />
              {categoryLabel[card.category]}
            </span>
          </div>
        </div>
        {card.photoUrl ? null : <SceneArt scene={card.scene} className="cc-scene" />}
      </div>
      {card.photoUrl ? <img className="cc-story-photo" src={card.photoUrl} alt={card.photoAlt ?? card.title} /> : null}
      {card.caption ? <p className="cc-story-caption">{card.caption}</p> : null}
      <div className="cc-card-actions">
        <button
          className={`cc-heart ${hearted ? "is-on" : ""}`}
          type="button"
          aria-pressed={hearted}
          aria-label={hearted ? `Encouragement sent to ${card.author}` : `Encourage ${card.author}`}
          onClick={onHeart}
        >
          <HeartGlyph filled={hearted} />
        </button>
        <button
          className="cc-comment"
          type="button"
          aria-label={`Comment on ${card.title}`}
          onClick={onComments}
        >
          <CommentGlyph />
        </button>
        <button className={`btn-primary cc-try ${trying ? "is-on" : ""}`} type="button" aria-pressed={trying} onClick={onTry}>
          {trying ? <CheckGlyph /> : <PlusGlyph />}
          {trying ? "Trying this" : "Try it too"}
        </button>
      </div>
      {canDelete ? (
        <div className="cc-delete-row">
          {confirmDelete ? (
            <>
              <p>Delete this post? Comments on it will be removed too.</p>
              <button
                className="text-button"
                type="button"
                disabled={deleting}
                onClick={() => {
                  setDeleting(true);
                  setDeleteError(null);
                  void onDelete().then((message) => {
                    setDeleting(false);
                    if (message) {
                      setDeleteError(message);
                      return;
                    }
                    setConfirmDelete(false);
                  });
                }}
              >
                {deleting ? "Deleting…" : "Delete post"}
              </button>
              <button className="text-button" type="button" onClick={() => setConfirmDelete(false)} disabled={deleting}>
                Cancel
              </button>
            </>
          ) : (
            <button className="text-button" type="button" onClick={() => setConfirmDelete(true)}>
              Delete
            </button>
          )}
          {deleteError ? <p className="impact-share-error">{deleteError}</p> : null}
        </div>
      ) : null}
    </article>
  );
}

function authorOpener(card: FeedCard, open: (userId: string) => void) {
  const id = card.authorId;
  if (!isProfileUserId(id) || card.sample) return undefined;
  return () => open(id);
}

function storyCard(story: CommunityStory): FeedCard {
  const letter = story.authorName.trim().slice(0, 1).toUpperCase() || "?";
  return {
    id: story.id,
    postId: story.id,
    author: story.authorName,
    portrait: "alex",
    letter,
    authorId: story.authorId,
    title: story.title,
    caption: story.caption,
    photoUrl: story.photoUrl,
    category: story.category,
    recId: recForCategory[story.category],
    scene: sceneForCategory[story.category],
    feed: "community",
  };
}

function authorLabel(displayName: unknown, username: unknown): string {
  return visibleName(displayName, username) || "You";
}

