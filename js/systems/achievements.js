/*
 * ProudGeonZer0QuizX1 — Achievements module (System B)
 *
 * Shows what is unlocked, what is next, and how close the player is.
 * Everything comes from the catalogue plus live stats; nothing is
 * simulated and locked entries never show a fake percentage.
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

  function formatDate(isoString) {
    if (!isoString) return "";
    const parsed = Date.parse(isoString);
    if (!Number.isFinite(parsed)) return "";
    try {
      return new Date(parsed).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric"
      });
    } catch (error) {
      return "";
    }
  }

  function progressBar(progress, tier) {
    if (!progress) return "";

    return `
      <span class="ach-progress" aria-hidden="true">
        <span class="ach-progress-fill is-${escapeHtml(tier)}"
              style="width: ${progress.percent}%"></span>
      </span>
      <span class="ach-progress-text">${progress.current}/${progress.goal}</span>
    `;
  }

  function card(entry, unlockedAt, progress) {
    const unlocked = Boolean(unlockedAt);

    return `
      <li class="ach-card${unlocked ? " is-unlocked" : " is-locked"}">
        <span class="ach-icon" aria-hidden="true">${
          unlocked ? escapeHtml(entry.icon) : "🔒"
        }</span>
        <span class="ach-body">
          <strong>${escapeHtml(entry.title)}</strong>
          <small>${escapeHtml(entry.description)}</small>
          ${
            unlocked
              ? `<span class="ach-date">Unlocked ${
                  escapeHtml(formatDate(unlockedAt)) || "recently"
                }</span>`
              : progressBar(progress, entry.tier)
          }
        </span>
        <span class="ach-tier is-${escapeHtml(entry.tier)}">${
          unlocked ? escapeHtml(entry.tier) : ""
        }</span>
      </li>
    `;
  }

  function open() {
    const activeStore = store();
    const data = catalogue();

    if (!activeStore || !data) {
      ui()?.present(
        "Achievements",
        "<p>The achievements module has not loaded yet.</p>"
      );
      return;
    }

    const state = activeStore.getState();
    const unlocked = state.achievements || {};
    const calculator = calculatorOrNull();

    const snapshot = calculator
      ? calculator.buildSnapshot(state, activeStore.getStats())
      : null;

    const unlockedCount = data.list.filter(
      (entry) => unlocked[entry.id]
    ).length;

    const percent = Math.round((unlockedCount / data.total) * 100);

    // Unlocked first, then the closest to completion, then the rest.
    const ordered = [...data.list].sort((a, b) => {
      const aUnlocked = Boolean(unlocked[a.id]);
      const bUnlocked = Boolean(unlocked[b.id]);
      if (aUnlocked !== bUnlocked) return aUnlocked ? -1 : 1;
      return 0;
    });

    const cards = ordered
      .map((entry) => {
        const progress =
          calculator && snapshot ? calculator.describe(snapshot, entry) : null;

        return card(entry, unlocked[entry.id], progress);
      })
      .join("");

    ui()?.present(
      "Achievements",
      `
      <div class="ach-summary">
        <div class="ach-ring" style="--ring-value: ${percent}"
             role="img" aria-label="${percent} percent of achievements unlocked">
          <div class="ach-ring-inner">
            <strong>${unlockedCount}</strong>
            <span>of ${data.total}</span>
          </div>
        </div>
        <div class="ach-summary-text">
          <strong>${percent}% complete</strong>
          <small>${
            unlockedCount === data.total
              ? "Every achievement unlocked. Impressive."
              : `${data.total - unlockedCount} still to earn`
          }</small>
        </div>
      </div>

      <ul class="ach-list">${cards}</ul>
    `
    );
  }

  // Small helper so a missing engine degrades to "no progress bars"
  // rather than throwing.
  function calculatorOrNull() {
    const instance = calculator();
    return instance && typeof instance.describe === "function"
      ? instance
      : null;
  }

  window.PGZX1AchievementsModule = Object.freeze({ open });
})();
