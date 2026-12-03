# FINAL PLAN — Upgrade 1.0: Loading Screen Only

**Project:** ProudGeonZer0QuizX1
**Scope:** Loading screen only. Nothing else.
**Baseline:** `main` @ `72c4649` / branch `arena/5318917b-proudgeonzer0quizx1` @ `69012b0`
**Status:** AWAITING YOUR APPROVAL — no code changed yet
**Verified:** 16/16 tests passing on current code

---

## 0. Read this first — two corrections to my earlier proposal

An honest audit requires retracting claims that the code does not support. Two findings from
`LOADING_SCREEN_UPGRADE_1.0.md` are **weaker than I stated**:

### Retraction 1 — Finding 3 ("slow download punished at 10s") is **wrong**

I claimed a slow `js/app.js` download would trigger `LOADING INCOMPLETE` at 10 seconds. It
cannot. Both scripts are `defer`, and **deferred scripts execute in document order**:

```html
<script src="js/app.js"    defer></script>   <!-- line 265 -->
<script src="js/loader.js" defer></script>   <!-- line 266 -->
```

`js/loader.js` **cannot execute until `js/app.js` has executed.** If the download is slow, both
are delayed together and the loader simply starts later — `startTime` is captured at that point,
so the 10-second floor is still honoured.

Therefore the failsafe can only fire for the cases it is actually meant for:

| Scenario | `window.PGZX1App.loaded` when loader runs | Failsafe result |
|---|---|---|
| Slow network | `true` (app.js already executed) | Not armed — correct |
| `js/app.js` 404 / blocked | `undefined` | Fires at 10s — correct |
| `js/app.js` parse error | `undefined` | Fires at 10s — correct |
| `js/app.js` throws at top level | `true` (assignment is line 13, before the throw) | Not armed; `pgzx1:app-error` handles it — correct |

**Consequence:** I withdraw the 20-second grace extension. It would have been wrong, and it would
have broken the existing test `missing app script releases loader without success`, which correctly
asserts failure at exactly 10 000 ms.

### Retraction 2 — Finding 5 ("fade still runs for reduced-motion users") is **already handled**

`css/style.css:888` applies a **global** reduced-motion rule:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}
```

`*` matches `.pg-loader` itself, so its 0.7s fade is already reduced to 0.01ms. My finding was
based on reading only the second, more specific block at line 1268. **There is no user-facing
defect here.** What remains is cosmetic consistency, downgraded to P2 in this plan.

**Net effect:** two of the eleven findings were overstated. What follows is only what the code
actually supports.

---

## 1. Confirmed defects (the reason this upgrade exists)

### Defect A — With JavaScript disabled, the loader is permanent (Severity: High)

`grep -c noscript index.html` → **0**

The loader is static markup (`index.html:16`). Every code path that hides it lives in
`js/loader.js`. With JavaScript disabled, blocked by an extension, or failing to parse, the user
sees a fixed, full-screen `INITIALIZING GAME...` at **0% forever** with no way past it.

This directly violates the standing requirement: *no permanently visible loaders.*

### Defect B — Screen-reader announcement storm (Severity: High)

`index.html:16` places the live region on the **loader root**:

```html
<div id="pgzx1-loader" class="pg-loader" role="status" aria-live="polite" aria-label="...">
```

Everything inside inherits that live region. That includes:

- `#loader-percent` — rewritten on **every animation frame** (~60×/second), via
  `js/loader.js:52` inside `setProgress()`
- `#loader-progress-fill` — `aria-valuenow` rewritten on **every frame**, same line
- `#loader-quote` — rotated every **3000 ms** by `rotateQuotes()`

A polite live region queues these updates. The result is continuous, unintelligible narration for
the entire 10+ seconds — the exact opposite of the accessibility intent, and worst for
reduced-motion users, who are the most likely to depend on assistive technology.

---

## 2. Exact changes

Four items. Total: **3 files, ~28 changed lines.** No new dependency, no build step, no network
request, no storage write.

---

### CHANGE 1 — `<noscript>` suppression · `index.html`

Fixes Defect A. Two lines of CSS, zero runtime cost, cannot fire while JS works.

**Location:** insert after line 10 (`<link rel="stylesheet" …>`), before `</head>`.

```diff
@@ -8,6 +8,11 @@
   <meta name="description" content="ProudGeonZer0QuizX1 - Challenge your knowledge.">
   <title>ProudGeonZer0QuizX1</title>
   <link rel="stylesheet" href="css/style.css">
+  <noscript>
+    <style>
+      #pgzx1-loader { display: none !important; }
+    </style>
+  </noscript>
 </head>
 <body>
```

**Why CSS and not JS:** a `<noscript>` script would require JS to run, which is precisely what is
unavailable. Only markup and CSS work here.

**Behaviour with JS disabled:** the loader is not rendered; the home screen `.app-shell` renders
normally. The user is never trapped.

**Risk:** none. Applies only when scripting is unavailable.

---

### CHANGE 2 — Narrow the live region · `index.html`

Fixes Defect B, part 1. Attribute-only: **zero visual change.**

```diff
@@ -13,7 +13,7 @@
 <!-- PROUD GEON LOADING SCREEN -->
-<div id="pgzx1-loader" class="pg-loader" role="status" aria-live="polite" aria-label="Loading Proud Geon Quiz">
+<div id="pgzx1-loader" class="pg-loader" role="region" aria-label="Loading Proud Geon Quiz">
@@ -27,7 +27,7 @@
       <div class="energy-ring">
         <div class="energy-inner">
           <span class="energy-symbol">✦</span>
-          <strong id="loader-percent" aria-label="Loading progress">0%</strong>
+          <strong id="loader-percent" aria-hidden="true">0%</strong>
         </div>
       </div>
     </div>
@@ -34,8 +34,8 @@
-    <div class="loader-status">
-      <span class="loading-dot"></span>
+    <div class="loader-status" role="status" aria-live="polite">
+      <span class="loading-dot" aria-hidden="true"></span>
       <span id="loader-status-text">INITIALIZING GAME...</span>
     </div>
```

**Result:** the only announced content is the status line, which changes **three times** in total:

| When | Text |
|---|---|
| Loader start | `INITIALIZING GAME...` |
| Page resources ready | `PREPARING YOUR EXPERIENCE...` |
| Verified app ready | `WELCOME TO PROUD GEON!` |

Three meaningful announcements instead of ~600. The percent readout becomes decorative
(`aria-hidden`), which is correct — it duplicates the progress bar's value exactly.

**Why `role="region"` and not nothing:** a bare `<div>` with `aria-label` exposes no accessible
name to assistive tech. `region` provides a valid, named landmark so the loader is identifiable
without being chatty.

**Not using `aria-busy`:** `aria-busy="true"` on an ancestor **suppresses** live-region
announcements until cleared — it would silence the very status updates we want. Deliberately
excluded.

**Risk:** low. Attribute-only; no layout or style properties touched.

---

### CHANGE 3 — Throttle `aria-valuenow` · `js/loader.js`

Fixes Defect B, part 2. Even outside the live region, rewriting `aria-valuenow` 600× is wasteful
and some screen readers poll it. Report in 10-point steps: **11 meaningful writes instead of ~600.**

```diff
@@ -38,6 +38,8 @@
   let startTime = 0;
   let quoteIndex = 0;
+  let lastAnnouncedStep = -1;
 
   const reducedMotion = Boolean(
@@ -49,12 +51,21 @@
   function setProgress(value) {
     const progress = Math.max(0, Math.min(100, Math.round(value)));
     const percent = get("loader-percent");
     const fill = get("loader-progress-fill");
 
     if (percent) percent.textContent = `${progress}%`;
     if (fill) {
       fill.style.width = `${progress}%`;
-      fill.setAttribute("aria-valuenow", String(progress));
+
+      // Assistive technology needs coarse progress, not per-frame updates.
+      // Report in 10-point steps so a screen reader gets 11 changes instead
+      // of roughly 600, while the visible bar keeps animating smoothly.
+      const step = Math.floor(progress / 10) * 10;
+      if (step !== lastAnnouncedStep) {
+        lastAnnouncedStep = step;
+        fill.setAttribute("aria-valuenow", String(step));
+        fill.setAttribute("aria-valuetext", `${step}%`);
+      }
     }
   }
```

**Visible behaviour:** unchanged. The text readout and bar width still update every frame at full
precision; only the assistive-technology value is coarsened.

**`finalize()` still reports 100:** `setProgress(100)` → `step = 100`, a new value, so it is
announced. The success state is never hidden from AT.

**Risk:** none. Purely an accessibility-value refinement.

---

### CHANGE 4 — Reduced-motion self-coverage (cosmetic, P2) · `css/style.css`

Not a user-facing defect (see Retraction 2 — the global rule at line 888 already covers
`.pg-loader`). This only makes the intent explicit at the selector that owns the fade.

```diff
@@ -1268,6 +1268,7 @@
 @media (prefers-reduced-motion: reduce) {
+  .pg-loader,
   .pg-loader *,
   .pg-loader *::before,
   .pg-loader *::after {
     animation: none !important;
     transition: none !important;
   }
 }
```

**Risk:** none. **You may drop this item entirely** without affecting the release — it changes no
observable behaviour today. Included only so the specific selector states its own intent.

---

## 3. On "interactive, fun, enjoyable" — what I will and will not do

Your requirement matters, and it conflicts with a naive reading of "make it fun." Here is my
judgement, stated plainly so you can overrule it:

### What I will NOT do

| Idea | Why rejected |
|---|---|
| "Skip" button | Breaks the 10-second floor you explicitly required. Reliability beats convenience. |
| Fake stage names ("LOADING QUIZ DATA…") | There is no quiz data. This is fabricated progress — the exact failure mode this project was built to remove. |
| Faster/more elaborate animation | Adds GPU work on Android for no informational gain. Current ring + quotes already read as polished. |
| Sound effects | Unsolicited audio is a usability defect, and autoplay is blocked on mobile anyway. |
| Confetti / easter eggs on the loader | Delays the first meaningful screen. The home screen is where delight belongs. |

### What I will do instead

The loader already has the right "fun" ingredients — branding, an energy ring, rotating quotes,
`RISE • LEARN • CONQUER`. My contribution to enjoyment is **not** adding more, it is making the
wait feel **honest and short**:

1. **Truthful stage feedback.** Three real stages that map to real state changes (resources ready,
   app ready). The user always knows the app is genuinely advancing, which is what makes a wait
   feel tolerable.
2. **A bar that never lies.** 100% appears only when the app is verified ready. No bouncing back,
   no fake stalls.
3. **Quotes keep rotating** every 3 s throughout — the existing source of charm, untouched.
4. **No perceived dead time.** Progress moves continuously, so the 10 seconds reads as activity
   rather than a hang.

**If you want more personality, the safe additions are the quote bank and the three status strings
only.** Both are text, both are truthful, both cost zero frames. Say the word and I will propose a
rewritten quote/status set for your approval before touching them — but my default is to leave the
existing twelve strings exactly as they are, because they already work.

---

## 4. Test plan — 16 existing (unchanged) + 4 new = **20/20**

The existing 16 tests must pass **without any edit to their expectations.** That is the guard
against scope creep: if a test needs changing, the change has left the loading screen's contract.

### New tests (same dependency-free style)

| # | Test | Guards |
|---|---|---|
| 17 | `index.html` contains a `<noscript>` that hides `#pgzx1-loader` | Change 1 / Defect A |
| 18 | Loader root has no `role="status"` and no `aria-live`; `.loader-status` owns the live region | Change 2 / Defect B |
| 19 | `aria-valuenow` is written at most 11 times across a full 10-second load | Change 3 / Defect B |
| 20 | Reduced-motion block includes `.pg-loader,` | Change 4 |

Test 19 needs one small harness addition — an attribute-write counter:

```diff
@@ function createElement(id) {
     attrs: {},
+    attrSetCount: {},
@@
     setAttribute(name, value) {
       element.attrs[name] = String(value);
+      element.attrSetCount[name] = (element.attrSetCount[name] || 0) + 1;
     },
```

Tests 17 and 20 read the HTML/CSS files directly with `fs`, consistent with how the harness already
reads `js/loader.js` and `js/app.js`.

### Full regression matrix

| # | Test | Status |
|---|---|---|
| 1 | Loader appears immediately at 1% | unchanged |
| 2 | Fast init still waits the full 10 s | unchanged |
| 3 | Slow init (12 s) keeps loader visible | unchanged |
| 4 | Very slow init (30 s) not cut off | unchanged |
| 5 | Duplicate ready/finish → one completion | unchanged |
| 6 | `app-error` hides without claiming success | unchanged |
| 7 | Missing app script releases without success | unchanged |
| 8 | Resource fallback ≠ app readiness | unchanged |
| 9 | `finish()` before `start()` queued correctly | unchanged |
| 10 | Reduced motion keeps 10 s minimum | unchanged |
| 11 | Public API frozen, 4 methods | unchanged |
| 12 | App signals ready once after theme/stats | unchanged |
| 13 | App failure never signals ready | unchanged |
| 14 | Theme switching works | unchanged |
| 15 | Player statistics integration | unchanged |
| 16 | Quiz launch event | unchanged |
| 17–20 | New (see above) | **new** |

---

## 5. Acceptance criteria

1. With JavaScript **disabled**, the loader is never visible; the home screen renders.
2. With a screen reader, exactly **three** status announcements occur during a normal load.
3. `aria-valuenow` is written **≤ 11 times** across a 10-second load.
4. `node tests/loader.test.cjs` → **20/20**.
5. The **existing 16 tests pass unmodified** — none of their expectations edited.
6. `node --check` passes for `js/loader.js` and `js/app.js`.
7. `window.PGZX1Loader` remains frozen with exactly `start`, `finish`, `setProgress`, `setStatus`.
8. The 10-second floor, readiness gating, progress caps, failure paths, quotes, branding, themes,
   and the 0.7 s fade are all behaviourally **unchanged**.
9. No dependency, build step, network request, storage write, or new file added to the shipped app.
10. `git diff --stat` touches only `index.html`, `js/loader.js`, `css/style.css`,
    `tests/loader.test.cjs`, `README.md`.

---

## 6. Explicitly out of scope

Quiz engine · question data · game modes · leaderboard · achievements · profile · notifications ·
progress panels · theme system · home-screen layout · navigation · modals · `js/app.js` behaviour ·
the 10-second duration · the progress-cap policy · the quote text.

---

## 7. Manual verification you must run (I cannot)

No browser runtime exists in this sandbox. Automated results come from a fake clock and a mocked
DOM — they prove logic, not rendering. Before shipping:

1. **JS disabled** — Chrome DevTools → Settings → Debugger → *Disable JavaScript* → reload.
   Expect: home screen, **no loader**.
2. **Normal load** — loader visible immediately, stays **≥10 s**, fade completes, node gone from DOM.
3. **Screen reader** (NVDA / TalkBack) — hear three status changes, **no percent spam**.
4. **Reduced motion** enabled in OS — no ring rotation, no fade, loader still present the full 10 s.
5. **Throttle to Slow 3G** — loader waits; no premature `LOADING INCOMPLETE`.
6. **Block `js/app.js`** in DevTools → Request blocking — `LOADING INCOMPLETE` at ~10 s, never 100%.
7. **Console** — free of runtime errors.

---

## 8. Risks and rollback

| Risk | Likelihood | Mitigation |
|---|---|---|
| A harness selector depends on the moved live region | Low | Harness asserts text/classes, not aria attributes except `aria-hidden` at teardown; test 18 covers the new structure |
| `<noscript>` styling conflicts with a future no-JS state | Low | Rule is scoped to `#pgzx1-loader` only |
| Accessibility change alters visual layout | Very low | Attribute-only edits; zero CSS properties touched by Changes 2–3 |
| Reviewer disagrees with Change 4 being cosmetic | N/A | Drop it; release is unaffected |

**Rollback:** each change is an independent commit. `git revert <sha>` on one restores prior
behaviour without touching the others. **No item in this plan touches the 10-second gate**, so
rollback can never compromise the primary requirement.

---

## 9. Execution order (once approved)

| Step | Change | Files | Lines | Risk |
|---|---|---|---|---|
| 1 | `<noscript>` suppression | `index.html` | +5 | none |
| 2 | Live-region narrowing | `index.html` | 5 | low |
| 3 | `aria-valuenow` throttle | `js/loader.js` | +12/−2 | none |
| 4 | Reduced-motion self-coverage | `css/style.css` | +1 | none |
| 5 | 4 new tests + harness counter | `tests/loader.test.cjs` | +60 | none |
| 6 | README: accessibility + no-JS contract | `README.md` | +6 | none |
| 7 | Run full suite, expect 20/20 | — | — | — |

Commit message: `Upgrade 1.0 loading screen: no-JS fallback and accessible live region`

Then: push to `arena/5318917b-proudgeonzer0quizx1`, open a PR against `main`, and leave the merge
to you.

---

## 10. Decision required

Reply with one of:

- **A — Approve all four changes** (recommended). Ships both real defect fixes.
- **B — Approve Changes 1–3 only**, drop the cosmetic CSS item.
- **C — Approve Change 1 only** (the no-JS trap is the most severe).
- **D — Revise scope** — tell me which items to drop or add.

If you approve, I will implement exactly the diffs above, run the suite, show you the resulting
diff and test output, then push and open the PR. **I will not begin implementation until you
choose.**
