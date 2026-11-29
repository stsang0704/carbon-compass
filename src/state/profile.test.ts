import { beforeEach, describe, expect, it } from "vitest";
import { starterAnswers } from "../data/habits";
import { buildSnapshot } from "../model/checkin";
import { clearProfile, loadProfile, recordCheckIn, saveProfile, type Profile } from "./profile";

function installMemoryStorage() {
  const memory = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return memory.size;
    },
    clear() {
      memory.clear();
    },
    getItem(key) {
      return memory.get(key) ?? null;
    },
    key(index) {
      return [...memory.keys()][index] ?? null;
    },
    removeItem(key) {
      memory.delete(key);
    },
    setItem(key, value) {
      memory.set(key, value);
    },
  };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
}

function profile(checkIns: Profile["checkIns"] = []): Profile {
  return {
    baseline: starterAnswers,
    overrides: {},
    selectedRecIds: [],
    history: [],
    checkIns,
    baselineMonth: null,
  };
}

describe("profile check-in storage", () => {
  beforeEach(() => {
    installMemoryStorage();
    clearProfile();
  });

  it("loads an older profile with an empty check-in list", () => {
    localStorage.setItem(
      "carbon-compass-profile",
      JSON.stringify({
        baseline: starterAnswers,
        overrides: {},
        selectedRecIds: [],
        history: [],
      }),
    );
    expect(loadProfile()?.checkIns).toEqual([]);
    expect(loadProfile()?.baselineMonth).toBeNull();
  });

  it("uses the earliest recorded month when the survey month was not stored", () => {
    localStorage.setItem(
      "carbon-compass-profile",
      JSON.stringify({
        baseline: starterAnswers,
        overrides: {},
        selectedRecIds: [],
        history: [
          { month: "2026-10", scenarioKg: 1000 },
          { month: "2026-09", scenarioKg: 1100 },
        ],
      }),
    );
    expect(loadProfile()?.baselineMonth).toBe("2026-09");
  });

  it("keeps dated updates in one month, skips an unchanged save, and leaves earlier months intact", () => {
    const september = buildSnapshot({
      month: "2026-09",
      answers: starterAnswers,
      selectedRecIds: ["home-showers"],
      reflections: { "home-showers": "not-yet" },
    });
    const first = buildSnapshot({
      month: "2026-10",
      savedAt: "2026-10-02T12:00:00.000Z",
      answers: { ...starterAnswers, clothesPerSeason: 2 },
      previous: starterAnswers,
      selectedRecIds: [],
      reflections: {},
    });
    const second = buildSnapshot({
      month: "2026-10",
      savedAt: "2026-10-18T12:00:00.000Z",
      answers: { ...starterAnswers, clothesPerSeason: 1 },
      previous: first.answers,
      selectedRecIds: [],
      reflections: {},
    });
    const duplicate = buildSnapshot({
      month: "2026-10",
      savedAt: "2026-10-19T12:00:00.000Z",
      answers: second.answers,
      selectedRecIds: [],
      reflections: {},
    });

    saveProfile(recordCheckIn(recordCheckIn(recordCheckIn(recordCheckIn(profile(), september), first), second), duplicate));
    const loaded = loadProfile();

    expect(loaded?.checkIns).toHaveLength(3);
    expect(loaded?.checkIns[0].month).toBe("2026-09");
    expect(loaded?.checkIns[0].answers).toEqual(starterAnswers);
    expect(loaded?.checkIns[0].reflections["home-showers"]).toBe("not-yet");
    expect(loaded?.checkIns[1].savedAt).toBe(first.savedAt);
    expect(loaded?.checkIns[1].answers.clothesPerSeason).toBe(2);
    expect(loaded?.checkIns[2].answers.clothesPerSeason).toBe(1);
    expect(loaded?.baseline).toEqual(starterAnswers);
  });
});
