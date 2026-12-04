/*
 * ProudGeonZer0QuizX1 — achievement evaluation
 *
 * Pure logic. It receives a store snapshot and returns what should be
 * unlocked; it never writes. The caller decides whether to persist.
 * Keeping it separate is what lets it be tested without a DOM.
 */
(function () {
  "use strict";

  function definitions() {
    return window.PGZX1Achievements || null;
  }

  /*
   * Build the snapshot every condition reads. Done in one place so no
   * definition can quietly reach into the raw state.
   */
  function buildSnapshot(state, stats) {
    const history = Array.isArray(state?.history) ? state.history : [];

    const categories = new Set();
    const modes = new Set();

    history.forEach((run) => {
      if (run && typeof run.category === "string" && run.category) {
        categories.add(run.category);
      }
      if (run && typeof run.mode === "string" && run.mode) {
        modes.add(run.mode);
      }
    });

    return {
      stats: stats || {},
      history,
      categories,
      modes,
      achievements: state?.achievements || {},
      collection: Array.isArray(state?.collection) ? state.collection : []
    };
  }

  /*
   * Returns the ids that are earned now but not yet recorded. An empty
   * array means nothing changed, which is the common case.
   */
  function evaluate(snapshot) {
    const data = definitions();
    if (!data || !snapshot) return [];

    const unlocked = snapshot.achievements || {};

    return data.list
      .filter((entry) => !unlocked[entry.id])
      .filter((entry) => {
        try {
          return entry.test(snapshot) === true;
        } catch (error) {
          // A broken condition must never block the other achievements.
          return false;
        }
      })
      .map((entry) => entry.id);
  }

  function evaluateCollection(snapshot) {
    const data = definitions();
    if (!data || !snapshot) return [];

    const owned = new Set(snapshot.collection || []);

    return data.collection
      .filter((entry) => !owned.has(entry.id))
      .filter((entry) => {
        try {
          return entry.requirement(snapshot) === true;
        } catch (error) {
          return false;
        }
      })
      .map((entry) => entry.id);
  }

  /*
   * Progress toward a single achievement, for the "almost there" UI.
   * Only the definitions that expose a numeric target can report a
   * percentage; the rest report null rather than inventing one.
   */
  function describe(snapshot, entry) {
    const stats = snapshot?.stats || {};
    const targets = {
      "first-game": [stats.played, 1],
      "five-games": [stats.played, 5],
      "twenty-games": [stats.played, 20],
      "fifty-games": [stats.played, 50],
      "streak-5": [stats.bestStreak, 5],
      "streak-10": [stats.bestStreak, 10],
      "streak-15": [stats.bestStreak, 15],
      "xp-500": [stats.xp, 500],
      "xp-2000": [stats.xp, 2000],
      "xp-5000": [stats.xp, 5000],
      "score-1000": [stats.bestScore, 1000]
    };

    const target = targets[entry?.id];
    if (!target) return null;

    const [current, goal] = target;
    return {
      current: Math.min(goal, Math.max(0, Number(current) || 0)),
      goal,
      percent: Math.min(100, Math.round(((Number(current) || 0) / goal) * 100))
    };
  }

  window.PGZX1AchievementEngine = Object.freeze({
    buildSnapshot,
    evaluate,
    evaluateCollection,
    describe
  });
})();
