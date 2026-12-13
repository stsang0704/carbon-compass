import { describe, expect, it } from "vitest";
import { starterAnswers } from "../data/habits";
import { buildSnapshot, type CheckInSnapshot } from "./checkin";
import {
  estimatedSavings,
  formatSavingsKg,
  presentCollectiveSavings,
  savingsPercents,
  savingsTotal,
} from "./collective";

function checkIn(answers: CheckInSnapshot["answers"], month = "2026-11"): CheckInSnapshot {
  return buildSnapshot({
    month,
    savedAt: `${month}-15T12:00:00.000Z`,
    answers,
    selectedRecIds: [],
    reflections: {},
  });
}

describe("estimated collective savings", () => {
  it("uses the drop from the original survey to the latest check-in, once", () => {
    const lower = { ...starterAnswers, milesPerWeek: 10, flightsPerYear: 0 };
    const first = checkIn(lower, "2026-10");
    const backUp = checkIn(starterAnswers, "2026-11");
    const savings = estimatedSavings(starterAnswers, [first, backUp]);
    expect(savings).toEqual({ food: 0, travel: 0, home: 0, stuff: 0 });
    expect(estimatedSavings(starterAnswers, [])).toBeNull();
  });

  it("keeps signed category changes and does not divide the annual estimate by 12", () => {
    const lowerTravel = { ...starterAnswers, milesPerWeek: 0, flightsPerYear: 0 };
    const savings = estimatedSavings(starterAnswers, [checkIn(lowerTravel)]);
    expect(savings).not.toBeNull();
    if (!savings) return;
    expect(savings.travel).toBeGreaterThan(0);
    expect(savings.food).toBe(0);
    expect(savings.home).toBe(0);
    expect(savings.stuff).toBe(0);
    expect(savingsTotal(savings)).toBe(savings.travel);
    expect(savingsPercents(savings)).toEqual([0, 100, 0, 0]);
    expect(formatSavingsKg(savings.travel)).toMatch(/kg CO₂e \/ year$/);
    expect(formatSavingsKg(savings.travel)).not.toMatch(/\/mo|month/);
  });

  it("lets a category increase reduce the net, so the headline matches the footprint change", () => {
    const mixed = {
      ...starterAnswers,
      milesPerWeek: 0,
      flightsPerYear: 0,
      dietShare: { plant: 20, chickenPork: 0, fish: 0, beef: 80 },
    };
    const savings = estimatedSavings(starterAnswers, [checkIn(mixed)]);
    expect(savings).not.toBeNull();
    if (!savings) return;
    expect(savings.travel).toBeGreaterThan(0);
    expect(savings.food).toBeLessThan(0);
    expect(savingsTotal(savings)).toBeLessThan(savings.travel);
    expect(savingsTotal(savings)).toBeCloseTo(
      savings.food + savings.travel + savings.home + savings.stuff,
    );
    const percents = savingsPercents(savings);
    expect(percents).toEqual([0, 100, 0, 0]);
    expect(percents.every((value) => value >= 0)).toBe(true);
  });

  it("hides a total that does not match the category kilograms", () => {
    expect(presentCollectiveSavings({ ready: false, kg: 40, categories: [] }).ready).toBe(false);
    const view = presentCollectiveSavings({
      ready: true,
      kg: 30,
      categories: [
        { id: "food", kg: 10 },
        { id: "travel", kg: 20 },
        { id: "home", kg: 0 },
        { id: "stuff", kg: 0 },
      ],
    });
    expect(view.ready).toBe(true);
    expect(view.kg).toBe(30);
    expect(view.categories.map((category) => category.percent)).toEqual([33, 67, 0, 0]);
    const mixed = presentCollectiveSavings({
      ready: true,
      kg: 80,
      categories: [
        { id: "food", kg: 100 },
        { id: "travel", kg: -20 },
        { id: "home", kg: 0 },
        { id: "stuff", kg: 0 },
      ],
    });
    expect(mixed.ready).toBe(true);
    expect(mixed.kg).toBe(100);
    expect(mixed.categories.map((category) => category.percent)).toEqual([100, 0, 0, 0]);
    expect(mixed.categories.every((category) => category.kg >= 0 && category.percent >= 0)).toBe(true);
    const none = presentCollectiveSavings({
      ready: true,
      kg: -15,
      categories: [
        { id: "food", kg: -10 },
        { id: "travel", kg: -5 },
        { id: "home", kg: 0 },
        { id: "stuff", kg: 0 },
      ],
    });
    expect(none.ready).toBe(true);
    expect(none.kg).toBe(0);
    expect(none.categories.map((category) => category.percent)).toEqual([0, 0, 0, 0]);
    expect(presentCollectiveSavings({
      ready: true,
      kg: 5,
      categories: [
        { id: "food", kg: 10 },
        { id: "travel", kg: 0 },
        { id: "home", kg: 0 },
        { id: "stuff", kg: 0 },
      ],
    }).ready).toBe(false);
  });
});
