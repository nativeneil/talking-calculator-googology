// Canvas confetti and star bursts. Skipped when the device asks for reduced motion.

let canvas = null;
let ctx = null;
let particles = [];
let frame = null;

const COLOURS = ["#f97316", "#facc15", "#22c55e", "#3b82f6", "#a855f7", "#ec4899", "#ffffff"];

function prefersReducedMotion() {
  return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function ensureCanvas() {
  if (canvas) {
    return;
  }
  canvas = document.createElement("canvas");
  canvas.className = "confetti-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  ctx = canvas.getContext("2d");
  resize();
  window.addEventListener("resize", resize);
}

function resize() {
  if (!canvas) {
    return;
  }
  const ratio = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * ratio;
  canvas.height = window.innerHeight * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function tick() {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  particles = particles.filter((p) => p.life > 0);
  particles.forEach((p) => {
    p.vy += p.gravity;
    p.vx *= 0.99;
    p.x += p.vx;
    p.y += p.vy;
    p.spin += p.spinSpeed;
    p.life -= 1;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life / 30);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin);
    ctx.fillStyle = p.colour;
    if (p.emoji) {
      ctx.font = `${p.size * 2.2}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.emoji, 0, 0);
    } else if (p.round) {
      ctx.beginPath();
      ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    }
    ctx.restore();
  });
  if (particles.length) {
    frame = requestAnimationFrame(tick);
  } else {
    frame = null;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
}

// origin: {x, y} in viewport pixels; amount: particle count; emoji: optional.
export function burst({ x, y, amount = 60, spread = 1, emoji = null, power = 1 } = {}) {
  if (prefersReducedMotion() || !globalThis.document?.body || typeof globalThis.requestAnimationFrame !== "function") {
    return;
  }
  ensureCanvas();
  const ox = x ?? window.innerWidth / 2;
  const oy = y ?? window.innerHeight / 3;
  for (let i = 0; i < amount; i += 1) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * spread;
    const speed = (4 + Math.random() * 9) * power;
    particles.push({
      x: ox,
      y: oy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      gravity: 0.25,
      size: 6 + Math.random() * 8,
      colour: COLOURS[Math.floor(Math.random() * COLOURS.length)],
      spin: Math.random() * Math.PI,
      spinSpeed: (Math.random() - 0.5) * 0.4,
      life: 90 + Math.random() * 60,
      round: Math.random() < 0.3,
      emoji: emoji && Math.random() < 0.5 ? emoji : null,
    });
  }
  if (!frame) {
    frame = requestAnimationFrame(tick);
  }
}

export function burstFrom(element, options = {}) {
  if (typeof element?.getBoundingClientRect !== "function") {
    burst(options);
    return;
  }
  const rect = element.getBoundingClientRect();
  burst({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, ...options });
}
