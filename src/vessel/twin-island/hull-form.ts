// Hull form: one function, halfBreadth(x, y), defines the whole shell. Every surface, deck, bulkhead,
// room and painted mark is cut from it, so nothing can drift out of line with the plating.
// Metres. x: stern to bow, y: up from the keel, z: port (-) to starboard (+).
import * as THREE from 'three';

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };

type P3 = [number, number, number];
export interface HullSpec {
  L: number; B: number; D: number; T: number; bilge: number;
  /** Shaft line of each skeg: height, distance from the centreline, and the stern post just ahead of the propeller. */
  shaftY: number; shaftZ: number; postX: number;
  /** Afterbody: the bottom rises from the keel at riseX to the transom edge, with a softer bilge than amidships. */
  transomY: number; transomW: number; riseX: number; risePower: number; aftBilge: number;
  entLow: number; entHigh: number;
  fp: number; forefoot: number; stemRake: number; rise: number; riseFrom: number; riseTo: number;
  bulb: { x: number; len: number; y: number; h: number; w: number };
}
export type Hull = ReturnType<typeof makeHull>;

export function makeHull(o: HullSpec) {
  const { L, B, D, T } = o;
  const half = B / 2;
  const { shaftY, shaftZ, postX, riseX } = o;
  const knuckleY = T * o.transomY;            // bottom edge of the transom

  /** Height of the hull bottom above the keel at x: flat amidships, rising to the transom aft. */
  const bottom = (x: number) => x >= riseX ? 0 : knuckleY * (1 - Math.max(0, x) / riseX) ** o.risePower;
  const xStart = (y: number) => y > knuckleY ? -(y - knuckleY) * 0.12 : riseX * (1 - (Math.max(0, y) / knuckleY) ** (1 / o.risePower));
  const stem = (y: number) => {
    if (y <= T) return o.fp - o.forefoot * (1 - y / T) ** 2.6;
    const q = (y - T) / (D - T);
    return o.fp + o.stemRake * q ** 1.35;
  };
  const bulb = o.bulb;
  const xEnd = (y: number) => {
    const s = stem(y);
    const k = 1 - ((y - bulb.y) / bulb.h) ** 2;
    return k > 0 ? Math.max(s, bulb.x + bulb.len * Math.sqrt(k)) : s;
  };

  const halfBreadth = (x: number, y: number) => {
    const xe = stem(y), up = y - bottom(x);
    if (up < -0.02) return 0;
    let b = 0;
    if (x < xe) {
      const run = o.transomW + (1 - o.transomW) * (1 - (1 - clamp(x / (L * 0.3))) ** 2.2);
      const h = smooth((y - T * 0.15) / (D * 1.02 - T * 0.15));
      const u = clamp((xe - x) / (L * lerp(o.entLow, o.entHigh, h)));
      const ent = (1 - (1 - u) ** lerp(1.75, 2.3, h)) ** lerp(0.95, 0.62, h);
      b = half * run * ent;
      const R = Math.max(lerp(o.bilge, T * 0.85, (1 - ent) ** 0.8), lerp(o.bilge, o.aftBilge, smooth(1 - x / (L * 0.36))));
      if (up < R) b -= Math.min(R, b * 0.97) * (1 - Math.sqrt(Math.max(0, 1 - ((R - Math.max(0, up)) / R) ** 2)));
    }
    {
      const r = 1 - ((y - bulb.y) / bulb.h) ** 2 - (x > bulb.x ? ((x - bulb.x) / bulb.len) ** 2 : ((bulb.x - x) / (bulb.len * 3.2)) ** 2);
      if (r > 0) { const w = bulb.w * Math.sqrt(r); b = (b ** 3 + w ** 3) ** (1 / 3); }
    }
    return b;
  };

  // One skeg, around its shaft line: half-thickness at (x, y), with a boss round the shaft and a fillet under the hull.
  const skegHalf = (x: number, y: number) => {
    const a = smooth((x - postX) / 38), plate = lerp(0.45, 2.6, a), r = lerp(1.35, 3, a);
    const boss = r * Math.sqrt(Math.max(0, 1 - ((y - shaftY) / r) ** 2));
    const foot = y < 1.4 ? Math.sqrt(Math.max(0, 1 - (1 - y / 1.4) ** 2)) : 1;
    return Math.cbrt(plate ** 3 + boss ** 3) * lerp(0.2, 1, foot) + 1.6 * smooth(1 - (bottom(x) - y) / 3);
  };
  /** Aft edge of the skeg: vertical at the stern post, cut away below the shaft. */
  const skegAft = (y: number) => postX + Math.max(0, shaftY - 2.2 - y) * 0.9;
  const skeg = (side: number, rows = 34, cols = 48) => {
    const pos: number[] = [], idx: number[] = [], top = bottom(postX), zc = side * shaftZ;
    for (const s of [1, -1]) {
      const base = pos.length / 3;
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
        const y = top * j / rows, x = lerp(skegAft(y), Math.max(skegAft(y), xStart(y)) + 2.5, i / cols);
        pos.push(x, y, zc + s * skegHalf(x, y));
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const a = base + j * (cols + 1) + i, b = a + 1, d = a + cols + 1, c = d + 1;
        s > 0 ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c);
      }
    }
    // Aft edge and sole
    const other = (rows + 1) * (cols + 1);
    for (let j = 0; j < rows; j++) { const a = j * (cols + 1), d = a + cols + 1; idx.push(a, d, other + a, d, other + d, other + a); }
    for (let i = 0; i < cols; i++) idx.push(i, other + i, i + 1, i + 1, other + i, other + i + 1);
    const g = geom(pos, null, idx); g.computeVertexNormals(); return g;
  };

  // Height of the forecastle / bulwark above the main deck.
  const rise = (x: number) => o.rise * smooth((x - o.riseFrom) / (o.riseTo - o.riseFrom));

  const normal = (x: number, y: number, side: number) => {
    const h = 0.06, xe = xEnd(y), xs = xStart(y);
    const xa = Math.max(xs, x - h), xb = Math.min(xe, x + h);
    const ya = Math.max(bottom(x), y - h), yb = y + h;
    const dx = (halfBreadth(xb, y) - halfBreadth(xa, y)) / Math.max(1e-4, xb - xa);
    const dy = (halfBreadth(x, yb) - halfBreadth(x, ya)) / (yb - ya);
    const n = new THREE.Vector3(-dx, -dy, 1).normalize();
    n.z *= side;
    return n;
  };

  // Lofted strake between two heights. yAt(k, x) lets the top edge follow the forecastle rise.
  const strake = (yAt: (k: number, x: number) => number, rows: number, cols: number, from?: number) => {
    const pos: number[] = [], nor: number[] = [], idx: number[] = [];
    for (const side of [1, -1]) {
      const base = pos.length / 3;
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
        const s = i / cols;
        const g = from === undefined ? 0.5 - 0.5 * Math.cos(Math.PI * s) : Math.sin(Math.PI * s / 2);
        let y = yAt(j / rows, L * 0.5), x = 0;
        for (let it = 0; it < 8; it++) {
          x = lerp(from ?? xStart(y), xEnd(y), g);
          y = yAt(j / rows, x);
        }
        const z = i === cols ? 0 : halfBreadth(x, y);
        pos.push(x, y, z * side);
        const n = normal(i === cols ? x - 0.01 : x, y, side);
        nor.push(n.x, n.y, n.z);
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const a = base + j * (cols + 1) + i, b = a + 1, d = a + cols + 1, c = d + 1;
        side > 0 ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c);
      }
    }
    return geom(pos, nor, idx);
  };
  const band = (y0: number, y1: number, rows: number, cols = 260) => strake((k) => lerp(y0, y1, k), rows, cols);
  const forecastle = (rows = 14, cols = 120) => strake((k, x) => o.D + k * rise(x), rows, cols, o.riseFrom);

  // Flat across the ship at height y (a number or a function of x).
  const flat = (yf: number | ((x: number) => number), x0: number, x1: number, inset = 0, n = 160, down = false) => {
    const y = typeof yf === 'function' ? yf : () => yf;
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const s = 0.5 - 0.5 * Math.cos(Math.PI * i / n);
      const x = lerp(x0, x1, s), yy = y(x);
      const b = Math.max(0, halfBreadth(x, yy) - inset);
      pos.push(x, yy, -b, x, yy, b);
      if (i < n) { const a = i * 2; down ? idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = geom(pos, null, idx); g.computeVertexNormals(); return g;
  };
  // Aft closing surface (counter + transom).
  const sternCap = (y0: number, y1: number, rows = 24) => {
    const pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= rows; j++) {
      const y = lerp(y0, y1, j / rows), x = xStart(y), b = halfBreadth(x, y);
      pos.push(x, y, -b, x, y, b);
      if (j < rows) { const a = j * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    const g = geom(pos, null, idx); g.computeVertexNormals(); return g;
  };
  const section = (x: number, y0: number, y1: number, inset = 0, n = 40) => {
    const p: [number, number][] = [];
    for (let i = 0; i <= n; i++) { const y = lerp(y0, y1, (i / n) ** 1.5); p.push([y, Math.max(0, halfBreadth(x, y) - inset)]); }
    return p;
  };
  const bulkhead = (x: number, y0: number, y1: number, inset = 0.15) => {
    const p = section(x, Math.max(y0, bottom(x) + 0.05), y1, inset), pos: number[] = [], idx: number[] = [];
    p.forEach(([y, b], i) => { pos.push(x, y, -b, x, y, b); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } });
    const g = geom(pos, null, idx); g.computeVertexNormals(); return g;
  };
  const lines = (pts: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return g; };
  const poly = (out: number[], pts: P3[]) => { for (let i = 1; i < pts.length; i++) out.push(...pts[i - 1], ...pts[i]); };
  // The naval architect's lines plan: stations and waterlines on the true surface.
  const linesPlan = (nStations = 44, nWater = 9) => {
    const out: number[] = [];
    for (let i = 1; i < nStations; i++) {
      const x = L * i / nStations, top = D + (x > o.riseFrom ? rise(x) : 0);
      for (const s of [1, -1]) poly(out, [[x, bottom(x), 0], ...section(x, bottom(x), top, -0.06, 44).filter(([y]) => x <= xEnd(y)).map(([y, b]): P3 => [x, y, b * s])]);
    }
    for (let j = 1; j < nWater; j++) {
      const y = D * j / nWater, a = xStart(y), b = xEnd(y);
      for (const s of [1, -1]) poly(out, [[a, y, 0], ...Array.from({ length: 121 }, (_, i): P3 => { const x = lerp(a, b, 0.5 - 0.5 * Math.cos(Math.PI * i / 120)); return [x, y, (i === 120 ? 0 : halfBreadth(x, y) + 0.06) * s]; })]);
    }
    return lines(out);
  };
  const profile = () => {
    const out: number[] = [], n = 160;
    const up = (f: (y: number) => number) => poly(out, Array.from({ length: n + 1 }, (_, i): P3 => { const y = D * i / n; return [f(y), y, 0]; }));
    up(xEnd); up(xStart);
    poly(out, [[riseX, 0, 0], [xEnd(0), 0, 0]]);
    for (const s of [1, -1]) {
      const z = s * shaftZ;
      poly(out, [...Array.from({ length: 41 }, (_, i): P3 => { const y = bottom(postX) * (1 - i / 40); return [skegAft(y), y, z]; }), [riseX, 0, z]]);
    }
    for (const s of [1, -1]) {
      poly(out, Array.from({ length: n + 1 }, (_, i): P3 => { const x = lerp(xStart(D), xEnd(D), 0.5 - 0.5 * Math.cos(Math.PI * i / n)); return [x, D, (i === n ? 0 : halfBreadth(x, D)) * s]; }));
      poly(out, section(0.01, knuckleY, D).map(([y]): P3 => { const x = xStart(y); return [x, y, halfBreadth(x, y) * s]; }));
    }
    return lines(out);
  };
  // A room that follows the shell, for reserving machinery space.
  const room = (x0: number, x1: number, y0: number, y1: number, inset: number, side = 0) => {
    const nx = 14, ny = 10, pos: number[] = [], idx: number[] = [], edge: number[] = [];
    const w = (x: number, y: number) => Math.max(0.05, halfBreadth(x, y) - inset);
    // Outer face on each side; a one-sided room closes near the centreline instead.
    const face = (s: number, x: number, y: number) => (side && s !== side ? side * 0.4 : s * w(x, y));
    for (const s of [1, -1]) {
      const base = pos.length / 3;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx), y = lerp(y0, y1, j / ny); pos.push(x, y, face(s, x, y)); }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); }
      for (const y of [y0, y1]) poly(edge, Array.from({ length: nx + 1 }, (_, i): P3 => { const x = lerp(x0, x1, i / nx); return [x, y, face(s, x, y)]; }));
      for (const x of [x0, x1]) poly(edge, Array.from({ length: ny + 1 }, (_, j): P3 => { const y = lerp(y0, y1, j / ny); return [x, y, face(s, x, y)]; }));
    }
    for (const x of [x0, x1]) for (const y of [y0, y1]) poly(edge, [[x, y, face(-1, x, y)], [x, y, face(1, x, y)]]);
    const quad = (pts: P3[]) => { const a = pos.length / 3; pts.forEach((p) => pos.push(...p)); idx.push(a, a + 1, a + 2, a, a + 2, a + 3); };
    for (const x of [x0, x1]) for (let j = 0; j < ny; j++) { const a = lerp(y0, y1, j / ny), b = lerp(y0, y1, (j + 1) / ny); quad([[x, a, face(-1, x, a)], [x, a, face(1, x, a)], [x, b, face(1, x, b)], [x, b, face(-1, x, b)]]); }
    for (const y of [y0, y1]) for (let i = 0; i < nx; i++) { const a = lerp(x0, x1, i / nx), b = lerp(x0, x1, (i + 1) / nx); quad([[a, y, face(-1, a, y)], [b, y, face(-1, b, y)], [b, y, face(1, b, y)], [a, y, face(1, a, y)]]); }
    const g = geom(pos, null, idx); g.computeVertexNormals();
    return { solid: g, edges: lines(edge) };
  };
  // Paint that lies on the plating (names, marks, thruster grilles).
  const decal = (xc: number, yc: number, w: number, h: number, side: number, nx = 40, ny = 14, off = 0.07) => {
    const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = xc + (i / nx - 0.5) * w, y = yc + (j / ny - 0.5) * h;
      const n = normal(x, y, side);
      pos.push(x + n.x * off, y + n.y * off, side * halfBreadth(x, y) + n.z * off);
      nor.push(n.x, n.y, n.z); uv.push(side > 0 ? i / nx : 1 - i / nx, j / ny);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, c = d + 1; side > 0 ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); }
    const g = geom(pos, nor, idx); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
  };
  return { ...o, half, knuckleY, bottom, skeg, xStart, xEnd, halfBreadth, riseAt: rise, normal, band, forecastle, flat, sternCap, bulkhead, linesPlan, profile, room, decal };
}

function geom(pos: number[], nor: number[] | null, idx: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

