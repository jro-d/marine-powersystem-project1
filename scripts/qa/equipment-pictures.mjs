// Pictures for the equipment viewer's list: node scripts/qa/equipment-pictures.mjs <equipment.html url> [names...]
// Run it after `npm run build:equipment`. Writes public/models/equipment/pictures/<name>.webp.
import fs from 'node:fs';
import { chromium } from '@playwright/test';
const [url, ...names] = process.argv.slice(2), out = 'public/models/equipment/pictures'; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
page.on('pageerror', (e) => console.log('ERROR', e.message)); await page.goto(url); await page.waitForFunction(() => document.querySelector('canvas').dataset.ready, null, { timeout: 30000 });
for (const n of names.length ? names : JSON.parse(fs.readFileSync('public/models/equipment/index.json', 'utf8')).map((c) => c.id)) {
  const data = await page.evaluate(async (n) => { await window.review.open(n); return window.review.picture(132, 88); }, n); fs.writeFileSync(`${out}/${n}.webp`, Buffer.from(data.split(',')[1], 'base64'));
}
await browser.close();
