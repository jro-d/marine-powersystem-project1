// Power for the refrigerated containers: for each its socket, switch and, where it is connected, the plug and the cable.
// A red box and the cable are always there. From close by the modelled outlets and machinery ends (deckkit.py) cover the boxes.
import * as THREE from 'three';
import { isReeferMachine, plugged, REEFER_BRIDGES, REEFER_END, REEFER_FLOORS, REEFER_SLOTS, reeferRow, socketAt, type ReeferSlot } from '../../core/reefer-bays';
import type { Thing } from '../walk-kit';
import type { Ship } from './kit';

/** Metres along the ship from which outlets, machinery ends and numbers are drawn in detail: one bridge at a time. */
export const REEFER_REACH = 12;
/** The cable, from the socket: down inside the plug and on, below the lowest bar of the handrail, along the foot of the container and over the edge of its
 * cable tray. Its end lies inside a plain container, and at the coil of the four detailed ones, whose machinery stands further in. */
const WAY: [number, number, number][] = [[0.002, -0.095, 0], [-0.052, -0.3, 0], [-0.066, -0.37, 0], [-0.072, -0.6, -0.01], [-0.04, -0.84, -0.03], [0.07, -0.95, -0.09], [0.2, -0.965, -0.24], [0.285, -0.95, -0.46], [0.3, -0.87, -0.72], [0.305, -0.74, -0.89], [0.38, -0.65, -0.99], [0.64, -0.64, -1.02]];
/** Called while kit.ts loads, so it uses nothing of that file. */
export function reeferLead() { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(WAY.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), 26, 0.014, 6); }

/** Sockets on one bridge. */
export function reeferPower(s: Ship, bridge: number) {
  for (const slot of REEFER_SLOTS) {
    if (slot.bridge !== bridge) continue; const [x, y, z] = socketAt(slot), on = plugged(slot);
    s.box('socket', x + 0.07, y + 0.055, z, 0.15, 0.29, 0.24); s.detail(on ? 'reeferon' : 'reeferoff', 'socket', [x, y, z], [-1, 0, 0]);
    if (!isReeferMachine(slot)) s.detail(on ? 'reeferfed' : 'reeferstowed', 'house', [REEFER_BRIDGES[bridge].x + REEFER_END, REEFER_FLOORS[slot.tier], reeferRow(slot.row)], [-1, 0, 0]);
  }
}
/** Cables to the containers of one bay. They go away with these when the hold below is opened. */
export function reeferCables(s: Ship, bay: number) { for (const slot of REEFER_SLOTS) if (slot.bay === bay && plugged(slot)) s.lead(...socketAt(slot)); }

/** Points along the cable of one container, in metres on the ship. */
export const reeferWay = (slot: ReeferSlot) => { const at = socketAt(slot); return WAY.map((p) => p.map((v, k) => v + at[k]) as [number, number, number]); };

/** Number of the place, as painted on ships: bay, row (odd to starboard, even to port) and tier. */
const two = (n: number) => String(n).padStart(2, '0'), placeOf = (bay: number, row: number, tier: number) => `${two(2 + 4 * (18 - bay))} ${two(row < 12 ? (12 - row) * 2 : (row - 11) * 2 - 1)} ${82 + tier * 2}`;
/** The numbers on the outlets, one set for each bridge; all share one picture. */
export function reeferLabels(): THREE.Mesh[] {
  const W = 96, H = 32, COLS = 16, LINES = REEFER_SLOTS.length / COLS, c = document.createElement('canvas'); c.width = W * COLS; c.height = H * LINES; const g = c.getContext('2d')!; g.fillStyle = '#e6e7e4'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#20262a'; g.font = 'bold 23px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  REEFER_SLOTS.forEach(({ bay, row, tier }, i) => g.fillText(placeOf(bay, row, tier), (i % COLS + 0.5) * W, (Math.floor(i / COLS) + 0.55) * H)); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const paint = new THREE.MeshStandardMaterial({ map, roughness: 0.58 });
  return REEFER_BRIDGES.map((_, bridge) => {
    const at: number[] = [], uv: number[] = [], index: number[] = [];
    REEFER_SLOTS.forEach((slot, i) => {
      if (slot.bridge !== bridge) return; const [x, y, z] = socketAt(slot), n = at.length / 3, u = i % COLS, v = Math.floor(i / COLS);
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { at.push(x - 0.0222, y + 0.126 + b * 0.05, z - 0.098 + a * 0.15); uv.push((u + a) / COLS, 1 - (v + 1 - b) / LINES); } index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    });
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, k) => k % 3 ? 0 : -1), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(index); q.computeBoundingSphere();
    const m = new THREE.Mesh(q, paint); m.userData.reach = REEFER_REACH; return m;
  });
}

/** Names of the outlets that somebody meets on the floor of `tier` (0 to 2), on all four bridges. */
export function reeferThings(tier: number): Thing[] {
  return REEFER_SLOTS.filter((s) => s.tier === tier).map((slot) => {
    const [x, y, z] = socketAt(slot), on = plugged(slot);
    return { id: '', kind: 'item', name: on ? 'Reefer socket, connected' : 'Reefer socket, not connected', note: on ? '440 V keeps the cargo cold. The plug is locked until the switch is off' : 'The switch is off and the cap is shut. The cable is stowed on the container', box: new THREE.Box3(new THREE.Vector3(x - 0.08, y - 0.34, z - 0.14), new THREE.Vector3(x + 0.18, y + 0.22, z + 0.14)) };
  });
}
