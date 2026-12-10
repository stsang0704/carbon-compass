import { useState } from "react";
import { Check } from "lucide-react";
import { AvatarPortrait } from "../components/AvatarPortrait";
import { PhoneShell } from "../components/PhoneShell";
import { characters, sameAvatar, type AvatarConfig, type CharacterId } from "../model/avatar";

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

  function choose(character: CharacterId) {
    const next = { character };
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
          <p className="lede">This portrait shows on your posts and comments.</p>
        </>
      }
    >
      <div className="avatar-character-grid">
        {characters.map((character) => (
          <button
            key={character.id}
            className={`avatar-character${draft.character === character.id ? " is-selected" : ""}`}
            type="button"
            aria-pressed={draft.character === character.id}
            aria-label={character.label}
            onClick={() => choose(character.id)}
          >
            <AvatarPortrait avatar={{ character: character.id }} />
          </button>
        ))}
      </div>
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
