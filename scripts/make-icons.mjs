#!/usr/bin/env node
// Genera img/icon-192.png e img/icon-512.png para el PWA, en Node puro (sin
// dependencias): codificador PNG mínimo (RGBA 8-bit, filtro 0 + zlib de Node)
// y dibujo por píxel de un plato con un check — la marca del sitio — dentro
// de la zona segura de íconos maskable (80% central).
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const IMG = join(__dirname, "..", "img");

// ── CRC32 (estándar PNG) ────────────────────────────────────────────────────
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
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  // compression 0, filter 0, interlace 0 (ya en 0 por Buffer.alloc)
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // filtro "none"
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ── Dibujo ──────────────────────────────────────────────────────────────────
const VERDE = [13, 122, 95, 255]; // #0d7a5f
const BLANCO = [255, 255, 255, 255];
const CLARO = [230, 244, 234, 255]; // #e6f4ea

function distSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function dibujar(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const c = size / 2;
  const rPlato = size * 0.36;
  const rInner = size * 0.265;
  const w = size * 0.034; // mitad del grosor del check
  // Vértices del check (en fracción del tamaño), dentro de la zona segura
  const ax = size * 0.335, ay = size * 0.52;
  const bx = size * 0.465, by = size * 0.645;
  const dx2 = size * 0.685, dy2 = size * 0.385;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - c + 0.5, y - c + 0.5);
      let color = VERDE;
      if (d <= rPlato) color = BLANCO;
      if (d <= rInner) color = CLARO;
      if (
        d <= rInner &&
        (distSeg(x, y, ax, ay, bx, by) <= w || distSeg(x, y, bx, by, dx2, dy2) <= w)
      ) {
        color = VERDE;
      }
      const o = (y * size + x) * 4;
      rgba[o] = color[0];
      rgba[o + 1] = color[1];
      rgba[o + 2] = color[2];
      rgba[o + 3] = color[3];
    }
  }
  return rgba;
}

mkdirSync(IMG, { recursive: true });
for (const size of [192, 512]) {
  const png = encodePng(size, size, dibujar(size));
  const file = join(IMG, `icon-${size}.png`);
  writeFileSync(file, png);
  console.log(`icon-${size}.png: ${png.length} bytes`);
}
