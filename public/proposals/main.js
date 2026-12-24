import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BUILD } from './ships.js';
import { canvasTexture } from './kit.js';

const $ = (id) => document.getElementById(id);
const INFO = {
  'twin-island': { name: 'Twin-island', sub: '400 m container ship', top: '#12304a', under: '#8a2a24', stripe: '#e9eded',
    text: 'An ultra-large container ship. The bridge stands forward for visibility over nine tiers of boxes, and the engine casing with twin funnels stands aft above the machinery. Navy topsides, oxide-red underbody, orange accents.',
    facts: { 'Length': '400 m', 'Beam': '61.4 m', 'Depth to deck': '33.2 m', 'Draught': '15.5 m' } },
  'house-aft': { name: 'House aft', sub: '300 m geared cargo ship', top: '#1c4438', under: '#7e2d25', stripe: '#f0e7cf',
    text: 'The classic cargo profile: one house and funnel aft, a long working deck ahead of it and four deck cranes. It is today’s arrangement at proper size, with bare hatch covers left open forward so the deck reads clearly. Green topsides, cream house and cranes.',
    facts: { 'Length': '300 m', 'Beam': '48.2 m', 'Depth to deck': '25.6 m', 'Draught': '14 m' } },
  'wing-sail': { name: 'Wing-sail', sub: '340 m wind-assisted ship', top: '#0f5560', under: '#0f5560', stripe: '#f07b23',
    text: 'A near-future ship. The plumb bow closes over into a sheltered foredeck, the bridge sits directly behind it, and four rigid wing sails stand between the container bays. Pale topsides over a deep teal underbody, with an orange waterline.',
    facts: { 'Length': '341 m', 'Beam': '54 m', 'Depth to deck': '28.6 m', 'Draught': '14 m' } }
};
$('rows').innerHTML = [
  ['What you notice first', 'Sheer size and two towers', 'Cranes over an open deck', 'Sails and the closed bow'],
  ['Best power stories', 'Long cable runs, large reefer load, power split between two islands', 'Crane load peaks, compact engine room, shore supply', 'Hybrid drive, energy storage, wind cutting propulsion load'],
  ['Room for equipment', 'Largest. Machinery space 44 m long, plus a forward machinery room', 'Compact. Machinery space 28 m long, directly under the house', 'Generous. Machinery space 32 m long, plus an energy storage hold'],
  ['Change to today’s layout', 'Largest. House loads and emergency power move forward', 'Smallest. Same order of spaces from stern to bow', 'Medium to large. House moves forward, sails are new equipment'],
  ['Main drawback', 'Individual machines look small in a whole-ship view', 'Least distinctive', 'Sails reach about 78 m above the water, so they would need to fold for bridges']
].map((r) => `<tr><th scope="row">${r[0]}</th>${r.slice(1).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');
$('tabs').innerHTML = Object.entries(INFO).map(([k, v]) => `<button role="tab" data-id="${k}" aria-selected="false">${v.name}<small>${v.sub}</small></button>`).join('');

const stage = $('stage'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.setClearColor(0, 0);
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
{ // Overcast-bright sky for reflections
  const env = new THREE.Scene();
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 d; void main(){ vec3 n = normalize(d); vec3 c = mix(vec3(.95,1.,1.02), vec3(.38,.56,.74), smoothstep(0., .75, n.y)); c = mix(c, vec3(.16,.21,.23), smoothstep(.03, -.12, n.y)); c += vec3(3.2,3.,2.6) * pow(max(dot(n, normalize(vec3(.45,.6,.65))), 0.), 40.); gl_FragColor = vec4(c, 1.); }' });
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), m));
  const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(env, 0.01).texture; scene.environmentIntensity = 0.72; p.dispose();
}
const sun = new THREE.DirectionalLight(0xfff2df, 2.7);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.35;
Object.assign(sun.shadow.camera, { left: -230, right: 230, top: 110, bottom: -110, near: 50, far: 900 });
const fill = new THREE.HemisphereLight(0xe8f2f6, 0xa9bcc2, 1.15);
scene.add(sun, sun.target, fill);

// Water: tileable ripples, fading out at the horizon
const N = 256, ripple = canvasTexture(N, N, (g) => {
  const im = g.createImageData(N, N), w = []; let s = 5; const r = () => ((s = s * 16807 % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) { const k = 1 + Math.floor(r() * 9); w.push([Math.round((r() - 0.5) * 2 * k), k, r() * 6.28, 1 / (1 + k * 0.7)]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let dx = 0, dy = 0; for (const [a, b, p, m] of w) { const c = Math.cos(2 * Math.PI * (a * x + b * y) / N + p) * m; dx += a * c; dy += b * c; } const i = (y * N + x) * 4; im.data[i] = 128 + dx * 7; im.data[i + 1] = 128 + dy * 7; im.data[i + 2] = 230; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
}, false);
ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping; ripple.repeat.set(170, 170);
const fade = canvasTexture(512, 512, (g) => { const l = g.createRadialGradient(256, 256, 40, 256, 256, 250); l.addColorStop(0, '#f4f4f4'); l.addColorStop(0.45, '#d8d8d8'); l.addColorStop(1, '#000'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.fillStyle = l; g.fillRect(0, 0, 512, 512); }, false);
const sea = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600), new THREE.MeshStandardMaterial({ color: 0x1b4a58, roughness: 0.16, metalness: 0.1, normalMap: ripple, normalScale: new THREE.Vector2(0.12, 0.12), alphaMap: fade, transparent: true, depthWrite: false }));
sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true; sea.renderOrder = 1;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.ShadowMaterial({ opacity: 0.2 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -3; floor.receiveShadow = true;
scene.add(sea, floor);

const camera = new THREE.PerspectiveCamera(26, 1, 4, 6000);
const controls = new OrbitControls(camera, renderer.domElement);
Object.assign(controls, { enableDamping: !still, dampingFactor: 0.08, minDistance: 40, maxDistance: 1500, maxPolarAngle: Math.PI * 0.62 });

const built = {};
const state = { id: 'twin-island', look: 'solid', split: 0.5, water: true, rooms: true };
let dirty = true, tween = null;
const cur = () => built[state.id];

function setLook(ship, look) {
  ship.setLook(look);
  for (const o of ship.group.children) if (o.userData.room) o.visible = look === 'glass' && state.rooms;
  sea.visible = look === 'solid' && state.water;
  floor.visible = look === 'solid' && !state.water;
}
function shadows() { const s = cur(); setLook(s.ship, 'solid'); const c = s.hull.L / 2; sun.target.position.set(c, 15, 0); sun.position.set(c + 170, 330, 270); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; }

const VIEW = {
  whole: (L, h) => [[L * 0.52, h.D * 0.85, 0], [0.74, 0.26, 1], L * 1.24],
  bow: (L, h) => [[L * 0.84, h.D * 0.9, 0], [1, 0.24, 0.8], L * 0.72],
  stern: (L, h) => [[L * 0.06, h.D * 0.68, 0], [-1, 0.2, 0.75], L * 0.6],
  side: (L, h) => [[L * 0.5, h.D * 0.95, 0], [0, 0.03, 1], L * 1.5],
  deck: (L, h) => [[L * 0.6, h.D * 1.1, 0], [0.55, 0.62, 0.62], L * 0.72]
};
function view(name, jump) {
  const { hull } = cur(), [t, d, r] = VIEW[name](hull.L, hull);
  const fit = Math.max(1, 2.05 / camera.aspect);
  const to = { t: new THREE.Vector3(...t), p: new THREE.Vector3(...d).normalize().multiplyScalar(r * fit).add(new THREE.Vector3(...t)) };
  if (jump || still) { controls.target.copy(to.t); camera.position.copy(to.p); controls.update(); dirty = true; return; }
  tween = { a: { t: controls.target.clone(), p: camera.position.clone() }, b: to, s: performance.now() };
}

function select(id, jump) {
  state.id = id;
  for (const [k, v] of Object.entries(built)) v.ship.group.visible = k === id;
  const i = INFO[id], root = document.documentElement.style;
  root.setProperty('--top', i.top); root.setProperty('--under', i.under); root.setProperty('--stripe', i.stripe);
  $('aName').textContent = i.name; $('aText').textContent = i.text;
  $('aFacts').innerHTML = Object.entries(i.facts).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  for (const b of $('tabs').children) { const on = b.dataset.id === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; }
  sea.position.set(cur().hull.L / 2, cur().hull.T, 0); floor.position.x = cur().hull.L / 2;
  labels(); shadows(); view('whole', jump); dirty = true;
}
function look(l) {
  state.look = l;
  for (const b of $('looks').children) b.setAttribute('aria-pressed', b.dataset.look === l);
  $('split').style.display = l === 'split' ? 'block' : 'none';
  $('water').disabled = l === 'glass'; $('water').style.opacity = l === 'glass' ? 0.4 : 1;
  $('rooms').disabled = l === 'solid'; $('rooms').style.opacity = l === 'solid' ? 0.4 : 1;
  dirty = true;
}

let tags = [], svg;
function labels() {
  const box = $('labels'); box.innerHTML = '<svg></svg>'; svg = box.firstChild;
  tags = cur().ship.rooms.map((r) => { const el = document.createElement('span'); el.textContent = r.name; const c = '#' + new THREE.Color(r.color).getHexString(); el.style.boxShadow = `inset 0 -3px ${c}`; box.append(el);
    const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line'); ln.setAttribute('stroke', c); ln.setAttribute('stroke-width', 1.5); svg.append(ln); return { ...r, el, ln, w: el.offsetWidth }; });
}
const v = new THREE.Vector3();
function placeLabels(W, H) {
  const on = state.look !== 'solid' && state.rooms; $('labels').style.display = on ? '' : 'none'; if (!on) return;
  const cut = state.look === 'split' ? state.split * W : 0, rows = [];
  const pts = tags.map((t) => { v.copy(t.at).project(camera); return { t, x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, ok: v.z < 1 }; });
  // Labels hang in tidy rows under the ship, each with a leader to its room
  let floorY = 0; for (const k of [0, 1]) { v.set(k * cur().hull.L, 0, cur().hull.half * Math.sign(camera.position.z || 1)).project(camera); floorY = Math.max(floorY, (1 - v.y) / 2 * H); }
  floorY = Math.min(H - (W < 600 ? 218 : 170), floorY + 26);
  for (const p of pts.sort((a, b) => a.x - b.x)) {
    const w = p.t.w || (p.t.w = p.t.el.offsetWidth), show = p.ok && p.x > cut && p.x > 0 && p.x < W && p.y > 0 && p.y < H;
    p.t.el.style.display = p.t.ln.style.display = show ? '' : 'none'; if (!show) continue;
    const left = Math.min(W - w - 10, Math.max(10, p.x - w / 2)); let r = 0; while ((rows[r] ?? -1e9) > left - 10) r++; rows[r] = left + w;
    const top = floorY + r * 32;
    p.t.el.style.transform = `translate(${left}px,${top}px)`;
    const lx = Math.min(left + w - 6, Math.max(left + 6, p.x));
    p.t.ln.setAttribute('x1', p.x); p.t.ln.setAttribute('y1', p.y); p.t.ln.setAttribute('x2', lx); p.t.ln.setAttribute('y2', top);
  }
}

function size() {
  const W = stage.clientWidth, H = stage.clientHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); dirty = true;
}
function draw() {
  const W = stage.clientWidth, H = stage.clientHeight, s = cur().ship;
  if (state.look === 'split') {
    const x = Math.round(W * state.split);
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, x, H); setLook(s, 'solid'); renderer.render(scene, camera);
    renderer.setScissor(x, 0, W - x, H); setLook(s, 'glass'); renderer.render(scene, camera);
    renderer.setScissorTest(false);
    $('split').style.left = x + 'px';
  } else { setLook(s, state.look); renderer.render(scene, camera); }
  placeLabels(W, H);
}
let seen = true; const io = new IntersectionObserver((e) => { seen = e[0].isIntersecting; dirty = true; }); io.observe(stage);
function tick(now) {
  requestAnimationFrame(tick);
  if (!seen) return;
  if (tween) { const k = Math.min(1, (now - tween.s) / 900), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; controls.target.lerpVectors(tween.a.t, tween.b.t, e); camera.position.lerpVectors(tween.a.p, tween.b.p, e); dirty = true; if (k >= 1) tween = null; }
  if (controls.update()) dirty = true;
  if (!still && state.water && state.look !== 'glass') { ripple.offset.set(now * 4e-6, now * 1.1e-5); dirty = true; }
  if (dirty) { dirty = false; draw(); }
}

// Same-scale side views of all six versions
function fleet() {
  const W = 1290, H = 330, cam = new THREE.OrthographicCamera(-215, 215, 100, -10, 1, 2000);
  const dpr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  for (const id of Object.keys(built)) {
    select(id, true);
    const L = built[id].hull.L; cam.position.set(L / 2, 0, 900); cam.lookAt(L / 2, 0, 0); cam.updateMatrixWorld();
    const h = document.createElement('h3'); h.textContent = INFO[id].name; $('fleet').append(h);
    for (const l of ['solid', 'glass']) {
      const w = state.water; state.water = true; setLook(built[id].ship, l); state.water = w; sea.visible = floor.visible = false;
      renderer.render(scene, cam);
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(renderer.domElement, 0, 0);
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${INFO[id].name}, ${l === 'solid' ? 'solid' : 'translucent'} side view`);
      const f = document.createElement('figure'); f.append(c); $('fleet').append(f);
    }
  }
  renderer.setPixelRatio(dpr); size();
}

$('tabs').onclick = (e) => { const b = e.target.closest('button'); if (b && built[b.dataset.id]) { select(b.dataset.id, true); history.replaceState(null, '', '#' + b.dataset.id); } };
$('tabs').onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const k = Object.keys(INFO), n = k[(k.indexOf(state.id) + d + 3) % 3]; select(n, true); $('tabs').querySelector(`[data-id=${n}]`).focus(); };
$('looks').onclick = (e) => e.target.dataset.look && look(e.target.dataset.look);
$('views').onclick = (e) => e.target.dataset.v && view(e.target.dataset.v);
for (const k of ['water', 'rooms']) $(k).onclick = () => { state[k] = !state[k]; $(k).setAttribute('aria-pressed', state[k]); dirty = true; };
const setSplit = (x) => { state.split = Math.min(0.97, Math.max(0.03, x)); $('split').setAttribute('aria-valuenow', Math.round(state.split * 100)); dirty = true; };
$('split').onpointerdown = (e) => { $('split').setPointerCapture(e.pointerId); e.preventDefault(); };
$('split').onpointermove = (e) => { if ($('split').hasPointerCapture(e.pointerId)) setSplit((e.clientX - stage.getBoundingClientRect().left) / stage.clientWidth); };
$('split').onkeydown = (e) => { const d = { ArrowRight: 0.03, ArrowLeft: -0.03 }[e.key]; if (d) { setSplit(state.split + d); e.preventDefault(); } };
controls.addEventListener('start', () => { tween = null; });
addEventListener('hashchange', () => { const id = location.hash.slice(1); if (built[id]) select(id, true); });

const pause = () => new Promise((r) => setTimeout(r, 20));
try {
  await document.fonts.load('800 100px "Archivo"').catch(() => {});
  for (const [id, make] of Object.entries(BUILD)) { $('wait').textContent = `Building ${INFO[id].name}…`; await pause(); built[id] = make(); scene.add(built[id].ship.group); }
  fleet();
  const ro = new ResizeObserver(size); ro.observe(stage);
  const want = location.hash.slice(1); select(built[want] ? want : 'twin-island', true); look('solid');
  $('wait').remove(); requestAnimationFrame(tick);
  window.proposals = { state, select, look, view, camera, controls, built };
} catch (e) { $('wait').textContent = 'The 3D view could not start. This page needs WebGL and access to cdn.jsdelivr.net.'; console.error(e); }
