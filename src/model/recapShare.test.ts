import { describe, expect, it } from "vitest";
import { starterAnswers } from "../data/habits";
import { buildSnapshot } from "./checkin";
import { buildRecapShare, publicAuthorName, recapShareCaption, recapShareTitle, shareDetails, shareHero } from "./recapShare";

describe("recap share card", () => {
  it("hides every statistic when the month has no saved check-in", () => {
    const card = buildRecapShare({
      baseline: starterAnswers,
      baselineMonth: "2026-09",
      checkIns: [],
    });
    expect(card.monthText).toBe("September 2026");
    expect(card.changesPracticed).toBeNull();
    expect(card.contribution).toBeNull();
    expect(card.postCategory).toBeNull();
    expect(shareHero(card).value).toBe("Showing up counts.");
    expect(recapShareCaption(card)).toBe("September 2026. Small changes. Collective impact.");
    expect(JSON.stringify(card)).not.toMatch(/kg|survey|miles|@/i);
  });

  it("shares practiced changes and the category that fell, never an annual total as monthly savings", () => {
    const earlier = buildSnapshot({
      month: "2026-10",
      answers: starterAnswers,
      selectedRecIds: [],
      reflections: {},
    });
    const later = buildSnapshot({
      month: "2026-11",
      answers: { ...starterAnswers, milesPerWeek: 10, flightsPerYear: 0 },
      selectedRecIds: ["food-plant-meal", "travel-walk", "clothes-repair"],
      reflections: {
        "food-plant-meal": "trying",
        "travel-walk": "not-yet",
        "clothes-repair": "habit",
      },
    });
    const card = buildRecapShare({
      baseline: starterAnswers,
      baselineMonth: "2026-09",
      checkIns: [earlier, later],
    });
    expect(card.monthText).toBe("November 2026");
    expect(card.changesPracticed).toBe(2);
    expect(card.contribution?.label).toBe("Travel");
    expect(card.postCategory).toBe("travel");
    expect(shareHero(card)).toEqual({ value: "2", label: "lifestyle changes practiced" });
    expect(shareDetails(card)).toEqual([{ value: "Travel", label: "Greatest estimated contribution" }]);

    const caption = recapShareCaption(card);
    expect(caption).toContain("Small changes. Collective impact.");
    expect(caption).not.toMatch(/kg|miles|flight|diet|survey|email|@|if you try it/i);
    expect(recapShareCaption(card, "Proud of this month")).toBe("Proud of this month");
    expect(recapShareTitle(card)).toBe("November 2026");
  });

  it("treats a month with no practiced changes kindly and still names a real reduction category", () => {
    const card = buildRecapShare({
      baseline: starterAnswers,
      baselineMonth: "2026-09",
      checkIns: [
        buildSnapshot({
          month: "2026-10",
          answers: { ...starterAnswers, milesPerWeek: 10 },
          selectedRecIds: ["food-plant-meal"],
          reflections: { "food-plant-meal": "not-yet" },
        }),
      ],
    });
    expect(card.changesPracticed).toBe(0);
    expect(card.contribution?.label).toBe("Travel");
    expect(card.encouragement).toMatch(/okay/i);
    expect(shareHero(card).value).toBe("Travel");
    expect(shareDetails(card).some((detail) => detail.value === "0")).toBe(true);
    expect(JSON.stringify(shareHero(card))).not.toMatch(/kg/i);
  });

  it("keeps an email address out of the public author name", () => {
    expect(publicAuthorName("sand")).toBe("sand");
    expect(publicAuthorName("  ")).toBe("You");
    expect(publicAuthorName("stsang@risd.edu")).toBe("You");
    expect(publicAuthorName(undefined)).toBe("You");
  });
});
