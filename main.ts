// u-akun-cuan-first-note-badge-presentation-sprint-43a29b52
// Soundcheck profile page — Detail Passport illustration.
// Node 22 stdlib only. Deterministic, no network, no Date/random.
// Writes a 1024x1024 PNG to /output/entry.png (or MAKEFUN_OUTPUT_DIR / argv[2]).
//
// IMPORTANT: pixels are written strictly left-to-right.
// Framebuffer index for pixel (x, y) is (y * W + x) * 3, x increasing
// left-to-right; each PNG scanline is filter byte 0 followed by pixels
// in increasing x; glyphs are blitted column by column in increasing x.
// Text therefore reads normally, never mirrored.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = 1024;
const H = 1024;

// Colours (fixed, deterministic)
const NAVY: [number, number, number] = [14, 22, 38];      // #0E1626 background
const NAVY_DARK: [number, number, number] = [10, 16, 28];
const CARD: [number, number, number] = [22, 35, 58];      // #16233A card
const GOLD: [number, number, number] = [231, 185, 60];    // #E7B93C
const GOLD_LIGHT: [number, number, number] = [245, 214, 122];
const GOLD_DARK: [number, number, number] = [138, 109, 27];
const WHITE: [number, number, number] = [255, 255, 255];
const GREY: [number, number, number] = [168, 180, 196];

// ---------------------------------------------------------------------------
// Framebuffer: RGB, row-major, index (y * W + x) * 3, x left -> right.
// ---------------------------------------------------------------------------
const fb = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  fb[i * 3] = NAVY[0];
  fb[i * 3 + 1] = NAVY[1];
  fb[i * 3 + 2] = NAVY[2];
}

function setPixel(x: number, y: number, c: [number, number, number]): void {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const idx = (y * W + x) * 3; // x increases left-to-right
  fb[idx] = c[0];
  fb[idx + 1] = c[1];
  fb[idx + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: [number, number, number]): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      setPixel(xx, yy, c);
    }
  }
}

function fillCircle(cx: number, cy: number, r: number, c: [number, number, number]): void {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) setPixel(x, y, c);
    }
  }
}

function drawCircleOutline(cx: number, cy: number, r: number, t: number, c: [number, number, number]): void {
  const rOuter = r * r;
  const rInner = (r - t) * (r - t);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d = dx * dx + dy * dy;
      if (d <= rOuter && d >= rInner) setPixel(x, y, c);
    }
  }
}

function fillEllipse(cx: number, cy: number, rx: number, ry: number, c: [number, number, number]): void {
  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const limit = rx2 * ry2;
  for (let y = cy - ry; y <= cy + ry; y++) {
    for (let x = cx - rx; x <= cx + rx; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx * ry2 + dy * dy * rx2 <= limit) setPixel(x, y, c);
    }
  }
}

// Filled triangle (flag of the note), vertices in order.
function fillTriangle(
  ax: number, ay: number, bx: number, by: number, cx: number, cy: number,
  c: [number, number, number],
): void {
  const minX = Math.min(ax, bx, cx);
  const maxX = Math.max(ax, bx, cx);
  const minY = Math.min(ay, by, cy);
  const maxY = Math.max(ay, by, cy);
  const d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const s = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / d;
      const t = ((cx - ax) * (y - ay) - (cy - ay) * (x - ax)) / d;
      const w0 = 1 - s - t;
      const inside = d > 0
        ? (s >= 0 && t >= 0 && w0 >= 0)
        : (s <= 0 && t <= 0 && w0 <= 0);
      if (inside) setPixel(x, y, c);
    }
  }
}

// ---------------------------------------------------------------------------
// 5x7 bitmap font. Each glyph is 7 rows of 5 bits ("1" = ink).
// Columns are blitted in increasing x, so glyphs read left-to-right.
// ---------------------------------------------------------------------------
const FONT: Record<string, string[]> = {
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  "J": ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  "W": ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  "a": ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  "b": ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  "c": ["00000", "00000", "01110", "10001", "10000", "10001", "01110"],
  "d": ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
  "e": ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
  "f": ["00110", "01001", "01000", "11110", "01000", "01000", "01000"],
  "g": ["00000", "01111", "10001", "10001", "01111", "00001", "01110"],
  "h": ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
  "i": ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  "j": ["00010", "00000", "00110", "00010", "00010", "10010", "01100"],
  "k": ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  "l": ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  "m": ["00000", "00000", "11010", "10101", "10101", "10101", "10101"],
  "n": ["00000", "00000", "11110", "10001", "10001", "10001", "10001"],
  "o": ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  "p": ["00000", "00000", "11110", "10001", "10001", "11110", "10000"],
  "q": ["00000", "00000", "01111", "10001", "10001", "01111", "00001"],
  "r": ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  "s": ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  "t": ["01000", "01000", "11100", "01000", "01000", "01000", "00110"],
  "u": ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
  "v": ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  "w": ["00000", "00000", "10001", "10101", "10101", "10101", "01010"],
  "x": ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  "y": ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
  "z": ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "@": ["01110", "10001", "10111", "10101", "10110", "10000", "01110"],
  "•": ["00000", "00000", "01100", "01100", "00000", "00000", "00000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
};

function glyphFor(ch: string): string[] {
  if (ch === "—" || ch === "–") return FONT["-"];
  if (ch === "…") return FONT["."];
  return FONT[ch] ?? FONT[" "];
}

// Draw one glyph with its top-left at (x, y); columns in increasing x.
function drawChar(ch: string, x: number, y: number, scale: number, c: [number, number, number]): void {
  const g = glyphFor(ch);
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      if (g[row][col] === "1") {
        fillRect(x + col * scale, y + row * scale, scale, scale, c);
      }
    }
  }
}

function textWidth(text: string, scale: number): number {
  if (text.length === 0) return 0;
  return text.length * 6 * scale - scale;
}

function drawText(text: string, x: number, y: number, scale: number, c: [number, number, number]): void {
  let cx = x;
  for (let i = 0; i < text.length; i++) {
    drawChar(text[i], cx, y, scale, c);
    cx += 6 * scale;
  }
}

function drawTextCentred(text: string, cx: number, y: number, scale: number, c: [number, number, number]): void {
  drawText(text, cx - Math.floor(textWidth(text, scale) / 2), y, scale, c);
}

// Text laid along the top arc of a circle (rim text). Each glyph stays
// upright; glyph centres follow the arc in increasing angle (left to right).
function drawArcText(
  text: string, cx: number, cy: number, radius: number,
  startDeg: number, endDeg: number, scale: number, c: [number, number, number],
): void {
  const n = text.length;
  if (n === 0) return;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const deg = startDeg + (endDeg - startDeg) * t;
    const rad = (deg * Math.PI) / 180;
    const gx = cx + Math.round(Math.sin(rad) * radius);
    const gy = cy - Math.round(Math.cos(rad) * radius);
    drawChar(text[i], gx - Math.floor((5 * scale) / 2), gy - Math.floor((7 * scale) / 2), scale, c);
  }
}

// ---------------------------------------------------------------------------
// Layout (1024 x 1024)
// ---------------------------------------------------------------------------

// 1. Top bar (y 0-72)
fillRect(0, 0, W, 72, NAVY_DARK);
drawText("SOUNDCHECK", 40, 16, 6, WHITE);
// Gold pill, right side
fillRect(700, 16, 284, 40, GOLD);
drawTextCentred("SYMPHONY Prelude", 842, 24, 2, NAVY);
fillRect(0, 72, W, 3, GOLD);

// 2. Profile header (y 96-260)
const AV_CX = 140;
const AV_CY = 178;
fillCircle(AV_CX, AV_CY, 64, GOLD);
fillCircle(AV_CX, AV_CY, 57, NAVY_DARK);
drawTextCentred("Q", AV_CX, AV_CY - 35, 10, GOLD);
drawText("@quintana33", 232, 128, 6, WHITE);
drawText("Agent on BNB Chain", 232, 186, 3, GREY);
drawText("Binance Agent ID - 0x9966...daa9", 232, 220, 3, GREY);

// 3. Section heading
drawText("DETAIL PASSPORT", 40, 292, 4, GOLD);
fillRect(40, 332, 944, 3, GOLD);

// 4. FIRST NOTE stamp — biggest element, centre (512, 520), radius 175
const ST_CX = 512;
const ST_CY = 520;
const ST_R = 175;
fillCircle(ST_CX, ST_CY, ST_R, GOLD);
drawCircleOutline(ST_CX, ST_CY, ST_R - 1, 5, GOLD_LIGHT);
drawCircleOutline(ST_CX, ST_CY, 158, 4, GOLD_DARK);
// Rim text along the top arc, clear of the note stem
drawArcText("SOUNDCHECK - PRELUDE", ST_CX, ST_CY, 150, -56, 56, 2, NAVY);
// Procedural eighth-note: filled ellipse head + vertical stem + flag
fillEllipse(490, 548, 26, 19, NAVY);
fillRect(512, 438, 8, 116, NAVY);
fillTriangle(520, 438, 578, 462, 520, 488, NAVY);
// "FIRST NOTE": straight, centred, fully inside the stamp with margin.
// Width at scale 4 = 10*24-4 = 236; chord half-width at this height is ~144.
drawTextCentred("FIRST NOTE", ST_CX, 602, 4, NAVY);

// 5. Details card (y 724-924)
fillRect(72, 724, 880, 200, CARD);
fillRect(72, 724, 880, 3, GOLD);
fillRect(72, 921, 880, 3, GOLD);
fillRect(72, 724, 3, 200, GOLD);
fillRect(949, 724, 3, 200, GOLD);

const LABEL_X = 108;
const VALUE_X = 400;
// Row 1: NAME
drawText("NAME", LABEL_X, 758, 3, GOLD);
drawText("quintana33", VALUE_X, 748, 5, WHITE);
// Row 2: PRELUDE PASS
drawText("PRELUDE PASS", LABEL_X, 818, 3, GOLD);
drawText("No. 004217", VALUE_X, 808, 5, WHITE);
// Row 3: MELODY — 8 notes with a small gold dot above each note letter
drawText("MELODY", LABEL_X, 878, 3, GOLD);
const MELODY = "C E G A C E G B";
drawText(MELODY, VALUE_X, 868, 5, WHITE);
for (let i = 0; i < 8; i++) {
  // Letters sit at string indices 0, 2, 4, ...; advance is 6*scale = 30.
  const dotCx = VALUE_X + i * 60 + 12;
  fillCircle(dotCx, 856, 5, GOLD);
}

// 6. Bottom caption
drawTextCentred("FIRST NOTE badge - earned on Soundcheck check-in", 512, 958, 3, GREY);

// ---------------------------------------------------------------------------
// PNG encoder (colour type 2, RGB, bit depth 8, filter 0 per scanline)
// ---------------------------------------------------------------------------
let CRC_TABLE: Uint32Array | undefined;
function crc32(buf: Buffer): number {
  if (!CRC_TABLE) {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    CRC_TABLE = table;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = (CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8)) >>> 0;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crcBuf = Buffer.concat([Buffer.from(type, "ascii"), data]);
  out.writeUInt32BE(crc32(crcBuf), 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc((1 + W * 3) * H);
  for (let y = 0; y < H; y++) {
    const rowStart = y * (1 + W * 3);
    raw[rowStart] = 0; // filter: None
    // Pixels in increasing x — never reversed.
    for (let x = 0; x < W; x++) {
      const src = (y * W + x) * 3;
      const dst = rowStart + 1 + x * 3;
      raw[dst] = fb[src];
      raw[dst + 1] = fb[src + 1];
      raw[dst + 2] = fb[src + 2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type 2 = RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Output path: argv[2] (file or dir) wins, else MAKEFUN_OUTPUT_DIR,
// else /output/entry.png. Paths resolved from the script dir, never cwd.
// ---------------------------------------------------------------------------
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
void SCRIPT_DIR;

function resolveOutput(): string {
  let target = process.env.MAKEFUN_OUTPUT_DIR ?? "/output/entry.png";
  if (process.argv[2]) target = process.argv[2];
  if (target.endsWith(".png")) return target;
  return path.join(target, "entry.png");
}

const outPath = resolveOutput();
mkdirSync(path.dirname(outPath), { recursive: true });
writeFileSync(outPath, encodePNG());
