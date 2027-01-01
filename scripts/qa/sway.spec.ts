import { expect, test } from '@playwright/test';

const ready = async (page: import('@playwright/test').Page) => { await page.goto('/'); await page.waitForFunction(() => (window as any).app?.vessel?.sway); };

test('the ship rolls, pitches and heaves with the swell at sea, and lies still in port', async ({ page }) => {
  await ready(page);
  const r = await page.evaluate(async () => {
    const v = (window as any).app.vessel, { Sway } = await import('/src/vessel/sway.ts' as string), sway = new Sway(), { water } = v, most = [0, 0, 0];
    // A flat sea that leans to one side: the ship comes to rest along it
    for (let i = 0; i < 4000; i++) sway.tick(0.05, (x: number, z: number) => 1 + 0.01 * (x - 200) + 0.02 * z, 1);
    const lean = [sway.heave, sway.pitch, sway.roll];
    for (let i = 0; i < 3000; i++) { water.tick(0.1, 9); sway.tick(0.1, (x: number, z: number) => water.heightAt(x, z, false), 1); if (i > 300) [sway.roll, sway.pitch, sway.heave].forEach((a, k) => { most[k] = Math.max(most[k], Math.abs(a) * (k < 2 ? 180 / Math.PI : 1)); }); }
    sway.tick(0.1, () => 5, 0); return { lean, most, port: [sway.heave, sway.pitch, sway.roll] };
  });
  expect(r.lean[0]).toBeGreaterThan(0.9); expect(r.lean[0]).toBeLessThan(1.1); expect(r.lean[1]).toBeCloseTo(0.01, 3); expect(r.lean[2]).toBeCloseTo(0.02, 3); expect(r.port).toEqual([0, 0, 0]);
  const [roll, pitch, heave] = r.most; expect(roll).toBeGreaterThan(0.8); expect(roll).toBeLessThan(5); expect(pitch).toBeGreaterThan(0.3); expect(pitch).toBeLessThan(2); expect(heave).toBeGreaterThan(0.4); expect(heave).toBeLessThan(4);
  // In the scene itself: the sea moves under the ship, whose own parts stay where they are
  const now = () => page.evaluate(() => { const v = (window as any).app.vessel; return { roll: v.sway.roll as number, sea: v.water.group.matrixWorld.elements.join(), ship: v.hull.matrixWorld.elements.join() }; });
  const a = await now(); await expect.poll(async () => { const b = await now(); return b.ship === a.ship && b.sea !== a.sea && b.roll !== a.roll; }).toBe(true);
  await page.getByRole('button', { name: 'In port' }).click();
  await expect.poll(async () => (await now()).roll).toBe(0);
});

test.describe('with less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('the ship stays level', async ({ page }) => { await ready(page); await page.waitForTimeout(1500); expect(await page.evaluate(() => { const s = (window as any).app.vessel.sway; return [s.roll, s.pitch, s.heave]; })).toEqual([0, 0, 0]); });
});
