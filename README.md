# ProudGeonZer0QuizX1 — Upgraded V1

## Run
Open `index.html` in a modern browser, or serve this folder with a local/static web server.

## Structure
- `index.html` — application markup
- `css/style.css` — responsive layout, themes, and animation styles
- `js/app.js` — home screen, modal, theme, navigation, and statistics logic
- `js/loader.js` — isolated loading controller with a 10-second minimum display
- `js/core/store.js` — centralized player state, persistence, migration, and safe reset
- `js/core/fullscreen.js` — hybrid fullscreen: native API with CSS immersive fallback
- `js/data/questions.js` — static question bank (25 questions, 5 categories)
- `js/game/quiz-engine.js` — pure quiz/scoring logic, no DOM
- `js/systems/play.js` — quiz UI, timer, and result recording
- `tests/loader.test.cjs` — dependency-free regression suite
- `.github/workflows/test.yml` — CI running syntax checks and the suite

## Loader contract
- The loader stays visible for at least 10 seconds from its actual start time while the application initializes normally in the background.
- `js/app.js` publishes `window.PGZX1App` (`loaded`, `ready`, `error`) and dispatches `pgzx1:app-ready` only after theme and player-statistics initialization succeed. `pgzx1:app-error` reports a failed initialization.
- On the normal path, the loader hides only after the minimum duration and a successful `pgzx1:app-ready` signal. Resource `load`/fallback events never count as application readiness, and progress never reaches 100% before that signal.
- Keep `js/app.js` before `js/loader.js` (both `defer`) so the loader can distinguish a loaded application from a script that failed to load.
- `pgzx1:app-ready` carries `detail: { theme, steps }` describing what actually initialized, so game modules can react to real state instead of guessing.
- The loader emits `pgzx1:loader-complete` once the shell is ready to play, and `pgzx1:loader-error` with `detail: { message }` when initialization fails. Both fire after the hide begins.

## Accessibility and no-JS behaviour
- The live region is scoped to the status line only, so a screen reader announces roughly three state changes instead of every animation frame. The percent readout is decorative (`aria-hidden`).
- `aria-valuenow` is reported in 10-point steps, giving assistive technology 11 updates instead of about 600.
- With JavaScript disabled, a `<noscript>` rule hides the loader so the home screen is never blocked by a permanent overlay.

No external libraries or package installation are required by the supplied V1 project.

## Tests
Run the dependency-free Node.js test harness:

```
node tests/loader.test.cjs
```

It uses a deterministic fake clock and mocked DOM to verify loader timing, readiness gating, duplicate-completion protection, reduced motion, themes, statistics, and quiz integration events. A real-browser/device test is still required for visual and end-to-end verification.

## Data store
`window.PGZX1Store` is the single writer for persisted player state (key `pgzx1_player_v1`, schema v1).

API: `getState`, `getStats`, `setTheme`, `updateSettings`, `updateProfile`, `recordResult`, `recordAchievements`, `recordCollection`, `resetProgress`, `exportState`, `subscribe`, `isMemoryOnly`.

- Stats are **derived** from recorded results, never stored twice.
- Achievement and collection writes are idempotent.
- A legacy `pgzx1_home_theme` key is migrated automatically.
- If `localStorage` is unavailable or full, the store continues in memory and reports `isMemoryOnly()`.

## Play system
Five modes share one engine: Classic (10 Q), Timed (10 Q / 15s), Practice (5 Q), Survival (20 Q / 10s), Random (10 Q).

`window.PGZX1QuizEngine` is pure logic — no DOM — so scoring is unit-tested directly:
`createSession`, `current`, `isLast`, `answer`, `advance`, `summarize`, `end`.

Scoring: 100 points and 10 XP per correct answer, +5 per best streak. Running out of time counts as a wrong answer. A question can only be answered once, and a session cannot be scored twice.

Finished runs are written through `PGZX1Store.recordResult()`, which updates stats, best score, and history in one place. Abandoned runs with no answers are never recorded.

## Fullscreen
`window.PGZX1Fullscreen` gives one control two layers:

1. **Native fullscreen** via `requestFullscreen()` when the browser allows it.
2. **Immersive CSS mode** (`html.pgzx1-immersive`) applied first and unconditionally.

Immersive mode is what makes fullscreen work everywhere — inside a cross-origin iframe without `allow="fullscreen"`, and on iOS Safari, where the Fullscreen API is unavailable. When native fullscreen is blocked, the player still gets a fullscreen screen rather than a dead button.

Controls: a button at the top of the loading screen, and a toggle in the quiz header. Both stay in sync through `pgzx1:fullscreen-change`. Leaving native fullscreen with Esc or the Android back gesture clears immersive mode too.

The timed-mode clock pauses while the tab is hidden, so backgrounding the app cannot drain a player's remaining time.
