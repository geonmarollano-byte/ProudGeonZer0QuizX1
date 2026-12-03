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
    throwOnMetaQuery = false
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
    "statAccuracy"
  ];

  ids.forEach((id) => elements.set(id, createElement(id)));

  const documentElement = createElement("html");
  documentElement.dataset = {};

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
    documentElement,
    getElementById: (id) => elements.get(id) || null,
    querySelector: (selector) => {
      if (throwOnMetaQuery && selector === 'meta[name="theme-color"]') {
        throw new Error("Simulated DOM failure");
      }
      return selector === 'meta[name="theme-color"]' ? meta : null;
    },
    querySelectorAll: () => [],
    addEventListener: (type, fn) =>
      addListener(documentListeners, type, fn),
    removeEventListener() {},
    dispatchEvent: (event) => dispatch(documentListeners, event)
  };

  const storage = new Map();
  const localStorage = {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, String(value)),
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

function loadApp(env) {
  vm.runInContext(APP_CODE, env.window);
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
  assert.strictEqual(env.localStorage.getItem("pgzx1_home_theme"), "light");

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