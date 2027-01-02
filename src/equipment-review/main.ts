// The equipment viewer: turn a machine, look inside it, pull it apart, and read what each part is for.
import moves from './moves.json';
import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createModelLoader } from '../vessel/gltf-loader';
import { resolvePublicAsset } from '../vessel/assets';
import { finder } from '../core/find';
import type { ShipThing } from '../core/ship-index';
import { ABOUT } from './about';
import { createFloor, createPerson } from './floor';
import { ghost, surface, veil } from './materials';
import { Notes, aside, type Room, type Tag } from './notes';
import { backdrop, PartMap, studioLight } from './studio';

interface Card { id: string; title: string; group: string; parts: number; pieces: number; size: [number, number, number] }
interface Piece { object: THREE.Object3D; meshes: THREE.Mesh[]; home: THREE.Vector3; travel: THREE.Vector3; order: number; lift: THREE.Vector3; first: number; until: number; since: number; when?: [number, number]; leg?: THREE.Vector3; legWhen: [number, number]; box: THREE.Box3 }
interface Part { label: string; info: string; casing: boolean; pieces: Piece[]; button: HTMLButtonElement }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('stage'), amount = $<HTMLInputElement>('amount'), side = $('side'), info = $('info'), bar = $('bar'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.04; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(); scene.background = backdrop(); scene.environment = studioLight(renderer); scene.environmentIntensity = .78;
const sun = new THREE.DirectionalLight(0xfff8ee, 1.9), fill = new THREE.DirectionalLight(0xdfeaf5, .35); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 7;
const floor = createFloor(), person = createPerson(() => { renderer.shadowMap.needsUpdate = true; dirty = true; }); scene.add(sun, sun.target, fill, floor.group, person.group);
const camera = new THREE.PerspectiveCamera(30, 1, .05, 500), controls = new OrbitControls(camera, canvas); controls.enableDamping = !still; controls.dampingFactor = .12; controls.zoomToCursor = true;
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })), ao = new GTAOPass(scene, camera, 1, 1);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(ao); composer.addPass(new OutputPass());

let cards: Card[] = [], card: Card, root: THREE.Object3D | null = null, parts: Part[] = [], maxOrder = 1, spread = 0, goal = 0, focused = -1, request = 0, dirty = true;
let withPerson = false, hovered = -1, named = true, inside = false, tags: Tag[] = [], extra: Tag | null = null, stale = 0;
const notes = new Notes(document.querySelector('#notes')!, $('tags'), (i) => focus(i), (i) => over(i)), map = new PartMap(renderer);
let near = new THREE.Box3();
let flight: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t: number } | null = null;
const smooth = (t: number) => { t = THREE.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const phone = () => innerWidth <= 820;

// ---------- pulling apart
/** Parts leave in the order in which they are really taken off: the covers (order 0) during the first part of the way, the core last. */
const LAG = .3, between = (a: number, b: number, t: number) => { const u = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1); return (u + smooth(u)) / 2; }, share = (order: number, t: number) => between(order / maxOrder * LAG, order / maxOrder * LAG + 1 - LAG, t), moved = new THREE.Vector3();
/** How far a piece has come: first with the group it belongs to (a motor is lifted off as a whole), then by itself. */
const shift = (q: Piece, way: number) => {
  const t = way ** 1.35; // slow at first: half way, the covers are only just off
  const wait = q.since + (q.until - q.since) * .7, own = q.when ? between(...q.when, t) : share(q.order, Math.max(0, t - wait) / (1 - wait));
  moved.copy(q.travel); if (q.leg) moved.sub(q.leg).multiplyScalar(own).addScaledVector(q.leg, between(...q.legWhen, t)); else moved.multiplyScalar(own);
  return moved.addScaledVector(q.lift, q.until ? between(q.since, q.until, t) : share(q.first, t));
};
/** Timing from moves.json (scripts/qa/equipment-moves.mjs works it out): when a part sets off, and for a part that has to be drawn out before it can turn away, the leg it goes first. by: added to the way it goes, so that it stays clear of its neighbours. */
const follow = (p: Part, q: Piece, id: string) => {
  const m = (moves as Record<string, { spread?: number; parts?: Record<string, { when?: number[]; leg?: string; legWhen?: number[]; by?: number[] }> }>)[id]; if (!m) return;
  if (m.spread) { q.travel.multiplyScalar(m.spread); q.lift.multiplyScalar(m.spread); }
  const own = m.parts?.[p.label]; if (!own) return; if (own.when) q.when = own.when as [number, number]; if (own.by) q.travel.add(new THREE.Vector3(...(own.by as [number, number, number])));
  if (own.leg) { q.leg = new THREE.Vector3(...(['x', 'y', 'z'] as const).map((a) => own.leg!.includes(a) ? q.travel[a] : 0) as [number, number, number]); q.legWhen = own.legWhen as [number, number]; }
};
const boxAt = (q: Piece, t: number) => q.box.clone().translate(shift(q, t));
function place(t: number) {
  let low = Infinity; for (const p of parts) for (const q of p.pieces) { q.object.position.copy(q.home).add(shift(q, t)); low = Math.min(low, q.box.min.y + moved.y); }
  floor.raise(low); person.group.visible = withPerson && t < .04; root?.updateMatrixWorld(true); touch();
}
/** Something moved: new shadows and a new picture now, new names as soon as it stands still. */
function touch() { renderer.shadowMap.needsUpdate = true; dirty = true; stale = performance.now(); }

// ---------- camera
/** The part of the stage that no panel covers. */
function room(): Room {
  const w = canvas.clientWidth, h = canvas.clientHeight, b = bar.offsetHeight + 24;
  if (phone()) return { left: 8, right: w - 8, top: side.offsetTop + $('machine').offsetHeight + 10, bottom: h - b - info.offsetHeight - 6, names: [16, 16], rows: true };
  const wide = w > 1180, left = side.offsetLeft + side.offsetWidth + 14;
  return { left, right: w - 14, top: 20, bottom: h - b - 8, names: [wide ? 205 : 165, info.offsetWidth + 14], card: { left: info.offsetLeft, bottom: info.offsetTop + info.offsetHeight } };
}
/** Put the middle of the picture in the middle of the free part of the stage. */
function aim() { const w = canvas.clientWidth, h = canvas.clientHeight, r = room(); camera.setViewOffset(w, h, w / 2 - (r.left + r.names[0] + r.right - r.names[1]) / 2, h / 2 - (r.top + r.bottom) / 2, w, h); }
/** Where to stand and look so that the given boxes fill the free part of the stage, seen from the direction d. */
function frameBoxes(boxes: THREE.Box3[], d: THREE.Vector3, r = room()) {
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), d).normalize(), up = new THREE.Vector3().crossVectors(d, right), v = new THREE.Vector3();
  const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = lo.clone().negate(), pts: THREE.Vector3[] = [];
  for (const b of boxes) for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z); const p = new THREE.Vector3(v.dot(right), v.dot(up), v.dot(d)); pts.push(p); lo.min(p); hi.max(p); }
  const c = lo.clone().add(hi).multiplyScalar(.5), whole = near.isEmpty() ? 1 : near.getSize(new THREE.Vector3()).length(), h = canvas.clientHeight, th = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); let dist = Math.min(.2, whole * .3);
  const tw = th * Math.max(120, r.right - r.left - r.names[0] - r.names[1]) / h, tv = th * Math.max(100, r.bottom - r.top - (r.rows ? 130 : 40)) / h; // leaves space for the names beside the machine
  for (const p of pts) dist = Math.max(dist, p.z - c.z + Math.max(Math.abs(p.x - c.x) / tw, Math.abs(p.y - c.y) / tv));
  return { target: right.multiplyScalar(c.x).addScaledVector(up, c.y).addScaledVector(d, c.z), dist };
}
/** The machine with its dimensions beside it. */
const sized = () => { const d = aside(near.getSize(new THREE.Vector3())); return near.clone().expandByVector(new THREE.Vector3(d, 0, d)); };
/** Everything to keep in view. A person beside the machine counts while it is together. */
const pieceBoxes = (list = parts, t = spread) => [...withPerson && list === parts && t < .04 ? [person.box()] : [], ...list === parts && t < .02 && !near.isEmpty() ? [sized()] : [], ...list.flatMap((p) => p.pieces.map((q) => boxAt(q, t)))];
function look(boxes: THREE.Box3[], d: THREE.Vector3, now = false, room = 1) {
  const { target, dist } = frameBoxes(boxes, d), to = target.clone().addScaledVector(d, dist * room);
  if (now || still) { flight = null; controls.target.copy(target); camera.position.copy(to); controls.update(); touch(); }
  else flight = { from: camera.position.clone(), to, tFrom: controls.target.clone(), tTo: target, t: 0 };
}
const direction = () => camera.position.clone().sub(controls.target).normalize(), FIRST = new THREE.Vector3(-.62, .42, .95).normalize();
function light(far: THREE.Box3) {
  const b = near.clone().union(far), s = b.getBoundingSphere(new THREE.Sphere()), c = sun.shadow.camera, r = s.radius;
  sun.target.position.copy(s.center); sun.position.copy(s.center).add(new THREE.Vector3(-.5, 1.15, .62).normalize().multiplyScalar(r * 2)); fill.position.set(r, r * .5, r * .4);
  c.left = c.bottom = -r * 1.08; c.right = c.top = r * 1.08; c.near = .01; c.far = r * 4; c.updateProjectionMatrix(); sun.shadow.normalBias = r * .0022; sun.shadow.bias = -.0003;
  const size = near.getSize(new THREE.Vector3()).length(); ao.updateGtaoMaterial({ radius: size * .05, distanceExponent: 1.3, thickness: size * .05, scale: 1.05, samples: 12, distanceFallOff: 1, screenSpaceRadius: false }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
  controls.minDistance = size * .03; controls.maxDistance = r * 10; camera.near = size * .008; camera.far = r * 26; camera.updateProjectionMatrix();
}

// ---------- state of the view
function show(v: number) { amount.value = String(Math.round(v * 100)); amount.style.setProperty('--v', `${v * 100}%`); $('percent').textContent = `${Math.round(v * 100)}%`; }
function setGoal(v: number) { goal = v; show(v); if (still) step(v); }
/** Move the parts and keep the view on them, with the zoom and angle the person chose. */
function step(v: number) {
  const d = direction(), a = focused < 0 ? frameBoxes(pieceBoxes(), d) : null, was = focused < 0 ? null : partBounds(focused).getCenter(new THREE.Vector3()); spread = v; place(v);
  if (!a) { const move = partBounds(focused).getCenter(new THREE.Vector3()).sub(was!); controls.target.add(move); camera.position.add(move); return; }
  const b = frameBoxes(pieceBoxes(), d), k = camera.position.distanceTo(controls.target) / a.dist; controls.target.add(b.target.sub(a.target)); camera.position.copy(controls.target).addScaledVector(d, k * b.dist);
}
function partBounds(i: number) { const b = new THREE.Box3(); for (const q of parts[i].pieces) b.union(boxAt(q, spread)); return b; }
/** Which surface each part shows: its own, see-through as part of the casing, or a faint outline while another part is picked. */
function dress() {
  const on = focused >= 0;
  parts.forEach((p, j) => { const solid = on ? j === focused : !(inside && p.casing); for (const q of p.pieces) for (const m of q.meshes) { m.material = solid ? m.userData.surface : on ? ghost : veil(m.userData.surface); m.castShadow = solid; m.renderOrder = solid ? 0 : 1; } });
  ao.enabled = !on && !inside; touch();
}
/** A part that is hidden, or see-through, cannot be picked on the model. */
const clear = (i: number) => focused < 0 && inside && parts[i].casing;

function focus(i: number) {
  if (i === focused) i = -1; const before = focused; focused = i; tags = i < 0 ? [] : [tagOf(i)]; over(-1); const on = i >= 0;
  parts.forEach((p, j) => p.button.setAttribute('aria-pressed', String(j === i))); dress();
  $('focus').hidden = !on; $('hint').hidden = on; info.classList.toggle('reading', on); side.classList.toggle('listing', !on && side.classList.contains('listing')); $('listParts').setAttribute('aria-expanded', String(side.classList.contains('listing')));
  if (phone()) aim();
  if (on) {
    $('partName').textContent = name(parts[i]); $('partInfo').textContent = parts[i].info; parts[i].button.scrollIntoView({ block: 'nearest' });
    // Come closer only for a part that would be hard to find on the screen
    const { target, dist } = frameBoxes(pieceBoxes([parts[i]]), direction()), here = camera.position.distanceTo(target); if (here > dist * 4.5) look(pieceBoxes([parts[i]]), direction(), false, 3);
  } else if (before >= 0) look(pieceBoxes(), direction());
}
/** Point out a part on the model, in the list and by its name. */
function over(i: number, at?: { x: number; y: number }) {
  if (i === hovered) return; parts[hovered]?.button.classList.remove('over'); hovered = i; parts[i]?.button.classList.add('over'); canvas.classList.toggle('part', i >= 0 && !!at);
  extra = i >= 0 && !tags.some((t) => t.part === i) ? tagOf(i, at) : null; dirty = true;
}
const name = (p: Part) => p.pieces.length > 1 ? `${p.label} (${p.pieces.length})` : p.label;

// ---------- names
const ray = new THREE.Raycaster();
function hit(x: number, y: number, only?: number): THREE.Vector3 | null {
  ray.setFromCamera(new THREE.Vector2(x, y), camera); const list = only === undefined ? [root!] : parts[only].pieces.flatMap((q) => q.meshes); return ray.intersectObjects(list, true)[0]?.point ?? null;
}
/** A point to lead the line of a name to: where the pointer is, where the part shows, or else its middle. */
function tagOf(i: number, at?: { x: number; y: number }): Tag { return { part: i, at: (at && hit(at.x, at.y, i)) ?? boxAt(parts[i].pieces[0], spread).getCenter(new THREE.Vector3()) }; }
/** Name the parts that show most, ten at the most. */
function chooseNames() {
  stale = 0; if (!root) return; map.draw(root, camera, camera.aspect, clear); const seen = map.seen().filter((s) => s.pixels > 14).sort((a, b) => b.pixels - a.pixels), most = phone() ? 6 : 10;
  tags = []; for (const s of seen) { if (tags.length === most) break; const at = hit(s.x, s.y, s.part); if (at) tags.push({ part: s.part, at }); }
  if (focused >= 0) tags = tags.filter((t) => t.part === focused); if (focused >= 0 && !tags.length) tags = [tagOf(focused)]; dirty = true;
}
function annotate() {
  const on = !!root && named, w = canvas.clientWidth, h = canvas.clientHeight; notes.drawSizes(on && spread < .02 && focused < 0 ? near : null, camera);
  const screen = new THREE.Box2(), v = new THREE.Vector3(); if (root) for (const b of pieceBoxes(focused < 0 ? parts : [parts[focused]])) for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera); screen.expandByPoint(new THREE.Vector2((v.x + 1) * w / 2, (1 - v.y) * h / 2)); }
  const list = on && !busy() ? [...tags] : []; if (extra && (on || hovered >= 0) && !busy()) list.push(extra); notes.drawNames(list, focused >= 0 ? focused : hovered, camera, room(), screen);
}
/** Names step aside while the parts are on their way. */
const busy = () => spread !== goal;

// ---------- opening a machine
async function open(id: string) {
  const mine = ++request; card = cards.find((c) => c.id === id) ?? cards[0]; history.replaceState(null, '', `#${card.id}`); browse(false);
  document.querySelectorAll<HTMLButtonElement>('nav button[data-id]').forEach((b) => b.dataset.id === card.id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); over(-1);
  $('title').textContent = card.title; $('about').textContent = ABOUT[card.id] ?? ''; $('facts').textContent = ''; document.title = `${card.title}, equipment models`;
  $('status').textContent = 'Loading the model'; $('focus').hidden = true; $('hint').hidden = false; info.classList.remove('reading');
  let gltf; try { gltf = await createModelLoader().loadAsync(resolvePublicAsset(`models/equipment/${card.id}.glb`)); } catch (e) { if (mine === request) $('status').textContent = 'This model could not be loaded. Reload the page to try again.'; console.error(e); return; }
  if (mine !== request) return;
  if (root) { scene.remove(root); root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); }
  const model = root = gltf.scene; parts = []; tags = []; extra = null; focused = -1; const list = $('parts'); list.replaceChildren(); const byIndex = new Map<number, Part>();
  const nodes: THREE.Object3D[] = []; model.traverse((o) => { if (o.userData.part !== undefined) nodes.push(o); });
  nodes.sort((a, b) => a.userData.part - b.userData.part || (b.userData.label ? 1 : 0) - (a.userData.label ? 1 : 0));
  for (const o of nodes) {
    let p = byIndex.get(o.userData.part);
    if (!p) { p = { label: o.userData.label, info: o.userData.info, casing: !!o.userData.case, pieces: [], button: document.createElement('button') }; byIndex.set(o.userData.part, p); parts.push(p); }
    const meshes: THREE.Mesh[] = []; const index = parts.indexOf(p);
    o.traverse((m) => { if (m instanceof THREE.Mesh) { m.material = m.userData.surface = surface(m.material as THREE.MeshStandardMaterial); m.castShadow = m.receiveShadow = true; m.userData.index = index; meshes.push(m); } });
    p.pieces.push({ object: o, meshes, home: o.position.clone(), travel: new THREE.Vector3(...(o.userData.ex as [number, number, number])), order: o.userData.order, lift: new THREE.Vector3(...((o.userData.lift ?? [0, 0, 0]) as [number, number, number])), first: o.userData.first ?? 0, until: o.userData.until ?? 0, since: o.userData.since ?? 0, when: o.userData.when, legWhen: [0, 1], box: new THREE.Box3() }); follow(p, p.pieces.at(-1)!, card.id);
  }
  scene.add(model); model.updateMatrixWorld(true); near = new THREE.Box3(); for (const p of parts) for (const q of p.pieces) { q.box.setFromObject(q.object); near.union(q.box); }
  parts.forEach((p, i) => { const li = document.createElement('li'), dot = document.createElement('i'), b = p.button; b.type = 'button'; dot.style.background = mainColour(p); b.append(dot, p.label); b.onpointerenter = () => over(i); b.onpointerleave = () => over(-1); if (p.pieces.length > 1) { const n = document.createElement('span'); n.textContent = `× ${p.pieces.length}`; b.append(n); } b.onclick = () => focus(i); li.append(b); list.append(li); });
  list.scrollTop = 0; $('partsTitle').textContent = `${parts.length} parts`; notes.reset(parts.map((p) => p.label)); maxOrder = Math.max(1, ...parts.flatMap((p) => p.pieces.map((q) => q.order)));
  const far = new THREE.Box3(); for (const b of pieceBoxes(parts, 1)) far.union(b);
  const size = near.getSize(new THREE.Vector3()), cell = floor.lay(near); withPerson = Math.max(size.x, size.y, size.z) >= 2 && size.y >= 1.1;
  person.group.position.set(near.max.x + .8 + Math.max(size.x, size.y, size.z) * .11, near.min.y, near.max.z - Math.min(.3, size.z * .2)); person.group.rotation.y = -.8; if (withPerson) person.load();
  $('facts').textContent = `${parts.length} parts in ${card.pieces} pieces. Floor squares are ${cell === 1 ? '1 m' : cell === .05 ? '5 cm' : '25 cm'} wide.`;
  $('inside').hidden = !parts.some((p) => p.casing); setInside(false); spread = 0; setGoal(0); place(0); dress(); light(far); aim(); look(pieceBoxes(), FIRST, true); $('status').textContent = ''; canvas.dataset.ready = card.id;
}
/** Colour of the largest surface of a part, for its dot in the list. */
function mainColour(p: Part) { let most = 0, colour = '#9aa8b1'; for (const m of p.pieces[0].meshes) { const n = (m.geometry.index ?? m.geometry.attributes.position).count, c = (m.userData.surface as THREE.MeshStandardMaterial).color; if (n > most && !(m.userData.surface as THREE.Material).name.startsWith('decal')) { most = n; colour = `#${c.getHexString()}`; } } return colour; }

// ---------- pointer, buttons, keys
let down = [0, 0];
const units = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }; };
function partAt(at: { x: number; y: number }) { ray.setFromCamera(new THREE.Vector2(at.x, at.y), camera); return ray.intersectObject(root!, true).find((h) => !clear(h.object.userData.index))?.object.userData.index ?? -1; }
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; flight = null; });
canvas.addEventListener('pointerup', (e) => { if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4 || !root) return; const i = partAt(units(e)); if (i >= 0) focus(i); else if (focused >= 0) focus(-1); else if (parent !== window) parent.postMessage({ type: 'close-assembly-modal' }, location.origin); });
canvas.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType !== 'mouse' || !root || busy() || flight || stale) { over(-1); return; } const at = units(e), i = map.at((at.x + 1) / 2, (1 - at.y) / 2); over(i === focused || !parts[i] || clear(i) ? -1 : i, at); });
canvas.addEventListener('pointerleave', () => over(-1));
amount.oninput = () => { goal = Number(amount.value) / 100; show(goal); flight = null; if (still) step(goal); };
function setInside(on: boolean) { inside = on; $('inside').setAttribute('aria-pressed', String(on)); if (root) dress(); }
$('inside').onclick = () => setInside(!inside);
$('labels').onclick = () => { named = !named; $('labels').setAttribute('aria-pressed', String(named)); dirty = true; };
$('together').onclick = () => setGoal(0); $('apart').onclick = () => setGoal(1); $('all').onclick = () => focus(-1);
$('prev').onclick = () => focus((focused + parts.length - 1) % parts.length); $('next').onclick = () => focus((focused + 1) % parts.length);
$('reset').onclick = () => { focus(-1); setInside(false); if (goal) setGoal(0); look(pieceBoxes(parts, 0), FIRST); };
function zoom(k: number) { const d = camera.position.clone().sub(controls.target), l = THREE.MathUtils.clamp(d.length() * k, controls.minDistance, controls.maxDistance), to = controls.target.clone().addScaledVector(d.normalize(), l); if (still) { camera.position.copy(to); touch(); } else flight = { from: camera.position.clone(), to, tFrom: controls.target.clone(), tTo: controls.target.clone(), t: .35 }; }
$('closer').onclick = () => zoom(1 / 1.35); $('further').onclick = () => zoom(1.35);
/** Swap the parts for the list of machines, and back. */
function browse(on: boolean) {
  const was = !$('library').hidden; $('library').hidden = !on; side.classList.toggle('browsing', on); $('browse').setAttribute('aria-expanded', String(on)); if (on) side.classList.remove('listing');
  if (on) { document.querySelector('#models [aria-current]')?.scrollIntoView({ block: 'center' }); search.focus({ preventScroll: true }); } else if (was) { search.value = ''; filter(); $('browse').focus({ preventScroll: true }); }
}
$('browse').onclick = () => browse(true); $('closeLibrary').onclick = () => browse(false);
$('listParts').onclick = () => { const on = side.classList.toggle('listing'); $('listParts').setAttribute('aria-expanded', String(on)); };
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!$('library').hidden) browse(false); else if (focused >= 0) focus(-1); else if (parent !== window) parent.postMessage({ type: 'close-assembly-modal' }, location.origin); });
canvas.addEventListener('keydown', (e) => {
  const turn = ({ ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] } as Record<string, number[]>)[e.key]; if (e.key === '+' || e.key === '=') zoom(1 / 1.25); else if (e.key === '-') zoom(1.25); else if (!turn) return; e.preventDefault(); if (!turn) return;
  const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); s.theta += turn[0]; s.phi = THREE.MathUtils.clamp(s.phi + turn[1], .05, Math.PI - .05); flight = null; camera.position.setFromSpherical(s).add(controls.target); touch();
});
controls.addEventListener('change', () => { dirty = true; stale = performance.now(); });
new ResizeObserver(() => { const w = canvas.parentElement!.clientWidth, h = canvas.parentElement!.clientHeight, p = Math.min(devicePixelRatio * 1.5, 2); if (!w || !h) return; document.body.style.setProperty('--bar', `${bar.offsetHeight}px`); renderer.setPixelRatio(p); renderer.setSize(w, h, false); composer.setPixelRatio(p); composer.setSize(w, h); camera.aspect = w / h; aim(); camera.updateProjectionMatrix(); if (root && focused < 0) look(pieceBoxes(), direction(), true); touch(); frame(true); }).observe(canvas.parentElement!);

let last = performance.now();
function frame(once = false) {
  const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); if (!once) { last = now; requestAnimationFrame(() => frame()); }
  if (spread !== goal) { const d = goal - spread; step(Math.abs(d) < .002 ? goal : spread + d * (1 - Math.exp(-dt * 5))); }
  if (flight) { flight.t = Math.min(1, flight.t + dt / .7); const k = smooth(flight.t); camera.position.lerpVectors(flight.from, flight.to, k); controls.target.lerpVectors(flight.tFrom, flight.tTo, k); if (flight.t === 1) flight = null; dirty = true; stale = now; }
  controls.update(); if (stale && !busy() && !flight && now - stale > 90) chooseNames();
  if (dirty) { dirty = false; composer.render(); annotate(); }
}
frame();
/** Picture of the open model for the list, as a data URL (scripts/qa/equipment-pictures.mjs). */
function picture(w: number, h: number) {
  const wall = scene.background; scene.background = new THREE.Color(0xe8eef2); floor.group.visible = person.group.visible = withPerson = false; renderer.setPixelRatio(2); renderer.setSize(w, h, false); composer.setPixelRatio(2); composer.setSize(w, h); camera.clearViewOffset(); camera.aspect = w / h; camera.updateProjectionMatrix();
  const d = FIRST, { target, dist } = frameBoxes(pieceBoxes(), d, { left: 0, right: canvas.clientHeight * w / h, top: 0, bottom: canvas.clientHeight + 20, names: [8, 8] }); controls.target.copy(target); camera.position.copy(target).addScaledVector(d, dist); camera.lookAt(target); composer.render();
  const url = canvas.toDataURL('image/webp', .86); scene.background = wall; return url;
}
Object.assign(window, { review: { open, setGoal, focus, setInside, step: (v: number) => { goal = v; show(v); step(v); }, view: (x: number, y: number, z: number) => look(pieceBoxes(), new THREE.Vector3(x, y, z).normalize(), true), parts: () => parts, render: () => composer.render(), picture, info: () => renderer.info.render } });

const search = $<HTMLInputElement>('search');
cards = await (await fetch(resolvePublicAsset('models/equipment/index.json'))).json();
const groups = [...new Set(cards.map((c) => c.group))];
const tile = (c: Card) => {
  const b = document.createElement('button'), i = document.createElement('img'); b.type = 'button'; i.src = resolvePublicAsset(`models/equipment/pictures/${c.id}.webp`); i.alt = ''; i.width = 264; i.height = 176; i.loading = 'lazy';
  b.append(i, c.title); b.dataset.id = c.id; b.onclick = () => open(c.id); return b;
};
$('models').append(...groups.map((g) => { const box = document.createElement('section'), h = document.createElement('h2'); h.textContent = g; box.append(h, ...cards.filter((c) => c.group === g).map(tile)); return box; }));
/** Inside the simulator, the search also finds what has no model of its own, and shows it on the ship. */
const inShip = parent !== window, tell = (message: object) => parent.postMessage(message, location.origin);
const findModels = finder(cards.map((c) => ({ id: c.id, name: c.title, also: c.id.replace(/_/g, ' '), about: ABOUT[c.id], card: c })));
let findAboard: ((typed: string) => ShipThing[]) | null = null;
if (inShip) void import('../core/ship-index').then(({ SHIP_THINGS }) => { findAboard = finder(SHIP_THINGS); filter(); });
function filter() {
  const typed = search.value.trim(), models = typed ? findModels(typed) : [], aboard = typed && findAboard ? findAboard(typed).slice(0, 30) : [];
  $('models').hidden = !!typed; $('found').hidden = !typed; $('foundModels').replaceChildren(...models.map((m) => tile(m.card))); $('aboard').hidden = !aboard.length; $('none').hidden = !typed || models.length + aboard.length > 0;
  $('aboard').querySelector('ul')!.replaceChildren(...aboard.map((t) => { const li = document.createElement('li'), b = document.createElement('button'), at = document.createElement('span'); b.type = 'button'; b.dataset.aboard = t.id; at.textContent = t.place; b.append(t.name, at); b.onclick = () => tell({ type: 'show-on-ship', id: t.id }); li.append(b); return li; }));
}
search.oninput = () => { if ($('library').hidden) browse(true); filter(); $('library').scrollTop = 0; };
search.onkeydown = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); document.querySelector<HTMLButtonElement>('#found:not([hidden]) button')?.click(); };
addEventListener('hashchange', () => { if (location.hash.slice(1) !== card.id) open(location.hash.slice(1)); });
const asked = location.hash.slice(1); await open(asked); if (inShip && !asked) browse(true);
