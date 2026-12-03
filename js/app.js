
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

  if (!modal.open) modal.showModal();
}

function closeModal() {
  const modal = getElement("appModal");
  if (modal?.open) modal.close();
}

/* ---------- GAME MODES ---------- */

function openGameModes() {
  openModal("Choose Game Mode", `
    <button class="modal-option" onclick="launchGameMode('classic')">
      🎮 Classic Mode
    </button>
    <button class="modal-option" onclick="launchGameMode('timed')">
      ⏱️ Timed Challenge
    </button>
    <button class="modal-option" onclick="launchGameMode('practice')">
      📚 Practice Mode
    </button>
    <button class="modal-option" onclick="launchGameMode('survival')">
      ⚡ Survival Mode
    </button>
    <button class="modal-option" onclick="launchGameMode('random')">
      🎲 Random Quiz
    </button>
  `);
}

function launchGameMode(mode) {
  closeModal();

  // Connect this event to your existing quiz engine.
  window.dispatchEvent(new CustomEvent("pgzx1:launch-game", {
    detail: { mode }
  }));

  showToast(`Selected ${mode} mode. Connect your quiz engine.`);
}

/* ---------- DAILY CHALLENGE ---------- */

function startDailyChallenge() {
  window.dispatchEvent(
    new CustomEvent("pgzx1:daily-challenge")
  );

  showToast("Daily Challenge selected!");
}

/* ---------- CATEGORIES ---------- */

function openCategories() {
  openModal("Quiz Categories", `
    <button class="modal-option" onclick="selectCategory('Science')">
      🔬 Science
    </button>
    <button class="modal-option" onclick="selectCategory('Mathematics')">
      📐 Mathematics
    </button>
    <button class="modal-option" onclick="selectCategory('History')">
      📜 History
    </button>
    <button class="modal-option" onclick="selectCategory('Technology')">
      💻 Technology
    </button>
    <button class="modal-option" onclick="selectCategory('General Knowledge')">
      🌎 General Knowledge
    </button>
  `);
}

function selectCategory(category) {
  closeModal();

  window.dispatchEvent(new CustomEvent("pgzx1:select-category", {
    detail: { category }
  }));

  showToast(`${category} selected!`);
}

/* ---------- LEADERBOARD ---------- */

function openLeaderboard() {
  openModal("Leaderboard", `
    <p>Your player rankings will appear here.</p>
    <p>Connect this section to your leaderboard data source.</p>
  `);
}

/* ---------- PROGRESS DASHBOARD ---------- */

function openProgressDashboard() {
  openModal("My Progress", `
    <p>Track your quiz history, XP, and accuracy.</p>
    <p>Your existing player statistics should be connected here.</p>
  `);
}

/* ---------- ACHIEVEMENTS ---------- */

function openAchievements() {
  openModal("Achievements", `
    <p>🏆 Achievement collection</p>
    <p>Your unlocked awards will appear here.</p>
  `);
}

/* ---------- PLAYER PROFILE ---------- */

function openPlayerProfile() {
  openModal("Player Profile", `
    <p>Welcome to your player profile.</p>
    <p>Connect your existing player account and saved progress.</p>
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

function setTheme(theme) {
  const allowedThemes = ["original", "light", "dark"];

  if (!allowedThemes.includes(theme)) return;

  document.documentElement.dataset.theme = theme;

  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute(
      "content",
      theme === "light" ? "#f2f5fc" :
      theme === "original" ? "#101827" : "#080d24"
    );

  try {
    localStorage.setItem("pgzx1_home_theme", theme);
  } catch (error) {
    console.warn("Theme preference could not be saved.");
  }

  showToast(`${theme.toUpperCase()} theme activated.`);
}

function initializeTheme() {
  let savedTheme = "dark";

  try {
    savedTheme =
      localStorage.getItem("pgzx1_home_theme") || "dark";
  } catch (error) {
    console.warn("Using default theme.");
  }

  const allowedThemes = ["original", "light", "dark"];

  setTheme(
    allowedThemes.includes(savedTheme) ? savedTheme : "dark"
  );
}

/* ---------- NAVIGATION ---------- */

function navigateTo(section) {
  const navItems = document.querySelectorAll(".nav-item");

  navItems.forEach(item => item.classList.remove("active"));

  const activeButton = [...navItems].find(button => {
    const label = button.querySelector("small")?.textContent
      .trim().toLowerCase();

    return label === section;
  });

  if (activeButton) activeButton.classList.add("active");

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
  if (xpElement) xpElement.textContent = Math.max(0, xp).toLocaleString();
  if (accuracyElement) {
    accuracyElement.textContent =
      `${Math.min(100, Math.max(0, accuracy))}%`;
  }
}

/* ---------- GAME INTEGRATION ---------- */

// Existing game code can send updated statistics using:
// window.dispatchEvent(new CustomEvent(
//   "pgzx1:update-stats",
//   { detail: { played: 10, xp: 500, accuracy: 85 } }
// ));

window.addEventListener("pgzx1:update-stats", event => {
  updatePlayerStatistics(event.detail || {});
});

/* ---------- INITIALIZATION ---------- */

function initializeHomeScreen() {
  try {
    initializeTheme();
    updatePlayerStatistics();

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
