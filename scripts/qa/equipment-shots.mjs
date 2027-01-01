// Pictures of the equipment models for checking: node scripts/qa/equipment-shots.mjs <outDir> <url> [names...]
// Makes <name>-a.jpg (assembled), -e.jpg (exploded) and -f.jpg (one part in focus), and reports page errors.
import { chromium } from '@playwright/test';
const [out, url, ...names] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
page.on('pageerror', (e) => console.log('ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error' || /THREE|WebGL/.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); });
await page.goto(url); await page.waitForFunction(() => document.querySelector('canvas').dataset.ready, null, { timeout: 30000 });
const all = names.length ? names : await page.$$eval('nav button', (b) => b.map((x) => x.dataset.id));
for (const n of all) {
  await page.evaluate((n) => window.review.open(n), n); const shot = (s) => page.locator('main').screenshot({ path: `${out}/${n}-${s}.jpg`, type: 'jpeg', quality: 88 });
  await page.waitForTimeout(250); await shot('a');
  await page.evaluate(() => { window.review.step(1); }); await page.waitForTimeout(250); await shot('e');
  const count = await page.evaluate(() => { window.review.step(0); window.review.focus(Math.floor(window.review.parts().length * .45)); return window.review.parts().length; }); await page.waitForTimeout(1000); await shot('f');
  console.log(n, count);
}
await browser.close();
