// Mission strip UI: shows the current mission, checks each answer, and
// celebrates with speech, sound, confetti and ranks.

import { MISSIONS, checkMission, loadProgress, nextMission, rankFor, saveProgress } from "./missions.js";
import { sounds } from "./sound.js";
import { burstFrom } from "./confetti.js";

const ACTIVE_KEY = "missionsActive";
const PRAISE = [
  "Brilliant!",
  "You did it!",
  "Amazing maths!",
  "Super star!",
  "Wow, nailed it!",
  "Maths genius!",
  "Fantastic!",
  "Out of this world!",
];
const HINT_AFTER_TRIES = 3;

export function createMissionControl({ strip, toggleButton, speak }) {
  if (!strip?.querySelector || !toggleButton) {
    return null;
  }
  let progress = loadProgress();
  let active = readActive();
  let tries = 0;
  let toastTimer = null;
  let skipped = [];

  const emojiEl = strip.querySelector("[data-mission-emoji]");
  const textEl = strip.querySelector("[data-mission-text]");
  const countEl = strip.querySelector("[data-mission-count]");
  const starsEl = strip.querySelector("[data-mission-stars]");
  const rankEl = strip.querySelector("[data-mission-rank]");
  const hearButton = strip.querySelector("[data-mission-hear]");
  const hintButton = strip.querySelector("[data-mission-hint]");
  const skipButton = strip.querySelector("[data-mission-skip]");
  const toastEl = strip.querySelector("[data-mission-toast]");
  const progressEl = strip.querySelector("[data-mission-progress]");
  const toggleStars = toggleButton?.querySelector?.("[data-toggle-stars]");

  // The page markup is missing (for example in the Node test harness).
  if (![emojiEl, textEl, countEl, starsEl, rankEl, hearButton, hintButton, skipButton, toggleStars].every(Boolean)) {
    return null;
  }

  function readActive() {
    try {
      return localStorage.getItem(ACTIVE_KEY) === "true";
    } catch {
      return false;
    }
  }

  function saveActive() {
    try {
      localStorage.setItem(ACTIVE_KEY, String(active));
    } catch {
      // ignore
    }
  }

  // Skipped missions wait until everything else is done.
  function current() {
    const fresh = MISSIONS.find((m) => !progress.done.includes(m.id) && !skipped.includes(m.id));
    return fresh || nextMission(progress);
  }

  function stars() {
    return progress.done.length;
  }

  function render() {
    strip.hidden = !active;
    toggleButton.setAttribute("aria-pressed", String(active));
    const starCount = stars();
    toggleStars.textContent = String(starCount);

    const rank = rankFor(starCount);
    rankEl.textContent = `${rank.emoji} ${rank.name}`;
    starsEl.textContent = `⭐ ${starCount}`;
    if (progressEl?.style) {
      progressEl.style.width = `${Math.round((starCount / MISSIONS.length) * 100)}%`;
    }

    const mission = current();
    if (mission) {
      emojiEl.textContent = mission.emoji;
      textEl.textContent = mission.text;
      countEl.textContent = `Mission ${MISSIONS.indexOf(mission) + 1} of ${MISSIONS.length}`;
      hintButton.hidden = false;
      skipButton.textContent = "⏭️";
      skipButton.setAttribute("aria-label", "Skip this mission");
      strip.classList.remove("is-complete");
    } else {
      emojiEl.textContent = "🏆";
      textEl.textContent = "Every mission done!";
      countEl.textContent = "You are an Infinity Master";
      hintButton.hidden = true;
      skipButton.textContent = "🔁";
      skipButton.setAttribute("aria-label", "Start the missions again");
      strip.classList.add("is-complete");
    }
  }

  function toast(text) {
    if (!toastEl) {
      return;
    }
    toastEl.textContent = text;
    toastEl.hidden = false;
    toastEl.classList.remove("is-visible");
    void toastEl.offsetWidth;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  function announce() {
    const mission = current();
    if (mission) {
      speak(mission.say);
    } else {
      speak("You finished every mission. You are an Infinity Master! Press again to play from the start.");
    }
  }

  function setActive(value) {
    active = value;
    saveActive();
    render();
    if (active) {
      tries = 0;
      sounds.page();
      announce();
    }
  }

  function complete(mission) {
    const before = rankFor(stars());
    progress = { done: [...progress.done, mission.id] };
    saveProgress(progress);
    tries = 0;
    const after = rankFor(stars());
    const next = current();

    sounds.fanfare();
    strip.classList.remove("is-win");
    void strip.offsetWidth;
    strip.classList.add("is-win");
    burstFrom(strip, { amount: 90, spread: 1.4, emoji: "⭐" });

    const praise = PRAISE[Math.floor(Math.random() * PRAISE.length)];
    let line = `${praise} Mission complete. You earned a star!`;
    if (after !== before) {
      line += ` You are now a ${after.name}!`;
      toast(`${after.emoji} New rank: ${after.name}!`);
      setTimeout(() => burstFrom(strip, { amount: 140, spread: 2, emoji: after.emoji, power: 1.3 }), 500);
    } else {
      toast(`⭐ ${praise}`);
    }
    line += next ? ` Next mission: ${next.say}` : " You finished every single mission. You are an Infinity Master!";
    render();
    speak(line);
  }

  // Called after every "=". Returns true if it spoke (so the caller can stay quiet).
  function handleEquals({ tokens, result }) {
    if (!active) {
      return false;
    }
    const mission = current();
    if (!mission) {
      return false;
    }
    if (checkMission(mission, { tokens, result })) {
      complete(mission);
      return true;
    }
    tries += 1;
    if (tries >= HINT_AFTER_TRIES) {
      tries = 0;
      speak(`Good try! Here's a clue. ${mission.hint}`);
      return true;
    }
    return false;
  }

  toggleButton.addEventListener("click", () => setActive(!active));
  hearButton.addEventListener("click", announce);
  textEl.addEventListener("click", announce);
  emojiEl.addEventListener("click", announce);
  hintButton.addEventListener("click", () => {
    const mission = current();
    if (mission) {
      speak(mission.hint);
    }
  });
  skipButton.addEventListener("click", () => {
    const mission = current();
    if (!mission) {
      progress = { done: [] };
      skipped = [];
      saveProgress(progress);
      render();
      announce();
      return;
    }
    skipped = [...skipped.filter((id) => id !== mission.id), mission.id];
    if (!MISSIONS.some((m) => !progress.done.includes(m.id) && !skipped.includes(m.id))) {
      skipped = [mission.id];
    }
    tries = 0;
    render();
    announce();
  });

  render();

  return { handleEquals };
}
