"use strict";

const fs = require("fs");
const vm = require("vm");
const assert = require("assert");

const path = require("path");

const PROJECT_ROOT = path.join(__dirname, "..");
const LOADER_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/loader.js"),
  "utf8"
);
const APP_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/app.js"),
  "utf8"
);
const FULLSCREEN_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/core/fullscreen.js"),
  "utf8"
);
const QUESTIONS_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/data/questions.js"),
  "utf8"
);
const ENGINE_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/game/quiz-engine.js"),
  "utf8"
);
const PLAY_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/systems/play.js"),
  "utf8"
);
const STORE_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/core/store.js"),
  "utf8"
);
const UI_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/core/ui.js"),
  "utf8"
);
const AUDIO_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/core/audio.js"),
  "utf8"
);
const STATISTICS_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/systems/statistics.js"),
  "utf8"
);
const PROFILE_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/systems/profile.js"),
  "utf8"
);
const SETTINGS_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/systems/settings.js"),
  "utf8"
);
const ACHIEVEMENTS_DATA_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/data/achievements.js"),
  "utf8"
);
const ACHIEVEMENT_ENGINE_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/game/achievement-engine.js"),
  "utf8"
);
const ACHIEVEMENTS_MODULE_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/systems/achievements.js"),
  "utf8"
);
const COLLECTION_MODULE_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/systems/collection.js"),
  "utf8"
);
const LEADERBOARD_MODULE_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/systems/leaderboard.js"),
  "utf8"
);
const PROGRESSION_CODE = fs.readFileSync(
  path.join(PROJECT_ROOT, "js/systems/progression.js"),
  "utf8"
);
const HTML_SOURCE = fs.readFileSync(
  path.join(PROJECT_ROOT, "index.html"),
  "utf8"
);
const CSS_SOURCE = fs.readFileSync(
  path.join(PROJECT_ROOT, "css/style.css"),
  "utf8"
);

function createClock() {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  const rafs = new Map();

  return {
    now: () => now,
    rafCalls: 0,
    setTimeout(fn, delay = 0) {
      const id = nextId++;
      const wait = Number(delay);
      timers.set(id, {
        at: now + (Number.isFinite(wait) ? Math.max(0, wait) : 0),
        fn
      });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    setInterval(fn, delay = 0) {
      const id = nextId++;
      const interval = Math.max(1, Number(delay) || 0);
      timers.set(id, { at: now + interval, fn, interval });
      return id;
    },
    clearInterval(id) {
      timers.delete(id);
    },
    requestAnimationFrame(fn) {
      const id = nextId++;
      this.rafCalls++;
      rafs.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) {
      rafs.delete(id);
    },
    tick(ms) {
      const target = now + ms;
      let guard = 0;

      while (guard++ < 1000000) {
        let nextTimerAt = Infinity;
        for (const timer of timers.values()) {
          if (timer.at < nextTimerAt) nextTimerAt = timer.at;
        }

        const frameAt = rafs.size ? now + 16 : Infinity;
        const nextAt = Math.min(nextTimerAt, frameAt);
        if (nextAt > target) break;

        now = Math.max(now, nextAt);

        for (const [id, timer] of [...timers]) {
          if (timer.at <= now) {
            timers.delete(id);
            if (timer.interval) {
              timer.at = now + timer.interval;
              timers.set(id, timer);
            }
            timer.fn();
          }
        }

        if (rafs.size && frameAt <= now) {
          const pending = [...rafs.values()];
          rafs.clear();
          pending.forEach((fn) => fn(now));
        }
      }

      now = target;
    }
  };
}

function createElement(id) {
  const element = {
    id,
    textContent: "",
    style: {},
    attrs: {},
    attrSetCount: {},
    classes: new Set(),
    classAddCount: {},
    removed: false,
    removeCount: 0,
    open: false,
    classList: {
      add(...names) {
        for (const name of names) {
          element.classes.add(name);
          element.classAddCount[name] =
            (element.classAddCount[name] || 0) + 1;
        }
      },
      remove(...names) {
        for (const name of names) element.classes.delete(name);
      },
      contains(name) {
        return element.classes.has(name);
      },
      toggle(name, force) {
        if (force === undefined) {
          if (element.classes.has(name)) {
            element.classes.delete(name);
          } else {
            element.classes.add(name);
          }
        } else if (force) {
          element.classes.add(name);
        } else {
          element.classes.delete(name);
        }
        return element.classes.has(name);
      }
    },
    setAttribute(name, value) {
      element.attrs[name] = String(value);
      element.attrSetCount[name] =
        (element.attrSetCount[name] || 0) + 1;
    },
    getAttribute(name) {
      return element.attrs[name];
    },
    remove() {
      element.removed = true;
      element.removeCount++;
    },
    focus() {
      element.focused = true;
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    innerHTML: "",
    disabled: false,
    addEventListener() {},
    showModal() {
      element.open = true;
    },
    close() {
      element.open = false;
    }
  };

  return element;
}

function createEnvironment(options = {}) {
  const {
    readyState = "interactive",
    reducedMotion = false,
    appState,
    throwOnMetaQuery = false,
    storageSeed = null,
    failStorage = false,
    fullscreenApi = false,
    rejectFullscreen = false
  } = options;

  const clock = createClock();
  const elements = new Map();
  const ids = [
    "pgzx1-loader",
    "loader-percent",
    "loader-progress-fill",
    "loader-status-text",
    "loader-quote",
    "toast",
    "appModal",
    "modalTitle",
    "modalContent",
    "statPlayed",
    "statXP",
    "statAccuracy",
    "heroGreeting",
    "modal-close",
    "loaderFullscreen",
    "quizFullscreenToggle",
    "quizSeconds",
    "quizFeedback",
    "quizOptions",
    "quizQuit",
    "quizAgain",
    "quizDone"
  ];

  ids.forEach((id) => elements.set(id, createElement(id)));

  const documentElement = createElement("html");
  documentElement.dataset = {};

  let nativeFullscreenElement = null;

  if (fullscreenApi) {
    documentElement.requestFullscreen = function () {
      if (rejectFullscreen) {
        return Promise.reject(new Error("blocked by iframe policy"));
      }
      nativeFullscreenElement = documentElement;
      return Promise.resolve();
    };
  }

  const meta = createElement("meta");
  const documentListeners = new Map();
  const windowListeners = new Map();

  const addListener = (map, type, fn) => {
    if (!map.has(type)) map.set(type, []);
    map.get(type).push(fn);
  };

  const dispatch = (map, event) => {
    const listeners = [...(map.get(event.type) || [])];
    listeners.forEach((fn) => fn(event));
  };

  const document = {
    readyState,
    hidden: false,
    get fullscreenElement() {
      return nativeFullscreenElement;
    },
    exitFullscreen() {
      nativeFullscreenElement = null;
      return Promise.resolve();
    },
    documentElement,
    getElementById: (id) => elements.get(id) || null,
    activeElement: null,
    querySelector: (selector) => {
      if (throwOnMetaQuery && selector === 'meta[name="theme-color"]') {
        throw new Error("Simulated DOM failure");
      }
      if (selector === 'meta[name="theme-color"]') return meta;
      const byClass = selector.match(/^\.([\w-]+)$/);
      if (byClass) return elements.get(byClass[1]) || null;
      return null;
    },
    querySelectorAll: () => [],
    addEventListener: (type, fn) =>
      addListener(documentListeners, type, fn),
    removeEventListener() {},
    dispatchEvent: (event) => dispatch(documentListeners, event)
  };

  const storage = new Map(
    storageSeed ? Object.entries(storageSeed) : []
  );

  const localStorage = {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => {
      if (failStorage) throw new Error("QuotaExceededError");
      storage.set(key, String(value));
    },
    removeItem: (key) => storage.delete(key)
  };

  const consoleMock = {
    logs: [],
    errors: [],
    warns: [],
    log(...args) {
      this.logs.push(args);
    },
    error(...args) {
      this.errors.push(args);
    },
    warn(...args) {
      this.warns.push(args);
    }
  };

  class CustomEvent {
    constructor(type, options = {}) {
      this.type = type;
      this.detail = options.detail;
    }
  }

  const sandbox = {
    console: consoleMock,
    performance: { now: clock.now },
    CustomEvent,
    document,
    localStorage,
    setTimeout: clock.setTimeout.bind(clock),
    clearTimeout: clock.clearTimeout.bind(clock),
    setInterval: clock.setInterval.bind(clock),
    clearInterval: clock.clearInterval.bind(clock),
    requestAnimationFrame: clock.requestAnimationFrame.bind(clock),
    cancelAnimationFrame: clock.cancelAnimationFrame.bind(clock),
    matchMedia: () => ({ matches: reducedMotion }),
    scrollTo() {},
    addEventListener: (type, fn) =>
      addListener(windowListeners, type, fn),
    removeEventListener() {},
    dispatchEvent: (event) => dispatch(windowListeners, event)
  };

  sandbox.window = sandbox;
  sandbox.self = sandbox;

  vm.createContext(sandbox);

  if (appState !== undefined) {
    sandbox.PGZX1App = appState;
  }

  return {
    clock,
    window: sandbox,
    document,
    elements,
    documentElement,
    meta,
    localStorage,
    storage,
    console: consoleMock,
    CustomEvent
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

// Advance the fake clock in small slices, yielding to promise microtasks
// between slices the way a browser interleaves them with rendering.
async function tick(env, ms) {
  const step = 50;
  let remaining = ms;

  while (remaining > 0) {
    const chunk = Math.min(step, remaining);
    env.clock.tick(chunk);
    await flush();
    remaining -= chunk;
  }

  env.clock.tick(0);
  await flush();
}

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

function loadLoader(env) {
  vm.runInContext(LOADER_CODE, env.window);
}

function loadStore(env) {
  vm.runInContext(STORE_CODE, env.window);
}

function loadFullscreen(env) {
  vm.runInContext(FULLSCREEN_CODE, env.window);
}

function loadQuiz(env) {
  vm.runInContext(QUESTIONS_CODE, env.window);
  vm.runInContext(ENGINE_CODE, env.window);
}

function loadPlay(env) {
  loadStore(env);
  loadQuiz(env);
  vm.runInContext(PLAY_CODE, env.window);
}

function loadApp(env) {
  loadStore(env);
  vm.runInContext(APP_CODE, env.window);
}

function loadProgression(env) {
  loadStore(env);
  loadUI(env);
  loadQuiz(env);
  vm.runInContext(ACHIEVEMENTS_DATA_CODE, env.window);
  vm.runInContext(ACHIEVEMENT_ENGINE_CODE, env.window);
  vm.runInContext(ACHIEVEMENTS_MODULE_CODE, env.window);
  vm.runInContext(COLLECTION_MODULE_CODE, env.window);
  vm.runInContext(LEADERBOARD_MODULE_CODE, env.window);
  vm.runInContext(PROGRESSION_CODE, env.window);
}

function loadUI(env) {
  vm.runInContext(UI_CODE, env.window);
}

function loadAudio(env) {
  loadStore(env);
  loadUI(env);
  vm.runInContext(AUDIO_CODE, env.window);
}

// The three phase 2c modules share the same prerequisites.
function loadModules(env) {
  loadStore(env);
  loadUI(env);
  vm.runInContext(AUDIO_CODE, env.window);
  loadQuiz(env);
  vm.runInContext(STATISTICS_CODE, env.window);
  vm.runInContext(PROFILE_CODE, env.window);
  vm.runInContext(SETTINGS_CODE, env.window);
}

function loaderElement(env) {
  return env.elements.get("pgzx1-loader");
}

function percent(env) {
  return env.elements.get("loader-percent").textContent;
}

function status(env) {
  return env.elements.get("loader-status-text").textContent;
}

/* ------------------------------------------------------------------ */
/* Loader tests                                                        */
/* ------------------------------------------------------------------ */

test("loader appears immediately and starts at 1%", () => {
  const env = createEnvironment({
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  assert.strictEqual(percent(env), "1%");
  assert.strictEqual(status(env), "INITIALIZING GAME...");
  assert.strictEqual(loaderElement(env).removed, false);
});

test("fast initialization still waits the full 10 seconds", async () => {
  const env = createEnvironment({
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  env.window.dispatchEvent(new env.CustomEvent("pgzx1:app-ready"));

  await tick(env, 9999);

  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], undefined);
  assert.notStrictEqual(percent(env), "100%");

  await tick(env, 1);

  assert.strictEqual(percent(env), "100%");
  assert.strictEqual(status(env), "WELCOME TO PROUD GEON!");
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], undefined);

  await tick(env, 349);
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], undefined);

  await tick(env, 1);
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], 1);
  assert.strictEqual(loaderElement(env).attrs["aria-hidden"], "true");
  assert.strictEqual(
    env.documentElement.classAddCount["pgzx1-app-ready"],
    1
  );

  await tick(env, 799);
  assert.strictEqual(loaderElement(env).removeCount, 0);
  await tick(env, 1);
  assert.strictEqual(loaderElement(env).removeCount, 1);
});

test("slow initialization keeps loader visible past 10 seconds", async () => {
  const env = createEnvironment({
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  await tick(env, 12000);

  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], undefined);
  assert.strictEqual(percent(env), "95%");
  assert.notStrictEqual(status(env), "WELCOME TO PROUD GEON!");

  env.window.dispatchEvent(new env.CustomEvent("pgzx1:app-ready"));
  await tick(env, 0);

  assert.strictEqual(percent(env), "100%");
  assert.strictEqual(status(env), "WELCOME TO PROUD GEON!");

  await tick(env, 350);
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], 1);
});

test("very slow initialization is not cut off by a timer", async () => {
  const env = createEnvironment({
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  await tick(env, 30000);

  assert.strictEqual(
    loaderElement(env).classAddCount["loader-hidden"],
    undefined
  );
  assert.strictEqual(percent(env), "95%");

  env.window.dispatchEvent(new env.CustomEvent("pgzx1:app-ready"));
  await tick(env, 0);

  assert.strictEqual(percent(env), "100%");

  await tick(env, 350);
  assert.strictEqual(
    loaderElement(env).classAddCount["loader-hidden"],
    1
  );
});

test("duplicate ready signals cause one completion only", async () => {
  const env = createEnvironment({
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  env.window.dispatchEvent(new env.CustomEvent("pgzx1:app-ready"));
  await tick(env, 10);
  env.window.dispatchEvent(new env.CustomEvent("pgzx1:app-ready"));
  env.window.PGZX1Loader.finish();
  env.window.PGZX1Loader.finish();

  await tick(env, 20000);

  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], 1);
  assert.strictEqual(loaderElement(env).removeCount, 1);
  assert.strictEqual(percent(env), "100%");
});

test("app-error hides without claiming success", async () => {
  const env = createEnvironment({
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  await tick(env, 50);
  env.window.dispatchEvent(
    new env.CustomEvent("pgzx1:app-error", {
      detail: { error: new Error("boom") }
    })
  );

  await tick(env, 9949);
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], undefined);

  await tick(env, 1);

  assert.strictEqual(status(env), "LOADING INCOMPLETE");
  assert.notStrictEqual(percent(env), "100%");

  await tick(env, 350);
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], 1);
  assert.strictEqual(env.console.errors.length > 0, true);
});

test("missing app script releases loader without success", async () => {
  const env = createEnvironment();
  loadLoader(env);

  await tick(env, 9999);
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], undefined);

  await tick(env, 1);

  assert.strictEqual(status(env), "LOADING INCOMPLETE");
  assert.notStrictEqual(percent(env), "100%");
  assert.strictEqual(
    env.console.errors.some((args) =>
      String(args[0]).includes("did not report its state")
    ),
    true
  );

  await tick(env, 350);
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], 1);
});

test("resource fallback is not treated as app readiness", async () => {
  const env = createEnvironment({
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  // No app-ready event. Let the 5s resource fallback fire.
  await tick(env, 4500);
  assert.strictEqual(percent(env), "40%");

  await tick(env, 500);
  assert.strictEqual(status(env), "PREPARING YOUR EXPERIENCE...");

  await tick(env, 2000);
  assert.strictEqual(percent(env), "70%");

  await tick(env, 3000);
  assert.strictEqual(percent(env), "95%");
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], undefined);
});

test("finish before start is queued and timed from actual start", async () => {
  const env = createEnvironment({
    readyState: "loading",
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  env.window.PGZX1Loader.finish();
  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  await tick(env, 9999);
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], undefined);

  await tick(env, 1);
  assert.strictEqual(percent(env), "100%");

  await tick(env, 350);
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], 1);
});

test("reduced motion skips animation but keeps 10s minimum", async () => {
  const env = createEnvironment({
    reducedMotion: true,
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  await tick(env, 4999);
  assert.strictEqual(percent(env), "1%");

  await tick(env, 1);
  assert.strictEqual(percent(env), "40%");

  env.window.dispatchEvent(new env.CustomEvent("pgzx1:app-ready"));
  await flush();
  assert.strictEqual(percent(env), "95%");

  await tick(env, 4999);
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], undefined);

  await tick(env, 1);
  assert.strictEqual(percent(env), "100%");

  await tick(env, 350);
  assert.strictEqual(loaderElement(env).classAddCount["loader-hidden"], 1);
});

test("public loader API is preserved and frozen", () => {
  const env = createEnvironment({
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  const api = env.window.PGZX1Loader;
  assert.strictEqual(Object.isFrozen(api), true);
  assert.deepStrictEqual(Object.keys(api).sort(), [
    "finish",
    "setProgress",
    "setStatus",
    "start"
  ]);
  for (const key of Object.keys(api)) {
    assert.strictEqual(typeof api[key], "function");
  }
});

/* ------------------------------------------------------------------ */
/* App integration tests                                               */
/* ------------------------------------------------------------------ */

test("app initializes theme/stats and signals ready once", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadApp(env);

  let readyEvents = 0;
  let errorEvents = 0;
  env.window.addEventListener("pgzx1:app-ready", () => readyEvents++);
  env.window.addEventListener("pgzx1:app-error", () => errorEvents++);

  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  assert.strictEqual(env.window.PGZX1App.loaded, true);
  assert.strictEqual(env.window.PGZX1App.ready, true);
  assert.strictEqual(env.window.PGZX1App.error, null);
  assert.strictEqual(readyEvents, 1);
  assert.strictEqual(errorEvents, 0);

  assert.strictEqual(env.documentElement.dataset.theme, "dark");
  assert.strictEqual(env.elements.get("statPlayed").textContent, 0);
  assert.strictEqual(env.elements.get("statXP").textContent, "0");
  assert.strictEqual(env.elements.get("statAccuracy").textContent, "0%");
});

test("app reports failure and does not signal ready", () => {
  const env = createEnvironment({
    readyState: "loading",
    throwOnMetaQuery: true
  });
  loadApp(env);

  let readyEvents = 0;
  let errorEvents = 0;
  env.window.addEventListener("pgzx1:app-ready", () => readyEvents++);
  env.window.addEventListener("pgzx1:app-error", () => errorEvents++);

  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  assert.strictEqual(env.window.PGZX1App.ready, false);
  assert.strictEqual(env.window.PGZX1App.error instanceof Error, true);
  assert.strictEqual(readyEvents, 0);
  assert.strictEqual(errorEvents, 1);
});

test("theme switching still works", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadApp(env);
  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  env.window.setTheme("light");
  assert.strictEqual(env.documentElement.dataset.theme, "light");
  assert.strictEqual(env.meta.attrs.content, "#f2f5fc");
  assert.strictEqual(
    env.window.PGZX1Store.getState().settings.theme,
    "light"
  );

  env.window.setTheme("original");
  assert.strictEqual(env.documentElement.dataset.theme, "original");
  assert.strictEqual(env.meta.attrs.content, "#101827");

  env.window.initializeTheme();
  assert.strictEqual(env.documentElement.dataset.theme, "original");
});

test("player statistics integration still works", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadApp(env);
  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  env.window.dispatchEvent(
    new env.CustomEvent("pgzx1:update-stats", {
      detail: { played: 10, xp: 500, accuracy: 85 }
    })
  );

  assert.strictEqual(env.elements.get("statPlayed").textContent, 10);
  assert.strictEqual(env.elements.get("statXP").textContent, "500");
  assert.strictEqual(env.elements.get("statAccuracy").textContent, "85%");
});

test("quiz launch integration event still works", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadApp(env);
  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  let launchedMode = null;
  env.window.addEventListener("pgzx1:launch-game", (event) => {
    launchedMode = event.detail.mode;
  });

  env.window.launchGameMode("classic");
  assert.strictEqual(launchedMode, "classic");
});

/* ------------------------------------------------------------------ */
/* Upgrade 1.0 regression tests                                        */
/* ------------------------------------------------------------------ */

test("noscript suppresses the loader when JavaScript is disabled", () => {
  const match = HTML_SOURCE.match(/<noscript>([\s\S]*?)<\/noscript>/i);

  assert.ok(match, "expected a <noscript> block in index.html");
  assert.ok(
    /#pgzx1-loader\s*\{[^}]*display\s*:\s*none/i.test(match[1]),
    "expected <noscript> CSS to hide #pgzx1-loader"
  );
});

test("loader live region is scoped to the status line only", () => {
  const rootMatch = HTML_SOURCE.match(/<div id="pgzx1-loader"[^>]*>/);
  assert.ok(rootMatch, "expected the loader root element");

  const root = rootMatch[0];

  assert.ok(
    !/aria-live/.test(root),
    "loader root must not be a live region"
  );
  assert.ok(
    !/role="status"/.test(root),
    "loader root must not use role=status"
  );
  assert.ok(
    /role="region"/.test(root),
    "loader root should expose a named region"
  );

  const statusMatch = HTML_SOURCE.match(
    /<div class="loader-status"[^>]*>/
  );
  assert.ok(statusMatch, "expected the loader status container");
  assert.ok(
    /role="status"/.test(statusMatch[0]),
    "status container should be the live region"
  );
  assert.ok(
    /aria-live="polite"/.test(statusMatch[0]),
    "status container should use aria-live=polite"
  );

  assert.ok(
    /id="loader-percent"[^>]*aria-hidden="true"/.test(HTML_SOURCE),
    "decorative percent readout should be aria-hidden"
  );
});

test("aria-valuenow is announced in coarse steps, not every frame", async () => {
  const env = createEnvironment({
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  env.window.dispatchEvent(new env.CustomEvent("pgzx1:app-ready"));

  await tick(env, 10500);

  const fill = env.elements.get("loader-progress-fill");
  const writes = fill.attrSetCount["aria-valuenow"] || 0;

  assert.ok(writes >= 1, `expected at least one aria write, got ${writes}`);
  assert.ok(
    writes <= 11,
    `expected at most 11 aria writes, got ${writes}`
  );
  assert.strictEqual(fill.attrs["aria-valuenow"], "100");
  assert.strictEqual(fill.attrs["aria-valuetext"], "100%");
});

test("loader-complete fires once for the game shell", async () => {
  const env = createEnvironment({
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  let completions = 0;
  env.window.addEventListener("pgzx1:loader-complete", () => {
    completions++;
  });

  env.window.dispatchEvent(new env.CustomEvent("pgzx1:app-ready", {
    detail: { theme: "dark", steps: ["theme", "statistics"] }
  }));
  env.window.PGZX1Loader.finish();

  await tick(env, 20000);

  assert.strictEqual(completions, 1);
  assert.strictEqual(
    env.documentElement.classAddCount["pgzx1-app-ready"],
    1
  );
});

test("app-ready module count is shown while waiting out the minimum", async () => {
  const env = createEnvironment({
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  env.window.dispatchEvent(new env.CustomEvent("pgzx1:app-ready", {
    detail: { theme: "dark", steps: ["theme", "statistics"] }
  }));

  await tick(env, 500);

  assert.strictEqual(status(env), "PREPARED: 2 MODULES READY");
  assert.notStrictEqual(percent(env), "100%");

  await tick(env, 10000);

  assert.strictEqual(status(env), "WELCOME TO PROUD GEON!");
  assert.strictEqual(percent(env), "100%");
});

test("loader-error fires with a message on failure", async () => {
  const env = createEnvironment({
    appState: { loaded: true, ready: false, error: null }
  });
  loadLoader(env);

  let detail = null;
  env.window.addEventListener("pgzx1:loader-error", (event) => {
    detail = event.detail;
  });

  env.window.dispatchEvent(new env.CustomEvent("pgzx1:app-error", {
    detail: { error: new Error("boom") }
  }));

  await tick(env, 10500);

  assert.ok(detail, "expected pgzx1:loader-error to fire");
  assert.strictEqual(detail.message, "LOADING INCOMPLETE");
  assert.notStrictEqual(percent(env), "100%");
});

test("app-ready reports which modules actually initialized", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadApp(env);

  let detail = null;
  env.window.addEventListener("pgzx1:app-ready", (event) => {
    detail = event.detail;
  });

  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  assert.ok(detail, "expected app-ready to carry detail");
  assert.strictEqual(detail.theme, "dark");

  // Arrays created inside the VM context have a different realm's
  // Array.prototype, so compare them structurally as host values.
  assert.deepStrictEqual(
    Array.from(detail.steps),
    ["theme", "statistics"]
  );
});

test("reduced motion rules cover the loader root itself", () => {
  const index = CSS_SOURCE.lastIndexOf(
    "@media (prefers-reduced-motion: reduce)"
  );

  assert.ok(index !== -1, "expected a reduced-motion media query");

  const block = CSS_SOURCE.slice(index);

  assert.ok(
    /\.pg-loader\s*,/.test(block),
    "reduced-motion block should include the loader root"
  );
});

/* ------------------------------------------------------------------ */
/* Phase 2a: store and bug-fix regressions                             */
/* ------------------------------------------------------------------ */

test("no toast is shown when restoring a saved theme on load", () => {
  const env = createEnvironment({
    readyState: "loading",
    storageSeed: { pgzx1_home_theme: "light" }
  });
  loadApp(env);

  const toast = env.elements.get("toast");
  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  assert.strictEqual(toast.textContent, "");
  assert.strictEqual(toast.classAddCount["show"], undefined);
  assert.strictEqual(env.documentElement.dataset.theme, "light");
});

test("choosing a theme still gives feedback", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadApp(env);
  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  const toast = env.elements.get("toast");
  env.window.setTheme("light");

  assert.strictEqual(toast.textContent, "LIGHT theme activated.");
  assert.strictEqual(toast.classAddCount["show"], 1);
});

test("legacy theme key migrates into the versioned store", () => {
  const env = createEnvironment({
    readyState: "loading",
    storageSeed: { pgzx1_home_theme: "original" }
  });
  loadStore(env);

  const state = env.window.PGZX1Store.getState();

  assert.strictEqual(state.settings.theme, "original");
  assert.strictEqual(state.version, 1);
  assert.strictEqual(state.stats.played, 0);
  assert.ok(state.profile.createdAt);
});

test("stats render from the store on load", () => {
  const seed = {
    pgzx1_player_v1: JSON.stringify({
      version: 1,
      stats: { played: 12, correct: 90, total: 100, bestScore: 800, xp: 1234 }
    })
  };
  const env = createEnvironment({ readyState: "loading", storageSeed: seed });
  loadApp(env);
  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  assert.strictEqual(env.elements.get("statPlayed").textContent, 12);
  assert.strictEqual(env.elements.get("statXP").textContent, "1,234");
  assert.strictEqual(env.elements.get("statAccuracy").textContent, "90%");
});

test("xp formatting is locale-independent", () => {
  const seed = {
    pgzx1_player_v1: JSON.stringify({
      version: 1,
      stats: { played: 1, correct: 1, total: 1, bestScore: 1, xp: 500 }
    })
  };
  const env = createEnvironment({ readyState: "loading", storageSeed: seed });
  loadApp(env);
  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  assert.strictEqual(env.elements.get("statXP").textContent, "500");
});

test("recordResult updates stats once and never double counts", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadStore(env);

  env.window.PGZX1Store.recordResult({
    mode: "classic", correct: 8, total: 10, score: 800, xp: 80
  });

  let stats = env.window.PGZX1Store.getStats();
  assert.strictEqual(stats.played, 1);
  assert.strictEqual(stats.correct, 8);
  assert.strictEqual(stats.total, 10);
  assert.strictEqual(stats.accuracy, 80);
  assert.strictEqual(stats.xp, 80);
  assert.strictEqual(stats.bestScore, 800);

  env.window.PGZX1Store.recordResult({
    mode: "classic", correct: 5, total: 10, score: 400, xp: 50
  });

  stats = env.window.PGZX1Store.getStats();
  assert.strictEqual(stats.played, 2);
  assert.strictEqual(stats.correct, 13);
  assert.strictEqual(stats.total, 20);
  assert.strictEqual(stats.accuracy, 65);
  assert.strictEqual(stats.bestScore, 800);
});

test("recordResult ignores empty or invalid results", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadStore(env);

  const store = env.window.PGZX1Store;

  assert.strictEqual(store.recordResult(null), false);
  assert.strictEqual(store.recordResult({ correct: 3, total: 0 }), false);

  store.recordResult({ correct: 99, total: 10, score: 10, xp: 1 });

  const stats = store.getStats();
  assert.strictEqual(stats.correct, 10);
  assert.strictEqual(stats.accuracy, 100);
});

test("store falls back to memory when localStorage throws", () => {
  const env = createEnvironment({
    readyState: "loading",
    failStorage: true
  });
  loadStore(env);

  const store = env.window.PGZX1Store;

  assert.strictEqual(store.isMemoryOnly(), false);
  store.recordResult({ correct: 4, total: 5, score: 40, xp: 40 });

  assert.strictEqual(store.isMemoryOnly(), true);
  assert.strictEqual(store.getStats().played, 1);
});

test("resetProgress clears progress but keeps profile and settings", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadStore(env);

  const store = env.window.PGZX1Store;

  store.updateProfile({ name: "GEON" });
  store.updateSettings({ theme: "light", sound: false });
  store.recordResult({ correct: 9, total: 10, score: 900, xp: 90 });

  store.resetProgress();

  const state = store.getState();
  assert.strictEqual(state.profile.name, "GEON");
  assert.strictEqual(state.settings.theme, "light");
  assert.strictEqual(state.settings.sound, false);
  assert.strictEqual(state.stats.played, 0);
  assert.strictEqual(state.stats.xp, 0);
  assert.strictEqual(state.history.length, 0);
});

test("navigation marks the active tab by data attribute", () => {
  const env = createEnvironment({ readyState: "loading" });

  const nav = ["home", "modes", "awards", "profile"].map((id) => {
    const el = env.elements.get(`nav-${id}`) || createElement(`nav-${id}`);
    el.dataset = { nav: id };
    return el;
  });

  env.document.querySelectorAll = (selector) =>
    selector === ".nav-item[data-nav]" ? nav : [];

  loadApp(env);
  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  env.window.navigateTo("awards");

  assert.strictEqual(nav[2].classes.has("active"), true);
  assert.strictEqual(nav[0].classes.has("active"), false);
});

test("hero greeting reflects the saved player name", () => {
  const seed = {
    pgzx1_player_v1: JSON.stringify({
      version: 1,
      profile: { name: "GEON", avatar: "PG" }
    })
  };
  const env = createEnvironment({ readyState: "loading", storageSeed: seed });
  loadApp(env);
  env.document.dispatchEvent(new env.CustomEvent("DOMContentLoaded"));

  assert.strictEqual(
    env.elements.get("heroGreeting").textContent,
    "WELCOME BACK, GEON!"
  );
});

/* ------------------------------------------------------------------ */
/* Phase 2b: quiz engine and play system                               */
/* ------------------------------------------------------------------ */

test("question bank is well formed", () => {
  const env = createEnvironment();
  loadQuiz(env);

  const bank = env.window.PGZX1QuizData;
  const all = bank.all();

  assert.strictEqual(all.length, 25);
  assert.strictEqual(bank.CATEGORIES.length, 5);

  const ids = new Set();
  all.forEach((q) => {
    assert.ok(q.id, "every question needs a stable id");
    assert.strictEqual(ids.has(q.id), false, `duplicate id ${q.id}`);
    ids.add(q.id);

    assert.ok(q.options.length >= 2, `${q.id} needs options`);
    assert.ok(
      Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length,
      `${q.id} answer index out of range`
    );
    assert.strictEqual(
      new Set(q.options).size,
      q.options.length,
      `${q.id} has duplicate options`
    );
    assert.ok(bank.CATEGORIES.includes(q.category), `${q.id} bad category`);
  });
});

test("session respects mode size and never repeats a question", () => {
  const env = createEnvironment();
  loadQuiz(env);

  const bank = env.window.PGZX1QuizData;
  const quiz = env.window.PGZX1QuizEngine;

  let seed = 7;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  const session = quiz.createSession({
    mode: "timed",
    questions: bank.all(),
    random
  });

  assert.strictEqual(session.questions.length, 10);
  assert.strictEqual(session.seconds, 15);
  assert.strictEqual(
    new Set(session.questions.map((q) => q.id)).size,
    10,
    "questions must be unique within a session"
  );
});

test("session never exceeds the available pool", () => {
  const env = createEnvironment();
  loadQuiz(env);

  const bank = env.window.PGZX1QuizData;
  const quiz = env.window.PGZX1QuizEngine;

  const science = bank.byCategory("Science");
  const session = quiz.createSession({
    mode: "survival",
    questions: science,
    random: () => 0.5
  });

  assert.strictEqual(session.questions.length, science.length);
});

test("correct answer scores and advances", () => {
  const env = createEnvironment();
  loadQuiz(env);

  const bank = env.window.PGZX1QuizData;
  const quiz = env.window.PGZX1QuizEngine;

  const session = quiz.createSession({
    mode: "practice",
    questions: bank.all(),
    random: () => 0.3
  });

  const question = quiz.current(session);
  const result = quiz.answer(session, question.answer);

  assert.strictEqual(result.accepted, true);
  assert.strictEqual(result.correct, true);
  assert.strictEqual(quiz.advance(session), true);
  assert.strictEqual(session.index, 1);
});

test("a question cannot be answered twice", () => {
  const env = createEnvironment();
  loadQuiz(env);

  const bank = env.window.PGZX1QuizData;
  const quiz = env.window.PGZX1QuizEngine;

  const session = quiz.createSession({
    mode: "classic",
    questions: bank.all(),
    random: () => 0.42
  });

  const question = quiz.current(session);
  quiz.answer(session, question.answer);

  const second = quiz.answer(session, question.answer);
  assert.strictEqual(second.accepted, false);
  assert.strictEqual(second.reason, "already-answered");
});

test("invalid and missing answers are rejected", () => {
  const env = createEnvironment();
  loadQuiz(env);

  const bank = env.window.PGZX1QuizData;
  const quiz = env.window.PGZX1QuizEngine;

  const session = quiz.createSession({
    mode: "classic",
    questions: bank.all(),
    random: () => 0.11
  });

  assert.strictEqual(quiz.answer(session, 99).accepted, false);
  assert.strictEqual(quiz.answer(session, -1).accepted, false);
  assert.strictEqual(quiz.answer(session, "nope").accepted, false);
  assert.strictEqual(quiz.advance(session), false, "cannot advance before answering");
});

test("summary maths are correct and bounded", () => {
  const env = createEnvironment();
  loadQuiz(env);

  const bank = env.window.PGZX1QuizData;
  const quiz = env.window.PGZX1QuizEngine;

  const session = quiz.createSession({
    mode: "practice",
    questions: bank.all(),
    random: () => 0.2
  });

  // Answer every question correctly except the last one.
  const total = session.questions.length;
  session.questions.forEach((question, index) => {
    const choice = index === total - 1
      ? (question.answer + 1) % question.options.length
      : question.answer;
    quiz.answer(session, choice);
    if (!quiz.isLast(session)) quiz.advance(session);
  });

  const summary = quiz.end(session);

  assert.strictEqual(summary.total, total);
  assert.strictEqual(summary.correct, total - 1);
  assert.strictEqual(summary.accuracy, Math.round(((total - 1) / total) * 100));
  assert.ok(summary.score > 0);
  assert.ok(summary.xp > 0);
  assert.strictEqual(summary.bestStreak, total - 1);
});

test("no answers produce a zero summary, not an error", () => {
  const env = createEnvironment();
  loadQuiz(env);

  const bank = env.window.PGZX1QuizData;
  const quiz = env.window.PGZX1QuizEngine;

  const session = quiz.createSession({
    mode: "practice",
    questions: bank.all(),
    random: () => 0.9
  });

  const summary = quiz.end(session);

  assert.strictEqual(summary.correct, 0);
  assert.strictEqual(summary.accuracy, 0);
  assert.strictEqual(summary.score, 0);
  assert.strictEqual(summary.xp, 0);
});

test("ending a session twice does not double score", () => {
  const env = createEnvironment();
  loadQuiz(env);

  const bank = env.window.PGZX1QuizData;
  const quiz = env.window.PGZX1QuizEngine;

  const session = quiz.createSession({
    mode: "practice",
    questions: bank.all(),
    random: () => 0.6
  });

  const question = quiz.current(session);
  quiz.answer(session, question.answer);

  const first = quiz.end(session);
  const second = quiz.answer(session, question.answer);

  assert.strictEqual(second.accepted, false);
  assert.strictEqual(second.reason, "ended");
  assert.strictEqual(quiz.current(session), null);
  assert.strictEqual(first.total, session.questions.length);
});

test("category filtering returns only that category", () => {
  const env = createEnvironment();
  loadQuiz(env);

  const bank = env.window.PGZX1QuizData;
  const science = bank.byCategory("Science");

  assert.ok(science.length > 0);
  science.forEach((q) => assert.strictEqual(q.category, "Science"));

  assert.strictEqual(
    bank.byCategory("Nonexistent").length,
    bank.all().length,
    "unknown category falls back to the full bank"
  );
});

test("play system exposes its public API", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadPlay(env);

  const play = env.window.PGZX1Play;

  assert.strictEqual(Object.isFrozen(play), true);
  assert.deepStrictEqual(
    Object.keys(play).sort(),
    ["isActive", "openModes", "quit", "start", "startForCategory"]
  );
});

test("quiz results flow into the store and home screen", () => {
  const env = createEnvironment({ readyState: "loading" });

  const statPlayed = env.elements.get("statPlayed");
  const statXP = env.elements.get("statXP");
  const statAccuracy = env.elements.get("statAccuracy");

  // app.js sets up the subscription; play.js and the engine must agree
  // with the store on the shape of a result.
  loadStore(env);
  loadQuiz(env);

  env.window.PGZX1Store.subscribe(() => {
    const stats = env.window.PGZX1Store.getStats();
    statPlayed.textContent = stats.played;
    statXP.textContent = String(stats.xp);
    statAccuracy.textContent = `${stats.accuracy}%`;
  });

  const bank = env.window.PGZX1QuizData;
  const quiz = env.window.PGZX1QuizEngine;

  const session = quiz.createSession({
    mode: "practice",
    questions: bank.all(),
    random: () => 0.35
  });

  session.questions.forEach((question) => {
    quiz.answer(session, question.answer);
    if (!quiz.isLast(session)) quiz.advance(session);
  });

  const summary = quiz.end(session);
  env.window.PGZX1Store.recordResult(summary);

  assert.strictEqual(statPlayed.textContent, 1);
  assert.strictEqual(statAccuracy.textContent, "100%");
  assert.ok(Number(statXP.textContent) > 0);

  const stored = env.window.PGZX1Store.getState();
  assert.strictEqual(stored.stats.played, 1);
  assert.strictEqual(stored.stats.correct, summary.total);
  assert.strictEqual(stored.history.length, 1);
  assert.strictEqual(stored.history[0].mode, "practice");
});

/* ------------------------------------------------------------------ */
/* Fullscreen manager                                                  */
/* ------------------------------------------------------------------ */

test("immersive mode applies even when the API is unavailable", () => {
  const env = createEnvironment();
  loadFullscreen(env);

  const fs = env.window.PGZX1Fullscreen;

  assert.strictEqual(fs.getState().active, false);

  const state = fs.enter();

  // No Fullscreen API in this environment (iframe / iOS): the CSS layer
  // must still give the player a fullscreen experience.
  assert.strictEqual(state.immersive, true);
  assert.strictEqual(state.native, false);
  assert.strictEqual(state.active, true);
  assert.strictEqual(
    env.documentElement.classes.has("pgzx1-immersive"),
    true
  );
});

test("native fullscreen is used when available", () => {
  const env = createEnvironment({ fullscreenApi: true });
  loadFullscreen(env);

  const fs = env.window.PGZX1Fullscreen;
  const state = fs.enter();

  assert.strictEqual(state.native, true);
  assert.strictEqual(state.active, true);
  assert.strictEqual(fs.getState().apiSupported, true);
});

test("a rejected fullscreen request still leaves immersive mode on", async () => {
  const env = createEnvironment({
    fullscreenApi: true,
    rejectFullscreen: true
  });
  loadFullscreen(env);

  const fs = env.window.PGZX1Fullscreen;
  const state = fs.enter();

  // The promise rejection is swallowed; the player is not left with a
  // dead button and a normal page.
  await flush();

  assert.strictEqual(state.immersive, true);
  assert.strictEqual(state.native, false);
  assert.strictEqual(fs.getState().active, true);
});

test("exit clears both native and immersive state", () => {
  const env = createEnvironment({ fullscreenApi: true });
  loadFullscreen(env);

  const fs = env.window.PGZX1Fullscreen;
  fs.enter();
  assert.strictEqual(fs.getState().active, true);

  const state = fs.exit();

  assert.strictEqual(state.active, false);
  assert.strictEqual(state.native, false);
  assert.strictEqual(state.immersive, false);
  assert.strictEqual(
    env.documentElement.classes.has("pgzx1-immersive"),
    false
  );
});

test("toggle flips between entered and exited", () => {
  const env = createEnvironment();
  loadFullscreen(env);

  const fs = env.window.PGZX1Fullscreen;

  assert.strictEqual(fs.toggle().active, true);
  assert.strictEqual(fs.toggle().active, false);
});

test("fullscreen state is broadcast so both buttons stay in sync", () => {
  const env = createEnvironment();
  loadFullscreen(env);

  const seen = [];
  const events = [];

  env.window.PGZX1Fullscreen.subscribe((state) => seen.push(state.active));
  env.window.addEventListener("pgzx1:fullscreen-change", (event) => {
    events.push(event.detail.active);
  });

  env.window.PGZX1Fullscreen.enter();
  env.window.PGZX1Fullscreen.exit();

  assert.deepStrictEqual(seen, [true, false]);
  assert.deepStrictEqual(events, [true, false]);
});

test("exiting native fullscreen clears immersive mode too", () => {
  const env = createEnvironment({ fullscreenApi: true });
  loadFullscreen(env);

  const fs = env.window.PGZX1Fullscreen;
  fs.enter();
  assert.strictEqual(fs.getState().active, true);

  // Simulate Esc / Android back: the browser drops fullscreenElement
  // and fires fullscreenchange. Immersive must not be left stranded.
  env.document.exitFullscreen();
  env.document.dispatchEvent(new env.CustomEvent("fullscreenchange"));

  assert.strictEqual(
    env.documentElement.classes.has("pgzx1-immersive"),
    false
  );
  assert.strictEqual(fs.getState().active, false);
});

test("fullscreen preference is remembered across reloads", () => {
  const env = createEnvironment();
  loadFullscreen(env);
  env.window.PGZX1Fullscreen.enter();

  assert.strictEqual(env.storage.get("pgzx1_prefer_fullscreen"), "1");

  // Reload: a fresh environment sharing the same storage.
  const reloaded = createEnvironment({
    storageSeed: { pgzx1_prefer_fullscreen: "1" }
  });
  loadFullscreen(reloaded);

  assert.strictEqual(reloaded.window.PGZX1Fullscreen.isImmersive(), true);
  assert.strictEqual(
    reloaded.documentElement.classes.has("pgzx1-immersive"),
    true
  );
});

test("loader fullscreen button reflects and drives state", () => {
  const env = createEnvironment();
  loadStore(env);
  loadFullscreen(env);
  loadLoader(env);

  const button = env.elements.get("loaderFullscreen");
  assert.ok(button, "loader must expose a fullscreen control");
  assert.strictEqual(button.attrs["aria-pressed"], "false");
  assert.strictEqual(button.attrs["aria-label"], "Enter fullscreen");

  env.window.PGZX1Fullscreen.enter();

  assert.strictEqual(button.attrs["aria-pressed"], "true");
  assert.strictEqual(button.attrs["aria-label"], "Exit fullscreen");
  assert.strictEqual(button.classes.has("is-active"), true);

  env.window.PGZX1Fullscreen.exit();

  assert.strictEqual(button.attrs["aria-pressed"], "false");
  assert.strictEqual(button.classes.has("is-active"), false);
});

test("the quiz screen offers no fullscreen control", () => {
  // Fullscreen lives on the loading screen and in Settings only. A second
  // control in the quiz header was removed deliberately.
  assert.ok(
    !/quizFullscreenToggle/.test(HTML_SOURCE),
    "the quiz header must not carry a fullscreen toggle"
  );
  assert.ok(
    !/quizFullscreenToggle/.test(PLAY_CODE),
    "play.js must not wire a fullscreen toggle"
  );

  const env = createEnvironment({ readyState: "loading" });
  loadFullscreen(env);
  loadPlay(env);

  assert.strictEqual(
    typeof env.window.PGZX1Play.syncFullscreenButton,
    "undefined",
    "the stale API entry should be gone"
  );
});

test("the loading screen keeps its own fullscreen control", () => {
  assert.ok(
    /id="loaderFullscreen"/.test(HTML_SOURCE),
    "the loader button is one of the two allowed entry points"
  );
});

test("fullscreen control sits outside the loader live region", () => {
  const match = HTML_SOURCE.match(
    /<div id="pgzx1-loader"([^>]*)>([\s\S]*?)<div class="loader-content">/
  );

  assert.ok(match, "expected loader markup before .loader-content");

  const beforeContent = match[2];

  assert.ok(
    /id="loaderFullscreen"/.test(beforeContent),
    "fullscreen button should be at the top of the loader"
  );
  assert.ok(
    !/role="status"/.test(beforeContent),
    "button must not sit inside a status live region"
  );
  assert.ok(
    !/aria-live=/.test(beforeContent),
    "button must not sit inside a live region"
  );
  assert.ok(
    !/<div class="loader-status"/.test(beforeContent),
    "button must be outside the status element"
  );
});

test("timed mode does not drain while the tab is in the background", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadPlay(env);

  env.window.PGZX1Play.start("timed");

  const display = env.elements.get("quizSeconds");
  assert.strictEqual(display.textContent, "15");

  // Simulate the browser throttling timers: no ticks reach the page.
  env.document.hidden = true;
  env.document.dispatchEvent(new env.CustomEvent("visibilitychange"));

  env.clock.tick(60000);

  env.document.hidden = false;
  env.document.dispatchEvent(new env.CustomEvent("visibilitychange"));

  // The player was not looking; their clock must not have drained.
  assert.strictEqual(
    display.textContent,
    "15",
    "background time must not consume the player's timer"
  );
});

/* ------------------------------------------------------------------ */
/* Loader layout and orientation                                       */
/* ------------------------------------------------------------------ */

test("loader content can scroll when the viewport is short", () => {
  const loaderRule = CSS_SOURCE.match(/\.pg-loader \{([\s\S]*?)\}/);

  assert.ok(loaderRule, "expected a .pg-loader rule");

  // Padding moved to the scroll layer so the overlay itself stays fixed.
  assert.ok(
    /padding:\s*0/.test(loaderRule[1]),
    ".pg-loader should not pad; the scroll wrapper handles it"
  );

  const scrollRule = CSS_SOURCE.match(/\.loader-scroll \{([\s\S]*?)\}/);
  assert.ok(scrollRule, "expected a .loader-scroll rule");

  assert.ok(
    /overflow-y:\s*auto/.test(scrollRule[1]),
    "the scroll wrapper must allow vertical scrolling"
  );
  assert.ok(
    /overscroll-behavior:\s*contain/.test(scrollRule[1]),
    "scrolling must not chain to the page behind"
  );
});

test("loader markup wraps content in a scroll layer", () => {
  assert.ok(
    /<div class="loader-scroll">\s*<div class="loader-content">/.test(HTML_SOURCE),
    "loader content must sit inside .loader-scroll"
  );
});

test("fullscreen button is pinned and cannot be scrolled away", () => {
  const buttonRule = CSS_SOURCE.match(
    /\.loader-fullscreen-btn \{([\s\S]*?)\}/
  );

  assert.ok(buttonRule, "expected a .loader-fullscreen-btn rule");

  assert.ok(
    /position:\s*fixed/.test(buttonRule[1]),
    "button must be fixed so it stays reachable while content scrolls"
  );
  assert.ok(
    /safe-area-inset-top/.test(buttonRule[1]) &&
      /safe-area-inset-right/.test(buttonRule[1]),
    "button must respect notch insets"
  );
  assert.ok(
    /min-height:\s*(4[0-9]|[5-9][0-9])px/.test(buttonRule[1]),
    "button needs a touch-friendly target"
  );

  // The button must not sit inside the scrolling wrapper.
  const beforeContent = HTML_SOURCE.slice(
    HTML_SOURCE.indexOf('id="loaderFullscreen"'),
    HTML_SOURCE.indexOf('<div class="loader-scroll">')
  );
  assert.ok(beforeContent.length > 0, "button should precede the scroll layer");
});

test("landscape phones get a layout that does not require scrolling", () => {
  const landscape = CSS_SOURCE.match(
    /@media \(max-height: 560px\) and \(orientation: landscape\) \{([\s\S]*?)\n\}/
  );

  assert.ok(landscape, "expected a landscape media query for the loader");

  assert.ok(
    /grid-template-columns/.test(landscape[1]),
    "landscape loader should switch to a two-column grid"
  );
  assert.ok(
    /grid-template-areas/.test(landscape[1]),
    "areas keep the reflow readable"
  );
});

test("the game hides chrome in landscape so the quiz keeps room", () => {
  assert.ok(
    /@media \(orientation: landscape\) and \(max-height: 560px\)/.test(CSS_SOURCE),
    "expected a landscape rule for the game shell"
  );

  const block = CSS_SOURCE.slice(
    CSS_SOURCE.indexOf("@media (orientation: landscape) and (max-height: 560px)")
  );

  assert.ok(
    /\.bottom-nav,\s*\n\s*html\.pgzx1-immersive \.topbar \{\s*\n\s*display:\s*none/.test(block) ||
      /display:\s*none/.test(block),
    "landscape must hide the bottom nav and top bar"
  );
  assert.ok(
    /grid-template-columns:\s*1fr 1fr/.test(block),
    "landscape quiz should use two columns"
  );
});

test("dvh is used with a fallback for mobile browser chrome", () => {
  assert.ok(
    /@supports \(height: 100dvh\)/.test(CSS_SOURCE),
    "dvh must be feature-detected, not assumed"
  );
  assert.ok(
    /height:\s*100dvh/.test(CSS_SOURCE),
    "immersive shell should size to the dynamic viewport"
  );
});

/* ------------------------------------------------------------------ */
/* Phase 2c verification: data-loss regressions                        */
/* ------------------------------------------------------------------ */

test("recorded achievements survive a reload", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadStore(env);

  env.window.PGZX1Store.recordAchievements(["first-game", "streak-5"]);

  const recorded = env.window.PGZX1Store.getState().achievements;
  assert.strictEqual(Object.keys(recorded).length, 2);

  // Reload from the persisted payload.
  const saved = env.storage.get("pgzx1_player_v1");
  const reloaded = createEnvironment({
    readyState: "loading",
    storageSeed: { pgzx1_player_v1: saved }
  });
  loadStore(reloaded);

  const after = reloaded.window.PGZX1Store.getState().achievements;

  assert.strictEqual(
    Object.keys(after).length,
    2,
    "achievements must not be wiped by sanitising"
  );
  assert.ok(after["first-game"], "first-game unlock must persist");
  assert.ok(after["streak-5"], "streak-5 unlock must persist");
});

test("achievement map defaults do not discard stored entries", () => {
  const seed = {
    pgzx1_player_v1: JSON.stringify({
      version: 1,
      achievements: { veteran: "2026-01-01T00:00:00.000Z" }
    })
  };
  const env = createEnvironment({ readyState: "loading", storageSeed: seed });
  loadStore(env);

  const achievements = env.window.PGZX1Store.getState().achievements;

  // A default of {} means "open-ended map", not "no entries".
  assert.strictEqual(Object.keys(achievements).length, 1);
  assert.ok(achievements.veteran);
});

test("partial nested settings still merge over defaults", () => {
  const seed = {
    pgzx1_player_v1: JSON.stringify({
      version: 1,
      settings: { theme: "light" }
    })
  };
  const env = createEnvironment({ readyState: "loading", storageSeed: seed });
  loadStore(env);

  const settings = env.window.PGZX1Store.getState().settings;

  assert.strictEqual(settings.theme, "light", "stored value wins");
  assert.strictEqual(settings.sound, true, "missing flag falls back");
  assert.strictEqual(settings.music, false);
  assert.strictEqual(settings.animations, true);
});

test("duplicate achievement writes are still rejected", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadStore(env);

  const store = env.window.PGZX1Store;

  assert.strictEqual(store.recordAchievements(["first-game"]), true);
  assert.strictEqual(store.recordAchievements(["first-game"]), false);
  assert.strictEqual(
    Object.keys(store.getState().achievements).length,
    1
  );
});

test("a closed quiz session does not score in the background", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadPlay(env);

  env.window.PGZX1Play.start("timed");
  assert.strictEqual(env.window.PGZX1Play.isActive(), true);

  // The dialog closing is what the browser does on quit/backdrop click.
  env.elements.get("appModal").open = true;
  env.elements.get("appModal")._fire?.("close", { type: "close" });

  if (typeof env.elements.get("appModal")._fire !== "function") {
    // The shared mock does not expose event dispatch; drive the same
    // contract through the public API instead.
    env.window.PGZX1Play.quit();
  }

  assert.strictEqual(env.window.PGZX1Play.isActive(), false);

  env.clock.tick(30000);

  assert.strictEqual(
    env.window.PGZX1Store.getStats().played,
    0,
    "an abandoned run must never be recorded"
  );
});

/* ------------------------------------------------------------------ */
/* Phase 2c: shared UI primitives                                     */
/* ------------------------------------------------------------------ */

test("ui escapes every character that could break innerHTML", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadUI(env);

  const escaped = env.window.PGZX1UI.escapeHtml(`<img src=x onerror="a">&'`);

  assert.ok(!escaped.includes("<"), "angle brackets must be encoded");
  assert.ok(escaped.includes("&lt;img"));
  assert.ok(escaped.includes("&quot;"));
  assert.ok(escaped.includes("&#39;"));
  assert.ok(escaped.includes("&amp;"));
});

test("ui formats relative times without throwing on bad input", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadUI(env);

  const ui = env.window.PGZX1UI;

  assert.strictEqual(ui.relativeTime("not-a-date"), "\u2014");
  assert.strictEqual(ui.relativeTime(null), "\u2014");

  const now = new Date().toISOString();
  assert.strictEqual(ui.relativeTime(now), "just now");

  const old = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
  assert.strictEqual(ui.relativeTime(old), "3h ago");
});

test("ui presents a modal with title and body", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadUI(env);

  env.window.PGZX1UI.present("Title Here", "<p>Body</p>");

  assert.strictEqual(env.elements.get("modalTitle").textContent, "Title Here");
  assert.strictEqual(env.elements.get("modalContent").innerHTML, "<p>Body</p>");
  assert.strictEqual(env.elements.get("appModal").open, true);
});

/* ------------------------------------------------------------------ */
/* Phase 2c: audio                                                     */
/* ------------------------------------------------------------------ */

test("audio stays silent when the sound setting is off", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadAudio(env);

  let played = 0;
  env.window.AudioContext = function () {
    played += 1;
    return { currentTime: 0, state: "running", destination: {},
      createOscillator: () => ({ frequency: {}, connect() {}, start() {}, stop() {} }),
      createGain: () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} })
    };
  };

  env.window.PGZX1Store.updateSettings({ sound: false });
  env.window.PGZX1Audio.correct();

  assert.strictEqual(played, 0, "no context may be created when muted");
});

test("audio does not throw without WebAudio support", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadAudio(env);

  env.window.PGZX1Store.updateSettings({ sound: true });

  // No AudioContext on this sandbox at all.
  assert.strictEqual(env.window.PGZX1Audio.isSupported(), false);
  assert.doesNotThrow(() => {
    env.window.PGZX1Audio.correct();
    env.window.PGZX1Audio.wrong();
    env.window.PGZX1Audio.complete();
    env.window.PGZX1Audio.tap();
  });
});

/* ------------------------------------------------------------------ */
/* Phase 2c: statistics                                                */
/* ------------------------------------------------------------------ */

test("statistics renders real recorded numbers", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  const store = env.window.PGZX1Store;
  store.recordResult({ mode: "classic", total: 10, correct: 8, score: 840, xp: 120 });
  store.recordResult({ mode: "timed", total: 10, correct: 10, score: 1050, xp: 150 });

  env.window.PGZX1Statistics.open();

  const html = env.elements.get("modalContent").innerHTML;
  const stats = store.getStats();

  assert.strictEqual(stats.played, 2);
  assert.ok(html.includes("90%"), "accuracy 18/20 must render as 90%");
  assert.ok(html.includes("1,050"), "best score must be formatted");
  assert.ok(html.includes("270"), "total xp 120+150");
  assert.ok(html.includes("18"), "18 correct");
  assert.ok(html.includes("20"), "20 answered");
});

test("statistics shows an empty state instead of fake data", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  env.window.PGZX1Statistics.open();

  const html = env.elements.get("modalContent").innerHTML;

  assert.ok(html.includes("0%"), "accuracy on zero runs is 0%, not invented");
  assert.ok(/No runs yet|No runs recorded/.test(html));
  assert.ok(!/NaN|undefined|null/.test(html), "no undefined leaks into markup");
});

test("statistics breaks down by mode and category from history", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  const store = env.window.PGZX1Store;
  store.recordResult({ mode: "classic", category: "Science", total: 10, correct: 9 });
  store.recordResult({ mode: "classic", category: "Science", total: 10, correct: 7 });
  store.recordResult({ mode: "timed", category: "History", total: 10, correct: 5 });

  env.window.PGZX1Statistics.open();
  const html = env.elements.get("modalContent").innerHTML;

  assert.ok(html.includes("Science"), "category must be grouped");
  assert.ok(html.includes("History"));
  // Science: 16/20 = 80%
  assert.ok(html.includes("80%"), "Science accuracy is 16/20 = 80%");
  // History: 5/10 = 50%
  assert.ok(html.includes("50%"), "History accuracy is 5/10 = 50%");
});

test("escalated profile name cannot inject markup into statistics", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  env.window.PGZX1Store.updateProfile({ name: "<script>x</script>" });
  env.window.PGZX1Statistics.open();

  const html = env.elements.get("modalContent").innerHTML;
  assert.ok(!html.includes("<script>"), "inline script must never reach the DOM");
});

/* ------------------------------------------------------------------ */
/* Phase 2c: profile                                                   */
/* ------------------------------------------------------------------ */

test("profile persists a saved name and avatar", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  const store = env.window.PGZX1Store;
  assert.strictEqual(store.updateProfile({ name: "Geon", avatar: "GG" }), true);

  const saved = JSON.parse(env.storage.get("pgzx1_player_v1"));
  assert.strictEqual(saved.profile.name, "Geon");
  assert.strictEqual(saved.profile.avatar, "GG");
});

test("profile rejects names over the limit and empty names", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  const store = env.window.PGZX1Store;

  store.updateProfile({ name: "x".repeat(40) });
  assert.strictEqual(store.getState().profile.name.length, 16);

  store.updateProfile({ name: "   " });
  assert.strictEqual(store.getState().profile.name, "PLAYER");
});

test("profile avatar keeps an emoji intact rather than splitting it", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  const store = env.window.PGZX1Store;
  store.updateProfile({ avatar: "\u{1F3AE}" });

  // A single code point, not a lone surrogate.
  assert.strictEqual(store.getState().profile.avatar, "\u{1F3AE}");
  assert.strictEqual(store.getState().profile.avatar.length, 2);
});

test("profile open renders the current values into the form", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  env.window.PGZX1Store.updateProfile({ name: "Nova", avatar: "NV" });
  env.window.PGZX1Profile.open();

  const html = env.elements.get("modalContent").innerHTML;
  assert.ok(html.includes('value="Nova"'));
  assert.ok(html.includes('value="NV"'));
});

/* ------------------------------------------------------------------ */
/* Phase 2c: settings                                                  */
/* ------------------------------------------------------------------ */

test("settings toggles persist to the store", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  const store = env.window.PGZX1Store;

  assert.strictEqual(store.updateSettings({ animations: false }), true);
  assert.strictEqual(store.getState().settings.animations, false);

  assert.strictEqual(store.updateSettings({ sound: false }), true);
  assert.strictEqual(store.getState().settings.sound, false);

  const saved = JSON.parse(env.storage.get("pgzx1_player_v1"));
  assert.strictEqual(saved.settings.animations, false);
  assert.strictEqual(saved.settings.sound, false);
});

test("settings apply animations class to the document", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  env.window.PGZX1Settings.apply({ animations: false, theme: "dark" });
  assert.strictEqual(
    env.document.documentElement.classList.contains("pgzx1-no-animations"),
    true
  );

  env.window.PGZX1Settings.apply({ animations: true, theme: "dark" });
  assert.strictEqual(
    env.document.documentElement.classList.contains("pgzx1-no-animations"),
    false
  );
});

test("settings open renders controls that are all functional", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  env.window.PGZX1Settings.open();
  const html = env.elements.get("modalContent").innerHTML;

  assert.ok(html.includes("themeChoice"), "theme radios");
  assert.ok(html.includes("settingAnimations"), "animations toggle");
  assert.ok(html.includes("exportProgress"), "export button");
  assert.ok(html.includes("showReset"), "reset button");

  // Sound is only offered when the browser can actually produce it.
  if (env.window.PGZX1Audio?.isSupported?.()) {
    assert.ok(html.includes("settingSound"));
  } else {
    assert.ok(!html.includes("settingSound"), "no dead toggle when audio is unavailable");
  }
});

test("settings never expose the unused music field", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  env.window.PGZX1Settings.open();
  const html = env.elements.get("modalContent").innerHTML;

  assert.ok(!html.includes("settingMusic"));
  assert.ok(!/music/i.test(html), "no music control until there is music to gate");

  // The stored field survives for a future phase.
  assert.strictEqual(
    typeof env.window.PGZX1Store.getState().settings.music,
    "boolean"
  );
});

test("reset keeps profile and settings but clears progress", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  const store = env.window.PGZX1Store;

  store.updateProfile({ name: "Keeper", avatar: "KP" });
  store.updateSettings({ theme: "light", sound: false });
  store.recordResult({ mode: "classic", total: 10, correct: 9, score: 900, xp: 100 });
  store.recordAchievements(["first-game"]);

  assert.strictEqual(store.getStats().played, 1);

  assert.strictEqual(store.resetProgress(), true);

  const after = store.getState();
  assert.strictEqual(after.profile.name, "Keeper", "identity is preserved");
  assert.strictEqual(after.settings.theme, "light", "preferences are preserved");
  assert.strictEqual(after.settings.sound, false);

  assert.strictEqual(after.stats.played, 0, "progress is cleared");
  assert.strictEqual(after.stats.xp, 0);
  assert.strictEqual(after.history.length, 0);
});

test("export produces valid JSON of the whole state", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  env.window.PGZX1Store.recordResult({ mode: "classic", total: 10, correct: 4 });
  const payload = env.window.PGZX1Store.exportState();

  const parsed = JSON.parse(payload);
  assert.strictEqual(parsed.stats.played, 1);
  assert.ok(Array.isArray(parsed.history));
  assert.ok(parsed.profile);
});

/* ------------------------------------------------------------------ */
/* Phase 2c: history sanitising                                        */
/* ------------------------------------------------------------------ */

test("history persists the category from the engine summary", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  const store = env.window.PGZX1Store;
  store.recordResult({
    mode: "classic", category: "Technology", total: 10, correct: 8, score: 840, xp: 120
  });

  const entry = store.getState().history[0];
  assert.strictEqual(entry.category, "Technology");

  const saved = JSON.parse(env.storage.get("pgzx1_player_v1"));
  assert.strictEqual(saved.history[0].category, "Technology");
});

test("corrupt history entries are rebuilt instead of trusted", () => {
  const seed = {
    pgzx1_player_v1: JSON.stringify({
      version: 1,
      history: [
        { at: "garbage", mode: "../evil", correct: 99, total: 5, score: "x", xp: -3 },
        "not-an-object",
        null
      ]
    })
  };

  const env = createEnvironment({ readyState: "loading", storageSeed: seed });
  loadStore(env);

  const history = env.window.PGZX1Store.getState().history;

  assert.strictEqual(history.length, 1, "non-object entries are dropped");
  assert.strictEqual(history[0].correct, 5, "correct cannot exceed total");
  assert.strictEqual(history[0].accuracy, 100);
  assert.strictEqual(history[0].score, 0, "non-numeric score becomes 0");
  assert.strictEqual(history[0].xp, 0, "negative xp becomes 0");
  assert.ok(!Number.isNaN(Date.parse(history[0].at)), "invalid date is replaced");
});

/* ------------------------------------------------------------------ */
/* Phase 2c: storage-unavailable honesty                               */
/* ------------------------------------------------------------------ */

test("a false write flag does not mean the change was lost", () => {
  const env = createEnvironment({ readyState: "loading", failStorage: true });
  loadModules(env);

  const store = env.window.PGZX1Store;

  // Storage rejects every write, so recordResult reports false...
  const persisted = store.updateProfile({ name: "Memory", avatar: "MM" });

  assert.strictEqual(persisted, false, "nothing reached the disk");
  assert.strictEqual(store.isMemoryOnly(), true);

  // ...but the change is genuinely applied. The UI must check state,
  // not trust the flag, or it tells the player their save failed.
  assert.strictEqual(store.getState().profile.name, "Memory");
  assert.strictEqual(store.getState().profile.avatar, "MM");
});

test("reset applies in memory even when it cannot be persisted", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadModules(env);

  const store = env.window.PGZX1Store;
  store.recordResult({ mode: "classic", total: 10, correct: 5 });

  assert.strictEqual(store.getStats().played, 1);

  env.window.localStorage.setItem = () => {
    throw new Error("QuotaExceededError");
  };

  store.resetProgress();

  // Regardless of the return flag, the observable state is reset.
  assert.strictEqual(store.getStats().played, 0);
  assert.strictEqual(store.getState().history.length, 0);
});

test("statistics still renders with storage disabled", () => {
  const env = createEnvironment({ readyState: "loading", failStorage: true });
  loadModules(env);

  env.window.PGZX1Store.recordResult({
    mode: "classic", category: "Science", total: 10, correct: 6
  });

  assert.doesNotThrow(() => env.window.PGZX1Statistics.open());

  const html = env.elements.get("modalContent").innerHTML;
  assert.ok(html.includes("60%"), "memory-mode stats must still be accurate");
});

/* ------------------------------------------------------------------ */
/* Fullscreen consolidation                                            */
/* ------------------------------------------------------------------ */

test("fullscreen exists only on the loader and in settings", () => {
  // The two allowed entry points.
  assert.ok(/id="loaderFullscreen"/.test(HTML_SOURCE));
  assert.ok(/settingFullscreen/.test(SETTINGS_CODE));

  // Nothing anywhere else offers it.
  assert.ok(!/quizFullscreenToggle/.test(HTML_SOURCE));
  assert.ok(!/fullscreen/i.test(APP_CODE), "app.js must not own a control");
});

test("the dialog is full-bleed rather than a floating panel", () => {
  const rule = CSS_SOURCE.match(
    /\n\.app-modal \{([\s\S]*?)\n\}/
  );

  assert.ok(rule, "expected a base .app-modal rule");

  assert.ok(
    /width:\s*100%/.test(rule[1]),
    "the dialog must span the viewport"
  );
  assert.ok(
    /max-width:\s*100%/.test(rule[1]),
    "no fixed card width may remain"
  );
  assert.ok(
    /border-radius:\s*0/.test(rule[1]),
    "a full-bleed screen has no rounded card corners"
  );
  assert.ok(
    !/min\(92%/.test(rule[1]),
    "the old 480px card sizing must be gone"
  );
});

test("the home shell is full-bleed", () => {
  const rule = CSS_SOURCE.match(/\n\.app-shell \{([\s\S]*?)\n\}/);
  assert.ok(rule);
  assert.ok(/width:\s*100%/.test(rule[1]));
  assert.ok(!/min\(100% - 40px/.test(rule[1]), "no inset card gutters");
});

test("settings fullscreen toggle drives the manager", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadStore(env);
  loadUI(env);
  loadFullscreen(env);
  loadQuiz(env);
  vm.runInContext(STATISTICS_CODE, env.window);
  vm.runInContext(PROFILE_CODE, env.window);
  vm.runInContext(SETTINGS_CODE, env.window);

  env.window.PGZX1Settings.open();
  const html = env.elements.get("modalContent").innerHTML;

  // When the API is available the control must be present.
  if (env.window.PGZX1Fullscreen.getState().apiSupported) {
    assert.ok(html.includes("settingFullscreen"), "settings needs the toggle");
  }
});

test("setPreference(true) turns immersive on and remembers it", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadFullscreen(env);

  env.window.PGZX1Fullscreen.setPreference(true);

  assert.strictEqual(
    env.documentElement.classes.has("pgzx1-immersive"),
    true,
    "the layout goes immersive immediately"
  );
  assert.strictEqual(env.storage.get("pgzx1_prefer_fullscreen"), "1");
  assert.strictEqual(env.window.PGZX1Fullscreen.preferenceEnabled(), true);
});

test("setPreference(false) restores the framed layout", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadFullscreen(env);

  env.window.PGZX1Fullscreen.setPreference(true);
  env.window.PGZX1Fullscreen.setPreference(false);

  assert.strictEqual(
    env.documentElement.classes.has("pgzx1-immersive"),
    false
  );
  assert.strictEqual(env.storage.get("pgzx1_prefer_fullscreen"), "0");
  assert.strictEqual(env.window.PGZX1Fullscreen.preferenceEnabled(), false);
});

test("auto request fires on the first gesture only", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadFullscreen(env);

  let requests = 0;
  env.documentElement.requestFullscreen = () => {
    requests += 1;
    return Promise.resolve();
  };

  env.window.PGZX1Fullscreen.setPreference(true);
  assert.strictEqual(requests, 0, "nothing may happen before a gesture");

  env.document.dispatchEvent({ type: "pointerdown", button: 0 });
  assert.strictEqual(requests, 1, "the first gesture grants fullscreen");

  env.document.dispatchEvent({ type: "pointerdown", button: 0 });
  assert.strictEqual(requests, 1, "it must not fire again");
});

test("auto request ignores modifier keys and Escape", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadFullscreen(env);

  let requests = 0;
  env.documentElement.requestFullscreen = () => {
    requests += 1;
    return Promise.resolve();
  };

  env.window.PGZX1Fullscreen.setPreference(true);

  env.document.dispatchEvent({ type: "keydown", key: "Escape" });
  env.document.dispatchEvent({ type: "keydown", key: "s", ctrlKey: true });

  assert.strictEqual(requests, 0, "those are not opt-in gestures");
});

test("turning the preference off cancels a pending auto request", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadFullscreen(env);

  let requests = 0;
  env.documentElement.requestFullscreen = () => {
    requests += 1;
    return Promise.resolve();
  };

  env.window.PGZX1Fullscreen.setPreference(true);
  env.window.PGZX1Fullscreen.setPreference(false);

  env.document.dispatchEvent({ type: "pointerdown", button: 0 });

  assert.strictEqual(requests, 0, "an un-opted player must never be forced");
});

test("a disabled fullscreen API still leaves the game usable", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadFullscreen(env);

  // No fullscreen API on the element at all, like an iOS or locked iframe.
  const state = env.window.PGZX1Fullscreen.enter();

  assert.strictEqual(state.apiSupported, false);
  assert.strictEqual(state.immersive, true, "the CSS layer still engages");
  assert.strictEqual(state.active, true);
});

/* ------------------------------------------------------------------ */
/* Phase 2d: achievement conditions                                    */
/* ------------------------------------------------------------------ */

test("every achievement condition is false on a fresh profile", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  const snapshot = env.window.PGZX1AchievementEngine.buildSnapshot(
    env.window.PGZX1Store.getState(),
    env.window.PGZX1Store.getStats()
  );

  assert.deepStrictEqual(
    Array.from(env.window.PGZX1AchievementEngine.evaluate(snapshot)),
    []
  );
  assert.deepStrictEqual(
    Array.from(env.window.PGZX1AchievementEngine.evaluateCollection(snapshot)),
    []
  );
});

test("playing one quiz unlocks first-game and the starter badge", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  env.window.PGZX1Store.recordResult({
    mode: "classic", category: "Science", total: 10, correct: 6,
    score: 630, xp: 90, bestStreak: 3
  });

  const result = env.window.PGZX1Progression.sync();

  assert.ok(result.ok);
  assert.ok(
    result.achievements.some((a) => a.id === "first-game"),
    "first-game should unlock"
  );
  assert.ok(
    result.collection.some((c) => c.id === "badge-starter"),
    "starter badge should unlock"
  );
});

test("achievements never unlock without the real threshold", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  const store = env.window.PGZX1Store;

  // One short run: nowhere near 5 games or a 5 streak.
  store.recordResult({
    mode: "classic", category: "Science", total: 3, correct: 1,
    score: 105, xp: 15, bestStreak: 1
  });

  // Evaluation happens on quiz completion, not on every store write.
  env.window.PGZX1Progression.sync();

  const unlocked = Object.keys(store.getState().achievements);

  assert.ok(unlocked.includes("first-game"));
  assert.ok(!unlocked.includes("five-games"), "5 games requires 5 runs");
  assert.ok(!unlocked.includes("streak-5"), "5 streak requires 5 correct");
  assert.ok(!unlocked.includes("xp-500"), "500 xp requires 500 xp");
  assert.ok(
    !unlocked.includes("perfect-run"),
    "1/3 is not a perfect run"
  );
});

test("a perfect run unlocks the flawless achievement", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  env.window.PGZX1Store.recordResult({
    mode: "practice", category: "History", total: 5, correct: 5,
    score: 525, xp: 75, bestStreak: 5
  });

  const result = env.window.PGZX1Progression.sync();
  const ids = result.achievements.map((a) => a.id);

  assert.ok(ids.includes("perfect-run"));
  assert.ok(ids.includes("streak-5"));
});

test("best streak is persisted across runs and reloads", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  const store = env.window.PGZX1Store;

  store.recordResult({
    mode: "classic", total: 10, correct: 8, bestStreak: 7
  });
  assert.strictEqual(store.getStats().bestStreak, 7);

  // A worse run must not lower the record.
  store.recordResult({
    mode: "classic", total: 10, correct: 4, bestStreak: 2
  });
  assert.strictEqual(store.getStats().bestStreak, 7);

  const saved = JSON.parse(env.storage.get("pgzx1_player_v1"));
  assert.strictEqual(saved.stats.bestStreak, 7);
});

test("achievement evaluation is idempotent", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  env.window.PGZX1Store.recordResult({
    mode: "classic", category: "Science", total: 10, correct: 10,
    score: 1050, xp: 150, bestStreak: 10
  });

  const first = env.window.PGZX1Progression.sync();
  assert.ok(first.achievements.length > 0);

  const countAfterFirst = Object.keys(
    env.window.PGZX1Store.getState().achievements
  ).length;

  // Replaying the same evaluation must award nothing new.
  const second = env.window.PGZX1Progression.sync();
  assert.strictEqual(second.achievements.length, 0);
  assert.strictEqual(second.collection.length, 0);
  assert.strictEqual(
    Object.keys(env.window.PGZX1Store.getState().achievements).length,
    countAfterFirst
  );
});

test("quiz-complete event drives the progression sync", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  env.window.PGZX1Store.recordResult({
    mode: "classic", category: "Science", total: 10, correct: 9,
    score: 945, xp: 135, bestStreak: 6
  });

  env.window.dispatchEvent(
    new env.CustomEvent("pgzx1:quiz-complete", {
      detail: { recorded: true, mode: "classic" }
    })
  );

  const unlocked = Object.keys(env.window.PGZX1Store.getState().achievements);
  assert.ok(unlocked.length > 0, "the listener must evaluate on completion");
  assert.ok(unlocked.includes("first-game"));
});

test("an unrecorded run is not evaluated", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  env.window.dispatchEvent(
    new env.CustomEvent("pgzx1:quiz-complete", {
      detail: { recorded: false }
    })
  );

  assert.strictEqual(
    Object.keys(env.window.PGZX1Store.getState().achievements).length,
    0
  );
});

/* ------------------------------------------------------------------ */
/* Phase 2d: modules render real data                                  */
/* ------------------------------------------------------------------ */

test("achievements module shows unlocked and locked entries", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  env.window.PGZX1Store.recordResult({
    mode: "classic", category: "Science", total: 10, correct: 10,
    score: 1050, xp: 150, bestStreak: 10
  });
  env.window.PGZX1Progression.sync();

  env.window.PGZX1AchievementsModule.open();
  const html = env.elements.get("modalContent").innerHTML;

  assert.ok(html.includes("First Steps"), "unlocked title renders");
  assert.ok(html.includes("is-unlocked"));
  assert.ok(html.includes("is-locked"), "locked entries still listed");
  assert.ok(html.includes("of "), "total count shown");
  assert.ok(!/undefined|NaN/.test(html));
});

test("achievements module starts empty without inventing progress", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  env.window.PGZX1AchievementsModule.open();
  const html = env.elements.get("modalContent").innerHTML;

  assert.ok(html.includes("0"), "zero unlocked");
  assert.ok(!html.includes("is-unlocked"), "nothing unlocked yet");
  assert.ok(!/undefined|NaN/.test(html));
});

test("collection module lists every item and marks ownership", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  env.window.PGZX1Store.recordResult({
    mode: "timed", category: "Technology", total: 10, correct: 9,
    score: 945, xp: 135, bestStreak: 6
  });
  env.window.PGZX1Progression.sync();

  env.window.PGZX1Collection.open();
  const html = env.elements.get("modalContent").innerHTML;
  const catalogue = env.window.PGZX1Achievements;

  assert.ok(html.includes("is-owned"), "earned items are marked");
  assert.ok(html.includes("is-locked"), "the rest are not");
  // Every catalogue title must appear.
  catalogue.collection.forEach((entry) => {
    assert.ok(html.includes(entry.title), "missing " + entry.id);
  });
});

test("leaderboard ranks real runs and refuses to invent players", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  const store = env.window.PGZX1Store;

  store.recordResult({ mode: "classic", total: 10, correct: 5, score: 525, xp: 75 });
  store.recordResult({ mode: "classic", total: 10, correct: 10, score: 1050, xp: 150 });
  store.recordResult({ mode: "timed", total: 10, correct: 7, score: 735, xp: 105 });

  env.window.PGZX1Leaderboard.open();
  const html = env.elements.get("modalContent").innerHTML;

  assert.ok(html.includes("1,050"), "best score appears");
  // The best score must be ranked above the others.
  assert.ok(
    html.indexOf("1,050") < html.indexOf("735"),
    "ranking is descending by score"
  );
  assert.ok(
    /personal best board/i.test(html),
    "the scope is stated, not implied"
  );
  assert.ok(
    !/other players.*score/i.test(html) || /does not have/i.test(html),
    "no fabricated rivals"
  );
});

test("leaderboard with no runs shows an empty state, not zeros", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  env.window.PGZX1Leaderboard.open();
  const html = env.elements.get("modalContent").innerHTML;

  assert.ok(/No runs recorded yet/.test(html));
});

test("order of ranked runs is deterministic on a tie", () => {
  const env = createEnvironment({ readyState: "loading" });
  loadProgression(env);

  const rank = env.window.PGZX1Leaderboard.rank;
  const runs = [
    { score: 500, accuracy: 80, at: "2026-01-01T00:00:00.000Z", total: 10 },
    { score: 500, accuracy: 90, at: "2026-02-01T00:00:00.000Z", total: 10 }
  ];

  const ordered = rank(runs);
  assert.strictEqual(ordered[0].accuracy, 90, "better accuracy wins a tie");
});

/* ------------------------------------------------------------------ */
/* Phase 2d: layout contracts                                          */
/* ------------------------------------------------------------------ */

test("fullscreen mode does not collapse dialog spacing", () => {
  // Regression: the immersive rule set gap to 0, which pushed every
  // Settings control flush against the next one.
  const rules = [
    ...CSS_SOURCE.matchAll(
      /html\.pgzx1-immersive \.app-modal \.modal-content \{([\s\S]*?)\n\}/g
    )
  ];

  assert.ok(rules.length > 0, "expected the immersive content rule");

  rules.forEach((rule) => {
    assert.ok(
      !/gap:\s*0;/.test(rule[1]),
      "gap must never be zero in fullscreen"
    );
  });

  assert.ok(
    rules.some((rule) => /gap:\s*var\(--page-gap\)/.test(rule[1])),
    "fullscreen spacing must come from the shared variable"
  );
});

test("both modes share one spacing variable", () => {
  assert.ok(/:root \{[\s\S]*?--page-gap:/.test(CSS_SOURCE));
  assert.ok(/\.app-modal \.modal-content \{[^}]*--page-gap/.test(CSS_SOURCE));
});

test("profile input cannot overflow its border", () => {
  const rule = CSS_SOURCE.match(/\.field input \{([\s\S]*?)\n\}/);
  assert.ok(rule);
  assert.ok(/box-sizing:\s*border-box/.test(rule[1]), "border-box required");
  assert.ok(/max-width:\s*100%/.test(rule[1]));
  assert.ok(/min-width:\s*0/.test(rule[1]));
  assert.ok(/appearance:\s*none/.test(rule[1]), "native styling stripped");
});

test("settings controls keep a gap between them", () => {
  const actions = CSS_SOURCE.match(
    /\.app-modal \.settings-actions \{([\s\S]*?)\n\}/
  );
  assert.ok(actions, "expected a settings-actions rule");
  assert.ok(/gap:\s*(1[0-9]|[2-9][0-9])px/.test(actions[1]), "needs spacing");

  const choice = CSS_SOURCE.match(/\.app-modal \.choice-group \{([\s\S]*?)\n\}/);
  assert.ok(choice);
  assert.ok(/gap:\s*(8|9|1[0-9])px/.test(choice[1]));
});

test("no dialog child can exceed the dialog", () => {
  assert.ok(
    /\.app-modal \.modal-content \* \{[^}]*max-width:\s*100%/.test(CSS_SOURCE)
  );
});

/* ------------------------------------------------------------------ */
/* Visual regressions found from screenshots                           */
/* ------------------------------------------------------------------ */

test("the toggle switch cannot be stretched into an egg", () => {
  // Regression: a min-height:44px on the switch label stretched the
  // height:100% track into a circle-plus tail.
  const floor = CSS_SOURCE.match(/\.app-modal \.switch \{([\s\S]*?)\n\}/);
  assert.ok(floor, "expected the dialog switch rule");

  assert.ok(
    !/min-height:\s*4[0-9]px/.test(floor[1]),
    "the switch label must not have a tall min-height"
  );
  assert.ok(
    /height:\s*28px/.test(floor[1]),
    "the switch must stay 28px tall"
  );

  const track = CSS_SOURCE.match(/\n\.switch-track \{([\s\S]*?)\n\}/);
  assert.ok(track);
  assert.ok(
    /border-radius:\s*999px/.test(track[1]),
    "the track must stay a pill"
  );
});

test("the switch still has a 44px tap area", () => {
  // Size must come from padding around the graphic, not from stretching it.
  assert.ok(
    /\.app-modal \.toggle-row \.switch::after \{[^}]*inset:\s*-10px/.test(
      CSS_SOURCE
    ),
    "an invisible enlarged hit area is required"
  );
});

test("the profile input border is never clipped by its focus ring", () => {
  const focus = CSS_SOURCE.match(/\.field input:focus-visible \{([\s\S]*?)\n\}/);
  assert.ok(focus, "expected a focus-visible rule");

  // A positive outline-offset draws outside the border box, where the
  // scrolling content clips it and the border looks broken.
  const offset = focus[1].match(/outline-offset:\s*(-?\d+)px/);
  assert.ok(offset, "focus ring needs an explicit offset");
  assert.ok(
    Number(offset[1]) <= 0,
    "outline-offset must not push the ring outside the border"
  );
});

test("settings rows are compact horizontal pills", () => {
  const choice = CSS_SOURCE.match(/\n\.choice \{([\s\S]*?)\n\}/);
  assert.ok(choice);

  assert.ok(/border-radius:\s*999px/.test(choice[1]), "pill shape");
  assert.ok(/min-height:\s*44px/.test(choice[1]), "still touch-friendly");

  // Compact: padding must be small enough that five rows fit a phone.
  const padding = choice[1].match(/padding:\s*(\d+)px/);
  assert.ok(padding && Number(padding[1]) <= 12, "rows must be shallow");

  const group = CSS_SOURCE.match(/\n\.choice-group \{([\s\S]*?)\n\}/);
  const gap = group[1].match(/gap:\s*(\d+)px/);
  assert.ok(gap && Number(gap[1]) <= 8, "small gap between rows");
});

test("settings actions sit side by side to save a row", () => {
  const actions = CSS_SOURCE.match(
    /\.app-modal \.settings-actions \{([\s\S]*?)\n\}/
  );
  assert.ok(actions);
  assert.ok(
    /grid-template-columns:\s*1fr 1fr/.test(actions[1]),
    "export and reset should share one line"
  );
});

test("mode cards are centred", () => {
  const card = CSS_SOURCE.match(/\n\.mode-card \{([\s\S]*?)\n\}/);
  assert.ok(card);
  assert.ok(/align-items:\s*center/.test(card[1]));
  assert.ok(/text-align:\s*center/.test(card[1]));
});

test("category rows are centred and use a divider, not boxes", () => {
  const option = CSS_SOURCE.match(/\n\.modal-option \{([\s\S]*?)\n\}/);
  assert.ok(option);

  assert.ok(/justify-content:\s*center/.test(option[1]), "centred content");
  assert.ok(/text-align:\s*center/.test(option[1]));
  assert.ok(
    /border-bottom:\s*1px solid/.test(option[1]),
    "a hairline divider instead of a full box"
  );
  assert.ok(
    !/border:\s*1px solid var\(--border\);/.test(option[1]),
    "no heavy four-sided border"
  );
});

test("profile identity card clips to its radius", () => {
  const identity = CSS_SOURCE.match(/\n\.profile-identity \{([\s\S]*?)\n\}/);
  assert.ok(identity);
  assert.ok(
    /overflow:\s*hidden/.test(identity[1]),
    "the gradient must not bleed past the rounded border"
  );
});

/* ------------------------------------------------------------------ */
/* Runner                                                              */
/* ------------------------------------------------------------------ */

(async () => {
  let failures = 0;

  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`PASS  ${name}`);
    } catch (error) {
      failures++;
      console.log(`FAIL  ${name}`);
      console.log(error.stack || error);
    }
  }

  console.log(
    `\n${tests.length - failures}/${tests.length} tests passed.`
  );

  process.exitCode = failures ? 1 : 0;
})();