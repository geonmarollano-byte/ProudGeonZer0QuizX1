/*
 * ProudGeonZer0QuizX1 — Leaderboard module (System E)
 *
 * Scoped honestly: this is a PERSONAL best board built from the player's
 * own recorded runs. There is no server, so pretending to rank against
 * other people would mean inventing scores. The UI says so in plain words
 * and offers the real thing instead.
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

  function formatNumber(value) {
    return ui()?.number(value) ?? String(value);
  }

  function modeLabel(mode) {
    const modes = window.PGZX1QuizEngine?.MODES || {};
    return modes[mode]?.label || String(mode || "classic");
  }

  function rankClass(index) {
    if (index === 0) return " is-gold";
    if (index === 1) return " is-silver";
    if (index === 2) return " is-bronze";
    return "";
  }

  function medal(index) {
    return ["🥇", "🥈", "🥉"][index] || String(index + 1);
  }

  /*
   * Ranked by score, then by accuracy, then by recency. Ties are broken
   * deterministically so the order never flickers between renders.
   */
  function rank(runs) {
    return runs
      .filter((run) => run && Number(run.total) > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
        return String(b.at).localeCompare(String(a.at));
      });
  }

  function open() {
    const activeStore = store();

    if (!activeStore) {
      ui()?.present("Leaderboard", "<p>Leaderboard is not available.</p>");
      return;
    }

    const state = activeStore.getState();
    const history = Array.isArray(state.history) ? state.history : [];
    const stats = activeStore.getStats();
    const top = rank(history).slice(0, 10);

    const rows =
      top.length === 0
        ? ui()?.emptyState(
            "No runs recorded yet. Finish a quiz to set your first score."
          ) ?? ""
        : `
          <ol class="lb-list">
            ${top
              .map(
                (run, index) => `
              <li class="lb-row${rankClass(index)}">
                <span class="lb-rank">${medal(index)}</span>
                <span class="lb-main">
                  <strong>${formatNumber(run.score)}</strong>
                  <small>${escapeHtml(modeLabel(run.mode))}</small>
                </span>
                <span class="lb-stats">
                  <span>${run.correct}/${run.total}</span>
                  <span>${run.accuracy}%</span>
                </span>
                <span class="lb-time">${escapeHtml(
                  ui()?.relativeTime(run.at) ?? ""
                )}</span>
              </li>
            `
              )
              .join("")}
          </ol>
        `;

    ui()?.present(
      "Leaderboard",
      `
      <p class="lb-scope">
        <strong>Your personal best board.</strong>
        Built from your own ${formatNumber(stats.played)} recorded
        ${
          stats.played === 1 ? "run" : "runs"
        }. Ranking against other players needs a server, which this
        version does not have — so nothing here is invented.
      </p>

      ${rows}

      <h3 class="section-label">Your records</h3>
      <div class="stat-tiles">
        <div class="stat-tile">
          <span>Best score</span>
          <strong>${formatNumber(stats.bestScore)}</strong>
        </div>
        <div class="stat-tile">
          <span>Best streak</span>
          <strong>${formatNumber(stats.bestStreak)}</strong>
        </div>
        <div class="stat-tile">
          <span>Accuracy</span>
          <strong>${stats.accuracy}%</strong>
        </div>
      </div>
    `
    );
  }

  window.PGZX1Leaderboard = Object.freeze({ open, rank });
})();
