import { describe, expect, it } from "vitest";
import { parseAppearance, resolveTheme } from "./appearance";

describe("appearance preference", () => {
  it("keeps Light as the default for a new user", () => {
    expect(parseAppearance(null)).toBe("light");
    expect(parseAppearance("")).toBe("light");
    expect(parseAppearance("dark")).toBe("light");
  });

  it("accepts the three saved choices", () => {
    expect(parseAppearance("light")).toBe("light");
    expect(parseAppearance("dim")).toBe("dim");
    expect(parseAppearance("system")).toBe("system");
  });

  it("follows the device only for System default", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dim", false)).toBe("dim");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("system", true)).toBe("dim");
  });
});
