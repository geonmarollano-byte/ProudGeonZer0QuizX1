/* ==========================================
   PROUD GEON ZER0QUIZX1
   QUIZ ENGINE
   Pure scoring and session logic. No DOM.
========================================== */

"use strict";

(() => {
  const MODES = {
    classic: {
      id: "classic",
      label: "Classic Mode",
      questionCount: 10,
      seconds: null,
      category: null
    },
    timed: {
      id: "timed",
      label: "Timed Challenge",
      questionCount: 10,
      seconds: 15,
      category: null
    },
    practice: {
      id: "practice",
      label: "Practice Mode",
      questionCount: 5,
      seconds: null,
      category: null
    },
    survival: {
      id: "survival",
      label: "Survival Mode",
      questionCount: 20,
      seconds: 10,
      category: null
    },
    random: {
      id: "random",
      label: "Random Quiz",
      questionCount: 10,
      seconds: null,
      category: null
    }
  };

  const XP_PER_CORRECT = 10;
  const STREAK_BONUS = 5;
  const SCORE_PER_CORRECT = 100;

  function shuffled(list, random) {
    const output = list.slice();
    for (let i = output.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [output[i], output[j]] = [output[j], output[i]];
    }
    return output;
  }

  function createSession(options = {}) {
    const modeId = MODES[options.mode] ? options.mode : "classic";
    const mode = MODES[modeId];
    const random = typeof options.random === "function"
      ? options.random
      : Math.random;
    const bank = Array.isArray(options.questions)
      ? options.questions
      : [];

    const pool = options.category
      ? bank.filter((question) => question.category === options.category)
      : bank.slice();

    const count = Math.max(
      1,
      Math.min(options.count || mode.questionCount, pool.length)
    );

    const questions = shuffled(pool, random).slice(0, count);

    return {
      mode: modeId,
      label: mode.label,
      seconds: mode.seconds,
      category: options.category || null,
      questions,
      index: 0,
      answers: [],
      ended: false
    };
  }

  function current(session) {
    if (!session || session.ended) return null;
    return session.questions[session.index] || null;
  }

  function isLast(session) {
    return session.index >= session.questions.length - 1;
  }

  function answer(session, optionIndex) {
    if (!session || session.ended) {
      return { accepted: false, reason: "ended" };
    }

    const question = current(session);
    if (!question) {
      return { accepted: false, reason: "no-question" };
    }

    // One answer per question. Prevents double-tap scoring.
    if (session.answers[session.index]) {
      return { accepted: false, reason: "already-answered" };
    }

    const chosen = Number(optionIndex);
    const valid = Number.isInteger(chosen) &&
      chosen >= 0 && chosen < question.options.length;

    if (!valid) {
      return { accepted: false, reason: "invalid-option" };
    }

    const correct = chosen === question.answer;

    session.answers[session.index] = {
      id: question.id,
      chosen,
      correct
    };

    return {
      accepted: true,
      correct,
      answer: question.answer,
      chosen,
      finished: isLast(session)
    };
  }

  function advance(session) {
    if (!session || session.ended) return false;
    if (!session.answers[session.index]) return false;
    if (isLast(session)) return false;

    session.index += 1;
    return true;
  }

  function summarize(session) {
    const total = session.questions.length;
    let correct = 0;
    let streak = 0;
    let bestStreak = 0;

    session.questions.forEach((question, index) => {
      const entry = session.answers[index];
      if (entry && entry.correct) {
        correct += 1;
        streak += 1;
        bestStreak = Math.max(bestStreak, streak);
      } else {
        streak = 0;
      }
    });

    const answered = session.answers.filter(Boolean).length;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    const score = correct * SCORE_PER_CORRECT + bestStreak * STREAK_BONUS;
    const xp = correct * XP_PER_CORRECT + bestStreak * STREAK_BONUS;

    return {
      mode: session.mode,
      label: session.label,
      category: session.category,
      total,
      answered,
      correct,
      accuracy,
      bestStreak,
      score,
      xp
    };
  }

  function end(session) {
    if (!session) return null;
    session.ended = true;
    return summarize(session);
  }

  window.PGZX1QuizEngine = Object.freeze({
    MODES,
    XP_PER_CORRECT,
    SCORE_PER_CORRECT,
    createSession,
    current,
    isLast,
    answer,
    advance,
    summarize,
    end
  });
})();
