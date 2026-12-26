// The equipment viewer: pull a machine apart, or focus on one part with the rest translucent.
import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createModelLoader } from '../vessel/gltf-loader';
import { resolvePublicAsset } from '../vessel/assets';
import { ABOUT } from './about';
import { createFloor, createPerson } from './floor';
import { ghost, surface } from './materials';
import { Notes } from './notes';

interface Card { id: string; title: string; group: string; parts: number; pieces: number; size: [number, number, number] }
interface Piece { object: THREE.Object3D; meshes: THREE.Mesh[]; home: THREE.Vector3; travel: THREE.Vector3; order: number; centre: THREE.Vector3 }
interface Part { label: string; info: string; pieces: Piece[]; button: HTMLButtonElement }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('stage'), amount = $<HTMLInputElement>('amount'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = .92; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
/** Evenly lit wall behind the model: lighter in the middle, so that dark and light machines both stand out. */
function backdrop() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!, l = g.createRadialGradient(128, 118, 10, 128, 128, 190);
  l.addColorStop(0, '#6f95aa'); l.addColorStop(.55, '#47718a'); l.addColorStop(1, '#244b64'); g.fillStyle = l; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const scene = new THREE.Scene(); scene.background = backdrop();
const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .5;
const sun = new THREE.DirectionalLight(0xfff3e2, 2.1), fill = new THREE.DirectionalLight(0xd6e6f5, .5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .02; sun.shadow.radius = 3;
const floor = createFloor(), person = createPerson(); scene.add(sun, sun.target, fill, floor.group, person);
const camera = new THREE.PerspectiveCamera(32, 1, .05, 500), controls = new OrbitControls(camera, canvas); controls.enableDamping = !still; controls.dampingFactor = .12; controls.zoomToCursor = true;
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })), ao = new GTAOPass(scene, camera, 1, 1);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(ao); composer.addPass(new OutputPass());

let cards: Card[] = [], card: Card, root: THREE.Object3D | null = null, parts: Part[] = [], maxOrder = 1, spread = 0, goal = 0, focused = -1, request = 0, dirty = true;
let withPerson = false, hovered = -1;
const labels = $<HTMLInputElement>('labels'), notes = new Notes(document.querySelector('#notes')!, (i) => focus(i), (i) => over(i));
let near = new THREE.Box3(), far = new THREE.Box3();
let flight: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t: number } | null = null;
const smooth = (t: number) => { t = THREE.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/** Outer parts (low order) leave first; the core moves last. */
function place(t: number) {
  for (const p of parts) for (const q of p.pieces) q.object.position.copy(q.home).addScaledVector(q.travel, smooth((t - q.order / maxOrder * .4) / .6));
  const together = 1 - Math.min(1, t * 5); floor.fade(together); person.visible = withPerson && together > .5;
  root?.updateMatrixWorld(true); renderer.shadowMap.needsUpdate = true; dirty = true;
}
const boundsNow = () => { const b = new THREE.Box3(); if (root) b.setFromObject(root); return b; };
/** Where to stand and look so that the given boxes fill the view, seen from the direction d. */
function frameBoxes(boxes: THREE.Box3[], d: THREE.Vector3) {
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), d).normalize(), up = new THREE.Vector3().crossVectors(d, right), v = new THREE.Vector3();
  const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = lo.clone().negate(), pts: THREE.Vector3[] = [];
  for (const b of boxes) for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z); const p = new THREE.Vector3(v.dot(right), v.dot(up), v.dot(d)); pts.push(p); lo.min(p); hi.max(p); }
  const c = lo.clone().add(hi).multiplyScalar(.5), whole = near.isEmpty() ? 1 : near.getSize(new THREE.Vector3()).length(), th = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * .72, tw = th * camera.aspect * (camera.aspect < 1.2 ? 1 : 1.16); let dist = Math.min(.2, whole * .3);
  for (const p of pts) dist = Math.max(dist, p.z - c.z + Math.max(Math.abs(p.x - c.x) / tw, Math.abs(p.y - c.y) / th));
  return { target: right.multiplyScalar(c.x).addScaledVector(up, c.y).addScaledVector(d, c.z), dist };
}
/** Everything to keep in view. A person beside the machine counts while it is together. */
const pieceBoxes = (list = parts) => [...withPerson && list === parts && spread < .1 ? [new THREE.Box3().setFromObject(person)] : [], ...list.flatMap((p) => p.pieces.map((q) => new THREE.Box3().setFromObject(q.object)))];
function look(boxes: THREE.Box3[], d: THREE.Vector3, now = false, room = 1) {
  const { target, dist } = frameBoxes(boxes, d); if (room > 1) target.addScaledVector(new THREE.Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize(), -dist * room * .075); // keeps the part clear of its description
  const to = target.clone().addScaledVector(d, dist * room);
  if (now || still) { flight = null; controls.target.copy(target); camera.position.copy(to); controls.update(); dirty = true; }
  else flight = { from: camera.position.clone(), to, tFrom: controls.target.clone(), tTo: target, t: 0 };
}
const direction = () => camera.position.clone().sub(controls.target).normalize();
function light() {
  const b = near.clone().union(far), s = b.getBoundingSphere(new THREE.Sphere()), c = sun.shadow.camera, r = s.radius;
  sun.target.position.copy(s.center); sun.position.copy(s.center).add(new THREE.Vector3(-.45, 1, .75).normalize().multiplyScalar(r * 2)); fill.position.set(r, r * .4, -r);
  c.left = c.bottom = -r; c.right = c.top = r; c.near = .01; c.far = r * 4; c.updateProjectionMatrix(); sun.shadow.normalBias = r * .0016; sun.shadow.bias = -.0002;
  const size = near.getSize(new THREE.Vector3()).length(); ao.updateGtaoMaterial({ radius: size * .045, distanceExponent: 1.4, thickness: size * .05, scale: 1.15, samples: 12, distanceFallOff: 1, screenSpaceRadius: false }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
  controls.minDistance = size * .03; controls.maxDistance = r * 9; camera.near = size * .008; camera.far = r * 24; camera.updateProjectionMatrix();
}

function show(v: number) { amount.value = String(Math.round(v * 100)); amount.style.setProperty('--v', `${v * 100}%`); $('together').setAttribute('aria-pressed', String(v === 0)); $('apart').setAttribute('aria-pressed', String(v === 1)); }
function setGoal(v: number) { goal = v; show(v); if (still) step(v); }
/** Move the parts and keep the view on them, with the zoom and angle the person chose. */
function step(v: number) {
  const d = direction(), a = focused < 0 ? frameBoxes(pieceBoxes(), d) : null; spread = v; place(v);
  if (!a) { const c = partBounds(focused).getCenter(new THREE.Vector3()), move = c.clone().sub(lastCentre); controls.target.add(move); camera.position.add(move); lastCentre.copy(c); return; }
  const b = frameBoxes(pieceBoxes(), d), k = camera.position.distanceTo(controls.target) / a.dist; controls.target.add(b.target.sub(a.target)); camera.position.copy(controls.target).addScaledVector(d, k * b.dist);
}
const lastCentre = new THREE.Vector3();
function partBounds(i: number) { const b = new THREE.Box3(); for (const q of parts[i].pieces) b.expandByObject(q.object); return b; }

function focus(i: number) {
  focused = i; over(-1); const on = i >= 0;
  parts.forEach((p, j) => { p.button.setAttribute('aria-pressed', String(j === i)); for (const q of p.pieces) for (const m of q.meshes) { const solid = !on || i === j; m.material = solid ? m.userData.surface : ghost; m.castShadow = solid; m.renderOrder = solid ? 0 : 1; } });
  $('focus').hidden = !on; ao.enabled = !on; renderer.shadowMap.needsUpdate = true; dirty = true;
  if (on) { $('partName').textContent = name(parts[i]); $('partInfo').textContent = parts[i].info; $('partNumber').textContent = String(i + 1); parts[i].button.scrollIntoView({ block: 'nearest' }); partBounds(i).getCenter(lastCentre); look(pieceBoxes([parts[i]]), direction(), false, 1.5); }
  else look(pieceBoxes(), direction());
}
/** Point out a part on the model, in the list and among the numbers. */
function over(i: number, x?: number, y?: number) {
  if (i !== hovered) { parts[hovered]?.button.classList.remove('over'); hovered = i; parts[i]?.button.classList.add('over'); notes.mark(i); canvas.classList.toggle('part', i >= 0 && x !== undefined); }
  const tip = $('tip'); tip.hidden = i < 0 || x === undefined; if (tip.hidden) return;
  tip.textContent = parts[i].label; const w = canvas.clientWidth; tip.style.transform = `translate(${Math.min(x! + 14, w - tip.offsetWidth - 8)}px, ${Math.max(8, y! - 34)}px)`;
}
const heading = document.querySelector<HTMLElement>('header')!;
function annotate() {
  const on = labels.checked && !!root && focused < 0;
  notes.drawSizes(on && spread < .02 ? near : null, camera);
  notes.drawBalloons(on && spread > .55 ? parts.map(({ pieces: [q] }) => q.centre.clone().add(q.object.position)) : null, camera, heading.offsetTop + heading.offsetHeight);
}
const name = (p: Part) => p.pieces.length > 1 ? `${p.label} (${p.pieces.length})` : p.label;

async function open(id: string) {
  const mine = ++request; card = cards.find((c) => c.id === id) ?? cards[0]; history.replaceState(null, '', `#${card.id}`);
  document.querySelectorAll<HTMLButtonElement>('nav button').forEach((b) => b.dataset.id === card.id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  document.querySelector('nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); over(-1);
  $('title').textContent = card.title; $('about').textContent = ABOUT[card.id] ?? ''; $('facts').textContent = ''; document.title = `${card.title}, equipment models`;
  $('status').textContent = 'Loading the model'; $('focus').hidden = true;
  let gltf; try { gltf = await createModelLoader().loadAsync(resolvePublicAsset(`models/equipment/${card.id}.glb`)); } catch (e) { if (mine === request) $('status').textContent = 'This model could not be loaded. Reload the page to try again.'; console.error(e); return; }
  if (mine !== request) return;
  if (root) { scene.remove(root); root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); }
  const model = root = gltf.scene; parts = []; focused = -1; ao.enabled = true; const list = $('parts'); list.replaceChildren(); const byIndex = new Map<number, Part>();
  const nodes: THREE.Object3D[] = []; model.traverse((o) => { if (o.userData.part !== undefined) nodes.push(o); });
  nodes.sort((a, b) => a.userData.part - b.userData.part || (b.userData.label ? 1 : 0) - (a.userData.label ? 1 : 0));
  for (const o of nodes) {
    let p = byIndex.get(o.userData.part);
    if (!p) { p = { label: o.userData.label, info: o.userData.info, pieces: [], button: document.createElement('button') }; byIndex.set(o.userData.part, p); parts.push(p); }
    const meshes: THREE.Mesh[] = []; const index = parts.indexOf(p);
    o.traverse((m) => { if (m instanceof THREE.Mesh) { m.material = m.userData.surface = surface(m.material as THREE.MeshStandardMaterial); m.castShadow = m.receiveShadow = true; m.userData.index = index; meshes.push(m); } });
    p.pieces.push({ object: o, meshes, home: o.position.clone(), travel: new THREE.Vector3(...(o.userData.ex as [number, number, number])), order: o.userData.order, centre: new THREE.Vector3() });
  }
  parts.forEach((p, i) => { const li = document.createElement('li'); p.button.type = 'button'; { const n = document.createElement('b'); n.textContent = String(i + 1); p.button.append(n, p.label); } p.button.onpointerenter = () => over(i); p.button.onpointerleave = () => over(-1); if (p.pieces.length > 1) { const n = document.createElement('span'); n.textContent = `× ${p.pieces.length}`; p.button.append(n); } p.button.onclick = () => focus(i === focused ? -1 : i); li.append(p.button); list.append(li); });
  $('partsTitle').textContent = `${parts.length} parts`; notes.reset(parts.length); maxOrder = Math.max(1, ...parts.flatMap((p) => p.pieces.map((q) => q.order))); scene.add(model);
  spread = 0; place(1); far = boundsNow(); place(0); near = boundsNow();
  for (const p of parts) for (const q of p.pieces) new THREE.Box3().setFromObject(q.object).getCenter(q.centre).sub(q.object.position);
  const size = near.getSize(new THREE.Vector3()), cell = floor.lay(near); withPerson = person.visible = Math.max(size.x, size.y, size.z) >= 2 && size.y >= 1.1;
  person.position.set(near.max.x + .7 + Math.max(size.x, size.y, size.z) * .09, near.min.y, near.max.z - Math.min(.3, size.z * .2)); person.rotation.y = -2.2;
  $('facts').textContent = `${parts.length} parts, ${card.pieces} pieces. Floor squares are ${cell === 1 ? '1 m' : cell === .05 ? '5 cm' : '25 cm'}.`;
  setGoal(0); light(); look(pieceBoxes(), new THREE.Vector3(-.62, .42, .95).normalize(), true); $('status').textContent = ''; canvas.dataset.ready = card.id;
}

function partAt(e: PointerEvent): number {
  const r = canvas.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
  return ray.intersectObject(root!, true)[0]?.object.userData.index ?? -1;
}
let down = [0, 0];
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; flight = null; });
canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4 || !root) return;
  const i = partAt(e); if (i >= 0) focus(i === focused ? -1 : i); else if (focused >= 0) focus(-1);
});
amount.oninput = () => { goal = Number(amount.value) / 100; show(goal); flight = null; if (still) step(goal); };
labels.onchange = () => annotate();
let moved: PointerEvent | null = null;
canvas.addEventListener('pointermove', (e) => { if (!e.buttons && e.pointerType === 'mouse') { if (!moved) setTimeout(probe, 50); moved = e; } else over(-1); });
canvas.addEventListener('pointerleave', () => { moved = null; over(-1); });
/** Name the part under the pointer, a few times a second at most. */
function probe() { const e = moved; moved = null; if (!e || !root || spread !== goal || flight) return; const i = partAt(e), r = canvas.getBoundingClientRect(); over(i === focused ? -1 : i, e.clientX - r.left, e.clientY - r.top); }
$('together').onclick = () => setGoal(0); $('apart').onclick = () => setGoal(1); $('all').onclick = () => focus(-1);
$('prev').onclick = () => focus((focused + parts.length - 1) % parts.length); $('next').onclick = () => focus((focused + 1) % parts.length);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && focused >= 0) focus(-1); });
controls.addEventListener('change', () => { dirty = true; });
new ResizeObserver(() => { const w = canvas.parentElement!.clientWidth, h = canvas.parentElement!.clientHeight, p = Math.min(devicePixelRatio * 1.5, 2); if (!w || !h) return; renderer.setPixelRatio(p); renderer.setSize(w, h, false); composer.setPixelRatio(p); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); if (root && focused < 0) look(pieceBoxes(), direction(), true); dirty = true; frame(true); }).observe(canvas.parentElement!);

let last = performance.now();
function frame(once = false) {
  const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); if (!once) { last = now; requestAnimationFrame(() => frame()); }
  if (spread !== goal) { const d = goal - spread; step(Math.abs(d) < .002 ? goal : spread + d * (1 - Math.exp(-dt * 5))); }
  if (flight) { flight.t = Math.min(1, flight.t + dt / .7); const k = smooth(flight.t); camera.position.lerpVectors(flight.from, flight.to, k); controls.target.lerpVectors(flight.tFrom, flight.tTo, k); if (flight.t === 1) flight = null; dirty = true; }
  controls.update(); if (dirty) { dirty = false; composer.render(); annotate(); }
}
frame();
/** Picture of the open model for the list, as a data URL (scripts/qa/equipment-pictures.mjs). */
function picture(w: number, h: number) {
  const wall = scene.background; scene.background = new THREE.Color(0x3f6a83); floor.group.visible = person.visible = withPerson = false; renderer.setPixelRatio(2); renderer.setSize(w, h, false); composer.setPixelRatio(2); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  const d = new THREE.Vector3(-.62, .42, .95).normalize(), { target, dist } = frameBoxes(pieceBoxes(), d); controls.target.copy(target); camera.position.copy(target).addScaledVector(d, dist * .9); camera.lookAt(target); composer.render();
  const url = canvas.toDataURL('image/webp', .86); scene.background = wall; return url;
}
Object.assign(window, { review: { open, setGoal, focus, step: (v: number) => { goal = v; show(v); step(v); dirty = true; }, view: (x: number, y: number, z: number) => look(pieceBoxes(), new THREE.Vector3(x, y, z).normalize(), true), parts: () => parts, render: () => composer.render(), picture, info: () => renderer.info.render } });

cards = await (await fetch(resolvePublicAsset('models/equipment/index.json'))).json();
const groups = [...new Set(cards.map((c) => c.group))];
$('models').append(...groups.map((g) => {
  const box = document.createElement('section'), h = document.createElement('h2'); h.textContent = g;
  box.append(h, ...cards.filter((c) => c.group === g).map((c) => {
    const b = document.createElement('button'), i = document.createElement('img'); b.type = 'button'; i.src = resolvePublicAsset(`models/equipment/pictures/${c.id}.webp`); i.alt = ''; i.width = 264; i.height = 176; i.loading = 'lazy';
    b.append(i, c.title); b.dataset.id = c.id; b.onclick = () => open(c.id); return b;
  })); return box;
}));
const search = $<HTMLInputElement>('search');
search.oninput = () => {
  const words = search.value.toLowerCase().split(/\s+/); let any = false;
  document.querySelectorAll<HTMLElement>('#models section').forEach((g) => { let n = 0; g.querySelectorAll('button').forEach((b) => { const hit = words.every((w) => `${b.textContent} ${ABOUT[b.dataset.id!]}`.toLowerCase().includes(w)); b.hidden = !hit; if (hit) n++; }); g.hidden = !n; any ||= n > 0; });
  $('none').hidden = any;
};
search.onkeydown = (e) => { if (e.key === 'Enter') document.querySelector<HTMLButtonElement>('#models section:not([hidden]) button:not([hidden])')?.click(); };
addEventListener('hashchange', () => { if (location.hash.slice(1) !== card.id) open(location.hash.slice(1)); });
await open(location.hash.slice(1));
