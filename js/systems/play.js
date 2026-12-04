/* ==========================================
   PROUD GEON ZER0QUIZX1
   PLAY SYSTEM
   Owns the quiz UI and writes results to the store.
========================================== */

"use strict";

(() => {
  const get = (id) => document.getElementById(id);

  const FEEDBACK_MS = 900;

  let session = null;
  let timerId = null;
  let remaining = 0;
  let locked = false;
  let advanceTimer = null;

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clearTimers() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    if (advanceTimer !== null) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
  }

  function dialogOpen() {
    return Boolean(get("appModal")?.open);
  }

  function openDialog() {
    const modal = get("appModal");
    if (modal && !modal.open) modal.showModal();
  }

  function closeDialog() {
    const modal = get("appModal");
    if (modal?.open) modal.close();
  }

  function setContent(html) {
    const content = get("modalContent");
    if (content) content.innerHTML = html;
  }

  function setTitle(text) {
    const title = get("modalTitle");
    if (title) title.textContent = text;
  }

  function data() {
    return window.PGZX1QuizData || null;
  }

  function engine() {
    return window.PGZX1QuizEngine || null;
  }

  /* ---------- MODE SELECTION ---------- */

  function openModes() {
    const bank = data();
    const modes = engine()?.MODES || {};

    if (!bank || !engine()) {
      setTitle("Not Ready");
      setContent(
        "<p>Quiz data could not be loaded. Please reload the page.</p>"
      );
      openDialog();
      return;
    }

    const cards = Object.values(modes).map((mode) => {
      const meta = [
        `${mode.questionCount} questions`,
        mode.seconds ? `${mode.seconds}s each` : "No timer"
      ].join(" · ");

      return `
        <button class="mode-card" data-mode="${mode.id}">
          <strong>${escapeHtml(mode.label)}</strong>
          <small>${escapeHtml(meta)}</small>
        </button>
      `;
    }).join("");

    setTitle("Choose Game Mode");
    setContent(`
      <div class="mode-grid">${cards}</div>
      <p class="modal-note">Pick a mode to start. Your score is saved automatically.</p>
    `);
    openDialog();

    get("modalContent")
      ?.querySelectorAll?.("[data-mode]")
      .forEach((button) => {
        button.addEventListener("click", () => {
          start(button.dataset.mode);
        });
      });
  }

  /* ---------- SESSION LIFECYCLE ---------- */

  function start(modeId) {
    const bank = data();
    const quiz = engine();

    if (!bank || !quiz) return;

    const questions = bank.all();

    if (questions.length === 0) {
      setTitle("No Questions");
      setContent("<p>The question bank is empty.</p>");
      openDialog();
      return;
    }

    clearTimers();
    locked = false;
    session = quiz.createSession({ mode: modeId, questions });

    renderQuestion();
  }

  function renderQuestion() {
    const quiz = engine();
    const question = quiz?.current(session);

    if (!quiz || !question) {
      finish("complete");
      return;
    }

    locked = false;
    const total = session.questions.length;
    const position = session.index + 1;

    setTitle(`Question ${position} of ${total}`);

    const options = question.options.map((option, index) => `
      <button class="answer-btn" data-choice="${index}">
        <span class="answer-key">${String.fromCharCode(65 + index)}</span>
        <span class="answer-text">${escapeHtml(option)}</span>
      </button>
    `).join("");

    const timerBlock = session.seconds
      ? `<div class="quiz-timer" role="timer" aria-live="off">
           <span id="quizSeconds">${session.seconds}</span>s
         </div>`
      : "";

    setContent(`
      <div class="quiz-head">
        <span class="quiz-meta">${escapeHtml(question.category)} · ${escapeHtml(question.difficulty)}</span>
        ${timerBlock}
      </div>

      <div class="quiz-progress" role="progressbar"
        aria-valuemin="0" aria-valuemax="${total}"
        aria-valuenow="${position}">
        <div class="quiz-progress-fill"
          style="width:${(position / total) * 100}%"></div>
      </div>

      <h3 class="quiz-question">${escapeHtml(question.q)}</h3>

      <div class="quiz-options" id="quizOptions">${options}</div>

      <p class="quiz-feedback" id="quizFeedback" role="status"></p>

      <div class="quiz-actions">
        <button class="text-btn" id="quizQuit">Quit</button>
      </div>
    `);

    get("quizOptions")
      ?.querySelectorAll?.("[data-choice]")
      .forEach((button) => {
        button.addEventListener("click", () => {
          choose(Number(button.dataset.choice));
        });
      });

    get("quizQuit")?.addEventListener("click", () => {
      quit();
    });

    if (session.seconds) startTimer();
  }

  let deadline = 0;
  let pausedAt = 0;

  function startTimer() {
    if (timerId !== null) clearInterval(timerId);

    // Count down against a wall-clock deadline instead of trusting tick
    // counts. Background tabs throttle setInterval to roughly once a
    // minute, which would otherwise drain the player's time while they
    // are not even looking at the screen.
    remaining = session.seconds;
    deadline = Date.now() + remaining * 1000;
    pausedAt = 0;

    const render = () => {
      const display = get("quizSeconds");
      if (display) display.textContent = String(Math.max(0, remaining));
    };

    render();

    timerId = setInterval(() => {
      if (pausedAt) return;

      remaining = Math.ceil((deadline - Date.now()) / 1000);

      if (remaining <= 0) {
        remaining = 0;
        render();
        clearInterval(timerId);
        timerId = null;
        // Running out of time counts as a wrong answer, not a crash.
        choose(-1, { timedOut: true });
        return;
      }

      render();
    }, 250);
  }

  // Pause the clock whenever the player leaves the tab.
  function handleVisibility() {
    if (!session || !session.seconds) return;
    if (timerId === null) return;

    if (document.hidden) {
      if (!pausedAt) pausedAt = Date.now();
      return;
    }

    if (pausedAt) {
      deadline += Date.now() - pausedAt;
      pausedAt = 0;
    }
  }

  document.addEventListener("visibilitychange", handleVisibility);

  function choose(index, options = {}) {
    if (locked || !session) return;

    const quiz = engine();
    if (!quiz) return;

    const result = quiz.answer(session, index);

    if (!result.accepted) {
      if (result.reason === "already-answered") return;
      if (!options.timedOut) return;
    }

    locked = true;

    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }

    const question = session.questions[session.index];
    const feedback = get("quizFeedback");

    get("quizOptions")
      ?.querySelectorAll?.("[data-choice]")
      .forEach((button) => {
        const buttonIndex = Number(button.dataset.choice);
        button.disabled = true;

        if (buttonIndex === question.answer) {
          button.classList.add("is-correct");
        } else if (buttonIndex === result.chosen) {
          button.classList.add("is-wrong");
        }
      });

    // Audio is fire-and-forget: if it is unavailable or muted the quiz
    // continues exactly as before.
    if (options.timedOut) {
      window.PGZX1Audio?.wrong?.();
    } else if (result.correct) {
      window.PGZX1Audio?.correct?.();
    } else {
      window.PGZX1Audio?.wrong?.();
    }

    if (feedback) {
      if (options.timedOut) {
        feedback.textContent = `Time's up! Answer: ${question.options[question.answer]}`;
        feedback.className = "quiz-feedback is-wrong";
      } else if (result.correct) {
        feedback.textContent = "Correct!";
        feedback.className = "quiz-feedback is-correct";
      } else {
        feedback.textContent = `Not quite. Answer: ${question.options[question.answer]}`;
        feedback.className = "quiz-feedback is-wrong";
      }
    }

    advanceTimer = setTimeout(() => {
      advanceTimer = null;

      if (quiz.isLast(session)) {
        finish("complete");
      } else {
        quiz.advance(session);
        renderQuestion();
      }
    }, FEEDBACK_MS);
  }

  function quit() {
    if (!session) return;
    clearTimers();
    finish("quit");
  }

  function finish(reason) {
    const quiz = engine();
    if (!quiz || !session) return;

    clearTimers();

    const summary = quiz.summarize(session);
    const answeredAny = summary.answered > 0;
    session = null;
    locked = false;

    if (reason === "complete") {
      window.PGZX1Audio?.complete?.();
    }

    // Never record an abandoned run that scored nothing: that would
    // inflate "games played" without the player having played.
    if (reason === "complete" || answeredAny) {
      if (window.PGZX1Store) {
        window.PGZX1Store.recordResult(summary);
      }
    }

    renderSummary(summary, reason);
  }

  function renderSummary(summary, reason) {
    const title = reason === "quit" ? "Run Ended" : "Quiz Complete";

    setTitle(title);
    setContent(`
      <div class="quiz-summary">
        <div class="summary-score">
          <strong>${summary.score}</strong>
          <span>Score</span>
        </div>

        <div class="summary-grid">
          <div><strong>${summary.correct}/${summary.total}</strong><span>Correct</span></div>
          <div><strong>${summary.accuracy}%</strong><span>Accuracy</span></div>
          <div><strong>${summary.bestStreak}</strong><span>Best Streak</span></div>
          <div><strong>+${summary.xp}</strong><span>XP Earned</span></div>
        </div>

        <div class="quiz-actions">
          <button class="primary-btn" id="quizAgain">PLAY AGAIN</button>
          <button class="text-btn" id="quizDone">DONE</button>
        </div>
      </div>
    `);

    get("quizAgain")?.addEventListener("click", () => {
      start(summary.mode);
    });

    get("quizDone")?.addEventListener("click", () => {
      closeDialog();
    });

    window.dispatchEvent(new CustomEvent("pgzx1:quiz-complete", {
      detail: {
        ...summary,
        reason,
        recorded: reason === "complete" || summary.answered > 0
      }
    }));
  }

  // Closing the dialog mid-quiz must not leave a timer running.
  document.addEventListener("DOMContentLoaded", () => {
    get("appModal")?.addEventListener("close", () => {
      if (session) {
        clearTimers();
        session = null;
        locked = false;
      }
    });
  });

  function startForCategory(category) {
    const bank = data();
    const quiz = engine();

    if (!bank || !quiz) {
      showUnavailable();
      return;
    }

    const questions = bank.byCategory(category);

    if (questions.length === 0) {
      setTitle("No Questions");
      setContent(
        `<p>No questions available for ${escapeHtml(category)} yet.</p>`
      );
      openDialog();
      return;
    }

    clearTimers();
    locked = false;
    session = quiz.createSession({
      mode: "classic",
      questions,
      category
    });

    renderQuestion();
  }

  function showUnavailable() {
    setTitle("Not Ready");
    setContent(
      "<p>Quiz data could not be loaded. Please reload the page.</p>"
    );
    openDialog();
  }

  /* ---------- FULLSCREEN INTEGRATION ---------- */

  function fs() {
    return window.PGZX1Fullscreen || null;
  }

  function syncFullscreenButton(state) {
    const button = get("quizFullscreenToggle");
    if (!button) return;

    button.setAttribute("aria-pressed", state.active ? "true" : "false");
    button.setAttribute(
      "aria-label",
      state.active ? "Exit fullscreen" : "Enter fullscreen"
    );
    button.classList.toggle("is-active", state.active);
  }

  function initializeFullscreen() {
    const button = get("quizFullscreenToggle");
    const manager = fs();

    if (!button || !manager) return;

    button.addEventListener("click", () => {
      manager.toggle();
    });

    manager.subscribe(syncFullscreenButton);
    syncFullscreenButton(manager.getState());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeFullscreen);
  } else {
    initializeFullscreen();
  }

  window.PGZX1Play = Object.freeze({
    openModes,
    start,
    startForCategory,
    quit,
    isActive: () => Boolean(session),
    syncFullscreenButton
  });
})();
