// Missions: spoken challenges solved with the calculator itself.
// Pure definitions and checks, so they can be tested without a browser.

import { analyseNumber } from "./number-facts.js";

const OPS = new Set(["+", "-", "*", "/"]);

function hasOp(tokens, op) {
  return tokens.includes(op);
}

function usesAnyOp(tokens) {
  return tokens.some((token) => OPS.has(token));
}

function equalsInt(analysis, digits, { negative = false } = {}) {
  return analysis.isInteger && analysis.digits === digits && analysis.isNegative === negative;
}

function biggerThan(analysis, limit) {
  return analysis.isInteger && !analysis.isNegative && analysis.integer !== null && analysis.integer > BigInt(limit);
}

export const MISSIONS = [
  {
    id: "make-5",
    emoji: "🍎",
    text: "Make 5 with a sum",
    say: "Mission one! Can you make the number 5? Use plus or minus, then press equals.",
    hint: "Try 2, plus, 3, equals.",
    check: ({ tokens, analysis }) => usesAnyOp(tokens) && equalsInt(analysis, "5"),
  },
  {
    id: "make-10-plus",
    emoji: "🔟",
    text: "Make 10 using +",
    say: "Make 10 using the plus button.",
    hint: "What goes with 7 to make 10? Try 7 plus something.",
    check: ({ tokens, analysis }) => hasOp(tokens, "+") && equalsInt(analysis, "10"),
  },
  {
    id: "double-6",
    emoji: "👯",
    text: "Double 6",
    say: "Double trouble! What is double 6? Make it with a sum.",
    hint: "Double means two lots. Try 6 plus 6.",
    check: ({ tokens, analysis }) => tokens.includes("6") && usesAnyOp(tokens) && equalsInt(analysis, "12"),
  },
  {
    id: "odd-over-10",
    emoji: "🦄",
    text: "An odd number bigger than 10",
    say: "Find an odd number bigger than 10. Odd numbers have one left over when you make pairs.",
    hint: "Odd numbers end in 1, 3, 5, 7 or 9. Try 11.",
    check: ({ analysis }) => biggerThan(analysis, 10) && analysis.facts.even === false,
  },
  {
    id: "take-away-3",
    emoji: "🍪",
    text: "Start at 10, take away to get 3",
    say: "You have 10 cookies. Take some away with minus so 3 are left.",
    hint: "Try 10, minus, 7.",
    check: ({ tokens, analysis }) => tokens[0] === "10" && hasOp(tokens, "-") && equalsInt(analysis, "3"),
  },
  {
    id: "make-100",
    emoji: "💯",
    text: "Make 100",
    say: "Make one hundred with a sum!",
    hint: "Try 50 plus 50, or 10 times 10.",
    check: ({ tokens, analysis }) => usesAnyOp(tokens) && equalsInt(analysis, "100"),
  },
  {
    id: "square",
    emoji: "🟪",
    text: "Find a square number",
    say: "Find a square number. That is a number times itself, like 3 times 3.",
    hint: "Try 4 times 4.",
    check: ({ analysis }) => biggerThan(analysis, 1) && analysis.facts.square !== null,
  },
  {
    id: "times-24",
    emoji: "✖️",
    text: "Make 24 using ×",
    say: "Make 24 using the times button.",
    hint: "Try 6 times 4. Or 3 times 8.",
    check: ({ tokens, analysis }) => hasOp(tokens, "*") && equalsInt(analysis, "24"),
  },
  {
    id: "prime-over-10",
    emoji: "💎",
    text: "A prime number bigger than 10",
    say: "Treasure hunt! Find a prime number bigger than 10. A prime can only be split up by 1 and itself.",
    hint: "Try 11, or 13, or 17.",
    check: ({ analysis }) => biggerThan(analysis, 10) && analysis.facts.prime === true,
  },
  {
    id: "make-1000",
    emoji: "🏰",
    text: "Make a thousand",
    say: "Make one thousand with a sum.",
    hint: "Try 10 times 10 times 10.",
    check: ({ tokens, analysis }) => usesAnyOp(tokens) && equalsInt(analysis, "1000"),
  },
  {
    id: "below-zero",
    emoji: "🥶",
    text: "Go below zero",
    say: "Brrr! Make a negative number. That is a number below zero.",
    hint: "Take away more than you have. Try 3 minus 5.",
    check: ({ tokens, analysis }) => usesAnyOp(tokens) && analysis.isNegative,
  },
  {
    id: "triangle",
    emoji: "🔺",
    text: "Find a triangle number bigger than 5",
    say: "Find a triangle number bigger than 5. Triangle numbers stack into triangles: 1, 3, 6, 10.",
    hint: "Try 1 plus 2 plus 3 plus 4.",
    check: ({ analysis }) => biggerThan(analysis, 5) && analysis.facts.triangle !== null,
  },
  {
    id: "half",
    emoji: "🍕",
    text: "Make a half",
    say: "Pizza time! Share 1 pizza between 2 people. How much does each get?",
    hint: "Try 1, divide, 2.",
    check: ({ tokens, analysis }) => hasOp(tokens, "/") && analysis.kind === "number" && analysis.numberValue === 0.5,
  },
  {
    id: "mirror",
    emoji: "🪞",
    text: "A mirror number with 3 digits",
    say: "Make a mirror number with 3 digits. It reads the same forwards and backwards, like 1 2 1.",
    hint: "Try 11 times 11.",
    check: ({ analysis }) => analysis.isInteger && analysis.facts.palindrome && analysis.facts.digitCount === 3,
  },
  {
    id: "million",
    emoji: "🚀",
    text: "Make a million",
    say: "Blast off! Make one million. That is a 1 with 6 zeros.",
    hint: "Try 1000 times 1000.",
    check: ({ tokens, analysis }) => usesAnyOp(tokens) && equalsInt(analysis, "1000000"),
  },
  {
    id: "fibonacci",
    emoji: "🐚",
    text: "A Fibonacci number bigger than 20",
    say: "Find a Fibonacci number bigger than 20. Fibonacci numbers go 1, 1, 2, 3, 5, 8, 13. Add the last two to get the next.",
    hint: "8 plus 13 is the next one.",
    check: ({ analysis }) => biggerThan(analysis, 20) && Boolean(analysis.facts.fibonacci),
  },
  {
    id: "doubling",
    emoji: "✌️",
    text: "A doubling number bigger than 100",
    say: "Start at 1 and keep doubling: 2, 4, 8, 16. Find a doubling number bigger than 100.",
    hint: "Keep going: 32, 64, then double 64.",
    check: ({ analysis }) => biggerThan(analysis, 100) && analysis.facts.powerOfTwo !== null,
  },
  {
    id: "billion",
    emoji: "🌌",
    text: "Make a billion",
    say: "Make one billion. That is a thousand millions!",
    hint: "Try 1000, times 1000, times 1000.",
    check: ({ tokens, analysis }) => usesAnyOp(tokens) && equalsInt(analysis, "1000000000"),
  },
  {
    id: "prime-over-100",
    emoji: "👑",
    text: "A prime number bigger than 100",
    say: "Super treasure hunt! Find a prime number bigger than 100.",
    hint: "Try 101. Or 103.",
    check: ({ analysis }) => biggerThan(analysis, 100) && analysis.facts.prime === true,
  },
  {
    id: "people",
    emoji: "🌍",
    text: "Make 8 billion",
    say: "About 8 billion people live on planet Earth. Can you make 8 billion?",
    hint: "Try 8 times 1000 times 1000 times 1000.",
    check: ({ tokens, analysis }) => usesAnyOp(tokens) && equalsInt(analysis, "8000000000"),
  },
  {
    id: "twenty-digits",
    emoji: "🐛",
    text: "A number with 20 digits",
    say: "Make a giant number with 20 digits!",
    hint: "Multiply big numbers together, again and again.",
    check: ({ analysis }) => analysis.isInteger && analysis.facts.digitCount === 20,
  },
  {
    id: "googol",
    emoji: "🌟",
    text: "Make a googol",
    say: "A googol is a 1 with 100 zeros. Can you make a googol?",
    hint: "Press 1, then e, then 1, 0, 0, then equals. The e button means: add this many zeros.",
    check: ({ analysis }) => analysis.isInteger && Math.abs(analysis.log10 - 100) < 1e-9 && analysis.digits?.startsWith("1") && /^10*$/.test(analysis.digits),
  },
  {
    id: "infinity",
    emoji: "♾️",
    text: "Reach infinity",
    say: "Can you get to infinity? There is a secret way.",
    hint: "Try dividing a number by zero.",
    check: ({ analysis }) => analysis.kind === "infinity",
  },
  {
    id: "mystery",
    emoji: "❓",
    text: "Find the mystery number",
    say: "Last secret! What happens if you share zero things between zero people?",
    hint: "Try 0, divide, 0.",
    check: ({ analysis }) => analysis.kind === "mystery",
  },
  {
    id: "googol-squared",
    emoji: "🏆",
    text: "A googol times a googol",
    say: "Final boss! Multiply a googol by a googol.",
    hint: "1 e 1 0 0, times, 1 e 1 0 0, equals.",
    check: ({ tokens, analysis }) => hasOp(tokens, "*") && analysis.kind === "number" && Math.abs(analysis.log10 - 200) < 1e-9,
  },
];

export const RANKS = [
  { stars: 0, name: "Number Cadet", emoji: "🧑‍🚀" },
  { stars: 3, name: "Rocket Counter", emoji: "🚀" },
  { stars: 7, name: "Star Adder", emoji: "⭐" },
  { stars: 11, name: "Planet Multiplier", emoji: "🪐" },
  { stars: 16, name: "Galaxy Explorer", emoji: "🌌" },
  { stars: 21, name: "Googol Captain", emoji: "🌟" },
  { stars: 25, name: "Infinity Master", emoji: "♾️" },
];

export function rankFor(stars) {
  let rank = RANKS[0];
  RANKS.forEach((candidate) => {
    if (stars >= candidate.stars) {
      rank = candidate;
    }
  });
  return rank;
}

export function checkMission(mission, { tokens, result }) {
  if (!mission) {
    return false;
  }
  const analysis = analyseNumber(result);
  try {
    return Boolean(mission.check({ tokens, result, analysis }));
  } catch {
    return false;
  }
}

const PROGRESS_KEY = "missionProgress";

export function loadProgress(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(PROGRESS_KEY) || "null");
    if (parsed && Array.isArray(parsed.done)) {
      const valid = new Set(MISSIONS.map((m) => m.id));
      return { done: parsed.done.filter((id) => valid.has(id)) };
    }
  } catch {
    // fall through to a fresh start
  }
  return { done: [] };
}

export function saveProgress(progress, storage = globalThis.localStorage) {
  try {
    storage?.setItem(PROGRESS_KEY, JSON.stringify({ done: progress.done }));
  } catch {
    // storage unavailable: progress lasts for this visit only
  }
}

export function nextMission(progress) {
  return MISSIONS.find((mission) => !progress.done.includes(mission.id)) || null;
}
