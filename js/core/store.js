/* ==========================================
   PROUD GEON ZER0QUIZX1
   CENTRAL DATA STORE
   Single writer for persisted player state.
========================================== */

"use strict";

(() => {
  const STORAGE_KEY = "pgzx1_player_v1";
  const LEGACY_THEME_KEY = "pgzx1_home_theme";
  const SCHEMA_VERSION = 1;

  const DEFAULT_STATE = Object.freeze({
    version: SCHEMA_VERSION,
    profile: {
      name: "PLAYER",
      avatar: "PG",
      createdAt: null
    },
    settings: {
      theme: "dark",
      sound: true,
      music: false,
      animations: true
    },
    stats: {
      played: 0,
      correct: 0,
      total: 0,
      bestScore: 0,
      bestStreak: 0,
      xp: 0
    },
    achievements: {},
    collection: [],
    history: []
  });

  const HISTORY_LIMIT = 50;

  const isPlainObject = (value) =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);

  const toCount = (value) => {
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0) return 0;
    return Math.floor(number);
  };

  const clone = (value) => JSON.parse(JSON.stringify(value));

  function mergeDefaults(target, defaults) {
    const output = {};

    Object.keys(defaults).forEach((key) => {
      const fallback = defaults[key];
      const incoming = target?.[key];

      if (isPlainObject(fallback)) {
        // A default of {} describes an open-ended map (achievements are
        // keyed by id), not a fixed shape. Recursing into zero keys would
        // discard every stored entry, so treat it as pass-through data.
        output[key] = Object.keys(fallback).length === 0
          ? (isPlainObject(incoming) ? { ...incoming } : {})
          : mergeDefaults(
              isPlainObject(incoming) ? incoming : {},
              fallback
            );
      } else if (Array.isArray(fallback)) {
        output[key] = Array.isArray(incoming)
          ? incoming.slice(0, HISTORY_LIMIT)
          : [];
      } else {
        output[key] =
          incoming === undefined ? fallback : incoming;
      }
    });

    return output;
  }

  function sanitize(state) {
    const safe = mergeDefaults(state || {}, DEFAULT_STATE);

    safe.version = SCHEMA_VERSION;
    safe.profile.name =
      String(safe.profile.name || "PLAYER").slice(0, 16) || "PLAYER";
    safe.profile.avatar =
      String(safe.profile.avatar || "PG").slice(0, 2) || "PG";

    safe.stats.played = toCount(safe.stats.played);
    safe.stats.correct = toCount(safe.stats.correct);
    safe.stats.total = toCount(safe.stats.total);
    safe.stats.bestScore = toCount(safe.stats.bestScore);
    safe.stats.bestStreak = toCount(safe.stats.bestStreak);
    safe.stats.xp = toCount(safe.stats.xp);

    // Correct answers can never exceed questions answered.
    safe.stats.correct = Math.min(safe.stats.correct, safe.stats.total);

    safe.settings.sound = Boolean(safe.settings.sound);
    safe.settings.music = Boolean(safe.settings.music);
    safe.settings.animations = Boolean(safe.settings.animations);

    const allowedThemes = ["original", "light", "dark"];
    if (!allowedThemes.includes(safe.settings.theme)) {
      safe.settings.theme = "dark";
    }

    // History entries are shown back to the player, so each one is
    // rebuilt from the fields the UI reads. Unknown keys are dropped and
    // every number is forced into a sane range.
    const sourceHistory = Array.isArray(safe.history) ? safe.history : [];

    safe.history = sourceHistory
      .filter(isPlainObject)
      .slice(0, HISTORY_LIMIT)
      .map((entry) => {
        const total = toCount(entry.total);
        const correct = Math.min(toCount(entry.correct), total);
        const at = String(entry.at || "");

        return {
          at: Number.isFinite(Date.parse(at))
            ? at
            : new Date(0).toISOString(),
          mode: String(entry.mode || "classic").slice(0, 24),
          category:
            typeof entry.category === "string"
              ? entry.category.slice(0, 32)
              : null,
          correct,
          total,
          accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
          score: toCount(entry.score),
          xp: toCount(entry.xp)
        };
      });

    return safe;
  }

  /* ---------- PERSISTENCE ---------- */

  let memoryFallback = null;
  let memoryOnly = false;

  function readRaw() {
    if (memoryOnly) return memoryFallback;

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (error) {
      console.warn("Saved data could not be read.", error);
      memoryOnly = true;
      memoryFallback = null;
      return null;
    }
  }

  function writeRaw(state) {
    if (memoryOnly) {
      memoryFallback = state;
      return false;
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      // Storage can be full, disabled, or blocked in private mode.
      // Keep working in memory so the session is not lost mid-play.
      console.warn("Progress could not be saved to this device.", error);
      memoryOnly = true;
      memoryFallback = state;
      return false;
    }
  }

  /* ---------- MIGRATION ---------- */

  function migrate(state) {
    if (!state) return null;

    // v0 had only a theme preference stored under its own key.
    if (!state.version && state.theme) {
      return {
        ...DEFAULT_STATE,
        settings: { ...DEFAULT_STATE.settings, theme: state.theme }
      };
    }

    return state;
  }

  function adoptLegacyTheme(state) {
    if (state.settings.theme !== DEFAULT_STATE.settings.theme) {
      return state;
    }

    try {
      const legacy = localStorage.getItem(LEGACY_THEME_KEY);
      const allowedThemes = ["original", "light", "dark"];
      if (legacy && allowedThemes.includes(legacy)) {
        state.settings.theme = legacy;
      }
    } catch (error) {
      // Legacy key is optional; ignore when storage is unavailable.
    }

    return state;
  }

  // Order matters: migrate the raw shape, then normalise it so every
  // branch is guaranteed to exist, and only then read the legacy theme.
  // Reading legacy settings before sanitize would throw on partial saves.
  let state = sanitize(migrate(readRaw()) || clone(DEFAULT_STATE));
  state = adoptLegacyTheme(state);

  if (state.profile.createdAt === null) {
    state.profile.createdAt = new Date().toISOString();
  }

  /* ---------- SUBSCRIBERS ---------- */

  const listeners = new Set();

  function subscribe(listener) {
    if (typeof listener !== "function") return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function notify(reason) {
    const snapshot = getState();
    listeners.forEach((listener) => {
      try {
        listener(snapshot, reason);
      } catch (error) {
        console.error("A store subscriber failed.", error);
      }
    });
  }

  function commit(reason) {
    state = sanitize(state);
    const persisted = writeRaw(state);
    notify(reason);
    return persisted;
  }

  /* ---------- PUBLIC API ---------- */

  function getState() {
    return clone(state);
  }

  function getStats() {
    const { played, correct, total, bestScore, bestStreak, xp } =
      state.stats;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

    return { played, correct, total, bestScore, bestStreak, xp, accuracy };
  }

  function setTheme(theme) {
    const allowedThemes = ["original", "light", "dark"];
    if (!allowedThemes.includes(theme)) return false;

    state.settings.theme = theme;
    return commit("theme");
  }

  function updateSettings(patch) {
    if (!isPlainObject(patch)) return false;

    const allowed = ["sound", "music", "animations", "theme"];

    allowed.forEach((key) => {
      if (patch[key] === undefined) return;

      if (key === "theme") {
        const allowedThemes = ["original", "light", "dark"];
        if (allowedThemes.includes(patch.theme)) {
          state.settings.theme = patch.theme;
        }
        return;
      }

      state.settings[key] = Boolean(patch[key]);
    });

    return commit("settings");
  }

  function updateProfile(patch) {
    if (!isPlainObject(patch)) return false;

    if (typeof patch.name === "string") {
      state.profile.name =
        patch.name.trim().slice(0, 16) || "PLAYER";
    }

    if (typeof patch.avatar === "string") {
      state.profile.avatar =
        patch.avatar.trim().slice(0, 2) || "PG";
    }

    return commit("profile");
  }

  function recordResult(result) {
    if (!isPlainObject(result)) return false;

    const correct = toCount(result.correct);
    const total = toCount(result.total);
    if (total <= 0) return false;

    const safeCorrect = Math.min(correct, total);
    const accuracy = Math.round((safeCorrect / total) * 100);
    const mode = String(result.mode || "classic").slice(0, 24);

    state.stats.played += 1;
    state.stats.correct += safeCorrect;
    state.stats.total += total;
    state.stats.xp += toCount(result.xp);
    state.stats.bestScore = Math.max(
      state.stats.bestScore,
      toCount(result.score)
    );

    // Longest correct streak across all runs. The engine already computes
    // it per run; this keeps the all-time maximum.
    state.stats.bestStreak = Math.max(
      state.stats.bestStreak,
      toCount(result.bestStreak)
    );

    state.history.unshift({
      at: new Date().toISOString(),
      mode,
      category:
        typeof result.category === "string"
          ? result.category.slice(0, 32)
          : null,
      correct: safeCorrect,
      total,
      accuracy,
      score: toCount(result.score),
      xp: toCount(result.xp)
    });

    if (state.history.length > HISTORY_LIMIT) {
      state.history.length = HISTORY_LIMIT;
    }

    return commit("result");
  }

  function recordAchievements(unlocked) {
    if (!Array.isArray(unlocked) || unlocked.length === 0) return false;

    const before = Object.keys(state.achievements).length;

    unlocked.forEach((id) => {
      const key = String(id || "").slice(0, 40);
      if (!key || state.achievements[key]) return;
      state.achievements[key] = new Date().toISOString();
    });

    if (Object.keys(state.achievements).length === before) {
      return false;
    }

    return commit("achievements");
  }

  function recordCollection(items) {
    if (!Array.isArray(items) || items.length === 0) return false;

    const before = state.collection.length;

    items.forEach((id) => {
      const key = String(id || "").slice(0, 40);
      if (key && !state.collection.includes(key)) {
        state.collection.push(key);
      }
    });

    if (state.collection.length === before) return false;

    return commit("collection");
  }

  function resetProgress() {
    const keepProfile = clone(state.profile);
    const keepSettings = clone(state.settings);

    state = sanitize({
      ...clone(DEFAULT_STATE),
      profile: keepProfile,
      settings: keepSettings
    });

    return commit("reset");
  }

  function exportState() {
    return JSON.stringify(getState(), null, 2);
  }

  window.PGZX1Store = Object.freeze({
    SCHEMA_VERSION,
    STORAGE_KEY,
    subscribe,
    getState,
    getStats,
    setTheme,
    updateSettings,
    updateProfile,
    recordResult,
    recordAchievements,
    recordCollection,
    resetProgress,
    exportState,
    isMemoryOnly: () => memoryOnly
  });

  document.dispatchEvent(new CustomEvent("pgzx1:store-ready"));
})();
