import { test, expect, type Page } from './no-mouse';
import fs from 'node:fs';
import path from 'node:path';

const ARTIFACT_DIR = process.env.QA_SHOT_DIR || '';

async function snap(cdp: any, filename: string) {
  if (!ARTIFACT_DIR) return;
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_DIR, filename), Buffer.from(data, 'base64'));
}

test.describe('Keel to Bridge — E2E, Wire Ducts & Protection QA', () => {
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

    await page.evaluate(() => (window as any).app.setMode('power'));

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

    // The cable view shows the way of the power without the ducts. They come with the real wires, and stay when the hull is hidden
    await page.waitForTimeout(300); expect(await page.evaluate(() => (window as any).app.vessel.hull.userData.wireDucts.visible)).toBe(false);
    await page.locator('#toggleWires').dispatchEvent('click'); await page.waitForTimeout(300);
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
    await page.locator('#groups [data-open-group="generation"]').dispatchEvent('click');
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
    await page.evaluate(() => { const { simEngine: e, getState, refresh } = (window as any).app; e.injectAnsi50ShortCircuit('propFeed', getState()); refresh(); });
    const hasAnsi50 = await page.evaluate(() =>
      (window as any).app.simEngine.alarms.some((a: any) => a.code === 'ANSI-50')
    );
    expect(hasAnsi50).toBe(true);

    await page.evaluate(() => { const { simEngine: e, getState, refresh } = (window as any).app; e.injectAnsi87Differential('txA', getState()); refresh(); });
    const hasAnsi87 = await page.evaluate(() => {
      const app = (window as any).app;
      return app.simEngine.alarms.some((a: any) => a.code === 'ANSI-87T') && !app.getState().closed.txAFeed;
    });
    expect(hasAnsi87).toBe(true);

    // 5. Test Blackout + 24 V DC UPS live discharge voltage curve (before EDG finishes cranking onto eBus)
    await page.locator('#resetAll').dispatchEvent('click');
    await page.evaluate(() => { (window as any).app.simEngine.pmsAutoEmergency = false; });
    await page.evaluate(() => { const { simEngine: e, getState, refresh } = (window as any).app; e.triggerBlackout(getState()); refresh(); });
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

    // 6. Test Single-Line Diagram (SLD) view with the battery
    await page.locator('#resetAll').dispatchEvent('click');
    await page.locator('[data-view="schematic"]').dispatchEvent('click');
    await page.locator('#diagramWhole').click();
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

    await page.evaluate(() => (window as any).app.setMode('power'));
    await page.locator('[data-view="schematic"]').click(); await page.locator('#diagramWhole').click();

    // The crane is gone; every circuit of the network is in the ship and in the diagram
    const drawn = await page.evaluate(() => ({ cables: (window as any).app.vessel.cables.runs.size, crane: document.querySelectorAll('[data-select="crane"]').length, sld: document.querySelectorAll('#schematicHost .diagram-path').length }));
    expect(drawn.crane).toBe(0);
    expect(drawn.sld).toBe(drawn.cables);

    await page.locator('[data-view="vessel"]').click();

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
    await page.locator('#groups [data-open-group="reefers"]').click();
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

    await page.evaluate(() => (window as any).app.setMode('automation'));

    // The Tanks button opens the list and the 3D tanks, and leaves the solid look, where they cannot be seen
    await page.locator('#toggleSolid').click(); await page.locator('#toggleTanks').click();
    await expect(card).toBeVisible(); await expect(card.locator('[data-tank]')).toHaveCount(62); await expect(page.locator('#toggleSolid')).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => (window as any).app.vessel.tanks.group.visible)).toBe(true);
    await expect(page.locator('.tank-label:visible').first()).toBeVisible();

    // Ballast: nothing moves until the pump has power; then the tank fills and its label follows
    await card.locator('[data-tank="wbt7P"]').click(); await expect(inspector.locator('h2')).toHaveText('Ballast tank 7, port');
    await inspector.getByRole('button', { name: 'Fill', exact: true }).click(); await expect(page.locator('#tankTrend')).toContainText('no power');
    await inspector.getByRole('button', { name: 'Close ballast pump breaker' }).click(); await page.locator('#tankSpeed').selectOption('3600');
    await expect(page.locator('#tankTrend')).toContainText('Filling at 3,000 m³/h'); await expect(card.locator('[data-level="wbt7P"]')).toHaveText('98 %', { timeout: 20_000 });
    await expect(page.locator('#tankTrend')).toHaveText('Steady'); await expect(inspector.locator('[data-ballast="stop"]')).toBeDisabled();

    // Everything below runs the tank model by itself, hour by hour, on the live plant
    const r = await page.evaluate(() => {
      const { app } = window as any, t = app.tanks, state = app.getState(), live = app.getLive(), run = (hours: number, on = live) => { for (let i = 0; i < hours * 10; i++) t.step(0.1, state, on); };
      t.reset(); t.speed = 3600; const stores = [1, 2, 3, 4].flatMap((n) => [`fo${n}P`, `fo${n}S`]), fuel = () => t.total([...stores, 'foSettling', 'foSettling2', 'foService', 'foService2']), start = fuel(), oils = ['doStorage', 'doService', 'doService2'], diesel = t.total(oils);
      run(48); const burnt = start - fuel(), service = t.percent('foService'), sludge = t.volume.sludge > t.capacity.sludge * 0.38, dieselKept = Math.abs(t.total(oils) - diesel) < 1e-6, burn = t.burn;
      t.setFuel('diesel'); run(10); const dieselBurnt = diesel - t.total(oils);
      // Without the purifier module nothing refills the service tanks. The engines change over to the second one, and stop when both are empty
      t.refill(); t.setFuel('fuel'); const cut = new Set(live); cut.delete('purifier'); let hours = 0; while (t.volume.foService > 0.05 && hours < 300) { run(1, cut); hours++; } run(3, cut); const second = state.running.mainEngine && t.percent('foService2') < 95; run(300, cut);
      const starved = { second, level: Math.max(t.percent('foService'), t.percent('foService2')), engine: state.running.mainEngine, dg: state.running.dg1, alarm: app.simEngine.alarms.some((a: any) => a.code === 'FUEL-EMPTY') };
      const inRange = Object.keys(t.volume).every((id) => t.volume[id] >= -1e-6 && t.volume[id] <= t.capacity[id] + 1e-6); app.reset(); return { burnt, burn, service, sludge, dieselKept, dieselBurnt, starved, inRange, days: t.enduranceDays };
    });
    expect(r).toMatchObject({ sludge: true, dieselKept: true, inRange: true, starved: { second: true, engine: false, dg: false, alarm: true } });
    expect(r.burnt).toBeGreaterThan(r.burn * 40); expect(r.burnt).toBeLessThan(r.burn * 56); expect(r.service).toBeGreaterThan(85); expect(r.dieselBurnt).toBeGreaterThan(10); expect(r.starved.level).toBeLessThan(1);

    // Heeling tanks: the same water goes from one side to the other, and only while the pump has power
    const heel = await page.evaluate(() => {
      const { app } = window as any, t = app.tanks, state = app.getState(), live = new Set(app.getLive()), both = () => t.total(['heelP', 'heelS']), run = (on: Set<unknown>) => { for (let i = 0; i < 40; i++) t.step(0.1, state, on); };
      t.reset(); t.speed = 3600; const start = both(), at = t.volume.heelP; live.delete('ballast'); t.setBallast('heelP', 'fill', live); run(live); const waits = t.volume.heelP === at; live.add('ballast'); run(live);
      const r = { waits, side: t.percent('heelP') - t.percent('heelS'), kept: Math.abs(both() - start) < 1e-6, done: !t.orders.heelP }; app.reset(); return r;
    });
    expect(heel).toMatchObject({ waits: true, kept: true, done: true }); expect(heel.side).toBeGreaterThan(90);

    // From a machine to its tanks and back
    await page.evaluate(() => (window as any).app.select('purifier')); await inspector.getByRole('button', { name: 'Sludge tank' }).click(); await expect(inspector.locator('h2')).toHaveText('Sludge tank');
    await inspector.locator('.tank-links [data-select="purifier"]').click(); await expect(inspector.locator('h2')).toHaveText('Purifiers');
    await page.locator('#toggleTanks').click(); await expect(card).toBeHidden(); expect(errors).toEqual([]);
  });

  test('cables and tanks are two views, each with only what belongs to it', async ({ page }) => {
    const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); await page.goto('/'); await page.waitForFunction(() => (window as any).app?.vessel?.hull?.userData?.hullRoot);
    const view = () => page.evaluate(() => { const v = (window as any).app.vessel, d = v.hull.userData; return { machines: [...v.objects].filter(([, o]: any) => o.visible).map(([id]: any) => id).sort(), cables: !!v.cables?.group.visible, tanks: !!v.tanksShown && v.tanks.group.visible, ducts: d.wireDucts.visible, pipes: !!v.fittings?.visible }; });
    // Without cables the coolers and pipes round the engines are seen; with them they are not
    await page.evaluate(() => (window as any).app.setMode('power')); await page.locator('#toggleCables').click(); await expect.poll(async () => (await view()).pipes, { timeout: 30_000 }).toBe(true);
    await page.locator('#toggleCables').click(); await expect.poll(async () => { const { cables, tanks, ducts, pipes } = await view(); return { cables, tanks, ducts, pipes }; }).toEqual({ cables: true, tanks: false, ducts: false, pipes: false }); const before = (await view()).machines; expect(before).toContain('mainEngine');
    await page.locator('#toggleTanks').click(); await expect.poll(view).toEqual({ machines: ['ballast', 'bilge', 'cooling1', 'cooling2', 'fuelPump', 'fwPump1', 'fwPump2', 'lubePump1', 'lubePump2', 'purifier'], cables: false, tanks: true, ducts: false, pipes: false });
    await expect(page.locator('#toggleCables')).toHaveAttribute('aria-pressed', 'false');
    // Back again: the cables and every machine return, also the ones on deck
    await page.locator('#toggleTanks').click(); await expect.poll(async () => (await view()).machines).toEqual(before); expect((await view()).cables).toBe(true);
    await page.locator('#toggleTanks').click(); await page.locator('#toggleCables').click(); await expect(page.locator('#toggleTanks')).toHaveAttribute('aria-pressed', 'false'); await expect.poll(async () => (await view()).tanks).toBe(false); expect(errors).toEqual([]);
  });

  test('a picked machine is let go by a second click, a click on the sea, Escape and the X', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 860 }); await page.goto('/'); await page.waitForFunction(() => (window as any).app?.vessel?.hull?.userData?.hullRoot); const card = page.locator('#details'), name = card.locator('h2');
    await page.evaluate(() => { const { app } = window as any; app.setMode('power'); app.vessel.flyTo(['mainEngine']); }); await page.waitForFunction(() => { let n = 0; (window as any).app.vessel.objects.get('mainEngine').traverse((o: any) => { if (o.isMesh) n += o.geometry.attributes.position.count; }); return n > 1000 && !(window as any).app.vessel.flight; }, null, { timeout: 30_000 }); await expect(card).toBeHidden(); await expect(page.locator('.topbar')).not.toContainText('Details');
    const at = await page.evaluate(() => { const v = (window as any).app.vessel, r = v.renderer.domElement.getBoundingClientRect(), p = v.box('mainEngine').getCenter(v.camera.position.clone()).project(v.camera); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; });
    const pick = async () => { await page.mouse.click(at.x, at.y); await expect(name).toHaveText('Port main engine'); };
    await pick(); await page.mouse.click(at.x, at.y); await expect(card).toBeHidden();
    await pick(); await page.keyboard.press('Escape'); await expect(card).toBeHidden();
    await pick(); await page.locator('#closeDetails').click(); await expect(card).toBeHidden();
    await pick(); await page.evaluate(() => (window as any).app.vessel.resetCamera()); await page.waitForTimeout(300); const sea = await page.locator('#vesselHost').boundingBox(); await page.mouse.click(sea!.x + 60, sea!.y + sea!.height - 30); await expect(card).toBeHidden();
    // A menu on top of the card closes before it
    await page.evaluate(() => (window as any).app.select('mainEngine')); await page.locator('#openScenes').click(); await page.keyboard.press('Escape'); await expect(page.locator('#scenesMenu')).toBeHidden(); await expect(card).toBeVisible(); await page.keyboard.press('Escape'); await expect(card).toBeHidden();
  });

  test('the search forgives typing mistakes, knows other names, and leads to what is on the ship', async ({ page }) => {
    const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); await page.goto('/'); await page.waitForFunction(() => (window as any).app?.vessel?.hull?.userData?.hullRoot);
    await page.locator('#openUniversalCatalog').click(); const viewer = page.frameLocator('#assemblyFrame'), search = viewer.locator('#search'); await expect(search).toBeFocused({ timeout: 30_000 });
    for (const [typed, model] of [['gennerator', 'diesel_generator'], ['genset', 'diesel_generator'], ['trafo', 'transformer'], ['bow thurster', 'bow_thruster'], ['elevator', 'passenger_lift'], ['life vest', 'lifejacket'], ['megger', 'insulation_tester']]) { await search.fill(typed); await expect(viewer.locator(`#foundModels [data-id="${model}"]`), typed).toBeVisible(); }
    for (const [typed, id] of [['seperator', 'purifier'], ['day tank', 'foService'], ['kitchen', 'r-galley'], ['black box', 'b-vdr'], ['cold ironing', 'shore'], ['TE-211', 'TE-211'], ['hold 3', 'hold-3']]) { await search.fill(typed); await expect(viewer.locator(`[data-aboard="${id}"]`), typed).toBeVisible(); }
    await search.fill('zzzz'); await expect(viewer.locator('#none')).toBeVisible();
    const go = async (typed: string, id: string, name: string) => { if (await page.locator('#assemblyModal').isHidden()) { await page.locator('#openUniversalCatalog').click(); await expect(search).toBeFocused({ timeout: 30_000 }); } await search.fill(typed); await viewer.locator(`[data-aboard="${id}"]`).click(); await expect(page.locator('#assemblyModal')).toBeHidden(); await expect(page.locator('#details h2')).toHaveText(name); };
    await go('day tank', 'foService', 'Fuel service tank 1'); await expect(page.locator('#toggleTanks')).toHaveAttribute('aria-pressed', 'true');
    await go('kitchen', 'r-galley', 'Galley'); await go('genset', 'dg2', 'Diesel generator 2');
    // Escape leads from the list to the parts, and then out of the window
    await page.locator('#openUniversalCatalog').click(); await expect(search).toBeFocused({ timeout: 30_000 }); await page.keyboard.press('Escape'); await expect(viewer.locator('#library')).toBeHidden(); await page.keyboard.press('Escape'); await expect(page.locator('#assemblyModal')).toBeHidden(); expect(errors).toEqual([]);
  });

  test('a cargo hold opens: its covers come off, its containers reach the bottom, and it closes again', async ({ page }) => {
    const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); await page.goto('/'); await page.waitForFunction(() => (window as any).app?.vessel?.hull?.userData?.hullRoot);
    const card = page.locator('#holdCard'), layers = () => page.evaluate(() => { const on = new Set<string>(); for (const o of (window as any).app.vessel.hull.userData.twinIsland.group.children) if (o.visible && /hold|hatch/.test(o.userData.layer ?? '')) on.add(o.userData.layer); return [...on].sort(); });
    const shut = Array.from({ length: 9 }, (_, i) => [`hatch-${i + 1}`, `on-hold-${i + 1}`]).flat().sort(); await page.evaluate(() => (window as any).app.setMode('power'));
    await page.locator('#toggleHolds').click(); await expect(card).toBeVisible(); await expect(page.locator('#toggleSolid')).toHaveAttribute('aria-pressed', 'true'); await expect(card.locator('[data-hold]')).toHaveCount(9);
    for (const [no, room] of [['5', '480'], ['1', '182'], ['9', '372']]) {
      await card.locator(`[data-hold="${no}"]`).click(); await expect(card.locator('h4')).toHaveText(`Hold ${no}`); await expect(card.locator('dd').first()).toHaveText(`${room} containers`);
      await expect.poll(layers, { timeout: 8000 }).toEqual([...shut.filter((l) => !l.endsWith(`-${no}`)), `hold-${no}`].sort());
    }
    // Another view closes the hold, and so does the button
    await page.locator('#toggleTanks').click(); await expect(card).toBeHidden(); await page.locator('#toggleTanks').click(); await page.locator('#toggleHolds').click(); await expect(card).toBeVisible(); await page.locator('#toggleHolds').click(); await expect(card).toBeHidden();
    await page.locator('#toggleSolid').click(); await expect.poll(layers).toEqual(shut); expect(errors).toEqual([]);
  });

  test('the see-through ship is light grey, and a picked machine stands out from the others', async ({ page }) => {
    const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); await page.goto('/'); await page.waitForFunction(() => (window as any).app?.vessel?.hull?.userData?.hullRoot);
    /** How much of a machine is seen: the most solid of its parts, because a base plate may be a little clear from the start. */
    const seen = (...ids: string[]) => page.evaluate((ids) => ids.map((id) => { let most = 0; (window as any).app.vessel.objects.get(id).traverse((o: any) => { if (o.isMesh && !o.userData.halo && o.material.visible !== false) most = Math.max(most, o.material.opacity); }); return +most.toFixed(2); }), ids);
    await page.evaluate(() => (window as any).app.setMode('power')); await expect(page.locator('#toggleSolid')).toHaveAttribute('aria-pressed', 'false');
    await page.waitForFunction(() => ['dg1', 'mainEngine', 'busA'].every((id) => { let n = 0; (window as any).app.vessel.objects.get(id).traverse((o: any) => { if (o.isMesh && !o.userData.halo) n += o.geometry.attributes.position.count; }); return n > 1000; }), null, { timeout: 30_000 });
    // No colour in the hull, and never more than a fifth of it in the way of the view
    const hull = await page.evaluate(() => { const out: number[][] = []; (window as any).app.vessel.hull.userData.twinIsland.group.traverse((o: any) => { const u = o.isMesh && o.visible && o.material.uniforms; if (u?.base && u.rim) out.push([u.color.value.r, u.color.value.g, u.color.value.b, u.base.value]); }); return out; });
    expect(hull.length).toBeGreaterThan(10); for (const [r, g, b, a] of hull) { expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(.12); expect(a).toBeLessThanOrEqual(.2); }
    await page.evaluate(() => (window as any).app.select('')); await expect.poll(() => seen('dg1', 'mainEngine', 'busA')).toEqual([1, 1, 1]);
    // Among the cables every machine stays as it is; without them the picked one stands out
    await page.evaluate(() => (window as any).app.select('dg1')); await page.waitForTimeout(400); expect(await seen('dg1', 'mainEngine', 'busA')).toEqual([1, 1, 1]);
    await page.locator('#toggleCables').click(); await expect.poll(() => seen('dg1', 'mainEngine', 'busA')).toEqual([1, .15, .15]);
    await page.evaluate(() => (window as any).app.select('mainEngine')); await expect.poll(() => seen('dg1', 'mainEngine', 'busA')).toEqual([.15, 1, .15]);
    // On the painted ship nothing fades
    await page.locator('#toggleSolid').click(); await expect.poll(() => seen('dg1', 'mainEngine', 'busA')).toEqual([1, 1, 1]); expect(errors).toEqual([]);
  });

  test('the sea climbs the ship\'s sides and foams there, and stays calm in port', async ({ page }) => {
    const errors: string[] = []; page.on('pageerror', (err) => errors.push(err.message)); page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel?.water), null, { timeout: 25_000 });
    // A minute of sea is worked out at once: the water must answer to the ship, keep within bounds, and move evenly from picture to picture
    const seen = await page.evaluate(() => {
      const v = (window as any).app.vessel, w = v.water; window.requestAnimationFrame = () => 0; const step = (dt: number, speed: number) => { w.tick(dt, speed); v.sway.tick(dt, (x: number, z: number) => w.heightAt(x, z, false), 1); w.solve(v.renderer); };
      for (let i = 0; i < 1800; i++) step(1 / 30, 9.3);
      const { nx, nz, x0, cell, out } = w.side.read(v.renderer), at = (x: number, z: number) => (Math.round(z / cell + nz / 2) * nx + Math.round((x - x0) / cell)) * 4;
      let bad = 0, high = 0; out.forEach((n: number, i: number) => { if (!Number.isFinite(n)) bad++; else if (i % 4 === 0) high = Math.max(high, Math.abs(n)); });
      const row = (z: number, from: number, to: number, k: number) => { let sum = 0, n = 0; for (let x = from; x < to; x += cell) { sum += Math.abs(out[at(x, z) + k]); n++; } return sum / n; };
      // What is drawn lies between the last two steps: where the picture looks must move on by the same way every time
      const looks: number[] = []; for (let i = 0; i < 40; i++) { step(1 / 75, 9.3); const u = w.side.uniforms.poolAt.value; looks.push(w.side.base * cell + u.x * nx * cell); } const ways = looks.slice(1).map((n, i) => n - looks[i]);
      const sea = { bad, high, beside: row(34, 80, 320, 0), away: row(60, 80, 320, 0), ahead: row(0, 404, 420, 0), foam: row(33, 80, 320, 2), wake: row(0, -60, -20, 2), least: Math.min(...ways), most: Math.max(...ways), waves: w.kelvin.value.x };
      w.setAlongside(true); step(1 / 30, 0); const port = { on: w.side.uniforms.poolAt.value.w, waves: w.kelvin.value.x }; w.setAlongside(false); return { sea, port };
    });
    const { sea, port } = seen; expect(sea.bad).toBe(0); expect(sea.high).toBeLessThanOrEqual(3); expect(sea.beside).toBeGreaterThan(0.15); expect(sea.away).toBeGreaterThan(0.05); expect(sea.ahead).toBeLessThan(0.05);
    expect(sea.foam).toBeGreaterThan(0.2); expect(sea.wake).toBeGreaterThan(0.2); expect(sea.least).toBeGreaterThan(0.11); expect(sea.most).toBeLessThan(0.14); expect(sea.waves).toBeGreaterThan(0.8);
    expect(port).toEqual({ on: 0, waves: 0 }); expect(errors).toEqual([]);
  });

  test('the ship sails through open water at its true speed, with crew, flag and rudders that stay still on a straight course', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel), null, { timeout: 25_000 });
    const read = () => page.evaluate(() => {
      const v = (window as any).app.vessel, find = (n: string) => v.scene.getObjectByName(n), box = (n: string) => { const o = find(n); o.geometry.computeBoundingBox(); return o.geometry.boundingBox; };
      const water = find('Water').geometry.attributes.position; let inside = 0;
      for (let i = 0; i < water.count; i++) if (Math.abs(water.getX(i) - 200) < 60 && Math.abs(water.getZ(i)) < 30) inside++;
      const crew = box('Seafarers');
      return { water: find('Water').material.uniforms.time.value, flag: find('Flags').material.uniforms.time.value, rudder: find('Rudder').rotation.y, inside, crew: [crew.min.x, crew.max.x], kn: (window as any).app.simEngine.shipSpeedKn, sailed: v.water.sailed, now: performance.now() / 1000, island: v.openSea.islands[4].position.x /* half-way: the first one may reach its end and start again */, boats: v.openSea.fleet.boats.length, near: ['Harbour', 'PilotBoat'].some((n) => Boolean(find(n))) };
    });
    await page.waitForFunction(() => { const o = (window as any).app.vessel.scene.getObjectByName('Seafarers'); return o.visible && o.geometry.attributes.position.count > 3; /* three points stand in until the model has loaded */ }, null, { timeout: 25_000 });
    const before = await read(); await expect.poll(async () => (await read()).water, { timeout: 30_000 }).toBeGreaterThan(before.water + 0.1); const after = await read();
    expect(after.flag).toBeGreaterThan(before.flag); expect([before.rudder, after.rudder]).toEqual([0, 0]);
    expect(after.inside).toBe(0); // no water inside the hull
    // Switching the hull off and on again in the solid look must bring back the ship's own shadow, not only that of the deck gear
    const shadows = await page.evaluate(() => {
      const { vessel: v } = (window as any).app; v.setHullSolid(false); v.setShell(false); v.setHullSolid(true); v.renderer.shadowMap.needsUpdate = false; v.setShell(true);
      return { redrawn: v.renderer.shadowMap.needsUpdate, bow: ['BowWave', 'BowSpray'].every((n) => v.scene.getObjectByName(n)?.visible) };
    });
    expect(shadows).toEqual({ redrawn: true, bow: true });
    expect(after.crew[0]).toBeLessThan(5); expect(after.crew[1]).toBeGreaterThan(390);
    // Under way from the start: metres sailed are knots x 0.5144 x seconds, the islands pass at the same speed, and the count of metres starts again unseen
    expect(after.near).toBe(false); expect(after.boats).toBeGreaterThanOrEqual(3); expect(after.kn).toBeGreaterThan(17);
    const from = await read(); await page.waitForTimeout(3000); const to = await read(); expect(to.rudder).toBe(0); const way = (to.sailed - from.sailed) / (to.now - from.now);
    expect(way / (to.kn * 0.5144)).toBeGreaterThan(0.93); expect(way / (to.kn * 0.5144)).toBeLessThan(1.07); expect(from.island - to.island).toBeCloseTo(to.sailed - from.sailed, 1);
    const jump = await page.evaluate(() => {
      const v = (window as any).app.vessel, w = v.water, g = v.renderer.getContext(), W = g.drawingBufferWidth, H = g.drawingBufferHeight;
      const shot = (sailed: number) => { w.sailed = sailed; w.tick(0, w.speed); v.renderer.render(v.scene, v.camera); const a = new Uint8Array(W * H * 4); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, a); return a; };
      const change = (a: Uint8Array, b: Uint8Array) => a.reduce((n, x, i) => n + (Math.abs(x - b[i]) > 25 ? 1 : 0), 0) / a.length;
      return { wrap: change(shot(7999.995), shot(8000.005)), sail: change(shot(3000), shot(3003)) };
    });
    expect(jump.wrap).toBeLessThan(0.002); expect(jump.sail).toBeGreaterThan(jump.wrap * 3);
    expect(errors).toEqual([]);
  });

  test('the equipment viewer opens from the list and from a machine', async ({ page }) => {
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

    // 1. The list opens the equipment viewer with every model, pulls one apart and focuses on a part
    await page.locator('#openUniversalCatalog').dispatchEvent('click');
    await expect(page.locator('#assemblyModal')).toBeVisible();
    const viewer = page.frameLocator('#assemblyFrame');
    await expect(viewer.locator('nav button[data-id]')).toHaveCount(143, { timeout: 15_000 });
    await expect(viewer.locator('canvas[data-ready="main_engine"]')).toBeVisible({ timeout: 30_000 });
    await viewer.locator('nav button[data-id="battery_container"]').dispatchEvent('click');
    await expect(viewer.locator('canvas[data-ready="battery_container"]')).toBeVisible({ timeout: 15_000 });
    await viewer.locator('#apart').dispatchEvent('click');
    await expect(viewer.locator('#amount')).toHaveValue('100');
    await viewer.locator('#parts button').first().dispatchEvent('click');
    await expect(viewer.locator('#focus')).toBeVisible();
    if (ARTIFACT_DIR) await snap(cdp, 'qa_02_equipment_viewer.png');
    await page.locator('#assemblyClose').dispatchEvent('click');

    // 2. A selected machine, and a breaker, open on their own model; the small galley appliances have none
    for (const [id, model] of [['ventFan', 'engine_room_fan'], ['gb1', 'hv_switchboard'], ['fire1Feed', 'fire_pump']]) {
      await page.evaluate((id) => (window as any).app.select(id), id);
      await page.locator('#openLiveTeardown').dispatchEvent('click');
      await expect(viewer.locator(`canvas[data-ready="${model}"]`)).toBeVisible({ timeout: 30_000 });
      await page.locator('#assemblyClose').dispatchEvent('click');
    }
    await page.evaluate(() => (window as any).app.select('galleySmall'));
    await expect(page.locator('#openLiveTeardown')).toHaveCount(0);

    // 3. The simulator stays intact behind the closed dialog
    await expect(page.locator('#assemblyModal')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('opens clean, and three modes, nine groups and the diagram lead to every machine', async ({ page }) => {
    test.setTimeout(150_000);
    const errors: string[] = [], models = new Set<string>();
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('request', (r) => { if (r.url().includes('/models/ship/')) models.add(r.url()); });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel?.hull?.userData?.hullRoot), null, { timeout: 25_000 });

    // At first: the ship, nine names and three buttons. No machinery inside the hull, cables or tanks have been made yet
    await expect(page.locator('#modeStart button')).toHaveCount(3); await expect(page.locator('#leftPanel')).toHaveCSS('opacity', '0'); await expect(page.locator('#details')).toBeHidden();
    await expect(page.locator('.group-label:visible')).toHaveCount(9);
    const made = () => page.evaluate(() => { const v = (window as any).app.vessel; return { cables: Boolean(v.cables), tanks: Boolean(v.hull.userData.tanks), engine: v.objects.get('mainEngine').visible }; });
    expect(await made()).toEqual({ cables: false, tanks: false, engine: false });
    expect([...models].some((m) => /main_engine|diesel_generator/.test(m))).toBe(false); const atStart = models.size;

    // The nine groups hold each machine of the network once, and every feeder breaker can be reached from its group
    const plan = await page.evaluate(async () => {
      const path = '/src/core/', { GROUPS } = await import(/* @vite-ignore */ path + 'groups.ts'), { equipment } = await import(/* @vite-ignore */ path + 'network.ts');
      return { groups: GROUPS.length, members: GROUPS.flatMap((g: any) => g.members).sort(), machines: equipment.map((e: any) => e.id).sort() };
    });
    expect(plan.groups).toBe(9); expect(plan.members).toEqual(plan.machines);

    // Bridge mode loads only its own machines and shows no cables
    await page.locator('#modeStart [data-mode="bridge"]').click(); await expect(page.locator('#groups .group')).toHaveCount(4); await expect(page.locator('#modeStart')).toBeHidden();
    await expect.poll(() => models.size, { timeout: 25_000 }).toBeGreaterThan(atStart);
    expect([...models].some((m) => /main_engine/.test(m))).toBe(false); expect(await made()).toMatchObject({ cables: false, engine: false });

    // Power mode: all groups, with cables. One group is open at a time
    await page.locator('#modeTabs [data-mode="power"]').click(); await expect(page.locator('#groups .group')).toHaveCount(9);
    await expect.poll(made, { message: 'cables and engine are shown with the next picture' }).toMatchObject({ cables: true, engine: true });
    await page.locator('#groups [data-open-group="emergency"]').click(); await page.locator('#groups [data-open-group="generation"]').click(); await expect(page.locator('.group-body')).toHaveCount(1);
    await page.getByRole('button', { name: 'Start Diesel generator 2' }).click(); await expect(page.locator('[data-live="src:dg2"]')).toContainText('% load', { timeout: 25_000 });
    await expect(page.getByRole('switch', { name: 'Diesel generator 2, breaker' })).toHaveAttribute('aria-checked', 'true');
    const missing = await page.evaluate(async () => {
      const { setOpenGroup } = (window as any).app, path = '/src/core/', { GROUPS } = await import(/* @vite-ignore */ path + 'groups.ts'), { connections } = await import(/* @vite-ignore */ path + 'network.ts'), found = new Set<string>();
      for (const g of GROUPS) { setOpenGroup(g.id); document.querySelectorAll<HTMLElement>('#groups [data-breaker]').forEach((b) => found.add(b.dataset.breaker!)); } setOpenGroup(null);
      return connections.filter((c: any) => c.breaker && !found.has(c.id)).map((c: any) => c.id);
    });
    expect(missing).toEqual([]);

    // The diagram: nine groups, then one group, then a machine, each with a real mouse click
    await page.locator('[data-view="schematic"]').click(); await expect(page.locator('.overview-group')).toHaveCount(9);
    await page.locator('.overview-group[data-open-group="reefers"]').click(); await expect(page.locator('#diagramGroup')).toHaveText('Reefer supply'); await expect(page.locator('#groups .group.open .group-name')).toHaveText('Reefer supply');
    await page.locator('#schematicHost .diagram-node[data-select="reeferUnitA"]').click(); await expect(page.locator('#inspector h2')).toHaveText('Reefers A');
    await page.locator('#diagramGroups').click(); await expect(page.locator('.overview-group')).toHaveCount(9);

    // Back to the whole ship
    await page.locator('#modeTabs [data-mode=""]').click(); await page.locator('[data-view="vessel"]').click(); await expect(page.locator('#modeStart')).toBeVisible(); await expect(page.locator('#leftPanel')).toHaveCSS('opacity', '0');
    expect(errors).toEqual([]);
  });

  test('in port, the shore supply can be followed from the substation to Bus A, and the ship can change over and back', async ({ page }) => {
    const errors: string[] = [], files: string[] = []; page.on('pageerror', (err) => errors.push(err.message)); page.on('request', (r) => files.push(r.url()));
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel?.hull?.userData?.hullRoot), null, { timeout: 25_000 });
    const quayLoaded = () => files.some((f) => /\/port(-[\w-]+)?\.(ts|js)/.test(f) && !/core\/port/.test(f));
    expect(quayLoaded()).toBe(false);
    // At sea the shore supply is out of reach
    expect(await page.evaluate(() => { const { app } = window as any; app.toggleBreaker('shoreBreaker'); app.toggleSource('shore'); const s = app.getState(); return [s.running.shore, s.closed.shoreBreaker]; })).toEqual([false, false]);

    const sw = page.locator('#shipStateSlot'); await sw.getByRole('button', { name: 'In port' }).click();
    await page.waitForFunction(() => (window as any).app.vessel.port?.group.visible); expect(quayLoaded()).toBe(true);
    const plant = () => page.evaluate(() => { const { app } = window as any, s = app.getState(), e = app.simEngine; return { live: app.getLive().has('busA') && app.getLive().has('busB'), shore: s.closed.shoreBreaker, engines: s.running.mainEngine || s.running.mainEngine2, diesels: ['dg1', 'dg2', 'dg3', 'dg4'].filter((id) => s.closed[`gb${id[2]}`]).length, knots: e.shipSpeedKn, blackout: e.alarms.some((a: any) => a.code === 'BLACKOUT') }; });
    expect(await plant()).toEqual({ live: true, shore: true, engines: false, diesels: 0, knots: 0, blackout: false });

    // The port opens in daylight, with its map; X-ray opens the quay, and turning it off brings the daylight back
    await page.evaluate(() => (window as any).app.vessel.harbour.ready); const xray = page.locator('#toggleXray'), look = () => page.evaluate(() => { const v = (window as any).app.vessel; return [v.xray, v.port.shows('drains'), v.port.clear.visible, v.port.day.visible]; });
    await expect(xray).toHaveAttribute('aria-pressed', 'false'); expect(await look()).toEqual([false, false, false, true]);
    await xray.click(); expect(await look()).toEqual([true, true, true, false]); await xray.click(); expect(await look()).toEqual([false, false, false, true]);
    // Two photos and one outline file, under 2 MB together; nothing of ours stands in the water or on the ship
    const port = await page.evaluate(async () => { const h = (window as any).app.vessel.harbour, sizes = await Promise.all(['near.webp', 'far.webp', 'port-map.json'].map(async (n) => (await (await fetch(`${document.baseURI}port/${n}`)).arrayBuffer()).byteLength)); return { bytes: sizes.reduce((a, b) => a + b, 0), stacks: h.stacks.length, front: Math.max(...h.stacks.map((s: any) => s.z)), drawn: h.group.children.length }; });
    expect(port.bytes).toBeLessThan(2e6); expect(port.stacks).toBeGreaterThan(1000); expect(port.front).toBeLessThan(-60); expect(port.drawn).toBeLessThan(25);

    // Every stop on the way has its own button, and each one is selected in turn
    await page.evaluate(() => { const { app } = window as any; app.setMode('power'); app.select('portGrid'); });
    const stops = page.locator('#inspector [data-follow]'); await expect(stops).toHaveCount(6);
    for (const id of ['portSub', 'quaySocket', 'shoreCables', 'shore', 'busA']) { await page.locator(`#inspector [data-follow="${id}"]`).click(); await expect(page.locator(`#inspector [data-follow="${id}"]`)).toHaveAttribute('aria-current', 'step'); }
    // Following the supply opens the quay by itself
    await expect(xray).toHaveAttribute('aria-pressed', 'true'); await xray.click(); await expect(xray).toHaveAttribute('aria-pressed', 'false');

    // Faster than real time: to the ship's generators and back, without losing the boards
    const change = () => page.evaluate(() => { const { app } = window as any; app.toggleSource('shore'); let dark = 0; for (let i = 0; i < 150; i++) { app.simEngine.step(0.1, app.getState()); if (!app.simEngine.buses.busA.live) dark++; } app.refresh(); return dark; });
    expect(await change()).toBe(0); expect(await plant()).toMatchObject({ live: true, shore: false, diesels: 2, blackout: false });
    // The interlock holds: shore and generators never feed the board together, and a moored ship does not start its main engines
    await page.evaluate(() => { const { app } = window as any; app.toggleBreaker('shoreBreaker'); app.toggleSource('mainEngine'); }); expect(await plant()).toMatchObject({ shore: false, engines: false });
    expect(await change()).toBe(0); expect(await plant()).toMatchObject({ live: true, shore: true, diesels: 0, blackout: false });

    // Losing the shore supply: the ship's own generators bring back every board, the emergency one included
    const lost = await page.evaluate(() => { const { app } = window as any; app.toggleBreaker('shoreBreaker'); for (let i = 0; i < 900; i++) app.simEngine.step(0.1, app.getState()); app.refresh(); return ['busA', 'busB', 'lvBusA', 'lvBusB', 'eBus'].filter((b) => !app.getLive().has(b)); });
    expect(lost).toEqual([]);

    await sw.getByRole('button', { name: 'At sea' }).click(); expect(await plant()).toMatchObject({ live: true, shore: false, engines: true });
    expect(await page.evaluate(() => { const v = (window as any).app.vessel; return [v.port.group.visible, v.scene.getObjectByName('LongBeach').visible, v.openSea.group.visible]; })).toEqual([false, false, true]); expect(errors).toEqual([]);
  });

  test('containers go from the ship to the yard and back without touching anything or getting lost', async ({ page }) => {
    const errors: string[] = []; page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel?.hull?.userData?.hullRoot), null, { timeout: 25_000 });
    await page.evaluate(async () => { await (window as any).app.setBerth('port'); await (window as any).app.vessel.harbour.ready; });
    // Hours of work of all three teams, so that every container goes ashore and comes back
    const run = await page.evaluate(() => {
      const h = (window as any).app.vessel.harbour, works = h.works as any[], faults: Record<string, unknown> = {}, first = (what: string, ...at: unknown[]) => { faults[what] ??= at; }, was = new Map<any, number[]>(); h.rate = 0;
      const all = works.flatMap((w) => w.loads), start = works[0].time, moved = works.map((w) => w.moved), ashore = works.map(() => 0), rolled = works.map(() => 0), lamps: [number, number][] = [], m = h.group.getObjectByName('LampPosts').instanceMatrix.array; for (let i = 0; i < m.length; i += 16) lamps.push([m[i + 12], m[i + 14]]); for (const x of [-10, 160, 270, 390]) lamps.push([x, -74.9]);
      const near = h.stacks.filter((s: any) => s.x > -10 && s.x < 395 && s.z > -245), parked = h.trucks.filter((s: any) => s.z > -245), cranes = h.yardCranes.filter((s: any) => s.z > -245);
      /** Corners and middles of a truck: trailer and tractor. */
      const outline = (c: any) => [[c.trailer, 6.2], [c.tractor, 2.7]].flatMap(([p, long]) => [-1, 0, 1].flatMap((e) => [-1.3, 1.3].map((s) => [p.x + Math.cos(p.turn) * e * long + Math.sin(p.turn) * s, p.z - Math.sin(p.turn) * e * long + Math.cos(p.turn) * s])));
      const inside = ([x, z]: number[], c: any) => [[c.trailer, 6.2], [c.tractor, 2.7]].some(([p, long]) => { const a = x - p.x, b = z - p.z; return Math.abs(a * Math.cos(p.turn) - b * Math.sin(p.turn)) < long && Math.abs(a * Math.sin(p.turn) + b * Math.cos(p.turn)) < 1.3; });
      for (let k = 0; works[0].time - start < 6500; k++) {
        for (const w of works) w.step(0.05); if (k % 6) continue; const t = Math.round(works[0].time), trucks = works.flatMap((w) => w.trucks), outlines = trucks.map(outline);
        works.forEach((w, i) => {
          const { quay } = w.site, held = (by: string) => w.loads.filter((l: any) => l.holder === by).length; ashore[i] = Math.max(ashore[i], held('yard')); rolled[i] = Math.max(rolled[i], Math.abs(w.quay.roll.at - w.site.ship[0].x));
          if (held('quayCrane') !== Number(!!w.quay.load) || held('yardCrane') !== Number(!!w.yard.load) || held('truck') !== w.trucks.filter((c: any) => c.load).length) first('lost or doubled', i, t);
          if (Math.abs(w.quay.roll.v) > 0 && (w.quay.load || w.quay.low < 5)) first('rolls with a load', i, t);
          for (const l of w.loads) { const p = was.get(l); if (p && Math.hypot(l.x - p[0], l.h - p[1], l.z - p[2]) > 2.6) first('jumped', i, t, l.holder); was.set(l, [l.x, l.h, l.z]); }
          for (const a of w.loads) if (!['ship', 'yard'].includes(a.holder)) for (const b of all) if (a !== b && Math.abs(Math.sin(a.turn)) < 0.05 && Math.abs(Math.sin(b.turn)) < 0.05 && Math.abs(a.x - b.x) < 12.1 && Math.abs(a.z - b.z) < 2.4 && Math.abs(a.h - b.h) < 2.58) first('one container in another', i, t);
          for (const [name, c, top] of [['quay crane', w.quay, (a: number, b: number) => w.site.shipTop(w.quay.roll.at, a, b)], ['yard crane', w.yard, () => 0]] as [string, any, (a: number, b: number) => number][]) {
            const z = c.trolley.at, x = c.roll.at; if (c.low < 0 || c.low < top(z - 1.22, z + 1.22) - 0.03 || (name === 'quay crane' && c.low < quay.beam[2] && z + 1.05 > quay.beam[0] && z - 1.05 < quay.beam[1])) first(`${name} hits something`, i, t, z, c.low);
            for (const o of trucks) { const a = o.trailer, b = o.tractor, full = o.load ? 4.05 : 1.44; if ((c.low < full && Math.abs(a.x - x) < 12 && Math.abs(a.z - z) < 2.4) || (c.low < 3.3 && Math.abs(b.x + Math.cos(b.turn) * 1.13 - x) < 7.46 && Math.abs(b.z - z) < 2.4)) first(`${name} hits a truck`, i, t); }
          }
        });
        outlines.forEach((o, i) => { for (const p of o) {
          const [x, z] = p; if (trucks.some((c, j) => j !== i && inside(p, c))) first('two trucks in one place', t, i, x, z);
          if (near.some((s: any) => Math.abs(x - s.x) < 6.1 && Math.abs(z - s.z) < 1.22) || all.some((l: any) => l.holder === 'yard' && l.h === 0 && Math.abs(x - l.x) < 6.1 && Math.abs(z - l.z) < 1.22)) first('truck in a stack', t, i, x, z);
          if (parked.some((s: any) => Math.abs(x - s.x - Math.cos(s.heading) * 1.4) < 8.6 && Math.abs(z - s.z) < 1.3)) first('truck in a parked truck', t, i, x, z);
          if (cranes.some((s: any) => Math.abs(x - s.x) < 4.9 && Math.abs(Math.abs(z - s.z) - 12.4) < 0.95)) first('truck in a yard crane', t, i, x, z);
          if (lamps.some(([a, b]) => Math.hypot(x - a, z - b) < 0.6) || (x > 33 && x < 71 && z > -100 && z < -82)) first('truck in a lamp post or building', t, i, x, z);
          if ([...works.map((w) => w.quay.roll.at), 40].some((a) => Math.abs(x - a) < 13.2 && Math.abs(Math.abs(z + 52.9) - 15) < 1)) first('truck in a quay crane', t, i, x, z);
        } });
      }
      return { faults, all: works.map((w) => w.loads.length), ashore, rolled, hourly: works.map((w, i) => Math.round((w.moved - moved[i]) / (w.time - start - 0) * 3600 * 10) / 10), moved: works.map((w, i) => w.moved - moved[i]) };
    });

    expect(run.faults).toEqual({}); expect(run.ashore).toEqual(run.all); run.moved.forEach((n, i) => expect(n).toBeGreaterThan(run.all[i] * 2)); expect(run.rolled.map(Math.round)).toEqual([15, 0, 15]);
    // Four times faster, and in the X-ray look the outlines stand where the machines are
    const fast = page.locator('#togglePortSpeed'); await fast.click(); await expect(fast).toHaveAttribute('aria-pressed', 'true'); expect(await page.evaluate(() => (window as any).app.vessel.harbour.rate)).toBe(4);
    await fast.click(); expect(await page.evaluate(() => (window as any).app.vessel.harbour.rate)).toBe(1); await page.locator('#toggleXray').click();
    await expect.poll(() => page.evaluate(() => { const v = (window as any).app.vessel; v.port.follow(v.harbour.works); return v.port.drawn.filter((g: any) => g.name === 'crane').map((g: any, i: number) => Math.round(g.matrix.elements[12] + 190 * g.matrix.elements[0] - v.harbour.works[i].quay.roll.at)); })).toEqual([0, 0, 0]);
    await page.locator('#toggleXray').click();
    // Back at sea the cargo is complete
    const gone = () => page.evaluate(() => { const v = (window as any).app.vessel; let n = 0; v.hull.userData.hullRoot.traverse((o: any) => { if (o.isInstancedMesh) for (let i = 0; i < o.instanceMatrix.count; i++) if (o.instanceMatrix.array[i * 16] === 0 && o.instanceMatrix.array[i * 16 + 5] === 0 && o.instanceMatrix.array[i * 16 + 10] === 0) n++; }); return [n, v.harbour.works.flatMap((w: any) => w.loads).filter((l: any) => l.holder !== 'ship').length]; });
    const [holes, ashore] = await gone(); expect(holes).toBe(ashore); expect(ashore).toBeGreaterThan(0);
    await page.evaluate(() => (window as any).app.setBerth('sea')); expect((await gone())[0]).toBe(0); expect(errors).toEqual([]);
  });

  test('instruments follow the ship, and each signal can be followed to the screen', async ({ page }) => {
    test.setTimeout(150_000);
    const errors: string[] = []; page.on('pageerror', (err) => errors.push(err.message)); page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    const models = new Set<string>(); page.on('request', (r) => { const m = /models\/ship\/(\w+)\.glb/.exec(r.url()); if (m) models.add(m[1]); });
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.instruments), null, { timeout: 25_000 });
    await page.evaluate(() => (window as any).app.setMode('automation')); await page.waitForTimeout(500); expect(models.has('radar_level')).toBe(false); // loaded only when shown
    const card = page.locator('#instrumentCard'), inspector = page.locator('#inspector'), value = page.locator('#deviceValue');
    await page.locator('#toggleInstruments').click(); await expect(card.locator('[data-device]')).toHaveCount(38); await page.waitForFunction(() => (window as any).app.vessel.instruments?.group.visible);
    await page.evaluate(() => (window as any).app.vessel.instruments.ready); expect(models.has('radar_level')).toBe(true);
    // Every one has a place on the ship, a drawing and a model to open
    const all = await page.evaluate(() => { const { app } = window as any; return [...document.querySelectorAll<HTMLElement>('#instrumentCard [data-device]')].map((b) => { const id = b.dataset.device!; app.select(id); return { id, box: app.vessel.instruments.boxes.has(id), drawn: document.querySelectorAll('.device-drawing').length, open: !!document.querySelector('#openDevice') }; }); });
    for (const d of all) expect(d, d.id).toMatchObject({ box: true, drawn: ['ECR-1', 'BR-1'].includes(d.id) ? 0 : 1, open: true }); // these show their screens instead

    // The oil pressure, step by step to the cabinet: the current in the cable is the pressure in another form
    await card.locator('[data-device="PT-101"]').click(); await expect(inspector.locator('h2')).toHaveText('Lube oil pressure, port engine'); await expect(value).toHaveText('4.2 bar');
    const steps = inspector.locator('[data-step]'); await expect(steps).toHaveCount(7); await expect(inspector.locator('[data-step-value="JB-1"]')).toHaveText('10.7 mA');
    await inspector.locator('[data-step="JB-1"]').click(); await expect(inspector.locator('h2')).toHaveText('Junction box, port side'); await expect(steps).toHaveCount(7);
    await inspector.locator('[data-step="SC-1"]').click(); await expect(inspector.locator('[data-step-value="SC-1"]')).toHaveText('4.2 bar'); await expect(steps.nth(3)).toHaveAttribute('aria-current', 'step');
    // A fuel tank has the safety barrier on its way, and reads what the tank list reads
    await card.locator('[data-device="LT-302"]').click(); await expect(steps).toHaveCount(8); await expect(inspector.locator('[data-step="SB-1"]')).toHaveCount(1);

    // The readings follow the plant
    const r = await page.evaluate(() => {
      const { app } = window as any, i = app.instruments, state = app.getState(), live = app.getLive(), run = (on: Set<string>) => { for (let k = 0; k < 600; k++) i.step(0.1, state, on); }, without = (...ids: string[]) => new Set<string>([...live as Set<string>].filter((x) => !ids.includes(x)));
      run(live); const level = Math.abs(i.value['LT-301'] - app.tanks.percent('foService')) < 0.01, flow = Math.abs(i.value['FT-401'] - app.tanks.burn) < 0.01, hot = i.value['TE-211'];
      run(without('lubePump1', 'lubePump2')); const noOil = [i.value['PT-101'], i.mA('PT-101')], low = i.odd('PT-101');
      run(without('eRadio')); const dead = [i.shown('PT-101'), i.shown('PI-101'), i.mA('PT-101')];
      state.running.mainEngine = false; run(live); const cooled = i.value['TE-211']; app.tanks.volume.bilgeWell = app.tanks.capacity.bilgeWell * 0.8; run(live); const bilge = i.shown('LS-321'); app.reset(); return { level, flow, hot, noOil, low, dead, cooled, bilge };
    });
    expect(r).toMatchObject({ level: true, flow: true, low: true, bilge: 'High' }); expect(r.noOil[0]).toBeLessThan(0.05); expect(r.noOil[1]).toBeCloseTo(4, 1);
    expect(r.dead).toEqual(['No signal', '4.2 bar', 0]); expect(r.hot).toBeGreaterThan(250); expect(r.cooled).toBeLessThan(60);

    // From a tank to its instrument, into the model, and out again
    await page.evaluate(() => (window as any).app.select('foService')); await inspector.locator('[data-device="LT-301"]').click(); await expect(inspector.locator('h2')).toHaveText('Level in the fuel service tank');
    await page.locator('#openDevice').click(); await expect(page.frameLocator('#assemblyFrame').getByRole('heading', { name: 'Radar level transmitter' }).first()).toBeVisible({ timeout: 25_000 }); await page.locator('#assemblyClose').click();
    await page.locator('#toggleTanks').click(); await expect(card).toBeHidden(); await expect(page.locator('#tankCard')).toBeVisible(); await expect(page.locator('#toggleInstruments')).toHaveAttribute('aria-pressed', 'false'); expect(errors).toEqual([]);
  });

  test('starters, the PLC and the control room follow the ship', async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = []; page.on('pageerror', (err) => errors.push(err.message)); page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.control), null, { timeout: 25_000 });
    await page.evaluate(() => (window as any).app.setMode('automation')); await page.locator('#toggleInstruments').click(); await page.waitForFunction(() => (window as any).app.vessel.instruments?.group.visible);
    const card = page.locator('#instrumentCard'), value = page.locator('#deviceValue'), art = page.locator('.device-drawing');
    // Start the second pump by hand: star first, then delta
    await card.locator('[data-device="ST-2"]').click(); await expect(value).toHaveText('Stopped'); await page.locator('#starterButton').click(); await expect(value).toHaveText('Starting in star'); await expect(art).toHaveClass(/k3-on/); await expect(art).not.toHaveClass(/k2-on/);
    await expect(value).toHaveText('Running', { timeout: 15_000 }); await expect(art).toHaveClass(/k2-on/); await expect(art).not.toHaveClass(/k3-on/); await expect(page.locator('#starterButton')).toHaveText('Stop');
    await card.locator('[data-device="ECR-1"]').first().click(); await expect(page.locator('.console-screens canvas')).toHaveCount(3);

    // The PLC, faster than real time
    const r = await page.evaluate(() => {
      const { app } = window as any, { control, instruments, simEngine } = app;
      const run = (seconds: number, stop = () => false) => { let t = 0; while (t < seconds && !stop()) { instruments.step(0.1, app.getState(), app.getLive()); control.step(0.1, app.getState(), app.getLive(), () => app.refresh()); t += 0.1; } return t; };
      const codes = () => simEngine.alarms.map((a: any) => a.code), second = () => !!app.getState().closed.lubePump2Feed;
      app.reset(); run(20); const calm = [codes().includes('LO-PRESS'), second()], valve = control.valve;
      simEngine.lubePumpWear = 0.48; run(60, () => codes().includes('LO-PRESS')); const early = second(), waited = run(20, second), pressure = (run(20), instruments.value['PT-101']), alarm = control.alarm; simEngine.acknowledgeAllAlarms(); const quiet = control.alarm;
      app.reset(); simEngine.pmsAutoStandby = false; simEngine.lubePumpWear = 0.48; run(60); const manual = [codes().includes('LO-PRESS'), second()];
      app.reset(); app.getState().running.mainEngine = false; run(200); const cold = control.valve; app.reset(); return { calm, early, waited, pressure, alarm, quiet, manual, colder: cold < valve - 0.2 };
    });
    expect(r).toMatchObject({ calm: [false, false], early: false, alarm: true, quiet: false, manual: [true, false], colder: true }); expect(r.waited).toBeGreaterThan(5); expect(r.waited).toBeLessThan(7); expect(r.pressure).toBeGreaterThan(4); expect(errors).toEqual([]);
  });

  test('drawings and piping diagrams lead to the real thing on the ship', async ({ page }) => {
    test.setTimeout(150_000);
    const errors: string[] = []; page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.instruments), null, { timeout: 25_000 });
    await page.evaluate(() => (window as any).app.setMode('automation')); await page.locator('#toggleInstruments').click(); await page.waitForFunction(() => (window as any).app.vessel.instruments?.group.visible); await page.evaluate(() => (window as any).app.vessel.instruments.ready);
    const card = page.locator('#instrumentCard'), inspector = page.locator('#inspector'), lit = () => page.evaluate(() => (window as any).app.vessel.instruments.bit.visible);
    // Every part that a wiring drawing names lights up, and the light goes out with the next device
    let parts = 0;
    for (const id of ['ST-3', 'ST-7', 'ST-4', 'ST-5']) {
      await page.evaluate((id) => (window as any).app.select(id), id); expect(await lit(), id).toBe(false);
      const bits = await inspector.locator('[data-bit]').evaluateAll((els) => [...new Set(els.map((e) => (e as SVGElement).dataset.bit!))]); expect(bits.length, id).toBeGreaterThan(0);
      for (const b of bits) { await inspector.locator(`[data-bit="${b}"]`).first().dispatchEvent('click'); await expect.poll(lit, { message: `${id} ${b}` }).toBe(true); parts++; }
    }
    expect(parts).toBeGreaterThanOrEqual(9);
    // The new starters run the pumps on the tank top
    await card.locator('[data-device="ST-7"]').click(); await page.locator('#starterButton').click(); await expect.poll(() => page.evaluate(() => (window as any).app.getLive().has('ballast'))).toBe(true);
    await inspector.locator('[data-go="motor"]').click(); await expect(inspector.locator('h2')).toHaveText('Ballast pump'); await expect(inspector.locator('.pipe-diagram .stream.moves').first()).toBeAttached();
    await inspector.locator('.pipe-diagram [data-go="wbt7P"]').click(); await expect(inspector.locator('h2')).toHaveText('Ballast tank 7, port');
    // Every symbol in every diagram leads somewhere
    const ends = await page.evaluate(() => { const { app } = window as any, all: [string, string][] = []; for (const id of ['lubePump1', 'cooling1', 'fuelPump', 'bilge']) { app.select(id); const go = [...document.querySelectorAll<SVGElement>('#inspector .pipe-diagram [data-go]')].map((e) => e.dataset.go!); for (const g of go) { app.select(''); app.select(g); all.push([g, document.querySelector('#inspector h2')?.textContent ?? '']); } } return all; });
    expect(ends.length).toBeGreaterThan(35); for (const [id, title] of ends) expect(title, id).not.toBe('');
    // A machine with several diagrams has a button for each
    await page.evaluate(() => (window as any).app.select('mainEngine')); await expect(inspector.locator('[data-pipes]')).toHaveCount(3); await inspector.locator('[data-pipes="water"]').click(); await expect(inspector.locator('.pipe-diagram')).toHaveAttribute('data-fluid', 'water');
    // The diagram also stands beside the opened machine
    await page.locator('#openLiveTeardown').click(); await expect(page.locator('#assemblySide .pipe-diagram')).toHaveCount(3); await page.locator('#assemblySide [data-go="lubePump1"]').first().click(); await expect(page.locator('#assemblyModal')).toBeHidden(); await expect(inspector.locator('h2')).toHaveText(/lube oil pump 1/i);
    // The bridge sees the alarm that the engine room raises
    await page.evaluate(() => { const { app } = window as any; app.simEngine.lubePumpWear = 0.48; }); await page.locator('#toggleInstruments').isVisible(); await page.evaluate(() => document.querySelector<HTMLElement>('#instrumentCard [data-device="BR-1"]')?.click()); await expect(page.locator('.console-screens canvas')).toHaveCount(2);
    await expect(inspector.locator('[data-step-value="BR-1"]')).toHaveText(/alarm/, { timeout: 40_000 }); expect(errors).toEqual([]);
  });

  test('high voltage and safety has something to see for every topic', async ({ page }) => {
    test.setTimeout(150_000);
    const errors: string[] = []; page.on('pageerror', (err) => errors.push(err.message)); page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    const models = new Set<string>(); page.on('request', (r) => { const m = /models\/ship\/(\w+)\.glb/.exec(r.url()); if (m) models.add(m[1]); });
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel), null, { timeout: 25_000 });
    await page.evaluate(() => (window as any).app.setMode('automation')); await page.waitForTimeout(500); expect(models.has('open_panel')).toBe(false); // loaded only when shown
    const card = page.locator('#hvCard'), inspector = page.locator('#inspector');
    await page.locator('#toggleHv').click(); await expect(card.locator('[data-exhibit]')).toHaveCount(22); await expect(page.locator('#modeTabs [data-mode="power"]')).toHaveAttribute('aria-current', 'true');
    await page.waitForFunction(() => (window as any).app.vessel.hv?.group.visible); await page.evaluate(() => (window as any).app.vessel.hv.ready);
    const topics = new Set<number>(), seen = async () => page.evaluate(() => { const v = (window as any).app.vessel.hv; return { zones: v.zones.visible, fault: v.fault.visible, marks: v.marks.visible, models: v.models.visible }; });
    for (const row of await card.locator('[data-exhibit]').all()) {
      const id = (await row.getAttribute('data-exhibit'))!; await row.click(); await expect(row).toHaveAttribute('aria-current', 'true');
      topics.add(Number(/Topic (\d+)/.exec((await inspector.locator('.facts').last().textContent())!)![1]));
      const shown = await page.evaluate((id) => ({ box: (window as any).app.vessel.hv.boxes.has(id), drawn: !!document.querySelector('#inspector .hv-drawing'), scene: !!document.querySelector('#inspector [data-play]') }), id), s = await seen();
      expect(shown.box || shown.drawn || shown.scene || s.zones || id === 'x-rules', id).toBe(true);
      expect(s, id).toEqual({ zones: id === 'x-zones', fault: id === 'x-fault', marks: id === 'x-trip', models: !['x-zones', 'x-fault', 'x-trip'].includes(id) });
    }
    expect([...topics].sort((a, b) => a - b)).toEqual(Array.from({ length: 19 }, (_, i) => i + 1));
    // The load bars are those of the running ship, and the rules lead to the machines
    await card.locator('[data-exhibit="x-load"]').click(); await expect(inspector.locator('.load-bars')).toContainText('DG 1'); await expect(inspector.locator('.load-bars')).toContainText('Off');
    await card.locator('[data-exhibit="x-rules"]').click(); await inspector.locator('.rule-card [data-go="eg"]').first().click(); await expect(inspector.locator('.rule-card')).toContainText('45 seconds');
    // Tanks and instruments take its place
    await page.locator('#toggleTanks').click(); await expect(card).toBeHidden(); expect(await page.evaluate(() => (window as any).app.vessel.hvShown)).toBe(false);
    // The panel follows the steps
    await page.evaluate(() => (window as any).app.startScene('makeSafe')); await page.waitForFunction(() => { const { player } = (window as any).app; if (player.index === 6) player.paused = true; else player.hold = 0; return player.paused; }, null, { polling: 20, timeout: 30_000 }); // stop on the step that earths the cable
    await expect(inspector.locator('.stage.done')).toHaveCount(4);
    await expect.poll(() => page.evaluate(() => { const n = (window as any).app.vessel.hv.nodes.get('x-panel'); return n.get('truck').position.z > 0.6 && n.get('lock').visible && Math.abs(n.get('blades').rotation.x) < 0.01; })).toBe(true);
    await page.locator('#sceneEnd').click(); await expect(page.locator('#toggleHv')).toHaveAttribute('aria-pressed', 'false'); expect(errors).toEqual([]);
  });

  test('the bridge opens, its screens are live and the autopilot steers', async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = []; page.on('pageerror', (err) => errors.push(err.message)); page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    const models = new Set<string>(); page.on('request', (r) => { const m = /models\/ship\/(\w+)\.glb/.exec(r.url()); if (m) models.add(m[1]); });
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel), null, { timeout: 25_000 });
    await page.evaluate(() => (window as any).app.setMode('bridge')); await page.waitForTimeout(400); expect(models.has('gyro_compass')).toBe(false); // loaded only when shown
    const card = page.locator('#bridgeCard'), inspector = page.locator('#inspector'), roof = () => page.evaluate(() => (window as any).app.vessel.roof);
    await page.locator('#toggleBridge').click(); await expect(card.locator('[data-bridge]')).toHaveCount(27);
    await page.waitForFunction(() => (window as any).app.vessel.bridgeView?.group.visible); await page.evaluate(() => (window as any).app.vessel.bridgeView.ready); await expect.poll(roof).toBe(1);
    for (const row of await card.locator('[data-bridge]').all()) {
      const id = (await row.getAttribute('data-bridge'))!; await row.click(); await expect(row).toHaveAttribute('aria-current', 'true');
      await expect(inspector.locator('.bridge-drawing, .bridge-screen'), id).toHaveCount(1); await expect(inspector.locator('.rule-card'), id).toContainText(/SOLAS|Collision|Resolution/);
      expect(await page.evaluate((id) => (window as any).app.vessel.bridgeView.boxes.has(id), id), id).toBe(true);
    }
    // The roof is back on for what stands on it, and the hull is seen through for what sits at its bottom
    await card.locator('[data-bridge="b-gps"]').click(); await expect.poll(roof).toBe(0);
    await card.locator('[data-bridge="b-echo"]').click(); await expect(page.locator('#toggleSolid')).toHaveAttribute('aria-pressed', 'false');
    await card.locator('[data-bridge="b-autopilot"]').click(); await expect(page.locator('#toggleSolid')).toHaveAttribute('aria-pressed', 'true'); await expect.poll(roof).toBe(1);
    // A new course turns the rudder, then the ship, and the rudder comes back
    const ship = () => page.evaluate(() => { const { bridge } = (window as any).app; return { heading: bridge.heading, rudder: bridge.rudder }; });
    await page.evaluate(() => { (window as any).app.bridge.course = 283; }); await expect.poll(async () => (await ship()).rudder, { timeout: 15_000 }).toBeGreaterThan(8);
    await expect.poll(() => page.evaluate(() => (window as any).app.vessel.scene.getObjectByName('Rudder').rotation.y * 180 / Math.PI), { timeout: 10_000 }).toBeGreaterThan(6); // the real rudder turns with it
    await expect.poll(async () => Math.abs((await ship()).heading - 283), { timeout: 45_000 }).toBeLessThan(0.6); expect(Math.abs((await ship()).rudder)).toBeLessThan(5);
    // In a blackout the battery keeps the chart, not the radar
    await page.evaluate(() => { const { app } = window as any; app.startScene('blackout'); }); await page.waitForFunction(() => { const { player } = (window as any).app; if (player.index === 2) player.paused = true; else player.hold = 0; return player.paused; }, null, { polling: 20, timeout: 30_000 });
    const dark = (i: string) => card.locator(`[data-bridge="${i}"] b`); await expect(dark('b-radar')).toHaveText('Off'); await expect(dark('b-ecdis')).toHaveText(''); await expect(dark('b-magnetic')).toHaveText('');
    await page.locator('#sceneEnd').click(); await expect(page.locator('#toggleBridge')).toHaveAttribute('aria-pressed', 'false'); expect(await page.evaluate(() => (window as any).app.vessel.bridgeShown)).toBe(false); expect(errors).toEqual([]);
  });

  test('the radio, the telephones and the alarms work on the ship', async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = []; page.on('pageerror', (err) => errors.push(err.message)); page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel), null, { timeout: 25_000 }); await page.evaluate(() => (window as any).app.setMode('bridge'));
    const card = page.locator('#bridgeCard'), inspector = page.locator('#inspector'), solid = page.locator('#toggleSolid'), seen = (part: string) => page.evaluate((part) => { const s = (window as any).app.vessel.bridgeView.signals; return s[part].visible ?? s[part].filter((x: any) => x.visible).length; }, part);
    await page.locator('#toggleBridge').click(); await page.waitForFunction(() => (window as any).app.vessel.bridgeView?.group.visible); await page.evaluate(() => (window as any).app.vessel.bridgeView.ready);
    for (const [area, count] of [[1, 9], [2, 10]]) {
      await card.locator(`[data-area="${area}"]`).click(); await expect(card.locator(`[data-area="${area}"]`)).toHaveAttribute('aria-pressed', 'true'); await expect(card.locator('[data-bridge]')).toHaveCount(count);
      for (const row of await card.locator('[data-bridge]').all()) {
        const id = (await row.getAttribute('data-bridge'))!; await row.click(); await expect(row).toHaveAttribute('aria-current', 'true');
        await expect(inspector.locator('.bridge-drawing'), id).toHaveCount(1); await expect(inspector.locator('.rule-card'), id).toContainText(/SOLAS|LSA/); await expect(page.locator('#openBridgeModel'), id).toBeVisible();
      }
    }
    // Inside the hull the ship is seen through; on the bridge it is not
    await card.locator('[data-bridge="b-phone"]').click(); await expect(solid).toHaveAttribute('aria-pressed', 'false'); await card.locator('[data-bridge="b-uhf"]').click(); await expect(solid).toHaveAttribute('aria-pressed', 'true');
    // The alert goes to the satellite; in a blackout the talkback is silent and the sound-powered telephone is not
    await card.locator('[data-area="1"]').click(); await card.locator('[data-bridge="b-satcom"]').click(); await expect.poll(() => seen('sky')).toBe(true); await card.locator('[data-bridge="b-vhf"]').click(); await expect.poll(() => seen('sky')).toBe(false);
    // Seven short blasts and one long
    const blasts = await page.evaluate(async () => { const { radio } = (window as any).app; radio.stage({ alarm: true }); const list: number[] = [], from = performance.now(); while (performance.now() - from < 13_000 && list.length < 8) { const b = radio.blast; if (b && list.at(-1) !== b) list.push(b); await new Promise((r) => setTimeout(r, 40)); } radio.reset(); return list; });
    expect(blasts).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    await page.evaluate(() => { const { app } = window as any; app.startScene('blackout'); }); await page.waitForFunction(() => { const { player } = (window as any).app; if (player.index === 2) player.paused = true; else player.hold = 0; return player.paused; }, null, { polling: 20, timeout: 30_000 });
    await page.evaluate(() => (window as any).app.select('b-voice')); await expect(page.locator('#bridgePill')).toHaveText('Needs no power');
    await page.evaluate(() => (window as any).app.select('b-talkback')); await expect(page.locator('#bridgePill')).toHaveText('No power'); await page.evaluate(() => (window as any).app.select('b-vhf')); await expect(page.locator('#bridgePill')).toHaveText('Working on battery');
    await page.locator('#sceneEnd').click(); expect(errors).toEqual([]);
  });

  const watch = (page: Page) => { const errors: string[] = []; page.on('pageerror', (err) => errors.push(err.message)); page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); }); return errors; };
  const LEVELS = ['8', '7', '6', '5', '4', '3', '2', '1', 'stores', 'below', 'all'];

  test('every deck lifts off, and every room can be chosen', async ({ page }) => {
    test.setTimeout(150_000); const errors = watch(page), card = page.locator('#roomsCard');
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel), null, { timeout: 25_000 }); await page.evaluate(() => (window as any).app.setMode('bridge'));
    const ship = () => page.evaluate(() => { const v = (window as any).app.vessel; return { open: v.openLevel, built: v.roomLevels, lifted: v.liftAt, radars: v.radars.visible }; });
    expect((await ship()).built).toEqual([]); // nothing of it is loaded before people ask for it
    await page.locator('#toggleRooms').click(); await expect(card).toBeVisible(); await expect.poll(async () => (await ship()).built).toEqual(['out']);
    // Two quick clicks: the camera follows the last one
    await page.evaluate(() => { const q = (s: string) => document.querySelector<HTMLElement>(s)!; q('#toggleRooms').click(); q('#toggleRooms').click(); q('#roomsCard [data-level="8"]').click(); });
    await expect.poll(() => page.evaluate(() => { const v = (window as any).app.vessel; return v.camera.position.distanceTo(v.controls.target); }), { timeout: 15_000 }).toBeLessThan(40);
    await card.locator('[data-level="8"]').click(); await expect.poll(async () => (await ship()).open).toBe(null); // the same button closes the deck again
    let rooms = 0;
    for (const [i, level] of LEVELS.entries()) {
      const button = card.locator(`[data-level="${level}"]`); await button.click(); await expect(button).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#loadingNote')).toBeHidden({ timeout: 20_000 });
      const s = await ship(); expect(s.open).toBe(level); if (level !== 'all') expect(s.built, level).toHaveLength(i + 2); await expect.poll(async () => (await ship()).lifted, level).toBe(/^\d$/.test(level) ? 1 : 0); expect((await ship()).radars, level).toBe(!/^\d$/.test(level));
      // Every piece of furniture has arrived
      expect(await page.evaluate((level) => { const v = (window as any).app.vessel.roomsView, l = v.levels.get(level); return level === 'all' || l.group.visible && l.group.children.filter((c: any) => c.isInstancedMesh && c.count > 0).length; }, level), level).toBeTruthy();
      const rows = card.locator('[data-room]'), ids = await rows.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.room!)); expect(ids.length, level).toBeGreaterThan(2);
      if (level === 'all') break; rooms += ids.length;
      for (const id of ids) { await card.locator(`[data-room="${id}"]`).click(); await expect(card.locator(`[data-room="${id}"]`), id).toHaveAttribute('aria-current', 'true'); await expect(page.locator('#inspector h2').first(), id).toHaveText((await card.locator(`[data-room="${id}"] span`).textContent())!); }
    }
    expect(rooms).toBe(await page.evaluate(() => (window as any).app.ROOMS.length));
    // A room leads to its machines and models, the lift buttons to the bridge, and everything closes again
    await page.evaluate(() => (window as any).app.openRoom('r-galley')); await expect(page.locator('#inspector [data-model]')).toHaveCount(4); await page.locator('#inspector [data-go="galley440"]').click(); await expect(page.locator('#toggleRooms')).toHaveAttribute('aria-pressed', 'true');
    await card.locator('[data-level="bridge"]').click(); await expect(page.locator('#toggleBridge')).toHaveAttribute('aria-pressed', 'true'); await expect(card).toBeHidden(); await expect.poll(async () => (await ship()).lifted).toBe(0);
    expect(errors).toEqual([]);
  });

  test('all safety equipment stands on board, with its rule, and opens in the viewer', async ({ page }) => {
    test.setTimeout(150_000); const errors = watch(page), card = page.locator('#roomsCard'), viewer = page.frameLocator('#assemblyFrame');
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel), null, { timeout: 25_000 }); await page.evaluate(() => (window as any).app.setMode('bridge'));
    await page.locator('#toggleSafety').click(); const ids = await card.locator('[data-safety]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.safety!)); expect(ids).toHaveLength(19);
    for (const id of ids) {
      await card.locator(`[data-safety="${id}"]`).click(); await expect(card.locator(`[data-safety="${id}"]`), id).toHaveAttribute('aria-current', 'true'); await expect(page.locator('#inspector .rule-card'), id).toContainText(/SOLAS|FSS|LSA/);
      const model = await page.evaluate((id) => (window as any).app.SAFETY.find((s: any) => s.id === id).model, id);
      await page.locator('#inspector [data-model]').dispatchEvent('click'); await expect(viewer.locator(`canvas[data-ready="${model}"]`), id).toBeVisible({ timeout: 30_000 }); await page.locator('#assemblyClose').dispatchEvent('click');
    }
    await page.locator('#toggleSafety').click(); await expect(card).toBeHidden(); expect(errors).toEqual([]);
  });

  for (const [id, steps] of [['engineFire', 15], ['abandonShip', 10], ['flooding', 8]] as const) test(`the ${id} scene plays on the ship, stops and plays again`, async ({ page }) => {
    test.setTimeout(150_000); const errors = watch(page), drill = () => page.evaluate(() => { const { drill, vessel, player } = (window as any).app; return { fire: drill.fire, gas: drill.gas, shut: drill.shut, down: drill.down, jackets: drill.jackets, on: drill.on, drawn: vessel.drillShown && vessel.drills?.group.visible, done: player.done }; });
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel), null, { timeout: 25_000 });
    await page.locator('#openScenes').click(); await page.locator(`#scenesMenu [data-scene="${id}"]`).click(); await expect(page.locator('#sceneStep')).toHaveText(`1 of ${steps}`); await expect.poll(async () => (await drill()).drawn, { timeout: 20_000 }).toBe(true);
    if (id === 'engineFire') await expect.poll(async () => (await drill()).fire).toBeGreaterThan(0.3);
    // Captions are read faster here, but each one still waits for what it describes
    await page.evaluate(() => { const { player } = (window as any).app; (window as any).hurry = setInterval(() => { player.hold = Math.min(player.hold, 1); }, 50); });
    await expect(page.locator('#sceneStep')).toHaveText('Finished', { timeout: 100_000 }); const end = await drill();
    expect(end).toMatchObject(id === 'engineFire' ? { fire: 0, gas: 1, shut: 1, done: true } : id === 'abandonShip' ? { down: 1, jackets: true, done: true } : { done: true });
    await page.locator('#scenePause').click(); await expect(page.locator('#sceneStep')).toHaveText(`1 of ${steps}`); expect(await drill()).toMatchObject({ gas: 0, down: 0, done: false });
    await page.locator('#sceneEnd').click(); await expect(page.locator('#sceneBar')).toBeHidden(); expect(await drill()).toMatchObject({ on: false, drawn: false }); expect(await page.evaluate(() => { const v = (window as any).app.vessel; return [v.roomsShown, v.bridgeShown, v.hull.getObjectByName('Lifeboats').visible]; })).toEqual([false, false, true]);
    expect(errors).toEqual([]);
  });

  test('water in a hold stays between its bulkheads and below the sea, and the watertight doors close first', async ({ page }) => {
    test.setTimeout(120_000); const errors = watch(page); await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel), null, { timeout: 25_000 });
    await page.evaluate(() => { const { startScene, player } = (window as any).app; startScene('flooding'); player.hold = 1; });
    await page.waitForFunction(() => (window as any).app.vessel.drills?.boatsReady); expect(await page.evaluate(() => (window as any).app.drill.doorsShut)).toBe(false);
    // What is drawn, measured in metres from the stern and the keel
    const water = () => page.evaluate(() => {
      const { vessel, drill, player } = (window as any).app, bottom: number[] = [], top: number[] = [], x: number[] = [], v = vessel.drills.flooded; vessel.scene.updateMatrixWorld(true);
      if (v.visible) for (const { mesh } of vessel.drills.layers) if (mesh.visible) { const g = mesh.geometry; g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(mesh.matrixWorld); x.push(b.min.x * 4 + 200, b.max.x * 4 + 200); bottom.push(b.min.y * 4 + 15.5); top.push(b.max.y * 4 + 15.5); }
      return { step: player.index, flood: drill.flood, shut: drill.doorsShut, hold: !!vessel.hold, x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...bottom), y1: Math.max(...top) };
    });
    await page.evaluate(() => { const { player } = (window as any).app; setInterval(() => { player.hold = Math.min(player.hold, 1.5); }, 50); });
    await expect.poll(async () => (await water()).flood, { timeout: 20_000, intervals: [100] }).toBeGreaterThan(0.02); const first = await water(); expect(first.hold).toBe(true); expect(first.y1).toBeLessThan(8);
    await expect.poll(async () => { const w = await water(); if (w.step > 2) expect(w.shut).toBe(true); return w.flood; }, { timeout: 80_000 }).toBe(1);
    const full = await water(); expect(full.x0).toBeGreaterThan(244.1); expect(full.x1).toBeLessThan(262); expect(full.y0).toBeGreaterThan(2); expect(full.y1).toBeCloseTo(15.5, 1); expect(full.y1).toBeGreaterThan(first.y1 + 5);
    await page.evaluate(() => (window as any).app.endScene()); expect(await page.evaluate(() => { const { drill, vessel } = (window as any).app; return [drill.flood, drill.leak, drill.doorsShut, !!vessel.hold, vessel.drills.group.visible]; })).toEqual([0, false, true, false, false]);
    expect(errors).toEqual([]);
  });

  test('every scene plays to its end by itself, and its captions are true', async ({ page }) => {
    test.setTimeout(150_000);
    const errors: string[] = []; page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('/'); await page.waitForFunction(() => Boolean((window as any).app?.vessel), null, { timeout: 25_000 });
    await page.locator('#openScenes').click(); await expect(page.locator('#scenesMenu [data-scene]')).toHaveCount(24);
    const ids = await page.locator('#scenesMenu [data-scene]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.scene!));
    await page.locator('[data-scene="blackout"]').click(); await expect(page.locator('#sceneBar')).toBeVisible(); await expect(page.locator('#sceneStep')).toHaveText('1 of 12');
    await page.locator('#scenePause').click(); const text = await page.locator('#sceneText').textContent(); await page.waitForTimeout(300); expect(await page.locator('#sceneText').textContent()).toBe(text);

    // Faster than real time: the same steps the page takes ten times a second
    const play = (id: string) => page.evaluate(async (id) => {
      const app = (window as any).app, { player, simEngine: e } = app; app.startScene(id); if (id === 'container') { while (!app.vessel.harbour?.works) await new Promise((r) => setTimeout(r, 100)); await app.vessel.harbour.ready; } let seconds = 0; const codes = new Set<string>(), steps = player.scene.steps.length;
      while (!player.done && seconds < 240) { player.tick(0.1, app.getState()); if (id === 'container') app.vessel.harbour.tick(0.1); e.step(0.1, app.getState()); app.instruments.step(0.1, app.getState(), app.getLive()); app.control.step(0.1, app.getState(), app.getLive(), () => app.refresh()); app.drill.step(0.1); app.bridge.step(0.1, e.shipSpeedKn, app.getLive().has('steer1') || app.getLive().has('eSteer'), false); seconds += 0.1; e.alarms.forEach((a: any) => codes.add(a.code)); }
      app.refresh(); const st = app.getState(), live = app.getLive();
      return { done: player.done, last: player.index === steps - 1, seconds, boards: live.has('busA') && live.has('busB') && live.has('lvBusA') && live.has('lvBusB'), closed: { ...st.closed }, codes: [...codes], engines: st.running.mainEngine && st.running.mainEngine2, reefers: live.has('reeferUnitA') };
    }, id);
    const opened: Record<string, string> = { standbyPump: 'lubePump1Feed', shortCircuit: 'propFeed', overload: 'hvacFeed', reversePower: 'gb1', fieldLoss: 'gb1', transformer: 'txAFeed' };
    const code: Record<string, string> = { standbyPump: 'STBY-PUMP', shortCircuit: 'ANSI-50', overload: 'ANSI-51-FDR', reversePower: 'ANSI-32', fieldLoss: 'ANSI-40', transformer: 'ANSI-87T', earthHv: 'ANSI-67N', earthLv: 'IMD-440V', blackout: 'BLACKOUT', shorePower: 'SHORE-ON', anchoring: 'SG-SPEED', abandonShip: 'SG-SPEED', flooding: 'SG-SPEED', engineFire: 'BLACKOUT' };
    for (const id of ids) {
      const r = await play(id);
      expect(r, id).toMatchObject({ done: true, last: true, boards: id !== 'engineFire', engines: !['shorePower', 'engineFire', 'container'].includes(id), reefers: id !== 'engineFire' }); // the fuel is shut off in the fire expect(r.seconds, id).toBeLessThan(120);
      if (['signal', 'arcFlash', 'makeSafe', 'otherShip', 'holdCourse', 'depth', 'distress', 'calls', 'alarm', 'container'].includes(id)) expect(r.codes, id).toEqual(['PMS-INIT']); // nothing goes wrong in it
      else expect(r.codes, id).toContain(code[id]);
      if (opened[id]) expect(r.closed[opened[id]], id).toBe(false);
    }
    await expect(page.locator('#sceneStep')).toHaveText('Finished'); await page.locator('#sceneEnd').click(); await expect(page.locator('#sceneBar')).toBeHidden();
    expect(await page.evaluate(() => (window as any).app.simEngine.earthFaultLv)).toBe(false); expect(errors).toEqual([]);
  });
});
