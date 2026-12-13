import { useCallback, useEffect, useRef, useState } from "react";
import { AppShell, type Destination, type PaneIndex } from "./components/AppShell";
import { overridesFor } from "./data/habits";
import { applyRecommendations, type RecId } from "./data/recommendations";
import { monthKey } from "./model/progress";
import { latestAnswers, type CheckInSnapshot } from "./model/checkin";
import { exploreLifestyle } from "./model/homeDetails";
import { Account } from "./screens/Account";
import { AuthGate, AuthStatus, ResetPassword } from "./screens/AuthGate";
import { Baseline } from "./screens/Baseline";
import { CheckIn } from "./screens/CheckIn";
import { Compass } from "./screens/Compass";
import { Explore, type ExploreFocus } from "./screens/Explore";
import { Methodology } from "./screens/Methodology";
import { MonthRecap } from "./screens/MonthRecap";
import { FindFriends } from "./screens/FindFriends";
import { Friends } from "./screens/Friends";
import { Notifications } from "./screens/Notifications";
import { MemberProfile } from "./screens/MemberProfile";
import { MyActivity } from "./screens/MyActivity";
import { Together } from "./screens/Together";
import { Welcome } from "./screens/Welcome";
import { defaultAvatar } from "./model/avatar";
import { publicAuthorName } from "./model/recapShare";
import { visibleName } from "./model/username";
import { fetchAccount, saveFootprint } from "./state/accountData";
import { syncCollectiveContributions } from "./state/collectiveImpact";
import { isProfileUserId, syncCommunityIdentity } from "./state/communityProfiles";
import { unreadNotificationCount } from "./state/notifications";
import { useAuth } from "./state/auth";
import { clearProfile, loadProfile, recordCheckIn, saveProfile, scenarioOf, withMonthRecord } from "./state/profile";
import type { Profile } from "./state/profile";
import type { Answers, Category, HomeDetails } from "./model/types";

type Screen =
  | { name: "welcome" }
  | { name: "baseline"; editing: boolean }
  | { name: "app" }
  | { name: "check-in" }
  | { name: "account" }
  | { name: "profile"; userId: string }
  | { name: "friends" }
  | { name: "find-friends" }
  | { name: "notifications" }
  | { name: "activity" };

const initialPanes: Record<Destination, PaneIndex> = {
  together: 0,
  explore: 0,
  impact: 0,
};

export function App() {
  const { ready, configured, session, recovery, clearRecovery } = useAuth();
  const userId = session?.user.id;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: "welcome" });
  const [destination, setDestination] = useState<Destination>("together");
  const [panes, setPanes] = useState<Record<Destination, PaneIndex>>(initialPanes);
  const [browseCategory, setBrowseCategory] = useState<Category>("food");
  const [exploreFocus, setExploreFocus] = useState<ExploreFocus>("for-you");
  const [exploreJump, setExploreJump] = useState(0);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [methodFocus, setMethodFocus] = useState<string | null>(null);
  const [methodOpen, setMethodOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [recapMonth, setRecapMonth] = useState<string | null>(null);
  const [settingsBack, setSettingsBack] = useState<"app" | "profile">("app");
  const [communityRefresh, setCommunityRefresh] = useState(0);
  const [requestCount, setRequestCount] = useState(0);
  const [commentFocus, setCommentFocus] = useState<string | null>(null);
  const clearCommentFocus = useCallback(() => setCommentFocus(null), []);
  const [profileBack, setProfileBack] = useState<"app" | "friends" | "find" | "notifications">("app");
  const [findBack, setFindBack] = useState<"app" | "friends">("friends");
  const feedScroll = useRef(0);
  const seenUser = useRef<string | null | undefined>(undefined);
  const [entry, setEntry] = useState<"login" | "signup" | null>(null);
  const [entryUser, setEntryUser] = useState<string | null>(userId ?? null);
  if ((userId ?? null) !== entryUser) {
    setEntryUser(userId ?? null);
    setEntry(null);
  }
  const accountReady = !userId || loadedFor === userId;

  useEffect(() => {
    if (!ready) return;
    const next = userId ?? null;
    if (seenUser.current && seenUser.current !== next) {
      clearProfile();
      setProfile(null);
      setScreen({ name: "welcome" });
    }
    seenUser.current = next;
  }, [ready, userId]);

  useEffect(() => {
    if (!ready || !configured || !userId) return;
    let cancel = false;
    void (async () => {
      const { record, error } = await fetchAccount(userId);
      if (cancel) return;
      let next = record?.footprint ?? null;
      if (!next && !error) {
        const local = loadProfile();
        if (local) {
          await saveFootprint(userId, local);
          next = local;
        }
      } else if (error) {
        next = loadProfile();
      }
      if (cancel) return;
      if (next) {
        saveProfile(next);
        void syncCollectiveContributions(userId, next.baseline, next.checkIns);
      }
      setProfile(next);
      setScreen((current) => {
        if (current.name === "baseline" || current.name === "check-in" || current.name === "account") return current;
        return next ? { name: "app" } : { name: "baseline", editing: false };
      });
      setLoadedFor(userId);
    })();
    return () => {
      cancel = true;
    };
  }, [ready, configured, userId]);

  useEffect(() => {
    if (!userId || !profile) return;
    const raw = session?.user.user_metadata?.display_name;
    const displayName = typeof raw === "string" && !raw.includes("@") ? raw.trim() : "";
    void syncCommunityIdentity({ userId, displayName, avatar: profile.avatar ?? defaultAvatar() });
  }, [userId, profile?.avatar, session]);

  useEffect(() => {
    if (!profile || !accountReady || !userId) return;
    const recorded = withMonthRecord(profile);
    if (recorded !== profile) {
      setProfile(recorded);
      return;
    }
    saveProfile(profile);
    void saveFootprint(userId, profile);
  }, [profile, accountReady, userId]);

  const scenario = profile ? scenarioOf(profile) : null;
  const selected = profile?.selectedRecIds ?? [];

  function finishBaseline(baseline: Answers) {
    setProfile((current) => ({
      baseline,
      overrides: {},
      selectedRecIds: [],
      history: [],
      checkIns: [],
      baselineMonth: monthKey(),
      avatar: current?.avatar,
    }));
    setDestination("impact");
    setPanes(initialPanes);
    setScreen({ name: "app" });
  }

  function openView(nextDestination: Destination, pane: PaneIndex) {
    setDestination(nextDestination);
    setPanes((current) => ({ ...current, [nextDestination]: pane }));
    setScreen({ name: "app" });
  }

  function openExplore(section: ExploreFocus) {
    setExploreFocus(section);
    setExploreJump((current) => current + 1);
    openView("explore", 0);
  }

  function showSources() {
    setSourcesOpen(true);
    openView("impact", 0);
  }

  function openMethod(focus: string | null) {
    setMethodFocus(focus);
    setMethodOpen(true);
  }

  function editBaseline(baseline: Answers) {
    setProfile((current) => {
      if (!current) return current;
      const mixed = applyRecommendations(baseline, current.selectedRecIds);
      return {
        ...current,
        baseline,
        overrides: overridesFor(baseline, mixed),
      };
    });
    setDestination("impact");
    setPanes((current) => ({ ...current, impact: 0 }));
    setScreen({ name: "app" });
  }

  function toggleRec(id: RecId) {
    setProfile((current) => {
      if (!current) return current;
      const selectedRecIds = current.selectedRecIds.includes(id)
        ? current.selectedRecIds.filter((item) => item !== id)
        : [...current.selectedRecIds, id];
      const mixed = applyRecommendations(current.baseline, selectedRecIds);
      return {
        ...current,
        selectedRecIds,
        overrides: overridesFor(current.baseline, mixed),
      };
    });
  }

  function rememberFeed() {
    const pane = document.querySelector('.destination[aria-label="Community"] .view-pane');
    if (pane instanceof HTMLElement) feedScroll.current = pane.scrollTop;
  }

  function openMember(id: string, back: "app" | "friends" | "find" | "notifications" = "app") {
    if (!isProfileUserId(id)) return;
    rememberFeed();
    setProfileBack(back);
    setScreen({ name: "profile", userId: id });
  }

  function closeProfile() {
    if (profileBack === "friends") setScreen({ name: "friends" });
    else if (profileBack === "find") setScreen({ name: "find-friends" });
    else if (profileBack === "notifications") setScreen({ name: "notifications" });
    else setScreen({ name: "app" });
  }

  function refreshFriendAlert() {
    void unreadNotificationCount().then((result) => {
      if (!result.error) setRequestCount(result.count);
    });
  }

  useEffect(() => {
    if (!userId) return;
    let cancel = false;
    function load() {
      void unreadNotificationCount().then((result) => {
        if (!cancel && !result.error) setRequestCount(result.count);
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
  }, [userId]);

  function refineLifestyle(patch: Partial<Answers>) {
    setProfile((current) => {
      if (!current) return current;
      const baseline = { ...current.baseline, ...patch };
      const mixed = applyRecommendations(baseline, current.selectedRecIds);
      if (userId) void syncCollectiveContributions(userId, baseline, current.checkIns);
      return { ...current, baseline, overrides: overridesFor(baseline, mixed) };
    });
  }

  function refineHomeDetails(details: HomeDetails) {
    setProfile((current) => {
      if (!current) return current;
      const baseline = {
        ...current.baseline,
        homeDetails: details,
        showerMinutes: details.showerMinutes ?? current.baseline.showerMinutes,
      };
      const mixed = applyRecommendations(baseline, current.selectedRecIds);
      if (userId) void syncCollectiveContributions(userId, baseline, current.checkIns);
      return { ...current, baseline, overrides: overridesFor(baseline, mixed) };
    });
  }

  function saveCheckIn(snapshot: CheckInSnapshot) {
    setProfile((current) => {
      if (!current) return current;
      const next = recordCheckIn(current, snapshot);
      if (userId) void syncCollectiveContributions(userId, next.baseline, next.checkIns);
      return next;
    });
  }

  if (!ready) return <AuthStatus label="Loading…" />;
  if (recovery && session) return <ResetPassword onDone={clearRecovery} />;
  if (!session || !userId) {
    if (entry) return <AuthGate initialView={entry} onBack={() => setEntry(null)} />;
    return <Welcome onGetStarted={() => setEntry("signup")} onSignIn={() => setEntry("login")} />;
  }
  if (!accountReady) return <AuthStatus label="Loading your footprint…" />;

  return (
    <>
      {screen.name === "account" ? (
        <div hidden={methodOpen}>
          <Account
            userId={userId}
            email={session.user.email ?? ""}
            profile={profile}
            onProfileChange={setProfile}
            onBack={() => setScreen(settingsBack === "profile" ? { name: "profile", userId } : { name: "app" })}
            onLoggedOut={() => {
              setProfile(null);
              setScreen({ name: "welcome" });
            }}
            onMethod={() => openMethod(null)}
          />
        </div>
      ) : null}
      {screen.name === "baseline" ? (
        <Baseline
          initial={profile?.baseline}
          backLabel={screen.editing ? "My Footprint" : "Back"}
          doneLabel={screen.editing ? "Update my footprint" : "See your results"}
          onBack={screen.editing ? () => openView("impact", 0) : undefined}
          onDone={screen.editing ? editBaseline : finishBaseline}
        />
      ) : null}
      {screen.name === "app" && profile && scenario ? (
        <div className="app-frame" hidden={methodOpen || recapOpen}>
        <AppShell
          destination={destination}
          panes={panes}
          onDestination={setDestination}
          onPane={(nextDestination, pane) =>
            setPanes((current) => ({ ...current, [nextDestination]: pane }))
          }
          avatar={profile.avatar ?? defaultAvatar()}
          requestCount={requestCount}
          onNotifications={() => setScreen({ name: "notifications" })}
          onAccount={() => {
            rememberFeed();
            setProfileBack("app");
            setScreen({ name: "profile", userId });
          }}
          views={{
            together: [
              <Together
                key="together"
                selected={selected}
                onTry={toggleRec}
                avatar={profile.avatar ?? defaultAvatar()}
                refreshKey={communityRefresh}
                onBrowse={(category) => {
                  setBrowseCategory(category);
                  openExplore("browse");
                }}
                restoreScroll={feedScroll.current}
                onOpenProfile={openMember}
                onFindFriends={() => {
                  setFindBack("app");
                  setScreen({ name: "find-friends" });
                }}
                focusStoryId={commentFocus}
                onFocusStoryHandled={clearCommentFocus}
              />,
            ],
            explore: [
              <Explore
                key="explore"
                category={browseCategory}
                baseline={exploreLifestyle(profile.baseline, latestAnswers(profile.baseline, profile.checkIns))}
                selected={selected}
                focus={exploreFocus}
                focusNonce={exploreJump}
                active={destination === "explore"}
                onCategoryChange={setBrowseCategory}
                onToggle={toggleRec}
                onBack={() => openView("impact", 0)}
                onSources={showSources}
                onExplain={openMethod}
              />,
            ],
            impact: [
              <Compass
                key="footprint"
                baseline={profile.baseline}
                scenario={scenario}
                checkIns={profile.checkIns}
                baselineMonth={profile.baselineMonth}
                onEdit={() => setScreen({ name: "baseline", editing: true })}
                onCheckIn={() => setScreen({ name: "check-in" })}
                onOpenRecap={() => {
                  setRecapMonth(null);
                  setRecapOpen(true);
                }}
                sourcesOpen={sourcesOpen}
                onSourcesOpenChange={setSourcesOpen}
              />,
            ],
          }}
        />
        </div>
      ) : null}
      {methodOpen && profile && scenario ? (
        <Methodology
          baseline={profile.baseline}
          focusId={methodFocus}
          onClose={() => setMethodOpen(false)}
        />
      ) : null}
      {recapOpen && profile ? (
        <MonthRecap
          baseline={profile.baseline}
          baselineMonth={profile.baselineMonth}
          checkIns={profile.checkIns}
          userId={userId}
          authorName={publicAuthorName(visibleName(session.user.user_metadata?.display_name, session.user.user_metadata?.username))}
          avatar={profile.avatar ?? defaultAvatar()}
          onClose={() => setRecapOpen(false)}
          onExplore={() => {
            setRecapOpen(false);
            openExplore("browse");
          }}
          throughMonth={recapMonth}
          onPublished={() => {
            setCommunityRefresh((current) => current + 1);
            setDestination("together");
            setPanes((current) => ({ ...current, together: 0 }));
            setRecapOpen(false);
          }}
        />
      ) : null}
      {screen.name === "profile" && profile && !recapOpen ? (
        <MemberProfile
          viewerId={userId}
          profileId={screen.userId}
          displayName={typeof session.user.user_metadata?.display_name === "string" ? session.user.user_metadata.display_name : ""}
          avatar={profile.avatar ?? defaultAvatar()}
          joinedAt={session.user.created_at ?? null}
          onAvatarChange={async (next) => {
            const updated = { ...profile, avatar: next };
            const saveError = await saveFootprint(userId, updated);
            if (saveError) return saveError;
            saveProfile(updated);
            setProfile(updated);
            const raw = session.user.user_metadata?.display_name;
            const displayName = typeof raw === "string" && !raw.includes("@") ? raw.trim() : "";
            await syncCommunityIdentity({ userId, displayName, avatar: next });
            return null;
          }}
          onBack={closeProfile}
          onActivity={() => setScreen({ name: "activity" })}
          onFriends={() => setScreen({ name: "friends" })}
          onFriendshipChange={refreshFriendAlert}
          onSettings={() => {
            setSettingsBack("profile");
            setScreen({ name: "account" });
          }}
          onOpenProfile={(id) => openMember(id, profileBack)}
        />
      ) : null}
      {screen.name === "notifications" && userId ? (
        <Notifications
          onBack={() => setScreen({ name: "app" })}
          onOpenProfile={(id) => openMember(id, "notifications")}
          onOpenStory={(storyId) => {
            setCommentFocus(storyId);
            setDestination("together");
            setPanes((current) => ({ ...current, together: 0 }));
            setScreen({ name: "app" });
          }}
          onChanged={refreshFriendAlert}
        />
      ) : null}
      {screen.name === "friends" && userId ? (
        <Friends
          onBack={() => setScreen({ name: "profile", userId })}
          onFind={() => {
            setFindBack("friends");
            setScreen({ name: "find-friends" });
          }}
          onOpenProfile={(id) => openMember(id, "friends")}
          onChanged={refreshFriendAlert}
        />
      ) : null}
      {screen.name === "find-friends" ? (
        <FindFriends
          onBack={() => setScreen(findBack === "app" ? { name: "app" } : { name: "friends" })}
          onOpenProfile={(id) => openMember(id, "find")}
          onChanged={refreshFriendAlert}
        />
      ) : null}
      {screen.name === "activity" && profile && !recapOpen ? (
        <MyActivity
          userId={userId}
          avatar={profile.avatar ?? defaultAvatar()}
          checkIns={profile.checkIns}
          baselineMonth={profile.baselineMonth}
          onBack={() => setScreen({ name: "profile", userId })}
          onOpenRecap={(month) => {
            setRecapMonth(month);
            setRecapOpen(true);
          }}
          onOpenProfile={openMember}
        />
      ) : null}
      {screen.name === "check-in" && profile ? (
        <CheckIn
          baseline={profile.baseline}
          checkIns={profile.checkIns}
          onSave={saveCheckIn}
          onRefine={refineHomeDetails}
          onRefineLifestyle={refineLifestyle}
          onBack={() => openView("impact", 0)}
          onDone={() => openView("impact", 0)}
        />
      ) : null}
    </>
  );
}
