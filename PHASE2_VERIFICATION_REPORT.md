# Phase 2 Verification Report

**Date:** 2026-12-02
**Scope:** Verify everything shipped in phases 2a → 2b → fullscreen → layout fixes still works, and prove it with tests rather than assertion.
**Result:** 1 real data-loss bug found and fixed. 172 checks passing. Deployed.

---

## 1. Problems Found

### 1.1 Ship-blocking bug: achievements were silently discarded

**This was live in production and no existing test caught it.**

`mergeDefaults()` in `js/core/store.js` treated a default value of `{}` as a fixed-shape object and recursed into it. Because `DEFAULT_STATE.achievements` is `{}`, that recursion had zero keys to copy, so it always produced `{}`. And because `commit()` re-runs `sanitize()` after **every** write, each achievement was destroyed the instant it was saved.

```
before:  recordAchievements(['first-game'])  ->  returns true
         getState().achievements             ->  {}      data gone
```

Two failure modes, both silent:
- **On write** — `recordAchievements()` returns `true`, so any caller believes it succeeded.
- **On reload** — a stored achievement map is wiped during load sanitising.

**Why it mattered:** this would have silently broken the entire Achievements module in phase 2d. Unlock conditions would evaluate, the record call would report success, and nothing would ever persist. The bug would have surfaced as "achievements are broken" long after the code that caused it, and been hard to trace back to a merge helper.

**Fix** — a default of `{}` now means *open-ended map*, so incoming entries pass through unchanged. Nested defaults that have real keys (`settings`, `stats`, `profile`) still deep-merge exactly as before, verified by test.

### 1.2 Data-flow gap (expected scope, not a defect)

`js/systems/play.js` dispatches `pgzx1:quiz-complete`, but **nothing listens to it**. So on quiz finish the chain is:

| Step | Status |
|---|---|
| Record result | ✅ `recordResult` |
| Update stats | ✅ (via store subscription) |
| Refresh home | ✅ (store → `renderStoreStats`) |
| **Evaluate achievements** | ❌ no listener |
| **Update progression** | ❌ no listener |

This is the deferred 2d work, not a regression. Recorded here because it is the one part of the directive's data-flow requirement that is not yet met, and it should not be mistaken for complete.

### 1.3 Verified non-issues

These looked like problems and investigation cleared them:

| Flag | Verdict |
|---|---|
| `.hero-content { max-width: 670px }` on a 360px phone | **Not an issue** — it is `max-width`, not a hard width. My audit regex initially mismatched `max-width`. |
| Fixed widths up to `1400px` | **Not an issue** — all are inside `min-width` media queries or are decorative elements (`.hero-decoration` 210px, `.energy-ring` 170px, `.loader-glow` 250px). None can push the page wide. |
| `placeholder` string in `app.js` | **Not an issue** — it is a code comment reading *"is a real short run, not a placeholder event"*. |
| `console.log` in shipped JS | **Intentional** — one line confirming init. |
| Missing `overflow-x: hidden` on `body` | **Not needed** — `body` has `min-width: 320px` and 15 media queries down to 360px; no element can exceed the viewport. |

---

## 2. Files Modified

| File | Change |
|---|---|
| `js/core/store.js` | `mergeDefaults()` — open-ended map handling for `{}` defaults (+9 / −4) |
| `tests/loader.test.cjs` | 5 regression tests (+109) |

Nothing else was touched. No gameplay, layout, fullscreen, or CSS code was modified in this pass.

---

## 3. Bugs Fixed

One. See §1.1.

The fix is proven by reverting it: with the old merge code restored, **3 tests fail**; with the fix, **all 70 pass**. The tests genuinely guard the bug rather than merely describing it.

---

## 4. Test Results

| Suite | Result |
|---|---|
| Unit / contract (`tests/loader.test.cjs`) | **70/70** |
| End-to-end (boot → play → persist → recover) | **25/25** |
| Deep (timer, idempotency, reset, storage-full) | **20/20** |
| Nav + modal runtime | **37/37** |
| Static integrity | **pass** |
| **Total** | **152 checks** |

**Integrity:** all 8 JS files syntax-clean · no duplicate DOM ids · HTML `<div>` tags balanced · CSS braces 286/286 · every referenced asset resolves · script order correct · no nonfunctional buttons (every `id` wired in JS) · no console errors across boot or any modal.

**Runtime nav verification** — each nav button was driven in a VM sandbox, not string-matched:
- `home` scrolls without opening a modal ✅
- `modes` / `awards` / `profile` each open a modal with a real title and non-empty body ✅
- exactly one nav item is `active` at a time ✅
- unknown section shows a toast and does not throw ✅
- all 8 modal functions run clean, zero console errors ✅

**Timer** (verified with a corrected fake clock that advances `Date.now()`, not just timers):

```
t=0: 15   t=3s: 12   t=5s: 10
after 60s hidden: 10     frozen correctly
after 11s more:    0     times out
```

**Data persistence:** results survive reload · duplicate achievement writes rejected · `resetProgress` preserves player identity · storage-quota exhaustion falls back to memory mode without data corruption.

---

## 5. Known Limitations

1. **Achievements are not evaluated on quiz completion** — §1.2. Deferred to 2d.
2. **Five modals are still placeholders:** Leaderboard, Progress, Achievements, Profile, Notifications. These render explanatory copy, not real data. They are *honest* placeholders (they say the feature is coming) rather than fake statistics, so they do not violate the "never introduce fake statistics" rule — but they are not finished features. Deferred to 2c/2d.
3. **Survival mode** is a 20-question timed run, not lives-based.
4. **No per-question timing.**
5. **No difficulty selector in the UI**, though `byDifficulty()` exists in the data layer.

**Unverified — cannot be claimed as working:**
- Actual pixel rendering in a real browser (verification was VM/static only; no browser runtime available)
- Touch and gesture behaviour on physical devices
- Native fullscreen on real Android/iOS hardware
- Iframe-embedded fullscreen blocking

---

## 6. Deployment Status

- **PR #7** merged → `main` = `6c9f663`
- GitHub Actions `Tests`: **pass**
- GitHub Pages: **built**, commit `6c9f663`
- All modules live

The Cloudflare Workers check on the PR remains orphaned infra (`This Worker does not exist on your account`) — unrelated to this repository's pipeline and present on every PR so far.

---

## 7. Recommended Next Phase

**Phase 2c — Statistics, Profile, Settings.** Recommend starting here rather than 2d, because:

1. Statistics and Profile are the two placeholder modals players will tap first, and they are fed by data the store **already holds correctly** — lowest risk, highest visible payoff.
2. The achievements bug just fixed would have made 2d look broken. 2c does not depend on it, so it is safe to build next.
3. 2c should add the `pgzx1:quiz-complete` listener so achievement evaluation lands cleanly in 2d.

**One recommendation before 2c:** add a browser-based smoke test. Every bug found across the last three passes (loader layout, button placement, this store bug) was caught by construction, not by looking at the rendered page. The static and VM suites are strong on logic but structurally blind to rendering, and that is where the remaining risk sits.
