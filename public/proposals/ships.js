// The three proposals. Dimensions in metres.
import * as THREE from 'three';
import { makeHull, propeller, lerp, clamp } from './hull-form.js';
import { Ship, paintDecal } from './kit.js';

const BOX_L = 12.19, BOX_W = 2.44, BOX_H = 2.6, ROW = 2.52, BAY = 14.6;
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export const TINT = { propulsion: 0xb23a2a, distribution: 0x1f5fae, auxiliary: 0x0f7d74, emergency: 0xd9730d };

function foil(chord, thick, height) {
  const top = [], bot = [];
  for (let i = 0; i <= 24; i++) {
    const c = 0.5 - 0.5 * Math.cos(Math.PI * i / 24);
    const t = 5 * thick * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
    top.push(new THREE.Vector2(-c * chord, t * chord)); bot.unshift(new THREE.Vector2(-c * chord, -t * chord));
  }
  const g = new THREE.ExtrudeGeometry(new THREE.Shape([...top, ...bot.slice(1, -1)]), { depth: height, bevelEnabled: false, curveSegments: 1 });
  return g.rotateX(-Math.PI / 2);
}

function buildHull(s, h, cfg) {
  const wl = h.T, st = cfg.stripeH ?? 0.9, dark = '#fff';
  s.mats.topsides[0].side = THREE.DoubleSide;
  s.mesh('under', h.band(0, wl, 70));
  s.mesh('stripe', h.band(wl, wl + st, 3));
  s.mesh('topsides', h.band(wl + st, h.D, 26));
  s.mesh('topsides', h.forecastle());
  s.mesh('under', h.flat(0, h.postX, h.xEnd(0), 0, 160, true));
  s.mesh('under', h.sternCap(0, wl));
  s.mesh('stripe', h.sternCap(wl, wl + st, 2));
  s.mesh('topsides', h.sternCap(wl + st, h.D, 6));
  const top = (x) => h.D + Math.max(0, h.riseAt(x) - (cfg.whaleback ? 0 : 1.3));
  const endX = (() => { let x = h.xEnd(h.D); for (let i = 0; i < 6; i++) x = h.xEnd(top(x)); return x; })();
  s.mesh(cfg.whaleback ? 'house' : 'deck', h.flat(top, h.xStart(h.D), endX - 0.02, 0.05, 300));
  if (cfg.whaleback) s.mesh('deck', h.flat(h.D + 0.03, h.xStart(h.D), h.riseFrom + 4, 0.05, 200));

  // Stern gear
  const px = h.postX - h.propD * 0.2;
  const p = propeller(h.propD, cfg.blades ?? 5); p.translate(px, h.shaftY, 0);
  s.mats.bronze[0].side = THREE.DoubleSide;
  s.mesh('bronze', p);
  s.ball('bronze', px - h.propD * 0.03, h.shaftY, 0, h.propD * 0.13, h.propD * 0.09, h.propD * 0.09);
  s.ball('under', h.postX + h.propD * 0.55, h.shaftY, 0, h.propD * 0.72, h.propD * 0.13, h.propD * 0.13);
  const rx = px - h.propD * 0.2, chord = h.propD * 0.72;
  let ry = h.tipTop ?? h.shaftY; while (h.xStart(ry) > rx - chord * 0.45 && ry < h.knuckleY) ry += 0.05;
  const rud = foil(chord, 0.17, ry - 1.6 + 1.2); rud.translate(rx, 1.6, 0);
  s.mesh('under', rud);
  s.tube('bronze', [px, h.shaftY, 0], [cfg.shaftTo, h.shaftY, 0], h.propD * 0.045);

  // Bilge keels
  for (const z of [-1, 1]) {
    const xm = h.L * 0.5, y = h.bilge * 0.3, b = h.halfBreadth(xm, y);
    s.box('under', xm, y - 0.15, z * (b + 0.15), h.L * 0.3, 0.12, 0.9, { rotY: 0 });
  }
  // Painted marks
  const text = (t, weight = 800, stretch = 1) => (g, w, hh) => { g.fillStyle = dark; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${weight} ${hh * 0.8}px "Archivo Expanded", Archivo, Arial, sans-serif`; g.fillText(t, w / 2, hh * 0.54, w * 0.96); };
  const thr = (g, w, hh) => { g.fillStyle = '#20262a'; g.beginPath(); g.arc(w / 2, hh / 2, w * 0.47, 0, 7); g.fill(); g.strokeStyle = '#8d969b'; g.lineWidth = w * 0.035; for (let i = 1; i < 6; i++) { const y = hh * i / 6, r = Math.sqrt(Math.max(0, 0.45 ** 2 - (i / 6 - 0.5) ** 2)) * w; g.beginPath(); g.moveTo(w / 2 - r, y); g.lineTo(w / 2 + r, y); g.stroke(); } g.strokeStyle = '#e9ecec'; g.beginPath(); g.arc(w / 2, hh / 2, w * 0.47, 0, 7); g.stroke(); };
  const marks = (g, w, hh) => { g.fillStyle = '#fff'; g.font = `700 ${hh / 22}px Arial`; g.textAlign = 'center'; for (let i = 0; i < 11; i++) g.fillText(String(Math.round(wl + 1) - i), w / 2, hh * (i + 0.8) / 11); };
  const pocket = (g, w, hh) => { g.fillStyle = 'rgba(12,18,22,.75)'; g.beginPath(); g.roundRect(w * 0.12, hh * 0.05, w * 0.76, hh * 0.9, w * 0.2); g.fill(); g.strokeStyle = '#c4cbce'; g.lineWidth = w * 0.09; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, hh * 0.16); g.lineTo(w / 2, hh * 0.78); g.moveTo(w * 0.27, hh * 0.52); g.quadraticCurveTo(w * 0.28, hh * 0.8, w / 2, hh * 0.8); g.quadraticCurveTo(w * 0.72, hh * 0.8, w * 0.73, hh * 0.52); g.stroke(); };
  for (const side of [1, -1]) {
    const n = cfg.name; paintDecal(s, h.decal(n.x, n.y, n.w, n.w / 11, side), 1408, 128, text('ASCEND MARINER'));
    if (cfg.livery) { const v = cfg.livery; paintDecal(s, h.decal(v.x, v.y, v.w, v.w / 7, side, 80, 10), 1792, 256, text('ASCEND', 900), 0.35); }
    for (const x of cfg.thrusters) paintDecal(s, h.decal(x, cfg.thrusterY, 3.8, 3.8, side, 24, 24), 256, 256, thr);
    for (const x of cfg.marks) paintDecal(s, h.decal(x, wl - 4, 1.4, 11, side, 4, 30), 64, 512, marks);
    paintDecal(s, h.decal(cfg.anchor.x, cfg.anchor.y, 4.2, 5.6, side, 16, 20), 192, 256, pocket);
  }

  // Bulwark-line rail along the open deck
  for (const z of [1, -1]) {
    const pts = []; const x1 = h.riseFrom + 3;
    for (let i = 0; i <= 90; i++) { const x = lerp(h.xStart(h.D) + 0.3, x1, i / 90); pts.push([x, h.D, z * (h.halfBreadth(x, h.D) - 0.25)]); }
    s.rail(pts, 1.2, 3);
  }
  const sx = h.xStart(h.D) + 0.3, sb = h.halfBreadth(sx, h.D) - 0.25; s.rail([[sx, h.D, -sb], [sx, h.D, sb]]);

  // Translucent view: the lines plan and the structure
  s.lines(h.linesPlan(), 0.13);
  s.lines(h.profile(), 0.75);
  const TT = 2.2;
  s.mesh('inner', h.flat(TT, h.postX + 14, h.L * 0.93, 0.4));
  for (const x of cfg.bulkheads) s.mesh('bulkhead', h.bulkhead(x, 0.1, h.D));
}

function winch(s, x, y, z) {
  s.tube('steel', [x, y + 1.3, z - 1.8], [x, y + 1.3, z + 1.8], 0.75); s.box('dark', x, y + 0.35, z, 2.4, 0.7, 4.6);
  for (const d of [-1.9, 0, 1.9]) s.tube('steel', [x, y + 1.3, z + d - 0.08], [x, y + 1.3, z + d + 0.08], 1.15);
  s.box('accent', x + 0.2, y + 1.1, z + 3, 1.4, 1.4, 1.3);
}
function bollards(s, x, y, z) { for (const d of [-0.8, 0.8]) s.tube('dark', [x + d, y, z], [x + d, y + 1.1, z], 0.32); }
function foreDeck(s, h, x, { mast = true } = {}) {
  const y = h.D + h.rise - 1.3;
  for (const z of [-5.5, 5.5]) { winch(s, x, y, z); bollards(s, x + 9, y, z * 0.9); bollards(s, x - 7, y, z * 1.7); }
  if (mast) { const mx = x - 7; s.tube('house', [mx, y, 0], [mx, y + 15, 0], 0.5); s.tube('house', [mx, y + 11, -2.4], [mx, y + 11, 2.4], 0.16); s.box('house', mx + 0.5, y + 11.2, 0, 1.6, 0.2, 2.4); s.ball('accent', mx, y + 15.2, 0, 0.35); }
}
function aftDeck(s, h) { const x = 6, b = h.halfBreadth(x, h.D) - 5; for (const z of [-b, -b * 0.35, b * 0.35, b]) winch(s, x, h.D, z); }

function windowsOn(s, x0, x1, w, y, { front = true, aft = true, pitch = 2.7 } = {}) {
  const nz = Math.floor((w - 3) / pitch), nx = Math.floor((x1 - x0 - 2) / pitch);
  for (let i = 0; i <= nz; i++) { const z = (i - nz / 2) * pitch; if (front) s.box('window', x1 + 0.03, y, z, 0.1, 0.85, 1); if (aft && i % 2 === 0) s.box('window', x0 - 0.03, y, z, 0.1, 0.85, 0.8); }
  for (let i = 0; i <= nx; i++) { const x = (x0 + x1) / 2 + (i - nx / 2) * pitch; for (const z of [-1, 1]) s.box('window', x, y, z * (w / 2 + 0.03), 0.95, 0.85, 0.1); }
}
function house(s, { x0, x1, w, y0, decks, dh = 3.05, wing, sideWalk = true, boats = true }) {
  let y = y0;
  for (let i = 0; i < decks; i++, y += dh) {
    s.block('house', x0, x1, y, y + dh - 0.22, w, { edge: true });
    s.block('house', x0 - (sideWalk ? 1.6 : 0.3), x1 + 0.3, y + dh - 0.22, y + dh, w + (sideWalk ? 2.4 : 0.4));
    windowsOn(s, x0, x1, w, y + 1.6);
    if (sideWalk && i < decks - 1) s.rail([[x0 - 1.5, y + dh, w / 2 + 1.1], [x0 - 1.5, y + dh, -w / 2 - 1.1]], 1.1, 2.6);
  }
  // Outside stairs on the after face
  for (let i = 1; i < decks; i++) { const yy = y0 + i * dh, z0 = (i % 2 ? 1 : -1); s.tube('steel', [x0 - 0.9, yy, w * 0.3 + z0 * 2], [x0 - 0.9, yy + dh, w * 0.3 - z0 * 2], 0.14); }
  // Navigation bridge: full-beam wings, one unbroken window line
  const bx0 = x0 + 1, bx1 = x1 + 1.6, bh = 3.6, half = wing / 2;
  s.block('house', bx1 - 6.5, bx1, y, y + 1.15, wing, { edge: true });
  s.block('house', bx0, bx1 - 0.6, y, y + bh, w * 0.78, { edge: true });
  s.block('window', bx1 - 6.35, bx1 - 0.12, y + 1.15, y + 2.75, wing - 0.3);
  s.block('house', bx1 - 6.7, bx1 + 0.35, y + 2.75, y + bh, wing + 0.3, { edge: true });
  const nm = Math.floor(wing / 2.3); for (let i = 0; i <= nm; i++) { const z = (i / nm - 0.5) * (wing - 0.35); s.box('house', bx1 - 0.06, y + 1.95, z, 0.16, 1.7, 0.16); s.box('house', bx1 - 6.4, y + 1.95, z, 0.16, 1.7, 0.16); }
  s.block('accent', bx1 - 6.75, bx1 + 0.4, y + 2.95, y + 3.3, wing + 0.4);
  for (const z of [-1, 1]) for (const x of [bx1 - 1, bx1 - 5.5]) s.tube('house', [x, y, z * (half - 3)], [x, y - 5, z * (w / 2 - 0.2)], 0.28);
  y += bh;
  s.railRect(bx0 + 0.4, bx1 - 0.4, y, w * 0.76);
  // Mast, radars, satellite domes
  const mx = (bx0 + bx1) / 2 - 1.5;
  for (const z of [-1.5, 1.5]) s.tube('house', [mx - 1, y, z * 1.4], [mx, y + 10, z * 0.4], 0.24);
  s.tube('house', [mx + 2.4, y, 0], [mx, y + 10, 0], 0.24); s.tube('house', [mx, y + 9, 0], [mx, y + 15, 0], 0.16);
  s.box('house', mx + 0.8, y + 6.2, 0, 3, 0.2, 3.6); s.box('house', mx + 0.8, y + 9.6, 0, 3, 0.2, 3);
  s.box('dark', mx + 1.5, y + 7.1, 0, 0.4, 0.4, 4.4); s.box('dark', mx + 1.5, y + 10.5, 0, 0.4, 0.35, 3.2);
  s.tube('house', [mx, y + 12.4, -2.6], [mx, y + 12.4, 2.6], 0.09);
  for (const z of [-1, 1]) { s.ball('house', mx - 2.5, y + 2.4, z * w * 0.26, 1.35); s.tube('house', [mx - 2.5, y, z * w * 0.26], [mx - 2.5, y + 1.4, z * w * 0.26], 0.35); s.ball('house', mx + 3, y + 1.6, z * w * 0.3, 0.7); }
  if (boats) for (const z of [-1, 1]) lifeboat(s, (x0 + x1) / 2 - 1, y0 + dh * 2 + 2.1, z * (w / 2 + 2.6));
  return y;
}
function lifeboat(s, x, y, z) {
  s.ball('boat', x, y, z, 4.6, 1.55, 1.6); s.box('boat', x - 1.2, y + 1.2, z, 2.6, 1.1, 1.7); s.box('window', x - 1.2, y + 1.35, z, 2.65, 0.4, 1.75);
  for (const d of [-3, 3]) { const i = Math.sign(z); s.tube('steel', [x + d, y - 2.1, z - i * 1.4], [x + d, y + 2.6, z - i * 0.6], 0.2); s.tube('steel', [x + d, y + 2.6, z - i * 0.6], [x + d, y + 2.4, z + i * 0.5], 0.17); }
}
function funnel(s, { x0, x1, y0, y1, w, pipes = 4 }) {
  const c = (x0 + x1) / 2, H = y1 - y0;
  s.block('house', x0, x1, y0, y0 + H * 0.42, w, { edge: true });
  s.block('accent', x0, x1, y0 + H * 0.42, y0 + H * 0.82, w, { edge: true });
  s.block('dark', x0, x1, y0 + H * 0.82, y1, w, { edge: true });
  for (let i = 0; i < pipes; i++) { const x = lerp(x0 + 1.4, x1 - 1.4, pipes > 1 ? i / (pipes - 1) : 0.5), r = i === 0 ? 0.95 : 0.55; s.tube('dark', [x, y1, 0], [x - 0.5, y1 + 3.2 - i * 0.25, 0], r); }
  for (let i = 0; i < 6; i++) for (const z of [-1, 1]) s.box('steel', c, y0 + H * 0.1 + i * 0.7, z * (w / 2 + 0.05), (x1 - x0) * 0.55, 0.3, 0.14);
}

function cargoBay(s, h, xc, tiers, rand, { lash = 0, pal }) {
  const lim = Math.min(h.halfBreadth(xc - BOX_L / 2, h.D), h.halfBreadth(xc + BOX_L / 2, h.D)) - 0.4;
  const rows = Math.floor(lim * 2 / ROW); if (rows < 2) return;
  const y0 = h.D + 2.3, w = rows * ROW;
  // Coaming and pontoon hatch covers
  const hw = Math.min(w, h.B - 7);
  s.block('steel', xc - BOX_L / 2 - 0.6, xc + BOX_L / 2 + 0.6, h.D, h.D + 1.5, hw, { edge: true });
  const nc = Math.max(2, Math.round(hw / 14)); for (let i = 0; i < nc; i++) s.box('hatch', xc, h.D + 1.87, (i - (nc - 1) / 2) * hw / nc, BOX_L + 1, 0.7, hw / nc - 0.25);
  if (tiers === 0) { // bare covers: stiffeners and lashing pots
    for (let i = 0; i < nc; i++) for (const d of [-4, 0, 4]) s.box('hatch', xc + d, h.D + 2.27, (i - (nc - 1) / 2) * hw / nc, 0.25, 0.14, hw / nc - 1.2);
    return;
  }
  for (let r = 0; r < rows; r++) {
    const z = (r - (rows - 1) / 2) * ROW, t = Math.max(1, tiers - (rand() > 0.8 ? 1 : 0) - (rand() > 0.94 ? 1 : 0));
    if (hw < w && Math.abs(z) > hw / 2) for (const d of [-5.8, 5.8]) s.tube('steel', [xc + d, h.D, z], [xc + d, y0, z], 0.22);
    let col = pal[Math.floor(rand() * pal.length)];
    for (let k = 0; k < t; k++) { if (rand() > 0.45) col = pal[Math.floor(rand() * pal.length)]; s.box('box', xc, y0 + (k + 0.5) * (BOX_H + 0.02), z, BOX_L, BOX_H, BOX_W, { color: col }); }
  }
  s.block('boxGhost', xc - BOX_L / 2, xc + BOX_L / 2, y0, y0 + tiers * (BOX_H + 0.02), w, { edge: true });
  if (lash) { // lashing bridge at the forward end of the bay
    const x = xc + BAY / 2, top = y0 + lash * BOX_H, n = Math.round(w / (ROW * 2));
    for (let i = 0; i <= n; i++) s.box('steel', x, (h.D + top) / 2, (i / n - 0.5) * w, 0.7, top - h.D, 0.32);
    for (let l = 1; l <= lash; l++) { s.box('steel', x, y0 + l * BOX_H, 0, 1.3, 0.22, w); s.rail([[x + 0.6, y0 + l * BOX_H, -w / 2], [x + 0.6, y0 + l * BOX_H, w / 2]], 1.1, 5); }
  }
}

function crane(s, x, y0, z, slew, jibLen = 40, postH = 21) {
  s.tube('crane', [x, y0, z], [x, y0 + postH, z], 1.75); s.tube('accent', [x, y0 + postH - 0.6, z], [x, y0 + postH, z], 2.1);
  s.within(new THREE.Matrix4().makeRotationY(slew).setPosition(x, y0 + postH, z), () => {
    s.box('crane', -0.4, 4.6, 0, 4.4, 9.2, 4, { edge: true }); s.box('crane', -0.2, 10.4, 0, 3.2, 2.4, 3.2, { edge: true });
    s.box('window', 2.3, 2.2, 1.35, 1.6, 2, 1.5); s.box('crane', 2.2, 3.35, 1.35, 1.8, 0.3, 1.7); s.box('dark', -2.7, 5, 0, 0.3, 3, 2.6);
    const y = 1.4, tipY = 3.4, tip = jibLen;
    for (const d of [-1, 1]) { s.tube('crane', [1.6, y, d * 1.7], [tip, tipY, d * 0.7], 0.36); s.tube('crane', [1.6, y + 1.7, d * 1.7], [tip, tipY + 0.4, d * 0.7], 0.22); }
    for (let i = 0; i <= 12; i++) { const k = i / 12, xx = lerp(1.8, tip, k), yy = lerp(y, tipY, k), ww = lerp(1.7, 0.7, k), hh = lerp(1.7, 0.4, k); s.tube('crane', [xx, yy, -ww], [xx, yy, ww], 0.16); if (i < 12) for (const d of [-1, 1]) { const k2 = (i + 1) / 12; s.tube('crane', [xx, yy, d * ww], [lerp(1.8, tip, k2), lerp(y, tipY, k2) + lerp(1.7, 0.4, k2), d * lerp(1.7, 0.7, k2)], 0.11); } }
    for (const d of [-0.7, -0.25, 0.25, 0.7]) s.tube('dark', [0.6, 11.4, d], [tip - 1, tipY + 0.5, d], 0.05);
    for (const d of [-0.2, 0.2]) s.tube('dark', [tip, tipY, d], [tip, tipY - 5, d], 0.05);
    s.box('accent', tip, tipY - 5.7, 0, 0.8, 1.5, 0.9);
  });
}

function wingSail(s, x, y0, h, chord, set) {
  s.tube('steel', [x, y0 - 0.2, 0], [x, y0 + 2, 0], 2.3);
  const main = foil(chord * 0.6, 0.2, h), flap = foil(chord * 0.42, 0.15, h);
  const place = (g, ang, dx, dz) => { g.rotateY(ang); g.translate(dx, 0, dz); return g; };
  const m = new THREE.Matrix4().makeRotationY(set).setPosition(x, y0 + 2, 0);
  s.mesh('sail', place(main, 0, chord * 0.24, 0).applyMatrix4(m));
  s.mesh('sail', place(flap, -0.3, -chord * 0.385, 0).applyMatrix4(m));
  s.within(m, () => { for (const k of [0, 0.333, 0.667, 1]) s.box('accent', -chord * 0.06, h * k, 0, chord * 0.62, 0.45, chord * 0.125); });
}

function rooms(s, h, list) {
  for (const r of list) {
    const c = TINT[r.type];
    const { solid, edges } = r.box ? roomBox(r) : h.room(r.x[0], r.x[1], r.y[0], r.y[1], r.inset ?? 2.6, r.z);
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide });
    const mesh = s.mesh('room', solid, { mats: [null, m], order: 1 }); mesh.userData.room = true;
    s.lines(edges, 0.95, c).userData.room = true;
    if (r.name) s.rooms.push({ name: r.name, color: c, at: new THREE.Vector3(lerp(r.x[0], r.x[1], { propulsion: 0.8, distribution: 0.25, emergency: 0.95 }[r.type] ?? 0.4), r.y[1], r.labelZ ?? 0) });
  }
}
function roomBox(r) { const g = new THREE.BoxGeometry(r.x[1] - r.x[0], r.y[1] - r.y[0], r.box[1] - r.box[0]); g.translate((r.x[0] + r.x[1]) / 2, (r.y[0] + r.y[1]) / 2, (r.box[0] + r.box[1]) / 2); return { solid: g, edges: new THREE.EdgesGeometry(g) }; }
const passages = (h, x0, x1) => [-1, 1].map((k) => ({ type: 'distribution', name: k > 0 ? 'Under-deck cable passage' : '', x: [x0, x1], y: [h.D - 4.2, h.D - 1.2], box: k > 0 ? [h.half - 4, h.half - 1.4] : [-h.half + 1.4, -h.half + 4], labelZ: h.half - 2.7 }));

// ---------------------------------------------------------------- Twin-island
function twinIsland() {
  const s = new Ship({ topsides: 0x12304a, under: 0x8a2a24, stripe: 0xe9eded, deck: 0x7b3a31, accent: 0xe4572e, line: 0x12304a, glassHull: 0x1f5f88, glassHouse: 0x33566d });
  const h = makeHull({ L: 400, B: 61.4, D: 33.2, T: 15.5, bilge: 5, propD: 10.4, shaftY: 6, postX: 0.045, transomY: 0.99, transomW: 0.88, runLow: 0.36, runHigh: 0.17, entLow: 0.34, entHigh: 0.21, fp: 387, forefoot: 13, stemRake: 12.5, rise: 5.2, riseFrom: 364, riseTo: 374, bulb: { x: 381, len: 10.5, y: 8.2, h: 7, w: 4.3 } });
  buildHull(s, h, { name: { x: 368, y: 29, w: 27 }, livery: { x: 190, y: 24.5, w: 84 }, thrusters: [346, 353], thrusterY: 6.5, marks: [24, 200, 366], anchor: { x: 374, y: 23.5 }, shaftTo: 74, bulkheads: [22, 70, 116, 160, 204, 262, 290, 330, 362] });
  const pal = [0x1d4e7a, 0x1d4e7a, 0xf0f1ee, 0xb7352c, 0xb7352c, 0x2f6f73, 0x8d3b2d, 0x9ba4a8, 0xe08b2c, 0x24384a], rand = rng(41);
  const bay = (x, t) => cargoBay(s, h, x, t, rand, { lash: Math.min(3, t - 2), pal });
  for (let i = 0; i < 4; i++) bay(24 + i * BAY, [7, 8, 8, 8][i]);
  for (let i = 0; i < 10; i++) bay(120 + i * BAY, 9);
  [8, 7, 7, 6, 5].forEach((t, i) => bay(299 + i * BAY, t));
  // Engine casing and funnels aft
  s.block('house', 82, 109, h.D, h.D + 21, 34, { edge: true }); s.block('house', 81.5, 109.5, h.D + 21, h.D + 21.4, 35);
  for (let k = 0; k < 6; k++) windowsOn(s, 82, 109, 34, h.D + 2 + k * 3.4, { front: false, aft: false, pitch: 5.2 });
  s.railRect(82, 109, h.D + 21.4, 34.5);
  for (const z of [-7, 7]) s.within(new THREE.Matrix4().makeTranslation(0, 0, z), () => funnel(s, { x0: 86, x1: 101, y0: h.D + 21.4, y1: h.D + 39, w: 8.5, pipes: 5 }));
  house(s, { x0: 270, x1: 285, w: 48, y0: h.D, decks: 10, wing: 61.4 });
  aftDeck(s, h); foreDeck(s, h, 381);
  rooms(s, h, [
    { type: 'auxiliary', name: 'Steering gear', x: [5, 20], y: [19, 26] },
    { type: 'propulsion', name: 'Main machinery space', x: [71, 115], y: [2.4, 21] },
    { type: 'distribution', name: 'Switchboard and control flat', x: [71, 115], y: [22, 28.5] },
    { type: 'auxiliary', name: 'Forward auxiliary machinery', x: [263, 289], y: [2.4, 20] },
    { type: 'emergency', name: 'Emergency power room', x: [271, 284], y: [h.D + 0.3, h.D + 5.8], box: [6, 23], labelZ: 14 },
    { type: 'auxiliary', name: 'Bow thruster room', x: [341, 358], y: [2.4, 13], inset: 1.2 },
    ...passages(h, 116, 262)
  ]);
  return { ship: s.finish(), hull: h };
}
// ---------------------------------------------------------------- House aft
function houseAft() {
  const s = new Ship({ topsides: 0x1c4438, under: 0x7e2d25, stripe: 0xf0e7cf, deck: 0x5f6b63, hatch: 0x3f6355, accent: 0xe9b949, house: 0xf5f1e6, crane: 0xf0dfae, craneGlass: 0x8a6a1c, line: 0x1b3d33, glassHull: 0x2b7560, glassHouse: 0x4a6a5d });
  const h = makeHull({ L: 300, B: 48.2, D: 25.6, T: 14, bilge: 4, propD: 9, shaftY: 5.2, postX: 0.05, transomY: 0.98, transomW: 0.8, runLow: 0.33, runHigh: 0.18, entLow: 0.3, entHigh: 0.2, fp: 289, forefoot: 9, stemRake: 10.5, rise: 5, riseFrom: 268, riseTo: 275, bulb: { x: 284, len: 9, y: 7.4, h: 6.2, w: 3.8 } });
  buildHull(s, h, { name: { x: 273, y: 22, w: 21 }, thrusters: [258], thrusterY: 5.6, marks: [20, 150, 271], anchor: { x: 280, y: 17.4 }, shaftTo: 36, blades: 5, bulkheads: [18, 32, 62, 105, 155, 205, 246, 268] });
  const pal = [0x2f5d50, 0xb5452f, 0xb5452f, 0xeee9da, 0x2c5577, 0xd99a2b, 0x7a4034, 0x89938f], rand = rng(7);
  const T = [[4, 5, 5], [5, 5, 5], [4, 5, 4], [0, 0, 0], [3, 0, 0]];
  T.forEach((g, gi) => g.forEach((t, i) => { const x = 65 + gi * 49 + i * BAY; if (x < 262) cargoBay(s, h, x, t, rand, { lash: t > 2 ? 1 : 0, pal }); }));
  for (let i = 0; i < 4; i++) { const x = 104 + i * 49; s.box('steel', x, h.D + 1, -h.half + 5, 5, 2, 6.5); crane(s, x, h.D + 1, -h.half + 5, -0.07, 41, 19); }
  house(s, { x0: 34, x1: 50, w: 36, y0: h.D, decks: 7, wing: 48.2, boats: false });
  s.block('house', 18, 33, h.D, h.D + 13, 20, { edge: true }); s.railRect(18, 33, h.D + 13, 20);
  funnel(s, { x0: 19.5, x1: 31, y0: h.D + 13, y1: h.D + 32, w: 9, pipes: 5 });
  // Free-fall lifeboat over the transom
  s.within(new THREE.Matrix4().makeRotationZ(0.55).setPosition(9, h.D + 7.5, 13), () => lifeboat(s, 0, 0, 0));
  for (const z of [11.4, 14.6]) { s.tube('steel', [1, h.D + 1.2, z], [15, h.D + 9.6, z], 0.25); for (const [x, y] of [[4, 3], [9, 6], [14, 9]]) s.tube('steel', [x, h.D, z], [x, h.D + y, z], 0.2); }
  aftDeck(s, h); foreDeck(s, h, 280);
  rooms(s, h, [
    { type: 'auxiliary', name: 'Steering gear', x: [4, 16], y: [16, 22] },
    { type: 'propulsion', name: 'Main machinery space', x: [33, 61], y: [2.4, 15] },
    { type: 'distribution', name: 'Switchboard and control flat', x: [33, 61], y: [16, 22.5] },
    { type: 'emergency', name: 'Emergency power room', x: [35, 49], y: [h.D + 0.3, h.D + 3], box: [3, 17], labelZ: 10 },
    { type: 'auxiliary', name: 'Bow thruster room', x: [251, 266], y: [2.4, 12], inset: 1 },
    ...passages(h, 62, 246)
  ]);
  return { ship: s.finish(), hull: h };
}
// ---------------------------------------------------------------- Wing-sail
function wingSailShip() {
  const s = new Ship({ topsides: 0xe9edec, under: 0x0f5560, stripe: 0xf07b23, deck: 0x4f666b, hatch: 0x42585e, accent: 0xf07b23, house: 0xeef1f0, line: 0x0d434c, glassHull: 0x14808c, glassHouse: 0x3a7580, stripeGlass: 0xf07b23 });
  const h = makeHull({ L: 340, B: 54, D: 28.6, T: 14, bilge: 4.5, propD: 9.6, shaftY: 5.5, postX: 0.047, transomY: 0.99, transomW: 0.86, runLow: 0.35, runHigh: 0.18, entLow: 0.33, entHigh: 0.24, entPowLow: 1.6, entRoundHigh: 0.7, fp: 339.5, forefoot: 4, stemRake: -3.5, stemPow: 1.7, rise: 15, riseFrom: 288, riseTo: 322, tumble: 0.2 });
  buildHull(s, h, { whaleback: true, stripeH: 1.1, name: { x: 309, y: 25.5, w: 27 }, livery: { x: 170, y: 21.5, w: 66 }, thrusters: [308, 315], thrusterY: 5.8, marks: [22, 170, 318], anchor: { x: 326, y: 20.5 }, shaftTo: 44, bulkheads: [20, 42, 76, 124, 176, 228, 264, 292, 322] });
  // Names on pale topsides read dark
  s.group.children.forEach((c) => { if (c.userData.decal) for (const m of [c.userData.look.solid, c.userData.look.glass]) if (m.map.image.width >= 1408) m.color = new THREE.Color(0x0f5560); });
  const pal = [0x14808c, 0x0f5560, 0xeef1f0, 0xeef1f0, 0xf07b23, 0x9fb0b3, 0x345a78], rand = rng(23);
  for (let g = 0; g < 4; g++) for (let i = 0; i < 3; i++) cargoBay(s, h, 82 + g * 51.5 + i * BAY, 5, rand, { lash: i < 2 ? 2 : 0, pal });
  cargoBay(s, h, 24, 4, rand, { pal });
  for (let i = 0; i < 4; i++) { const x = 71.5 + i * 51.5; const y = h.D + 18; for (const z of [-1, 1]) for (const d of [-1.6, 1.6]) s.tube('steel', [x + d, h.D, z * 5], [x + d, y, z * 2.4], 0.55); s.box('steel', x, y, 0, 6, 1, 8, { edge: true }); wingSail(s, x, y + 0.5, 44, 17, 0.42); }
  // Low engine casing, twin slim uptakes
  s.block('house', 36, 58, h.D, h.D + 10, 38, { edge: true }); s.block('house', 35.6, 58.4, h.D + 10, h.D + 10.4, 38.8); s.railRect(36, 58, h.D + 10.4, 38);
  windowsOn(s, 36, 58, 38, h.D + 5, { front: false, pitch: 4 });
  for (const z of [-14, 14]) s.within(new THREE.Matrix4().makeTranslation(0, 0, z), () => funnel(s, { x0: 38, x1: 50, y0: h.D + 10.4, y1: h.D + 25, w: 5, pipes: 3 }));
  house(s, { x0: 270, x1: 288, w: 44, y0: h.D, decks: 7, wing: 54, sideWalk: true });
  aftDeck(s, h);
  rooms(s, h, [
    { type: 'auxiliary', name: 'Steering gear', x: [5, 18], y: [17, 24] },
    { type: 'propulsion', name: 'Main machinery space', x: [43, 75], y: [2.4, 16.5] },
    { type: 'distribution', name: 'Switchboard and control flat', x: [43, 75], y: [17.5, 24.5] },
    { type: 'distribution', name: 'Energy storage hold', x: [229, 263], y: [2.4, 12] },
    { type: 'auxiliary', name: 'Forward auxiliary machinery', x: [265, 291], y: [2.4, 17] },
    { type: 'emergency', name: 'Emergency power room', x: [271, 287], y: [h.D + 0.3, h.D + 3], box: [4, 21], labelZ: 12 },
    { type: 'auxiliary', name: 'Bow thruster room', x: [302, 320], y: [2.4, 12], inset: 0.9 },
    ...passages(h, 76, 264)
  ]);
  return { ship: s.finish(), hull: h };
}

export const BUILD = { 'twin-island': twinIsland, 'house-aft': houseAft, 'wing-sail': wingSailShip };
