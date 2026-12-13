import { changedHabitIds as habitDiff, sameAnswer } from "../data/habits";
import { withInheritedHomeDetails } from "./homeDetails";
import type { RecId } from "../data/recommendations";
import { calculate } from "./calculate";
import { formatCarbon } from "./format";
import type { Answers, Category, HabitId } from "./types";
import { categories, habitOrder } from "./types";

/** Personal reflection only. These choices never enter calculate(). */
export type ReflectionChoice = "not-yet" | "trying" | "habit";

export const reflectionOptions: { id: ReflectionChoice; label: string }[] = [
  { id: "not-yet", label: "Not yet, but I'd like to." },
  { id: "trying", label: "Yes, I'm giving it a try!" },
  { id: "habit", label: "Yes, it's become a regular habit." },
];

export type CheckInSnapshot = {
  month: string;
  /** ISO time of a habit update. Older monthly snapshots omit this. */
  savedAt?: string;
  answers: Answers;
  carbonKg: number;
  selectedRecIds: RecId[];
  reflections: Partial<Record<RecId, ReflectionChoice>>;
  changedHabitIds?: HabitId[];
  changedCategories?: Category[];
};

export type ChangeDirection = "decrease" | "increase" | "same" | "unavailable";

export function cloneAnswers(answers: Answers): Answers {
  return JSON.parse(JSON.stringify(answers)) as Answers;
}

/** Annual carbon from lifestyle answers, using the same calculate() as the rest of the app. */
export function footprintKg(answers: Answers): number {
  return calculate(answers).totals.carbon;
}

export function percentChange(fromKg: number, toKg: number): number | null {
  if (!Number.isFinite(fromKg) || !Number.isFinite(toKg) || fromKg <= 0) return null;
  return ((toKg - fromKg) / fromKg) * 100;
}

export function describePercent(percent: number | null): { direction: ChangeDirection; label: string } {
  if (percent === null || !Number.isFinite(percent)) {
    return {
      direction: "unavailable",
      label: "A percentage needs a starting footprint above zero.",
    };
  }
  const rounded = Math.round(Math.abs(percent) * 10) / 10;
  if (rounded === 0) return { direction: "same", label: "No change" };
  const shown = rounded >= 10 ? String(Math.round(Math.abs(percent))) : rounded.toFixed(1);
  if (percent < 0) return { direction: "decrease", label: `${shown}% decrease` };
  return { direction: "increase", label: `${shown}% increase` };
}

export function footprintComparison(fromKg: number, toKg: number, fromLabel: string): string {
  const change = describePercent(percentChange(fromKg, toKg));
  if (change.direction === "unavailable") return change.label;
  if (change.direction === "same") return `About the same as ${fromLabel}.`;
  const delta = Math.abs(Math.round(toKg - fromKg)).toLocaleString("en-US");
  const direction = change.direction === "decrease" ? "lower" : "higher";
  return `About ${delta} kg CO₂e ${direction} than ${fromLabel}. ${change.label}.`;
}

/** Older helper. A later save for the same month replaces that month. New habit updates use appendAssessment. */
export function upsertCheckIn(existing: CheckInSnapshot[] | undefined, next: CheckInSnapshot): CheckInSnapshot[] {
  const list = [...(existing ?? [])];
  const index = list.findIndex((item) => item.month === next.month && !item.savedAt && !next.savedAt);
  if (index >= 0) list[index] = next;
  else list.push(next);
  return list.sort(compareSnapshots);
}

/** Adds a dated snapshot. An unchanged set of answers does not create another entry. */
export function appendAssessment(existing: CheckInSnapshot[] | undefined, next: CheckInSnapshot): CheckInSnapshot[] {
  const list = [...(existing ?? [])];
  const latest = latestCheckIn(list);
  const prior = latest?.answers;
  if (prior && sameAnswers(prior, next.answers)) return list.sort(compareSnapshots);
  list.push(next);
  return list.sort(compareSnapshots);
}

export function assessmentTime(snapshot: Pick<CheckInSnapshot, "month" | "savedAt">): string {
  if (snapshot.savedAt && !Number.isNaN(Date.parse(snapshot.savedAt))) return snapshot.savedAt;
  return `${snapshot.month}-01T00:00:00.000Z`;
}

export function sameAnswers(left: Answers, right: Answers): boolean {
  return habitOrder.every((id) => sameAnswer(left[id], right[id])) &&
    sameAnswer(left.heatSource, right.heatSource) &&
    sameAnswer(left.showerMinutes, right.showerMinutes) &&
    sameAnswer(left.homeDetails, right.homeDetails) &&
    sameAnswer(left.travelShare, right.travelShare) &&
    sameAnswer(left.vehicleType, right.vehicleType) &&
    sameAnswer(left.transitType, right.transitType) &&
    sameAnswer(left.insulationFactor, right.insulationFactor) &&
    sameAnswer(left.secondhandShare, right.secondhandShare) &&
    sameAnswer(left.lifestyleDetails, right.lifestyleDetails);
}

export function annualChangeSentence(fromKg: number, toKg: number): string {
  if (!Number.isFinite(fromKg) || !Number.isFinite(toKg) || Math.abs(toKg - fromKg) < 0.5) {
    return "Your estimated annual footprint is about the same.";
  }
  const amount = formatCarbon(Math.abs(toKg - fromKg));
  const unit = amount.unit === "t" ? "tonnes" : amount.unit;
  const direction = toKg < fromKg ? "lower" : "higher";
  return `Your estimated annual footprint is now ${amount.value} ${unit} CO₂e ${direction}.`;
}

export function checkInForMonth(checkIns: CheckInSnapshot[] | undefined, month: string): CheckInSnapshot | null {
  return (checkIns ?? []).find((item) => item.month === month) ?? null;
}

export function latestCheckIn(checkIns: CheckInSnapshot[] | undefined): CheckInSnapshot | null {
  return [...(checkIns ?? [])].sort(compareSnapshots).at(-1) ?? null;
}

export function latestAnswers(baseline: Answers, checkIns: CheckInSnapshot[] | undefined): Answers {
  return cloneAnswers(latestCheckIn(checkIns)?.answers ?? baseline);
}

/** The snapshot from an earlier month. A snapshot already stored for `month` is not the previous one. */
export function previousCheckIn(checkIns: CheckInSnapshot[] | undefined, month: string): CheckInSnapshot | null {
  return (
    [...(checkIns ?? [])]
      .filter((item) => item.month < month)
      .sort((left, right) => left.month.localeCompare(right.month))
      .at(-1) ?? null
  );
}

export function answersForCheckIn(baseline: Answers, checkIns: CheckInSnapshot[] | undefined, month: string): Answers {
  const current = checkInForMonth(checkIns, month);
  if (current) return cloneAnswers(current.answers);
  const latest = latestCheckIn(checkIns);
  if (latest) return cloneAnswers(latest.answers);
  return cloneAnswers(baseline);
}

export function buildSnapshot(input: {
  month?: string;
  savedAt?: string;
  answers: Answers;
  previous?: Answers | null;
  selectedRecIds: readonly RecId[];
  reflections: Partial<Record<RecId, ReflectionChoice>>;
}): CheckInSnapshot {
  const answers = cloneAnswers(input.answers);
  const selectedRecIds = [...input.selectedRecIds];
  const reflections: Partial<Record<RecId, ReflectionChoice>> = {};
  for (const id of selectedRecIds) {
    const choice = input.reflections[id];
    if (choice) reflections[id] = choice;
  }
  const savedAt = input.savedAt && !Number.isNaN(Date.parse(input.savedAt)) ? input.savedAt : undefined;
  const month = input.month ?? monthFromTime(savedAt);
  const changed = input.previous ? habitDiff(input.previous, answers) : [];
  return {
    month,
    savedAt,
    answers,
    carbonKg: footprintKg(answers),
    selectedRecIds,
    reflections,
    changedHabitIds: changed,
    changedCategories: categoriesForHabits(changed),
  };
}

export function compareDirection(fromKg: number, toKg: number): ChangeDirection {
  const described = describePercent(percentChange(fromKg, toKg));
  if (described.direction !== "unavailable") return described.direction;
  if (!Number.isFinite(fromKg) || !Number.isFinite(toKg) || Math.abs(toKg - fromKg) < 0.5) return "same";
  return toKg > fromKg ? "increase" : "decrease";
}

export function effortMessage(direction: ChangeDirection): string {
  if (direction === "decrease") {
    return "Your efforts are adding up! Small changes can make a meaningful difference.";
  }
  if (direction === "increase") {
    return "There's always room to grow. Every month is another opportunity to try something different.";
  }
  return "Every step counts. Change takes time, and there's always something new to explore.";
}

function compareSnapshots(left: CheckInSnapshot, right: CheckInSnapshot): number {
  return assessmentTime(left).localeCompare(assessmentTime(right));
}

function monthFromTime(savedAt: string | undefined): string {
  const date = savedAt ? new Date(savedAt) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function categoriesForHabits(ids: HabitId[]): Category[] {
  const found = new Set<Category>();
  for (const id of ids) {
    const category = habitCategory(id);
    if (category) found.add(category);
  }
  return categories.map((category) => category.id).filter((id) => found.has(id));
}

function habitCategory(id: HabitId): Category | null {
  if (id === "dietShare" || id === "foodWaste") return "food";
  if (id === "milesPerWeek" || id === "flightsPerYear") return "travel";
  if (id === "homeType" || id === "winterTempF") return "home";
  if (id === "clothesPerSeason" || id === "ordersPerMonth") return "stuff";
  return null;
}

/** Share of the longer bar, from 0 to 100. Both bars use the same maximum. */
export function barShare(valueKg: number, maxKg: number): number {
  if (!Number.isFinite(valueKg) || !Number.isFinite(maxKg) || maxKg <= 0 || valueKg <= 0) return 0;
  return Math.min(100, (valueKg / maxKg) * 100);
}

export type ProgressPoint = {
  month: string;
  savedAt: string | null;
  carbonKg: number;
  kind: "baseline" | "check-in";
};

export type SurveyProgress = {
  originalKg: number;
  currentKg: number;
  percent: number | null;
  points: ProgressPoint[];
};

/** Progress comes from saved survey answers. Selected changes are not applied. */
export function surveyProgress(
  baseline: Answers,
  checkIns: CheckInSnapshot[] | undefined,
  baselineMonth?: string | null,
): SurveyProgress {
  const originalKg = footprintKg(baseline);
  const checkInsInOrder = [...(checkIns ?? [])]
    .sort(compareSnapshots)
    .map((item) => ({
      month: item.month,
      savedAt: item.savedAt ?? null,
      carbonKg: footprintKg(withInheritedHomeDetails(baseline, item.answers)),
      kind: "check-in" as const,
    }));
  const points: ProgressPoint[] = [
    {
      month: baselineMonth && /^\d{4}-\d{2}$/.test(baselineMonth) ? baselineMonth : "",
      savedAt: null,
      carbonKg: originalKg,
      kind: "baseline",
    },
    ...checkInsInOrder,
  ];
  const currentKg = checkInsInOrder.length > 0 ? checkInsInOrder[checkInsInOrder.length - 1].carbonKg : originalKg;
  return {
    originalKg,
    currentKg,
    percent: percentChange(originalKg, currentKg),
    points,
  };
}
