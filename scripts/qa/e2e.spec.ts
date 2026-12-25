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

    // 0. Every machine on the ship has its model in place of the box that holds its place while loading
    await page.waitForFunction(() => [...(window as any).app.vessel.objects.values()].every((g: any) => { let real = false; g.traverse((o: any) => { real ||= Boolean(o.geometry?.attributes?.tint); }); return real; }), null, { timeout: 25_000 });

    // 0b. Deck gear is on the ship, and in the solid look a selected bow thruster shows through a cutaway on the camera's side
    await page.waitForFunction(() => ['Forecastle', 'AftMooringDeck', 'Lifeboats'].every((n) => (window as any).app.vessel.hull.getObjectByName(n)), null, { timeout: 25_000 });
    const cutaway = await page.evaluate(async () => {
      const { app } = window as any, v = app.vessel, ship = v.hull.userData.twinIsland, before = app.selected ?? 'busA', frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      v.setHullSolid(true); app.select('bow'); v.focusSelection(); await frame(); const open = ship.cutSide.value, side = Math.sign(v.camera.position.z), seen = v.objects.get('bow').visible, hidden = v.objects.get('dg1').visible;
      app.select('busA'); await frame(); const closed = ship.cutSide.value; v.setHullSolid(false); v.resetCamera(); await frame(); return { opensOnCameraSide: open === side && open !== 0, seen, hidden, closed, before };
    });
    expect(cutaway).toMatchObject({ opensOnCameraSide: true, seen: true, hidden: false, closed: 0 });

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

  test('tanks show their levels, and pumps, engines and the fuel changeover move them', async ({ page }) => {
    test.setTimeout(150_000); // slow without a graphics card
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.goto('/');
    await page.waitForFunction(() => Boolean((window as any).app?.tanks), null, { timeout: 25_000 });
    const card = page.locator('#tankCard'), inspector = page.locator('#inspector');

    // The Tanks button opens the list and the 3D tanks, and leaves the solid look, where they cannot be seen
    await page.locator('#toggleSolid').click(); await page.locator('#toggleTanks').click();
    await expect(card).toBeVisible(); await expect(card.locator('[data-tank]')).toHaveCount(32); await expect(page.locator('#toggleSolid')).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => (window as any).app.vessel.tanks.group.visible)).toBe(true);
    await expect(page.locator('.tank-label:visible').first()).toBeVisible();

    // Ballast: nothing moves until the pump has power; then the tank fills and its label follows
    await card.locator('[data-tank="wbt5P"]').click(); await expect(inspector.locator('h2')).toHaveText('Ballast tank 5, port');
    await inspector.getByRole('button', { name: 'Fill', exact: true }).click(); await expect(page.locator('#tankTrend')).toContainText('no power');
    await inspector.getByRole('button', { name: 'Close ballast pump breaker' }).click(); await page.locator('#tankSpeed').selectOption('3600');
    await expect(page.locator('#tankTrend')).toContainText('Filling at 3,000 m³/h'); await expect(card.locator('[data-level="wbt5P"]')).toHaveText('98 %', { timeout: 20_000 });
    await expect(page.locator('#tankTrend')).toHaveText('Steady'); await expect(inspector.locator('[data-ballast="stop"]')).toBeDisabled();

    // Everything below runs the tank model by itself, hour by hour, on the live plant
    const r = await page.evaluate(() => {
      const { app } = window as any, t = app.tanks, state = app.getState(), live = app.getLive(), run = (hours: number, on = live) => { for (let i = 0; i < hours * 10; i++) t.step(0.1, state, on); };
      t.reset(); t.speed = 3600; const stores = ['fo1P', 'fo1S', 'fo2P', 'fo2S'], fuel = () => t.total([...stores, 'foSettling', 'foService']), start = fuel(), diesel = t.total(['doStorage', 'doService']);
      run(48); const burnt = start - fuel(), service = t.percent('foService'), sludge = t.volume.sludge > t.capacity.sludge * 0.38, dieselKept = Math.abs(t.total(['doStorage', 'doService']) - diesel) < 1e-6, burn = t.burn;
      t.setFuel('diesel'); run(10); const dieselBurnt = diesel - t.total(['doStorage', 'doService']);
      // Without the purifier module nothing refills the service tank, and the engines stop when it is empty
      t.refill(); t.setFuel('fuel'); const cut = new Set(live); cut.delete('purifier'); run(150, cut);
      const starved = { level: t.percent('foService'), engine: state.running.mainEngine, dg: state.running.dg1, alarm: app.simEngine.alarms.some((a: any) => a.code === 'FUEL-EMPTY') };
      const inRange = Object.keys(t.volume).every((id) => t.volume[id] >= -1e-6 && t.volume[id] <= t.capacity[id] + 1e-6); app.reset(); return { burnt, burn, service, sludge, dieselKept, dieselBurnt, starved, inRange, days: t.enduranceDays };
    });
    expect(r).toMatchObject({ sludge: true, dieselKept: true, inRange: true, starved: { engine: false, dg: false, alarm: true } });
    expect(r.burnt).toBeGreaterThan(r.burn * 40); expect(r.burnt).toBeLessThan(r.burn * 56); expect(r.service).toBeGreaterThan(85); expect(r.dieselBurnt).toBeGreaterThan(10); expect(r.starved.level).toBeLessThan(1);

    // From a machine to its tanks and back
    await page.evaluate(() => (window as any).app.select('purifier')); await inspector.getByRole('button', { name: 'Sludge tank' }).click(); await expect(inspector.locator('h2')).toHaveText('Sludge tank');
    await inspector.locator('.tank-links [data-select="purifier"]').click(); await expect(inspector.locator('h2')).toHaveText('Fuel and Lube Oil Purifiers');
    await page.locator('#toggleTanks').click(); await expect(card).toBeHidden(); expect(errors).toEqual([]);
  });

  test('the ship floats in moving water, with crew, flag, working rudders and a harbour', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel), null, { timeout: 25_000 });
    const read = () => page.evaluate(() => {
      const v = (window as any).app.vessel, find = (n: string) => v.scene.getObjectByName(n), box = (n: string) => { const o = find(n); o.geometry.computeBoundingBox(); return o.geometry.boundingBox; };
      const water = find('Water').geometry.attributes.position; let inside = 0;
      for (let i = 0; i < water.count; i++) if (Math.abs(water.getX(i) - 200) < 60 && Math.abs(water.getZ(i)) < 30) inside++;
      const crew = box('Seafarers');
      return { water: find('Water').material.uniforms.time.value, flag: find('Flags').material.uniforms.time.value, rudder: find('Rudder').rotation.y, inside, crew: [crew.min.x, crew.max.x], harbour: find('Harbour').children.length };
    });
    const before = await read(); await expect.poll(async () => (await read()).water, { timeout: 30_000 }).toBeGreaterThan(before.water + 0.1); const after = await read();
    expect(after.flag).toBeGreaterThan(before.flag); expect(after.rudder).not.toBe(before.rudder);
    expect(after.inside).toBe(0); // no water inside the hull
    // Switching the hull off and on again in the solid look must bring back the ship's own shadow, not only that of the deck gear
    const shadows = await page.evaluate(() => {
      const { vessel: v } = (window as any).app; v.setHullSolid(false); v.setShell(false); v.setHullSolid(true); v.renderer.shadowMap.needsUpdate = false; v.setShell(true);
      return { redrawn: v.renderer.shadowMap.needsUpdate, boat: Boolean(v.scene.getObjectByName('PilotBoat')), bow: ['BowWave', 'BowSpray'].every((n) => v.scene.getObjectByName(n)?.visible) };
    });
    expect(shadows).toEqual({ redrawn: true, boat: true, bow: true });
    expect(after.crew[0]).toBeLessThan(5); expect(after.crew[1]).toBeGreaterThan(390); expect(after.harbour).toBeLessThanOrEqual(4);
    expect(errors).toEqual([]);
  });

  test('grouped PMS sub-cards, ANSI 40 fault injection, and the equipment viewer', async ({ page }) => {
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

    // 2. The catalog opens the equipment viewer with every model, pulls one apart and focuses on a part
    await page.locator('#openUniversalCatalog').dispatchEvent('click');
    await expect(page.locator('#assemblyModal')).toBeVisible();
    const viewer = page.frameLocator('#assemblyFrame');
    await expect(viewer.locator('nav button')).toHaveCount(34, { timeout: 15_000 });
    await expect(viewer.locator('canvas[data-ready="main_engine"]')).toBeVisible({ timeout: 30_000 });
    await viewer.locator('nav button[data-id="battery_container"]').dispatchEvent('click');
    await expect(viewer.locator('canvas[data-ready="battery_container"]')).toBeVisible({ timeout: 15_000 });
    await viewer.locator('#apart').dispatchEvent('click');
    await expect(viewer.locator('#amount')).toHaveValue('100');
    await viewer.locator('#parts button').first().dispatchEvent('click');
    await expect(viewer.locator('#focus')).toBeVisible();
    if (ARTIFACT_DIR) await snap(cdp, 'qa_02_equipment_viewer.png');
    await page.locator('#assemblyClose').dispatchEvent('click');

    // 3. A selected machine, and a breaker, open on their own model; the small galley appliances have none
    for (const [id, model] of [['ventFan', 'engine_room_fan'], ['gb1', 'hv_switchboard'], ['fire1Feed', 'fire_pump']]) {
      await page.evaluate((id) => (window as any).app.select(id), id);
      await page.locator('#openLiveTeardown').dispatchEvent('click');
      await expect(viewer.locator(`canvas[data-ready="${model}"]`)).toBeVisible({ timeout: 30_000 });
      await page.locator('#assemblyClose').dispatchEvent('click');
    }
    await page.evaluate(() => (window as any).app.select('galleySmall'));
    await expect(page.locator('#openLiveTeardown')).toHaveCount(0);

    // 4. The simulator stays intact behind the closed dialog
    await expect(page.locator('#assemblyModal')).toBeHidden();
    expect(errors).toEqual([]);
  });
});
