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

test('the wipers move, the doors to the wings have a window, and the lift shows its deck', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/'); await page.waitForFunction(() => (window as any).app?.vessel?.hull?.userData?.hullRoot);
  await page.evaluate(() => { void (window as any).app.startWalk(); }); await page.waitForFunction(() => { const w = (window as any).app.vessel.walk; return w?.has(9) && w.has(1); }, null, { timeout: 90_000 });
  await page.evaluate(() => (window as any).app.vessel.walk.walker.place(9, 285.4, 1, 0, 0));
  const seen = await page.evaluate(() => { const out = { blades: [] as number[], panes: 0 }; (window as any).app.vessel.walk.decks.get(9).group.traverse((o: any) => { if (o.isInstancedMesh && o.userData.moves) out.blades.push(o.instanceMatrix.array[14]); if (o.userData.moves && !o.isInstancedMesh) out.panes += o.children.filter((c: any) => c.material?.transparent).length; }); return out; });
  expect(seen.blades).toHaveLength(2); expect(seen.panes).toBe(2);
  // They rest between two wipes
  await expect.poll(() => page.evaluate((from) => { let far = 0; (window as any).app.vessel.walk.decks.get(9).group.traverse((o: any) => { if (o.isInstancedMesh && o.userData.moves) far = Math.max(far, Math.abs(o.instanceMatrix.array[14] - from[1])); }); return far; }, seen.blades), { timeout: 30_000, intervals: [100] }).toBeGreaterThan(0.1);
  const text = () => page.evaluate(() => { const w = (window as any).app.vessel.walk; let map: any; w.car.traverse((o: any) => { if (o.material?.map?.isCanvasTexture) map = o.material.map; }); return map.version as number; });
  await page.evaluate(() => (window as any).app.vessel.walk.walker.place(1, 275.95, 4.35, 0, 0)); await page.waitForTimeout(500); const first = await text();
  await page.evaluate(() => (window as any).app.vessel.walk.walker.lift.call(3, true)); await expect.poll(text, { timeout: 40_000 }).toBeGreaterThan(first + 1);
  expect(errors).toEqual([]);
});
