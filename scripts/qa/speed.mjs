// How long one picture of the walk takes, at the size of a real screen: node scripts/qa/speed.mjs [address] [--why]
// Milliseconds on the graphics card and in the program, without waiting for the screen. 60 pictures a second need less than 16.7 of each.
// --why: also what it costs without the sea, with a quarter of the pixels, and which things draw the most triangles.
import { chromium } from '@playwright/test';
import { pretendMouse } from './pretend-mouse.mjs';

const address = process.argv.slice(2).find((a) => a.startsWith('http')) ?? 'http://127.0.0.1:5173/', why = process.argv.includes('--why');
// name, level, x, z, yaw (0 = to the bow, 90 = to starboard), pitch
const SPOTS = [
  ['bridge wing, aft', 9, 284.5, 25, 180, -5], ['bridge wing, sea', 9, 284.5, 25, 20, -8], ['bridge', 9, 276, 0, 0, -5], ['deck by the house', 10, 292, 27, 180, 3], ['deck midships', 10, 190, 28.4, 0, 2],
  ['bow', 10, 388, 0, 180, 5], ['beside the casing', 10, 112.5, 24.5, 225, 12], ['cabin corridor', 4, 277.5, 2.2, 90, 0], ['engine room', 14, 100, 6, 180, 5], ['engine top', 11, 92, 12, 0, -10], ['cargo hold', 56, 259.6, -6, 90, 5]
];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  const page = await browser.newPage({ viewport: { width: 2560, height: 1380 } }); await page.addInitScript(pretendMouse); page.on('pageerror', (e) => console.log('ERROR', e.message));
  await page.goto(address); await page.waitForFunction(() => window.app?.vessel?.hull?.userData?.hullRoot, null, { timeout: 40_000 }); await page.evaluate(() => { void window.app.startWalk(); });
  await page.waitForFunction(() => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 19, 20, 56, 72, 82].every((n) => window.app.vessel.walk?.has(n)), null, { timeout: 90_000 });
  console.log(await page.evaluate(() => {
    const v = window.app.vessel, r = v.renderer, gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), draw = r.render.bind(r), frame = v.animate, tell = window.speed = { gpu: [], cpu: [], on: false, shadows: 0, ext: !!ext }; v.keepPace = () => {}; v.sharpness = undefined; r.setPixelRatio(1);
    const open = []; r.render = (s, c) => { if (!tell.on) return draw(s, c); if (r.shadowMap.needsUpdate) tell.shadows++; const q = ext && gl.createQuery(); if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q); const t = performance.now(); draw(s, c); tell.cpu.push(performance.now() - t); if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); open.push(q); }
      while (open.length && gl.getQueryParameter(open[0], gl.QUERY_RESULT_AVAILABLE)) { const d = open.shift(); tell.gpu.push(gl.getQueryParameter(d, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(d); } };
    window.measure = async (ms) => { tell.gpu = []; tell.cpu = []; tell.shadows = 0; tell.on = true; const t = performance.now(); await new Promise((d) => setTimeout(d, ms)); tell.on = false; const mid = (a) => a.length ? +a.sort((x, y) => x - y)[a.length >> 1].toFixed(1) : null, n = tell.cpu.length; return { gpu: mid(tell.gpu), draw: mid(tell.cpu), frame: +((performance.now() - t) / n).toFixed(1), shadows: tell.shadows, calls: r.info.render.calls, ktris: Math.round(r.info.render.triangles / 1000) }; };
    const e = gl.getExtension('WEBGL_debug_renderer_info'); return `${gl.getParameter(e.UNMASKED_RENDERER_WEBGL)}, picture ${r.domElement.width} x ${r.domElement.height}, timer ${!!ext}`;
  }));
  for (const [name, level, x, z, yaw, pitch] of SPOTS) {
    await page.evaluate(([level, x, z, yaw, pitch]) => window.app.vessel.walk.walker.place(level, x, z, yaw * Math.PI / 180, pitch * Math.PI / 180), [level, x, z, yaw, pitch]); await page.waitForTimeout(900);
    const m = await page.evaluate(() => window.measure(900)); console.log(`${name.padEnd(20)} card ${String(m.gpu).padStart(5)} ms | program ${String(m.draw).padStart(5)} ms | whole picture ${String(m.frame).padStart(5)} ms = ${String(Math.round(1000 / m.frame)).padStart(4)} a second | ${m.calls} pieces, ${m.ktris} thousand triangles, shadows drawn ${m.shadows}x`);
    if (!why) continue;
    console.log('   ', JSON.stringify(await page.evaluate(async () => {
      const v = window.app.vessel, r = v.renderer, out = {}, wait = (ms) => new Promise((d) => setTimeout(d, ms)), gpu = async () => { await wait(150); return (await window.measure(350)).gpu; };
      r.setPixelRatio(.5); out.quarterOfPixels = await gpu(); r.setPixelRatio(1);
      const off = async (name, list) => { const was = list.map((o) => o.layers.mask); list.forEach((o) => { o.layers.mask = 0; }); out[name] = await gpu(); list.forEach((o, i) => { o.layers.mask = was[i]; }); };
      const all = (root) => { const l = []; root.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine) l.push(o); }); return l; };
      await off('noSea', [...all(v.scene)].filter((o) => /Water|Wave|Sky|Spray/.test(o.name))); await off('noShip', all(v.hull)); await off('noRooms', all(v.walk.group));
      const P = v.camera.projectionMatrix.clone().multiply(v.camera.matrixWorldInverse), V = v.camera.position.constructor, seen = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; }, rows = []; let inside = 0, total = 0;
      for (const o of all(v.scene)) { if (!seen(o) || !o.isMesh) continue; const g = o.geometry, pos = g.attributes.position; if (!pos) continue; const tri = Math.min((g.index ?? pos).count, g.drawRange.count) / 3, n = o.isInstancedMesh ? o.count : 1; if (!n) continue; g.boundingSphere ?? g.computeBoundingSphere(); const M = o.matrixWorld.clone(); let hit = 0;
        for (let i = 0; i < n; i++) { if (o.isInstancedMesh) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); } const s = g.boundingSphere.clone().applyMatrix4(M), e = P.elements, { x, y, z } = s.center; let ok = true; for (const [k, d] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const a = e[3] + d * e[k], b = e[7] + d * e[4 + k], c = e[11] + d * e[8 + k], f = e[15] + d * e[12 + k]; if ((a * x + b * y + c * z + f) / Math.hypot(a, b, c) < -s.radius) ok = false; } if (ok) hit++; }
        if (o.frustumCulled && !hit) continue; total += tri * n; inside += tri * hit; rows.push([Math.round(tri * n / 1000), Math.round(tri * hit / 1000), (o.name || o.parent?.name || '') + ':' + (o.userData.layer ?? '') + (o.isInstancedMesh ? ` x${n}` : '')]); }
      out.ktris = [Math.round(total / 1000), Math.round(inside / 1000)]; out.most = rows.sort((a, b) => b[0] - a[0]).slice(0, 9).map((a) => a.join('/')); return out;
    })));
  }
} finally { await browser.close(); }
