import { assumptions } from "../data/factors";
import { applyLifestyleChoice } from "./lifestyleDetails";
import type {
  Answers,
  DishwasherFrequency,
  DryMethod,
  HomeDetails,
  LaundryFrequency,
  WashTemp,
} from "./types";

export const laundryFrequencyOrder: LaundryFrequency[] = ["daily", "few-days", "weekly", "biweekly", "monthly"];

export const dishwasherFrequencyOrder: DishwasherFrequency[] = ["daily", "few", "weekly", "rarely", "never"];

export function blankHomeDetails(): HomeDetails {
  return {
    showerMinutes: null,
    showersPerWeek: null,
    washTemp: null,
    dryMethod: null,
    dryerPercent: null,
    laundryLoadsPerWeek: null,
    laundryFrequency: null,
    dishwasherPerWeek: null,
    dishwasherFrequency: null,
  };
}

export function isLaundryFrequency(value: unknown): value is LaundryFrequency {
  return laundryFrequencyOrder.includes(value as LaundryFrequency);
}

export function isDishwasherFrequency(value: unknown): value is DishwasherFrequency {
  return dishwasherFrequencyOrder.includes(value as DishwasherFrequency);
}

/** A saved frequency wins. An older number is kept. Null means the typical, not zero. */
export function resolvedLaundryLoads(details: HomeDetails): number | null {
  if (isLaundryFrequency(details.laundryFrequency)) return assumptions.laundryLoadsByFrequency[details.laundryFrequency];
  if (typeof details.laundryLoadsPerWeek === "number" && Number.isFinite(details.laundryLoadsPerWeek)) {
    return details.laundryLoadsPerWeek;
  }
  return null;
}

export function resolvedDishwasherCycles(details: HomeDetails): number | null {
  if (isDishwasherFrequency(details.dishwasherFrequency)) {
    return assumptions.dishwasherCyclesByFrequency[details.dishwasherFrequency];
  }
  if (typeof details.dishwasherPerWeek === "number" && Number.isFinite(details.dishwasherPerWeek)) {
    return details.dishwasherPerWeek;
  }
  return null;
}

export function nextLaundryFrequency(current: LaundryFrequency): LaundryFrequency {
  const index = laundryFrequencyOrder.indexOf(current);
  return laundryFrequencyOrder[Math.min(laundryFrequencyOrder.length - 1, index + 1)];
}

export function laundryFrequencyLabel(frequency: LaundryFrequency): string {
  if (frequency === "daily") return "Daily";
  if (frequency === "few-days") return "Every few days";
  if (frequency === "weekly") return "Weekly";
  if (frequency === "biweekly") return "Every two weeks";
  return "Monthly or less";
}

export function dishwasherFrequencyLabel(frequency: DishwasherFrequency): string {
  if (frequency === "daily") return "Daily";
  if (frequency === "few") return "A few times a week";
  if (frequency === "weekly") return "Weekly";
  if (frequency === "rarely") return "Rarely";
  return "Never";
}

export function nextDishwasherFrequency(current: DishwasherFrequency): DishwasherFrequency {
  const index = dishwasherFrequencyOrder.indexOf(current);
  return dishwasherFrequencyOrder[Math.min(dishwasherFrequencyOrder.length - 1, index + 1)];
}

export function validHomeDetails(value: unknown): value is HomeDetails {
  if (!value || typeof value !== "object") return false;
  const details = value as HomeDetails;
  return (
    optionalNumber(details.showerMinutes) &&
    optionalNumber(details.showersPerWeek) &&
    (details.washTemp === null || details.washTemp === "cold" || details.washTemp === "warm" || details.washTemp === "hot") &&
    (details.dryMethod === null || details.dryMethod === "tumble" || details.dryMethod === "air" || details.dryMethod === "mixed") &&
    optionalPercent(details.dryerPercent) &&
    optionalNumber(details.laundryLoadsPerWeek) &&
    optionalNumber(details.dishwasherPerWeek) &&
    (details.laundryFrequency == null || isLaundryFrequency(details.laundryFrequency)) &&
    (details.dishwasherFrequency == null || isDishwasherFrequency(details.dishwasherFrequency))
  );
}

/** Snapshots saved before household or lifestyle details existed keep those lines out. A later refinement fills only the gaps. */
export function withInheritedHomeDetails(baseline: Answers, answers: Answers): Answers {
  let next = answers;
  if (!answers.homeDetails && baseline.homeDetails) next = { ...next, homeDetails: baseline.homeDetails };
  if (!next.lifestyleDetails && baseline.lifestyleDetails) next = applyLifestyleChoice(next, baseline.lifestyleDetails);
  return next;
}

/** Explore keeps the original survey, then overlays the latest household and lifestyle details. */
export function exploreLifestyle(baseline: Answers, latest: Answers): Answers {
  let next = { ...baseline };
  const home = latest.homeDetails ?? baseline.homeDetails;
  if (home) {
    next = {
      ...next,
      homeDetails: home,
      showerMinutes: home.showerMinutes ?? baseline.showerMinutes,
    };
  }
  const life = latest.lifestyleDetails ?? baseline.lifestyleDetails;
  if (life) next = applyLifestyleChoice(next, life);
  return next;
}

export function washHotShare(temp: WashTemp | null): number {
  if (temp === "cold") return 0;
  if (temp === "hot") return 1;
  return 0.5;
}

export function dryerFraction(method: DryMethod | null, percent: number | null): number {
  if (method === "air") return 0;
  if (method === "tumble") return 1;
  if (typeof percent === "number" && Number.isFinite(percent)) return Math.min(100, Math.max(0, percent)) / 100;
  return 0.5;
}

function optionalNumber(value: unknown): boolean {
  return value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0);
}

function optionalPercent(value: unknown): boolean {
  return value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100);
}
