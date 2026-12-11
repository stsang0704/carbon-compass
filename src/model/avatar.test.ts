import { describe, expect, it } from "vitest";
import { defaultAvatar, parseAvatar } from "./avatar";
import { loadProfile, saveProfile, type Profile } from "../state/profile";
import { starterAnswers } from "../data/habits";

describe("avatar config", () => {
  it("keeps a saved character and maps an older hair choice", () => {
    expect(parseAvatar(undefined)).toEqual(defaultAvatar());
    expect(parseAvatar({ hair: "cape" })).toEqual({ character: "side-part" });
    expect(parseAvatar({ hair: "long", clothing: "sage", background: "coral" })).toEqual({
      character: "long-glasses",
    });
    expect(parseAvatar({ character: "bun", clothing: "forest", background: "mint" })).toEqual({
      character: "bun",
      clothing: "forest",
      background: "mint",
    });
    expect(parseAvatar({ character: "cap", background: "nope" })).toEqual({ character: "cap" });
    expect(parseAvatar({ character: "braids" })).toEqual({ character: "ponytail" });
    expect(parseAvatar({ character: "sweater", clothing: "cream" })).toEqual({
      character: "buzz",
      clothing: "cream",
    });
    expect(parseAvatar({ hair: "auburn" })).toEqual({ character: "side-part" });
    expect(parseAvatar({ character: "buzz", hairColor: "golden-blonde", clothing: "blue", background: "mint" })).toEqual({
      character: "buzz",
      hairColor: "golden-blonde",
      clothing: "blue",
      background: "mint",
    });
    expect(parseAvatar({ character: "bob", hairColor: "nope" })).toEqual({ character: "bob" });
  });

  it("round-trips a saved avatar without changing the footprint answers", () => {
    const memory = new Map<string, string>();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        get length() {
          return memory.size;
        },
        clear() {
          memory.clear();
        },
        getItem(key: string) {
          return memory.get(key) ?? null;
        },
        key(index: number) {
          return [...memory.keys()][index] ?? null;
        },
        removeItem(key: string) {
          memory.delete(key);
        },
        setItem(key: string, value: string) {
          memory.set(key, value);
        },
      },
    });
    const profile: Profile = {
      baseline: starterAnswers,
      overrides: {},
      selectedRecIds: [],
      history: [],
      checkIns: [],
      baselineMonth: "2026-12",
      avatar: { character: "ponytail", hairColor: "chestnut", background: "lavender" },
    };
    saveProfile(profile);
    const loaded = loadProfile();
    expect(loaded?.avatar).toEqual(profile.avatar);
    expect(loaded?.baseline).toEqual(starterAnswers);
    expect(loaded?.baselineMonth).toBe("2026-12");
  });
});
