import { describe, expect, it } from "vitest";
import type { CheckInSnapshot } from "./checkin";
import { starterAnswers } from "../data/habits";
import { recapMonths, snapshotsThrough } from "./activityHistory";

function snapshot(month: string): CheckInSnapshot {
  return {
    month,
    answers: starterAnswers,
    carbonKg: 1,
    selectedRecIds: [],
    reflections: {},
  };
}

describe("activity history", () => {
  it("keeps earlier months and leaves later lifestyle out", () => {
    const rows = [snapshot("2026-09"), snapshot("2026-11"), snapshot("2026-12")];
    expect(snapshotsThrough(rows, "2026-11").map((item) => item.month)).toEqual(["2026-09", "2026-11"]);
  });

  it("lists recorded months once, newest first, including the baseline month", () => {
    expect(recapMonths([snapshot("2026-10"), snapshot("2026-10"), snapshot("2026-12")], "2026-09")).toEqual([
      "2026-12",
      "2026-10",
      "2026-09",
    ]);
  });

  it("does not invent a month", () => {
    expect(recapMonths([], null)).toEqual([]);
    expect(snapshotsThrough([snapshot("2026-12")], "later")).toEqual([]);
  });
});
