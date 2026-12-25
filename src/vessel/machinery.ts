// Procedural models for the ship view: machinery without a Blender model. Each builder returns a group standing on y = 0;
// equipment.ts merges the parts by material, so detail here costs vertices but no extra draw calls.
import * as THREE from 'three';

function material(color: number, opacity = 1) {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.32, roughness: 0.55, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: THREE.DoubleSide });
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
function strut(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, radius: number, color: number) {
  const d = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, Math.max(.001, d.length()), 8), material(color));
  mesh.position.copy(a).add(b).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  parent.add(mesh); return mesh;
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
  const fan=new THREE.Group();fan.position.set(fanPos[0]+.002,fanPos[1],fanPos[2]);fan.userData.motion={axis:'x',rpm:90};
  cylinder(fan,.025,.02,[0,0,0],dark,'x');
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5,blade=box(fan,[.008,.1,.04],[0,Math.cos(a)*.06,Math.sin(a)*.06],steelC);blade.rotation.x=a;}
  g.add(fan);
  box(g,[.02,.2,.4],[1.525,.15,-.04],dark);for(let i=0;i<9;i++)box(g,[.012,.008,.38],[1.54,.065+i*.021,-.04],steelC);
  box(g,[.03,.17,.15],[1.535,.46,.19],dark);box(g,[.006,.035,.09],[1.552,.5,.19],0x4fe3c0);
  for(const dz of [-.04,0,.04])cylinder(g,.008,.01,[1.552,.43,.19+dz],steelC,'x');
  const light=new THREE.Mesh(new THREE.SphereGeometry(.02,10,8),material(0x7a2a2a));light.position.set(1.552,.55,.19);light.userData.stateFlag='statusLight';g.add(light);
  cylinder(g,.045,.035,[1.54,.28,0],dark,'x');cylinder(g,.032,.05,[1.575,.28,0],0xd27a2c,'x');
}


/** Containerized 1.2 MW / 1.5 MWh lithium iron phosphate battery. The light bar shows the operating mode. */
function batteryContainer(g: THREE.Group) {
  const dark = 0x1e293b, slate = 0x475569;
  box(g, [2.04, .82, .90], [0, .43, 0], 0xe2e8f0);
  box(g, [2.08, .05, .94], [0, .025, 0], dark);
  for (const sx of [-1, 1]) for (const y of [.06, .82]) for (const sz of [-1, 1]) box(g, [.10, .08, .10], [sx * .99, y, sz * .43], slate);
  box(g, [2.06, .16, .92], [0, .58, 0], 0x0d9488);
  box(g, [2.06, .05, .92], [0, .47, 0], 0xfacc15);
  for (let i = 0; i < 5; i++) box(g, [.14, .03, .66], [-.72 + i * .22, .855, 0], dark);
  box(g, [.58, .14, .62], [.52, .89, 0], slate);
  box(g, [1.20, .055, .94], [0, .74, 0], 0x22c55e).userData.stateFlag = 'bessStatusLed';
}

/** Walkway with handrails along x. */
function gallery(g: THREE.Group, x0: number, x1: number, y: number, z: number, width: number, outer: number) {
  const plate = 0x66747c, rail = 0xe0a82e;
  box(g, [x1 - x0, .025, width], [(x0 + x1) / 2, y, z], plate);
  const rz = z + outer * width / 2, n = Math.round((x1 - x0) / .5);
  for (let i = 0; i <= n; i++) cylinder(g, .011, .27, [x0 + (x1 - x0) * i / n, y + .135, rz], rail);
  for (const h of [.14, .27]) cylinder(g, .011, x1 - x0, [(x0 + x1) / 2, y + h, rz], rail, 'x');
}

/**
 * Eight-cylinder slow-speed two-stroke main engine (80 cm bore class). The crankshaft axis is .925 above the seating, on the propeller shaft line; the output flange faces -x (aft).
 */
function mainEngine(g: THREE.Group) {
  const body = 0x8ea69b, dark = 0x3c4a52, mid = 0x62717a, silver = 0xc4cdd1, lagging = 0xd9d4c4, copper = 0xb87a4b;
  const N = 8, PITCH = .36, X0 = -(N - 1) / 2 * PITCH, SHAFT = .925, L = N * PITCH + .3;
  // Seating girders, bedplate and crankcase (A-frames with a door on each side of every cylinder)
  for (const z of [-.5, .5]) box(g, [L + .1, .3, .24], [0, .15, z], dark);
  box(g, [L, .6, 1.34], [0, .6, 0], body);
  const frame = new THREE.Shape([[-.64, 0], [.64, 0], [.5, 1.22], [-.5, 1.22]].map(([x, y]) => new THREE.Vector2(x, y)));
  const crankcase = new THREE.Mesh(new THREE.ExtrudeGeometry(frame, { depth: L - .1, bevelEnabled: false }), material(body));
  crankcase.rotation.y = Math.PI / 2; crankcase.position.set(-(L - .1) / 2, .9, 0); g.add(crankcase);
  const slope = Math.atan(.14 / 1.22);
  for (let i = 0; i <= N; i++) for (const s of [-1, 1]) {
    const x = X0 + (i - .5) * PITCH;
    box(g, [.05, .58, .06], [x, .6, s * .69], body);
    box(g, [.05, 1.2, .06], [x, 1.5, s * .585], body).rotation.x = -s * slope;
  }
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) {
    const x = X0 + i * PITCH;
    for (const [y, z, h] of [[1.2, .61, .42], [1.76, .55, .4]]) {
      box(g, [.25, h, .035], [x, y, s * z], mid).rotation.x = -s * slope;
      box(g, [.1, .025, .05], [x, y, s * (z + .03)], silver);
    }
  }
  // Cylinder frame and scavenge air box
  box(g, [L - .1, .5, 1.04], [0, 2.36, 0], body);
  for (const y of [2.12, 2.6]) box(g, [L, .05, 1.1], [0, y, 0], mid);
  // Cylinders: jacket, cover with studs, exhaust valve and its hydraulic actuator, fuel pipes
  for (let i = 0; i < N; i++) {
    const x = X0 + i * PITCH;
    cylinder(g, .15, .34, [x, 2.79, 0], body);
    cylinder(g, .17, .12, [x, 3.02, 0], silver);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .39; cylinder(g, .018, .08, [x + Math.cos(a) * .14, 3.12, Math.sin(a) * .14], dark); }
    cylinder(g, .1, .24, [x, 3.2, 0], mid);
    cylinder(g, .06, .26, [x, 3.45, 0], silver);
    cylinder(g, .08, .05, [x, 3.6, 0], dark);
    strut(g, new THREE.Vector3(x, 3.22, .08), new THREE.Vector3(x, 3.32, .5), .075, lagging);
    strut(g, new THREE.Vector3(x, 3.5, -.05), new THREE.Vector3(x + .06, 2.86, -.45), .014, copper);
    box(g, [.22, .2, .2], [x, 2.75, -.42], dark);
    cylinder(g, .035, .12, [x, 2.91, -.42], silver);
  }
  // Exhaust receiver (starboard) and scavenge air receiver with coolers (port)
  cylinder(g, .25, L - .2, [0, 3.36, .72], lagging, 'x');
  for (let i = 0; i <= N; i += 2) cylinder(g, .262, .03, [X0 + (i - .5) * PITCH, 3.36, .72], silver, 'x');
  cylinder(g, .27, L - .3, [0, 2.36, -.8], body, 'x');
  for (const x of [-(L - .3) / 2, (L - .3) / 2]) cylinder(g, .29, .04, [x, 2.36, -.8], silver, 'x');
  // Two turbochargers under the exhaust receiver, each with its air cooler across the engine
  for (const x of [-.8, .8]) {
    cylinder(g, .24, .26, [x - .12, 2.86, .86], dark, 'x');
    cylinder(g, .2, .22, [x + .14, 2.86, .86], silver, 'x');
    cylinder(g, .25, .1, [x + .3, 2.86, .86], mid, 'x');
    cylinder(g, .13, .3, [x - .12, 3.05, .82], lagging);
    box(g, [.5, .5, .3], [x, 2.36, .7], mid);
    box(g, [.6, .36, .34], [x, 1.98, -.82], mid);
  }
  // Galleries at crankcase, cylinder and cover level
  for (const s of [-1, 1]) gallery(g, -L / 2, L / 2, 1.02, s * .92, .34, s);
  gallery(g, -L / 2, L / 2, 2.08, .98, .3, 1);
  gallery(g, -L / 2, L / 2, 2.68, -.86, .5, -1);
  for (const [y0, y1, z] of [[0, 1.02, 1.12], [1.02, 2.08, 1.12], [1.02, 2.68, -1.12]]) {
    const x = L / 2 - .2;
    for (const d of [-.07, .07]) strut(g, new THREE.Vector3(x + d, y0, z), new THREE.Vector3(x + d, y1, z), .01, silver);
    for (let y = y0 + .1; y < y1; y += .1) cylinder(g, .007, .14, [x, y, z], silver, 'x');
  }
  // Flywheel with turning teeth and the output flange (aft); torsional damper (forward)
  const wheel = new THREE.Group(); wheel.position.set(-L / 2 - .12, SHAFT, 0); wheel.userData.motion = { axis: 'x', drive: 'shaft' }; g.add(wheel);
  cylinder(wheel, .56, .1, [0, 0, 0], mid, 'x');
  for (let k = 0; k < 36; k++) { const a = k * Math.PI / 18; box(wheel, [.09, .05, .05], [0, Math.cos(a) * .57, Math.sin(a) * .57], silver).rotation.x = a; }
  cylinder(wheel, .2, .3, [-.06, 0, 0], silver, 'x');
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; cylinder(wheel, .025, .06, [-.07, Math.cos(a) * .38, Math.sin(a) * .38], dark, 'x'); }
  cylinder(g, .42, .16, [L / 2 + .06, SHAFT, 0], dark, 'x');
  // Local control stand
  box(g, [.3, .34, .12], [.9, 1.2, -1.0], silver); box(g, [.22, .14, .02], [.9, 1.28, -1.07], dark);
}

/** Two disc-stack centrifugal separators on one skid with heater and starter cabinet. */
function purifier(g: THREE.Group) {
  const steelC = 0xb9c4c9, green = 0x5f8f7a, dark = 0x34424b;
  box(g, [1.5, .08, .95], [0, .04, 0], dark);
  for (const x of [-.45, .15]) {
    box(g, [.42, .3, .42], [x, .23, .12], green);
    cylinder(g, .24, .2, [x, .48, .12], steelC); cylinder(g, .25, .03, [x, .59, .12], dark);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(.09, .23, .22, 20), material(steelC)); hood.position.set(x, .71, .12); g.add(hood);
    cylinder(g, .035, .16, [x, .88, .12], dark);
    strut(g, new THREE.Vector3(x, .9, .12), new THREE.Vector3(x, .9, -.3), .025, steelC);
    cylinder(g, .11, .3, [x, .24, -.24], 0x4c7f9b, 'z');
  }
  cylinder(g, .025, 1.2, [-.1, .9, -.3], steelC, 'x'); cylinder(g, .1, .6, [-.15, .45, -.36], 0xd9d4c4, 'x');
  box(g, [.3, .95, .3], [.58, .55, .1], 0xdfe5e8); box(g, [.2, .16, .02], [.58, .8, .26], dark);
  for (let i = 0; i < 3; i++) cylinder(g, .018, .02, [.51 + i * .07, .62, .26], [0x22c55e, 0xfacc15, 0xdc2626][i], 'z');
}

/** Vertical oil-fired auxiliary boiler with burner, feed pump and control cabinet. */
function boiler(g: THREE.Group) {
  const lagging = 0xcfd5d3, dark = 0x34424b, red = 0xb4412f;
  box(g, [1.35, .07, 1.05], [0, .035, 0], dark);
  cylinder(g, .46, 1.3, [-.15, .78, 0], lagging);
  for (const y of [.2, .62, 1.04, 1.4]) cylinder(g, .472, .025, [-.15, y, 0], 0x9aa6a9);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.46, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), material(lagging)); dome.scale.y = .4; dome.position.set(-.15, 1.43, 0); g.add(dome);
  cylinder(g, .11, .28, [-.15, 1.68, 0], dark); cylinder(g, .16, .03, [-.15, 1.76, 0], 0x9aa6a9);
  for (const z of [-.2, .2]) { cylinder(g, .03, .16, [.02, 1.6, z], 0xc9a24b); cylinder(g, .05, .03, [.02, 1.69, z], red); }
  cylinder(g, .17, .24, [.36, .5, 0], dark, 'x'); box(g, [.2, .3, .34], [.54, .52, 0], red); cylinder(g, .12, .14, [.54, .52, .22], 0x4c7f9b, 'z');
  box(g, [.24, .8, .28], [.52, .5, -.36], 0xdfe5e8); box(g, [.02, .16, .18], [.65, .72, -.36], dark);
  cylinder(g, .08, .22, [.4, .16, .38], 0x4c7f9b, 'x'); cylinder(g, .1, .08, [.24, .16, .38], 0x9aa6a9, 'x');
  strut(g, new THREE.Vector3(.24, .16, .38), new THREE.Vector3(.1, .5, .38), .028, 0x9aa6a9);
}

/** Water-cooled screw chiller: compressor over the condenser and evaporator shells. */
function chiller(g: THREE.Group) {
  const blue = 0x4a86a8, lagging = 0x2f3b43, silver = 0xb9c4c9;
  for (const x of [-.75, .75]) box(g, [.14, .14, .95], [x, .07, 0], 0x34424b);
  for (const [z, c] of [[-.24, blue], [.24, lagging]]) {
    cylinder(g, .21, 1.7, [0, .36, z], c, 'x');
    for (const x of [-.86, .86]) { cylinder(g, .235, .05, [x, .36, z], silver, 'x'); cylinder(g, .19, .07, [x + Math.sign(x) * .05, .36, z], c, 'x'); }
    for (const y of [.28, .44]) cylinder(g, .05, .16, [.97, y, z], silver, 'x');
  }
  cylinder(g, .17, .75, [-.15, .76, 0], silver, 'x'); cylinder(g, .19, .06, [.25, .76, 0], 0x34424b, 'x'); cylinder(g, .15, .34, [.44, .76, 0], blue, 'x');
  strut(g, new THREE.Vector3(-.4, .76, 0), new THREE.Vector3(-.4, .5, .24), .06, lagging);
  strut(g, new THREE.Vector3(-.05, .82, 0), new THREE.Vector3(-.05, .5, -.24), .045, silver);
  box(g, [.5, .55, .14], [.4, .72, .42], 0xdfe5e8); box(g, [.22, .16, .02], [.4, .84, .5], 0x34424b);
}

/** Motor control centre: columns of withdrawable starter drawers, each with a handle and a status lamp. */
function motorControlCentre(g: THREE.Group) {
  const body = 0xd5dcdf, dark = 0x3a4850, W = .46, COLS = 5;
  box(g, [COLS * W + .04, .09, .62], [0, .045, 0], dark);
  box(g, [COLS * W, 1.46, .6], [0, .82, 0], body); box(g, [COLS * W + .04, .07, .64], [0, 1.585, 0], dark);
  for (let c = 0; c < COLS; c++) {
    const x = (c - (COLS - 1) / 2) * W, drawers = c === 0 ? [.62, .62] : [.3, .3, .3, .3];
    let y = .16;
    for (const h of drawers) {
      box(g, [W - .05, h - .035, .03], [x, y + h / 2, .31], 0xe8edef);
      box(g, [.07, .035, .04], [x - .1, y + h / 2, .335], dark);
      cylinder(g, .016, .02, [x + .06, y + h / 2 + .04, .33], 0x22c55e, 'z');
      cylinder(g, .016, .02, [x + .12, y + h / 2 + .04, .33], 0xdc2626, 'z');
      box(g, [.12, .035, .006], [x + .09, y + h / 2 - .05, .328], 0x8a98a0);
      y += h + .015;
    }
    box(g, [.012, 1.4, .02], [x + W / 2, .84, .306], dark);
  }
}

/** Row of ceiling light fittings, 0.4 apart. */
function lightFittings(g: THREE.Group, count: number) {
  for (let i = 0; i < count; i++) { box(g, [.28, .06, .16], [i * .4, 0, 0], 0x879fa9); box(g, [.23, .035, .125], [i * .4, -.04, 0], 0xf4e9bd); }
}

function galleyAppliances(g: THREE.Group) {
  box(g, [1.3, .7, .65], [0, .35, 0], 0xaabac2); box(g, [1.35, .05, .7], [0, .725, 0], 0xd6dce0);
  box(g, [.45, .3, .35], [-.3, .88, 0], 0x475569); box(g, [.3, .2, .02], [-.35, .88, .18], 0x1b252c);
  cylinder(g, .1, .24, [.3, .87, 0], 0xe8edef); cylinder(g, .11, .03, [.3, 1.0, 0], 0x475569);
}

/** Builders by equipment id. */
export const MACHINERY: Record<string, (g: THREE.Group) => void> = {
  mainEngine, purifier, boiler, hvac: chiller, mcc: motorControlCentre, reeferUnit: reeferContainer, bess: batteryContainer,
  lightsA: (g) => lightFittings(g, 4), eLights: (g) => lightFittings(g, 2), galleySmall: galleyAppliances
};
