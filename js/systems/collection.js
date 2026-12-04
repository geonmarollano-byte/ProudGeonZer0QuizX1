/*
 * ProudGeonZer0QuizX1 — Collection module (System F)
 *
 * Every item has a stated requirement and a real progress bar. Nothing
 * here is a random drop, so an empty slot always tells the player what
 * would fill it.
 */
(function () {
  "use strict";

  function store() {
    return window.PGZX1Store || null;
  }

  function ui() {
    return window.PGZX1UI || null;
  }

  function escapeHtml(value) {
    return ui()?.escapeHtml(value) ?? String(value ?? "");
  }

  function catalogue() {
    return window.PGZX1Achievements || null;
  }

  function calculator() {
    return window.PGZX1AchievementEngine || null;
  }

  /*
   * Numeric requirements are expressed here rather than inside the
   * definition so the UI can show "3 / 10" without duplicating the maths.
   */
  function progressFor(id, snapshot) {
    const stats = snapshot?.stats || {};
    const categories = snapshot?.categories?.size ?? 0;
    const history = snapshot?.history || [];

    const map = {
      "badge-starter": [stats.played, 1],
      "badge-explorer": [categories, 3],
      "badge-streaker": [stats.bestStreak, 5],
      "badge-sharp": [stats.accuracy, 80],
      "badge-veteran": [stats.played, 10],
      "badge-marathon": [stats.played, 25],
      "badge-navigator": [categories, 5],
      "badge-legend": [stats.xp, 5000]
    };

    // Boolean items still deserve a bar: 0 or 1 of 1.
    const boolean = {
      "badge-timekeeper": snapshot?.modes?.has("timed") === true,
      "badge-perfect": history.some(
        (run) => run.accuracy === 100 && run.total > 0
      )
    };

    if (id in boolean) {
      const done = boolean[id];
      return { current: done ? 1 : 0, goal: 1, percent: done ? 100 : 0 };
    }

    const target = map[id];
    if (!target) return null;

    const [raw, goal] = target;
    const current = Math.min(goal, Math.max(0, Number(raw) || 0));

    return {
      current,
      goal,
      percent: goal > 0 ? Math.round((current / goal) * 100) : 0
    };
  }

  function tile(entry, owned, progress) {
    return `
      <li class="col-tile${owned ? " is-owned" : " is-locked"}">
        <span class="col-icon" aria-hidden="true">${
          owned ? escapeHtml(entry.icon) : "🔒"
        }</span>
        <strong>${escapeHtml(entry.title)}</strong>
        <small>${escapeHtml(entry.description)}</small>
        ${
          owned
            ? `<span class="col-owned">Collected</span>`
            : progress
            ? `
              <span class="ach-progress" aria-hidden="true">
                <span class="ach-progress-fill"
                      style="width: ${progress.percent}%"></span>
              </span>
              <span class="col-count">${progress.current}/${progress.goal}</span>
            `
            : ""
        }
      </li>
    `;
  }

  function open() {
    const activeStore = store();
    const data = catalogue();

    if (!activeStore || !data) {
      ui()?.present(
        "Collection",
        "<p>The collection module has not loaded yet.</p>"
      );
      return;
    }

    const state = activeStore.getState();
    const owned = new Set(Array.isArray(state.collection) ? state.collection : []);

    const calc = calculator();
    const snapshot = calc
      ? calc.buildSnapshot(state, activeStore.getStats())
      : null;

    const ownedCount = data.collectionTotal;

    ui()?.present(
      "Collection",
      `
      <p class="col-lede">
        ${owned.size} of ${ownedCount} collected. Every item has a
        requirement you can see.
      </p>
      <ul class="col-grid">
        ${data.collection
          .map((entry) =>
            tile(
              entry,
              owned.has(entry.id),
              snapshot ? progressFor(entry.id, snapshot) : null
            )
          )
          .join("")}
      </ul>
    `
    );
  }

  window.PGZX1Collection = Object.freeze({ open });
})();
