// Draws the flame icon procedurally and writes PNGs (no image libraries).
//   node scripts/make-icons.mjs
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDirs = [path.join(root, "src", "extension", "icons"), path.join(root, "site", "assets")];

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Teardrop flame polygon in unit space (0..1), tip up. */
function teardrop(cx, cy, w, h, m, sway) {
  const pts = [];
  for (let i = 0; i <= 180; i++) {
    const t = (i / 180) * Math.PI * 2;
    const x = Math.sin(t) * Math.pow(Math.sin(t / 2), m);
    const y = Math.cos(t);
    const lean = sway * (1 - (y + 1) / 2) ** 2; // tip leans a little
    pts.push([cx + x * w + lean, cy - y * h]);
  }
  return pts;
}
function inside(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function flameColor(y) {
  // bottom red -> orange -> gold at the tip
  const stops = [
    [0.0, [255, 214, 107]],
    [0.45, [255, 122, 47]],
    [1.0, [255, 61, 31]],
  ];
  for (let i = 1; i < stops.length; i++) {
    if (y <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (y - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  }
  return stops.at(-1)[1];
}

function draw(size) {
  const S = 4; // supersampling
  const outer = teardrop(0.5, 0.56, 0.27, 0.36, 1.7, 0.06);
  const inner = teardrop(0.5, 0.68, 0.13, 0.19, 1.5, 0.03);
  const buf = Buffer.alloc(size * size * 4);
  const r = 0.22; // corner radius
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let acc = [0, 0, 0, 0];
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const x = (px + (sx + 0.5) / S) / size;
          const y = (py + (sy + 0.5) / S) / size;
          // rounded-square background
          const dx = Math.max(Math.abs(x - 0.5) - (0.5 - r), 0);
          const dy = Math.max(Math.abs(y - 0.5) - (0.5 - r), 0);
          if (dx * dx + dy * dy > r * r) continue;
          const glow = Math.max(0, 1 - Math.hypot(x - 0.5, y - 0.72) / 0.6);
          let c = [20 + 60 * glow * glow, 14 + 18 * glow * glow, 11 + 6 * glow * glow];
          if (inside(outer, x, y)) {
            const ty = (y - 0.2) / 0.72;
            c = flameColor(Math.min(1, Math.max(0, ty)));
            if (inside(inner, x, y)) c = mix(c, [255, 243, 201], 0.85);
          }
          acc = [acc[0] + c[0], acc[1] + c[1], acc[2] + c[2], acc[3] + 255];
        }
      }
      const n = S * S;
      const a = acc[3] / n;
      const i = (py * size + px) * 4;
      if (a > 0) {
        const cover = acc[3] / 255;
        buf[i] = Math.round(acc[0] / cover);
        buf[i + 1] = Math.round(acc[1] / cover);
        buf[i + 2] = Math.round(acc[2] / cover);
      }
      buf[i + 3] = Math.round(a);
    }
  }
  return png(size, buf);
}

for (const dir of outDirs) mkdirSync(dir, { recursive: true });
for (const size of [16, 32, 48, 128]) writeFileSync(path.join(outDirs[0], `icon${size}.png`), draw(size));
writeFileSync(path.join(outDirs[1], "icon.png"), draw(256));
writeFileSync(path.join(outDirs[1], "favicon.png"), draw(64));
console.log("Icons written.");
