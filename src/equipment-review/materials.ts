// Surfaces of the detailed equipment models. The GLB files carry a colour, metalness, roughness and a `kind`; the fine
// detail (paint texture, casting grain, brushed metal, weave...) is projected from three sides, so the models need no UVs.
import * as THREE from 'three';

type Kind = 'paint' | 'cast' | 'brushed' | 'galv' | 'lam' | 'winding' | 'fabric' | 'checker' | 'plain' | 'glass' | 'lamp' | 'decal' | 'skin' | 'cloth';
/** tile: size of one texture repeat in metres; bump: how deep it looks; tone: how much it changes colour and gloss. */
const DETAIL: Partial<Record<Kind, { tile: number; bump: number; tone: number }>> = {
  paint: { tile: .16, bump: .02, tone: .006 }, cast: { tile: .07, bump: .2, tone: .07 }, brushed: { tile: .14, bump: .05, tone: .1 },
  galv: { tile: .16, bump: .02, tone: .07 }, lam: { tile: .05, bump: .16, tone: .16 }, winding: { tile: .05, bump: .05, tone: .08 },
  fabric: { tile: .035, bump: .6, tone: .24 }, checker: { tile: .12, bump: .9, tone: .12 }, plain: { tile: .1, bump: .02, tone: .03 }, skin: { tile: .03, bump: .05, tone: .06 }, cloth: { tile: .012, bump: .22, tone: .12 }
};
const SIZE = 256;

function rand(x: number, y: number, s: number) { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); }
/** Smooth noise that repeats after nx by ny cells. */
function noise(u: number, v: number, nx: number, ny: number, seed: number) {
  const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b);
  const p = (q: number, r: number) => rand((q + nx) % nx, (r + ny) % ny, seed);
  return (p(i, j) * (1 - f) + p(i + 1, j) * f) * (1 - g) + (p(i, j + 1) * (1 - f) + p(i + 1, j + 1) * f) * g;
}
const HEIGHT: Record<string, (u: number, v: number) => [height: number, tone: number]> = {
  paint: (u, v) => { const n = noise(u, v, 40, 40, 1) * .6 + noise(u, v, 80, 80, 2) * .4; return [n, noise(u, v, 6, 6, 3)]; },
  cast: (u, v) => { const n = noise(u, v, 26, 26, 4) * .4 + noise(u, v, 60, 60, 5) * .4 + noise(u, v, 120, 120, 6) * .2; return [n, n * .7 + noise(u, v, 5, 5, 7) * .3]; },
  brushed: (u, v) => { const n = noise(u, v, 4, 110, 8) * .6 + noise(u, v, 9, 128, 9) * .4; return [n, n]; },
  galv: (u, v) => {
    let d = 9, id = 0; const n = 7, x = u * n, y = v * n;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const cx = Math.floor(x) + i, cy = Math.floor(y) + j, mx = (cx + n) % n, my = (cy + n) % n, e = Math.hypot(cx + rand(mx, my, 1) - x, cy + rand(mx, my, 2) - y); if (e < d) { d = e; id = rand(mx, my, 3); } }
    return [id * .6 + noise(u, v, 60, 60, 4) * .4, id * .75 + noise(u, v, 8, 8, 5) * .25];
  },
  lam: (u, v) => { const t = (u * 16) % 1, g = t < .22 ? 0 : 1; return [g, g * .8 + noise(u, v, 64, 6, 6) * .2]; },
  winding: (u, v) => { const n = noise(u, v, 20, 20, 3); return [n, noise(u, v, 8, 8, 2)]; },
  fabric: (u, v) => { const a = Math.sin(u * Math.PI * 16), b = Math.sin(v * Math.PI * 16), over = (Math.floor(u * 16) + Math.floor(v * 16)) % 2; const h = over ? Math.abs(a) : Math.abs(b); return [h, h * .6 + noise(u, v, 30, 30, 1) * .4]; },
  checker: (u, v) => {
    let h = 0;
    for (const [cx, cy, s] of [[.25, .25, 1], [.75, .75, 1], [.75, .25, -1], [.25, .75, -1]]) { const x = u - cx, y = v - cy, p = (x + s * y) * .707, q = (x - s * y) * .707; h = Math.max(h, 1 - ((p / .17) ** 2 + (q / .045) ** 2)); }
    return [THREE.MathUtils.smoothstep(h, 0, .45), .4 + .4 * Math.min(1, Math.max(0, h * 2)) + noise(u, v, 20, 20, 2) * .2];
  },
  skin: (u, v) => [noise(u, v, 60, 60, 1), noise(u, v, 5, 5, 2)], cloth: (u, v) => { const a = Math.sin((u + v) * Math.PI * 24); return [a * .5 + .5, a * .2 + .4 + noise(u, v, 30, 30, 1) * .2]; },
  plain: (u, v) => [noise(u, v, 50, 50, 1), noise(u, v, 6, 6, 2)],
  grime: (u, v) => { const n = noise(u, v, 3, 3, 11) * .5 + noise(u, v, 7, 7, 12) * .3 + noise(u, v, 17, 17, 13) * .2; return [n, n]; }
};
const maps = new Map<string, THREE.DataTexture>();
/** Slope of the surface in red and green, colour variation in blue. */
function detailMap(kind: string) {
  let t = maps.get(kind); if (t) return t;
  const f = HEIGHT[kind], h = new Float32Array(SIZE * SIZE), data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const [a, b] = f((x + .5) / SIZE, (y + .5) / SIZE); h[y * SIZE + x] = a; data[(y * SIZE + x) * 4 + 2] = Math.round(255 * Math.min(1, Math.max(0, b))); }
  const at = (x: number, y: number) => h[((y + SIZE) % SIZE) * SIZE + (x + SIZE) % SIZE];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const i = (y * SIZE + x) * 4; data[i] = 128 + 127 * Math.max(-1, Math.min(1, at(x + 1, y) - at(x - 1, y))); data[i + 1] = 128 + 127 * Math.max(-1, Math.min(1, at(x, y + 1) - at(x, y - 1))); data[i + 3] = 255; }
  t = new THREE.DataTexture(data, SIZE, SIZE); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  maps.set(kind, t); return t;
}
export function addDetail(m: THREE.MeshStandardMaterial, kind: Kind) {
  const d = DETAIL[kind]!;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uDetail: { value: detailMap(kind) }, uGrime: { value: detailMap('grime') }, uTile: { value: 1 / d.tile }, uBump: { value: d.bump }, uTone: { value: d.tone } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vOP; varying vec3 vON; uniform mat3 normalMatrix; uniform sampler2D uDetail, uGrime; uniform float uTile, uBump, uTone; vec3 dSlope; float dTone, dGrime;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 w = pow(abs(normalize(vON)), vec3(6.)); w /= w.x + w.y + w.z; vec3 p = vOP * uTile;
          vec3 a = texture2D(uDetail, p.zy).rgb, b = texture2D(uDetail, p.xz).rgb, c = texture2D(uDetail, p.xy).rgb;
          vec2 sa = a.rg * 2. - 1.004, sb = b.rg * 2. - 1.004, sc = c.rg * 2. - 1.004;
          dSlope = w.x * vec3(0., sa.y, sa.x) + w.y * vec3(sb.x, 0., sb.y) + w.z * vec3(sc.x, sc.y, 0.);
          dTone = dot(w, vec3(a.b, b.b, c.b)) - .5; vec3 g = vOP * .55;
          dGrime = dot(w, vec3(texture2D(uGrime, g.zy).b, texture2D(uGrime, g.xz).b, texture2D(uGrime, g.xy).b)) - .5;
          diffuseColor.rgb *= 1. + dTone * uTone * 1.6 + dGrime * .02; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + dTone * uTone + dGrime * .06, .05, 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - normalMatrix * dSlope * uBump * 2.5);');
  };
  m.customProgramCacheKey = () => 'triplanar';
}

// ---------- pictures: dials, screens, plates
function picture(kind: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'), wide = !/^(gauge|dial|meter|hv|level|rudder|radar|hart|synchro|compass|arrow)$/.test(kind); c.width = 512; c.height = kind.startsWith('wide:') ? 110 : wide ? 320 : 512;
  const g = c.getContext('2d')!, W = c.width, H = c.height, fill = (col: string, x = 0, y = 0, w = W, h = H) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const text = (t: string, x: number, y: number, px: number, col: string, align: CanvasTextAlign = 'center') => { g.fillStyle = col; g.font = `600 ${px}px "IBM Plex Sans", Arial, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const line = (col: string, w: number, ...p: number[]) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  const arc = (col: string, w: number, r: number, a = 0, b = Math.PI * 2, x = W / 2, y = H / 2) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  if (/^(text|dark|wide):/.test(kind)) {
    const dark = kind.startsWith('dark:'), rows = kind.slice(5).split('/'); fill(dark ? '#20262a' : '#f3f3ee'); line(dark ? '#889' : '#444', 6, 10, 10, W - 10, 10, W - 10, H - 10, 10, H - 10, 10, 7);
    rows.forEach((r, i) => { const gap = H < 200 ? 30 : 60; let px = Math.min(150, (H - gap) / rows.length * .8); g.font = `600 ${px}px Arial`; px *= Math.min(1, (W - 70) / g.measureText(r).width); text(r, W / 2, H / 2 + (i - (rows.length - 1) / 2) * ((H - 60) / rows.length), px, dark ? '#f1f1ea' : '#1c2226'); });
  } else if (kind === 'gauge') {
    fill('#f5f5f0'); arc('#222', 5, 225); const a0 = Math.PI * .75, sp = Math.PI * 1.5; arc('#2f8f4e', 16, 196, a0 + sp * .25, a0 + sp * .7); arc('#c2352b', 16, 196, a0 + sp * .85, a0 + sp);
    for (let i = 0; i <= 30; i++) { const a = a0 + sp * i / 30, l = i % 5 ? 18 : 36; line('#1b1b1b', i % 5 ? 4 : 8, 256 + 215 * Math.cos(a), 256 + 215 * Math.sin(a), 256 + (215 - l) * Math.cos(a), 256 + (215 - l) * Math.sin(a)); if (!(i % 5)) text(String(i / 5 * 2), 256 + 148 * Math.cos(a), 256 + 148 * Math.sin(a), 38, '#1b1b1b'); }
    text('bar', 256, 360, 40, '#333'); const n = a0 + sp * .55; line('#b02018', 11, 256 - 40 * Math.cos(n), 256 - 40 * Math.sin(n), 256 + 180 * Math.cos(n), 256 + 180 * Math.sin(n)); g.fillStyle = '#222'; g.beginPath(); g.arc(256, 256, 22, 0, 7); g.fill();
  } else if (kind === 'meter') {
    fill('#f7f7f2'); line('#222', 10, 5, 5, 507, 5, 507, 507, 5, 507, 5, 0); const ox = 440, oy = 440, a0 = Math.PI, sp = Math.PI / 2;
    for (let i = 0; i <= 20; i++) { const a = a0 + sp * i / 20, l = i % 5 ? 20 : 42; line('#1b1b1b', i % 5 ? 4 : 8, ox + 370 * Math.cos(a), oy + 370 * Math.sin(a), ox + (370 - l) * Math.cos(a), oy + (370 - l) * Math.sin(a)); }
    const n = a0 + sp * .62; line('#111', 8, ox, oy, ox + 340 * Math.cos(n), oy + 340 * Math.sin(n)); fill('#222', 380, 380, 122, 122); text('kA', 250, 400, 70, '#222');
  } else if (kind === 'level') { fill('#c9a24a'); fill('#efe9da', 0, 0, W, 200); line('#b02018', 12, 60, 256, 452, 256); arc('#333', 26, 243); }
  else if (kind === 'rudder') { fill('#f5f5f0'); arc('#222', 6, 235); arc('#c2352b', 18, 205, Math.PI / 2, Math.PI / 2 + 1.22); arc('#2f8f4e', 18, 205, Math.PI / 2 - 1.22, Math.PI / 2); text('RUDDER', 256, 130, 52, '#222'); line('#111', 12, 256, 215, 256, 420); for (let i = -7; i <= 7; i++) { const a = Math.PI / 2 + i * 10 * Math.PI / 180; line('#222', 7, 256 + 225 * Math.cos(a), 256 + 225 * Math.sin(a), 256 + 185 * Math.cos(a), 256 + 185 * Math.sin(a)); } }
  else if (kind === 'arrow') { fill('#eef1f0'); g.fillStyle = '#2f6f8f'; g.beginPath(); for (const [x, y] of [[256, 30], [430, 250], [320, 250], [320, 480], [192, 480], [192, 250], [82, 250]]) g.lineTo(x, y); g.fill(); }
  else if (kind === 'hv') { fill('#f4c51f'); g.fillStyle = '#111'; g.beginPath(); g.moveTo(256, 40); g.lineTo(490, 455); g.lineTo(22, 455); g.fill(); g.fillStyle = '#f4c51f'; g.beginPath(); g.moveTo(256, 100); g.lineTo(438, 425); g.lineTo(74, 425); g.fill(); g.fillStyle = '#111'; g.beginPath(); for (const [x, y] of [[285, 160], [205, 300], [250, 300], [225, 408], [310, 262], [262, 262]]) g.lineTo(x, y); g.fill(); }
  else if (kind === 'plate') { fill('#c4c8c9'); line('#33393c', 6, 14, 14, 498, 14, 498, 306, 14, 306, 14, 11); fill('#2a3338', 26, 26, 460, 52); for (let i = 0; i < 6; i++) { line('#59636a', 3, 26, 108 + i * 36, 486, 108 + i * 36); fill('#3a444a', 34, 90 + i * 36, 90 + (i * 37) % 60, 9); fill('#3a444a', 270, 90 + i * 36, 70 + (i * 53) % 90, 9); } line('#59636a', 3, 256, 78, 256, 294); }
  else if (kind === 'hmi' || kind === 'mimic') {
    fill('#101c24'); fill('#1d3341', 0, 0, W, 38); text(kind === 'mimic' ? 'POWER' : 'OVERVIEW', 20, 20, 22, '#d8e7ef', 'left');
    if (kind === 'mimic') { line('#e0453a', 8, 40, 100, 472, 100); for (let i = 0; i < 5; i++) { const x = 80 + i * 88; line('#e0453a', 5, x, 100, x, 220); fill(i % 2 ? '#101c24' : '#3cc472', x - 13, 145, 26, 26); g.strokeStyle = '#d8e7ef'; g.lineWidth = 3; g.strokeRect(x - 13, 145, 26, 26); arc('#8fd0f0', 4, 24, 0, 7, x, 244); } }
    else { for (let i = 0; i < 3; i++) { arc('#28495c', 16, 46, Math.PI * .8, Math.PI * 2.2, 90 + i * 166, 118); arc(['#43c97b', '#4fb4e8', '#f0b53c'][i], 16, 46, Math.PI * .8, Math.PI * (1.3 + i * .2), 90 + i * 166, 118); fill('#dbe9f0', 72 + i * 166, 112, 36, 14); } const p: number[] = []; for (let i = 0; i < 24; i++) p.push(24 + i * 20, 240 + 26 * Math.sin(i * .7) + 12 * Math.sin(i * 1.9)); line('#4fb4e8', 4, ...p); line('#28495c', 2, 24, 284, 488, 284); }
  } else if (kind === 'radar') { fill('#04120d'); for (let i = 1; i < 5; i++) arc('#1f7a4d', 3, i * 56); line('#1f7a4d', 2, 256, 20, 256, 492); line('#1f7a4d', 2, 20, 256, 492, 256); g.fillStyle = 'rgba(70,230,140,.25)'; g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 226, -1.2, -.6); g.fill(); g.fillStyle = '#f3d34a'; for (const [x, y, r] of [[330, 180, 8], [180, 320, 10], [370, 330, 6], [140, 170, 7]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = '#c9a23a'; g.beginPath(); for (const [x, y] of [[20, 60], [130, 40], [100, 110], [150, 140], [60, 190], [20, 170]]) g.lineTo(x, y); g.fill(); }
  else if (kind === 'dial') { // a gauge without its pointer, which is a part of its own
    fill('#f5f5f0'); const a0 = Math.PI * .75, sp = Math.PI * 1.5; arc('#2f8f4e', 16, 196, a0 + sp * .3, a0 + sp * .6);
    for (let i = 0; i <= 50; i++) { const a = a0 + sp * i / 50, l = i % 5 ? 18 : 36; line('#1b1b1b', i % 5 ? 3 : 7, 256 + 232 * Math.cos(a), 256 + 232 * Math.sin(a), 256 + (232 - l) * Math.cos(a), 256 + (232 - l) * Math.sin(a)); if (!(i % 10)) text(String(i / 5), 256 + 148 * Math.cos(a), 256 + 148 * Math.sin(a), 50, '#222'); }
    text('bar', 256, 370, 44, '#333');
  } else if (kind.startsWith('reading:')) { const [, value, unit] = /^reading:([^/]+)\/(.*)$/.exec(kind)!; fill('#16242b'); text(value, 256, 135, 190, '#d9f2e4'); text(unit, 256, 265, 66, '#9fc4b3'); }
  else if (kind === 'exit') { // running figure, door and arrow of an escape route sign
    fill('#12804a'); fill('#f4f7f4', 330, 40, 130, 240); fill('#12804a', 350, 60, 90, 220); line('#f4f7f4', 26, 40, 160, 190, 160); g.fillStyle = '#f4f7f4'; g.beginPath(); g.moveTo(150, 95); g.lineTo(235, 160); g.lineTo(150, 225); g.fill();
    g.beginPath(); g.arc(318, 82, 20, 0, 7); g.fill(); g.lineCap = 'round'; line('#f4f7f4', 26, 308, 120, 290, 185); line('#f4f7f4', 15, 306, 122, 350, 150, 378, 138); line('#f4f7f4', 15, 304, 122, 268, 128, 256, 160); line('#f4f7f4', 18, 292, 188, 330, 225, 322, 272); line('#f4f7f4', 18, 288, 188, 270, 230, 230, 240);
  }
  else if (kind === 'synchro') { fill('#f5f5f0'); arc('#222', 6, 238); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, l = i % 6 ? 20 : 40; line('#222', i % 6 ? 4 : 9, 256 + 225 * Math.cos(a), 256 + 225 * Math.sin(a), 256 + (225 - l) * Math.cos(a), 256 + (225 - l) * Math.sin(a)); } arc('#2f8f4e', 20, 206, -Math.PI / 2 - .16, -Math.PI / 2 + .16); text('SLOW', 130, 300, 46, '#222'); text('FAST', 384, 300, 46, '#222'); }
  else if (kind === 'compass') { fill('#f5f5f0'); arc('#222', 5, 246); for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36 - Math.PI / 2, l = i % 2 ? 16 : i % 6 ? 26 : 38; line('#222', i % 6 ? 3 : 7, 256 + 242 * Math.cos(a), 256 + 242 * Math.sin(a), 256 + (242 - l) * Math.cos(a), 256 + (242 - l) * Math.sin(a)); } ['N', 'E', 'S', 'W'].forEach((t, i) => { const a = i * Math.PI / 2 - Math.PI / 2; text(t, 256 + 160 * Math.cos(a), 256 + 160 * Math.sin(a), 74, i ? '#222' : '#c2352b'); }); g.fillStyle = '#c2352b'; g.beginPath(); g.moveTo(256, 134); g.lineTo(284, 256); g.lineTo(228, 256); g.fill(); g.fillStyle = '#33424a'; g.beginPath(); g.moveTo(256, 378); g.lineTo(284, 256); g.lineTo(228, 256); g.fill(); }
  else if (kind === 'form') { fill('#fbfbf8'); for (let i = 0; i < 6; i++) { line('#9aa5ab', 3, 30, 40 + i * 42, 482, 40 + i * 42); fill('#5a6870', 34, 18 + i * 42, 60 + (i * 47) % 90, 10); fill('#5a6870', 260, 18 + i * 42, 90 + (i * 31) % 80, 10); } line('#1d5d96', 5, 60, 290, 90, 268, 110, 296, 140, 262, 170, 290); line('#1d5d96', 5, 300, 292, 335, 264, 350, 296, 390, 270, 420, 288); }
  else if (kind === 'thermal') { fill('#1b1464'); const heat = (x: number, y: number, r: number, stops: string[]) => { const q = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach((s, i) => q.addColorStop(i / (stops.length - 1), s)); g.fillStyle = q; g.fillRect(0, 0, W, H); }; heat(256, 160, 330, ['#5b1f8a', '#3b1a78', 'rgba(27,20,100,0)']); for (const x of [120, 236, 352]) { fill('#7d2b8c', x, 0, 40, H); fill('#a33c82', x + 10, 0, 20, H); } heat(372, 170, 120, ['#fffbe0', '#ffd23a', '#f0701f', 'rgba(190,50,90,.7)', 'rgba(125,43,140,0)']); line('#fff', 3, 372, 140, 372, 200); line('#fff', 3, 342, 170, 402, 170); text('96 °C', 440, 110, 44, '#fff'); text('41 °C', 70, 60, 36, '#fff'); }
  else if (kind === 'hart') { fill('#eef3f5'); fill('#1d5d96', 0, 0, W, 78); text('PT-101', 24, 42, 44, '#fff', 'left'); [['Pressure', '4.2 bar'], ['Loop', '10.7 mA'], ['Lowest', '0 bar'], ['Highest', '10 bar']].forEach(([a, b], i) => { text(a, 28, 142 + i * 92, 44, '#4b5a63', 'left'); text(b, 484, 142 + i * 92, 48, '#16242b', 'right'); line('#c9d3d8', 2, 24, 188 + i * 92, 488, 188 + i * 92); }); }
  else if (kind === 'tags') { fill('#f3f6f7'); fill('#1d5d96', 0, 0, W, 44); text('Engine room', 18, 24, 26, '#fff', 'left'); [['PT-101', '4.2 bar'], ['TT-201', '84 °C'], ['LT-301', '92 %'], ['FT-401', '9.8 m³/h'], ['PDT-111', '0.3 bar']].forEach(([a, b], i) => { text(a, 24, 76 + i * 50, 32, '#33424a', 'left'); text(b, 488, 76 + i * 50, 34, '#16242b', 'right'); line('#d3dbdf', 2, 18, 101 + i * 50, 494, 101 + i * 50); }); }
  else if (kind === 'ecdis') { fill('#a9d3e8'); g.fillStyle = '#e8d79a'; g.beginPath(); for (const [x, y] of [[0, 0], [190, 0], [150, 70], [210, 120], [120, 190], [60, 180], [0, 240]]) g.lineTo(x, y); g.fill(); g.fillStyle = '#7fb9d6'; g.fillRect(260, 0, 252, 320); line('#e0453a', 5, 230, 310, 290, 220, 350, 150, 480, 60); for (const [x, y] of [[290, 220], [350, 150]]) arc('#e0453a', 4, 11, 0, 7, x, y); g.fillStyle = '#111'; g.beginPath(); g.moveTo(262, 250); g.lineTo(276, 280); g.lineTo(248, 276); g.fill(); fill('#22333d', 430, 0, 82, 320); for (let i = 0; i < 8; i++) fill('#9fc2d2', 440, 16 + i * 36, 60, 12); }
  else if (kind === 'scope') { fill('#081418'); for (let i = 1; i < 8; i++) { line('#17323b', 2, i * 64, 0, i * 64, H); line('#17323b', 2, 0, i * 40, W, i * 40); } for (const [k, col] of ['#e9c23d', '#46c47c', '#4fa6e8'].entries()) { const p: number[] = []; for (let i = 0; i <= 64; i++) p.push(i * 8, 160 + 90 * Math.sin(i * .2 + k * 2.094)); line(col, 4, ...p); } }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const cache = new Map<string, THREE.Material>();
/** The finished material for one loaded from a GLB file. */
export function surface(source: THREE.MeshStandardMaterial): THREE.Material {
  const name = source.name, key = `${name} ${source.color?.getHexString()}`, hit = cache.get(key); if (hit) return hit;
  let m: THREE.MeshStandardMaterial;
  if (name.startsWith('decal|')) {
    const kind = name.slice(6), lit = /^(hmi|mimic|radar|ecdis|scope|reading:.+|hart|tags)$/.test(kind), map = picture(kind);
    m = new THREE.MeshStandardMaterial(lit ? { color: 0x000000, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .9, roughness: .15 } : { map, roughness: .5 });
    m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1;
  } else {
    const kind = source.userData.kind as Kind;
    m = new THREE.MeshStandardMaterial({ color: source.color, metalness: source.metalness * .74, roughness: source.roughness });
    if (kind === 'glass') Object.assign(m, { transparent: true, opacity: .28, roughness: .04, depthWrite: false, side: THREE.DoubleSide });
    else if (kind === 'lamp') { m.emissive = source.color.clone(); m.emissiveIntensity = .55; }
    else addDetail(m, kind);
  }
  m.name = name; cache.set(key, m); return m;
}

/** What the other parts look like while one is picked: clear in the middle, a soft outline at the edges. */
const outline = (alpha: string) => ({ transparent: true, depthWrite: false,
  vertexShader: 'varying vec3 n, v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform vec3 color; varying vec3 n, v; void main(){ float e = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(color, ${alpha}); }` });
export const ghost = new THREE.ShaderMaterial({ ...outline('.035 + .2 * e * e * e'), uniforms: { color: { value: new THREE.Color(0x4c6b7e) } } });
const veils = new Map<string, THREE.ShaderMaterial>();
/** The casing while one looks inside: a thin film of its own colour, denser at the edges. */
export function veil(of: THREE.Material) {
  const key = `${of.name} ${(of as THREE.MeshStandardMaterial).color?.getHexString()}`; let m = veils.get(key); if (m) return m; const c = ((of as THREE.MeshStandardMaterial).color ?? new THREE.Color(0x9fb0ba)).clone().lerp(new THREE.Color(0x4f6a7a), .45);
  m = new THREE.ShaderMaterial({ ...outline(of.name.startsWith('decal') ? '.0' : '.05 + .32 * e * e'), uniforms: { color: { value: c } } }); veils.set(key, m); return m;
}
