import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { equipment } = await server.ssrLoadModule('/src/core/network.ts');
  const { vesselLayout, SHIP, CARGO, GENERAL_ARRANGEMENT: GA } = await server.ssrLoadModule('/src/vessel/vessel-layout.ts');
  // The same surface the app draws: half-breadth at any (x, y), and the keel line.
  const { shell: hull } = await server.ssrLoadModule('/src/vessel/twin-island/ship.ts');
  const { default: TRAYS } = await server.ssrLoadModule('/src/vessel/cable-trays.json');

  // Hull-owned features (built from the same spec) must line up with their equipment slots.
  for (const id of Object.keys(vesselLayout)) assert(GA.equipment[id], `${id}: missing from general-arrangement.json`);
  assert.equal(vesselLayout.bow.position[0], GA.bowThruster.x, 'bow thruster slot must sit on the hull tunnel (bowThruster.x)');
  assert.equal(vesselLayout.prop.position[0], GA.propulsion.propellerX, 'propeller slot must match propulsion.propellerX');
  assert.equal(vesselLayout.prop.position[1], GA.propulsion.shaftY, 'propeller slot must sit on the shaft line (propulsion.shaftY)');
  for (const b of GA.bulkheads) assert(b.x > hull.xMin && b.x < hull.xMax, `bulkhead ${b.name} outside the hull`);
  for (const b of GA.bulkheads) assert(hull.halfBreadth(b.x, GA.hull.tankTop) > 0, `bulkhead ${b.name}: no hull at the tank top`);
  // Steering gear: on the rudder stock, standing on the steering flat, in the room aft of the aft-peak bulkhead.
  const steer = vesselLayout.eSteer.position;
  assert.equal(steer[0], GA.propulsion.rudderStockX, 'eSteer must stand on the rudder stock (propulsion.rudderStockX)');
  assert.equal(steer[2], 0, 'eSteer must stand on the centreline (rudder stock)');
  assert(Math.abs(steer[1] - (GA.steeringGear.flatY + .033)) < .002, 'eSteer must stand on the steering flat (steeringGear.flatY)');
  assert(GA.steeringGear.accessX < GA.bulkheads[0].x, 'steering gear access must be aft of the aft-peak bulkhead');
  // Compartments run transom -> bulkheads -> stem; each 'hull' slot names the one it stands in.
  const bulkheadXs = GA.bulkheads.map(b => b.x);
  assert.equal(GA.compartments.order.length, bulkheadXs.length + 1, 'compartments.order needs one entry per space between bulkheads');
  const compartmentAt = x => GA.compartments.order[bulkheadXs.filter(b => x > b).length];
  const BULKHEAD_CLEAR = .10;
  const inCompartment = {};

  const { createVesselEquipment } = await server.ssrLoadModule('/src/vessel/vessel.ts');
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
    const box = new THREE.Box3().setFromObject(model);
    if (placement.space === 'external') {
      assert.equal(item.id, 'prop', 'Only the main propeller is external equipment');
      // The stern is shaped around these spec dimensions; the propeller model must match them.
      const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
      assert(Math.abs(size.y - GA.propulsion.propellerDiameter) <= .03, `prop: model diameter ${size.y.toFixed(3)} differs from propulsion.propellerDiameter`);
      assert(size.x <= GA.propulsion.propellerLength + .03, `prop: model length ${size.x.toFixed(3)} exceeds propulsion.propellerLength`);
      assert(Math.abs(centre.x - GA.propulsion.propellerX) <= .03, 'prop: model is not centred on propulsion.propellerX');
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
  // The propeller shaft runs from the motor to the propeller along the centreline; nothing else may sit in its path.
  const shaftEnd = id => { const model = createVesselEquipment(equipment.find(e => e.id === id)); const point = model.position.clone(); point.y += id === 'prop' ? 0 : model.userData.height * (id === 'motor' ? .4464 : .5); return point; };
  const shaftBox = new THREE.Box3().setFromPoints([shaftEnd('motor'), shaftEnd('prop')]).expandByScalar(.06);
  for (const { id, box } of bounds) if (id !== 'motor') assert(!box.intersectsBox(shaftBox), `${id}: intersects the propeller shaft`);
  for (let i = 0; i < bounds.length; i++) for (let j = i + 1; j < bounds.length; j++) {
    const overlap = bounds[i].box.clone().intersect(bounds[j].box).getSize(new THREE.Vector3());
    assert(!(overlap.x > .025 && overlap.y > .025 && overlap.z > .025), `${bounds[i].id} overlaps ${bounds[j].id}`);
  }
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
  console.log(`Layout passed against the twin-island hull: ${equipment.length} equipment models and ${Object.keys(TRAYS.routes).length} cable routes checked.`);
} finally {
  await server.close();
}
