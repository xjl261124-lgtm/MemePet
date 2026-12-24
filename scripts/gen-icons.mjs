// Generates MemePet app icons (Tactile Toy style) as PNG + ICO with zero dependencies.
// Usage: node scripts/gen-icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const iconsDir = path.resolve(__dirname, '../src/src-tauri/icons');
fs.mkdirSync(iconsDir, { recursive: true });

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePng(size, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- shapes (normalized coords, y down) ----------
const INK = [30, 30, 36];
const YELLOW = [255, 212, 59];
const PINK = [255, 138, 138];
const WHITE = [255, 255, 255];

function sdRoundRect(x, y, cx, cy, hw, hh, r) {
  const dx = Math.abs(x - cx) - hw + r;
  const dy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function over(dst, src, a) {
  const sa = a * (src[3] ?? 1);
  const da = dst[3];
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  for (let i = 0; i < 3; i++) dst[i] = (src[i] * sa + dst[i] * da * (1 - sa)) / outA;
  dst[3] = outA;
}

function shade(x, y) {
  // returns [r,g,b,a] at normalized point
  const d = sdRoundRect(x, y, 0.5, 0.5, 0.46, 0.46, 0.2);
  if (d > 0) return [0, 0, 0, 0];
  const out = [0, 0, 0, 0];
  over(out, [...YELLOW, 1], 1);
  if (d > -0.055) over(out, [...INK, 1], 1);

  // ears (small triangles on top)
  for (const sx of [-1, 1]) {
    const ex = 0.5 + sx * 0.24;
    const ey = 0.16;
    const inTri = y < ey && y > ey - 0.16 && Math.abs(x - ex) < (y - (ey - 0.16)) * 0.55;
    if (inTri) {
      over(out, [...INK, 1], 1);
      if (Math.abs(x - ex) < (y - (ey - 0.16)) * 0.3) over(out, [...YELLOW, 1], 1);
    }
  }

  // eyes
  for (const ex of [0.36, 0.64]) {
    const de = Math.hypot(x - ex, y - 0.45);
    if (de < 0.085) over(out, [...INK, 1], 1);
    if (Math.hypot(x - (ex + 0.03), y - 0.42) < 0.03) over(out, [...WHITE, 1], 1);
  }
  // blush
  for (const ex of [0.23, 0.77]) {
    const de = Math.hypot((x - ex) / 0.075, (y - 0.6) / 0.045);
    if (de < 1) over(out, [...PINK, 0.9], 0.9);
  }
  // smile arc
  const dm = Math.abs(Math.hypot(x - 0.5, y - 0.52) - 0.085);
  if (dm < 0.02 && y > 0.56) over(out, [...INK, 1], 1);
  return out;
}

function render(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const acc = [0, 0, 0, 0];
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const x = (px + (sx + 0.5) / ss) / size;
          const y = (py + (sy + 0.5) / ss) / size;
          const c = shade(x, y);
          const a = c[3];
          acc[0] += c[0] * a;
          acc[1] += c[1] * a;
          acc[2] += c[2] * a;
          acc[3] += a;
        }
      }
      const n = ss * ss;
      const a = acc[3] / n;
      const i = (py * size + px) * 4;
      rgba[i] = a > 0 ? Math.round(acc[0] / acc[3]) : 0;
      rgba[i + 1] = a > 0 ? Math.round(acc[1] / acc[3]) : 0;
      rgba[i + 2] = a > 0 ? Math.round(acc[2] / acc[3]) : 0;
      rgba[i + 3] = Math.round(a * 255);
    }
  }
  return rgba;
}

function makeIco(sizes) {
  const pngs = sizes.map((s) => encodePng(s, render(s)));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  const entries = [];
  let offset = 6 + 16 * sizes.length;
  sizes.forEach((s, i) => {
    const e = Buffer.alloc(16);
    e[0] = s >= 256 ? 0 : s;
    e[1] = s >= 256 ? 0 : s;
    e[2] = 0;
    e[3] = 0;
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(pngs[i].length, 8);
    e.writeUInt32LE(offset, 12);
    offset += pngs[i].length;
    entries.push(e);
  });
  return Buffer.concat([header, ...entries, ...pngs]);
}

const write = (name, buf) => {
  fs.writeFileSync(path.join(iconsDir, name), buf);
  console.log('wrote', name, buf.length);
};

write('32x32.png', encodePng(32, render(32)));
write('128x128.png', encodePng(128, render(128)));
write('128x128@2x.png', encodePng(256, render(256)));
write('icon.png', encodePng(512, render(512)));
write('icon.ico', makeIco([16, 32, 48, 64, 128, 256]));
write('Square44x44Logo.png', encodePng(44, render(44)));
write('Square150x150Logo.png', encodePng(150, render(150)));
write('Square310x310Logo.png', encodePng(310, render(310)));
write('StoreLogo.png', encodePng(50, render(50)));
