import { useEffect, useState, type FormEvent } from "react";
import { ChevronRight, LogOut, Mail } from "lucide-react";
import { AvatarPortrait } from "../components/AvatarPortrait";
import { DisplayPreferences } from "../components/DisplayPreferences";
import { CollectiveParticipation } from "../components/PrivacySettings";
import { PhoneShell } from "../components/PhoneShell";
import { defaultAvatar, type AvatarConfig } from "../model/avatar";
import { AvatarEditor } from "./AvatarEditor";
import { ChangePassword } from "./ChangePassword";
import { supabase } from "../lib/supabase";
import { fetchAccount, saveDisplayName, saveFootprint } from "../state/accountData";
import { checkUsernameAvailable, fetchOwnCommunityProfile, saveUsername, syncCommunityIdentity } from "../state/communityProfiles";
import { normalizeUsername, usernameError, visibleName } from "../model/username";
import { clearProfile, saveProfile, type Profile } from "../state/profile";

export function Account({
  userId,
  email,
  profile,
  onProfileChange,
  onBack,
  onLoggedOut,
  onMethod,
}: {
  userId: string;
  email: string;
  profile: Profile | null;
  onProfileChange: (profile: Profile) => void;
  onBack: () => void;
  onLoggedOut: () => void;
  onMethod: () => void;
}) {
  const [displayName, setDisplayName] = useState("");
  const [savedName, setSavedName] = useState("");
  const [username, setUsername] = useState("");
  const [savedUsername, setSavedUsername] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [avatarStep, setAvatarStep] = useState<"closed" | "edit">("closed");
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [avatarSeed, setAvatarSeed] = useState<AvatarConfig>(defaultAvatar());
  const avatar = profile?.avatar ?? defaultAvatar();

  useEffect(() => {
    let cancel = false;
    void Promise.all([fetchAccount(userId), fetchOwnCommunityProfile(userId)]).then(([account, community]) => {
      if (cancel) return;
      if (account.error) {
        setError(account.error);
        return;
      }
      const name = account.record?.displayName ?? "";
      const handle = community.profile?.username ?? "";
      setDisplayName(name);
      setSavedName(name);
      setUsername(handle);
      setSavedUsername(handle);
    });
    return () => {
      cancel = true;
    };
  }, [userId]);

  async function onSaveAvatar(next: AvatarConfig) {
    if (!profile) return "Your footprint is still loading, so the avatar was not saved.";
    const updated = { ...profile, avatar: next };
    const saveError = await saveFootprint(userId, updated);
    if (saveError) return saveError;
    saveProfile(updated);
    onProfileChange(updated);
    await syncCommunityIdentity({ userId, displayName: savedName, avatar: next });
    setNotice("Avatar saved.");
    return null;
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const name = displayName.trim();
    const handleError = usernameError(username);
    if (handleError) {
      setError(handleError);
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const saveError = await saveDisplayName(userId, name);
    if (saveError) {
      setBusy(false);
      setError(saveError);
      return;
    }
    const nextUsername = normalizeUsername(username);
    if (nextUsername && nextUsername !== savedUsername) {
      const available = await checkUsernameAvailable(nextUsername);
      if (available) {
        setBusy(false);
        setError(available);
        return;
      }
    }
    const usernameSave = await saveUsername(userId, nextUsername);
    setBusy(false);
    if (usernameSave) {
      setError(usernameSave);
      return;
    }
    setSavedName(name);
    setDisplayName(name);
    setSavedUsername(nextUsername ?? "");
    setUsername(nextUsername ?? "");
    setNotice("Profile saved.");
  }

  async function onLogOut() {
    if (!supabase) return;
    setLoggingOut(true);
    setError("");
    if (profile) {
      const saveError = await saveFootprint(userId, profile);
      if (saveError) {
        setLoggingOut(false);
        setError(`Your footprint could not be saved to your account, so you are still signed in. ${saveError}`);
        return;
      }
    }
    const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
    if (signOutError) {
      setLoggingOut(false);
      setError(signOutError.message);
      return;
    }
    clearProfile();
    onLoggedOut();
  }

  const shownName = visibleName(savedName, savedUsername) || "Your profile";

  function openAvatar() {
    setAvatarSeed(avatar);
    setAvatarStep("edit");
  }

  if (avatarStep === "edit") {
    return (
      <AvatarEditor
        key={avatarSeed.character}
        initial={avatarSeed}
        onBack={() => setAvatarStep("closed")}
        onSave={onSaveAvatar}
      />
    );
  }

  if (passwordOpen) {
    return <ChangePassword email={email} onBack={() => setPasswordOpen(false)} />;
  }

  return (
    <PhoneShell
      className="account-screen"
      onBack={onBack}
      backLabel="Back"
      hero={
        <>
          <p className="kicker">Profile</p>
          <h2>Settings</h2>
          <p className="lede">Your name and email stay with this account.</p>
        </>
      }
    >
      <button className="avatar-launch" type="button" onClick={openAvatar} disabled={loggingOut || !profile}>
        <span className="avatar-launch-mark">
          <AvatarPortrait avatar={avatar} />
        </span>
        <span className="avatar-launch-copy">
          <span className="plant-title">Choose avatar</span>
          <span className="quiet">Your look on posts and comments</span>
        </span>
        <ChevronRight size={20} strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" />
      </button>
      <section className="account-card">
        <div>
          <p className="plant-title">{shownName}</p>
          {savedUsername ? <p className="quiet">@{savedUsername}</p> : null}
          <p className="account-email">
            <Mail size={16} strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" />
            {email || "No email on this account"}
          </p>
        </div>
      </section>
      <form className="auth-form" onSubmit={onSave}>
        <h3>Edit profile</h3>
        <label>
          Display name
          <input
            className="auth-field"
            type="text"
            autoComplete="nickname"
            maxLength={40}
            placeholder="Optional"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </label>
        <p className="quiet">Optional. People see your username when this is empty.</p>
        <label>
          Username
          <input
            className="auth-field"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={20}
            placeholder="Choose a username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
        {notice ? <p className="auth-note">{notice}</p> : null}
        {error ? <p className="auth-error">{error}</p> : null}
        <button className="btn-secondary" type="submit" disabled={busy || loggingOut}>
          {busy ? "Saving…" : "Save profile"}
        </button>
      </form>
      <DisplayPreferences />
      <CollectiveParticipation
        userId={userId}
        displayName={savedName || displayName}
        baseline={profile?.baseline ?? null}
        checkIns={profile?.checkIns ?? []}
      />
      <button className="btn-secondary" type="button" onClick={() => setPasswordOpen(true)} disabled={loggingOut || busy}>
        Change password
      </button>
      <button className="btn-secondary" type="button" onClick={onMethod}>
        Where the numbers come from
      </button>
      <button className="btn-primary account-logout" type="button" onClick={onLogOut} disabled={loggingOut || busy}>
        <LogOut size={18} strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" />
        {loggingOut ? "Logging out…" : "Log out"}
      </button>
    </PhoneShell>
  );
}
