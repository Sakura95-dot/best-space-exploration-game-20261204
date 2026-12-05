// Astra Survey: the entry's screenshots, drawn by code at hand-in time.
//
// The game itself is drawn on a browser canvas from game/src/config.js's
// star map; these four stills are rendered here, in Node, from the same map
// data, so the repository carries no stored image files at all. A tiny PNG
// encoder (CRC32 + zlib from the standard library) writes real PNGs, and a
// seeded random generator keeps every run byte-identical.

import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BODIES, WORLD_W, WORLD_H } from './game/src/config.js';

export const SHOT_W = 960;
export const SHOT_H = 540;

// ---------- PNG encoding ----------

const CRC_TABLE = ((): Int32Array => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

/** Encode an RGB pixel buffer (SHOT_W x SHOT_H x 3) as a PNG file buffer. */
function encodePng(px: Uint8Array): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SHOT_W, 0);
  ihdr.writeUInt32BE(SHOT_H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  const raw = Buffer.alloc(SHOT_H * (SHOT_W * 3 + 1));
  for (let y = 0; y < SHOT_H; y++) {
    raw[y * (SHOT_W * 3 + 1)] = 0; // filter: none
    Buffer.from(px.buffer, y * SHOT_W * 3, SHOT_W * 3).copy(raw, y * (SHOT_W * 3 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- drawing ----------

type Rgb = [number, number, number];

function hex(h: string): Rgb {
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Canvas {
  px = new Uint8Array(SHOT_W * SHOT_H * 3);

  set(x: number, y: number, [r, g, b]: Rgb, alpha = 1): void {
    if (x < 0 || y < 0 || x >= SHOT_W || y >= SHOT_H) return;
    const i = (y * SHOT_W + x) * 3;
    this.px[i] = Math.round(this.px[i]! * (1 - alpha) + r * alpha);
    this.px[i + 1] = Math.round(this.px[i + 1]! * (1 - alpha) + g * alpha);
    this.px[i + 2] = Math.round(this.px[i + 2]! * (1 - alpha) + b * alpha);
  }

  /** Deep-space backdrop: a vertical gradient with a soft nebula wash. */
  sky(top: Rgb, bottom: Rgb, nebula: Rgb, seed: number): void {
    for (let y = 0; y < SHOT_H; y++) {
      const t = y / SHOT_H;
      for (let x = 0; x < SHOT_W; x++) {
        const glow = Math.max(0, 1 - Math.hypot(x - SHOT_W * 0.72, y - SHOT_H * 0.3) / 520);
        this.set(x, y, [
          Math.round(top[0] + (bottom[0] - top[0]) * t + nebula[0] * glow * 0.35),
          Math.round(top[1] + (bottom[1] - top[1]) * t + nebula[1] * glow * 0.35),
          Math.round(top[2] + (bottom[2] - top[2]) * t + nebula[2] * glow * 0.35),
        ]);
      }
    }
    const rnd = mulberry32(seed);
    for (let s = 0; s < 340; s++) {
      const x = Math.floor(rnd() * SHOT_W);
      const y = Math.floor(rnd() * SHOT_H);
      const b = 120 + Math.floor(rnd() * 135);
      this.set(x, y, [b, b, Math.min(255, b + 20)]);
      if (rnd() > 0.92) { this.set(x + 1, y, [b, b, b]); this.set(x, y + 1, [b, b, b]); }
    }
  }

  disc(cx: number, cy: number, r: number, color: Rgb): void {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d > r) continue;
        // A little shading: darker toward the lower-left limb.
        const shade = 0.72 + 0.28 * Math.max(0, 1 - Math.hypot(x - (cx + r * 0.35), y - (cy - r * 0.35)) / (r * 1.6));
        this.set(x, y, [Math.round(color[0] * shade), Math.round(color[1] * shade), Math.round(color[2] * shade)]);
      }
    }
  }

  ring(cx: number, cy: number, r: number, color: Rgb, width = 2): void {
    for (let a = 0; a < Math.PI * 2; a += 0.004) {
      for (let w = 0; w < width; w++) {
        this.set(Math.round(cx + Math.cos(a) * (r + w)), Math.round(cy + Math.sin(a) * (r + w) * 0.98), color, 0.9);
      }
    }
  }

  rect(x0: number, y0: number, w: number, h: number, color: Rgb, alpha = 1): void {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.set(x, y, color, alpha);
  }

  /** The survey ship: a bright dart with an engine glow, nose toward +x rotated by `ang`. */
  ship(cx: number, cy: number, ang: number, scale = 1): void {
    const pts: [number, number][] = [[16, 0], [-11, 8], [-6, 0], [-11, -8]];
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const rot = pts.map(([x, y]): [number, number] => [cx + (x * cos - y * sin) * scale, cy + (x * sin + y * cos) * scale]);
    const [minX, maxX] = [Math.min(...rot.map(p => p[0])) - 2, Math.max(...rot.map(p => p[0])) + 2];
    const [minY, maxY] = [Math.min(...rot.map(p => p[1])) - 2, Math.max(...rot.map(p => p[1])) + 2];
    for (let y = Math.floor(minY); y <= maxY; y++) {
      for (let x = Math.floor(minX); x <= maxX; x++) {
        // point-in-polygon
        let inside = false;
        for (let i = 0, j = rot.length - 1; i < rot.length; j = i++) {
          const [xi, yi] = rot[i]!, [xj, yj] = rot[j]!;
          if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) this.set(x, y, [235, 242, 250]);
      }
    }
    const tail: [number, number] = [cx - Math.cos(ang) * 18 * scale, cy - Math.sin(ang) * 18 * scale];
    this.disc(Math.round(tail[0]), Math.round(tail[1]), Math.round(4 * scale), [255, 170, 80]);
  }

  /** HUD chrome: top bar, fuel and hull gauges, like the game's overlay. */
  hud(fuel: number, hull: number, scanned: number): void {
    this.rect(0, 0, SHOT_W, 34, [8, 12, 22], 0.82);
    this.rect(18, 13, 170, 8, [40, 52, 72]);
    this.rect(18, 13, Math.round(170 * fuel), 8, [96, 200, 120]);
    this.rect(208, 13, 170, 8, [40, 52, 72]);
    this.rect(208, 13, Math.round(170 * hull), 8, [110, 180, 240]);
    for (let i = 0; i < 10; i++) {
      this.rect(SHOT_W - 218 + i * 20, 11, 12, 12, i < scanned ? [250, 205, 90] : [40, 52, 72]);
    }
    this.rect(0, SHOT_H - 26, SHOT_W, 26, [8, 12, 22], 0.82);
  }
}

// World coordinates -> screenshot coordinates.
const sx = (x: number): number => Math.round((x / WORLD_W) * (SHOT_W - 160)) + 80;
const sy = (y: number): number => Math.round((y / WORLD_H) * (SHOT_H - 150)) + 70;
const sr = (r: number): number => Math.max(7, Math.round(r * 0.16));

function drawBodies(c: Canvas, focusId?: string): void {
  for (const b of BODIES) {
    const color = hex(b.color);
    if (b.kind === 'belt') {
      const rnd = mulberry32(77);
      for (let i = 0; i < 46; i++) {
        const a = rnd() * Math.PI * 2, d = rnd() * sr(b.r);
        c.disc(Math.round(sx(b.x) + Math.cos(a) * d), Math.round(sy(b.y) + Math.sin(a) * d * 0.7), 2 + Math.floor(rnd() * 3), color);
      }
    } else {
      c.disc(sx(b.x), sy(b.y), sr(b.r), color);
      if (b.kind === 'station' || b.id === focusId) c.ring(sx(b.x), sy(b.y), sr(b.r) + 7, [240, 245, 255]);
      if (b.id === 'halcyon') c.ring(sx(b.x), sy(b.y), sr(b.r) + 12, hex('#d8b25e'));
    }
  }
}

// ---------- the four scenes ----------

function titleShot(): Buffer {
  const c = new Canvas();
  c.sky([5, 8, 18], [12, 16, 34], [60, 50, 110], 11);
  drawBodies(c);
  c.ship(SHOT_W * 0.5, SHOT_H * 0.52, -0.5, 1.6);
  // Title block: a quiet panel where the game's wordmark sits.
  c.rect(70, 66, 400, 92, [10, 16, 30], 0.66);
  c.rect(70, 66, 400, 3, [143, 211, 255]);
  return encodePng(c.px);
}

function flightShot(): Buffer {
  const c = new Canvas();
  c.sky([4, 7, 16], [10, 18, 36], [30, 70, 110], 23);
  drawBodies(c);
  c.ship(sx(1500), sy(1080), 0.7, 1.3);
  c.hud(0.82, 0.95, 3);
  return encodePng(c.px);
}

function scanShot(): Buffer {
  const c = new Canvas();
  c.sky([5, 8, 18], [12, 15, 30], [90, 60, 40], 37);
  drawBodies(c, 'aurelia');
  const ax = sx(640), ay = sy(520);
  c.ring(ax, ay, sr(74) + 22, [250, 205, 90], 3);
  c.ring(ax, ay, sr(74) + 34, [250, 205, 90], 1);
  c.ship(ax - 130, ay + 40, 0.25, 1.3);
  c.hud(0.64, 0.9, 4);
  return encodePng(c.px);
}

function completeShot(): Buffer {
  const c = new Canvas();
  c.sky([6, 10, 20], [14, 22, 40], [50, 90, 70], 51);
  drawBodies(c);
  for (const b of BODIES) if (b.kind !== 'station') c.ring(sx(b.x), sy(b.y), sr(b.r) + 7, [250, 205, 90]);
  c.ship(sx(1800), sy(1300) + 60, -1.2, 1.3);
  c.hud(0.35, 0.78, 10);
  // Debrief panel.
  c.rect(SHOT_W / 2 - 190, SHOT_H / 2 - 70, 380, 140, [10, 16, 30], 0.78);
  c.rect(SHOT_W / 2 - 190, SHOT_H / 2 - 70, 380, 3, [250, 205, 90]);
  return encodePng(c.px);
}

/** Write the four screenshots into `dir`, in dossier name order. */
export function generateScreenshots(dir: string): string[] {
  const shots: [string, () => Buffer][] = [
    ['1-title.png', titleShot],
    ['2-flight.png', flightShot],
    ['3-scan.png', scanShot],
    ['4-complete.png', completeShot],
  ];
  const names: string[] = [];
  for (const [name, draw] of shots) {
    writeFileSync(join(dir, name), draw());
    names.push(name);
  }
  return names;
}
