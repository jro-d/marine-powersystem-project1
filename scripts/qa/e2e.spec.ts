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

    // 1. Verify Blender 5.3 geometry-script wire ducts & bulkhead MCT meshes exist and remain visible when Hull is toggled off
    const ductNames = await page.evaluate(() => {
      const ductsRoot = (window as any).app.vessel.hull.userData.wireDucts;
      const found: string[] = [];
      ductsRoot.traverse((o: any) => {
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

    // Verify turning off Hull view hides hullShell while keeping wireDucts visible
    await page.locator('#toggleShell').dispatchEvent('click');
    const hullToggleState = await page.evaluate(() => {
      const hull = (window as any).app.vessel.hull;
      return {
        shellVisible: hull.userData.hullShell.visible,
        ductsVisible: hull.userData.wireDucts.visible
      };
    });
    expect(hullToggleState.shellVisible).toBe(false);
    expect(hullToggleState.ductsVisible).toBe(true);

    if (ARTIFACT_DIR) {
      await page.evaluate(() => {
        (window as any).app.setLeftPanel(false);
        (window as any).app.setRightPanel(false);
        const v = (window as any).app.vessel;
        v.setLabels(false);
        v.camera.position.set(10, 5.0, -13.0);
        v.controls.target.set(-3.5, -0.2, 0);
        v.controls.update();
      });
      await page.waitForTimeout(500);
      await snap(cdp, 'fix_02_hull_off_wireducts_visible.png');
    }

    // Restore Hull view ON
    await page.locator('#toggleShell').dispatchEvent('click');

    // Capture glass opacity, funnel top, and rescue boat verification shots if QA_SHOT_DIR is set
    if (ARTIFACT_DIR) {
      await page.evaluate(() => {
        const v = (window as any).app.vessel;
        v.setHullSolid(false);
        v.camera.position.set(16, 7.5, -18);
        v.controls.target.set(-3.5, 1.0, 0);
        v.controls.update();
      });
      await page.waitForTimeout(500);
      await snap(cdp, 'fix_01_glass_uniform_opacity.png');

      // Funnel exhaust top close-up in solid mode
      await page.evaluate(() => {
        const v = (window as any).app.vessel;
        v.setHullSolid(true);
        v.camera.position.set(-14.2, 10.6, 2.2);
        v.controls.target.set(-16.1, 8.2, 0);
        v.controls.update();
      });
      await page.waitForTimeout(500);
      await snap(cdp, 'fix_03_funnel_top_clean.png');

      // Aft stairs & relocated port-side rescue boat close-up in solid mode
      await page.evaluate(() => {
        const v = (window as any).app.vessel;
        v.camera.position.set(-18.5, 4.2, -7.8);
        v.controls.target.set(-15.5, 1.5, -1.8);
        v.controls.update();
      });
      await page.waitForTimeout(500);
      await snap(cdp, 'fix_04_rescue_boat_moved.png');

      // Restore glass mode and panels for interactive tests
      await page.evaluate(() => {
        const v = (window as any).app.vessel;
        v.setHullSolid(false);
        v.setLabels(true);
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

  test('grouped PMS sub-cards, ANSI 40 fault injection, and unified equipment catalog without iframe navigation bugs', async ({ page }) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const cdp = await page.context().newCDPSession(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForFunction(() => Boolean((window as any).app?.vessel?.hull?.userData?.hullRoot), null, { timeout: 25_000 });
    await page.waitForTimeout(400);

    // 1. Verify grouped PMS sub-cards and removal of misplaced Galley Shunt Trip from #secPms
    const pmsGroups = await page.locator('#secPms details.pms-subcard').evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-pms-group'))
    );
    expect(pmsGroups).toEqual(['pms', 'earthing', 'faults', 'alarms']);
    await expect(page.locator('#secPms .galley-shunt-box')).toHaveCount(0);
    await expect(page.locator('#secPms details[data-pms-group="earthing"] #btnFaultHv')).toBeVisible();
    await expect(page.locator('#secPms details[data-pms-group="earthing"] #btnFaultLv')).toBeVisible();

    // Test ANSI 40 Loss-of-Field toggle in Fault Injection card
    await page.locator('#btnDg1FieldLoss').dispatchEvent('click');
    const fieldLossArmed = await page.evaluate(() => (window as any).app.simEngine.generators.dg1.relays.fieldLossInjected);
    expect(fieldLossArmed).toBe(true);
    await page.locator('#btnDg1FieldLoss').dispatchEvent('click');
    await page.locator('#resetAll').dispatchEvent('click');

    if (ARTIFACT_DIR) {
      await page.locator('#secPms').scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      await snap(cdp, 'qa_01_pms_subcards.png');
    }

    // 2. Open Unified Equipment Catalog modal and verify all 25 items + no Back-to-vessel iframe bug
    await page.locator('#openUniversalCatalog').dispatchEvent('click');
    await expect(page.locator('#assemblyModal')).toBeVisible();
    const catalogFrame = page.frameLocator('#assemblyFrame');
    await expect(catalogFrame.locator('.catalog-item-btn')).toHaveCount(25, { timeout: 15_000 });
    await expect(catalogFrame.locator('#btnBackToVessel')).toBeHidden();

    if (ARTIFACT_DIR) {
      await page.waitForTimeout(800);
      await snap(cdp, 'qa_02_catalog_pump_cad.png');
    }

    // 3. Switch to Hybrid BESS (procedural 3D assembly) and test explosion + mode switch
    await catalogFrame.locator('.catalog-item-btn[data-eq-id="bess"]').dispatchEvent('click');
    await expect(catalogFrame.locator('#equipment-title-left')).toContainText('Hybrid Battery ESS');
    await expect(catalogFrame.locator('#bess-status-readout')).toContainText('PEAK SHAVE');
    await catalogFrame.locator('#explode-slider').evaluate((el: HTMLInputElement) => {
      el.value = '75';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(450);
    if (ARTIFACT_DIR) {
      await snap(cdp, 'qa_03_catalog_bess_exploded.png');
    }

    // 4. Switch to teardown-only item (Diesel Generator) and verify catalog sidebar stays persistent (no window.location redirect)
    await catalogFrame.locator('.catalog-item-btn[data-eq-id="generator"]').dispatchEvent('click');
    await expect(catalogFrame.locator('#teardown-stage')).toBeVisible();
    await expect(catalogFrame.locator('.catalog-sidebar')).toBeVisible();
    const tdSrc = await catalogFrame.locator('#teardown-frame').getAttribute('src');
    expect(tdSrc).toContain('../teardowns/dg.html');
    await page.waitForTimeout(800);
    if (ARTIFACT_DIR) {
      await snap(cdp, 'qa_04_catalog_generator_teardown.png');
    }

    // 5. Verify teardown with embedded Back-to-vessel link (tx.html) suppresses it when embedded
    await catalogFrame.locator('.catalog-item-btn[data-eq-id="transformer"]').dispatchEvent('click');
    await catalogFrame.locator('#btnModeTeardown').dispatchEvent('click');
    await expect(catalogFrame.locator('#teardown-stage')).toBeVisible();
    const nestedTxFrame = catalogFrame.frameLocator('#teardown-frame');
    await expect(nestedTxFrame.locator('[data-back-to-vessel]')).toBeHidden({ timeout: 15_000 });

    // 6. Close modal cleanly and confirm main simulator stays intact
    await page.locator('#assemblyClose').dispatchEvent('click');
    await expect(page.locator('#assemblyModal')).toBeHidden();
    expect(errors).toEqual([]);
  });
});
