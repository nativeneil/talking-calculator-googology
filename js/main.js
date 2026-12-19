import { createCalculatorState, defaultVoiceSettings } from "./state.js";
import { evaluate, isOperator } from "./evaluate.js";
import {
  formatExpression,
  formatResultToFit,
  getHistoryEntryLabel,
  updateDisplay,
} from "./format-display.js";
import { numberToWords } from "./number-words.js";
import { buildSpeechText, speakText } from "./speech.js";
import { classifySpecialMath } from "./special-math.js";
import { createFunBannerController } from "./fun-banner.js";
import {
  CHARACTERS,
  getStoredCharacter,
  renderCharacter,
  saveCharacter,
} from "./characters.js";
import { analyseNumber, superpowers } from "./number-facts.js";
import { createNumberShow } from "./number-show.js";
import { createMissionControl } from "./mission-control.js";
import { isSoundEnabled, setSoundEnabled, sounds } from "./sound.js";
import { burstFrom } from "./confetti.js";
import { createBlockTower } from "./block-tower.js";

const resultEl = document.getElementById("result");
const expressionEl = document.getElementById("expression");
const historyList = document.getElementById("historyList");
const keypad = document.querySelector(".keypad");
const voiceButton = document.getElementById("voiceButton");
const voicePanel = document.getElementById("voicePanel");
const voiceSelect = document.getElementById("voiceSelect");
const voiceRate = document.getElementById("voiceRate");
const voicePitch = document.getElementById("voicePitch");
const voiceVolume = document.getElementById("voiceVolume");
const funModeToggle = document.getElementById("funModeToggle");
const voiceReset = document.getElementById("voiceReset");
const funBannerEl = document.getElementById("funBanner");
const speakButton = document.querySelector(".key.speak");
const characterOptions = document.getElementById("characterOptions");
const seeButton = document.getElementById("seeButton");
const powerBadge = document.getElementById("powerBadge");
const missionStrip = document.getElementById("missionStrip");
const missionToggle = document.getElementById("missionToggle");
const soundToggle = document.getElementById("soundToggle");
const blockTower = createBlockTower(document.getElementById("blockTower"));

const state = createCalculatorState();
const funBanner = createFunBannerController(funBannerEl);

// Long numbers get a smaller font, so they keep every digit before falling back to "e" notation.
function fitResultFont() {
  if (!resultEl?.style?.setProperty) {
    return;
  }
  const value = String(state.currentInput || state.lastResult || "0");
  const wholeDigits = value.split(/[.e]/i)[0].replace(/\D/g, "").length;
  const length = value.length + Math.floor(Math.max(0, wholeDigits - 1) / 3);
  let fit = 1;
  if (length > 26) {
    fit = 0.36;
  } else if (length > 20) {
    fit = 0.42;
  } else if (length > 16) {
    fit = 0.5;
  } else if (length > 13) {
    fit = 0.58;
  } else if (length > 10) {
    fit = 0.68;
  } else if (length > 7) {
    fit = 0.82;
  }
  resultEl.style.setProperty("--fit", String(fit));
}

function renderDisplay() {
  fitResultFont();
  updateDisplay(state, resultEl, expressionEl);
  updateSeeButton();
  blockTower.render(getShowableValue(), state.funModeEnabled);
}

// ---------- kid features: Number Show, Missions, sound ----------

function speakLine(text) {
  if (!text) {
    return;
  }
  speakText({
    text,
    selectedVoiceName: state.selectedVoiceName,
    voiceSettings: state.voiceSettings,
    speakButton: document.querySelector(".key.speak"),
    speechSynthesis: window.speechSynthesis,
    SpeechSynthesisUtteranceCtor: globalThis.SpeechSynthesisUtterance,
  });
}

function stopSpeaking() {
  window.speechSynthesis?.cancel?.();
}

const numberShow = typeof document.createElement === "function" && document.body
  ? createNumberShow({ speak: speakLine, stopSpeaking, numberToWords })
  : null;

const missionControl = createMissionControl({
  strip: missionStrip,
  toggleButton: missionToggle,
  speak: speakLine,
});

// The value the Number Show should present, or null when the display is mid-entry.
function getShowableValue() {
  const value = state.currentInput || state.lastResult || "0";
  if (value === "-" || /e-?$/i.test(value)) {
    return null;
  }
  return value;
}

function updateSeeButton() {
  if (!seeButton) {
    return;
  }
  seeButton.hidden = !numberShow || getShowableValue() === null;
}

function showPowerBadge(analysis) {
  if (!powerBadge) {
    return;
  }
  powerBadge.classList?.remove("is-visible");
  powerBadge.hidden = true;
  if (!state.funModeEnabled) {
    return;
  }
  let label = null;
  if (analysis.kind === "infinity" || analysis.kind === "negative_infinity") {
    label = "♾️ Infinity!";
  } else if (analysis.kind === "mystery") {
    label = "❓ Mystery";
  } else {
    const [top] = superpowers(analysis);
    if (top) {
      label = `${top.emoji} ${top.title}`;
    }
  }
  if (!label) {
    return;
  }
  powerBadge.textContent = label;
  powerBadge.hidden = false;
  void powerBadge.offsetWidth;
  powerBadge.classList?.add("is-visible");
}

function hidePowerBadge() {
  if (powerBadge) {
    powerBadge.hidden = true;
  }
}

// Runs after every "=". Returns true if something already spoke.
function afterEquals(tokens, resultString) {
  state.lastEvaluatedTokens = [...tokens];
  const analysis = analyseNumber(resultString);
  showPowerBadge(analysis);
  seeButton?.classList?.remove("is-calling");
  void seeButton?.offsetWidth;
  seeButton?.classList?.add("is-calling");
  if (state.funModeEnabled) {
    if (analysis.facts.prime === true || analysis.kind !== "number") {
      sounds.sparkle();
    }
    burstFrom(resultEl, { amount: 24, spread: 0.9, power: 0.7 });
  }
  return missionControl ? missionControl.handleEquals({ tokens, result: resultString }) : false;
}

function openNumberShow() {
  const value = getShowableValue();
  if (!numberShow || value === null) {
    return;
  }
  const tokens = state.lastAction === "equals" && !state.currentInput ? state.lastEvaluatedTokens : [];
  numberShow.open({ result: value, tokens });
}

if (seeButton) {
  seeButton.addEventListener("click", (event) => {
    event.stopPropagation?.();
    openNumberShow();
  });
}

function applySoundToggle(enabled) {
  if (!soundToggle) {
    return;
  }
  soundToggle.textContent = enabled ? "🔊" : "🔇";
  soundToggle.setAttribute("aria-pressed", String(enabled));
  soundToggle.setAttribute("aria-label", enabled ? "Sound on" : "Sound off");
}

if (soundToggle) {
  applySoundToggle(isSoundEnabled());
  soundToggle.addEventListener("click", () => {
    setSoundEnabled(!isSoundEnabled());
    applySoundToggle(isSoundEnabled());
    if (isSoundEnabled()) {
      sounds.equals();
    }
  });
}

function playKeySound(action, value) {
  if (action === "digit") {
    sounds.digit(value);
  } else if (action === "operator") {
    sounds.operator(value);
  } else if (action === "equals") {
    sounds.equals();
  } else if (action === "clear") {
    sounds.clear();
  } else if (action === "backspace" || action === "toggle-sign") {
    sounds.back();
  }
}

function clearSpecialMathFeedback() {
  state.lastSpecialContext = null;
  funBanner.hideFunBanner();
  hidePowerBadge();
}

function updateHistory() {
  if (!historyList) {
    return;
  }
  historyList.innerHTML = "";
  state.history.forEach((entry, index) => {
    const li = document.createElement("li");
    const text = document.createElement("span");
    text.textContent = getHistoryEntryLabel(entry);
    const restoreButton = document.createElement("button");
    restoreButton.type = "button";
    restoreButton.className = "history-restore";
    restoreButton.dataset.index = String(index);
    restoreButton.textContent = "Restore";
    li.appendChild(text);
    li.appendChild(restoreButton);
    historyList.appendChild(li);
  });
}

function pushCurrentInput() {
  if (!state.currentInput || state.currentInput === "-") {
    return;
  }
  state.tokens.push(state.currentInput);
  state.currentInput = "";
}

function getStoredVoiceName() {
  return localStorage.getItem("voiceName") || "";
}

function saveSelectedVoiceName(name) {
  localStorage.setItem("voiceName", name);
}

function getStoredVoiceSettings() {
  const storedRate = localStorage.getItem("voiceRate");
  const storedPitch = localStorage.getItem("voicePitch");
  const storedVolume = localStorage.getItem("voiceVolume");
  return {
    rate: storedRate !== null ? Number(storedRate) : defaultVoiceSettings.rate,
    pitch: storedPitch !== null ? Number(storedPitch) : defaultVoiceSettings.pitch,
    volume: storedVolume !== null ? Number(storedVolume) : defaultVoiceSettings.volume,
  };
}

function saveVoiceSettings(settings) {
  localStorage.setItem("voiceRate", String(settings.rate));
  localStorage.setItem("voicePitch", String(settings.pitch));
  localStorage.setItem("voiceVolume", String(settings.volume));
}

function getStoredFunMode() {
  const stored = localStorage.getItem("funModeEnabled");
  if (stored === null) {
    return true;
  }
  return stored === "true";
}

function saveFunMode(enabled) {
  localStorage.setItem("funModeEnabled", String(enabled));
}

function buildVoiceLabel(voice) {
  const lang = voice.lang ? ` (${voice.lang})` : "";
  return `${voice.name}${lang}`;
}

function populateVoiceSelect(voices) {
  if (!voiceSelect) {
    return;
  }
  voiceSelect.innerHTML = "";
  voices.forEach((voice) => {
    const option = document.createElement("option");
    option.value = voice.name;
    option.textContent = buildVoiceLabel(voice);
    voiceSelect.appendChild(option);
  });
}

function getFallbackVoiceName(voices) {
  const gbVoice = voices.find((voice) => voice.lang && voice.lang.startsWith("en-GB"));
  if (gbVoice) {
    return gbVoice.name;
  }
  const enVoice = voices.find((voice) => voice.lang && voice.lang.startsWith("en"));
  if (enVoice) {
    return enVoice.name;
  }
  return voices[0]?.name || "";
}

function refreshVoiceList() {
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) {
    return;
  }
  const englishVoices = voices.filter((voice) => voice.lang && voice.lang.startsWith("en"));
  state.availableVoices = (englishVoices.length ? englishVoices : voices)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  populateVoiceSelect(state.availableVoices);
  const storedName = getStoredVoiceName();
  const fallbackName = getFallbackVoiceName(state.availableVoices);
  state.selectedVoiceName = state.availableVoices.some((voice) => voice.name === storedName)
    ? storedName
    : fallbackName;

  if (voiceSelect && state.selectedVoiceName) {
    voiceSelect.value = state.selectedVoiceName;
  }
}

function setSelectedVoice(name) {
  state.selectedVoiceName = name;
  saveSelectedVoiceName(name);
}

function applyVoiceSettings(settings) {
  state.voiceSettings = settings;
  if (voiceRate) {
    voiceRate.value = String(settings.rate);
  }
  if (voicePitch) {
    voicePitch.value = String(settings.pitch);
  }
  if (voiceVolume) {
    voiceVolume.value = String(settings.volume);
  }
}

function applyFunMode(enabled) {
  state.funModeEnabled = enabled;
  if (funModeToggle) {
    funModeToggle.checked = enabled;
  }
  if (!enabled) {
    clearSpecialMathFeedback();
  }
  blockTower.render(getShowableValue(), enabled);
}

function resetVoiceSettings() {
  applyVoiceSettings({
    ...defaultVoiceSettings,
  });
  saveVoiceSettings(state.voiceSettings);
}

function updateVoiceSettingValue(key, value) {
  const numeric = Number(value);
  if (Number.isNaN(numeric)) {
    return;
  }
  state.voiceSettings = {
    ...state.voiceSettings,
    [key]: numeric,
  };
  saveVoiceSettings(state.voiceSettings);
}

function toggleVoicePanel(forceState) {
  if (!voicePanel || !voiceButton) {
    return;
  }
  const shouldOpen = forceState ?? voicePanel.hasAttribute("hidden");
  if (shouldOpen) {
    voicePanel.removeAttribute("hidden");
    voiceButton.setAttribute("aria-expanded", "true");
    refreshVoiceList();
  } else {
    voicePanel.setAttribute("hidden", "");
    voiceButton.setAttribute("aria-expanded", "false");
  }
}

function handleVoiceSelection() {
  const selected = voiceSelect?.value;
  if (selected) {
    setSelectedVoice(selected);
  }
}

function applyCharacter(id) {
  renderCharacter(speakButton, id);
  if (characterOptions) {
    characterOptions.querySelectorAll(".character-option").forEach((option) => {
      const isActive = option.dataset.character === id;
      option.classList.toggle("selected", isActive);
      option.setAttribute("aria-checked", String(isActive));
    });
  }
}

function buildCharacterPicker() {
  if (!characterOptions) {
    return;
  }
  characterOptions.innerHTML = "";
  CHARACTERS.forEach((character) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "character-option";
    option.dataset.character = character.id;
    option.setAttribute("role", "radio");
    option.setAttribute("aria-checked", "false");
    option.setAttribute("aria-label", character.label);
    option.title = character.label;
    option.textContent = character.emoji;
    characterOptions.appendChild(option);
  });

  characterOptions.addEventListener("click", (event) => {
    const option = event.target.closest(".character-option");
    if (!option) {
      return;
    }
    const id = option.dataset.character;
    saveCharacter(id);
    applyCharacter(id);
  });
}

function handleFunModeToggle() {
  if (!funModeToggle) {
    return;
  }
  applyFunMode(funModeToggle.checked);
  saveFunMode(state.funModeEnabled);
}

function hasUsableLastResult() {
  return state.lastResult !== "" && !state.lastResult.toLowerCase().includes("error");
}

function clearAll() {
  state.tokens = [];
  state.currentInput = "";
  state.lastResult = "";
  state.lastExpression = "";
  state.lastAction = null;
  clearSpecialMathFeedback();
  renderDisplay();
}

function backspace() {
  if (state.currentInput) {
    state.currentInput = state.currentInput.slice(0, -1);
  } else if (state.tokens.length) {
    const lastToken = state.tokens.pop();
    if (!isOperator(lastToken)) {
      state.currentInput = lastToken.slice(0, -1);
    }
  }
  renderDisplay();
}

function handleDigit(value) {
  if (state.lastAction === "equals") {
    state.tokens = [];
    state.lastResult = "";
    state.lastExpression = "";
    state.lastAction = null;
    clearSpecialMathFeedback();
  }

  if (value === ".") {
    if (state.currentInput.includes("e") || state.currentInput.includes("E")) {
      return;
    }
    if (state.currentInput.includes(".")) {
      return;
    }
    state.currentInput = state.currentInput ? `${state.currentInput}.` : "0.";
    renderDisplay();
    return;
  }

  if (value === "e") {
    if (!state.currentInput || state.currentInput.includes("e") || state.currentInput.includes("E")) {
      return;
    }
    state.currentInput += "e";
    renderDisplay();
    return;
  }

  state.currentInput += value;
  renderDisplay();
}

function handleOperator(operator) {
  if (state.lastAction === "equals" && !state.currentInput && state.tokens.length === 0 && hasUsableLastResult()) {
    state.tokens = [state.lastResult];
  }

  if (state.lastAction === "equals") {
    state.lastExpression = "";
    state.lastAction = null;
  }

  if (state.currentInput.endsWith("e") && operator === "-") {
    state.currentInput += "-";
    renderDisplay();
    return;
  }

  if (state.currentInput.endsWith("e")) {
    return;
  }

  if (!state.currentInput && (state.tokens.length === 0 || isOperator(state.tokens[state.tokens.length - 1])) && operator === "-") {
    state.currentInput = "-";
    renderDisplay();
    return;
  }

  if (state.currentInput) {
    pushCurrentInput();
  }

  if (state.tokens.length === 0) {
    return;
  }

  if (isOperator(state.tokens[state.tokens.length - 1])) {
    state.tokens[state.tokens.length - 1] = operator;
  } else {
    state.tokens.push(operator);
  }

  state.lastAction = null;

  const numericTokens = state.tokens.filter((t) => !isOperator(t));
  if (numericTokens.length >= 2) {
    try {
      const tokensToEval = isOperator(state.tokens[state.tokens.length - 1])
        ? state.tokens.slice(0, -1)
        : [...state.tokens];
      const intermediate = evaluate(tokensToEval);
      state.lastResult = intermediate.toString();
    } catch {
      // leave lastResult as-is if evaluation fails
    }
  }

  renderDisplay();
}

function toggleSign() {
  if (state.currentInput) {
    if (state.currentInput === "-") {
      state.currentInput = "";
      renderDisplay();
      return;
    }
    state.currentInput = state.currentInput.startsWith("-")
      ? state.currentInput.slice(1)
      : `-${state.currentInput}`;
    renderDisplay();
    return;
  }

  if (state.tokens.length && isOperator(state.tokens[state.tokens.length - 1])) {
    state.currentInput = "-";
    renderDisplay();
    return;
  }

  if (hasUsableLastResult()) {
    state.currentInput = state.lastResult.startsWith("-")
      ? state.lastResult.slice(1)
      : `-${state.lastResult}`;
    state.lastResult = "";
    state.lastExpression = "";
    state.tokens = [];
    state.lastAction = null;
    clearSpecialMathFeedback();
    renderDisplay();
  }
}

function applySpecialContext(tokenList, resultString) {
  if (!state.funModeEnabled) {
    clearSpecialMathFeedback();
    return;
  }

  const context = classifySpecialMath({ tokenList, resultString });
  state.lastSpecialContext = context;
  if (context) {
    funBanner.showFunBanner(context.banner, 2600);
  } else {
    funBanner.hideFunBanner();
  }
}

function handleEquals() {
  if (state.currentInput.endsWith("e") || state.currentInput.endsWith("-")) {
    return;
  }

  pushCurrentInput();

  if (!state.tokens.length) {
    return;
  }

  if (isOperator(state.tokens[state.tokens.length - 1])) {
    state.tokens.pop();
  }

  const evaluatedTokens = [...state.tokens];
  const expressionText = formatExpression(evaluatedTokens, "");
  state.lastExpression = expressionText;

  try {
    const result = evaluate(evaluatedTokens);
    const resultString = result.toString();
    state.lastResult = resultString;

    const formattedResult = formatResultToFit(resultString, resultEl);
    state.history.unshift({
      expression: expressionText,
      displayResult: formattedResult,
      rawResult: resultString,
    });
    state.history = state.history.slice(0, 10);
    updateHistory();

    applySpecialContext(evaluatedTokens, resultString);
    state.tokens = [];
    state.currentInput = "";
    state.lastAction = "equals";
    renderDisplay();

    const alreadySpoke = afterEquals(evaluatedTokens, resultString);
    if (state.lastSpecialContext && !alreadySpoke) {
      speakCurrent(true);
    }
  } catch (error) {
    state.lastResult = "Error";
    state.tokens = [];
    state.currentInput = "";
    state.lastAction = "equals";
    applySpecialContext(evaluatedTokens, state.lastResult);
    renderDisplay();

    const alreadySpoke = afterEquals(evaluatedTokens, state.lastResult);
    if (state.lastSpecialContext && !alreadySpoke) {
      speakCurrent(true);
    }
  }
}

function speakCurrent(isAutoSpeak = false) {
  const specialContext = state.lastAction === "equals" && !state.currentInput && state.tokens.length === 0
    ? state.lastSpecialContext
    : null;

  const text = buildSpeechText({
    currentInput: state.currentInput,
    lastResult: state.lastResult,
    displayText: resultEl?.textContent || "",
    specialContext,
    funModeEnabled: state.funModeEnabled,
    numberToWords,
    isAutoSpeak,
  });

  if (!text) {
    return;
  }

  const speakButton = document.querySelector(".key.speak");
  speakText({
    text,
    selectedVoiceName: state.selectedVoiceName,
    voiceSettings: state.voiceSettings,
    speakButton,
    speechSynthesis: window.speechSynthesis,
    SpeechSynthesisUtteranceCtor: globalThis.SpeechSynthesisUtterance,
  });
}

if (keypad) {
  keypad.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) {
      return;
    }

    const action = button.dataset.action;
    const value = button.dataset.value;
    playKeySound(action, value);

    if (action === "digit") {
      handleDigit(value);
      return;
    }

    if (action === "operator") {
      handleOperator(value);
      return;
    }

    if (action === "equals") {
      handleEquals();
      return;
    }

    if (action === "clear") {
      clearAll();
      return;
    }

    if (action === "backspace") {
      backspace();
      return;
    }

    if (action === "toggle-sign") {
      toggleSign();
      return;
    }

    if (action === "speak") {
      speakCurrent();
    }
  });
}

if (historyList) {
  historyList.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || button.dataset.index === undefined) {
      return;
    }

    const index = Number(button.dataset.index);
    const entry = state.history[index];
    if (!entry) {
      return;
    }

    state.currentInput = entry.rawResult;
    state.lastResult = "";
    state.lastExpression = entry.expression;
    state.tokens = [];
    state.lastAction = null;
    clearSpecialMathFeedback();
    renderDisplay();
  });
}

if (voiceButton) {
  voiceButton.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleVoicePanel();
  });
}

if (voiceSelect) {
  voiceSelect.addEventListener("change", handleVoiceSelection);
}

if (voiceRate) {
  voiceRate.addEventListener("input", (event) => {
    updateVoiceSettingValue("rate", event.target.value);
  });
}

if (voicePitch) {
  voicePitch.addEventListener("input", (event) => {
    updateVoiceSettingValue("pitch", event.target.value);
  });
}

if (voiceVolume) {
  voiceVolume.addEventListener("input", (event) => {
    updateVoiceSettingValue("volume", event.target.value);
  });
}

if (funModeToggle) {
  funModeToggle.addEventListener("change", handleFunModeToggle);
}

if (voiceReset) {
  voiceReset.addEventListener("click", () => {
    resetVoiceSettings();
  });
}

if (voicePanel) {
  voicePanel.addEventListener("click", (event) => {
    event.stopPropagation();
  });
}

document.addEventListener("click", (event) => {
  if (!voicePanel || !voiceButton || voicePanel.hasAttribute("hidden")) {
    return;
  }
  if (!voicePanel.contains(event.target) && event.target !== voiceButton) {
    toggleVoicePanel(false);
  }
});

window.speechSynthesis.addEventListener("voiceschanged", refreshVoiceList);
applyVoiceSettings(getStoredVoiceSettings());
applyFunMode(getStoredFunMode());
buildCharacterPicker();
applyCharacter(getStoredCharacter());
refreshVoiceList();

const KEY_SOUND_ACTIONS = {
  "+": ["operator", "+"],
  "-": ["operator", "-"],
  "*": ["operator", "*"],
  "/": ["operator", "/"],
  Enter: ["equals"],
  "=": ["equals"],
  Backspace: ["backspace"],
  Escape: ["clear"],
};

document.addEventListener("keydown", (event) => {
  if (numberShow?.isOpen()) {
    return;
  }
  if (event.key >= "0" && event.key <= "9") {
    sounds.digit(event.key);
    handleDigit(event.key);
    return;
  }
  const keySound = KEY_SOUND_ACTIONS[event.key];
  if (keySound) {
    playKeySound(...keySound);
  }

  if (event.key === ".") {
    handleDigit(".");
    return;
  }

  if (event.key.toLowerCase() === "e") {
    handleDigit("e");
    return;
  }

  if (["+", "-", "*", "/"].includes(event.key)) {
    if (event.key === "-" && state.currentInput.endsWith("e")) {
      state.currentInput += "-";
      renderDisplay();
      return;
    }
    handleOperator(event.key);
    return;
  }

  if (event.key === "Enter" || event.key === "=") {
    event.preventDefault();
    handleEquals();
  }

  if (event.key === "Backspace") {
    backspace();
  }

  if (event.key === "Escape") {
    clearAll();
  }
});

renderDisplay();

function getState() {
  return state;
}

export {
  backspace,
  clearAll,
  getState,
  handleDigit,
  handleEquals,
  handleOperator,
  speakCurrent,
  toggleSign,
};
