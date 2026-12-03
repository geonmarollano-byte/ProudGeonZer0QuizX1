# Upgrade 1.0 Proposal — Loading Screen

**Project:** ProudGeonZer0QuizX1
**Scope:** Loading screen only
**Status:** Proposal — not implemented
**Baseline:** `main` @ `72c4649` (PR #1 merged: "Enforce 10s minimum loader with app-ready gating")
**Author:** Arena Agent

---

## 1. Executive summary

The loading screen is already in a solid state. The 10-second minimum display, the application-ready handshake, and honest progress were shipped and merged in PR #1. What remains is a set of **reliability and accessibility hardening items** that the current implementation does not yet cover.

This proposal defines **Upgrade 1.0 = the loading screen reaching "trustworthy and accessible under adverse conditions."** It is deliberately narrow. No home-screen, quiz, theme, or statistics work is included.

Of the eleven items below, three are genuine defects in the merged code, not polish:

| # | Finding | Severity | Evidence |
|---|---|---|---|
| 1 | No `noscript` path — with JavaScript disabled the loader is permanent | **High** | Static `<div>` in `index.html:16`; only JS removes it |
| 2 | Screen-reader announcement storm — `role="status"` wraps a live region updating every animation frame | **High** | `index.html:16` root has `role="status"` + `aria-live="polite"`; percent and quote both inside it |
| 3 | Failsafe cannot distinguish "slow download" from "broken script" | Medium | `js/loader.js:231` keys off `window.PGZX1App?.loaded` presence only |

The remaining eight are accepted-design trade-offs or identified hardenings, documented in Section 5.

**Recommendation:** approve Findings 1–3 as P0 (they are small, contained, and testable), and treat the rest as optional P1/P2 in the same release or defer them.

---

## 2. Scope

### In scope
- `index.html` — the loader block only (lines 15–64)
- `css/style.css` — `.pg-loader` rules and the reduced-motion block
- `js/loader.js` — the loading controller
- `tests/loader.test.cjs` — new cases
- `README.md` — loader contract additions

### Explicitly out of scope
- Quiz engine, question data, game modes
- Leaderboard, achievements, profile, notifications, progress panels
- Theme system and theme persistence
- Home-screen layout, navigation, modals
- `js/app.js` beyond the readiness handshake it already emits
- Any build tooling, bundler, framework, or external dependency

---

## 3. Current state (as merged)

| Behaviour | Implementation | Location |
|---|---|---|
| 10s floor from actual start | `MIN_DISPLAY_MS = 10000`, measured from `performance.now()` in `start()` | `js/loader.js:9`, `:115-119` |
| Hide requires readiness **and** minimum | `finish()` → `scheduleCompletion()` → `scheduleAtMinimum(finalize)` | `js/loader.js:139-160` |
| Slow init is never cut off | `remaining = Math.max(0, MIN_DISPLAY_MS - elapsed)` | `js/loader.js:117` |
| Honest progress | 40% resource cap, 95% app cap, hard 99% ceiling, 100% only in `finalize()` | `js/loader.js:162-186` |
| Failure never claims success | `finalizeFailure("LOADING INCOMPLETE")` | `js/loader.js:103-113` |
| Missing app released, not hung | 10s failsafe when `window.PGZX1App.loaded` absent | `js/loader.js:231-239` |
| Duplicate protection | `finished` / `failed` / `completionScheduled` / `finalized` | `js/loader.js:139-160` |
| Frozen public API | `start`, `finish`, `setProgress`, `setStatus` | `js/loader.js:274-279` |
| Hide transition | `.loader-hidden` → 0.7s CSS fade → remove at 800ms | `css/style.css:940`, `js/loader.js:108` |
| Reduced motion | JS skips the progress animation; CSS disables descendant animation | `js/loader.js:43-45`, `css/style.css:1268-1275` |
| Verified by | 16 automated tests, fake clock + mocked DOM | `tests/loader.test.cjs` |

The baseline is sound. Upgrade 1.0 does not rework any of the above; it closes the gaps below.

---

## 4. Findings

### Finding 1 — No `noscript` fallback (P0)

The loader is static markup. Every path that hides it lives in `js/loader.js`. If JavaScript is disabled, blocked by an extension, or fails to parse, the user sees `INITIALIZING GAME...` at 0% forever, with no way past it.

This is the one scenario where the loader becomes the permanently visible element the original brief explicitly warned against.

**Proposed change** — `index.html`, inside `<noscript>` in `<head>`:

```html
<noscript>
  <style>
    #pgzx1-loader { display: none !important; }
  </style>
</noscript>
```

**Rationale:** pure CSS, zero runtime cost, no JS dependency, and it cannot fire when JS is working. Two lines.

**Risk:** none. It only applies when scripting is unavailable.

---

### Finding 2 — Screen-reader announcement storm (P0)

`index.html:16` puts `role="status"` and `aria-live="polite"` on the **loader root**. Everything inside becomes a live region:

- `#loader-percent` updates on **every animation frame** (~60/s)
- `#loader-quote` rotates **every 3 seconds**
- `#loader-progress-fill` rewrites `aria-valuenow` on every frame

A screen reader on a polite live region will queue and read these updates. The result is continuous, unintelligible narration for the full 10+ seconds — the exact opposite of the accessibility intent, and worse for reduced-motion users who are most likely to rely on assistive tech.

**Proposed change** — narrow the live region to the one thing that carries meaning:

```html
<!-- root: no role, no aria-live -->
<div id="pgzx1-loader" class="pg-loader" aria-label="Loading Proud Geon Quiz">

  <!-- status line becomes the only live region -->
  <div class="loader-status" role="status" aria-live="polite">
    <span class="loading-dot" aria-hidden="true"></span>
    <span id="loader-status-text">INITIALIZING GAME...</span>
  </div>

  <!-- decorative / numeric output: silent -->
  <strong id="loader-percent" aria-hidden="true">0%</strong>
  <div class="loader-progress-fill" id="loader-progress-fill"
       role="progressbar" aria-label="Application loading progress"
       aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div>
```

Plus one small JS change: throttle `aria-valuenow` writes to 10-point steps instead of every frame, so assistive tech gets 10 meaningful updates rather than 600.

**Rationale:** the status text changes 3 times total (`INITIALIZING GAME...` → `PREPARING YOUR EXPERIENCE...` → `WELCOME TO PROUD GEON!`). That is exactly the information a non-visual user needs, and it is now the only thing announced.

**Risk:** low. Purely additive attributes; visual output is unchanged. Requires updating the harness selectors that assert on `loader-percent` ancestry.

---

### Finding 3 — Failsafe cannot distinguish "slow download" from "failed script" (P1)

`js/loader.js:231` arms a 10-second timer when `window.PGZX1App?.loaded` is missing. On a very slow mobile connection, `js/app.js` may still be downloading at 10 seconds and would be declared `LOADING INCOMPLETE` on a perfectly healthy page. Conversely, a genuine parse error is only noticed after the full 10 seconds.

**Proposed change** — distinguish the two cases with the smallest possible surface:

1. Add `onerror` to the script tag in `index.html`:
   ```html
   <script src="js/app.js" defer
           onerror="window.PGZX1AppError = 'app.js failed to load'"></script>
   ```
2. In `start()`, if `window.PGZX1AppError` is set → fail immediately (no 10s wait).
3. If it is **not** set and the script has not yet executed, extend the grace window to `MAX_APP_SCRIPT_WAIT_MS = 20000` rather than 10000, so slow-but-alive downloads are not punished.

**Rationale:** a definite failure is now instant; an ambiguous one gets a fairer deadline. Both paths still end in `LOADING INCOMPLETE`, never false success.

**Risk:** low-medium. The `onerror` attribute is the only markup addition outside the loader block — a reviewer should confirm it satisfies the "loading screen only" boundary. If that boundary is strict, the alternative is a `MutationObserver` on `window.PGZX1App`, which is more code for less certainty.

---

### Finding 4 — Critical loader CSS is render-blocking-dependent (P2)

`css/style.css` is ~1,300 lines. The loader markup is at the top of `<body>`, but its styling arrives with the full stylesheet. On a slow connection the user can briefly see the **unstyled** loader — an unstyled `PG` heading and raw percentage — before it settles.

**Proposed change:** inline ~25 lines of critical loader CSS in `<head>` (layout, `position: fixed`, background, centering), and keep the full stylesheet as the progressive enhancement.

**Rationale:** eliminates the unstyled flash without touching the design.

**Risk:** medium — duplicated declarations must stay in sync with `css/style.css`. Only worth doing if the unstyled flash is actually observed on a throttled connection. **Recommend deferring** until measured.

---

### Finding 5 — Reduced motion still runs the hide transition (P2)

`css/style.css:1268` disables animation and transition on `.pg-loader *` — descendants. The 0.7s fade is declared on `.pg-loader` **itself**, so reduced-motion users still get an opacity transition they asked not to have.

**Proposed change:**

```css
@media (prefers-reduced-motion: reduce) {
  .pg-loader,
  .pg-loader *,
  .pg-loader *::before,
  .pg-loader *::after {
    animation: none !important;
    transition: none !important;
  }
}
```

**Rationale:** one selector addition. The loader still displays for the full 10 seconds and still requires readiness — only the transition is removed, which is precisely what the preference requests. Note the JS removal delay (800ms) intentionally exceeds the fade (700ms); with no fade, hiding is effectively instant, which is correct.

**Risk:** none.

---

### Finding 6 — Timing constants are duplicated across three files (P2)

`350` (`HIDE_DELAY_MS`) and `800` (node removal) live in `js/loader.js`; `0.7s` lives in `css/style.css`. The 800 > 700 relationship is load-bearing but enforced only by convention.

**Proposed change:** expose the CSS duration as a custom property and read it once in JS, or simply add a comment in both files stating the invariant. **Recommendation: a comment, not a mechanism.** Introducing a CSS-variable read into the loader adds failure modes for a cosmetic benefit.

---

### Finding 7 — Progress caps are policy, not measurement (Accepted)

The 40% / 95% / 99% ladder reflects readiness state, not bytes loaded or steps completed. This is intentional and documented. Recommending a change here would mean inventing finer-grained milestones that the application does not currently report.

**Proposed change:** none. Optionally, `pgzx1:app-ready` may carry `detail: { steps: [...] }` in a future release, letting the status line name the completed step. Deferred — it is only worth building when there are real async initialization steps to report.

---

### Finding 8 — No production timing evidence (P1)

The 10-second floor is verified only by a fake clock. There is no way to confirm from a real device that the loader actually stayed up 10 seconds.

**Proposed change:** opt-in, zero-cost instrumentation behind a flag:

```js
if (window.PGZX1_DEBUG_LOADER) {
  performance.mark("pgzx1:loader-start");
  // ... at finalize
  performance.mark("pgzx1:loader-hidden");
  performance.measure("pgzx1:loader-visible",
    "pgzx1:loader-start", "pgzx1:loader-hidden");
}
```

**Rationale:** `performance.measure` entries appear in DevTools and Lighthouse traces. No network calls, no storage, no third-party analytics, no cost when the flag is off.

**Risk:** none. This is the item that converts "we believe it waits 10s" into "we measured it waiting 10s on a real device."

---

### Finding 9 — Background-tab throttling (Accepted, document only)

`setTimeout` and `requestAnimationFrame` are throttled or suspended in background tabs and some Android battery-saver modes. The elapsed math uses `performance.now()`, so `remaining` recomputes correctly on resume — the loader will not over-stay by its own logic — but the observed pause can exceed 10 seconds.

**Proposed change:** none in code. Add one README line stating this is expected browser behaviour, so it is not re-reported as a bug.

---

### Finding 10 — `js/app.js` must load before `js/loader.js` (Accepted, document only)

If the order is reversed, the failsafe fires on a healthy page. The README already states this; it cannot be enforced in code without restructuring script loading.

**Proposed change:** none beyond the existing documentation. Optionally add an HTML comment beside the two script tags.

---

### Finding 11 — Harness blind spots (P1)

The suite reimplements the DOM, so it cannot catch CSS, layout, real event ordering, or the accessibility issues in Finding 2. Current coverage is 16 cases, all logic-level.

**Proposed change:** add six cases in the same dependency-free style:

| New test | Guards |
|---|---|
| `noscript` style present in `index.html` | Finding 1 |
| root element has no `role`/`aria-live` | Finding 2 |
| `aria-valuenow` written at most 11 times over 10s | Finding 2 |
| `window.PGZX1AppError` fails the loader immediately | Finding 3 |
| slow-download path waits 20s, does not fail at 10s | Finding 3 |
| reduced-motion CSS covers `.pg-loader` itself | Finding 5 |

Target: **22/22 passing**.

---

## 5. Proposed deliverables

### P0 — required for 1.0

| # | Change | Files | Est. |
|---|---|---|---|
| 1 | `<noscript>` loader suppression | `index.html` | S |
| 2 | Live-region narrowing + throttled `aria-valuenow` | `index.html`, `js/loader.js` | S |
| 3 | Script `onerror` + 20s ambiguous-grace | `index.html`, `js/loader.js` | M |
| 11 | Six new regression tests | `tests/loader.test.cjs` | M |

### P1 — recommended, cuttable

| # | Change | Files | Est. |
|---|---|---|---|
| 8 | Opt-in `performance.mark`/`measure` | `js/loader.js` | S |

### P2 — defer until observed in the field

| # | Change | Files | Est. |
|---|---|---|---|
| 4 | Inline critical loader CSS | `index.html`, `css/style.css` | M |
| 5 | Reduced-motion covers `.pg-loader` | `css/style.css` | S |
| 6 | Timing-constant invariant comment | `js/loader.js`, `css/style.css` | S |

S ≈ under 20 lines, M ≈ 20–60 lines.

---

## 6. Acceptance criteria

Upgrade 1.0 is complete when **all** of the following hold:

1. With JavaScript disabled, the loader is not visible at any point.
2. With a screen reader active, exactly three status changes are announced during a normal load — not continuous percent narration.
3. `aria-valuenow` is written at most 11 times across a 10-second load.
4. A blocked `js/app.js` produces `LOADING INCOMPLETE` immediately, not after 10 seconds.
5. A throttled-but-succeeding `js/app.js` that arrives at 15 seconds still yields a successful load, not a failure.
6. `node tests/loader.test.cjs` reports **22/22 passing**.
7. `node --check` passes for `js/loader.js` and `js/app.js`.
8. The frozen `window.PGZX1Loader` API is byte-identical in shape: `start`, `finish`, `setProgress`, `setStatus`.
9. The 10-second floor, readiness gating, progress caps, and failure paths are unchanged in behaviour — verified by the existing 16 tests continuing to pass unmodified.
10. No new dependency, no build step, no network request, no storage write introduced.

Criterion 9 is the guard against scope creep: if an existing test needs its expectations changed, the change has exceeded the loading screen's contract.

---

## 7. Manual verification (required, cannot be automated here)

No browser runtime exists in this environment. Before 1.0 ships, verify on Chrome desktop and one Android device:

1. Loader visible within one frame of page paint; no unstyled flash.
2. Loader remains on screen for ≥10s; progress advances smoothly and never shows 100% before the welcome message.
3. Fade to home screen completes; loader node is gone from the DOM afterwards.
4. With OS "reduce motion" enabled: no ring rotation, no fade, loader still present for the full 10s.
5. With JS disabled: page renders normally, no loader.
6. With a screen reader: three announcements, no percent spam.
7. Throttle `js/app.js` to ~15s in DevTools: loader waits, then completes successfully.
8. Block `js/app.js` entirely: `LOADING INCOMPLETE` appears promptly, never 100%.
9. Console is free of runtime errors.
10. `performance.measure("pgzx1:loader-visible")` with the debug flag reports ≥10000ms.

---

## 8. Risks and rollback

| Risk | Mitigation |
|---|---|
| Attribute changes break a harness selector | Harness is in-repo and runs in CI-able form; run it before committing |
| `onerror` inline attribute is judged out of scope | Drop to `MutationObserver`, or defer Finding 3 to 1.1 |
| Inline critical CSS drifts from `css/style.css` | Finding 4 is P2 and deferred; if adopted, add a comment cross-reference |
| Screen-reader change regresses visual layout | Attribute-only; no layout properties touched |

**Rollback:** each item is an independent, small commit. `git revert <sha>` on any single commit restores prior behaviour without affecting the others. The 10-second gate from PR #1 is untouched by every item in this proposal, so rollback cannot compromise the primary requirement.

---

## 9. Non-goals

To be explicit, 1.0 will **not**:

- Add, remove, or restyle any visual element of the loader
- Change the 10-second minimum, the readiness gate, or the progress caps
- Modify quotes, branding, themes, or the home screen
- Introduce a framework, bundler, or dependency
- Add analytics, cookies, or network telemetry
- Change how the application initializes

---

## 10. Recommendation and decision requested

Approve **Findings 1, 2, 3, and 11** as Upgrade 1.0, with Finding 8 optional. That is a focused release: two genuine defects (permanent loader without JS, announcement storm), one reliability hardening (script failure detection), and the regression tests that lock all three in place.

Findings 4, 5, and 6 can ship opportunistically or be deferred to 1.1 without affecting the release's integrity.

**Decision needed:**

- [ ] Approve P0 as listed
- [ ] Include Finding 8 (timing instrumentation)
- [ ] Defer all to 1.1
- [ ] Revise scope

Once approved, the smallest-first order is: Finding 1 (two lines) → Finding 5 (one selector) → Finding 2 (attributes + throttle) → Finding 11 (tests) → Finding 3 (the only medium-risk item).
