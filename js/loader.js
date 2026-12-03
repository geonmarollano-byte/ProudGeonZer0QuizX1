/* ==========================================
   PROUD GEON ZER0QUIZX1
   RELIABLE LOADING CONTROLLER
========================================== */

"use strict";

(() => {
  const MIN_DISPLAY_MS = 10000;
  const MAX_WAIT_FOR_LOAD_MS = 5000;
  const APP_SCRIPT_FAILSAFE_MS = 10000;
  const HIDE_DELAY_MS = 350;
  const RESOURCE_PROGRESS_CAP = 40;
  const APP_PROGRESS_CAP = 95;

  const quotes = [
    "Every expert was once a beginner.",
    "Your knowledge is your power.",
    "Keep learning. Keep growing.",
    "Greatness starts with one question.",
    "Believe in your progress.",
    "Every challenge makes you stronger.",
    "Small steps lead to great achievements.",
    "Never stop discovering your potential.",
    "Your next answer could change everything."
  ];

  let started = false;
  let finished = false;
  let failed = false;
  let finalized = false;
  let resourcesReady = false;
  let completionScheduled = false;
  let quoteTimer = null;
  let hideTimer = null;
  let failsafeTimer = null;
  let progressFrame = null;
  let startTime = 0;
  let quoteIndex = 0;
  let lastAnnouncedStep = -1;

  const reducedMotion = Boolean(
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );

  const get = (id) => document.getElementById(id);

  function setProgress(value) {
    const progress = Math.max(0, Math.min(100, Math.round(value)));
    const percent = get("loader-percent");
    const fill = get("loader-progress-fill");

    if (percent) percent.textContent = `${progress}%`;
    if (fill) {
      fill.style.width = `${progress}%`;

      // Assistive technology needs coarse progress, not per-frame updates.
      // Report in 10-point steps so a screen reader gets 11 changes instead
      // of roughly 600, while the visible bar keeps animating smoothly.
      const step = Math.floor(progress / 10) * 10;

      if (step !== lastAnnouncedStep) {
        lastAnnouncedStep = step;
        fill.setAttribute("aria-valuenow", String(step));
        fill.setAttribute("aria-valuetext", `${step}%`);
      }
    }
  }

  function setStatus(message) {
    const status = get("loader-status-text");
    if (status) status.textContent = message;
  }

  function rotateQuotes() {
    const quote = get("loader-quote");
    if (!quote) return;

    quoteTimer = window.setInterval(() => {
      quoteIndex = (quoteIndex + 1) % quotes.length;
      quote.textContent = quotes[quoteIndex];
    }, 3000);
  }

  function hideLoader() {
    const loader = get("pgzx1-loader");
    if (loader) {
      loader.classList.add("loader-hidden");
      loader.setAttribute("aria-hidden", "true");
      window.setTimeout(() => loader.remove(), 800);
    }
    document.documentElement.classList.add("pgzx1-app-ready");
  }

  function stopProgress() {
    if (progressFrame !== null) {
      window.cancelAnimationFrame(progressFrame);
      progressFrame = null;
    }
  }

  function finalize() {
    if (finalized) return;
    finalized = true;

    stopProgress();
    window.clearInterval(quoteTimer);
    setProgress(100);
    setStatus("WELCOME TO PROUD GEON!");

    // hideLoader() owns the pgzx1-app-ready class; announce completion
    // afterwards so the game shell can switch into play exactly once.
    hideTimer = window.setTimeout(() => {
      hideLoader();
      window.dispatchEvent(new CustomEvent("pgzx1:loader-complete"));
    }, HIDE_DELAY_MS);
  }

  function finalizeFailure(message) {
    if (finalized) return;
    finalized = true;

    stopProgress();
    window.clearInterval(quoteTimer);
    setStatus(message);

    // Never show 100% or a success message when initialization failed.
    hideTimer = window.setTimeout(() => {
      hideLoader();
      window.dispatchEvent(new CustomEvent("pgzx1:loader-error", {
        detail: { message }
      }));
    }, HIDE_DELAY_MS);
  }

  function scheduleAtMinimum(callback) {
    const elapsed = performance.now() - startTime;
    const remaining = Math.max(0, MIN_DISPLAY_MS - elapsed);
    hideTimer = window.setTimeout(callback, remaining);
  }

  function scheduleCompletion() {
    if (completionScheduled || !started || !finished) return;
    completionScheduled = true;
    scheduleAtMinimum(finalize);
  }

  function scheduleFailure(message) {
    if (completionScheduled || !started) return;
    completionScheduled = true;
    scheduleAtMinimum(() => finalizeFailure(message));
  }

  function finish() {
    if (finished || failed) return;
    finished = true;
    window.clearTimeout(failsafeTimer);

    if (!started) return;

    if (reducedMotion && !finalized) {
      setProgress(APP_PROGRESS_CAP);
    }

    scheduleCompletion();
  }

  function handleFailure(message, error) {
    if (finished || failed) return;
    failed = true;
    window.clearTimeout(failsafeTimer);

    if (error) {
      console.error(message, error);
    } else {
      console.error(message);
    }

    if (!started) return;
    scheduleFailure("LOADING INCOMPLETE");
  }

  function startProgress() {
    if (reducedMotion) return;

    const tick = () => {
      if (finalized) return;

      const elapsed = performance.now() - startTime;
      let target = (elapsed / MIN_DISPLAY_MS) * 100;

      // Resource readiness and application readiness are separate gates.
      // The bar never claims completion before both are verified.
      if (!resourcesReady) {
        target = Math.min(target, RESOURCE_PROGRESS_CAP);
      }

      if (!finished) {
        target = Math.min(target, APP_PROGRESS_CAP);
      }

      // 100% is reserved for finalize(), after readiness is verified.
      setProgress(Math.max(1, Math.min(99, target)));
      progressFrame = window.requestAnimationFrame(tick);
    };

    progressFrame = window.requestAnimationFrame(tick);
  }

  function start() {
    if (started) return;
    started = true;
    startTime = performance.now();

    const loader = get("pgzx1-loader");
    if (!loader) {
      document.documentElement.classList.add("pgzx1-app-ready");
      return;
    }

    setProgress(1);
    setStatus("INITIALIZING GAME...");
    rotateQuotes();

    // Page resources are only one input. This fallback must never be
    // treated as proof that the application initialized successfully.
    const resourceWait = new Promise((resolve) => {
      if (document.readyState === "complete") {
        resolve();
      } else {
        window.addEventListener("load", resolve, { once: true });
      }
      window.setTimeout(resolve, MAX_WAIT_FOR_LOAD_MS);
    });

    resourceWait.then(() => {
      resourcesReady = true;
      if (finalized) return;

      setStatus("PREPARING YOUR EXPERIENCE...");

      if (reducedMotion) {
        setProgress(
          finished ? APP_PROGRESS_CAP : RESOURCE_PROGRESS_CAP
        );
      }
    });

    // app.js sets window.PGZX1App.loaded when it executes. If it never
    // executed, release the user instead of leaving the loader forever.
    // Slow initialization from a loaded app is not cut off by a timer.
    if (!finished && !failed && !window.PGZX1App?.loaded) {
      failsafeTimer = window.setTimeout(() => {
        handleFailure(
          "Application script did not report its state. " +
          "Releasing the loader without confirming initialization."
        );
      }, APP_SCRIPT_FAILSAFE_MS);
    }

    startProgress();

    if (finished) {
      scheduleCompletion();
    } else if (failed) {
      scheduleFailure("LOADING INCOMPLETE");
    }
  }

  // Application readiness handshake. app.js dispatches these only after
  // its required initialization tasks have completed successfully.
  window.addEventListener("pgzx1:app-ready", (event) => {
    const steps = event.detail?.steps;

    if (Array.isArray(steps) && steps.length) {
      setStatus(`PREPARED: ${steps.length} MODULES READY`);
    }

    finish();
  });

  window.addEventListener("pgzx1:app-error", (event) => {
    handleFailure(
      "Home screen initialization failed.",
      event.detail?.error
    );
  });

  // Recover state if the application finished before this script ran.
  const appState = window.PGZX1App;

  if (appState?.ready) {
    finished = true;
  } else if (appState?.error) {
    failed = true;
    console.error(
      "Home screen initialization failed before the loader started.",
      appState.error
    );
  }

  /* ---------- FULLSCREEN CONTROL ---------- */

  // The button lives above the progress area and is its own control, so
  // it is never announced as part of the loading status.
  function syncFullscreenButton(state) {
    const button = get("loaderFullscreen");
    if (!button) return;

    button.setAttribute("aria-pressed", state.active ? "true" : "false");
    button.setAttribute(
      "aria-label",
      state.active ? "Exit fullscreen" : "Enter fullscreen"
    );
    button.classList.toggle("is-active", state.active);
  }

  function initializeFullscreenControl() {
    const button = get("loaderFullscreen");
    const manager = window.PGZX1Fullscreen;

    if (!button || !manager) return;

    button.addEventListener("click", () => {
      manager.toggle();
    });

    manager.subscribe(syncFullscreenButton);
    syncFullscreenButton(manager.getState());
  }

  initializeFullscreenControl();

  // Public API retained for future game-data integration.
  window.PGZX1Loader = Object.freeze({
    start,
    finish,
    setProgress,
    setStatus
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();