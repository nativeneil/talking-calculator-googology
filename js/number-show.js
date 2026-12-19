// The Number Show: a full-screen, narrated tour of whatever number is on the
// display. Each scene draws the number a different way (objects, place-value
// blocks, superpowers, the number line, how big it is) and the buddy's voice
// explains it. Scenes are built from pure data, then rendered to the DOM.

import { analyseNumber, superpowers, countingTime, sayableInteger } from "./number-facts.js";
import { formatNumberForDisplay } from "./format-display.js";
import { sounds } from "./sound.js";
import { burst } from "./confetti.js";

const THEMES = ["🍎", "🦖", "⭐", "🚗", "🍪", "🐠", "🎈", "🦕"];
const SECOND_THEMES = ["🍏", "🦕", "🌙", "🚙", "🧁", "🐙", "🪁", "🐊"];
const MAX_SUPERPOWER_SCENES = 3;

const FRACTION_NAMES = [
  { test: (f) => f === "5", name: "a half", parts: 2, filled: 1 },
  { test: (f) => f === "25", name: "a quarter", parts: 4, filled: 1 },
  { test: (f) => f === "75", name: "three quarters", parts: 4, filled: 3 },
  { test: (f) => /^3{8,}\d?$/.test(f), name: "a third", parts: 3, filled: 1 },
  { test: (f) => /^6{7,}\d?$/.test(f), name: "two thirds", parts: 3, filled: 2 },
  { test: (f) => f === "2", name: "a fifth", parts: 5, filled: 1 },
  { test: (f) => f === "125", name: "an eighth", parts: 8, filled: 1 },
  { test: (f) => f === "1", name: "a tenth", parts: 10, filled: 1 },
];

const LADDER = [
  { exp: 1, label: "10", note: "fingers on your hands", name: "ten" },
  { exp: 2, label: "100", note: "one hundred", name: "one hundred" },
  { exp: 3, label: "1,000", note: "one thousand", name: "one thousand" },
  { exp: 6, label: "1,000,000", note: "one million", name: "one million" },
  { exp: 9, label: "1,000,000,000", note: "one billion (8 billion people live on Earth)", name: "one billion" },
  { exp: 12, label: "1,000,000,000,000", note: "one trillion", name: "one trillion" },
  { exp: 80, label: "1 and 80 zeros", note: "about how many atoms are in the whole universe", name: "all the atoms in the universe" },
  { exp: 100, label: "1 and 100 zeros", note: "a googol", name: "a googol" },
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function stagger(node, index, step = 40) {
  node.style.animationDelay = `${Math.min(index * step, 2400)}ms`;
  return node;
}

function themeFor(seed) {
  const i = Math.abs(Number(seed) || 0) % THEMES.length;
  return [THEMES[i], SECOND_THEMES[i]];
}

function itemGroup(count, emoji, { className = "", offset = 0, crossFrom = Infinity } = {}) {
  const group = el("div", `show-items ${className}`.trim());
  for (let i = 0; i < count; i += 1) {
    const item = stagger(el("span", "show-item", emoji), i + offset, 70);
    if (i >= crossFrom) {
      item.classList.add("is-crossed");
    }
    group.appendChild(item);
  }
  return group;
}

function dotGrid(rows, cols, { className = "", colourEvery = 0 } = {}) {
  const grid = el("div", `show-dots ${className}`.trim());
  grid.style.setProperty("--cols", cols);
  let index = 0;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const dot = stagger(el("span", "show-dot"), index, 18);
      if (colourEvery && r % 2 === 1) {
        dot.classList.add("is-alt");
      }
      grid.appendChild(dot);
      index += 1;
    }
  }
  return grid;
}

function chip(text, index, className = "") {
  return stagger(el("span", `show-chip ${className}`.trim(), text), index, 120);
}

function parseSimpleExpression(tokens) {
  if (!Array.isArray(tokens) || tokens.length !== 3) {
    return null;
  }
  const [a, op, b] = tokens;
  if (!/^\d+$/.test(a) || !/^\d+$/.test(b) || !["+", "-", "*", "/"].includes(op)) {
    return null;
  }
  return { a: Number(a), op, b: Number(b) };
}

// Size class for a big on-screen number, plus break points after commas.
function bigNumberNode(text, extraClass = "") {
  const node = el("div", `show-big-number ${extraClass}`.trim(), text.replace(/,/g, ",\u200b"));
  if (text.length > 4) {
    node.classList.add("is-long");
  }
  if (text.length > 11) {
    node.classList.add("is-longer");
  }
  if (text.length > 40) {
    node.classList.add("is-huge");
  }
  return node;
}

function bigDisplay(analysis) {
  if (analysis.digits && analysis.digits.length <= 400) {
    const sign = analysis.isNegative ? "-" : "";
    return sign + formatNumberForDisplay(analysis.digits);
  }
  return formatNumberForDisplay(String(analysis.raw));
}

// ---------- scene builders ----------

function helloScene(ctx) {
  const { analysis, words } = ctx;
  const display = bigDisplay(analysis);
  let say = `This is ${words}!`;
  if (analysis.isZero) {
    say = "This is zero. Zero means nothing at all. But zero is a hero: it helps us write 10, 100, and even a googol!";
  } else if (analysis.facts.digitCount >= 12) {
    say = `This is ${words}! It has ${analysis.facts.digitCount} digits.`;
  }
  return {
    id: "hello",
    say,
    render(stage) {
      stage.appendChild(el("div", "show-kicker", "Meet the number"));
      stage.appendChild(bigNumberNode(display));
      stage.appendChild(el("div", "show-words", words));
      const count = analysis.isInteger && !analysis.isNegative ? analysis.numberValue : 0;
      if (count >= 1 && count <= 20) {
        stage.appendChild(itemGroup(count, themeFor(count)[0], { className: "is-count" }));
      }
    },
  };
}

function equationScene(ctx) {
  const expr = parseSimpleExpression(ctx.tokens);
  if (!expr || ctx.analysis.kind !== "number") {
    return null;
  }
  const { a, op, b } = expr;
  // Only sharing makes sense with a fractional answer (7 shared by 2 is 3 and a half).
  if (!ctx.analysis.isInteger && op !== "/") {
    return null;
  }
  const [first, second] = themeFor(a + b);
  const result = formatNumberForDisplay(String(ctx.analysis.raw));

  if (op === "+" && a + b <= 30 && a + b > 0) {
    return {
      id: "equation",
      say: `${a} and ${b} more makes ${a + b}.`,
      render(stage) {
        stage.appendChild(el("div", "show-kicker", "Let's add!"));
        const row = el("div", "show-equation");
        row.appendChild(itemGroup(a, first, { className: "is-left" }));
        row.appendChild(el("span", "show-op", "+"));
        row.appendChild(itemGroup(b, second, { className: "is-right", offset: a }));
        stage.appendChild(row);
        stage.appendChild(el("div", "show-caption", `${a} + ${b} = ${a + b}`));
      },
    };
  }
  if (op === "-" && a <= 30 && b <= a) {
    return {
      id: "equation",
      say: `Start with ${a}. Take away ${b}. ${a - b} ${a - b === 1 ? "is" : "are"} left.`,
      render(stage) {
        stage.appendChild(el("div", "show-kicker", "Take away!"));
        stage.appendChild(itemGroup(a, first, { crossFrom: a - b }));
        stage.appendChild(el("div", "show-caption", `${a} − ${b} = ${a - b}`));
      },
    };
  }
  if (op === "*" && a >= 1 && b >= 1 && a <= 12 && b <= 12) {
    return {
      id: "equation",
      say: `${a} ${a === 1 ? "row" : "rows"} of ${b} makes ${a * b}.`,
      render(stage) {
        stage.appendChild(el("div", "show-kicker", "Times means rows!"));
        stage.appendChild(dotGrid(a, b, { className: "is-array", colourEvery: 2 }));
        stage.appendChild(el("div", "show-caption", `${a} rows of ${b} = ${a * b}`));
      },
    };
  }
  if (op === "/" && b >= 1 && b <= 10 && a <= 60 && a >= b) {
    const each = Math.floor(a / b);
    const left = a % b;
    return {
      id: "equation",
      say: left
        ? `Share ${a} between ${b} friends. Each friend gets ${each}, and ${left} ${left === 1 ? "is" : "are"} left over. Cut the leftovers into pieces to share them too!`
        : `Share ${a} between ${b} friends. Each friend gets ${each}. Fair shares!`,
      render(stage) {
        stage.appendChild(el("div", "show-kicker", "Sharing!"));
        const plates = el("div", "show-plates");
        for (let p = 0; p < b; p += 1) {
          const plate = el("div", "show-plate");
          plate.appendChild(el("span", "show-plate-face", "🙂"));
          plate.appendChild(itemGroup(each, first, { offset: p * each }));
          plates.appendChild(plate);
        }
        stage.appendChild(plates);
        if (left) {
          const extra = el("div", "show-leftover");
          extra.appendChild(el("span", "", "Left over: "));
          extra.appendChild(itemGroup(left, first, { offset: a }));
          stage.appendChild(extra);
        }
        stage.appendChild(el("div", "show-caption", `${a} ÷ ${b} = ${result}`));
      },
    };
  }
  return null;
}

function blocksScene(ctx) {
  const pv = ctx.analysis.facts.placeValues;
  if (!pv || ctx.analysis.isZero) {
    return null;
  }
  const parts = [];
  const describe = (count, single, plural) => (count ? `${count} ${count === 1 ? single : plural}` : null);
  [
    describe(pv.thousands, "thousand", "thousands"),
    describe(pv.hundreds, "hundred", "hundreds"),
    describe(pv.tens, "ten", "tens"),
    describe(pv.ones, "one", "ones"),
  ].forEach((part) => part && parts.push(part));
  const spoken = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return {
    id: "blocks",
    say: `${ctx.analysis.digits} is built from ${spoken}.`,
    render(stage) {
      stage.appendChild(el("div", "show-kicker", "Build it with blocks"));
      const wrap = el("div", "show-blocks");
      let index = 0;
      const column = (count, cls, label) => {
        if (!count) {
          return;
        }
        const col = el("div", "show-block-col");
        const pile = el("div", `show-block-pile ${cls}`);
        for (let i = 0; i < count; i += 1) {
          pile.appendChild(stagger(el("span", `show-block ${cls}`), index, 90));
          index += 1;
        }
        col.appendChild(pile);
        col.appendChild(el("span", "show-block-label", `${count} ${label}`));
        wrap.appendChild(col);
      };
      column(pv.thousands, "is-thousand", pv.thousands === 1 ? "thousand" : "thousands");
      column(pv.hundreds, "is-hundred", pv.hundreds === 1 ? "hundred" : "hundreds");
      column(pv.tens, "is-ten", pv.tens === 1 ? "ten" : "tens");
      column(pv.ones, "is-one", pv.ones === 1 ? "one" : "ones");
      stage.appendChild(wrap);
      const expanded = [pv.thousands * 1000, pv.hundreds * 100, pv.tens * 10, pv.ones].filter(Boolean);
      if (expanded.length > 1) {
        stage.appendChild(el("div", "show-caption", `${expanded.join(" + ")} = ${ctx.analysis.digits}`));
      }
    },
  };
}

// Number bonds: every way to split a small tower into two towers.
function splitScene(ctx) {
  const { analysis } = ctx;
  const n = analysis.isInteger && !analysis.isNegative ? analysis.numberValue : 0;
  if (n < 2 || n > 10) {
    return null;
  }
  const pairs = [];
  for (let a = n - 1; a >= Math.ceil(n / 2); a -= 1) {
    pairs.push([a, n - a]);
  }
  const spokenPairs = pairs.map(([a, b]) => `${a} and ${b}`);
  const list = spokenPairs.length > 1
    ? `${spokenPairs.slice(0, -1).join(", ")}, or ${spokenPairs[spokenPairs.length - 1]}`
    : spokenPairs[0];
  return {
    id: "split",
    say: `Split the tower! ${n} can break into ${list}.`,
    render(stage) {
      stage.appendChild(el("div", "show-kicker", "Split the tower!"));
      const wrap = el("div", "show-splits");
      let index = 0;
      const tower = (count, cls) => {
        const column = el("div", `show-split-tower ${cls}`);
        for (let i = 0; i < count; i += 1) {
          column.appendChild(stagger(el("span", "show-block is-one"), index, 60));
          index += 1;
        }
        return column;
      };
      pairs.forEach(([a, b]) => {
        const pair = el("div", "show-split");
        const towers = el("div", "show-split-towers");
        towers.appendChild(tower(a, "is-left"));
        towers.appendChild(tower(b, "is-right"));
        pair.appendChild(towers);
        pair.appendChild(el("span", "show-split-label", `${a} + ${b}`));
        wrap.appendChild(pair);
      });
      stage.appendChild(wrap);
    },
  };
}

function superpowerVisual(power, analysis, stage) {
  const n = Math.abs(analysis.numberValue);
  const f = analysis.facts;
  switch (power.id) {
    case "prime":
      if (n <= 48) {
        stage.appendChild(dotGrid(1, n, { className: "is-line" }));
      } else {
        stage.appendChild(el("div", "show-emoji-hero", "💎"));
      }
      break;
    case "square":
      if (f.square <= 12) {
        stage.appendChild(dotGrid(f.square, f.square, { className: "is-square" }));
      } else {
        const root = f.squareRoot.length <= 9 ? formatNumberForDisplay(f.squareRoot) : null;
        stage.appendChild(el("div", "show-emoji-hero", "🟪"));
        stage.appendChild(el("div", "show-caption", root ? `${root} × ${root}` : `${sayableInteger(f.squareRoot)} × itself`));
      }
      break;
    case "triangle":
      if (f.triangle <= 14) {
        const tri = el("div", "show-triangle");
        let index = 0;
        for (let row = 1; row <= f.triangle; row += 1) {
          const line = el("div", "show-triangle-row");
          for (let i = 0; i < row; i += 1) {
            line.appendChild(stagger(el("span", "show-dot"), index, 30));
            index += 1;
          }
          tri.appendChild(line);
        }
        stage.appendChild(tri);
      } else {
        stage.appendChild(el("div", "show-emoji-hero", "🔺"));
      }
      break;
    case "rectangles": {
      const wrap = el("div", "show-rects");
      f.factorPairs.slice(0, 8).forEach(([r, c], i) => {
        const card = stagger(el("div", "show-rect-card"), i, 250);
        if (n <= 60) {
          card.appendChild(dotGrid(r, c, { className: "is-mini" }));
        }
        card.appendChild(el("span", "show-rect-label", `${r} × ${c}`));
        wrap.appendChild(card);
      });
      stage.appendChild(wrap);
      break;
    }
    case "powerOfTwo": {
      const chain = el("div", "show-chain");
      const steps = Math.min(f.powerOfTwo, 16);
      const start = f.powerOfTwo - steps;
      for (let i = start; i <= f.powerOfTwo; i += 1) {
        chain.appendChild(chip((2n ** BigInt(i)).toLocaleString("en-GB"), i - start, i === f.powerOfTwo ? "is-goal" : ""));
      }
      stage.appendChild(chain);
      break;
    }
    case "fibonacci": {
      const chain = el("div", "show-chain");
      f.fibonacci.slice(-12).forEach((value, i, arr) => {
        chain.appendChild(chip(BigInt(value).toLocaleString("en-GB"), i, i === arr.length - 1 ? "is-goal" : ""));
      });
      stage.appendChild(chain);
      break;
    }
    case "palindrome": {
      const digits = analysis.digits;
      const mirror = el("div", "show-mirror");
      [...digits].slice(0, 30).forEach((d, i) => mirror.appendChild(chip(d, i)));
      stage.appendChild(mirror);
      break;
    }
    case "powerOfTen": {
      const zeros = el("div", "show-mirror is-zeros");
      zeros.appendChild(chip("1", 0, "is-goal"));
      for (let i = 0; i < Math.min(f.powerOfTen, 100); i += 1) {
        zeros.appendChild(stagger(el("span", "show-chip is-zero", "0"), i + 1, 35));
      }
      stage.appendChild(zeros);
      break;
    }
    case "cube":
      stage.appendChild(el("div", "show-emoji-hero", "🧊"));
      if (f.cubeRoot.length <= 9) {
        const root = formatNumberForDisplay(f.cubeRoot);
        stage.appendChild(el("div", "show-caption", `${root} × ${root} × ${root}`));
      }
      break;
    case "even":
    case "odd":
      if (n <= 60) {
        const pairs = el("div", "show-pairs");
        const full = Math.floor(n / 2);
        for (let i = 0; i < full; i += 1) {
          const pair = stagger(el("span", "show-pair"), i, 80);
          pair.append(el("span", "show-dot"), el("span", "show-dot"));
          pairs.appendChild(pair);
        }
        if (n % 2) {
          const lonely = stagger(el("span", "show-pair is-lonely"), full, 80);
          lonely.append(el("span", "show-dot is-alt"));
          pairs.appendChild(lonely);
        }
        stage.appendChild(pairs);
      } else {
        const digits = analysis.digits;
        const show = el("div", "show-mirror");
        show.appendChild(chip(digits.length > 12 ? `…${digits.slice(-6, -1)}` : digits.slice(0, -1), 0, "is-dim"));
        show.appendChild(chip(digits.slice(-1), 1, "is-goal"));
        stage.appendChild(show);
        stage.appendChild(el("div", "show-caption", `It ends in ${digits.slice(-1)}`));
      }
      break;
    default:
      stage.appendChild(el("div", "show-emoji-hero", power.emoji));
  }
}

function superpowerScenes(ctx) {
  const powers = superpowers(ctx.analysis, ctx.name);
  ctx.powers = powers;
  return powers.slice(0, MAX_SUPERPOWER_SCENES).map((power, i) => ({
    id: `power-${power.id}`,
    say: i === 0 ? `Number superpower! ${power.say}` : power.say,
    sound: "sparkle",
    render(stage) {
      stage.appendChild(el("div", "show-kicker", "Superpower"));
      stage.appendChild(el("div", "show-power-title", `${power.emoji} ${power.title}`));
      superpowerVisual(power, ctx.analysis, stage);
    },
  }));
}

function fractionInfo(raw) {
  const cleaned = String(raw).replace(/,/g, "");
  const match = /^(-?)(\d+)\.(\d+)$/.exec(cleaned);
  if (!match) {
    return null;
  }
  const whole = Number(match[2]);
  const frac = match[3];
  const known = FRACTION_NAMES.find((entry) => entry.test(frac));
  return { negative: match[1] === "-", whole, frac, known };
}

function numberLineScene(ctx) {
  const { analysis } = ctx;
  if (analysis.kind !== "number") {
    return null;
  }

  if (!analysis.isInteger) {
    const info = fractionInfo(analysis.raw);
    if (!info || info.negative || info.whole > 1000) {
      return null;
    }
    const lo = info.whole;
    const hi = info.whole + 1;
    const name = info.known ? info.known.name : null;
    const position = Math.min(Math.max(Number(`0.${info.frac}`), 0.02), 0.98);
    let say = `${ctx.name} lives between ${lo} and ${hi}.`;
    if (name) {
      say = lo === 0 ? `That's ${name}! It lives between 0 and 1.` : `That's ${lo} and ${name}.`;
    }
    return {
      id: "line",
      say,
      render(stage) {
        stage.appendChild(el("div", "show-kicker", name ? `That's ${name}!` : "Between the numbers"));
        if (info.known) {
          const pizza = el("div", "show-pizza");
          const { parts, filled } = info.known;
          pizza.style.setProperty("--filled", `${(filled / parts) * 360}deg`);
          pizza.style.setProperty("--parts", parts);
          for (let i = 0; i < parts; i += 1) {
            const cut = el("span", "show-pizza-cut");
            cut.style.transform = `rotate(${(i * 360) / parts}deg)`;
            pizza.appendChild(cut);
          }
          stage.appendChild(pizza);
        }
        const line = el("div", "show-line is-fraction");
        line.appendChild(el("span", "show-line-tick is-start", String(lo)));
        line.appendChild(el("span", "show-line-tick is-end", String(hi)));
        const marker = el("span", "show-line-marker", "🚀");
        marker.style.left = `${position * 100}%`;
        line.appendChild(marker);
        stage.appendChild(line);
      },
    };
  }

  if (analysis.log10 > 15) {
    return null;
  }
  const n = analysis.integer;
  if (analysis.isNegative) {
    const depth = Number(-n);
    return {
      id: "line",
      say: `${ctx.name} is below zero. It is ${depth} ${depth === 1 ? "step" : "steps"} under zero, like a submarine under the sea.`,
      render(stage) {
        stage.appendChild(el("div", "show-kicker", "Below zero!"));
        const sea = el("div", "show-sea");
        sea.appendChild(el("span", "show-sea-surface", "0 ☀️"));
        const sub = el("span", "show-sea-sub", "🐟");
        sub.style.setProperty("--depth", Math.min(depth / 20, 1));
        sea.appendChild(sub);
        sea.appendChild(el("span", "show-sea-label", bigDisplay(analysis)));
        stage.appendChild(sea);
      },
    };
  }
  const before = n - 1n;
  const after = n + 1n;
  return {
    id: "line",
    say: n === 0n ? "Zero sits right in the middle of the number line. Bigger numbers go one way, and negative numbers go the other." : `${ctx.name} comes after ${before.toString()} and just before ${after.toString()}.`,
    render(stage) {
      stage.appendChild(el("div", "show-kicker", "On the number line"));
      const reach = analysis.facts.digitCount > 3 ? 1n : 2n;
      const line = el("div", `show-line${analysis.facts.digitCount > 5 ? " is-long" : ""}`);
      for (let offset = -reach; offset <= reach; offset += 1n) {
        const value = n + offset;
        const tick = el("span", `show-line-num${offset === 0n ? " is-here" : ""}`, formatNumberForDisplay(value.toString()));
        line.appendChild(stagger(tick, Number(offset + reach), 120));
      }
      stage.appendChild(el("div", "show-line-rocket", "🚀"));
      stage.appendChild(line);
    },
  };
}

function bigNumberScene(ctx) {
  const { analysis } = ctx;
  if (analysis.kind !== "number" || analysis.isNegative || !(analysis.log10 >= 3)) {
    return null;
  }
  const time = countingTime(analysis.log10);
  // Use exact digits where we have them: logarithms blur 999,999,999,989 into a trillion.
  const powerOfTenFloor = analysis.digits ? analysis.digits.length - 1 : Math.floor(analysis.log10 + 1e-9);
  const isExactPower = analysis.digits ? analysis.facts.powerOfTen !== null : Math.abs(analysis.log10 - Math.round(analysis.log10)) < 1e-9;
  let reachedIndex = -1;
  LADDER.forEach((rung, i) => {
    if (powerOfTenFloor >= rung.exp) {
      reachedIndex = i;
    }
  });
  const reached = LADDER[reachedIndex];
  let say = `How big is ${ctx.name}? If you counted one number every second, and never stopped, it would take ${time.text} to get there.`;
  if (analysis.log10 > 100 + 1e-9) {
    say += " It is even bigger than a googol, and a googol is more than all the atoms in the universe!";
  } else if (analysis.log10 >= 100 - 1e-9) {
    say += " A googol is more than all the atoms in the whole universe!";
  } else if (analysis.digits === "8000000000") {
    say += " That's about how many people live on planet Earth!";
  } else if (reached && isExactPower && powerOfTenFloor === reached.exp) {
    say += ` It sits right on the ${reached.exp === 1 ? "ten" : reached.name} step.`;
  } else if (reached) {
    say += ` That's even bigger than ${reached.name}.`;
  }
  return {
    id: "big",
    say,
    sound: "whoosh",
    render(stage) {
      stage.appendChild(el("div", "show-kicker", "How big is it?"));
      const ladder = el("div", "show-ladder");
      [...LADDER].reverse().forEach((rung, i) => {
        const index = LADDER.length - 1 - i;
        const row = el("div", `show-rung${index <= reachedIndex ? " is-passed" : ""}${index === reachedIndex ? " is-here" : ""}`);
        row.appendChild(el("span", "show-rung-label", rung.label));
        row.appendChild(el("span", "show-rung-note", rung.note));
        if (index === reachedIndex) {
          row.appendChild(el("span", "show-rung-rocket", "🚀"));
        }
        ladder.appendChild(stagger(row, LADDER.length - i, 120));
      });
      stage.appendChild(ladder);
      stage.appendChild(el("div", "show-caption", `Counting to it: ${time.text} ⏱️`));
    },
  };
}

function specialScenes(ctx) {
  const { analysis } = ctx;
  if (analysis.kind === "infinity" || analysis.kind === "negative_infinity") {
    const negative = analysis.kind === "negative_infinity";
    return [
      {
        id: "infinity",
        sound: "whoosh",
        say: negative
          ? "Negative infinity! It goes down, and down, and down, forever. There is no bottom."
          : "Infinity! Infinity is not a number you can ever reach. It goes on forever and ever. Even infinity plus one is still infinity!",
        render(stage) {
          stage.classList.add(negative ? "is-falling" : "is-flying");
          stage.appendChild(el("div", "show-kicker", negative ? "Down forever" : "Forever and ever"));
          stage.appendChild(el("div", "show-infinity", negative ? "−∞" : "∞"));
          const trail = el("div", "show-trail");
          for (let i = 0; i < 12; i += 1) {
            trail.appendChild(stagger(el("span", "show-trail-star", "✦"), i, 160));
          }
          stage.appendChild(trail);
          stage.appendChild(el("div", "show-rocket-forever", "🚀"));
        },
      },
    ];
  }
  if (analysis.kind === "mystery") {
    return [
      {
        id: "mystery",
        sound: "wobble",
        say: "Ooh, a mystery! Mathematicians say this one is undefined. There is no single answer, so even the calculator is puzzled.",
        render(stage) {
          stage.appendChild(el("div", "show-kicker", "A maths mystery"));
          stage.appendChild(el("div", "show-emoji-hero is-wobble", "❓"));
          stage.appendChild(el("div", "show-caption", "Nobody can say what this equals!"));
        },
      },
    ];
  }
  return [];
}

function finaleScene(ctx) {
  const extra = (ctx.powers || []).slice(MAX_SUPERPOWER_SCENES);
  let say = `What a number! Can you make another one?`;
  if (extra.length) {
    say = `And there's more! ${extra.map((p) => p.title).join(", ")}. What a number!`;
  }
  return {
    id: "finale",
    say,
    sound: "fanfare",
    finale: true,
    render(stage) {
      stage.appendChild(el("div", "show-kicker", "Amazing!"));
      const finalText = ctx.analysis.kind === "number" ? bigDisplay(ctx.analysis) : ctx.analysis.kind === "mystery" ? "?" : "∞";
      stage.appendChild(bigNumberNode(finalText, "is-finale"));
      const badges = el("div", "show-badges");
      (ctx.powers || []).forEach((p, i) => badges.appendChild(chip(`${p.emoji} ${p.title}`, i, "is-badge")));
      stage.appendChild(badges);
    },
  };
}

// How to say the number aloud. Long repeating decimals are rounded, and
// single big-number names get an article ("a googol").
function spokenWords(result, analysis, numberToWords) {
  let source = String(result).replace(/,/g, "");
  let prefix = "";
  const fraction = /^-?\d+\.(\d+)$/.exec(source);
  if (fraction && fraction[1].length > 6) {
    source = Number(source).toFixed(3).replace(/0+$/, "");
    prefix = "about ";
  }
  let words;
  try {
    words = numberToWords(source) || source;
  } catch {
    words = source;
  }
  if (analysis.isInteger && /^[a-z]+$/.test(words) && /(illion|googol|plex)$/.test(words)) {
    words = `a ${words}`;
  }
  return prefix + words;
}

export function buildScenes({ result, tokens, numberToWords }) {
  const analysis = analyseNumber(result);
  const words = spokenWords(result, analysis, numberToWords);
  // In later sentences, long names become "this number" so the voice stays short.
  const name = words.length <= 45 ? words : "this number";
  const ctx = { analysis, tokens, words, name, powers: [] };
  if (analysis.kind !== "number") {
    return [...specialScenes(ctx), finaleScene(ctx)];
  }
  return [
    helloScene(ctx),
    equationScene(ctx),
    blocksScene(ctx),
    splitScene(ctx),
    ...superpowerScenes(ctx),
    numberLineScene(ctx),
    bigNumberScene(ctx),
    finaleScene(ctx),
  ].filter(Boolean);
}

// ---------- overlay controller ----------

export function createNumberShow({ speak, stopSpeaking, numberToWords }) {
  let root = null;
  let stage = null;
  let dots = null;
  let prevButton = null;
  let nextButton = null;
  let scenes = [];
  let index = 0;
  let lastFocus = null;
  let touchStartX = null;

  function build() {
    root = el("div", "show");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Number Show");
    root.hidden = true;

    root.appendChild(el("div", "show-space"));
    const close = el("button", "show-close", "✕");
    close.type = "button";
    close.setAttribute("aria-label", "Close the number show");
    close.addEventListener("click", () => closeShow());
    root.appendChild(close);

    const replay = el("button", "show-replay", "🔊");
    replay.type = "button";
    replay.setAttribute("aria-label", "Say it again");
    replay.addEventListener("click", () => narrate());
    root.appendChild(replay);

    stage = el("div", "show-stage");
    stage.setAttribute("aria-live", "polite");
    stage.addEventListener("click", (event) => {
      if (event.target === stage) {
        go(1);
      }
    });
    root.appendChild(stage);

    const nav = el("div", "show-nav");
    prevButton = el("button", "show-nav-btn is-prev", "◀");
    prevButton.type = "button";
    prevButton.setAttribute("aria-label", "Back");
    prevButton.addEventListener("click", () => go(-1));
    dots = el("div", "show-progress");
    nextButton = el("button", "show-nav-btn is-next", "▶");
    nextButton.type = "button";
    nextButton.setAttribute("aria-label", "Next");
    nextButton.addEventListener("click", () => go(1));
    nav.append(prevButton, dots, nextButton);
    root.appendChild(nav);

    root.addEventListener("pointerdown", (event) => {
      touchStartX = event.clientX;
    });
    root.addEventListener("pointerup", (event) => {
      if (touchStartX === null) {
        return;
      }
      const dx = event.clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) > 60) {
        go(dx < 0 ? 1 : -1);
      }
    });

    document.body.appendChild(root);
  }

  function narrate() {
    const scene = scenes[index];
    if (scene?.say) {
      speak(scene.say);
    }
  }

  function render() {
    const scene = scenes[index];
    stage.innerHTML = "";
    stage.className = `show-stage scene-${scene.id}`;
    // Restart entry animation on every scene change.
    void stage.offsetWidth;
    stage.classList.add("is-entering");
    scene.render(stage);

    dots.innerHTML = "";
    scenes.forEach((_, i) => {
      const dot = el("span", `show-progress-dot${i === index ? " is-active" : ""}${i < index ? " is-done" : ""}`);
      dots.appendChild(dot);
    });
    prevButton.disabled = index === 0;
    const last = index === scenes.length - 1;
    nextButton.textContent = last ? "✓" : "▶";
    nextButton.setAttribute("aria-label", last ? "Finish" : "Next");
    nextButton.classList.toggle("is-finish", last);

    const sound = scene.sound;
    if (sound && sounds[sound]) {
      sounds[sound]();
    } else {
      sounds.page();
    }
    if (scene.finale) {
      burst({ amount: 120, spread: 1.6, emoji: "⭐", power: 1.2 });
    }
    narrate();
  }

  function go(step) {
    const target = index + step;
    if (target >= scenes.length) {
      closeShow();
      return;
    }
    if (target < 0) {
      return;
    }
    index = target;
    render();
  }

  function onKey(event) {
    if (!isOpen()) {
      return;
    }
    if (event.key === "Escape") {
      closeShow();
    } else if (event.key === "ArrowRight" || event.key === " " || event.key === "Enter") {
      go(1);
    } else if (event.key === "ArrowLeft") {
      go(-1);
    } else {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function openShow({ result, tokens }) {
    if (!root) {
      build();
      // Capture phase, so the calculator's own key handler never sees these.
      document.addEventListener("keydown", onKey, true);
    }
    scenes = buildScenes({ result, tokens, numberToWords });
    if (!scenes.length) {
      return;
    }
    index = 0;
    lastFocus = document.activeElement;
    root.hidden = false;
    document.body.classList.add("show-open");
    render();
    nextButton.focus({ preventScroll: true });
  }

  function closeShow() {
    if (!root || root.hidden) {
      return;
    }
    root.hidden = true;
    document.body.classList.remove("show-open");
    stopSpeaking?.();
    if (lastFocus && typeof lastFocus.focus === "function") {
      lastFocus.focus({ preventScroll: true });
    }
  }

  function isOpen() {
    return Boolean(root && !root.hidden);
  }

  return { open: openShow, close: closeShow, isOpen };
}
