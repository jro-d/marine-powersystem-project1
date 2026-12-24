// Hull form: one function, halfBreadth(x, y), defines the whole shell. Every surface, deck, bulkhead,
// room and painted mark is cut from it, so nothing can drift out of line with the plating.
// Metres. x: stern to bow, y: up from the keel, z: port (-) to starboard (+).
import * as THREE from 'three';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

export function makeHull(o) {
  const { L, B, D, T } = o;
  const half = B / 2;
  const propD = o.propD, shaftY = o.shaftY;
  const tipY = shaftY + propD / 2 + 0.8;      // hull clears the propeller above this height
  const knuckleY = T * o.transomY;            // bottom edge of the transom
  const postX = L * o.postX;                  // stern post, just ahead of the propeller

  const xStart = (y) => {
    const q = clamp((y - tipY) / (knuckleY - tipY));
    const rake = y > knuckleY ? -(y - knuckleY) * 0.12 : 0;
    return lerp(postX, 0, q ** 2.3) + rake;
  };
  const stem = (y) => {
    if (y <= T) return o.fp - o.forefoot * (1 - y / T) ** 2.6;
    const q = (y - T) / (D - T);
    return o.fp + o.stemRake * q ** (o.stemPow ?? 1.35);
  };
  const bulb = o.bulb;
  const xEnd = (y) => {
    const s = stem(y);
    if (!bulb) return s;
    const k = 1 - ((y - bulb.y) / bulb.h) ** 2;
    return k > 0 ? Math.max(s, bulb.x + bulb.len * Math.sqrt(k)) : s;
  };

  const halfBreadth = (x, y) => {
    const xs = xStart(y), xe = stem(y);
    let b = 0;
    if (x < xe) {
      const m = smooth((y - tipY * 0.45) / (knuckleY - tipY * 0.45));
      const t = clamp((x - xs) / (L * lerp(o.runLow, o.runHigh, m)));
      const hollow = t * t * (3 - 2 * t), full = 1 - (1 - t) ** 2.3;
      const w0 = 0.018 + (o.transomW - 0.018) * smooth((y - tipY) / (knuckleY - tipY)) ** 1.2;
      const run = w0 + (1 - w0) * lerp(hollow, full, m);
      const h = smooth((y - T * 0.15) / (D * 1.02 - T * 0.15));
      const u = clamp((xe - x) / (L * lerp(o.entLow, o.entHigh, h)));
      const ent = (1 - (1 - u) ** lerp(o.entPowLow ?? 1.75, 2.3, h)) ** lerp(o.entRoundLow ?? 0.95, o.entRoundHigh ?? 0.62, h);
      const f = run * ent;
      b = half * f;
      const R = lerp(o.bilge, T * 0.85, (1 - f) ** 0.8);
      if (y < R) b -= Math.min(R, b * 0.97) * (1 - Math.sqrt(Math.max(0, 1 - ((R - y) / R) ** 2)));
      if (y > D && o.tumble) b *= 1 - o.tumble * ((y - D) / o.rise) ** 2;
    }
    if (bulb) {
      const r = 1 - ((y - bulb.y) / bulb.h) ** 2 - (x > bulb.x ? ((x - bulb.x) / bulb.len) ** 2 : ((bulb.x - x) / (bulb.len * 3.2)) ** 2);
      if (r > 0) { const w = bulb.w * Math.sqrt(r); b = (b ** 3 + w ** 3) ** (1 / 3); }
    }
    return b;
  };

  // Height of the forecastle / bulwark above the main deck.
  const rise = (x) => o.rise * smooth((x - o.riseFrom) / (o.riseTo - o.riseFrom));

  const normal = (x, y, side) => {
    const h = 0.06, xe = xEnd(y), xs = xStart(y);
    const xa = Math.max(xs, x - h), xb = Math.min(xe, x + h);
    const ya = Math.max(0, y - h), yb = y + h;
    const dx = (halfBreadth(xb, y) - halfBreadth(xa, y)) / Math.max(1e-4, xb - xa);
    const dy = (halfBreadth(x, yb) - halfBreadth(x, ya)) / (yb - ya);
    const n = new THREE.Vector3(-dx, -dy, 1).normalize();
    n.z *= side;
    return n;
  };

  // Lofted strake between two heights. yAt(k, x) lets the top edge follow the forecastle rise.
  const strake = (yAt, rows, cols, from) => {
    const pos = [], nor = [], idx = [];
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
  const band = (y0, y1, rows, cols = 260) => strake((k) => lerp(y0, y1, k), rows, cols);
  const forecastle = (rows = 14, cols = 120) => strake((k, x) => o.D + k * rise(x), rows, cols, o.riseFrom);

  // Flat across the ship at height y (a number or a function of x).
  const flat = (yf, x0, x1, inset = 0, n = 160, down = false) => {
    const y = typeof yf === 'function' ? yf : () => yf;
    const pos = [], idx = [];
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
  const sternCap = (y0, y1, rows = 24) => {
    const pos = [], idx = [];
    for (let j = 0; j <= rows; j++) {
      const y = lerp(y0, y1, j / rows), x = xStart(y), b = halfBreadth(x, y);
      pos.push(x, y, -b, x, y, b);
      if (j < rows) { const a = j * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    const g = geom(pos, null, idx); g.computeVertexNormals(); return g;
  };
  const section = (x, y0, y1, inset = 0, n = 40) => {
    const p = [];
    for (let i = 0; i <= n; i++) { const y = lerp(y0, y1, (i / n) ** 1.5); p.push([y, Math.max(0, halfBreadth(x, y) - inset)]); }
    return p;
  };
  const bulkhead = (x, y0, y1, inset = 0.15) => {
    const p = section(x, y0, y1, inset), pos = [], idx = [];
    p.forEach(([y, b], i) => { pos.push(x, y, -b, x, y, b); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } });
    const g = geom(pos, null, idx); g.computeVertexNormals(); return g;
  };
  const lines = (pts) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return g; };
  const poly = (out, pts) => { for (let i = 1; i < pts.length; i++) out.push(...pts[i - 1], ...pts[i]); };
  // The naval architect's lines plan: stations and waterlines on the true surface.
  const linesPlan = (nStations = 44, nWater = 9) => {
    const out = [];
    for (let i = 1; i < nStations; i++) {
      const x = L * i / nStations, top = D + (x > o.riseFrom ? rise(x) : 0);
      for (const s of [1, -1]) poly(out, section(x, 0, top, -0.06, 44).filter(([y]) => x >= xStart(y) && x <= xEnd(y)).map(([y, b]) => [x, y, b * s]));
    }
    for (let j = 1; j < nWater; j++) {
      const y = D * j / nWater, a = xStart(y), b = xEnd(y);
      for (const s of [1, -1]) poly(out, Array.from({ length: 121 }, (_, i) => { const x = lerp(a, b, 0.5 - 0.5 * Math.cos(Math.PI * i / 120)); return [x, y, (i === 120 ? 0 : halfBreadth(x, y) + 0.06) * s]; }));
    }
    return lines(out);
  };
  const profile = () => {
    const out = [], n = 160;
    const up = (f) => poly(out, Array.from({ length: n + 1 }, (_, i) => { const y = D * i / n; return [f(y), y, 0]; }));
    up(xEnd); up(xStart);
    poly(out, [[postX, 0, 0], [xEnd(0), 0, 0]]);
    for (const s of [1, -1]) {
      poly(out, Array.from({ length: n + 1 }, (_, i) => { const x = lerp(xStart(D), xEnd(D), 0.5 - 0.5 * Math.cos(Math.PI * i / n)); return [x, D, (i === n ? 0 : halfBreadth(x, D)) * s]; }));
      poly(out, section(0.01, knuckleY, D).map(([y]) => { const x = xStart(y); return [x, y, halfBreadth(x, y) * s]; }));
    }
    return lines(out);
  };
  // A room that follows the shell, for reserving machinery space.
  const room = (x0, x1, y0, y1, inset, zMax = 1e9) => {
    const nx = 14, ny = 10, pos = [], idx = [], edge = [];
    const w = (x, y) => Math.min(zMax, Math.max(0.05, halfBreadth(x, y) - inset));
    for (const s of [1, -1]) {
      const base = pos.length / 3;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx), y = lerp(y0, y1, j / ny); pos.push(x, y, s * w(x, y)); }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); }
      for (const y of [y0, y1]) poly(edge, Array.from({ length: nx + 1 }, (_, i) => { const x = lerp(x0, x1, i / nx); return [x, y, s * w(x, y)]; }));
      for (const x of [x0, x1]) poly(edge, Array.from({ length: ny + 1 }, (_, j) => { const y = lerp(y0, y1, j / ny); return [x, y, s * w(x, y)]; }));
    }
    for (const x of [x0, x1]) for (const y of [y0, y1]) poly(edge, [[x, y, -w(x, y)], [x, y, w(x, y)]]);
    const quad = (pts) => { const a = pos.length / 3; pts.forEach((p) => pos.push(...p)); idx.push(a, a + 1, a + 2, a, a + 2, a + 3); };
    for (const x of [x0, x1]) for (let j = 0; j < ny; j++) { const a = lerp(y0, y1, j / ny), b = lerp(y0, y1, (j + 1) / ny); quad([[x, a, -w(x, a)], [x, a, w(x, a)], [x, b, w(x, b)], [x, b, -w(x, b)]]); }
    for (const y of [y0, y1]) for (let i = 0; i < nx; i++) { const a = lerp(x0, x1, i / nx), b = lerp(x0, x1, (i + 1) / nx); quad([[a, y, -w(a, y)], [b, y, -w(b, y)], [b, y, w(b, y)], [a, y, w(a, y)]]); }
    const g = geom(pos, null, idx); g.computeVertexNormals();
    return { solid: g, edges: lines(edge) };
  };
  // Paint that lies on the plating (names, marks, thruster grilles).
  const decal = (xc, yc, w, h, side, nx = 40, ny = 14, off = 0.07) => {
    const pos = [], uv = [], nor = [], idx = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = xc + (i / nx - 0.5) * w, y = yc + (j / ny - 0.5) * h;
      const n = normal(x, y, side);
      pos.push(x + n.x * off, y + n.y * off, side * halfBreadth(x, y) + n.z * off);
      nor.push(n.x, n.y, n.z); uv.push(side > 0 ? i / nx : 1 - i / nx, j / ny);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, c = d + 1; side > 0 ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); }
    const g = geom(pos, nor, idx); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
  };
  return { ...o, half, postX, knuckleY, xStart, xEnd, halfBreadth, riseAt: rise, normal, band, forecastle, flat, sternCap, bulkhead, linesPlan, profile, room, decal };
}

function geom(pos, nor, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// Fixed-pitch propeller: skewed, twisted blades of real thickness around a boss.
export function propeller(d, blades = 5) {
  const R = d / 2, pos = [], idx = [], nr = 16, nc = 14, P = d * 0.95;
  for (let k = 0; k < blades; k++) for (const face of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= nr; i++) {
      const r = lerp(0.16, 1, i / nr), rr = r * R;
      const chord = R * 0.78 * Math.sqrt(Math.max(0.0004, 1 - ((r - 0.6) / 0.402) ** 2 * (r > 0.6 ? 1 : 0.35)));
      const pitch = Math.atan2(P, 2 * Math.PI * rr), skew = 0.55 * (r - 0.2) ** 2;
      for (let j = 0; j <= nc; j++) {
        const c = j / nc - 0.5, th = 0.03 * R * (1.25 - r) * Math.sqrt(Math.max(0, 1 - 4 * c * c)) * face;
        const a = 2 * Math.PI * k / blades + skew + (c * chord * Math.cos(pitch) + th * Math.sin(pitch)) / rr;
        pos.push(c * chord * Math.sin(pitch) - th * Math.cos(pitch) - 0.08 * rr, rr * Math.cos(a), rr * Math.sin(a));
      }
    }
    for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { const a = base + i * (nc + 1) + j, b = a + 1, e = a + nc + 1, f = e + 1; face > 0 ? idx.push(a, e, f, a, f, b) : idx.push(a, f, e, a, b, f); }
  }
  const g = geom(pos, null, idx); g.computeVertexNormals(); return g;
}
