// Pictures for the in-app guide and docs/TUTORIAL.md: node scripts/qa/guide-pictures.mjs [address of the running dev server]
import { chromium } from '@playwright/test';
import { pretendMouse } from './pretend-mouse.mjs';

const url = process.argv[2] ?? 'http://localhost:5173/', dir = 'public/tutorial';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: process.env.CI ? [] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1360, height: 800 } });
const shot = (name, wait = 1500) => page.waitForTimeout(wait).then(() => page.screenshot({ path: `${dir}/${name}.jpg`, type: 'jpeg', quality: 82 }));

await page.goto(url); await page.waitForFunction(() => window.app?.vessel?.hull?.userData?.hullRoot); await shot('guide_start', 2500);
await page.click('#modeStart [data-mode="power"]'); await page.click('#groups [data-open-group="generation"]'); await page.waitForLoadState('networkidle'); await shot('guide_group', 2500);
await page.click('#groups [data-select="dg1"]'); await shot('guide_machine');
await page.click('#toggleRightPanel'); await page.click('#groups [data-open-group="generation"]'); await page.click('[data-view="schematic"]'); await shot('guide_diagram', 500);
await page.click('[data-view="vessel"]'); await page.click('#openScenes'); await page.click('[data-scene="blackout"]'); await page.waitForFunction(() => window.app.player.index === 4); await shot('guide_scene');
await page.click('#sceneEnd'); await page.click('#modeTabs [data-mode="automation"]'); await page.click('#toggleTanks'); await shot('guide_tanks', 2500);
await page.click('#toggleInstruments'); await page.waitForFunction(() => window.app.vessel.instruments?.group.visible); await page.evaluate(() => window.app.vessel.instruments.ready); await page.click('#instrumentCard [data-device="PT-101"]'); await shot('guide_instruments', 2500);
await page.click('#instrumentCard .tank-card-head [data-device="ECR-1"]'); await shot('guide_control', 2500);
await page.click('#toggleInstruments'); await page.click('#modeTabs [data-mode="power"]'); await page.click('#toggleHv'); await page.waitForFunction(() => window.app.vessel.hv?.group.visible); await page.evaluate(() => window.app.vessel.hv.ready); await page.click('#hvCard [data-exhibit="x-panel"]'); await shot('guide_hv', 2500);
await page.click('#toggleBridge'); await page.waitForFunction(() => window.app.vessel.roof === 1); await page.click('#bridgeCard [data-bridge="b-radar"]'); await shot('guide_bridge', 2500);
await page.click('#toggleRightPanel'); await page.click('#toggleBridge'); await page.click('#toggleRooms'); await page.click('#roomsCard [data-level="2"]'); await page.waitForFunction(() => window.app.vessel.liftAt === 1); await shot('guide_rooms', 3000); await page.click('#toggleRooms');
await page.click('#shipStateSlot [data-berth="port"]'); await page.waitForFunction(() => window.app.vessel.harbour); await page.evaluate(() => window.app.vessel.harbour.ready); await page.click('#toggleXray'); await shot('guide_port', 3500);

// On board, with the wiring of an emergency lamp. The mouse is only pretended to be captured.
await page.context().addInitScript(pretendMouse); await page.goto(url); await page.waitForFunction(() => window.app?.vessel?.hull?.userData?.hullRoot); await page.click('#startWalk'); await page.waitForFunction(() => window.app.vessel.walk?.has(4), null, { timeout: 60_000 });
await page.evaluate(() => { const w = window.app.vessel.walk.walker; w.place(4, 277.45, -15, -Math.PI / 2, 0); w.pitch = Math.atan2(47.55 - w.y - 1.64, 4.6); }); await page.waitForTimeout(800); await page.keyboard.press('KeyE'); await page.waitForSelector('.trace-card header'); await shot('guide_connections', 3000);
await browser.close();
