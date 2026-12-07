// Static poster frame for every product: public/models/poster/<id>.png. Runs in "prebuild" after precompute-meshes.ts and reads the meshes it wrote.
// A tiny software rasteriser (orthographic, z-buffer, flat shading, 2x supersampling) drawn from the real print meshes, so a card shows
// the actual part, with no 3D library on the page. Transparent background: works in light and dark. Kits show their printed parts laid out.
// A product with no mesh file gets no poster (the card shows an icon tile). This script never fails the build.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { decodeMesh } from '../src/lib/meshCache.ts';
import { meshKeys, productIds } from '../src/lib/productData.ts';

const root = path.resolve(import.meta.dirname, '../public/models');
const built = path.join(root, 'built');
const out = path.join(root, 'poster');
const W = 640, H = 480, S = 2;

function png(rgba: Uint8Array, w: number, h: number): Buffer {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** Lay the meshes out on a grid, centred on the origin. Returns one flat triangle array (9 floats each). */
function layout(meshes: Float32Array[]): Float32Array {
  const boxes = meshes.map((m) => {
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < m.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], m[i + a]); mx[a] = Math.max(mx[a], m[i + a]); }
    return { mn, mx };
  });
  const cell = Math.max(...boxes.flatMap((b) => [b.mx[0] - b.mn[0], b.mx[1] - b.mn[1]])) * 1.15;
  const cols = Math.ceil(Math.sqrt(meshes.length));
  const total = meshes.reduce((n, m) => n + m.length, 0);
  const res = new Float32Array(total);
  let o = 0;
  meshes.forEach((m, k) => {
    const b = boxes[k];
    const dx = (k % cols) * cell - (b.mn[0] + b.mx[0]) / 2, dy = Math.floor(k / cols) * cell - (b.mn[1] + b.mx[1]) / 2, dz = -b.mn[2];
    for (let i = 0; i < m.length; i += 3) { res[o++] = m[i] + dx; res[o++] = m[i + 1] + dy; res[o++] = m[i + 2] + dz; }
  });
  return res;
}

function render(tris: Float32Array): Uint8Array {
  const yaw = (-35 * Math.PI) / 180, el = (30 * Math.PI) / 180;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), ce = Math.cos(el), se = Math.sin(el);
  const n = tris.length / 3;
  const P = new Float32Array(n * 3); // screen x, screen y (up), depth (bigger = nearer)
  const N = new Float32Array(n * 3); // normals in the same turned frame
  const rot = (x: number, y: number, z: number): [number, number, number] => [x * cy - y * sy, x * sy + y * cy, z];
  let cx = 0, cyy = 0, cz = 0;
  for (let i = 0; i < n; i++) { cx += tris[i * 3]; cyy += tris[i * 3 + 1]; cz += tris[i * 3 + 2]; }
  cx /= n; cyy /= n; cz /= n;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = rot(tris[i * 3] - cx, tris[i * 3 + 1] - cyy, tris[i * 3 + 2] - cz);
    P[i * 3] = x; P[i * 3 + 1] = y * se + z * ce; P[i * 3 + 2] = -y * ce + z * se;
    const j = i * 3;
    N[j] = x; N[j + 1] = y; N[j + 2] = z; // temp: turned positions, normals computed per triangle below
  }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]); }
  const k = Math.min((W * S * 0.84) / (x1 - x0), (H * S * 0.84) / (y1 - y0));
  const ox = (W * S) / 2 - ((x0 + x1) / 2) * k, oy = (H * S) / 2 + ((y0 + y1) / 2) * k;
  const w = W * S, h = H * S;
  const zb = new Float32Array(w * h).fill(-1e30);
  const col = new Uint8Array(w * h * 3);
  const L = (() => { const v = [-0.45, -0.55, 0.7]; const m = Math.hypot(...v); return v.map((a) => a / m); })();
  for (let t = 0; t < n; t += 3) {
    const a = t * 3, b = a + 3, c = a + 6;
    const ux = N[b] - N[a], uy = N[b + 1] - N[a + 1], uz = N[b + 2] - N[a + 2], vx = N[c] - N[a], vy = N[c + 1] - N[a + 1], vz = N[c + 2] - N[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
    // camera looks along (0, ce, -se); flip so the normal faces it, then light from the upper left
    const facing = ny * -ce + nz * se; if (facing < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const lam = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
    const sh = 0.32 + 0.68 * lam;
    const r = Math.round(58 + 150 * sh), g = Math.round(62 + 150 * sh), bl = Math.round(120 + 120 * sh);
    const sx = [0, 1, 2].map((q) => ox + P[(t + q) * 3] * k), sY = [0, 1, 2].map((q) => oy - P[(t + q) * 3 + 1] * k), sz = [0, 1, 2].map((q) => P[(t + q) * 3 + 2]);
    const minx = Math.max(0, Math.floor(Math.min(...sx))), maxx = Math.min(w - 1, Math.ceil(Math.max(...sx)));
    const miny = Math.max(0, Math.floor(Math.min(...sY))), maxy = Math.min(h - 1, Math.ceil(Math.max(...sY)));
    const den = (sY[1] - sY[2]) * (sx[0] - sx[2]) + (sx[2] - sx[1]) * (sY[0] - sY[2]);
    if (Math.abs(den) < 1e-9) continue;
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5, py = y + 0.5;
      const l1 = ((sY[1] - sY[2]) * (px - sx[2]) + (sx[2] - sx[1]) * (py - sY[2])) / den;
      const l2 = ((sY[2] - sY[0]) * (px - sx[2]) + (sx[0] - sx[2]) * (py - sY[2])) / den;
      const l3 = 1 - l1 - l2;
      if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue;
      const z = l1 * sz[0] + l2 * sz[1] + l3 * sz[2];
      const idx = y * w + x;
      if (z > zb[idx]) { zb[idx] = z; col[idx * 3] = r; col[idx * 3 + 1] = g; col[idx * 3 + 2] = bl; }
    }
  }
  const o = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let cnt = 0, r = 0, g = 0, b = 0;
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) { const i = (y * S + dy) * w + x * S + dx; if (zb[i] > -1e29) { cnt++; r += col[i * 3]; g += col[i * 3 + 1]; b += col[i * 3 + 2]; } }
    const q = (y * W + x) * 4;
    if (cnt) { o[q] = r / cnt; o[q + 1] = g / cnt; o[q + 2] = b / cnt; o[q + 3] = Math.round((255 * cnt) / (S * S)); }
  }
  return o;
}

// no wipe: the committed posters stay when a mesh did not build on this machine (a new or changed mesh overwrites its file)
mkdirSync(out, { recursive: true });
let made = 0;
const t0 = Date.now();
for (const id of productIds()) {
  try {
    const meshes = meshKeys(id).slice(0, 12).flatMap((key) => {
      const f = path.join(built, `${key}.bin`);
      if (!existsSync(f)) return [];
      const b = readFileSync(f);
      const m = decodeMesh(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
      return m ? [m] : [];
    });
    if (!meshes.length) continue;
    writeFileSync(path.join(out, `${id}.png`), png(render(layout(meshes)), W, H));
    made++;
  } catch (e) { console.warn(`posters: ${id} skipped (${e instanceof Error ? e.message : e})`); }
}
console.log(`posters: ${made} images, ${Date.now() - t0} ms`);
