/*
 * ProudGeonZer0QuizX1 — Settings module (System G)
 *
 * Every control here changes real behaviour. Nothing is displayed that
 * the game would ignore:
 *   theme      -> html[data-theme] and the theme-color meta tag
 *   animations -> html.pgzx1-no-animations
 *   sound      -> whether PGZX1Audio produces tones
 *   music      -> stored but hidden, because there is no music to gate yet
 */
(function () {
  "use strict";

  const RESET_PHRASE = "RESET";

  function store() {
    return window.PGZX1Store || null;
  }

  function ui() {
    return window.PGZX1UI || null;
  }

  function escapeHtml(value) {
    return ui()?.escapeHtml(value) ?? String(value ?? "");
  }

  // One place that answers "can this device do fullscreen, and is it on".
  function fsCheck() {
    const manager = window.PGZX1Fullscreen;
    if (!manager) return { supported: false, active: false };

    const state = manager.getState?.() || {};
    return {
      supported: state.apiSupported !== false,
      active:
        Boolean(state.active) || manager.preferenceEnabled?.() === true
    };
  }

  /* ---------- LIVE APPLICATION ---------- */

  // Applied at load and on every change so the document reflects settings
  // even before the settings dialog is ever opened.
  function applyAnimations(enabled) {
    const root = document.documentElement;
    if (!root?.classList) return;

    if (enabled) {
      root.classList.remove("pgzx1-no-animations");
    } else {
      root.classList.add("pgzx1-no-animations");
    }
  }

  function apply(saved) {
    if (!saved) return;

    if (saved.theme && window.PGZX1App?.setTheme) {
      window.PGZX1App.setTheme(saved.theme, { silent: true });
    } else if (saved.theme) {
      document.documentElement.dataset.theme = saved.theme;
    }

    applyAnimations(saved.animations !== false);
  }

  function initialize() {
    const saved = store()?.getState()?.settings;
    if (saved) apply(saved);
  }

  /* ---------- CONTROLS ---------- */

  function themeOptions(current) {
    return [
      ["dark", "Dark", "Deep space blue"],
      ["original", "Original", "Classic navy"],
      ["light", "Light", "High contrast day"]
    ]
      .map(
        ([value, label, note]) => `
      <label class="choice">
        <input type="radio" name="themeChoice" value="${value}"
          ${current === value ? "checked" : ""} />
        <span class="choice-body">
          <strong>${label}</strong>
          <small>${note}</small>
        </span>
      </label>
    `
      )
      .join("");
  }

  function toggleRow(id, label, description, checked, disabled) {
    return `
      <div class="toggle-row${disabled ? " is-disabled" : ""}">
        <div class="toggle-text">
          <strong>${escapeHtml(label)}</strong>
          <small>${escapeHtml(description)}</small>
        </div>
        <label class="switch">
          <input type="checkbox" id="${id}"
            ${checked ? "checked" : ""} ${disabled ? "disabled" : ""} />
          <span class="switch-track" aria-hidden="true"></span>
        </label>
      </div>
    `;
  }

  function open() {
    const activeStore = store();

    if (!activeStore) {
      ui()?.present("Settings", "<p>Settings are not available.</p>");
      return;
    }

    const settings = activeStore.getState().settings;
    const audioSupported = window.PGZX1Audio?.isSupported?.() === true;

    ui()?.present(
      "Game Settings",
      `
      <h3 class="section-label">Appearance</h3>
      <fieldset class="choice-group" id="themeGroup">
        <legend class="sr-only">Choose a theme</legend>
        ${themeOptions(settings.theme)}
      </fieldset>

      <h3 class="section-label">Feedback</h3>
      ${toggleRow(
        "settingAnimations",
        "Animations",
        "Transitions and motion effects",
        settings.animations !== false,
        false
      )}
      ${
        audioSupported
          ? toggleRow(
              "settingSound",
              "Sound effects",
              "Tones for correct and incorrect answers",
              settings.sound === true,
              false
            )
          : `<p class="modal-note">Sound effects are not supported by
             this browser, so the option is hidden.</p>`
      }
      ${
        fsCheck().supported
          ? toggleRow(
              "settingFullscreen",
              "Fullscreen",
              "Hides the browser and the preview frame",
              fsCheck().active,
              false
            )
          : `<p class="modal-note">Fullscreen is not available in this
             browser or preview, so the option is hidden.</p>`
      }

      <h3 class="section-label">Data</h3>
      <div class="settings-actions">
        <button type="button" class="btn-secondary" id="exportProgress">
          Export progress
        </button>
        <button type="button" class="btn-danger" id="showReset">
          Reset all progress
        </button>
      </div>
      <p class="modal-note" id="settingsNote">
        Progress is stored on this device only.
      </p>
    `
    );

    wire(activeStore, settings);
  }

  function wire(activeStore, settings) {
    const note = () => document.getElementById("settingsNote");
    const setNote = (text) => {
      const element = note();
      if (element) element.textContent = text;
    };

    /* Theme — applied immediately, no save button to forget. */
    document
      .getElementById("themeGroup")
      ?.querySelectorAll?.("input[name='themeChoice']")
      .forEach((input) => {
        input.addEventListener("change", () => {
          if (!input.checked) return;

          activeStore.updateSettings({ theme: input.value });

          if (window.PGZX1App?.setTheme) {
            window.PGZX1App.setTheme(input.value, { silent: true });
          } else {
            document.documentElement.dataset.theme = input.value;
          }

          window.PGZX1Audio?.tap?.();
          setNote("Appearance updated.");
        });
      });

    /* Animations */
    document
      .getElementById("settingAnimations")
      ?.addEventListener("change", (event) => {
        const enabled = event.target.checked;
        activeStore.updateSettings({ animations: enabled });
        applyAnimations(enabled);
        setNote(enabled ? "Animations on." : "Animations off.");
      });

    /* Fullscreen — the manager owns the pending first-gesture request
       and the stored flag, so the control just forwards the choice. */
    document
      .getElementById("settingFullscreen")
      ?.addEventListener("change", (event) => {
        const wants = event.target.checked;
        const manager = window.PGZX1Fullscreen;

        if (!manager) {
          setNote("Fullscreen is not available.");
          event.target.checked = false;
          return;
        }

        manager.setPreference(wants);

        setNote(
          wants
            ? "Fullscreen is on. Tap anywhere to enter it."
            : "Fullscreen is off."
        );
      });

    /* Sound — only rendered when the browser can actually produce it. */
    document
      .getElementById("settingSound")
      ?.addEventListener("change", (event) => {
        const enabled = event.target.checked;
        activeStore.updateSettings({ sound: enabled });

        // Preview after switching on, so the player hears what they chose.
        if (enabled) window.PGZX1Audio?.preview?.();
        setNote(enabled ? "Sound effects on." : "Sound effects off.");
      });

    /* Export */
    document.getElementById("exportProgress")?.addEventListener("click", () => {
      const payload = activeStore.exportState?.();

      if (!payload) {
        setNote("Export is not available.");
        return;
      }

      try {
        const blob = new Blob([payload], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "proudgeonzer0-progress.json";
        link.click?.();

        // Revoke on the next tick so the download can start first.
        setTimeout(() => URL.revokeObjectURL?.(url), 1000);
        setNote("Progress exported.");
      } catch (error) {
        setNote("Export failed. Your progress is unaffected.");
      }
    });

    /* Reset — two steps and an exact typed phrase. */
    document.getElementById("showReset")?.addEventListener("click", () => {
      showResetConfirmation();
    });

    function showResetConfirmation() {
      ui()?.setContent(
        `
        <div class="danger-panel">
          <strong>Reset all progress?</strong>
          <p>
            This erases your stats, XP, history and achievements.
            Your name, avatar and settings are kept.
            <strong>This cannot be undone.</strong>
          </p>
          <label class="field">
            <span>Type ${RESET_PHRASE} to confirm</span>
            <input id="resetConfirm" type="text" autocomplete="off"
                   spellcheck="false" />
          </label>
          <p class="field-error" id="resetError" role="alert"></p>
          <div class="form-actions">
            <button type="button" class="btn-secondary" id="cancelReset">
              Cancel
            </button>
            <button type="button" class="btn-danger" id="confirmReset" disabled>
              Reset progress
            </button>
          </div>
        </div>
      `
      );

      const input = document.getElementById("resetConfirm");
      const confirm = document.getElementById("confirmReset");
      const error = document.getElementById("resetError");

      input?.addEventListener("input", () => {
        const matches = input.value.trim().toUpperCase() === RESET_PHRASE;
        if (confirm) confirm.disabled = !matches;
        if (error) error.textContent = "";
      });

      document.getElementById("cancelReset")?.addEventListener("click", () => {
        open();
      });

      confirm?.addEventListener("click", () => {
        if (input?.value.trim().toUpperCase() !== RESET_PHRASE) return;

        const done = activeStore.resetProgress();

        // resetProgress() reports false for "not persisted", but the reset
        // has still been applied in memory. Verify the actual state so the
        // player is never told the reset failed when it succeeded.
        const applied = activeStore.getStats().played === 0;
        const memoryOnly = activeStore.isMemoryOnly?.() === true;

        if (!applied) {
          if (error) {
            error.textContent = "Reset failed. Your progress is unaffected.";
          }
          return;
        }

        // Re-apply settings because reset preserves them, and re-render
        // the home screen from the now-empty store.
        apply(activeStore.getState().settings);
        window.dispatchEvent(new CustomEvent("pgzx1:progress-reset"));

        ui()?.setContent(
          `
          <div class="confirm-panel">
            <strong>Progress reset</strong>
            <p>Stats, XP and history have been cleared.${
              memoryOnly || !done
                ? " (This session only \u2014 storage is unavailable.)"
                : ""
            }</p>
            <button type="button" class="btn-primary" id="resetDone">
              Back to home
            </button>
          </div>
        `
        );

        document
          .getElementById("resetDone")
          ?.addEventListener("click", () => ui()?.closeDialog());
      });

      input?.focus?.();
    }

    // Reflect the settings we were handed so the note is accurate.
    if (settings) apply(settings);
  }

  window.PGZX1Settings = Object.freeze({ open, initialize, apply });
})();
