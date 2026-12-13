# Carbon Compass — project handoff

Last reviewed against the working tree on 11 December 2026. If this file and the code disagree, trust the code and update this file.

Do not commit, push, merge, or deploy unless the user asks. Do not change `calculate()`. Do not delete unused files unless the user asks. Do not execute SQL or change the live Supabase database unless the user asks. Do not put the Supabase service-role key in the frontend, in git, or in this file. `.env.local` is gitignored and holds the project URL and the public anon key. Do not print those values.

Do not finish a survey, save a habit update, toggle **Try this change** / **Try it too**, click **Save avatar** or **Save name**, or log out during a visual check. Those actions write `localStorage` key `carbon-compass-profile` or the account. Theme choices use `carbon-compass-appearance` and are separate from the profile. Do not switch the user’s saved theme unless they ask. Do not start a second Vite process if `http://localhost:5173/` is already running.

---

## 1. Project overview

**Purpose:** Help people who care about climate change, and who do not know where to start, see the scale of an ordinary lifestyle and choose a few changes they can picture doing.

**Audience:** Individuals estimating a typical year of food, travel, home, and clothing. This is not a full carbon audit, a utility-bill tool, a corporate inventory, or a competitive score.

**Design philosophy:** Warm, soft, and encouraging. Progress over perfection. Invite action without guilt, judgment, warning colors, competition, or leaderboards. Use Lucide icons in the interface. Emoji remains only in unused legacy components. Data should carry the story. Long methodology stays in Explore details and the sources page.

**Three different numbers. Do not mix them up:**

| Idea | What it is | Where it appears |
|---|---|---|
| Personal impact | The estimated annual footprint of the lifestyle the person has actually reported. It changes only when survey or habit answers change. | My Impact, the footprint graph, habit-save copy |
| Potential savings | What the original survey might drop **if** selected Explore actions were adopted. It is not completed progress and must not be labeled as carbon already saved. | Explore cards and **Your Potential Savings** |
| Collective impact | The sum of opted-in estimated savings, from each person’s original survey to their latest check-in. It is not a sum of private footprints, and it is not the sample stories. | Community, **Our impact together**. Hidden until `collective_impact.sql` is applied and at least 5 people have opted in. |

**Course context:** RISD CTC 3000. Phone-first React web app. Workspace path is the OneDrive folder `2026-2027/CTC 3000/Carbon Compass`.

**Signed-in path:**

- Logged out: illustrated **Grow Your Impact** welcome (`Welcome.tsx`). Subtitle **Small changes. Collective impact.**
- Signed in with no footprint: the 8-question survey starts immediately.
- Signed in with a footprint: the shell opens on **Community**. The internal destination id is still `"together"`. Do not rename that id, the `Together.tsx` file, database tables, or storage buckets just to match the label.
- The top-right avatar opens **Your profile**, not Settings. A bell beside it opens **Notifications**. **Account settings** is a button on that profile.

---

## 2. Stack and structure

Vite 6, React 19, TypeScript (`noUnusedLocals`, `noUnusedParameters`), no router. `lucide-react`, `@supabase/supabase-js`, Vitest, `vite-plugin-pwa`. Fonts: Fraunces Variable for large figures, Source Sans 3 Variable for UI. One stylesheet: `src/styles.css`.

```bash
npm run dev      # Prefer the existing http://localhost:5173/
npm test         # vitest run
npm run build    # tsc --noEmit && vite build
```

```text
src/
  App.tsx                 Screens, Community refresh, profile navigation, recap month
  components/
    AppShell.tsx          Bottom nav. Labels: Community, Explore, My Impact. Id "together" stays.
    PhoneShell.tsx
    RecapShareSheet.tsx   Share preview. Does not publish until confirmed.
    recapShareImage.ts    1080×1350 PNG. Spacing lives here, not only in CSS.
    FriendActions.tsx     Add friend, request, accept, decline, and remove
    CollectiveImpactCard.tsx  Our impact together: estimated savings and category share.
    MomentList.tsx        Shared posts on a profile and in My Activity
    PrivacySettings.tsx   Collective participation
    ShareStorySheet.tsx   Share a change
    StoryCommentsSheet.tsx
    AvatarPortrait.tsx    Illustrated portrait. Do not replace with a photo upload.
    DisplayPreferences.tsx
    RecommendationCard.tsx
    CategoryBreakdown.tsx
    Illustrations.tsx     Logo and sample scenes. Do not redesign the logo.
    ProfileMark.tsx       Unused
  screens/
    Together.tsx          Community page. Everyone and My friends filters.
    FindFriends.tsx       Search registered people by name or username
    Friends.tsx           My friends, requests, and sent requests. Not in the bottom nav.
    Explore.tsx
    Compass.tsx           My Impact
    MonthRecap.tsx
    MemberProfile.tsx     Own profile and another member’s profile
    MyActivity.tsx        Private. Not a bottom-nav destination.
    Account.tsx           Settings: edit profile, password, collective participation, themes, logout
    ChangePassword.tsx    Current password, new password, and confirmation
    Notifications.tsx     Incoming friend requests. Opened from the header bell.
    AvatarEditor.tsx
    CheckIn.tsx           Update My Habits
    Baseline.tsx
    Welcome.tsx
    AuthGate.tsx
  model/
    calculate.ts          Only lifestyle-kg source. Do not edit unless asked.
    recap.ts              Three-chapter story
    recapShare.ts         Share card. No monthly kg. No “if you try it” figure.
    collective.ts         All-time estimated savings from survey to latest check-in
    username.ts           Username rules and the name people see
    activityHistory.ts    Months actually saved. snapshotsThrough excludes later lifestyle.
    avatar.ts             12 characters and color ids
    checkin.ts
  state/
    profile.ts            localStorage carbon-compass-profile
    accountData.ts
    communityStories.ts   story-photos bucket
    communityProfiles.ts  Public cards, privacy, activity RPCs, username
    friendships.ts        Search, requests, and accepted friends
    signIn.ts             Username or email sign-in. No email lookup in the browser.
    collectiveImpact.ts   Opt-in sync and collective_savings RPC
    storyComments.ts
    profilePhoto.ts       Unused. profile-photos bucket only.
    appearance.ts
  data/
    together.ts           Sample stories. sampleHome is unused and must not be shown.
    recommendations.ts
    factors.ts
supabase/
  profiles.sql
  story_comments.sql
  story_comments.test.sql   Rolls back. Not a migration to apply.
  story_photos.sql
  profile_photos.sql
  community_profiles.sql
  recap_share_delete.sql
  collective_impact.sql     Not run yet, or rerun if an older draft was applied. User runs it once.
  friendships.sql           Not run yet. User runs it once after community_profiles.sql.
  username_auth.sql         Not run yet. User runs it once after friendships.sql.
  collective_participation.sql  Not run yet. Sets collective participation on for new accounts only.
  functions/username-login  Not deployed. Username sign-in. See the account section.
```

Legacy and not routed: `Plan.tsx`, `Mix.tsx`, `Experiment.tsx`, `CompassRose.tsx`, `MetricStrips.tsx`, `ImpactTrio.tsx`, `SavingsBanner.tsx`. Do not delete them unless asked.

---

## 3. Navigation

Three destinations. Each is one scrollable page. Inactive destinations stay mounted. Swipe, tabs, and dots in `AppShell` run only when a destination has more than one label. None do.

| Label | Internal id | Icon | Role |
|---|---|---|---|
| Community | `together` | Lucide `UsersRound` | Shared stories, sample collective card, comments |
| Explore | `explore` | Lucide `Compass` | Recommendations and potential reductions |
| My Impact | `impact` | Lucide `ChartColumn` | Latest estimated year, graph, habit updates, optional recap |

The user-facing name is **Community**, not Together. Keep phrases that are not the page name: **Our impact together**, **Small changes. Collective impact.**, and the methodology sentence in `calculate.ts` that starts with “Together:”.

---

## 4. Current implementation

Status: **done** is in the working tree and has been exercised. **partial** is in the tree with a known limit. **not built** is absent. Nothing below the pushed commit `141d135` is on the remote until the user asks for a commit and push.

### Accounts, survey, and calculation — done

- Welcome, login, sign-up, password reset, and the 8-question survey.
- `calculate(answers)` is the only lifestyle kilogram source. Carbon is the on-screen metric. Water and energy are still computed for sources. Never invent a kilogram.
- Blank numeric survey fields use typical U.S. defaults in `src/data/factors.ts`. `heatSource` defaults to gas. Shower minutes, insulation, and secondhand share are not survey questions.
- Display name and footprint JSON, including `avatar` and `checkIns`, sync through `accountData.ts` to `profiles`. The footprint row is owner-only.
- **Failed to fetch** on account creation was investigated earlier and was not fixed. Do not treat that string as a validation message.

### Explore — done

The library stays in the four categories. Opening a category shows two quantified **Suggested changes**, chosen from current habits, how realistic the change is, and the carbon it still saves. **Browse more** reveals the other calculated actions under **Smaller changes** and **Bigger changes**, then the concrete actions this model cannot price. Home labels that last group **Additional sustainable habits**. Food and Clothing show those cards without the heading. Those habits explain the benefit and do not change Your Potential Savings. **Show less** closes that list. **Try this change** stores a selection. It does not change `baseline`, `checkIns`, or the footprint graph. Potential savings stay on the original survey.

Numbered actions use only factors already in `calculate()`: food waste, the diet mix, driving miles, one typical U.S. domestic flight, showers, winter temperature, insulation, heating system, clothing purchases, and secondhand share. Two numbered additions use those same factors. **Shift toward a vegetarian plate** moves the animal share already entered onto plants. Dairy, eggs, and a separate vegan plate are not estimated, because the survey does not ask about them. **Switch to a heat pump** is numbered only when the survey says gas or electric resistance. Unknown heating stays an idea with no number, because the footprint model treats unknown heating as gas and that assumption is not used as a personal heat-pump saving.

Explore lists only actions the existing footprint model can price. A card without a percentage is not shown. Unquantified ideas, including organic or local food, compost, tire pressure, offsets, renewable plans, and generic “use less” advice, are not in the list.

Which cards appear follows the original survey, the same baseline as Your Potential Savings. A later monthly check-in does not hide a recommendation. My Impact still uses the latest lifestyle. A selected card leaves the browse list. Removing it from My Changes brings the card back when it still fits that lifestyle. The list does not invent a replacement. A smaller action stays hidden while a selected action already covers it: the deeper winter thermostat replaces the smaller one, repairing one item is covered by buying one fewer, and the unnumbered medium-haul flight idea stays behind **Take fewer flights**. Cards are hidden when the latest lifestyle makes them irrelevant, such as no car, no flights, or a diet that is already plant-based. Reducing home size is not a recommendation. Home size stays a survey input for heating. A hybrid and an electric car are numbered only for the driving share. Home actions use the saved household habits: showers shorten by 2 or 5 minutes, laundry can move from hot to warm or to cold, drying can drop to half or none, and laundry and the dishwasher can each drop one cycle a week. The winter thermostat can drop 1°F or 2°F. A larger version of the same change replaces the smaller one in Your Potential Savings, so those pairs are not added together. Insulation is a 15% heating cut, and a heat pump is numbered only for gas or electric resistance. Short-haul, long-haul, and rail use EPA passenger-mile factors with a stated distance, and bus actions keep the bus emissions. Skipping a short flight is not added on top of replacing that same flight with rail. Blank survey fields are not treated as a known lifestyle for these new ideas. Existing numbered actions still use the model's typical fallback when a field was left blank, and that fallback was not changed. No new survey questions and no database setup are required.

Everyday travel asks for one weekly distance, then the share of that distance by walking, public transportation, driving, and cycling. Until a mix is saved, every recorded mile stays on the gasoline-car line, so older profiles and snapshots do not change. A saved mix splits that same distance once. Walking and cycling add no fuel. Driving uses gasoline, a 50 mpg hybrid, or EPA's average electric car, and only for the driving share. Public transportation uses the existing bus or rail factor, or half of each when the user chooses a mix. Flights stay a separate row and are not part of the weekly distance. A later check-in can update the mix. Travel cards still follow the original survey, including when a later check-in records no driving or no flights. Selected food actions do not hide travel cards.

Household habits are optional. Onboarding still asks only home size and winter temperature. Shower length, wash temperature, drying method, and how often you do laundry or run the dishwasher are in the Home section of Update My Habits. They stay hidden on My Impact until that screen is open. Shower frequency always uses EPA's 0.67 showers a day. Until `homeDetails` is saved, laundry and the dishwasher are omitted. A blank frequency uses a typical (about 3 laundry loads and 4 dishwasher cycles a week, warm water, half tumble-dried). Saved choices map to documented loads or cycles, and an older numeric answer is kept when no frequency was saved. Never using a dishwasher is zero. Those lines are not taken out of space heating. The first time details are added, they are written onto the original survey and inherited by older snapshots that do not have them, so the chart does not call that an increase or a lifestyle improvement. A later check-in that changes an answered household habit is a real change. Food, travel, and clothing questions in that same screen reuse the saved week of miles, car factors, flight counts, and clothing counts. Composting, carpooling, repairing clothes, and a diesel, plug-in, or other car are stored and are not given a carbon number. Short-haul and long-haul counts replace the single round-trip total instead of adding to it. Choosing no car keeps the same weekly distance and drops only the driving share. The first time these answers are saved, they are written onto the original survey, so the chart does not call that refinement a reduction. A later change to an answered habit is a real change. Explore overlays the latest household details and these lifestyle answers on the original survey. It does not replace the survey's weekly miles with a later check-in. The US comparison on My Impact uses the same appliance scope on both sides once details exist. Food, travel, and clothing factors are unchanged.

An Explore card's badge is that action's modeled saving divided by the original survey emissions for its own category, such as “Save ~5% of your food footprint.” It is not a share of a typical U.S. year. The kilogram figure, the assumption, and the source link stay inside Details. A category at 0 kg has no percentage, and that action is not offered.

**Your Potential Savings** stays on the Explore page. It is `calculate(baseline)` compared with `potentialFootprint`, which applies only the selected **Try this change** actions through `applyRecommendations`. Overlapping actions share one answer, so a diet or travel cut is not added twice. The summary shows that combined saving and the same urban-tree equivalent used on Community. A category with a real reduction leads with the kilograms and its share of the original category; the colored bar is that share, not the emissions that would remain. A category with nothing selected has no bar. It is potential, not progress, and it does not rewrite `baseline`, `checkIns`, or My Impact.

### My Impact and habit updates — done

`Compass.tsx`. Latest lifestyle year, U.S. comparison, **Your Footprint Over Time**, **View recap**, **Update My Habits**, category breakdown, sources, **Edit My Footprint**.

`CheckIn.tsx` appends a dated snapshot only when an answer changed. Older snapshots stay. The graph reads `checkIns` plus `baseline`, not the unused `history` scenario series. New saves do not ask for the older reflection choices. Those older reflections can still appear in a recap.

### Individual Month in Review — done

`MonthRecap.tsx` and `recap.ts`. Optional three-chapter overlay. It never opens by itself. The review month is the latest check-in, or the survey month when there is no check-in. Chapters: journey, progress, keep growing. It does not invent a reduction. An increase is described as information.

**My Activity → Recaps** reopens a saved month with `throughMonth`. `snapshotsThrough` keeps snapshots from that month and earlier, so a later lifestyle does not rewrite the old recap. Months with no saved check-in or baseline are not invented. The comparison still calls `calculate()` on the stored answers. If factors change later, a revisited month can shift slightly. There is no frozen recap JSON table.

### Shareable Month in Review — done in the working tree, not committed

Last chapter button is **Share** with the Lucide `Share2` icon. Invite line: “Every small change matters. Inspire others by sharing your progress.” The preview title is still **Share my impact**. Nothing publishes until the person confirms.

The card shows Carbon Compass, the avatar, the month, **My Month in Review**, and **Small changes. Collective impact.** The largest element is the count of changes marked trying or habit, otherwise the category whose estimated annual carbon fell the most, otherwise “Showing up counts.” It does not print annual kilograms as monthly savings, and it does not print Explore’s “if you try it” potential. Survey answers and email stay off the card. `publicAuthorName` rejects blank names and any string containing `@`.

**Share to Community** confirms, then `publishCommunityStory`: a `sample_stories` anchor, a `community_stories` row, and a PNG in `story-photos` when a photo exists. Success is shown only after the inserted row can be read back. The app then opens Community and reloads `community_stories`, newest first. The stored PNG keeps the theme and figures from that moment. Later theme or habit edits do not redraw it. The vertical spacing of the “0” pill was adjusted in `recapShareImage.ts` after the December 2026 image was published, so that existing post keeps the older spacing until it is shared again.

**Share externally** uses the Web Share API with a PNG file only. If the browser cannot share files, the person is told to save the image. There is no text-only fallback. **Save image** downloads the PNG.

A published recap was confirmed in the signed-in session: a December 2026 `community_stories` row whose image loads from a signed `story-photos` URL, and it is the first real post in Community.

### Community posts, images, and comments — done, with sample stories beside them

`Together.tsx`. Heading **Community**. Lede **Small changes, shared journeys.**

1. **Our impact together** shows the collective estimated savings in kg CO₂e / year, without a second title, and **Where we're making a difference**: the percentage of those positive savings in Food, Travel, Home, and Clothing. A category with no savings shows 0%. The figure celebrates estimated reductions where emissions have fallen. It is not the net change in the community’s overall footprint. It is all-time, not a month. It is not the old sample total. `sampleHome` in `src/data/together.ts` is unused demonstration data and must not be rendered. Sample stories lower on the page stay labeled Sample.
2. **What others are trying.** A compact control above the stories switches **Everyone** and **My friends**. Everyone is the existing feed: real `community_stories` newest first, then local sample posts labeled **Sample**. My friends shows posts from accepted friends and the signed-in person, including shared recaps. Pending requests are not friendships. Sample people are not included. If there are no friends yet, the feed says “Find friends to share your sustainability journey with.” and offers **Find friends**. The filter does not hide posts from Everyone, and it does not change **Our impact together**.
3. **Share a change** creates the same kind of `community_stories` row. Title max 80, caption max 280, category required, optional photo.

Hearts on sample cards are local React state and do not persist. **Try it too** only toggles a recommendation. Real posts use the author’s illustrated avatar when it is available from `community_profile_cards`, otherwise a letter. The signed-in person’s own cards use their live avatar. Sample cards keep illustrated portraits and are not profiles.

Photos live in the private `story-photos` bucket at `{userId}/{storyId}.jpg|png|webp`. The client signs them for one hour. A failed signature does not hide the post. `profile-photos` is a different bucket and is not used for community images.

Comments use `StoryCommentsSheet`. Demo notes are labeled Demo and have no user id. A real comment stores `author_id`. Deleting a post deletes its `sample_stories` anchor, which cascades comments, then removes the photo. If other people’s comments block that delete, the error points at `supabase/recap_share_delete.sql`. That file is in the repo. It is not confirmed that it has been run.

Local sample image files are in `public/sample-stories/`. Do not insert those sample ids into `community_stories`.

### Public profiles, My Activity, and privacy — done in the working tree; SQL was run; a second account was not tested

The corner avatar opens `MemberProfile` for the signed-in person: illustrated avatar, the name people see, **@username** when one is set, optional bio (150 characters), **Growing since [month year]** from `auth.users.created_at`, **Edit profile**, **My Activity**, **Account settings**, and **Shared moments**. Edit profile and Settings → **Edit profile** can set an optional display name and a username. The avatar editor is unchanged. There is no profile-photo upload.

A blank display name shows the username. Display names do not have to be unique. New posts and comments use that visible name. Older posts and comments keep the name stored when they were written. Friendships, posts, comments, and footprints stay attached to the user id, so renaming does not move them.

Another signed-in person opens a profile from a real post or comment avatar and name. The lookup uses the user id, never the display name or username. `isProfileUserId` rejects sample ids such as `alex-monday`. Sample portraits and demo comment names are not buttons. Clicking a real avatar or name does not open the comment thread. Back returns to Community at the scroll position saved when the profile was opened.

A community profile shows the avatar, the display name or username, and **@username** underneath. Bio, join month, and shared moments appear only when that person turned them on. Email, survey answers, footprint history, unshared recaps, and the activity list are not on that page.

**My Activity** is private and is not in the bottom nav. Posts are that person’s `community_stories`, newest first, with the existing delete confirmation and comment sheet. Comments come from `my_activity_comments()`, newest first, with the date and a short post preview. A missing post says it is no longer available. Recaps lists saved months only, newest first, and reuses Month in Review.

Bio, join date, and shared moments stay private unless they were already turned on. Edit profile does not include those switches, and saving a profile does not change them. There is no separate Privacy page. Hiding shared moments does not unpublish a Community post. The signed-in person still sees their own moments. Posts are deleted from My Activity.

New accounts take part in collective impact. The signup screen says so. Existing true or false choices stay as recorded. Settings has one switch, **Contribute to collective impact**, for opting out or back in. Saved check-ins are sent when participation is on, including when the app loads a footprint and when a check-in is saved. Publishing a recap is not required. The five-person threshold and the positive-savings card stay the same. Run `supabase/collective_participation.sql` once after `collective_impact.sql`. It changes the default for future rows only.

After `community_profiles.sql` succeeded, a signed-in call to `community_profile_cards` returned the current user. At that time the only real author in `community_stories` and `story_comments` was that same user. Sample stories had `author_id` null. The comments tab and another account opening this profile were not rechecked after that SQL success.

### Our impact together — savings only

`CollectiveImpactCard` on Community shows two things, and nothing else:

- **Our impact together**, with a large savings figure and the line “kg CO₂e/year saved together.” Below that, a small forest illustration and a tree comparison. The count is the collective kilograms divided by the existing EPA factor, 60 kg CO₂ per urban tree per year, then rounded. The line says that is equivalent to the carbon absorbed by that many young trees grown for 10 years. It is a comparison, not trees planted and not carbon removed. There is no separate “Our collective estimated savings” title.
- **Where we're making a difference**, categories ranked from the greatest positive savings to the least. Each row has a rank, the existing category icon and color, a bar, and that category’s percentage. A category with no savings shows 0%.

The tree factor, source, and limits are in **Where the numbers come from**, under **Tree equivalencies**. Below five opted-in check-ins, or when the aggregate is not available, the card shows an on-screen sample: 1,280 kg CO₂e/year, about 21 trees, Food 45%, Travel 25%, Home 18%, Clothing 12%, with a **Sample data** label. Those numbers are not written to Supabase and are not mixed into a real total. When `collective_savings()` returns a valid aggregate, the label disappears and both the kilograms and the tree count use only that result.

Each opted-in person still has one signed record: the change in estimated annual footprint from the original survey to the latest check-in, counted once. A positive number is a reduction and a negative number is an increase. Earlier months are not added on top, and the annual figure is not divided by 12. The card adds up only the positive category totals. It celebrates estimated reductions in categories where emissions have fallen, and it does not represent the net change in the community’s overall footprint. Explore selections, sample stories, and `sampleHome` are not included. Below 5 opted-in check-ins, `collective_savings()` returns no kilograms.

There is no collective Month in Review, no month selector, and no share button on this card. Individual Month in Review is unchanged.

**Contribute to collective impact** still defaults to off. Turning it on sends that person’s four signed category changes, not their answers. Turning it off deletes the row. Run `supabase/collective_impact.sql` once. If an earlier draft was already applied, run this version again: it replaces the table, including a draft that allowed only zero or positive kilograms. Until it succeeds, the card has no figure.

### Accounts, usernames, and sign-in

New accounts choose a username, email, password, and password confirmation. The username is required, unique without regard to case, 3–20 letters, numbers, or underscores, and has no spaces. The app does not invent one from the email address. Email confirmation is unchanged.

Sign-in accepts a username and password or an email and password. Password recovery still uses email from the sign-in screen. Username sign-in calls the `username-login` Edge Function. That function looks up the account with the service role, checks the password with Supabase Auth, and returns only the session tokens. The browser never receives the email that belongs to a username. A wrong username or password shows “Those details don't match an account.” Attempts are counted for 15 minutes. The service-role key stays in the function environment.

Settings → **Change password** asks for the current password, a new password of at least 6 characters, and confirmation. Supabase Auth checks the current password before saving the new one. A successful change says “Your password has been updated successfully.” No extra SQL is required.

Existing accounts stay as they are. They can still sign in with email. A display name they already set remains. If they have no username, they can choose one in Settings → **Edit profile** or on their profile. They are not required to set one before using the app.

Run `supabase/username_auth.sql` once after `friendships.sql`. It reuses `community_profiles.username`, replaces the username check so a name may start with a number, adds `username_available`, records hashed login attempts, and updates new-account and new-comment name lookup. It does not delete or recreate auth users. Then deploy `supabase/functions/username-login`. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` as function secrets. Do not put the service-role key in the app or in `.env.local`.

### Friends — built in the working tree; SQL has not been run

A username is unique and lowercase. New accounts must choose one. Existing accounts can add one later. The app does not invent a username from an email address. Find friends, requests, profiles, posts, comments, and shared recaps use the user id for relationships and ownership.

**Find friends** searches registered people by display name or username and opens their profile. The signed-in person and sample stories are excluded. Search results show the avatar, the name people see, and @username.

Friendships are mutual. **Add friend** creates a pending request. **Request sent** can be canceled. The recipient can **Accept** or **Decline**. **Friends** can be removed after confirmation. One row exists per pair. Becoming friends does not reveal footprints, private activity, or unshared recaps, and it does not make a post friends-only.

**Friends** is on the profile, not in the bottom nav. It lists My friends, incoming requests, and sent requests, and it links to Find friends. A bell beside the profile avatar opens **Notifications**. The red badge counts unread notifications and hides at zero. There are no push notifications.

Notifications are stored in `notifications`, one row per recipient. Run `supabase/notifications.sql` once after friendships, story comments, and story photos. The table records connection requests, acceptances, comments, and replies, plus `read_at`. It does not store likes. A like or unlike does not create a row, and any like row is left out of the panel, the archive, and the badge. A person can read and mark only their own rows. Reading a notification keeps it. **New** is unread. **Earlier** is read from the last 30 days. **View notification archive** lists older read notifications. Comments and replies are written by a trigger on `story_comments`. Connection events are written by a trigger on `friendships`. Accept or decline still uses the friendship functions.

Run `supabase/friendships.sql` once after `community_profiles.sql`. It also replaces `community_profile_cards` so cards include the username. Do not re-run `community_profiles.sql` afterward. Then run `username_auth.sql` once, even if this friendships file was already applied, so the username rule and sign-in functions match the app.

### Avatars — done on this branch

12 portraits, in order: long-glasses, bob, curls, waves, ponytail, bun, curly-glasses, side-part, short-curls, buzz, hoodie, cap. Braids map to ponytail. The old sweater id maps to buzz. One saved `footprint.avatar`: `character` plus optional `hairColor`, `background`, and `clothing`. Colors apply only when `character` is a string. Hair, clothing, and background masks stay per portrait. Do not replace original clothing shapes with one shared shirt. Do not recolor eyebrows, eyes, skin, glasses, or earrings. The buzz beard follows hair color. The cap’s hat stays beige. Bun’s white collar and the cap’s white shirt stay their original color. The circle crops from the top with CSS scale (`portraitScale`). Do not repaint the PNGs to fill the gap. Do not check out cutouts from `main` or from the old checkpoint. Those files are the wrong size.

The public copy of the avatar is `community_profiles.avatar`, so other signed-in people can see it without reading `profiles.footprint`. Saving an avatar or display name updates that public row. A missing `community_profiles` table must not block a footprint save.

### Themes — done on this branch

Stored in `carbon-compass-appearance`. `data-theme` is the resolved theme. Settings legend is **Themes**. System default is not listed unless the saved choice is already `system`. Stored `dark` still resolves to `dim`.

| Settings label | Stored id | Page | Header | Cards | Accent / selected |
|---|---|---|---|---|---|
| Default | `light` | `#FAF7F0` | `#71C39E` on `.hero` | `#FCFAF5` | forest `#173E38` |
| Dark | `dim` | See the note below | | | |
| Spring | `spring` | `#F5E0E7` | `#FFF7F8`, dark text | `#FBF6F7` | buttons `#A85A78`, selected `#A15572`, white on those buttons |
| Summer | `summer` | `#D9EAE5` | `#2E7975`, white text | `#FFF3D4`, including the bottom nav | selected tab `#98D4D0` |
| Fall | `fall` | `#F7E8D5` | `#A45D3C`, white text | `#E5AC82` | `#D5D2AC` |
| Winter | `winter` | `#EDF2F5` | `#526D8A`, white text | `#B9D3DF` | `#DCD5EB` |

Default keeps warm ivory pages and soft ivory cards. `--cream: #ffffff` is for white text and logo fills, not for large surfaces. Do not paint those cards pure white.

**Dark is inconsistent and should not be “cleaned up” unless the user asks.** The Settings swatch and account screens use page `#29382F`, cards `#394B40`, and text `#F5EDDD`. The app-wide `[data-theme="dim"]` tokens are still the earlier warm-dark palette: page `#1C1814`, cards `#2C2721`, text `#F6F1E7`, hero `#146B4E`. Seasonal themes do not use that block.

Spring body text is `#392B32`, secondary `#59434E`. Selected secondary surfaces use pale sage `#E1EBD8`. Non-category Spring charts use `#608965`. Category colors are not replaced by seasonal themes. Summer selected recommendation cards use the normal shadow, not the dark-green inset used by other themes. Summer potential-savings cards are cream on the mint page.

Category colors stay: Food `#3F8F6B`, Travel `#9575B8`, Home `#A77B58`, Clothing `#C76D70`.

---

## 5. Supabase

The coding agent has not executed SQL. The user has run the earlier files. Do not re-run those. `collective_impact.sql` is new and still needs one run.

| File | Live status | What it is |
|---|---|---|
| `profiles.sql` | In use. Accounts and footprints save. | `profiles`: `id`, `display_name`, `footprint jsonb`, `updated_at`. Owner-only select, insert, and update. Trigger `handle_new_user` creates a row. |
| `story_comments.sql` | In use. Comments load. | `sample_stories`, `story_comments`. Authenticated users can read comments. Insert and update are the author. Hiding a comment sets `deleted_at`. |
| `story_photos.sql` | User completed this setup. A recap then saved and loaded. | `community_stories` and private bucket `story-photos`. |
| `profile_photos.sql` | The dashboard had this bucket before story photos existed. | Nullable `profiles.avatar_path` and private bucket `profile-photos`. Owner-only. The illustrated avatar does not use it. `profilePhoto.ts` is unused. |
| `community_profiles.sql` | User ran it and got “Success. No rows returned.” The profile-card function then returned the signed-in row. | Table `community_profiles` and three functions. |
| `recap_share_delete.sql` | Written. Not confirmed as run. | Extra delete policy so a post owner can remove other people’s comments on their own non-sample story. Needed only when that delete fails. |
| `collective_impact.sql` | Written. Not run, or needs a rerun if the monthly-count draft was applied. | Opt-in flag, one savings row per person, and `collective_savings()`. See the section above. |
| `friendships.sql` | Written. Not run. | `username`, `friendships`, search, and request functions. See the Friends section. Run it once. Re-running drops and recreates `community_profile_cards` inside the same transaction; it does not delete profiles or posts. |
| `username_auth.sql` | Written. Not run. | Reuses `community_profiles.username`. Availability check, hashed login attempts, new-account username, and new-comment names. Does not delete accounts. Run once after `friendships.sql`. |
| `collective_participation.sql` | Written. Not run. | Sets `contribute_collective` default to true and gives new accounts that value. Does not change existing true or false choices. Run once after `collective_impact.sql`. |

**Do not re-run `story_comments.sql` after `story_photos.sql`, `community_profiles.sql`, or `recap_share_delete.sql`.** The older script treats later write policies, including policies on `sample_stories` and extra comment delete policies, as unsafe and rolls its own transaction back. Stored data should remain, but the re-run fails. `community_profiles.sql` also replaces `handle_new_user`. Re-running the older profiles script would put back the trigger that does not create a community profile.

`story_comments.test.sql` rolls back. It is not a migration.

### `community_profiles`

Columns: `id`, `display_name`, `avatar jsonb`, `bio` (max 150, default empty), `show_bio`, `show_joined`, `show_moments` (all default false), `updated_at`. After `collective_impact.sql`, also `contribute_collective`. After `collective_participation.sql`, the default for new rows is true. Existing stored values stay. After `friendships.sql` or `username_auth.sql`, also `username`: null, or 3–20 lowercase letters, numbers, and underscores, unique without regard to case. RLS is enabled. Authenticated users can select, insert, and update only their own row. There is no delete policy. The footprint stays on `profiles` and is not copied here. Other people read a profile through `community_profile_cards` or `search_members`, not through this table. Neither function returns an email address.

Functions, granted to `authenticated` only:

- `community_profile_cards(ids uuid[])` returns at most 40 ids. Bio and `joined_at` are masked unless that person opted in. It does not return email or footprint.
- `profile_moments(target uuid)` returns that person’s `community_stories` only for the owner, or for anyone when `show_moments` is true. The Community feed still reads `community_stories` directly, so hiding moments does not unpublish a post.
- `my_activity_comments()` returns only `auth.uid()`’s non-deleted comments, newest first, with a story title and a short caption. It does not return another person’s activity list.

Published comments remain readable on their public thread. That is existing `story_comments` select policy. The activity list is the owner-only function.

### Buckets

| Bucket | Purpose |
|---|---|
| `story-photos` | Community post and recap images. Private. 5 MB. jpeg, png, webp. Path `{userId}/{storyId}.ext`. Any signed-in user can read the bucket through a signed URL. Insert, update, and delete require the first folder to be `auth.uid()`. |
| `profile-photos` | Unused legacy profile-photo upload. Private and owner-only. Do not point community images at it. |

### Known database limits

- Assessment history is the `checkIns` array inside `profiles.footprint`. There is no assessments table and no unique month constraint.
- Other people cannot read `profiles`, so they cannot see a footprint, survey, email, or unshared recap through that table.
- A published comment can still be listed by querying `story_comments`, because thread reads are public to signed-in users. The app does not offer another person’s comment history.
- Signed image URLs expire after one hour. The feed signs them again on load.
- Avatar JSON in `community_profiles` is the public portrait. The private copy remains inside the footprint.
- One real member was present when profiles were checked. Sample stories are not members.
- `collective_checkins` stores one opted-in person’s estimated category savings. They can read only their own row. `collective_savings()` returns the sum only after 5 people, and it does not return names or footprints. It has not been created in the live database yet.

---

## 6. Design and data rules

- Say **Community**, not Together, for the page and navigation.
- Keep the current palettes, type, rounded cards, and Lucide icons.
- Do not add leaderboards, streaks that shame people, or guilt-based copy.
- Do not present potential savings as completed progress.
- Do not present an annual footprint change as monthly carbon saved.
- Keep historical check-ins. Reopening an old month must not use a later lifestyle.
- Do not invent a month, a day on an older month-only snapshot, or a statistic the data does not support.
- Bio, join date, and shared moments stay at their saved values. Edit profile does not change them. New accounts participate in collective impact unless they opt out in Settings. Do not overwrite an existing opt-out. Enforce those choices in the database. Hiding a post from a profile does not delete it from Community. Opting out of collective impact removes that person’s check-ins from past and future totals. Collective results stay aggregated.
- Do not log the user’s email or survey answers on a share card or another person’s profile.
- Friends are mutual. A request is not a friendship until the recipient accepts. There are no followers, friend counts, messages, or friends-only posts. `friendships.sql` and `username_auth.sql` have not been run, and the username-login function has not been deployed. Do not derive a username from an email address. Do not return an email from a username lookup.

---

## 7. Roadmap

| # | Feature | Status |
|---|---|---|
| 1 | Shareable Month in Review | Done in the working tree. Publish and reload were confirmed. The newer card spacing is in code and is not in the already published December image. Not committed or pushed. |
| 2 | Public profiles, My Activity, and privacy | Done in the working tree. `community_profiles.sql` was run. Profile-card read was confirmed for the signed-in user. A second account, the comments tab after that SQL, and `recap_share_delete.sql` were not confirmed. Not committed or pushed. |
| 3 | Collective impact summary | Our impact together shows positive estimated savings in kg CO₂e / year and each category’s share of those savings. Signed changes stay stored. No collective recap. `collective_impact.sql` still needs to be run once if the signed table is not in place. Not committed or pushed. |
| 4 | Friends | Built in the working tree. Usernames, Find friends, mutual requests, the profile Friends page, the Everyone / My friends feed filter, and a header notification bell. Registration now requires a username, and sign-in accepts a username or an email. `friendships.sql` and `username_auth.sql` still need to be applied if they have not been. Not committed or pushed. |
| 5 | Personal milestones | Not built. Do not start this yet. |
| 6 | Optional reminders | Not built. Do not start this yet. |

Community conversation prompts were skipped and are not part of the product. The old Connections item is this Friends work.

### Known bugs and partial work

- Account creation can still surface **Failed to fetch**. Not fixed.
- Dark theme: Settings swatch and account screens use `#29382F` / `#394B40`. The rest of `data-theme="dim"` still uses `#1C1814` / `#2C2721` and hero `#146B4E`.
- Explore potential is still relative to the original survey, while My Impact uses the latest lifestyle year.
- `history.scenarioKg` is still written and is not the footprint graph.
- Sample hearts do not persist.
- The PWA manifest color `#53AB8B` is not the in-app header `#71C39E`.
- White header text on the Default header `#71C39E` is below the usual contrast guideline. It was kept on purpose.
- The share preview heading still says **Share my impact**. The chapter button says **Share**.
- Our impact together stays empty until `supabase/collective_impact.sql` has been run and at least 5 people have opted in with a check-in. Do not fill that gap with `sampleHome`.

---

## 8. Git and deployment

- Current branch: `avatar-color-experiment`, tracking `origin/avatar-color-experiment`.
- Last pushed commit: `141d135`, “Add seasonal themes and refine avatars.”
- `main` and `origin/main` are `972d7af`, “Update habit tracking, recap and Explore calculations.” Do not merge into `main` unless the user asks.
- Checkpoint branch `cursor/illustrated-avatar-picker` stays at `bfbc446`. Do not move it.
- Remote: `https://github.com/stsang0704/carbon-compass`.
- Everything after `141d135` is uncommitted. That includes Community renaming, recap sharing, profile, My Activity, privacy, the recap-card spacing change, and this file. It has not been pushed.
- There is no `vercel.json`, no GitHub Actions workflow, and no deployment of this working tree. Do not deploy unless the user asks.
- Do not commit, push, merge, or deploy without an explicit request.

Uncommitted paths include the Community, profile, and recap-share work, plus the collective savings card: `CollectiveImpactCard.tsx`, `src/model/collective.ts`, `src/state/collectiveImpact.ts`, and `supabase/collective_impact.sql`. `git status` is the full list. Nothing after `141d135` is pushed.

---

## 9. What the next agent should do

Wait for the user’s next request. Do not start personal milestones, reminders, or a commit on your own. Do not run `collective_impact.sql` or `friendships.sql`; the user runs each once in the Supabase SQL editor.

If they continue Community work, the open checks are: open this profile from a second account and confirm bio, join date, and moments follow the privacy switches; reopen My Activity → Comments after the SQL; run `recap_share_delete.sql` only if deleting a post with someone else’s comment fails. Sample cards must remain samples.

If they continue the share card, remember the published December image will not change until that recap is shared again. The painter in `recapShareImage.ts` is the exported layout.
