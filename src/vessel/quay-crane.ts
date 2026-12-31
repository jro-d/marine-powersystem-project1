// Ship-to-shore crane, shared by the daylight port and the see-through quay. Metres: height above the quay, z from the middle of the rails, towards the ship.
export type Bar = [[number, number, number], [number, number, number], number];
/** Middle of the boom, the top of the frame, the beam between the legs, and how far the boom reaches. The highest containers on this ship stand 40 m above the quay. */
export const BOOM = 55, APEX = 84, PORTAL = 16, REACH = 86, BACK = -36;
/** Beams of a crane with its boom raised, or down over the ship. */
export function craneBars(down: boolean): Bar[] {
  const bars: Bar[] = [], tip: [number, number] = down ? [BOOM, REACH] : [BOOM + 68, 30];
  for (const k of [-1, 1]) {
    for (const d of [-15, 15]) bars.push([[k * 9, 2.2, d], [k * 9, BOOM, d], 1.8]);
    bars.push([[k * 9, PORTAL, -15], [k * 9, PORTAL, 15], 1.5], [[k * 9, PORTAL + 1, 15], [k * 9, BOOM - 1, -15], 0.8], [[k * 9, BOOM, 15], [k * 3, APEX, 11], 1.3], [[k * 3, APEX, 11], [k * 9, BOOM, -15], 0.8], [[k * 3, BOOM, 16], [k * 3, BOOM, BACK], 1.7], [[k * 3, APEX, 11], [k * 3, BOOM + 0.8, -17], 0.45]);
    bars.push([[k * 3, BOOM, 17], [k * 3, ...tip], 1.6]);
    if (down) bars.push([[k * 3, APEX, 11], [k * 3, BOOM + 0.8, 47], 0.4], [[k * 3, APEX, 11], [k * 3, BOOM + 0.8, 80], 0.4]); else bars.push([[k * 3, APEX, 11], [k * 3, BOOM + 52, 27], 0.4]);
  }
  for (const d of [-15, 15]) bars.push([[-9, BOOM, d], [9, BOOM, d], 1.7], [[-9, PORTAL, d], [9, PORTAL, d], 1.5]);
  bars.push([[-3, APEX, 11], [3, APEX, 11], 1.2]);
  for (let d = BACK; d < 14; d += 10) bars.push([[-3, BOOM + 0.5, d], [3, BOOM + 0.5, d], 0.55]);
  for (let i = 1; i <= 6; i++) { const t = i / 6, y = BOOM + 0.5 + (tip[0] - BOOM) * t, z = 17 + (tip[1] - 17) * t - 0.4; bars.push([[-3, y, z], [3, y, z], 0.55]); }
  return bars;
}
/** Where the cranes stand along the quay, and whether their booms are down over the ship: those stand in line with a bay of containers. The first two also show in the see-through quay. */
export const CRANES: { x: number; down: boolean }[] = [{ x: 207.6, down: true }, { x: 328.2, down: true }, { x: 149.2, down: true }, { x: 40, down: false }, { x: -120, down: false }, { x: -300, down: false }, { x: -345, down: false }, { x: 455, down: false }, { x: 560, down: false }, { x: 690, down: false }];
