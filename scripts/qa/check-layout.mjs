import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { byId, equipment, connections, SHAFT_LINES } = await server.ssrLoadModule('/src/core/network.ts');
  const { vesselLayout, SHIP, CARGO, GENERAL_ARRANGEMENT: GA } = await server.ssrLoadModule('/src/vessel/vessel-layout.ts');
  // The same surface the app draws: half-breadth at any (x, y), and the keel line.
  const { shell: hull } = await server.ssrLoadModule('/src/vessel/twin-island/ship.ts');
  const { default: TRAYS } = await server.ssrLoadModule('/src/vessel/cable-trays.json');

  // Hull-owned features (built from the same spec) must line up with their equipment slots.
  for (const id of Object.keys(vesselLayout)) assert(GA.equipment[id], `${id}: missing from general-arrangement.json`);
  assert.deepEqual([vesselLayout.bow.position[0], vesselLayout.bow2.position[0]], GA.bowThruster.x, 'bow thruster slots must sit on the hull tunnels (bowThruster.x)');
  assert.equal(TRAYS.routes.bowFeed.waypoints.at(-1)[0], GA.bowThruster.x[0], 'thruster 1 cable must end at its tunnel');
  // Two shaft lines, port and starboard: propeller, shaft generator, engine, converter and rudder all sit on their own side.
  const P = GA.propulsion;
  for (const [l, side, steer] of [[SHAFT_LINES[0], -1, 'eSteer'], [SHAFT_LINES[1], 1, 'steer1']]) {
    const at = id => vesselLayout[id].position, z = side * P.shaftZ;
    assert.deepEqual(at(l.prop), [P.propellerX, P.shaftY, z], `${l.prop} must sit at the aft end of its shaft line`);
    for (const id of [l.engine, l.gen]) assert.equal(at(id)[2], z, `${id} must sit on the ${l.label} shaft line`);
    assert(at(l.prop)[0] < at(l.gen)[0] && at(l.gen)[0] < at(l.engine)[0], `${l.label} shaft line must run engine, generator, propeller`);
    assert.deepEqual(at(steer), [P.rudderStockX, GA.steeringGear.flatY + .033, z], `${steer} must stand on the ${l.label} rudder stock, on the steering flat`);
  }
  for (const b of GA.bulkheads) assert(b.x > hull.xMin && b.x < hull.xMax, `bulkhead ${b.name} outside the hull`);
  for (const b of GA.bulkheads) assert(hull.halfBreadth(b.x, GA.hull.waterline) > 0, `bulkhead ${b.name}: no hull at the waterline`);
  assert(GA.steeringGear.accessX < GA.bulkheads[0].x, 'steering gear access must be aft of the aft-peak bulkhead');
  // Compartments run transom -> bulkheads -> stem; each 'hull' slot names the one it stands in.
  const bulkheadXs = GA.bulkheads.map(b => b.x);
  assert.equal(GA.compartments.order.length, bulkheadXs.length + 1, 'compartments.order needs one entry per space between bulkheads');
  const compartmentAt = x => GA.compartments.order[bulkheadXs.filter(b => x > b).length];
  const BULKHEAD_CLEAR = .10;
  const inCompartment = {};

  const { createVesselEquipment } = await server.ssrLoadModule('/src/vessel/equipment.ts');
  const tolerance = .015;
  /** World-space vertices of every mesh in a model. */
  const verticesOf = (model) => {
    model.updateMatrixWorld(true);
    const out = [];
    model.traverse((child) => {
      const pos = child.isMesh && child.geometry?.attributes?.position;
      if (!pos) return;
      for (let i = 0; i < pos.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld));
    });
    return out;
  };
  const bounds = [];
  for (const item of equipment) {
    const placement = vesselLayout[item.id];
    assert(placement, `Missing vessel placement: ${item.id}`);
    const model = createVesselEquipment(item);
    const box = new THREE.Box3().setFromObject(model, true);
    if (placement.space === 'external') {
      assert.equal(item.kind, 'propeller', 'Only the propellers are external equipment');
      // The stern is shaped around these spec dimensions; the propeller model must match them.
      const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
      assert(Math.abs(model.userData.radius * 2 - GA.propulsion.propellerDiameter) <= .03, `prop: model diameter ${(model.userData.radius * 2).toFixed(3)} differs from propulsion.propellerDiameter`);
      assert(size.x <= GA.propulsion.propellerLength + .03, `prop: model length ${size.x.toFixed(3)} exceeds propulsion.propellerLength`);
      assert(box.min.x < GA.propulsion.propellerX && box.max.x > GA.propulsion.propellerX && Math.abs(centre.y - P.shaftY) <= .03, 'prop: the hub is not on propulsion.propellerX and the shaft line');
      // Clear of the hull above it, of the keel line below it, and of the other propeller
      const tip = P.propellerDiameter / 2, hullAbove = hull.keel(P.propellerX);
      assert(hullAbove - (P.shaftY + tip) > tip * .2 && P.shaftY - tip > GA.hull.keel && P.shaftZ > tip * 1.2, `${item.id}: propeller tip clearance too small (${(hullAbove - P.shaftY - tip).toFixed(2)})`);
      continue;
    }
    if (placement.space === 'house') {
      assert(box.min.x >= SHIP.house.minX && box.max.x <= SHIP.house.maxX, `${item.id}: outside accommodation length`);
      assert(box.min.z >= -SHIP.house.halfWidth && box.max.z <= SHIP.house.halfWidth, `${item.id}: outside accommodation width`);
      assert(box.min.y >= SHIP.mainDeck && box.max.y <= SHIP.house.roof, `${item.id}: outside accommodation height`);
    } else if (placement.space === 'casing') {
      const c = GA.casing;
      assert(box.min.x >= c.minX && box.max.x <= c.maxX && Math.max(-box.min.z, box.max.z) <= c.halfWidth && box.min.y >= SHIP.mainDeck && box.max.y <= c.top, `${item.id}: outside the engine casing`);
    } else if (placement.space === 'cargo') {
      const halfWidth = (CARGO.rows - 1) * CARGO.rowPitch / 2 + CARGO.width / 2;
      const bayMin = Math.min(...CARGO.bays) - CARGO.length / 2;
      const bayMax = Math.max(...CARGO.bays) + CARGO.length / 2;
      assert(box.min.x >= bayMin - tolerance && box.max.x <= bayMax + tolerance, `${item.id}: outside cargo bays length`);
      assert(box.min.z >= -halfWidth - tolerance && box.max.z <= halfWidth + tolerance, `${item.id}: outside cargo bay width`);
      assert(box.min.y >= SHIP.mainDeck - tolerance, `${item.id}: below main deck`);
    } else {
      // Every vertex must lie inside the real shell: above the local keel, within the half-breadth at its own height,
      // and (for machinery in the hull) under the local main deck.
      let worst = { excess: -Infinity };
      for (const v of verticesOf(model)) {
        const keel = hull.keel(v.x), deck = SHIP.mainDeck;
        assert(keel !== null, `${item.id}: outside the hull length at x=${v.x.toFixed(2)}`);
        if (placement.space === 'hull') {
          assert(v.y >= keel - tolerance, `${item.id}: below the keel at x=${v.x.toFixed(2)} (y=${v.y.toFixed(3)}, keel ${keel.toFixed(3)})`);
          assert(v.y <= deck + tolerance, `${item.id}: above the main deck at x=${v.x.toFixed(2)} (y=${v.y.toFixed(3)}, deck ${deck.toFixed(3)})`);
        }
        const excess = Math.abs(v.z) - hull.halfBreadth(v.x, Math.min(v.y, deck - .01));
        if (excess > worst.excess) worst = { excess, v };
      }
      assert(worst.excess <= tolerance, `${item.id}: protrudes ${worst.excess.toFixed(3)} through the hull at x=${worst.v?.x.toFixed(2)} y=${worst.v?.y.toFixed(2)}`);
    }
    if (placement.space === 'hull') {
      const declared = GA.equipment[item.id].compartment, actual = compartmentAt(box.getCenter(new THREE.Vector3()).x);
      assert(GA.compartments.names[declared], `${item.id}: unknown compartment '${declared}'`);
      assert.equal(actual, declared, `${item.id}: stands in ${actual}, but general-arrangement.json says ${declared}`);
      for (const bx of bulkheadXs) {
        const gap = Math.max(box.min.x - bx, bx - box.max.x);
        assert(gap >= BULKHEAD_CLEAR, `${item.id}: ${gap < 0 ? 'crosses' : `only ${gap.toFixed(3)} from`} the bulkhead at x=${bx}`);
      }
      (inCompartment[declared] ??= []).push(item.id);
    }
    if (placement.space === 'deck') {
      const halfWidth = (CARGO.rows - 1) * CARGO.rowPitch / 2 + CARGO.width / 2;
      for (const x of CARGO.bays) {
        const cargo = new THREE.Box3(new THREE.Vector3(x-CARGO.length/2,SHIP.mainDeck+.1,-halfWidth),new THREE.Vector3(x+CARGO.length/2,CARGO.baseY+Math.max(...CARGO.tiers)*CARGO.height,halfWidth));
        assert(!box.intersectsBox(cargo), `${item.id}: intersects a container stack`);
      }
    }
    bounds.push({ id: item.id, box });
  }
  // Each shaft runs level from its engine through the shaft generator to the propeller; nothing else may sit in its path.
  for (const l of SHAFT_LINES) {
    const engine = vesselLayout[l.engine], up = (id, metres) => vesselLayout[id].position[1] + metres / GA.hull.metresPerUnit;
    // Height of the shaft in each model, above its origin (scripts/blender/equipment/propulsion.py)
    assert(Math.abs(up(l.gen, 1.6) - P.shaftY) < .01, `${l.gen}: rotor is off the shaft line`);
    assert(Math.abs(up(l.engine, 3.35) - P.shaftY) < .01, `${l.engine}: crankshaft is off the shaft line`);
    const z = vesselLayout[l.prop].position[2];
    const shaftBox = new THREE.Box3(new THREE.Vector3(P.propellerX, P.shaftY - .12, z - .12), new THREE.Vector3(engine.position[0] - engine.size[0] / 2, P.shaftY + .12, z + .12));
    for (const { id, box } of bounds) if (id !== l.gen && id !== l.engine) assert(!box.intersectsBox(shaftBox), `${id}: intersects the ${l.label} propeller shaft`);
  }
  // No model may be larger than the real machine (plus its plinth). Switchboards are drawn with some doors open, so their depth is free.
  const report = [];
  for (const { id, box } of bounds) {
    const placement = vesselLayout[id], got = box.getSize(new THREE.Vector3()).toArray(), want = [...placement.size];
    if (Math.abs(Math.sin(placement.rotation ?? 0)) > .5) want.reverse();
    report.push(`${id} ${got.map(v => (v * 4).toFixed(1)).join('x')}`);
    // The impeller of a thruster fills the hull's tunnel, below the housing that sizeM describes.
    if (byId[id].kind === 'thruster') continue;
    const board = ['bus', 'reefer'].includes(byId[id].kind);
    assert(got.every((v, i) => (board && i === 2) || v <= want[i] + .12), `${id}: ${got.map(v => (v * 4).toFixed(2))} m is larger than its real size ${want.map(v => (v * 4).toFixed(2))} m`);
  }
  if (process.env.SIZES) console.log(report.join('\n'));
  for (let i = 0; i < bounds.length; i++) for (let j = i + 1; j < bounds.length; j++) {
    const overlap = bounds[i].box.clone().intersect(bounds[j].box).getSize(new THREE.Vector3());
    assert(!(overlap.x > .025 && overlap.y > .025 && overlap.z > .025), `${bounds[i].id} overlaps ${bounds[j].id}`);
  }
  // Reefer substations stand on their platforms.
  for (const k of 'ABCD') for (const id of [`txReefer${k}`, `reefer${k}`]) {
    const { box } = bounds.find(b => b.id === id), flat = GA.reeferFlats;
    const near = Math.min(Math.abs(box.min.z), Math.abs(box.max.z)), far = Math.max(Math.abs(box.min.z), Math.abs(box.max.z));
    assert(flat.x.some(([a, b]) => box.min.x >= a && box.max.x <= b) && near >= flat.zInner && far <= flat.zOuter, `${id}: hangs over the edge of its platform`);
  }
  // The rudders face outwards, sit below the counter and do not reach the propellers at any helm angle; the ladder ends just above the water
  const { rudderPlan } = await server.ssrLoadModule('/src/vessel/twin-island/ship.ts'), { LADDER } = await server.ssrLoadModule('/src/vessel/twin-island/deck-life.ts');
  const { addRudders } = await server.ssrLoadModule('/src/vessel/twin-island/rudder.ts'), RUDDERS = addRudders({ mesh: (_, g) => new THREE.Mesh(g) }, rudderPlan());
  assert.equal(RUDDERS.length, 6, 'two rudders in three materials');
  for (const r of RUDDERS) {
    const p = r.geometry.attributes.position, [A, B, C] = [0, 1, 2].map(() => new THREE.Vector3()); let volume = 0;
    for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2); volume += A.dot(B.cross(C)) / 6; }
    assert(volume > 0, 'a rudder surface is inside out');
    for (const angle of [-20, 0, 20]) { r.rotation.y = angle * Math.PI / 180; r.updateMatrix(); const b = new THREE.Box3().setFromBufferAttribute(p.clone().applyMatrix4(r.matrix)); assert(b.max.x < GA.propulsion.propellerX * 4 + 200 - .5, `rudder reaches the propeller at ${angle} degrees (${b.max.x})`); assert(b.min.y > 0, 'rudder below the keel'); }
    r.rotation.y = 0;
  }
  assert(LADDER.foot[1] - 15.5 > 5 && LADDER.foot[1] - 15.5 <= 9.01, 'the accommodation ladder should end clear of the sea, and at most 9 m up the pilot ladder');

  // Fishing boats at sea: two hours each at full speed, stopped, and speeding up and slowing down. Never near the ship or each other, and never popping in or out.
  const { FishingFleet } = await server.ssrLoadModule('/src/vessel/open-sea.ts');
  for (const way of [() => 9.5, () => 0, t => 9.5 * Math.max(0, Math.sin(t / 900))]) for (let seed = 1; seed < 5; seed++) {
    let s = seed * 991; const fleet = new FishingFleet(() => ((s = s * 16807 % 2147483647) - 1) / 2147483646); let last = new Map(), seen = 0;
    for (let t = 0; t < 7200; t += .5) {
      fleet.step(.5, way(t)); const now = new Map(fleet.boats.map(b => [b.id, FishingFleet.shows(b)])); seen += now.size;
      for (const b of fleet.boats) { assert(Math.hypot(b.x, b.z) >= 1500 && Math.abs(b.z) >= 1500, 'a fishing boat is too close, or crosses the track'); for (const c of fleet.boats) assert(c === b || Math.hypot(b.x - c.x, b.z - c.z) >= 1000, 'two fishing boats are too close'); }
      for (const id of new Set([...now.keys(), ...last.keys()])) assert(Math.abs((now.get(id) ?? 0) - (last.get(id) ?? 0)) < .12 || t === 0, 'a fishing boat pops in or out'); last = now;
    }
    assert(seen / 14400 >= 3 && seen / 14400 <= 5, 'there should be three to five fishing boats');
  }

  // Tanks: inside the shell, inside one compartment, clear of each other and of every machine. Pipes: inside the shell and clear of the machines they do not serve.
  const { TANK_SHAPES, SOUNDINGS, PIPES, insideTank, tankWalls, tankFloor } = await server.ssrLoadModule('/src/vessel/twin-island/tank-plan.ts');
  const { TANKS } = await server.ssrLoadModule('/src/core/tanks.ts');
  const m = GA.hull.metresPerUnit, metres = (x, y, z) => [x * m + 200, (y - GA.hull.keel) * m, z * m], units = ([x, y, z]) => new THREE.Vector3((x - 200) / m, y / m + GA.hull.keel, z / m);
  const problems = [], shapes = Object.entries(TANK_SHAPES), steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  assert.deepEqual(TANKS.map(t => t.id).sort(), Object.keys(TANK_SHAPES).sort(), 'every tank needs both a shape and a description');
  for (const t of TANKS) for (const id of t.serves) assert(byId[id], `${t.id}: unknown machine ${id}`);
  const { buildTank } = await server.ssrLoadModule('/src/vessel/twin-island/tanks.ts');
  for (const [id, t] of shapes) {
    // The drawn steel is closed, faces outwards, and holds what the sounding table says (less 2 % for frames)
    const p = buildTank(id).solid.attributes.position, [A, B, C] = [0, 1, 2].map(() => new THREE.Vector3()); let volume = 0;
    for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2); volume += A.dot(B.cross(C)) / 6; }
    if (Math.abs(volume * .98 / SOUNDINGS[id].capacity - 1) > .04) problems.push(`${id}: drawn volume ${Math.round(volume)} m3, table ${Math.round(SOUNDINGS[id].capacity)} m3`);
    assert(SOUNDINGS[id].capacity > 1, `${id}: no volume`);
    for (const b of bulkheadXs) if ((b * m + 200) > t.x[0] + .05 && (b * m + 200) < t.x[1] - .05 && t.y[0] < 33) problems.push(`${id}: crosses the bulkhead at ${b * m + 200} m`);
    for (const x of steps(t.x[0] + .05, t.x[1] - .05, 6)) for (const y of steps(tankFloor(t, x) + .02, t.y[1] - .02, 8)) {
      const [a, b] = tankWalls(t, x, y); if (b - a < .3) problems.push(`${id}: pinched at x ${x.toFixed(1)}, y ${y.toFixed(1)}`);
      if (y < 33 && b > hull.halfBreadth((x - 200) / m, y / m + GA.hull.keel) * m - .2) problems.push(`${id}: outside the shell at x ${x.toFixed(1)}, y ${y.toFixed(1)}`);
      for (const z of steps(a + .05, b - .05, 5)) for (const s of t.side ? [t.side] : [-1, 1]) for (const [other, o] of shapes) if (other !== id && insideTank(o, [x, y, s * z])) problems.push(`${id}: overlaps ${other}`);
    }
    for (const { id: eq, box } of bounds) for (const x of steps(box.min.x, box.max.x, 5)) for (const y of steps(box.min.y + .06, box.max.y, 5)) for (const z of steps(box.min.z, box.max.z, 5)) if (insideTank(t, metres(x, y, z))) problems.push(`${id}: ${eq} stands in it`);
  }
  for (const p of PIPES) for (let i = 1; i < p.path.length; i++) {
    const a = new THREE.Vector3(...p.path[i - 1]), b = new THREE.Vector3(...p.path[i]), n = Math.ceil(a.distanceTo(b) / .4);
    for (let k = 0; k <= n; k++) {
      const q = a.clone().lerp(b, k / n), at = units(q.toArray());
      if (q.y < 33 && hull.halfBreadth(at.x, at.y) * m < Math.abs(q.z) + p.r) problems.push(`pipe ${p.id}: outside the shell at ${q.toArray().map(v => v.toFixed(1))}`);
      for (const { id: eq, box } of bounds) if (!p.ends.includes(eq) && box.distanceToPoint(at) < p.r / m) problems.push(`pipe ${p.id}: runs through ${eq} at ${q.toArray().map(v => v.toFixed(1))}`);
      for (const [id, t] of shapes) if (!p.ends.includes(id) && insideTank(t, q.toArray())) problems.push(`pipe ${p.id}: runs through tank ${id} at ${q.toArray().map(v => v.toFixed(1))}`);
    }
  }
  if (process.env.SIZES) console.log(TANKS.map(t => `${t.id} ${Math.round(SOUNDINGS[t.id].capacity)} m3`).join('\n'));
  assert.equal(problems.length, 0, `tanks and pipes:\n${[...new Set(problems.map(p => p.replace(/ at .*/, '')))].map(k => problems.find(p => p.startsWith(k))).join('\n')}`);
  // Every cable has a supply route, except short leads and the shaft line.
  for (const c of connections) assert(TRAYS.routes[c.id] || /^((engineS|s)haft2?|egBreaker|reeferPlug.)$/.test(c.id), `${c.id}: no cable route`);
  for (const id of Object.keys(TRAYS.routes)) assert(connections.some(c => c.id === id), `${id}: route without a connection`);
  // Cables: inside the ship, and through a bulkhead only where a transit is fitted.
  const inBox = (b, x, y, z) => x >= b.minX && x <= b.maxX && Math.abs(z) <= b.halfWidth && y >= SHIP.mainDeck && y <= (b.top ?? SHIP.house.roof);
  for (const [id, { waypoints }] of Object.entries(TRAYS.routes)) waypoints.forEach((b, i) => {
    const a = waypoints[i - 1] ?? b;
    for (let k = 0; k <= 20; k++) {
      const [x, y, z] = a.map((v, c) => v + (b[c] - v) * k / 20);
      assert(y <= SHIP.mainDeck ? Math.abs(z) < hull.halfBreadth(x, y) && y > hull.keel(x) : inBox(GA.house, x, y, z) || inBox(GA.casing, x, y, z), `${id}: cable leaves the ship at ${[x, y, z].map(v => v.toFixed(2))}`);
    }
    if (a[1] <= SHIP.mainDeck) for (const bh of GA.bulkheads) if ((a[0] - bh.x) * (b[0] - bh.x) < 0) {
      assert(TRAYS.mctTransits.some(t => t.bulkheadX === bh.x && Math.hypot(t.position[1] - a[1], t.position[2] - a[2]) < .25), `${id}: crosses the ${bh.name} bulkhead without a transit`);
    }
  });
  for (const id of GA.compartments.order) console.log(`  ${GA.compartments.names[id].padEnd(48)} ${(inCompartment[id] ?? []).join(', ') || '-'}`);
  // The parts for the walk are kept by name: two kits with the same name in them would overwrite each other
  const owner = new Map(); for (const kit of fs.readdirSync('public/models/ship').filter((f) => f.endsWith('_kit.glb'))) { const d = fs.readFileSync(`public/models/ship/${kit}`); for (const { name } of JSON.parse(d.toString('utf8', 20, 20 + d.readUInt32LE(12))).nodes) { assert(!owner.has(name), `${kit} and ${owner.get(name)} both have a part '${name}'`); owner.set(name, kit); } }
  console.log(`Layout passed against the twin-island hull: ${equipment.length} equipment models and ${Object.keys(TRAYS.routes).length} cable routes checked.`);
} finally {
  await server.close();
}
