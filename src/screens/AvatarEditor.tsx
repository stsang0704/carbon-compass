import { useState } from "react";
import { Check } from "lucide-react";
import { AvatarPortrait } from "../components/AvatarPortrait";
import { PhoneShell } from "../components/PhoneShell";
import {
  backgroundColors,
  backgroundFill,
  characters,
  clothingColors,
  clothingFill,
  sameAvatar,
  type AvatarConfig,
} from "../model/avatar";
import { clothingMask } from "../model/avatarCharacters";

export function AvatarEditor({
  initial,
  onBack,
  onSave,
}: {
  initial: AvatarConfig;
  onBack: () => void;
  onSave: (avatar: AvatarConfig) => Promise<string | null>;
}) {
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState<AvatarConfig | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const unchanged = Boolean(saved && sameAvatar(draft, saved));
  const clothingReady = Boolean(clothingMask[draft.character]);

  function update(next: AvatarConfig) {
    setDraft(next);
    setError("");
    if (saved && !sameAvatar(next, saved)) setSaved(null);
  }

  async function save() {
    setBusy(true);
    setError("");
    const saveError = await onSave(draft);
    setBusy(false);
    if (saveError) {
      setError(saveError);
      return;
    }
    setSaved(draft);
  }

  return (
    <PhoneShell
      className="account-screen"
      onBack={onBack}
      backLabel="Back"
      hero={
        <>
          <p className="kicker">Profile</p>
          <h2>Choose your avatar</h2>
          <p className="lede">Pick a portrait. Background and clothing colors are optional.</p>
        </>
      }
    >
      <div className="avatar-stage">
        <AvatarPortrait avatar={draft} className="avatar-preview" label="Avatar preview" />
      </div>
      <div className="avatar-character-grid">
        {characters.map((character) => (
          <button
            key={character.id}
            className={`avatar-character${draft.character === character.id ? " is-selected" : ""}`}
            type="button"
            aria-pressed={draft.character === character.id}
            aria-label={character.label}
            onClick={() => update({ ...draft, character: character.id })}
          >
            <AvatarPortrait avatar={{ ...draft, character: character.id }} />
          </button>
        ))}
      </div>
      <section className="avatar-panel" aria-labelledby="avatar-background">
        <h3 id="avatar-background">Background</h3>
        <div className="avatar-swatches" role="group" aria-label="Background color">
          <button
            className={`avatar-original${draft.background ? "" : " is-selected"}`}
            type="button"
            aria-pressed={!draft.background}
            onClick={() => update(without(draft, "background"))}
          >
            Original
          </button>
          {backgroundColors.map((color) => (
            <Swatch
              key={color.id}
              label={color.label}
              fill={backgroundFill(color.id)}
              pressed={draft.background === color.id}
              onSelect={() => update({ ...draft, background: color.id })}
            />
          ))}
        </div>
      </section>
      <section className="avatar-panel" aria-labelledby="avatar-clothing">
        <h3 id="avatar-clothing">Clothing</h3>
        {clothingReady ? (
          <div className="avatar-swatches" role="group" aria-label="Clothing color">
            <button
              className={`avatar-original${draft.clothing ? "" : " is-selected"}`}
              type="button"
              aria-pressed={!draft.clothing}
              onClick={() => update(without(draft, "clothing"))}
            >
              Original
            </button>
            {clothingColors.map((color) => (
              <Swatch
                key={color.id}
                label={color.label}
                fill={clothingFill(color.id)}
                pressed={draft.clothing === color.id}
                onSelect={() => update({ ...draft, clothing: color.id })}
              />
            ))}
          </div>
        ) : (
          <p className="avatar-note">Clothing color is available for Long hair only. This portrait keeps its original clothes.</p>
        )}
      </section>
      {error ? <p className="form-error">{error}</p> : null}
      {saved && unchanged ? (
        <p className="avatar-saved">
          <Check size={16} strokeWidth={2.25} absoluteStrokeWidth aria-hidden="true" /> Avatar saved!
        </p>
      ) : null}
      <button className="btn-primary" type="button" onClick={() => void save()} disabled={busy || unchanged}>
        {busy ? "Saving…" : "Save avatar"}
      </button>
    </PhoneShell>
  );
}

function Swatch({
  label,
  fill,
  pressed,
  onSelect,
}: {
  label: string;
  fill: string;
  pressed: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      className={`avatar-swatch${pressed ? " is-selected" : ""}`}
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      style={{ background: fill }}
      onClick={onSelect}
    />
  );
}

function without(avatar: AvatarConfig, key: "background" | "clothing"): AvatarConfig {
  const next = { ...avatar };
  delete next[key];
  return next;
}
