// The 400 m twin-island container ship. Everything here is in metres from the stern and keel; createTwinIsland()
// scales it to scene units. Positions shared with the equipment come from general-arrangement.json.
import * as THREE from 'three';
import GA from '../general-arrangement.json';
import { makeHull, lerp } from './hull-form';
import { Ship, paintDecal, type Openings } from './kit';

const M = GA.hull.metresPerUnit;
const LENGTH = 400, DRAUGHT = -GA.hull.keel * M, DEPTH = (GA.hull.mainDeck - GA.hull.keel) * M;
/** Scene units to metres from the stern / keel. */
const mx = (x: number) => x * M + LENGTH / 2, my = (y: number) => y * M + DRAUGHT;
const ux = (x: number) => (x - LENGTH / 2) / M, uy = (y: number) => (y - DRAUGHT) / M;

const PROP_D = GA.propulsion.propellerDiameter * M;
export const hull = makeHull({
  L: LENGTH, B: 61.4, D: DEPTH, T: DRAUGHT, bilge: 5, shaftY: my(GA.propulsion.shaftY), shaftZ: GA.propulsion.shaftZ * M, postX: 18,
  transomY: 1, transomW: 0.88, riseX: 84, risePower: 1.25, aftBilge: 10, entLow: 0.34, entHigh: 0.21,
  fp: 387, forefoot: 13, stemRake: 12.5, rise: 5.2, riseFrom: 364, riseTo: 374, bulb: { x: 381, len: 10.5, y: 8.2, h: 7, w: 4.3 }
});

// Bow: the forecastle deck lies 1.3 m below the top of the bulwark. x from the stern; hawse: mouth of the starboard anchor pipe.
const BOW_DECK = DEPTH + hull.rise - 1.3;
export const BOW = {
  deck: BOW_DECK, windlassX: 378, chainZ: 6.5, chocks: [379, 389.5, 397.5, 401.5],
  hawse: [386, 27, hull.halfBreadth(386, 27)] as [number, number, number]
};
const TUNNEL_R = GA.bowThruster.diameter * M / 2, TUNNELS = GA.bowThruster.x.map(mx), TUNNEL_Y = my(GA.bowThruster.y);
/** Everything cut through the plating. The hawse pipes and fairleads are cut on both sides. */
const OPENINGS: Openings = {
  holes: [[...BOW.hawse, 0.95], ...BOW.chocks.map((x): [number, number, number, number] => [x, BOW_DECK + 0.66, hull.halfBreadth(x, BOW_DECK + 0.66), 0.46])],
  tunnels: TUNNELS.map((x) => [x, TUNNEL_Y, TUNNEL_R]),
  window: [(TUNNELS[0] + TUNNELS[1]) / 2, 8, 10.6, 5.6]
};
/** Where the starboard lifeboat stands, on a platform beside the first deck of the forward island. */
export const BOAT_DECK = { x: mx(GA.house.minX) + 7.5, y: my(GA.house.firstDeck) + GA.house.deckHeight * M, z: GA.house.halfWidth * M + 3.5 };

/** The shell in scene units, for placing and checking equipment. */
export const shell = {
  xMin: ux(hull.xStart(DEPTH)), xMax: ux(hull.xEnd(DEPTH + hull.rise)), halfBeam: hull.B / 2 / M,
  /** Half-width of the hull at (x, y); 0 outside it. */
  halfBreadth(x: number, y: number): number {
    const X = mx(x), Y = my(y);
    return Y < 0 || X < hull.xStart(Y) || X > hull.xEnd(Y) ? 0 : hull.halfBreadth(X, Y) / M;
  },
  /** Lowest hull point on the centreline at x; null outside the ship's length. */
  keel(x: number): number | null {
    for (let Y = 0; Y <= DEPTH; Y += 0.1) if (mx(x) >= hull.xStart(Y) && mx(x) <= hull.xEnd(Y)) return uy(Y);
    return null;
  }
};

const BOX_L = GA.cargo.length * M, BOX_W = GA.cargo.width * M, BOX_H = GA.cargo.height * M, ROW = GA.cargo.rowPitch * M;
const BAY = 14.6, STACK_Y = my(GA.cargo.baseY), D = DEPTH;
const CARGO_COLORS = [0x1d4e7a, 0x1d4e7a, 0xf0f1ee, 0xb7352c, 0xb7352c, 0x2f6f73, 0x8d3b2d, 0x9ba4a8, 0xe08b2c, 0x24384a];
const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function foil(chord: number, thick: number, height: number) {
  const top: THREE.Vector2[] = [], bottom: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const c = 0.5 - 0.5 * Math.cos(Math.PI * i / 24);
    const t = 5 * thick * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
    top.push(new THREE.Vector2(-c * chord, t * chord)); bottom.unshift(new THREE.Vector2(-c * chord, -t * chord));
  }
  return new THREE.ExtrudeGeometry(new THREE.Shape([...top, ...bottom.slice(1, -1)]), { depth: height, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

function buildHull(s: Ship) {
  const h = hull, stripe = 0.9;
  s.mesh('under', h.band(0, DRAUGHT, 70));
  s.mesh('stripe', h.band(DRAUGHT, DRAUGHT + stripe, 3));
  s.mesh('topsides', h.band(DRAUGHT + stripe, D, 26));
  s.mesh('topsides', h.forecastle());
  s.mesh('under', h.flat(0, h.riseX, h.xEnd(0), 0, 160, true));
  s.mesh('under', h.sternCap(0, DRAUGHT));
  s.mesh('stripe', h.sternCap(DRAUGHT, DRAUGHT + stripe, 2));
  s.mesh('topsides', h.sternCap(DRAUGHT + stripe, D, 6));
  const top = (x: number) => D + Math.max(0, h.riseAt(x) - 1.3);
  s.mesh('deck', h.flat(top, h.xStart(D), h.xEnd(top(h.xEnd(D))) - 0.02, 0.05, 300));

  // Stern gear, one set per shaft line. The propellers themselves are equipment models.
  const propX = mx(GA.propulsion.propellerX), stockX = mx(GA.propulsion.rudderStockX), shaftY = h.shaftY, chord = PROP_D * 0.72;
  let headY = shaftY; while (h.xStart(headY) > stockX - chord * 0.2 && headY < h.knuckleY) headY += 0.05;
  for (const [side, gen] of [[-1, GA.equipment.motor], [1, GA.equipment.motor2]] as const) {
    const z = side * h.shaftZ, genX = mx(gen.position[0]), genAft = genX - gen.sizeM[0] / 2, base = my(GA.hull.tankTop);
    s.mesh('under', h.skeg(side));
    s.mesh('under', foil(chord, 0.17, headY - 0.4).translate(stockX + chord * 0.25, 1.6, z));
    s.tube('steel', [stockX, headY - 1, z], [stockX, my(GA.steeringGear.flatY), z], 0.45);
    s.tube('steel', [propX + 1.6, shaftY, z], [h.postX + 1.5, shaftY, z], 0.75); // stern tube end
    // Plummer blocks where the shaft runs inside the hull, and the shaft generator's foundation
    for (let x = 50; x < genAft - 4; x += 10) s.box('dark', x, (Math.max(base, h.bottom(x)) + shaftY) / 2, z, 1.2, shaftY - Math.max(base, h.bottom(x)) + 0.9, 1.6);
    s.box('dark', genX, (base + my(gen.position[1])) / 2, z, gen.sizeM[0] * 0.8, my(gen.position[1]) - base, gen.sizeM[2] * 0.9);
  }

  // Bilge keels, in short lengths that follow the plating
  const keelY = h.bilge * 0.3, keelAt = (x: number) => h.halfBreadth(x, keelY) + 0.15;
  for (let x = 150; x < 255; x += 5) for (const z of [-1, 1]) {
    const slope = (keelAt(x + 5) - keelAt(x)) / 5;
    s.box('under', x + 2.5, keelY - 0.15, z * (keelAt(x) + keelAt(x + 5)) / 2, 5.1 * Math.hypot(1, slope), 0.12, 0.9, { rotY: -z * Math.atan(slope) });
  }
  paintMarks(s);

  // Rails, open where the mooring lines go over the side
  const sx = h.xStart(D) + 0.3, sb = h.halfBreadth(sx, D) - 0.25;
  for (const z of [1, -1]) {
    for (const [a, b] of [[sx, 1.6], [3.4, 12.1], [13.9, h.riseFrom + 3]]) {
      const n = Math.ceil((b - a) / 4), pts: [number, number, number][] = [];
      for (let i = 0; i <= n; i++) { const x = lerp(a, b, i / n); pts.push([x, D, z * (h.halfBreadth(x, D) - 0.25)]); }
      s.rail(pts, 1.2, 3);
    }
    for (const [a, b] of [[7.3, 9.1], [10.8, 18.1], [19.8, sb]]) s.rail([[sx, D, z * a], [sx, D, z * b]]);
  }
  s.rail([[sx, D, -5.6], [sx, D, 5.6]]);

  // Translucent view: the lines plan and the structure the machinery stands on
  s.lines(h.linesPlan(), 0.1);
  s.lines(h.profile(), 0.7);
  const er = { aft: mx(GA.bulkheads[1].x), fwd: mx(GA.bulkheads[2].x) }, tankTop = my(GA.hull.tankTop);
  s.mesh('inner', h.flat(tankTop, h.xStart(tankTop) + 1, LENGTH * 0.93, 0.4));
  s.mesh('platform', h.flat(tankTop, er.aft, er.fwd, 0.4));
  s.mesh('platform', h.flat(my(GA.switchboardFlat.y), er.aft, er.fwd, 0.4));
  s.mesh('platform', h.flat(my(GA.steeringGear.flatY), 1, mx(GA.bulkheads[0].x), 0.4));
  for (const x of [...GA.bulkheads.map((b) => mx(b.x)), 175, 218]) s.mesh('bulkhead', h.bulkhead(x, 0.1, D));
  // Under-deck passages carrying the long feeders, and the reefer substation flats beside them in the holds
  const px0 = er.fwd, px1 = mx(GA.passages.forwardX), flat = GA.reeferFlats;
  for (const z of [-1, 1]) {
    s.box('inner', (px0 + px1) / 2, D - 2.8, z * 28, px1 - px0, 3.4, 3.2, { edge: true });
    for (const [a, b] of flat.x) s.box('platform', (mx(a) + mx(b)) / 2, my(GA.switchboardFlat.y) - 0.1, z * (flat.zInner + flat.zOuter) / 2 * M, (b - a) * M, 0.2, (flat.zOuter - flat.zInner) * M, { edge: true });
  }
  // Bow thruster tunnels through the hull
  const r = TUNNEL_R, ty = TUNNEL_Y;
  for (const tx of TUNNELS) {
    // Ends follow the plating; the rim is faired and the grid keeps driftwood out
    const tube = new THREE.CylinderGeometry(r, r, 2, 48, 8, true).rotateX(Math.PI / 2), p = tube.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = tx + p.getX(i), y = ty + p.getY(i); p.setXYZ(i, x, y, p.getZ(i) * h.halfBreadth(x, y)); }
    tube.computeVertexNormals(); s.mesh('tunnel', tube, { receive: false });
    for (const side of [1, -1]) {
      const on = (a: number, k = 1) => new THREE.Vector3(tx + r * k * Math.cos(a), ty + r * k * Math.sin(a), side * (h.halfBreadth(tx + r * k * Math.cos(a), ty + r * k * Math.sin(a)) + 0.02));
      s.mesh('stripe', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => on(i / 40 * Math.PI * 2, 1.04)), true), 80, 0.11, 8, true));
      for (const k of [-0.5, 0, 0.5]) { const a = Math.acos(k), top = on(a), low = on(-a); s.tube('steel', [top.x, top.y, top.z - side * 0.12], [low.x, low.y, low.z - side * 0.12], 0.045); }
    }
  }
  // The thruster room, seen through the cutaway
  const [wx, wy, hw, hh] = OPENINGS.window, floor = wy - hh - 0.3, ceiling = wy + hh + 0.3, a = wx - hw - 0.4, b = wx + hw + 0.4;
  for (const g of [h.bulkhead(a, floor, ceiling), h.bulkhead(b, floor, ceiling), h.flat(floor, a, b, 0.15), h.flat(ceiling, a, b, 0.15)]) s.mesh('room', g, { receive: false, cutaway: true });
}

function paintMarks(s: Ship) {
  const text = (t: string, weight: number) => (g: CanvasRenderingContext2D, w: number, hh: number) => {
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${weight} ${hh * 0.8}px Archivo, Arial, sans-serif`; g.fillText(t, w / 2, hh * 0.54, w * 0.96);
  };
  const draughts = (g: CanvasRenderingContext2D, w: number, hh: number) => {
    g.fillStyle = '#fff'; g.font = `700 ${hh / 22}px Arial`; g.textAlign = 'center';
    for (let i = 0; i < 11; i++) g.fillText(String(Math.round(DRAUGHT + 1) - i), w / 2, hh * (i + 0.8) / 11);
  };
  for (const side of [1, -1]) {
    paintDecal(s, hull.decal(368, 29, 27, 27 / 11, side), 1408, 128, text('ASCEND MARINER', 800));
    paintDecal(s, hull.decal(190, 24.5, 84, 12, side, 80, 10), 1792, 256, text('ASCEND', 900), 0.2);
    for (const x of [50, 200, 366]) paintDecal(s, hull.decal(x, DRAUGHT - 4, 1.4, 11, side, 4, 30), 64, 512, draughts);
  }
}

function foremast(s: Ship) {
  const y = BOW.deck, mast = 374;
  s.tube('house', [mast, y, 0], [mast, y + 15, 0], 0.5); s.tube('house', [mast, y + 11, -2.4], [mast, y + 11, 2.4], 0.16);
  s.box('house', mast + 0.5, y + 11.2, 0, 1.6, 0.2, 2.4); s.ball('accent', mast, y + 15.2, 0, 0.35);
}

function windowsOn(s: Ship, x0: number, x1: number, w: number, y: number, { ends = true, pitch = 2.7 } = {}) {
  const nz = Math.floor((w - 3) / pitch), nx = Math.floor((x1 - x0 - 2) / pitch);
  if (ends) for (let i = 0; i <= nz; i++) {
    const z = (i - nz / 2) * pitch;
    s.box('window', x1 + 0.03, y, z, 0.1, 0.95, 1.05); if (i % 2 === 0) s.box('window', x0 - 0.03, y, z, 0.1, 0.95, 0.85);
  }
  for (let i = 0; i <= nx; i++) { const x = (x0 + x1) / 2 + (i - nx / 2) * pitch; for (const z of [-1, 1]) s.box('window', x, y, z * (w / 2 + 0.03), 1, 0.95, 0.1); }
}

/** Platform the lifeboat and its davit stand on (the boat itself is a model, see fittings.ts). */
function boatPlatform(s: Ship, side: number) {
  const { x, y, z } = BOAT_DECK, w = GA.house.halfWidth * M, outer = z + 2.1, l = 11.6;
  s.box('house', x, y - 0.11, side * (w + outer) / 2, l, 0.22, outer - w, { edge: true });
  for (const d of [-l / 2 + 0.4, 0, l / 2 - 0.4]) { s.tube('house', [x + d, D, side * (outer - 0.4)], [x + d, y - 0.2, side * (outer - 0.4)], 0.17); s.box('house', x + d, y - 0.42, side * (w + outer) / 2, 0.2, 0.4, outer - w); }
  for (const d of [-l / 2, l / 2]) s.rail([[x + d, y, side * w], [x + d, y, side * outer]]);
}

/** Feet of the two radar scanners on the mast platforms, in scene units (see createRadars in equipment.ts). */
export const RADARS: THREE.Vector3[] = [];
/** Forward island: accommodation with the navigation bridge on top. */
function forwardIsland(s: Ship) {
  const x0 = mx(GA.house.minX), x1 = x0 + 15, w = GA.house.halfWidth * 2 * M, dh = GA.house.deckHeight * M, wing = hull.B;
  let y = my(GA.house.firstDeck);
  const y0 = y;
  for (let i = 0; i < GA.house.deckCount; i++, y += dh) {
    s.block('house', x0, x1, y, y + dh - 0.22, w);
    s.block('house', x0 - 1.6, x1 + 0.3, y + dh - 0.22, y + dh, w + 2.4, { edge: true });
    windowsOn(s, x0, x1, w, y + 2.1);
    if (i < GA.house.deckCount - 1) s.rail([[x0 - 1.5, y + dh, w / 2 + 1.1], [x0 - 1.5, y + dh, -w / 2 - 1.1]], 1.1, 2.6);
    if (i) { const z = i % 2 ? 2 : -2; s.tube('steel', [x0 - 0.9, y, w * 0.3 + z], [x0 - 0.9, y + dh, w * 0.3 - z], 0.14); }
  }
  s.block('house', x0, x1, y0, y, w, { edge: true });
  // Navigation bridge: full-beam wings with one unbroken window line
  const bx0 = x0 + 1, bx1 = x1 + 1.6, bh = 4;
  s.block('house', bx1 - 6.5, bx1, y, y + 1.25, wing, { edge: true });
  s.block('house', bx0, bx1 - 0.6, y, y + bh, w * 0.78, { edge: true });
  s.block('window', bx1 - 6.35, bx1 - 0.12, y + 1.25, y + 3.05, wing - 0.3);
  s.block('house', bx1 - 6.7, bx1 + 0.35, y + 3.05, y + bh, wing + 0.3, { edge: true });
  const nm = Math.floor(wing / 2.3);
  for (let i = 0; i <= nm; i++) { const z = (i / nm - 0.5) * (wing - 0.35); for (const x of [bx1 - 0.06, bx1 - 6.4]) s.box('house', x, y + 2.15, z, 0.16, 1.9, 0.16); }
  s.block('accent', bx1 - 6.75, bx1 + 0.4, y + 3.25, y + 3.6, wing + 0.4);
  for (const z of [-1, 1]) for (const x of [bx1 - 1, bx1 - 5.5]) s.tube('house', [x, y, z * (wing / 2 - 3)], [x, y - 5, z * (w / 2 - 0.2)], 0.28);
  y += bh;
  s.railRect(bx0 + 0.4, bx1 - 0.4, y, w * 0.76);
  // Mast, radars, satellite domes
  const m = (bx0 + bx1) / 2 - 1.5;
  for (const z of [-1.5, 1.5]) s.tube('house', [m - 1, y, z * 1.4], [m, y + 10, z * 0.4], 0.24);
  s.tube('house', [m + 2.4, y, 0], [m, y + 10, 0], 0.24); s.tube('house', [m, y + 9, 0], [m, y + 15, 0], 0.16);
  RADARS.splice(0, 2, ...[6.3, 9.7].map((h) => new THREE.Vector3(ux(m + 1.5), uy(y + h), 0)));
  s.box('house', m + 0.8, y + 6.2, 0, 3, 0.2, 3.6); s.box('house', m + 0.8, y + 9.6, 0, 3, 0.2, 3);
  s.tube('house', [m, y + 12.4, -2.6], [m, y + 12.4, 2.6], 0.09);
  for (const z of [-1, 1]) {
    s.ball('house', m - 2.5, y + 2.4, z * w * 0.26, 1.35); s.tube('house', [m - 2.5, y, z * w * 0.26], [m - 2.5, y + 1.4, z * w * 0.26], 0.35);
    s.ball('house', m + 3, y + 1.6, z * w * 0.3, 0.7);
    boatPlatform(s, z);
  }
}

const FUNNEL = { x0: 86, x1: 101, z: 7, height: 17.6, width: 8.5 };
/** Aft island: engine casing and twin funnels. */
function aftIsland(s: Ship) {
  const x0 = mx(GA.casing.minX), x1 = mx(GA.casing.maxX), w = GA.casing.halfWidth * 2 * M, y1 = my(GA.casing.top);
  s.block('house', x0, x1, D, y1, w, { edge: true }); s.block('house', x0 - 0.5, x1 + 0.5, y1, y1 + 0.4, w + 1);
  for (let k = 0; k < 6; k++) windowsOn(s, x0, x1, w, D + 2 + k * 3.4, { ends: false, pitch: 5.2 });
  s.railRect(x0, x1, y1 + 0.4, w + 0.5);
  const f = FUNNEL, y0 = y1 + 0.4, top = y0 + f.height;
  for (const z of [-f.z, f.z]) s.within(new THREE.Matrix4().makeTranslation(0, 0, z), () => {
    s.block('house', f.x0, f.x1, y0, y0 + f.height * 0.42, f.width, { edge: true });
    s.block('accent', f.x0, f.x1, y0 + f.height * 0.42, y0 + f.height * 0.82, f.width, { edge: true });
    s.block('dark', f.x0, f.x1, y0 + f.height * 0.82, top, f.width, { edge: true });
    for (let i = 0; i < 5; i++) { const x = lerp(f.x0 + 1.4, f.x1 - 1.4, i / 4); s.tube('dark', [x, top, 0], [x - 0.5, top + 3.2 - i * 0.25, 0], i === 0 ? 0.95 : 0.55); }
    for (let i = 0; i < 6; i++) for (const d of [-1, 1]) s.box('steel', (f.x0 + f.x1) / 2, y0 + f.height * 0.1 + i * 0.7, d * (f.width / 2 + 0.05), (f.x1 - f.x0) * 0.55, 0.3, 0.14);
  });
}
/** Exhaust outlets in scene units, for the smoke effect. */
export const FUNNEL_TOPS = [-1, 1].map((k) => new THREE.Vector3(ux(lerp(FUNNEL.x0, FUNNEL.x1, 0.3)), GA.casing.top + (0.4 + FUNNEL.height + 3) / M, k * FUNNEL.z / M));

function cargo(s: Ship) {
  const rand = random(41), reefers = Object.entries(GA.equipment).filter(([id]) => id.startsWith('reeferUnit')).map(([, e]) => e.position);
  GA.cargo.bays.forEach((bx, b) => {
    const x = mx(bx), tiers = GA.cargo.tiers[b], lash = Math.min(3, tiers - 2);
    const lim = Math.min(hull.halfBreadth(x - BOX_L / 2, D), hull.halfBreadth(x + BOX_L / 2, D)) - 0.4;
    const rows = Math.min(GA.cargo.rows, Math.floor(lim * 2 / ROW)), w = rows * ROW, hw = Math.min(w, hull.B - 7);
    s.block('steel', x - BOX_L / 2 - 0.6, x + BOX_L / 2 + 0.6, D, D + 1.5, hw);
    const covers = Math.max(2, Math.round(hw / 14));
    for (let i = 0; i < covers; i++) s.box('hatch', x, D + 1.87, (i - (covers - 1) / 2) * hw / covers, BOX_L + 1, 0.7, hw / covers - 0.25);
    for (let r = 0; r < rows; r++) {
      const z = (r - (rows - 1) / 2) * ROW, height = Math.max(1, tiers - (rand() > 0.8 ? 1 : 0) - (rand() > 0.94 ? 1 : 0));
      if (Math.abs(z) > hw / 2) for (const d of [-5.8, 5.8]) s.tube('steel', [x + d, D, z], [x + d, STACK_Y, z], 0.22);
      let color = CARGO_COLORS[Math.floor(rand() * CARGO_COLORS.length)];
      for (let k = 0; k < height; k++) {
        if (rand() > 0.45) color = CARGO_COLORS[Math.floor(rand() * CARGO_COLORS.length)];
        // Slots taken by the detailed refrigerated containers
        if (k === 0 && reefers.some(([x, , rz]) => x === bx && Math.abs(rz * M - z) < 0.1)) continue;
        s.box('box', x, STACK_Y + (k + 0.5) * (BOX_H + 0.02), z, BOX_L, BOX_H, BOX_W, { color });
      }
    }
    s.block('boxGhost', x - BOX_L / 2, x + BOX_L / 2, STACK_Y, STACK_Y + tiers * (BOX_H + 0.02), w, { edge: true });
    // Lashing bridge at the forward end of the bay
    const lx = x + BAY / 2, top = STACK_Y + lash * BOX_H, posts = Math.round(w / (ROW * 2));
    for (let i = 0; i <= posts; i++) s.box('steel', lx, (D + top) / 2, (i / posts - 0.5) * w, 0.7, top - D, 0.32);
    for (let l = 1; l <= lash; l++) { const y = STACK_Y + l * BOX_H; s.box('steel', lx, y, 0, 1.3, 0.22, w); s.rail([[lx + 0.6, y, -w / 2], [lx + 0.6, y, w / 2]], 1.1, 5); }
  });
}

const toScene = (g: THREE.Object3D) => { g.scale.setScalar(1 / M); g.position.set(ux(0), uy(0), 0); g.updateMatrixWorld(true); return g; };

export function createTwinIsland(): Ship {
  const s = new Ship(OPENINGS);
  s.group.name = 'TwinIslandHull';
  buildHull(s); cargo(s); aftIsland(s); forwardIsland(s); foremast(s);
  toScene(s.finish().group);
  return s;
}

const TANK = { ballast: 0x2f7fb5, fuel: 0x8a4b1f, diesel: 0xd08a1e, water: 0x1fa79c, lube: 0xb59a14, sludge: 0x55595c };
/** Ballast, fuel, fresh water, lube oil and sludge tanks, shaped by the shell around them. */
export function createTanks(): THREE.Group {
  const g = new THREE.Group();
  const tank = (name: string, kind: keyof typeof TANK, x0: number, x1: number, y0: number, y1: number, side = 0) => {
    const { solid, edges } = hull.room(x0, x1, y0, y1, 0.35, side), color = TANK[kind];
    const mesh = new THREE.Mesh(solid, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
    mesh.name = `Tank_${name}`; mesh.renderOrder = 3;
    g.add(mesh, new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8 })));
  };
  for (const [side, p] of [[-1, 'P'], [1, 'S']] as const) {
    tank(`DB_Ballast_1_${p}`, 'ballast', 292, 334, 0.3, 2, side);
    tank(`DB_Ballast_2_${p}`, 'ballast', 220, 261, 0.3, 2, side);
    tank(`DB_Ballast_3_${p}`, 'ballast', 134, 218, 0.3, 2, side);
    tank(`Fuel_Oil_${p}`, 'fuel', 247, 261, 2.4, 20, side);
  }
  tank('Fore_Peak_Ballast', 'ballast', 363, 380, 2, 18);
  tank('Aft_Peak_Ballast', 'ballast', 13, 21.5, 14.6, 17.6);
  tank('Fresh_Water', 'water', 24, 34, 17, 26);
  tank('Marine_Diesel', 'diesel', 108, 131, 0.3, 2);
  tank('Lube_Oil', 'lube', 88, 106, 0.3, 2);
  tank('Sludge', 'sludge', 78, 87, 0.5, 2);
  return toScene(g) as THREE.Group;
}
