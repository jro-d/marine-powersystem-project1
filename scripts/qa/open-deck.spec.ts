import { expect, test } from '@playwright/test';

test('on the walk the open deck is drawn in detail, and the plain ship comes back afterwards', async ({ page }) => {
  await page.goto('/'); await page.waitForFunction(() => (window as any).app?.vessel?.hull?.userData?.hullRoot);
  const shown = () => page.evaluate(() => {
    const s = (window as any).app.vessel.hull.userData.twinIsland ?? (() => { let t: any; (window as any).app.vessel.hull.traverse((o: any) => { t ??= o.userData.twinIsland; }); return t; })(), of = (l: string) => s.group.children.filter((o: any) => o.userData.layer === l);
    return { near: of('near').filter((o: any) => o.visible && o.layers.mask).length, plain: of('plain').filter((o: any) => o.visible && o.layers.mask && !(o.userData.off > 24)).length, rails: s.fine.rails.length, parts: [...new Set(s.fine.parts.map((p: any) => p.name))].sort(),
      bad: of('near').filter((o: any) => { const a = (o.instanceMatrix ?? o.geometry.attributes.position).array as Float32Array; return !a.every(Number.isFinite); }).length };
  });
  const before = await shown(); expect(before.near).toBe(0); expect(before.plain).toBeGreaterThan(0); expect(before.rails).toBeGreaterThan(100);
  expect(before.parts).toEqual(['acunit', 'bunker', 'cleat', 'deckbox', 'ladderwinch', 'reeferfed', 'reeferoff', 'reeferon', 'reeferstowed', 'rib', 'ring', 'screenpost', 'shoe', 'stay', 'wingdesk']);
  await page.evaluate(() => { void (window as any).app.startWalk(); });
  await expect.poll(async () => (await shown()).near, { timeout: 60_000 }).toBeGreaterThan(20); const walking = await shown(); expect(walking.plain).toBe(0); expect(walking.bad).toBe(0);
  await page.evaluate(() => (window as any).app.endWalk?.()); if ((await shown()).near) await page.keyboard.press('Escape');
  await expect.poll(async () => { const s = await shown(); return [s.near, s.plain === before.plain]; }, { timeout: 20_000 }).toEqual([0, true]);
});
