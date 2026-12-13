import { useEffect, useState, type FormEvent } from "react";
import { AvatarPortrait } from "../components/AvatarPortrait";
import { MomentList } from "../components/MomentList";
import { PhoneShell } from "../components/PhoneShell";
import { joinedLabel } from "../model/activityHistory";
import { defaultAvatar, type AvatarConfig } from "../model/avatar";
import { saveDisplayName } from "../state/accountData";
import { fetchAuthorStories } from "../state/communityStories";
import {
  fetchOwnCommunityProfile,
  fetchProfileMoments,
  fetchPublicProfiles,
  saveCommunityDetails,
  saveUsername,
  checkUsernameAvailable,
  type PublicProfileCard,
} from "../state/communityProfiles";
import { normalizeUsername, usernameError } from "../model/username";
import { FriendActions } from "../components/FriendActions";
import {
  acceptFriendRequest,
  fetchFriendships,
  removeFriendship,
  sendFriendRequest,
  type FriendState,
} from "../state/friendships";
import { AvatarEditor } from "./AvatarEditor";

type Props = {
  viewerId: string;
  profileId: string;
  displayName: string;
  avatar: AvatarConfig;
  joinedAt: string | null;
  onAvatarChange: (avatar: AvatarConfig) => Promise<string | null>;
  onBack: () => void;
  onActivity: () => void;
  onFriends: () => void;
  onFriendshipChange: () => void;
  onSettings: () => void;
  onOpenProfile: (userId: string) => void;
};

export function MemberProfile({
  viewerId,
  profileId,
  displayName,
  avatar,
  joinedAt,
  onAvatarChange,
  onBack,
  onActivity,
  onFriends,
  onFriendshipChange,
  onSettings,
  onOpenProfile,
}: Props) {
  const mine = viewerId === profileId;
  const [card, setCard] = useState<PublicProfileCard | null>(null);
  const [ownBio, setOwnBio] = useState("");
  const [ownUsername, setOwnUsername] = useState("");
  const [name, setName] = useState(displayName);
  const [friendState, setFriendState] = useState<FriendState | "none">("none");
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendError, setFriendError] = useState("");
  const [stories, setStories] = useState<Awaited<ReturnType<typeof fetchAuthorStories>>["stories"]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    setError("");
    void (async () => {
      if (mine) {
        const [own, moments] = await Promise.all([
          fetchOwnCommunityProfile(profileId),
          fetchAuthorStories(profileId),
        ]);
        if (cancel) return;
        setOwnBio(own.profile?.bio ?? "");
        setOwnUsername(own.profile?.username ?? "");
        setStories(moments.stories);
        setError(own.error || moments.error || "");
      } else {
        const result = await fetchPublicProfiles([profileId]);
        if (cancel) return;
        const next = result.profiles[0] ?? null;
        setCard(next);
        const links = await fetchFriendships();
        if (cancel) return;
        setFriendState(links.links.find((link) => link.id === profileId)?.state ?? "none");
        setFriendError(links.error ?? "");
        if (next?.showMoments) {
          const moments = await fetchProfileMoments(profileId);
          if (cancel) return;
          setStories(moments.stories);
          setError(result.error || moments.error || "");
        } else {
          setStories([]);
          setError(result.error || (next ? "" : "This profile isn't available."));
        }
      }
      if (!cancel) setLoading(false);
    })();
    return () => {
      cancel = true;
    };
  }, [mine, profileId]);

  useEffect(() => {
    setName(displayName);
  }, [displayName]);

  const shownAvatar = mine ? avatar : card?.avatar;
  const shownName = mine ? name.trim() || ownUsername || "Your profile" : loading ? "Profile" : card?.displayName || "Profile";
  const joined = joinedLabel(mine ? joinedAt : card?.joinedAt);
  const bio = mine ? ownBio : card?.bio ?? "";
  const username = mine ? ownUsername : card?.username ?? "";
  const momentsVisible = mine || Boolean(card?.showMoments);

  async function changeFriendship(action: "add" | "accept" | "remove") {
    setFriendBusy(true);
    setFriendError("");
    const message = action === "add"
      ? await sendFriendRequest(profileId)
      : action === "accept"
        ? await acceptFriendRequest(profileId)
        : await removeFriendship(profileId);
    setFriendBusy(false);
    if (message) {
      setFriendError(message);
      return;
    }
    setFriendState(action === "add" ? "outgoing" : action === "accept" ? "friends" : "none");
    onFriendshipChange();
  }

  if (avatarOpen) {
    return (
      <AvatarEditor
        initial={avatar}
        onBack={() => setAvatarOpen(false)}
        onSave={async (next) => {
          const saveError = await onAvatarChange(next);
          if (!saveError) setAvatarOpen(false);
          return saveError;
        }}
      />
    );
  }

  return (
    <PhoneShell
      className="account-screen"
      onBack={editing ? () => setEditing(false) : onBack}
      backLabel={editing ? "Profile" : "Back"}
      hero={
        <>
          <p className="kicker">{mine ? "Your profile" : "Community profile"}</p>
          <h2>{shownName}</h2>
          {username ? <p className="lede">@{username}</p> : null}
        </>
      }
    >
      {loading ? <p className="quiet">Loading profile…</p> : null}
      {error ? <p className="auth-error">{error}</p> : null}
      {editing && mine ? (
        <ProfileEditor
          displayName={name}
          bio={ownBio}
          username={ownUsername}
          avatar={avatar}
          userId={viewerId}
          onAvatar={() => setAvatarOpen(true)}
          onSaved={(nextName, nextBio, nextUsername) => {
            setName(nextName);
            setOwnBio(nextBio);
            setOwnUsername(nextUsername);
            setEditing(false);
          }}
        />
      ) : (
        <>
          <div className="profile-identity">
            <span className="avatar-launch-mark profile-avatar">
              {shownAvatar ? <AvatarPortrait avatar={shownAvatar} /> : <span className="cc-letter">{shownName.slice(0, 1).toUpperCase()}</span>}
            </span>
            {bio ? <p>{bio}</p> : mine ? <p className="quiet">No bio yet.</p> : null}
            {joined ? <p className="quiet">Growing since {joined}</p> : null}
          </div>
          {mine ? (
            <div className="profile-actions">
              <button className="btn-secondary" type="button" onClick={() => setEditing(true)}>
                Edit profile
              </button>
              <button className="btn-secondary" type="button" onClick={onActivity}>
                My Activity
              </button>
              <button className="btn-secondary" type="button" onClick={onFriends}>
                Friends
              </button>
              <button className="btn-secondary" type="button" onClick={onSettings}>
                Account settings
              </button>
            </div>
          ) : !loading && card ? (
            <div className="profile-actions">
              {friendError ? <p className="auth-error">{friendError}</p> : null}
              <FriendActions
                state={friendState}
                busy={friendBusy}
                onAdd={() => void changeFriendship("add")}
                onAccept={() => void changeFriendship("accept")}
                onDecline={() => void changeFriendship("remove")}
                onCancel={() => void changeFriendship("remove")}
                onRemove={() => void changeFriendship("remove")}
              />
            </div>
          ) : null}
          {!loading && momentsVisible ? (
            <section className="rec-section moment-section" aria-labelledby="moments-heading">
              <h3 id="moments-heading">Shared moments</h3>
              <MomentList
                stories={stories}
                userId={viewerId}
                avatar={shownAvatar ?? defaultAvatar()}
                canDelete={false}
                gallery
                onOpenProfile={onOpenProfile}
                empty={mine ? "Nothing shared yet. A post or a shared Month in Review will show up here when you publish one." : "No shared moments yet."}
              />
            </section>
          ) : null}
        </>
      )}
    </PhoneShell>
  );
}

function ProfileEditor({
  displayName,
  bio,
  username,
  avatar,
  userId,
  onAvatar,
  onSaved,
}: {
  displayName: string;
  bio: string;
  username: string;
  avatar: AvatarConfig;
  userId: string;
  onAvatar: () => void;
  onSaved: (displayName: string, bio: string, username: string) => void;
}) {
  const [name, setName] = useState(displayName);
  const [draft, setDraft] = useState(bio);
  const [handle, setHandle] = useState(username);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const nextName = name.trim();
    const handleError = usernameError(handle);
    if (handleError) {
      setError(handleError);
      return;
    }
    setBusy(true);
    setError("");
    const nameError = await saveDisplayName(userId, nextName);
    if (nameError) {
      setBusy(false);
      setError(nameError);
      return;
    }
    const bioError = await saveCommunityDetails({ userId, displayName: nextName, bio: draft, avatar });
    if (bioError) {
      setBusy(false);
      setError(bioError);
      return;
    }
    const nextUsername = normalizeUsername(handle);
    if (nextUsername && nextUsername !== username) {
      const available = await checkUsernameAvailable(nextUsername);
      if (available) {
        setBusy(false);
        setError(available);
        return;
      }
    }
    const savedUsername = await saveUsername(userId, nextUsername);
    setBusy(false);
    if (savedUsername) {
      setError(savedUsername);
      return;
    }
    onSaved(nextName, draft.trim(), nextUsername ?? "");
  }

  return (
    <form className="auth-form" onSubmit={onSubmit}>
      <button className="avatar-launch" type="button" onClick={onAvatar}>
        <span className="avatar-launch-mark">
          <AvatarPortrait avatar={avatar} />
        </span>
        <span className="avatar-launch-copy">
          <span className="plant-title">Edit avatar</span>
          <span className="quiet">The illustrated portrait you already use</span>
        </span>
      </button>
      <label>
        Display name
        <input className="auth-field" value={name} maxLength={40} placeholder="Optional" onChange={(event) => setName(event.target.value)} />
      </label>
      <p className="quiet">Optional. People see your username when this is empty.</p>
      <label>
        Username
        <input
          className="auth-field"
          value={handle}
          maxLength={20}
          placeholder="Choose a username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => setHandle(event.target.value)}
        />
      </label>
      <label>
        Bio
        <textarea
          className="auth-field"
          value={draft}
          maxLength={150}
          rows={3}
          placeholder="A short note about what you are growing toward."
          onChange={(event) => setDraft(event.target.value)}
        />
      </label>
      <p className="quiet">{draft.trim().length}/150</p>
      {error ? <p className="auth-error">{error}</p> : null}
      <button className="btn-primary" type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
