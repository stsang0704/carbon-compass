import { useEffect, useState } from "react";
import type { CheckInSnapshot } from "../model/checkin";
import type { Answers } from "../model/types";
import { fetchOwnCommunityProfile } from "../state/communityProfiles";
import {
  clearOwnCollectiveContributions,
  saveCollectiveParticipation,
  syncCollectiveContributions,
} from "../state/collectiveImpact";

export function CollectiveParticipation({
  userId,
  displayName,
  baseline,
  checkIns,
}: {
  userId: string;
  displayName: string;
  baseline: Answers | null;
  checkIns: CheckInSnapshot[];
}) {
  const [contribute, setContribute] = useState(false);
  const [available, setAvailable] = useState(true);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancel = false;
    void fetchOwnCommunityProfile(userId).then((result) => {
      if (cancel) return;
      if (result.error) {
        setError(result.error);
        return;
      }
      setContribute(result.profile?.contributeCollective ?? false);
      setAvailable(result.profile?.collectiveAvailable ?? false);
      setReady(true);
    });
    return () => {
      cancel = true;
    };
  }, [userId]);

  async function update(enabled: boolean) {
    const previous = contribute;
    setContribute(enabled);
    setNotice("");
    setError("");
    const saveError = await saveCollectiveParticipation({ userId, displayName, enabled });
    if (saveError) {
      setContribute(previous);
      setError(saveError);
      return;
    }
    if (!enabled) {
      const clearError = await clearOwnCollectiveContributions(userId);
      if (clearError) {
        setError(clearError);
        return;
      }
      setNotice("You are left out of past and future collective totals. Posts you already shared stay on Community.");
      return;
    }
    const syncError = baseline ? await syncCollectiveContributions(userId, baseline, checkIns) : null;
    if (syncError) {
      setError(syncError);
      return;
    }
    setNotice(
      checkIns.length > 0
        ? "Your saved check-ins now count toward the collective estimate."
        : "You're in. Your next habit update can count. Nothing is added until you save a check-in.",
    );
  }

  return (
    <section className="privacy-card" aria-labelledby="collective-participation-heading">
      <h3 id="collective-participation-heading">Collective impact</h3>
      <div className="privacy-list">
        <PrivacySwitch
          label="Contribute to collective impact"
          checked={contribute}
          disabled={!ready || !available}
          onChange={(checked) => void update(checked)}
        />
      </div>
      <p className="privacy-sub">New accounts are included. Your saved choice stays as you set it.</p>
      <p className="privacy-note">
        Saved check-ins can count toward the combined estimate. Carbon Compass shows that total only after at least five people take part, and it never shows your individual contribution. Your name, answers, and footprint stay private. Turning this off removes your check-ins from past and future totals.
      </p>
      {available ? null : <p className="privacy-note">This choice needs the collective summary setup in Supabase.</p>}
      {notice ? <p className="auth-note">{notice}</p> : null}
      {error ? <p className="auth-error">{error}</p> : null}
    </section>
  );
}

function PrivacySwitch({
  label,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button className="privacy-row" type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}>
      <span>{label}</span>
      <span className="privacy-toggle" aria-hidden="true" />
    </button>
  );
}
