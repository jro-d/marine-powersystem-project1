import { expect, test } from '@playwright/test';

test('on the walk the wheelhouse has its window frames, and its screens, doors and lights still work', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/'); await page.waitForFunction(() => (window as any).app?.vessel?.hull?.userData?.hullRoot);
  await page.evaluate(() => { void (window as any).app.startWalk(); }); await page.waitForFunction(() => (window as any).app.vessel.walk?.has(9), null, { timeout: 90_000 });
  const place = (x: number, z: number, yaw: number) => page.evaluate(([x, z, yaw]) => (window as any).app.vessel.walk.walker.place(9, x, z, yaw, 0), [x, z, yaw]);
  await place(279.6, 3.1, 0); await page.waitForTimeout(800);
  const seen = await page.evaluate(() => {
    const { walk, bridgeView, renderer } = (window as any).app.vessel, deck = walk.decks.get(9); let most = 0, bad = 0;
    deck.group.traverse((o: any) => { const p = o.geometry?.attributes.position; if (!p) return; most = Math.max(most, p.count); if (!(p.array as Float32Array).every(Number.isFinite)) bad++; });
    return { most, bad, drawn: bridgeView.group.visible, calls: renderer.info.render.calls, free: [[279.6, 3.1], [286.1, 2], [278.2, -1], [274.6, -4.4], [284.15, 20.6], [284.1, 26.4], [284.1, -26.4], [279.6, -5.9]].map(([x, z]) => walk.walker.free(x, z)) };
  });
  // Frames, seals and screws make this many corners; plain walls and posts have a few thousand
  expect(seen.most).toBeGreaterThan(50_000); expect(seen.bad).toBe(0); expect(seen.drawn).toBe(true); expect(seen.free).toEqual(Array(8).fill(true)); // nothing new stands in the way
  // The steering screen is still drawn anew while the ship sails, and the compasses on both wings turn with her
  const cards = () => page.evaluate(() => { const v = (window as any).app.vessel.bridgeView; return ['b-repeater', 'repeater-2'].map((id) => v.nodes.get(id).get('card').rotation.y as number); });
  const before = await cards(); expect(before[0]).toBeCloseTo(before[1], 5); await page.evaluate(() => { (window as any).app.bridge.course += 20; });
  await expect.poll(async () => Math.abs((await cards())[1] - before[1]), { timeout: 30_000 }).toBeGreaterThan(0.02);
  expect(errors).toEqual([]);
});
