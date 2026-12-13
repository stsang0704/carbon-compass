import { useEffect, useState } from "react";
import { FriendActions, MemberIdentity } from "../components/FriendActions";
import { PhoneShell } from "../components/PhoneShell";
import { notificationText, notificationTime, splitNotifications } from "../model/notifications";
import { isProfileUserId } from "../state/communityProfiles";
import { acceptFriendRequest, removeFriendship } from "../state/friendships";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "../state/notifications";

type Props = {
  onBack: () => void;
  onOpenProfile: (userId: string) => void;
  onOpenStory: (storyId: string) => void;
  onChanged: () => void;
};

export function Notifications({ onBack, onOpenProfile, onOpenStory, onChanged }: Props) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [archive, setArchive] = useState(false);

  useEffect(() => {
    let cancel = false;
    function load() {
      void fetchNotifications().then((result) => {
        if (cancel) return;
        setItems(result.items);
        setError(result.error ?? "");
        setLoading(false);
      });
    }
    load();
    function onFocus() {
      if (document.visibilityState === "hidden") return;
      load();
    }
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      cancel = true;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, []);

  const groups = splitNotifications(items);

  async function openItem(item: AppNotification) {
    if (!item.readAt) {
      const readAt = new Date().toISOString();
      setItems((current) => current.map((row) => (row.id === item.id ? { ...row, readAt } : row)));
      const message = await markNotificationRead(item.id);
      if (message) setError(message);
      onChanged();
    }
    if (item.storyId) {
      onOpenStory(item.storyId);
      return;
    }
    if (item.actorId && isProfileUserId(item.actorId)) onOpenProfile(item.actorId);
  }

  async function decide(item: AppNotification, action: "accept" | "decline") {
    if (!item.actorId) return;
    setBusyId(item.id);
    setError("");
    const message = action === "accept" ? await acceptFriendRequest(item.actorId) : await removeFriendship(item.actorId);
    setBusyId(null);
    if (message) {
      setError(message);
      return;
    }
    const readAt = new Date().toISOString();
    setItems((current) =>
      current.map((row) => (row.id === item.id ? { ...row, readAt: row.readAt ?? readAt, pendingRequest: false } : row)),
    );
    void markNotificationRead(item.id);
    onChanged();
  }

  async function markAll() {
    const readAt = new Date().toISOString();
    setItems((current) => current.map((row) => (row.readAt ? row : { ...row, readAt })));
    const message = await markAllNotificationsRead();
    if (message) setError(message);
    onChanged();
  }

  return (
    <PhoneShell
      className="account-screen"
      onBack={archive ? () => setArchive(false) : onBack}
      backLabel="Back"
      hero={<h2>{archive ? "Notification archive" : "Notifications"}</h2>}
    >
      {loading ? <p className="quiet">Loading notifications…</p> : null}
      {error ? <p className="auth-error">{error}</p> : null}
      {archive ? (
        <NotificationSection
          title="Older"
          items={groups.archive}
          empty="Older notifications will stay here."
          busyId={busyId}
          onOpen={openItem}
          onDecide={decide}
        />
      ) : (
        <>
          {groups.fresh.length > 0 ? (
            <button className="text-button notify-mark-all" type="button" onClick={() => void markAll()}>
              Mark all as read
            </button>
          ) : null}
          <NotificationSection
            title="New"
            items={groups.fresh}
            empty="You're all caught up."
            busyId={busyId}
            onOpen={openItem}
            onDecide={decide}
          />
          <NotificationSection
            title="Earlier"
            items={groups.earlier}
            empty="Notifications you have already seen will stay here."
            busyId={busyId}
            onOpen={openItem}
            onDecide={decide}
          />
          <button className="text-button notify-archive" type="button" onClick={() => setArchive(true)}>
            View notification archive
          </button>
        </>
      )}
    </PhoneShell>
  );
}

function NotificationSection({
  title,
  items,
  empty,
  busyId,
  onOpen,
  onDecide,
}: {
  title: string;
  items: AppNotification[];
  empty: string;
  busyId: string | null;
  onOpen: (item: AppNotification) => void;
  onDecide: (item: AppNotification, action: "accept" | "decline") => void;
}) {
  return (
    <section className="notify-section" aria-labelledby={`notify-${title.toLowerCase()}`}>
      <h3 id={`notify-${title.toLowerCase()}`}>{title}</h3>
      {items.length === 0 ? <p className="quiet">{empty}</p> : null}
      {items.length > 0 ? (
        <ul className="notify-list">
          {items.map((item) => (
            <li key={item.id} className={`notify-item${item.readAt ? " is-read" : " is-unread"}`}>
              <button className="notify-open" type="button" onClick={() => onOpen(item)}>
                <span className="notify-person">
                  {item.readAt ? null : <span className="notify-dot" aria-hidden="true" />}
                  <MemberIdentity name={item.actorName} username={item.username} avatar={item.avatar} />
                </span>
                <span className="notify-copy">
                  <span className="notify-text">{notificationText(item.kind, item.actorName)}</span>
                  {item.excerpt ? <span className="notify-excerpt">{item.excerpt}</span> : null}
                  <time dateTime={item.createdAt}>{notificationTime(item.createdAt)}</time>
                </span>
              </button>
              {item.pendingRequest ? (
                <FriendActions
                  state="incoming"
                  busy={busyId === item.id}
                  onAdd={() => undefined}
                  onAccept={() => onDecide(item, "accept")}
                  onDecline={() => onDecide(item, "decline")}
                  onCancel={() => undefined}
                  onRemove={() => undefined}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
