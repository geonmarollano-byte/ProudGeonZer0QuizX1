/* ==========================================
   PROUD GEON ZER0QUIZX1
   RELIABLE LOADING CONTROLLER
========================================== */

"use strict";

(() => {
  const MIN_DISPLAY_MS = 1500;
  const MAX_WAIT_FOR_LOAD_MS = 5000;
  const HIDE_DELAY_MS = 350;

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
  let quoteTimer = null;
  let hideTimer = null;
  let startTime = 0;
  let quoteIndex = 0;

  const get = (id) => document.getElementById(id);

  function setProgress(value) {
    const progress = Math.max(0, Math.min(100, Math.round(value)));
    const percent = get("loader-percent");
    const fill = get("loader-progress-fill");

    if (percent) percent.textContent = `${progress}%`;
    if (fill) {
      fill.style.width = `${progress}%`;
      fill.setAttribute("aria-valuenow", String(progress));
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

  function finish() {
    if (finished) return;
    finished = true;

    window.clearInterval(quoteTimer);
    window.clearTimeout(hideTimer);
    setProgress(100);
    setStatus("WELCOME TO PROUD GEON!");

    const elapsed = performance.now() - startTime;
    const remaining = Math.max(0, MIN_DISPLAY_MS - elapsed);
    hideTimer = window.setTimeout(hideLoader, remaining + HIDE_DELAY_MS);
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

    // Wait for page resources, but never let a slow resource trap the user.
    const resourcesReady = new Promise((resolve) => {
      if (document.readyState === "complete") {
        resolve();
      } else {
        window.addEventListener("load", resolve, { once: true });
      }
      window.setTimeout(resolve, MAX_WAIT_FOR_LOAD_MS);
    });

    resourcesReady.then(() => {
      if (finished) return;

      const reducedMotion = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      if (reducedMotion) {
        finish();
        return;
      }

      const animationStart = performance.now();
      const duration = 1100;

      function animate(now) {
        if (finished) return;

        const fraction = Math.min(1, (now - animationStart) / duration);
        // Ease-out progression while still reaching every integer percentage.
        const eased = 1 - Math.pow(1 - fraction, 2);
        setProgress(1 + eased * 99);

        if (fraction < 1) {
          window.requestAnimationFrame(animate);
        } else {
          finish();
        }
      }

      setStatus("PREPARING YOUR EXPERIENCE...");
      window.requestAnimationFrame(animate);
    });
  }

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
