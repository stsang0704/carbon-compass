import { useEffect, useRef, useState, type TouchEvent } from "react";
import { ArrowRight, Car, House, Leaf, Package, Plane, Share2, Shirt, Thermometer, Users, Utensils, X, type LucideIcon } from "lucide-react";
import { CategoryGlyph } from "../components/CategoryBreakdown";
import { RecapShareSheet } from "../components/RecapShareSheet";
import { StatLeaf } from "../components/Illustrations";
import { buildRecapStory, type RecapCommunity, type RecapShare, type RecapStory } from "../model/recap";
import { buildRecapShare } from "../model/recapShare";
import { snapshotsThrough } from "../model/activityHistory";
import { latestCheckIn, type CheckInSnapshot } from "../model/checkin";
import { formatCarbon } from "../model/format";
import type { AvatarConfig } from "../model/avatar";
import type { Answers, HabitId } from "../model/types";
import { fetchCommunityStories } from "../state/communityStories";
import { supabase } from "../lib/supabase";

type Props = {
  baseline: Answers;
  baselineMonth: string | null;
  checkIns: CheckInSnapshot[];
  userId: string;
  authorName: string;
  avatar: AvatarConfig;
  onClose: () => void;
  onExplore: () => void;
  onPublished: () => void;
  throughMonth?: string | null;
};

const chapters = ["Your journey", "Your progress", "Keep growing"] as const;

export function MonthRecap({ baseline, baselineMonth, checkIns, userId, authorName, avatar, onClose, onExplore, onPublished, throughMonth }: Props) {
  const [index, setIndex] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [community, setCommunity] = useState<RecapCommunity | null>(null);
  const history = throughMonth ? snapshotsThrough(checkIns, throughMonth) : checkIns;
  const reviewMonth = latestCheckIn(history)?.month || throughMonth || "";
  const story = buildRecapStory({ baseline, baselineMonth, checkIns: history, community });
  const shareCard = buildRecapShare({ baseline, baselineMonth, checkIns: history });
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!reviewMonth || !userId) return;
    let cancel = false;
    void loadRecapCommunity(userId, reviewMonth)
      .then((result) => {
        if (!cancel && result) setCommunity(result);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [reviewMonth, userId]);

  function go(next: number) {
    setIndex(Math.min(chapters.length - 1, Math.max(0, next)));
  }

  function onTouchStart(event: TouchEvent<HTMLElement>) {
    const target = event.target;
    if (target instanceof Element && target.closest("button, a")) return;
    const point = event.changedTouches[0];
    touch.current = point ? { x: point.clientX, y: point.clientY } : null;
  }

  function onTouchEnd(event: TouchEvent<HTMLElement>) {
    const start = touch.current;
    touch.current = null;
    const point = event.changedTouches[0];
    if (!start || !point) return;
    const dx = point.clientX - start.x;
    const dy = point.clientY - start.y;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy)) return;
    go(index + (dx < 0 ? 1 : -1));
  }

  return (
    <section className="month-recap" aria-label={`${story.monthText} recap`}>
      <header className="recap-top">
        <p className="recap-month">{story.monthText}</p>
        <button className="recap-close" type="button" onClick={onClose} aria-label="Close recap">
          <X size={20} strokeWidth={1.75} absoluteStrokeWidth />
        </button>
        <div className="recap-progress" aria-label={`Chapter ${index + 1} of ${chapters.length}`}>
          {chapters.map((label, chapter) => (
            <button
              key={label}
              type="button"
              className={chapter === index ? "is-on" : chapter < index ? "is-done" : ""}
              aria-label={label}
              aria-current={chapter === index ? "step" : undefined}
              onClick={() => go(chapter)}
            />
          ))}
        </div>
      </header>
      <div className="recap-body" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {index === 0 ? <Journey story={story} /> : null}
        {index === 1 ? <Progress story={story} /> : null}
        {index === 2 ? <Next story={story} onExplore={onExplore} onClose={onClose} onShare={() => setShareOpen(true)} /> : null}
      </div>
      {index < 2 ? (
        <footer className="recap-nav">
          <button className="recap-back" type="button" onClick={() => go(index - 1)} disabled={index === 0}>
            Back
          </button>
          <button className="recap-next" type="button" onClick={() => go(index + 1)}>
            Continue
          </button>
        </footer>
      ) : null}
      {shareOpen ? (
        <RecapShareSheet
          card={shareCard}
          userId={userId}
          authorName={authorName}
          avatar={avatar}
          onClose={() => setShareOpen(false)}
          onPublished={onPublished}
        />
      ) : null}
    </section>
  );
}

function Journey({ story }: { story: RecapStory }) {
  const journey = story.journey;
  return (
    <article className="recap-chapter">
      <p className="recap-kicker">{chapters[0]}</p>
      <h2>Look how far you've come.</h2>
      {journey.changeFigure ? (
        <p className="recap-hero">
          <strong>{journey.changeFigure}</strong>
          <span>{journey.changeWord}</span>
        </p>
      ) : journey.changeWord ? (
        <p className="recap-hero">
          <strong>{journey.changeWord}</strong>
        </p>
      ) : (
        <p className="recap-hero">
          <strong>{shortCarbon(journey.latestKg)}</strong>
          <span>estimated year</span>
        </p>
      )}
      {journey.previousKg !== null && journey.previousLabel ? (
        <FootprintBars
          previousKg={journey.previousKg}
          latestKg={journey.latestKg}
          previousLabel={journey.previousLabel}
        />
      ) : null}
      <p className="recap-copy">{journey.narrative}</p>
    </article>
  );
}

function FootprintBars({
  previousKg,
  latestKg,
  previousLabel,
}: {
  previousKg: number;
  latestKg: number;
  previousLabel: string;
}) {
  const max = Math.max(previousKg, latestKg, 1);
  const previousText = shortCarbon(previousKg);
  const latestText = shortCarbon(latestKg);
  return (
    <div
      className="recap-bars"
      role="img"
      aria-label={`${previousLabel} ${previousText}. Latest ${latestText}. Estimated annual footprint.`}
    >
      <Bar height={barHeight(previousKg, max)} tone="before" value={previousText} label={previousLabel} />
      <Bar height={barHeight(latestKg, max)} tone="after" value={latestText} label="Latest" />
    </div>
  );
}

function Bar({ height, tone, value, label }: { height: number; tone: "before" | "after"; value: string; label: string }) {
  return (
    <div>
      <span className={`recap-bar is-${tone}`} style={{ height }} />
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function Progress({ story }: { story: RecapStory }) {
  const { actions, answers, community, narrative } = story.progress;
  const empty = actions.length === 0 && answers.length === 0 && !community;
  return (
    <article className="recap-chapter">
      <p className="recap-kicker">{chapters[1]}</p>
      <h2>Every change tells a story.</h2>
      <p className="recap-copy">{narrative}</p>
      {empty ? (
        <div className="recap-empty" aria-hidden="true">
          <StatLeaf />
        </div>
      ) : null}
      {answers.length > 0 ? (
        <ul className="recap-cards">
          {answers.map((answer) => {
            const Icon = habitIcons[answer.id];
            return (
              <li key={answer.id}>
                <span className={`recap-card-icon recap-card-${answer.category}`}>
                  <Icon size={20} strokeWidth={1.75} absoluteStrokeWidth />
                </span>
                <div>
                  <p>{answer.name}</p>
                  <div className="recap-compare">
                    <span>{answer.before}</span>
                    <ArrowRight size={16} strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" />
                    <strong>{answer.after}</strong>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      {actions.length > 0 ? (
        <ul className="recap-cards">
          {actions.map((action) => (
            <li key={action.title}>
              <CategoryGlyph id={action.category} size={20} />
              <div>
                <p>{action.title}</p>
                <em>{action.detail}</em>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {community ? (
        <div className="recap-community">
          <Users size={20} strokeWidth={1.75} absoluteStrokeWidth />
          <strong>{community}</strong>
          <span>with the community</span>
        </div>
      ) : null}
    </article>
  );
}

function Next({
  story,
  onExplore,
  onClose,
  onShare,
}: {
  story: RecapStory;
  onExplore: () => void;
  onClose: () => void;
  onShare: () => void;
}) {
  const suggestion = story.next.suggestion;
  return (
    <article className="recap-chapter recap-chapter-next">
      <p className="recap-kicker">{chapters[2]}</p>
      <h2>Keep growing your impact.</h2>
      {story.next.improved ? <p className="recap-copy">{story.next.improved}</p> : null}
      <div className="recap-opportunity">
        <CategoryGlyph id={story.next.categoryId} size={28} />
        <div>
          <p>{story.next.categoryLabel}</p>
          <strong>{story.next.share}%</strong>
          <span>of your latest estimated year</span>
        </div>
      </div>
      <ShareBar shares={story.next.shares} highlight={story.next.categoryId} />
      <p className="recap-copy">{story.next.narrative}</p>
      {suggestion ? (
        <div className="recap-suggestion">
          <CategoryGlyph id={suggestion.category} size={22} />
          <div>
            <p>{suggestion.categoryLabel}</p>
            <strong>{suggestion.title}</strong>
            {suggestion.potential ? <p>{suggestion.potential}</p> : null}
          </div>
        </div>
      ) : null}
      <p className="recap-tagline">Small changes. Collective impact.</p>
      <p className="recap-share-invite">Every small change matters. Inspire others by sharing your progress.</p>
      <div className="recap-end">
        <button className="recap-next recap-share-open" type="button" onClick={onShare}>
          <Share2 size={18} strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" />
          Share
        </button>
        <button className="recap-next" type="button" onClick={onExplore}>
          Explore
        </button>
        <button className="recap-back" type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </article>
  );
}

function ShareBar({ shares, highlight }: { shares: RecapShare[]; highlight: RecapStory["next"]["categoryId"] }) {
  const total = shares.reduce((sum, share) => sum + share.share, 0);
  const label = shares.map((share) => `${share.label} ${share.share}%`).join(", ");
  return (
    <div className="recap-share">
      {total > 0 ? (
        <div className="recap-stack" role="img" aria-label={label}>
          {shares.map((share) =>
            share.share > 0 ? (
              <span
                key={share.id}
                className={`recap-stack-${share.id}${share.id === highlight ? " is-focus" : ""}`}
                style={{ width: `${(share.share / total) * 100}%` }}
              />
            ) : null,
          )}
        </div>
      ) : null}
      <ul className="recap-legend">
        {shares.map((share) => (
          <li key={share.id} className={share.id === highlight ? "is-focus" : ""}>
            <i className={`recap-dot recap-stack-${share.id}`} />
            <span>{share.label}</span>
            <strong>{share.share}%</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

const habitIcons: Record<HabitId, LucideIcon> = {
  dietShare: Leaf,
  foodWaste: Utensils,
  milesPerWeek: Car,
  flightsPerYear: Plane,
  homeType: House,
  winterTempF: Thermometer,
  clothesPerSeason: Shirt,
  ordersPerMonth: Package,
};

function shortCarbon(kg: number): string {
  const parts = formatCarbon(kg);
  return `${parts.value} ${parts.unit}`;
}

function barHeight(kg: number, max: number): number {
  if (!Number.isFinite(kg) || kg <= 0) return 8;
  return Math.max(12, Math.round((kg / max) * 104));
}

async function loadRecapCommunity(userId: string, month: string): Promise<RecapCommunity | null> {
  const stories = await fetchCommunityStories();
  if (stories.error) return null;
  const posts = stories.stories.filter((story) => story.authorId === userId && inMonth(story.createdAt, month)).length;
  if (!supabase) return { posts, comments: null };
  const { data, error } = await supabase
    .from("story_comments")
    .select("created_at, deleted_at")
    .eq("author_id", userId);
  if (error) return { posts, comments: null };
  const comments = (data ?? []).filter((row) => {
    const record = row as { created_at?: unknown; deleted_at?: unknown };
    return !record.deleted_at && typeof record.created_at === "string" && inMonth(record.created_at, month);
  }).length;
  return { posts, comments };
}

function inMonth(iso: string, month: string): boolean {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  return key === month;
}
