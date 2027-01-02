import { expect, test } from './no-mouse';

/** The machines of the engine room are drawn with the parts from Blender, and those take the place of the plain shapes. */
test('the engine room is drawn with its detailed parts', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 400)); });
  await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel?.hull?.userData?.hullRoot), null, { timeout: 25_000 }); await page.locator('#startWalk').click();
  await page.waitForFunction(() => { const w = (window as any).app.vessel.walk; return w?.group.visible && w.has(11); }, null, { timeout: 60_000 });
  const seen = await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path), { walkPart, hasWalkParts } = await load('/src/vessel/walk-parts.ts'), { fittings } = await load('/src/vessel/engine-fit.ts'), { join } = await load('/src/vessel/lean.ts'), fit = fittings(), whole = join(fit.parts);
    const points = (name: string) => walkPart(name, 0xffffff, [0, 0, 0]).attributes.position.count as number, names = ['pump', 'vpump', 'valve', 'drawer', 'manway', 'glasscock', 'fan', 'hoist', 'hook', 'compressor', 'incinerator', 'piston', 'cover', 'exvalve', 'grille', 'ahudoor', 'plate'];
    const p = whole.attributes.position, broken = Array.from(p.array as Float32Array).filter((v) => !Number.isFinite(v)).length;
    // The first sea water pump: many points where its motor stands
    let motor = 0; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.hypot(x - 79.8, z + 22.6) < 0.7 && y > 4 && y < 9) motor++; }
    return { ready: hasWalkParts(), empty: names.filter((n) => points(n) < 24), broken, motor, things: fit.list.length };
  });
  expect(seen.ready).toBe(true); expect(seen.empty).toEqual([]); expect(seen.broken).toBe(0); expect(seen.motor).toBeGreaterThan(1500); expect(seen.things).toBeGreaterThan(50); expect(errors).toEqual([]);
});
