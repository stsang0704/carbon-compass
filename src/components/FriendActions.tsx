import { useState } from "react";
import { AvatarPortrait } from "./AvatarPortrait";
import type { AvatarConfig } from "../model/avatar";
import type { FriendState } from "../state/friendships";

export function MemberIdentity({
  name,
  username,
  avatar,
}: {
  name: string;
  username: string | null;
  avatar: AvatarConfig | null;
}) {
  return (
    <>
      <span className="friend-avatar">
        {avatar ? <AvatarPortrait avatar={avatar} /> : <span className="cc-letter">{name.slice(0, 1).toUpperCase()}</span>}
      </span>
      <span className="friend-copy">
        <span className="friend-name">{name}</span>
        {username ? <span className="friend-username">@{username}</span> : null}
      </span>
    </>
  );
}

export function FriendActions({
  state,
  busy,
  onAdd,
  onAccept,
  onDecline,
  onCancel,
  onRemove,
}: {
  state: FriendState | "none";
  busy: boolean;
  onAdd: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onCancel: () => void;
  onRemove: () => void;
}) {
  const [confirm, setConfirm] = useState<"cancel" | "remove" | null>(null);

  if (confirm === "cancel") {
    return (
      <div className="friend-confirm">
        <p>Cancel this friend request?</p>
        <button className="text-button" type="button" disabled={busy} onClick={onCancel}>
          {busy ? "Canceling…" : "Cancel request"}
        </button>
        <button className="text-button" type="button" disabled={busy} onClick={() => setConfirm(null)}>
          Keep it
        </button>
      </div>
    );
  }
  if (confirm === "remove") {
    return (
      <div className="friend-confirm">
        <p>Remove this friend?</p>
        <button className="text-button" type="button" disabled={busy} onClick={onRemove}>
          {busy ? "Removing…" : "Remove friend"}
        </button>
        <button className="text-button" type="button" disabled={busy} onClick={() => setConfirm(null)}>
          Keep friend
        </button>
      </div>
    );
  }
  if (state === "outgoing") {
    return (
      <button className="btn-secondary friend-action" type="button" disabled={busy} onClick={() => setConfirm("cancel")}>
        Request sent
      </button>
    );
  }
  if (state === "incoming") {
    return (
      <span className="friend-decision">
        <button className="btn-primary friend-action" type="button" disabled={busy} onClick={onAccept}>
          Accept
        </button>
        <button className="btn-secondary friend-action" type="button" disabled={busy} onClick={onDecline}>
          Decline
        </button>
      </span>
    );
  }
  if (state === "friends") {
    return (
      <button className="btn-secondary friend-action" type="button" disabled={busy} onClick={() => setConfirm("remove")}>
        Friends
      </button>
    );
  }
  return (
    <button className="btn-primary friend-action" type="button" disabled={busy} onClick={onAdd}>
      {busy ? "Sending…" : "Add friend"}
    </button>
  );
}
