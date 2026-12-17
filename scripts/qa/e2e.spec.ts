import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const ARTIFACT_DIR = process.env.QA_SHOT_DIR || '';

async function snap(cdp: any, filename: string) {
  if (!ARTIFACT_DIR) return;
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_DIR, filename), Buffer.from(data, 'base64'));
}

test.describe('Marine Power System Simulator — E2E, Wire Ducts & Protection QA', () => {
  test('loads 3D Sietas 168a hull with 4 segregated wire-duct tiers, 12 MCTs, Hybrid BESS, and zero runtime errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');

    await page.goto('/');
    await page.waitForFunction(() => Boolean((window as any).app?.vessel?.hull?.userData?.hullRoot), null, { timeout: 25_000 });
    await page.waitForTimeout(800);

    // 1. Verify Blender 5.3 geometry-script wire ducts & bulkhead MCT meshes exist in loaded GLB
    const ductNames = await page.evaluate(() => {
      const root = (window as any).app.vessel.hull.userData.hullRoot;
      const found: string[] = [];
      root.traverse((o: any) => {
        if (o.isMesh && (o.name.startsWith('CableTray_') || o.name.startsWith('Bulkhead_MCT'))) {
          found.push(o.name.replace(/_\d+$/, ''));
        }
      });
      return [...new Set(found)].sort();
    });
    expect(ductNames).toEqual(expect.arrayContaining([
      'Bulkhead_MCT_Transits',
      'CableTray_CONSUMER_Ducts',
      'CableTray_EMERGENCY_Ducts',
      'CableTray_HV_Ducts',
      'CableTray_LV_Ducts'
    ]));

    // Capture full-app Glass Cutaway + Wire Ducts + Hybrid BESS screenshot if QA_SHOT_DIR is set
    if (ARTIFACT_DIR) {
      await page.evaluate(() => {
        const v = (window as any).app.vessel;
        v.setHullSolid(false);
        v.camera.position.set(22, 11.5, -21);
        v.controls.target.set(-1.5, 0.2, 0);
        v.controls.update();
      });
      await page.waitForTimeout(500);
      await snap(cdp, 'phase5_01_wire_ducts_app.png');

      // Close-up of engine room & bulkhead segregated wire ducts (panels collapsed)
      await page.evaluate(() => {
        (window as any).app.setLeftPanel(false);
        (window as any).app.setRightPanel(false);
        const v = (window as any).app.vessel;
        v.setLabels(false);
        v.camera.position.set(11, 5.2, -12.5);
        v.controls.target.set(-4.0, -0.1, 0);
        v.controls.update();
      });
      await page.waitForTimeout(500);
      await snap(cdp, 'phase5_02_wire_ducts_closeup.png');

      // Re-open panels for interactive tests and wait for CSS grid transition
      await page.evaluate(() => {
        (window as any).app.setLeftPanel(true);
        (window as any).app.setRightPanel(true);
      });
      await page.waitForTimeout(400);
    }

    // 2. Test Isochronous 60.00 Hz toggle vs 4% Droop
    await page.locator('#btnPmsIsoch').dispatchEvent('click');
    await page.evaluate(() => (window as any).app.simEngine.step(0.2, (window as any).app.getState()));
    const isochFreq = await page.evaluate(() => (window as any).app.simEngine.buses.busA.frequencyHz);
    expect(isochFreq).toBeCloseTo(60.0, 2);

    // 3. Test Hybrid BESS Peak Shaving (1 DG online at 105% throttle -> BESS discharges!)
    await page.evaluate(() => {
      const app = (window as any).app;
      app.simEngine.pmsAutoStandby = false;
      app.simEngine.propulsionThrottle = 1.05;
      app.toggleSource('dg2');
      app.simEngine.step(0.2, app.getState());
      app.refresh();
    });
    const bessState = await page.evaluate(() => ({
      mode: (window as any).app.simEngine.bessMode,
      kw: (window as any).app.simEngine.bessKw
    }));
    expect(bessState.mode).toBe('PEAK_SHAVING');
    expect(bessState.kw).toBeGreaterThan(100);

    // Reset back to clean parallel 2-DG state for fault tests
    await page.locator('#resetAll').dispatchEvent('click');

    // 4. Test ANSI 50 Short-Circuit & ANSI 87T Differential Protection trips + three.quarks arc-flash VFX
    await page.locator('#btnAnsi50Fault').dispatchEvent('click');
    const hasAnsi50 = await page.evaluate(() =>
      (window as any).app.simEngine.alarms.some((a: any) => a.code === 'ANSI-50')
    );
    expect(hasAnsi50).toBe(true);

    await page.locator('#btnAnsi87Fault').dispatchEvent('click');
    const hasAnsi87 = await page.evaluate(() => {
      const app = (window as any).app;
      return app.simEngine.alarms.some((a: any) => a.code === 'ANSI-87T') && !app.getState().closed.txAFeed;
    });
    expect(hasAnsi87).toBe(true);

    // 5. Test Blackout + 24 V DC UPS live discharge voltage curve (before EDG finishes cranking onto eBus)
    await page.locator('#resetAll').dispatchEvent('click');
    await page.evaluate(() => { (window as any).app.simEngine.pmsAutoEmergency = false; });
    await page.locator('#btnTriggerBlackout').dispatchEvent('click');
    await page.evaluate(() => {
      const app = (window as any).app;
      for (let i = 0; i < 15; i++) app.simEngine.step(0.1, app.getState());
    });
    const upsAfterBlackout = await page.evaluate(() => ({
      mode: (window as any).app.simEngine.upsMode,
      volts: (window as any).app.simEngine.upsBusVoltageV,
      soc: (window as any).app.simEngine.upsBatterySoc
    }));
    expect(upsAfterBlackout.mode).toBe('DISCHARGING_BATTERY');
    expect(upsAfterBlackout.volts).toBeLessThan(26.0);
    expect(upsAfterBlackout.soc).toBeLessThan(100);

    // 6. Test Single-Line Diagram (SLD) view + Hybrid BESS node + anime.js transition
    await page.locator('#resetAll').dispatchEvent('click');
    await page.locator('[data-view="schematic"]').dispatchEvent('click');
    await page.waitForTimeout(500);
    const hasBessInSld = await page.locator('#schematicHost [data-select="bess"]').count();
    expect(hasBessInSld).toBeGreaterThan(0);

    if (ARTIFACT_DIR) {
      await snap(cdp, 'phase5_03_sld_hybrid_bess.png');
    }

    // 7. Chrome DevTools Protocol (CDP) runtime performance & heap check
    const perf = await cdp.send('Performance.getMetrics');
    const heapMb = (perf.metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? 0) / (1024 * 1024);
    console.log(`[CDP QA] JSHeapUsedSize: ${heapMb.toFixed(1)} MB | console/page errors: ${errors.length}`);
    expect(heapMb).toBeLessThan(350);
    expect(errors).toEqual([]);
  });
});
