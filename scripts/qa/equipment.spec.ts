import { test, expect, type Page } from '@playwright/test';

test.use({ viewport: { width: 1000, height: 560 } });
async function start(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/equipment.html'); await page.waitForFunction(() => document.querySelector('canvas')?.dataset.ready, null, { timeout: 40_000 });
  return errors;
}

for (const half of [0, 1]) test(`every equipment model opens, comes apart and focuses on one part (${half + 1} of 2)`, async ({ page }) => {
  const errors = await start(page);
  const ids = await page.$$eval('nav button', (b) => b.map((x) => (x as HTMLElement).dataset.id!)); expect(ids.length).toBe(140);
  for (const id of ids.filter((_, i) => i % 2 === half)) {
    const r = await page.evaluate(async (id) => {
      const v = (window as any).review; await v.open(id); const parts = v.parts(), at = () => parts.flatMap((p: any) => p.pieces.map((q: any) => q.object.position.clone()));
      const a = at(); v.step(1); const b = at(); v.step(0); const c = at(); v.focus(2);
      const solid = parts.filter((p: any) => p.pieces.every((q: any) => q.meshes.every((m: any) => m.material === m.userData.surface))).length;
      const out = { ready: document.querySelector('canvas')!.dataset.ready, parts: parts.length, named: parts.every((p: any) => p.label && p.info), moved: b.filter((p: any, i: number) => p.distanceTo(a[i]) > .01).length / a.length, back: c.every((p: any, i: number) => p.distanceTo(a[i]) < 1e-4), solid };
      v.focus(-1); return out;
    }, id);
    expect(r, id).toMatchObject({ ready: id, named: true, back: true, solid: 1 }); expect(r.parts, id).toBeGreaterThanOrEqual(7); // a small detector has few parts
    expect(r.moved, id).toBeGreaterThan(.6);
  }
  expect(errors).toEqual([]);
});

test('numbers, sizes and search work on the equipment page', async ({ page }) => {
  const errors = await start(page);
  await page.evaluate(() => (window as any).review.open('fire_pump')); await expect(page.locator('#notes .size path').first()).toBeVisible(); await expect(page.locator('#notes .part').first()).toBeHidden();
  await page.evaluate(() => (window as any).review.step(1)); await expect(page.locator('#notes .part')).toHaveCount(26); await expect(page.locator('#notes .size path').first()).toBeHidden();
  await page.locator('#notes .part').nth(4).locator('text').click(); await expect(page.locator('#partNumber')).toHaveText('5'); await expect(page.locator('#parts button').nth(4)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape'); await page.locator('#labels').uncheck(); await expect(page.locator('#notes .part').first()).toBeHidden();
  await page.locator('#search').fill('steam'); await expect(page.locator('nav button:visible')).toHaveCount(1); await page.keyboard.press('Enter'); await page.waitForFunction(() => document.querySelector('canvas')!.dataset.ready === 'boiler');
  await page.locator('#search').fill('zzz'); await expect(page.locator('#none')).toBeVisible();
  const missing = await page.$$eval('nav img', (l) => Promise.all(l.map(async (i) => (await fetch((i as HTMLImageElement).src)).headers.get('content-type')?.startsWith('image') ? '' : (i as HTMLImageElement).src)).then((r) => r.filter(Boolean))); expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test('buttons, list, slider and keyboard work on the equipment page', async ({ page }) => {
  const errors = await start(page);
  await page.getByRole('button', { name: 'Fire pump' }).click(); await page.waitForFunction(() => document.querySelector('canvas')!.dataset.ready === 'fire_pump');
  await page.getByRole('button', { name: 'Exploded' }).click(); await expect(page.locator('#amount')).toHaveValue('100');
  await page.locator('#parts button').first().click(); await expect(page.locator('#focus')).toBeVisible(); const first = await page.locator('#partName').textContent();
  await page.getByRole('button', { name: 'Next part' }).click(); await expect(page.locator('#partName')).not.toHaveText(first!);
  await page.keyboard.press('Escape'); await expect(page.locator('#focus')).toBeHidden();
  await page.getByRole('button', { name: 'Assembled' }).click(); await expect(page.locator('#amount')).toHaveValue('0');
  expect(errors).toEqual([]);
});
