// Pure number analysis for the Number Show and Missions.
// No DOM, no Decimal.js: works on the result strings the calculator produces
// ("42", "-7", "0.25", "1e+100", "Infinity", "NaN", "Error").

const MAX_EXPANDED_DIGITS = 400;
const MILLER_RABIN_LIMIT = 3317044064679887385961981n;
const MILLER_RABIN_BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n];

export const SECONDS_PER_YEAR = 31557600; // Julian year
export const UNIVERSE_AGE_YEARS = 13.8e9;

// Turn a calculator result string into a plain digit string when it is an
// exact integer small enough to expand, otherwise null.
export function toIntegerString(value) {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim().replace(/,/g, "");
  const match = /^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(trimmed);
  if (!match) {
    return null;
  }
  const sign = match[1] === "-" ? "-" : "";
  let intPart = match[2];
  let fracPart = match[3] || "";
  const exponent = match[4] ? Number(match[4]) : 0;
  if (!Number.isSafeInteger(exponent)) {
    return null;
  }

  if (exponent > 0) {
    if (intPart.length + exponent > MAX_EXPANDED_DIGITS) {
      return null;
    }
    const shift = Math.min(exponent, fracPart.length);
    intPart += fracPart.slice(0, shift);
    fracPart = fracPart.slice(shift);
    intPart += "0".repeat(exponent - shift);
  } else if (exponent < 0) {
    const shift = -exponent;
    const padded = intPart.padStart(shift + 1, "0");
    fracPart = padded.slice(padded.length - shift) + fracPart;
    intPart = padded.slice(0, padded.length - shift);
  }

  if (/[1-9]/.test(fracPart)) {
    return null;
  }
  intPart = intPart.replace(/^0+(?=\d)/, "");
  if (intPart === "0") {
    return "0";
  }
  return sign + intPart;
}

function bigIntSqrt(n) {
  if (n < 2n) {
    return n;
  }
  // Start above the root: Newton then descends monotonically.
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
  // Newton refine; Number estimate can be off for very large n.
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) {
      break;
    }
    x = y;
  }
  while (x * x > n) {
    x -= 1n;
  }
  while ((x + 1n) * (x + 1n) <= n) {
    x += 1n;
  }
  return x;
}

function bigIntCbrt(n) {
  if (n < 2n) {
    return n;
  }
  let lo = 0n;
  let hi = 1n;
  while (hi * hi * hi <= n) {
    hi <<= 1n;
  }
  while (lo < hi) {
    const mid = (lo + hi + 1n) >> 1n;
    if (mid * mid * mid <= n) {
      lo = mid;
    } else {
      hi = mid - 1n;
    }
  }
  return lo;
}

export function isPerfectSquare(n) {
  if (n < 0n) {
    return false;
  }
  const r = bigIntSqrt(n);
  return r * r === n;
}

function modPow(base, exp, mod) {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) {
      result = (result * b) % mod;
    }
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
}

// Returns true, false, or null when the number is too big to check.
export function isPrime(n) {
  if (n < 2n) {
    return false;
  }
  for (const p of [2n, 3n, 5n, 7n, 11n, 13n]) {
    if (n === p) {
      return true;
    }
    if (n % p === 0n) {
      return false;
    }
  }
  if (n >= MILLER_RABIN_LIMIT) {
    return null;
  }
  let d = n - 1n;
  let s = 0;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s += 1;
  }
  for (const a of MILLER_RABIN_BASES) {
    if (a >= n) {
      continue;
    }
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) {
      continue;
    }
    let composite = true;
    for (let i = 1; i < s; i += 1) {
      x = (x * x) % n;
      if (x === n - 1n) {
        composite = false;
        break;
      }
    }
    if (composite) {
      return false;
    }
  }
  return true;
}

export function factorPairs(n, limit = 1000000n) {
  if (n < 1n || n > limit) {
    return null;
  }
  const pairs = [];
  const root = bigIntSqrt(n);
  for (let a = 1n; a <= root; a += 1n) {
    if (n % a === 0n) {
      pairs.push([Number(a), Number(n / a)]);
    }
  }
  return pairs;
}

function isFibonacci(n) {
  if (n < 0n) {
    return false;
  }
  const t = 5n * n * n;
  return isPerfectSquare(t + 4n) || isPerfectSquare(t - 4n);
}

function fibonacciUpTo(n) {
  const seq = [1n, 1n];
  while (seq[seq.length - 1] < n) {
    seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
  }
  return seq.map((v) => v.toString());
}

function powerOfTwoExponent(n) {
  if (n < 1n || (n & (n - 1n)) !== 0n) {
    return null;
  }
  return n.toString(2).length - 1;
}

function powerOfTenExponent(digits) {
  return /^10*$/.test(digits) ? digits.length - 1 : null;
}

export function placeValues(n) {
  // n: non-negative BigInt below 10000
  const value = Number(n);
  return {
    thousands: Math.floor(value / 1000),
    hundreds: Math.floor((value % 1000) / 100),
    tens: Math.floor((value % 100) / 10),
    ones: value % 10,
  };
}

export function classifyValue(value) {
  const raw = typeof value === "string" ? value.trim() : "";
  const lower = raw.toLowerCase();
  if (!raw) {
    return "empty";
  }
  if (lower === "infinity" || lower === "+infinity") {
    return "infinity";
  }
  if (lower === "-infinity") {
    return "negative_infinity";
  }
  if (lower.includes("nan") || lower.includes("error")) {
    return "mystery";
  }
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(raw.replace(/,/g, ""))) {
    return "mystery";
  }
  return "number";
}

// Approximate magnitude for any finite numeric string, including ones far
// beyond Number range: returns log10(|value|) or -Infinity for zero.
export function log10Magnitude(value) {
  const cleaned = String(value).trim().replace(/,/g, "").replace(/^[+-]/, "");
  const match = /^(\d*)\.?(\d*)(?:e([+-]?\d+))?$/i.exec(cleaned);
  if (!match) {
    return NaN;
  }
  const intPart = match[1] || "";
  const fracPart = match[2] || "";
  const exponent = match[3] ? Number(match[3]) : 0;
  const allDigits = (intPart + fracPart).replace(/^0+/, "");
  if (!allDigits) {
    return -Infinity;
  }
  const leadingFracZeros = intPart.replace(/^0+/, "") ? 0 : fracPart.length - fracPart.replace(/^0+/, "").length;
  const intLen = intPart.replace(/^0+/, "").length;
  const magnitudeBase = intLen > 0 ? intLen - 1 : -(leadingFracZeros + 1);
  const mantissa = Number(`${allDigits[0]}.${allDigits.slice(1, 15) || "0"}`);
  return magnitudeBase + exponent + Math.log10(mantissa);
}

function pluralise(amount, unit) {
  return `${amount} ${unit}${amount === 1 ? "" : "s"}`;
}

// "How long would it take to count to n, one number every second?"
export function countingTime(log10n) {
  if (!Number.isFinite(log10n) || log10n < 0) {
    return null;
  }
  const seconds = 10 ** log10n;
  if (seconds < 60) {
    const s = Math.round(seconds);
    return { text: pluralise(s, "second"), level: "seconds" };
  }
  if (seconds < 3600) {
    return { text: pluralise(Math.round(seconds / 60), "minute"), level: "minutes" };
  }
  if (seconds < 86400) {
    return { text: pluralise(Math.round(seconds / 3600), "hour"), level: "hours" };
  }
  if (seconds < SECONDS_PER_YEAR) {
    return { text: pluralise(Math.round(seconds / 86400), "day"), level: "days" };
  }
  const years = seconds / SECONDS_PER_YEAR;
  if (years < 1000) {
    return { text: pluralise(Math.round(years), "year"), level: "years" };
  }
  if (years < UNIVERSE_AGE_YEARS) {
    const rounded = Number(years.toPrecision(2));
    return { text: `about ${rounded.toLocaleString("en-GB")} years`, level: "ages", years: rounded };
  }
  const universes = log10n - Math.log10(SECONDS_PER_YEAR * UNIVERSE_AGE_YEARS);
  return {
    text: "longer than the whole universe has existed",
    level: "universe",
    universesLog10: universes,
  };
}

// Number of digits in the integer part (any size), or null.
export function integerDigitCount(value) {
  const log = log10Magnitude(value);
  if (!Number.isFinite(log) || log < 0) {
    return log === -Infinity ? 1 : null;
  }
  return Math.floor(log + 1e-9) + 1;
}

export function analyseNumber(value) {
  const kind = classifyValue(value);
  const base = {
    raw: value,
    kind,
    isInteger: false,
    isNegative: false,
    isZero: false,
    integer: null,
    digits: null,
    facts: {},
  };
  if (kind !== "number") {
    return base;
  }

  const cleaned = value.trim().replace(/,/g, "");
  base.isNegative = cleaned.startsWith("-") && /[1-9]/.test(cleaned.split(/e/i)[0]);
  base.log10 = log10Magnitude(cleaned);
  base.isZero = base.log10 === -Infinity;

  const intString = toIntegerString(cleaned);
  if (intString === null) {
    // Decimal fraction or an integer too big to expand.
    base.isInteger = /e\+?\d+$/i.test(cleaned) && base.log10 >= MAX_EXPANDED_DIGITS - 1;
    base.numberValue = Number(cleaned);
    return base;
  }

  const n = BigInt(intString);
  const abs = n < 0n ? -n : n;
  const digits = abs.toString();
  base.isInteger = true;
  base.integer = n;
  base.digits = digits;
  base.numberValue = Number(n);

  const facts = base.facts;
  facts.even = abs % 2n === 0n;
  facts.digitCount = digits.length;
  facts.digitSum = [...digits].reduce((sum, d) => sum + Number(d), 0);
  facts.palindrome = digits.length >= 2 && digits === [...digits].reverse().join("");
  facts.powerOfTen = powerOfTenExponent(digits);

  if (n > 0n) {
    facts.prime = isPrime(n);
    const root = bigIntSqrt(n);
    facts.square = root * root === n ? Number(root) : null;
    facts.squareRoot = facts.square !== null ? root.toString() : null;
    const c = bigIntCbrt(n);
    facts.cube = c * c * c === n && n > 1n ? Number(c) : null;
    facts.cubeRoot = facts.cube !== null ? c.toString() : null;
    const t = 8n * n + 1n;
    const rows = isPerfectSquare(t) ? (bigIntSqrt(t) - 1n) / 2n : null;
    facts.triangle = rows !== null ? Number(rows) : null;
    facts.triangleRows = rows !== null ? rows.toString() : null;
    facts.fibonacci = n <= 10n ** 60n && isFibonacci(n) ? fibonacciUpTo(n) : null;
    facts.powerOfTwo = powerOfTwoExponent(n);
    facts.factorPairs = factorPairs(n);
    facts.multipleOf = [2, 3, 5, 10].filter((d) => abs % BigInt(d) === 0n);
    if (abs < 10000n) {
      facts.placeValues = placeValues(abs);
    }
  }
  return base;
}

// A short way to say an integer string aloud: small ones as they are,
// giant ones described instead of read digit by digit.
export function sayableInteger(digits) {
  if (digits.length <= 7) {
    return digits;
  }
  if (/^10+$/.test(digits)) {
    return `1 with ${digits.length - 1} zeros`;
  }
  return "a giant number";
}

function triangleRowsPhrase(rowsString) {
  const rows = Number(rowsString);
  if (rows <= 5) {
    const list = Array.from({ length: rows }, (_, i) => String(i + 1));
    return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
  }
  return `1, 2, 3, all the way up to ${sayableInteger(rowsString)},`;
}

// The headline "superpowers" for a number, best first. Each has an id,
// a short title, and a sentence suitable for a five-year-old.
// spokenName is how to say the number itself (for example its words).
export function superpowers(analysis, spokenName = null) {
  if (!analysis.isInteger || analysis.integer === null) {
    return [];
  }
  const f = analysis.facts;
  const n = spokenName || (analysis.isNegative ? `-${analysis.digits}` : analysis.digits);
  const list = [];
  const positive = analysis.integer > 0n;

  if (positive && f.prime === true) {
    list.push({
      id: "prime",
      emoji: "💎",
      title: "Prime number!",
      say: `${n} is a prime number. Only 1 and ${n} fit into it exactly. It can only make one rectangle: a long line.`,
    });
  }
  if (f.powerOfTen !== null && f.powerOfTen >= 1) {
    list.push({
      id: "powerOfTen",
      emoji: "🔟",
      title: `1 with ${f.powerOfTen} zero${f.powerOfTen === 1 ? "" : "s"}`,
      say: f.powerOfTen === 1
        ? `${n} is a 1 with 1 zero. Ten is how many fingers you have!`
        : `${n} is ${f.powerOfTen} tens multiplied together. That is a 1 with ${f.powerOfTen} zeros.`,
    });
  }
  if (positive && f.square !== null && f.square > 1) {
    list.push({
      id: "square",
      emoji: "🟪",
      title: "Square number",
      say: f.squareRoot.length <= 7
        ? `${n} is a square number. ${f.squareRoot} rows of ${f.squareRoot} make a perfect square.`
        : `${n} is a square number. It is ${sayableInteger(f.squareRoot)}, times itself.`,
    });
  }
  if (positive && f.cube !== null) {
    list.push({
      id: "cube",
      emoji: "🧊",
      title: "Cube number",
      say: `${n} is a cube number. ${sayableInteger(f.cubeRoot)} times ${sayableInteger(f.cubeRoot)} times ${sayableInteger(f.cubeRoot)} builds a perfect cube.`,
    });
  }
  if (positive && f.triangle !== null && f.triangle > 1) {
    list.push({
      id: "triangle",
      emoji: "🔺",
      title: "Triangle number",
      say: `${n} is a triangle number. Rows of ${triangleRowsPhrase(f.triangleRows)} stack into a triangle.`,
    });
  }
  if (positive && f.powerOfTwo !== null && f.powerOfTwo >= 2) {
    list.push({
      id: "powerOfTwo",
      emoji: "✌️",
      title: "Doubling number",
      say: `${n} is a doubling number. Start at 1 and double it ${f.powerOfTwo} times.`,
    });
  }
  if (positive && f.fibonacci && analysis.integer > 3n) {
    list.push({
      id: "fibonacci",
      emoji: "🐚",
      title: "Fibonacci number",
      say: `${n} is a Fibonacci number. Add the last two numbers to get the next: 1, 1, 2, 3, 5, 8, and so on. Snail shells and sunflowers use these numbers.`,
    });
  }
  if (f.palindrome) {
    list.push({
      id: "palindrome",
      emoji: "🪞",
      title: "Mirror number",
      say: `${n} is a mirror number. It reads the same forwards and backwards.`,
    });
  }
  if (positive && f.prime === false && f.factorPairs && f.factorPairs.length > 2) {
    list.push({
      id: "rectangles",
      emoji: "🧱",
      title: `${f.factorPairs.length} rectangles`,
      say: `${n} can make ${f.factorPairs.length} different rectangles. That makes it a great sharing number.`,
    });
  }
  list.push(
    f.even
      ? {
          id: "even",
          emoji: "👯",
          title: "Even",
          say: `${n} is even. Everyone gets a partner, with nobody left over.`,
        }
      : {
          id: "odd",
          emoji: "🦄",
          title: "Odd",
          say: `${n} is odd. When everyone pairs up, one is left over.`,
        },
  );
  return list;
}
