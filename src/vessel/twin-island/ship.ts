// The 400 m twin-island container ship. Everything here is in metres from the stern and keel; createTwinIsland()
// scales it to scene units. Positions shared with the equipment come from general-arrangement.json.
import * as THREE from 'three';
import GA from '../general-arrangement.json';
import { COLOR, NAME, css, drawLogo } from './brand';
import { BEAM, DEPTH, DRAUGHT, LENGTH, M, lerp, mx, my, ux, uy } from './frame';
import { makeHull } from './hull-form';
import { aftIsland, forwardIsland } from './islands';
import { AUX_ROOM, AUX_TOWERS, ENGINE, ENGINE_FLOORS, holeOf, SHAFT, TRUNK, WATERTIGHT, SHAFT_DOORS, Y } from '../../core/walk-ship';
import { LADDER, accommodationLadder, flagstaffs, pilotLadder } from './deck-life';
import { buildHolds, hatchOf, makeHolds } from './holds';
import { addRudders } from './rudder';
import { Ship, paintDecal, type Openings } from './kit';

const BOX_L = GA.cargo.length * M, BOX_W = GA.cargo.width * M, BOX_H = GA.cargo.height * M, ROW = GA.cargo.rowPitch * M;
const PROP_D = GA.propulsion.propellerDiameter * M;
/** A floor with its openings, on both sides of the middle or on one. */
function plate(x0: number, x1: number, wide: number, y: number, holes: readonly (readonly number[])[], from = 0, side = 0): THREE.BufferGeometry {
  const [z0, z1] = side ? [side > 0 ? from : -wide, side > 0 ? wide : -from] : [-wide, wide], cut = (a: number, b: number, k: number) => [...new Set([a, b, ...holes.flatMap((r) => [r[k], r[k + 1]]).filter((v) => v > a && v < b)])].sort((p, q) => p - q), xs = cut(x0, x1, 0), zs = cut(z0, z1, 2), p: number[] = [];
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) { const [a, b, c, d] = [xs[i - 1], xs[i], zs[j - 1], zs[j]], x = (a + b) / 2, z = (c + d) / 2; if (!holes.some((r) => x > r[0] && x < r[1] && z > r[2] && z < r[3])) p.push(a, y, c, b, y, d, b, y, c, a, y, c, a, y, d, b, y, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}

export const hull = makeHull({
  L: LENGTH, B: BEAM, D: DEPTH, T: DRAUGHT, bilge: 5, shaftY: my(GA.propulsion.shaftY), shaftZ: GA.propulsion.shaftZ * M, postX: 18,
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
/** The nine cargo holds, from the bow. */
export const HOLDS = makeHolds(hull);
const holdOf = (bay: number) => HOLDS.find((h) => h.bays.some((b) => b.index === bay));
/** Rows of containers on deck, and the hatch below them. */
function hatchway(b: number) {
  const x = mx(GA.cargo.bays[b]), lim = Math.min(hull.halfBreadth(x - BOX_L / 2, DEPTH), hull.halfBreadth(x + BOX_L / 2, DEPTH)) - 0.4, rows = Math.min(GA.cargo.rows, Math.floor(lim * 2 / ROW)), hold = holdOf(b);
  return { x, rows, hold, ...hatchOf(hull, x, rows, hold ? hold.bays.find((q) => q.index === b)!.pairs.at(-1)! : 0) };
}
/** Everything cut through the plating. The hawse pipes and fairleads are cut on both sides. */
const OPENINGS: Openings = {
  holes: [[...BOW.hawse, 0.95], ...BOW.chocks.map((x): [number, number, number, number] => [x, BOW_DECK + 0.66, hull.halfBreadth(x, BOW_DECK + 0.66), 0.46])],
  tunnels: TUNNELS.map((x) => [x, TUNNEL_Y, TUNNEL_R]),
  window: [(TUNNELS[0] + TUNNELS[1]) / 2, 8, 10.6, 5.6],
  hatches: GA.cargo.bays.flatMap((_, b): Openings['hatches'] => { const { x, hold, open } = hatchway(b); return hold ? [[x - BOX_L / 2 - 0.45, x + BOX_L / 2 + 0.45, open]] : []; })
};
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

const BAY = 14.6, STACK_Y = my(GA.cargo.baseY), D = DEPTH;
const CARGO_COLORS = [0x1d4e7a, 0x1d4e7a, 0xf0f1ee, 0xb7352c, 0xb7352c, 0x2f6f73, 0x8d3b2d, 0x9ba4a8, 0xe08b2c, 0x24384a];
/** Bays whose lowest tiers are plugged in: next to the house, whose lower floors hold the reefer substations, and beside the lashing bridges that carry the sockets. */
const REEFER_BAYS = [12, 13, 14, 15], REEFER_TIERS = 3;
const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** Where the rudders hang and how large they are: from below the counter down to just above the keel line. */
export function rudderPlan() {
  const x = mx(GA.propulsion.rudderStockX), chord = PROP_D * 0.72; let headY = hull.shaftY;
  while (hull.xStart(headY) > x - chord * 0.2 && headY < hull.knuckleY) headY += 0.05;
  return { x, z: [-hull.shaftZ, hull.shaftZ], headY, chord, shaftY: hull.shaftY };
}
/** The turning parts of the rudders; each turns about its own stock. */
export const RUDDERS: THREE.Object3D[] = [];
function buildHull(s: Ship) {
  const h = hull, stripe = 0.9;
  s.mesh('under', h.band(0, DRAUGHT, 70));
  s.mesh('stripe', h.band(DRAUGHT, DRAUGHT + stripe, 3));
  s.mesh('topsides', h.band(DRAUGHT + stripe, D, 26));
  s.mesh('topsides', h.forecastle());
  s.mesh('under', h.flat(0, h.riseX, h.xEnd(0), 0, 160, true));
  s.mesh('under', h.sternCap(0, DRAUGHT, 70)); // as many rows as the bands they meet, so that the edges close
  s.mesh('stripe', h.sternCap(DRAUGHT, DRAUGHT + stripe, 3));
  s.mesh('topsides', h.sternCap(DRAUGHT + stripe, D, 26));
  const top = (x: number) => D + Math.max(0, h.riseAt(x) - 1.3);
  s.mesh('deck', h.flat(top, h.xStart(D), h.xEnd(top(h.xEnd(D))) - 0.02, 0.05, 300));

  // Stern gear, one set per shaft line. The propellers themselves are equipment models.
  const propX = mx(GA.propulsion.propellerX), stockX = mx(GA.propulsion.rudderStockX), shaftY = h.shaftY, { headY } = rudderPlan();
  for (const [side, gen] of [[-1, GA.equipment.motor], [1, GA.equipment.motor2]] as const) {
    const z = side * h.shaftZ, genX = mx(gen.position[0]), base = my(GA.hull.tankTop);
    s.mesh('under', h.skeg(side));
    s.tube('steel', [stockX, headY - 1, z], [stockX, my(GA.steeringGear.flatY), z], 0.45);
    s.tube('steel', [propX + 1.6, shaftY, z], [h.postX + 1.5, shaftY, z], 0.75); // stern tube end
    // Plummer blocks where the shaft runs inside the hull, and the shaft generator's foundation. They reach below the floors, down to the hull
    for (const [x, floor] of [[62.4, Y.shaft - 0.95], [70, Y.tankTop - 0.15]]) s.box('dark', x, (floor + shaftY) / 2, z, 1.2, shaftY - floor + 0.9, 1.6);
    s.box('dark', genX, base - 0.8, z, gen.sizeM[0] * 0.7, 1.62, 1.2); // down to the plating
    s.box('dark', genX, (base + my(gen.position[1])) / 2, z, gen.sizeM[0] * 0.8, my(gen.position[1]) - base, gen.sizeM[2] * 0.9);
  }

  RUDDERS.splice(0, RUDDERS.length, ...addRudders(s, rudderPlan()));

  // Bilge keels, in short lengths that follow the plating
  const keelY = h.bilge * 0.3, keelAt = (x: number) => h.halfBreadth(x, keelY) + 0.15;
  for (let x = 150; x < 255; x += 5) for (const z of [-1, 1]) {
    const slope = (keelAt(x + 5) - keelAt(x)) / 5;
    s.box('under', x + 2.5, keelY - 0.15, z * (keelAt(x) + keelAt(x + 5)) / 2, 5.1 * Math.hypot(1, slope), 0.12, 0.9, { rotY: -z * Math.atan(slope) });
  }
  paintMarks(s); paintStern(s);

  // Rails, open where the mooring lines go over the side
  const sx = h.xStart(D) + 0.3, sb = h.halfBreadth(sx, D) - 0.25;
  for (const z of [1, -1]) {
    for (const [a, b] of [[sx, 1.6], [3.4, 12.1], [13.9, LADDER.x + 0.1], [LADDER.x + 1.7, h.riseFrom + 3]]) {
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
  const wall = (name: string) => mx(GA.bulkheads.find((b) => b.name === name)!.x), er = { aft: wall('Engine room aft'), fwd: wall('Engine room forward') }, tankTop = my(GA.hull.tankTop);
  s.mesh('inner', h.flat(tankTop, h.xStart(tankTop) + 1, LENGTH * 0.93, 0.4));
  s.mesh('platform', h.flat(tankTop, er.aft, er.fwd, 0.4));
  for (const f of ENGINE_FLOORS) s.mesh('platform', plate(er.aft, er.fwd, f.y > 22 ? 29.8 : 22, f.y, f.holes));
  for (const f of ENGINE_FLOORS) if (f.y < 22) for (const z of [-1, 1]) s.mesh('platform', plate(er.aft, ENGINE.tankFrom, 29.8, f.y, f.holes, 22, z));
  for (const y of [Y.treatment, Y.sewage]) s.mesh('platform', plate(AUX_ROOM.x0, AUX_ROOM.x1, 12, y, [holeOf(AUX_TOWERS[0])]));
  s.mesh('platform', h.flat(my(GA.steeringGear.flatY), 1, mx(GA.bulkheads[0].x), 0.4));
  for (const b of GA.bulkheads) { const wall = h.bulkhead(mx(b.x), 0.1, D); s.lines(new THREE.EdgesGeometry(wall, 30), 0.55); s.mesh('bulkhead', wall); }
  // Under-deck passages carrying the long feeders, and the reefer substation flats beside them in the holds
  const px0 = er.fwd, px1 = mx(GA.passages.forwardX), flat = GA.reeferFlats;
  for (const z of [-1, 1]) {
    s.box('inner', (px0 + px1) / 2, D - 2.8, z * 28, px1 - px0, 3.4, 3.2, { edge: true });
    for (const [a, b] of flat.x) s.box('platform', (mx(a) + mx(b)) / 2, my(GA.switchboardFlat.y) - 0.1, z * (flat.zInner + flat.zOuter) / 2 * M, (b - a) * M, 0.2, (flat.zOuter - flat.zInner) * M, { edge: true });
  }
  // The shaft tunnels, the escape trunk, and the watertight doors
  for (const z of [-1, 1]) s.box('inner', (SHAFT.aft + SHAFT.fore) / 2, (Y.tankTop + SHAFT.roof) / 2, z * (SHAFT.z0 + SHAFT.z1) / 2, SHAFT.fore - SHAFT.aft, SHAFT.roof - Y.tankTop, SHAFT.z1 - SHAFT.z0, { edge: true });
  s.box('inner', (TRUNK.x0 + TRUNK.x1) / 2, (Y.tankTop + D) / 2, TRUNK.mid, TRUNK.x1 - TRUNK.x0, D - Y.tankTop, TRUNK.z1 - TRUNK.z0, { edge: true });
  for (const d of WATERTIGHT) s.box('watertight', d.at, (SHAFT_DOORS.includes(d) ? Y.tankTop : Y.passage) + 1.03, d.mid, 0.6, 2.06, d.width, { edge: true });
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
    paintDecal(s, hull.decal(367, 28.6, 15, 4.6, side), 640, 196, text(NAME, 900));
    paintDecal(s, hull.decal(190, 24.4, 52, 13, side, 60, 10), 1536, 384, (g, w, h) => {
      drawLogo(g, h * 0.5, h * 0.5, h * 0.48);
      g.fillStyle = css(COLOR.cream); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `900 ${h * 0.86}px Archivo, Arial, sans-serif`; g.fillText(NAME, h * 1.14, h * 0.54, w - h * 1.18);
    }, 0.45);
    for (const x of [50, 200, 366]) paintDecal(s, hull.decal(x, DRAUGHT - 4, 1.4, 11, side, 4, 30), 64, 512, draughts, 0.75, -110); // drawn before the water, which covers the lower marks
  }
}

/** Name and mark across the transom, which slopes: the lettering follows it. */
function paintStern(s: Ship) {
  const y0 = 20.6, y1 = 31.4, w = 27, g = new THREE.PlaneGeometry(w, y1 - y0, 1, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = (y0 + y1) / 2 + p.getY(i); p.setXYZ(i, hull.xStart(y) - 0.04, y, p.getX(i)); }
  g.computeVertexNormals();
  paintDecal(s, g, 1024, 410, (c, W, H) => {
    c.fillStyle = css(COLOR.cream); c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `900 ${H * 0.74}px Archivo, Arial, sans-serif`; drawLogo(c, H * 0.44, H * 0.5, H * 0.4); c.fillText(NAME, H * 0.96, H * 0.54, W - H * 1);
  });
}

function foremast(s: Ship) {
  const y = BOW.deck, mast = 374;
  s.tube('house', [mast, y, 0], [mast, y + 15, 0], 0.5); s.tube('house', [mast, y + 11, -2.4], [mast, y + 11, 2.4], 0.16);
  s.box('house', mast + 0.5, y + 11.2, 0, 1.6, 0.2, 2.4); s.ball('accent', mast, y + 15.2, 0, 0.35);
}

function cargo(s: Ship) {
  const rand = random(41), reefers = Object.entries(GA.equipment).filter(([id]) => id.startsWith('reeferUnit')).map(([, e]) => e.position);
  /** Lashing bridge across the ship; `sockets`: with outlets for refrigerated containers. */
  const lashingBridge = (lx: number, w: number, lash: number, sockets: boolean) => {
    const top = STACK_Y + lash * BOX_H, posts = Math.round(w / (ROW * 2));
    for (let i = 0; i <= posts; i++) { const z = (i / posts - 0.5) * w; s.box('steel', lx, (D + top) / 2, z, 0.7, top - D, 0.32); s.detail('shoe', 'steel', [lx, D, z], [1, 0, 0]); }
    for (let l = 1; l <= lash; l++) { const y = STACK_Y + l * BOX_H; s.box('steel', lx, y, 0, 1.3, 0.22, w); s.rail([[lx + 0.6, y, -w / 2], [lx + 0.6, y, w / 2]], 1.1, 5, 'rail', true); }
    if (sockets) for (let l = 0; l < lash; l++) for (let z = -w / 2 + ROW * 2; z < w / 2 - ROW; z += ROW * 2) { const y = STACK_Y + l * BOX_H + 1.5; s.plain(() => s.box('accent', lx + 0.42, y, z, 0.16, 0.42, 0.7)); s.detail('socket', 'accent', [lx + 0.44, y, z], [1, 0, 0]); }
  };
  GA.cargo.bays.forEach((bx, b) => {
    const { x, rows, hold, cover, open } = hatchway(b), tiers = GA.cargo.tiers[b], lash = Math.min(3, tiers - 2), w = rows * ROW, hw = cover * 2; // leaves a passage along both sides
    const a = x - BOX_L / 2 - 0.6, c = x + BOX_L / 2 + 0.6, over = (what: 'hatch' | 'on-hold', fn: () => void) => hold ? s.in(`${what}-${hold.no}`, fn) : fn();
    // The coaming: a steel wall round the hatch, which carries the covers. Where no hold lies below, it is a closed box
    if (!hold) s.block('steel', a, c, D, D + 1.5, hw); else { for (const [q, r] of [[a, a + 0.15], [c - 0.15, c]]) s.block('steel', q, r, D, D + 1.5, hw); for (const z of [-1, 1]) s.box('steel', x, D + 0.75, z * (open + cover) / 2, c - a, 1.5, cover - open); }
    // Seen from the passages: brackets that hold up the coaming, the bar along its top, and the clamps of the covers
    for (const z of [-1, 1]) {
      const wall = z * hw / 2, n = Math.round((c - a - 0.8) / 1.5); for (let i = 0; i <= n; i++) { const px = a + 0.4 + (c - a - 0.8) * i / n; s.detail('stay', 'steel', [px, D, wall], [0, 0, z]); if (i < n) s.detail('cleat', 'steel', [px + 0.75, D + 1.53, wall], [0, 0, z]); }
      s.trim('steel', [x, D + 1.45, wall + z * 0.05], [c - a, 0.03, 0.16]); s.trim('steel', [x, D + 0.75, wall + z * 0.035], [c - a, 0.1, 0.07]); s.trim('hatch', [x, D + 1.6, wall - z * 0.07], [BOX_L + 1, 0.2, 0.15]);
    }
    const covers = Math.max(2, Math.round(hw / 14));
    over('hatch', () => { for (let i = 0; i < covers; i++) s.box('hatch', x, D + 1.87, (i - (covers - 1) / 2) * hw / covers, BOX_L + 1, 0.7, hw / covers - 0.25); });
    over('on-hold', () => {
    for (let r = 0; r < rows; r++) {
      const z = (r - (rows - 1) / 2) * ROW, cold = REEFER_BAYS.includes(b) ? REEFER_TIERS : 0, height = Math.max(1, tiers - (rand() > 0.8 ? 1 : 0) - (rand() > 0.94 ? 1 : 0));
      if (Math.abs(z) > hw / 2) for (const d of [-5.8, 5.8]) { s.tube('steel', [x + d, D, z], [x + d, STACK_Y, z], 0.22); s.detail('ring', 'steel', [x + d, D, z], [1, 0, 0]); }
      let color = CARGO_COLORS[Math.floor(rand() * CARGO_COLORS.length)];
      for (let k = 0; k < height; k++) {
        if (rand() > 0.45) color = CARGO_COLORS[Math.floor(rand() * CARGO_COLORS.length)];
        // Slots taken by the detailed refrigerated containers
        if (k === 0 && reefers.some(([x, , rz]) => x === bx && Math.abs(rz * M - z) < 0.1)) continue;
        const y = STACK_Y + (k + 0.5) * (BOX_H + 0.02);
        // Containers just ahead of the house go away with its decks, so that they do not hide the rooms (see Ship.deck)
        if (b === 14) s.deck = Math.min(8, Math.max(1, Math.ceil((y + BOX_H / 2 - 0.5 - my(GA.house.firstDeck)) / (GA.house.deckHeight * M)))); else if (b > 14 && b < 18) s.deck = 1;
        if (k < cold) s.box('box', x, y, z, BOX_L, BOX_H, BOX_W, { color: (r + k) % 5 ? 0xf0f1ee : 0xdfe3e2 }); else s.stow({ x, y, z, bay: b, row: r, tier: k, color }, BOX_L, BOX_H, BOX_W);
        // Refrigerated: machinery at the aft end, plugged into the lashing bridge behind it.
        if (k < cold) { s.box('reeferEnd', x - BOX_L / 2 - 0.03, y, z, 0.08, BOX_H - 0.06, BOX_W - 0.06); s.tube('dark', [x - BOX_L / 2 - 0.08, y - 0.7, z + 0.7], [x - BAY / 2 + 0.45, y - 0.1, z + (r % 2 ? 1 : -1) * 0.4], 0.03); }
        s.deck = 0;
      }
    }
    if (REEFER_BAYS.includes(b)) s.block('reeferGhost', x - BOX_L / 2, x + BOX_L / 2, STACK_Y, STACK_Y + REEFER_TIERS * BOX_H, w, { edge: true });
    s.block('boxGhost', x - BOX_L / 2, x + BOX_L / 2, STACK_Y, STACK_Y + tiers * (BOX_H + 0.02), w, { edge: true });
    });
    // Lashing bridge at the forward end of the bay
    lashingBridge(x + BAY / 2, w, lash, REEFER_BAYS.includes(b + 1));
    if (b === 14) { s.deck = 2; lashingBridge(x - BAY / 2, w, lash, true); s.deck = 0; } // the house stands abaft this bay, so it has one of its own
  });
  buildHolds(s, hull, HOLDS, CARGO_COLORS, random(77));
}

/** From metres (stern, keel) to scene units. */
export const toScene = (g: THREE.Object3D) => { g.scale.setScalar(1 / M); g.position.set(ux(0), uy(0), 0); g.updateMatrixWorld(true); return g; };

export function createTwinIsland(): Ship {
  const s = new Ship(OPENINGS);
  s.group.name = 'TwinIslandHull';
  buildHull(s); cargo(s); aftIsland(s); forwardIsland(s); foremast(s); accommodationLadder(s); pilotLadder(s); flagstaffs(s);
  toScene(s.finish().group);
  return s;
}
