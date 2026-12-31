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
  const ids = await page.$$eval('nav button[data-id]', (b) => b.map((x) => (x as HTMLElement).dataset.id!)); expect(ids.length).toBe(143);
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

const ready = (page: Page, id: string) => page.waitForFunction((id) => document.querySelector('canvas')!.dataset.ready === id, id);
/** The names on the model that cover each other or hang over the edge of the window. */
const clashes = (page: Page) => page.$$eval('#tags button', (l) => { const r = l.map((b) => ({ name: b.textContent, r: b.getBoundingClientRect() })).filter((b) => b.r.width); return [r.length < 4 ? 'too few names' : '', ...r.flatMap((a, i) => [a.r.left < 0 || a.r.right > innerWidth ? `${a.name} outside` : '', ...r.slice(i + 1).map((b) => a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom ? `${a.name} on ${b.name}` : '')])].filter(Boolean); });

test('names, sizes and search work on the equipment page', async ({ page }) => {
  const errors = await start(page), names = page.locator('#tags button:visible');
  await page.evaluate(() => (window as any).review.open('fire_pump')); await expect(page.locator('#notes .size path').first()).toBeVisible(); await expect(names.first()).toBeVisible(); expect(await names.count()).toBeLessThanOrEqual(10);
  for (const id of ['transformer', 'diesel_generator', 'cooling_pump', 'hv_switchboard', 'pressure_transmitter']) for (const v of [0, .5, 1]) { await page.evaluate(async ([id, v]) => { const r = (window as any).review; if (document.querySelector('canvas')!.dataset.ready !== id) await r.open(id); r.step(v); }, [id, v] as const); await page.waitForTimeout(250); expect(await clashes(page), `${id} ${v}`).toEqual([]); }
  await expect(page.locator('#notes .size path').first()).toBeHidden();
  const label = await names.first().textContent(); await names.first().click(); await expect(page.locator('#partName')).toContainText(label!); await expect(page.locator('#parts button[aria-pressed="true"]')).toContainText(label!); await expect(names).toHaveCount(1);
  await page.keyboard.press('Escape'); await page.locator('#labels').click(); await expect(names).toHaveCount(0); await page.locator('#labels').click(); await expect(names.first()).toBeVisible();
  await expect(page.locator('#search')).toBeHidden(); await page.getByRole('button', { name: 'All machines' }).click(); await expect(page.locator('#search')).toBeFocused();
  await page.locator('#search').fill('zzz'); await expect(page.locator('#none')).toBeVisible(); await page.locator('#search').fill('steam'); await expect(page.locator('nav button[data-id]:visible')).toHaveCount(1); await page.keyboard.press('Enter'); await ready(page, 'boiler'); await expect(page.locator('#parts')).toBeVisible();
  const missing = await page.$$eval('nav img', (l) => Promise.all(l.map(async (i) => (await fetch((i as HTMLImageElement).src)).headers.get('content-type')?.startsWith('image') ? '' : (i as HTMLImageElement).src)).then((r) => r.filter(Boolean))); expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test('buttons, list, slider and see inside work on the equipment page', async ({ page }) => {
  const errors = await start(page), spread = page.locator('#amount');
  await page.getByRole('button', { name: 'All machines' }).click(); await page.locator('nav').getByRole('button', { name: 'Sea water cooling pump' }).click(); await ready(page, 'cooling_pump');
  const clear = () => page.evaluate(() => { const p = (window as any).review.parts(); return { clear: p.filter((p: any) => p.pieces[0].meshes[0].material !== p.pieces[0].meshes[0].userData.surface).length, casing: p.filter((p: any) => p.casing).length, off: p.some((p: any) => p.pieces.some((q: any) => q.object.position.distanceTo(q.home) > 1e-4)) }; });
  await page.getByRole('button', { name: 'See inside' }).click(); const inside = await clear(); expect(inside.casing).toBeGreaterThan(3); expect(inside.clear).toBe(inside.casing); expect(inside.off).toBe(false); await page.getByRole('button', { name: 'See inside' }).click(); expect((await clear()).clear).toBe(0);
  await page.getByRole('button', { name: 'Expand' }).click(); await expect(spread).toHaveValue('100'); await expect(page.locator('#percent')).toHaveText('100%');
  await page.locator('#parts button').first().click(); await expect(page.locator('#focus')).toBeVisible(); const first = await page.locator('#partName').textContent();
  await page.getByRole('button', { name: 'Next part' }).click(); await expect(page.locator('#partName')).not.toHaveText(first!);
  await page.keyboard.press('Escape'); await expect(page.locator('#focus')).toBeHidden();
  await page.getByRole('button', { name: 'Assemble' }).click(); await expect(spread).toHaveValue('0'); await expect.poll(async () => (await clear()).off).toBe(false);
  expect(errors).toEqual([]);
});

test.describe('without motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('the whole equipment page works with the keyboard, and jumps instead of moving', async ({ page }) => {
    const errors = await start(page), at = () => page.evaluate(() => (window as any).review.parts().map((p: any) => p.pieces[0].object.position.toArray()));
    const seen = new Set<string>(); for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); seen.add(await page.evaluate(() => document.activeElement!.id || document.activeElement!.closest('[id]')!.id)); if (i === 1) expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).not.toBe('none'); }
    expect([...seen]).toEqual(expect.arrayContaining(['stage', 'browse', 'parts']));
    await page.locator('#amount').focus(); await page.keyboard.press('End'); await expect(page.locator('#percent')).toHaveText('100%'); const a = await at(); await page.waitForTimeout(300); expect(await at()).toEqual(a); expect(a.some((p: number[]) => Math.hypot(...p) > .05)).toBe(true); await page.keyboard.press('Home');
    await page.locator('#parts button').nth(3).focus(); await page.keyboard.press('Enter'); await expect(page.locator('#focus')).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.locator('#focus')).toBeHidden();
    await page.locator('#browse').focus(); await page.keyboard.press('Enter'); await expect(page.locator('#search')).toBeFocused(); await page.keyboard.press('Escape'); await expect(page.locator('#library')).toBeHidden(); await expect(page.locator('#browse')).toBeFocused();
    expect(errors).toEqual([]);
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  test('the equipment page fits a phone', async ({ page }) => {
    const errors = await start(page);
    for (const id of ['cooling_pump', 'hv_switchboard', 'pressure_transmitter']) for (const v of [0, 1]) { await page.evaluate(async ([id, v]) => { const r = (window as any).review; if (document.querySelector('canvas')!.dataset.ready !== id) await r.open(id); r.step(v); }, [id, v] as const); await page.waitForTimeout(250); expect(await clashes(page), `${id} ${v}`).toEqual([]); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.locator('#listParts').tap(); await page.locator('#parts button').nth(2).tap(); await expect(page.locator('#focus')).toBeVisible(); await expect(page.locator('#parts')).toBeHidden();
    await page.getByRole('button', { name: 'Show all parts' }).tap(); await page.locator('#browse').tap(); await page.locator('nav button[data-id="boiler"]').tap(); await ready(page, 'boiler'); await expect(page.locator('#library')).toBeHidden();
    expect(errors).toEqual([]);
  });
});
