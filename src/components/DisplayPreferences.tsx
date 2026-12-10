import { useState } from "react";
import { readAppearance, saveAppearance, type AppearanceChoice } from "../state/appearance";

const options: { id: AppearanceChoice; label: string; hint?: string; preview?: "light" | "dim" }[] = [
  { id: "light", label: "Light", preview: "light" },
  { id: "dim", label: "Warm Dim", preview: "dim" },
  { id: "system", label: "System default", hint: "Follows this device's light or dark appearance." },
];

export function DisplayPreferences() {
  const [choice, setChoice] = useState<AppearanceChoice>(() => readAppearance());

  function choose(next: AppearanceChoice) {
    setChoice(next);
    saveAppearance(next);
  }

  return (
    <section className="preferences" aria-labelledby="preferences-title">
      <h3 id="preferences-title">Preferences</h3>
      <fieldset className="display-pref">
        <legend>Display</legend>
        <div className="display-options">
          {options.map((option) => (
            <label key={option.id} className={`display-option ${choice === option.id ? "is-selected" : ""}`}>
              {option.preview ? <ThemePreview theme={option.preview} /> : <span className="theme-preview-spacer" aria-hidden="true" />}
              <span className="display-copy">
                <span className="display-name">{option.label}</span>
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

function ThemePreview({ theme }: { theme: "light" | "dim" }) {
  return (
    <span className={`theme-preview theme-preview-${theme}`} aria-hidden="true">
      <span className="theme-preview-hero" />
      <span className="theme-preview-body">
        <span className="theme-preview-card" />
        <span className="theme-preview-line" />
      </span>
    </span>
  );
}
