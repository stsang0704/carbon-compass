import { calculate } from "./calculate";
import { latestCheckIn, type CheckInSnapshot } from "./checkin";
import { withInheritedHomeDetails } from "./homeDetails";
import { categories, type Answers, type Category } from "./types";

/** Totals stay hidden until this many opted-in check-ins exist. */
export const COLLECTIVE_MIN_MEMBERS = 5;

export type CategorySavings = Record<Category, number>;

export type SavingsShare = {
  id: Category;
  label: string;
  kg: number;
  percent: number;
};

export type CollectiveSavingsView = {
  ready: boolean;
  kg: number | null;
  categories: SavingsShare[];
};

const emptySavings = (): CategorySavings => ({ food: 0, travel: 0, home: 0, stuff: 0 });

/**
 * Change in the estimated annual footprint from the original survey to the
 * latest saved check-in. Counted once per person. A positive number is a
 * reduction. A rise in that category is negative, so it lowers the net.
 * Months are not added together, and the annual figure is not divided by 12.
 */
export function estimatedSavings(baseline: Answers, checkIns: CheckInSnapshot[]): CategorySavings | null {
  const latest = latestCheckIn(checkIns);
  if (!latest) return null;
  const before = calculate(baseline).byCategory;
  const after = calculate(withInheritedHomeDetails(baseline, latest.answers)).byCategory;
  const savings = emptySavings();
  for (const category of categories) {
    const drop = before[category.id].carbon - after[category.id].carbon;
    savings[category.id] = Number.isFinite(drop) ? drop : 0;
  }
  return savings;
}

export function savingsTotal(savings: CategorySavings): number {
  return categories.reduce((sum, category) => sum + savings[category.id], 0);
}

/** Categories where the estimate fell. An increase is kept in the signed record and left out of this total. */
export function positiveSavings(savings: CategorySavings): CategorySavings {
  const positive = emptySavings();
  for (const category of categories) {
    positive[category.id] = savings[category.id] > 0 ? savings[category.id] : 0;
  }
  return positive;
}

/**
 * Each category's share of the positive savings. Increases are 0%.
 * The integers sum to 100 when any category fell, and every category is 0% when none did.
 * This is not a share of the net footprint change.
 */
export function savingsPercents(savings: CategorySavings): number[] {
  const positive = positiveSavings(savings);
  const total = savingsTotal(positive);
  if (total === 0) return categories.map(() => 0);
  const raw = categories.map((category) => (positive[category.id] / total) * 100);
  const floors = raw.map((value) => Math.floor(value));
  let remaining = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, fraction: value - floors[index] }))
    .sort((left, right) => right.fraction - left.fraction || left.index - right.index);
  for (const item of order) {
    if (remaining <= 0) break;
    floors[item.index] += 1;
    remaining -= 1;
  }
  return floors;
}

export function emptyCollectiveSavings(): CollectiveSavingsView {
  return { ready: false, kg: null, categories: [] };
}

export function presentCollectiveSavings(value: unknown): CollectiveSavingsView {
  const row = objectValue(value);
  const savings = readSavings(row.categories);
  const kg = finiteKg(row.kg);
  if (row.ready !== true || !savings || kg === null) return emptyCollectiveSavings();
  const reported = savingsTotal(savings);
  if (Math.abs(reported - kg) > 1) return emptyCollectiveSavings();
  const shown = positiveSavings(savings);
  const percents = savingsPercents(shown);
  return {
    ready: true,
    kg: savingsTotal(shown),
    categories: categories.map((category, index) => ({
      id: category.id,
      label: category.label,
      kg: shown[category.id],
      percent: percents[index],
    })),
  };
}

export function formatSavingsKg(kg: number): string {
  return `${Math.round(kg).toLocaleString("en-US")} kg CO₂e / year`;
}

function readSavings(value: unknown): CategorySavings | null {
  if (!Array.isArray(value)) return null;
  const savings = emptySavings();
  const seen = new Set<Category>();
  for (const item of value) {
    const row = objectValue(item);
    const category = categories.find((entry) => entry.id === row.id);
    const kg = finiteKg(row.kg);
    if (!category || kg === null || seen.has(category.id)) return null;
    seen.add(category.id);
    savings[category.id] = kg;
  }
  return seen.size === categories.length ? savings : null;
}

function finiteKg(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function objectValue(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      return objectValue(JSON.parse(value));
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}
