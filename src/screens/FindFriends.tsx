import { useEffect, useState } from "react";
import { FriendActions, MemberIdentity } from "../components/FriendActions";
import { PhoneShell } from "../components/PhoneShell";
import {
  acceptFriendRequest,
  fetchFriendships,
  removeFriendship,
  searchMembers,
  sendFriendRequest,
  type FriendState,
  type MemberCard,
} from "../state/friendships";

type Props = {
  onBack: () => void;
  onOpenProfile: (userId: string) => void;
  onChanged: () => void;
};

export function FindFriends({ onBack, onOpenProfile, onChanged }: Props) {
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<MemberCard[]>([]);
  const [states, setStates] = useState<Record<string, FriendState>>({});
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setPeople([]);
      setSearched(false);
      setError("");
      setLoading(false);
      return;
    }
    let cancel = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      void Promise.all([searchMembers(term), fetchFriendships()]).then(([found, links]) => {
        if (cancel) return;
        setPeople(found.people);
        setStates(Object.fromEntries(links.links.map((link) => [link.id, link.state])));
        setError(found.error ?? "");
        setActionError(found.error ? "" : links.error ?? "");
        setSearched(true);
        setLoading(false);
      });
    }, 250);
    return () => {
      cancel = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  async function change(id: string, action: "add" | "accept" | "remove") {
    setBusyId(id);
    setActionError("");
    const message = action === "add"
      ? await sendFriendRequest(id)
      : action === "accept"
        ? await acceptFriendRequest(id)
        : await removeFriendship(id);
    setBusyId(null);
    if (message) {
      setActionError(message);
      return;
    }
    setStates((current) => {
      const next = { ...current };
      if (action === "add") next[id] = "outgoing";
      else if (action === "accept") next[id] = "friends";
      else delete next[id];
      return next;
    });
    onChanged();
  }

  return (
    <PhoneShell className="account-screen" onBack={onBack} backLabel="Back" hero={<h2>Find friends</h2>}>
      <label className="friend-search">
        Name or username
        <input
          className="auth-field"
          value={query}
          aria-label="Name or username"
          placeholder="Name or username"
          maxLength={40}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {loading ? <p className="quiet">Looking…</p> : null}
      {error ? <p className="auth-error">{error}</p> : null}
      {actionError ? <p className="auth-error">{actionError}</p> : null}
      {searched && !loading && !error && people.length === 0 ? <p className="quiet">No one matches that search.</p> : null}
      <ul className="friend-list">
        {people.map((person) => (
          <li key={person.id} className="friend-row">
            <button className="friend-open" type="button" onClick={() => onOpenProfile(person.id)}>
              <MemberIdentity name={person.displayName} username={person.username} avatar={person.avatar} />
            </button>
            <FriendActions
              state={states[person.id] ?? "none"}
              busy={busyId === person.id}
              onAdd={() => void change(person.id, "add")}
              onAccept={() => void change(person.id, "accept")}
              onDecline={() => void change(person.id, "remove")}
              onCancel={() => void change(person.id, "remove")}
              onRemove={() => void change(person.id, "remove")}
            />
          </li>
        ))}
      </ul>
    </PhoneShell>
  );
}
