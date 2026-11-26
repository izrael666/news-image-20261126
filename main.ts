// THE WORLD TODAY — Thursday 26 November 2026.
// A self-contained Node 22 program using only the standard library. It draws a
// 1024x1024 newspaper front page carrying 50 stories from Thursday 26 November
// 2026 and writes it to $MAKEFUN_OUTPUT_DIR/entry.png (default /output).
// Deterministic by construction: no network, no clock reads, no randomness —
// two runs produce byte-identical PNG output.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

// ------------------------------------------------------------------ page
const W = 1024;
const H = 1024;
const M = 28; // margin
const CW = W - M * 2; // content width

const PAPER: [number, number, number] = [255, 255, 255];
const INK: [number, number, number] = [24, 24, 24];
const RED: [number, number, number] = [176, 24, 24];
const GREY: [number, number, number] = [110, 110, 110];
const FAINT: [number, number, number] = [226, 226, 226];
const SKY: [number, number, number] = [214, 226, 232];

type RGB = [number, number, number];

// One RGB buffer for the whole page, paper-white to start.
const img = new Uint8Array(W * H * 3);
img.fill(255);

const put = (x: number, y: number, c: RGB): void => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  img[o] = c[0];
  img[o + 1] = c[1];
  img[o + 2] = c[2];
};

const fillRect = (x: number, y: number, w: number, h: number, c: RGB): void => {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) put(xx, yy, c);
  }
};

const hLine = (x: number, y: number, w: number, c: RGB, t = 1): void => {
  fillRect(x, y, w, t, c);
};

const vLine = (x: number, y: number, h: number, c: RGB, t = 1): void => {
  fillRect(x, y, t, h, c);
};

const disc = (cx: number, cy: number, r: number, c: RGB): void => {
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let dx = -half; dx <= half; dx++) put(cx + dx, cy + dy, c);
  }
};

// ------------------------------------------------------------------ font
// A 5x7 bitmap font. Each glyph is 7 rows; each row is a 5-bit number, bit 4
// is the leftmost pixel. Only the characters the page uses are defined;
// anything else draws blank.
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x15, 0x0a],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ";": [0, 0x0c, 0x0c, 0, 0x0c, 0x04, 0x08],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  "-": [0, 0, 0, 0x0e, 0, 0, 0],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "/": [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  "%": [0x19, 0x1a, 0x02, 0x04, 0x08, 0x0b, 0x13],
  $: [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "+": [0, 0x04, 0x04, 0x1f, 0x04, 0x04, 0],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
  "?": [0x0e, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  '"': [0x0a, 0x0a, 0, 0, 0, 0, 0],
};

const BLANK = [0, 0, 0, 0, 0, 0, 0];

// Draw one glyph at (x, y); scale s makes each font pixel s by s.
const drawGlyph = (ch: string, x: number, y: number, s: number, c: RGB): void => {
  const rows = FONT[ch] ?? BLANK;
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if ((rows[r] >> (4 - col)) & 1) fillRect(x + col * s, y + r * s, s, s, c);
    }
  }
};

// Draw a string; returns the x just past its last glyph. The font holds
// capitals only, so text is uppercased here to keep every letter visible.
const drawString = (str: string, x: number, y: number, s: number, c: RGB): number => {
  let cx = x;
  for (const ch of str.toUpperCase()) {
    drawGlyph(ch, cx, y, s, c);
    cx += 6 * s;
  }
  return cx - s; // no trailing gap
};

const stringWidth = (str: string, s: number): number => str.length * 6 * s - s;

// Centred string.
const drawCentred = (str: string, cx: number, y: number, s: number, c: RGB): void => {
  drawString(str, cx - Math.floor(stringWidth(str, s) / 2), y, s, c);
};

// Wrap words to lines that fit maxW pixels at scale s.
const wrapString = (str: string, maxW: number, s: number): string[] => {
  const lines: string[] = [];
  let cur = "";
  for (const word of str.split(" ")) {
    const next = cur === "" ? word : cur + " " + word;
    if (stringWidth(next, s) <= maxW || cur === "") {
      cur = next;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
};

// ------------------------------------------------------------------ stories
// 50 stories for Thursday 26 November 2026: 1 lead + 4 second leads +
// 8 timed brief items + 37 regional items.
type Lead = { tag: string; head: string; deck: string };

const LEAD: Lead = {
  tag: "CLIMATE SUMMIT - FINAL DAY",
  head: "NATIONS AGREE CLIMATE FINANCE PACT AFTER ALL-NIGHT TALKS",
  deck: "Delegates approve a new loss-and-damage fund and a 2030 methane pledge as the summit closes. Small island states call the deal a floor, not a ceiling, and warn that delivery, not words, will decide its worth.",
};

const SECOND: Lead[] = [
  {
    tag: "ECONOMY",
    head: "CENTRAL BANKS HOLD RATES AS INFLATION COOLS",
    deck: "Policymakers signal patience while prices ease; markets steady.",
  },
  {
    tag: "TECHNOLOGY",
    head: "AI SAFETY PACT SIGNED BY 40 NATIONS",
    deck: "Framework sets shared testing rules for frontier models.",
  },
  {
    tag: "MIDDLE EAST",
    head: "CEASEFIRE TALKS RESUME IN GENEVA",
    deck: "Mediators report cautious progress on aid corridors.",
  },
  {
    tag: "MARKETS",
    head: "GLOBAL MARKETS RALLY ON TRADE HOPES",
    deck: "Stocks climb as tariff talks advance into a second week.",
  },
];

type Brief = { at: string; line: string };

const BRIEF: Brief[] = [
  { at: "00:30", line: "Summit presidency tables final climate text" },
  { at: "04:15", line: "Asian markets open higher on trade news" },
  { at: "07:00", line: "Leaders arrive for the final plenary session" },
  { at: "09:40", line: "Central bank holds benchmark rate steady" },
  { at: "12:20", line: "Aid convoy crosses into the border zone" },
  { at: "15:05", line: "Tech firms sign AI safety framework" },
  { at: "18:30", line: "Europa League leaders win late to stay top" },
  { at: "21:45", line: "Climate pact adopted as summit closes" },
];

type Region = { name: string; items: string[] };

const REGIONS: Region[] = [
  {
    name: "MIDDLE EAST",
    items: [
      "Gulf states pledge $2bn for regional water projects",
      "Reconstruction fund opens office in the capital",
      "Oil steady as producers extend output curbs",
      "New rail link connects port to inland hub",
      "Desalination plant begins full operation",
      "Mediators set date for next round of talks",
    ],
  },
  {
    name: "EUROPE",
    items: [
      "EU leaders agree joint energy purchase plan",
      "Winter storm disrupts flights across the north",
      "Parliament backs digital services levy",
      "Rail workers suspend strike after pay offer",
      "Central Europe floods ease as rivers fall",
      "Defence ministers approve joint procurement",
      "Film festival opens with record entries",
    ],
  },
  {
    name: "AFRICA",
    items: [
      "Drought relief reaches two million people",
      "New malaria vaccine rolls out in three nations",
      "Fintech funding hits record in Lagos and Nairobi",
      "Solar farm powers 200,000 homes in the Sahel",
    ],
  },
  {
    name: "ASIA-PACIFIC",
    items: [
      "Typhoon weakens after landfall; no deaths reported",
      "Chipmakers post strong quarter on AI demand",
      "High-speed rail line opens between two capitals",
      "Monsoon floods displace thousands in the delta",
      "Space agency launches lunar orbiter",
      "Fishing deal signed by island nations",
      "Property curbs eased to revive housing market",
      "Film wins top prize at regional festival",
    ],
  },
  {
    name: "AMERICAS",
    items: [
      "Americans mark Thanksgiving as travel surges",
      "Holiday shoppers queue as sales season opens",
      "Senate passes infrastructure funding bill",
      "Wildfire crews contain blaze after rain",
      "Coffee harvest beats forecasts in Brazil",
      "Tech stocks lead Wall Street higher",
      "New metro line opens in the capital",
      "Hurricane season ends with below-average toll",
    ],
  },
  {
    name: "MARKETS & TECH",
    items: [
      "Oil holds near $78 as demand outlook steadies",
      "Gold eases from record as dollar firms",
      "Chip stocks rally on data-centre orders",
      "Streaming service passes 300 million users",
    ],
  },
];

// ------------------------------------------------------------------ layout
// Masthead: title, dateline strip, heavy rule. Returns y below the block.
const masthead = (): number => {
  hLine(M, 22, CW, INK, 3);
  drawCentred("THE WORLD TODAY", W / 2, 32, 5, INK);
  hLine(M, 74, CW, INK, 1);
  drawString("THURSDAY, 26 NOVEMBER 2026", M, 82, 1, RED);
  drawCentred("WORLD EDITION", W / 2, 82, 1, GREY);
  const right = "EST. 2026 - DAILY";
  drawString(right, M + CW - stringWidth(right, 1), 82, 1, GREY);
  hLine(M, 98, CW, INK, 3);
  return 108;
};

// The lead story with a drawn scene panel on the right. Returns y below.
const leadStory = (y0: number): number => {
  const textW = 620;
  const picX = M + textW + 16;
  const picW = M + CW - picX;
  drawString(LEAD.tag, M, y0, 1, RED);
  const headLines = wrapString(LEAD.head, textW, 3);
  let y = y0 + 14;
  for (const ln of headLines) {
    drawString(ln, M, y, 3, INK);
    y += 24;
  }
  y += 4;
  const deckLines = wrapString(LEAD.deck, textW, 1);
  for (const ln of deckLines.slice(0, 4)) {
    drawString(ln, M, y, 1, INK);
    y += 10;
  }
  // Scene panel: dawn sky, sun, skyline, river.
  fillRect(picX, y0, picW, 128, SKY);
  disc(picX + picW - 52, y0 + 30, 16, RED);
  const bars = [52, 84, 64, 96, 58, 78, 44, 90];
  const bw = Math.floor(picW / bars.length);
  for (let i = 0; i < bars.length; i++) {
    fillRect(picX + i * bw + 2, y0 + 128 - bars[i], bw - 4, bars[i], INK);
  }
  fillRect(picX, y0 + 108, picW, 20, FAINT);
  hLine(picX, y0 + 128, picW, INK, 1);
  drawString("THE SUMMIT HALL AT DAWN", picX, y0 + 134, 1, GREY);
  return Math.max(y, y0 + 148) + 6;
};

// Four second leads in a 2x2 grid. Returns y below.
const secondLeads = (y0: number): number => {
  const colW = Math.floor((CW - 24) / 2);
  let y = y0;
  for (let row = 0; row < 2; row++) {
    let rowH = 0;
    for (let col = 0; col < 2; col++) {
      const s = SECOND[row * 2 + col];
      const x = M + col * (colW + 24);
      drawString(s.tag, x, y, 1, RED);
      const lines = wrapString(s.head, colW, 2);
      let ly = y + 13;
      for (const ln of lines.slice(0, 2)) {
        drawString(ln, x, ly, 2, INK);
        ly += 17;
      }
      const deck = wrapString(s.deck, colW, 1);
      drawString(deck[0] ?? "", x, ly + 2, 1, GREY);
      rowH = Math.max(rowH, ly + 14 - y);
    }
    y += rowH + 12;
    if (row === 0) hLine(M, y - 6, CW, FAINT, 1);
  }
  return y;
};

// The day in brief: 8 timed items in two columns. Returns y below.
const brief = (y0: number): number => {
  drawString("THE DAY IN BRIEF", M, y0, 2, INK);
  hLine(M, y0 + 18, CW, INK, 2);
  const colW = Math.floor((CW - 24) / 2);
  let y = y0 + 26;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      const b = BRIEF[row * 2 + col];
      const x = M + col * (colW + 24);
      drawString(b.at, x, y, 1, RED);
      drawString(b.line, x + 42, y, 1, INK);
    }
    y += 17;
  }
  return y + 6;
};

// Regional sections in two columns. Returns y below.
const regions = (y0: number): number => {
  const colW = Math.floor((CW - 24) / 2);
  const left = REGIONS.slice(0, 3);
  const right = REGIONS.slice(3);
  let maxY = y0;
  [left, right].forEach((groups, ci) => {
    const x = M + ci * (colW + 24);
    let y = y0;
    for (const g of groups) {
      drawString(g.name, x, y, 2, INK);
      hLine(x, y + 17, colW, INK, 1);
      y += 24;
      for (const item of g.items) {
        const lines = wrapString(item, colW, 1);
        drawString(lines[0] ?? "", x, y, 1, INK);
        y += 13;
      }
      y += 12;
    }
    maxY = Math.max(maxY, y);
  });
  return maxY;
};

// Weather and markets strip: reference data, not counted as stories.
const weatherStrip = (y0: number): number => {
  drawString("WEATHER & MARKETS", M, y0, 2, INK);
  hLine(M, y0 + 17, CW, INK, 1);
  drawString(
    "LONDON 9C RAIN - PARIS 11C CLOUD - NEW YORK 7C CLEAR - TOKYO 14C SUN - SYDNEY 24C SUN",
    M,
    y0 + 25,
    1,
    INK,
  );
  drawString(
    "FTSE +0.4% - DOW +0.6% - NIKKEI +0.9% - GOLD $2,410 - OIL $78.20 - BITCOIN $94,000",
    M,
    y0 + 38,
    1,
    INK,
  );
  return y0 + 52;
};

// Footer line.
const footer = (y0: number): void => {
  hLine(M, y0, CW, INK, 1);
  drawCentred(
    "SOURCES: WIRE REPORTS AND OFFICIAL STATEMENTS - COMPILED 26 NOVEMBER 2026",
    W / 2,
    y0 + 7,
    1,
    GREY,
  );
};

// ------------------------------------------------------------------ png
// CRC32 with a lookup table.
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

const crc32 = (buf: Buffer): number => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const pngChunk = (type: string, data: Buffer): Buffer => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
};

const encodePng = (): Buffer => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(img.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
};

// ------------------------------------------------------------------ main
const storyCount = (): number => {
  let n = 1 + SECOND.length + BRIEF.length;
  for (const g of REGIONS) n += g.items.length;
  return n;
};

// Verify the written file before reporting success: PNG signature, IHDR size,
// 1 MiB cap, and exactly 50 stories. Throws on any mismatch.
const verifyPage = (file: string, bytes: Buffer): void => {
  if (bytes.length > 1048576) throw new Error(`entry too large: ${bytes.length} bytes`);
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < sig.length; i++) {
    if (bytes[i] !== sig[i]) throw new Error(`bad PNG signature at byte ${i}`);
  }
  if (bytes.readUInt32BE(16) !== W || bytes.readUInt32BE(20) !== H) {
    throw new Error(`bad IHDR size: ${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`);
  }
  if (storyCount() !== 50) throw new Error(`story count is ${storyCount()}, want 50`);
  const back = fs.readFileSync(file);
  if (!back.equals(bytes)) throw new Error("written file differs from encoded bytes");
};

const main = (): void => {
  let y = masthead();
  y = leadStory(y);
  y = secondLeads(y);
  y = brief(y);
  y = regions(y);
  y = weatherStrip(y);
  footer(y + 2);
  const out = encodePng();
  const dir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "entry.png");
  fs.writeFileSync(file, out);
  verifyPage(file, out);
  console.log(
    `verified ${file}: ${W}x${H} PNG, ${out.length} bytes, ${storyCount()} stories`,
  );
};

main();
