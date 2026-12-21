import * as THREE from 'three';
import { CARGO, GENERAL_ARRANGEMENT as GA, equipmentScale, vesselLayout } from './vessel-layout';
import { createModel } from '../assemblies/models';
import type { Equipment } from '../core/network';
import { propellerAssembly } from '../assemblies/propeller-assembly';
import { transformerAssembly } from '../assemblies/transformer-assembly';
import { driveAssembly } from '../assemblies/drive-assembly';
import { motorAssembly } from '../assemblies/motor-assembly';
import { steeringAssembly } from '../assemblies/steering-assembly';
import { reeferAssembly } from '../assemblies/reefer-assembly';
import { pumpAssembly } from '../assemblies/pump-assembly';
import {
  esbCubicleAssembly,
  batterySystemAssembly,
  airCompressorAssembly,
  ventFanAssembly,
  ballastOwsAssembly,
  galleyBoardAssembly,
  shorePowerAssembly,
  bridgeNavComAssembly
} from '../assemblies/consumer-assemblies';
import { resolvePublicAsset } from './assets';
import { HULL_VARIANTS, selectedHullVariant, setHullLook, type HullLook } from './hull-style';
import { createHullLoader } from './gltf-loader';
export { propellerAssembly } from '../assemblies/propeller-assembly';
export { transformerAssembly } from '../assemblies/transformer-assembly';
export { driveAssembly } from '../assemblies/drive-assembly';
export { motorAssembly } from '../assemblies/motor-assembly';
export { steeringAssembly } from '../assemblies/steering-assembly';
export { reeferAssembly } from '../assemblies/reefer-assembly';
export { pumpAssembly } from '../assemblies/pump-assembly';
export {
  esbCubicleAssembly,
  batterySystemAssembly,
  airCompressorAssembly,
  ventFanAssembly,
  ballastOwsAssembly,
  galleyBoardAssembly,
  shorePowerAssembly,
  bridgeNavComAssembly
} from '../assemblies/consumer-assemblies';

const steel = 0x83a7b7;
// Light theme: the translucent shell and wireframe lines were authored as pale glows for a dark scene, so deepen them to stay visible.
function deepen(color: number, k = .42) { return new THREE.Color(color).multiplyScalar(k); }
function material(color: number, opacity = 1) {
  const ghost = opacity < .5;
  return new THREE.MeshStandardMaterial({ color: ghost ? deepen(color) : color, metalness: 0.32, roughness: 0.55,
    transparent: opacity < 1, opacity: ghost ? Math.min(1, opacity * 1.8) : opacity, depthWrite: opacity === 1, side: THREE.DoubleSide });
}
function box(parent: THREE.Group, size: [number, number, number], at: [number, number, number], color: number, opacity = 1) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material(color, opacity));
  mesh.position.set(...at); parent.add(mesh); return mesh;
}
function cylinder(parent: THREE.Group, radius: number, length: number, at: [number, number, number], color: number, axis: 'x' | 'y' | 'z' = 'y') {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 16), material(color));
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  mesh.position.set(...at); parent.add(mesh); return mesh;
}
function outlineBox(parent: THREE.Group, size: [number, number, number], at: [number, number, number], color = steel, opacity = 0.4) {
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(...size)), new THREE.LineBasicMaterial({ color: deepen(color), transparent: true, opacity: Math.min(1, opacity * 1.5) }));
  edges.position.set(...at); parent.add(edges);
}
function strut(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, radius: number, color: number) {
  const d = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, Math.max(.001, d.length()), 8), material(color));
  mesh.position.copy(a).add(b).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  parent.add(mesh); return mesh;
}

function createCorrugatedContainerMap(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#e5e9ed';
  ctx.fillRect(0, 0, 512, 128);
  for (let x = 14; x < 498; x += 14) {
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.fillRect(x, 10, 4, 108);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 4, 10, 3, 108);
  }
  ctx.fillStyle = 'rgba(30,36,42,0.22)';
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function cargo(parent: THREE.Group) {
  // Forty-foot containers use one shared geometry and instancing, switching cleanly between
  // translucent glass mode and weathered corrugated solid mode (Sietas Type 168a palette).
  const bays = CARGO.bays;
  const instances: {x:number; y:number; z:number; color:number}[] = [];
  const colors = [0x3d5c76, 0x8e3e36, 0x5d766b, 0x7e858c, 0x8e6e4b];
  for (let b = 0; b < bays.length; b++) {
    const hatch: [number, number, number] = [GA.cargo.hatchLength, 0.09, 2 * GA.cargo.hatchHalfWidth];
    box(parent, hatch, [bays[b], 0.955, 0], 0x7b99a8, 0.08);
    outlineBox(parent, hatch, [bays[b], 0.955, 0], 0x5c7c8c, 0.14);
    for (let row = 0; row < CARGO.rows; row++) for (let tier = 0; tier < (b === 3 ? 2 : 3); tier++) {
      // Dedicated slots for Port (reeferUnitA, row 0) and Starboard (reeferUnitB, row 7) reefer containers
      if (b === 3 && (row === 0 || row === 7) && tier === 0) continue;
      instances.push({ x: bays[b], y: 1.35 + tier * 0.68, z: (row - (CARGO.rows-1)/2) * CARGO.rowPitch, color: colors[(b * 5 + row * 3 + tier) % colors.length] });
    }
  }
  const containerMap = createCorrugatedContainerMap();
  const containerMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: containerMap,
    metalness: 0.22,
    roughness: 0.68,
    transparent: true,
    opacity: 0.10,
    side: THREE.FrontSide,
    depthWrite: false
  });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(CARGO.length, CARGO.height, CARGO.width), containerMaterial, instances.length);
  mesh.renderOrder = 4;
  const matrix = new THREE.Matrix4(); const edges: number[] = [];
  for (let i = 0; i < instances.length; i++) {
    const item = instances[i]; matrix.makeTranslation(item.x, item.y, item.z); mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, new THREE.Color(item.color));
    const corners = [[-1.52,-.325,-.305],[1.52,-.325,-.305],[1.52,.325,-.305],[-1.52,.325,-.305],[-1.52,-.325,.305],[1.52,-.325,.305],[1.52,.325,.305],[-1.52,.325,.305]];
    for (const [a,b] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]) {
      for (const j of [a,b]) edges.push(item.x + corners[j][0], item.y + corners[j][1], item.z + corners[j][2]);
    }
    if (Math.abs(item.z) > 2.25) for (let rib = -1.38; rib < 1.4; rib += 0.17) {
      const z = item.z + Math.sign(item.z) * 0.31;
      edges.push(item.x + rib,item.y - .28,z,item.x + rib,item.y + .28,z);
    }
  }
  parent.add(mesh);
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position',new THREE.Float32BufferAttribute(edges,3));
  const edgeLines = new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0x3d6978,transparent:true,opacity:0.15}));
  parent.add(edgeLines);
  parent.userData.cargoContainerMaterial = containerMaterial;
  parent.userData.cargoContainerEdges = edgeLines;
}

const isWireDuctObject = (o: THREE.Object3D): boolean =>
  o.name.startsWith('CableTray_') || o.name.startsWith('Bulkhead_MCT');

const isTankObject = (o: THREE.Object3D): boolean =>
  o.name.startsWith('Internal_Deck_Bulkhead_Tank_');

export function createVessel(): THREE.Group {
  const ship = new THREE.Group();
  const hullShell = new THREE.Group();
  hullShell.name = 'VesselHullShell';
  const wireDucts = new THREE.Group();
  wireDucts.name = 'VesselWireDucts';
  const tanksGroup = new THREE.Group();
  tanksGroup.name = 'VesselTanks';
  tanksGroup.visible = false;
  ship.add(hullShell);
  ship.add(wireDucts);
  ship.add(tanksGroup);
  ship.userData.hullShell = hullShell;
  ship.userData.wireDucts = wireDucts;
  ship.userData.tanksGroup = tanksGroup;
  ship.userData.hullVisible = true;
  ship.userData.tanksVisible = false;

  // Container stacks on weather deck (part of hullShell so toggling Hull hides cargo cleanly)
  cargo(hullShell);
  ship.userData.cargoContainerMaterial = hullShell.userData.cargoContainerMaterial;
  ship.userData.cargoContainerEdges = hullShell.userData.cargoContainerEdges;

  // Load the Blender ship hull (V8-C; see hull-style.ts) with cache-busting revision tag
  const loader = createHullLoader();
  ship.userData.hullLook = 'glass' as HullLook;
  const hullFile = HULL_VARIANTS[selectedHullVariant()].file;
  const modelUrl = `${resolvePublicAsset(hullFile)}?v=7`;

  loader.load(
    modelUrl,
    (gltf) => {
      setHullLook(gltf.scene, ship.userData.hullLook);
      hullShell.add(gltf.scene);
      ship.updateMatrixWorld(true);

      // Detach segregated 3D cable trays & bulkhead MCT transits into wireDucts so they remain visible when Hull is toggled off
      const ductNodes: THREE.Object3D[] = [];
      const tankNodes: THREE.Object3D[] = [];
      gltf.scene.traverse((obj) => {
        if (obj === gltf.scene) return;
        if (isWireDuctObject(obj) && !(obj.parent && isWireDuctObject(obj.parent))) {
          ductNodes.push(obj);
        } else if (isTankObject(obj) && !(obj.parent && isTankObject(obj.parent))) {
          tankNodes.push(obj);
        }
      });
      for (const node of ductNodes) {
        wireDucts.attach(node);
      }
      for (const node of tankNodes) {
        tanksGroup.attach(node);
      }
      tanksGroup.visible = Boolean(ship.userData.tanksVisible);

      // Sync shadow casting/receiving to current look (enabled in solid mode, off in glass mode)
      const isSolid = ship.userData.hullLook === 'solid';
      gltf.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = isSolid;
          o.receiveShadow = isSolid;
        }
      });

      ship.userData.hullRoot = gltf.scene;
      hullShell.visible = ship.userData.hullVisible !== false;
    },
    undefined,
    (error) => {
      console.error(`Failed to load 3D ship hull model (/${hullFile}):`, error);
    }
  );

  // 3D IEC 62271-200 6.6 kV Switchgear Arc Pressure Relief Duct (connected to Bus A & Bus B -> Port side deck vent)
  addCompartmentEnclosures(hullShell, ship);

  return ship;
}

/** Show or hide the vessel hull & cargo while keeping the 3D segregated wire ducts and bulkhead MCT transits visible. */
export function setVesselHullVisible(ship: THREE.Group, visible: boolean) {
  ship.userData.hullVisible = visible;
  const hullShell = ship.userData.hullShell as THREE.Group | undefined;
  if (hullShell) hullShell.visible = visible;
}

/** Show or hide the translucent color-coded ballast, fuel, fresh water, lube oil, and sludge tanks. */
export function setVesselTanksVisible(ship: THREE.Group, visible: boolean) {
  ship.userData.tanksVisible = visible;
  const tanksGroup = ship.userData.tanksGroup as THREE.Group | undefined;
  if (tanksGroup) tanksGroup.visible = visible;
}

/** Switch the loaded hull between the translucent 'glass' look and its solid painted look (applied on load if called earlier). */
export function setVesselHullLook(ship: THREE.Group, look: HullLook) {
  ship.userData.hullLook = look;
  const isSolid = look === 'solid';
  if (ship.userData.hullRoot) {
    setHullLook(ship.userData.hullRoot, look);
    (ship.userData.hullRoot as THREE.Object3D).traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = isSolid;
        o.receiveShadow = isSolid;
      }
    });
  }
  const cMat = ship.userData.cargoContainerMaterial as THREE.MeshStandardMaterial | undefined;
  if (cMat) {
    cMat.transparent = look === 'glass';
    cMat.opacity = look === 'glass' ? 0.10 : 1.0;
    cMat.depthWrite = look !== 'glass';
    cMat.needsUpdate = true;
    const hullShell = ship.userData.hullShell as THREE.Group | undefined;
    hullShell?.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) {
        o.castShadow = isSolid;
        o.receiveShadow = isSolid;
      }
    });
  }
  const cEdges = ship.userData.cargoContainerEdges as THREE.LineSegments | undefined;
  if (cEdges) cEdges.visible = look === 'glass';
  const arcMats = ship.userData.arcDuctMaterials as THREE.MeshStandardMaterial[] | undefined;
  if (arcMats) {
    for (const m of arcMats) {
      m.transparent = look === 'glass';
      m.opacity = look === 'glass' ? 0.22 : 1.0;
      m.depthWrite = look !== 'glass';
      m.side = THREE.FrontSide;
      m.needsUpdate = true;
    }
  }
  const arcEdges = ship.userData.arcDuctEdges as THREE.LineSegments[] | undefined;
  if (arcEdges) {
    for (const e of arcEdges) e.visible = look === 'glass';
  }
}

function addCompartmentEnclosures(parent: THREE.Group, ship: THREE.Group) {
  // IEC 62271-200 6.6 kV Switchgear Arc Pressure Relief Duct:
  // Twin plenums seated directly atop 6.6 kV Bus A (-8.7, 0.345, -0.7) & Bus B (-6.8, 0.345, +0.7),
  // joined by an under-deck collector header (y = 0.76, above HV/LV trays and below Main Deck y = 0.90)
  // venting to a compact louvered exhaust hood on the Port weather-deck side passage (x = -7.75, z = -3.18).
  const arcDuct = new THREE.Group();
  arcDuct.name = 'ArcPressureReliefDuct';
  arcDuct.renderOrder = 3;

  const makeArcMat = (color: number) =>
    new THREE.MeshStandardMaterial({
      color,
      metalness: 0.32,
      roughness: 0.55,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.FrontSide
    });

  const bodyMat = makeArcMat(0x475569);
  const hoodMat = makeArcMat(0x1e293b);
  const warnMat = makeArcMat(0xeab308);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.22, depthWrite: false });
  const arcEdges: THREE.LineSegments[] = [];

  const addDuctPart = (size: [number, number, number], at: [number, number, number], mat: THREE.MeshStandardMaterial, outlined = true) => {
    const geo = new THREE.BoxGeometry(...size);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...at);
    m.renderOrder = 3;
    arcDuct.add(m);
    if (outlined) {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      e.position.set(...at);
      e.renderOrder = 4;
      arcDuct.add(e);
      arcEdges.push(e);
    }
  };

  // Bus A (Port) top plenum + riser + longitudinal branch into transverse collector
  addDuctPart([0.86, 0.22, 0.34], [-8.70, 0.45, -0.70], bodyMat);
  addDuctPart([0.24, 0.20, 0.24], [-8.70, 0.65, -0.70], bodyMat);
  addDuctPart([1.19, 0.14, 0.22], [-8.225, 0.76, -0.70], bodyMat);

  // Bus B (Starboard) top plenum + riser + longitudinal branch into transverse collector
  addDuctPart([0.86, 0.22, 0.34], [-6.80, 0.45, 0.70], bodyMat);
  addDuctPart([0.24, 0.20, 0.24], [-6.80, 0.65, 0.70], bodyMat);
  addDuctPart([1.19, 0.14, 0.22], [-7.275, 0.76, 0.70], bodyMat);

  // Under-deck transverse collector trunk (y = 0.76, clears HV trays at 0.56 & stays below Main Deck at 0.90)
  addDuctPart([0.24, 0.14, 4.10], [-7.75, 0.76, -1.24], bodyMat);

  // Port weather-deck open-air relief stack & louvered hood (clear of Bay 1 cell guides & deck fittings)
  addDuctPart([0.28, 0.86, 0.28], [-7.75, 1.15, -3.18], bodyMat);
  addDuctPart([0.30, 0.08, 0.30], [-7.75, 1.44, -3.18], warnMat, false);
  addDuctPart([0.38, 0.12, 0.38], [-7.75, 1.62, -3.18], hoodMat);

  parent.add(arcDuct);
  ship.userData.arcDuctMaterials = [bodyMat, hoodMat, warnMat];
  ship.userData.arcDuctEdges = arcEdges;
}


/**
 * High-detail 1:1 Sietas Type 168a 45t NMF/Liebherr port-side pedestal deck crane (matched to Blender Sietas_Port_Crane_Aft).
 * Pedestal base sits at local (0, 0, 0) on Main_Deck (y = 0.90), boom points forward (+x) over Hold 1,
 * matching Sietas_Port_Crane_Aft in height (~7.42 world Y), bolted flange, inspection platform, caged ladder,
 * louvered machinery house, mullioned cab with wiper/AC/catwalk, stiffened boom, and forged C-hook block.
 */
function craneModel(g:THREE.Group){
  const bodyGrey=0x969fa8,dark=0x37414b,mid=0x58636e,chrome=0xd2dbe0,railCol=0xd6dce0,glass=0x162634,rope=0x20272d,hookYellow=0xd69a24,rub=0x181c20;
  const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  const louverMat=new THREE.MeshStandardMaterial({color:0x2b343e,roughness:0.65,metalness:0.35});
  const lightMat=new THREE.MeshStandardMaterial({color:0xfff7dc,emissive:0xffeeb0,emissiveIntensity:0.9,roughness:0.2});
  // 1. Bolted base mounting flange + 16 hex anchor bolts + 8 gusset fins + tapered pedestal column
  cylinder(g,.48,.14,[0,.07,0],dark);
  cylinder(g,.41,.12,[0,.18,0],bodyGrey);
  for(let k=0;k<16;k++){const a=k*Math.PI*2/16;cylinder(g,.016,.045,[.44*Math.cos(a),.152,.44*Math.sin(a)],chrome);}
  for(let k=0;k<8;k++){const a=k*Math.PI*2/8,fin=box(g,[.12,.24,.026],[.39*Math.cos(a),.26,.39*Math.sin(a)],dark);fin.rotation.y=-a;}
  const pedestal=new THREE.Mesh(new THREE.CylinderGeometry(.31,.35,3.23,28),material(bodyGrey));
  pedestal.position.set(0,1.835,0);g.add(pedestal);
  for(const y of [1.20,2.35,3.02])cylinder(g,.345,.05,[0,y,0],dark);
  // Watertight base access door on aft pedestal wall
  box(g,[.04,.72,.32],[-.32,.68,0],dark);
  box(g,[.025,.66,.26],[-.34,.68,0],mid);
  cylinder(g,.018,.025,[-.36,.68,-.09],chrome,'x');
  // Inspection service platform + safety rail ring just under slew bearing (local y = 3.12 -> world y = 4.02)
  cylinder(g,.56,.05,[0,3.145,0],mid);
  const platRing=new THREE.Mesh(new THREE.TorusGeometry(.55,.012,6,24),material(railCol));
  platRing.rotation.x=Math.PI/2;platRing.position.set(0,3.46,0);g.add(platRing);
  for(let k=0;k<5;k++){const a=k*Math.PI*2/5;cylinder(g,.011,.31,[.55*Math.cos(a),3.315,.55*Math.sin(a)],railCol);}
  // Caged vertical access ladder climbing up aft pedestal face
  for(const dz of [-.11,.11])cylinder(g,.012,3.14,[-.39,1.71,dz],railCol);
  for(let y=0.36;y<=3.15;y+=0.20)cylinder(g,.009,.22,[-.39,y,0],railCol,'z');
  for(const y of [1.45,2.15,2.85]){const hoop=new THREE.Mesh(new THREE.TorusGeometry(.16,.009,6,14),material(railCol));hoop.rotation.x=Math.PI/2;hoop.position.set(-.52,y,0);g.add(hoop);}
  // 2. Stepped slewing bearing ring & grease seal collar (local y = 3.43 .. 3.62)
  cylinder(g,.40,.19,[0,3.525,0],dark);
  cylinder(g,.43,.04,[0,3.53,0],chrome);
  // 3. Tall slim NMF crane machinery tower + winch bay bulge + cooling louvers + exhaust stub + crown rails
  box(g,[.90,2.50,.74],[-.03,4.85,0],bodyGrey);
  box(g,[.08,1.00,.56],[-.50,4.80,0],dark);
  for(const z of [-.375,.375]){
    const lv1=new THREE.Mesh(new THREE.BoxGeometry(.52,.62,.025),louverMat);lv1.position.set(-.06,4.45,z);g.add(lv1);
    const lv2=new THREE.Mesh(new THREE.BoxGeometry(.48,.34,.025),louverMat);lv2.position.set(-.06,5.42,z);g.add(lv2);
  }
  cylinder(g,.042,.24,[-.32,6.20,.18],dark);
  box(g,[.72,.44,.60],[0,6.30,0],bodyGrey);
  for(const z of [-.16,.16])cylinder(g,.12,.07,[.28,6.44,z],dark,'z');
  // Crown maintenance guardrail + work floodlights
  const cyR=6.74;
  for(const [a,b] of [
    [V(-.34,cyR,-.28),V(.34,cyR,-.28)],[V(.34,cyR,-.28),V(.34,cyR,.28)],
    [V(.34,cyR,.28),V(-.34,cyR,.28)],[V(-.34,cyR,.28),V(-.34,cyR,-.28)]
  ])strut(g,a,b,.011,railCol);
  for(const x of [-.34,.34])for(const z of [-.28,.28])cylinder(g,.010,.24,[x,6.63,z],railCol);
  for(const z of [-.28,.28]){
    box(g,[.08,.08,.11],[.44,5.94,z],dark);
    const fl=new THREE.Mesh(new THREE.BoxGeometry(.02,.05,.08),lightMat);fl.position.set(.485,5.94,z);g.add(fl);
  }
  // 4. Outboard port-side (-Z) operator cabin with mullioned dark glass, wiper, brow visor, AC box & catwalk
  box(g,[.62,.84,.33],[.17,4.58,-.515],bodyGrey);
  box(g,[.05,.52,.25],[.485,4.60,-.515],glass,.85);
  box(g,[.024,.56,.016],[.506,4.60,-.515],dark);
  box(g,[.10,.06,.29],[.51,4.91,-.515],dark);
  strut(g,V(.515,4.86,-.515),V(.515,4.54,-.43),.009,dark);
  box(g,[.32,.12,.21],[.12,5.06,-.515],dark);
  box(g,[.28,.05,.29],[-.28,4.165,-.515],mid);
  strut(g,V(-.42,4.50,-.65),V(-.14,4.50,-.65),.011,railCol);
  cylinder(g,.010,.33,[-.42,4.34,-.65],railCol);
  // 5. Boom root hinge clevis + tapered box jib boom with weld stiffener bands & hydraulic pipe
  const bx0=0.34,by0=4.04,bx1=8.45,by1=4.52;
  cylinder(g,.055,.58,[bx0-.04,by0,0],chrome,'z');
  for(const z of [-.25,.25])box(g,[.28,.30,.06],[bx0-.08,by0,z],dark);
  const L=Math.hypot(bx1-bx0,by1-by0);
  const pitch=Math.atan2(by1-by0,bx1-bx0);
  const boomGeo=new THREE.CylinderGeometry(.155,.30,L,4);
  boomGeo.rotateY(Math.PI/4);boomGeo.rotateZ(-Math.PI/2);boomGeo.translate(L/2,0,0);
  const boomMesh=new THREE.Mesh(boomGeo,material(bodyGrey));
  boomMesh.position.set(bx0,by0,0);boomMesh.rotation.z=pitch;g.add(boomMesh);
  for(const t of [.22,.46,.70,.90]){
    const px=bx0+(bx1-bx0)*t,py=by0+(by1-by0)*t,hw=(.22+(.11-.22)*t+.012)*2,hh=(.24+(.13-.24)*t+.012)*2;
    const band=box(g,[.05,hh,hw],[px,py,0],dark);band.rotation.z=pitch;
  }
  strut(g,V(bx0+.1,by0,.24),V(bx1-.1,by1,.13),.018,dark);
  // Boom head sheave box + cheek pulleys
  const head=box(g,[.42,.34,.30],[bx1+.08,by1,0],bodyGrey);head.rotation.z=pitch;
  for(const z of [-.09,.09])cylinder(g,.11,.05,[bx1+.14,by1+.03,z],chrome,'z');
  // 6. Gusseted A-frame boom rest crutch with cross braces & rubber cushion saddle
  const crutchX=7.95;
  const crutchY=by0+(by1-by0)*((crutchX-bx0)/(bx1-bx0))-.13;
  for(const dz of [-.17,.17]){
    strut(g,V(crutchX-.30,0,dz),V(crutchX,crutchY,dz*.53),.062,dark);
    strut(g,V(crutchX+.30,0,dz),V(crutchX,crutchY,dz*.53),.062,dark);
  }
  for(const dx of [-.30,.30])box(g,[.14,.04,.44],[crutchX+dx,.02,0],dark);
  for(const yb of [1.3,2.7]){
    const u=yb/Math.max(.2,crutchY),dx=.30*(1-u);
    strut(g,V(crutchX-dx,yb,-.14),V(crutchX+dx,yb,-.14),.032,dark);
    strut(g,V(crutchX-dx,yb,.14),V(crutchX+dx,yb,.14),.032,dark);
  }
  box(g,[.30,.14,.46],[crutchX,crutchY,0],dark);
  box(g,[.26,.04,.38],[crutchX,crutchY+.075,0],rub);
  // 7. Multi-part luffing wire falls from crown sheaves to boom head
  for(const z of [-.16,.16]){
    strut(g,V(.26,6.46,z),V(bx1+.04,by1+.15,z*.65),.015,rope);
    strut(g,V(.26,6.38,z*.72),V(bx1+.04,by1+.11,z*.42),.012,rope);
  }
  // 8. Multi-part hoist wires + weighted yellow/dark sheave block + forged C-hook
  const hookDrop=1.05,hyBlk=by1-hookDrop-.16;
  for(const dx of [-.045,.045])strut(g,V(bx1+.12+dx,by1-.04,0),V(bx1+.12+dx,hyBlk+.14,0),.014,rope);
  box(g,[.26,.32,.18],[bx1+.12,hyBlk,0],hookYellow);
  box(g,[.28,.05,.19],[bx1+.12,hyBlk+.09,0],dark);
  box(g,[.28,.05,.19],[bx1+.12,hyBlk-.09,0],dark);
  cylinder(g,.042,.08,[bx1+.12,hyBlk-.20,0],dark);
  const hook=new THREE.Mesh(new THREE.TorusGeometry(.088,.025,8,16,Math.PI*1.45),material(dark));
  hook.position.set(bx1+.12,hyBlk-.34,0);hook.rotation.z=Math.PI*.75;g.add(hook);
}

/** Forty-foot refrigerated container. The refrigeration end faces +x; its fan spins when powered. */
function reeferContainer(g:THREE.Group){
  const white=0xe9eef0,rib=0xc5d0d6,dark=0x3a4650,steelC=0xaab8c0,blue=0x2f6fb0;
  box(g,[3.0,.62,.58],[0,.325,0],white);
  for(const z of [-.2905,.2905])for(let x=-1.4;x<1.4;x+=.1)box(g,[.018,.5,.006],[x,.325,z],rib);
  box(g,[2.2,.07,.594],[-.25,.5,0],blue);
  for(const sx of [-1,1])for(const y of [.035,.615])for(const sz of [-1,1])box(g,[.09,.07,.07],[sx*1.475,y,sz*.27],dark);
  // Door end with locking bars.
  box(g,[.012,.56,.54],[-1.505,.325,0],0xdbe3e7);
  for(const z of [-.17,-.06,.06,.17])cylinder(g,.008,.52,[-1.514,.325,z],steelC);
  // Refrigeration end: frame, condenser fan with guard, coil louvres, controller, status light and power inlet.
  box(g,[.04,.6,.56],[1.5,.325,0],0xdfe6ea);
  const fanPos:[number,number,number]=[1.535,.43,-.12];
  const guard=new THREE.Mesh(new THREE.TorusGeometry(.12,.012,8,24),material(dark));guard.position.set(...fanPos);guard.rotation.y=Math.PI/2;g.add(guard);
  const inner=new THREE.Mesh(new THREE.TorusGeometry(.07,.006,6,20),material(steelC));inner.position.set(fanPos[0]+.012,fanPos[1],fanPos[2]);inner.rotation.y=Math.PI/2;g.add(inner);
  box(g,[.006,.24,.008],[fanPos[0]+.014,fanPos[1],fanPos[2]],steelC);box(g,[.006,.008,.24],[fanPos[0]+.014,fanPos[1],fanPos[2]],steelC);
  const fan=new THREE.Group();fan.position.set(fanPos[0]+.002,fanPos[1],fanPos[2]);fan.userData.spin=true;
  cylinder(fan,.025,.02,[0,0,0],dark,'x');
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5,blade=box(fan,[.008,.1,.04],[0,Math.cos(a)*.06,Math.sin(a)*.06],steelC);blade.rotation.x=a;}
  g.add(fan);
  box(g,[.02,.2,.4],[1.525,.15,-.04],dark);for(let i=0;i<9;i++)box(g,[.012,.008,.38],[1.54,.065+i*.021,-.04],steelC);
  box(g,[.03,.17,.15],[1.535,.46,.19],dark);box(g,[.006,.035,.09],[1.552,.5,.19],0x4fe3c0);
  for(const dz of [-.04,0,.04])cylinder(g,.008,.01,[1.552,.43,.19+dz],steelC,'x');
  const light=new THREE.Mesh(new THREE.SphereGeometry(.02,10,8),material(0x7a2a2a));light.position.set(1.552,.55,.19);light.userData.statusLight=true;g.add(light);
  cylinder(g,.045,.035,[1.54,.28,0],dark,'x');cylinder(g,.032,.05,[1.575,.28,0],0xd27a2c,'x');
}

function loadModel(e:Equipment):THREE.Group {
  const g=new THREE.Group();
  if(e.kind==='propeller'||e.id==='prop')return propellerAssembly.group;
  if(e.id==='bess'){
    // Containerized 1.2 MW / 1.5 MWh Marine LiFePO4 Hybrid Battery ESS (2.10 x 0.88 x 0.96)
    const hullWhite=0xe2e8f0,teal=0x0d9488,dark=0x1e293b,slate=0x475569,yellow=0xfacc15;
    box(g,[2.04,.82,.90],[0,.43,0],hullWhite);
    // Steel ISO corner castings + base skid
    box(g,[2.08,.05,.94],[0,.025,0],dark);
    for(const sx of [-1,1])for(const sy of [.06,.82])for(const sz of [-1,1])box(g,[.10,.08,.10],[sx*.99,sy,sz*.43],slate);
    // Marine teal hybrid stripe & safety yellow HV warning trim
    box(g,[2.06,.16,.92],[0,.58,0],teal);
    box(g,[2.06,.05,.92],[0,.47,0],yellow);
    // Inverter & HVAC cooling louver grilles on aft end & roof chiller unit
    for(let i=0;i<5;i++)box(g,[.14,.03,.66],[-.72+i*.22,.855,0],dark);
    box(g,[.58,.14,.62],[.52,.89,0],slate);
    // Live SoC & operating mode status light bar (updated dynamically by VesselScene)
    const led=box(g,[1.20,.055,.94],[0,.74,0],0x22c55e);
    led.userData.bessStatusLed=true;
    return g;
  }
  if(e.id==='crane'){craneModel(g);return g;}
  if(e.id==='reeferUnit' || e.id==='reeferUnitA' || e.id==='reeferUnitB'){reeferContainer(g);return g;}
  if(e.id==='steering'||e.id==='eSteer'){
    box(g,[1.6,.15,.9],[0,0,0],0x3d596b);cylinder(g,.28,.4,[0,.24,0],0xa6c2cb);
    for(const z of [-.28,.28]){cylinder(g,.10,1.0,[0,.26,z],0x66ada8,'x');box(g,[.14,.25,.22],[.6,.2,z],0xbed2d8);}return g;
  }
  if(e.id==='nav'){
    for(const z of [-.62,0,.62]){box(g,[.65,.5,.5],[0,.25,z],0x486c82);const screen=box(g,[.04,.3,.38],[.35,.6,z],0x6dbfb8);screen.rotation.z=-.22;box(g,[.4,.045,.43],[.24,.52,z],0x9cafbc);}return g;
  }
  if(e.id==='galley440'){
    // 440 V Galley Primary Switchboard & Heavy Thermal Battery (Ovens, Fryers)
    box(g,[0.75,1.2,0.42],[-0.5,0.6,0],0x1e293b); // 440V Galley Distribution Switchboard
    cylinder(g,0.04,0.035,[-0.5,0.85,0.22],0x22c55e,'z'); // ACB Closed Indicator
    box(g,[1.3,0.78,0.72],[0.45,0.39,0],0x94a3b8); // Heavy cooking block
    box(g,[1.34,0.06,0.76],[0.45,0.79,0],0xcbd5e1); // Stainless top
    for(const x of [0.15,0.55])for(const z of [-0.18,0.18])cylinder(g,0.12,0.025,[x,0.83,z],0x334155);
    // Outdoor Emergency Shunt Trip Pushbutton Station
    box(g,[0.14,0.22,0.12],[-1.0,0.65,0.38],0xfacc15); // Safety yellow station
    cylinder(g,0.048,0.035,[-1.0,0.65,0.46],0xdc2626,'z'); // Red mushroom head
    return g;
  }
  if(e.id==='galleySmall'||e.id==='galley'){
    box(g,[1.3,0.7,0.65],[0,0.35,0],0xaabac2);box(g,[1.35,0.05,0.7],[0,0.725,0],0xd6dce0);
    box(g,[0.45,0.3,0.35],[-0.3,0.88,0],0x475569); // Food processor / microwave
    return g;
  }
  if(e.id==='lights'||e.id==='eLights'||e.id==='outlets'){
    const count=e.id==='lights'?4:e.id==='outlets'?3:2;
    for(let i=0;i<count;i++){
      const x=i*.46;
      if(e.id==='outlets'){box(g,[.25,.32,.07],[x,0,0],0xc5d4d6);for(const dx of [-.045,.045])box(g,[.02,.065,.018],[x+dx,0,.045],0x243947);}
      else{box(g,[.28,.06,.16],[x,0,0],0x879fa9);box(g,[.23,.035,.125],[x,-.04,0],0xe6dcb8);}
    }return g;
  }
  // Deck shore inlet and secondary steering/control cabinets.
  box(g,[.66,.95,.43],[0,.48,0],e.kind==='future'?0x9d967f:0x4f8e9b);
  box(g,[.53,.81,.035],[0,.5,.235],0x7d9aab);box(g,[.2,.15,.025],[0,.7,.261],0x243e51);
  for(const x of [-.17,.17])cylinder(g,.08,.04,[x,.29,.27],0xd3b277,'z');
  return g;
}

/** Diameter of the bow-thruster tunnel built into the hull GLB (bowThruster.diameter in general-arrangement.json). */
const HULL_BOW_TUNNEL_DIAMETER = GA.bowThruster.diameter;

/**
 * In the vessel view the hull owns the bow-thruster tunnel. Drop the assembly's own smaller tunnel so there is only
 * one, and grow the impeller around its hub so it fills the hull tunnel (the hub already sits on the tunnel axis).
 */
function fitThrusterToHullTunnel(root:THREE.Group){
  const topParts=(id:string)=>{const out:THREE.Object3D[]=[];root.traverse(o=>{if(o.userData.partId===id&&o.parent?.userData.partId!==id)out.push(o);});return out;};
  topParts('tunnel').forEach(o=>o.parent?.remove(o));
  root.updateMatrixWorld(true);
  for(const blades of topParts('blades')){
    const parent=blades.parent;if(!parent)continue;
    const box=new THREE.Box3().setFromObject(blades),size=box.getSize(new THREE.Vector3());
    const span=Math.max(size.x,size.y);if(span<=0)continue;
    const before=box.getCenter(new THREE.Vector3());
    blades.scale.multiplyScalar((HULL_BOW_TUNNEL_DIAMETER*0.9)/span);
    blades.updateMatrixWorld(true);
    const after=new THREE.Box3().setFromObject(blades).getCenter(new THREE.Vector3());
    blades.position.add(parent.worldToLocal(before.clone()).sub(parent.worldToLocal(after)));
  }
}

export function createVesselEquipment(e:Equipment):THREE.Group {
  const placement=vesselLayout[e.id];
  const root=new THREE.Group();root.position.set(...placement.position);root.userData.eqId=e.id;
  const EQ_SCALE = GA.equipmentScale.default;
  const isReeferUnit = e.id === 'reeferUnit' || e.id === 'reeferUnitA' || e.id === 'reeferUnitB';
  const isPropeller = e.id === 'prop' || e.kind === 'propeller';
  const itemScale = (isReeferUnit || e.id === 'bess') ? equipmentScale(e.id) : (isPropeller ? equipmentScale('prop') : EQ_SCALE);
  const size: [number, number, number] = [
    placement.size[0] * itemScale,
    placement.size[1] * itemScale,
    placement.size[2] * itemScale
  ];
  if(e.id==='prop'||e.kind==='propeller'){
    const PROP_SCALE = equipmentScale('prop'); // propeller shown 20% larger than the default equipment scale
    propellerAssembly.group.scale.setScalar(PROP_SCALE);
    root.add(propellerAssembly.group);
    root.userData.height=placement.size[1] * PROP_SCALE;
    root.userData.propellerAssembly=propellerAssembly;
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='crane'){
    const craneGroup = new THREE.Group();
    craneModel(craneGroup);
    craneGroup.rotation.y = placement.rotation || 0;
    root.add(craneGroup);
    root.userData.height = 6.52;
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='txA'||e.id==='txB'||e.id==='txReeferA'||e.id==='txReeferB'||e.id==='txConA'||e.id==='txConB'||e.kind==='transformer'||e.model==='transformer'){
    const txGroup = transformerAssembly.createEquipmentGroup(e.id, size);
    txGroup.rotation.y = placement.rotation || 0;
    root.add(txGroup);
    root.userData.height = size[1];
    root.userData.transformerAssembly = transformerAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='drive'||e.kind==='drive'){
    const driveGroup = driveAssembly.createEquipmentGroup(e.id, size);
    driveGroup.rotation.y = placement.rotation || 0;
    root.add(driveGroup);
    root.userData.height = size[1];
    root.userData.driveAssembly = driveAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='motor'||e.kind==='motor'){
    const motorGroup = motorAssembly.createEquipmentGroup(e.id, size);
    motorGroup.rotation.y = placement.rotation || 0;
    root.add(motorGroup);
    root.userData.height = size[1];
    root.userData.motorAssembly = motorAssembly;
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='steering'){
    const steeringGroup = steeringAssembly.createEquipmentGroup(e.id, size);
    steeringGroup.rotation.y = placement.rotation || 0;
    root.add(steeringGroup);
    root.userData.height = size[1];
    root.userData.steeringAssembly = steeringAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='reefer'||e.id==='reeferA'||e.id==='reeferB'||e.model==='reefer'||e.kind==='reefer'){
    const reeferGroup = reeferAssembly.createEquipmentGroup(e.id, size);
    reeferGroup.rotation.y = placement.rotation || 0;
    root.add(reeferGroup);
    root.userData.height = size[1];
    root.userData.reeferAssembly = reeferAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='ballast'){
    const ballastGroup = ballastOwsAssembly.createEquipmentGroup(e.id, size);
    ballastGroup.rotation.y = placement.rotation || 0;
    root.add(ballastGroup);
    root.userData.height = size[1];
    root.userData.ballastOwsAssembly = ballastOwsAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='airCompressor'){
    const compGroup = airCompressorAssembly.createEquipmentGroup(e.id, size);
    compGroup.rotation.y = placement.rotation || 0;
    root.add(compGroup);
    root.userData.height = size[1];
    root.userData.airCompressorAssembly = airCompressorAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='ventFan'){
    const fanGroup = ventFanAssembly.createEquipmentGroup(e.id, size);
    fanGroup.rotation.y = placement.rotation || 0;
    root.add(fanGroup);
    root.userData.height = size[1];
    root.userData.ventFanAssembly = ventFanAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='eBus'){
    const esbGroup = esbCubicleAssembly.createEquipmentGroup(e.id, size);
    esbGroup.rotation.y = placement.rotation || 0;
    root.add(esbGroup);
    root.userData.height = size[1];
    root.userData.esbCubicleAssembly = esbCubicleAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='eRadio'){
    const battGroup = batterySystemAssembly.createEquipmentGroup(e.id, size);
    battGroup.rotation.y = placement.rotation || 0;
    root.add(battGroup);
    root.userData.height = size[1];
    root.userData.batterySystemAssembly = batterySystemAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='galley440'){
    const galleyGroup = galleyBoardAssembly.createEquipmentGroup(e.id, size);
    galleyGroup.rotation.y = placement.rotation || 0;
    root.add(galleyGroup);
    root.userData.height = size[1];
    root.userData.galleyBoardAssembly = galleyBoardAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='shore'){
    const shoreGroup = shorePowerAssembly.createEquipmentGroup(e.id, size);
    shoreGroup.rotation.y = placement.rotation || 0;
    root.add(shoreGroup);
    root.userData.height = size[1];
    root.userData.shorePowerAssembly = shorePowerAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.id==='nav'){
    const navGroup = bridgeNavComAssembly.createEquipmentGroup(e.id, size);
    navGroup.rotation.y = placement.rotation || 0;
    root.add(navGroup);
    root.userData.height = size[1];
    root.userData.bridgeNavComAssembly = bridgeNavComAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  if(e.kind==='pump'||e.model==='pump'||['cooling','cooling1','cooling2','fire','fire1','fire2','bilge','eFire'].includes(e.id)){
    const pumpGroup = pumpAssembly.createEquipmentGroup(e.id, size);
    pumpGroup.rotation.y = placement.rotation || 0;
    root.add(pumpGroup);
    root.userData.height = size[1];
    root.userData.pumpAssembly = pumpAssembly;
    if(placement.space!=='external'&&placement.space!=='cargo'){
      const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
    }
    root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
    return root;
  }
  const model=e.model?createModel(e.model).group:loadModel(e);
  model.rotation.y=placement.rotation||0;model.updateMatrixWorld(true);
  const isSwitchboard = e.model === 'hv-board' || e.model === 'lv-board';
  const measureBounds = (obj: THREE.Object3D): THREE.Box3 => {
    if (!isSwitchboard) return new THREE.Box3().setFromObject(obj);
    const b = new THREE.Box3();
    obj.traverse(o => {
      if (o instanceof THREE.Mesh && o.userData.partId !== 'doors') {
        b.expandByObject(o);
      }
    });
    return b.isEmpty() ? new THREE.Box3().setFromObject(obj) : b;
  };
  let bounds=measureBounds(model);const raw=bounds.getSize(new THREE.Vector3());
  const scale=Math.min(size[0]/raw.x,size[1]/raw.y,size[2]/raw.z);
  model.scale.setScalar(scale);model.updateMatrixWorld(true);bounds=measureBounds(model);
  const center=bounds.getCenter(new THREE.Vector3());model.position.set(-center.x,-bounds.min.y,-center.z);
  root.add(model);root.userData.height=bounds.max.y-bounds.min.y;
  if(e.id==='bow'||e.kind==='thruster')fitThrusterToHullTunnel(root);
  if(placement.space!=='external'&&placement.space!=='cargo'&&e.id!=='bow'&&e.kind!=='thruster'){
    const base=box(root,[Math.min(size[0]+.09*EQ_SCALE,2.2*EQ_SCALE),.035*EQ_SCALE,size[2]+.07*EQ_SCALE],[0,-.025*EQ_SCALE,0],0x375b70,.7);base.userData.foundation=true;
  }
  root.traverse(o=>{if(o instanceof THREE.Mesh)o.userData.eqId=e.id;});
  return root;
}
