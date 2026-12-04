/*
 * ProudGeonZer0QuizX1 — shared UI primitives
 *
 * One implementation of the small things every module needs: escaping
 * untrusted text, opening the shared <dialog>, and formatting numbers.
 * Without this each system module would carry its own copy.
 */
(function () {
  "use strict";

  const get = (id) => document.getElementById(id);

  /* ---------- ESCAPING ---------- */

  // Every value interpolated into innerHTML must pass through here.
  // Player names are user input and are rendered back into the page.
  function escapeHtml(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ---------- DIALOG ---------- */

  function openDialog() {
    const modal = get("appModal");
    if (modal && !modal.open) modal.showModal();
    return modal;
  }

  function closeDialog() {
    const modal = get("appModal");
    if (modal?.open) modal.close();
  }

  function setTitle(text) {
    const title = get("modalTitle");
    if (title) title.textContent = text === null ? "" : String(text);
  }

  function setContent(html) {
    const content = get("modalContent");
    if (content) content.innerHTML = html;
  }

  // Title + body + open, in one call. Used by every module entry point.
  function present(title, html) {
    setTitle(title);
    setContent(html);
    return openDialog();
  }

  /* ---------- FORMATTING ---------- */

  const NUMBER = new Intl.NumberFormat("en-US");

  function number(value) {
    const parsed = Number(value);
    return NUMBER.format(Number.isFinite(parsed) ? parsed : 0);
  }

  // "2m ago", "3h ago", "Jul 4". Deliberately coarse: the exact second
  // of a quiz is not information anyone needs.
  function relativeTime(isoString) {
    const time = Date.parse(isoString);
    if (!Number.isFinite(time)) return "—";

    const seconds = Math.max(0, Math.round((Date.now() - time) / 1000));

    if (seconds < 60) return "just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;

    const days = Math.floor(seconds / 86400);
    if (days === 1) return "yesterday";
    if (days < 7) return `${days}d ago`;

    try {
      return new Date(time).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric"
      });
    } catch (error) {
      return "—";
    }
  }

  // Empty-state text is shown instead of a bare grid with no rows, so a
  // new player sees an invitation rather than a broken-looking panel.
  function emptyState(message) {
    return `<p class="ui-empty">${escapeHtml(message)}</p>`;
  }

  window.PGZX1UI = Object.freeze({
    escapeHtml,
    openDialog,
    closeDialog,
    setTitle,
    setContent,
    present,
    number,
    relativeTime,
    emptyState
  });
})();
