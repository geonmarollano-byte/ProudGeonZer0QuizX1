
/* ==========================================
   PROUD GEON ZER0QUIZX1
   HOMESCREEN JAVASCRIPT
========================================== */

"use strict";

/* ---------- LOADER HANDSHAKE ---------- */

// The loading controller uses this state to distinguish slow
// initialization from an application script that never loaded.
window.PGZX1App = window.PGZX1App || {};
window.PGZX1App.loaded = true;
window.PGZX1App.ready = false;
window.PGZX1App.error = null;

/* ---------- DOM HELPERS ---------- */

const getElement = (id) => document.getElementById(id);

function showToast(message) {
  const toast = getElement("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

/* ---------- MODAL SYSTEM ---------- */

function openModal(title, content) {
  const modal = getElement("appModal");
  const titleElement = getElement("modalTitle");
  const contentElement = getElement("modalContent");

  if (!modal || !titleElement || !contentElement) {
    console.error("Modal elements are missing from the page.");
    return;
  }

  titleElement.textContent = title;
  contentElement.innerHTML = content;

  lastFocusedElement = document.activeElement;

  if (!modal.open) modal.showModal();

  // Show the dialog's close control first; <dialog> already traps Tab
  // and closes on Escape, so focus placement is the missing piece.
  modal.querySelector(".modal-close")?.focus?.();
}

function closeModal() {
  const modal = getElement("appModal");
  if (modal?.open) modal.close();
}

let lastFocusedElement = null;

function initializeDialogBehaviour() {
  const modal = getElement("appModal");
  if (!modal) return;

  // Return focus to whatever opened the dialog, so keyboard and
  // screen-reader users are not dropped back at the top of the page.
  modal.addEventListener("close", () => {
    lastFocusedElement?.focus?.();
    lastFocusedElement = null;
  });
}

/* ---------- GAME MODES ---------- */

function openGameModes() {
  if (window.PGZX1Play) {
    window.PGZX1Play.openModes();
    return;
  }

  openModal("Choose Game Mode", `
    <p>The quiz engine has not finished loading.</p>
    <p>Please reload the page to try again.</p>
  `);
}

function launchGameMode(mode) {
  // Keep the integration event for any external module that listens,
  // then actually start the game instead of stopping at a toast.
  window.dispatchEvent(new CustomEvent("pgzx1:launch-game", {
    detail: { mode }
  }));

  if (window.PGZX1Play) {
    window.PGZX1Play.start(mode);
    return;
  }

  showToast("Game engine is not ready.");
}

/* ---------- DAILY CHALLENGE ---------- */

function startDailyChallenge() {
  // The daily challenge is a real short run, not a placeholder event.
  if (window.PGZX1Play) {
    window.PGZX1Play.start("practice");
    return;
  }

  showToast("Daily challenge is not available yet.");
}

/* ---------- CATEGORIES ---------- */

function openCategories() {
  openModal("Quiz Categories", `
    <button type="button" class="modal-option"
      onclick="selectCategory('Science')">Science</button>
    <button type="button" class="modal-option"
      onclick="selectCategory('Mathematics')">Mathematics</button>
    <button type="button" class="modal-option"
      onclick="selectCategory('History')">History</button>
    <button type="button" class="modal-option"
      onclick="selectCategory('Technology')">Technology</button>
    <button type="button" class="modal-option"
      onclick="selectCategory('General Knowledge')">General Knowledge</button>
  `);
}

function selectCategory(category) {
  if (window.PGZX1Play) {
    window.PGZX1Play.startForCategory(category);
    return;
  }

  showToast(`${category} is not available yet.`);
}

/* ---------- LEADERBOARD ---------- */

function openLeaderboard() {
  if (window.PGZX1Leaderboard) {
    window.PGZX1Leaderboard.open();
    return;
  }

  openModal("Leaderboard", `
    <p>The leaderboard module has not loaded yet.</p>
    <p>Please reload the page to try again.</p>
  `);
}

function openCollection() {
  if (window.PGZX1Collection) {
    window.PGZX1Collection.open();
    return;
  }

  openModal("Collection", `
    <p>The collection module has not loaded yet.</p>
    <p>Please reload the page to try again.</p>
  `);
}

/* ---------- PROGRESS DASHBOARD ---------- */

function openProgressDashboard() {
  if (window.PGZX1Statistics) {
    window.PGZX1Statistics.open();
    return;
  }

  openModal("Statistics", `
    <p>The statistics module has not loaded yet.</p>
    <p>Please reload the page to try again.</p>
  `);
}

/* ---------- ACHIEVEMENTS ---------- */

function openAchievements() {
  if (window.PGZX1AchievementsModule) {
    window.PGZX1AchievementsModule.open();
    return;
  }

  openModal("Achievements", `
    <p>The achievements module has not loaded yet.</p>
    <p>Please reload the page to try again.</p>
  `);
}

/* ---------- PLAYER PROFILE ---------- */

function openPlayerProfile() {
  if (window.PGZX1Profile) {
    window.PGZX1Profile.open();
    return;
  }

  openModal("Player Profile", `
    <p>The profile module has not loaded yet.</p>
    <p>Please reload the page to try again.</p>
  `);
}

/* ---------- NOTIFICATIONS ---------- */

function openNotifications() {
  openModal("Notifications", `
    <p>🔔 No new notifications.</p>
    <p>Game announcements will appear here.</p>
  `);
}

/* ---------- SETTINGS ---------- */

function openSettings() {
  if (window.PGZX1Settings) {
    window.PGZX1Settings.open();
    return;
  }

  const currentTheme =
    document.documentElement.dataset.theme || "dark";

  openModal("Game Settings", `
    <label for="themeSelector">Choose Appearance</label>

    <select id="themeSelector" class="theme-select"
      onchange="setTheme(this.value)">
      <option value="original" ${currentTheme === "original" ? "selected" : ""}>
        Original Theme
      </option>
      <option value="light" ${currentTheme === "light" ? "selected" : ""}>
        Light Theme
      </option>
      <option value="dark" ${currentTheme === "dark" ? "selected" : ""}>
        Dark Theme
      </option>
    </select>

    <p>Customize the visual appearance of your game.</p>
  `);
}

/* ---------- THEME SYSTEM ---------- */

const THEME_COLORS = {
  light: "#f2f5fc",
  original: "#101827",
  dark: "#080d24"
};

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;

  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", THEME_COLORS[theme] || THEME_COLORS.dark);
}

function setTheme(theme, options = {}) {
  const allowedThemes = ["original", "light", "dark"];

  if (!allowedThemes.includes(theme)) return;

  applyTheme(theme);

  if (window.PGZX1Store) {
    window.PGZX1Store.setTheme(theme);
  }

  // Restoring a saved theme on load is not a user action, so it must not
  // announce that a theme was "activated".
  if (!options.silent) {
    showToast(`${theme.toUpperCase()} theme activated.`);
  }
}

function initializeTheme() {
  const savedTheme =
    window.PGZX1Store?.getState().settings.theme || "dark";

  const allowedThemes = ["original", "light", "dark"];

  setTheme(
    allowedThemes.includes(savedTheme) ? savedTheme : "dark",
    { silent: true }
  );
}

/* ---------- NAVIGATION ---------- */

function navigateTo(section) {
  const navItems = document.querySelectorAll(".nav-item[data-nav]");

  navItems.forEach(item => {
    item.classList.toggle(
      "active",
      item.dataset.nav === section
    );
  });

  switch (section) {
    case "home":
      window.scrollTo({ top: 0, behavior: "smooth" });
      break;

    case "modes":
      openGameModes();
      break;

    case "awards":
      openAchievements();
      break;

    case "profile":
      openPlayerProfile();
      break;

    default:
      showToast("Section not available.");
  }
}

/* ---------- PLAYER STATISTICS ---------- */

const STAT_NUMBER_FORMAT = new Intl.NumberFormat("en-US");

function updatePlayerStatistics(stats = {}) {
  const toFiniteNumber = (value) => {
    const number = Number(value ?? 0);
    return Number.isFinite(number) ? number : 0;
  };

  const played = toFiniteNumber(stats.played);
  const xp = toFiniteNumber(stats.xp);
  const accuracy = toFiniteNumber(stats.accuracy);

  const playedElement = getElement("statPlayed");
  const xpElement = getElement("statXP");
  const accuracyElement = getElement("statAccuracy");

  if (playedElement) playedElement.textContent = Math.max(0, played);
  if (xpElement) {
    xpElement.textContent = STAT_NUMBER_FORMAT.format(
      Math.max(0, xp)
    );
  }
  if (accuracyElement) {
    accuracyElement.textContent =
      `${Math.min(100, Math.max(0, accuracy))}%`;
  }
}

function renderStoreStats() {
  if (!window.PGZX1Store) return;
  updatePlayerStatistics(window.PGZX1Store.getStats());
}

function renderGreeting() {
  const greeting = getElement("heroGreeting");
  if (!greeting || !window.PGZX1Store) return;

  const name = window.PGZX1Store.getState().profile.name;
  greeting.textContent = `WELCOME BACK, ${name}!`;
}

// The profile module announces a save so the greeting updates without a
// reload; the store subscription already covers stat changes.
window.addEventListener("pgzx1:profile-updated", renderGreeting);
window.addEventListener("pgzx1:progress-reset", () => {
  renderStoreStats();
  renderGreeting();
});

/* ---------- GAME INTEGRATION ---------- */

// Existing game code can send updated statistics using:
// window.dispatchEvent(new CustomEvent(
//   "pgzx1:update-stats",
//   { detail: { played: 10, xp: 500, accuracy: 85 } }
// ));

window.addEventListener("pgzx1:update-stats", event => {
  updatePlayerStatistics(event.detail || {});
});

// The store is the single source of truth. Every module writes results
// through it, and the home screen re-renders from the same snapshot.
if (window.PGZX1Store) {
  window.PGZX1Store.subscribe(() => renderStoreStats());
}

/* ---------- INITIALIZATION ---------- */

function initializeHomeScreen() {
  try {
    initializeTheme();
    renderStoreStats();
    initializeDialogBehaviour();

    renderGreeting();

    // Apply saved settings (animations, theme) before the first paint of
    // the home screen so the player never sees a flash of the default.
    window.PGZX1Settings?.initialize?.();

    // Settings and other modules drive the theme through this handle
    // rather than duplicating the THEME_COLORS table.
    window.PGZX1App.setTheme = setTheme;

    window.PGZX1App.ready = true;

    console.log(
      "ProudGeonZer0QuizX1 Home Screen Initialized."
    );

    // Report what actually initialized so the loader (and any future game
    // module) can react to real state instead of guessing.
    window.dispatchEvent(new CustomEvent("pgzx1:app-ready", {
      detail: {
        theme: document.documentElement.dataset.theme || "dark",
        steps: ["theme", "statistics"]
      }
    }));
  } catch (error) {
    window.PGZX1App.error = error;

    console.error(
      "ProudGeonZer0QuizX1 Home Screen Initialization Failed.",
      error
    );

    window.dispatchEvent(new CustomEvent("pgzx1:app-error", {
      detail: { error }
    }));
  }
}

document.addEventListener(
  "DOMContentLoaded",
  initializeHomeScreen
);
