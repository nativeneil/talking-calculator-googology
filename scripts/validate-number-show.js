#!/usr/bin/env node
// Validates number facts, missions and Number Show narration without a browser.
// Run: node scripts/validate-number-show.js

const path = require("path");
const { pathToFileURL } = require("url");

// Missions and the show read localStorage; give Node a quiet in-memory one.
const memory = new Map();
global.localStorage = {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => memory.set(key, String(value)),
};

let failures = 0;
function check(label, condition, detail = "") {
  if (!condition) {
    failures += 1;
    console.error(`FAIL ${label}${detail ? `: ${detail}` : ""}`);
  }
}

function load(file) {
  return import(pathToFileURL(path.resolve(__dirname, "..", file)).href);
}

async function main() {
  const facts = await load("js/number-facts.js");
  const missions = await load("js/missions.js");
  const show = await load("js/number-show.js");
  const { numberToWords } = await load("js/number-words.js");

  // ---- number facts ----
  const ids = (value) => facts.superpowers(facts.analyseNumber(value)).map((p) => p.id);
  const has = (value, id) => ids(value).includes(id);

  const primes = [2, 3, 5, 7, 11, 13, 97, 101, 7919, 999999999989];
  primes.forEach((p) => check(`prime ${p}`, facts.analyseNumber(String(p)).facts.prime === true));
  [1, 4, 9, 91, 561, 1000000, 999999999999].forEach((n) =>
    check(`not prime ${n}`, facts.analyseNumber(String(n)).facts.prime === false),
  );
  check("prime check gives up on giant numbers", facts.analyseNumber("1" + "0".repeat(29) + "7").facts.prime === null);

  check("36 square", has("36", "square"));
  check("36 triangle", has("36", "triangle"));
  check("64 cube", has("64", "cube"));
  check("64 doubling", has("64", "powerOfTwo"));
  check("55 fibonacci", has("55", "fibonacci"));
  check("121 mirror", has("121", "palindrome"));
  check("1000 power of ten", has("1000", "powerOfTen"));
  check("7 odd", has("7", "odd"));
  check("-12 even", has("-12", "even"));
  check("12 rectangles", has("12", "rectangles"));
  check("googol is a square", has("1e+100", "square"));

  check("toIntegerString 1.5e+1", facts.toIntegerString("1.5e+1") === "15");
  check("toIntegerString keeps fractions out", facts.toIntegerString("1.25e+1") === null);
  check("toIntegerString 120e-1", facts.toIntegerString("120e-1") === "12");
  check("googol expands to 101 digits", facts.toIntegerString("1e+100")?.length === 101);
  check("giant exponent is not expanded", facts.toIntegerString("1e+3003") === null);

  check("infinity kind", facts.analyseNumber("Infinity").kind === "infinity");
  check("negative infinity kind", facts.analyseNumber("-Infinity").kind === "negative_infinity");
  check("NaN is a mystery", facts.analyseNumber("NaN").kind === "mystery");
  check("Error is a mystery", facts.analyseNumber("Error").kind === "mystery");

  const pv = facts.analyseNumber("1234").facts.placeValues;
  check("place values of 1234", pv.thousands === 1 && pv.hundreds === 2 && pv.tens === 3 && pv.ones === 4);

  check("counting to 42 takes 42 seconds", facts.countingTime(facts.log10Magnitude("42")).text === "42 seconds");
  check("counting to a million takes 12 days", facts.countingTime(6).text === "12 days");
  check("counting to a googol outlasts the universe", facts.countingTime(100).level === "universe");
  check("log10 of 0.005", Math.abs(facts.log10Magnitude("0.005") - Math.log10(0.005)) < 1e-9);

  // ---- missions: every mission is solvable with its intended keypresses ----
  const solutions = {
    "make-5": [["2", "+", "3"], "5"],
    "make-10-plus": [["7", "+", "3"], "10"],
    "double-6": [["6", "+", "6"], "12"],
    "odd-over-10": [["11"], "11"],
    "take-away-3": [["10", "-", "7"], "3"],
    "make-100": [["50", "+", "50"], "100"],
    square: [["4", "*", "4"], "16"],
    "times-24": [["6", "*", "4"], "24"],
    "prime-over-10": [["13"], "13"],
    "make-1000": [["10", "*", "10", "*", "10"], "1000"],
    "below-zero": [["3", "-", "5"], "-2"],
    triangle: [["1", "+", "2", "+", "3", "+", "4"], "10"],
    half: [["1", "/", "2"], "0.5"],
    mirror: [["11", "*", "11"], "121"],
    million: [["1000", "*", "1000"], "1000000"],
    fibonacci: [["8", "+", "13"], "21"],
    doubling: [["64", "*", "2"], "128"],
    billion: [["1000", "*", "1000", "*", "1000"], "1000000000"],
    "prime-over-100": [["101"], "101"],
    people: [["8", "*", "1000000000"], "8000000000"],
    "twenty-digits": [["12345678901", "*", "1000000000"], "12345678901000000000"],
    googol: [["1e100"], "1e+100"],
    infinity: [["1", "/", "0"], "Infinity"],
    mystery: [["0", "/", "0"], "NaN"],
    "googol-squared": [["1e100", "*", "1e100"], "1e+200"],
  };
  check("every mission has a test solution", missions.MISSIONS.every((m) => solutions[m.id]));
  missions.MISSIONS.forEach((mission) => {
    const [tokens, result] = solutions[mission.id] || [[], ""];
    check(`mission ${mission.id} solved`, missions.checkMission(mission, { tokens, result }));
    check(`mission ${mission.id} rejects a wrong answer`, !missions.checkMission(mission, { tokens: ["1", "+", "1"], result: "2" }));
    check(`mission ${mission.id} has spoken text`, mission.say && mission.hint && mission.text);
  });
  check("typing 5 alone does not finish 'make 5 with a sum'", !missions.checkMission(missions.MISSIONS[0], { tokens: ["5"], result: "5" }));
  check("rank at 0 stars", missions.rankFor(0).name === "Number Cadet");
  check("rank at all stars", missions.rankFor(missions.MISSIONS.length).name === "Infinity Master");
  check("final rank is reachable", missions.RANKS[missions.RANKS.length - 1].stars <= missions.MISSIONS.length);

  const store = new Map();
  const fakeStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  check("progress starts empty", missions.loadProgress(fakeStorage).done.length === 0);
  missions.saveProgress({ done: ["make-5", "not-a-mission"] }, fakeStorage);
  check("progress drops unknown ids", missions.loadProgress(fakeStorage).done.join() === "make-5");
  store.set("missionProgress", "{broken");
  check("broken progress resets", missions.loadProgress(fakeStorage).done.length === 0);

  // ---- narration: every scene speaks clean, child-sized sentences ----
  const samples = [
    ["42", ["6", "*", "7"]], ["5", ["2", "+", "3"]], ["3", ["10", "-", "7"]], ["4", ["12", "/", "3"]],
    ["3", ["7", "/", "2"]], ["0", []], ["1", []], ["-2", ["3", "-", "5"]], ["-250", []], ["0.5", ["1", "/", "2"]],
    ["2.25", []], ["0.33333333333333333333", ["1", "/", "3"]], ["0.1428571428571428571", []], ["1000000", []],
    ["1e+100", []], ["1e+200", []], ["1e+3003", []], ["8000000000", []], ["Infinity", ["1", "/", "0"]],
    ["-Infinity", []], ["NaN", ["0", "/", "0"]], ["Error", []], ["1234", []], ["55", []], ["128", []],
    ["999999999989", []], ["12345678901234567890", []], ["3.5", ["7", "/", "2"]], ["1.5e-7", []],
  ];
  samples.forEach(([result, tokens]) => {
    const scenes = show.buildScenes({ result, tokens, numberToWords });
    check(`${result} has scenes`, scenes.length >= 2);
    check(`${result} ends with the finale`, scenes[scenes.length - 1]?.id === "finale");
    scenes.forEach((scene) => {
      const say = scene.say || "";
      const where = `${result} [${scene.id}]`;
      check(`${where} speaks`, say.length > 0);
      // "undefined" is the real maths word in the mystery scene; anywhere else it is a bug.
      const scrubbed = say.replace("this one is undefined", "");
      check(`${where} has no code words`, !/undefined|null|NaN|\[object|e\+\d/.test(scrubbed), say);
      check(`${where} reads no digit soup`, !/\d{13,}/.test(say), say);
      check(`${where} stays short`, say.length <= 320, `${say.length} characters`);
      check(`${where} can render`, typeof scene.render === "function");
    });
  });

  if (failures) {
    console.error(`\n${failures} check(s) failed`);
    process.exit(1);
  }
  console.log("All number show, facts and mission checks passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
