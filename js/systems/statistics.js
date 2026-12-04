/*
 * ProudGeonZer0QuizX1 — Statistics module (System C)
 *
 * Read-only view over what the store already recorded. Every number shown
 * here is derived from real recorded results; nothing is padded, rounded
 * up, or invented for visual effect.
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

  function history() {
    const state = store()?.getState?.();
    return Array.isArray(state?.history) ? state.history : [];
  }

  /* ---------- DERIVATIONS ---------- */

  // Group history into { key, runs, correct, total } buckets, preserving
  // first-seen order so the list does not jump around between renders.
  function groupBy(entries, pickKey) {
    const buckets = new Map();

    entries.forEach((entry) => {
      const key = pickKey(entry);
      if (!key) return;

      if (!buckets.has(key)) {
        buckets.set(key, { key, runs: 0, correct: 0, total: 0 });
      }

      const bucket = buckets.get(key);
      bucket.runs += 1;
      bucket.correct += entry.correct;
      bucket.total += entry.total;
    });

    return Array.from(buckets.values())
      .map((bucket) => ({
        ...bucket,
        accuracy:
          bucket.total > 0
            ? Math.round((bucket.correct / bucket.total) * 100)
            : 0
      }))
      .sort((a, b) => b.total - a.total);
  }

  function modeLabel(mode) {
    const modes = window.PGZX1QuizEngine?.MODES || {};
    const match = modes[mode];
    return match?.label || String(mode || "classic");
  }

  /*
   * The accuracy ring is drawn with a conic-gradient driven by a single
   * CSS custom property, so the value can be updated without rewriting
   * SVG geometry.
   */
  function accuracyRing(accuracy) {
    const safe = Math.max(0, Math.min(100, Math.round(accuracy)));

    return `
      <div class="stat-ring" style="--ring-value: ${safe}"
           role="img" aria-label="Overall accuracy ${safe} percent">
        <div class="stat-ring-inner">
          <strong>${safe}%</strong>
          <span>ACCURACY</span>
        </div>
      </div>
    `;
  }

  function statTile(label, value, note) {
    return `
      <div class="stat-tile">
        <span>${escapeHtml(label)}</span>
        <strong>${escapeHtml(value)}</strong>
        ${note ? `<small>${escapeHtml(note)}</small>` : ""}
      </div>
    `;
  }

  function breakdownRows(buckets, emptyMessage) {
    if (buckets.length === 0) {
      return ui()?.emptyState(emptyMessage) ?? "";
    }

    return `
      <ul class="breakdown">
        ${buckets
          .map(
            (bucket) => `
          <li>
            <span class="breakdown-name">${escapeHtml(bucket.key)}</span>
            <span class="breakdown-bar">
              <span style="width: ${Math.max(0, Math.min(100, bucket.accuracy))}%"></span>
            </span>
            <span class="breakdown-value">${bucket.accuracy}%</span>
          </li>
        `
          )
          .join("")}
      </ul>
    `;
  }

  function recentRuns(entries) {
    if (entries.length === 0) {
      return ui()?.emptyState("No runs yet. Play a quiz to start tracking.") ?? "";
    }

    return `
      <ul class="run-list">
        ${entries
          .slice(0, 5)
          .map(
            (entry) => `
          <li>
            <span class="run-mode">${escapeHtml(modeLabel(entry.mode))}</span>
            <span class="run-detail">${entry.correct}/${entry.total}</span>
            <span class="run-score">${formatNumber(entry.score)}</span>
            <span class="run-time">${escapeHtml(
              ui()?.relativeTime(entry.at) ?? ""
            )}</span>
          </li>
        `
          )
          .join("")}
      </ul>
    `;
  }

  /* ---------- RENDER ---------- */

  function open() {
    const activeStore = store();

    if (!activeStore) {
      ui()?.present("Statistics", "<p>Statistics are not available.</p>");
      return;
    }

    const stats = activeStore.getStats();
    const entries = history();
    const byMode = groupBy(entries, (entry) =>
      entry.mode ? modeLabel(entry.mode) : null
    );
    const byCategory = groupBy(entries, (entry) => entry.category || null);

    const bestScoreNote =
      stats.played > 0 ? `across ${formatNumber(stats.played)} runs` : "";

    ui()?.present(
      "Statistics",
      `
      <div class="stat-hero">
        ${accuracyRing(stats.accuracy)}
        <div class="stat-hero-tiles">
          ${statTile("Games played", formatNumber(stats.played))}
          ${statTile("Best score", formatNumber(stats.bestScore), bestScoreNote)}
        </div>
      </div>

      <div class="stat-tiles">
        ${statTile("Total XP", formatNumber(stats.xp))}
        ${statTile("Correct", formatNumber(stats.correct))}
        ${statTile("Answered", formatNumber(stats.total))}
      </div>

      <h3 class="section-label">By mode</h3>
      ${breakdownRows(byMode, "No runs recorded yet.")}

      <h3 class="section-label">By category</h3>
      ${breakdownRows(byCategory, "Play a category quiz to see a breakdown.")}

      <h3 class="section-label">Recent runs</h3>
      ${recentRuns(entries)}
    `
    );
  }

  window.PGZX1Statistics = Object.freeze({ open });
})();
