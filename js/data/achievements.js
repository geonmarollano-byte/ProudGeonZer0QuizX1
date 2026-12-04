/*
 * ProudGeonZer0QuizX1 — achievement definitions
 *
 * Every condition reads only values the store actually records. There is
 * no timer, no randomness and no external source, so an achievement can
 * never unlock for a reason the player cannot see in their own stats.
 */
(function () {
  "use strict";

  /*
   * `test` receives a snapshot:
   *   stats      -> getStats()  (played, correct, total, accuracy,
   *                              bestScore, bestStreak, xp)
   *   history    -> recorded runs, newest first
   *   categories -> Set of categories the player has played
   *   achievements -> already unlocked ids
   */
  const ACHIEVEMENTS = Object.freeze([
    {
      id: "first-game",
      title: "First Steps",
      description: "Finish your first quiz.",
      icon: "🎯",
      tier: "bronze",
      test: ({ stats }) => stats.played >= 1
    },
    {
      id: "five-games",
      title: "Getting Warmed Up",
      description: "Finish 5 quizzes.",
      icon: "🔥",
      tier: "bronze",
      test: ({ stats }) => stats.played >= 5
    },
    {
      id: "twenty-games",
      title: "Dedicated",
      description: "Finish 20 quizzes.",
      icon: "📅",
      tier: "silver",
      test: ({ stats }) => stats.played >= 20
    },
    {
      id: "fifty-games",
      title: "Marathon Mind",
      description: "Finish 50 quizzes.",
      icon: "🏃",
      tier: "gold",
      test: ({ stats }) => stats.played >= 50
    },
    {
      id: "perfect-run",
      title: "Flawless",
      description: "Score 100% on a quiz.",
      icon: "💎",
      tier: "gold",
      test: ({ history }) => history.some((run) => run.accuracy === 100 && run.total > 0)
    },
    {
      id: "streak-5",
      title: "On a Roll",
      description: "Answer 5 correctly in a row.",
      icon: "⚡",
      tier: "bronze",
      test: ({ stats }) => stats.bestStreak >= 5
    },
    {
      id: "streak-10",
      title: "Unstoppable",
      description: "Answer 10 correctly in a row.",
      icon: "🌟",
      tier: "silver",
      test: ({ stats }) => stats.bestStreak >= 10
    },
    {
      id: "streak-15",
      title: "Untouchable",
      description: "Answer 15 correctly in a row.",
      icon: "☄️",
      tier: "gold",
      test: ({ stats }) => stats.bestStreak >= 15
    },
    {
      id: "xp-500",
      title: "Rising Star",
      description: "Earn 500 XP.",
      icon: "✨",
      tier: "bronze",
      test: ({ stats }) => stats.xp >= 500
    },
    {
      id: "xp-2000",
      title: "Seasoned",
      description: "Earn 2,000 XP.",
      icon: "🏅",
      tier: "silver",
      test: ({ stats }) => stats.xp >= 2000
    },
    {
      id: "xp-5000",
      title: "Legend",
      description: "Earn 5,000 XP.",
      icon: "👑",
      tier: "gold",
      test: ({ stats }) => stats.xp >= 5000
    },
    {
      id: "score-1000",
      title: "High Scorer",
      description: "Score 1,000 or more in a single run.",
      icon: "📈",
      tier: "silver",
      test: ({ stats }) => stats.bestScore >= 1000
    },
    {
      id: "accuracy-80",
      title: "Sharp Shooter",
      description: "Reach 80% overall accuracy.",
      icon: "🎯",
      tier: "silver",
      // Needs a real sample size before accuracy means anything.
      test: ({ stats }) => stats.total >= 20 && stats.accuracy >= 80
    },
    {
      id: "accuracy-95",
      title: "Surgeon's Precision",
      description: "Reach 95% overall accuracy.",
      icon: "🔬",
      tier: "gold",
      test: ({ stats }) => stats.total >= 30 && stats.accuracy >= 95
    },
    {
      id: "all-categories",
      title: "Curious Mind",
      description: "Play a quiz in every category.",
      icon: "🧭",
      tier: "silver",
      test: ({ categories }) =>
        ["Science", "Mathematics", "History", "Technology", "General Knowledge"]
          .every((name) => categories.has(name))
    },
    {
      id: "all-modes",
      title: "Versatile",
      description: "Play Classic, Timed, Practice and Survival.",
      icon: "🎲",
      tier: "silver",
      test: ({ modes }) =>
        ["classic", "timed", "practice", "survival"]
          .every((mode) => modes.has(mode))
    },
    {
      id: "survivor",
      title: "Survivor",
      description: "Finish a Survival run.",
      icon: "🛡️",
      tier: "bronze",
      test: ({ modes }) => modes.has("survival")
    },
    {
      id: "perfectionist",
      title: "Perfectionist",
      description: "Score 100% three times.",
      icon: "🏆",
      tier: "gold",
      test: ({ history }) =>
        history.filter((run) => run.accuracy === 100 && run.total > 0).length >= 3
    }
  ]);

  const BY_ID = new Map(ACHIEVEMENTS.map((entry) => [entry.id, entry]));

  /*
   * Collections are earned by reaching thresholds rather than by random
   * drops, so the player can always tell what to chase next.
   */
  const COLLECTION = Object.freeze([
    { id: "badge-starter", title: "Starter Badge", description: "Finish 1 quiz.", icon: "🥉", requirement: ({ stats }) => stats.played >= 1 },
    { id: "badge-explorer", title: "Explorer", description: "Play 3 different categories.", icon: "🗺️", requirement: ({ categories }) => categories.size >= 3 },
    { id: "badge-streaker", title: "Streaker", description: "Reach a 5 streak.", icon: "🔥", requirement: ({ stats }) => stats.bestStreak >= 5 },
    { id: "badge-sharp", title: "Sharp Eye", description: "Reach 80% accuracy.", icon: "🎯", requirement: ({ stats }) => stats.total >= 20 && stats.accuracy >= 80 },
    { id: "badge-veteran", title: "Veteran", description: "Play 10 quizzes.", icon: "🎖️", requirement: ({ stats }) => stats.played >= 10 },
    { id: "badge-marathon", title: "Marathoner", description: "Play 25 quizzes.", icon: "🏅", requirement: ({ stats }) => stats.played >= 25 },
    { id: "badge-timekeeper", title: "Timekeeper", description: "Finish a Timed Challenge.", icon: "⏱️", requirement: ({ modes }) => modes.has("timed") },
    { id: "badge-navigator", title: "Navigator", description: "Play every category.", icon: "🧭", requirement: ({ categories }) => categories.size >= 5 },
    { id: "badge-perfect", title: "Perfect Record", description: "Score 100% once.", icon: "💎", requirement: ({ history }) => history.some((r) => r.accuracy === 100 && r.total > 0) },
    { id: "badge-legend", title: "Living Legend", description: "Earn 5,000 XP.", icon: "👑", requirement: ({ stats }) => stats.xp >= 5000 }
  ]);

  const COLLECTION_BY_ID = new Map(
    COLLECTION.map((entry) => [entry.id, entry])
  );

  window.PGZX1Achievements = Object.freeze({
    list: ACHIEVEMENTS,
    get: (id) => BY_ID.get(id) || null,
    collection: COLLECTION,
    getCollection: (id) => COLLECTION_BY_ID.get(id) || null,
    total: ACHIEVEMENTS.length,
    collectionTotal: COLLECTION.length
  });
})();
