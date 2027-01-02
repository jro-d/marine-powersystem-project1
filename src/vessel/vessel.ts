import * as THREE from 'three';
import { GENERAL_ARRANGEMENT as GA } from './vessel-layout';
import CABLE_TRAYS from './cable-trays.json';
import { ladderWidth, RUNG_TOP } from './cables';
import { createTwinIsland } from './twin-island/ship';
import { TankView } from './twin-island/tanks';
import { addDeckLife } from './twin-island/deck-life';
import { addFittings } from './twin-island/fittings';
import type { Ship } from './twin-island/kit';

export type HullLook = 'glass' | 'solid';

type Tier = keyof typeof CABLE_TRAYS.tiers;
/** Ladders are tinted by voltage in the flow view, and galvanised steel in the real-wire view. */
const GALVANISED = 0xa7b1b6;
export function setWireDuctLook(ship: THREE.Group, real: boolean) {
  for (const mesh of (ship.userData.wireDucts as THREE.Group).children as THREE.InstancedMesh[]) {
    const m = mesh.material as THREE.MeshStandardMaterial, own = mesh.userData.flow as { color: number; opacity: number };
    m.color.setHex(real && mesh.name.startsWith('CableTray') ? GALVANISED : own.color);
    m.opacity = real ? 1 : own.opacity; m.transparent = !real; m.depthWrite = real; m.metalness = real ? .55 : .3; m.needsUpdate = true;
  }
}
/** Cable ladders and bulkhead transits, drawn from the same file that routes the cables. */
function createWireDucts(): THREE.Group {
  const group = new THREE.Group(); group.name = 'VesselWireDucts';
  const unit = new THREE.BoxGeometry(1, 1, 1), AXIS = new THREE.Vector3(1, 0, 0);
  const batch = (name: string, color: string | number, opacity: number, parts: THREE.Matrix4[]) => {
    const mesh = new THREE.InstancedMesh(unit, new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: .3, transparent: true, opacity, depthWrite: false }), parts.length);
    parts.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.userData.flow = { color: mesh.material.color.getHex(), opacity };
    mesh.name = name; mesh.frustumCulled = false; mesh.renderOrder = 2; group.add(mesh);
  };
  for (const tier of Object.keys(CABLE_TRAYS.tiers) as Tier[]) {
    const { trayDepth: d, color } = CABLE_TRAYS.tiers[tier], parts: THREE.Matrix4[] = [];
    for (const tray of CABLE_TRAYS.trays) if (tray.tier === tier) for (let i = 1; i < tray.points.length; i++) {
      const a = new THREE.Vector3(...tray.points[i - 1] as [number, number, number]), b = new THREE.Vector3(...tray.points[i] as [number, number, number]);
      const dir = b.clone().sub(a), len = dir.length(), w = ladderWidth(tray.points[i - 1], tray.points[i]), q = new THREE.Quaternion().setFromUnitVectors(AXIS, dir.normalize());
      const part = (along: number, across: number, sx: number, sy: number, sz: number, y: number) => parts.push(new THREE.Matrix4().compose(
        new THREE.Vector3(along, y, across).applyQuaternion(q).add(a), q, new THREE.Vector3(sx, sy, sz)));
      for (const side of [-1, 1]) part(len / 2, side * w / 2, len + w, d, .012, RUNG_TOP + d * .35);
      const rungs = Math.max(1, Math.round(len / .4)); for (let r = 0; r <= rungs; r++) part(len * r / rungs, 0, .02, .012, w, RUNG_TOP - .006);
      // Hangers from the deck above, every 2.5 units (10 m)
      const drop = GA.hull.mainDeck - a.y;
      if (tray.mount === 'deckhead') for (let x = .4; x < len; x += 2.5) for (const side of [-1, 1]) parts.push(new THREE.Matrix4().compose(
        new THREE.Vector3(x, (drop - d) / 2, side * (w / 2 + .01)).applyQuaternion(q).add(a), q, new THREE.Vector3(.014, drop + d, .008)));
    }
    batch(`CableTray_${tier.toUpperCase()}_Ducts`, color, .42, parts);
  }
  batch('Bulkhead_MCT_Transits', 0x334155, .8, CABLE_TRAYS.mctTransits.map((t) => new THREE.Matrix4().compose(
    new THREE.Vector3(...t.position as [number, number, number]), new THREE.Quaternion(), new THREE.Vector3(.1, t.height, t.width))));
  return group;
}

/** `onLoad` runs whenever more of the deck gear has loaded. */
export function createVessel(onLoad?: () => void): THREE.Group {
  const ship = new THREE.Group();
  const hullShell = new THREE.Group();
  hullShell.name = 'VesselHullShell';
  const wireDucts = createWireDucts();
  const twinIsland = createTwinIsland();
  hullShell.add(twinIsland.group);
  if (typeof window !== 'undefined') { addFittings(twinIsland, onLoad); ship.userData.waveFlag = addDeckLife(twinIsland, onLoad); }
  ship.add(hullShell, wireDucts);
  Object.assign(ship.userData, { hullShell, wireDucts, twinIsland, hullRoot: twinIsland.group });
  addArcReliefDuct(hullShell, ship);
  return ship;
}

/** The tanks and their pipes, built the first time they are asked for. */
export function vesselTanks(ship: THREE.Group): TankView {
  if (!ship.userData.tanks) { ship.userData.tanks = new TankView(); ship.add(ship.userData.tanks.group); }
  return ship.userData.tanks;
}

/** Show or hide the vessel hull & cargo while keeping the 3D segregated wire ducts and bulkhead MCT transits visible. */
export function setVesselHullVisible(ship: THREE.Group, visible: boolean) {
  (ship.userData.hullShell as THREE.Group).visible = visible;
}

/** Open the plating over the bow thruster room on the side seen (-1 port, 1 starboard), or close it (0). Solid look only. */
export function setThrusterCutaway(ship: THREE.Group, side: -1 | 0 | 1) { (ship.userData.twinIsland as Ship).setCutaway(side); }

/** `lift` runs from 0, closed, to 1, when the roof of the wheelhouse is gone. The simple shapes make way for models while the bridge is shown. */
export function setBridgeRoof(ship: THREE.Group, lift: number, bridgeShown: boolean) {
  const s = ship.userData.twinIsland as Ship, up = lift * lift * ROOF_RISE;
  for (const layer of ['bridge-top', 'bridge-walls'] as const) s.setLayer(layer, lift < 1, up); s.setLayer('bridge-simple', !bridgeShown && lift < 1, up); s.setLayer('bridge-room', lift > 0);
}
/** Take off the forward house from deck `below` up. What stood above `from` hangs `lift` metres higher, or is gone when `lift` is null. */
export function setHouse(ship: THREE.Group, below: number, from: number, lift: number | null) { (ship.userData.twinIsland as Ship).setHouse(below, from, lift); }
/** For somebody who walks through the ship: decks `real` of the forward house have walls with real windows and doors, and so has the engine
 * casing. `bridge`: the wheelhouse makes way for its room. `outside`: the ship is seen at all, and not only the inside below deck.
 * With null the ship is whole again. */
export function setWalkDecks(ship: THREE.Group, walk: { real: number[]; bridge: boolean; outside: boolean } | null) {
  const s = ship.userData.twinIsland as Ship, bridge = !!walk?.bridge; s.group.visible = !walk || walk.outside;
  s.setHouse(99, 99, 0); if (!walk) s.lookFrom(null); s.openDecks(walk?.real ?? [], !!walk); for (const layer of ['house-slab', 'casing-walls', 'stores'] as const) s.setLayer(layer, !walk); for (const layer of ['walk-slab', 'walk-casing'] as const) s.setLayer(layer, !!walk);
  s.setLayer('bridge-top', true); s.setLayer('bridge-walls', !bridge); s.setLayer('bridge-simple', !bridge); s.setLayer('bridge-room', false); s.setLayer('wing-doors', !bridge); s.setLayer('bridge-floor', !bridge);
}
/** Open a cargo hold: its hatch covers rise by `lift` metres, or are gone when `lift` is null, and its side is cut away towards the camera. null closes it. */
export function openHold(ship: THREE.Group, hold: { no: number; x0: number; x1: number } | null, side: -1 | 1 = 1, lift: number | null = 0) { (ship.userData.twinIsland as Ship).openHold(hold?.no ?? 0, hold?.x0, hold?.x1, side, lift); }
/** Open the stores on deck, whose rooms then take the place of the closed shapes. */
export function setStores(ship: THREE.Group, open: boolean) { (ship.userData.twinIsland as Ship).setLayer('stores', !open); }
/** Metres the roof rises before it is gone. */
export const ROOF_RISE = 26;

/** Switch the ship between the translucent 'glass' look, with the machinery visible, and its solid painted look. */
export function setVesselHullLook(ship: THREE.Group, look: HullLook) {
  (ship.userData.twinIsland as Ship).setLook(look);
  const arcMats = ship.userData.arcDuctMaterials as THREE.MeshStandardMaterial[] | undefined;
  if (arcMats) {
    for (const m of arcMats) {
      m.transparent = look === 'glass';
      m.opacity = look === 'glass' ? 0.22 : 1.0;
      m.depthWrite = look !== 'glass';
      m.side = THREE.FrontSide;
      m.needsUpdate = true;
    }
  }
  const arcEdges = ship.userData.arcDuctEdges as THREE.LineSegments[] | undefined;
  if (arcEdges) {
    for (const e of arcEdges) e.visible = look === 'glass';
  }
}

function addArcReliefDuct(parent: THREE.Group, ship: THREE.Group) {
  // IEC 62271-200 arc pressure relief for the 6.6 kV switchboards: a plenum on each board, a header under the main deck
  // and a hooded vent on the open port side deck beside the casing.
  const arcDuct = new THREE.Group();
  arcDuct.name = 'ArcPressureReliefDuct';
  arcDuct.renderOrder = 3;

  const makeArcMat = (color: number) =>
    new THREE.MeshStandardMaterial({
      color,
      metalness: 0.32,
      roughness: 0.55,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.FrontSide
    });

  const bodyMat = makeArcMat(0x475569);
  const hoodMat = makeArcMat(0x1e293b);
  const warnMat = makeArcMat(0xeab308);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.22, depthWrite: false });
  const arcEdges: THREE.LineSegments[] = [];

  const addDuctPart = (size: [number, number, number], at: [number, number, number], mat: THREE.MeshStandardMaterial, outlined = true) => {
    const geo = new THREE.BoxGeometry(...size);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...at);
    m.renderOrder = 3;
    arcDuct.add(m);
    if (outlined) {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      e.position.set(...at);
      e.renderOrder = 4;
      arcDuct.add(e);
      arcEdges.push(e);
    }
  };

  const deck = GA.hull.mainDeck, headerY = deck - .2, vent = { x: -27.2, z: -7.1 };
  const boards = [GA.equipment.busA, GA.equipment.busB].map((e) => ({ x: e.position[0], z: e.position[2], top: e.position[1] + e.sizeM[1] / GA.hull.metresPerUnit }));
  for (const b of boards) {
    const x = vent.x; // clear of the cable risers over the middle of each board
    addDuctPart([1, .3, .6], [x, b.top + .16, b.z], bodyMat);
    addDuctPart([.36, headerY - b.top - .3, .36], [x, (headerY + b.top + .3) / 2, b.z], bodyMat);
  }
  const zEnd = Math.max(...boards.map((b) => b.z)) + .18;
  addDuctPart([.36, .22, zEnd - vent.z + .18], [vent.x, headerY, (zEnd + vent.z - .18) / 2], bodyMat);
  addDuctPart([.4, 1.2, .4], [vent.x, deck + .5, vent.z], bodyMat);
  addDuctPart([.43, .1, .43], [vent.x, deck + .9, vent.z], warnMat, false);
  addDuctPart([.56, .18, .56], [vent.x, deck + 1.15, vent.z], hoodMat);

  parent.add(arcDuct); ship.userData.arcDuct = arcDuct;
  ship.userData.arcDuctMaterials = [bodyMat, hoodMat, warnMat];
  ship.userData.arcDuctEdges = arcEdges;
}
