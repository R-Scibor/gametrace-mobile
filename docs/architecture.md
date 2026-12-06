# Architecture

How GameTrace Mobile is put together. For the directory map and run instructions see the [README](../README.md); this document covers how the pieces interact.

## Layers

```
screens ──uses──► hooks ──calls──► api ──HTTP──► GameTrace backend
   │                │                │
   └────reads───────┴────reads───────┴──► store (Zustand)
   │
   └────styles from──► theme        components ──shared UI──► screens
   │
   └────copy from──► i18n (i18next catalogs pl/en)
```

Screens compose UI and delegate data work to hooks. Hooks call the typed `api/` modules and read/write Zustand stores. The Axios client injects the server URL and auth token on every request. Components and theme are shared presentation with no business logic. User-visible strings go through `react-i18next` namespaces under `app/i18n/locales/{pl,en}/`.

## Navigation

`RootNavigator` is a native stack with two gates, evaluated top-down:

1. **No server URL** → `Welcome`, which offers the official server or self-hosting; `OfficialPolicy` and `CustomServer` are sibling routes in the same `!serverUrl` branch (nothing else is reachable).
2. **Not authenticated** → `AuthScreen`.
3. **Authenticated** → `Main` (the bottom tabs). `EditSession`, `Voice`, and `DeleteAccount` stay on the root stack as full-screen task screens (no tab bar). `GameDetail` lives in a nested native stack inside the Library tab (`LibraryList` → `GameDetail`). `Trash` lives in a nested stack inside the Settings tab (`SettingsMain` → `Trash`). The tab bar stays visible on those browsing screens and keeps the parent tab highlighted.

`TabNavigator` holds five tabs: **Dashboard**, **Library**, **Add session**, **Stats**, **Settings**. Tab labels and screen copy follow the active language. The bar is a custom `AppTabBar` (not the default React Navigation bar): 72 dp content height plus the bottom safe-area inset, 28 dp icons, and 13 px medium labels (`TAB_LABEL_SIZE` in `app/navigation/tabBarLayout.ts`). Thirteen fits every English and Polish nav label on a 360 dp screen (5 equal tabs, 2 dp horizontal padding); 14 does not. The active tab is a plain orange icon and label (inactive uses `colors.text2`). On change, the color crossfades and the icon scales and lifts slightly (1.08, -2 dp) with a short spring (~200 to 300 ms, `Animated` with `useNativeDriver`). Reduced motion (`AccessibilityInfo.isReduceMotionEnabled` and `reduceMotionChanged`) snaps color and icon with no animation. Tabs expose `accessibilityRole="tab"` and `accessibilityState.selected`. `ReportFab` reads `TAB_BAR_CONTENT_HEIGHT` from the same layout module.

Opening a game from the Library list pushes `GameDetail` onto that stack, and Back returns to the list. Opening a game from Dashboard or Stats (`openGameDetail` in `app/navigation/gameDetailNav.ts`) switches to the Library tab and resets its stack with `LibraryList` at index 0 and `GameDetail` at index 1 carrying `fromTab`. Back (the header button and the Android back gesture) returns to that origin tab (using the tab navigator's `goBack` when the previous history entry matches `fromTab` so `backBehavior="history"` never loops) and resets the Library stack to `LibraryList`; the header label follows the destination (LIBRARY, DASHBOARD, or STATS / STATYSTYKI). Re-tapping the already focused Library or Settings tab pops that stack to its root: the nested stack listens for `tabPress`, and `AppTabBar` emits it even when the tab is already selected. The tab navigator's `backBehavior` is `history`. Edit session opened from GameDetail still pushes the root stack, hides the tab bar, and Back returns to GameDetail.

Because the gates key off `serverStore.serverUrl` and `authStore.isAuthenticated`, clearing either value (e.g. logging out, or changing servers) automatically returns the user to the right screen — there are no imperative `navigate` calls for auth transitions.

On the authenticated tree, `useLanguageSync` runs so profile language can adopt into i18n after login. Global hosts (`GlobalAlertHost`, report FAB / sheet, server-join host, bot visibility reminder) sit at the navigator level.

`BotReminderHost` reads the profile once per app start and shows a sheet when the backend reports `bot_can_see_user: false`, reminders are on and there is no active snooze. It shows at most once per day in the user's timezone (AsyncStorage key `gt.botReminder.shownOn.<discordId>`), waits while the server-join sheet is open, and offers joining the GameTrace server, adding the bot, or a 7-day snooze saved through `updateSettings`. A missing or `null` field (older backend, unknown visibility) never shows it. Rules live in `utils/botReminder.ts` and match the web app.

## State (Zustand)

Each store is a small slice with its own concern; the server, auth, and settings stores persist to `AsyncStorage`.

| Store | Responsibility |
|-------|----------------|
| `serverStore` | Resolved API base URL. Persisted. Drives the first navigation gate. |
| `authStore` | Token + `isAuthenticated` (+ admin flag). Persisted. `logout()` is called on `401`. |
| `settingsStore` | Local preferences (timezone, dark-mode flag). Persisted. Timezone/language truth is also synced via profile APIs. |
| `gamesStore` | Cached library/game data where still used. |
| `sessionsStore` | Session lists and in-flight session state. |
| `localCoversStore` | Local cover-image overrides keyed by game. |
| `alertStore` | Queue of app-wide alerts (see [Alerts](#alerts)). |
| `reportStore` | In-app report sheet open state / context. |
| `serverJoinStore` | Post-auth “join Discord server” prompt state. |

## API layer

`api/client.ts` is a single shared Axios instance. A request interceptor reads `serverStore` and sets `config.baseURL` per request, then attaches `Authorization: Bearer <token>` from `authStore`. A response interceptor catches `401`, logs the user out, and — only if they were previously authenticated — surfaces a "session expired" alert.

`api/resolveServer.ts` turns user input into a usable base URL. It strips trailing slashes, probes `<host>/health` (expecting `{ status: "ok" }`), prefers `https://`, and falls back to `http://` reporting an `insecure` status the UI confirms before accepting. It returns one of `ok` / `insecure` / `unreachable` / `invalid`.

Per-domain modules (`auth`, `games`, `sessions`, `stats`, `profile`, `voice`, `health`, `reports`) wrap individual endpoints and return types from `types/api.ts`. The backend mounts everything under `/api/v1`; the full endpoint reference lives in the [backend docs](https://github.com/r-scibor/gametrace-backend/blob/main/docs/api.md).

## Hooks

Screen-facing hooks own data fetching and derived state so screens stay declarative:

- **Domain (`app/hooks`):** `useAuth`, `useDashboard`, `useGameStats`, `useRecentSessions`, `useVoiceRecord`, `useDiscordOAuth`
- **Preferences:** `useLanguage` / `useLanguageSync` in `app/hooks`; `useTimezone`, `useChangeServer` and `useBotReminderSetting` live next to Settings under `app/screens/`
- **Caching:** `useCachedFetch` — read-through AsyncStorage snapshots (`utils/cacheStorage`) with stale metadata for offline banners

## i18n

`app/i18n/index.ts` registers namespaces and hydrates language before the UI gates fully run. Resolution order (see `resolve.ts`): **profile language → cached `gt.lang` → device locale → `en`**. Product default when nothing is set is still **pl** in practice via device/cache defaults used in the app.

Catalogs live in `app/i18n/locales/{pl,en}/*.json`. A parity test keeps pl/en key trees aligned. Dates and collations use `intlLocale(i18n.language)` rather than hard-coded `'pl'`.

### Error messages

Backend `detail` strings are frozen English and never reach the UI raw. Session saves go through `sessionSaveError` (`app/utils/conflict.ts`): a full 409 opens `ConflictSheet`, which maps the overlap and lost update details to `common:conflict.*` copy via `conflictCopyKeys` (`app/utils/conflict.ts`, unknown details read as overlap). A 409 without a usable `conflicting_session` shows `common:conflict.incompleteMessage`. Known 422 bounds strings map to translated `sessions` copy via `boundsMessage`. Everything else goes through `apiErrorMessage`, which only logs the raw response in dev and returns the caller's translated fallback, with no status code prefix. Voice transcription picks its copy from the HTTP status (`transcribeErrorKey` in `VoiceScreen`: 429 quota, 400 and 422 unreadable recording, 502 and 503 processing failed, anything else send failed).

Settings language chips call `updateSettings({ language })` optimistically; timezone uses the same profile settings path. The bot reminder switch saves `bot_visibility_reminders_enabled` the same way and hides itself on a backend without that setting.

### Dashboard layout and typography

The Dashboard sizes its recent-sessions list from the screen, not from per-device constants. `useRecentSessions` fetches up to 12 completed or error sessions (`RECENT_LIMIT`). `DashboardScreen` measures the ScrollView viewport and the top edge of the list region (`onLayout`), and the space left is `viewport - listTop - LIST_BOTTOM_PADDING`. The list region itself is never measured, because a `flex: 1` region grows with its rows and would feed back into the row count.

`computeRecentLayout(available, count)` in `app/utils/dashboardLayout.ts` is pure. It shows as many rows as fit at the minimum row height (`ROW_MIN` 60 dp, 1 dp hairline gap), but never fewer than `MIN_VISIBLE_ROWS` (3) so a tiny screen scrolls instead of showing nothing. It then stretches the rows to fill the space, up to `ROW_MAX` (84 dp). So a short list on a tall screen gets taller rows, and a long list shrinks toward the minimum. Rows are flat (no card chrome), separated by a hairline divider. `coverSizeForRow` makes the cover nearly the full row height at a 3:4 portrait ratio, and `heroHeightFor(windowHeight)` scales the last-played hero between 112 and 148 dp.

Type sizes and spacing come from `app/theme/typography.ts` (`fs`, `capsLetterSpacing`, `radius`, `space`). Nothing on the Dashboard is smaller than `fs.xs` (12), and uppercase labels use letter spacing of 0.12em, matching the web `--fs-xs` and `--ls-caps` tokens. Small labels use `colors.text2`, because `colors.text3` is too dim at 12 to 14 dp. UI copy follows the web rule in `product-spec.md` section 10: no en or em dashes, middle dots, arrows or emoji. The empty value is `-`, session source is a text label (BOT or MANUAL), and `dashboardCopy.test.ts` guards the Dashboard strings and font sizes.

### Library and game detail

The Library has three tabs (My games, Review, Other). Review queries `GET /games?status=NEEDS_REVIEW`, the same as the web, and shows a one-line explanation; Other is `in_library=false`. Sort pills (Name, Playtime, Last played) are outlined, with orange text and border when active and no filled background. Tapping the active pill toggles asc/desc (`order` query param, sent only after an explicit toggle; defaults are asc for name, desc for the others, see `app/utils/librarySort.ts`) and shows a chevron. The game count sits under the controls and picks its form with `app/utils/plural.ts`, because Hermes can lack Polish `Intl.PluralRules` data.

Grid cells have no box: a full-width 3:4 cover (radius 8), a one-line 13 px title, and a 12 px meta line with playtime and last played (`app/utils/libraryMeta.ts`). The column count still adapts to width (`computeGrid`, target 190 dp per cell). Needs-review and hidden games get a small badge on the cover; the review mark is a vector icon (`app/components/icons/UiIcons.tsx`, `react-native-svg`; no icon font is installed).

Game detail uses a compact hero: a 120 dp cover next to the last-played line, title, and outlined tags (needs review, accepted, ignored), then the sessions / total / average row and a hairline-divided history with orange durations. Shared `common.eyebrow`, `common.label`, and `common.back` are 12 px with caps tracking; the eyebrow is plain GAMETRACE and back links carry no arrow (a vector chevron icon is used instead). Empty durations render as `-`.

### Session screens

Add session, Edit session and Voice share `app/components/ScreenHeader.tsx`: a GAMETRACE eyebrow, a title with a hairline and a short orange accent, and, when `onBack` is passed, a chevron back link above it. Date fields show `formatFieldDateTime` (`app/utils/dateFormat.ts`, for example `30 Nov, 19:39`, no seconds, localized month). `DateTimeSheet` uses vector chevrons, uppercase 12 px weekday labels and a plain orange filled selected day. `GamePicker` rows show a 32x42 cover with hairline dividers, group headers are 12 px caps in `colors.text2`. `ConflictSheet` and the shared `BottomSheet` keep descriptions and times at 12 px or more in `text2`.

Shared buttons and inputs (`app/theme/styles.ts`) use `radius.sm`, 13 px caps button text with `capsLetterSpacing` and `text2` for the secondary button. Edit session is flat: a larger 60x80 cover, hairline-separated start and duration, an orange duration and `-` for an empty value. Session copy has no dashes, arrows or symbols (`app/i18n/__tests__/sessionsCopy.test.ts`), and `sessionFontFloor.test.ts` scans the session files for font sizes below 12. Save, discard and recording behaviour is unchanged.

### Stats screen

Stats uses the shared `ScreenHeader` (GAMETRACE eyebrow, title, hairline, short orange accent) above the scroll area and has no extra bottom padding for the report button. The period selector and the developer/publisher toggle are outlined chips with orange text and border when active and no filled background. Sections are flat: a left caps label with a hairline, no boxed cards. Overview shows the large orange total with the period delta as `+52%` or `-19%`, a hairline row for average session and new games, and the longest-session record with a 3:4 cover. Game rows carry a 36x48 cover. The heatmap keeps its 7 day by 4 bucket grid and the trend keeps the neon line with tap to select, both without card boxes (`TREND_W` is the screen width minus the 20 dp content padding). Genres, themes and release decades share one thin bar row (name, bar, time) with no tag pills and no chevron glyphs, creator rows use `ChevronRightIcon`. Changing the period collapses both Show more lists and clears the selected heatmap cell and trend point.

Pure helpers live in `app/utils/statsFormat.ts` (hours, delta text, bucket labels with ` - ` ranges, company count plural key via `plural.ts`). Stats copy has no dashes, dots, arrows, `x` signs or symbols (`app/i18n/__tests__/statsCopy.test.ts`), Polish company counts have One/Few/Many/Other forms, and `statsFontFloor.test.ts` scans `StatsScreen.tsx` for fonts below 12, `text3`, positive letter spacing literals, banned glyphs and `bg2` card backgrounds.

### Settings, Trash and Delete account

Settings uses the shared `ScreenHeader` above the scroll area with no extra bottom padding. Sections are a left caps label with a hairline, rows are flat with hairline dividers and `text2` subtext at 12 px or more. Language is a pair of outlined chips (orange text and border when selected, no filled background), the admin marker and the timezone "change" action are plain colored caps text, and Delete account is an outlined warn chip. The timezone picker is a flat row with a hairline list and a color-only selected zone. Navigation rows use `ChevronRightIcon`, empty values render as `-`, and the footer joins the update id and API version with a comma. The server dialog keeps one `bg2` surface because it is a modal.

Trash and Delete account use `ScreenHeader` with the chevron back link. Trash rows have a 36x48 cover with hairlines, and the purge countdown picks `inDaysOne/Few/Many/Other` through `plural.ts`. Delete account is a hairline list under caps section labels, the type-to-confirm footer has an outlined danger button and keeps its keyboard lift and loading guards. Copy for these screens has no dashes, semicolons or symbols (`settingsCopy.test.ts`), and `settingsFontFloor.test.ts` scans the four files for small fonts, `text3`, positive letter spacing literals, banned glyphs and filled card backgrounds. Behaviour is unchanged.

## First-run, sign-in and deletion gate screens

Welcome, OfficialPolicy, CustomServer, AuthScreen and the Pending and Scheduled deletion screens follow the same flat direction as the tab screens.

- Shared pieces: `Wordmark` (logo, title, caps tagline, short orange rule) is used by Welcome, CustomServer and AuthScreen. `ScreenHeader` is used by OfficialPolicy, Pending and Scheduled; OfficialPolicy and CustomServer have a vector chevron back.
- Taglines are plain caps without decorative dashes: `TRACK WHAT YOU PLAY`, `CONNECT TO SERVER`, `WELCOME BACK` (pl equivalents in the locale files).
- Lists (policy points, deletion caveats, cancel instructions) are hairline rows, not bullets with dash glyphs.
- Type: 12px floor, `text2` for small text, caps tracking via `capsLetterSpacing`, no emoji or arrow glyphs in copy.
- Deletion status days use `pluralForm` with explicit `daysLeftOne/Few/Many/Other` keys.
- Behaviour is unchanged: setup stack only when `serverUrl` is unset, Auth when unauthenticated, Pending and Scheduled are exclusive RootNavigator branches.
- Guard tests: `app/i18n/__tests__/authCopy.test.ts` (copy scan and key parity) and `app/utils/__tests__/authFontFloor.test.ts` (font floor, text3, letter spacing, cards).

## Repo-wide style guard and state messages

`app/__tests__/repoGuard.test.ts` scans every locale file (en and pl) and every non-test source file under `app/`:

- Copy: no middle dots, en/em dashes, semicolons, arrows, `›`, `×`, decorative glyphs or emoji, and no spaced hyphen. Empty values are written as `-`.
- Style: no `fontSize` literal below 12, no positive `letterSpacing` literal (caps tracking comes from `capsLetterSpacing`), no glyph characters in code outside comments.
- `colors.text3` is allowed only for decorative glyphs and cover placeholders (`Cover`, `InfoButton`, the GameDetail cover letter). Readable text uses `text2`.
- Loading, empty and error messages share `common.stateText` (centered, muted `fs.sm`, no box) on Dashboard, Library, Trash and Stats. `ErrorBanner` and `StaleBanner` are flat: a short accent bar and text, no fill or border.
- Rows inside a section have no divider. Hairlines come only from section headers (Settings, Trash, Delete account, timezone list).

## Sheets, GameDetail backdrop and large font handling

- `BottomSheet` primary action (`primaryRow`) is flat: orange caps text between two hairlines. `ConfirmSheet` shows a destructive confirm in `colors.danger`. AlertSheet, ConflictSheet and BotReminderHost use the same row.
- The Dashboard pending errors banner is a short warn bar plus text, no fill, border or icon circle.
- Library search that matches nothing shows `empty.noResults` on every tab, instead of the tab's own empty text.
- `CoverBackdrop` puts a blurred, dimmed cover (expo-image `blurRadius`, no new native dependency) behind the GameDetail hero. A react-native-svg vertical gradient fades it into `colors.bg` so text keeps its contrast. It renders nothing without a cover.
- Large system fonts: the hero stat texts cap scaling with `maxFontSizeMultiplier` (1.1) so the big number and side stats never collide, and tab labels cap at 1.15 so the longest label stays on one line. No FAB clearance is added.

## Motion, press feedback and small screens

- `app/theme/motion.ts` holds the shared motion tokens: fade duration, press in and out durations, easing, the tab bar spring and the press scale. Only opacity and transform animate, always with the native driver, through core `Animated` (no reanimated). `useFade` and `useReduceMotionRef` live in `app/hooks/useFade.ts` and respect the OS reduce-motion setting.
- `FadeChip` crossfades the active state of period, role, sort and language chips like the tab bar does: an orange border layer and an orange text layer fade over the muted ones. Library tabs use the same layered label and an underline that fades in.
- `PressableScale` gives rows and covers a subtle scale and opacity press (Dashboard hero and recent rows, Library grid cells). It keeps the Pressable props, so `testID`, `disabled` and `onPress` behave as before.
- `refreshColors` (in `theme/styles.ts`) is spread into every `RefreshControl`: orange tint and spinner on `colors.bg3`.
- Narrow phones: below 400 dp wide the Dashboard hero hides the average session (`showHeroAvg`), because total, sessions and average no longer fit one row. Checked at 720x1280, 320 dpi.
- Add and Edit forms use the default Android resize behavior: with the keyboard open the Notes field and Save stay visible.

## Press feedback and skeleton loaders

Every tappable row (Dashboard, Library, Stats game, company and taste rows, GameDetail history, Trash, Settings) uses `PressableScale`, so press feedback is the same everywhere (scale `motion.pressScale`, opacity `motion.pressOpacity`). Heatmap cells and the "show more" links stay plain touchables on purpose. `repoGuard.test.ts` checks that the screens keep using it.

First loads with no cached data show flat placeholder shapes instead of a spinner. `app/components/Skeleton.tsx` has `SkeletonPulse` (one native-driver opacity loop per group, range and duration from `motion.skeleton`, skipped when reduce motion is on), `SkeletonBlock` (flat `colors.bg3`, no border) and `SkeletonRow` (3:4 cover plus two text lines). `app/components/skeletons.tsx` composes the Dashboard, Library grid and Stats layouts. They only appear while `useCachedFetch` reports `isLoading`, which is true only for a first fetch without a snapshot, so cached screens never flash them. Stats hides its real sections with `display: none` during that first load, which keeps the existing component tree untouched.

## First-load offline error and GameDetail title

When a first fetch fails with no cached snapshot, Dashboard, Library and Stats show one clean offline state: the usual screen header (Library keeps its tabs and sort chrome, Stats keeps the period chips), `ErrorBanner` (warn bar, connection label and one message), and a flat orange `TRY AGAIN` action from `common.actions.retry`. The empty-state copy ("No games to display", "No sessions in this period", "No data") is not shown underneath. Retry calls the existing refetch for that screen. While that no-snapshot error is visible, the screens also retry on their own: `useRetryOnReconnect` listens to `expo-network` (already in Expo Go for SDK 57) and refetches when the device becomes reachable, when the screen regains focus, or when the app returns to the foreground. Retries are single-flight, with exponential backoff from 2s to 30s after a failed auto-retry, so they cannot loop or spam the API. The `TRY AGAIN` button stays and is not gated by backoff. This does not change the empty-account `isEmpty` rules below. A later refresh failure that still has a snapshot can still show the banner on top of the existing content.

The empty-account sample preview (`useEmptyAccountStore.isEmpty`) is published by Dashboard only once both the dashboard summary and `useRecentSessions` hold a real snapshot (`recentsLastSync != null`, not just `initialData: []`), so a reconnect whose dashboard poll succeeds while recents are still a failed initial list leaves `isEmpty` undetermined and never shows sample data to a logged-in user. A successful recents list of `[]` is also not enough to publish `true` when the dashboard summary already shows history (`total_seconds_today` / `total_seconds_7d` / `total_seconds_30d` greater than 0, an active session, or pending errors). In that contradictory case the store stays undetermined, so Library and Stats keep their own error or empty UI instead of the sample banner, until recents refetch and the flag can resolve.

Opening GameDetail from the Dashboard last-played card, a recent session, or the active session now passes `gameName` and `coverImageUrl` through `openGameDetail`, so the header title is visible immediately. The screen also falls back to `sessions[0].game.primary_name` if the param was omitted.

## Offline read cache

Selected list/summary fetches go through `useCachedFetch`. On success, a snapshot is written under a dedicated AsyncStorage prefix. On failure, the last snapshot is returned with `isStale` so screens can show a `StaleBanner` instead of pretending the network is fine or showing a blank library. This is phase-1 read caching — not a full offline write queue.

## Theming

`theme/colors.ts` defines the palette — a dark base (`bg`…`bg4`), warm orange accent (`orange`), and muted text ramp (`text`…`text3`). `theme/fonts.ts` wires the Google fonts (Space Grotesk / DM Sans) loaded in `App.tsx`, and `theme/styles.ts` holds shared style fragments. There is no component library; UI is built directly from React Native `StyleSheet`. Settings no longer exposes a dark-mode control (dark-only product until a real light theme ships).

## Alerts

Native `Alert` is not used for app chrome. `alertStore` holds an alert/confirm queue; `GlobalAlertHost` (mounted once in `RootNavigator`) renders them as styled bottom sheets (`AlertSheet` / `ConfirmSheet`, built on `BottomSheet`). This lets non-React code (e.g. the Axios `401` interceptor) raise UI by calling `alertStore.getState().showAlert(...)`.

## Crash reporting (Sentry)

`@sentry/react-native` is initialized at module scope in `App.tsx` (`Sentry.wrap` on the default export). Config is intentionally lean: `enabled: !__DEV__`, `tracesSampleRate: 0`, `sendDefaultPii: false`, and `beforeSend` strips auth headers/bodies. DSN comes from `EXPO_PUBLIC_SENTRY_DSN` (set in `eas.json` for preview/production). Org/project live in the `app.json` plugin options; `SENTRY_AUTH_TOKEN` is an EAS secret for sourcemap upload only (never `EXPO_PUBLIC_`). User identity is set only in `authStore` (`login` / `logout` / persist rehydrate) as `{ id: discordId }` — never the username. Product feedback stays on the backend `/reports` path, not Sentry User Feedback.

## Versioning

Two numbers, deliberately from different sources, and both shown in the Settings footer as `GAMETRACE v<version> (<build>)`.

- **`expo.version`** (`app.json`) — the marketing version. `appVersion()` reads it via `expo-constants`, which resolves against the **currently loaded manifest**, so an OTA update carries its own version. Bump **minor** for a new binary, **patch** for an OTA fix.
- **`versionCode`** — the Android build number, owned entirely by EAS (`appVersionSource: "remote"` in `eas.json`) and auto-incremented per build. `buildNumber()` reads it via `expo-application`, which reports the **installed binary**, not the manifest. Never hand-edit it, and never reintroduce `android.versionCode` to `app.json` — a literal there is ignored for versioning but still lands in the manifest, where `Constants.expoConfig` would report it as truth.

The split is the point: `v0.5.1 (10)` means "JS bundle 0.5.1 running on binary 10", which is enough for a tester to report and for us to locate the exact code.

**Bumping `expo.version` invalidates OTA delivery to existing binaries.** `runtimeVersion` uses the **fingerprint** policy, and the app config is part of what the fingerprint hashes. Measured against the `0.4.3+10` build:

| Tree state | Fingerprint |
|---|---|
| `0.4.3` — as built | `df9faf9c…` |
| `0.5.0` | `1a90de29…` |

So a version bump means `eas update` produces a bundle the installed app will not accept. It fails **silently**: the publish succeeds and reaches nobody. Treat a version bump as part of the same change-set as a new build, never as an OTA. This is the fingerprint policy working as intended — it is what stops an OTA shipping JS that assumes native code the binary lacks.

**Check compatibility with `eas fingerprint:compare`, not the bare CLI:**

```bash
eas fingerprint:compare --build-id <build-id>
```

It reports match/differ against a real build and prints the offending config diff. Do **not** use `npx @expo/fingerprint .` for this — it computes different hashes from EAS (which fingerprints on its builder, post-prebuild, with remote versioning resolved), so it will report a mismatch against a perfectly compatible build and send you chasing a problem that does not exist.

Preview APKs are built on EAS (`eas.json` profile `preview`) and published by the `workflow_dispatch` job in `.github/workflows/ship-preview-apk.yml` on a self-hosted runner that can write the file nginx serves. Pushing `main` does not publish.

## Testing

Jest with `jest-expo` and `@testing-library/react-native`. Tests sit in `__tests__/` folders beside the code under test and cover API modules, stores, hooks (including language and cache), screens, i18n parity/resolve, and navigation smoke. Run with `npm test`.
