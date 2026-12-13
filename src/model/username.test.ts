import { describe, expect, it } from "vitest";
import { normalizeUsername, usernameError, visibleName } from "./username";

describe("username", () => {
  it("lets an existing account leave the username blank", () => {
    expect(usernameError("")).toBeNull();
    expect(normalizeUsername("  ")).toBeNull();
  });

  it("stores a chosen username in lowercase and rejects email-like text", () => {
    expect(usernameError("Sandy_1")).toBeNull();
    expect(normalizeUsername("Sandy_1")).toBe("sandy_1");
    expect(usernameError("1sandy")).toBeNull();
    expect(usernameError("ab")).not.toBeNull();
    expect(usernameError("sandy name")).not.toBeNull();
    expect(usernameError("sandy@risd.edu")).not.toBeNull();
  });

  it("uses the username when a display name has not been set", () => {
    expect(visibleName("", "river")).toBe("river");
    expect(visibleName("River Chen", "river")).toBe("River Chen");
    expect(visibleName("river@example.com", "river")).toBe("river");
    expect(visibleName("", "")).toBe("");
  });
});
