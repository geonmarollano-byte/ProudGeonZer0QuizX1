/*
 * ProudGeonZer0QuizX1 — progression sync
 *
 * The missing link in the data flow. The quiz already recorded results;
 * nothing ever evaluated them. This listens for a completed run, decides
 * what was earned, and writes it through the store exactly once.
 *
 * Idempotent by construction: the store ignores ids it already holds, so
 * replaying the same event cannot double-award anything.
 */
(function () {
  "use strict";

  const ANNOUNCE_LIMIT = 3;

  function store() {
    return window.PGZX1Store || null;
  }

  function engine() {
    return window.PGZX1AchievementEngine || null;
  }

  function data() {
    return window.PGZX1Achievements || null;
  }

  function snapshot() {
    const activeStore = store();
    const calculator = engine();
    if (!activeStore || !calculator) return null;

    return calculator.buildSnapshot(
      activeStore.getState(),
      activeStore.getStats()
    );
  }

  /*
   * Runs the evaluation and persists whatever is new.
   * Returns the records that were written, so a caller can announce them.
   */
  function sync() {
    const activeStore = store();
    const calculator = engine();
    const catalogue = data();

    if (!activeStore || !calculator || !catalogue) {
      return { achievements: [], collection: [], ok: false };
    }

    const state = snapshot();
    if (!state) return { achievements: [], collection: [], ok: false };

    const newAchievements = calculator.evaluate(state);
    const newCollection = calculator.evaluateCollection(state);

    // The store rejects empty arrays and duplicate ids, so these are safe
    // to call unconditionally.
    if (newAchievements.length > 0) {
      activeStore.recordAchievements(newAchievements);
    }

    if (newCollection.length > 0) {
      activeStore.recordCollection(newCollection);
    }

    const describe = (ids, lookup) =>
      ids
        .map((id) => lookup(id))
        .filter(Boolean)
        .map((entry) => ({
          id: entry.id,
          title: entry.title,
          description: entry.description,
          icon: entry.icon,
          tier: entry.tier || "bronze"
        }));

    return {
      ok: true,
      achievements: describe(newAchievements, catalogue.get),
      collection: describe(newCollection, catalogue.getCollection)
    };
  }

  /* ---------- ANNOUNCEMENT ---------- */

  function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => {
      toast.classList.remove("show");
    }, 3400);
  }

  function announce(result) {
    if (!result || !result.ok) return;

    const { achievements, collection } = result;
    const total = achievements.length + collection.length;
    if (total === 0) return;

    const first = achievements[0] || collection[0];

    if (total === 1) {
      showToast(`${first.icon} ${first.title} unlocked!`);
    } else {
      showToast(`${first.icon} ${first.title} +${total - 1} more unlocked!`);
    }
  }

  /* ---------- EVENT WIRING ---------- */

  // `recorded: false` means the run was abandoned with nothing answered,
  // so there is nothing new to evaluate.
  window.addEventListener("pgzx1:quiz-complete", (event) => {
    const detail = event.detail || {};
    if (detail.recorded === false) return;

    announce(sync());
  });

  // Any write can push the player over a threshold, but re-evaluating on
  // every store change would loop, because recording fires the
  // subscription. Evaluating only on the run event keeps it single-pass.
  window.addEventListener("pgzx1:progress-reset", () => {
    // Reset clears achievements, so nothing to evaluate.
  });

  window.PGZX1Progression = Object.freeze({
    sync,
    announce,
    snapshot
  });
})();
