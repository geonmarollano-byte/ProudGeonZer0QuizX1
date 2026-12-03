/* ==========================================
   PROUD GEON ZER0QUIZX1
   QUESTION BANK
   Static, offline, no backend required.
========================================== */

"use strict";

(() => {
  // Each question: id must be unique and stable (used for scoring and
  // future spaced-repetition). answer is a zero-based option index.
  const QUESTIONS = [
    {
      id: "sci-01",
      category: "Science",
      difficulty: "easy",
      q: "Which planet is known as the Red Planet?",
      options: ["Venus", "Mars", "Jupiter", "Mercury"],
      answer: 1
    },
    {
      id: "sci-02",
      category: "Science",
      difficulty: "easy",
      q: "What gas do plants absorb from the air for photosynthesis?",
      options: ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"],
      answer: 2
    },
    {
      id: "sci-03",
      category: "Science",
      difficulty: "medium",
      q: "What is the chemical symbol for gold?",
      options: ["Go", "Gd", "Au", "Ag"],
      answer: 2
    },
    {
      id: "sci-04",
      category: "Science",
      difficulty: "medium",
      q: "How many bones are in the adult human body?",
      options: ["186", "206", "226", "246"],
      answer: 1
    },
    {
      id: "sci-05",
      category: "Science",
      difficulty: "hard",
      q: "What is the most abundant gas in Earth's atmosphere?",
      options: ["Oxygen", "Carbon dioxide", "Nitrogen", "Argon"],
      answer: 2
    },
    {
      id: "mat-01",
      category: "Mathematics",
      difficulty: "easy",
      q: "What is 15% of 200?",
      options: ["15", "20", "30", "35"],
      answer: 2
    },
    {
      id: "mat-02",
      category: "Mathematics",
      difficulty: "easy",
      q: "Which number is prime?",
      options: ["21", "27", "29", "33"],
      answer: 2
    },
    {
      id: "mat-03",
      category: "Mathematics",
      difficulty: "medium",
      q: "What is the value of 7 squared?",
      options: ["14", "42", "49", "56"],
      answer: 2
    },
    {
      id: "mat-04",
      category: "Mathematics",
      difficulty: "medium",
      q: "A triangle has angles of 90° and 45°. What is the third angle?",
      options: ["30°", "45°", "60°", "90°"],
      answer: 1
    },
    {
      id: "mat-05",
      category: "Mathematics",
      difficulty: "hard",
      q: "What is the next number: 2, 6, 12, 20, 30, ?",
      options: ["36", "40", "42", "45"],
      answer: 2
    },
    {
      id: "his-01",
      category: "History",
      difficulty: "easy",
      q: "In which year did the Second World War end?",
      options: ["1943", "1944", "1945", "1946"],
      answer: 2
    },
    {
      id: "his-02",
      category: "History",
      difficulty: "easy",
      q: "Who was the first President of the United States?",
      options: ["Abraham Lincoln", "George Washington", "Thomas Jefferson", "John Adams"],
      answer: 1
    },
    {
      id: "his-03",
      category: "History",
      difficulty: "medium",
      q: "Which ancient civilization built the pyramids at Giza?",
      options: ["Romans", "Greeks", "Egyptians", "Persians"],
      answer: 2
    },
    {
      id: "his-04",
      category: "History",
      difficulty: "medium",
      q: "The Great Wall was built primarily in which country?",
      options: ["Japan", "India", "China", "Mongolia"],
      answer: 2
    },
    {
      id: "his-05",
      category: "History",
      difficulty: "hard",
      q: "Who was the first person to walk on the Moon?",
      options: ["Buzz Aldrin", "Yuri Gagarin", "Neil Armstrong", "Michael Collins"],
      answer: 2
    },
    {
      id: "tec-01",
      category: "Technology",
      difficulty: "easy",
      q: "What does HTML stand for?",
      options: [
        "Hyper Trainer Marking Language",
        "HyperText Markup Language",
        "High Text Machine Language",
        "Hyperlink Text Management Language"
      ],
      answer: 1
    },
    {
      id: "tec-02",
      category: "Technology",
      difficulty: "easy",
      q: "Which of these is a JavaScript data type?",
      options: ["String", "Paragraph", "Section", "Header"],
      answer: 0
    },
    {
      id: "tec-03",
      category: "Technology",
      difficulty: "medium",
      q: "What does CPU stand for?",
      options: [
        "Central Processing Unit",
        "Computer Personal Unit",
        "Central Program Utility",
        "Core Processing User"
      ],
      answer: 0
    },
    {
      id: "tec-04",
      category: "Technology",
      difficulty: "medium",
      q: "Which company developed the Android operating system?",
      options: ["Apple", "Microsoft", "Google", "Samsung"],
      answer: 2
    },
    {
      id: "tec-05",
      category: "Technology",
      difficulty: "hard",
      q: "In CSS, which property creates space inside an element's border?",
      options: ["margin", "padding", "gap", "inset"],
      answer: 1
    },
    {
      id: "gen-01",
      category: "General Knowledge",
      difficulty: "easy",
      q: "How many continents are there on Earth?",
      options: ["5", "6", "7", "8"],
      answer: 2
    },
    {
      id: "gen-02",
      category: "General Knowledge",
      difficulty: "easy",
      q: "What is the largest ocean on Earth?",
      options: ["Atlantic", "Indian", "Arctic", "Pacific"],
      answer: 3
    },
    {
      id: "gen-03",
      category: "General Knowledge",
      difficulty: "medium",
      q: "Which language has the most native speakers worldwide?",
      options: ["English", "Hindi", "Spanish", "Mandarin Chinese"],
      answer: 3
    },
    {
      id: "gen-04",
      category: "General Knowledge",
      difficulty: "medium",
      q: "What is the capital city of Japan?",
      options: ["Osaka", "Kyoto", "Tokyo", "Nagoya"],
      answer: 2
    },
    {
      id: "gen-05",
      category: "General Knowledge",
      difficulty: "hard",
      q: "How many keys does a standard piano have?",
      options: ["66", "76", "88", "92"],
      answer: 2
    }
  ];

  const CATEGORIES = [
    "Science",
    "Mathematics",
    "History",
    "Technology",
    "General Knowledge"
  ];

  const DIFFICULTIES = ["easy", "medium", "hard"];

  function all() {
    return QUESTIONS.map((question) => ({ ...question }));
  }

  function byCategory(category) {
    if (!category || !CATEGORIES.includes(category)) return all();
    return all().filter((question) => question.category === category);
  }

  function byDifficulty(difficulty) {
    if (!difficulty || !DIFFICULTIES.includes(difficulty)) return all();
    return all().filter((question) => question.difficulty === difficulty);
  }

  function count() {
    return QUESTIONS.length;
  }

  window.PGZX1QuizData = Object.freeze({
    CATEGORIES: Object.freeze([...CATEGORIES]),
    DIFFICULTIES: Object.freeze([...DIFFICULTIES]),
    all,
    byCategory,
    byDifficulty,
    count
  });
})();
