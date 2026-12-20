// The burn: a jagged fire front sweeps up the screen. Above it you still see
// the original page; below it, the rebuilt screen. The canvas only draws the
// glow, the scorch band and the embers; the reveal itself is a CSS mask on the
// overlay driven by the same progress value (--burn).

const DURATION = 1250;

function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Jagged edge offset at x for time t (pixels). */
function edge(x, t, w) {
  const k = x / w;
  return (
    Math.sin(k * 13 + t * 9) * 9 +
    Math.sin(k * 31 - t * 14) * 5 +
    Math.sin(k * 67 + t * 23) * 2.5 +
    Math.sin(k * 5 + 1.3) * 12
  );
}

/**
 * Play the burn over `container`. `onProgress(p)` is called every frame with
 * 0..1 so the caller can move the reveal mask. Resolves when the front has
 * passed the top; embers keep drifting for a moment afterwards.
 */
export function playBurn(container, onProgress) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) {
    onProgress(1);
    return Promise.resolve();
  }
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  const canvas = document.createElement("canvas");
  canvas.className = "fire-canvas";
  const w = innerWidth;
  const h = innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  container.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  const embers = [];
  const step = 10;
  const start = performance.now();
  let done = false;
  let resolveDone;
  const finished = new Promise((r) => (resolveDone = r));

  const frame = (now) => {
    const elapsed = now - start;
    const t = elapsed / 1000;
    const raw = Math.min(1, elapsed / DURATION);
    const p = easeInOut(raw);
    // Front starts just below the screen and ends just above it.
    const front = h + 40 - p * (h + 120);
    onProgress(p);
    ctx.clearRect(0, 0, w, h);

    if (raw < 1) {
      // Scorch band above the fire line: the page browning before it burns.
      const scorch = ctx.createLinearGradient(0, front - 120, 0, front);
      scorch.addColorStop(0, "rgba(40,18,6,0)");
      scorch.addColorStop(0.7, "rgba(60,24,6,0.35)");
      scorch.addColorStop(1, "rgba(20,8,2,0.85)");
      ctx.fillStyle = scorch;
      ctx.beginPath();
      ctx.moveTo(0, front - 120);
      ctx.lineTo(w, front - 120);
      for (let x = w; x >= 0; x -= step) ctx.lineTo(x, front + edge(x, t, w));
      ctx.closePath();
      ctx.fill();

      // Glow just above the edge.
      const glow = ctx.createLinearGradient(0, front - 70, 0, front + 10);
      glow.addColorStop(0, "rgba(255,90,20,0)");
      glow.addColorStop(0.75, "rgba(255,120,30,0.45)");
      glow.addColorStop(1, "rgba(255,200,90,0.9)");
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(0, front - 70);
      ctx.lineTo(w, front - 70);
      for (let x = w; x >= 0; x -= step) ctx.lineTo(x, front + edge(x, t, w));
      ctx.closePath();
      ctx.fill();

      // The burning line itself: three strokes from wide/orange to thin/white.
      const line = () => {
        ctx.beginPath();
        for (let x = 0; x <= w + step; x += step) {
          const y = front + edge(x, t, w);
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
      };
      ctx.lineJoin = "round";
      for (const [width, color] of [
        [18, "rgba(255,70,10,0.35)"],
        [7, "rgba(255,160,40,0.75)"],
        [2.2, "rgba(255,245,210,0.95)"],
      ]) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        line();
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";

      // Spawn embers along the front.
      for (let i = 0; i < 7; i++) {
        const x = Math.random() * w;
        embers.push({
          x,
          y: front + edge(x, t, w),
          vx: (Math.random() - 0.5) * 0.8,
          vy: -(1.2 + Math.random() * 2.6),
          life: 1,
          decay: 0.008 + Math.random() * 0.018,
          r: 0.8 + Math.random() * 2.2,
        });
      }
    } else if (!done) {
      done = true;
      resolveDone();
    }

    // Embers rise, wobble and fade from white-yellow to deep red.
    ctx.globalCompositeOperation = "lighter";
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i];
      e.x += e.vx + Math.sin((e.y + t * 60) / 30) * 0.4;
      e.y += e.vy;
      e.vy *= 0.995;
      e.life -= e.decay;
      if (e.life <= 0 || e.y < -10) {
        embers.splice(i, 1);
        continue;
      }
      const g = Math.round(120 + 120 * e.life);
      const b = Math.round(40 * e.life * e.life);
      ctx.fillStyle = `rgba(255,${g},${b},${Math.min(1, e.life * 1.4)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * (0.6 + e.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";

    if (raw < 1 || embers.length) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
  // Never leave the canvas behind, even if frames are throttled.
  setTimeout(() => {
    if (!done) {
      done = true;
      onProgress(1);
      resolveDone();
    }
  }, DURATION + 600);
  setTimeout(() => canvas.remove(), DURATION + 4000);
  return finished;
}
