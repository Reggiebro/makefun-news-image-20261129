import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

type RGB = [number, number, number];
const W = 1024;
const H = 1024;

function clamp(v: number, lo = 0, hi = 255): number {
  return v < lo ? lo : v > hi ? hi : v | 0;
}

function setPixel(buf: Uint8Array, x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}

function fillRect(buf: Uint8Array, x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) setPixel(buf, xx, yy, c);
  }
}

function fillGradient(buf: Uint8Array): void {
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1);
    const c: RGB = [clamp(14 + t * 20), clamp(20 + t * 28), clamp(40 + t * 70)];
    for (let x = 0; x < W; x++) setPixel(buf, x, y, c);
  }
}

const FONT: Record<string, string[]> = {
  'A': ['01110','10001','10001','11111','10001','10001','10001'],
  'B': ['11110','10001','11110','10001','10001','10001','11110'],
  'C': ['01111','10000','10000','10000','10000','10000','01111'],
  'D': ['11110','10001','10001','10001','10001','10001','11110'],
  'E': ['11111','10000','11110','10000','10000','10000','11111'],
  'F': ['11111','10000','11110','10000','10000','10000','10000'],
  'G': ['01111','10000','10000','10111','10001','10001','01111'],
  'H': ['10001','10001','11111','10001','10001','10001','10001'],
  'I': ['11111','00100','00100','00100','00100','00100','11111'],
  'J': ['00111','00010','00010','00010','10010','10010','01100'],
  'K': ['10001','10010','11100','10010','10001','10001','10001'],
  'L': ['10000','10000','10000','10000','10000','10000','11111'],
  'M': ['10001','11011','10101','10101','10001','10001','10001'],
  'N': ['10001','11001','10101','10011','10001','10001','10001'],
  'O': ['01110','10001','10001','10001','10001','10001','01110'],
  'P': ['11110','10001','10001','11110','10000','10000','10000'],
  'Q': ['01110','10001','10001','10001','10101','10010','01101'],
  'R': ['11110','10001','10001','11110','10010','10001','10001'],
  'S': ['01111','10000','10000','01110','00001','00001','11110'],
  'T': ['11111','00100','00100','00100','00100','00100','00100'],
  'U': ['10001','10001','10001','10001','10001','10001','01110'],
  'V': ['10001','10001','10001','10001','10001','01010','00100'],
  'W': ['10001','10001','10001','10101','10101','10101','01010'],
  'X': ['10001','10001','01010','00100','01010','10001','10001'],
  'Y': ['10001','10001','01010','00100','00100','00100','00100'],
  'Z': ['11111','00001','00010','00100','01000','10000','11111'],
  '0': ['01110','10001','10011','10101','11001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00010','00100','01000','11111'],
  '3': ['11110','00001','00001','01110','00001','00001','11110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','11110','00001','00001','10001','01110'],
  '6': ['01110','10000','11110','10001','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '9': ['01110','10001','10001','01111','00001','00001','01110'],
  '-': ['00000','00000','00000','11111','00000','00000','00000'],
  ':': ['00000','00100','00100','00000','00100','00100','00000'],
  '&': ['01100','10010','10100','01000','10101','10010','01101'],
  ',': ['00000','00000','00000','00000','00100','00100','01000'],
  '.': ['00000','00000','00000','00000','00000','00110','00110'],
  '/': ['00001','00010','00010','00100','01000','01000','10000'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000'],
};

function drawText(buf: Uint8Array, x: number, y: number, text: string, c: RGB, scale = 3): void {
  let cx = x;
  for (const ch of text.toUpperCase()) {
    const glyph = FONT[ch] ?? FONT[' '];
    for (let gy = 0; gy < glyph.length; gy++) {
      const row = glyph[gy];
      for (let gx = 0; gx < row.length; gx++) {
        if (row[gx] === '1') fillRect(buf, cx + gx * scale, y + gy * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}

function panel(buf: Uint8Array, y: number, title: string, lines: string[], accent: RGB): void {
  fillRect(buf, 60, y, 904, 160, [28, 38, 62]);
  fillRect(buf, 60, y, 904, 46, accent);
  drawText(buf, 80, y + 11, title, [255, 245, 220], 3);
  for (let i = 0; i < lines.length; i++) drawText(buf, 80, y + 66 + i * 34, lines[i], [230, 236, 245], 3);
}

function makeImage(): Uint8Array {
  const buf = new Uint8Array(W * H * 3);
  fillGradient(buf);
  fillRect(buf, 0, 0, W, 120, [180, 36, 36]);
  drawText(buf, 48, 30, 'WORLD NEWS 29 NOV 2026', [255, 255, 255], 4);
  drawText(buf, 48, 88, 'GLOBAL SNAPSHOT', [255, 220, 220], 2);

  panel(buf, 160, 'CONFLICT & DIPLOMACY', ['CEASEFIRE TALKS CONTINUE', 'BORDERS REMAIN TENSE'], [72, 52, 110]);
  panel(buf, 340, 'CLIMATE & DISASTERS', ['STORMS AND FLOODS HIT', 'AID TEAMS MOBILIZE'], [36, 92, 88]);
  panel(buf, 520, 'ECONOMY', ['MARKETS WATCH INFLATION', 'ENERGY PRICES IN FOCUS'], [96, 74, 34]);
  panel(buf, 700, 'TECH & AI', ['AI RULES UNDER DEBATE', 'NEW TOOLS SHIP FAST'], [34, 72, 120]);
  drawText(buf, 60, 920, 'DATE: 29 NOV 2026', [200, 210, 225], 2);
  drawText(buf, 60, 950, 'PROGRAMMATIC PNG - NO NETWORK', [170, 185, 205], 2);
  return buf;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const len = data.length;
  const out = new Uint8Array(8 + len + 4);
  const view = new DataView(out.buffer);
  view.setUint32(0, len);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < 8 + len; i++) {
    crc ^= out[i];
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  view.setUint32(8 + len, (crc ^ 0xffffffff) >>> 0);
  return out;
}

function encodePng(rgb: Uint8Array, width: number, height: number): Uint8Array {
  const raw = new Uint8Array(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0;
    raw.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (1 + width * 3) + 1);
  }
  const ihdr = new Uint8Array(13);
  const iv = new DataView(ihdr.buffer);
  iv.setUint32(0, width); iv.setUint32(4, height);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  const sig = Uint8Array.from([137,80,78,71,13,10,26,10]);
  const chunks = [pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', new Uint8Array())];
  const total = sig.length + chunks.reduce((n, c) => n + c.length, 0);
  const png = new Uint8Array(total);
  let off = 0;
  png.set(sig, off); off += sig.length;
  for (const c of chunks) { png.set(c, off); off += c.length; }
  return png;
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePng(makeImage(), W, H);
const outPath = join(outDir, 'entry.png');
writeFileSync(outPath, png);
console.log(`wrote ${outPath} ${png.length} bytes`);

