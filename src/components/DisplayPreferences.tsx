import { useState } from "react";
import { readAppearance, saveAppearance, type AppearanceChoice } from "../state/appearance";

type ThemeOption = {
  id: AppearanceChoice;
  label: string;
  hint?: string;
  page: string;
  header: string;
  card: string;
  accent: string;
};

const themes: ThemeOption[] = [
  { id: "light", label: "Default", page: "#faf7f0", header: "#71c39e", card: "#fcfaf5", accent: "#173e38" },
  { id: "dim", label: "Dark", page: "#29382f", header: "#394b40", card: "#394b40", accent: "#f5eddd" },
  { id: "spring", label: "Spring", page: "#F5E0E7", header: "#FFF7F8", card: "#FBF6F7", accent: "#A85A78" },
  { id: "summer", label: "Summer", page: "#D9EAE5", header: "#2E7975", card: "#FFF3D4", accent: "#98D4D0" },
  { id: "fall", label: "Fall", page: "#F7E8D5", header: "#A45D3C", card: "#E5AC82", accent: "#D5D2AC" },
  { id: "winter", label: "Winter", page: "#EDF2F5", header: "#526D8A", card: "#B9D3DF", accent: "#DCD5EB" },
];

const systemOption: ThemeOption = {
  id: "system",
  label: "System default",
  hint: "Follows this device's light or dark appearance.",
  page: "#faf7f0",
  header: "#71c39e",
  card: "#fcfaf5",
  accent: "#173e38",
};

export function DisplayPreferences() {
  const [choice, setChoice] = useState<AppearanceChoice>(() => readAppearance());
  const options = choice === "system" ? [...themes, systemOption] : themes;

  function choose(next: AppearanceChoice) {
    setChoice(next);
    saveAppearance(next);
  }

  return (
    <section className="preferences" aria-labelledby="preferences-title">
      <h3 id="preferences-title">Preferences</h3>
      <fieldset className="display-pref">
        <legend>Themes</legend>
        <div className="display-options">
          {options.map((option) => (
            <label key={option.id} className={`display-option ${choice === option.id ? "is-selected" : ""}`}>
              <ThemePreview option={option} />
              <span className="display-copy">
                <span className="display-name">{option.label}</span>
                {choice === option.id ? <span className="display-hint">Selected</span> : null}
                {option.hint ? <span className="display-hint">{option.hint}</span> : null}
              </span>
              <input
                type="radio"
                name="appearance"
                value={option.id}
                checked={choice === option.id}
                onChange={() => choose(option.id)}
              />
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}

function ThemePreview({ option }: { option: ThemeOption }) {
  return (
    <span className="theme-preview" style={{ background: option.page }} aria-hidden="true">
      <span className="theme-preview-hero" style={{ background: option.header }} />
      <span className="theme-preview-body">
        <span className="theme-preview-card" style={{ background: option.card }} />
        <span className="theme-preview-line" style={{ background: option.accent }} />
      </span>
    </span>
  );
}
