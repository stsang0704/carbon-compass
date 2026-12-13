import { changedHabitIds, formatAnswer, habits } from "../data/habits";
import {
  isRecId,
  personalizedRecommendations,
  recommendationById,
  type RecId,
} from "../data/recommendations";
import {
  footprintKg,
  latestCheckIn,
  percentChange,
  previousCheckIn,
  describePercent,
  type CheckInSnapshot,
  type ReflectionChoice,
} from "./checkin";
import { calculate } from "./calculate";
import { withInheritedHomeDetails } from "./homeDetails";
import { formatCarbonPerYear } from "./format";
import { monthLabel } from "./progress";
import type { Answers, Category, HabitId } from "./types";
import { categories } from "./types";

export type RecapCommunity = {
  posts: number;
  comments: number | null;
};

export type ReportedAction = {
  title: string;
  category: Category;
  status: "trying" | "habit";
  detail: string;
};

export type ReportedAnswer = {
  id: HabitId;
  name: string;
  category: Category;
  before: string;
  after: string;
};

export type RecapShare = {
  id: Category;
  label: string;
  share: number;
};

export type RecapSuggestion = {
  title: string;
  how: string;
  category: Category;
  categoryLabel: string;
  potential: string | null;
};

export type RecapStory = {
  month: string;
  monthText: string;
  journey: {
    startingPoint: boolean;
    latest: string;
    latestKg: number;
    previous: string | null;
    previousKg: number | null;
    previousLabel: string | null;
    change: string | null;
    changeFigure: string | null;
    changeWord: string | null;
    narrative: string;
  };
  progress: {
    actions: ReportedAction[];
    answers: ReportedAnswer[];
    community: string | null;
    narrative: string;
  };
  next: {
    categoryId: Category;
    categoryLabel: string;
    share: number;
    shares: RecapShare[];
    suggestion: RecapSuggestion | null;
    improved: string | null;
    narrative: string;
  };
};

export function buildRecapStory(input: {
  baseline: Answers;
  baselineMonth: string | null;
  checkIns: CheckInSnapshot[];
  community?: RecapCommunity | null;
}): RecapStory {
  const latest = latestCheckIn(input.checkIns);
  const previous = latest ? previousCheckIn(input.checkIns, latest.month) : null;
  const answers = withInheritedHomeDetails(input.baseline, latest?.answers ?? input.baseline);
  const month = latest?.month ?? validMonth(input.baselineMonth);
  const latestKg = footprintKg(answers);
  const journey = journeyChapter({
    latestKg,
    previous,
    previousKg: previous ? footprintKg(withInheritedHomeDetails(input.baseline, previous.answers)) : null,
    hasCheckIn: Boolean(latest),
    baselineKg: footprintKg(input.baseline),
    baselineMonth: validMonth(input.baselineMonth),
  });
  const earlierAnswers = previous?.answers ?? (latest ? input.baseline : null);
  const progress = progressChapter(latest, earlierAnswers, input.community ?? null);
  const next = nextChapter(answers, latest?.selectedRecIds ?? [], earlierAnswers);
  return {
    month,
    monthText: month ? monthLabel(month) : "Your starting point",
    journey,
    progress,
    next,
  };
}

function journeyChapter(input: {
  latestKg: number;
  previous: CheckInSnapshot | null;
  previousKg: number | null;
  hasCheckIn: boolean;
  baselineKg: number;
  baselineMonth: string;
}): RecapStory["journey"] {
  const latest = formatCarbonPerYear(input.latestKg);
  if (!input.hasCheckIn) {
    return {
      startingPoint: true,
      latest,
      latestKg: input.latestKg,
      previous: null,
      previousKg: null,
      previousLabel: null,
      change: null,
      changeFigure: null,
      changeWord: null,
      narrative: "This is your starting point: an estimated year, not one month of emissions.",
    };
  }
  if (input.previous) {
    return comparedJourney(
      input.latestKg,
      input.previousKg ?? footprintKg(input.previous.answers),
      `your ${monthLabel(input.previous.month)} estimate`,
      "Earlier estimate",
    );
  }
  const started = input.baselineMonth ? `your ${monthLabel(input.baselineMonth)} survey` : "your survey";
  return comparedJourney(input.latestKg, input.baselineKg, started, "When you started");
}

function comparedJourney(
  latestKg: number,
  earlierKg: number,
  earlierName: string,
  previousLabel: string,
): RecapStory["journey"] {
  const latest = formatCarbonPerYear(latestKg);
  const previous = formatCarbonPerYear(earlierKg);
  const described = describePercent(percentChange(earlierKg, latestKg));
  const parts = changeParts(described);
  const shared = {
    startingPoint: false,
    latest,
    latestKg,
    previous,
    previousKg: earlierKg,
    previousLabel,
    change: described.direction === "unavailable" ? null : described.label,
    changeFigure: parts.figure,
    changeWord: parts.word,
  };
  if (described.direction === "decrease") {
    return { ...shared, narrative: `Lower than ${earlierName}, as an estimated year.` };
  }
  if (described.direction === "increase") {
    return { ...shared, narrative: `Higher than ${earlierName}. An estimated year, not a verdict.` };
  }
  if (described.direction === "same") {
    return { ...shared, narrative: `About the same as ${earlierName}, as an estimated year.` };
  }
  return { ...shared, narrative: described.label };
}

function changeParts(described: { direction: string; label: string }): { figure: string | null; word: string | null } {
  if (described.direction === "decrease" || described.direction === "increase") {
    const space = described.label.indexOf(" ");
    return { figure: described.label.slice(0, space), word: described.label.slice(space + 1) };
  }
  if (described.direction === "same") return { figure: null, word: "No change" };
  return { figure: null, word: null };
}

function progressChapter(
  latest: CheckInSnapshot | null,
  earlierAnswers: Answers | null,
  community: RecapCommunity | null,
): RecapStory["progress"] {
  const actions = reportedActions(latest);
  const answers = earlierAnswers && latest ? reportedAnswerChanges(earlierAnswers, latest.answers) : [];
  const communityLine = communityLineFor(community);
  return { actions, answers, community: communityLine, narrative: progressNarrative(actions.length, answers.length, Boolean(communityLine)) };
}

function progressNarrative(actionCount: number, answerCount: number, hasCommunity: boolean): string {
  if (actionCount > 0 && answerCount > 0) return "Habits and answers you updated, not a measured saving.";
  if (actionCount > 0) return "Habits you reported, not a measured saving.";
  if (answerCount > 0) return "Answers you updated.";
  if (hasCommunity) return "Shared with the community.";
  return "Nothing new was logged this month. Review a habit whenever it changes.";
}

function nextChapter(answers: Answers, selected: readonly RecId[], earlier: Answers | null): RecapStory["next"] {
  const footprint = calculate(answers);
  const ranked = categories
    .map((category) => ({ ...category, carbon: footprint.byCategory[category.id].carbon }))
    .sort((left, right) => right.carbon - left.carbon);
  const largest = ranked[0];
  const total = ranked.reduce((sum, row) => sum + row.carbon, 0);
  const share = categoryShare(largest.carbon, total);
  const shares = ranked.map((row) => ({ id: row.id, label: row.label, share: categoryShare(row.carbon, total) }));
  const suggestion = pickSuggestion(answers, selected, largest.id);
  const narrative = suggestion ? "One step you could try." : "Explore still has more steps.";
  return {
    categoryId: largest.id,
    categoryLabel: largest.label,
    share,
    shares,
    suggestion,
    improved: earlier ? improvedCategory(earlier, answers) : null,
    narrative,
  };
}

function improvedCategory(before: Answers, after: Answers): string | null {
  const earlier = calculate(before);
  const latest = calculate(after);
  let best: { label: string; drop: number } | null = null;
  for (const category of categories) {
    const drop = earlier.byCategory[category.id].carbon - latest.byCategory[category.id].carbon;
    if (drop >= 1 && (!best || drop > best.drop)) best = { label: category.label, drop };
  }
  return best ? `${best.label} moved down the most in this estimated year.` : null;
}

function categoryShare(value: number, total: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((value / total) * 100)));
}

function pickSuggestion(answers: Answers, selected: readonly RecId[], category: Category): RecapSuggestion | null {
  const ranked = personalizedRecommendations(answers, selected, 8);
  const inCategory = ranked.filter((item) => item.rec.category === category);
  const chosen =
    inCategory.find((item) => item.rec.depth === "ease") ??
    inCategory[0] ??
    ranked.find((item) => item.rec.difficulty === "easy") ??
    ranked[0];
  if (!chosen) return null;
  return {
    title: chosen.rec.title,
    how: chosen.rec.how,
    category: chosen.rec.category,
    categoryLabel: categoryLabel(chosen.rec.category),
    potential: potentialLine(chosen.saved),
  };
}

function reportedActions(latest: CheckInSnapshot | null): ReportedAction[] {
  if (!latest) return [];
  const actions: ReportedAction[] = [];
  for (const id of latest.selectedRecIds) {
    if (!isRecId(id)) continue;
    const status = loggedStatus(latest.reflections[id]);
    if (!status) continue;
    const rec = recommendationById(id);
    actions.push({
      title: rec.title,
      category: rec.category,
      status,
      detail: status === "habit" ? "Habit" : "Trying",
    });
  }
  return actions.slice(0, 4);
}

function loggedStatus(choice: ReflectionChoice | undefined): "trying" | "habit" | null {
  if (choice === "trying" || choice === "habit") return choice;
  return null;
}

function reportedAnswerChanges(before: Answers, after: Answers): ReportedAnswer[] {
  return changedHabitIds(before, after)
    .map((id) => {
      const habit = habits.find((item) => item.id === id);
      const previous = formatAnswer(id, before[id]);
      const next = formatAnswer(id, after[id]);
      if (!habit || previous === next) return null;
      return { id, name: habit.name, category: habit.category, before: previous, after: next };
    })
    .filter((item): item is ReportedAnswer => item !== null)
    .slice(0, 3);
}

function communityLineFor(community: RecapCommunity | null): string | null {
  if (!community) return null;
  const posts = Math.max(0, Math.floor(community.posts));
  const comments = community.comments === null ? null : Math.max(0, Math.floor(community.comments));
  const parts: string[] = [];
  if (posts > 0) parts.push(posts === 1 ? "1 post" : `${posts} posts`);
  if (comments && comments > 0) parts.push(comments === 1 ? "1 comment" : `${comments} comments`);
  if (parts.length === 0) return null;
  return parts.join(" · ");
}

function potentialLine(savedKg: number): string | null {
  if (!Number.isFinite(savedKg) || savedKg < 1) return null;
  const amount = Math.round(savedKg).toLocaleString("en-US");
  return `About ${amount} kg CO₂e / year, if you try it.`;
}

function categoryLabel(id: Category): string {
  return categories.find((category) => category.id === id)?.label ?? "This area";
}

function validMonth(month: string | null | undefined): string {
  return month && /^\d{4}-\d{2}$/.test(month) ? month : "";
}
