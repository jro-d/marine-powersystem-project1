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
  test('loads the 3D twin-island hull with 4 segregated wire-duct tiers, bulkhead transits, Hybrid BESS, and zero runtime errors', async ({ page }) => {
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

    // 1. Verify wire ducts & bulkhead MCT meshes exist and remain visible when Hull is toggled off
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
        v.camera.position.set(-33, 8, -17);
        v.controls.target.set(-23.5, 0.5, 0);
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
        v.camera.position.set(-40, 14, -62);
        v.controls.target.set(0, 1, 0);
        v.controls.update();
      });
      await page.waitForTimeout(500);
      await snap(cdp, 'fix_01_glass_uniform_opacity.png');

      // Funnel exhaust top close-up in solid mode
      await page.evaluate(() => {
        const v = (window as any).app.vessel;
        v.setHullSolid(true);
        v.camera.position.set(-38, 20, -12);
        v.controls.target.set(-26.6, 12, 0);
        v.controls.update();
      });
      await page.waitForTimeout(500);
      await snap(cdp, 'fix_03_funnel_top_clean.png');

      // Port lifeboat on the forward island in solid mode
      await page.evaluate(() => {
        const v = (window as any).app.vessel;
        v.camera.position.set(12, 11, -20);
        v.controls.target.set(19.4, 6, -6);
        v.controls.update();
      });
      await page.waitForTimeout(500);
      await snap(cdp, 'fix_04_lifeboat.png');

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

    // 3. Hybrid BESS peak shaving: DG 1 carries the ship alone, just above its rating, and the battery takes the peak
    await page.evaluate(() => {
      const app = (window as any).app;
      app.simEngine.pmsAutoStandby = false;
      app.toggleBreaker('propFeed'); app.toggleBreaker('prop2Feed');
      for (let i = 0; i < 20; i++) app.simEngine.step(0.1, app.getState());
      app.refresh();
    });
    const bessState = await page.evaluate(() => ({
      mode: (window as any).app.simEngine.bessMode,
      kw: (window as any).app.simEngine.bessKw
    }));
    expect(bessState.mode).toBe('PEAK_SHAVING');
    expect(bessState.kw).toBeGreaterThan(100);

    // Reset to the normal sea state for the fault tests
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

  test('shaft generator, bow thrusters, reefers and main engine drive the power plant', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('/');
    await page.waitForFunction(() => Boolean((window as any).app?.vessel?.hull?.userData?.hullRoot), null, { timeout: 25_000 });

    // Runs the simulation for some seconds and returns the readings the tests look at
    const run = (seconds: number) => page.evaluate((s) => {
      const { simEngine: e, getState, getLive, refresh } = (window as any).app;
      for (let i = 0; i < s * 10; i++) e.step(0.1, getState());
      refresh();
      const st = getState(), live = getLive();
      return {
        dgs: ['dg1', 'dg2', 'dg3', 'dg4'].filter((g) => st.running[g] && live.has(g)).length,
        sg: e.shaftGens.port.kw > 0 as boolean, sg2: e.shaftGens.stbd.kw > 0 as boolean, knots: e.shipSpeedKn as number,
        rpm: e.mainEngines.port.rpm as number, rpm2: e.mainEngines.stbd.rpm as number, engine: st.running.mainEngine as boolean, engine2: st.running.mainEngine2 as boolean,
        bow: live.has('bow') as boolean, bow2: live.has('bow2') as boolean, boards: live.has('busA') && live.has('busB') as boolean,
        codes: e.alarms.map((a: any) => a.code) as string[]
      };
    }, seconds);
    const setSlider = (id: string, value: string) => page.locator(id).evaluate((el: HTMLInputElement, v) => {
      el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
    const reset = () => page.locator('#resetAll').dispatchEvent('click');

    // The crane is gone; every circuit of the network is in the ship and in the diagram
    const drawn = await page.evaluate(() => ({ cables: (window as any).app.vessel.cables.runs.size, crane: document.querySelectorAll('[data-select="crane"]').length, sld: document.querySelectorAll('#schematicHost .diagram-path').length }));
    expect(drawn.crane).toBe(0);
    expect(drawn.sld).toBe(drawn.cables);

    // Real wires: solid cables replace the power flow, follow the filter, and the flow comes back
    const wires = () => page.evaluate(() => {
      const c = (window as any).app.vessel.cables;
      return { on: c.realWires, built: c.wires.size, shown: [...c.wires.values()].filter((w: any) => w.visible).length, wire: c.wireGroup.visible, flow: c.flowGroup.visible };
    });
    await page.locator('#toggleWires').dispatchEvent('click');
    let view = await wires();
    expect(view).toMatchObject({ on: true, wire: true, flow: false });
    expect(view.built).toBe(drawn.cables - 4); // all but the four shafts
    await page.locator('[data-flow-filter="hv"]').dispatchEvent('click');
    expect((await wires()).shown).toBeLessThan(view.built / 2);
    await page.locator('[data-flow-filter="all"]').dispatchEvent('click');
    await page.locator('#toggleWires').dispatchEvent('click');
    view = await wires();
    expect(view).toMatchObject({ on: false, wire: false, flow: true });

    // At sea: both shaft generators plus one diesel generator
    let now = await run(5);
    expect(now).toMatchObject({ sg: true, sg2: true, dgs: 1, engine: true, engine2: true });

    // One engine out: the ship slows down on the other shaft, which still generates
    const fullSpeed = now.knots;
    await page.evaluate(() => { (window as any).app.getState().running.mainEngine2 = false; });
    now = await run(90);
    expect(now).toMatchObject({ sg: true, sg2: false, engine: true, engine2: false, boards: true });
    expect(now.knots).toBeLessThan(fullSpeed * 0.9);
    await reset();


    // Too slow for the shaft generators: diesel generators take over without a blackout
    await page.evaluate(() => { (window as any).app.simEngine.propulsionThrottle = 0.3; });
    now = await run(90);
    expect(now).toMatchObject({ sg: false, sg2: false, boards: true });
    expect(now.dgs).toBeGreaterThanOrEqual(2);

    // Both thrusters start once enough generators are online
    await page.evaluate(() => { const app = (window as any).app; app.toggleBreaker('bowFeed'); app.toggleBreaker('bow2Feed'); });
    now = await run(90);
    expect(now).toMatchObject({ bow: true, bow2: true, boards: true });
    expect(now.dgs).toBeGreaterThanOrEqual(3);

    // A full reefer deck
    await reset();
    await setSlider('#reeferSlider', '800');
    now = await run(60);
    expect(now.boards).toBe(true);
    expect(await page.evaluate(() => (window as any).app.simEngine.reeferPlugs)).toBe(800);

    // No lube oil: both main engines shut down and the board stays alive on diesel generators
    await reset();
    await page.evaluate(() => { const st = (window as any).app.getState(); st.closed.mcc1Feed = false; st.closed.mcc2Feed = false; });
    now = await run(60);
    expect(now).toMatchObject({ engine: false, engine2: false, sg: false, sg2: false, boards: true });
    expect(now.codes).toContain('ME-SHUTDOWN');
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
