#!/usr/bin/env node

const path = require("path");
const { pathToFileURL } = require("url");

(async () => {
  const speechUrl = `${pathToFileURL(path.resolve("js/speech.js")).href}?test=${Date.now()}`;
  const wordsUrl = `${pathToFileURL(path.resolve("js/number-words.js")).href}?test=${Date.now()}`;

  const { buildSpeechText } = await import(speechUrl);
  const { numberToWords } = await import(wordsUrl);

  const { classifySpecialMath } = await import("../js/special-math.js");

  // The classifier supplies the banner lesson. The speech layer decides what
  // to say on equals and what to say when the user presses Speak afterwards.
  function specialCases(name, tokenList, result, automatic, manual) {
    const specialContext = classifySpecialMath({ tokenList, resultString: result });
    const input = { currentInput: "", lastResult: result, displayText: result, specialContext, numberToWords };
    return [
      { name: name + " on equals", input: { ...input, isAutoSpeak: true }, expected: automatic(specialContext.banner) },
      { name: name + " on first Speak", input, expected: manual },
    ];
  }

  const errorLine = "unknown number - error error error";
  const errorLesson = (banner) => errorLine + ". " + banner;
  const cases = [
    ...specialCases("infinity", ["1", "/", "0"], "Infinity", banner => banner, "infinity"),
    ...specialCases("negative infinity", ["-1", "/", "0"], "-Infinity", banner => banner, "negative infinity"),
    ...specialCases("indeterminate", ["Infinity", "*", "0"], "NaN", errorLesson, errorLine),
    ...specialCases("error", ["2", "/", "("], "Error", errorLesson, errorLine),
    ...specialCases("6x7", ["6", "*", "7"], "42", () => "six seven", "six seven forty two"),
    ...specialCases("67", ["60", "+", "7"], "67", () => "six seven", "six seven sixty seven"),
    {
      name: "positive infinity",
      input: {
        currentInput: "",
        lastResult: "Infinity",
        displayText: "Infinity",
        specialContext: null,
        numberToWords,
      },
      expected: "infinity",
    },
    {
      name: "negative infinity",
      input: {
        currentInput: "",
        lastResult: "-Infinity",
        displayText: "-Infinity",
        specialContext: null,
        numberToWords,
      },
      expected: "negative infinity",
    },
    {
      name: "nan maps to unknown",
      input: {
        currentInput: "",
        lastResult: "NaN",
        displayText: "NaN",
        specialContext: null,
        numberToWords,
      },
      expected: "unknown number - error error error",
    },
    {
      name: "error maps to unknown",
      input: {
        currentInput: "",
        lastResult: "Error",
        displayText: "Error",
        specialContext: null,
        numberToWords,
      },
      expected: "unknown number - error error error",
    },
    {
      name: "finite number words",
      input: {
        currentInput: "42",
        lastResult: "",
        displayText: "42",
        specialContext: null,
        numberToWords,
      },
      expected: "forty two",
    },
    {
      name: "67 meme speech when fun mode on",
      input: {
        currentInput: "",
        lastResult: "67",
        displayText: "67",
        specialContext: null,
        funModeEnabled: true,
        numberToWords,
      },
      expected: "six seven sixty seven",
    },
    {
      name: "671 meme speech when fun mode on",
      input: {
        currentInput: "",
        lastResult: "671",
        displayText: "671",
        specialContext: null,
        funModeEnabled: true,
        numberToWords,
      },
      expected: "six seven six hundred and seventy one",
    },
    {
      name: "special context wins over generic 67 fun speech",
      input: {
        currentInput: "",
        lastResult: "67",
        displayText: "67",
        specialContext: { kind: "constant", speech: "Pi party! 3.14159... keeps circling forever." },
        funModeEnabled: true,
        numberToWords,
      },
      expected: "sixty seven. Pi party! 3.14159... keeps circling forever.",
    },
    {
      name: "67 uses normal speech when fun mode off",
      input: {
        currentInput: "",
        lastResult: "67",
        displayText: "67",
        specialContext: null,
        funModeEnabled: false,
        numberToWords,
      },
      expected: "sixty seven",
    },
  ];

  let hasFailure = false;

  for (const testCase of cases) {
    const actual = buildSpeechText(testCase.input);
    const pass = actual === testCase.expected;
    const status = pass ? "PASS" : "FAIL";
    console.log(`[speech] ${testCase.name}: ${status}`);

    if (!pass) {
      console.log(`  Expected: ${testCase.expected}`);
      console.log(`  Received: ${actual}`);
      hasFailure = true;
    }
  }

  if (hasFailure) {
    process.exitCode = 1;
  }
})();
