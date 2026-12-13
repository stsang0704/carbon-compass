import { describe, expect, it } from "vitest";
import { starterAnswers } from "../data/habits";
import { buildSnapshot, footprintKg } from "./checkin";
import { formatCarbonPerYear } from "./format";
import { buildRecapStory } from "./recap";

describe("month in review story", () => {
  it("treats a missing check-in as the survey starting point", () => {
    const story = buildRecapStory({
      baseline: starterAnswers,
      baselineMonth: "2026-09",
      checkIns: [],
    });
    expect(story.month).toBe("2026-09");
    expect(story.journey.startingPoint).toBe(true);
    expect(story.journey.latest).toBe(formatCarbonPerYear(footprintKg(starterAnswers)));
    expect(story.journey.change).toBeNull();
    expect(story.journey.narrative).toMatch(/starting point/i);
    expect(story.journey.narrative).toMatch(/not one month of emissions/i);
    expect(story.progress.actions).toEqual([]);
    expect(story.progress.narrative).toMatch(/nothing new was logged/i);
    expect(story.journey.narrative).not.toMatch(/lower|decrease|saved/i);
  });

  it("compares one check-in with the survey without calling the survey a check-in", () => {
    const story = buildRecapStory({
      baseline: starterAnswers,
      baselineMonth: "2026-09",
      checkIns: [
        buildSnapshot({
          month: "2026-10",
          answers: { ...starterAnswers, milesPerWeek: 20 },
          selectedRecIds: ["travel-walk"],
          reflections: { "travel-walk": "not-yet" },
        }),
      ],
    });
    expect(story.month).toBe("2026-10");
    expect(story.journey.startingPoint).toBe(false);
    expect(story.journey.previousLabel).toBe("When you started");
    expect(story.journey.previous).toBe(formatCarbonPerYear(footprintKg(starterAnswers)));
    expect(story.journey.narrative).toMatch(/survey/i);
    expect(story.journey.narrative).not.toMatch(/check-in/i);
    expect(story.journey.narrative).toMatch(/estimated year/i);
    expect(story.journey.changeFigure).toMatch(/%$/);
    expect(story.progress.actions).toEqual([]);
    expect(story.progress.answers.some((answer) => answer.name === "Everyday travel")).toBe(true);
  });

  it("compares annualized check-ins and keeps a higher year supportive", () => {
    const earlier = buildSnapshot({
      month: "2026-10",
      answers: { ...starterAnswers, milesPerWeek: 20 },
      selectedRecIds: [],
      reflections: {},
    });
    const later = buildSnapshot({
      month: "2026-11",
      answers: { ...starterAnswers, milesPerWeek: 180 },
      selectedRecIds: ["food-plant-meal"],
      reflections: { "food-plant-meal": "trying" },
    });
    const story = buildRecapStory({
      baseline: starterAnswers,
      baselineMonth: "2026-09",
      checkIns: [earlier, later],
      community: { posts: 1, comments: null },
    });
    expect(story.journey.startingPoint).toBe(false);
    expect(story.journey.change).toMatch(/increase/i);
    expect(story.journey.narrative).toMatch(/not a verdict/i);
    expect(story.journey.narrative).not.toMatch(/congratulations|well done|you saved/i);
    expect(story.progress.actions.map((action) => action.title)).toEqual(["Try a plant-based meal"]);
    expect(story.progress.answers.some((answer) => answer.name === "Everyday travel")).toBe(true);
    expect(story.progress.community).toMatch(/1 post/i);
    expect(story.progress.narrative).toMatch(/not a measured saving/i);
  });

  it("describes a lower annual estimate without calling it monthly savings", () => {
    const story = buildRecapStory({
      baseline: starterAnswers,
      baselineMonth: "2026-09",
      checkIns: [
        buildSnapshot({
          month: "2026-10",
          answers: starterAnswers,
          selectedRecIds: ["clothes-repair"],
          reflections: { "clothes-repair": "habit" },
        }),
        buildSnapshot({
          month: "2026-11",
          answers: { ...starterAnswers, milesPerWeek: 10, flightsPerYear: 0 },
          selectedRecIds: [],
          reflections: {},
        }),
      ],
    });
    expect(story.journey.change).toMatch(/decrease/i);
    expect(story.journey.narrative).toMatch(/estimated year/i);
    expect(story.journey.narrative).not.toMatch(/saved/i);
    expect(story.progress.actions).toEqual([]);
  });

  it("suggests one existing action for the largest category", () => {
    const story = buildRecapStory({
      baseline: starterAnswers,
      baselineMonth: "2026-09",
      checkIns: [],
    });
    expect(story.next.suggestion).not.toBeNull();
    expect(story.next.suggestion?.potential).toMatch(/if you try it/i);
    expect(story.next.suggestion?.how.length).toBeGreaterThan(0);
    expect(story.next.narrative).toMatch(/could try/i);
    expect(story.next.shares.length).toBe(4);
  });
});
