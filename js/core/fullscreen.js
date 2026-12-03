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

  let immersive = false;
  let listeners = [];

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

  function enter() {
    // Tier 2 is applied first and synchronously. If the Fullscreen API is
    // blocked (iframe without allow="fullscreen") or unsupported (iOS
    // Safari), the player still gets an immersive screen rather than a
    // button that appears to do nothing.
    applyImmersive(true);
    rememberPreference(true);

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
  }

  window.PGZX1Fullscreen = Object.freeze({
    enter,
    exit,
    toggle,
    getState,
    subscribe,
    isImmersive: () => immersive
  });

  document.dispatchEvent(new CustomEvent("pgzx1:fullscreen-ready"));
})();
