// Equipment for the vessel view. Each light model (see scripts/blender/equipment/ship.py) is compiled once: everything that
// stands still becomes a single mesh that carries colour, roughness and metalness per vertex, so a whole machine costs one
// draw call plus one per dial or name plate. All units of the same type share that geometry.
import * as THREE from 'three';
import { breathe, join } from './lean';
import { shaftLineOf, type Equipment, type ShaftKey } from '../core/network';
import { surface } from '../equipment-review/materials';
import { modelOf, type ModelId } from './equipment-models';
import { GENERAL_ARRANGEMENT as GA, vesselLayout } from './vessel-layout';
import { createModelLoader } from './gltf-loader';
import { resolvePublicAsset } from './assets';
import SHIP_MODELS from './ship-models.json';

/** Bounds in metres. `origin`: the model's own origin belongs on the slot, not its middle. `radius`: of the part on the shaft line. */
interface ModelSize { min: number[]; max: number[]; origin?: boolean; radius?: number; }
const SIZES = SHIP_MODELS as Record<ModelId, ModelSize>;

/** How a node of a model moves. 'shaft' follows the machine's own shaft line; rpm turns at a fixed display speed while supplied. */
interface Motion { axis: 'x' | 'y' | 'z'; rpm?: number; drive?: 'shaft' | 'helm' | 'ram'; sign?: number; }
const SHAFT: Motion = { axis: 'x', drive: 'shaft' };
const MOTIONS: Partial<Record<ModelId, Record<string, Motion>>> = {
  main_engine: { shaft: SHAFT }, shaft_generator: { shaft: SHAFT }, propeller: { shaft: SHAFT },
  bow_thruster: { spin: { axis: 'z', rpm: 170 } }, reefer_container: { spin: { axis: 'x', rpm: 90 } }, engine_room_fan: { spin: { axis: 'x', rpm: 200 } },
  emergency_generator: { spin: { axis: 'x', rpm: 200 } }, air_compressor: { spin: { axis: 'x', rpm: 160 } }, radar_scanner: { spin: { axis: 'y', rpm: 24 } },
  // The rams slide the tiller, .82 m from the rudder stock on either side.
  steering_gear: { helm: { axis: 'y', drive: 'helm' }, ram_front: { axis: 'x', drive: 'ram', sign: .82 }, ram_back: { axis: 'x', drive: 'ram', sign: -.82 } }
};

// ---------------------------------------------------------------------------------------------------------------------
// Compiling
// ---------------------------------------------------------------------------------------------------------------------
interface Part { geometry: THREE.BufferGeometry; material: THREE.Material; node: string; flag?: string; }
interface Template { parts: Part[]; pivots: Map<string, THREE.Vector3>; }

/** Draws a surface a little nearer than it is: `k` times 0.4 mm for each metre between it and the eye. Two surfaces in one plane would flicker otherwise,
 * as each pixel shows the one that rounding puts in front. Steel decks have 0, floors on them .18, everything else more. The same amount for every
 * corner, so that a wall which runs past the eye stays flat. */
export const forward = (k: string) => `#include <logdepthbuf_vertex>
  if (projectionMatrix[3][3] == 0.) gl_Position.z += (${k}) * projectionMatrix[3][2] * 4e-4;`;
/** Shared by all machines. `tint` holds the colour (sRGB) and roughness, `metal` the metalness and glow. */
const body = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 });
body.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; attribute vec2 metal; varying vec4 vTint; varying vec2 vMetal;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint; vMetal = metal;')
    // Where two colours lie in one plane, one of them is always in front, as a rule the darker, by less than can be seen: trim on a wall, a frame in an opening
    .replace('#include <logdepthbuf_vertex>', forward('.35 + 1.3 * max(0., 1. - dot(tint.rgb, vec3(1.2, -.5, .3)))'));
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint; varying vec2 vMetal;')
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = pow(vTint.rgb, vec3(2.2)) * .62; // the ship is lit more strongly than the viewer')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vTint.a;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMetal.x;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vMetal.y;');
};
body.customProgramCacheKey = () => 'ship-equipment'; body.userData.kind = 'body';

/** The mesh's geometry in its node's frame. Body parts get their material's look as vertex attributes. */
function bake(mesh: THREE.Mesh, frame: THREE.Matrix4, look?: THREE.MeshStandardMaterial): THREE.BufferGeometry {
  const source = mesh.geometry, g = new THREE.BufferGeometry(), count = source.attributes.position.count;
  for (const name of look ? ['position', 'normal'] : ['position', 'normal', 'uv']) {
    const from = source.attributes[name], size = name === 'uv' ? 2 : 3, data = new Float32Array(count * size);
    if (from instanceof THREE.BufferAttribute && from.array instanceof Float32Array && from.itemSize === size) data.set(from.array); else if (from) for (let i = 0; i < count; i++) for (let c = 0; c < size; c++) data[i * size + c] = from.getComponent(i, c);
    g.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  if (look) {
    const hex = look.color.getHex(), lamp = look.userData.kind === 'lamp', tint = new Uint8Array(count * 4), metal = new Uint8Array(count * 4);
    const rough = Math.round(look.roughness * 255), shiny = Math.round(look.metalness * .74 * 255);
    for (let k = 0; k < count * 4; k += 4) { tint[k] = hex >> 16; tint[k + 1] = hex >> 8 & 255; tint[k + 2] = hex & 255; tint[k + 3] = rough; metal[k] = shiny; metal[k + 1] = lamp ? 140 : 0; }
    g.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true)); g.setAttribute('metal', new THREE.BufferAttribute(metal, 4, true));
  }
  const index = count > 65535 ? new Uint32Array(source.index?.count ?? count) : new Uint16Array(source.index?.count ?? count); if (source.index) index.set(source.index.array); else for (let i = 0; i < count; i++) index[i] = i; g.setIndex(new THREE.BufferAttribute(index, 1));
  return g.applyMatrix4(frame);
}

export { body as bodyMaterial };
/** Plain geometry in one colour, ready to be merged with parts of the models. */
export function bodyGeometry(geometry: THREE.BufferGeometry, color: number, roughness: number) {
  const g = new THREE.BufferGeometry(), count = geometry.attributes.position.count, tint = new Uint8Array(count * 4), rough = Math.round(roughness * 255);
  for (const name of ['position', 'normal']) { const from = geometry.attributes[name] as THREE.BufferAttribute | undefined, plain = from?.array instanceof Float32Array && from.itemSize === 3 && !(from as unknown as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute, data = plain ? from!.array.slice() as Float32Array : new Float32Array(count * 3); if (from && !plain) for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) data[i * 3 + c] = from.getComponent(i, c); g.setAttribute(name, new THREE.BufferAttribute(data, 3)); }
  for (let i = 0; i < tint.length; i += 4) { tint[i] = color >> 16; tint[i + 1] = color >> 8 & 255; tint[i + 2] = color & 255; tint[i + 3] = rough; }
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true)); g.setAttribute('metal', new THREE.BufferAttribute(new Uint8Array(count * 4), 4, true));
  const index = count > 65535 ? new Uint32Array(geometry.index?.count ?? count) : new Uint16Array(geometry.index?.count ?? count); if (geometry.index) index.set(geometry.index.array); else for (let i = 0; i < count; i++) index[i] = i;
  return g.setIndex(new THREE.BufferAttribute(index, 1));
}
/** A model without moving parts, as one geometry in metres. */
export const loadBody = (model: string) => load(model).then((t) => t.parts.find((p) => p.material === body)!.geometry);

/** The separate pieces of a model by name, each at its own origin. */
export const loadNodes = (model: string) => load(model).then((t) => new Map(t.parts.filter((p) => p.node && p.material === body).map((p) => [p.node, p.geometry])));

/** Every part of a model at rest, for drawing many copies at once. */
export const loadParts = (model: string) => load(model).then((t) => t.parts.map((p) => ({ material: p.material, geometry: p.node ? p.geometry.clone().translate(...t.pivots.get(p.node)!.toArray()) : p.geometry })));

/** Merge a model by node and material. */
async function compile(source: THREE.Object3D): Promise<Template> {
  source.updateMatrixWorld(true);
  const pivots = new Map<string, THREE.Vector3>(), groups = new Map<string, Omit<Part, 'geometry'> & { geometries: THREE.BufferGeometry[] }>();
  const meshes: THREE.Mesh[] = []; source.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
  for (const o of meshes) {
    await breathe(); let top: THREE.Object3D | null = o; while (top && !top.userData.node) top = top.parent;
    const name = (top?.userData.node as string) ?? 'body', flag = name.startsWith('flag:') ? name.slice(5) : undefined, moves = name !== 'body' && !flag;
    const look = o.material as THREE.MeshStandardMaterial, own = look.name.startsWith('decal|') || look.userData.kind === 'glass' || flag;
    const material = own ? surface(look) : body, node = moves ? name : '', key = [material.uuid, node, flag].join();
    if (moves && !pivots.has(node)) pivots.set(node, new THREE.Vector3().setFromMatrixPosition(top!.matrixWorld));
    if (!groups.has(key)) groups.set(key, { material, node, flag, geometries: [] });
    const frame = moves ? new THREE.Matrix4().makeTranslation(pivots.get(node)!.clone().negate()).multiply(o.matrixWorld) : o.matrixWorld;
    groups.get(key)!.geometries.push(bake(o, frame, own ? undefined : look));
  }
  await breathe(); return { pivots, parts: [...groups.values()].map(({ geometries, ...rest }) => ({ ...rest, geometry: geometries.length > 1 ? join(geometries) : geometries[0] })) };
}

const templates = new Map<string, Promise<Template>>();
function load(model: string): Promise<Template> {
  if (!templates.has(model)) templates.set(model, createModelLoader().loadAsync(resolvePublicAsset(`models/ship/${model}.glb`)).then(({ scene }) => compile(scene)));
  return templates.get(model)!;
}

/** Worktop with a microwave oven and a mixer: the only equipment that is not in the viewer. */
const GALLEY_SIZE: ModelSize = { min: [-1.3, 0, -.65], max: [1.3, 1.48, .65] };

// ---------------------------------------------------------------------------------------------------------------------
// Placing
// ---------------------------------------------------------------------------------------------------------------------
interface Moving { id: string; node: THREE.Object3D; motion: Motion; }
const moving: Moving[] = [];

function instantiate(t: Template, id: string, content: THREE.Object3D, motions: Record<string, Motion> = {}, driver = id) {
  const nodes = new Map([...t.pivots].map(([name, pivot]) => {
    const frame = new THREE.Group(), node = new THREE.Group();
    frame.position.copy(pivot); frame.add(node); content.add(frame);
    if (motions[name]) moving.push({ id: driver, node, motion: motions[name] });
    return [name, node];
  }));
  for (const p of t.parts) {
    const mesh = new THREE.Mesh(p.geometry, p.flag ? p.material.clone() : p.material);
    mesh.userData.eqId = id; if (p.flag) mesh.userData[p.flag] = true;
    (p.node ? nodes.get(p.node)! : content).add(mesh);
  }
  return nodes;
}
/** One copy of a model, and its parts that move. */
export async function loadModel(model: ModelId, id: string) { const content = new THREE.Group(), nodes = instantiate(await load(model), id, content); return { content, nodes }; }

const REAL = 1 / GA.hull.metresPerUnit;
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const plinth = new THREE.MeshStandardMaterial({ color: 0x375b70, metalness: .32, roughness: .55, transparent: true, opacity: .7, depthWrite: false });
const proxyMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

/**
 * The model for one equipment slot, standing at its place on the ship at its real size, or smaller where the slot is for a
 * smaller machine of the same type. An invisible box of the model's size holds its place until `userData.load()` has
 * brought in the model; the promise settles once it is in, or could not be fetched. `onLoad` runs when it is in.
 */
export function createVesselEquipment(e: Equipment, onLoad?: () => void): THREE.Group {
  const placement = vesselLayout[e.id], { size, sections } = placement, model = modelOf(e.id);
  const { min, max, origin, radius } = model ? SIZES[model] : GALLEY_SIZE;
  const root = new THREE.Group(); root.position.set(...placement.position); root.userData.eqId = e.id;
  const turn = new THREE.Group(); turn.rotation.y = placement.rotation || 0; root.add(turn);
  const pitch = size[0] / sections, slot = [pitch, size[1], size[2]], raw = max.map((v, i) => v - min[i]);
  // A model on its own origin belongs on a shaft line or rudder stock, and is always drawn at its real size.
  const scale = origin ? REAL : Math.min(REAL, ...slot.map((v, i) => v / raw[i]));
  root.userData.height = max[1] * scale; if (radius) root.userData.radius = radius * scale;
  const middle = origin ? [0, 0, 0] : [(min[0] + max[0]) / 2, 0, (min[2] + max[2]) / 2];
  const contents = Array.from({ length: sections }, (_, i) => {
    const content = new THREE.Group(); content.scale.setScalar(scale);
    content.position.set((i - (sections - 1) / 2) * pitch - middle[0] * scale, 0, -middle[2] * scale); turn.add(content);
    return content;
  });
  const proxies = contents.map((content) => {
    const proxy = new THREE.Mesh(unitBox, proxyMaterial); proxy.userData.eqId = e.id; content.add(proxy);
    proxy.scale.set(raw[0], raw[1], raw[2]); proxy.position.set((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
    return proxy;
  });
  const fill = (t: Template) => {
    proxies.forEach((p) => p.removeFromParent());
    contents.forEach((content) => instantiate(t, e.id, content, model && MOTIONS[model])); onLoad?.();
  };
  let loading: Promise<void> | undefined;
  root.userData.load = () => loading ??= load(model ?? 'galley_island').then(fill).catch((err) => { loading = undefined; console.warn(`${e.id}: model did not load`, err); });

  if (model && !['external', 'cargo'].includes(placement.space) && !origin && model !== 'led_light') {
    const base = new THREE.Mesh(unitBox, plinth);
    base.scale.set(size[0] + .05, .03, size[2] + .05);
    base.position.y = -.015; base.userData.eqId = e.id; turn.add(base);
  }
  return root;
}

/** The radar scanners on the mast. They belong to the navigation bridge and turn while it has more than its battery. */
export function createRadars(positions: THREE.Vector3[]): THREE.Group {
  const group = new THREE.Group(); group.name = 'RadarScanners';
  load('radar_scanner').then((t) => positions.forEach((p) => {
    const content = new THREE.Group(); content.position.copy(p); content.scale.setScalar(REAL); content.rotation.y = Math.PI / 2;
    group.add(content); instantiate(t, 'nav', content, MOTIONS.radar_scanner, 'radars');
  })).catch((err) => console.warn('radar scanner: model did not load', err));
  return group;
}

/** How much of the other machines is seen while one is picked on the see-through ship. */
export const FADED = 0.15;
const ghosts = new WeakMap<THREE.Material, THREE.Material>();
/** Fade a machine, or bring it back. Machines share their materials, and so do their faded copies. */
export function fadeEquipment(machine: THREE.Object3D, faded: boolean) {
  machine.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.userData.halo || o.material === proxyMaterial) return;
    if (!faded) { if (o.userData.own) { o.material = o.userData.own; delete o.userData.own; } return; }
    if (o.userData.own) return; const own = o.userData.own = o.material as THREE.Material;
    let ghost = ghosts.get(own);
    if (!ghost) { ghost = own.clone(); ghost.onBeforeCompile = own.onBeforeCompile; ghost.customProgramCacheKey = own.customProgramCacheKey; ghost.transparent = true; ghost.opacity = own.opacity * FADED; ghosts.set(own, ghost); }
    o.material = ghost;
  });
}

let helm = 0;
/** Rudder angle in radians, as the steering gear holds it. */
export let rudderAngle = 0;
/** Turn everything that moves: supplied machines at their display speed, each shaft line at its own engine's speed. The rudder
 * stays in the middle while the ship sails straight, and follows the autopilot (`pilot`, in radians) when the course is changed. */
export function animateEquipment(dt: number, live: Set<string>, shaftRpm: Record<ShaftKey, number>, radars: boolean, pilot?: number) {
  // On a straight course the autopilot corrects by less than a degree, which is not drawn
  const wanted = pilot && Math.abs(pilot) > .026 ? pilot : 0, steering = live.has('steer1') || live.has('eSteer');
  if (steering) helm += Math.max(-.21 * dt, Math.min(.21 * dt, wanted - helm));
  if (steering) rudderAngle = helm;
  for (const { id, node, motion } of moving) {
    if (motion.drive === 'helm') { if (steering) node.rotation.y = helm; }
    else if (motion.drive === 'ram') { if (steering) node.position.x = motion.sign! * Math.tan(helm); }
    else if (motion.drive === 'shaft') node.rotation[motion.axis] += dt * shaftRpm[shaftLineOf(id)!.key] * Math.PI / 30;
    else if (id === 'radars' ? radars : live.has(id)) node.rotation[motion.axis] += dt * motion.rpm! * Math.PI / 30;
  }
}
