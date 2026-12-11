# Carbon Compass — project handoff

Last reviewed against the working tree on 9 December 2026. `origin/main` and local `main` are both commit `972d7af` (“Update habit tracking, recap and Explore calculations”) on `https://github.com/stsang0704/carbon-compass`. That commit includes habit tracking, Update My Habits, and Your Month in Review. Still uncommitted on top of it: the My Impact graph wording (“estimated carbon footprint”), Display preferences (Light, Warm Dim, System default), the approved illustrated-avatar editor, and this file. If this file and the code disagree, trust the code and update this file.

This document describes what is actually implemented. Planned work, leftover files, and unconfirmed Supabase setup are labeled as such.

Do not commit, push, or deploy unless the user asks. Do not change `calculate()` unless the user asks. Do not delete unused files unless the user asks. Do not execute SQL or change the live Supabase database unless the user asks. Do not put the Supabase service-role key in the frontend, in git, or in this file. `.env.local` is gitignored and holds the project URL and the public publishable key. Do not print those values. Do not finish a survey, save a habit update, toggle **Try this change** / **Try it too**, or log out during a visual check. Those actions write or clear `localStorage` key `carbon-compass-profile`. Logging out clears that device cache only after a successful footprint save.

---

## 1. Project overview

**Purpose:** Help people who care about climate change, and who do not know where to start, see the scale of an ordinary lifestyle and choose a few changes they can actually picture doing.

**Audience:** Individuals estimating a typical year of food, travel, home, and clothing. This is not a full carbon audit, a utility-bill tool, a corporate inventory, or a competitive score.

**Design philosophy:** Approachable and encouraging. Progress over perfection. Language should invite action without guilt, judgment, warning colors, or competition. The visual system is warm and soft: warm ivory pages, mint headers, white rounded cards, illustrated scenes, and Lucide category icons. Data should carry the story. Long methodology stays in Explore details and the sources page.

**Core experience:** Understand an estimated annual footprint, try achievable lifestyle changes, and reflect on how that estimated year moves over time. Collective impact is the Together page: shared stories plus a clearly labeled sample total. A person’s own footprint changes only when their reported lifestyle answers change.

**Course context:** RISD CTC 3000. Phone-first React web app. Workspace path is the OneDrive folder `2026-2027/CTC 3000/Carbon Compass`.

**Signed-in path:**

- Logged out: illustrated **Grow Your Impact** welcome (`Welcome.tsx`). **Get Started** opens account creation. **Sign In** opens login. Back from either returns to that welcome.
- Signed in with no footprint: the 8-question survey starts immediately. Question 1 has no back button.
- Signed in with a footprint: the shell opens on **Together**.
- Log out saves the footprint, signs out locally, clears the device cache, and returns to the welcome.

---

## 2. Current implementation

Status words used below: **implemented** means it is in the running app; **partial** means the client exists but live Supabase setup or a product limit remains; **not built** means it is absent.

### Welcome, accounts, and the first assessment — implemented, with partial story storage

- `Welcome.tsx` is the logged-out screen. Headline **Grow Your Impact.** Subtitle **Small changes. Collective impact.** The landscape is an inline SVG: hills, sun, a small house, bushes, and a bicycle. There are no corner leaves, people, food, bottles, or clothing drawings.
- The logo is `BrandLockup` / `LogoLeaf` in `src/components/Illustrations.tsx`. Two solid overlapping leaves. Do not redesign it. `public/favicon.svg` is a separate compass mark.
- `AuthGate.tsx` is login, sign-up, forgot password, and check-email. Sign up asks for display name, email, and a password of at least 6 characters. A recovery link opens `ResetPassword`. **Create account** currently shows the raw browser error **Failed to fetch**. See Known issues. Do not treat that string as a validation message.
- Auth uses `@supabase/supabase-js` (`persistSession`, `autoRefreshToken`, `detectSessionInUrl`). The shell is not mounted until a session exists.
- `Account.tsx` opens from the round button at the top right. It shows a **Choose avatar** row with the current portrait, name and email, display-name edit, **Preferences / Display**, **Where the numbers come from**, and **Log out**.
- **Display** (**implemented in the working tree, not committed**): under **Preferences** on Settings. Choices are **Light**, **Warm Dim**, and **System default**. Light and Warm Dim each show a small fixed preview of that theme. System default has no preview; its hint is “Follows this device's light or dark appearance.” Choosing one applies immediately. There is no Save button for appearance. The choice is `localStorage` key `carbon-compass-appearance` (`light`, `dim`, or `system`). It is separate from `carbon-compass-profile`, so logout does not clear it. A missing or unknown value stays Light. System default follows `prefers-color-scheme`: dark resolves to Warm Dim, light resolves to Light. `index.html` sets `data-appearance` and `data-theme` before paint. `src/state/appearance.ts` applies the same choice again and listens for system changes. The resolved theme is `data-theme="light"` or `data-theme="dim"` on the document element. Warm Dim keeps the mint and forest identity on warm dark surfaces: page `#1c1814`, cards `#2c2721`, text `#f6f1e7`, secondary text `#d8cec1`, header and primary buttons `#146b4e`. Body text in Warm Dim is intended to meet WCAG AA. The Light theme colors stay as they are, including white header text on `#71c39e`. In Warm Dim, `meta[name=theme-color]` is `#146b4e`. In Light it returns to the manifest color `#53AB8B`. The manifest itself is unchanged.
- Illustrated avatar selection (**experiment on `avatar-color-experiment`, not merged**): Settings offers **Choose avatar**. The screen is a three-column grid of 12 portraits (the braids portrait is removed; the cream-sweater portrait is now a buzz cut with a beard). A hair, clothing, or background choice applies to the preview and every thumbnail at once and stays applied while switching portraits. Hair uses a per-portrait mask so the style, shading, eyebrows, glasses, and earrings stay put; the buzz-cut beard follows the hair color. Clothing uses a garment mask so shading, collars, skin, and the cap stay put. Original restores that color. Hair colors are soft black, espresso, chestnut, auburn, golden blonde, and silver. Palettes are unchanged. Portraits use the framed cutout on the original circle color until a background is chosen. The circle crops that artwork from the top so the existing clothing meets the bottom edge; the illustration files are not repainted. Older hair-only records stay on their original portrait colors. A saved `sweater` id opens the buzz-cut portrait. It is stored as one `footprint.avatar` with `character` plus optional `hairColor`, `background`, and `clothing`. No new SQL.
- Log out calls `supabase.auth.signOut({ scope: "local" })`. It does not delete the auth user. If the footprint save fails, the person stays signed in. After success, `clearProfile()` removes `carbon-compass-profile`.
- Switching user ids clears the device cache before the next account loads.
- Env names only: `VITE_SUPABASE_URL` (project origin, no `/rest/v1/`) and `VITE_SUPABASE_ANON_KEY`. `.env.example` lists them. No extra env var is required for avatars or stories.

`Baseline.tsx` is the 8-question survey. `editing: false` is onboarding. Done **replaces** the whole profile, including later habit updates, and opens My Impact. `editing: true` is **Edit My Footprint**. Back returns to My Impact. Done replaces `baseline`, recomputes overrides from the still-selected actions, and **keeps** habit snapshots, `history`, and `selectedRecIds`. There is no Start over control.

Survey questions, in order:

1. Diet mix (plants / chicken-pork / fish / beef-lamb) — must sum to 100%
2. Food waste (rarely / sometimes / often)
3. Miles driven per week (optional number)
4. Round-trip flights per year (optional number)
5. Home size: Apartment, Small house, Larger house, or Other + custom text
6. Winter temperature (C or F)
7. New clothing items per season
8. Online orders per month

Not asked, but still on `Answers` because the model and some recommendations need them:

- `heatSource` — defaults to `"gas"`; `"unknown"` also maps to gas
- `showerMinutes` — null uses the EPA-typical 8 minutes
- `insulationFactor` — 1 until an insulation recommendation is applied to the **scenario**, not to a habit snapshot
- `secondhandShare` — 0 until a secondhand recommendation is applied to the scenario

Blank numeric fields use typical U.S. defaults from `assumptions` in `src/data/factors.ts`: 100 miles/week, 2 flights/year, 66°F, 6 new clothes/season, 4 orders/month.

### Emissions calculation — implemented

`calculate(answers)` in `src/model/calculate.ts` is the only source of lifestyle kilograms. Carbon is the primary on-screen metric. Water and energy are still computed and can appear inside source sections. Equivalences are calculate-then-map. Never invent a kilogram to make a nicer tree, gallon, or mile headline. Factors, units, and the difference between an estimated year, a change in that estimate, and a potential reduction are in section 5.

### Personalized recommendations — implemented

18 actions in `src/data/recommendations.ts`. Explore has no separate For You pane. A category lists actions that still apply, split into **Small changes** (`depth === "ease"`) and **Bigger changes** (`depth === "further"`). **Try this change** adds the id to `selectedRecIds` and stores overrides. The button then reads **Added to my changes**. It does not change `baseline`, habit snapshots, or the footprint graph.

On Explore, `RecommendationCard` hides the difficulty pill and the category label and shows the share tag and the kg figure as two stacked pills. **Details** opens How to start, Why it helps, the recommendation note, “Overlapping cuts are counted once.”, and **How was this calculated?** That link opens the methodology page at the matching section (`methodSectionFor`).

### Together — implemented client, partial live community

`Together.tsx` is one page. Hero **Better together.** Lede **Small changes, shared journeys.**

1. **Our impact together.** Sample card: **28 Changes tried** and **−1.4 tCO₂e** (`sampleHome.changesTried`, `sampleHome.avoided`), labeled **Sample**. This is not a `calculate()` result and it is not a sum of members’ footprints.
2. **What others are trying.** Friends shows illustrated sample cards (Alex, Jamie, Maya, Lina) and “Sample stories.” Community shows real `community_stories` when that table exists, then six local sample posts, then older sample cards, labeled **Sample**.
3. A vertical feed. No carousel and no pagination dots. It scrolls inside `.view-pane`.
4. **Share a change** when a session exists. Title required, max 80 characters. Caption max 280. Category required. One optional photo. Publishing does not require a photo.

Story cards have likes, comments, and **Try it too**. Hearts on counted sample cards are local React state and do not persist. **Try it too** calls `toggleRec` and does not move the footprint graph. Real stories use the signed-in author’s illustrated avatar when that person wrote the card; otherwise a letter. Sample cards keep their own portraits. A story photo sits below the title, `object-fit: contain`, max-height 360px. No photo keeps `SceneArt`.

The six local Community samples are files in `public/sample-stories/`, not Supabase rows. Do not insert those ids. Demo comments live in `samplePosts` and are labeled Demo. Member comments on those ids fail the `story_comments` foreign key on purpose.

Comments use `StoryCommentsSheet` and `src/state/storyComments.ts`. Real photo sharing needs `supabase/story_photos.sql`: table `community_stories`, private bucket `story-photos` (5 MB, jpeg/png/webp), and narrow insert/delete policies on `sample_stories`. Story signed URLs last one hour. **Do not re-run `supabase/story_comments.sql` after `story_photos.sql`.** The older script treats the new write policies as unsafe and rolls its own transaction back.

`sampleCircle` in `src/data/together.ts` is not mounted. Category tiles were removed from Together. Explore still has categories.

### Explore — implemented

One page, `Explore.tsx`. Kicker **Explore.** Back label **My Footprint** returns to My Impact.

1. **Browse Changes.** Food, Travel, Home, Clothing. Opening a row lists Small changes and Bigger changes. There is no unsaved amount trial.
2. **Your Changes.** Empty copy: “Nothing selected yet. Try a change above to see the potential savings.” With selections: removable rows, a potential figure from `calculate(baseline)` minus `calculate(scenario)`, a miles or trees equivalence, and **Your Potential Savings** bars.
3. **Where the numbers come from** opens the My Impact disclosure through `showSources()`.

Potential savings are still measured against the **original survey** (`baseline`), not against the latest habit update. That is a real difference from My Impact’s current footprint. See section 5.

### My Impact — implemented in the working tree

One page, `Compass.tsx`. On-screen kicker **My Footprint**, heading **Your Impact**.

Order:

1. Green header.
2. **U.S. comparison** for the latest lifestyle estimate (`latestAnswers`: newest habit snapshot, otherwise the original survey).
3. **Your Footprint Over Time.** No Monthly / Annual / Total toggle. Two or more assessments draw `ProgressChart`. The axis label is **Estimated carbon footprint**. One assessment shows **One estimate so far.** The caption says each point shows the estimated carbon footprint at that time. Under the chart: percent change from the first assessment, plus starting and current values in tonnes CO₂e per year. The summary sentence says “estimated carbon footprint,” including when it is lower, higher, or the same as when the person started.
4. **Your Month in Review**, then **Update My Habits**.
5. **By category** for that same latest estimated year. Category name is the largest text, then “N% of your footprint” on one line, then the amount, then a thin bar.
6. Embedded **Where the numbers come from**.
7. **Edit My Footprint**.

The previous-month comparison card was removed. Selected Explore actions do not move this page.

### Update My Habits — implemented in the working tree

`CheckIn.tsx`, opened from My Impact, outside the shell. The old four-step Monthly Check-in is gone from this screen.

- Food, Travel, Home, and Clothing are separate sections with the existing category icons.
- One section can be edited alone. **Review all habits** opens every section.
- Fields start from the latest saved answers. Unopened categories stay as they were.
- **Save Changes** recalculates with `calculate()` and appends a snapshot only when an answer changed.
- The result says the estimated annual footprint is now lower or higher. Example: “Your estimated annual footprint is now 0.8 tonnes CO₂e lower.” It does not say the person saved that carbon. The My Impact graph no longer uses the word “annual”; this save sentence still does.
- An unchanged save adds no snapshot and says so.
- Back returns to My Impact without saving.
- A selected Explore action is not copied in as a lifestyle change. New snapshots store empty `selectedRecIds` and empty `reflections`.

### Your Month in Review — implemented in the working tree

Optional. It never opens by itself. **View recap** on My Impact opens `MonthRecap.tsx` as an overlay. The main shell stays mounted and hidden. Close, Back, Continue, and the progress marks move among three chapters. The last chapter can open Explore or close. The review month is the month of the latest habit snapshot, or the original survey month when no snapshot exists. It is not hardcoded. Details are in section 6.

### Profiles, settings, logout — implemented; photos partial

Covered above. Display name and the footprint JSON, including `avatar`, sync through `src/state/accountData.ts`. `src/state/profilePhoto.ts` remains in the repo and is no longer used by the interface. Logout does not delete the auth user.

### Published site and PWA — partial

- PWA registration is implemented in `main.tsx` through `vite-plugin-pwa` (`registerType: "autoUpdate"`). The manifest name is Carbon Compass, short name Compass, `display: "standalone"`, `start_url: "/"`. Theme and background colors in the manifest are `#53AB8B`, which is **not** the in-app header `#71c39e`.
- There is no `vercel.json`, no GitHub Actions workflow, and no README deployment URL in this workspace. The git remote is `https://github.com/stsang0704/carbon-compass`. `origin/main` contains habit tracking and the recap (`972d7af`). It does not contain the uncommitted graph-wording or Display changes. Do not assume a live URL is serving this working tree.

### Not built

- A Start over / reset-profile control.
- Survey questions for heat source, showers, electric vehicles, or transit mode.
- Contrails, utility-bill heating, or a nutrition diary.
- Adoption tracking that turns a selected Explore action into a completed reduction.
- Confirmation, from this workspace, that the live Supabase project has `profiles`, `story_comments`, `community_stories`, `story-photos`, or `profile-photos`.
- A way for other signed-in people to see someone else’s avatar. The illustrated avatar is shown for the signed-in person only, because profile rows stay owner-only.
- Real friend relationships. Community is shared stories plus samples, not a friend graph.
- A separate assessments table. History lives inside `profiles.footprint`.
- Cumulative or calendar-month emissions. The product does not record them, and the graph must not invent them.

---

## 3. Latest UX decisions

Verified in `App.tsx`, `AppShell.tsx`, `Compass.tsx`, `CheckIn.tsx`, and `MonthRecap.tsx` on 28 November 2026.

The navigation is three primary destinations. Each is one scrollable page. Inactive destinations stay mounted and use the `hidden` attribute.

| Destination | Icon | Role |
|---|---|---|
| Together | Lucide `UsersRound` | Shared stories, sample collective impact, comments, optional photos |
| Explore | Lucide `Compass` | Recommendations and potential reductions |
| My Impact | Lucide `ChartColumn` | Latest estimated year, footprint over time, habit updates, optional recap |

`AppShell` still contains swipe, tab, and dot code. It runs only when a destination has more than one label. **No current destination does.** Do not turn these pages back into swipeable panes, and do not restore My Footprint / Explore / Your Impact as the bottom nav, unless the user asks. `Plan.tsx` and `Mix.tsx` still contain those older screens. `App.tsx` does not render them.

Bottom nav is a 3-column grid. Icons are Lucide outlines, size 22, stroke 1.75, `absoluteStrokeWidth`. The active tab is a soft mint pill. The account button is a 40px circle at the top right.

### My Impact direction — implemented

| Decision | In the working tree? |
|---|---|
| Remove the Monthly / Annual / Total toggle | Yes. Those buttons and the “not available” empty states are gone. |
| One graph, **Your Footprint Over Time** | Yes. |
| Each point is the estimated carbon footprint for the lifestyle saved at that time | Yes. The caption says each point shows the estimated carbon footprint at that time. Older snapshots without a timestamp are labeled with the month. New saves use the real date. |
| Replace mandatory Monthly Check-in with **Update My Habits** | Yes. There is no wait-until-next-month gate. |
| Edit one category without repeating the whole survey | Yes. Other categories keep their latest answers. |
| Prepopulate the latest answers | Yes. `latestAnswers`. |
| Recalculate after a meaningful save | Yes. `calculate(answers)` only. |
| Keep earlier snapshots | Yes. `appendAssessment` adds a row. It does not replace an older month. |
| Skip a save when nothing changed | Yes. |
| Your Month in Review stays optional and encouraging | Yes. It opens only from **View recap**. |

Other paths that are still true:

- Check-in back and done open My Impact.
- `showSources()` opens My Impact with the disclosure expanded.
- `openMethod(focus)` opens `Methodology` and hides `.app-frame` without unmounting the shell.
- A new survey opens My Impact. Edit My Footprint returns to My Impact.
- Together **Try it too** calls `toggleRec` and does not navigate.
- The recap’s Explore button closes the recap and opens Explore.

---

## 4. Important design requirements

Single stylesheet: `src/styles.css`. Fonts, loaded in `main.tsx`: **Fraunces Variable** for large numbers and some headings (`--serif`), **Source Sans 3 Variable** for UI (`--sans`).

The requested look is warmer, friendlier, and softer. Do not revert to the 23 October palette (off-white page `#F8FBF6`, forest-only hero `#327C62`, mint heroes with Deep Forest text and decorative circles) unless the user asks.

### Brand tokens (`:root`)

```css
--green: #4fc59b;        /* Fresh Mint — sliders. Not the page header. */
--green-deep: #146b4e;   /* focus, active nav icon, progress line */
--forest: #173e38;       /* primary text and primary buttons */
--forest-soft: #3e5c55;  /* secondary text and inactive nav */
--page: #faf7f0;         /* Warm Ivory — page and bottom nav */
--card: #ffffff;
--cream: #ffffff;        /* token name is historical; cards are white */
--shadow: 0 8px 24px rgba(88, 64, 36, 0.08);
--mint: #dff5e6;         /* pale green — secondary buttons, active nav pill, Easy badge */
--lime: #c9ea83;         /* Hard difficulty badge */
--water: #5d8f9a;        /* metric color, not a category */
--energy: #c4924a;       /* metric color */
```

These tokens are the **Light** theme, which is the default. Header fill in Light is the literal `#71c39e` on `.hero`, not a token. It applies to every `PhoneShell` hero: auth, settings, survey, Update My Habits, My Impact, Explore, Together, and methodology. The welcome screen does **not** use `PhoneShell`. In Light it is ivory, with forest text. Warm Dim overrides these surfaces only when `data-theme="dim"`. Do not delete the Light values.

- Header radius `0 0 36px 36px`. No decorative circles (`.hero::before` and `.hero::after` set `content: none`).
- Titles on those headers are white. The user kept that even though white on `#71c39e` is below the usual contrast guideline. Do not darken it unless they ask.
- The lockup on `.hero .brand-lockup` is white, including both leaves. The vein stroke is `#71c39e`.
- The same lockup outside `.hero` is wordmark `#223834`, leaves `#53745e` and `#799578`, vein `#fdf9f2`.
- Primary buttons: Deep Forest, white text, radius `999px`.
- Secondary buttons and the active nav pill: pale green, Deep Forest text.
- Welcome **Sign In**: transparent, 1.5px forest border.
- Page background Warm Ivory. Content cards white. Shared card radius about 24px. Stage padding 22px. Stage gap 18px.
- U.S. comparison: the person’s bar is `#71c39e`, the typical-year bar is `#d5cec2`.
- Explore pills (`.rec-share-tag`): 12px, weight 650, padding 3px 10px, radius 999px, background `#f3efe6`.
- Habit sections (`.habit-folder`) are white rounded rows with the category glyph. Update My Habits uses the same category colors as the rest of the app.
- Recap chapters use ivory, mint, cream, and forest. Large figures use Fraunces. Body copy is one short sentence per chapter.

### Difficulty badges

Still defined. Explore hides them.

| Label | Look |
|---|---|
| Easy | `--mint` `#dff5e6`, no border |
| Moderate | `#d7e6df` with a 1px inset `#146b4e` outline |
| Hard | `--lime` `#c9ea83`, no border |

Do not swap Hard and Moderate.

### Category color and icons

Lifestyle colors used outside the My Impact share cards:

| Category | Code id | Color | Pale circle |
|---|---|---|---|
| Food | `food` | `#3f8f6b` | `#e8f3ea` |
| Travel | `travel` | `#9575b8` | `#f0eaf6` |
| Home | `home` | `#a77b58` | `#e4eef0` |
| Clothing | `stuff` | `#c76d70` | `#f8eeee` |

My Impact **By category** cards only (`.breakdown-share-*`):

| Category | Card | Icon circle | Accent |
|---|---|---|---|
| Travel | `#f0eaf9` | `#e2d8f1` | `#9673bc` |
| Food | `#e6f4e9` | `#d4ebdc` | `#32966b` |
| Home | `#fff1d6` | `#f6e3b4` | `#e99a16` |
| Clothing | `#fce8e8` | `#f6d6d6` | `#e96363` |

Share-card circles are 64×64 with a 36×36 Lucide icon. Do not enlarge them. `CategoryGlyph` in `CategoryBreakdown.tsx` is the shared icon: Travel `Car`, Food `Leaf`, Home `House`, Clothing `Shirt`. Use these everywhere a category is shown. Emoji remains only in unused `ImpactTrio.tsx` and `MetricStrips.tsx`.

Diet-mix swatches in `src/data/diet.ts` are a separate set. They are not the lifestyle category palette.

### Charts

- **Share bars** (By category): one accent-colored segment. Width matches the rounded percent. A zero total yields 0%.
- **Potential bars** (Explore, when something is selected): colored remaining footprint and grey `#b7b1a6` reduction. All four categories are shown.
- **Progress chart:** line `#146b4e`, later-point dots `#4fc59b`, first-point dots `#8eaea0`. Y-axis is estimated annual tonnes. Not a category chart.
- Recap chapter 1 uses two vertical bars for the earlier and latest estimated year. Chapter 3 uses a stacked share bar of the latest year.

### Layout

- Mobile-first. At viewport ≥ 480px the app is a rounded 393px phone on the Warm Ivory page. Below 480px it is full width.
- Inside the shell, `#root` does not scroll. Each `.view-pane` does.
- The methodology page sets `#root:has(.method-page)` to `overflow-y: auto` because the hidden shell is still in the DOM.
- The recap overlay is a sibling of `.app-frame`. It fills the phone and scrolls its own body. Do not set `#root` to `overflow: auto` for the recap.
- Illustrations and the logo are inline SVG. Do not replace them with stock photography.
- Copy should be short, human, and nonjudgmental. Dates, names, and figures come from saved data. Do not hardcode a review month or a sample footprint on My Impact.
- `.app-frame` must stay `flex: 1; min-height: 0; display: flex; flex-direction: column`, and `.app-frame > .app-shell` must stay `flex: 1; min-height: 0; height: auto`.
- `.app-frame[hidden]` must stay `display: none !important`. Otherwise the shell grows and the bottom nav leaves the phone.
- Closed methodology sections must stay `display: none` on `.method-section:not([open]) > :not(summary)`.

---

## 5. Calculation rules

### Four different ideas

| Idea | What it is | Where it appears | What it is not |
|---|---|---|---|
| Estimated annual footprint | `calculate(answers)` for one saved lifestyle | Graph points, U.S. comparison, By category, Update My Habits | Emissions produced during a month, and not a verified audit |
| Change in that estimate | Later `calculate` minus earlier `calculate` | Graph summary, save confirmation, recap chapter 1 | Carbon already avoided or emitted |
| Potential reduction | `calculate(baseline)` minus `calculate(scenario)` for selected recommendations | Explore cards and Your Changes | The person’s current footprint |
| Sample collective figure | The constant `−1.4 tCO₂e` | Together, labeled Sample | A sum of user footprints |

Rules that the code follows:

- Each assessment estimates a full year from the answers saved at that time.
- Historical annual estimates are not added together. There is no cumulative series.
- A snapshot’s `month` is when it was saved. It is not that calendar month’s emissions.
- A lower estimate is described as “now … lower,” not “you saved.”
- **Try this change** and **Try it too** write `selectedRecIds` and scenario overrides. They do not change `baseline` or `checkIns`, so they do not move the graph or By category.
- Update My Habits starts from the full latest answer set. Editing one category leaves the others in that draft. Save writes the whole answer object, so untouched categories are preserved.
- `appendAssessment` adds a snapshot only when `sameAnswers` says something changed. An identical save does not create a duplicate.
- A one-time Explore action is not written into the lifestyle answers.
- Together does not sum member footprints, so it does not double-count them. The sample total is independent of `calculate()`.
- Missing community counts are omitted. The recap does not invent posts, comments, habits, or reductions. Blank survey numbers do use the published typical defaults inside `calculate()`; that assumption is disclosed in sources, not treated as a measured activity log.

### What `calculate(answers)` includes

Eight lines, then totals and `byCategory`. Carbon is kg CO₂e per year.

| Line | Inputs | Model, simplified |
|---|---|---|
| Diet | `dietShare` | 21 meals/week × 52 × 0.1 kg. Factors per kg: beef/lamb 99.48, poultry 9.87, pork 12.31, fish 13.63, plants 0.53. Chicken/pork is a mix of poultry and pork. |
| Food waste | `foodWaste` | Extra share of the diet line: rarely 5%, sometimes 15%, often 30% |
| Driving | `milesPerWeek` | weekly × 52 × **0.393 kg CO₂e/mile** |
| Flights | `flightsPerYear` | trips × 2,000 passenger-miles × the EPA flight factor in `published`. Contrails are excluded. |
| Heating | `homeType`, `winterTempF`, `heatSource`, `insulationFactor` | Assumed load: apartment 4,500 / small house 11,000 / larger house 18,000 kWh. Insulation factor multiplies it. 3% per °F away from 66°F. Gas versus resistance or heat pump. The degree adjustment is not capped. |
| Showers | `showerMinutes`, `heatSource` | 8 minutes when null, 2.1 gal/min, 0.67 showers/day, water heated 70°F |
| Clothes | `clothesPerSeason`, `secondhandShare` | items × 4 seasons × 0.4 kg, half cotton / half polyester. Secondhand share drops the fiber. |
| Orders | `ordersPerMonth` | count × 12 × 1.075 kg CO₂e per parcel. The product inside the box is not included. |

Home **Other** text is classified in `src/data/home.ts`. Unrecognized text still lands on one of the three heating loads.

Published factors live in `src/data/factors.ts` (`published` and `assumptions`). Display formatting lives in `src/model/format.ts`. Do not copy 0.393 or 8.89 into a component. Read `published.vehicleKgCo2ePerMile` and `published.gasolineKgCo2PerGallon`.

### Rounding and units

- `formatCarbon`: at least 1,000 kg becomes tonnes. 10 t or more is an integer. Under 10 t keeps one decimal. Under 1,000 kg is a rounded kilogram.
- The habit-save sentence spells “tonnes” when the unit is `t`, and “kg” otherwise. Example shape: “Your estimated annual footprint is now 0.8 tonnes CO₂e lower.”
- `describePercent`: null when the starting kg is not above zero. Absolute change under 0.05% displays as no change. 10% or more is an integer. Smaller changes keep one decimal. The word is “decrease” or “increase.”
- Category share is `round(category / total × 100)`, clamped to 0–100, and 0 when the total is not positive.
- Trees appear only when a **potential** saving is at least 60 kg (one urban tree). Smaller potential savings use miles of driving avoided. That threshold is for Explore, not for the footprint graph.
- The typical lifestyle year used in comparisons is `calculate(starterAnswers)`, about 6.9 t. The EPA inventory per person, about 19 t, stays in sources. They are not interchangeable.

### Potential reductions versus the tracked footprint

`recommendationSavedKg(baseline, rec)` applies one recommendation to the **original survey**. The combined Your Changes figure is `calculate(baseline) − calculate(scenario)`. Overlapping levers are not added twice in that combined total. An isolated card and the stacked total can disagree. Do not “fix” that by summing the cards.

`applyRecommendations` runs in catalog order. A further thermostat drop replaces the slight one. One-fewer clothes drops repair. Repair will not cut a second item if clothes are already below the survey baseline.

`personalizedRecommendations` still exists and is used by the recap to pick one next step. The live Explore page does not use it to build a top-3 list.

### Habit snapshots

```ts
{
  month: "YYYY-MM";
  savedAt?: string;          // ISO time. Absent on assessments saved before dated updates.
  answers: Answers;
  carbonKg: number;          // calculate() at save time. The chart recomputes rather than trusting this.
  selectedRecIds: RecId[];   // empty on a new habit update. Older check-ins may still have a copy.
  reflections: Partial<Record<RecId, ReflectionChoice>>; // older check-ins only. Never passed to calculate().
  changedHabitIds?: HabitId[];
  changedCategories?: Category[];
}
```

Storage is the `checkIns` array inside the profile JSON, which is `localStorage` key `carbon-compass-profile` and `profiles.footprint` jsonb. There is no assessments table and no database unique constraint on month. `appendAssessment` allows several snapshots in one month when each has its own `savedAt`. Loading keeps an older month-only snapshot. Two month-only snapshots for the same month still collapse to the last one, because they have no time to tell them apart. New saves always include `savedAt`, so they do not collapse.

`surveyProgress` prepends the original survey, then every snapshot ordered by `savedAt` (or the first instant of `month` when no time was stored). It does not read `history` or selected recommendations.

`history` is still written by `withMonthRecord` as `{ month, scenarioKg }` from the selected-recommendation scenario, one row per month. **The graph does not read it.** Do not plot it.

`finishBaseline` replaces the whole profile, including habit snapshots. `editBaseline` does not.

### Discrepancies to remember

- Explore potential is still relative to the original survey, while My Impact shows the latest lifestyle year. After someone updates habits, an Explore card can describe a reduction from a lifestyle they no longer report.
- `history.scenarioKg` is easy to confuse with `checkIns`. Only `checkIns` plus `baseline` belong on the graph.
- Older snapshots have a month and no day. The axis must not invent a day for them.
- `carbonKg` stored on a snapshot can drift from today’s `calculate()` if factors change. Display uses a fresh `calculate(snapshot.answers)`.
- `effortMessage` and `FootprintBars.tsx` still exist. Update My Habits does not mount them. The save screen uses `annualChangeSentence`.
- The PWA manifest color `#53AB8B` does not match the header `#71c39e`.
- Blank answers become typical defaults inside the model. That is an assumption, not a logged activity.
- Home’s share-card icon (`#e99a16` on `#f6e3b4`) and white header text on `#71c39e` are below usual contrast guidelines. Both were requested.

---

## 6. Your Month in Review

Implemented in `src/model/recap.ts` and `src/screens/MonthRecap.tsx`. Tests are in `src/model/recap.test.ts`.

It is a three-chapter overlay, optional, and closable at any time. Chapters:

1. **Your journey** — “Look how far you've come.” A large percent, then two bars for the earlier and latest estimated annual values, then one sentence. If there is no earlier check-in, the comparison is the original survey and the label is “When you started.” If there is no check-in at all, the chapter says this is the starting point: an estimated year, not one month of emissions. An increase is described as information, not a verdict.
2. **Your progress** — “Every change tells a story.” Compact cards for lifestyle answers that differ between the earlier answers and the latest snapshot. Each card has a category icon and before → after. Older snapshots can also show a habit the person marked as trying or a regular habit. Those reflections are labeled as what they said, not as a measured saving. A month with no recorded change says nothing new was logged and invites them to review a habit. It does not invent a reduction.
3. **Keep growing** — “Keep growing your impact.” If a category’s estimated year actually fell, one sentence names the category that moved down the most. The current breakdown is a stacked bar and a four-part legend. One Explore suggestion follows, with a potential yearly figure only “if you try it.” The long how-it-works text stays in Explore. The chapter ends with “Small changes. Collective impact.” and buttons for Explore and Close.

The review month is `latestCheckIn(checkIns).month`, otherwise `baselineMonth`. Community text is included only when this user has a real post or non-deleted comment in that month (`community_stories` and `story_comments`). A failed query omits community rather than claiming zero.

The comparison uses the latest snapshot and the previous snapshot from an earlier month, or the original survey when no earlier snapshot exists. Two updates inside the same month are both on the graph. The recap’s before/after is the net change from the previous estimate to the latest answers, not a separate bar for every intermediate save. A change that was made and then fully reversed does not remain on the card.

---

## 7. Technical context

**Stack:** Vite 6 (`package.json` allows `^6.3.5`), React 19, TypeScript with `noUnusedLocals` and `noUnusedParameters`, no router, `lucide-react` ^1.59.0, `@supabase/supabase-js` ^2.119.0, Vitest 3, `vite-plugin-pwa` ^1.0.3. Fonts from `@fontsource-variable/fraunces` and `@fontsource-variable/source-sans-3`. Package name `carbon-compass` 0.1.0.

```bash
npm run dev      # Vite. Prefer http://localhost:5173/ if it is already running. Do not start a second server. Restart after changing .env.local.
npm test         # vitest run
npm run build    # tsc --noEmit && vite build
npm run preview  # vite preview
npm run icons    # scripts/make-icons.mjs
```

Run the dev server outside the sandbox so Vite can watch OneDrive writes. The PWA service-worker step in `npm run build` can fail inside a sandbox. That failure is environmental, not a type error. If `npm run dev` fails with `spawn ENOEXEC` from esbuild, `node_modules/@esbuild/darwin-arm64/bin/esbuild` is empty or unusable. Reinstall the `esbuild` package. Do not change application code for that.

There is no React Router. Screen state is in `src/App.tsx`. After a session exists, screen names are `welcome` (transient around logout), `baseline` (`editing` boolean), `app`, `check-in`, and `account`. Logged out, `Welcome` or `AuthGate` replaces those screens. A recovery session shows `ResetPassword` first. A person with no footprint goes straight to `baseline` with `editing: false`.

State:

- Footprint profile: `localStorage` `carbon-compass-profile`, mirrored to `profiles.footprint` while signed in (`src/state/profile.ts`, `src/state/accountData.ts`).
- Auth session: Supabase, separate from the footprint (`src/state/auth.tsx`).
- Avatar: optional `avatar` object inside the footprint JSON (`src/model/avatar.ts`) with a `character` id and optional `hairColor`, `background`, and `clothing` colors. A missing avatar is not stored as a default. Rendering falls back to the side-part portrait. Older hair-based objects map onto a character and keep the original illustration colors. Saved `braids` maps to ponytail, and saved `sweater` maps to the buzz-cut portrait. It does not depend on `avatar_path`. No new SQL is required.
- Appearance: `localStorage` `carbon-compass-appearance`, applied in `src/state/appearance.ts` and an inline script in `index.html`. Not part of the footprint profile.
- Selected recommendations: `selectedRecIds` and `overrides` on the profile. Hypothetical only.
- Community: `src/state/communityStories.ts`, `src/state/storyComments.ts`.

### Files

```
src/
  App.tsx                 Screen state, shell, profile sync, recap overlay, methodology overlay
  main.tsx                React mount, AuthProvider, appearance, fonts, PWA service worker
  styles.css              All visual styling
  lib/supabase.ts         Browser client from the two public env vars. Null when they are missing.
  screens/
    Welcome.tsx           Logged-out welcome
    AuthGate.tsx          Log in, sign up, forgot password, new password
    Account.tsx           Settings
    AvatarEditor.tsx      Avatar customization screen
    Baseline.tsx          8-question survey and Edit My Footprint
    Compass.tsx           My Impact
    Explore.tsx           Browse Changes and Your Changes
    Together.tsx          Community feed
    CheckIn.tsx           Update My Habits
    MonthRecap.tsx        Optional three-chapter recap
    Methodology.tsx       Full-page sources
    Sources.tsx           Embedded disclosure on My Impact
    Plan.tsx              LEGACY — not routed
    Mix.tsx               LEGACY — not routed
    Experiment.tsx        LEGACY — not routed
  components/
    AppShell.tsx          Bottom nav. Swipe, tabs, and dots are dormant.
    PhoneShell.tsx        Hero and body
    ProgressChart.tsx     Footprint-over-time line
    CategoryBreakdown.tsx Share cards, potential bars, CategoryGlyph
    UsCompareChart.tsx
    RecommendationCard.tsx
    HabitControl.tsx
    DietControl.tsx
    Illustrations.tsx     Logo and Together scenes. Do not restyle the logo.
    AvatarPortrait.tsx    Supplied avatar image
    ProfileMark.tsx       Legacy photo mark. Not used by the current screens.
    DisplayPreferences.tsx  Settings Display radios and theme previews
    ShareStorySheet.tsx
    StoryCommentsSheet.tsx
    SourceSheet.tsx
    FootprintBars.tsx     Present, not mounted by Update My Habits
    CompassRose.tsx       LEGACY
    MetricStrips.tsx      LEGACY
    ImpactTrio.tsx        LEGACY
    SavingsBanner.tsx     LEGACY
  data/
    factors.ts            Published factors and assumptions
    habits.ts
    diet.ts
    home.ts
    recommendations.ts    18 actions
    together.ts           Samples, including the unused sampleCircle
  model/
    calculate.ts          Only lifestyle-kg source. Do not edit unless asked.
    format.ts
    checkin.ts            Snapshots, append, progress series, annualChangeSentence
    recap.ts              Month-in-review story
    progress.ts           Month labels. history upsert is not the footprint graph.
    compare.ts
    potentialBar.ts
    insight.ts
    types.ts
    avatar.ts             Avatar options, default, and parser
  state/
    profile.ts
    auth.tsx
    accountData.ts
    profilePhoto.ts       Legacy upload client. Not called by the interface.
    appearance.ts         Light, Warm Dim, and System default
    communityStories.ts
    storyComments.ts
```

Also: `index.html`, `vite.config.ts`, `scripts/make-icons.mjs`, `public/favicon.svg`, `public/sample-stories/*.jpg`, `supabase/profiles.sql`, `supabase/story_comments.sql`, `supabase/story_comments.test.sql`, `supabase/story_photos.sql`, `supabase/profile_photos.sql`, `.env.example`. `.env.local` is local only.

Tests: `calculate.test.ts`, `recommendations.test.ts`, `checkin.test.ts`, `profile.test.ts`, `avatar.test.ts`, `recap.test.ts`, `potentialBar.test.ts`, `insight.test.ts`, `appearance.test.ts`. There are no CSS tests.

### Supabase, in the order the SQL files are meant to be applied

The coding agent has not executed these. Do not claim the live project has them until a query or a successful save confirms it.

1. `profiles.sql` — `public.profiles` (`id` references `auth.users`, `display_name`, `footprint jsonb`, `updated_at`). Row level security: the signed-in person can read, insert, and update only their own row. A trigger inserts a row for a new auth user. This file does not create `avatar_path`.
2. `story_comments.sql` — `sample_stories` and `story_comments`. It snapshots profiles and aborts if a profile row changes during the transaction. It does not update footprint data. Authenticated users can read comments. Insert and update are limited to the author. Hiding a comment is an update, not a delete.
3. `story_photos.sql` — `community_stories` (`author_id`, title, caption, category, optional `photo_path`, `created_at`) and the private `story-photos` bucket. Run only after comments. Do not run `story_comments.sql` again afterward.
4. `profile_photos.sql` — nullable `profiles.avatar_path` and the private `profile-photos` bucket. It does not rewrite names or footprints. Policies are owner-only.

`story_comments.test.sql` rolls back. It is a behavior check, not a migration to apply blindly.

Assessment history is not a table. It is the `checkIns` array inside `footprint` jsonb. The illustrated avatar is also inside that JSON, under `avatar`. Multiple dated snapshots in one month are supported by that JSON. They are not supported as separate SQL rows, because no such table exists.

### Legacy code

`Experiment.tsx`, `Plan.tsx`, `Mix.tsx`, `CompassRose.tsx`, `MetricStrips.tsx`, `ImpactTrio.tsx`, `SavingsBanner.tsx`, and `bestSmallMove()` in `calculate.ts`. Do not assume they are user-facing. Do not delete them unless the user asks.

### How to verify UI

Open `http://localhost:5173/` at phone width. Without a session the first screen is the illustrated welcome. Inside the shell, scroll `.view-pane`, not the page. Inactive destinations stay in the DOM. Scope queries to the visible destination. Do not click **Try this change**, **Try it too**, finish a survey, save a habit update, or log out during a visual check.

The in-IDE browser can return a stale frame while the accessibility tree is current. Prefer a fresh screenshot plus layout measurements. Do not start a second Vite process if port 5173 is already taken.

---

## 8. Current progress and outstanding issues

### Completed in the working tree

- Illustrated welcome, logo, auth, 8-question survey, `calculate`, sources, 18 recommendations, local and account persistence, PWA manifest.
- Three-destination shell. Tabs, swipe, and dots are dormant.
- Explore browser, stacked pills, Your Changes, and potential-savings math against the original survey.
- My Impact: latest-year U.S. comparison, Your Footprint Over Time, percent versus the first assessment, By category, sources, Edit My Footprint.
- Update My Habits: one category or all categories, prepopulated answers, save only when something changed, dated snapshots, earlier snapshots kept.
- Optional three-chapter recap driven by saved data. This is in `972d7af`.
- My Impact graph wording that says “estimated carbon footprint” instead of “annual.” Uncommitted.
- Display preferences: Light, Warm Dim, and System default, with previews, immediate apply, and device persistence. Uncommitted.
- Together feed, sample collective card, comments client, optional story-photo client, profile-photo client.
- Methodology page, including driving equivalencies at 0.393 kg CO₂e per mile.

### Partially implemented

- **Supabase beyond the client.** SQL files are in the repo and have not been executed by the coding agent. Comments and real story photos show a setup hint until a person applies the matching file. The illustrated avatar does not need a new column; it is stored inside `profiles.footprint`.
- **`history`.** Still written from the recommendation scenario. Unused by the graph.
- **Water and energy.** Calculated and available in sources. Not the footprint hero.
- **Older reflections.** Still stored on old snapshots and can appear in the recap. New habit updates do not ask for them.
- **Together.** Samples always render. Real posts depend on `story_photos.sql`. Sample hearts do not persist.
- **Illustrated avatars.** The committed checkpoint on `cursor/illustrated-avatar-picker` chooses one of 13 supplied portraits. `avatar-color-experiment` now has 12 portraits and optional hair, background, and clothing colors for every portrait. The cap’s white shirt and the bun’s white collar stay their original color. Waves shows only a small collar because the hair covers the rest of the shirt. A little of the cap’s sideburn can stay its original brown. Other members still cannot see someone else’s avatar. No new SQL.
- **Explore potential versus the latest lifestyle.** Cards still use the original survey as the “before.”
- **Unrouted screens.** `Plan.tsx`, `Mix.tsx`, `Experiment.tsx`, and `FootprintBars.tsx` can drift from the live pages.
- **Deployment.** Git remote exists. Habit tracking and the recap are on `origin/main`. Graph wording and Display preferences are uncommitted. No Vercel config is in the repo.
- **PWA theme color** does not match the in-app header.

### Planned

Agreed, and not done:

- Fix the account-creation **Failed to fetch** error when the user asks. Do not deploy while that bug is open unless they ask.
- Confirm which SQL files are already applied on the live Supabase project, then test photo upload, logout, login, and a real Together post with a signed-in account.
- Decide whether Explore’s potential savings should be measured from the latest lifestyle answers instead of the original survey.
- User testing of Update My Habits, the recap, and Warm Dim on a phone.
- Commit and deploy the uncommitted graph-wording and Display work when the user asks. Habit tracking is already in `972d7af`.
- A public avatar, if the product ever wants other members to see it.
- Friend relationships, if the product ever wants a real friends list. It does not have one now.

### Superseded

- Bottom nav of My Footprint, Explore, and Your Impact.
- Two swipeable panes in every destination, page dots, and the Overview / Understand split.
- Explore as For You / Browse / Potential Impact.
- My Impact as My Footprint plus a separate Your Progress page.
- The Monthly / Annual / Total graph toggle, and the empty states that said monthly or cumulative emissions were unavailable.
- Mandatory Monthly Check-in, the one-snapshot-per-month rule for new saves, and the reflection step as part of saving a lifestyle update.
- The previous-month bar card under the graph.
- Category tiles on Together.
- An annual wrapped recap. The product kept a monthly recap.

The swipe implementation remains in `AppShell.tsx` for a destination that later has two labels. That is dormant code, not the current design.

### Known issues

- **Account creation returns “Failed to fetch.”** Reported on the Create account screen on 9 December 2026. `SignupForm` in `AuthGate.tsx` shows `signUpError.message` with no translation. That string is the browser’s network failure from `supabase.auth.signUp`: the Auth request did not receive an HTTP response. It is not a display-name, email, or password validation message. This review did not log out or submit a new account, because a signed-in session was already open and logout clears the device footprint after a successful save. The client uses only the public anon key. Do not add the service-role key to chase this. Do not change application code for it until the user asks.
- Live database setup is unconfirmed from this workspace. A paused or unreachable Supabase project can produce the same fetch failure.
- Re-running `story_comments.sql` after `story_photos.sql` aborts. Stored data should remain, but the re-run fails.
- Comments on the six local sample ids fail the foreign key because those ids were not inserted.
- Month-only snapshots cannot record two different saves in the same month. Dated snapshots can. Both forms can be read back and edited by opening Update My Habits, which always starts from the newest full answer set. There is no UI to reopen an older snapshot and edit that historical copy in place. A new save appends. It does not overwrite the older copy.
- `finishBaseline` wipes habit history. Edit My Footprint does not.
- Heating’s 3% per °F is not capped. Each flight is a 2,000-mile domestic round trip. Driving is gasoline only. Orders exclude the product. Home Other text can be misclassified.
- Greedy ranking calls `calculate` many times. That is acceptable at 18 recommendations.
- White header text and the home share-card icon fail usual contrast guidelines. Leave them unless the user asks.

---

## 9. Development roadmap

**Current phase:** habit tracking and the optional monthly recap are on `origin/main` (`972d7af`). Display preferences and the graph’s “estimated carbon footprint” wording are implemented locally and are not committed. The next useful work is the account-creation fetch failure and a decision about Explore’s baseline, not a new navigation. Do not deploy until the user asks.

Already done, in order:

1. The calculation and the JSON snapshot model were inspected. No new assessments table is required.
2. Category-specific habit updates are implemented.
3. Historical snapshots are preserved. New saves append.
4. The graph is one series titled Your Footprint Over Time. The axis says **Estimated carbon footprint**. Each point is still an estimated year.
5. The recap uses the latest month and does not invent a reduction.
6. Display preferences and the illustrated avatar editor are in the working tree. Light is the default. Warm Dim is the dark appearance. Avatar colors stay the same in both themes.

Still ahead, when the user asks:

7. Fix account creation’s **Failed to fetch** error, then test signup, login, footprint reload after logout, community SQL, and a real phone. Do not treat a sample heart or the −1.4 t card as a user calculation.
8. Confirm calculation behavior that should stay (overlap, defaults, annual-versus-potential) and decide whether Explore should use the latest answers.
9. Refine spacing and copy from user testing.
10. Commit and deploy only when asked. There is no Vercel config to update until a deployment target exists. Do not deploy over the signup failure unless the user asks.

Do not start a navigation redesign. Do not restore swipe panes. Do not plot `history.scenarioKg`. Do not describe an estimated-year change as carbon already saved.

### Decisions a new chat must keep

1. The bottom nav is **Together**, **Explore**, and **My Impact**. Each is one page.
2. Selected actions are hypothetical. They never count as achieved reductions and never move the progress chart or By category.
3. The graph uses the original survey and every saved habit update. Do not plot `history.scenarioKg`. Do not add annual estimates into a cumulative total, and do not divide them into a calendar month.
4. Update My Habits returns to My Impact. Save a dated snapshot only when answers changed. Several dated snapshots may share one month. Do not delete an older snapshot.
5. A lower estimate is “now … lower,” not “you saved.” No guilt, warning colors for an increase, or competition.
6. `calculate(answers)` is the only lifestyle-kg source. Driving is 0.393 kg CO₂e per mile. Trees only at a potential saving of at least 60 kg.
7. The U.S. chart and By category show the latest lifestyle estimate. The first graph point remains the original survey. Explore potential still uses that original survey until the user changes that rule.
8. The recap is optional. Its month comes from the latest snapshot. It must not invent habits, community activity, or reductions.
9. Category icons stay the Lucide set above. The welcome logo stays the two-leaf SVG. Auth headers use the white lockup. Do not redesign either.
10. In the Light theme, every `PhoneShell` header is `#71c39e` with white text and no decorative circles. The Light welcome screen is ivory. Warm Dim may darken those surfaces when that appearance is selected. Do not remove the Light colors.
11. In the Light theme, the page background stays `#faf7f0`, cards stay white, and primary text stays `#173e38`. Warm Dim uses the dark palette in section 2. Light remains the default for a new user.
12. Together’s sample total stays labeled Sample and stays `−1.4 tCO₂e`. Hearting a card must not call `toggleRec`. **Try it too** may.
13. The six photo samples stay local. Do not insert them into Supabase.
14. Do not commit, push, deploy, or run SQL unless the user asks.
15. Accounts use the public Supabase key only. Log out clears the device footprint after the account save succeeds. Do not delete the auth user from the client.
16. `.app-frame` and the closed-details rule are load-bearing.
17. Display has Light, Warm Dim, and System default. Light is the default. The choice persists in `carbon-compass-appearance` and applies immediately. Do not add a separate Save button for it.
18. The account avatar is the illustrated `AvatarPortrait`, saved on the footprint as `avatar`. Do not restore profile-photo upload unless the user asks. Other people cannot see the avatar until that product decision changes.

### How to work in a new chat

- Read this file first, then the files the task will touch.
- Treat the code as newer than this file if they disagree.
- Verify UI in the browser after visual or flow changes.
- If a new request conflicts with the decisions above, follow the user’s new instruction and say which decision changed.
