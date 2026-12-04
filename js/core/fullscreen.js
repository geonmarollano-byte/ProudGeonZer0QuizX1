/* ==========================================
   PROUD GEON ZER0QUIZX1
   FULLSCREEN MANAGER
   Hybrid: real Fullscreen API when available,
   immersive CSS mode everywhere else.
========================================== */

"use strict";

(() => {
  const DOCUMENT_CLASS = "pgzx1-immersive";
  const STORAGE_KEY = "pgzx1_prefer_fullscreen";

  // Native fullscreen can only start from a user gesture. When the player
  // has opted in, the first interaction anywhere is used to grant it, so
  // they are not forced to hunt for a button. Declared here because the
  // restore-on-load block below runs at parse time.
  const AUTO_EVENTS = ["pointerdown", "keydown", "touchend"];

  let immersive = false;
  let listeners = [];

  // True once the player has opted in through Settings and we have not yet
  // been able to act on it this session.
  let autoPending = false;
  let autoArmed = false;

  const root = () => document.documentElement;

  function apiElement() {
    const el = document.fullscreenElement ||
      document.webkitFullscreenElement ||
      null;
    return el || null;
  }

  function apiSupported() {
    const el = root();
    if (!el) return false;

    // Safari on iOS exposes these but rejects the call, so also require a
    // real implementation rather than just the property existing.
    return Boolean(
      el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.msRequestFullscreen
    );
  }

  function notify() {
    const state = getState();
    listeners.forEach((listener) => {
      try {
        listener(state);
      } catch (error) {
        console.error("A fullscreen subscriber failed.", error);
      }
    });

    window.dispatchEvent(new CustomEvent("pgzx1:fullscreen-change", {
      detail: state
    }));
  }

  function getState() {
    const native = Boolean(apiElement());

    return {
      // Active means "the player is getting a fullscreen experience",
      // whether that came from the API or from CSS.
      active: native || immersive,
      native,
      immersive,
      // Reported so the UI can explain why the address bar is still
      // visible instead of silently doing nothing.
      apiSupported: apiSupported()
    };
  }

  function applyImmersive(on) {
    immersive = Boolean(on);

    const el = root();
    if (!el) return;

    if (immersive) {
      el.classList.add(DOCUMENT_CLASS);
    } else {
      el.classList.remove(DOCUMENT_CLASS);
    }
  }

  function rememberPreference(on) {
    try {
      localStorage.setItem(STORAGE_KEY, on ? "1" : "0");
    } catch (error) {
      // Preference is a convenience; never block the game for it.
    }
  }

  function readPreference() {
    try {
      return localStorage.getItem(STORAGE_KEY) === "1";
    } catch (error) {
      return false;
    }
  }

  /* ---------- ENTER ---------- */

  function enter(options = {}) {
    // Tier 2 is applied first and synchronously. If the Fullscreen API is
    // blocked (iframe without allow="fullscreen") or unsupported (iOS
    // Safari), the player still gets an immersive screen rather than a
    // button that appears to do nothing.
    applyImmersive(true);

    if (!options.auto) {
      rememberPreference(true);
    }

    autoPending = false;

    const el = root();

    if (apiSupported()) {
      try {
        const request =
          el.requestFullscreen ||
          el.webkitRequestFullscreen ||
          el.msRequestFullscreen;

        const result = request.call(el, { navigationUI: "hide" });

        if (result && typeof result.catch === "function") {
          result.catch(() => {
            // Expected inside restrictive iframes. Tier 2 already covers us.
          });
        }
      } catch (error) {
        // Same story: keep the immersive layer.
      }
    }

    notify();
    return getState();
  }

  /* ---------- EXIT ---------- */

  function exit() {
    applyImmersive(false);
    rememberPreference(false);
    autoPending = false;

    if (apiElement()) {
      try {
        const exitFn =
          document.exitFullscreen ||
          document.webkitExitFullscreen ||
          document.msExitFullscreen;

        const result = exitFn && exitFn.call(document);

        if (result && typeof result.catch === "function") {
          result.catch(() => {});
        }
      } catch (error) {
        // Nothing else to do; the CSS layer is already off.
      }
    }

    notify();
    return getState();
  }

  function toggle() {
    return getState().active ? exit() : enter();
  }

  /* ---------- SYNC ---------- */

  // Leaving native fullscreen (Esc, Android back gesture, or a swipe)
  // must also clear the immersive class, otherwise the layout stays
  // collapsed with no way to recover.
  function handleApiChange() {
    if (!apiElement() && apiSupported()) {
      // Native fullscreen ended. Keep immersive only if the player has
      // not asked to leave; Esc is an explicit exit, so clear both.
      applyImmersive(false);
      rememberPreference(false);
    }

    notify();
  }

  function subscribe(listener) {
    if (typeof listener !== "function") return () => {};
    listeners.push(listener);
    return () => {
      listeners = listeners.filter((entry) => entry !== listener);
    };
  }

  ["fullscreenchange", "webkitfullscreenchange", "msfullscreenchange"]
    .forEach((type) => {
      document.addEventListener(type, handleApiChange);
    });

  // If the player asked for fullscreen before, restore it on the next
  // visit. Browsers will not grant native fullscreen without a gesture,
  // so this only restores the CSS layer.
  if (readPreference()) {
    applyImmersive(true);

    // Wait for the first gesture to upgrade to real fullscreen.
    autoPending = true;
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", armAuto);
    } else {
      armAuto();
    }
  }

  /* ---------- AUTO REQUEST ---------- */

  function disarmAuto() {
    autoArmed = false;
    AUTO_EVENTS.forEach((type) => {
      document.removeEventListener(type, handleFirstGesture, true);
    });
  }

  function handleFirstGesture(event) {
    if (!autoArmed) return;

    // A keyboard gesture must be a real key, not a modifier or Escape.
    if (event.type === "keydown" && (event.altKey || event.ctrlKey ||
        event.metaKey || event.key === "Escape")) {
      return;
    }

    disarmAuto();

    if (!autoPending) return;

    // Do not hijack a click that is already doing something important,
    // such as leaving fullscreen.
    if (event.type === "pointerdown" && event.button > 0) return;

    enter({ auto: true });
  }

  function armAuto() {
    if (autoArmed) return;

    autoArmed = true;
    AUTO_EVENTS.forEach((type) => {
      document.addEventListener(type, handleFirstGesture, true);
    });
  }

  /*
   * Called by Settings. `enabled` is the stored preference: turn it on and
   * the next gesture requests fullscreen; turn it off and we leave.
   */
  function setPreference(enabled) {
    const on = Boolean(enabled);

    if (on) {
      rememberPreference(true);

      // Apply the immersive layout right away so the player sees the
      // result of the switch immediately; the next gesture upgrades it
      // to real browser fullscreen.
      applyImmersive(true);

      autoPending = true;
      armAuto();
      notify();
      return getState();
    }

    autoPending = false;
    disarmAuto();
    rememberPreference(false);

    if (getState().active) return exit();
    notify();
    return getState();
  }

  function preferenceEnabled() {
    return readPreference();
  }

  window.PGZX1Fullscreen = Object.freeze({
    enter,
    exit,
    toggle,
    getState,
    subscribe,
    setPreference,
    preferenceEnabled,
    isImmersive: () => immersive
  });

  document.dispatchEvent(new CustomEvent("pgzx1:fullscreen-ready"));
})();
