// Live picture of the number on the display while it is typed.
// 1 to 99 shows place-value blocks (ten-sticks and single cubes).
// 100 and bigger shows how big it is: the digit count and its size name ("millions").
import { integerDigitCount } from "./number-facts.js";
import { resolvePowerNameFromExponent } from "./number-words.js";

const SIZE_PREFIX = ["", "tens of ", "hundreds of "];

// The size family of a number with this many digits, such as "tens of millions".
export function sizeLabel(digitCount) {
  if (!Number.isFinite(digitCount) || digitCount < 3) {
    return null;
  }
  const exponent = digitCount - 1;
  if (exponent === 2) {
    return "hundreds";
  }
  if (exponent === 100) {
    return "googols";
  }
  const scaleExponent = exponent - (exponent % 3);
  const name = resolvePowerNameFromExponent(scaleExponent);
  if (!name) {
    return "giant";
  }
  return `${SIZE_PREFIX[exponent % 3]}${name}s`;
}

// What the display should picture for this value, or null for nothing.
export function describeTower(value) {
  const raw = typeof value === "string" ? value.replace(/,/g, "").trim() : "";
  if (!/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(raw)) {
    return null;
  }
  const unsigned = raw.replace(/^-/, "");
  // "12." is still 12 while the next digit is on its way. Negative numbers get no blocks.
  if (/^\d+\.?$/.test(raw)) {
    const n = Number(raw.replace(/\.$/, ""));
    if (n >= 1 && n <= 99) {
      return { kind: "blocks", tens: Math.floor(n / 10), ones: n % 10, key: `b${n}` };
    }
  }
  const digits = integerDigitCount(unsigned);
  const label = sizeLabel(digits);
  if (!label) {
    return null;
  }
  return { kind: "size", digits, label, key: `s${digits}` };
}

function make(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

export function createBlockTower(container) {
  const probe = container && typeof document?.createElement === "function" ? document.createElement("span") : null;
  // Without a real page (for example in the Node test harness) the tower does nothing.
  if (!container?.classList || !probe?.classList || !probe.style) {
    return { render() {} };
  }
  let lastKey = null;
  let lastCubes = 0;

  function render(value, enabled = true) {
    const picture = enabled ? describeTower(value) : null;
    const key = picture?.key ?? null;
    if (key === lastKey) {
      return;
    }
    lastKey = key;
    container.textContent = "";
    container.className = "block-tower";
    if (!picture) {
      lastCubes = 0;
      return;
    }
    if (picture.kind === "blocks") {
      container.classList.add("is-blocks");
      // Only the newly added pieces drop in, so typing 4 then 2 adds 2 cubes to 4 sticks.
      const total = picture.tens * 10 + picture.ones;
      let count = 0;
      for (let t = 0; t < picture.tens; t += 1) {
        const stick = make("span", "tower-stick");
        count += 10;
        if (count > lastCubes) {
          stick.classList.add("is-new");
        }
        container.appendChild(stick);
      }
      if (picture.ones) {
        const column = make("span", "tower-ones");
        for (let o = 0; o < picture.ones; o += 1) {
          const cube = make("span", "tower-cube");
          count += 1;
          if (count > lastCubes) {
            cube.classList.add("is-new");
            cube.style.animationDelay = `${Math.min(o, 9) * 40}ms`;
          }
          column.appendChild(cube);
        }
        container.appendChild(column);
      }
      lastCubes = total;
      return;
    }
    lastCubes = 0;
    container.classList.add("is-size");
    container.appendChild(make("span", "tower-scale", picture.label));
    container.appendChild(make("span", "tower-digits", `${picture.digits} digits`));
  }

  return { render };
}
