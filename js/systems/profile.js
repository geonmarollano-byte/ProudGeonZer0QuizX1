/*
 * ProudGeonZer0QuizX1 — Profile module (System D)
 *
 * Name and avatar only, because those are the only profile fields the
 * store holds. The form validates as you type and saves through the
 * store, which is the single writer.
 */
(function () {
  "use strict";

  const NAME_LIMIT = 16;
  const AVATAR_LIMIT = 2;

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

  /*
   * Keep only the first character so "🎮 Player" becomes "🎮" rather than
   * splitting a surrogate pair and rendering a replacement glyph.
   */
  function firstGrapheme(value) {
    const text = String(value ?? "").trim();
    if (!text) return "";

    // Array.from splits on code points, keeping surrogate pairs whole.
    return Array.from(text).slice(0, AVATAR_LIMIT).join("");
  }

  function avatarPreview(avatar) {
    const safe = escapeHtml(avatar || "PG");
    return `<span class="avatar">${safe}</span>`;
  }

  function validationMessage(name, avatar) {
    if (!name) return "A name is required.";
    if (name.length > NAME_LIMIT) return `Names are limited to ${NAME_LIMIT} characters.`;
    if (!avatar) return "An avatar is required.";
    return "";
  }

  function open() {
    const activeStore = store();

    if (!activeStore) {
      ui()?.present("Profile", "<p>Profile is not available.</p>");
      return;
    }

    const state = activeStore.getState();
    const profile = state.profile || { name: "PLAYER", avatar: "PG" };
    const stats = activeStore.getStats();

    const memberSince = profile.createdAt
      ? new Date(profile.createdAt).toLocaleDateString("en-US", {
          month: "long",
          year: "numeric"
        })
      : "";
    // A corrupt or missing date must not render "Invalid Date".
    const memberLine = memberSince && !/Invalid/.test(memberSince)
      ? `Playing since ${escapeHtml(memberSince)}`
      : "Welcome, new player";

    ui()?.present(
      "Player Profile",
      `
      <form class="profile-form" id="profileForm" novalidate>
        <div class="profile-identity">
          ${avatarPreview(profile.avatar)}
          <div class="profile-summary">
            <strong id="profilePreviewName">${escapeHtml(profile.name)}</strong>
            <span>${memberLine}</span>
          </div>
        </div>

        <label class="field">
          <span>Display name</span>
          <input id="profileName" type="text" maxlength="${NAME_LIMIT}"
                 value="${escapeHtml(profile.name)}"
                 autocomplete="off" spellcheck="false"
                 aria-describedby="profileError" />
          <small class="field-hint">
            <span id="profileCount">${profile.name.length}</span>/${NAME_LIMIT}
          </small>
        </label>

        <label class="field">
          <span>Avatar</span>
          <input id="profileAvatar" type="text" maxlength="${AVATAR_LIMIT}"
                 value="${escapeHtml(profile.avatar)}"
                 autocomplete="off" spellcheck="false"
                 aria-describedby="profileError" />
          <small class="field-hint">Up to ${AVATAR_LIMIT} characters or an emoji</small>
        </label>

        <p class="field-error" id="profileError" role="alert"></p>

        <div class="stat-tiles">
          <div class="stat-tile">
            <span>Total XP</span>
            <strong>${formatNumber(stats.xp)}</strong>
          </div>
          <div class="stat-tile">
            <span>Accuracy</span>
            <strong>${stats.accuracy}%</strong>
          </div>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn-primary" id="profileSave">
            Save profile
          </button>
        </div>
      </form>
    `
    );

    wireForm(activeStore);
  }

  function wireForm(activeStore) {
    const form = document.getElementById("profileForm");
    const nameInput = document.getElementById("profileName");
    const avatarInput = document.getElementById("profileAvatar");
    const count = document.getElementById("profileCount");
    const error = document.getElementById("profileError");
    const previewName = document.getElementById("profilePreviewName");

    if (!form || !nameInput || !avatarInput) return;

    function refresh() {
      const name = nameInput.value.trim();
      const avatar = firstGrapheme(avatarInput.value);

      if (count) count.textContent = String(name.length);
      if (previewName) previewName.textContent = name || "PLAYER";
      if (error) error.textContent = validationMessage(name, avatar);

      return { name, avatar };
    }

    nameInput.addEventListener("input", refresh);
    avatarInput.addEventListener("input", refresh);

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const { name, avatar } = refresh();
      const problem = validationMessage(name, avatar);

      if (problem) {
        if (error) error.textContent = problem;
        nameInput.focus();
        return;
      }

      const saved = activeStore.updateProfile({ name, avatar });

      // A false return means "not written to disk", which is not the same
      // as "not applied": when storage is full or blocked the store keeps
      // working in memory. Check the state rather than trusting the flag,
      // and never tell the player their save failed when it did not.
      const applied =
        activeStore.getState().profile.name === name &&
        activeStore.getState().profile.avatar === avatar;
      const memoryOnly = activeStore.isMemoryOnly?.() === true;

      if (applied) {
        window.PGZX1Audio?.tap?.();
        window.PGZX1UI?.setContent(
          `
          <div class="confirm-panel">
            <strong>Profile saved</strong>
            <p>${
              memoryOnly || !saved
                ? "Saved for this session only \u2014 this device is not accepting storage right now."
                : "Your name and avatar are stored on this device."
            }</p>
            <button type="button" class="btn-primary" id="profileDone">
              Back to home
            </button>
          </div>
        `
        );

        document
          .getElementById("profileDone")
          ?.addEventListener("click", () => window.PGZX1UI?.closeDialog());

        // Let the home screen repaint its greeting immediately.
        window.dispatchEvent(
          new CustomEvent("pgzx1:profile-updated", {
            detail: { name, avatar }
          })
        );
        return;
      }

      if (error) {
        error.textContent = "Could not save your profile. Please try again.";
      }
    });

    // Focus the name field so keyboard users land in the right place.
    nameInput.focus?.();
  }

  window.PGZX1Profile = Object.freeze({ open });
})();
