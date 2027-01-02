// The soft shadows inside the ship: their files are there and fit, and it is darker beside and under things than in the middle of a room.
import { expect, test } from './no-mouse';

test('soft shadows lie where things stand, and not in the open', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.text().includes('soft shadows')) errors.push(m.text().slice(0, 400)); });
  await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel?.hull?.userData?.hullRoot), null, { timeout: 25_000 }); await page.locator('#startWalk').click();
  await page.waitForFunction(() => { const w = (window as any).app.vessel.walk; return w?.group.visible && [1, 2, 3, 4, 5, 6, 7, 8, 9, 11].every((n) => w.has(n)); }, null, { timeout: 60_000 });
  const seen = await page.evaluate(async () => {
    const { REGIONS, cellsOf, softShade, unpack } = await import(/* @vite-ignore */ '/src/vessel/soft-shade.ts' as string), walk = (window as any).app.vessel.walk, out: Record<string, any> = {};
    for (const [name, r] of Object.entries<any>(REGIONS)) { await softShade(r).ready; out[name] = softShade(r).uniforms.uSolidOn.value; }
    out.decks = [1, 5, 8, 9, 10, 11, 19, 20, 56, 72, 82].filter((n) => walk.decks.get(n).light.uniforms.uSolidOn?.value !== 1);
    // The plan itself: a full cube is where the floor is, an empty one at chest height in the corridor of each deck
    const r = REGIONS.house, [nx, ny] = cellsOf(r), bytes = new Uint8Array(await new Response((await fetch(`models/shade/${r.file}.bin`)).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), full = unpack(bytes, bytes.length * 4);
    const at = (x: number, y: number, z: number) => full[(Math.floor((z - r.box[4]) / r.cell) * ny + Math.floor((y - r.box[2]) / r.cell)) * nx + Math.floor((x - r.box[0]) / r.cell)];
    const w = walk.walker; out.air = []; out.floor = []; for (let n = 1; n <= 8; n++) { w.place(n, 277.45, 2.2); out.air.push(at(277.45, w.y + 1.2, 2.2)); out.floor.push(Math.max(at(277.45, w.y - 0.06, 2.2), at(277.45, w.y + 0.06, 2.2))); }
    return out;
  });
  for (const r of ['engine', 'house', 'steering', 'thrusters', 'hold', 'aux', 'ropes', 'stores']) expect(seen[r], r).toBe(1); expect(seen.decks).toEqual([]); expect(seen.air).toEqual(Array(8).fill(0)); for (const f of seen.floor) expect(f).toBeGreaterThan(0);
  // What is drawn: with the shadows the picture of the coolers is darker, but not by much
  const light = async (on: number) => { await page.evaluate(async (on) => { const { REGIONS, softShade } = await import(/* @vite-ignore */ '/src/vessel/soft-shade.ts' as string), w = (window as any).app.vessel.walk.walker; for (const r of Object.values<any>(REGIONS)) softShade(r).uniforms.uSolidOn.value = on; w.place(13, 106.6, 15.4, 0.42, 0.03); }, on); await page.waitForTimeout(900);
    const shot = (await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64'); return page.evaluate(async (d) => { const i = new Image(); i.src = `data:image/jpeg;base64,${d}`; await i.decode(); const c = document.createElement('canvas'); c.width = 160; c.height = 90; const g = c.getContext('2d')!; g.drawImage(i, 0, 0, 160, 90); const p = g.getImageData(0, 0, 160, 90).data; let sum = 0; for (let k = 0; k < p.length; k += 4) sum += p[k] + p[k + 1] + p[k + 2]; return sum / p.length * 4 / 765; }, shot); };
  const off = await light(0), on = await light(1); console.log(`soft shadows: brightness ${off.toFixed(3)} without, ${on.toFixed(3)} with`); expect(on).toBeLessThan(off * 0.98); expect(on).toBeGreaterThan(off * 0.7); expect(errors).toEqual([]);
});
