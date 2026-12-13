import { assumptions } from "../data/factors";
import { resolvedNumber } from "../data/habits";
import { resolvedTravelShare } from "../data/travel";
import type {
  Answers,
  CarChoice,
  ClothesCadence,
  ClothesSource,
  HabitFrequency,
  LifestyleDetails,
  OptionalNumber,
} from "./types";

const frequencies = new Set<HabitFrequency>(["always", "often", "sometimes", "rarely", "never"]);
const carChoices = new Set<CarChoice>(["gasoline", "diesel", "hybrid", "plugin", "electric", "other", "none"]);
const cadences = new Set<ClothesCadence>(["weekly", "few-weeks", "monthly", "few-months", "few-year", "rarely", "never"]);
const sources = new Set<ClothesSource>(["fast-fashion", "other-retail", "secondhand", "swap"]);

export function blankLifestyle(): LifestyleDetails {
  return {
    compost: null,
    carChoice: null,
    carpool: null,
    shortHaulFlights: null,
    longHaulFlights: null,
    flightsSplit: false,
    clothesCadence: null,
    clothesSources: [],
    clothesRepair: null,
  };
}

export function validLifestyleDetails(value: unknown): value is LifestyleDetails {
  if (!value || typeof value !== "object") return false;
  const details = value as LifestyleDetails;
  return (
    (details.compost === null || frequencies.has(details.compost)) &&
    (details.carChoice === null || carChoices.has(details.carChoice)) &&
    (details.carpool === null || frequencies.has(details.carpool)) &&
    optionalCount(details.shortHaulFlights) &&
    optionalCount(details.longHaulFlights) &&
    typeof details.flightsSplit === "boolean" &&
    (details.clothesCadence === null || cadences.has(details.clothesCadence)) &&
    Array.isArray(details.clothesSources) &&
    details.clothesSources.every((item) => sources.has(item)) &&
    (details.clothesRepair === null || frequencies.has(details.clothesRepair))
  );
}

/** Diesel, plug-in hybrid, and other have no per-mile factor in this model. */
export function unpricedCar(answers: Answers): boolean {
  const choice = answers.lifestyleDetails?.carChoice;
  return choice === "diesel" || choice === "plugin" || choice === "other";
}

export function travelsByCar(answers: Answers): boolean {
  if (answers.lifestyleDetails?.carChoice === "none") return false;
  const weekly = resolvedNumber(answers.milesPerWeek, assumptions.typicalMilesPerWeek);
  if (!answers.travelShare) return weekly > 0;
  return (weekly * resolvedTravelShare(answers.travelShare).driving) / 100 > 0;
}

/**
 * Only secondhand or swaps means no new fiber. Only new retailers means new fiber.
 * A mix is unknown, so the saved secondhand share is left alone.
 */
export function secondhandFromSources(list: readonly ClothesSource[]): number | null {
  if (list.length === 0) return null;
  const used = list.some((item) => item === "secondhand" || item === "swap");
  const boughtNew = list.some((item) => item === "fast-fashion" || item === "other-retail");
  if (used && !boughtNew) return 1;
  if (boughtNew && !used) return 0;
  return null;
}

/** Applies a saved lifestyle answer onto the estimate without adding a second copy of miles or flights. */
export function applyLifestyleChoice(answers: Answers, details: LifestyleDetails | null): Answers {
  if (!details) return { ...answers, lifestyleDetails: null };
  let next: Answers = { ...answers, lifestyleDetails: details };
  if (details.carChoice === "gasoline" || details.carChoice === "hybrid" || details.carChoice === "electric") {
    next = { ...next, vehicleType: details.carChoice };
  }
  if (details.carChoice === "none") next = withoutCar(next);
  if (details.flightsSplit) {
    const short = details.shortHaulFlights ?? 0;
    const long = details.longHaulFlights ?? 0;
    next = {
      ...next,
      flightsPerYear: short + long,
      lifestyleDetails: { ...details, shortHaulFlights: short, longHaulFlights: long },
    };
  }
  const secondhand = secondhandFromSources(details.clothesSources);
  if (secondhand !== null) next = { ...next, secondhandShare: secondhand };
  if (details.clothesCadence === "never") next = { ...next, clothesPerSeason: 0 };
  return next;
}

/**
 * Fields a first lifestyle save may write onto the original survey.
 * Counts and miles the person did not change through these questions stay out of the patch.
 */
export function lifestyleRefinement(draft: Answers): Partial<Answers> {
  const details = draft.lifestyleDetails;
  if (!details) return {};
  const patch: Partial<Answers> = { lifestyleDetails: details };
  if (details.carChoice === "gasoline" || details.carChoice === "hybrid" || details.carChoice === "electric") {
    patch.vehicleType = draft.vehicleType;
  }
  if (details.carChoice === "none") patch.travelShare = draft.travelShare;
  if (details.flightsSplit) patch.flightsPerYear = draft.flightsPerYear;
  if (secondhandFromSources(details.clothesSources) !== null) patch.secondhandShare = draft.secondhandShare;
  if (details.clothesCadence === "never") patch.clothesPerSeason = draft.clothesPerSeason;
  return patch;
}

function withoutCar(answers: Answers): Answers {
  const share = answers.travelShare
    ? { ...answers.travelShare, driving: 0 }
    : { walking: 0, transit: 0, driving: 0, cycling: 0 };
  const rest = share.walking + share.transit + share.cycling;
  const travelShare =
    rest <= 0
      ? { walking: 100, transit: 0, driving: 0, cycling: 0 }
      : {
          walking: (share.walking / rest) * 100,
          transit: (share.transit / rest) * 100,
          driving: 0,
          cycling: (share.cycling / rest) * 100,
        };
  return { ...answers, travelShare };
}

function optionalCount(value: OptionalNumber): boolean {
  return value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0);
}
