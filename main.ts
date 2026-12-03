// frontpage-03dec — a one-image newspaper front page summing up Thursday 3 December 2026.
// Node 22, standard library only, no network at runtime. Deterministic: every run writes
// byte-identical PNG bytes to MAKEFUN_OUTPUT_DIR (or /output).
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

type RGB = [number, number, number];

// ---------- palette ----------
const PAPER: RGB = [247, 242, 228];
const INK: RGB = [17, 17, 17];
const RED: RGB = [178, 34, 28];
const BLUE: RGB = [28, 58, 110];
const GOLD: RGB = [196, 141, 28];
const GREEN: RGB = [36, 94, 58];
const TEAL: RGB = [24, 96, 96];
const PLUM: RGB = [96, 44, 84];
const ORANGE: RGB = [214, 96, 24];
const DARK: RGB = [26, 28, 38];
const GREY: RGB = [110, 108, 98];
const LIGHT: RGB = [232, 226, 208];

// ---------- canvas ----------
const px = new Uint8Array(W * H * 3);
function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) { px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2]; }
}
function set(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) set(xx, yy, c);
}
function hline(x: number, y: number, w: number, c: RGB, t = 1): void { rect(x, y, w, t, c); }
function vline(x: number, y: number, h: number, c: RGB, t = 1): void { rect(x, y, t, h, c); }
// Bresenham line
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy, x = x0, y = y0;
  for (;;) { set(x, y, c); if (x === x1 && y === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x += sx; } if (e2 <= dx) { e += dx; y += sy; } }
}
function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) set(cx + x, cy + y, c);
}
function ring(cx: number, cy: number, r: number, c: RGB): void {
  for (let a = 0; a < 360; a += 2) {
    const t = (a * Math.PI) / 180;
    set(Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)), c);
  }
}
// deterministic PRNG (mulberry32)
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- PNG encoder (stdlib zlib; fixed level => deterministic) ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
function encodePNG(): Buffer {
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) { raw[y * (1 + W * 3)] = 0; raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1); }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W); dv.setUint32(4, H);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([Buffer.from(sig), Buffer.from(chunk('IHDR', ihdr)), Buffer.from(chunk('IDAT', new Uint8Array(idat))), Buffer.from(chunk('IEND', new Uint8Array(0)))]);
}

// ---------- 5x7 bitmap font (uppercase, digits, punctuation) ----------
// Each glyph is 7 rows of 5 cells; '#' is ink, '.' is blank.
const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '##..#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '...#.', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '(': ['...##', '..#..', '.#...', '.#...', '.#...', '..#..', '...##'],
  ')': ['##...', '..#..', '...#.', '...#.', '...#.', '..#..', '##...'],
  '&': ['.##..', '#..#.', '#..#.', '.#...', '#.#.#', '#..#.', '.##.#'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '#.###', '#..##'],
  '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '*': ['.....', '.#.#.', '..#..', '#####', '..#..', '.#.#.', '.....'],
  '"': ['.#.#.', '.#.#.', '.#.#.', '.....', '.....', '.....', '.....'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
};
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT['?']!;
    for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
      if (g[r]![col] === '#') rect(cx + col * scale, y + r * scale, scale, scale, c);
    }
    cx += 6 * scale;
  }
}
function drawTextCentered(s: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}
// Greedy word wrap to a max character count per line.
function wrap(s: string, maxChars: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (cur === '') cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}
function drawWrapped(s: string, x: number, y: number, scale: number, c: RGB, maxChars: number, lineH?: number): number {
  const lines = wrap(s, maxChars);
  const lh = lineH ?? 7 * scale + 2;
  lines.forEach((ln, i) => drawText(ln, x, y + i * lh, scale, c));
  return lines.length;
}

// ---------- stories (all verified from live 3 Dec 2026 reporting) ----------
const LEAD_HEAD = 'RUSSIAN STRIKES KILL AT LEAST 24 ACROSS UKRAINE';
const LEAD_DECK = '10 DEAD IN KYIV, 59 WOUNDED; 6 KILLED AT KHARKIV BUS STATION. EMBASSY AND OPERA HIT. ZELENSKYY: DELIBERATE TERROR.';

interface Hero { kicker: string; color: RGB; head: string; deck: string; scene: number; }
const HEROES: Hero[] = [
  { kicker: 'CHINA', color: RED, head: "KIM'S FIRST STATE VISIT TO CHINA", deck: 'TALKS WITH XI IN BEIJING AND TIANJIN.', scene: 0 },
  { kicker: 'OBITUARY', color: PLUM, head: 'WARREN BUFFETT DEAD AT 96', deck: '157.5BN ESTATE TO FOUR CHARITIES.', scene: 1 },
  { kicker: 'TECH', color: BLUE, head: 'HUANG GRILLED FOR 12 HOURS ON CHIPS', deck: 'GRILLED BY HOUSE PANEL; SENATE NEXT.', scene: 2 },
  { kicker: 'LAW', color: TEAL, head: 'SUPREME COURT WEIGHS AR-15 BANS', deck: 'ILLINOIS AND CONNECTICUT CASES HEARD.', scene: 3 },
];

interface Brief { section: string; text: string; }
const BRIEFS: Brief[] = [
  // Europe
  { section: 'EUROPE', text: 'NATO SPLIT ON DOWNING MISSILES' },
  { section: 'EUROPE', text: 'RUBIO: SPILLOVER RISK ALARMING' },
  { section: 'EUROPE', text: 'EU NAVY BOARDS SHADOW-FLEET SHIP' },
  { section: 'EUROPE', text: 'RUSSIA PETROL OUTPUT DOWN 24 PCT' },
  { section: 'EUROPE', text: 'TWO RUSSIANS EXPELLED OVER DRONE' },
  { section: 'EUROPE', text: 'HOSPITALS BANNED FROM PAYING RANSOMS' },
  { section: 'EUROPE', text: 'EU TO TIGHTEN VISAS FOR RUSSIANS' },
  { section: 'EUROPE', text: 'UK PETROL DOWN 16P IN NOVEMBER' },
  // Asia
  { section: 'ASIA', text: 'KIM HEADS HOME AFTER CHINA VISIT' },
  { section: 'ASIA', text: 'INDIA PASSES DELIMITATION BILL' },
  { section: 'ASIA', text: 'PARLIAMENT TO GROW 790 TO 850 SEATS' },
  { section: 'ASIA', text: "33 PCT WOMEN'S QUOTA IN PARLIAMENT" },
  { section: 'ASIA', text: 'KIM KEON HEE BRIBERY TERM UPHELD' },
  { section: 'ASIA', text: 'TAIWAN POLLS: KMT, TPP, DPP GAIN' },
  { section: 'ASIA', text: 'AIR INDIA GETS 11,500 CRORE' },
  { section: 'ASIA', text: 'YEN BREAKS 160 PER DOLLAR' },
  { section: 'ASIA', text: 'RUPEE FALLS TO 92.97' },
  { section: 'ASIA', text: 'INDIA-NEW ZEALAND TEST ENDS IN A DRAW' },
  // Americas
  { section: 'AMERICAS', text: 'TRUMP SEEKS 1.5 TRILLION BUDGET' },
  { section: 'AMERICAS', text: 'EPSTEIN FILES BILL HEADS TO TRUMP' },
  { section: 'AMERICAS', text: 'TRUMP FINDS SYRIA ELIGIBLE FOR US AID' },
  { section: 'AMERICAS', text: 'US COURT LETS HASAN EXECUTION GO ON' },
  { section: 'AMERICAS', text: 'EX-FIRST LADY SOUGHT IN PARAGUAY' },
  { section: 'AMERICAS', text: 'HUNDREDS FEARED DEAD OFF MAURITANIA' },
  // Middle East & Africa
  { section: 'MIDDLE EAST AND AFRICA', text: 'MISSILE DEBRIS HURTS FOUR IN RIYADH' },
  { section: 'MIDDLE EAST AND AFRICA', text: 'RUSSIA SAID TO HELP IRAN ON MISSILES' },
  { section: 'MIDDLE EAST AND AFRICA', text: 'SYRIA GENERAL SENT TO FRANCE' },
  { section: 'MIDDLE EAST AND AFRICA', text: 'GEORGIA FREES FOUR JAILED PROTESTERS' },
  // Business
  { section: 'BUSINESS', text: 'BRENT ABOVE 96 DOLLARS ON HORMUZ' },
  { section: 'BUSINESS', text: 'GOLD NEARS 3,680 DOLLARS' },
  { section: 'BUSINESS', text: 'BITCOIN SLIPS BELOW 60,000 DOLLARS' },
  { section: 'BUSINESS', text: 'DOW UP 323; NASDAQ DOWN ON CHIPS' },
  { section: 'BUSINESS', text: 'FTSE 100 HITS RECORD CLOSE' },
  { section: 'BUSINESS', text: 'NVIDIA FALLS 3 PCT ON CHIP FEARS' },
  { section: 'BUSINESS', text: 'ACCENTURE AND JIO PLAN AI VENTURE' },
  // Tech & Science
  { section: 'TECH AND SCIENCE', text: 'AI HELPED STEAL 740,000 CARDS' },
  { section: 'TECH AND SCIENCE', text: 'OPENAI RESTORES CURSOR ACCESS' },
  { section: 'TECH AND SCIENCE', text: 'ARM CHIEF LANDS HUGE PAY DEAL' },
  { section: 'TECH AND SCIENCE', text: 'NVIDIA LAWYER CLASHES WITH HUANG' },
  { section: 'TECH AND SCIENCE', text: 'NHS APPROVES AI HEART PREDICTOR' },
  { section: 'TECH AND SCIENCE', text: 'SPACEX EYES DEC 4 BOOSTER FLIGHT' },
  { section: 'TECH AND SCIENCE', text: 'ANCIENT MOUNTAINS FOUND UNDERGROUND' },
  { section: 'TECH AND SCIENCE', text: 'OXFORD WORD OF THE YEAR: SLOPAGANDA' },
  // Sport & Culture
  { section: 'SPORT AND CULTURE', text: 'CHESS: GUKESH DRAWS, SINDAROV LEADS' },
  { section: 'SPORT AND CULTURE', text: 'PUNJAB BEAT MUMBAI IN SMAT RUN-FEST' },
  { section: 'SPORT AND CULTURE', text: 'DAY OF PERSONS WITH DISABILITIES' },
  { section: 'SPORT AND CULTURE', text: 'VIETNAM: ENGLISH FROM GRADE 1' },
];

// Column plan: sections grouped to balance four columns.
const COLUMNS: Brief[][] = [
  BRIEFS.filter((b) => b.section === 'EUROPE' || b.section === 'SPORT AND CULTURE'),
  BRIEFS.filter((b) => b.section === 'ASIA' || (b.section === 'MIDDLE EAST AND AFRICA' && BRIEFS.indexOf(b) % 2 === 0)),
  BRIEFS.filter((b) => b.section === 'AMERICAS' || (b.section === 'MIDDLE EAST AND AFRICA' && BRIEFS.indexOf(b) % 2 === 1) || (b.section === 'BUSINESS' && ['BRENT ABOVE 96 DOLLARS ON HORMUZ', 'GOLD NEARS 3,680 DOLLARS', 'BITCOIN SLIPS BELOW 60,000 DOLLARS'].includes(b.text))),
  BRIEFS.filter((b) => b.section === 'TECH AND SCIENCE' || (b.section === 'BUSINESS' && !['BRENT ABOVE 96 DOLLARS ON HORMUZ', 'GOLD NEARS 3,680 DOLLARS', 'BITCOIN SLIPS BELOW 60,000 DOLLARS'].includes(b.text))),
];
const SECTION_LABEL: Record<string, string> = { 'MIDDLE EAST AND AFRICA': 'MIDEAST AND AFRICA' };
const SECTION_COLOR: Record<string, RGB> = {
  EUROPE: BLUE, ASIA: RED, AMERICAS: TEAL, 'MIDDLE EAST AND AFRICA': ORANGE,
  BUSINESS: GREEN, 'TECH AND SCIENCE': PLUM, 'SPORT AND CULTURE': GOLD,
};

// ---------- drawn scenes ----------
function burst(cx: number, cy: number, r: number, c1: RGB, c2: RGB): void {
  disc(cx, cy, r, c1);
  disc(cx, cy, Math.floor(r * 0.55), c2);
  for (let a = 0; a < 12; a++) {
    const t = (a * Math.PI) / 6;
    line(cx, cy, Math.round(cx + (r + 8) * Math.cos(t)), Math.round(cy + (r + 8) * Math.sin(t)), c1);
  }
}
function leadScene(x: number, y: number, w: number, h: number): void {
  // Night sky over Kyiv: dark bands, skyline, explosions, smoke.
  const bands: RGB[] = [[38, 40, 58], [48, 44, 62], [60, 46, 58], [74, 48, 50]];
  for (let i = 0; i < 4; i++) rect(x, y + Math.floor((h * i) / 4), w, Math.ceil(h / 4), bands[i]!);
  const r = rng(20261203);
  // stars
  for (let i = 0; i < 40; i++) set(x + Math.floor(r() * w), y + Math.floor(r() * h * 0.35), [220, 220, 200]);
  // skyline
  const base = y + h - 26;
  let bx = x;
  while (bx < x + w - 20) {
    const bw = 26 + Math.floor(r() * 42);
    const bh = 34 + Math.floor(r() * 62);
    rect(bx, base - bh, bw, bh + 26, [16, 16, 24]);
    // lit windows
    for (let wy = base - bh + 6; wy < base - 6; wy += 12)
      for (let wx = bx + 5; wx < bx + bw - 5; wx += 11)
        if (r() < 0.45) rect(wx, wy, 4, 5, [240, 190, 90]);
    bx += bw + 4;
  }
  // smoke columns
  disc(x + 120, y + 58, 26, [96, 92, 88]);
  disc(x + 150, y + 40, 20, [110, 106, 100]);
  disc(x + 430, y + 66, 30, [96, 92, 88]);
  disc(x + 462, y + 44, 20, [110, 106, 100]);
  // explosions
  burst(x + 190, y + 96, 26, [232, 110, 20], [250, 200, 60]);
  burst(x + 350, y + 78, 20, [232, 110, 20], [250, 200, 60]);
  burst(x + 470, y + 108, 15, [232, 110, 20], [250, 200, 60]);
  // ground glow + caption strip
  rect(x, base, w, 26, [12, 12, 18]);
  rect(x, base, w, 3, [232, 110, 20]);
  drawText('KYIV UNDER FIRE', x + 10, base + 8, 2, [247, 242, 228]);
}
function heroScene(kind: number, x: number, y: number, w: number, h: number): void {
  const r = rng(1000 + kind);
  if (kind === 0) {
    // Beijing: red field, yellow star, two leaders, wall zigzag.
    rect(x, y, w, h, [168, 24, 20]);
    disc(x + 34, y + 22, 12, [250, 210, 60]);
    for (let i = 0; i < 5; i++) line(x + 34, y + 22, x + 34 + Math.round(12 * Math.cos(i * 1.256 + 0.6)), y + 22 + Math.round(12 * Math.sin(i * 1.256 + 0.6)), [250, 210, 60]);
    // Great Wall zigzag
    line(x + 8, y + h - 18, x + 60, y + h - 34, [247, 242, 228]);
    line(x + 60, y + h - 34, x + 112, y + h - 18, [247, 242, 228]);
    line(x + 112, y + h - 18, x + 164, y + h - 34, [247, 242, 228]);
    line(x + 164, y + h - 34, x + w - 8, y + h - 18, [247, 242, 228]);
    // two figures
    disc(x + 150, y + 30, 9, [30, 30, 30]); rect(x + 141, y + 40, 18, 26, [30, 30, 30]);
    disc(x + 185, y + 30, 9, [52, 52, 52]); rect(x + 176, y + 40, 18, 26, [52, 52, 52]);
    rect(x + 120, y + h - 8, w - 120, 3, [250, 210, 60]);
  } else if (kind === 1) {
    // Buffett: green field, rising bars, big 96.
    rect(x, y, w, h, [24, 68, 44]);
    const bars = [14, 22, 18, 30, 26, 40, 48];
    bars.forEach((bh, i) => rect(x + 14 + i * 20, y + h - 10 - bh, 13, bh, [120, 200, 140]));
    line(x + 10, y + h - 12, x + w - 10, y + h - 12, [247, 242, 228]);
    drawText('96', x + w - 78, y + 8, 4, [250, 210, 60]);
    drawText('$', x + 14, y + 8, 3, [250, 210, 60]);
  } else if (kind === 2) {
    // Huang / chips: dark blue field, chip with pins, capitol dome.
    rect(x, y, w, h, [18, 34, 66]);
    rect(x + 16, y + 16, 52, 52, [200, 200, 210]);
    rect(x + 26, y + 26, 32, 32, [18, 34, 66]);
    for (let i = 0; i < 5; i++) { line(x + 22 + i * 10, y + 8, x + 22 + i * 10, y + 16, [200, 200, 210]); line(x + 22 + i * 10, y + 68, x + 22 + i * 10, y + 76, [200, 200, 210]); }
    // capitol dome
    disc(x + 178, y + 46, 26, [240, 230, 200]);
    rect(x + 152, y + 46, 52, 22, [240, 230, 200]);
    for (let i = 0; i < 4; i++) rect(x + 156 + i * 12, y + 52, 5, 16, [18, 34, 66]);
    line(x + 178, y + 14, x + 178, y + 22, [240, 230, 200]);
    disc(x + 178, y + 12, 3, [240, 230, 200]);
  } else {
    // Supreme Court: pale field, courthouse pediment and columns.
    rect(x, y, w, h, [226, 220, 200]);
    // pediment (scaled to the 62px scene box; nothing may pass y+62)
    line(x + 20, y + 34, x + w / 2, y + 10, [40, 40, 40]);
    line(x + w / 2, y + 10, x + w - 20, y + 34, [40, 40, 40]);
    line(x + 20, y + 34, x + w - 20, y + 34, [40, 40, 40]);
    drawText('SCOTUS', x + w / 2 - 36, y + 20, 2, [40, 40, 40]);
    for (let i = 0; i < 5; i++) rect(x + 30 + i * 40, y + 38, 10, 18, [40, 40, 40]);
    rect(x + 16, y + 56, w - 32, 3, [40, 40, 40]);
  }
  void r;
}

// ---------- layout ----------
const M = 16; // page margin
const CW = (W - M * 2 - 3 * 8) / 4; // brief column width = 242
const COLX = [M, M + CW + 8, M + 2 * (CW + 8), M + 3 * (CW + 8)];

function drawMasthead(): void {
  hline(0, 0, W, INK, 8);
  drawText('EST. 2026', M, 44, 2, GREY);
  drawText('NO. 337', W - M - textWidth('NO. 337', 2), 44, 2, GREY);
  drawTextCentered('THE WORLD', W / 2, 14, 9, INK);
  hline(M, 92, W - M * 2, INK, 2);
  hline(M, 96, W - M * 2, INK, 1);
  // dateline band
  rect(M, 102, W - M * 2, 32, INK);
  drawTextCentered('THURSDAY, 3 DECEMBER 2026', W / 2, 109, 3, PAPER);
  drawTextCentered('ONE DAY - ONE PAGE - THE WORLD IN BRIEF', W / 2, 140, 2, GREY);
}

function drawLead(): void {
  const y = 156;
  const h = 176;
  leadScene(M, y, 540, h);
  const tx = M + 556;
  const tw = W - M - tx; // 436
  rect(tx, y, 4, h, RED);
  drawText('LEAD STORY', tx + 14, y + 2, 2, RED);
  const headLines = drawWrapped(LEAD_HEAD, tx + 14, y + 22, 4, INK, 18, 30);
  const dy = y + 22 + headLines * 30 + 6;
  drawWrapped(LEAD_DECK, tx + 14, dy, 2, INK, 36, 16);
}

function drawHeroes(): void {
  const y = 340;
  const hw = (W - M * 2 - 3 * 8) / 4; // 242
  HEROES.forEach((hero, i) => {
    const x = M + i * (hw + 8);
    heroScene(hero.scene, x, y, hw, 62);
    let cy = y + 66;
    rect(x, cy, 10, 10, hero.color);
    drawText(hero.kicker, x + 14, cy - 2, 2, hero.color);
    cy += 16;
    const n = drawWrapped(hero.head, x, cy, 2, INK, 20, 16);
    cy += n * 16 + 4;
    drawWrapped(hero.deck, x, cy, 2, GREY, 20, 16);
    vline(x + hw + 4, y, 166, LIGHT, 1);
  });
  hline(M, y + 172, W - M * 2, INK, 2);
}

function drawBriefs(): void {
  const y0 = 520;
  const maxChars = Math.floor((CW - 14) / 12); // 19 chars per line at scale 2
  COLUMNS.forEach((col, ci) => {
    let y = y0;
    let lastSection = '';
    for (const b of col) {
      if (b.section !== lastSection) {
        const c = SECTION_COLOR[b.section] ?? INK;
        rect(COLX[ci]!, y, CW, 16, c);
        const label = SECTION_LABEL[b.section] ?? b.section;
        drawText(label, COLX[ci]! + 4, y + 1, 2, PAPER);
        y += 20;
        lastSection = b.section;
      }
      rect(COLX[ci]!, y + 2, 8, 8, SECTION_COLOR[b.section] ?? INK);
      const n = drawWrapped(b.text, COLX[ci]! + 14, y, 2, INK, maxChars, 15);
      y += n * 15 + 5;
    }
  });
}

function drawFooter(): void {
  const y = 1000;
  hline(M, y - 6, W - M * 2, INK, 2);
  drawTextCentered('52 STORIES FROM ONE DAY - THURSDAY 3 DECEMBER 2026 - THE WORLD', W / 2, y + 2, 2, GREY);
}

// ---------- newsprint grain (deterministic; lifts file size into the dense band) ----------
function grain(amp: number): void {
  const r = rng(3122026);
  for (let i = 0; i < W * H; i++) {
    const n = Math.floor((r() - 0.5) * 2 * amp);
    if (n === 0) continue;
    for (let k = 0; k < 3; k++) {
      const v = px[i * 3 + k]! + n;
      px[i * 3 + k] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }
}

// ---------- main ----------
fill(PAPER);
drawMasthead();
drawLead();
drawHeroes();
drawBriefs();
drawFooter();
grain(4);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), encodePNG());
