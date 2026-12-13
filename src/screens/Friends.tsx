import { useEffect, useState } from "react";
import { FriendActions, MemberIdentity } from "../components/FriendActions";
import { PhoneShell } from "../components/PhoneShell";
import {
  acceptFriendRequest,
  fetchFriendships,
  removeFriendship,
  type FriendLink,
} from "../state/friendships";

type Props = {
  onBack: () => void;
  onFind: () => void;
  onOpenProfile: (userId: string) => void;
  onChanged: () => void;
};

export function Friends({ onBack, onFind, onOpenProfile, onChanged }: Props) {
  const [links, setLinks] = useState<FriendLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<"friends" | "requests">("friends");

  useEffect(() => {
    let cancel = false;
    void fetchFriendships().then((result) => {
      if (cancel) return;
      setLinks(result.links);
      setError(result.error ?? "");
      setLoading(false);
    });
    return () => {
      cancel = true;
    };
  }, []);

  const friends = links.filter((link) => link.state === "friends");
  const incoming = links.filter((link) => link.state === "incoming");
  const outgoing = links.filter((link) => link.state === "outgoing");

  async function change(id: string, action: "accept" | "remove") {
    setBusyId(id);
    setActionError("");
    const message = action === "accept" ? await acceptFriendRequest(id) : await removeFriendship(id);
    setBusyId(null);
    if (message) {
      setActionError(message);
      return;
    }
    setLinks((current) => current.flatMap((link) => {
      if (link.id !== id) return [link];
      if (action === "remove") return [];
      return [{ ...link, state: "friends" as const }];
    }));
    onChanged();
  }

  return (
    <PhoneShell className="account-screen" onBack={onBack} backLabel="Profile" hero={<h2>Friends</h2>}>
      <div className="cc-audience" role="tablist" aria-label="Friends">
        <button type="button" role="tab" aria-selected={tab === "friends"} onClick={() => setTab("friends")}>
          My friends
        </button>
        <button type="button" role="tab" aria-selected={tab === "requests"} onClick={() => setTab("requests")}>
          Requests
          {incoming.length > 0 ? <span className="friend-request-dot" aria-hidden="true" /> : null}
        </button>
      </div>
      {loading ? <p className="quiet">Loading friends…</p> : null}
      {error ? <p className="auth-error">{error}</p> : null}
      {actionError ? <p className="auth-error">{actionError}</p> : null}
      {!loading && !error && tab === "friends" && friends.length === 0 ? (
        <p>Find friends to share your sustainability journey with.</p>
      ) : null}
      {tab === "friends" ? (
        <FriendRows people={friends} busyId={busyId} onOpenProfile={onOpenProfile} onChange={change} />
      ) : null}
      {tab === "requests" && !loading && !error ? (
        <>
          <section className="rec-section" aria-labelledby="incoming-heading">
            <h3 id="incoming-heading">Friend requests</h3>
            {incoming.length === 0 ? <p className="quiet">No friend requests right now.</p> : null}
            <FriendRows people={incoming} busyId={busyId} onOpenProfile={onOpenProfile} onChange={change} />
          </section>
          <section className="rec-section" aria-labelledby="sent-heading">
            <h3 id="sent-heading">Sent requests</h3>
            {outgoing.length === 0 ? <p className="quiet">No sent requests.</p> : null}
            <FriendRows people={outgoing} busyId={busyId} onOpenProfile={onOpenProfile} onChange={change} />
          </section>
        </>
      ) : null}
      <button className="btn-primary" type="button" onClick={onFind}>
        Find friends
      </button>
    </PhoneShell>
  );
}

function FriendRows({
  people,
  busyId,
  onOpenProfile,
  onChange,
}: {
  people: FriendLink[];
  busyId: string | null;
  onOpenProfile: (userId: string) => void;
  onChange: (id: string, action: "accept" | "remove") => void;
}) {
  if (people.length === 0) return null;
  return (
    <ul className="friend-list">
      {people.map((person) => (
        <li key={person.id} className="friend-row">
          <button className="friend-open" type="button" onClick={() => onOpenProfile(person.id)}>
            <MemberIdentity name={person.displayName} username={person.username} avatar={person.avatar} />
          </button>
          <FriendActions
            state={person.state}
            busy={busyId === person.id}
            onAdd={() => undefined}
            onAccept={() => onChange(person.id, "accept")}
            onDecline={() => onChange(person.id, "remove")}
            onCancel={() => onChange(person.id, "remove")}
            onRemove={() => onChange(person.id, "remove")}
          />
        </li>
      ))}
    </ul>
  );
}
