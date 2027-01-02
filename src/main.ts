import './style.css';
import './console.css';
import { byId, connections, edgeById, equipment, initialState, powered, connectionState, flowsBackwards, voltageTier, allSupplyIds, VOLTAGES, REEFER_KEYS, SHAFT_LINES, shaftLineOf, type ShaftLine, type ShaftGenMode, type SimState, type Equipment, type ModelType, type Connection, type EarthingArchitecture } from './core/network';
import { CONTENTS, TANKS, TANK_SPEEDS, TankSystem, tankById, type BallastOrder, type TankInfo } from './core/tanks';
import { loadedIn } from './vessel/twin-island/holds';
import { HOLDS } from './vessel/twin-island/ship';
import { SOUNDINGS } from './vessel/twin-island/tank-plan';
import { VesselView, type FlowFilterMode } from './vessel/scene';
import { traceCard, type Traced } from './trace-card';
import type { Ask } from './vessel/walk';
import { WalkUi } from './walk-ui';
import { TOUR } from './core/walk-guide';
import { moveDoor, sliding } from './core/walk';
import { closeWatertight, WATERTIGHT } from './core/walk-ship';
import { resolveAssemblyUrl, resolveEquipmentViewerUrl } from './vessel/assets';
import { modelForSelection } from './vessel/equipment-models';
import { GROUPS, MODES, dieselsOnline, totalLoad, feederOf, groupById, groupOf, kw, machineStatus, modeById, modeMachines, nameOf, type GroupId, type ModeId } from './core/groups';
import { SCENES, ScenePlayer, sceneById } from './core/scenes';
import { portShow } from './core/port-work';
import { SHORE_PATH, portById } from './core/port';
import { ControlSystem, PLC } from './core/control';
import { consoleScreens } from './control-screens';
import { curvePoint } from './control-drawings';
import { EXHIBITS, HV_PARTS, exhibitById, exhibitsOf, hvShow, syncAt } from './core/hv';
import { RULES, rulesFor, type Rule } from './core/rules';
import { resolvePublicAsset } from './vessel/assets';
import { areaOf, BRIDGE, BRIDGE_AREAS, BRIDGE_PARTS, bridge, bridgeById, bridgeOf, bridgePower, type BridgeData } from './core/bridge';
import { centreOf, HOUSE_MACHINES, LEVELS, ROOMS, roomById, type OpenLevel } from './core/rooms';
import { drill } from './core/drill';
import { levelOf, SAFETY, SAFETY_PARTS, safetyById } from './core/safety';
import { drawScreen, noteDepth, screenOf, withOther } from './bridge-screens';
import { radio } from './core/radio';
import { bridgeDrawing, updateBridgeDrawing } from './bridge-drawings';
import { exhibitDrawing, loadBars, type Load } from './hv-drawings';
import { DIAGRAMS, diagramHtml, diagramsOf, updateDiagrams, type FluidId } from './diagrams';
import { DEVICES, DEVICE_TEXT, INSTRUMENTS, InstrumentSystem, STARTERS, TOPICS, deviceById, instrumentById, signalPath, starterById } from './core/instruments';
import { drawing } from './instrument-drawings';
import { overviewSvg } from './sld-overview';
import { simEngine, LOAD_SPECS, SHORE_KW, MAIN_ENGINE, SHAFT_GEN, REEFER } from './core/sim-engine';

// Stroke icons (24px grid, drawn with currentColor) used in place of unicode glyphs.
const ICON_PATHS={
  panelLeft:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  panelRight:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  chevronLeft:'<path d="M15 6l-6 6 6 6"/>',
  chevronRight:'<path d="M9 6l6 6-6 6"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  external:'<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  warning:'<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.5v.01"/>',
  reset:'<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>',
  book:'<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
  grid:'<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
  power:'<path d="M13 3L5 13.5h6L10 21l9-11h-6.5z"/>',
  automation:'<circle cx="12" cy="14" r="5.5"/><path d="M12 8.5V4M8.5 4h7M2.5 14h4M17.5 14h4M12 14l2.6-2.6"/>',
  bridge:'<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.8"/><path d="M12 2.5v7.7M12 13.8v7.7M2.5 12h7.7M13.8 12h7.7M5.3 5.3l5.4 5.4M13.3 13.3l5.4 5.4M18.7 5.3l-5.4 5.4M10.7 13.3l-5.4 5.4"/>',
  play:'<path d="M7 4.5v15l12-7.5z"/>',
  mark:'<path d="M3 15c3 0 3-2 6-2s3 2 6 2 3-2 6-2"/><path d="M3 19c3 0 3-2 6-2s3 2 6 2 3-2 6-2"/><path d="M12 3v7M8.5 6.5L12 3l3.5 3.5"/>',
} as const;
function icon(name:keyof typeof ICON_PATHS){return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[name]}</svg>`;}

type View='vessel'|'schematic';
let state:SimState=initialState();
let live=powered(state);
const tanks=new TankSystem(Object.fromEntries(Object.entries(SOUNDINGS).map(([id,s])=>[id,s.capacity])),simEngine);
const instruments=new InstrumentSystem(simEngine,tanks),control=new ControlSystem(simEngine,instruments);
/** Starters, valve and alarm light: what the PLC controls. */
const isOrder=(id:string)=>!!starterById[id]||id==='TCV-231'||id==='HL-1';
/** The instrument whose signal is being followed; the boxes and the cabinet on its way keep it. */
let followed='';
/** Nothing is selected until something is clicked. */
let selected='';
let view:View='vessel';
/** The open mode; none while the whole ship is shown. */
let mode:ModeId|null=null;
/** The open group: its card in the panel, its machines in 3D, its part of the diagram. */
let openGroup:GroupId|null=null;
let wholeDiagram=false;
/** The ship at sea, or alongside a quay. */
type Berth='sea'|'port';
let berth:Berth='sea';
const startMessage=()=>berth==='port'?state.closed.shoreBreaker?'In port: the shore supplies the ship, and all engines are stopped.':'In port: diesel generators 1 and 2 supply the ship.':'At sea: both shaft generators and diesel generator 1 share the load. More generators start by themselves when needed.';
const berthSwitch=(place:string)=>`<div class="tabs berth-switch ${place}" role="group" aria-label="Where the ship is">${([['sea','At sea'],['port','In port']] as [Berth,string][]).map(([id,name])=>`<button type="button" class="tab" data-berth="${id}">${name}</button>`).join('')}</div>`;
let showShell=true,showLabels=true,solidHull=true,showTanks=false,showInstruments=false,showCables=false,showHv=false,showBridge=false;
/** The cargo hold that is open, or 0. */
let showHold=0;
/** The rooms, or the safety equipment, and the level that is open. */
let showRooms:''|'rooms'|'safety'='',roomLevel:OpenLevel|null=null;
let leftPanelOpen=false;
let rightPanelOpen=false;
const openMore=new Set<string>();

/** Instruments along the bottom: what the ship is doing right now. `part` fills the scale, from 0 to 1. */
const DIALS:{id:string;name:string;unit:string;spare?:boolean;read:()=>{text:string;part:number;tone?:'warn'|'alarm'}}[]=[
  {id:'speed',name:'Ship speed',unit:'knots',read:()=>({text:simEngine.shipSpeedKn.toFixed(1),part:simEngine.shipSpeedKn/MAIN_ENGINE.serviceSpeedKn})},
  {id:'shafts',name:'Propellers',unit:'rpm',read:()=>{const {port,stbd}=simEngine.mainEngines,a=Math.round(port.rpm),b=Math.round(stbd.rpm);return {text:a===b?`${a}`:`${a} / ${b}`,part:(port.rpm+stbd.rpm)/2/MAIN_ENGINE.ratedRpm};}},
  {id:'load',name:'Power in use',unit:'kW',read:()=>{const load=totalLoad().kw,ready=poweredKw();return {text:Math.round(load).toLocaleString('en-US'),part:ready?load/ready:0,tone:live.has('busA')||live.has('busB')?undefined:'alarm'};}},
  {id:'diesels',name:'Diesels in use',unit:'of 4',read:()=>{const n=dieselsOnline(state);return {text:`${n}`,part:n/4};}},
  {id:'frequency',name:'Frequency',unit:'Hz',spare:true,read:()=>{const bus=simEngine.buses.busA.live?simEngine.buses.busA:simEngine.buses.busB,hz=bus.live?bus.frequencyHz:0;return {text:hz.toFixed(1),part:(hz-55)/10,tone:!bus.live?'alarm':Math.abs(hz-60)>1.5?'warn':undefined};}},
];
/** What the sources on the 6.6 kV boards can give together. */
const poweredKw=()=>state.closed.shoreBreaker&&state.running.shore?SHORE_KW:Object.values(simEngine.generators).reduce((sum,g)=>sum+(g.running&&g.breakerClosed?g.ratedKw:0),0)+Object.values(simEngine.shaftGens).reduce((sum,g)=>sum+(g.kw>0?g.limitKw:0),0);
function updateDials(){
  for(const d of DIALS){
    const box=document.querySelector<HTMLElement>(`[data-dial="${d.id}"]`);if(!box)continue;
    const {text,part,tone}=d.read(),b=box.querySelector('b')!;if(b.textContent!==text)b.textContent=text;
    box.style.setProperty('--part',`${Math.round(Math.min(1,Math.max(0,part))*100)}%`);box.dataset.tone=tone??'';
  }
}

const app=document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML=`
  <header class="topbar">
    <div class="brand-cluster">
      <button class="drawer-toggle-btn hidden" id="toggleLeftPanel" type="button" aria-expanded="false" title="Show or hide controls ([)">
        <span class="drawer-toggle-icon">${icon('panelLeft')}</span>
        <span class="drawer-toggle-text">Controls</span>
      </button>
      <div class="brand">
        <span class="brand-symbol">${icon('mark')}</span>
        <h1>Keel to Bridge</h1>
      </div>
    </div>
    <div class="ship-state-slot" id="shipStateSlot">${berthSwitch('')}</div>
    <div class="top-actions">
      <div class="menu-anchor">
        <button class="button button-quiet" id="openScenes" type="button" aria-expanded="false" aria-controls="scenesMenu">${icon('play')}<span class="button-label">Scenes</span></button>
        <div class="menu hidden" id="scenesMenu">
          <p>Each scene plays by itself, from a fresh start.</p>
          ${SCENES.map(s=>`<button type="button" data-scene="${s.id}"><strong>${s.name}</strong><span>${s.about}</span></button>`).join('')}
        </div>
      </div>
      <div class="menu-anchor">
        <button class="button button-quiet" id="openAlarms" type="button" aria-expanded="false" aria-controls="alarmsMenu">${icon('warning')}<span class="button-label">Alarms</span><b class="alarm-count hidden" id="alarmCount"></b></button>
        <div class="menu alarms-menu hidden" id="alarmsMenu">
          <div class="alarm-log-header"><strong>Alarms and events</strong><button type="button" class="ack-btn" id="btnAckAlarms">Acknowledge all</button></div>
          <div class="alarm-log-list" id="alarmLogList"></div>
        </div>
      </div>
      <button class="button button-quiet" id="openUniversalCatalog" type="button" title="Take a machine apart">${icon('grid')}<span class="button-label">Machines</span></button>
      <button class="button button-quiet" id="openTutorialBtn" type="button" title="A short guide to looking around">${icon('book')}<span class="button-label">Guide</span></button>
      <button class="button button-quiet" id="resetAll" type="button" title="Put everything back to how it started">${icon('reset')}<span class="button-label">Reset</span></button>
    </div>
  </header>
  <main class="workspace left-collapsed right-collapsed no-mode" id="workspace">
    <aside class="left-panel panel" id="leftPanel" aria-label="Controls" inert>
      <div class="panel-heading">
        <h2 id="modeTitle"></h2>
        <button class="panel-collapse-btn" id="closeLeftPanel" type="button" title="Hide controls ([)" aria-label="Hide controls">${icon('chevronLeft')}</button>
      </div>
      <div id="groups"></div>
    </aside>
    <section class="center-panel">
      <button class="left-edge-handle" id="leftEdgeHandle" type="button" title="Show controls ([)" aria-label="Show controls">
        <span class="handle-arrow">${icon('chevronRight')}</span>
        <span class="handle-label">Controls</span>
      </button>
      <div class="view-header">
        <h2 id="viewTitle">Whole ship</h2>
        <nav class="tabs hidden" id="modeTabs" aria-label="Modes">
          <button class="tab" type="button" data-mode="">Whole ship</button>
          ${MODES.map(m=>`<button class="tab" type="button" data-mode="${m.id}">${m.name}</button>`).join('')}
        </nav>
        ${berthSwitch('for-phones')}
        <div class="tabs" role="tablist" aria-label="Views">
          <button class="tab active" data-view="vessel" role="tab" aria-selected="true">3D ship</button>
          <button class="tab" data-view="schematic" role="tab" aria-selected="false">Diagram</button>
        </div>
      </div>
      <div class="visual-stage" id="visualStage">
        <div class="vessel-host" id="vesselHost" aria-label="3D ship"></div>
        <div class="schematic-host hidden" id="schematicHost" aria-label="Single-line diagram"></div>
        <div class="vessel-flow-bar hidden" id="vesselFlowBar" role="toolbar" aria-label="Cables shown">
          <button type="button" class="flow-filter-btn active" data-flow-filter="all">All cables</button>
          <button type="button" class="flow-filter-btn" data-flow-filter="hv"><i class="flow-dot hv"></i>6.6 kV</button>
          <button type="button" class="flow-filter-btn" data-flow-filter="lv"><i class="flow-dot lv"></i>440 V</button>
          <button type="button" class="flow-filter-btn" data-flow-filter="consumer"><i class="flow-dot consumer"></i>220 V</button>
          <button type="button" class="flow-filter-btn" data-flow-filter="emergency"><i class="flow-dot emergency"></i>Emergency</button>
          <button type="button" class="flow-filter-btn" data-flow-filter="focus" title="Only the path that feeds the machine you selected">Selected path</button>
          <button type="button" class="flow-filter-btn" id="toggleWires" aria-pressed="false" title="Show the cables themselves instead of the power flowing in them">Real wires</button>
        </div>
        <div class="view-tools" id="viewTools">
          <button id="resetCamera" type="button">Reset view</button>
          <button id="toggleXray" class="hidden" type="button" aria-pressed="false" title="See through the quay to the cables, drains and piles under it">X-ray</button>
          <button id="togglePortSpeed" class="hidden" type="button" aria-pressed="false" title="The cranes and trucks work four times faster than real">4× faster</button>
          <button id="focusEquipment" type="button" class="hidden">Go to machine</button>
          <button id="startWalk" type="button" title="Walk through the whole ship, on your own or with a guided tour of eighteen stops">Walk</button>
          <button id="toggleShell" type="button" aria-pressed="true" data-in-mode>Hull</button>
          <button id="toggleSolid" type="button" aria-pressed="true" title="Painted plating, which hides the machines inside">Solid</button>
          <button id="toggleCables" type="button" aria-pressed="false" data-in-mode>Cables</button>
          <button id="toggleTanks" type="button" aria-pressed="false" title="Ballast, fuel, oil, water and bilge tanks with their pipes" data-in-mode>Tanks</button>
          <button id="toggleInstruments" type="button" aria-pressed="false" title="Instruments, motor starters and the control room, with the cables between them" data-in-mode>Instruments</button>
          <button id="toggleHv" type="button" aria-pressed="false" title="High voltage and safety: what to see for each topic of course 1" data-in-mode>High voltage</button>
          <button id="toggleBridge" type="button" aria-pressed="false" title="The navigation bridge with its roof off: steering, radar, radio, telephones, alarms" data-in-mode>Bridge</button>
          <button id="toggleRooms" type="button" aria-pressed="false" title="Lift off a deck and look into the rooms: cabins, galley, mess rooms, stores" data-in-mode>Rooms</button>
          <button id="toggleSafety" type="button" aria-pressed="false" title="Fire safety and lifesaving equipment, where it is on board" data-in-mode>Safety</button>
          <button id="toggleHolds" type="button" aria-pressed="false" title="Lift the hatch covers off a cargo hold and look down to its floor" data-in-mode>Holds</button>
          <button id="toggleLabels" type="button" aria-pressed="true">Labels</button>
        </div>
        <p class="stage-note hidden" id="loadingNote" role="status">Loading machines</p>
        <div class="mode-start" id="modeStart">
          ${MODES.map(m=>`<button type="button" data-mode="${m.id}"><span class="mode-sign">${icon(m.id)}</span><strong>${m.name}</strong><span>${m.about}</span></button>`).join('')}
        </div>
        <section class="scene-bar hidden" id="sceneBar" aria-label="Scene">
          <div class="scene-head"><strong id="sceneName"></strong><span id="sceneStep"></span></div>
          <p id="sceneText" aria-live="polite"></p>
          <div class="scene-progress"><i id="sceneProgress"></i></div>
          <div class="scene-actions">
            <button type="button" class="button button-secondary" id="scenePause">Pause</button>
            <button type="button" class="button button-secondary" id="sceneEnd">End scene</button>
          </div>
        </section>
        <div class="view-tools diagram-path-bar hidden" id="diagramBar">
          <button type="button" id="diagramGroups">All groups</button>
          <button type="button" id="diagramGroup" class="hidden" aria-current="true"></button>
          <button type="button" id="diagramWhole" aria-pressed="false">Whole diagram</button>
        </div>
        <div class="schematic-legend-card hidden" id="schematicLegendCard" aria-label="Diagram legend">
          <div class="schematic-legend-header" id="schematicLegendHeader">
            <span class="schematic-legend-title">Legend</span>
            <button type="button" class="schematic-legend-toggle" id="toggleSchematicLegend" aria-label="Show or hide the legend">${icon('chevronLeft')}</button>
          </div>
          <div class="schematic-legend-content" id="schematicLegendContent">
            ${[['hv','6.6 kV'],['lv','440 V'],['consumer','220 V'],['emergency','440 V emergency'],['bulkhead','Fire and watertight walls']].map(([c,t])=>`<div class="legend-row"><span class="legend-bar ${c}"></span><span class="legend-name">${t}</span></div>`).join('')}
          </div>
        </div>
        <section class="tank-card hidden" id="tankCard" aria-label="Tanks"></section>
        <section class="tank-card hidden" id="instrumentCard" aria-label="Instruments"></section>
        <section class="tank-card hidden" id="hvCard" aria-label="High voltage and safety"></section>
        <section class="tank-card hidden" id="bridgeCard" aria-label="Navigation bridge"></section>
        <section class="tank-card hidden" id="roomsCard" aria-label="Rooms and safety equipment"></section>
        <section class="tank-card hidden" id="holdCard" aria-label="Cargo holds"></section>
        <aside class="details-card hidden" id="details" aria-label="Details"><button type="button" id="closeDetails" aria-label="Close the details" title="Close (Esc)">${icon('close')}</button><div id="inspector"></div></aside>
        <div class="view-tools hidden" id="schematicTools">
          <button id="schematicFit" type="button">Fit</button>
          <button id="schematicZoomIn" type="button" aria-label="Zoom in">+</button>
          <button id="schematicZoomOut" type="button" aria-label="Zoom out">−</button>
        </div>
      </div>
    </section>
  </main>
  <footer class="footer"><dl class="dials" id="dials" aria-label="Instruments">${DIALS.map(d=>`<div data-dial="${d.id}"${d.spare?' class="spare"':''}><dt>${d.name}</dt><dd><b></b><small>${d.unit}</small></dd><i></i></div>`).join('')}</dl><span id="statusMessage" role="status" title="Simplified model for training, not for operational use"></span><span class="keys"><kbd>[</kbd> controls <kbd>Esc</kbd> close</span></footer>
  <div id="assemblyModal" class="assembly-modal hidden" role="dialog" aria-modal="true" aria-labelledby="assemblyModalTitle">
    <div class="assembly-modal-backdrop" id="assemblyBackdrop"></div>
    <div class="assembly-modal-dialog">
      <div class="assembly-modal-header">
        <div class="assembly-modal-title-group">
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
        <aside id="assemblySide" class="assembly-side hidden" aria-label="Piping diagram"></aside>
      </div>
    </div>
  </div>`;

const vessel=new VesselView(document.querySelector('#vesselHost')!);
vessel.onSelect=id=>{if(!traced)select(id===selected?'':id); // a second click lets go again
  else if(byId[id]||tankById[id])void openTrace({name:tankById[id]?.name??nameOf(id),id},(byId[id]?.zone??''));};

vessel.onOpenGroup=id=>setOpenGroup(id===openGroup?null:id);
const walkUi=new WalkUi(vessel,document.querySelector('#visualStage')!);
walkUi.onThing=id=>select(id);walkUi.onEnd=()=>endWalk();walkUi.onAsk=(ask,place)=>void openTrace(ask,place);walkUi.onBack=()=>void closeTrace();

function setMessage(text:string){const el=document.querySelector('#statusMessage');if(el&&el.textContent!==text)el.textContent=text;}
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
  if(id==='shore'){setMessage(simEngine.requestHandover(state.running.shore?'ship':'shore',state));refresh();return;}
  if(SHAFT_LINES.some(l=>l.engine===id)&&!state.running[id]){
    const block=simEngine.engineStartBlock(live);
    if(block){
      simEngine.pushAlarm('WARNING','ME-START-BLOCK',block);
      setMessage(block);
      refresh();
      return;
    }
  }
  state.running[id]=!state.running[id];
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
  if(id&&!byId[id]&&!edgeById[id]&&!tankById[id]&&!portById[id]&&!deviceById[id]&&!exhibitById[id]&&!bridgeById[id]&&!roomById[id]&&!safetyById[id])return;
  if(instrumentById[id]||isOrder(id)||id==='BR-1')followed=id;else if(!deviceById[id]||(followed&&!signalPath(followed).includes(id)))followed='';
  if(selected !== id){
    selected=id;
    if(berth==='port'){xrayFollows=!!portById[id]||(xrayFollows&&SHORE_PATH.includes(id));showXray();}
    lastInspectorSelected=undefined;
  }
  renderInspector();
  renderSchematic();
  vessel.update(state,live,selected);
  updateTanks();updateInstruments();updateHv();if(showBridge){bridgeHull();updateBridge();}markRoom();
  layoutStage();
  setRightPanel(!!id&&!drill.on); // the emergency scenes need the whole view
}
/** Put the electrical plant back to how it starts at sea or in port. The tanks keep their levels. */
function resetPlant(onShore=true){
  simEngine.reset();
  state=initialState();
  if(berth==='port')simEngine.moor(state,onShore);
  refresh();
}
function reset(){closeWatertight();sliding.stay=false;
  if(player.scene)endScene();
  tanks.reset();control.reset();resetPlant();select('');setRightPanel(false);
  setOpenGroup(null);
  setMessage(startMessage());
}

const telegraphText=()=>`${Math.round(simEngine.propulsionThrottle*100)}%, ${Math.round(simEngine.propulsionThrottle*MAIN_ENGINE.ratedRpm)} rpm`;
const engineText=(l:ShaftLine)=>{
  const m=simEngine.mainEngines[l.key];
  if(simEngine.missingAux&&state.running[l.engine])return `Lost ${simEngine.missingAux}, stops in ${simEngine.auxTripInSec.toFixed(0)} s`;
  return state.running[l.engine]?`${m.rpm.toFixed(0)} rpm, ${(m.powerKw/1000).toFixed(1)} MW`:'Stopped';
};
const shaftGenText=(l:ShaftLine)=>{
  const g=simEngine.shaftGens[l.key],{mode,ready}=state.shaft[l.key];
  if(g.waitingFor)return `Waiting for ${g.waitingFor}`;
  if(mode==='OFF')return 'Off';
  if(!ready)return `Shaft too slow (needs ${Math.round(SHAFT_GEN.minShaft*MAIN_ENGINE.ratedRpm)} rpm)`;
  if(!state.closed[l.breaker])return 'Breaker open';
  return g.kw<0?`Helps the propeller with ${kw(-g.kw)}`:`Supplies ${kw(g.kw)}`;
};
const shipSpeedText=()=>`${simEngine.shipSpeedKn.toFixed(1)} kn`;
const reeferText=()=>`${simEngine.reeferPlugs} of ${REEFER.plugs}`;
function sourceText(id:string){
  const g=simEngine.generators[id];
  if(id==='bess')return `${state.running.bess?simEngine.bessKw>0?`Supplies ${kw(simEngine.bessKw)}`:simEngine.bessKw<0?`Charging with ${kw(-simEngine.bessKw)}`:'Ready':'Off'}, ${Math.round(simEngine.bessSoc)}% charged`;
  if(id==='shore')return !simEngine.moored?'Only in port':simEngine.handover?'Changing over':state.closed.shoreBreaker?'Supplies the ship':state.running.shore?'Plugged in':'Not plugged in';
  if(!state.running[id])return g.relays.lastTripCode?TRIP_NAMES[g.relays.lastTripCode]:id==='eg'?'Ready':'Stopped';
  if(!state.closed[breakerOf(id)])return g.relays.lastTripCode?TRIP_NAMES[g.relays.lastTripCode]:'Running, not connected';
  return g.kw<0?`Driven backwards, ${kw(g.kw)}`:`${kw(g.kw)}, ${g.loadPercent}% load`;
}
const TRIP_NAMES:Record<string,string>={'ANSI-32':'Tripped: reverse power','ANSI-40':'Tripped: loss of field','ANSI-51':'Tripped: overload'};
const breakerOf=(id:string)=>id==='eg'?'egBreaker':id==='shore'?'shoreBreaker':id==='bess'?'bessBreaker':`gb${id.slice(2)}`;
/** A value that follows the simulation: `m:` a machine, `group:` a group, `src:` a source, or a key of TEXTS. */
const liveText=(key:string,cls='row-status')=>`<span class="${cls}" data-live="${key}"></span>`;
const TEXTS:Record<string,()=>string>={
  telegraph:telegraphText,speed:shipSpeedText,plugs:reeferText,
  reeferKw:()=>kw(REEFER_KEYS.reduce((sum,k)=>sum+(live.has(`reeferUnit${k}`)?simEngine.demandKw(`reeferUnit${k}`,state):0),0)),
  ups:()=>`${simEngine.upsMode==='DISCHARGING_BATTERY'?'Feeding the bridge':'Ready'}, ${simEngine.upsBatterySoc.toFixed(0)}% charged`,
  neutral:()=>`${simEngine.hvEarthing.neutralDisplacementV.toLocaleString('en-US')} V`,earthAmps:()=>`${simEngine.hvEarthing.groundFaultCurrentAmps.toFixed(1)} A`,
  ...Object.fromEntries(SHAFT_LINES.flatMap(l=>[[`me:${l.key}`,()=>engineText(l)],[`sg:${l.key}`,()=>shaftGenText(l)]]))
};
/** Text and tone behind a live value. A machine that rests on purpose is neither good nor bad. */
function liveValue(key:string):{text:string;tone?:string}{
  const [kind,id]=key.split(':');
  if(kind==='group')return groupById[id as GroupId].status(state,live);
  if(kind==='m'){const s=machineStatus(id,state,live);return {text:s.text,tone:s.text==='Standby'?'idle':s.tone};}
  if(kind==='src'){const text=sourceText(id);return {text,tone:text.startsWith('Tripped')||text.startsWith('Driven')?'alarm':state.running[id]&&(id==='bess'||state.closed[breakerOf(id)])?'ok':'idle'};}
  if(kind==='me')return {text:TEXTS[key](),tone:state.running[SHAFT_LINES.find(l=>l.key===id)!.engine]?simEngine.missingAux?'warn':'ok':'alarm'};
  if(kind==='sg')return {text:TEXTS[key](),tone:Math.abs(simEngine.shaftGens[id as 'port'].kw)>0?'ok':'idle'};
  return {text:TEXTS[key]()};
}
function updateLiveTexts(){
  document.querySelectorAll<HTMLElement>('[data-live]').forEach(el=>{
    const {text,tone}=liveValue(el.dataset.live!),row=el.closest<HTMLElement|SVGElement>('[data-tone]');
    if(el.textContent!==text)el.textContent=text;
    if(tone&&row&&row.dataset.tone!==tone)row.dataset.tone=tone;
  });
  document.querySelectorAll<HTMLElement>('[data-bar]').forEach(el=>{
    const id=el.dataset.gen;if(!id)return;
    const p=id==='bess'?simEngine.bessSoc:id==='port'||id==='stbd'?simEngine.shaftGens[id].loadPercent:simEngine.generators[id].loadPercent;
    el.style.width=`${Math.min(100,Math.max(0,p))}%`;el.classList.toggle('crit',id!=='bess'&&p>95);el.classList.toggle('warn',id!=='bess'&&p>80&&p<=95);
  });
  for(const g of GROUPS)vessel.setGroupTone(g.id,g.status(state,live).tone);
}
const switchHtml=(breaker:string,name:string)=>`<button class="switch ${state.closed[breaker]?'on':''}" type="button" role="switch" data-breaker="${breaker}" aria-checked="${!!state.closed[breaker]}" aria-label="${name}, breaker" title="${state.closed[breaker]?'Open':'Close'} the breaker"><span></span></button>`;
const nameHtml=(id:string,name=nameOf(id))=>`<button class="item-name" data-select="${id}" type="button"><i class="tone"></i>${name}</button>`;
/** One machine: its name, what it is doing, and the breaker that feeds it. */
function machineRow(id:string){
  const breaker=feederOf(id),waiting=breaker&&simEngine.heavyRequests.has(breaker);
  return `<div class="row" data-tone="ok">${nameHtml(id)}${liveText(`m:${id}`)}${waiting?`<button class="mini-toggle" type="button" data-breaker="${breaker}">Cancel</button>`:breaker?switchHtml(breaker,nameOf(id)):''}</div>`;
}
const breakerRow=(id:string,name:string)=>`<div class="row" data-tone="${state.closed[id]?'ok':'idle'}">${nameHtml(id,name)}<span class="row-status">${state.closed[id]?'Closed':'Open'}</span>${switchHtml(id,name)}</div>`;
function sourceRow(id:string){
  const on=!!state.running[id],verb=id==='shore'?on?'Unplug':'Plug in':on?'Stop':'Start';
  return `<div class="row source" data-tone="idle">${nameHtml(id)}${liveText(`src:${id}`)}<button class="mini-toggle" data-source="${id}" type="button" aria-label="${verb} ${nameOf(id)}">${verb}</button>${switchHtml(breakerOf(id),nameOf(id))}
    ${id==='shore'?'':`<div class="gen-load-bar-track"><div class="gen-load-bar-fill" data-bar data-gen="${id}"></div></div>`}</div>`;
}
const more=(key:string,title:string,body:string)=>`<details class="more" data-more="${key}" ${openMore.has(key)?'open':''}><summary>${title}</summary>${body}</details>`;
const option=(id:string,on:boolean,name:string,about:string)=>`<label class="option"><input type="checkbox" id="${id}" ${on?'checked':''}><span><strong>${name}</strong>${about}</span></label>`;
const lineOf=(l:ShaftLine)=>{const sg=state.shaft[l.key].mode;return `
  <div class="row" data-tone="ok">${nameHtml(l.engine)}${liveText(`me:${l.key}`)}<button class="mini-toggle" data-source="${l.engine}" type="button" aria-label="${state.running[l.engine]?'Stop':'Start'} ${nameOf(l.engine)}">${state.running[l.engine]?'Stop':'Start'}</button></div>
  <div class="row source" data-tone="ok">${nameHtml(l.gen)}${liveText(`sg:${l.key}`)}${switchHtml(l.breaker,nameOf(l.gen))}
    <div class="gen-load-bar-track"><div class="gen-load-bar-fill" data-bar data-gen="${l.key}"></div></div>
    <div class="choices" role="group" aria-label="${nameOf(l.gen)}">${([['PTO','Generate','The main engine drives it, and it feeds the ship'],['OFF','Off','It idles on the shaft'],['PTI','Boost','The ship drives it as a motor to help the propeller']] as [ShaftGenMode,string,string][]).map(([m,label,tip])=>`<button type="button" data-sg-line="${l.key}" data-sg-mode="${m}" aria-pressed="${sg===m}" title="${tip}">${label}</button>`).join('')}</div>
  </div>`;};

/** The controls of each group, shown while its card is open. */
const GROUP_BODY:Record<GroupId,()=>string>={
  generation:()=>['dg1','dg2','dg3','dg4'].map(sourceRow).join('')+more('battery','Battery',sourceRow('bess')+option('optPeakShave',simEngine.bessPeakShaving,'Peak shaving','The battery helps when the generators are nearly full'))+more('shore','Shore power',sourceRow('shore'))+
    more('pms','Automatic control',option('btnPmsStandby',simEngine.pmsAutoStandby,'Start the next generator','When the running ones pass 82% load')+option('btnPmsLoadShed',simEngine.pmsAutoLoadShed,'Switch off large loads','When the generators pass 94% load')+option('btnPmsIsoch',simEngine.pmsIsochronousMode,'Hold exactly 60 Hz','Otherwise the frequency falls a little as the load rises')),
  propulsion:()=>`<div class="setting"><div><span>Speed order</span>${liveText('telegraph','value')}</div><input type="range" id="propThrottleSlider" min="0" max="1" step="0.01" value="${simEngine.propulsionThrottle}" aria-label="Speed order for both main engines">
      <div class="choices" role="group" aria-label="Speed order">${[[0.3,'Slow'],[0.55,'Half'],[0.8,'Sea speed'],[1,'Full']].map(([v,t])=>`<button type="button" data-throttle="${v}" aria-pressed="${Math.abs(simEngine.propulsionThrottle-Number(v))<.005}">${t}</button>`).join('')}</div>
      <div><span>Ship speed</span>${liveText('speed','value')}</div></div>${SHAFT_LINES.map(lineOf).join('')}${more('bow','Bow thrusters',machineRow('bow')+machineRow('bow2'))}`,
  boards:()=>breakerRow('tie','6.6 kV bus tie')+breakerRow('lvTie','440 V bus tie')+breakerRow('consumerTie','220 V bus tie')+['busA','busB','lvBusA','lvBusB','txA','txB'].map(machineRow).join('')+
    more('txOut','440 V side of the transformers',breakerRow('txAOut','Transformer A output')+breakerRow('txBOut','Transformer B output'))+
    more('earthing','Earthing of the 6.6 kV system',`<div class="setting"><div class="choices" role="group" aria-label="6.6 kV earthing">${([['HRE','Through a resistor'],['IT','Not earthed']] as [EarthingArchitecture,string][]).map(([a,t])=>`<button type="button" data-earthing-arch="${a}" aria-pressed="${simEngine.earthingArchitecture===a}">${t}</button>`).join('')}</div><div><span>Neutral voltage</span>${liveText('neutral','value')}</div><div><span>Current to earth</span>${liveText('earthAmps','value')}</div></div>`),
  reefers:()=>`<div class="setting"><div><span>Containers plugged in</span>${liveText('plugs','value')}</div><input type="range" id="reeferSlider" min="0" max="${REEFER.plugs}" step="20" value="${simEngine.reeferPlugs}" aria-label="Refrigerated containers plugged in"><div><span>Total load</span>${liveText('reeferKw','value')}</div></div>${REEFER_KEYS.map(k=>machineRow(`txReefer${k}`)).join('')}`,
  services:()=>groupById.services.members.slice(2).map(machineRow).join('')+more('mcc','Motor control centres',machineRow('mcc1')+machineRow('mcc2')),
  pumps:()=>groupById.pumps.members.map(machineRow).join(''),
  accommodation:()=>['lightsA','galley440','galleySmall'].map(machineRow).join('')+more('con','220 V supply',['txConA','txConB','consumerA','consumerB'].map(machineRow).join('')),
  navigation:()=>machineRow('nav')+breakerRow('navEmFeed','Emergency supply')+`<div class="setting"><div><span>Bridge battery</span>${liveText('ups','value')}</div><button type="button" class="button button-secondary" id="btnTestUpsSwitchover">Try the battery</button></div>`,
  emergency:()=>sourceRow('eg')+breakerRow('esbTieFeed','Supply from the main board')+['eSteer','eFire','eLights','eRadio','txEm'].map(machineRow).join('')
};

let draggingSlider=false;
document.addEventListener('pointerdown',e=>{draggingSlider=e.target instanceof HTMLInputElement&&e.target.type==='range';});
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,()=>{if(draggingSlider){draggingSlider=false;setTimeout(renderPanel);}});

const panel=document.querySelector<HTMLElement>('#leftPanel')!;
/** What keeps the keyboard focus when the panel is rebuilt around it. */
const FOCUS_KEYS=['id','data-open-group','data-breaker','data-source','data-select','data-throttle','data-sg-mode','data-sg-line','data-earthing-arch'];
function renderPanel(){
  if(draggingSlider||!mode)return; // rebuilding the panel would drop the slider in mid-drag
  const at=panel.contains(document.activeElement)?document.activeElement!:null,key=at&&FOCUS_KEYS.filter(k=>at.hasAttribute(k)).map(k=>`[${k}="${at.getAttribute(k)}"]`).join('');
  document.querySelector('#modeTitle')!.textContent=modeById[mode].name;
  document.querySelector('#groups')!.innerHTML=modeById[mode].groups.map(id=>{const open=id===openGroup;return `
    <section class="group ${open?'open':''}" data-tone="ok">
      <h3><button type="button" data-open-group="${id}" aria-expanded="${open}"><i class="tone"></i><span class="group-name">${groupById[id].name}</span>${liveText(`group:${id}`,'group-status')}</button></h3>
      ${open?`<div class="group-body">${GROUP_BODY[id]()}</div>`:''}
    </section>`;}).join('');
  if(key)panel.querySelector<HTMLElement>(key)?.focus({preventScroll:true});
  updateLiveTexts();
}
panel.addEventListener('toggle',e=>{const d=e.target as HTMLDetailsElement;if(!d.dataset.more)return;if(d.open)openMore.add(d.dataset.more);else openMore.delete(d.dataset.more);},{capture:true});
panel.addEventListener('click',e=>{
  const b=(e.target as HTMLElement).closest<HTMLElement>('button');if(!b)return;const d=b.dataset;
  if(d.openGroup)setOpenGroup(d.openGroup===openGroup?null:d.openGroup as GroupId);
  else if(d.source)toggleSource(d.source);
  else if(d.breaker)toggleBreaker(d.breaker);
  else if(d.select)select(d.select);
  else if(d.throttle){simEngine.propulsionThrottle=Number(d.throttle);setMessage(`Both main engines ordered to ${telegraphText()}.`);renderPanel();}
  else if(d.sgMode){setMessage(simEngine.requestShaftGenMode(SHAFT_LINES.find(l=>l.key===d.sgLine)!,d.sgMode as ShaftGenMode,state));refresh();}
  else if(d.earthingArch){setMessage(simEngine.setEarthingArchitecture(d.earthingArch as EarthingArchitecture));refresh();}
  else if(b.id==='btnTestUpsSwitchover'){setMessage(simEngine.testUpsSwitchover(state));refresh();}
});
panel.addEventListener('input',e=>{
  const el=e.target as HTMLInputElement;
  if(el.id==='propThrottleSlider')simEngine.propulsionThrottle=Number(el.value);
  if(el.id==='reeferSlider')simEngine.reeferPlugs=Number(el.value);
  updateLiveTexts();
});
panel.addEventListener('change',e=>{
  const el=e.target as HTMLInputElement;
  if(el.id==='btnPmsStandby')simEngine.pmsAutoStandby=el.checked;
  else if(el.id==='btnPmsLoadShed')simEngine.pmsAutoLoadShed=el.checked;
  else if(el.id==='optPeakShave')simEngine.bessPeakShaving=el.checked;
  else if(el.id==='btnPmsIsoch')setMessage(simEngine.toggleIsochronousMode());
  renderSchematic();
});

// Modes, groups and scenes
const pressed=(id:string,on:boolean)=>document.querySelector(id)!.setAttribute('aria-pressed',String(on));
const show=(id:string,on:boolean)=>document.querySelector(id)!.classList.toggle('hidden',!on);
/** Everything on the stage that depends on the mode, the view and what is switched on. */
function layoutStage(){
  const ship=view==='vessel',overview=!wholeDiagram&&!openGroup;
  document.querySelector('#workspace')!.classList.toggle('no-mode',!mode);
  show('#viewTitle',!mode);show('#modeTabs',!!mode);show('#modeStart',!mode&&ship&&!player.scene);show('#toggleLeftPanel',!!mode);
  show('#vesselHost',ship);show('#schematicHost',!ship);show('#viewTools',ship);show('#schematicTools',!ship);
  show('#vesselFlowBar',ship&&!!mode&&showCables&&!showHv&&!showBridge&&!showRooms);show('#tankCard',ship&&showTanks);show('#instrumentCard',ship&&showInstruments&&!player.scene);show('#hvCard',ship&&showHv&&!player.scene);show('#bridgeCard',ship&&showBridge&&!player.scene);show('#roomsCard',ship&&!!showRooms&&!player.scene);show('#holdCard',ship&&!!showHold&&!player.scene); // a scene has its caption there
  show('#focusEquipment',!!selected);
  show('#diagramBar',!ship);show('#schematicLegendCard',!ship&&!overview);show('#diagramGroup',!!openGroup&&!wholeDiagram);
  if(openGroup)document.querySelector('#diagramGroup')!.textContent=groupById[openGroup].name;
  pressed('#diagramWhole',wholeDiagram);
  // The ship keeps clear of the caption, and on a narrow screen of the mode buttons
  const start=document.querySelector<HTMLElement>('#modeStart')!,narrow=document.querySelector('#visualStage')!.clientWidth<=620;
  vessel.setCaption(player.scene?document.querySelector<HTMLElement>('#sceneBar')!.offsetHeight+18:narrow&&!start.classList.contains('hidden')?start.offsetHeight:0);
  document.querySelectorAll<HTMLElement>('[data-in-mode]').forEach(b=>b.classList.toggle('hidden',!mode));
  document.querySelector('#visualStage')!.classList.toggle('shows-tanks',showTanks||showInstruments||showHv||showBridge||!!showRooms||!!showHold);
  document.querySelectorAll<HTMLElement>('#modeTabs [data-mode]').forEach(b=>{const on=b.dataset.mode===(mode??'');b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');});
}
const fly=()=>vessel.flyTo(openGroup?groupById[openGroup].anchor:mode?modeById[mode].focus:undefined);
function setShell(on:boolean){showShell=on;vessel.setShell(on);pressed('#toggleShell',on);}
/** Cables and tanks are two views: one closes the other. Whoever leaves the tanks finds the cables as they were. */
let cablesBefore=false;
function setCables(on:boolean){
  if(on&&showTanks){cablesBefore=false;setTanksShown(false);}
  showCables=on;vessel.setCables(on);pressed('#toggleCables',on);
  if(!on){vessel.setRealWires(false);pressed('#toggleWires',false);setFlowFilter('all');}
  layoutStage();
}
function setFlowFilter(filter:FlowFilterMode){vessel.setFlowFilter(filter);document.querySelectorAll<HTMLElement>('[data-flow-filter]').forEach(b=>b.classList.toggle('active',b.dataset.flowFilter===filter));}
/** Open a mode, or go back to the whole ship. Machines and cables load the first time a mode needs them. */
function setMode(next:ModeId|null){
  endWalk();if(next===mode)return;
  mode=next;openGroup=null;
  if(showTanks)setTanksShown(false);if(showInstruments)setInstrumentsShown(false);if(showHv)setHvShown(false);if(showBridge)setBridgeShown(false);if(showRooms)setRoomsShown('');if(showHold)setHold(0);
  setShell(true);setSolid(!next);setCables(next==='power');
  if(!next)select('');
  setLeftPanel(!!next);
  const timer=setTimeout(()=>show('#loadingNote',true),150);
  vessel.setOpenGroup(null);
  vessel.setMachines(next&&modeMachines(next)).then(()=>{clearTimeout(timer);if(mode===next)show('#loadingNote',false);});
  layoutStage();renderPanel();fitSchematicToScreen();renderSchematic();fly();
}
/** Open one group everywhere: its controls, its machines and its part of the diagram. */
function setOpenGroup(id:GroupId|null){
  if(id&&(!mode||!modeById[mode].groups.includes(id)))setMode(groupById[id].mode);
  if(id&&id!=='navigation'&&showBridge)setBridgeShown(false);if(id&&showRooms)setRoomsShown('');if(id&&showHold)setHold(0);
  openGroup=id;wholeDiagram=false;vessel.setOpenGroup(id);
  layoutStage();renderPanel();fitSchematicToScreen();renderSchematic();fly();
  if(id)panel.querySelector(`[data-open-group="${id}"]`)?.scrollIntoView({block:'nearest'});
}
const setBerthButtons=()=>document.querySelectorAll<HTMLElement>('[data-berth]').forEach(b=>{const on=b.dataset.berth===berth;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
/** Take the ship to sea or alongside. The quay loads the first time. */
function setBerth(next:Berth,onShore=true){
  if(next===berth)return Promise.resolve();
  berth=next;setBerthButtons();resetPlant(onShore);
  if(portById[selected])select('');
  setMessage(startMessage());
  vessel.shipSpeedKn=simEngine.shipSpeedKn;xrayOn=xrayFollows=false;showXray();
  return vessel.setInPort(next==='port');
}
/** The view that suits where the ship is: in Power and in port, the shore supply from the port to Bus A. */
const flyBerth=()=>berth==='port'&&mode==='power'&&!openGroup?vessel.flyTo(['portSub','quaySocket','shore','busA']):fly();
/** The way of the shore supply, one button for each part. */
const shorePathHtml=()=>`<h3>Follow the supply</h3><ol class="supply-path">${SHORE_PATH.map(id=>`<li><button type="button" data-follow="${id}" ${id===selected?'aria-current="step"':''}>${portById[id]?.name??(id==='shore'?'Ship’s shore connection':nameOf(id))}</button></li>`).join('')}</ol>`;
/** The X-ray look of the port: switched on with its button, or by following the shore supply. */
let xrayOn=false,xrayFollows=false,portFast=false;
function showXray(){
  const on=berth==='port'&&(xrayOn||xrayFollows);
  for(const id of ['toggleXray','togglePortSpeed'])document.getElementById(id)!.classList.toggle('hidden',berth!=='port');pressed('#toggleXray',on);vessel.setXray(on);
}
function follow(id:string){
  if(berth==='port'&&SHORE_PATH.includes(id)){xrayFollows=true;showXray();}
  if(id==='busA'&&solidHull){if(mode)setSolid(false);else setMode('power');}
  if(deviceById[id]&&!showInstruments)setInstrumentsShown(true);
  select(id);vessel.flyTo([id]);
}
/** From the search to the thing itself on the ship. */
function findOnShip(id:string){
  closeAssemblyModal();if(player.scene)endScene();endWalk();setMenu(null);if(view!=='vessel')document.querySelector<HTMLElement>('[data-view="vessel"]')!.click();
  if(bridgeById[id])openBridge(id);else if(exhibitById[id])openExhibit(id);else if(roomById[id])openRoom(id);else if(safetyById[id])openSafety(id);
  else if(id.startsWith('hold-'))setHold(Number(id.slice(5)));else if(byId[id]||tankById[id]||deviceById[id])goTo(id);
}
/** From a symbol in a drawing to the real thing on the ship. */
function goTo(id:string){
  if(id==='motor')id=starterById[selected]?.motor??'';if(id==='instrument')id=followed;if(!id)return;
  closeAssemblyModal();
  if(showRooms&&roomLevel&&((roomLevel==='all'?Object.values(HOUSE_MACHINES).flat():HOUSE_MACHINES[roomLevel])?.includes(id)||roomLevel==='below'&&!groupById.accommodation.members.includes(id))){select(id);vessel.flyTo([id]);return;}
  if(showRooms)setRoomsShown('');if(showHold)setHold(0);if(showBridge&&id!=='nav'&&id!=='eRadio')setBridgeShown(false);
  if(deviceById[id])return follow(id);
  if(tankById[id]){if(!mode)setMode('automation');if(!showTanks&&!showInstruments)setTanksShown(true);}
  else{if(!mode||!modeMachines(mode).has(id))setMode(groupOf(id)?.mode??'power');if(solidHull&&!showBridge)setSolid(false);}
  select(id);vessel.flyTo([id]);
}
/** Light up on the ship what was clicked in the drawing of the open device. */
function showBit(el:Element){
  document.querySelectorAll('.tap.here[data-bit]').forEach(x=>x.classList.remove('here'));el.classList.add('here');
  const id=selected,name=(el as SVGElement).dataset.bit!;(showInstruments?Promise.resolve():setInstrumentsShown(true)).then(()=>{vessel.showBit(id,name);vessel.flyTo([id]);});
}
document.addEventListener('click',e=>{const el=(e.target as Element).closest<SVGElement>('[data-go],[data-bit]');if(!el)return;if(el.dataset.go)goTo(el.dataset.go);else showBit(el);});
document.addEventListener('keydown',e=>{const el=(e.target as Element).closest?.('.tap');if(el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();el.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
const player=new ScenePlayer(step=>{
  if(step.signal===''&&showHv)setHvShown(false);if(step.signal===''&&showBridge)setBridgeShown(false);
  if(step.level!==undefined){const level=step.level==='out'?null:step.level;if(!step.level){if(showRooms)setRoomsShown('');if(showHold)setHold(0);}else if(!showRooms||roomLevel!==level)setRoomsShown('safety',level as OpenLevel|null).then(current=>{if(current)lookNow();});}
  if(step.signal!==undefined&&step.signal!==selected){if(safetyById[step.signal])select(step.signal);else if(bridgeById[step.signal]){showArea(areaOf(bridgeById[step.signal]!));if(!showBridge)setBridgeShown(true).then(()=>{lookNow();});}else if(exhibitById[step.signal]){if(!showHv)setHvShown(true).then(()=>{lookNow();});}else if(step.signal&&!showInstruments)setInstrumentsShown(true).then(()=>{lookNow();});select(step.signal);}
  if(step.cargo!==undefined){if(step.cargo!==showHold)setHold(step.cargo);if(!step.cargo&&solidHull)setSolid(false);}
  if(step.watch)vessel.watchWork(step.watch);
  else if(step.look){if(berth==='port'){xrayFollows=step.look.some(x=>portById[x]);showXray();}vessel.flyTo(step.look);}
  else if(step.show)setOpenGroup(step.show==='ship'?null:step.show);
  renderScene();refresh();
});
/** Where the caption on screen looks. By the time something has loaded, that may be a later one. */
function lookNow(){const look=player.scene?.steps[player.index]?.look;if(look)vessel.flyTo(look);}
function startScene(id:string){
  const wanted=sceneById[id].berth??'sea';setBerth(wanted);resetPlant(false);select('');setRightPanel(false);
  const scene=SCENES.find(s=>s.id===id)!;setMode(scene.mode);if(showTanks)setTanksShown(false);if(showInstruments)setInstrumentsShown(false);if(showHv)setHvShown(false);if(showBridge)setBridgeShown(false);if(showRooms)setRoomsShown('');if(showHold)setHold(0);hvShow.reset();bridge.reset();radio.reset();vessel.autopilot=scene.mode==='bridge';
  if(scene.mode&&solidHull)setSolid(false);
  if(innerWidth<=920)setLeftPanel(false);portShow.reset();vessel.watchWork(null);
  drill.reset(scene.steps.some(x=>x.look?.some(l=>l.startsWith('drill-'))));player.start(id,state);vessel.setDrill(drill.on).then(()=>{if(drill.on)lookNow();});
}
function endScene(){player.stop();portShow.reset();vessel.watchWork(null);drill.reset();vessel.setDrill(false);resetPlant();hvShow.reset();bridge.reset();radio.reset();vessel.autopilot=false;if(deviceById[selected]||exhibitById[selected]||bridgeById[selected]||safetyById[selected])select('');if(showBridge)setBridgeShown(false);if(showRooms)setRoomsShown('');if(showHold)setHold(0);if(showInstruments)setInstrumentsShown(false);if(showHv)setHvShown(false);setOpenGroup(null);renderScene();setMessage(startMessage());}
function renderScene(){
  const {scene,index,done,paused}=player;show('#sceneBar',!!scene);layoutStage();if(!scene)return;
  document.querySelector('#sceneName')!.textContent=scene.name;
  document.querySelector('#sceneStep')!.textContent=done?'Finished':`${index+1} of ${scene.steps.length}`;
  const text=document.querySelector('#sceneText')!;if(text.textContent!==player.text)text.textContent=player.text;
  document.querySelector<HTMLElement>('#sceneProgress')!.style.width=`${(index+1)/scene.steps.length*100}%`;
  document.querySelector('#scenePause')!.textContent=done?'Play again':paused?'Resume':'Pause';
  document.querySelector('#sceneEnd')!.textContent=done?'Back to normal':'End scene';
}
function nodeClass(e:Equipment){return e.kind==='generator'||e.kind==='emergency-generator'?'source':e.kind==='bus'||e.kind==='emergency-bus'?'bus':e.kind==='future'?'future':'equipment';}
function svgEsc(value:string){return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');}
interface RouteDef {
  points: [number, number][];
  breaker?: { pos: [number, number]; orientation: 'h' | 'v' };
}

const SVG_BASE_WIDTH = 2040;
const SVG_BASE_HEIGHT = 1120;

/** Links that are not a plain drop from a busbar. */
const SPECIAL_ROUTES: Record<string, RouteDef> = {
  tie: { points: [[960, 180], [1080, 180]], breaker: { pos: [1020, 180], orientation: 'h' } },
  lvTie: { points: [[960, 440], [1080, 440]], breaker: { pos: [1020, 440], orientation: 'h' } },
  consumerTie: { points: [[985, 650], [1055, 650]], breaker: { pos: [1020, 650], orientation: 'h' } },
  engineShaft: { points: [[295, 350], [279, 350]] },
  shaft: { points: [[161, 350], [137, 350]] },
  engineShaft2: { points: [[1735, 350], [1751, 350]] },
  shaft2: { points: [[1869, 350], [1893, 350]] },
  mcc1Feed: { points: [[570, 440], [570, 610]], breaker: { pos: [570, 500], orientation: 'v' } },
  mcc2Feed: { points: [[1475, 440], [1475, 610]], breaker: { pos: [1475, 500], orientation: 'v' } },
  esbTieFeed: { points: [[60, 440], [60, 900]], breaker: { pos: [60, 800], orientation: 'v' } },
  navEmFeed: { points: [[640, 1012], [1130, 1012], [1130, 736]], breaker: { pos: [1130, 850], orientation: 'v' } }
};

/** Half the height of a symbol on the single-line diagram, so lines stop at its edge. */
function symbolHalfHeight(e: Equipment): number {
  if (e.kind === 'transformer') return 22;
  if (e.kind === 'generator' || e.kind === 'emergency-generator') return e.id === 'bess' ? 16 : 24;
  if (e.kind === 'future') return 0;
  if (e.kind === 'drive' || e.kind === 'thruster') return 24;
  if (e.kind === 'motor' || e.kind === 'propeller') return 14;
  return 16;
}

function getRoute(c: Connection, a: Equipment, b: Equipment): RouteDef {
  if (SPECIAL_ROUTES[c.id]) return SPECIAL_ROUTES[c.id];
  const fromBus = BUSBARS.some(bar => bar.id === a.id), toBus = BUSBARS.some(bar => bar.id === b.id);
  const x = toBus ? a.sx : b.sx;
  const y0 = fromBus ? a.sy : a.sy + symbolHalfHeight(a), y1 = toBus ? b.sy : b.sy - symbolHalfHeight(b);
  return { points: [[x, y0], [x, y1]], breaker: c.breaker ? { pos: [x, fromBus ? y0 + Math.min(38, (y1 - y0) / 2) : (y0 + y1) / 2], orientation: 'v' } : undefined };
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
}

/** Fit the whole drawing, or the machines of the open group. */
function fitSchematicToScreen() {
  Object.assign(schematicState, { zoom: 1, panX: 0, panY: 0 });
  if (openGroup && !wholeDiagram) {
    const xs: number[] = [], ys: number[] = [];
    for (const id of groupById[openGroup].members) {
      const bar = BUSBARS.find((b) => b.id === id), e = byId[id];
      xs.push(...(bar ? [bar.x1, bar.x2] : [e.sx - 80, e.sx + 80])); ys.push(...(bar ? [bar.y - 40, bar.y + 50] : [e.sy - 90, e.sy + 60]));
    }
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const zoom = Math.max(1, Math.min(3, SVG_BASE_WIDTH / (x1 - x0 + 80), SVG_BASE_HEIGHT / (y1 - y0 + 80)));
    Object.assign(schematicState, { zoom, panX: (x0 + x1) / 2 - SVG_BASE_WIDTH / zoom / 2, panY: (y0 + y1) / 2 - SVG_BASE_HEIGHT / zoom / 2 });
  }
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
  { id: 'busA', x1: 50, x2: 960, y: 180, label: '6.6 kV MAIN SWITCHBOARD - BUS A (PORT)', voltageType: 'hv' },
  { id: 'busB', x1: 1080, x2: 1990, y: 180, label: '6.6 kV MAIN SWITCHBOARD - BUS B (STARBOARD)', voltageType: 'hv' },
  { id: 'lvBusA', x1: 50, x2: 960, y: 440, label: '440 V MAIN SWITCHBOARD - BUS A (PORT)', voltageType: 'lv' },
  { id: 'lvBusB', x1: 1080, x2: 1990, y: 440, label: '440 V MAIN SWITCHBOARD - BUS B (STARBOARD)', voltageType: 'lv' },
  { id: 'mcc1', x1: 330, x2: 800, y: 610, label: '440 V MCC 1 - PORT AUXILIARIES', voltageType: 'lv' },
  { id: 'mcc2', x1: 1235, x2: 1715, y: 610, label: '440 V MCC 2 - STARBOARD AUXILIARIES', voltageType: 'lv' },
  { id: 'consumerA', x1: 825, x2: 985, y: 650, label: '220 V BUS A (PORT)', voltageType: 'consumer' },
  { id: 'consumerB', x1: 1055, x2: 1205, y: 650, label: '220 V BUS B (STBD)', voltageType: 'consumer' },
  { id: 'eBus', x1: 50, x2: 960, y: 900, label: '440 V EMERGENCY SWITCHBOARD (ESB)', voltageType: 'emergency' }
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
  { id: 'txA', name: 'TX A', ratio: '2.5 MVA', rating: '', labelSide: 'right' },
  { id: 'txB', name: 'TX B', ratio: '2.5 MVA', rating: '', labelSide: 'right' },
  ...REEFER_KEYS.map(k => ({ id: `txReefer${k}`, name: `TX REEFER ${k}`, ratio: '1.5 MVA', rating: '', labelSide: 'right' as const })),
  { id: 'txConA', name: 'TX CON A', ratio: '500 kVA', rating: '', labelSide: 'left' },
  { id: 'txConB', name: 'TX CON B', ratio: '500 kVA', rating: '', labelSide: 'right' },
  { id: 'txEm', name: 'TX EM', ratio: '100 kVA', rating: '', labelSide: 'right' }
];

const BREAKER_LABELS: Record<string, { label: string; offset: [number, number]; anchor: 'start' | 'end' | 'middle' }> = {
  tie: { label: '6.6kV BUS TIE', offset: [0, -16], anchor: 'middle' },
  lvTie: { label: '440V BUS TIE', offset: [0, -16], anchor: 'middle' },
  consumerTie: { label: '220V BUS TIE', offset: [0, -16], anchor: 'middle' },
  txAFeed: { label: 'TX A VCB', offset: [16, 4], anchor: 'start' },
  txAOut: { label: 'TX A ACB', offset: [16, 4], anchor: 'start' },
  txBFeed: { label: 'TX B VCB', offset: [16, 4], anchor: 'start' },
  txBOut: { label: 'TX B ACB', offset: [16, 4], anchor: 'start' },
  ...Object.fromEntries(REEFER_KEYS.map(k => [`reefer${k}Feed`, { label: `REEFER ${k}`, offset: [16, 4] as [number, number], anchor: 'start' as const }])),
  propFeed: { label: 'SHAFT GEN 1', offset: [16, 4], anchor: 'start' },
  prop2Feed: { label: 'SHAFT GEN 2', offset: [16, 4], anchor: 'start' },
  bowFeed: { label: 'THRUSTER 1', offset: [16, 4], anchor: 'start' },
  bow2Feed: { label: 'THRUSTER 2', offset: [16, 4], anchor: 'start' },
  mcc1Feed: { label: 'MCC 1 FEEDER', offset: [16, 4], anchor: 'start' },
  mcc2Feed: { label: 'MCC 2 FEEDER', offset: [16, 4], anchor: 'start' },
  galley440Feed: { label: 'GALLEY ACB', offset: [16, 4], anchor: 'start' },
  conAAcb: { label: 'CON A ACB', offset: [-14, 4], anchor: 'end' },
  conBAcb: { label: 'CON B ACB', offset: [16, 4], anchor: 'start' },
  esbTieFeed: { label: 'ESB TIE', offset: [16, 32], anchor: 'start' },
  egBreaker: { label: 'EDG CB', offset: [16, 4], anchor: 'start' },
  navEmFeed: { label: 'NAV ABT (ESB FEED)', offset: [16, 4], anchor: 'start' }
};

function renderSchematic(){
  const host=document.querySelector('#schematicHost')!;
  if (view !== 'schematic') { host.innerHTML = ''; return; } // drawn when its tab is open
  if (!openGroup && !wholeDiagram) {
    host.innerHTML = `<div class="diagram-wrap"><svg viewBox="${schematicState.panX} ${schematicState.panY} ${SVG_BASE_WIDTH / schematicState.zoom} ${SVG_BASE_HEIGHT / schematicState.zoom}" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="The power system in nine groups">
      <text class="diagram-main-title" x="1020" y="60" text-anchor="middle">The power system in nine groups</text>
      <text class="diagram-subtitle" x="1020" y="86" text-anchor="middle">Click a group to open its diagram</text>
      ${overviewSvg(state, live, mode, simEngine.shaftGens.port.kw + simEngine.shaftGens.stbd.kw >= 0)}</svg></div>`;
    host.querySelectorAll<SVGGElement>('[data-open-group]').forEach((g) => {
      g.addEventListener('click', () => setOpenGroup(g.dataset.openGroup as GroupId));
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpenGroup(g.dataset.openGroup as GroupId); } });
    });
    return;
  }

  // 1. Compartment / Fire Bulkhead Enclosures (Rev A Architecture)
  const compartmentsSvg = `
    <g class="compartment-boundaries">
      <rect x="25" y="145" width="1990" height="600" class="boundary-box a60" rx="8" />
      <text x="40" y="738" class="boundary-label a60">[A-60 FIRE BULKHEAD] ENGINE ROOM &amp; MAIN SWITCHBOARD FLAT</text>

      <path d="M 1020 145 L 1020 108" class="arc-duct-line" />
      <rect x="985" y="88" width="70" height="20" class="arc-cowl-box" rx="3" />
      <text x="1020" y="102" class="arc-cowl-label" text-anchor="middle">[ARC DUCT] → OPEN AIR</text>

      ${['bow', 'bow2'].map(id => `<rect x="${byId[id].sx - 74}" y="232" width="148" height="80" class="boundary-box watertight" rx="6" />
      <text x="${byId[id].sx}" y="246" class="boundary-label watertight" text-anchor="middle">[BOW ROOM]</text>`).join('')}
      ${[[556, 239, 677], [1245, 270, 1367]].map(([x, w, labelX]) => `<rect x="${x}" y="232" width="${w + 20}" height="186" class="boundary-box watertight" rx="6" />
      <text x="${labelX}" y="304" class="boundary-label watertight" text-anchor="middle">[HOLDS]</text>`).join('')}
      <rect x="812" y="505" width="406" height="238" class="boundary-box watertight" rx="6" />
      <text x="1020" y="520" class="boundary-label watertight" text-anchor="middle">[ACCOMMODATION]</text>

      <rect x="25" y="765" width="960" height="330" class="boundary-box solas-eg" rx="8" />
      <text x="560" y="784" class="boundary-label solas-eg" text-anchor="middle">EMERGENCY GENERATOR ROOM (ABOVE MAIN DECK · SOLAS II-1)</text>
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
        <text class="gen-sub" x="${e.sx}" y="${e.sy - 46}">${subText}</text>
        <text class="gen-title" x="${e.sx}" y="${e.sy - 30}">${svgEsc(e.short)}</text>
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
      <text class="shore-title" x="${shoreEq.sx}" y="${shoreEq.sy - 28}">SHORE POWER</text>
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

  // 6. Equipment Nodes: Motor (M) circles for pumps, Boxes for Boards, Shunt Trip Station for Galley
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
    const isPump = e.kind === 'pump';

    // Pumps: Circular motor symbol (M) with ~ wave per standard single-line CAD
    if (isPump) {
      const r = 16;
      const vType = e.id === 'eFire' ? 'emergency' : 'lv';
      return `
        <g class="diagram-node motor-symbol ${vType} ${isLive ? 'live' : 'dead'} ${isSel ? 'selected' : ''}" data-select="${e.id}" tabindex="0" role="button" aria-label="Inspect ${svgEsc(e.name)}">
          <circle cx="${e.sx}" cy="${e.sy}" r="${r}" />
          <text class="motor-symbol-m" x="${e.sx}" y="${e.sy + 2}" text-anchor="middle">M</text>
          <text class="motor-symbol-tilde" x="${e.sx}" y="${e.sy + 8}" text-anchor="middle">~</text>
          <text class="node-single-label" x="${e.sx}" y="${e.sy + 31}" text-anchor="middle">${svgEsc(e.short)}</text>
          <title>${svgEsc(e.name)} · ${isLive ? 'POWERED' : 'NOT POWERED'}</title>
        </g>
      `;
    }

    // 440 V Galley Primary Board: Include adjacent Emergency Remote Shunt Trip Pushbutton
    if (e.id === 'galley440') {
      shuntStationSvg = `
        <g class="sld-shunt-station ${simEngine.galleyShuntTripped ? 'tripped' : 'armed'}" id="sldShuntTripBtn" data-select="galley440Feed" tabindex="0" role="button" aria-label="Emergency Shunt Trip Pushbutton (SOLAS II-2 Reg 5)">
          <rect x="181" y="508" width="46" height="44" rx="5" class="shunt-station-housing" />
          <circle cx="204" cy="526" r="12" class="shunt-mushroom-btn" />
          <circle cx="204" cy="526" r="7" class="shunt-mushroom-center" />
          <text x="204" y="546" text-anchor="middle" class="shunt-station-label">${simEngine.galleyShuntTripped ? 'RESET' : 'TRIP'}</text>
          <title>440 V Galley Emergency Remote Shunt Trip (SOLAS II-2 Reg 5 / BV NR467) · Click to ${simEngine.galleyShuntTripped ? 'Reset' : 'Trip'}</title>
        </g>
      `;
    }

    const big = e.kind === 'drive' || e.kind === 'thruster';
    const w = big ? 132 : e.kind === 'motor' ? 118 : e.kind === 'reefer' ? 104 : e.kind === 'engine' ? 100 : e.kind === 'propeller' ? 84 : 88;
    const h = symbolHalfHeight(e) * 2;
    const rx = 4;
    const x = e.sx - w / 2;
    const y = e.sy - h / 2;

    const TWO_LINES: Record<string, [string, string]> = {
      drive: ['SHAFT GEN 1', '3 MW CONVERTER'],
      drive2: ['SHAFT GEN 2', '3 MW CONVERTER'],
      bow: ['BOW THRUSTER 1', '2.5 MW'],
      bow2: ['BOW THRUSTER 2', '2.5 MW']
    };
    let content = '';
    if (TWO_LINES[e.id]) {
      content = `
        <text class="drive-title" x="${e.sx}" y="${e.sy - 2}" text-anchor="middle">${TWO_LINES[e.id][0]}</text>
        <text class="drive-sub" x="${e.sx}" y="${e.sy + 14}" text-anchor="middle">${TWO_LINES[e.id][1]}</text>
      `;
    } else if (e.kind === 'motor') {
      content = `<text class="node-single-label" x="${e.sx}" y="${e.sy + 4}" text-anchor="middle">${e.short} · ${state.shaft[shaftLineOf(e.id)!.key].mode}</text>`;
    } else if (e.kind === 'propeller') {
      content = `<text class="node-single-label" x="${e.sx}" y="${e.sy + 4}" text-anchor="middle">${e.id==='prop'?'PORT':'STBD'} PROP</text>`;
    } else if (e.kind === 'reefer-container') {
      content = `
        <text class="node-line1" x="${e.sx}" y="${e.sy - 3}" text-anchor="middle">${svgEsc(e.short)}</text>
        <text class="node-line2" x="${e.sx}" y="${e.sy + 10}" text-anchor="middle">${Math.round(simEngine.reeferPlugs / REEFER_KEYS.length)} plugged in</text>
      `;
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
          <text class="node-line1" x="${e.sx}" y="${e.sy - 3}" text-anchor="middle">${svgEsc(line1)}</text>
          <text class="node-line2" x="${e.sx}" y="${e.sy + 10}" text-anchor="middle">${svgEsc(line2)}</text>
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
    const d = 'M ' + (flowsBackwards(c, state) ? [...route.points].reverse() : route.points).map(p => `${p[0]} ${p[1]}`).join(' L ');
    const vType = voltageTier(c);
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
      <text class="diagram-main-title" x="1020" y="44" text-anchor="middle">The whole power system</text>
      <text class="diagram-subtitle" x="1020" y="66" text-anchor="middle">Click a machine or a breaker for details</text>
    </g>
  `;

  const vbW = SVG_BASE_WIDTH / schematicState.zoom;
  const vbH = SVG_BASE_HEIGHT / schematicState.zoom;
  host.innerHTML = `
    <div class="diagram-wrap">
      <svg viewBox="${schematicState.panX} ${schematicState.panY} ${vbW} ${vbH}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Dual-Bus Redundant Marine Power System Single Line Diagram">
        <rect width="${SVG_BASE_WIDTH}" height="${SVG_BASE_HEIGHT}" fill="#071220" />
        ${wholeDiagram ? headerSvg : ''}
        <g class="${wholeDiagram ? '' : 'quiet'}">${compartmentsSvg}</g>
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

  const members = openGroup && !wholeDiagram ? new Set(groupById[openGroup].members) : null;
  host.querySelectorAll<SVGGElement>('[data-select]').forEach(g => {
    const id = g.dataset.select!, c = edgeById[id];
    g.classList.toggle('quiet', !!members && !(c ? members.has(c.from) || members.has(c.to) : members.has(id)));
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
function relatedControls(id:string){const related=connections.filter(c=>c.from===id||c.to===id).filter(c=>c.breaker);if(!related.length)return '';return `<div class="inspector-related"><h4>Breakers</h4>${related.map(c=>`<div class="related-row"><button data-select="${c.id}" type="button">${c.name}</button>${switchHtml(c.id,c.name)}</div>`).join('')}</div>`;}
interface AssemblyPageInfo {
  url: string;
  title: string;
  subtitle: string;
}

/** The equipment viewer: pull a machine apart, or focus on one part. Opens on `model`, or on the first machine. */
const equipmentPage = (model = ''): AssemblyPageInfo => ({ url: resolveEquipmentViewerUrl(model), title: 'Equipment', subtitle: 'Pull a machine apart, or click a part to focus on it' });

/** `of` is the machine or device that is opened: its piping diagram stands beside it. */
function openAssemblyModal(info: AssemblyPageInfo, of = '') {
  const side = document.querySelector('#assemblySide')!, pipes = diagramsOf(of);
  side.classList.toggle('hidden', !pipes.length); side.innerHTML = pipes.map((d) => `<h3>${d.name}</h3>${diagramHtml(d, of)}`).join(''); updateDiagrams(side, live);
  const modal = document.querySelector<HTMLElement>('#assemblyModal')!;
  const title = document.querySelector<HTMLElement>('#assemblyModalTitle')!;
  const subtitle = document.querySelector<HTMLElement>('#assemblyModalSubtitle')!;
  const link = document.querySelector<HTMLAnchorElement>('#assemblyNewTab')!;
  const frame = document.querySelector<HTMLIFrameElement>('#assemblyFrame')!;

  title.textContent = info.title;
  subtitle.textContent = info.subtitle;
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
  } else if (ev.data?.type === 'show-on-ship') findOnShip(String(ev.data.id));
});

const propulsionReadings=(l:ShaftLine)=>{
  const m=simEngine.mainEngines[l.key];
  return [['Shaft speed / ship speed',`${m.rpm.toFixed(0)} rpm · ${shipSpeedText()}`],
    [`${l.label} main engine output`,`${(m.powerKw/1000).toFixed(1)} of ${MAIN_ENGINE.mcrKw/1000} MW (${m.loadPercent}%)`],
    ['Propeller takes',`${(m.propellerKw/1000).toFixed(1)} MW`],
    [`Shaft generator (${state.shaft[l.key].mode})`,shaftGenText(l)]].map(([k,v])=>`<div><span>${k}</span><strong>${v}</strong></div>`).join('');
};
function modelTypeForSelection():ModelType|undefined {return byId[selected]?.model||edgeById[selected]?.model;}

const m3=(v:number)=>`${v<10?v.toFixed(1):Math.round(v).toLocaleString('en-US')} m³`;
function setTanksShown(on:boolean){
  if(on)endWalk();
  if(on&&showInstruments)setInstrumentsShown(false);if(on&&showHv)setHvShown(false);if(on&&showBridge)setBridgeShown(false);if(on&&showRooms)setRoomsShown('');if(on&&showHold)setHold(0);
  if(on&&!showTanks){const had=showCables;if(had)setCables(false);cablesBefore=had;}
  const back=!on&&showTanks&&cablesBefore;showTanks=on;vessel.setTanks(on);if(back){cablesBefore=false;setCables(true);}
  pressed('#toggleTanks',on);layoutStage();
  if(on&&solidHull)setSolid(false); // the tanks are behind the plating
  renderTankCard();
}
function setSolid(on:boolean){
  solidHull=on;vessel.setHullSolid(on);pressed('#toggleSolid',on);
  if(!on&&showHold)setHold(0);
  if(on&&showTanks)setTanksShown(false);if(on&&showInstruments)setInstrumentsShown(false);if(on&&showHv)setHvShown(false);
}
function selectTank(id:string){if(!showTanks)setTanksShown(true);select(id);}
function relatedTanks(id:string){
  const list=TANKS.filter(t=>t.serves.includes(id));
  return list.length?`<div class="detail-copy"><h3>Tanks</h3></div><div class="tank-links">${list.map(t=>`<button type="button" data-tank="${t.id}"><i style="background:${CONTENTS[t.contents].color}"></i>${t.name}</button>`).join('')}</div>`:'';
}
/** What is happening to a tank right now, in words. */
function tankTrend(id:string){
  const net=tanks.net[id]??0,order=tanks.orders[id];
  if(order&&!live.has('ballast'))return 'Waiting: the ballast pump has no power';
  if(Math.abs(net)<0.05)return 'Steady';
  const hours=(net>0?tanks.capacity[id]-tanks.volume[id]:tanks.volume[id])/Math.abs(net),time=hours<2?`${Math.max(1,Math.round(hours*60))} min`:hours<72?`${Math.round(hours)} h`:`${Math.round(hours/24)} days`;
  return `${net>0?'Filling':'Emptying'} at ${m3(Math.abs(net))}/h, ${net>0?'full':'empty'} in ${time}`;
}
function renderTankInspector(pane:Element){
  const t=tankById[selected],c=CONTENTS[t.contents],order=tanks.orders[t.id];
  const marks=[t.low,t.high].filter((x):x is number=>x!==undefined).map(x=>`<b style="left:${x}%"></b>`).join('');
  pane.innerHTML=`<div class="inspector-header"><h2>${t.name}</h2><div class="zone">${c.label}</div><span class="status-pill" id="tankPill"></span></div>
    <div class="inspector-scroll">
      <div class="tank-gauge"><strong id="tankPercent"></strong><div class="tank-bar"><i id="tankFill" style="background:${c.color}"></i>${marks}</div><span id="tankTrend"></span></div>
      <div class="facts"><div><span>In the tank</span><strong id="tankVolume"></strong></div><div><span>Weight</span><strong id="tankWeight"></strong></div><div><span>Holds</span><strong>${m3(tanks.capacity[t.id])}</strong></div></div>
      ${t.contents==='ballast'?`<div class="inspector-actions tank-actions"><button class="button ${order==='fill'?'button-primary':'button-secondary'}" type="button" data-ballast="fill" aria-pressed="${order==='fill'}">Fill</button><button class="button ${order==='empty'?'button-primary':'button-secondary'}" type="button" data-ballast="empty" aria-pressed="${order==='empty'}">Empty</button><button class="button button-secondary" type="button" data-ballast="stop" ${order?'':'disabled'}>Stop</button></div>
      <p class="micro-copy">${t.id.startsWith('heel')?'The water comes from the tank on the other side of the ship. The pump takes its power from the ballast pump breaker on 440 V Bus B.':'Sea water, moved by the ballast pump on 440 V Bus B.'}</p>
      ${live.has('ballast')?'':`<div class="inspector-actions"><button class="button button-secondary" type="button" data-breaker="ballastFeed">Close ballast pump breaker</button></div>`}`:''}
      <div class="detail-copy"><h3>Purpose</h3><p>${t.about}</p><h3>Connected machines</h3></div>
      <div class="tank-links">${t.serves.map(id=>`<button type="button" data-select="${id}">${byId[id].name}</button>`).join('')}</div>${relatedInstruments(t.id)}${relatedPipes(t.id)}
    </div>`;
  pane.querySelectorAll<HTMLButtonElement>('[data-select]').forEach(b=>b.onclick=()=>select(b.dataset.select!));
  pane.querySelectorAll<HTMLButtonElement>('[data-breaker]').forEach(b=>b.onclick=()=>toggleBreaker(b.dataset.breaker!));
  pane.querySelectorAll<HTMLButtonElement>('[data-ballast]').forEach(b=>b.onclick=()=>{setMessage(tanks.setBallast(t.id,b.dataset.ballast==='stop'?null:b.dataset.ballast as BallastOrder,live));renderInspector();});
  updateTanks();
}

function setInstrumentsShown(on:boolean){
  if(on)endWalk();
  if(on&&showTanks)setTanksShown(false);if(on&&showHv)setHvShown(false);if(on&&showBridge)setBridgeShown(false);if(on&&showRooms)setRoomsShown('');if(on&&showHold)setHold(0);
  showInstruments=on;if(on&&solidHull)setSolid(false);
  pressed('#toggleInstruments',on);if(!on&&deviceById[selected])select('');
  layoutStage();renderInstrumentCard();
  const timer=on?setTimeout(()=>show('#loadingNote',true),150):0;
  return vessel.setInstruments(on,instruments,control).then(()=>{clearTimeout(timer);show('#loadingNote',false);updateInstruments();});
}
/** What there is to see for each topic of course 1. The machines at 6.6 kV belong to the power mode. */
function setHvShown(on:boolean){
  if(on)endWalk();
  if(on&&mode!=='power')setMode('power');
  if(on&&showTanks)setTanksShown(false);if(on&&showInstruments)setInstrumentsShown(false);if(on&&showBridge)setBridgeShown(false);if(on&&showRooms)setRoomsShown('');if(on&&showHold)setHold(0);
  showHv=on;if(on&&solidHull)setSolid(false);
  pressed('#toggleHv',on);if(!on&&exhibitById[selected])select('');
  layoutStage();renderHvCard();
  const timer=on?setTimeout(()=>show('#loadingNote',true),150):0;
  return vessel.setHv(on).then(()=>{clearTimeout(timer);show('#loadingNote',false);updateHv();});
}
function openExhibit(id:string){
  const e=exhibitById[id]!,go=()=>vessel.flyTo(e.look?e.look.length?e.look:undefined:[id]),ready=showHv?null:setHvShown(true);
  select(id);document.querySelector(`#hvCard [data-exhibit="${id}"]`)?.scrollIntoView({block:'nearest'});if(ready)ready.then(go);else go();
}
document.addEventListener('click',e=>{const id=(e.target as Element).closest<HTMLElement>('[data-exhibit]')?.dataset.exhibit;if(id)openExhibit(id);});
function renderHvCard(){
  const card=document.querySelector('#hvCard')!;if(!showHv){card.innerHTML='';return;}
  card.innerHTML=`<div class="tank-card-head"><h3>High voltage and safety</h3><p>One thing to look at for each topic of course 1. Most stand beside the main switchboards, a little larger than life.</p></div>
    <div class="tank-list">${HV_PARTS.map((title,part)=>`<h4>${title}</h4>${EXHIBITS.filter(x=>x.part===part).map(x=>`<button type="button" data-exhibit="${x.id}"><span>${x.short}</span></button>`).join('')}`).join('')}</div>`;
}
/** The navigation bridge with its roof off. The ship keeps its solid look, except for the devices at the bottom of the hull. */
function setBridgeShown(on:boolean){
  if(on)endWalk();
  if(on&&mode!=='bridge'&&!player.scene)setMode('bridge');
  if(on&&showTanks)setTanksShown(false);if(on&&showInstruments)setInstrumentsShown(false);if(on&&showHv)setHvShown(false);if(on&&showRooms)setRoomsShown('');if(on&&showHold)setHold(0);
  showBridge=on;if(!on&&bridgeById[selected])select('');
  pressed('#toggleBridge',on);if(on)bridgeHull();else if(solidHull===!!mode)setSolid(!mode);
  layoutStage();renderBridgeCard();
  const timer=on?setTimeout(()=>show('#loadingNote',true),150):0;
  return vessel.setBridge(on).then(()=>{clearTimeout(timer);show('#loadingNote',false);updateBridge();});
}
function bridgeHull(){const place=bridgeById[selected]?.place,solid=place!=='keel'&&place!=='inside'&&!radio.inside;if(solid!==solidHull)setSolid(solid);}
function openBridge(id:string){
  const go=()=>vessel.flyTo([id]),ready=showBridge?null:setBridgeShown(true);
  showArea(areaOf(bridgeById[id]!));select(id);document.querySelector(`#bridgeCard [data-bridge="${id}"]`)?.scrollIntoView({block:'nearest'});if(ready)ready.then(go);else go();
}
document.addEventListener('click',e=>{const id=(e.target as Element).closest<HTMLElement>('[data-bridge]')?.dataset.bridge;if(id)openBridge(id);});
/** Navigation, radio, or speaking on board: the card lists one of them at a time. */
let bridgeArea=0;
function showArea(area:number){if(area===bridgeArea)return;bridgeArea=area;renderBridgeCard();updateBridge();}
document.addEventListener('click',e=>{const tab=(e.target as Element).closest<HTMLElement>('[data-area]');if(!tab)return;const area=Number(tab.dataset.area);if(area===bridgeArea)return;if(bridgeById[selected])select('');showArea(area);document.querySelector<HTMLElement>(`[data-area="${area}"]`)?.focus();vessel.flyTo(AREA_VIEW[area]);});
const AREA_VIEW=[['b-console','b-gyro','b-table','b-telegraph','b-watch'],['b-radio','b-sart','b-survival'],['b-alarm','b-uhf']];
function renderBridgeCard(){
  const card=document.querySelector('#bridgeCard')!;if(!showBridge){card.innerHTML='';return;}
  card.innerHTML=`<div class="tank-card-head"><h3>Navigation bridge</h3><div class="area-tabs" role="group" aria-label="Part of the bridge">${BRIDGE_AREAS.map((a,i)=>`<button type="button" data-area="${i}" aria-pressed="${i===bridgeArea}">${a.name}</button>`).join('')}</div><p>${BRIDGE_AREAS[bridgeArea].about}</p></div>
    <div class="tank-list">${BRIDGE_AREAS[bridgeArea].parts.map(part=>`<h4>${BRIDGE_PARTS[part]}</h4>${BRIDGE.filter(x=>x.part===part).map(x=>`<button type="button" data-bridge="${x.id}"><span>${x.short}</span><b class="dark"></b></button>`).join('')}`).join('')}</div>`;
}
/** The outline of the port, for the radar and the chart; fetched the first time it is needed. */
let portLand:BridgeData['land']=null,portAsked=false;
function bridgeData():BridgeData{
  if(berth==='port'&&!portAsked){portAsked=true;fetch(resolvePublicAsset('port/port-map.json')).then(r=>r.json()).then(m=>{portLand=m.land;}).catch(()=>{portAsked=false;});}
  return {contacts:berth==='port'?[]:withOther(vessel.contacts),land:berth==='port'?portLand:null,rpm:[simEngine.mainEngines.port.rpm,simEngine.mainEngines.stbd.rpm],works:bridgePower(state,live).works};
}
function relatedBridge(id:string){const list=bridgeOf(id);return list.length?`<div class="detail-copy"><h3>On the bridge and on board</h3></div><div class="tank-links">${list.map(x=>`<button type="button" data-bridge="${x.id}">${x.short}</button>`).join('')}</div>`:'';}
const POWER_TEXT={battery:'Stays on in a blackout',emergency:'Returns with the emergency generator',main:'Only with the main supply',none:'Needs no power'};
function renderBridgeInspector(pane:Element){
  const x=bridgeById[selected]!;
  pane.innerHTML=`<div class="inspector-header"><h2>${x.name}</h2><div class="zone">${x.where}</div><span class="status-pill" id="bridgePill"></span></div>
    <div class="inspector-scroll">
      <figure class="device-figure">${x.screen?'':bridgeDrawing(x.id,x.seen)}<figcaption>${x.seen}</figcaption></figure>
      ${x.model?'<div class="inspector-actions"><button class="button button-primary" type="button" id="openBridgeModel">See its parts</button></div>':''}
      ${x.id==='b-doors'?`<div class="inspector-actions"><button class="button button-primary" type="button" id="closeDoors">Close all doors</button></div>${option('doorsStay',sliding.stay,'Doors stay open','Until somebody closes them. Otherwise each door closes behind people.')}`:''}
      <div class="detail-copy"><h3>Purpose</h3><p>${x.purpose}</p><h3>How it works</h3><p>${x.how}</p><h3>The rule behind it</h3></div>
      <section class="rule-card">${ruleHtml(x.rule)}</section>
      ${x.scenes?`<div class="detail-copy"><h3>Watch it happen</h3></div><div class="tank-links">${x.scenes.map(id=>`<button type="button" data-play="${id}">${icon('play')}${sceneById[id].name}</button>`).join('')}</div>`:''}
      ${x.machines?.length?`<div class="detail-copy"><h3>Connected to</h3></div><div class="tank-links">${x.machines.map(id=>`<button type="button" data-go="${id}">${nameOf(id)}</button>`).join('')}</div>`:''}
      <div class="facts"><div><span>In a blackout</span><strong>${POWER_TEXT[x.power]}</strong></div></div>
    </div>`;
  if(x.screen)pane.querySelector('.device-figure')!.prepend(screenOf(x.screen));
  pane.querySelector<HTMLButtonElement>('#closeDoors')?.addEventListener('click',()=>{const open=WATERTIGHT.some(d=>d.want);closeWatertight();setMessage(open?'The watertight doors are closing':'All watertight doors are closed already');});
  pane.querySelector<HTMLInputElement>('#doorsStay')?.addEventListener('change',e=>{sliding.stay=(e.target as HTMLInputElement).checked;});
  pane.querySelector<HTMLButtonElement>('#openBridgeModel')?.addEventListener('click',()=>openAssemblyModal(equipmentPage(x.model)));
  pane.querySelectorAll<HTMLElement>('[data-play]').forEach(b=>b.onclick=()=>startScene(b.dataset.play!));
  updateBridge();
}
let bridgeTick=0;
function updateBridge(){
  const power=bridgePower(state,live);vessel.radarsOn=power.ac;noteDepth();if(!showBridge&&!vessel.walking)return;
  if(player.scene)bridgeHull();vessel.bridgeArea=bridgeArea;
  const data=bridgeData();vessel.updateBridge(data,simEngine.propulsionThrottle);
  document.querySelectorAll<HTMLElement>('#bridgeCard [data-bridge]').forEach(row=>{const off=data.works(row.dataset.bridge!)?'':'Off',b=row.lastElementChild!;if(b.textContent!==off)b.textContent=off;if(row.dataset.bridge===selected)row.setAttribute('aria-current','true');else row.removeAttribute('aria-current');});
  const x=bridgeById[selected];if(!x)return;const works=data.works(x.id),pill=document.querySelector('#bridgePill');
  if(pill){const text=x.power==='none'?'Needs no power':works?(power.ac?'Working':'Working on battery'):'No power';if(pill.textContent!==text)pill.textContent=text;pill.classList.toggle('alarm',!works);pill.classList.toggle('normal',works);}
  if(x.screen&&bridgeTick++%(x.screen==='radar'?1:4)===0)drawScreen(x.screen,data);
  const art=document.querySelector<SVGElement>('#inspector .bridge-drawing');if(art)updateBridgeDrawing(art,x.id,data.works,simEngine.propulsionThrottle);
}
/** Rooms seen from above, one level at a time, or the safety equipment where it hangs. Below deck the hull is see-through.
    Answers false when something newer was chosen while it loaded, so that the camera follows the last click only. */
let roomsAsked=0;
function setRoomsShown(what:''|'rooms'|'safety',level:OpenLevel|null=null){
  if(what)endWalk();
  const asked=++roomsAsked;
  const on=!!what;if(on&&mode!=='bridge'&&!player.scene)setMode('bridge');
  if(on&&showTanks)setTanksShown(false);if(on&&showInstruments)setInstrumentsShown(false);if(on&&showHv)setHvShown(false);if(on&&showBridge)setBridgeShown(false);if(on&&showHold)setHold(0);if(on&&showCables&&!player.scene)setCables(false);
  showRooms=what;roomLevel=on?level:null;if(roomById[selected]&&(what!=='rooms'||roomById[selected]!.level!==level&&level!=='all')||safetyById[selected]&&what!=='safety')select('');
  pressed('#toggleRooms',what==='rooms');pressed('#toggleSafety',what==='safety');
  const solid=on?level!=='below':!mode;if(solid!==solidHull&&!(player.scene&&!on))setSolid(solid);
  layoutStage();renderRoomsCard();
  const timer=on?setTimeout(()=>show('#loadingNote',true),150):0;
  return vessel.setRooms(on,roomLevel,what||'rooms',!!player.scene).then(()=>{clearTimeout(timer);const current=asked===roomsAsked;if(current){show('#loadingNote',false);markRoom();}return current;});
}
/** Walk through the ship. Everything that lies over the picture is put away, and comes back when the walk ends. */
let walkBefore:{solid:boolean;shell:boolean;cables:boolean;left:boolean}|null=null;
async function startWalk(){
  if(walkBefore)return;if(player.scene)endScene();setMenu(null);
  if(showTanks)setTanksShown(false);if(showInstruments)setInstrumentsShown(false);if(showHv)setHvShown(false);if(showBridge)setBridgeShown(false);if(showRooms)setRoomsShown('');if(showHold)setHold(0);
  const before=walkBefore={solid:solidHull,shell:showShell,cables:showCables,left:leftPanelOpen};select('');
  if(showCables)setCables(false);setShell(true);setSolid(true);setLeftPanel(false);setRightPanel(false);document.querySelector('#workspace')!.classList.add('walking');updateBridge();
  const timer=setTimeout(()=>show('#loadingNote',true),150);
  try{if(await vessel.setWalking(true)&&walkBefore===before)walkUi.start();}catch(e){console.error(e);endWalk();setMessage('The rooms did not load. Try again');}finally{clearTimeout(timer);show('#loadingNote',false);}
}
/** Where a thing on the walk is connected: the walk waits, and its cables or pipes light up on the see-through ship. */
let traced:Traced|null=null,traceAsked=0;
async function openTrace(ask:Ask,place:string,wanted?:'power'|'pipes'){
  const sides=vessel.sidesOf(ask);if(!walkBefore||!sides.length)return;const asked=++traceAsked,side=wanted&&sides.includes(wanted)?wanted:sides[0];
  walkUi.pause();if(rightPanelOpen)setRightPanel(false);
  const found=await vessel.startTrace(ask,side);if(asked!==traceAsked||!walkBefore)return;
  if(!traced){setSolid(false);document.querySelector('#workspace')!.classList.add('tracing');}
  traced={ask,place,side,sides,...found};traceShown='';renderTrace();
}
let traceShown='';
function renderTrace(){if(!traced)return;const html=traceCard(traced,state,live);if(html!==traceShown)walkUi.trace.innerHTML=traceShown=html;}
/** Put the see-through ship away. `on`: and walk on from the same spot. */
async function closeTrace(on=true){
  traceAsked++;const was=traced;traced=null;if(was){if(on)select('');vessel.endTrace(on);setSolid(true);setRightPanel(false);document.querySelector('#workspace')!.classList.remove('tracing');}
  if(on&&walkBefore&&await vessel.setWalking(true))walkUi.resume();
}
walkUi.trace.addEventListener('click',e=>{
  const b=(e.target as HTMLElement).closest('button');if(!b||!traced)return;const d=b.dataset;
  if(d.traceSide)void openTrace(traced.ask,traced.place,d.traceSide as 'power'|'pipes');else if(d.traceNode)vessel.lookAtNode(d.traceNode==='all'?null:Number(d.traceNode));
  else if('traceBack' in d)void closeTrace();else if('traceDetails' in d)select(traced.ask.id!);
});
function endWalk(){
  const before=walkBefore;if(!before)return;if(traced)void closeTrace(false);walkBefore=null;walkUi.stop();void vessel.setWalking(false);document.querySelector('#workspace')!.classList.remove('walking');
  setShell(before.shell);setSolid(before.solid);if(before.cables)setCables(true);if(mode)setLeftPanel(before.left);layoutStage();
}
/** Look into one of the nine cargo holds from outside. */
function setHold(no:number){
  if(no){endWalk();if(showTanks)setTanksShown(false);if(showInstruments)setInstrumentsShown(false);if(showHv)setHvShown(false);if(showBridge)setBridgeShown(false);if(showRooms)setRoomsShown('');if(showCables)setCables(false);if(selected)select('');}
  const was=showHold;showHold=no;if(no&&!solidHull)setSolid(true);if(!no&&was&&solidHull&&mode)setSolid(false);
  vessel.setHold(no);pressed('#toggleHolds',!!no);layoutStage();renderHoldCard();if(no)vessel.flyTo([`hold-${no}`]);
}
function renderHoldCard(){
  const card=document.querySelector('#holdCard')!,h=HOLDS.find(x=>x.no===showHold);if(!h){card.innerHTML='';return;}
  const wide=h.bays.map(b=>[b.pairs.find(p=>p>0)!*2,b.pairs.at(-1)!*2]),low=Math.min(...wide.map(w=>w[0])),top=Math.max(...wide.map(w=>w[1])),high=Math.max(...h.bays.map(b=>b.pairs.filter(Boolean).length)),ends=h.no>7?'The propeller shafts run below its floor.':h.no<3?'The hull is narrow here, so its sides go in like stairs.':'It reaches down to the double bottom.';
  card.innerHTML=`<div class="tank-card-head"><h3>Cargo holds</h3><p>The hatch covers are off and the ship’s side is cut open. Look from the other side to open that one.</p>
      <div class="deck-buttons" role="group" aria-label="Hold">${HOLDS.map(x=>`<button type="button" data-hold="${x.no}" aria-label="Hold ${x.no}" aria-pressed="${x.no===showHold}">${x.no}</button>`).join('')}</div></div>
    <div class="hold-facts"><h4>Hold ${h.no}</h4><p>${ends}</p>
      <dl><div><dt>Room for</dt><dd>${h.capacity} containers</dd></div><div><dt>Shown loaded</dt><dd>${loadedIn(h)}</dd></div><div><dt>Highest stack</dt><dd>${high} containers</dd></div><div><dt>Side by side</dt><dd>${low===top?top:`${low} at the bottom, ${top} at the top`}</dd></div><div><dt>Length</dt><dd>${(h.x1-h.x0).toFixed(0)} m</dd></div></dl>
      <p>Yellow cell guides hold the containers in place, so that nothing has to be tied down here. Hold 1 is the one nearest to the bow.${h.no===3?' You can climb down into this hold on a walk.':''}</p></div>`;
}
document.addEventListener('click',e=>{const no=(e.target as Element).closest<HTMLElement>('[data-hold]')?.dataset.hold;if(!no)return;setHold(Number(no));document.querySelector<HTMLElement>(`#holdCard [data-hold="${no}"]`)?.focus();});
const levelView=(level:OpenLevel|null)=>vessel.flyTo(level?[`level-${level}`]:undefined);
function openRoom(id:string){
  const r=roomById[id]!,stay=showRooms==='rooms'&&(roomLevel===r.level||roomLevel==='all'),go=()=>{if(selected===id)vessel.flyTo([id]);};
  const ready=stay?null:setRoomsShown('rooms',r.level);select(id);scrollToRow(id);if(ready)ready.then(go);else go();
}
function openSafety(id:string){
  const s=safetyById[id]!,level=levelOf(s),go=()=>{if(selected===id)vessel.flyTo([id]);},ready=showRooms==='safety'&&(level===null||level===roomLevel)?null:setRoomsShown('safety',level);
  select(id);scrollToRow(id);if(ready)ready.then(go);else go();
}
const scrollToRow=(id:string)=>document.querySelector(`#roomsCard [data-room="${id}"],#roomsCard [data-safety="${id}"]`)?.scrollIntoView({block:'nearest'});
document.addEventListener('click',e=>{
  const at=(e.target as Element).closest<HTMLElement>('[data-room],[data-safety],[data-level]');if(!at)return;const {room,safety,level}=at.dataset;
  if(room)openRoom(room);else if(safety)openSafety(safety);
  else if(level==='bridge')setBridgeShown(true).then(()=>vessel.flyTo(AREA_VIEW[bridgeArea]));
  else if(level){const next=level===roomLevel?null:level as OpenLevel;setRoomsShown('rooms',next).then(current=>{if(current)levelView(next);});document.querySelector<HTMLElement>(`#roomsCard [data-level="${level}"]`)?.focus();}
});
function renderRoomsCard(){
  const card=document.querySelector('#roomsCard')!;if(!showRooms){card.innerHTML='';return;}
  if(showRooms==='safety'){
    card.innerHTML=`<div class="tank-card-head"><h3>Fire safety and lifesaving</h3><p>Choose a device. Its deck opens, and the camera goes to the nearest one.</p></div>
      <div class="tank-list">${SAFETY_PARTS.map((title,part)=>`<h4>${title}</h4>${SAFETY.filter(x=>x.part===part).map(x=>`<button type="button" data-safety="${x.id}"><span>${x.short}</span></button>`).join('')}`).join('')}</div>`;return;}
  const level=LEVELS.find(l=>l.id===roomLevel),button=(l:{id:string;button:string;name:string})=>`<button type="button" data-level="${l.id}" aria-pressed="${l.id===roomLevel}" ${l.button===l.name?'':`aria-label="${l.name}"`}>${l.button}</button>`;
  const rows=(on:string)=>ROOMS.filter(r=>r.level===on).map(r=>`<button type="button" data-room="${r.id}"><span>${r.name}</span><b class="dark">${r.cabins&&r.cabins>1?r.cabins:''}</b></button>`).join('');
  card.innerHTML=`<div class="tank-card-head"><h3>Rooms</h3><div class="deck-buttons" role="group" aria-label="Level">${LEVELS.map(button).join('')}<button type="button" data-level="all" aria-pressed="${roomLevel==='all'}">All decks, front wall off</button></div><p>${level?`<strong>${level.name}.</strong> ${level.about}`:roomLevel==='all'?'The forward wall is off. Click a room to go closer.':'Choose a deck. Everything above it lifts off, so that you can look into the rooms.'}</p></div>
    <div class="tank-list">${level?rows(roomLevel!):roomLevel==='all'?LEVELS.filter(l=>/^\d$/.test(l.id)).map(l=>`<h4>${l.name}</h4>${rows(l.id)}`).join(''):''}</div>`;
}
function markRoom(){document.querySelectorAll<HTMLElement>('#roomsCard [data-room],#roomsCard [data-safety]').forEach(b=>{if((b.dataset.room??b.dataset.safety)===selected)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');});}
const modelButtons=(models:string[])=>models.map(m=>`<button type="button" data-model="${m}">${modelName(m)}</button>`).join('');
const MODEL_NAMES:Record<string,string>={galley_range:'Galley range',galley_oven:'Oven',galley_refrigerator:'Refrigerator',galley_dishwasher:'Dishwasher',cold_store_cooler:'Cooling unit',washing_machine:'Washing machine',tumble_dryer:'Tumble dryer',air_handling_unit:'Air handling unit',passenger_lift:'Lift',network_cabinet:'Network cabinet',announcement_rack:'Announcement rack',telephone_exchange:'Telephone exchange',control_console:'Control room console'};
const modelName=(m:string)=>MODEL_NAMES[m]??SAFETY.find(s=>s.model===m)?.short??m;
document.addEventListener('click',e=>{const m=(e.target as Element).closest<HTMLElement>('[data-model]')?.dataset.model;if(m)openAssemblyModal(equipmentPage(m));});
function renderRoomInspector(pane:Element){
  const r=roomById[selected]!,size=[r.box[3]-r.box[2],r.box[1]-r.box[0]].map((v,i)=>i?v:v/(r.cabins??1)).sort((a,b)=>b-a),house=/^\d$/.test(r.level),up=Math.round(centreOf(r)[1]-15.5),gear=SAFETY.filter(s=>s.spots.some(p=>p.level===r.level&&p.at[0]>r.box[0]-.2&&p.at[0]<r.box[1]+.2&&p.at[2]>r.box[2]-.2&&p.at[2]<r.box[3]+.2));
  pane.innerHTML=`<div class="inspector-header"><h2>${r.name}</h2><div class="zone">${LEVELS.find(l=>l.id===r.level)!.name}</div></div>
    <div class="inspector-scroll">
      <div class="detail-copy"><p>${r.about}</p></div>
      ${r.models?`<div class="detail-copy"><h3>See the parts of</h3></div><div class="tank-links">${modelButtons(r.models)}</div>`:''}
      ${gear.length?`<div class="detail-copy"><h3>Safety equipment here</h3></div><div class="tank-links">${gear.map(s=>`<button type="button" data-safety="${s.id}">${s.short}</button>`).join('')}</div>`:''}
      ${r.machines?`<div class="detail-copy"><h3>Machines</h3></div><div class="tank-links">${r.machines.map(id=>`<button type="button" data-go="${id}">${nameOf(id)}</button>`).join('')}</div>`:''}
      <div class="facts">${r.cabins&&r.cabins>1?`<div><span>Cabins</span><strong>${r.cabins}</strong></div>`:''}${r.open?'':`<div><span>${r.cabins&&r.cabins>1?'Size of one':'Size'}</span><strong>${size.map(v=>v.toFixed(1)).join(' × ')} m</strong></div>`}${house?`<div><span>Height above the water</span><strong>about ${up} m</strong></div>`:''}</div>
    </div>`;
}
function renderSafetyInspector(pane:Element){
  const x=safetyById[selected]!;
  pane.innerHTML=`<div class="inspector-header"><h2>${x.name}</h2><div class="zone">${x.where}</div></div>
    <div class="inspector-scroll">
      <div class="inspector-actions"><button class="button button-primary" type="button" data-model="${x.model}">See its parts</button></div>
      <div class="detail-copy"><h3>Purpose</h3><p>${x.purpose}</p><h3>How it works</h3><p>${x.how}</p><h3>The rule behind it</h3></div>
      <section class="rule-card">${ruleHtml(x.rule)}</section>
      ${x.scenes?`<div class="detail-copy"><h3>Watch it happen</h3></div><div class="tank-links">${x.scenes.map(id=>`<button type="button" data-play="${id}">${icon('play')}${sceneById[id]?.name??''}</button>`).join('')}</div>`:''}
    </div>`;
  pane.querySelectorAll<HTMLElement>('[data-play]').forEach(b=>b.onclick=()=>startScene(b.dataset.play!));
}
const loads=():Load[]=>[...['dg1','dg2','dg3','dg4'].map((id,i)=>({name:`DG ${i+1}`,percent:simEngine.generators[id].loadPercent,on:!!state.running[id]&&!!state.closed[`gb${i+1}`]})),
  ...SHAFT_LINES.map((l,i)=>({name:`SG ${i+1}`,percent:Math.max(0,simEngine.shaftGens[l.key].kw)/SHAFT_GEN.ratedKw*100,on:simEngine.shaftGens[l.key].kw>1}))];
const ruleHtml=(r:Rule)=>`<p>${r.text}</p><small>${r.code}</small>`;
/** Every rule once, with the machines it is about. */
function rulesHtml(){
  const all=new Map<Rule,string[]>();for(const [id,list] of Object.entries(RULES))for(const r of list)all.set(r,[...(all.get(r)??[]),id]);
  return `<div class="rule-list">${[...all].map(([r,ids])=>`<section class="rule-card">${ruleHtml(r)}<div class="tank-links">${ids.map(id=>`<button type="button" data-go="${id}">${nameOf(id)}</button>`).join('')}</div></section>`).join('')}</div>`;
}
const relatedRules=(id:string)=>`<div class="detail-copy"><h3>${rulesFor(id).length>1?'The rules behind it':'The rule behind it'}</h3></div>${rulesFor(id).map(r=>`<section class="rule-card">${ruleHtml(r)}</section>`).join('')}`;
function relatedExhibits(id:string){const list=exhibitsOf(id);return list.length?`<div class="detail-copy"><h3>High voltage and safety</h3></div><div class="tank-links">${list.map(x=>`<button type="button" data-exhibit="${x.id}">${x.short}</button>`).join('')}</div>`:'';}
let openPipes:FluidId='lube';
/** The piping diagram of a machine, tank or instrument. One that is in several has a button for each. */
function relatedPipes(id:string){
  const list=diagramsOf(id);if(!list.length)return '';const d=list.find(x=>x.id===openPipes)??list[0];
  return `<div class="detail-copy"><h3>Piping diagram</h3></div>${list.length>1?`<div class="choices pipe-choices" role="group" aria-label="Piping diagram">${list.map(x=>`<button type="button" data-pipes="${x.id}" aria-pressed="${x===d}">${x.name}</button>`).join('')}</div>`:''}<div class="pipe-figure" data-of="${id}">${diagramHtml(d,id)}</div>`;
}
document.addEventListener('click',e=>{
  const b=(e.target as Element).closest<HTMLElement>('[data-pipes]');if(!b)return;openPipes=b.dataset.pipes as FluidId;
  b.parentElement!.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  const figure=b.parentElement!.nextElementSibling as HTMLElement;figure.innerHTML=diagramHtml(DIAGRAMS.find(d=>d.id===openPipes)!,figure.dataset.of);updateDiagrams(figure,live);
});
function renderExhibitInspector(pane:Element){
  const x=exhibitById[selected]!,art=x.seen?exhibitDrawing(x.id,x.seen):'';
  pane.innerHTML=`<div class="inspector-header"><h2>${x.name}</h2><div class="zone">${x.where}</div></div>
    <div class="inspector-scroll">
      ${art?`<figure class="device-figure">${art}<figcaption>${x.seen}</figcaption></figure>`:''}
      ${x.kind||x.scenes?`<div class="inspector-actions">${x.kind?'<button class="button button-primary" type="button" id="openExhibitModel">See inside</button>':''}</div>`:''}
      <div class="detail-copy"><h3>Purpose</h3><p>${x.purpose}</p><h3>${x.id==='x-rules'?'Where they come from':'How it works'}</h3><p>${x.how}</p></div>
      ${x.id==='x-rules'?rulesHtml():''}
      ${x.scenes?`<div class="detail-copy"><h3>Watch it happen</h3></div><div class="tank-links">${x.scenes.map(id=>`<button type="button" data-play="${id}">${icon('play')}${sceneById[id].name}</button>`).join('')}</div>`:''}
      ${x.machines.length?`<div class="detail-copy"><h3>On this ship</h3></div><div class="tank-links">${x.machines.map(id=>`<button type="button" data-go="${id}">${nameOf(id)}</button>`).join('')}</div>`:''}
      <div class="facts"><div><span>Topic ${x.topic[0]} of course 1</span><strong>${x.topic[1]}</strong></div></div>
    </div>`;
  pane.querySelector<HTMLButtonElement>('#openExhibitModel')?.addEventListener('click',()=>openAssemblyModal(equipmentPage(x.kind)));
  pane.querySelectorAll<HTMLElement>('[data-play]').forEach(b=>b.onclick=()=>startScene(b.dataset.play!));
  updateHv();
}
/** What moves in the details and on the panels, in step with the ship. */
function updateHv(){
  if(!showHv)return;const now=loads();vessel.updateHv(now);
  document.querySelectorAll<HTMLElement>('#hvCard [data-exhibit]').forEach(row=>{if(row.dataset.exhibit===selected)row.setAttribute('aria-current','true');else row.removeAttribute('aria-current');});
  const art=document.querySelector<SVGElement>('#inspector .hv-drawing');if(!art)return;
  if(selected==='x-load'){const bars=art.querySelector('.load-bars')!,html=loadBars(now);if(bars.getAttribute('data-now')!==html){bars.setAttribute('data-now',html);bars.innerHTML=html;}}
  else if(selected==='x-isolate')art.querySelectorAll('.stage').forEach((s,i)=>{s.classList.toggle('done',i+1<hvShow.stage);s.classList.toggle('now',i+1===hvShow.stage);});
  else if(selected==='x-sync'){const s=syncAt(performance.now()/1000);art.querySelector('.sync-needle')!.setAttribute('transform',`rotate(${(s.angle*180/Math.PI).toFixed(1)} 86 75)`);art.style.setProperty('--lamp',Math.abs(Math.sin(s.angle/2)).toFixed(2));art.classList.toggle('joined',s.closed);art.querySelector('.sync-text')!.textContent=s.closed?'Breaker closed':'Breaker open';}
}
/** Buttons to the instruments on a machine or tank. */
function relatedInstruments(id:string){
  const list=[...INSTRUMENTS.filter(i=>i.serves.includes(id)),...STARTERS.filter(s=>s.motor===id||edgeById[s.feeder].from===id)];
  return list.length?`<div class="detail-copy"><h3>Instruments and control</h3></div><div class="tank-links">${list.map(i=>`<button type="button" data-device="${i.id}">${i.name}</button>`).join('')}</div>`:'';
}
function renderInstrumentCard(){
  const card=document.querySelector('#instrumentCard')!;if(!showInstruments){card.innerHTML='';return;}
  card.innerHTML=`<div class="tank-card-head"><h3>Instruments and control</h3><p>Click one to see how it works and to follow its signal. They are drawn larger than life.</p><button class="button" type="button" data-device="ECR-1">Go to the control room</button></div>
    <div class="tank-list">${TOPICS.map(([topic,title])=>`<h4>${title}</h4>${DEVICES.filter(d=>d.topic===topic).map(d=>`<button type="button" data-device="${d.id}"><span>${d.short}</span>${instrumentById[d.id]||isOrder(d.id)?`<b data-reading="${d.id}"></b>`:''}</button>`).join('')}`).join('')}</div>`;
}
/** What a label on the ship and a row in the list say. */
function deviceValue(id:string){
  if(instrumentById[id])return instruments.shown(id);
  return starterById[id]?control.text(id):id==='TCV-231'?`${Math.round(control.valve*100)} % open`:id==='HL-1'?control.alarm?'On':'Off':'';
}
const mAText=(id:string)=>instruments.powered?`${instruments.mA(id).toFixed(1)} mA`:'No current';
/** What each step of the path holds right now. */
function stepValue(id:string){
  if(!followed)return '';
  if(id==='source')return instruments.text(followed);
  const starter=starterById[followed];
  if(starter)return id==='PLC-1'?`Order: ${control.phase(followed)==='off'?'stop':'run'}`:id===followed?`${Math.round(control.amps(id))} A`:machineStatus(id,state,live).text;
  if(followed==='HL-1')return control.alarm?'On':'Off';
  if(followed==='TCV-231')return id==='PLC-1'?`Order: ${Math.round(control.order*100)} %`:id===followed?deviceValue(id):id==='SC-1'?instruments.shown('TT-201'):mAText('TT-201');
  if(followed==='BR-1'){const n=simEngine.alarms.filter(a=>a.severity!=='INFO').length;return n?`${n} ${n===1?'alarm':'alarms'}`:'No alarm';}
  if(['SC-1','PLC-1','NET-1','ECR-1'].includes(id))return instruments.shown(followed);
  return instrumentById[id]&&!instrumentById[id]!.box?instruments.text(id):mAText(followed);
}
function signalPathHtml(){
  if(!followed)return '';
  const i=instrumentById[followed],steps:[string,string][]=[...(i?[['source',i.subject] as [string,string]]:[]),...signalPath(followed).map((id):[string,string]=>[id,deviceById[id]?.name??nameOf(id)])];
  return `<div class="detail-copy"><h3>${followed==='BR-1'||followed==='HL-1'?'Follow the alarm':!i?'Follow the order':i.box?'Follow the signal':'Read on the spot'}</h3>${!i||i.box?'':'<p>It has no cable. Someone has to walk past and look at it.</p>'}<ol class="supply-path signal-path">${steps.map(([id,name])=>`<li><button type="button" data-step="${id}" ${id===selected?'aria-current="step"':''}><span>${name}</span><b data-step-value="${id}"></b></button></li>`).join('')}</ol></div>`;
}
const screensOf=(kind:string)=>kind==='control_console'?consoleScreens.console:kind==='bridge_panel'?consoleScreens.bridge:null;
function renderDeviceInspector(pane:Element){
  const d=deviceById[selected]!,i=instrumentById[selected],starter=starterById[selected],text=DEVICE_TEXT[d.kind],value=i||isOrder(selected);
  pane.innerHTML=`<div class="inspector-header"><h2>${d.name}</h2><div class="zone">${d.where}</div>${i?'<span class="status-pill" id="devicePill"></span>':''}</div>
    <div class="inspector-scroll">
      ${value?`<div class="tank-gauge"><strong id="deviceValue"></strong><span id="deviceSignal"></span></div>`:''}
      <figure class="device-figure">${screensOf(d.kind)?'<div class="console-screens"></div>':drawing(d.kind,text.seen)}<figcaption>${text.seen}</figcaption></figure>
      <div class="inspector-actions"><button class="button button-primary" type="button" id="openDevice">See inside</button>${starter?`<button class="button" type="button" data-breaker="${starter.feeder}" id="starterButton"></button>`:''}</div>
      ${starter&&d.kind!=='variable_speed_drive'?'<div class="tank-links"><button type="button" data-model="contactor">Contactor, taken apart</button><button type="button" data-model="overload_relay">Overload relay, taken apart</button></div>':''}
      ${signalPathHtml()}
      <div class="detail-copy"><h3>Purpose</h3><p>${text.purpose}</p><h3>How it works</h3><p>${text.how}</p></div>
      <div class="facts"><div><span>Tag</span><strong>${d.id}</strong></div>${i&&i.kind!=='float_switch'?`<div><span>Range</span><strong>${i.min} to ${i.max.toLocaleString('en-US')} ${i.unit}</strong></div>`:''}</div>
      ${i?`<div class="detail-copy"><h3>Connected to</h3></div><div class="tank-links">${i.serves.map(id=>`<button type="button" ${tankById[id]?'data-tank':'data-select'}="${id}">${tankById[id]?.name??nameOf(id)}</button>`).join('')}</div>`:''}
      ${relatedPipes(d.id)}
    </div>`;
  pane.querySelector<HTMLButtonElement>('#openDevice')!.onclick=()=>openAssemblyModal(equipmentPage(d.kind),d.id);
  pane.querySelectorAll<HTMLElement>('[data-select]').forEach(b=>b.onclick=()=>select(b.dataset.select!));
  pane.querySelectorAll<HTMLElement>('[data-model]').forEach(b=>b.onclick=()=>openAssemblyModal(equipmentPage(b.dataset.model!)));
  pane.querySelectorAll<HTMLElement>('[data-breaker]').forEach(b=>b.onclick=()=>toggleBreaker(b.dataset.breaker!));
  pane.querySelector('.console-screens')?.append(...screensOf(d.kind)!);
  pane.querySelectorAll<HTMLElement>('[data-step]').forEach(b=>b.onclick=()=>{const id=b.dataset.step!;if(id==='source'){select(followed);vessel.flyTo([instrumentById[followed]!.serves[0]]);}else follow(id);});
  updateInstruments();
}
/** Readings on the ship, in the list and in the details. */
function updateInstruments(){
  if(showInstruments)consoleScreens.update(instruments,control,simEngine.alarms,state,live);
  vessel.updateInstruments(deviceValue,followed?signalPath(followed):[]);
  const put=(el:Element|null,text:string)=>{if(el&&el.textContent!==text)el.textContent=text;};
  if(showInstruments)document.querySelectorAll<HTMLElement>('#instrumentCard [data-device]').forEach(row=>{
    const id=row.dataset.device!;if(id===selected)row.setAttribute('aria-current','true');else row.removeAttribute('aria-current');
    const reading=row.querySelector('b');if(reading){put(reading,deviceValue(id));row.classList.toggle('alarm',instrumentById[id]?instruments.odd(id):id==='HL-1'&&control.alarm);}
  });
  const pane=document.querySelector('#inspector')!,art=pane.querySelector<SVGElement>('.device-drawing');updateDiagrams(pane,live);if(!deviceById[selected])return;
  pane.querySelectorAll<HTMLElement>('[data-step-value]').forEach(el=>put(el,stepValue(el.dataset.stepValue!)));
  if(!art)return;
  if(isOrder(selected)||selected==='PLC-1'||selected==='NET-1')return updateControlDrawing(pane,art,put);
  const i=instrumentById[selected],source=i??instrumentById[followed];
  // A float switch only says high or not high, but its ball follows the water
  const f=!source?.id?.5:i?.kind==='float_switch'?tanks.percent('bilgeWell')/100:instruments.fraction(source.id),fed=!source?.box||instruments.powered;
  art.style.setProperty('--f',f.toFixed(3));art.style.setProperty('--pace',(Math.round(f*8)/8).toString()); // in steps, because a new speed restarts the movement
  art.classList.toggle('still',f<.005&&!!i&&i.topic==='flow');art.classList.toggle('no-barrier',!!followed&&!signalPath(followed).includes('SB-1'));art.classList.toggle('no-signal',!instruments.powered);
  if(i){
    art.classList.toggle('is-high',i.kind==='float_switch'&&instruments.value[i.id]>.5);
    put(pane.querySelector('#deviceValue'),fed?instruments.text(i.id):'No signal');
    put(pane.querySelector('#deviceSignal'),!i.box?'Read on the spot, without a cable':!fed?'The 24 V supply of the loops is off':i.kind==='float_switch'?`Sends ${mAText(i.id)}`:`Sends ${mAText(i.id)}. 4 mA means ${i.min} ${i.unit}, and 20 mA means ${i.max.toLocaleString('en-US')} ${i.unit}.`);
    const pill=pane.querySelector('#devicePill')!,odd=instruments.odd(i.id);put(pill,!fed?'No signal':odd?'Outside the normal range':'Normal');pill.className=`status-pill ${odd?'open':'normal'}`;
  }
}
function updateControlDrawing(pane:Element,art:SVGElement,put:(el:Element|null,text:string)=>void){
  const starter=starterById[selected],value=pane.querySelector('#deviceValue'),note=pane.querySelector('#deviceSignal'),on=(name:string,v:boolean)=>art.classList.toggle(name,v);
  put(value,deviceValue(selected));
  if(starter){
    const u=control.progress(selected),phase=control.phase(selected),dot=art.querySelector('.dot')!,at=curvePoint(starter.kind,u);
    control.closed(selected).forEach((c,n)=>on(`k${n+1}-on`,c));on('turning',phase!=='off');dot.setAttribute('cx',String(at.x));dot.setAttribute('cy',String(phase==='off'?122:at.y));
    put(note,phase==='off'?'The motor draws no current':`${Math.round(control.amps(selected))} A, ${control.times(selected).toFixed(1)} times its normal current`);
    const button=pane.querySelector<HTMLElement>('#starterButton')!;put(button,state.closed[starter.feeder]?'Stop':'Start');
  }else if(selected==='TCV-231'){art.style.setProperty('--f',control.valve.toFixed(3));art.style.setProperty('--pace','.5');put(note,`The water leaves the engine at ${instruments.shown('TT-201')}`);}
  else if(selected==='HL-1'){on('alarm-on',control.alarm);put(note,control.alarm?'An alarm waits for an answer':'No alarm is waiting');}
  else if(selected==='PLC-1'){const low=control.low>0;on('lit-1',low);on('lit-2',control.low>=PLC.wait);on('lit-3',STARTERS.filter(s=>s.pair).every(s=>control.phase(s.id)!=='off'));on('lit-4',control.alarm);}
  else{art.style.setProperty('--pace','.5');on('no-signal',!instruments.powered);}
}
document.addEventListener('click',e=>{const id=(e.target as HTMLElement).closest<HTMLElement>('[data-device]')?.dataset.device;if(id){const ready=showInstruments?null:setInstrumentsShown(true);select(id);if(ready)ready.then(()=>vessel.flyTo([id]));else vessel.flyTo([id]);}});
const TANK_GROUPS:[string,(t:TankInfo)=>boolean][]=[['Fuel oil and diesel',t=>t.contents==='fuel'||t.contents==='diesel'],['Ballast',t=>t.contents==='ballast'],['Lubricating oil',t=>t.contents==='lube'],['Fresh water',t=>t.contents==='water'],['Bilge and sludge',t=>t.contents==='waste'],['Sewage and used water',t=>t.contents==='sewage']];
function renderTankCard(){
  const card=document.querySelector('#tankCard')!;if(!showTanks){card.innerHTML='';return;}
  card.innerHTML=`<div class="tank-card-head"><h3>Tanks</h3><p id="tankEndurance"></p>
      <label>Fuel in use<select id="tankFuel"><option value="fuel">Fuel oil</option><option value="diesel">Diesel</option></select></label>
      <label>Tank time<select id="tankSpeed">${TANK_SPEEDS.map(s=>`<option value="${s.value}">${s.label}</option>`).join('')}</select></label>
      <button type="button" class="button button-secondary" id="tankRefill" title="Set every tank back to its level at departure">Reset levels</button></div>
    <div class="tank-list">${TANK_GROUPS.map(([title,match])=>`<h4>${title}</h4>${TANKS.filter(match).map(t=>`<button type="button" data-tank="${t.id}"><span>${t.name}</span><b data-level="${t.id}"></b><i><u data-bar="${t.id}" style="background:${CONTENTS[t.contents].color}"></u></i></button>`).join('')}`).join('')}</div>`;
  const fuel=card.querySelector<HTMLSelectElement>('#tankFuel')!,speed=card.querySelector<HTMLSelectElement>('#tankSpeed')!;
  fuel.value=tanks.fuelInUse;speed.value=String(tanks.speed);
  fuel.onchange=()=>setMessage(tanks.setFuel(fuel.value as 'fuel'|'diesel'));
  speed.onchange=()=>{tanks.speed=Number(speed.value);setMessage(`Tanks run at ${speed.selectedOptions[0].textContent!.toLowerCase()}. The electrical plant stays in real time.`);};
  card.querySelector<HTMLButtonElement>('#tankRefill')!.onclick=()=>{tanks.refill();setMessage('All tanks are back at their departure levels.');renderInspector();updateTanks();};
  updateTanks();
}
/** Levels in the 3D view, the tank list and the inspector. */
function updateTanks(){
  vessel.updateTanks(id=>tanks.shown(id),id=>tanks.percent(id),tanks.flow);vessel.setPipeFlow(tanks.flow);renderTrace();
  const put=(id:string,text:string)=>{const el=document.getElementById(id);if(el&&el.textContent!==text)el.textContent=text;};
  if(showTanks){
    const days=tanks.enduranceDays;put('tankEndurance',days===null?'No fuel is being used.':`${days<3?`${Math.round(days*24)} hours`:`${Math.round(days)} days`} of ${tanks.fuelInUse==='fuel'?'fuel oil':'diesel'} left at this power.`);
    for(const t of TANKS){
      const row=document.querySelector<HTMLElement>(`#tankCard [data-tank="${t.id}"]`);if(!row)continue;
      const p=tanks.percent(t.id),alarm=tanks.alarm(t.id),text=alarm?`${alarm==='low'?'Low':'High'}, ${Math.round(p)} %`:`${Math.round(p)} %`,b=row.querySelector('b')!;
      if(b.textContent!==text)b.textContent=text;
      row.querySelector<HTMLElement>('u')!.style.width=`${p.toFixed(1)}%`;row.classList.toggle('alarm',!!alarm);
      if(t.id===selected)row.setAttribute('aria-current','true');else row.removeAttribute('aria-current');
    }
  }
  const t=tankById[selected];if(!t||!document.getElementById('tankPercent'))return;
  const p=tanks.percent(t.id),v=tanks.shown(t.id),alarm=tanks.alarm(t.id),pill=document.getElementById('tankPill')!;
  put('tankPercent',`${p.toFixed(p<10?1:0)} %`);put('tankVolume',m3(v));put('tankWeight',`${v<10?(v*CONTENTS[t.contents].density).toFixed(1):Math.round(v*CONTENTS[t.contents].density).toLocaleString('en-US')} t`);put('tankTrend',tankTrend(t.id));
  put('tankPill',alarm==='low'?'Low level':alarm==='high'?'High level':'Normal level');pill.className=`status-pill ${alarm?'open':'normal'}`;
  document.getElementById('tankFill')!.style.width=`${p.toFixed(1)}%`;
  const stop=document.querySelector<HTMLButtonElement>('[data-ballast="stop"]');if(stop&&!stop.disabled&&!tanks.orders[t.id])renderInspector(); // the valve closed by itself
}
document.addEventListener('click',e=>{const id=(e.target as HTMLElement).closest<HTMLElement>('[data-tank]')?.dataset.tank;if(id)selectTank(id);});

/** What the selected machine or breaker is doing now. */
function putStatus(pill:Element){
  const c=edgeById[selected],s=c?null:machineStatus(selected,state,live),flow=c&&connectionState(c,state,live);
  const text=s?s.text:flow==='live'?'Closed, power flowing':flow==='open'?'Open':'Closed, no power',tone=s?s.text==='Standby'||s.text==='Stopped'||s.text==='Ready'?'':s.tone==='ok'?'normal':'open':flow==='live'?'normal':flow==='open'?'open':'';
  if(pill.textContent!==text)pill.textContent=text;pill.className=`status-pill ${tone}`;
}
function renderInspector(){
  const pane=document.querySelector('#inspector')!;
  if(!selected){pane.innerHTML='';return;}
  const oldScrollEl=pane.querySelector<HTMLElement>('.inspector-scroll');
  const isSameSelection = lastInspectorSelected === selected;
  const prevScroll = (isSameSelection && oldScrollEl) ? oldScrollEl.scrollTop : 0;
  lastInspectorSelected = selected;
  const quay=portById[selected];
  if(quay){
    pane.innerHTML=`<div class="inspector-header"><h2>${quay.name}</h2><div class="zone">${quay.where}</div></div>
    <div class="inspector-scroll"><div class="detail-copy"><h3>Purpose</h3><p>${quay.purpose}</p><h3>How it works</h3><p>${quay.how}</p></div>
    <div class="facts"><div><span>Voltage or type</span><strong>${quay.type}</strong></div></div>
    ${SHORE_PATH.includes(selected)?`<div class="detail-copy">${shorePathHtml()}</div>`:''}</div>`;
    pane.querySelectorAll<HTMLElement>('[data-follow]').forEach(b=>b.onclick=()=>follow(b.dataset.follow!));
    const el=pane.querySelector('.inspector-scroll');if(el)el.scrollTop=prevScroll;return;
  }
  if(deviceById[selected]){renderDeviceInspector(pane);const el=pane.querySelector('.inspector-scroll');if(el)el.scrollTop=prevScroll;return;}
  if(roomById[selected]||safetyById[selected]){if(roomById[selected])renderRoomInspector(pane);else renderSafetyInspector(pane);const el=pane.querySelector('.inspector-scroll');if(el)el.scrollTop=prevScroll;return;}
  if(bridgeById[selected]){renderBridgeInspector(pane);const el=pane.querySelector('.inspector-scroll');if(el)el.scrollTop=prevScroll;return;}
  if(exhibitById[selected]){renderExhibitInspector(pane);const el=pane.querySelector('.inspector-scroll');if(el)el.scrollTop=prevScroll;return;}
  if(tankById[selected]){renderTankInspector(pane);const el=pane.querySelector('.inspector-scroll');if(el)el.scrollTop=prevScroll;return;}
  const e=byId[selected],c=edgeById[selected];
  const model=modelTypeForSelection();
  const detailedModel=modelForSelection(selected);
  const title=e?nameOf(e.id):c.name;
  const sub=e?.zone||'Breaker or cable';
  const purpose=e?.purpose||c?.purpose||'Switches an electrical connection between two pieces of equipment.';
  const path=e?.path||`${byId[c.from].short} → ${byId[c.to].short}`;
  const normal=e?.normal||`${c.normalClosed?'Normally closed':'Normally open'} breaker`;
  const lesson=e?.lesson||c?.lesson||'Closing the breaker connects its two endpoints. The downstream load is powered only when a running source can reach it.';

  const loadSpec=LOAD_SPECS[selected]||Object.values(LOAD_SPECS).find(ls=>ls.breakerId===selected);
  const genSpec=simEngine.generators[selected];
  const busSpec=(simEngine.buses as Record<string, any>)[selected];
  const feederRelay=c?.breaker?simEngine.feederRelays[c.id]:undefined;

  let electricalSpecCard='',protection='';
  const shaftLine=shaftLineOf(selected);
  if(shaftLine){
    electricalSpecCard=`
      <div class="eto-elec-card">
        <h3 class="block-title">${shaftLine.label} shaft line</h3>
        <div class="eto-elec-grid" id="propulsionReadings">${propulsionReadings(shaftLine)}</div>
      </div>`;
  } else if(loadSpec){
    const isPowered=live.has(loadSpec.id);
    const activeKw=isPowered?Math.round(simEngine.demandKw(loadSpec.id,state)):0;
    const activeKvar=isPowered?Math.round(activeKw*Math.tan(Math.acos(loadSpec.powerFactor))):0;
    const activeAmps=isPowered?Math.round((Math.hypot(activeKw,activeKvar)*1000)/(Math.sqrt(3)*loadSpec.nominalVoltageV)):0;
    electricalSpecCard=`
      <div class="eto-elec-card">
        <h3 class="block-title">Power</h3>
        <div class="eto-elec-grid">
          <div><span>Rated power</span><strong>${kw(loadSpec.ratedKw)}</strong></div>
          <div><span>Present draw</span><strong>${kw(activeKw)}, ${activeAmps} A</strong></div>
          <div><span>Starting</span><strong>${loadSpec.startingMethod}, ${loadSpec.inrushMultiplier} times normal current</strong></div>
        </div>
      </div>`;
  } else if(genSpec){
    electricalSpecCard=`
      <div class="eto-elec-card">
        <h3 class="block-title">Output</h3>
        <div class="eto-elec-grid">
          <div><span>Rating</span><strong>${kw(genSpec.ratedKw)}</strong></div>
          <div><span>Output</span><strong>${kw(genSpec.kw)}, ${genSpec.loadPercent}%</strong></div>
          <div><span>Voltage</span><strong>${Math.round(genSpec.voltageV).toLocaleString('en-US')} V</strong></div>
          <div><span>Frequency</span><strong>${genSpec.frequencyHz.toFixed(1)} Hz</strong></div>
        </div>
      </div>`;
  } else if(busSpec){
    const isHvBus=selected==='busA'||selected==='busB';
    const earthing=simEngine.hvEarthing;
    electricalSpecCard=`
      <div class="eto-elec-card">
        <h3 class="block-title">Readings</h3>
        <div class="eto-elec-grid">
          <div><span>Voltage / frequency</span><strong>${Math.round(busSpec.voltageV).toLocaleString('en-US')} V, ${busSpec.frequencyHz.toFixed(1)} Hz</strong></div>
          <div><span>Load</span><strong>${kw(busSpec.kw)}</strong></div>
          <div><span>Current</span><strong>${Math.round(busSpec.currentAmps).toLocaleString('en-US')} A</strong></div>
          <div><span>${isHvBus?'Current to earth':'Insulation to the hull'}</span><strong>${isHvBus?`${earthing.groundFaultCurrentAmps.toFixed(1)} A`:(busSpec.insulationKohm>=1000?`${(busSpec.insulationKohm/1000).toFixed(1)} MΩ`:`${busSpec.insulationKohm} kΩ FAULT`)}</strong></div>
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
              <strong>Reverse power</strong>
              <span class="relay-pill">${tripped32?'Tripped':r.reversePowerTimer>0?`Counting ${r.reversePowerTimer.toFixed(1)}s / 3.0s`:'Normal'}</span>
            </div>
            <div class="relay-fn-sub">Opens the breaker after 3 s below −${Math.round(genSpec.ratedKw*0.05)} kW. Now ${kw(genSpec.kw)}. (ANSI 32)</div>
          </div>
          <div class="relay-fn-row ${tripped40?'tripped':r.lossOfFieldTimer>0||r.fieldLossInjected?'pickup':''}">
            <div class="relay-fn-head">
              <strong>Loss of field</strong>
              <span class="relay-pill">${tripped40?'Tripped':r.lossOfFieldTimer>0?`Counting ${r.lossOfFieldTimer.toFixed(1)}s / 1.5s`:r.fieldLossInjected?'ARMED':'Normal'}</span>
            </div>
            <div class="relay-fn-sub">Opens the breaker after 1.5 s below −${Math.round(ratedQ*0.20)} kVAr and 5.61 kV. Now ${Math.round(genSpec.kvar)} kVAr and ${(genSpec.voltageV/1000).toFixed(2)} kV. (ANSI 40)</div>
          </div>
          <div class="relay-fn-row ${tripped51?'tripped':r.idmtProgress>0?'pickup':''}">
            <div class="relay-fn-head">
              <strong>Overload</strong>
              <span class="relay-pill">${tripped51?'Tripped':r.idmtProgress>0?`Building up ${(r.idmtProgress*100).toFixed(0)}%`:'Normal'}</span>
            </div>
            <div class="relay-fn-sub">The higher the current, the sooner it opens. Now ${Math.round(genSpec.currentAmps)} A. (ANSI 51)</div>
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
              <strong>Overload</strong>
              <span class="relay-pill">${fTripped?'Tripped':feederRelay.idmtProgress>0?`Building up ${(feederRelay.idmtProgress*100).toFixed(0)}%`:'Normal'}</span>
            </div>
            <div class="relay-fn-sub">Counts above ${feederRelay.pickupAmps} A; the higher the current, the sooner it opens. Now ${Math.round(feederRelay.currentAmps)} A. (ANSI 51)</div>
          </div>
        </div>
      </div>`;
  }

  // Galley fire stop (SOLAS II-2 Reg 5)
  let galleyShuntCard = '';
  if (selected === 'galley440' || selected === 'galley440Feed') {
    galleyShuntCard = `
      <div class="galley-shunt-card ${simEngine.galleyShuntTripped ? 'is-tripped' : 'is-armed'}">
        <div class="galley-shunt-card-header">
          <h4>Galley emergency stop</h4>
          <span class="galley-shunt-badge ${simEngine.galleyShuntTripped ? 'live' : 'safe'}">${simEngine.galleyShuntTripped ? 'Pressed' : 'Ready'}</span>
        </div>
        <p class="micro-copy">
          A button at the galley door cuts the power to the ovens, fryers and exhaust fans in a fire (SOLAS II-2 Reg 5).
        </p>
        <div class="galley-shunt-actions">
          <button type="button" class="button button-danger" id="btnInspectorGalleyTrip">Press the stop button</button>
          <button type="button" class="button button-secondary" id="btnInspectorGalleyReset" ${simEngine.galleyShuntTripped ? '' : 'disabled'}>Reset</button>
        </div>
      </div>`;
  }

  let upsBridgeCard = '';
  if (['nav', 'eRadio', 'navFeed', 'navEmFeed', 'eRadioFeed'].includes(selected)) {
    const from = { NORMAL: 'Main supply, 220 V', EMERGENCY_ESB: 'Emergency board', UPS_BATTERY: '24 V battery' } as Record<string, string>;
    upsBridgeCard = `
      <div class="eto-elec-card">
        <h3 class="block-title">Bridge supply</h3>
        <div class="eto-elec-grid">
          <div><span>Fed from</span><strong>${from[simEngine.navAbtState] ?? 'Nothing'}</strong></div>
          <div><span>Battery</span><strong>${simEngine.upsBatterySoc.toFixed(0)}% charged, ${simEngine.upsBusVoltageV.toFixed(1)} V</strong></div>
          <div><span>Lasts about</span><strong>${Math.round(simEngine.upsAutonomyMin)} min</strong></div>
        </div>
      </div>`;
  }
  if(protectionRelayCard)protection=`<details class="more" data-more="protection" ${openMore.has('protection')?'open':''}><summary>Protection</summary>${protectionRelayCard}</details>`;

  pane.innerHTML=`<div class="inspector-header"><h2>${title}</h2><div class="zone">${sub}</div><span class="status-pill" id="machineStatus"></span></div>
    <div class="inspector-scroll"><div class="detail-copy"><h3>Purpose</h3><p>${purpose}</p></div>
    ${detailedModel?`<div class="inspector-actions"><button id="openLiveTeardown" type="button" class="button button-primary">See inside</button></div>`:''}
    ${e&&(allSupplyIds.includes(e.id)||e.kind==='engine')?`<div class="inspector-actions"><button class="button button-secondary" data-source="${e.id}" type="button">${e.id==='shore'?state.running.shore?'Unplug shore power':'Plug in shore power':`${state.running[e.id]?'Stop':'Start'} ${nameOf(e.id).toLowerCase()}`}</button></div>`:''}
    ${c?.breaker?`<div class="inspector-actions"><button class="button button-secondary" data-breaker="${c.id}" type="button">${state.closed[c.id]?'Open':'Close'} breaker</button></div>`:''}
    ${electricalSpecCard}
    ${galleyShuntCard}
    ${upsBridgeCard}
    <div class="facts"><div><span>Voltage or type</span><strong>${e?.voltage||'Vacuum circuit breaker'}</strong></div><div><span>Normally</span><strong>${normal}</strong></div></div>
    <div class="detail-copy"><h3>How it works</h3><p>${lesson}</p><h3>Power path</h3><p>${path}</p></div>
    ${berth==='port'&&SHORE_PATH.includes(selected)?`<div class="detail-copy">${shorePathHtml()}</div>`:''}
    ${e?relatedControls(e.id)+relatedTanks(e.id)+relatedInstruments(e.id)+relatedPipes(e.id)+relatedExhibits(e.id)+relatedBridge(e.id)+relatedRules(e.id):''}
    ${protection}
    </div>`;
  putStatus(pane.querySelector('#machineStatus')!);
  pane.querySelector('details.more')?.addEventListener('toggle',ev=>{if((ev.target as HTMLDetailsElement).open)openMore.add('protection');else openMore.delete('protection');});

  pane.querySelectorAll<HTMLElement>('[data-follow]').forEach(b=>b.onclick=()=>follow(b.dataset.follow!));
  pane.querySelectorAll<HTMLButtonElement>('[data-source]').forEach(b=>b.onclick=()=>toggleSource(b.dataset.source!));
  pane.querySelectorAll<HTMLButtonElement>('[data-breaker]').forEach(b=>b.onclick=()=>toggleBreaker(b.dataset.breaker!));
  pane.querySelectorAll<HTMLButtonElement>('[data-select]').forEach(b=>b.onclick=()=>select(b.dataset.select!));

  pane.querySelector<HTMLButtonElement>('#btnInspectorGalleyTrip')?.addEventListener('click',()=>{
    setMessage(simEngine.tripGalleyShunt(state));
    refresh();
  });
  pane.querySelector<HTMLButtonElement>('#btnInspectorGalleyReset')?.addEventListener('click',()=>{
    setMessage(simEngine.resetGalleyShunt());
    refresh();
  });

  pane.querySelector<HTMLButtonElement>('#openLiveTeardown')?.addEventListener('click', () => {
    openAssemblyModal(equipmentPage(detailedModel),selected);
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
  leftPanelOpen=open=open&&!!mode;document.querySelector('#workspace')!.classList.toggle('left-collapsed',!open);panel.inert=!open;
  const b=document.querySelector('#toggleLeftPanel')!;b.classList.toggle('active',open);b.setAttribute('aria-expanded',String(open));
  window.dispatchEvent(new Event('resize'));
  setTimeout(()=>window.dispatchEvent(new Event('resize')),210);
}
/** The details float over the right of the ship, as long as something is picked. */
function setRightPanel(open:boolean){
  rightPanelOpen=open;show('#details',open);vessel.setAside(open?document.querySelector<HTMLElement>('#details')!.offsetWidth+12:0);
}
// Escape closes the details first. A menu or a window on top of them goes before, and a walk ends after
window.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!rightPanelOpen||MENUS.some(([,menu])=>!document.querySelector(menu)!.classList.contains('hidden'))||!document.querySelector('#assemblyModal')!.classList.contains('hidden'))return;
  e.stopImmediatePropagation();select('');
},true);

/** The menus under the top bar: one at a time, closed by Escape or a click elsewhere. */
const MENUS=[['#openScenes','#scenesMenu'],['#openAlarms','#alarmsMenu']] as const;
function setMenu(open:string|null){for(const [button,menu] of MENUS){show(menu,button===open);document.querySelector(button)!.setAttribute('aria-expanded',String(button===open));}}
document.addEventListener('click',e=>{
  const at=e.target as HTMLElement,hit=MENUS.find(([button])=>at.closest(button));
  if(hit)setMenu(document.querySelector(hit[1])!.classList.contains('hidden')?hit[0]:null);
  else if(!at.closest('.menu'))setMenu(null);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    const open=MENUS.find(([,menu])=>!document.querySelector(menu)!.classList.contains('hidden'));
    if(open){setMenu(null);document.querySelector<HTMLElement>(open[0])!.focus();}else closeAssemblyModal();
  }
  const target=e.target as HTMLElement;if(['INPUT','TEXTAREA','SELECT'].includes(target.tagName))return;
  if(e.key==='['&&mode)setLeftPanel(!leftPanelOpen);
});

/** Plain names for the alarm codes; the code itself stays next to the time. */
const ALARM_NAMES:Record<string,string>={
  'ANSI-32':'Reverse power','ANSI-40':'Loss of field','ANSI-50':'Short circuit','ANSI-51':'Overload','ANSI-51-FDR':'Overload','ANSI-51-PICKUP':'Overload building up','ANSI-67N':'Earth fault, 6.6 kV','ANSI-87T':'Transformer fault','ANSI-87G':'Generator fault',
  'ANSI-27':'Low voltage','ANSI-59':'High voltage','ANSI-81U':'Low frequency','ANSI-81O':'High frequency','IMD-440V':'Earth fault, 440 V','IMD-6.6KV':'Earth fault, 6.6 kV',BLACKOUT:'Blackout','UPS-0MS-BRIDGE':'Bridge on battery','UPS-TEST':'Bridge on battery','EM-GEN-START':'Emergency generator starting','EM-BUS-LIVE':'Emergency board live',
  'ME-SHUTDOWN':'Main engines stopped','ME-START-BLOCK':'Main engine cannot start','SG-SPEED':'Shaft generator','SG-MODE':'Shaft generator','INRUSH-START':'Motor started','GOV-FAULT':'Fuel supply fault','FIELD-LOSS':'Magnetic field fault','SHUNT-TRIP':'Galley switched off','FUEL-EMPTY':'Fuel tank empty','PMS-LOAD-SHED':'Load switched off'
};
let alarmsDrawn='';
function updateAlarms(){
  const open=simEngine.alarms.filter(a=>!a.acknowledged&&a.severity!=='INFO'),count=document.querySelector('#alarmCount')!;
  count.textContent=String(open.length);count.classList.toggle('hidden',!open.length);count.classList.toggle('critical',open.some(a=>a.severity==='CRITICAL'));
  const key=simEngine.alarms.map(a=>a.id+Number(a.acknowledged)).join();if(key===alarmsDrawn)return;alarmsDrawn=key;
  document.querySelector('#alarmLogList')!.innerHTML=simEngine.alarms.slice(0,20).map(a=>`
    <div class="alarm-item ${a.severity.toLowerCase()} ${a.acknowledged?'ack':''}">
      <div class="alarm-top-row"><strong>${ALARM_NAMES[a.code]??(a.severity==='INFO'?'Event':'Warning')}</strong><span class="alarm-time">${a.code.startsWith('ANSI')?`${a.code.replace(/-(FDR|PICKUP)$/,'').replace('-',' ')}, `:''}${a.time}</span></div>
      <div class="alarm-msg">${a.message}</div>
    </div>`).join('');
}

function updateLiveTelemetryDOM(){
  updateLiveTexts();updateAlarms();updateDials();
  const readings=document.getElementById('propulsionReadings'),line=shaftLineOf(selected);
  if(readings&&line)readings.innerHTML=propulsionReadings(line);
  const pill=document.getElementById('machineStatus');if(pill)putStatus(pill);
}

function drainVisualEvents(){
  while(simEngine.faultBurstQueue.length>0){
    const evt=simEngine.faultBurstQueue.shift()!;
    vessel.triggerFaultBurst(evt.eqId);
  }
  vessel.setFeederLoadRatios(simEngine.getFeederLoadRatios());
  vessel.shaftRpm={port:simEngine.mainEngines.port.rpm,stbd:simEngine.mainEngines.stbd.rpm};vessel.shipSpeedKn=simEngine.shipSpeedKn;
  vessel.setBessVisualState(simEngine.bessMode);
}

function refresh(){
  live=powered(state);
  simEngine.step(0.05,state);
  drainVisualEvents();
  renderPanel();
  renderSchematic();
  renderInspector();
  vessel.update(state,live,selected);
  updateLiveTelemetryDOM();
}

const on=(id:string,run:()=>void)=>document.querySelector(id)!.addEventListener('click',run);
on('#openTutorialBtn',()=>openAssemblyModal({url:resolveAssemblyUrl('tutorial.html'),title:'Guide',subtitle:'How to look around the ship'}));
on('#openUniversalCatalog',()=>openAssemblyModal(equipmentPage()));
on('#toggleLeftPanel',()=>setLeftPanel(!leftPanelOpen));
on('#closeLeftPanel',()=>setLeftPanel(false));
on('#leftEdgeHandle',()=>setLeftPanel(true));
on('#closeDetails',()=>select(''));
on('#resetAll',reset);
on('#resetCamera',()=>vessel.flyTo());
on('#focusEquipment',()=>vessel.focusSelection());
on('#startWalk',()=>{void startWalk();});
on('#toggleShell',()=>setShell(!showShell));
on('#toggleSolid',()=>setSolid(!solidHull));
on('#togglePortSpeed',()=>{portFast=!portFast;pressed('#togglePortSpeed',portFast);vessel.setPortRate(portFast?4:1);});
on('#toggleXray',()=>{const on=xrayOn||xrayFollows;xrayFollows=false;xrayOn=!on;showXray();});
on('#toggleCables',()=>setCables(!showCables));
on('#toggleWires',()=>{vessel.setRealWires(!vessel.realWires);pressed('#toggleWires',vessel.realWires);});
on('#toggleTanks',()=>{const on=!showTanks;if(on&&selected&&!tankById[selected])select('');setTanksShown(on);});
on('#toggleInstruments',()=>{setInstrumentsShown(!showInstruments).then(()=>{if(showInstruments&&!selected)vessel.flyTo(['PT-102','TE-211','LT-303','FT-411','SC-1']);});});
on('#toggleHv',()=>{setHvShown(!showHv).then(()=>{if(showHv&&!selected)vessel.flyTo(['x-permit','x-shock','x-sync','x-panel']);});});
on('#toggleRooms',()=>{const on=showRooms!=='rooms';setRoomsShown(on?'rooms':'').then(current=>{if(current&&on&&!selected)vessel.flyTo();});});
on('#toggleSafety',()=>{const on=showRooms!=='safety';setRoomsShown(on?'safety':'').then(current=>{if(current&&on&&!selected)vessel.flyTo();});});
on('#toggleBridge',()=>{setBridgeShown(!showBridge).then(()=>{if(showBridge&&!selected)vessel.flyTo(AREA_VIEW[bridgeArea]);});});
on('#toggleHolds',()=>{if(showHold){setHold(0);vessel.flyTo();}else setHold(5);});
on('#toggleLabels',()=>{showLabels=!showLabels;vessel.setLabels(showLabels);pressed('#toggleLabels',showLabels);});
on('#btnAckAlarms',()=>{simEngine.acknowledgeAllAlarms();updateAlarms();});
on('#scenePause',()=>{if(player.done)startScene(player.scene!.id);else player.paused=!player.paused;portShow.paused=player.paused;renderScene();});
on('#sceneEnd',endScene);
on('#diagramGroups',()=>setOpenGroup(null));
on('#diagramWhole',()=>{wholeDiagram=!wholeDiagram;layoutStage();fitSchematicToScreen();renderSchematic();});
document.querySelectorAll<HTMLElement>('[data-scene]').forEach(b=>b.onclick=()=>{setMenu(null);startScene(b.dataset.scene!);});
document.querySelectorAll<HTMLElement>('[data-mode]').forEach(b=>b.onclick=()=>{if(player.scene)endScene();setMode((b.dataset.mode||null) as ModeId|null);});
document.querySelectorAll<HTMLElement>('[data-berth]').forEach(b=>b.onclick=()=>{
  if(b.dataset.berth===berth)return;
  if(player.scene)endScene();
  setBerth(b.dataset.berth as Berth).then(flyBerth);
});
document.querySelectorAll<HTMLElement>('[data-flow-filter]').forEach(b=>b.onclick=()=>setFlowFilter(b.dataset.flowFilter as FlowFilterMode));
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.onclick=()=>{
  endWalk();view=b.dataset.view as View;
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(t=>{t.classList.toggle('active',t===b);t.setAttribute('aria-selected',String(t===b));});
  layoutStage();
  if(view==='schematic'){fitSchematicToScreen();renderSchematic();}
});
initSchematicInteractions();
vessel.setHullSolid(true);
layoutStage();
setBerthButtons();
setMessage(startMessage());
refresh();

// The electrical plant, ten steps a second
let lastThermalKey = '';
setInterval(()=>{
  if(player.scene){if(player.paused)return;player.tick(0.1,state);drill.step(0.1);}
  simEngine.step(0.1,state,msg=>{
    setMessage(msg);
    refresh();
  });
  tanks.step(0.1,state,live,msg=>{setMessage(msg);refresh();});
  instruments.step(0.1,state,live);control.step(0.1,state,live,msg=>{setMessage(msg);refresh();});
  bridge.step(0.1,simEngine.shipSpeedKn,live.has('steer1')||live.has('eSteer'),berth==='port');if(!vessel.walking&&!drill.doors)for(const d of WATERTIGHT)moveDoor(d,0.1);
  updateTanks();updateInstruments();updateHv();updateBridge();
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

(window as any).app = { walkUi, tour: TOUR, startWalk, endWalk, vessel, bridge, radio, drill, simEngine, tanks, instruments, control, select, toggleBreaker, toggleSource, reset, refresh, setMode, setOpenGroup, setBerth, startScene, endScene, player, openRoom, openSafety, setRoomsShown, levelView, ROOMS, SAFETY, setLeftPanel, setRightPanel, getState: () => state, getLive: () => live };
