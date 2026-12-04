/*
 * ProudGeonZer0QuizX1 — audio feedback
 *
 * Tones are synthesised with the native WebAudio API. No audio files, no
 * library, nothing to download — the whole module is smaller than one
 * short sound effect would be.
 *
 * Every entry point is defensive: if WebAudio is missing, blocked, or the
 * context cannot start, the game keeps working silently. Audio is a
 * garnish, never a dependency.
 */
(function () {
  "use strict";

  let context = null;
  let failed = false;

  // Browsers refuse to start an AudioContext until the user interacts
  // with the page. Nothing here runs until a quiz actually begins.
  function getContext() {
    if (failed) return null;
    if (context) return context;

    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) {
        failed = true;
        return null;
      }

      context = new Ctor();
      return context;
    } catch (error) {
      failed = true;
      return null;
    }
  }

  function soundEnabled() {
    try {
      const settings = window.PGZX1Store?.getState()?.settings;
      // Absent store means we are not on a page that owns settings yet;
      // stay silent rather than surprise the player.
      if (!settings) return false;
      return settings.sound === true;
    } catch (error) {
      return false;
    }
  }

  function resumesCleanly(ctx) {
    if (ctx.state === "running") return true;
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      // Fire and forget: a rejected promise must not break the quiz.
      try {
        const pending = ctx.resume();
        if (pending && typeof pending.catch === "function") {
          pending.catch(() => {});
        }
      } catch (error) {
        return false;
      }
    }
    return true;
  }

  /*
   * One short tone. `duration` is in seconds, `delay` offsets the start so
   * several calls can form a phrase without scheduling machinery.
   */
  function tone(frequency, duration, options = {}) {
    if (!soundEnabled()) return false;

    const ctx = getContext();
    if (!ctx || !resumesCleanly(ctx)) return false;

    try {
      const at = ctx.currentTime + (options.delay || 0);
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();

      oscillator.type = options.type || "sine";
      oscillator.frequency.setValueAtTime(frequency, at);

      // A quick attack then a smooth decay. Starting at full volume
      // clicks; this ramps instead.
      const peak = Math.max(0, Math.min(0.35, options.volume ?? 0.16));
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(peak, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        at + Math.max(0.05, duration)
      );

      oscillator.connect(gain);
      gain.connect(ctx.destination);

      oscillator.start(at);
      oscillator.stop(at + Math.max(0.05, duration) + 0.02);

      return true;
    } catch (error) {
      return false;
    }
  }

  /* ---------- SOUNDS ---------- */

  // Rising perfect fifth: unambiguously positive without being shrill.
  function correct() {
    tone(660, 0.12, { type: "sine" });
    tone(990, 0.16, { type: "sine", delay: 0.09 });
  }

  // Low, short, falling: conveys "no" without a punishing buzzer.
  function wrong() {
    tone(220, 0.18, { type: "triangle", volume: 0.13 });
    tone(165, 0.2, { type: "triangle", delay: 0.08, volume: 0.11 });
  }

  // Arpeggio for finishing a run.
  function complete() {
    [523, 659, 784, 1046].forEach((frequency, index) => {
      tone(frequency, 0.18, { type: "sine", delay: index * 0.09 });
    });
  }

  // Neutral blip for UI confirmation such as saving a profile.
  function tap() {
    tone(880, 0.06, { type: "sine", volume: 0.08 });
  }

  // Exposed so settings can preview a change the moment it is toggled.
  function preview() {
    return tone(760, 0.1, { type: "sine" });
  }

  function isSupported() {
    return Boolean(window.AudioContext || window.webkitAudioContext);
  }

  window.PGZX1Audio = Object.freeze({
    correct,
    wrong,
    complete,
    tap,
    preview,
    isSupported
  });
})();
