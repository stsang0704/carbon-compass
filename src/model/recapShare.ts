import { isRecId, recommendationById } from "../data/recommendations";
import { latestCheckIn, previousCheckIn, type CheckInSnapshot } from "./checkin";
import { calculate } from "./calculate";
import { monthLabel } from "./progress";
import type { Answers, Category } from "./types";
import { categories } from "./types";

export const recapShareMessage = "Small changes. Collective impact.";

export type RecapShareCard = {
  month: string;
  monthText: string;
  /** Logged trying or habit reflections. Null when this month has no saved check-in. */
  changesPracticed: number | null;
  contribution: { id: Category; label: string } | null;
  /** Honest category for an existing community post. Null when nothing identifies one. */
  postCategory: Category | null;
  /** Shown instead of a monthly kg figure. The saved model is an estimated year, not a measured month. */
  encouragement: string;
  message: typeof recapShareMessage;
};

export type ShareHero = {
  value: string;
  label: string;
};

export function buildRecapShare(input: {
  baseline: Answers;
  baselineMonth: string | null;
  checkIns: CheckInSnapshot[];
}): RecapShareCard {
  const latest = latestCheckIn(input.checkIns);
  const month = latest?.month ?? validMonth(input.baselineMonth);
  const monthText = month ? monthLabel(month) : "Your starting point";
  if (!latest) {
    return {
      month,
      monthText,
      changesPracticed: null,
      contribution: null,
      postCategory: null,
      encouragement: "This is a starting point, not a measured month.",
      message: recapShareMessage,
    };
  }

  const previous = previousCheckIn(input.checkIns, latest.month);
  const earlier = previous?.answers ?? input.baseline;
  const practiced = practicedChanges(latest);
  const contribution = greatestContribution(earlier, latest.answers);
  return {
    month,
    monthText,
    changesPracticed: practiced.count,
    contribution,
    postCategory: contribution?.id ?? practiced.category,
    encouragement: encouragementFor(practiced.count),
    message: recapShareMessage,
  };
}

/** The largest element on the card. A monthly kg total is never used. */
export function shareHero(card: RecapShareCard): ShareHero {
  if (card.changesPracticed != null && card.changesPracticed > 0) {
    return {
      value: String(card.changesPracticed),
      label: card.changesPracticed === 1 ? "lifestyle change practiced" : "lifestyle changes practiced",
    };
  }
  if (card.contribution) {
    return { value: card.contribution.label, label: "Greatest estimated contribution" };
  }
  return { value: "Showing up counts.", label: card.encouragement };
}

export function shareDetails(card: RecapShareCard): ShareHero[] {
  const details: ShareHero[] = [];
  const heroIsChanges = card.changesPracticed != null && card.changesPracticed > 0;
  if (card.changesPracticed === 0) {
    details.push({ value: "0", label: "lifestyle changes practiced" });
  }
  if (card.contribution && heroIsChanges) {
    details.push({ value: card.contribution.label, label: "Greatest estimated contribution" });
  }
  return details;
}

export function recapShareTitle(card: RecapShareCard): string {
  const title = card.month ? card.monthText : "My Month in Review";
  return title.slice(0, 80);
}

export function recapShareCaption(card: RecapShareCard, personalCaption = ""): string {
  const personal = personalCaption.trim();
  const text = personal || (card.monthText ? `${card.monthText}. ${card.message}` : card.message);
  return text.slice(0, 280);
}

export function publicAuthorName(name: unknown): string {
  if (typeof name !== "string") return "You";
  const trimmed = name.trim();
  if (!trimmed || trimmed.includes("@")) return "You";
  return trimmed.slice(0, 80);
}

function encouragementFor(changes: number): string {
  if (changes === 0) return "No changes logged yet. That's okay.";
  return "Monthly savings aren't measured. What you practiced still counts.";
}

function greatestContribution(earlier: Answers, latest: Answers): RecapShareCard["contribution"] {
  const before = calculate(earlier);
  const after = calculate(latest);
  let best: { id: Category; label: string; drop: number } | null = null;
  for (const category of categories) {
    const drop = before.byCategory[category.id].carbon - after.byCategory[category.id].carbon;
    if (drop >= 1 && (!best || drop > best.drop)) best = { id: category.id, label: category.label, drop };
  }
  return best ? { id: best.id, label: best.label } : null;
}

function practicedChanges(latest: CheckInSnapshot): { count: number; category: Category | null } {
  const counts: Record<Category, number> = { food: 0, travel: 0, home: 0, stuff: 0 };
  const seen = new Set<string>();
  for (const id of latest.selectedRecIds) {
    if (!isRecId(id) || seen.has(id)) continue;
    const status = latest.reflections[id];
    if (status !== "trying" && status !== "habit") continue;
    seen.add(id);
    counts[recommendationById(id).category] += 1;
  }
  let category: Category | null = null;
  let most = 0;
  for (const item of categories) {
    if (counts[item.id] > most) {
      most = counts[item.id];
      category = item.id;
    }
  }
  return { count: seen.size, category };
}

function validMonth(month: string | null | undefined): string {
  return month && /^\d{4}-\d{2}$/.test(month) ? month : "";
}
