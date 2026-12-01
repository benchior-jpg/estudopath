// Gera build/icon.ico (16/32/48/256 px, PNG embutido) a partir do mesmo desenho de
// public/icons/icon.svg (broto branco sobre quadrado verde), só com Node.js padrão.
// Uso: node scripts/generate-icon.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const BG = [0x58, 0xcc, 0x02];
const FG = [0xff, 0xff, 0xff];
const STROKE = 17; // metade do stroke-width 34 do SVG (coordenadas 512×512)

/** Achata uma sequência de cúbicas (pontos absolutos) num polígono. */
function flatten(start, curves, steps = 48) {
  const pts = [start];
  let p0 = start;
  for (const [c1, c2, p3] of curves) {
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      pts.push([
        u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1],
      ]);
    }
    p0 = p3;
  }
  return pts;
}

const leafLeft = flatten([256, 268], [
  [[256, 204], [210, 162], [138, 162]],
  [[138, 232], [184, 274], [256, 268]],
]);
const leafRight = flatten([256, 236], [
  [[256, 164], [306, 116], [384, 116]],
  [[384, 194], [334, 242], [256, 236]],
]);
const lines = [
  [[256, 392], [256, 236]],
  [[168, 392], [344, 392]],
];

function segDist(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

function inPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function nearPolygon(px, py, pts) {
  for (let i = 0; i < pts.length - 1; i++) if (segDist(px, py, pts[i], pts[i + 1]) <= STROKE) return true;
  return false;
}

function inRoundRect(px, py, size = 512, r = 112) {
  const cx = Math.max(r, Math.min(size - r, px));
  const cy = Math.max(r, Math.min(size - r, py));
  return px >= 0 && py >= 0 && px <= size && py <= size && Math.hypot(px - cx, py - cy) <= r;
}

function isForeground(x, y) {
  if (lines.some(([a, b]) => segDist(x, y, a, b) <= STROKE)) return true;
  if (y < 100 || y > 290) return false; // fora das folhas
  return [leafLeft, leafRight].some((leaf) => inPolygon(x, y, leaf) || nearPolygon(x, y, leaf));
}

/** RGBA com 4×4 amostras por pixel. */
function render(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = 512 / size;
  const N = 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let bg = 0;
      let fg = 0;
      for (let sy = 0; sy < N; sy++) {
        for (let sx = 0; sx < N; sx++) {
          const px = (x + (sx + 0.5) / N) * scale;
          const py = (y + (sy + 0.5) / N) * scale;
          if (!inRoundRect(px, py)) continue;
          if (isForeground(px, py)) fg++;
          else bg++;
        }
      }
      const cover = bg + fg;
      const i = (y * size + x) * 4;
      if (cover === 0) continue;
      for (let c = 0; c < 3; c++) rgba[i + c] = Math.round((BG[c] * bg + FG[c] * fg) / cover);
      rgba[i + 3] = Math.round((255 * cover) / (N * N));
    }
  }
  return rgba;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** ICONDIR + ICONDIRENTRY[] + PNGs (formato aceito pelo Windows Vista+ e pelo electron-builder). */
function encodeIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // tipo: ícone
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + images.length * 16;
  const entries = images.map(({ size, png }) => {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e.writeUInt16LE(1, 4); // planos
    e.writeUInt16LE(32, 6); // bpp
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += png.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

const images = [16, 32, 48, 256].map((size) => ({ size, png: encodePng(size, render(size)) }));
mkdirSync("build", { recursive: true });
writeFileSync("build/icon.ico", encodeIco(images));
console.log("build/icon.ico gerado (16, 32, 48, 256 px).");
