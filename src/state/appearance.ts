export type AppearanceChoice = "light" | "dim" | "system";
export type ThemeName = "light" | "dim";

export const APPEARANCE_KEY = "carbon-compass-appearance";

const choices = new Set<AppearanceChoice>(["light", "dim", "system"]);

export function parseAppearance(value: string | null): AppearanceChoice {
  return value && choices.has(value as AppearanceChoice) ? (value as AppearanceChoice) : "light";
}

export function resolveTheme(choice: AppearanceChoice, systemDark: boolean): ThemeName {
  if (choice === "system") return systemDark ? "dim" : "light";
  return choice;
}

export function readAppearance(): AppearanceChoice {
  try {
    return parseAppearance(localStorage.getItem(APPEARANCE_KEY));
  } catch {
    return "light";
  }
}

export function systemPrefersDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function applyAppearance(choice: AppearanceChoice, systemDark = systemPrefersDark()): ThemeName {
  const theme = resolveTheme(choice, systemDark);
  const root = document.documentElement;
  root.dataset.appearance = choice;
  root.dataset.theme = theme;
  root.style.colorScheme = theme === "dim" ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dim" ? "#146b4e" : "#53AB8B");
  return theme;
}

export function saveAppearance(choice: AppearanceChoice): ThemeName {
  try {
    localStorage.setItem(APPEARANCE_KEY, choice);
  } catch {
    // The theme still applies for this visit when storage is unavailable.
  }
  return applyAppearance(choice);
}

export function watchSystemAppearance(): () => void {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const sync = () => {
    if (readAppearance() === "system") applyAppearance("system", media.matches);
  };
  media.addEventListener("change", sync);
  return () => media.removeEventListener("change", sync);
}
