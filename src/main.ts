import './style.css';
import { animate } from 'animejs';
import { byId, connections, edgeById, equipment, initialState, powered, connectionState, allSupplyIds, VOLTAGES, type SimState, type Equipment, type ModelType, type Connection, type EarthingArchitecture } from './core/network';
import { VesselView, type FlowFilterMode } from './vessel/scene';
import { resolveAssemblyUrl, resolveTeardownUrl } from './vessel/assets';
import { simEngine, LOAD_SPECS } from './core/sim-engine';

// Stroke icons (24px grid, drawn with currentColor) used in place of unicode glyphs.
const ICON_PATHS={
  panelLeft:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  panelRight:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  chevronLeft:'<path d="M15 6l-6 6 6 6"/>',
  chevronRight:'<path d="M9 6l6 6-6 6"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  external:'<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  maximize:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  minimize:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  warning:'<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.5v.01"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  reset:'<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>',
  book:'<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
  grid:'<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
  mark:'<path d="M3 15c3 0 3-2 6-2s3 2 6 2 3-2 6-2"/><path d="M3 19c3 0 3-2 6-2s3 2 6 2 3-2 6-2"/><path d="M12 3v7M8.5 6.5L12 3l3.5 3.5"/>',
} as const;
function icon(name:keyof typeof ICON_PATHS){return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[name]}</svg>`;}

type View='vessel'|'schematic';
let state:SimState=initialState();
let live=powered(state);
let selected='busA';
let view:View='vessel';
let message='DG 1 and DG 2 are running in parallel. Additional DGs auto-start on high load demand.';
let showShell=true,showLabels=true,solidHull=false,showTanks=false;
let leftPanelOpen=true;
let leftPanelExpanded=false;
let rightPanelOpen=true;
let feedersDropdownOpen=false;
const openFeederGroups=new Set<string>(['hv']);
const openPmsGroups=new Set<string>(['pms','earthing','faults','alarms']);

const app=document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML=`
  <header class="topbar">
    <div class="brand-cluster">
      <button class="drawer-toggle-btn active" id="toggleLeftPanel" type="button" aria-expanded="true" title="Show or hide controls ([)">
        <span class="drawer-toggle-icon">${icon('panelLeft')}</span>
        <span class="drawer-toggle-text">Controls</span>
      </button>
      <div class="brand">
        <span class="brand-symbol">${icon('mark')}</span>
        <h1>Marine Power System <span>Simulator</span></h1>
      </div>
    </div>
    <div class="top-telemetry" id="topTelemetry" aria-label="Plant summary">
      <div class="telemetry-pill"><span class="telemetry-label">Generators</span><strong id="topGenCount">2 / 4 ONLINE</strong></div>
      <div class="telemetry-pill"><span class="telemetry-label">6.6 kV bus</span><strong id="topBusFreq">60.00 Hz · 6.56 kV</strong></div>
      <div class="telemetry-pill"><span class="telemetry-label">Total load</span><strong id="topTotalKw">0 kW · PF 0.89</strong></div>
      <div class="telemetry-pill"><span class="telemetry-label">Bus tie</span><strong id="topTieState" class="is-closed">CLOSED</strong></div>
      <div class="telemetry-pill"><span class="telemetry-label">Earthing / IMD</span><strong id="topImdState" class="is-closed">HRE · 15.0 MΩ OK</strong></div>
    </div>
    <div class="top-actions">
      <button class="button button-quiet" id="openTutorialBtn" type="button" title="Open the tutorial">${icon('book')}<span class="button-label">Tutorial</span></button>
      <button class="button button-quiet" id="openUniversalCatalog" type="button" title="Open the equipment catalog">${icon('grid')}<span class="button-label">Catalog</span></button>
      <button class="button button-quiet" id="resetAll" type="button" title="Reset the simulation">${icon('reset')}<span class="button-label">Reset</span></button>
      <button class="drawer-toggle-btn active" id="toggleRightPanel" type="button" aria-expanded="true" title="Show or hide the inspector (])">
        <span class="drawer-toggle-text">Inspector</span>
        <span class="drawer-toggle-icon">${icon('panelRight')}</span>
      </button>
    </div>
  </header>
  <main class="workspace" id="workspace">
    <aside class="left-panel panel" id="leftPanel" aria-label="Switchboard controls">
      <div class="panel-heading">
        <h2>Controls</h2>
        <div class="panel-heading-right">
          <button class="panel-expand-btn" id="expandLeftPanel" type="button" title="Widen to two columns (E)" aria-expanded="false">${icon('maximize')}<span>Widen</span></button>
          <button class="panel-collapse-btn" id="closeLeftPanel" type="button" title="Hide controls ([)" aria-label="Hide controls">${icon('chevronLeft')}</button>
        </div>
      </div>
      <section class="control-section" id="secGenerators"><div class="section-heading"><h3>Generation and shore</h3><span class="subtle">${VOLTAGES.hv} · auto-sync</span></div><div id="generators"></div></section>
      <section class="control-section" id="secThrottle"><div class="section-heading"><h3>Propulsion load</h3><span class="subtle">VFD order</span></div><div id="throttleSection"></div></section>
      <section class="control-section" id="secPms"><div class="section-heading"><h3>PMS, earthing &amp; faults</h3><span class="subtle">ANSI / IMD</span></div><div id="pmsSection"></div></section>
      <section class="control-section" id="secTie"><div class="section-heading"><h3>Bus ties</h3><span class="subtle">A ↔ B</span></div><div id="tieControl"></div></section>
      <section class="control-section" id="secEmergency"><div class="section-heading"><h3>Emergency supply</h3><span class="subtle">SOLAS 440 V</span></div><div id="emergencyControls"></div></section>
      <section class="control-section" id="secFeeders">
        <details class="feeders-dropdown" id="feedersDropdown">
          <summary class="feeders-summary">
            <span class="feeders-summary-title">Feeders</span>
            <span class="subtle" id="feedersTotalSummary">0/0 closed</span>
          </summary>
          <div id="feeders"></div>
        </details>
      </section>
    </aside>
    <section class="center-panel">
      <button class="left-edge-handle" id="leftEdgeHandle" type="button" title="Show controls ([)" aria-label="Show controls">
        <span class="handle-arrow" id="leftHandleArrow">${icon('chevronRight')}</span>
        <span class="handle-label">Controls</span>
      </button>
      <div class="view-header">
        <div class="view-title-group">
          <h2 id="viewTitle">Vessel overview</h2>
        </div>
        <div class="tabs" role="tablist" aria-label="System views">
          <button class="tab active" data-view="vessel" role="tab" aria-selected="true">3D vessel</button>
          <button class="tab" data-view="schematic" role="tab" aria-selected="false">Single-line</button>
        </div>
      </div>
      <div class="visual-stage" id="visualStage">
        <div class="vessel-host" id="vesselHost" aria-label="Interactive 3D vessel view"></div>
        <div class="schematic-host hidden" id="schematicHost" aria-label="Interactive single-line diagram"></div>
        <div class="vessel-flow-bar" id="vesselFlowBar" role="toolbar" aria-label="3D power flow filter">
          <span class="vessel-flow-title">Flow filter</span>
          <button type="button" class="flow-filter-btn active" data-flow-filter="all" title="Show all voltage tiers">All</button>
          <button type="button" class="flow-filter-btn" data-flow-filter="focus" title="Isolate active supply &amp; load circuit for selected equipment">Focus path</button>
          <button type="button" class="flow-filter-btn" data-flow-filter="hv" title="Isolate 6.6 kV medium-voltage propulsion &amp; main feeders"><i class="flow-dot hv"></i>6.6 kV</button>
          <button type="button" class="flow-filter-btn" data-flow-filter="lv" title="Isolate 440 V auxiliary machinery &amp; pump feeders"><i class="flow-dot lv"></i>440 V</button>
          <button type="button" class="flow-filter-btn" data-flow-filter="consumer" title="Isolate 220 V domestic &amp; bridge sub-circuits"><i class="flow-dot consumer"></i>220 V</button>
          <button type="button" class="flow-filter-btn" data-flow-filter="emergency" title="Isolate SOLAS 440 V / 24 V DC emergency circuits"><i class="flow-dot emergency"></i>SOLAS</button>
        </div>
        <div class="view-tools" id="viewTools">
          <button id="resetCamera" type="button">Reset view</button>
          <button id="focusEquipment" type="button">Focus selection</button>
          <button id="toggleShell" type="button" aria-pressed="true">Hull</button>
          <button id="toggleSolid" type="button" aria-pressed="false" title="Show the hull solid and painted (hides the machinery inside)">Solid</button>
          <button id="toggleTanks" type="button" aria-pressed="false" title="Show double-bottom ballast, fuel, fresh water, lube oil, and sludge tanks">Tanks</button>
          <button id="toggleLabels" type="button" aria-pressed="true">Labels</button>
        </div>
        <div class="schematic-legend-card hidden" id="schematicLegendCard" aria-label="Single-line diagram legend">
          <div class="schematic-legend-header" id="schematicLegendHeader" title="Click to collapse / expand legend">
            <div class="schematic-legend-title-wrap">
              <span class="schematic-legend-title">Legend</span>
              <span class="schematic-legend-sub">DWG NO: MPS-SLD-2026-REV-A</span>
            </div>
            <button type="button" class="schematic-legend-toggle" id="toggleSchematicLegend" title="Collapse / expand legend" aria-label="Toggle legend">
              ${icon('chevronLeft')}
            </button>
          </div>
          <div class="schematic-legend-content" id="schematicLegendContent">
            <div class="legend-row">
              <span class="legend-bar hv"></span>
              <span class="legend-name">6.6 kV main distribution</span>
            </div>
            <div class="legend-row">
              <span class="legend-bar lv"></span>
              <span class="legend-name">440 V distribution</span>
            </div>
            <div class="legend-row">
              <span class="legend-bar consumer"></span>
              <span class="legend-name">220 V control &amp; domestic sub-boards</span>
            </div>
            <div class="legend-row">
              <span class="legend-bar emergency"></span>
              <span class="legend-name">440 V SOLAS emergency</span>
            </div>
            <div class="legend-row">
              <span class="legend-bar bulkhead"></span>
              <span class="legend-name">A-60 / watertight bulkheads</span>
            </div>
            <div class="legend-subnote">CLASS: DNV / BV / SOLAS II-1 · Dual transformers · Galley shunt trip · 381 Ω NER</div>
          </div>
        </div>
        <div class="view-tools hidden" id="schematicTools">
          <button id="schematicFit" type="button" title="Fit diagram to view">Fit</button>
          <button id="schematicZoomIn" type="button" title="Zoom in" aria-label="Zoom in">+</button>
          <button id="schematicZoomOut" type="button" title="Zoom out" aria-label="Zoom out">−</button>
          <button id="schematicReset" type="button" title="Reset zoom">100%</button>
        </div>
      </div>
    </section>
    <aside class="right-panel panel" id="inspector"></aside>
  </main>
  <footer class="footer"><span>Quasi-steady-state PMS and protection model · for training, not for operational use</span><span><kbd>[</kbd> controls <kbd>E</kbd> widen <kbd>]</kbd> inspector <kbd>Esc</kbd> close</span></footer>
  <div id="assemblyModal" class="assembly-modal hidden" role="dialog" aria-modal="true" aria-labelledby="assemblyModalTitle">
    <div class="assembly-modal-backdrop" id="assemblyBackdrop"></div>
    <div class="assembly-modal-dialog">
      <div class="assembly-modal-header">
        <div class="assembly-modal-title-group">
          <div class="assembly-modal-badge" id="assemblyModalBadge">Assembly</div>
          <h2 id="assemblyModalTitle" class="assembly-modal-title"></h2>
          <p id="assemblyModalSubtitle" class="assembly-modal-subtitle"></p>
        </div>
        <div class="assembly-modal-actions">
          <a id="assemblyNewTab" href="#" target="_blank" rel="noopener noreferrer" class="assembly-tab-link" title="Open in a new tab">
            ${icon('external')}New tab
          </a>
          <button id="assemblyClose" type="button" class="assembly-close-btn" aria-label="Close">
            ${icon('close')}Close
          </button>
        </div>
      </div>
      <div class="assembly-modal-body">
        <iframe id="assemblyFrame" src="about:blank" title="Equipment assembly viewer" allow="fullscreen"></iframe>
      </div>
    </div>
  </div>`;

const vessel=new VesselView(document.querySelector('#vesselHost')!);
vessel.onSelect=id=>select(id);

document.querySelector('#secFeeders')?.addEventListener('toggle', (ev) => {
  const target = ev.target;
  if (!(target instanceof HTMLDetailsElement)) return;
  if (target.id === 'feedersDropdown') {
    feedersDropdownOpen = target.open;
  } else if (target.dataset.feederGroup) {
    if (target.open) openFeederGroups.add(target.dataset.feederGroup);
    else openFeederGroups.delete(target.dataset.feederGroup);
  }
}, { capture: true });

document.querySelector('#secPms')?.addEventListener('toggle', (ev) => {
  const target = ev.target;
  if (!(target instanceof HTMLDetailsElement)) return;
  if (target.dataset.pmsGroup) {
    if (target.open) openPmsGroups.add(target.dataset.pmsGroup);
    else openPmsGroups.delete(target.dataset.pmsGroup);
  }
}, { capture: true });

function setMessage(text:string){message=text;}
function statusText(id:string){return live.has(id)?'POWERED':'NOT POWERED';}
function toggleBreaker(id:string){
  const check=simEngine.validateBreakerToggle(id,state,live);
  if(!check.allowed){
    setMessage(check.reason||'Breaker operation blocked by safety interlock.');
    refresh();
    return;
  }
  state.closed[id]=!state.closed[id];
  const c=edgeById[id];
  const nextLive=powered(state);
  simEngine.notifyBreakerChanged(id,state.closed[id],nextLive,state);
  setMessage(`${c.name} ${state.closed[id]?'closed':'opened'}. ${state.closed[id]?'The path can carry power if its upstream source is active.':'The downstream path is isolated unless another route supplies it.'}`);
  refresh();
}
function toggleSource(id:string){
  state.running[id]=!state.running[id];
  if(id==='shore'&&!state.running.shore){
    state.closed.shoreBreaker=false;
  }
  if(['dg1','dg2','dg3','dg4'].includes(id)){
    const breakerId=`gb${id.slice(2)}`;
    if(state.running[id]){
      const shoreOnThisBus=state.closed.shoreBreaker&&(id==='dg1'||id==='dg2'||state.closed.tie);
      if(!shoreOnThisBus){
        simEngine.queueAutoSync(id);
        setMessage(`${byId[id].short} starting — PMS will auto-synchronize and close breaker automatically.`);
      }else{
        setMessage(`${byId[id].short} started in standby (Shore Power is feeding the bus).`);
      }
    }else{
      state.closed[breakerId]=false;
      simEngine.cancelAutoSync(id);
      setMessage(`${byId[id].short} stopped and generator breaker opened.`);
    }
  }else{
    setMessage(`${byId[id].name} ${state.running[id]?'started':'stopped'}.`);
  }
  refresh();
}
let lastInspectorSelected: string | undefined = undefined;

function select(id:string){
  if(!byId[id]&&!edgeById[id])return;
  if(selected !== id){
    selected=id;
    lastInspectorSelected=undefined;
  }
  renderInspector();
  renderSchematic();
  vessel.update(state,live,selected);
}
function reset(){
  simEngine.reset();
  state=initialState();
  selected='busA';
  lastInspectorSelected=undefined;
  refresh();
  vessel.resetCamera();
  setMessage('Simulation reset. DG 1 and DG 2 are running in parallel.');
}

function sourceRow(id:string){
  const e=byId[id],breaker=id==='eg'?'egBreaker':id==='shore'?'shoreBreaker':id==='bess'?'bessBreaker':`gb${id.slice(2)}`;
  const g=simEngine.generators[id];
  if(id==='bess'){
    const soc=Math.round(simEngine.bessSoc);
    const modeLabel=simEngine.bessMode.replace('_',' ');
    const kwSign=simEngine.bessKw>0?`+${Math.round(simEngine.bessKw)} kW DISCH`:simEngine.bessKw<0?`${Math.round(simEngine.bessKw)} kW CHG`:'0 kW';
    return `<div class="generator-card bess-card" data-gen-card="bess">
      <div class="generator-row">
        <button class="item-name" data-select="bess" type="button"><span class="state-dot ${state.running.bess?'on':''}"></span>${e.short}</button>
        <button class="mini-toggle ${state.running.bess?'on':''}" data-source="bess" type="button" aria-pressed="${!!state.running.bess}" aria-label="${state.running.bess?'Stop':'Start'} Hybrid BESS">${state.running.bess?'ARMED':'OFFLINE'}</button>
        <button class="mini-toggle ${state.closed.bessBreaker?'closed':''}" data-breaker="bessBreaker" type="button" aria-pressed="${!!state.closed.bessBreaker}" aria-label="${state.closed.bessBreaker?'Open':'Close'} Hybrid BESS VCB">CB ${state.closed.bessBreaker?'CLOSED':'OPEN'}</button>
      </div>
      <div class="gen-telemetry-subrow">
        <div class="gen-load-bar-track"><div class="gen-load-bar-fill bess-soc-bar" id="bessSocBar" style="width:${soc}%"></div></div>
        <div class="gen-meta-line bess-meta-row">
          <span class="gen-metrics-text" id="bessMetrics">${modeLabel} · ${kwSign} · SoC ${soc}%</span>
          <button type="button" class="mini-toggle mini-chip ${simEngine.bessPeakShaving?'closed':''}" id="btnBessPeakShave" aria-pressed="${simEngine.bessPeakShaving}">Peak shave</button>
        </div>
      </div>
    </div>`;
  }
  return `<div class="generator-card" data-gen-card="${id}">
    <div class="generator-row">
      <button class="item-name" data-select="${id}" type="button"><span class="state-dot ${state.running[id]?'on':''}"></span>${e.short}</button>
      <button class="mini-toggle ${state.running[id]?'on':''}" data-source="${id}" type="button" aria-pressed="${!!state.running[id]}" aria-label="${state.running[id]?'Stop':'Start'} ${e.name}">${id==='shore'?(state.running[id]?'PLUGGED':'UNPLUGGED'):(state.running[id]?'RUNNING':'STOPPED')}</button>
      <button class="mini-toggle ${state.closed[breaker]?'closed':''}" data-breaker="${breaker}" type="button" aria-pressed="${!!state.closed[breaker]}" aria-label="${state.closed[breaker]?'Open':'Close'} ${edgeById[breaker].name}">CB ${state.closed[breaker]?'CLOSED':'OPEN'}</button>
    </div>
    ${g?`<div class="gen-telemetry-subrow">
      <div class="gen-load-bar-track"><div class="gen-load-bar-fill" id="genBar-${id}" style="width:${Math.min(100,Math.max(0,g.loadPercent))}%"></div></div>
      <div class="gen-meta-line">
        <span class="gen-metrics-text" id="genMetrics-${id}">${g.status} · ${Math.round(g.kw)} kW (${g.loadPercent}%) · ${g.frequencyHz.toFixed(1)} Hz</span>
      </div>
      <div class="gen-relay-line hidden" id="genRelay-${id}"></div>
    </div>`:`<div class="gen-telemetry-subrow"><span class="gen-metrics-text">Port 6.6 kV Cold Ironing · Interlocked with Main DGs</span></div>`}
  </div>`;
}
function renderControls(){
  document.querySelector('#generators')!.innerHTML=['dg1','dg2','dg3','dg4','bess','shore'].map(sourceRow).join('');

  // Propulsion & Heavy Load Throttle
  const pct=Math.round(simEngine.propulsionThrottle*100);
  const propKw=Math.round(LOAD_SPECS.drive.ratedKw*simEngine.propulsionThrottle);
  document.querySelector('#throttleSection')!.innerHTML=`
    <div class="throttle-card">
      <div class="throttle-header">
        <span>Telegraph order</span>
        <strong id="propThrottleVal">${pct}% · ${propKw} kW</strong>
      </div>
      <input type="range" id="propThrottleSlider" min="0" max="1.15" step="0.01" value="${simEngine.propulsionThrottle}" aria-label="Propulsion Load Throttle">
      <div class="throttle-presets">
        <button type="button" class="preset-btn" data-throttle="0.25">25% harbour</button>
        <button type="button" class="preset-btn" data-throttle="0.55">55% cruise</button>
        <button type="button" class="preset-btn" data-throttle="0.85">85% sea</button>
        <button type="button" class="preset-btn" data-throttle="1.08">108% flank</button>
      </div>
    </div>`;

  // PMS, Earthing & Fault Switchboard (grouped collapsible sub-cards)
  const earthing=simEngine.hvEarthing;
  const ansi67nMsg=earthing.ansi67nActive?`ANSI 67N Directional Earth Fault Alarm · ${earthing.faultedPhase||'Phase A-Earth'} (V_N = ${earthing.neutralDisplacementV} V, I_ef = ${earthing.groundFaultCurrentAmps.toFixed(1)} A)`:'ANSI 67N Directional Earth Fault Relay: Normal';
  const activeEarthFaults=(simEngine.earthFaultHv?1:0)+(simEngine.earthFaultLv?1:0);
  const dg1FieldLoss=Boolean(simEngine.generators.dg1?.relays?.fieldLossInjected);
  const activeFaultCount=(simEngine.dgGovernorFaults.dg1?1:0)+(dg1FieldLoss?1:0);
  const unackAlarms=simEngine.alarms.filter(a=>!a.acknowledged).length;
  document.querySelector('#pmsSection')!.innerHTML=`
    <div class="pms-card">
      <details class="pms-subcard" data-pms-group="pms" ${openPmsGroups.has('pms')?'open':''}>
        <summary class="pms-subcard-summary">
          <span>PMS &amp; governor</span>
          <span class="pms-subcard-meta">${simEngine.pmsIsochronousMode?'Isoch 60 Hz':'4% Droop'}</span>
        </summary>
        <div class="pms-subcard-body">
          <div class="pms-toggles-row">
            <button type="button" class="mini-toggle ${simEngine.pmsAutoStandby?'closed':''}" id="btnPmsStandby" aria-pressed="${simEngine.pmsAutoStandby}">Auto standby &gt;82%</button>
            <button type="button" class="mini-toggle ${simEngine.pmsAutoLoadShed?'closed':''}" id="btnPmsLoadShed" aria-pressed="${simEngine.pmsAutoLoadShed}">Preferential trip &gt;94%</button>
          </div>
          <div class="pms-single-row">
            <button type="button" class="mini-toggle ${simEngine.pmsIsochronousMode?'closed':''}" id="btnPmsIsoch" aria-pressed="${simEngine.pmsIsochronousMode}">${simEngine.pmsIsochronousMode?'Isochronous 60.0 Hz':'Speed Droop 4%'}</button>
          </div>
          <div class="pms-action-grid">
            <button type="button" class="button button-danger" id="btnTriggerBlackout">Simulate blackout</button>
            <button type="button" class="button button-primary" id="btnStartRecovery">Run SOLAS recovery</button>
          </div>
          <div class="pms-recovery-banner ${simEngine.recoveryStage?'':'hidden'}" id="pmsRecoveryBanner">${simEngine.recoveryStage||''}</div>
        </div>
      </details>

      <details class="pms-subcard" data-pms-group="earthing" ${openPmsGroups.has('earthing')?'open':''}>
        <summary class="pms-subcard-summary">
          <span>Earthing &amp; insulation (IMD)</span>
          <span class="pms-subcard-meta ${activeEarthFaults?'is-fault':''}">${activeEarthFaults?`${simEngine.earthingArchitecture} · FAULT`:`${simEngine.earthingArchitecture} · OK`}</span>
        </summary>
        <div class="pms-subcard-body">
          <div class="earthing-arch-toggle" role="group" aria-label="6.6 kV busbar earthing architecture">
            <button type="button" class="earthing-arch-btn ${simEngine.earthingArchitecture==='IT'?'active':''}" data-earthing-arch="IT">Unearthed (IT)</button>
            <button type="button" class="earthing-arch-btn ${simEngine.earthingArchitecture==='HRE'?'active':''}" data-earthing-arch="HRE">High-resistance earthed (HRE)</button>
          </div>
          <div class="hre-telemetry-grid" id="hreTelemetryBox">
            <div><span>Neutral displacement V<sub>N</sub></span><strong id="hreVnVal">${earthing.neutralDisplacementV.toLocaleString()} V</strong></div>
            <div><span>Earth-fault current I<sub>ef</sub></span><strong id="hreIefVal">${earthing.groundFaultCurrentAmps.toFixed(2)} A ${simEngine.earthingArchitecture==='HRE'?'(381 Ω NER)':'(Capacitive)'}</strong></div>
          </div>
          <div class="ansi67n-alarm-badge ${earthing.ansi67nActive?'active':'hidden'}" id="ansi67nBadge">
            ${ansi67nMsg}
          </div>
          <div class="pms-fault-row">
            <button type="button" class="mini-toggle ${simEngine.earthFaultHv?'fault-active':''}" id="btnFaultHv" aria-pressed="${simEngine.earthFaultHv}">6.6 kV earth fault</button>
            <button type="button" class="mini-toggle ${simEngine.earthFaultLv?'fault-active':''}" id="btnFaultLv" aria-pressed="${simEngine.earthFaultLv}">440 V earth fault</button>
          </div>
        </div>
      </details>

      <details class="pms-subcard" data-pms-group="faults" ${openPmsGroups.has('faults')?'open':''}>
        <summary class="pms-subcard-summary">
          <span>Fault injection</span>
          <span class="pms-subcard-meta ${activeFaultCount?'is-fault':''}">${activeFaultCount?`${activeFaultCount} ARMED`:'ANSI 32/40/50/87T'}</span>
        </summary>
        <div class="pms-subcard-body">
          <div class="pms-fault-row">
            <button type="button" class="mini-toggle ${simEngine.dgGovernorFaults.dg1?'fault-active':''}" id="btnDg1GovFault" aria-pressed="${!!simEngine.dgGovernorFaults.dg1}">DG1 Gov Fault (ANSI 32)</button>
            <button type="button" class="mini-toggle ${dg1FieldLoss?'fault-active':''}" id="btnDg1FieldLoss" aria-pressed="${dg1FieldLoss}">DG1 Field Loss (ANSI 40)</button>
          </div>
          <div class="pms-fault-row">
            <button type="button" class="mini-toggle fault-trigger" id="btnAnsi50Fault">ANSI 50 Short-Circuit</button>
            <button type="button" class="mini-toggle fault-trigger" id="btnAnsi87Fault">ANSI 87T TX A Diff</button>
          </div>
        </div>
      </details>

      <details class="pms-subcard" data-pms-group="alarms" ${openPmsGroups.has('alarms')?'open':''}>
        <summary class="pms-subcard-summary">
          <span>Alarm log</span>
          <span class="pms-subcard-meta ${unackAlarms?'is-fault':''}" id="alarmUnackCount">${unackAlarms?`${unackAlarms} new`:`${simEngine.alarms.length} total`}</span>
        </summary>
        <div class="pms-subcard-body">
          <div class="alarm-log-header">
            <span class="subtle">Recent switchboard events</span>
            <button type="button" class="ack-btn" id="btnAckAlarms">Acknowledge all</button>
          </div>
          <div class="alarm-log-list" id="alarmLogList"></div>
        </div>
      </details>
    </div>`;

  document.querySelector('#tieControl')!.innerHTML=`
    <div class="tie-control-group">
      <div class="tie-row">
        <button class="item-name" data-select="tie" type="button">6.6 kV bus tie</button>
        <button class="switch ${state.closed.tie?'on':''}" id="tieSwitch" type="button" role="switch" aria-checked="${state.closed.tie}" aria-label="6.6 kV Bus tie breaker"><span></span></button>
        <strong>${state.closed.tie?'CLOSED':'OPEN'}</strong>
      </div>
      <div class="tie-row">
        <button class="item-name" data-select="lvTie" type="button">440 V bus tie</button>
        <button class="switch ${state.closed.lvTie?'on':''}" id="lvTieSwitch" type="button" role="switch" aria-checked="${state.closed.lvTie}" aria-label="440 V Bus tie breaker"><span></span></button>
        <strong>${state.closed.lvTie?'CLOSED':'OPEN'}</strong>
      </div>
      <div class="tie-row">
        <button class="item-name" data-select="consumerTie" type="button">220 V bus tie</button>
        <button class="switch ${state.closed.consumerTie?'on':''}" id="consumerTieSwitch" type="button" role="switch" aria-checked="${state.closed.consumerTie}" aria-label="220 V Bus tie breaker"><span></span></button>
        <strong>${state.closed.consumerTie?'CLOSED':'OPEN'}</strong>
      </div>
    </div>`;

  const groups: { key: string; title: string; ids: string[] }[] = [
    {
      key: 'hv',
      title: `${VOLTAGES.hv} feeders`,
      ids: ['propFeed', 'reeferAFeed', 'txAFeed', 'txBFeed', 'reeferBFeed', 'bowFeed']
    },
    {
      key: 'lvA',
      title: `${VOLTAGES.lv} bus A (port)`,
      ids: ['galley440Feed', 'fire1Feed', 'cooling1Feed', 'airCompFeed', 'craneFeed', 'conAAcb', 'esbTieFeed']
    },
    {
      key: 'lvB',
      title: `${VOLTAGES.lv} bus B (starboard)`,
      ids: ['conBAcb', 'fire2Feed', 'cooling2Feed', 'ventFanFeed', 'ballastFeed', 'bilgeFeed']
    },
    {
      key: 'consumer',
      title: `${VOLTAGES.consumer} accommodation and bridge`,
      ids: ['lightAFeed', 'galleySmallFeed', 'navFeed']
    },
    {
      key: 'esb',
      title: '440 V emergency switchboard',
      ids: ['eSteerFeed', 'eFireFeed', 'eLightFeed', 'eRadioFeed', 'navEmFeed']
    }
  ];
  const allFeederIds=groups.flatMap(g=>g.ids);
  const totalClosed=allFeederIds.filter(id=>state.closed[id]).length;
  const feedersDropdownEl=document.querySelector<HTMLDetailsElement>('#feedersDropdown');
  if(feedersDropdownEl)feedersDropdownEl.open=feedersDropdownOpen;
  const feedersTotalEl=document.querySelector('#feedersTotalSummary');
  if(feedersTotalEl)feedersTotalEl.textContent=`${totalClosed}/${allFeederIds.length} closed`;
  document.querySelector('#feeders')!.innerHTML=groups.map(({key,title,ids})=>{
    const closedCount=ids.filter(id=>state.closed[id]).length;
    const isOpen=openFeederGroups.has(key);
    return `<details class="feeder-group" data-feeder-group="${key}" ${isOpen?'open':''}><summary class="feeder-label"><span class="feeder-label-title">${title}</span><span class="feeder-count">${closedCount}/${ids.length} closed</span></summary><div class="feeder-rows">${ids.map(id=>{const c=edgeById[id];const spec=Object.values(LOAD_SPECS).find(ls=>ls.breakerId===id);return `<div class="feeder-row"><button class="feeder-name" data-select="${id}" type="button">${c.name.replace(' feeder breaker','').replace(' breaker','')}${spec?` <small class="feeder-kw-tag">${spec.ratedKw} kW</small>`:''}</button><button class="feeder-state ${state.closed[id]?'closed':''}" data-breaker="${id}" type="button" aria-label="${state.closed[id]?'Open':'Close'} ${c.name}">${state.closed[id]?'CLOSED':'OPEN'}</button></div>`;}).join('')}</div></details>`;
  }).join('');
  document.querySelector('#emergencyControls')!.innerHTML=sourceRow('eg')+`
    <div class="ups-test-box">
      <div class="ups-test-info">
        <span class="eyebrow">SOLAS II-1/43 TRANSITIONAL POWER</span>
        <strong id="upsStatusSummary">24 V DC UPS: ${simEngine.upsBusVoltageV.toFixed(1)} V · ${simEngine.upsBatterySoc.toFixed(1)}% (${simEngine.upsMode === 'DISCHARGING_BATTERY' ? '0ms DISCHARGING' : 'FLOAT'})</strong>
      </div>
      <button type="button" class="button button-secondary" id="btnTestUpsSwitchover">Test UPS 0ms transfer</button>
    </div>
    <p class="micro-copy">Starts and closes onto the 440 V emergency bus automatically if the main switchboard blacks out. Vital bridge electronics & GMDSS bridged by 24V UPS battery (0 ms break).</p>`;

  document.querySelector<HTMLButtonElement>('#btnTestUpsSwitchover')?.addEventListener('click',()=>{
    setMessage(simEngine.testUpsSwitchover(state));
    renderControls();
    renderInspector();
  });

  document.querySelector('#tieSwitch')!.addEventListener('click',()=>toggleBreaker('tie'));
  document.querySelector('#lvTieSwitch')?.addEventListener('click',()=>toggleBreaker('lvTie'));
  document.querySelector('#consumerTieSwitch')?.addEventListener('click',()=>toggleBreaker('consumerTie'));
  document.querySelectorAll<HTMLButtonElement>('[data-source]').forEach(b=>b.onclick=()=>toggleSource(b.dataset.source!));
  document.querySelectorAll<HTMLButtonElement>('[data-breaker]').forEach(b=>b.onclick=()=>toggleBreaker(b.dataset.breaker!));
  document.querySelectorAll<HTMLButtonElement>('[data-select]').forEach(b=>b.onclick=()=>select(b.dataset.select!));
  document.querySelectorAll<HTMLButtonElement>('[data-earthing-arch]').forEach(b=>b.onclick=()=>{
    const arch=b.dataset.earthingArch as EarthingArchitecture;
    setMessage(simEngine.setEarthingArchitecture(arch));
    renderControls();
    renderInspector();
  });
  const propSlider=document.querySelector<HTMLInputElement>('#propThrottleSlider');
  propSlider?.addEventListener('input',ev=>{
    simEngine.propulsionThrottle=parseFloat((ev.target as HTMLInputElement).value);
    const pctVal=Math.round(simEngine.propulsionThrottle*100);
    const kwVal=Math.round(LOAD_SPECS.drive.ratedKw*simEngine.propulsionThrottle);
    const lbl=document.querySelector('#propThrottleVal');
    if(lbl)lbl.textContent=`${pctVal}% · ${kwVal} kW`;
  });
  document.querySelectorAll<HTMLButtonElement>('[data-throttle]').forEach(b=>b.onclick=()=>{
    simEngine.propulsionThrottle=parseFloat(b.dataset.throttle||'0.55');
    if(propSlider)propSlider.value=String(simEngine.propulsionThrottle);
    const pctVal=Math.round(simEngine.propulsionThrottle*100);
    const kwVal=Math.round(LOAD_SPECS.drive.ratedKw*simEngine.propulsionThrottle);
    const lbl=document.querySelector('#propThrottleVal');
    if(lbl)lbl.textContent=`${pctVal}% · ${kwVal} kW`;
    setMessage(`Propulsion VFD order set to ${pctVal}% (${kwVal} kW).`);
  });
  document.querySelector<HTMLButtonElement>('#btnBessPeakShave')?.addEventListener('click',()=>{
    simEngine.bessPeakShaving=!simEngine.bessPeakShaving;
    setMessage(`Hybrid BESS peak shaving ${simEngine.bessPeakShaving?'enabled':'disabled'}.`);
    renderControls();
  });
  document.querySelector<HTMLButtonElement>('#btnPmsStandby')?.addEventListener('click',()=>{
    simEngine.pmsAutoStandby=!simEngine.pmsAutoStandby;
    renderControls();
  });
  document.querySelector<HTMLButtonElement>('#btnPmsLoadShed')?.addEventListener('click',()=>{
    simEngine.pmsAutoLoadShed=!simEngine.pmsAutoLoadShed;
    renderControls();
  });
  document.querySelector<HTMLButtonElement>('#btnPmsIsoch')?.addEventListener('click',()=>{
    setMessage(simEngine.toggleIsochronousMode());
    renderControls();
  });
  document.querySelector<HTMLButtonElement>('#btnDg1GovFault')?.addEventListener('click',()=>{
    setMessage(simEngine.toggleGovernorFault('dg1'));
    renderControls();
  });
  document.querySelector<HTMLButtonElement>('#btnDg1FieldLoss')?.addEventListener('click',()=>{
    setMessage(simEngine.toggleFieldLossFault('dg1'));
    renderControls();
    renderInspector();
  });
  document.querySelector<HTMLButtonElement>('#btnAnsi50Fault')?.addEventListener('click',()=>{
    const targetBrk=state.closed.bowFeed?'bowFeed':state.closed.craneFeed?'craneFeed':'propFeed';
    setMessage(simEngine.injectAnsi50ShortCircuit(targetBrk,state));
    refresh();
  });
  document.querySelector<HTMLButtonElement>('#btnAnsi87Fault')?.addEventListener('click',()=>{
    setMessage(simEngine.injectAnsi87Differential('txA',state));
    refresh();
  });
  document.querySelector<HTMLButtonElement>('#btnTriggerBlackout')?.addEventListener('click',()=>{
    setMessage(simEngine.triggerBlackout(state));
    refresh();
  });
  document.querySelector<HTMLButtonElement>('#btnStartRecovery')?.addEventListener('click',()=>{
    setMessage(simEngine.startPmsRecovery(state,0));
    refresh();
  });
  document.querySelector<HTMLButtonElement>('#btnFaultHv')?.addEventListener('click',()=>{
    setMessage(simEngine.toggleEarthFault('hv'));
    renderControls();
    renderInspector();
  });
  document.querySelector<HTMLButtonElement>('#btnFaultLv')?.addEventListener('click',()=>{
    setMessage(simEngine.toggleEarthFault('lv'));
    renderControls();
    renderInspector();
  });
  document.querySelector<HTMLButtonElement>('#btnAckAlarms')?.addEventListener('click',()=>{
    simEngine.acknowledgeAllAlarms();
    updateLiveTelemetryDOM();
  });
  updateLiveTelemetryDOM();
}
function nodeClass(e:Equipment){return e.kind==='generator'||e.kind==='emergency-generator'?'source':e.kind==='bus'||e.kind==='emergency-bus'?'bus':e.kind==='future'?'future':'equipment';}
function svgEsc(value:string){return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');}
interface RouteDef {
  points: [number, number][];
  breaker?: { pos: [number, number]; orientation: 'h' | 'v' };
}

const SVG_BASE_WIDTH = 1500;
const SVG_BASE_HEIGHT = 960;

const ORTHOGONAL_ROUTES: Record<string, RouteDef> = {
  // --- 6.6 kV Generation Sources (Straight vertical lines down to 6.6 kV bus) ---
  gb1: {
    points: [[110, 134], [110, 180]],
    breaker: { pos: [110, 155], orientation: 'v' }
  },
  gb2: {
    points: [[240, 134], [240, 180]],
    breaker: { pos: [240, 155], orientation: 'v' }
  },
  shoreBreaker: {
    points: [[380, 134], [380, 180]],
    breaker: { pos: [380, 155], orientation: 'v' }
  },
  bessBreaker: {
    points: [[1050, 126], [1050, 180]],
    breaker: { pos: [1050, 155], orientation: 'v' }
  },
  gb3: {
    points: [[1190, 134], [1190, 180]],
    breaker: { pos: [1190, 155], orientation: 'v' }
  },
  gb4: {
    points: [[1320, 134], [1320, 180]],
    breaker: { pos: [1320, 155], orientation: 'v' }
  },

  // --- 6.6 kV Bus Tie ---
  tie: {
    points: [[710, 180], [790, 180]],
    breaker: { pos: [750, 180], orientation: 'h' }
  },

  // --- 6.6 kV Feeders & Heavy Machinery ---
  propFeed: {
    points: [[480, 180], [480, 251]],
    breaker: { pos: [480, 215], orientation: 'v' }
  },
  driveMotor: {
    points: [[480, 299], [480, 324]]
  },
  shaft: {
    points: [[480, 356], [480, 383]]
  },

  // Reefer Distribution Transformers A & B (6.6 kV / 440 V, 1.5 MVA)
  reeferAFeed: {
    points: [[580, 180], [580, 246]],
    breaker: { pos: [580, 215], orientation: 'v' }
  },
  txReeferAOut: {
    points: [[580, 274], [580, 326]]
  },
  reeferPlugA: {
    points: [[580, 354], [580, 381]]
  },

  // Main Step-Down Transformers A & B (6.6 kV / 440 V, 2.5 MVA)
  txAFeed: {
    points: [[680, 180], [680, 246]],
    breaker: { pos: [680, 215], orientation: 'v' }
  },
  txAOut: {
    points: [[680, 274], [680, 440]],
    breaker: { pos: [680, 350], orientation: 'v' }
  },

  txBFeed: {
    points: [[820, 180], [820, 246]],
    breaker: { pos: [820, 215], orientation: 'v' }
  },
  txBOut: {
    points: [[820, 274], [820, 440]],
    breaker: { pos: [820, 350], orientation: 'v' }
  },

  reeferBFeed: {
    points: [[920, 180], [920, 246]],
    breaker: { pos: [920, 215], orientation: 'v' }
  },
  txReeferBOut: {
    points: [[920, 274], [920, 326]]
  },
  reeferPlugB: {
    points: [[920, 354], [920, 381]]
  },

  bowFeed: {
    points: [[1250, 180], [1250, 251]],
    breaker: { pos: [1250, 215], orientation: 'v' }
  },

  // --- 440 V Bus Tie ---
  lvTie: {
    points: [[710, 440], [790, 440]],
    breaker: { pos: [750, 440], orientation: 'h' }
  },

  // --- 440 V Bus A Feeders & Control TX A ---
  galley440Feed: {
    points: [[110, 440], [110, 514]],
    breaker: { pos: [110, 478], orientation: 'v' }
  },
  fire1Feed: {
    points: [[230, 440], [230, 514]],
    breaker: { pos: [230, 478], orientation: 'v' }
  },
  cooling1Feed: {
    points: [[350, 440], [350, 514]],
    breaker: { pos: [350, 478], orientation: 'v' }
  },
  airCompFeed: {
    points: [[290, 440], [290, 600], [274, 600]],
    breaker: { pos: [290, 478], orientation: 'v' }
  },
  craneFeed: {
    points: [[470, 440], [470, 514]],
    breaker: { pos: [470, 478], orientation: 'v' }
  },
  conAAcb: {
    points: [[600, 440], [600, 546]],
    breaker: { pos: [600, 492], orientation: 'v' }
  },
  txConAOut: {
    points: [[600, 574], [600, 650]]
  },
  esbTieFeed: {
    points: [[80, 440], [80, 840]],
    breaker: { pos: [80, 640], orientation: 'v' }
  },

  // --- 440 V Bus B Feeders & Control TX B ---
  conBAcb: {
    points: [[900, 440], [900, 546]],
    breaker: { pos: [900, 492], orientation: 'v' }
  },
  txConBOut: {
    points: [[900, 574], [900, 650]]
  },
  fire2Feed: {
    points: [[1030, 440], [1030, 514]],
    breaker: { pos: [1030, 478], orientation: 'v' }
  },
  cooling2Feed: {
    points: [[1150, 440], [1150, 514]],
    breaker: { pos: [1150, 478], orientation: 'v' }
  },
  ventFanFeed: {
    points: [[1090, 440], [1090, 600], [1074, 600]],
    breaker: { pos: [1090, 478], orientation: 'v' }
  },
  ballastFeed: {
    points: [[1270, 440], [1270, 514]],
    breaker: { pos: [1270, 478], orientation: 'v' }
  },
  bilgeFeed: {
    points: [[1390, 440], [1390, 514]],
    breaker: { pos: [1390, 478], orientation: 'v' }
  },

  // --- 220 V Bus Tie & Feeders ---
  consumerTie: {
    points: [[710, 650], [790, 650]],
    breaker: { pos: [750, 650], orientation: 'h' }
  },
  lightAFeed: {
    points: [[520, 650], [520, 706]],
    breaker: { pos: [520, 678], orientation: 'v' }
  },
  galleySmallFeed: {
    points: [[650, 650], [650, 706]],
    breaker: { pos: [650, 678], orientation: 'v' }
  },
  navFeed: {
    points: [[900, 650], [900, 706]],
    breaker: { pos: [900, 678], orientation: 'v' }
  },

  // --- 440 V SOLAS Emergency Switchboard (ESB) Connections ---
  egBreaker: {
    points: [[150, 804], [150, 840]],
    breaker: { pos: [150, 818], orientation: 'v' }
  },
  eSteerFeed: {
    points: [[260, 840], [260, 901]],
    breaker: { pos: [260, 870], orientation: 'v' }
  },
  eFireFeed: {
    points: [[400, 840], [400, 899]],
    breaker: { pos: [400, 870], orientation: 'v' }
  },
  eLightFeed: {
    points: [[540, 840], [540, 901]],
    breaker: { pos: [540, 870], orientation: 'v' }
  },
  eRadioFeed: {
    points: [[680, 840], [680, 901]],
    breaker: { pos: [680, 870], orientation: 'v' }
  },
  navEmFeed: {
    points: [[900, 840], [900, 736]],
    breaker: { pos: [900, 788], orientation: 'v' }
  }
};

function getRoute(c: Connection, a: Equipment, b: Equipment): RouteDef {
  if (ORTHOGONAL_ROUTES[c.id]) return ORTHOGONAL_ROUTES[c.id];
  const midX = Math.round((a.sx + b.sx) / 2);
  const points: [number, number][] = [[a.sx, a.sy], [midX, a.sy], [midX, b.sy], [b.sx, b.sy]];
  return {
    points,
    breaker: c.breaker ? { pos: [midX, Math.round((a.sy + b.sy) / 2)], orientation: 'v' } : undefined
  };
}

const schematicState = {
  zoom: 1.0,
  panX: 0,
  panY: 0
};

function clientToSvgPoint(svg: SVGSVGElement, clientX: number, clientY: number): { x: number; y: number } {
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const ctm = svg.getScreenCTM();
  if (ctm) {
    try {
      return pt.matrixTransform(ctm.inverse());
    } catch (_) {}
  }
  return { x: SVG_BASE_WIDTH / 2, y: SVG_BASE_HEIGHT / 2 };
}

function updateSchematicViewBox() {
  const svg = document.querySelector<SVGSVGElement>('#schematicHost svg');
  if (!svg) return;
  const w = SVG_BASE_WIDTH / schematicState.zoom;
  const h = SVG_BASE_HEIGHT / schematicState.zoom;
  svg.setAttribute('viewBox', `${schematicState.panX} ${schematicState.panY} ${w} ${h}`);
  const resetBtn = document.querySelector<HTMLButtonElement>('#schematicReset');
  if (resetBtn) resetBtn.textContent = `${Math.round(schematicState.zoom * 100)}%`;
}

export function fitSchematicToScreen() {
  schematicState.zoom = 1.0;
  schematicState.panX = 0;
  schematicState.panY = 0;
  updateSchematicViewBox();
}

function zoomSchematic(factor: number) {
  const host = document.querySelector<HTMLElement>('#schematicHost');
  if (!host) return;
  const oldZoom = schematicState.zoom;
  const newZoom = Math.max(0.4, Math.min(5.0, oldZoom * factor));
  if (Math.abs(newZoom - oldZoom) < 0.001) return;
  
  const oldW = SVG_BASE_WIDTH / oldZoom;
  const oldH = SVG_BASE_HEIGHT / oldZoom;
  const newW = SVG_BASE_WIDTH / newZoom;
  const newH = SVG_BASE_HEIGHT / newZoom;
  
  const cursorSvgX = schematicState.panX + 0.5 * oldW;
  const cursorSvgY = schematicState.panY + 0.5 * oldH;
  
  schematicState.panX = cursorSvgX - 0.5 * newW;
  schematicState.panY = cursorSvgY - 0.5 * newH;
  schematicState.zoom = newZoom;
  updateSchematicViewBox();
}

function initSchematicInteractions() {
  const host = document.querySelector<HTMLElement>('#schematicHost');
  if (!host || host.dataset.interactive) return;
  host.dataset.interactive = 'true';

  let isDown = false;
  let startX = 0, startY = 0;
  let startPanX = 0, startPanY = 0;
  let hasMoved = false;

  const activePointers = new Map<number, { x: number; y: number }>();
  let initialPinchDist = 0;
  let initialPinchZoom = 1.0;

  host.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      isDown = true;
      startX = e.clientX;
      startY = e.clientY;
      startPanX = schematicState.panX;
      startPanY = schematicState.panY;
      hasMoved = false;
      try { host.setPointerCapture(e.pointerId); } catch (_) {}
    } else if (activePointers.size === 2) {
      isDown = false;
      const pts = Array.from(activePointers.values());
      initialPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      initialPinchZoom = schematicState.zoom;
    }
  });

  window.addEventListener('pointermove', (e: PointerEvent) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (initialPinchDist > 5) {
        const factor = dist / initialPinchDist;
        const newZoom = Math.max(0.4, Math.min(5.0, initialPinchZoom * factor));
        schematicState.zoom = newZoom;
        updateSchematicViewBox();
      }
      return;
    }

    if (!isDown) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!hasMoved && Math.hypot(dx, dy) > 4) {
      hasMoved = true;
      host.classList.add('is-panning');
    }
    if (hasMoved) {
      const svg = host.querySelector<SVGSVGElement>('svg');
      const rect = svg ? svg.getBoundingClientRect() : host.getBoundingClientRect();
      const scaleX = (SVG_BASE_WIDTH / schematicState.zoom) / (rect.width || host.clientWidth || 1);
      const scaleY = (SVG_BASE_HEIGHT / schematicState.zoom) / (rect.height || host.clientHeight || 1);
      schematicState.panX = startPanX - dx * scaleX;
      schematicState.panY = startPanY - dy * scaleY;
      updateSchematicViewBox();
    }
  });

  const onPointerEnd = (e: PointerEvent) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size === 0) {
      if (isDown) {
        isDown = false;
        host.classList.remove('is-panning');
        try { host.releasePointerCapture(e.pointerId); } catch (_) {}
      }
    } else if (activePointers.size === 1) {
      const remaining = Array.from(activePointers.values())[0];
      isDown = true;
      startX = remaining.x;
      startY = remaining.y;
      startPanX = schematicState.panX;
      startPanY = schematicState.panY;
      hasMoved = false;
    }
  };

  window.addEventListener('pointerup', onPointerEnd);
  window.addEventListener('pointercancel', onPointerEnd);

  host.addEventListener('click', (e: MouseEvent) => {
    if (hasMoved) {
      e.stopPropagation();
      e.preventDefault();
      hasMoved = false;
    }
  }, true);

  host.addEventListener('wheel', (e: WheelEvent) => {
    e.preventDefault();
    const svg = host.querySelector<SVGSVGElement>('svg');
    if (!svg) return;
    const oldZoom = schematicState.zoom;
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    const newZoom = Math.max(0.4, Math.min(5.0, oldZoom * factor));
    if (Math.abs(newZoom - oldZoom) < 0.001) return;

    const focal = clientToSvgPoint(svg, e.clientX, e.clientY);
    const oldW = SVG_BASE_WIDTH / oldZoom;
    const oldH = SVG_BASE_HEIGHT / oldZoom;
    const newW = SVG_BASE_WIDTH / newZoom;
    const newH = SVG_BASE_HEIGHT / newZoom;

    const fracX = (focal.x - schematicState.panX) / oldW;
    const fracY = (focal.y - schematicState.panY) / oldH;

    schematicState.panX = focal.x - fracX * newW;
    schematicState.panY = focal.y - fracY * newH;
    schematicState.zoom = newZoom;
    updateSchematicViewBox();
  }, { passive: false });

  host.addEventListener('dblclick', (e: MouseEvent) => {
    if ((e.target as HTMLElement)?.closest('[data-select], button')) return;
    zoomSchematic(1.5);
  });

  document.querySelector('#schematicFit')?.addEventListener('click', fitSchematicToScreen);
  document.querySelector('#schematicZoomIn')?.addEventListener('click', () => zoomSchematic(1.25));
  document.querySelector('#schematicZoomOut')?.addEventListener('click', () => zoomSchematic(0.8));
  document.querySelector('#schematicReset')?.addEventListener('click', fitSchematicToScreen);

  document.querySelector('#schematicLegendHeader')?.addEventListener('click', () => {
    document.querySelector('#schematicLegendCard')?.classList.toggle('collapsed');
  });
}

interface BusbarDef {
  id: string;
  x1: number;
  x2: number;
  y: number;
  label: string;
  voltageType: 'hv' | 'lv' | 'consumer' | 'emergency';
}

const BUSBARS: BusbarDef[] = [
  { id: 'busA', x1: 80, x2: 710, y: 180, label: '6.6 kV MAIN SWITCHBOARD - BUS A (PORT)', voltageType: 'hv' },
  { id: 'busB', x1: 790, x2: 1420, y: 180, label: '6.6 kV MAIN SWITCHBOARD - BUS B (STARBOARD)', voltageType: 'hv' },
  { id: 'lvBusA', x1: 80, x2: 710, y: 440, label: '440 V MAIN SWITCHBOARD - BUS A (PORT)', voltageType: 'lv' },
  { id: 'lvBusB', x1: 790, x2: 1420, y: 440, label: '440 V MAIN SWITCHBOARD - BUS B (STARBOARD)', voltageType: 'lv' },
  { id: 'consumerA', x1: 480, x2: 710, y: 650, label: '220 V SUB-BOARD - BUS A (PORT)', voltageType: 'consumer' },
  { id: 'consumerB', x1: 790, x2: 1020, y: 650, label: '220 V SUB-BOARD - BUS B (STARBOARD)', voltageType: 'consumer' },
  { id: 'eBus', x1: 80, x2: 920, y: 840, label: '440 V EMERGENCY SWITCHBOARD (ESB)', voltageType: 'emergency' }
];

const GENERATOR_IDS = ['dg1', 'dg2', 'dg3', 'dg4', 'eg'];

interface TxDef {
  id: string;
  name: string;
  ratio: string;
  rating: string;
  labelSide: 'left' | 'right';
}

const TRANSFORMERS: TxDef[] = [
  { id: 'txA', name: 'TX A', ratio: '(6.6kV/440V)', rating: '2.5 MVA', labelSide: 'left' },
  { id: 'txB', name: 'TX B', ratio: '(6.6kV/440V)', rating: '2.5 MVA', labelSide: 'right' },
  { id: 'txReeferA', name: 'TX REEFER A', ratio: '(6.6kV/440V)', rating: '1.5 MVA', labelSide: 'left' },
  { id: 'txReeferB', name: 'TX REEFER B', ratio: '(6.6kV/440V)', rating: '1.5 MVA', labelSide: 'right' },
  { id: 'txConA', name: 'TX CON A', ratio: '(440V/220V)', rating: '500 kVA', labelSide: 'left' },
  { id: 'txConB', name: 'TX CON B', ratio: '(440V/220V)', rating: '500 kVA', labelSide: 'right' }
];

const BREAKER_LABELS: Record<string, { label: string; offset: [number, number]; anchor: 'start' | 'end' | 'middle' }> = {
  tie: { label: '6.6kV BUS TIE', offset: [0, -16], anchor: 'middle' },
  lvTie: { label: '440V BUS TIE', offset: [0, -16], anchor: 'middle' },
  consumerTie: { label: '220V BUS TIE', offset: [0, -16], anchor: 'middle' },
  txAFeed: { label: 'TX A VCB', offset: [-14, 4], anchor: 'end' },
  txAOut: { label: 'TX A 440V ACB', offset: [16, 4], anchor: 'start' },
  txBFeed: { label: 'TX B VCB', offset: [16, 4], anchor: 'start' },
  txBOut: { label: 'TX B 440V ACB', offset: [16, 4], anchor: 'start' },
  reeferAFeed: { label: 'REEFER A VCB', offset: [-14, 4], anchor: 'end' },
  reeferBFeed: { label: 'REEFER B VCB', offset: [16, 4], anchor: 'start' },
  propFeed: { label: 'DRIVE 1 VCB', offset: [16, 4], anchor: 'start' },
  bowFeed: { label: 'THRUSTER VCB', offset: [16, 4], anchor: 'start' },
  galley440Feed: { label: 'GALLEY 440V ACB', offset: [-14, 4], anchor: 'end' },
  conAAcb: { label: 'CON A ACB', offset: [-14, 4], anchor: 'end' },
  conBAcb: { label: 'CON B ACB', offset: [16, 4], anchor: 'start' },
  esbTieFeed: { label: 'ESB TIE ACB (Norm. Closed)', offset: [16, 4], anchor: 'start' },
  egBreaker: { label: 'EDG CB', offset: [16, 4], anchor: 'start' },
  navEmFeed: { label: 'NAV ABT (ESB FEED)', offset: [16, 4], anchor: 'start' }
};

function connectionVoltageType(c: Connection): 'hv' | 'lv' | 'consumer' | 'emergency' {
  if (['esbTieFeed', 'egBreaker', 'eSteerFeed', 'eFireFeed', 'eLightFeed', 'eRadioFeed', 'navEmFeed'].includes(c.id)) {
    return 'emergency';
  }
  if (['txConAOut', 'txConBOut', 'consumerTie', 'lightAFeed', 'galleySmallFeed', 'navFeed'].includes(c.id)) {
    return 'consumer';
  }
  if (['txAOut', 'txBOut', 'lvTie', 'galley440Feed', 'fire1Feed', 'cooling1Feed', 'craneFeed', 'conAAcb', 'conBAcb', 'fire2Feed', 'cooling2Feed', 'ballastFeed', 'bilgeFeed'].includes(c.id)) {
    return 'lv';
  }
  return 'hv';
}

function renderSchematic(){
  const host=document.querySelector('#schematicHost')!;

  // 1. Compartment / Fire Bulkhead Enclosures (Rev A Architecture)
  const compartmentsSvg = `
    <g class="compartment-boundaries">
      <rect x="50" y="145" width="1400" height="495" class="boundary-box a60" rx="8" />
      <text x="750" y="162" class="boundary-label a60" text-anchor="middle">[A-60 FIRE BULKHEAD] ENGINE CONTROL ROOM &amp; MAIN SWITCHBOARD ENCLOSURE</text>

      <path d="M 750 145 L 750 88" class="arc-duct-line" />
      <rect x="715" y="68" width="70" height="20" class="arc-cowl-box" rx="3" />
      <text x="750" y="82" class="arc-cowl-label" text-anchor="middle">[ARC DUCT] → OPEN AIR</text>

      <rect x="1185" y="215" width="135" height="150" class="boundary-box watertight" rx="6" />
      <text x="1252" y="232" class="boundary-label watertight" text-anchor="middle">[WATERTIGHT] BOW THRUSTER</text>

      <rect x="50" y="745" width="780" height="200" class="boundary-box solas-eg" rx="8" />
      <text x="440" y="762" class="boundary-label solas-eg" text-anchor="middle">EMERGENCY GENERATOR ROOM (ABOVE BULKHEAD DECK · SOLAS II-1)</text>
    </g>
  `;

  // 2. Busbars (Bold horizontal lines matching Rev A standard)
  const busbarSvg = BUSBARS.map(b => {
    const isLive = live.has(b.id);
    const isSel = selected === b.id;
    const eq = byId[b.id];
    const midX = (b.x1 + b.x2) / 2;
    return `
      <g class="diagram-busbar ${b.voltageType} ${isLive ? 'live' : 'dead'} ${isSel ? 'selected' : ''}" data-select="${b.id}" tabindex="0" role="button" aria-label="Inspect ${svgEsc(eq?.name || b.label)}">
        <line class="busbar-hit" x1="${b.x1}" y1="${b.y}" x2="${b.x2}" y2="${b.y}" stroke="transparent" stroke-width="26" />
        <line class="busbar-line" x1="${b.x1}" y1="${b.y}" x2="${b.x2}" y2="${b.y}" />
        <text class="busbar-label ${b.voltageType}" x="${midX}" y="${b.y - 12}" text-anchor="middle">${svgEsc(b.label)}</text>
        <title>${svgEsc(eq?.name || b.label)} · ${isLive ? 'POWERED' : 'DEAD'}</title>
      </g>
    `;
  }).join('');

  // 3. Generators (Circular symbols with sine waves)
  const genSvg = GENERATOR_IDS.map(gid => {
    const e = byId[gid];
    if (!e) return '';
    const isLive = live.has(gid);
    const isRunning = !!state.running[gid];
    const isSel = selected === gid;
    const isEg = gid === 'eg';
    const subText = isEg ? '440V / 600kW' : '6.6kV / 3.5MW';
    const r = 24;
    return `
      <g class="gen-symbol ${isEg ? 'emergency' : 'hv'} ${isLive ? 'live' : isRunning ? 'running' : 'dead'} ${isSel ? 'selected' : ''}" data-select="${gid}" tabindex="0" role="button" aria-label="Inspect ${svgEsc(e.name)}">
        <text class="gen-sub" x="${e.sx}" y="${e.sy - 36}">${subText}</text>
        <text class="gen-title" x="${e.sx}" y="${e.sy - 26}">${svgEsc(e.short)}</text>
        <circle cx="${e.sx}" cy="${e.sy}" r="${r}" />
        <path class="gen-sine" d="M ${e.sx - 12} ${e.sy} Q ${e.sx - 6} ${e.sy - 8} ${e.sx} ${e.sy} T ${e.sx + 12} ${e.sy}" />
        <title>${svgEsc(e.name)} · ${isRunning ? 'RUNNING' : 'STOPPED'} · ${isLive ? 'POWERED' : 'NOT POWERED'}</title>
      </g>
    `;
  }).join('');

  // 4. Shore Connection (Purple header & symbol)
  const shoreEq = byId['shore'];
  const isShoreLive = live.has('shore');
  const isShoreRunning = !!state.running['shore'];
  const isShoreSel = selected === 'shore';
  const shoreSvg = `
    <g class="shore-symbol ${isShoreLive ? 'live' : 'dead'} ${isShoreSel ? 'selected' : ''}" data-select="shore" tabindex="0" role="button" aria-label="Inspect ${svgEsc(shoreEq?.name || 'Shore Connection')}">
      <text class="shore-title" x="${shoreEq.sx}" y="${shoreEq.sy - 24}">SHORE POWER</text>
      <text class="shore-sub" x="${shoreEq.sx}" y="${shoreEq.sy - 12}">(6.6kV Cold Ironing)</text>
      <title>${svgEsc(shoreEq?.name || 'Shore Connection')} · ${isShoreRunning ? 'CONNECTED' : 'DISCONNECTED'}</title>
    </g>
  `;

  // 5. Transformers (Dual interlocking circles with ratings)
  const txSvg = TRANSFORMERS.map(t => {
    const e = byId[t.id];
    if (!e) return '';
    const isLive = live.has(t.id);
    const isSel = selected === t.id;
    const r = 14;
    const y1 = e.sy - 8;
    const y2 = e.sy + 8;
    const isLeft = t.labelSide === 'left';
    const lx = isLeft ? e.sx - 24 : e.sx + 24;
    const rx = isLeft ? e.sx + 24 : e.sx - 24;
    const anchor = isLeft ? 'end' : 'start';
    const ratingAnchor = isLeft ? 'start' : 'end';
    return `
      <g class="tx-symbol ${isLive ? 'live' : 'dead'} ${isSel ? 'selected' : ''}" data-select="${t.id}" tabindex="0" role="button" aria-label="Inspect ${svgEsc(e.name)}">
        <circle class="tx-coil" cx="${e.sx}" cy="${y1}" r="${r}" />
        <circle class="tx-coil" cx="${e.sx}" cy="${y2}" r="${r}" />
        <text class="tx-tag" x="${lx}" y="${e.sy - 6}" text-anchor="${anchor}">${t.name}</text>
        <text class="tx-ratio" x="${lx}" y="${e.sy + 6}" text-anchor="${anchor}">${t.ratio}</text>
        <text class="tx-rating" x="${rx}" y="${e.sy}" text-anchor="${ratingAnchor}">${t.rating}</text>
        <title>${svgEsc(e.name)} · ${t.rating} · ${isLive ? 'ENERGIZED' : 'DE-ENERGIZED'}</title>
      </g>
    `;
  }).join('');

  // 6. Equipment Nodes: Motor (M) circles for Pumps/Cranes, Boxes for Boards, Shunt Trip Station for Galley
  const skipEquipmentIds = new Set([
    ...BUSBARS.map(b => b.id),
    ...GENERATOR_IDS,
    'shore',
    ...TRANSFORMERS.map(t => t.id)
  ]);

  let shuntStationSvg = '';

  const equipmentSvg = equipment.filter(e => !skipEquipmentIds.has(e.id)).map(e => {
    const isLive = live.has(e.id);
    const isSel = selected === e.id;
    const isPumpOrCrane = e.kind === 'pump' || e.id === 'crane';

    // Pumps & Cranes: Circular motor symbol (M) with ~ wave per standard single-line CAD
    if (isPumpOrCrane) {
      const r = 16;
      const vType = e.id === 'eFire' ? 'emergency' : 'lv';
      return `
        <g class="diagram-node motor-symbol ${vType} ${isLive ? 'live' : 'dead'} ${isSel ? 'selected' : ''}" data-select="${e.id}" tabindex="0" role="button" aria-label="Inspect ${svgEsc(e.name)}">
          <circle cx="${e.sx}" cy="${e.sy}" r="${r}" />
          <text class="motor-symbol-m" x="${e.sx}" y="${e.sy + 2}" text-anchor="middle">M</text>
          <text class="motor-symbol-tilde" x="${e.sx}" y="${e.sy + 8}" text-anchor="middle">~</text>
          <text class="node-single-label" x="${e.sx}" y="${e.sy + 28}" text-anchor="middle">${svgEsc(e.short)}</text>
          <title>${svgEsc(e.name)} · ${isLive ? 'POWERED' : 'NOT POWERED'}</title>
        </g>
      `;
    }

    // 440 V Galley Primary Board: Include adjacent Emergency Remote Shunt Trip Pushbutton
    if (e.id === 'galley440') {
      shuntStationSvg = `
        <g class="sld-shunt-station ${simEngine.galleyShuntTripped ? 'tripped' : 'armed'}" id="sldShuntTripBtn" data-select="galley440Feed" tabindex="0" role="button" aria-label="Emergency Shunt Trip Pushbutton (SOLAS II-2 Reg 9.2)">
          <rect x="156" y="508" width="46" height="44" rx="5" class="shunt-station-housing" />
          <circle cx="179" cy="526" r="12" class="shunt-mushroom-btn" />
          <circle cx="179" cy="526" r="7" class="shunt-mushroom-center" />
          <text x="179" y="546" text-anchor="middle" class="shunt-station-label">${simEngine.galleyShuntTripped ? 'RESET' : 'TRIP'}</text>
          <title>440 V Galley Emergency Remote Shunt Trip (SOLAS II-2 Reg 9.2 / BV NR467) · Click to ${simEngine.galleyShuntTripped ? 'Reset' : 'Trip'}</title>
        </g>
      `;
    }

    const isDriveOrBow = e.id === 'drive' || e.id === 'bow';
    const isMotorOrProp = e.id === 'motor' || e.id === 'prop';
    const w = isDriveOrBow ? 116 : isMotorOrProp ? 84 : 88;
    const h = isDriveOrBow ? 48 : isMotorOrProp ? 24 : 32;
    const rx = 4;
    const x = e.sx - w / 2;
    const y = e.sy - h / 2;

    let content = '';
    if (e.id === 'drive') {
      content = `
        <text class="drive-title" x="${e.sx}" y="${e.sy - 4}" text-anchor="middle">PROPULSION</text>
        <text class="drive-sub" x="${e.sx}" y="${e.sy + 12}" text-anchor="middle">VFD DRIVE 1</text>
      `;
    } else if (e.id === 'bow') {
      content = `
        <text class="drive-title" x="${e.sx}" y="${e.sy - 4}" text-anchor="middle">BOW THRUSTER</text>
        <text class="drive-sub" x="${e.sx}" y="${e.sy + 12}" text-anchor="middle">VFD DRIVE 2</text>
      `;
    } else if (e.id === 'motor') {
      content = `<text class="node-single-label" x="${e.sx}" y="${e.sy + 4}" text-anchor="middle">MOTOR 6.6kV</text>`;
    } else if (e.id === 'prop') {
      content = `<text class="node-single-label" x="${e.sx}" y="${e.sy + 4}" text-anchor="middle">PROP SHAFT</text>`;
    } else {
      const nameParts = e.short.split(' ');
      let line1 = e.short;
      let line2 = '';
      if (nameParts.length > 2) {
        line1 = nameParts.slice(0, 2).join(' ');
        line2 = nameParts.slice(2).join(' ');
      } else if (nameParts.length === 2 && e.short.length > 10) {
        line1 = nameParts[0];
        line2 = nameParts[1];
      }

      if (line2) {
        content = `
          <text class="node-line1" x="${e.sx}" y="${e.sy - 2}" text-anchor="middle">${svgEsc(line1)}</text>
          <text class="node-line2" x="${e.sx}" y="${e.sy + 9}" text-anchor="middle">${svgEsc(line2)}</text>
        `;
      } else {
        content = `
          <text class="node-single-label" x="${e.sx}" y="${e.sy + 4}" text-anchor="middle">${svgEsc(line1)}</text>
        `;
      }
    }

    return `
      <g class="diagram-node ${nodeClass(e)} ${isLive ? 'live' : 'dead'} ${isSel ? 'selected' : ''}" data-select="${e.id}" tabindex="0" role="button" aria-label="Inspect ${svgEsc(e.name)}">
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" />
        ${content}
        <title>${svgEsc(e.name)} · ${isLive ? 'POWERED' : 'NOT POWERED'}</title>
      </g>
    `;
  }).join('');

  // 7. Power Paths and Breakers (Single clean line per equipment, color-coded by voltage)
  const paths = connections.map(c => {
    const a = byId[c.from], b = byId[c.to];
    const status = connectionState(c, state, live);
    const route = getRoute(c, a, b);
    const d = 'M ' + route.points.map(p => `${p[0]} ${p[1]}`).join(' L ');
    const vType = connectionVoltageType(c);
    const isDashed = vType === 'emergency';

    let breaker = '';
    if (c.breaker && route.breaker) {
      const { pos: [bx, by], orientation } = route.breaker;
      const isClosed = !!state.closed[c.id];
      const bInfo = BREAKER_LABELS[c.id];
      let labelSvg = '';
      if (bInfo) {
        labelSvg = `<text class="breaker-label" x="${bx + bInfo.offset[0]}" y="${by + bInfo.offset[1]}" text-anchor="${bInfo.anchor}">${bInfo.label}</text>`;
      }

      let symbolContent = '';
      if (isClosed) {
        symbolContent = `
          <line class="breaker-cross" x1="${bx - 6}" y1="${by - 6}" x2="${bx + 6}" y2="${by + 6}" />
          <line class="breaker-cross" x1="${bx + 6}" y1="${by - 6}" x2="${bx - 6}" y2="${by + 6}" />
        `;
      } else {
        symbolContent = `
          <line class="breaker-open-blade" x1="${bx - 5}" y1="${by + 6}" x2="${bx + 6}" y2="${by - 6}" />
        `;
      }

      breaker = `
        <g class="breaker-symbol ${status} ${vType} ${isClosed ? 'closed' : 'open'} ${selected === c.id ? 'selected' : ''}" data-select="${c.id}" tabindex="0" role="button" aria-label="Inspect ${svgEsc(c.name)}">
          <rect x="${bx - 10}" y="${by - 10}" width="20" height="20" rx="3" />
          ${symbolContent}
          ${labelSvg}
          <title>${svgEsc(c.name)} · ${isClosed ? 'CLOSED' : 'OPEN'} · ${status}</title>
        </g>
      `;
    }

    return `
      <g class="diagram-path ${status} ${vType} ${isDashed ? 'dashed-tie' : ''} ${selected === c.id ? 'selected' : ''}" data-select="${c.id}" tabindex="0" role="button" aria-label="Inspect ${svgEsc(c.name)}">
        <path class="power-line-base" d="${d}" />
        ${status === 'live' && !isDashed ? `<path class="power-flow-anim" d="${d}" />` : ''}
        <title>${svgEsc(c.name)} · ${status}</title>
      </g>
      ${breaker}
    `;
  }).join('');

  // 8. Header
  const headerSvg = `
    <g class="diagram-header">
      <text class="diagram-main-title" x="750" y="44" text-anchor="middle">Main power distribution — single-line diagram</text>
      <text class="diagram-subtitle" x="750" y="66" text-anchor="middle">Split 6.6 kV / 440 V / 220 V switchboards with SOLAS emergency supply</text>
    </g>
  `;

  const vbW = SVG_BASE_WIDTH / schematicState.zoom;
  const vbH = SVG_BASE_HEIGHT / schematicState.zoom;
  host.innerHTML = `
    <div class="diagram-wrap">
      <svg viewBox="${schematicState.panX} ${schematicState.panY} ${vbW} ${vbH}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Dual-Bus Redundant Marine Power System Single Line Diagram">
        <rect width="${SVG_BASE_WIDTH}" height="${SVG_BASE_HEIGHT}" fill="#071220" />
        ${headerSvg}
        ${compartmentsSvg}
        ${paths}
        ${busbarSvg}
        ${txSvg}
        ${genSvg}
        ${shoreSvg}
        ${equipmentSvg}
        ${shuntStationSvg}
      </svg>
    </div>
  `;

  host.querySelectorAll<SVGGElement>('[data-select]').forEach(g => {
    g.addEventListener('click', () => select(g.dataset.select!));
    g.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select(g.dataset.select!);
      }
    });
  });

  // Wire interactive Emergency Shunt Trip Pushbutton on SLD
  host.querySelector('#sldShuntTripBtn')?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (simEngine.galleyShuntTripped) {
      setMessage(simEngine.resetGalleyShunt());
    } else {
      setMessage(simEngine.tripGalleyShunt(state));
    }
    refresh();
  });
}
function relatedControls(id:string){const related=connections.filter(c=>c.from===id||c.to===id).filter(c=>c.breaker);if(!related.length)return '';return `<div class="inspector-related"><h4>Connected breakers</h4>${related.map(c=>`<div class="related-row"><button data-select="${c.id}" type="button">${c.name}</button><button class="feeder-state ${state.closed[c.id]?'closed':''}" data-breaker="${c.id}" type="button">${state.closed[c.id]?'CLOSED':'OPEN'}</button></div>`).join('')}</div>`;}
interface AssemblyPageInfo {
  url: string;
  title: string;
  subtitle: string;
  tag: string;
}



function getAssemblyPage(selectedId: string, model: ModelType | undefined): AssemblyPageInfo | null {
  // 1. Main Diesel Generators (DG 1-4)
  if (['dg1', 'dg2', 'dg3', 'dg4'].includes(selectedId) || (model === 'generator' && selectedId !== 'eg')) {
    return {
      url: resolveTeardownUrl('dg.html'),
      title: 'Marine Diesel Generating Set (DG 1-4) — 2,500 kVA / 6.6 kV',
      subtitle: '4-Stroke Medium-Speed Diesel (320mm/400mm) · 8-Pole Brushless Alternator · IEC 60092 & SOLAS Digital Twin',
      tag: 'IEC 60092 & SOLAS DIESEL GENERATOR'
    };
  }

  // 2. Emergency Diesel Generator (EDG)
  if (['eg', 'egBreaker'].includes(selectedId)) {
    return {
      url: resolveTeardownUrl('edg.html'),
      title: 'SOLAS Emergency Diesel Generator (EDG) — 600 kW / 440 V',
      subtitle: '4-Stroke High-Speed V12 Diesel · Radiator Cooling · Dual Electric/Hydraulic Starting · 10s Auto-Start',
      tag: 'SOLAS CH. II-1 EMERGENCY GENERATOR'
    };
  }

  // 3. 6.6 kV High-Voltage Shore Connection (HVSC / Cold Ironing)
  if (selectedId === 'shore') {
    return {
      url: resolveTeardownUrl('shore_power.html'),
      title: '6.6 kV High-Voltage Shore Connection (HVSC) Box & Cable Reel',
      subtitle: 'IEC/ISO/IEEE 80005-1 Cold Ironing Interface · Motorized Reel · Safety Interlock Earthing Switch · Pilot Wire Pin',
      tag: 'SHORE POWER HVSC CAD ASSEMBLY & SPECS'
    };
  }

  // 4. 6.6 kV Medium-Voltage Switchboard Lineup & Withdrawable VCBs
  if (
    ['gb1', 'gb2', 'gb3', 'gb4', 'tie', 'shoreBreaker', 'propFeed', 'bowFeed', 'txAFeed', 'txBFeed', 'reeferAFeed', 'reeferBFeed', 'busA', 'busB'].includes(selectedId) ||
    model === 'hv-board' ||
    (model === 'breaker' && !['lvTie', 'txAOut', 'txBOut', 'conAAcb', 'conBAcb', 'consumerTie', 'egBreaker'].includes(selectedId))
  ) {
    return {
      url: resolveTeardownUrl('vcb.html'),
      title: '3-Cubicle 6.6 kV MV Switchboard Lineup & Withdrawable VCB',
      subtitle: 'IEC 62271-200 Form 4b · 1250 A / 31.5 kA · Vacuum Interrupter, Auto Shutters & Racking Truck',
      tag: 'IEC 62271-200 6.6 kV SWITCHGEAR'
    };
  }

  // 5. 440 V / 220 V Main Low-Voltage Switchboard & Withdrawable ACB
  if (
    ['lvBusA', 'lvBusB', 'consumerA', 'consumerB', 'lvTie', 'txAOut', 'txBOut', 'conAAcb', 'conBAcb', 'consumerTie', 'lightsA', 'lightAFeed'].includes(selectedId) ||
    model === 'lv-board'
  ) {
    return {
      url: resolveTeardownUrl('lv_acb.html'),
      title: '440 V / 220 V Marine Main LV Switchboard & Withdrawable ACB',
      subtitle: 'IEC 61439-2 Form 4b · 3200 A / 65 kA · Drawout Air Circuit Breaker, De-Ion Arc Chutes & ETU',
      tag: 'IEC 61439-2 440 V MAIN SWITCHBOARD'
    };
  }

  // 6. 440 V SOLAS Emergency Switchboard (ESB) & Interlocks
  if (['esb', 'eBus', 'esbTieFeed', 'eLights', 'eLightFeed'].includes(selectedId)) {
    return {
      url: resolveTeardownUrl('esb.html'),
      title: '440 V / 220 V SOLAS Emergency Switchboard (ESB) & Interlocks',
      subtitle: 'SOLAS Ch. II-1 Essential Switchboard · Walking-Beam Interlocked Normal/EDG ACBs · ABT Transfer',
      tag: 'SOLAS EMERGENCY SWITCHBOARD'
    };
  }

  // 7. Marine Distribution & Reefer Transformers (6.6 kV / 440 V / 220 V)
  if (['txA', 'txB', 'txReeferA', 'txReeferB', 'txConA', 'txConB', 'txReeferAOut', 'txReeferBOut', 'txConAOut', 'txConBOut'].includes(selectedId) || model === 'transformer') {
    return {
      url: resolveTeardownUrl('tx.html'),
      title: 'Marine Dry-Type Cast Resin Distribution Transformer (6.6 kV / 440 V)',
      subtitle: '2.5 MVA / 1.5 MVA · Class H Nomex Cast-Resin Windings · Step-Lap Core · Pt100 Sensors · IP23 Forced Air',
      tag: 'MARINE CAST RESIN TRANSFORMER'
    };
  }

  // 8. Propulsion VFD Converter
  if (selectedId === 'drive' || selectedId === 'driveMotor' || model === 'drive') {
    return {
      url: resolveTeardownUrl('propulsion_vfd.html'),
      title: 'Marine Propulsion VFD Frequency Converter (6.6 kV / 6,000 kW)',
      subtitle: 'Medium-Voltage PWM Converter · Water-Cooled IGBT Inverter Stacks · DC-Link Capacitors · AFE Rectifier',
      tag: 'PROPULSION VFD DIGITAL TWIN'
    };
  }

  // 9. Electric Propulsion Motor
  if (selectedId === 'motor' || model === 'motor') {
    return {
      url: resolveTeardownUrl('prop_motor.html'),
      title: 'Marine Electric Propulsion Motor (5.6 kV / 6,000 kW TEWAC)',
      subtitle: '6.6 kV Form-Wound Stator · Laminated Squirrel-Cage Rotor · TEWAC Heat Exchanger · Sleeve Bearings',
      tag: 'PROPULSION MOTOR DIGITAL TWIN'
    };
  }

  // 10. Propeller, Tailshaft & Stern Tube
  if (selectedId === 'prop' || selectedId === 'shaft' || model === 'propeller') {
    return {
      url: resolveTeardownUrl('prop_shaft.html'),
      title: 'Marine Propulsion Shaftline & Fixed-Pitch NAB Propeller',
      subtitle: 'Kaplan 4-Blade Nickel-Aluminum-Bronze Propeller · Forged Tailshaft · Stern Tube Bearings & Lip Seals',
      tag: 'SHAFTLINE & PROPELLER DIGITAL TWIN'
    };
  }

  // 11. Bow Tunnel Thruster
  if (selectedId === 'bow' || model === 'thruster') {
    return {
      url: resolveTeardownUrl('bow_thruster.html'),
      title: 'Marine 6.6 kV / 1,200 kW Bow Tunnel Thruster',
      subtitle: 'Right-Angle Spiral Bevel Gearbox · 4-Blade Kaplan Bronze Propeller · Shaft Lip Seals · Pod Housing',
      tag: 'BOW THRUSTER DIGITAL TWIN'
    };
  }

  // 12. Reefer Distribution Switchboard
  if (['reefer', 'reeferA', 'reeferB'].includes(selectedId) || model === 'reefer') {
    return {
      url: resolveTeardownUrl('reefer_board.html'),
      title: '440 V Cargo Reefer Distribution Switchboard & Socket Rack',
      subtitle: 'Marine Container Bay Board · 440 V / 32 A CEE Sockets · Earth Leakage Relays · Individual MCCBs',
      tag: 'REEFER SWITCHBOARD DIGITAL TWIN'
    };
  }

  // 13. 40-Foot High-Cube Reefer Container
  if (['reeferUnitA', 'reeferUnitB', 'reeferPlugA', 'reeferPlugB'].includes(selectedId)) {
    return {
      url: resolveTeardownUrl('reefer_container.html'),
      title: '40-Foot High-Cube Marine Refrigerated Container (ISO Reefer)',
      subtitle: 'Integral Nose Machinery · Semi-Hermetic Compressor · Evaporator Blowers · T-Bar Floor Grating · -25°C',
      tag: 'ISO REEFER CONTAINER DIGITAL TWIN'
    };
  }

  // 14. Starting Air Compressor Skid
  if (['airCompressor', 'airCompFeed'].includes(selectedId)) {
    return {
      url: resolveTeardownUrl('air_compressor.html'),
      title: '440 V / 30-Bar Marine Starting Air Compressor & Receiver Skid',
      subtitle: 'Two-Stage Water-Cooled Reciprocating Compressor · Finned Copper Intercooler · 30-Bar Receiver Bottle',
      tag: 'STARTING AIR COMPRESSOR DIGITAL TWIN'
    };
  }

  // 15. Electro-Hydraulic Deck Cargo Crane
  if (['crane', 'craneFeed'].includes(selectedId)) {
    return {
      url: resolveTeardownUrl('deck_crane.html'),
      title: '40-Ton SWL Marine Electro-Hydraulic Pedestal Deck Crane',
      subtitle: 'Internal 440 V HPU · 3-Row Roller Slewing Ring · Luffing Cylinders · Hoist Winch & Operator Cabin',
      tag: 'DECK CRANE DIGITAL TWIN'
    };
  }

  // 16. Engine Room Heavy Axial Ventilation Fan & Fire Damper
  if (['ventFan', 'ventFanFeed'].includes(selectedId)) {
    return {
      url: resolveTeardownUrl('vent_fan.html'),
      title: '440 V / 45 kW ER Axial Ventilation Fan & SOLAS Fire Damper',
      subtitle: '8-Blade Aerofoil Impeller · In-Stream IP56 Flange Motor · Quick-Closing Fail-Safe Fire Damper',
      tag: 'VENTILATION FAN DIGITAL TWIN'
    };
  }

  // 17. Ballast & Bilge / 15 ppm OWS Skid
  if (['ballast', 'bilge', 'ballastFeed', 'bilgeFeed'].includes(selectedId)) {
    return {
      url: resolveTeardownUrl('ballast_ows_pump.html'),
      title: '440 V Marine Vertical Ballast & Bilge Pump / 15 ppm OWS Skid',
      subtitle: 'Vertical Centrifugal Casing · IMO MEPC.107(49) Coalescer Vessel · 15 ppm Bilge Alarm & 3-Way Valve',
      tag: 'BALLAST & OWS PUMP DIGITAL TWIN'
    };
  }

  // 18. SW Cooling & Fire Centrifugal Pumps
  if (['cooling', 'cooling1', 'cooling2', 'fire', 'fire1', 'fire2', 'eFire', 'cooling1Feed', 'cooling2Feed', 'fire1Feed', 'fire2Feed', 'eFireFeed'].includes(selectedId) || model === 'pump') {
    return {
      url: resolveTeardownUrl('centrifugal_pump.html'),
      title: '440 V / 75 kW Marine Centrifugal Pump & Motor Skid',
      subtitle: 'Sea Water Cooling & Fire Main Service · Cast Bronze Volute Casing · Mechanical Seal · TEFC Motor',
      tag: 'CENTRIFUGAL PUMP DIGITAL TWIN'
    };
  }

  // 19. 440 V / 220 V Marine Galley & SOLAS Shunt Trip
  if (['galley440', 'galleySmall', 'galley440Feed', 'galleySmallFeed', 'galley'].includes(selectedId)) {
    return {
      url: resolveTeardownUrl('galley.html'),
      title: '440 V / 220 V Marine Galley Primary Switchboard & Cooking Range',
      subtitle: 'Commercial Stainless Cooking Island · Deep Fryers · Exhaust Hood · SOLAS II-2 Outdoor Shunt Trip',
      tag: 'GALLEY & SHUNT TRIP DIGITAL TWIN'
    };
  }

  // 20. Navigation Bridge Console & S-Band Radar Suite
  if (['nav', 'navFeed', 'navEmFeed'].includes(selectedId)) {
    return {
      url: resolveTeardownUrl('nav_bridge.html'),
      title: 'SOLAS Navigation Bridge Console & S-Band Radar Suite',
      subtitle: 'Dual ARPA Radar / ECDIS Displays · Autopilot Helm · COLREG Light Matrix · Slotted-Waveguide Scanner',
      tag: 'BRIDGE NAVCOM DIGITAL TWIN'
    };
  }

  // 21. Twin-Ram Electro-Hydraulic Steering Gear
  if (['steering', 'eSteer', 'eSteerFeed'].includes(selectedId)) {
    return {
      url: resolveTeardownUrl('steering_gear.html'),
      title: 'SOLAS Twin-Ram Electro-Hydraulic Steering Gear Unit',
      subtitle: 'Rapson-Slide Forked Tiller · Dual 440 V HPUs (Main & ESB) · Chrome Rams · Carrier Thrust Bearing',
      tag: 'STEERING GEAR DIGITAL TWIN'
    };
  }

  // 22. 24 V DC Battery Bank & GMDSS / UPS Charger
  if (['eRadio', 'eRadioFeed', 'battery'].includes(selectedId)) {
    return {
      url: resolveTeardownUrl('battery_24v.html'),
      title: 'SOLAS 24 V DC (600 Ah) VRLA Battery Bank & Charger UPS',
      subtitle: '12 × 2 V AGM Cells · Dual SCR Thyristor Float/Boost Rectifier · Acid-Resistant Rack · Center-Zero Ammeter',
      tag: 'BATTERY & CHARGER DIGITAL TWIN'
    };
  }

  return null;
}

function openAssemblyModal(info: AssemblyPageInfo) {
  const modal = document.querySelector<HTMLElement>('#assemblyModal')!;
  const title = document.querySelector<HTMLElement>('#assemblyModalTitle')!;
  const subtitle = document.querySelector<HTMLElement>('#assemblyModalSubtitle')!;
  const badge = document.querySelector<HTMLElement>('#assemblyModalBadge')!;
  const link = document.querySelector<HTMLAnchorElement>('#assemblyNewTab')!;
  const frame = document.querySelector<HTMLIFrameElement>('#assemblyFrame')!;

  title.textContent = info.title;
  subtitle.textContent = info.subtitle;
  badge.textContent = info.tag;
  link.href = info.url;
  frame.src = info.url;
  modal.classList.remove('hidden');
  document.body.classList.add('has-assembly-modal');
}

function closeAssemblyModal() {
  const modal = document.querySelector<HTMLElement>('#assemblyModal');
  if (modal) {
    modal.classList.add('hidden');
    document.body.classList.remove('has-assembly-modal');
    const frame = document.querySelector<HTMLIFrameElement>('#assemblyFrame');
    if (frame) frame.src = 'about:blank';
  }
}

document.querySelector('#assemblyClose')?.addEventListener('click', closeAssemblyModal);
document.querySelector('#assemblyBackdrop')?.addEventListener('click', closeAssemblyModal);
window.addEventListener('message', (ev) => {
  if (ev.origin !== window.location.origin) return;
  if (ev.data && ev.data.type === 'close-assembly-modal') {
    closeAssemblyModal();
  }
});

function modelForSelection():ModelType|undefined {return byId[selected]?.model||edgeById[selected]?.model;}

function renderInspector(){
  const pane=document.querySelector('#inspector')!;
  const oldScrollEl=pane.querySelector<HTMLElement>('.inspector-scroll');
  const isSameSelection = lastInspectorSelected === selected;
  const prevScroll = (isSameSelection && oldScrollEl) ? oldScrollEl.scrollTop : 0;
  lastInspectorSelected = selected;
  const e=byId[selected],c=edgeById[selected];
  const model=modelForSelection();
  const assemblyInfo=getAssemblyPage(selected, model);
  const isTeardownEligible = Boolean(assemblyInfo);
  const activeTeardownUrl = assemblyInfo?.url || resolveTeardownUrl('vcb.html');
  const title=e?.name||c?.name||'Select equipment';
  const sub=e?.zone||'Switchgear / feeder';
  const status=e?statusText(e.id):c?connectionState(c,state,live)==='open'?'OPEN / DISCONNECTED':connectionState(c,state,live)==='live'?'ENERGIZED':'DE-ENERGIZED':'';
  const purpose=e?.purpose||c?.purpose||'Switches an electrical connection between two pieces of equipment.';
  const path=e?.path||`${byId[c.from].short} → ${byId[c.to].short}`;
  const normal=e?.normal||`${c.normalClosed?'Normally closed':'Normally open'} breaker`;
  const lesson=e?.lesson||c?.lesson||'Closing the breaker connects its two endpoints. The downstream load is powered only when a running source can reach it.';

  const loadSpec=LOAD_SPECS[selected]||Object.values(LOAD_SPECS).find(ls=>ls.breakerId===selected);
  const genSpec=simEngine.generators[selected];
  const busSpec=(simEngine.buses as Record<string, any>)[selected];
  const feederRelay=c?.breaker?simEngine.feederRelays[c.id]:undefined;

  let electricalSpecCard='';
  if(loadSpec){
    const isPowered=live.has(loadSpec.id);
    const activeKw=isPowered?Math.round(loadSpec.id==='drive'?loadSpec.ratedKw*simEngine.propulsionThrottle:loadSpec.ratedKw):0;
    const activeKvar=isPowered?Math.round(activeKw*Math.tan(Math.acos(loadSpec.powerFactor))):0;
    const activeAmps=isPowered?Math.round((Math.hypot(activeKw,activeKvar)*1000)/(Math.sqrt(3)*loadSpec.nominalVoltageV)):0;
    electricalSpecCard=`
      <div class="eto-elec-card">
        <h3 class="block-title">Electrical rating</h3>
        <div class="eto-elec-grid">
          <div><span>Rated power</span><strong>${loadSpec.ratedKw} kW · PF ${loadSpec.powerFactor}</strong></div>
          <div><span>Present draw</span><strong>${activeKw} kW / ${activeKvar} kVAr (${activeAmps} A)</strong></div>
          <div><span>Starting / inrush</span><strong>${loadSpec.startingMethod} (${loadSpec.inrushMultiplier}× Iₙ)</strong></div>
          <div><span>PMS priority</span><strong>${loadSpec.priority}${loadSpec.preferentialTripStage?` (shed stage ${loadSpec.preferentialTripStage})`:''}</strong></div>
        </div>
      </div>`;
  } else if(genSpec){
    electricalSpecCard=`
      <div class="eto-elec-card">
        <h3 class="block-title">Governor and AVR</h3>
        <div class="eto-elec-grid">
          <div><span>Rating</span><strong>${genSpec.ratedKw} kW / ${genSpec.ratedKva} kVA</strong></div>
          <div><span>Output</span><strong>${Math.round(genSpec.kw)} kW · ${Math.round(genSpec.kvar)} kVAr (${genSpec.loadPercent}%)</strong></div>
          <div><span>Terminal V / Hz</span><strong>${Math.round(genSpec.voltageV)} V · ${genSpec.frequencyHz.toFixed(2)} Hz</strong></div>
          <div><span>PMS control</span><strong>Auto-sync · 4% Gov / 2.5% AVR droop</strong></div>
        </div>
      </div>`;
  } else if(busSpec){
    const isHvBus=selected==='busA'||selected==='busB';
    const earthing=simEngine.hvEarthing;
    electricalSpecCard=`
      <div class="eto-elec-card">
        <h3 class="block-title">Bus readings</h3>
        <div class="eto-elec-grid">
          <div><span>Voltage / frequency</span><strong>${Math.round(busSpec.voltageV)} V · ${busSpec.frequencyHz.toFixed(2)} Hz</strong></div>
          <div><span>Load</span><strong>${busSpec.kw} kW · ${busSpec.kvar} kVAr (PF ${busSpec.powerFactor})</strong></div>
          <div><span>Current / THD</span><strong>${Math.round(busSpec.currentAmps)} A · THD ${busSpec.thdPercent}%</strong></div>
          <div><span>${isHvBus?`Earthing (${simEngine.earthingArchitecture})`:'Insulation (IMD)'}</span><strong>${isHvBus&&simEngine.earthingArchitecture==='HRE'?(simEngine.earthFaultHv?`V_N=${earthing.neutralDisplacementV}V · I_ef=${earthing.groundFaultCurrentAmps.toFixed(1)}A`:'381 Ω NER (V_N=0V)'):(busSpec.insulationKohm>=1000?`${(busSpec.insulationKohm/1000).toFixed(1)} MΩ`:`${busSpec.insulationKohm} kΩ FAULT`)}</strong></div>
        </div>
      </div>`;
  }

  // Phase 1: Protective Relay Engine Card (ANSI 32 / ANSI 40 / ANSI 51 IDMT)
  let protectionRelayCard='';
  if(genSpec && ['dg1','dg2','dg3','dg4'].includes(selected)){
    const r=genSpec.relays;
    const ratedQ=genSpec.ratedKvar;
    const tripped32=r.lastTripCode==='ANSI-32';
    const tripped40=r.lastTripCode==='ANSI-40';
    const tripped51=r.lastTripCode==='ANSI-51';
    protectionRelayCard=`
      <div class="relay-engine-card">
        <h3 class="block-title">Generator protection</h3>
        <div class="relay-functions-list">
          <div class="relay-fn-row ${tripped32?'tripped':r.reversePowerTimer>0?'pickup':''}">
            <div class="relay-fn-head">
              <strong>32 · Reverse power</strong>
              <span class="relay-pill">${tripped32?'TRIPPED':r.reversePowerTimer>0?`PICKUP ${r.reversePowerTimer.toFixed(1)}s / 3.0s`:'NORMAL'}</span>
            </div>
            <div class="relay-fn-sub">Pickup: P &lt; −5% P_rated (−${Math.round(genSpec.ratedKw*0.05)} kW) for &gt; 3.0 s · Live P: ${Math.round(genSpec.kw)} kW</div>
          </div>
          <div class="relay-fn-row ${tripped40?'tripped':r.lossOfFieldTimer>0||r.fieldLossInjected?'pickup':''}">
            <div class="relay-fn-head">
              <strong>40 · Loss of field</strong>
              <span class="relay-pill">${tripped40?'TRIPPED':r.lossOfFieldTimer>0?`PICKUP ${r.lossOfFieldTimer.toFixed(1)}s / 1.5s`:r.fieldLossInjected?'ARMED':'NORMAL'}</span>
            </div>
            <div class="relay-fn-sub">Pickup: Q &lt; −20% Q_rated (−${Math.round(ratedQ*0.20)} kVAr) &amp; V &lt; 85% (5.61 kV) for 1.5 s · Live Q: ${Math.round(genSpec.kvar)} kVAr, V: ${(genSpec.voltageV/1000).toFixed(2)} kV</div>
          </div>
          <div class="relay-fn-row ${tripped51?'tripped':r.idmtProgress>0?'pickup':''}">
            <div class="relay-fn-head">
              <strong>51 · IDMT overcurrent</strong>
              <span class="relay-pill">${tripped51?'TRIPPED':r.idmtProgress>0?`DIAL ${(r.idmtProgress*100).toFixed(0)}%`:'NORMAL'}</span>
            </div>
            <div class="relay-fn-sub">IEC Standard Inverse: t = 0.14 / ((I / I_s)^0.02 − 1) · Live I: ${Math.round(genSpec.currentAmps)} A</div>
          </div>
        </div>
      </div>`;
  } else if(feederRelay && c){
    const fTripped=Boolean(feederRelay.lastTripReason);
    protectionRelayCard=`
      <div class="relay-engine-card">
        <h3 class="block-title">Feeder protection</h3>
        <div class="relay-functions-list">
          <div class="relay-fn-row ${fTripped?'tripped':feederRelay.idmtProgress>0?'pickup':''}">
            <div class="relay-fn-head">
              <strong>51 · IEC standard inverse</strong>
              <span class="relay-pill">${fTripped?'TRIPPED':feederRelay.idmtProgress>0?`DIAL ${(feederRelay.idmtProgress*100).toFixed(0)}%`:'NORMAL'}</span>
            </div>
            <div class="relay-fn-sub">Curve: t = k / ((I / I_s)^α − 1) [k=0.14, α=0.02] · Pickup I_s = ${feederRelay.pickupAmps} A · Live I = ${Math.round(feederRelay.currentAmps)} A</div>
          </div>
        </div>
        <div class="relay-test-actions">
          <button type="button" class="button button-secondary relay-test-btn ${feederRelay.overcurrentInjected?'fault-active':''}" id="btnInspectorFeederOverload">${feederRelay.overcurrentInjected?'Clear overload':'Inject 185% overload (51)'}</button>
        </div>
      </div>`;
  }

  // Galley 440 V Emergency Remote Shunt Trip Pushbutton Card (SOLAS II-2 Reg 9.2)
  let galleyShuntCard = '';
  if (selected === 'galley440' || selected === 'galley440Feed') {
    galleyShuntCard = `
      <div class="galley-shunt-card ${simEngine.galleyShuntTripped ? 'is-tripped' : 'is-armed'}">
        <div class="galley-shunt-card-header">
          <h4>Galley remote shunt trip</h4>
          <span class="galley-shunt-badge ${simEngine.galleyShuntTripped ? 'live' : 'safe'}">SOLAS II-2 Reg 9.2 · ${simEngine.galleyShuntTripped ? 'TRIPPED' : 'ARMED'}</span>
        </div>
        <p class="micro-copy">
          A trip station at the galley entrance de-energizes cooking appliances, fryers and exhaust ventilation in a fire (SOLAS II-2 Reg 9.2, BV NR467).
        </p>
        <div class="galley-shunt-actions">
          <button type="button" class="button button-danger" id="btnInspectorGalleyTrip">Press trip button</button>
          <button type="button" class="button button-secondary" id="btnInspectorGalleyReset" ${simEngine.galleyShuntTripped ? '' : 'disabled'}>Reset to armed</button>
        </div>
      </div>`;
  }

  // SOLAS Navigation & 24 V DC UPS Telemetry Card
  let upsBridgeCard = '';
  if (['nav', 'eRadio', 'battery', 'navFeed', 'navEmFeed', 'eRadioFeed'].includes(selected)) {
    const abtState = simEngine.navAbtState;
    const upsMode = simEngine.upsMode;
    const soc = simEngine.upsBatterySoc.toFixed(1);
    const autonomy = simEngine.upsAutonomyMin;
    const dischargeAmps = simEngine.upsDischargeAmps.toFixed(1);
    const sourceLabel = abtState === 'UPS_BATTERY' 
      ? '⚡ 24V DC UPS Battery (0 ms Break)' 
      : abtState === 'EMERGENCY_ESB' 
        ? '🚨 Emergency Switchboard (ESB / EDG via ABT)' 
        : '✓ Normal 220 V Bus B';
    const sourceClass = abtState === 'UPS_BATTERY' ? 'status-amber' : abtState === 'EMERGENCY_ESB' ? 'status-blue' : 'status-green';
    const modeLabel = upsMode === 'DISCHARGING_BATTERY' 
      ? `DISCHARGING (${dischargeAmps} A DC · 0 ms)` 
      : upsMode === 'EDG_SUSTAINED' 
        ? 'EDG FLOAT CHARGE' 
        : 'MAINS FLOAT CHARGE';

    upsBridgeCard = `
      <div class="eto-elec-card solas-ups-card">
        <h3 class="block-title">SOLAS II-1/42 &amp; 43 Navigation &amp; UPS Telemetry</h3>
        <div class="eto-elec-grid">
          <div><span>Active Power Source</span><strong class="${sourceClass}">${sourceLabel}</strong></div>
          <div><span>UPS Inverter Mode</span><strong class="${upsMode === 'DISCHARGING_BATTERY' ? 'status-amber' : 'status-green'}">${modeLabel}</strong></div>
          <div><span>Battery Bank Reserve</span><strong>${simEngine.upsBusVoltageV.toFixed(1)} V DC · ${soc}% (${autonomy} min autonomy)</strong></div>
          <div><span>SOLAS Compliance</span><strong>Reg II-1/43.2.3 (&ge; 30 min vital navigation)</strong></div>
        </div>
        <div class="ups-card-actions">
          <button type="button" class="button button-secondary" id="btnInspectorUpsTest">Test 0ms UPS battery switchover</button>
        </div>
      </div>`;
  }

  pane.innerHTML=`<div class="inspector-header"><h2>${title}</h2><div class="zone">${sub}</div><span class="status-pill ${status.startsWith('POWERED')||status==='ENERGIZED'?'live':status.startsWith('OPEN')?'open':'dead'}">${status}</span></div>
    <div class="inspector-scroll"><div class="facts"><div><span>Voltage / type</span><strong>${e?.voltage||'Vacuum circuit breaker'}</strong></div><div><span>Normal state</span><strong>${normal}</strong></div></div>
    ${electricalSpecCard}
    ${protectionRelayCard}
    ${galleyShuntCard}
    ${upsBridgeCard}
    <div class="detail-copy"><h3>Purpose</h3><p>${purpose}</p><h3>Power path</h3><p>${path}</p><h3>How it works</h3><p>${lesson}</p></div>
    ${e&&allSupplyIds.includes(e.id)?`<div class="inspector-actions"><button class="button button-primary" data-source="${e.id}" type="button">${state.running[e.id]?'Stop':'Start'} ${e.id==='shore'?'shore supply':'generator'}</button></div>`:''}
    ${c?.breaker?`<div class="inspector-actions"><button class="button button-primary" data-breaker="${c.id}" type="button">${state.closed[c.id]?'Open':'Close'} breaker</button></div>`:''}
    ${e?relatedControls(e.id):''}
    ${isTeardownEligible ? `<div class="inspector-actions" style="margin-top: 6px;"><button id="openLiveTeardown" type="button" class="button button-primary" style="background:#059669; border-color:#047857; color:white; font-weight:600; display:flex; align-items:center; justify-content:center; gap:8px;">${icon('external')}Inspect Live 3D Teardown</button></div>` : (e || c) ? `<div class="inspector-actions" style="margin-top: 6px;"><div style="background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px; padding:10px 14px; text-align:center; color:#64748b; font-size:12px; font-weight:500; display:flex; align-items:center; justify-content:center; gap:8px;"><span>🛠️</span> <span>New Teardown model coming soon</span></div></div>` : ''}
    </div>`;

  pane.querySelectorAll<HTMLButtonElement>('[data-source]').forEach(b=>b.onclick=()=>toggleSource(b.dataset.source!));
  pane.querySelectorAll<HTMLButtonElement>('[data-breaker]').forEach(b=>b.onclick=()=>toggleBreaker(b.dataset.breaker!));
  pane.querySelectorAll<HTMLButtonElement>('[data-select]').forEach(b=>b.onclick=()=>select(b.dataset.select!));

  pane.querySelector<HTMLButtonElement>('#btnInspectorFeederOverload')?.addEventListener('click',()=>{
    if(c){
      setMessage(simEngine.toggleFeederOvercurrent(c.id));
      renderInspector();
    }
  });
  pane.querySelector<HTMLButtonElement>('#btnInspectorUpsTest')?.addEventListener('click',()=>{
    setMessage(simEngine.testUpsSwitchover(state));
    renderControls();
    renderInspector();
  });

  pane.querySelector<HTMLButtonElement>('#btnInspectorGalleyTrip')?.addEventListener('click',()=>{
    setMessage(simEngine.tripGalleyShunt(state));
    refresh();
  });
  pane.querySelector<HTMLButtonElement>('#btnInspectorGalleyReset')?.addEventListener('click',()=>{
    setMessage(simEngine.resetGalleyShunt());
    refresh();
  });

  pane.querySelector<HTMLButtonElement>('#openLiveTeardown')?.addEventListener('click', () => {
    if (assemblyInfo) {
      openAssemblyModal(assemblyInfo);
    } else if (activeTeardownUrl) {
      window.open(activeTeardownUrl, '_blank');
    }
  });

  if (prevScroll > 0) {
    const newScrollEl = pane.querySelector<HTMLElement>('.inspector-scroll');
    if (newScrollEl) {
      newScrollEl.scrollTop = prevScroll;
      requestAnimationFrame(() => {
        if (newScrollEl) newScrollEl.scrollTop = prevScroll;
      });
    }
  }
}

function setLeftPanel(open:boolean){
  leftPanelOpen=open;
  const ws=document.querySelector('#workspace');
  ws?.classList.toggle('left-collapsed',!open);
  const topBtn=document.querySelector<HTMLButtonElement>('#toggleLeftPanel');
  if(topBtn){
    topBtn.classList.toggle('active',open);
    topBtn.setAttribute('aria-expanded',String(open));
  }
  window.dispatchEvent(new Event('resize'));
  setTimeout(()=>window.dispatchEvent(new Event('resize')),260);
}

function setLeftPanelExpanded(expanded:boolean){
  leftPanelExpanded=expanded;
  if(expanded&&!leftPanelOpen)setLeftPanel(true);
  const ws=document.querySelector('#workspace');
  ws?.classList.toggle('left-expanded',expanded);
  const expBtn=document.querySelector<HTMLButtonElement>('#expandLeftPanel');
  if(expBtn){
    expBtn.classList.toggle('active',expanded);
    expBtn.setAttribute('aria-expanded',String(expanded));
    expBtn.innerHTML=expanded?`${icon('minimize')}<span>Narrow</span>`:`${icon('maximize')}<span>Widen</span>`;
  }
  window.dispatchEvent(new Event('resize'));
  setTimeout(()=>window.dispatchEvent(new Event('resize')),260);
}

function setRightPanel(open:boolean){
  rightPanelOpen=open;
  const ws=document.querySelector('#workspace');
  ws?.classList.toggle('right-collapsed',!open);
  const topBtn=document.querySelector<HTMLButtonElement>('#toggleRightPanel');
  if(topBtn){
    topBtn.classList.toggle('active',open);
    topBtn.setAttribute('aria-expanded',String(open));
  }
  window.dispatchEvent(new Event('resize'));
  setTimeout(()=>window.dispatchEvent(new Event('resize')),260);
}

document.addEventListener('keydown',e=>{
  const isInput=['INPUT','TEXTAREA'].includes((e.target as HTMLElement)?.tagName);
  if(e.key==='Escape'){
    closeAssemblyModal();
  } else if(e.key==='['&&!isInput){
    setLeftPanel(!leftPanelOpen);
  } else if((e.key==='e'||e.key==='E')&&!isInput){
    setLeftPanelExpanded(!leftPanelExpanded);
  } else if(e.key===']'&&!isInput){
    setRightPanel(!rightPanelOpen);
  }
});

function updateLiveTelemetryDOM(){
  // 1. Update generator telemetry bars, text, and Phase 1 protective relay timers
  for(const [id,g] of Object.entries(simEngine.generators)){
    const bar=document.getElementById(`genBar-${id}`);
    if(bar){
      bar.style.width=`${Math.min(100,Math.max(0,g.loadPercent))}%`;
      bar.className=`gen-load-bar-fill ${g.loadPercent>95||g.kw<0||g.relays.fieldLossInjected?'crit':g.loadPercent>80?'warn':''}`;
    }
    const txt=document.getElementById(`genMetrics-${id}`);
    if(txt){
      txt.textContent=`${g.status} · ${Math.round(g.kw)} kW (${g.loadPercent}%) · ${g.frequencyHz.toFixed(1)} Hz`;
    }
    const relayEl=document.getElementById(`genRelay-${id}`);
    if(relayEl){
      const r=g.relays;
      const tags:string[]=[];
      if(r.lastTripCode==='ANSI-32')tags.push('TRIP: ANSI 32 Reverse Power');
      else if(r.reversePowerTimer>0)tags.push(`ANSI 32 Reverse P: ${r.reversePowerTimer.toFixed(1)}s / 3.0s`);
      if(r.lastTripCode==='ANSI-40')tags.push('TRIP: ANSI 40 Loss of Field');
      else if(r.lossOfFieldTimer>0)tags.push(`ANSI 40 Loss of Field: ${r.lossOfFieldTimer.toFixed(1)}s / 1.5s (${(g.voltageV/1000).toFixed(2)} kV)`);
      else if(r.fieldLossInjected)tags.push('ANSI 40 Field Loss Armed');
      if(r.lastTripCode==='ANSI-51')tags.push('TRIP: ANSI 51 IDMT Overcurrent');
      else if(r.idmtProgress>0)tags.push(`ANSI 51 IDMT Dial: ${(r.idmtProgress*100).toFixed(0)}%`);
      if(tags.length){
        relayEl.textContent=tags.join(' · ');
        relayEl.classList.remove('hidden');
      } else {
        relayEl.textContent='';
        relayEl.classList.add('hidden');
      }
    }
  }

  // 1b. Update Hybrid BESS & 24 V DC UPS telemetry readouts
  const bessBar=document.getElementById('bessSocBar');
  if(bessBar)bessBar.style.width=`${Math.round(simEngine.bessSoc)}%`;
  const bessTxt=document.getElementById('bessMetrics');
  if(bessTxt){
    const modeLabel=simEngine.bessMode.replace('_',' ');
    const kwSign=simEngine.bessKw>0?`+${Math.round(simEngine.bessKw)} kW DISCH`:simEngine.bessKw<0?`${Math.round(simEngine.bessKw)} kW CHG`:'0 kW';
    bessTxt.textContent=`${modeLabel} · ${kwSign} · SoC ${Math.round(simEngine.bessSoc)}%`;
  }
  const upsSum=document.getElementById('upsStatusSummary');
  if(upsSum){
    upsSum.textContent=`24 V DC UPS: ${simEngine.upsBusVoltageV.toFixed(1)} V · ${simEngine.upsBatterySoc.toFixed(1)}% (${simEngine.upsMode === 'DISCHARGING_BATTERY' ? '0ms DISCHARGING' : 'FLOAT'})`;
  }

  // 2. Update PMS Recovery Banner, HRE Telemetry & Alarm Logbook
  const recBanner=document.getElementById('pmsRecoveryBanner');
  if(recBanner){
    recBanner.classList.toggle('hidden',!simEngine.recoveryStage);
    recBanner.textContent=simEngine.recoveryStage||'';
  }
  const earthing=simEngine.hvEarthing;
  const hreVn=document.getElementById('hreVnVal');
  if(hreVn)hreVn.textContent=`${earthing.neutralDisplacementV.toLocaleString()} V`;
  const hreIef=document.getElementById('hreIefVal');
  if(hreIef)hreIef.textContent=`${earthing.groundFaultCurrentAmps.toFixed(2)} A ${simEngine.earthingArchitecture==='HRE'?'(381 Ω NER)':'(Capacitive)'}`;
  const ansi67n=document.getElementById('ansi67nBadge');
  if(ansi67n){
    const ansi67nMsg=earthing.ansi67nActive?`ANSI 67N Directional Earth Fault Alarm · ${earthing.faultedPhase||'Phase A-Earth'} (V_N = ${earthing.neutralDisplacementV} V, I_ef = ${earthing.groundFaultCurrentAmps.toFixed(1)} A)`:'ANSI 67N Directional Earth Fault Relay: Normal';
    ansi67n.className=`ansi67n-alarm-badge ${earthing.ansi67nActive?'active':'hidden'}`;
    ansi67n.textContent=ansi67nMsg;
  }

  const alarmList=document.getElementById('alarmLogList');
  if(alarmList){
    alarmList.innerHTML=simEngine.alarms.slice(0,8).map(a=>`
      <div class="alarm-item ${a.severity.toLowerCase()} ${a.acknowledged?'ack':''}">
        <div class="alarm-top-row">
          <strong class="alarm-code">${a.code}</strong>
          <span class="alarm-time">${a.time}</span>
        </div>
        <div class="alarm-msg">${a.message}</div>
      </div>`).join('');
  }
  const alarmUnack=document.getElementById('alarmUnackCount');
  if(alarmUnack){
    const unack=simEngine.alarms.filter(a=>!a.acknowledged).length;
    alarmUnack.textContent=unack?`${unack} new`:`${simEngine.alarms.length} total`;
    alarmUnack.className=`pms-subcard-meta${unack?' is-fault':''}`;
  }

  // 4. Update Topbar Telemetry Pills
  const topGen=document.querySelector('#topGenCount');
  if(topGen){
    const onlineCnt=['dg1','dg2','dg3','dg4'].filter(id=>state.running[id]&&state.closed[`gb${id.slice(2)}`]).length;
    topGen.textContent=state.closed.shoreBreaker?'SHORE POWER':`${onlineCnt} / 4 ONLINE`;
  }
  const topBusFreq=document.querySelector('#topBusFreq');
  if(topBusFreq){
    const refBus=simEngine.buses.busA.live?simEngine.buses.busA:simEngine.buses.busB;
    topBusFreq.textContent=refBus.live?`${refBus.frequencyHz.toFixed(2)} Hz · ${(refBus.voltageV/1000).toFixed(2)} kV`:'0.00 Hz · BLACKOUT';
  }
  const topTotalKw=document.querySelector('#topTotalKw');
  if(topTotalKw){
    const egIslanded=simEngine.generators.eg.running && simEngine.generators.eg.breakerClosed;
    const extraEBusKw=egIslanded?simEngine.buses.eBus.kw:0;
    const extraEBusKvar=egIslanded?simEngine.buses.eBus.kvar:0;
    const totalKw=simEngine.buses.busA.kw+simEngine.buses.busB.kw+extraEBusKw;
    const totalKva=Math.hypot(totalKw,simEngine.buses.busA.kvar+simEngine.buses.busB.kvar+extraEBusKvar);
    const pf=totalKva>1?(totalKw/totalKva).toFixed(2):'1.00';
    topTotalKw.textContent=`${totalKw.toLocaleString()} kW · PF ${pf}`;
  }
  const topTie=document.querySelector('#topTieState');
  if(topTie){
    topTie.textContent=state.closed.tie?'CLOSED':'OPEN';
    topTie.className=state.closed.tie?'is-closed':'is-open';
  }
  const topImd=document.querySelector('#topImdState');
  if(topImd){
    const fault=simEngine.earthFaultHv||simEngine.earthFaultLv;
    if(simEngine.earthFaultHv && simEngine.earthingArchitecture==='HRE'){
      topImd.textContent='HRE · V_N 3810V · 10.0A (67N)';
    } else if(simEngine.earthFaultHv){
      topImd.textContent='IT · 6.6kV FAULT (14 kΩ)';
    } else if(simEngine.earthFaultLv){
      topImd.textContent='440V FAULT (8 kΩ)';
    } else {
      topImd.textContent=`${simEngine.earthingArchitecture} · 15.0 MΩ OK`;
    }
    topImd.className=fault?'is-open':'is-closed';
  }
}

function drainVisualEvents(){
  while(simEngine.faultBurstQueue.length>0){
    const evt=simEngine.faultBurstQueue.shift()!;
    vessel.triggerFaultBurst(evt.eqId);
  }
  vessel.setFeederLoadRatios(simEngine.getFeederLoadRatios());
  vessel.setBessVisualState(simEngine.bessMode);
}

function animateSldTransitions(){
  if(view!=='schematic')return;
  const host=document.querySelector('#schematicHost');
  if(!host)return;
  const breakers=host.querySelectorAll('.breaker-symbol.selected, .breaker-symbol.open');
  if(breakers.length>0){
    animate(breakers,{scale:[0.92,1.0],duration:260,ease:'outQuad'});
  }
}

function refresh(){
  live=powered(state);
  simEngine.step(0.05,state);
  drainVisualEvents();
  renderControls();
  renderSchematic();
  animateSldTransitions();
  renderInspector();
  vessel.update(state,live,selected);
  updateLiveTelemetryDOM();
}

document.querySelector('#openTutorialBtn')?.addEventListener('click',()=>{
  openAssemblyModal({
    url: resolveAssemblyUrl('tutorial.html'),
    title: 'Tutorial',
    subtitle: 'Switchboard control · PMS load sharing · blackout recovery · earth faults',
    tag: 'Guide'
  });
});
document.querySelector('#openUniversalCatalog')?.addEventListener('click',()=>{
  openAssemblyModal({
    url: resolveAssemblyUrl('universal_viewer.html?eq=coolingPump'),
    title: 'Equipment catalog',
    subtitle: 'Exploded 3D assemblies, electrical ratings and bills of materials',
    tag: 'Catalog'
  });
});
document.querySelector('#toggleLeftPanel')?.addEventListener('click',()=>setLeftPanel(!leftPanelOpen));
document.querySelector('#expandLeftPanel')?.addEventListener('click',()=>setLeftPanelExpanded(!leftPanelExpanded));
document.querySelector('#closeLeftPanel')?.addEventListener('click',()=>setLeftPanel(false));
document.querySelector('#leftEdgeHandle')?.addEventListener('click',()=>setLeftPanel(!leftPanelOpen));
document.querySelector('#toggleRightPanel')?.addEventListener('click',()=>setRightPanel(!rightPanelOpen));
document.querySelector('#resetAll')!.addEventListener('click',reset);
document.querySelector('#resetCamera')!.addEventListener('click',()=>vessel.resetCamera());
document.querySelector('#focusEquipment')!.addEventListener('click',()=>vessel.focusSelection());
document.querySelector('#toggleShell')!.addEventListener('click',e=>{showShell=!showShell;vessel.setShell(showShell);(e.currentTarget as HTMLElement).setAttribute('aria-pressed',String(showShell));});
document.querySelector('#toggleSolid')!.addEventListener('click',e=>{solidHull=!solidHull;vessel.setHullSolid(solidHull);(e.currentTarget as HTMLElement).setAttribute('aria-pressed',String(solidHull));});
document.querySelector('#toggleTanks')!.addEventListener('click',e=>{showTanks=!showTanks;vessel.setTanks(showTanks);(e.currentTarget as HTMLElement).setAttribute('aria-pressed',String(showTanks));});
document.querySelector('#toggleLabels')!.addEventListener('click',e=>{showLabels=!showLabels;vessel.setLabels(showLabels);(e.currentTarget as HTMLElement).setAttribute('aria-pressed',String(showLabels));});
document.querySelectorAll<HTMLButtonElement>('[data-flow-filter]').forEach(btn=>{
  btn.addEventListener('click',()=>{
    const mode = (btn.dataset.flowFilter || 'all') as FlowFilterMode;
    vessel.setFlowFilter(mode);
    document.querySelectorAll<HTMLButtonElement>('[data-flow-filter]').forEach(b=>b.classList.toggle('active', b===btn));
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.onclick=()=>{
  view=b.dataset.view as View;
  document.querySelector('#vesselHost')!.classList.toggle('hidden',view!=='vessel');
  document.querySelector('#schematicHost')!.classList.toggle('hidden',view!=='schematic');
  document.querySelector('#viewTools')!.classList.toggle('hidden',view!=='vessel');
  document.querySelector('#vesselFlowBar')?.classList.toggle('hidden',view!=='vessel');
  document.querySelector('#schematicTools')?.classList.toggle('hidden',view!=='schematic');
  document.querySelector('#schematicLegendCard')?.classList.toggle('hidden',view!=='schematic');
  document.querySelector('#viewTitle')!.textContent=view==='vessel'?'Vessel overview':'Single-line diagram';
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(t=>{t.classList.toggle('active',t===b);t.setAttribute('aria-selected',String(t===b));});
  if(view==='schematic') {
    fitSchematicToScreen();
    animate('#schematicHost .diagram-node.live',{opacity:[0.6,1],duration:320,ease:'outQuad'});
  }
});
initSchematicInteractions();
refresh();

// Run continuous 100ms quasi-steady-state electrical simulation loop
let lastThermalKey = '';
setInterval(()=>{
  simEngine.step(0.1,state,msg=>{
    setMessage(msg);
    refresh();
  });
  drainVisualEvents();
  const ratios = simEngine.getFeederLoadRatios();
  const thermalKey = Object.entries(ratios)
    .filter(([, v]) => v > 0.85)
    .map(([k, v]) => `${k}:${v > 1.05 ? 2 : 1}`)
    .join(',');
  if (thermalKey !== lastThermalKey) {
    lastThermalKey = thermalKey;
    vessel.update(state, live, selected);
  }
  updateLiveTelemetryDOM();
},100);

(window as any).app = { vessel, simEngine, select, toggleBreaker, toggleSource, reset, refresh, setLeftPanel, setLeftPanelExpanded, setRightPanel, getState: () => state, getLive: () => live };
