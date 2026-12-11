import { describe, expect, it } from "vitest";
import { parseAppearance, resolveTheme } from "./appearance";

describe("appearance preference", () => {
  it("keeps Default as the theme for a new user", () => {
    expect(parseAppearance(null)).toBe("light");
    expect(parseAppearance("")).toBe("light");
    expect(parseAppearance("nope")).toBe("light");
  });

  it("keeps saved Light and Dark preferences", () => {
    expect(parseAppearance("light")).toBe("light");
    expect(parseAppearance("dim")).toBe("dim");
    expect(parseAppearance("dark")).toBe("dim");
    expect(parseAppearance("system")).toBe("system");
  });

  it("accepts a chosen seasonal theme", () => {
    expect(parseAppearance("spring")).toBe("spring");
    expect(parseAppearance("summer")).toBe("summer");
    expect(parseAppearance("fall")).toBe("fall");
    expect(parseAppearance("winter")).toBe("winter");
  });

  it("follows the device only for System default", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dim", false)).toBe("dim");
    expect(resolveTheme("spring", true)).toBe("spring");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("system", true)).toBe("dim");
  });
});
