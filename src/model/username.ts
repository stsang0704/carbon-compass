/** Blank is allowed in profile editing. A chosen username is lowercase, 3–20 characters, and has no spaces. */
export function usernameError(value: string): string | null {
  const name = value.trim().toLowerCase();
  if (!name) return null;
  if (!/^[a-z0-9_]{3,20}$/.test(name)) {
    return "Use 3–20 letters, numbers, or underscores, with no spaces.";
  }
  return null;
}

export function normalizeUsername(value: string): string | null {
  const name = value.trim().toLowerCase();
  return name || null;
}

/** The name other people see. A blank display name falls back to the username, never an email. */
export function visibleName(displayName: unknown, username: unknown): string {
  const display = typeof displayName === "string" ? displayName.trim() : "";
  if (display && !display.includes("@")) return display.slice(0, 80);
  const handle = typeof username === "string" ? username.trim().toLowerCase() : "";
  if (handle && !handle.includes("@")) return handle.slice(0, 20);
  return "";
}
