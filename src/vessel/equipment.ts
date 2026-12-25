// Equipment models for the ship view. Every source model (Blender GLB or procedural) is compiled once: its parts are merged
// by material, and only the moving parts stay separate. All units of the same type then share that geometry and those
// materials, so a 255-part converter costs about a dozen draw calls. The teardown pages load the full part-by-part models.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shaftLineOf, type Equipment, type ShaftKey } from '../core/network';
import { createModel } from '../assemblies/models';
import { GENERAL_ARRANGEMENT as GA, vesselLayout } from './vessel-layout';
import { createModelLoader } from './gltf-loader';
import { resolvePublicAsset } from './assets';
import { MACHINERY } from './machinery';

/** How a group of parts moves. 'shaft' follows the machine's own shaft line; rpm turns at a fixed display speed while supplied. */
interface Motion { axis: 'x' | 'y' | 'z'; rpm?: number; drive?: 'shaft' | 'helm' | 'ram'; sign?: number; }
interface Mover { motion: Motion; matrix: THREE.Matrix4; }
interface Part { geometry: THREE.BufferGeometry; material: THREE.Material; line: boolean; mover: number; flag?: string; }
interface Template { parts: Part[]; movers: Mover[]; box: THREE.Box3; }

/** Which mover a GLB part belongs to. `pivot` defaults to the part's own origin. */
type Rig = (name: string) => (Motion & { key: string; pivot?: [number, number, number] }) | undefined;
interface GlbModel { file: string; rig?: Rig; hide?: RegExp; doubleSide?: boolean; }
const spin = (pattern: RegExp, axis: Motion['axis'], rpm: number, pivot?: [number, number, number]): Rig =>
  (name) => pattern.test(name) ? { key: 'spin', axis, rpm, pivot } : undefined;

const PUMP_ROTOR = spin(/^(Impeller_|Pump_Shaft|Shaft_Coupling)/, 'x', 300, [0, .9, 0]);
const GLB: Record<string, GlbModel> = {
  pump: { file: 'marine_cooling_pump.glb', rig: PUMP_ROTOR },
  firePump: { file: 'marine_fire_pump.glb', rig: PUMP_ROTOR },
  transformer: {
    file: 'marine_transformer.glb', doubleSide: true,
    rig: (name) => { const fan = /^Transformer_Fan_(?:Rotor|Blade)_([^_]+_[^_]+)/.exec(name); return fan ? { key: fan[1], axis: 'x', rpm: 1200 } : undefined; }
  },
  drive: { file: 'marine_drive.glb', doubleSide: true },
  motor: {
    file: 'marine_motor.glb',
    rig: (name) => /^(Rotor_Shaft|Shaft_Output_Taper$|Shaft_Key$|Cooling_Fan_Hub|Fan_Blade)/.test(name) ? { key: 'rotor', axis: 'x', drive: 'shaft', pivot: [0, 0, 0] } : undefined
  },
  steering: {
    file: 'marine_steering_gear.glb',
    rig: (name) => /Tiller|Rudder_Stock/.test(name) ? { key: 'tiller', axis: 'y', drive: 'helm', pivot: [0, 0, 0] }
      : name.includes('Piston') ? { key: name, axis: 'x', drive: 'ram', sign: name.includes('Port') ? 1 : -1 } : undefined
  },
  reefer: { file: 'marine_reefer.glb' },
  ballast: { file: 'ballast_ows_skid.glb', rig: spin(/^Pump_Impeller/, 'y', 1800) },
  airCompressor: { file: 'air_compressor_skid.glb', rig: spin(/^V_Belt_Drive/, 'z', 1200) },
  ventFan: { file: 'vent_fan_assembly.glb', rig: spin(/^Axial_Impeller_Blades/, 'z', 1750) },
  eBus: { file: 'esb_cubicle.glb' },
  eRadio: { file: 'battery_system.glb' },
  galley440: { file: 'galley_board_assembly.glb' },
  shore: { file: 'shore_power_reel.glb', rig: spin(/^(Cable_Reel_Drum|HV_Flexible_Cable)/, 'z', 8) },
  nav: { file: 'bridge_navcom_suite.glb', rig: spin(/^Rotating_S-?Band_Scanner_Bar/, 'y', 24) },
  prop: {
    file: 'marine_propeller.glb', doubleSide: true,
    // The hull has its own stern tube; the model's cut-away test stand stays off the ship.
    hide: /^(Stern_Tube_Housing|Shaft_Bracket|Housing_Reinforcement|Stern_Tube_Cut_Edge|Stern_Tube_Liner|Aft_Gland|Forward_Tube|Housing_Cut_Edge_Rail)/,
    rig: (name) => /^(Propeller_|Hub_|Shaft_Coupling|Coupling_|Shaft_End|Thrust_Washer|Blade_Bolt|Shaft_Retaining|Slott_Coupling|Shaft_Aft|Liner_Keeling)/.test(name)
      ? { key: 'rotor', axis: 'x', drive: 'shaft', pivot: [0, 0, 0] } : undefined
  }
};

function glbKey(e: Equipment): string | undefined {
  if (GLB[e.id]) return e.id;
  if (e.id === 'eSteer' || e.id === 'steer1') return 'steering';
  if (e.kind === 'propeller') return 'prop';
  if (/^(fire1|fire2|eFire)$/.test(e.id)) return 'firePump';
  return ({ transformer: 'transformer', drive: 'drive', motor: 'motor', reefer: 'reefer', pump: 'pump' } as Record<string, string>)[e.kind];
}
const machineryKey = (e: Equipment) => [e.id, e.id.replace(/[A-D]$/, ''), e.id.replace(/\d$/, '')].find((k) => MACHINERY[k]);

// ---------------------------------------------------------------------------------------------------------------------
// Compiling
// ---------------------------------------------------------------------------------------------------------------------
const sharedMaterials = new Map<string, THREE.Material>();
const TEXTURE_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'] as const;
const hasTextures = (m: THREE.Material) => TEXTURE_SLOTS.some((slot) => (m as unknown as Record<string, unknown>)[slot]);
/** One material object for every untextured material that looks the same, across all models. */
function sharedMaterial(m: THREE.Material): THREE.Material {
  if (hasTextures(m)) return m;
  const s = m as THREE.MeshStandardMaterial;
  const key = [m.type, s.color?.getHex(), s.roughness, s.metalness, s.emissive?.getHex(), m.transparent, m.opacity, m.side, m.depthWrite].join();
  if (!sharedMaterials.has(key)) sharedMaterials.set(key, m);
  return sharedMaterials.get(key)!;
}

/** A copy of the part's geometry in the given frame, with the attributes its material needs and an index. */
function bake(source: THREE.BufferGeometry, matrix: THREE.Matrix4, material: THREE.Material, line: boolean): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), count = source.attributes.position.count;
  const names = line ? ['position'] : hasTextures(material) ? ['position', 'normal', 'uv', 'uv1'] : ['position', 'normal'];
  for (const name of names) {
    const from = source.attributes[name], size = name.startsWith('uv') ? 2 : 3, data = new Float32Array(count * size);
    if (from) for (let i = 0; i < count; i++) for (let c = 0; c < size; c++) data[i * size + c] = from.getComponent(i, c);
    g.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  const index = source.index ? Array.from(source.index.array) : Array.from({ length: count }, (_, i) => i);
  if (!line && matrix.determinant() < 0) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
  g.setIndex(index);
  if (!line && !source.attributes.normal) g.computeVertexNormals();
  return g.applyMatrix4(matrix);
}

/** Merge a model's parts by material and mover. `source` must be a root object without a parent. */
function compile(source: THREE.Object3D, box: THREE.Box3, model?: GlbModel): Template {
  source.updateMatrixWorld(true);
  const movers: Mover[] = [], moverIndex = new Map<unknown, number>();
  const groups = new Map<string, { material: THREE.Material; line: boolean; mover: number; flag?: string; geometries: THREE.BufferGeometry[] }>();
  const moverOf = (o: THREE.Object3D): number => {
    const rig = model?.rig?.(o.name);
    if (rig) {
      if (!moverIndex.has(rig.key)) {
        const pivot = rig.pivot ? new THREE.Vector3(...rig.pivot) : new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
        moverIndex.set(rig.key, movers.push({ motion: rig, matrix: new THREE.Matrix4().makeTranslation(pivot) }) - 1);
      }
      return moverIndex.get(rig.key)!;
    }
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.userData.motion) {
      if (!moverIndex.has(p)) moverIndex.set(p, movers.push({ motion: p.userData.motion as Motion, matrix: p.matrixWorld.clone() }) - 1);
      return moverIndex.get(p)!;
    }
    return -1;
  };
  source.traverse((o) => {
    const line = o instanceof THREE.LineSegments;
    if (!line && !(o instanceof THREE.Mesh)) return;
    if (model?.hide?.test(o.name)) return;
    const original = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.Material;
    if (model?.doubleSide) { original.side = THREE.DoubleSide; original.depthWrite = true; }
    const material = sharedMaterial(original), mover = moverOf(o), flag = o.userData.stateFlag as string | undefined;
    const key = [material.uuid, line, mover, flag].join();
    if (!groups.has(key)) groups.set(key, { material, line, mover, flag, geometries: [] });
    const frame = mover < 0 ? o.matrixWorld : movers[mover].matrix.clone().invert().multiply(o.matrixWorld);
    groups.get(key)!.geometries.push(bake(o.geometry, frame, material, line));
  });
  const parts = [...groups.values()].map(({ geometries, ...rest }) => ({ ...rest, geometry: geometries.length > 1 ? mergeGeometries(geometries) : geometries[0] }));
  return { parts, movers, box };
}

// ---------------------------------------------------------------------------------------------------------------------
// Placing
// ---------------------------------------------------------------------------------------------------------------------
interface Moving { id: string; node: THREE.Object3D; motion: Motion; }
const moving: Moving[] = [];

function instantiate(t: Template, id: string, content: THREE.Object3D) {
  const nodes = t.movers.map(({ matrix, motion }) => {
    const frame = new THREE.Group(), node = new THREE.Group();
    matrix.decompose(frame.position, frame.quaternion, frame.scale); frame.add(node); content.add(frame);
    moving.push({ id, node, motion });
    return node;
  });
  for (const p of t.parts) {
    const material = p.flag ? p.material.clone() : p.material;
    const mesh = p.line ? new THREE.LineSegments(p.geometry, material) : new THREE.Mesh(p.geometry, material);
    mesh.userData.eqId = id; if (p.flag) mesh.userData[p.flag] = true;
    (p.mover < 0 ? content : nodes[p.mover]).add(mesh);
  }
}

const glbTemplates = new Map<string, Promise<Template>>();
function loadGlb(key: string): Promise<Template> {
  if (!glbTemplates.has(key)) glbTemplates.set(key, createModelLoader().loadAsync(resolvePublicAsset(GLB[key].file)).then(({ scene }) => {
    const box = new THREE.Box3().setFromObject(scene);
    return compile(scene, box, GLB[key]);
  }));
  return glbTemplates.get(key)!;
}

const localTemplates = new Map<string, Template>();
function localTemplate(e: Equipment, fit: (box: THREE.Box3) => number): Template {
  const machinery = machineryKey(e), key = machinery ?? `model:${e.model}`;
  if (!localTemplates.has(key)) {
    let source: THREE.Group;
    if (machinery) MACHINERY[machinery](source = new THREE.Group()); else source = createModel(e.model!).group;
    source.updateMatrixWorld(true);
    source.traverse((o) => { if (o.userData.spinImpeller) o.userData.motion = { axis: 'x', rpm: 170 } satisfies Motion; });
    // Switchboards are measured without their open doors, so the cubicles fill the slot.
    const box = new THREE.Box3(), board = e.model === 'hv-board' || e.model === 'lv-board';
    source.traverse((o) => { if (!board || (o instanceof THREE.Mesh && o.userData.partId !== 'doors')) box.expandByObject(o); });
    if (e.kind === 'thruster') fitThrusterToHullTunnel(source, fit(box));
    localTemplates.set(key, compile(source, box));
  }
  return localTemplates.get(key)!;
}

/**
 * On the ship the hull owns the thruster tunnel: drop the model's smaller one and grow the impeller around its hub until
 * it fills the hull tunnel (the hub already sits on the tunnel axis).
 */
function fitThrusterToHullTunnel(root: THREE.Object3D, scale: number) {
  const partsNamed = (id: string) => { const out: THREE.Object3D[] = []; root.traverse((o) => { if (o.userData.partId === id && o.parent?.userData.partId !== id) out.push(o); }); return out; };
  partsNamed('tunnel').forEach((o) => o.parent?.remove(o));
  for (const blades of partsNamed('blades')) {
    const box = new THREE.Box3().setFromObject(blades), size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    // Wider, not thicker
    const grow = GA.bowThruster.diameter * .9 / scale / Math.max(size.y, size.z);
    blades.scale.multiply(new THREE.Vector3(Math.sqrt(grow), grow, grow));
    blades.updateMatrixWorld(true);
    blades.position.add(centre.sub(new THREE.Box3().setFromObject(blades).getCenter(new THREE.Vector3())));
  }
  root.updateMatrixWorld(true);
}

/** How much more a model may be scaled along one axis than another to match the real machine's proportions. */
const MAX_STRETCH = 1.5;
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const plinth = new THREE.MeshStandardMaterial({ color: 0x375b70, metalness: .32, roughness: .55, transparent: true, opacity: .7, depthWrite: false });
const proxyMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

/**
 * The model for one equipment slot, standing at its place on the ship. GLB models appear when loaded; until then an
 * invisible box of the slot's size holds their place. `onLoad` runs once the final model is in.
 */
export function createVesselEquipment(e: Equipment, onLoad?: () => void): THREE.Group {
  const placement = vesselLayout[e.id], { size, sections } = placement;
  const root = new THREE.Group();
  root.position.set(...placement.position); root.userData.eqId = e.id;
  const turn = new THREE.Group(); turn.rotation.y = placement.rotation || 0; root.add(turn);
  const slot = [size[0] / sections, size[1], size[2]];
  const ratios = (box: THREE.Box3) => { const raw = box.getSize(new THREE.Vector3()).toArray(); return slot.map((v, i) => v / raw[i]); };
  /** Fill the real machine's length, height and width. Models are stretched a little at most, and never across a turning shaft. */
  const fit = (t: Template): THREE.Vector3 => {
    const r = ratios(t.box), least = Math.min(...r), stretch = r.map((v) => Math.min(v, least * MAX_STRETCH));
    // The thruster is already fitted to its tunnel at one scale.
    if (e.kind === 'thruster' || t.movers.some((m) => m.motion.axis !== 'x')) return new THREE.Vector3(least, least, least);
    if (t.movers.length) stretch[1] = stretch[2] = Math.min(stretch[1], stretch[2]);
    return new THREE.Vector3(...stretch);
  };
  const place = (t: Template) => {
    const scale = fit(t), centre = t.box.getCenter(new THREE.Vector3()), length = (t.box.max.x - t.box.min.x) * scale.x;
    for (let i = 0; i < sections; i++) {
      const content = new THREE.Group(); turn.add(content);
      content.scale.copy(scale); content.position.set(-centre.x * scale.x + (i - (sections - 1) / 2) * length, -t.box.min.y * scale.y, -centre.z * scale.z);
      instantiate(t, e.id, content);
    }
    root.userData.height = (t.box.max.y - t.box.min.y) * scale.y;
  };

  const glb = machineryKey(e) ? undefined : glbKey(e);
  root.userData.height = size[1];
  if (glb) {
    const proxy = new THREE.Mesh(unitBox, proxyMaterial); proxy.userData.eqId = e.id;
    proxy.scale.set(...size); if (glb !== 'prop') proxy.position.y = size[1] / 2;
    turn.add(proxy);
    if (typeof window !== 'undefined') loadGlb(glb).then((t) => {
      if (glb === 'prop') {
        // The hub sits 1.5 model units aft of the GLB origin and belongs exactly on the slot position.
        const scale = size[1] / t.box.getSize(new THREE.Vector3()).y, content = new THREE.Group(); turn.add(content);
        content.scale.setScalar(scale); content.position.x = 1.5 * scale; instantiate(t, e.id, content);
      } else place(t);
      turn.remove(proxy); onLoad?.();
    }).catch((err) => console.warn(`${e.id}: model did not load`, err));
  } else place(localTemplate(e, (box) => Math.min(...ratios(box))));

  if (!['external', 'cargo'].includes(placement.space) && !['motor', 'thruster', 'engine'].includes(e.kind)) {
    const base = new THREE.Mesh(unitBox, plinth);
    base.scale.set(size[0] + .05, .03, size[2] + .05);
    base.position.y = -.015; base.userData.eqId = e.id; root.add(base);
  }
  return root;
}

let helmTime = 0;
/** Turn everything that moves: supplied machines at their display speed, each shaft line at its own engine's speed. */
export function animateEquipment(dt: number, live: Set<string>, shaftRpm: Record<ShaftKey, number>) {
  helmTime += dt;
  const helm = Math.sin(helmTime * .5), steering = live.has('steer1') || live.has('eSteer');
  for (const { id, node, motion } of moving) {
    if (motion.drive === 'helm') { if (steering) node.rotation.y = helm * Math.PI / 9; }
    else if (motion.drive === 'ram') { if (steering) node.position.x = motion.sign! * helm * .11; }
    else if (motion.drive === 'shaft') node.rotation[motion.axis] += dt * shaftRpm[shaftLineOf(id)!.key] * Math.PI / 30;
    else if (live.has(id)) node.rotation[motion.axis] += dt * motion.rpm! * Math.PI / 30;
  }
}
