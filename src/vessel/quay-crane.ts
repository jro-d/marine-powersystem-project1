// Ship-to-shore crane, shared by the daylight port and the see-through quay. Metres: height above the quay, z from the middle of the rails, towards the ship.
export type Bar = [[number, number, number], [number, number, number], number];
/** Beams of a crane with its boom raised, or down over the ship. */
export function craneBars(down: boolean): Bar[] {
  const bars: Bar[] = [];
  for (const k of [-1, 1]) {
    for (const d of [-15, 15]) bars.push([[k * 9, 1.8, d], [k * 9, 47, d], 1.9]);
    bars.push([[k * 9, 15, -15], [k * 9, 15, 15], 1.6], [[k * 9, 15, 15], [k * 9, 47, -15], 0.9], [[k * 9, 47, 15], [k * 3, 73, 11], 1.4], [[k * 3, 73, 11], [k * 9, 47, -15], 0.8], [[k * 3, 47, 15], [k * 3, 47, -34], 1.9], [[k * 3, 73, 11], [k * 3, 47, -32], 0.5]);
    if (down) bars.push([[k * 3, 47, 15], [k * 3, 47, 78], 1.8], [[k * 3, 73, 11], [k * 3, 47.5, 44], 0.5], [[k * 3, 73, 11], [k * 3, 47.5, 76], 0.5]);
    else bars.push([[k * 3, 47, 15], [k * 3, 99, 30], 1.7], [[k * 3, 73, 11], [k * 3, 99, 30], 0.5]);
  }
  for (const d of [-15, 15]) bars.push([[-9, 47, d], [9, 47, d], 1.8], [[-9, 15, d], [9, 15, d], 1.6]);
  bars.push([[-3, 73, 11], [3, 73, 11], 1.3]);
  for (let d = -30; d < (down ? 78 : 15); d += 12) bars.push([[-3, 47, d], [3, 47, d], 0.7]);
  return bars;
}
/** Where the cranes stand along the quay, and whether their booms are down. The first two also show in the see-through quay. */
export const CRANES: { x: number; down: boolean }[] = [{ x: 212, down: true }, { x: 326, down: true }, { x: 150, down: true }, { x: 40, down: false }, { x: -120, down: false }, { x: -300, down: false }, { x: -345, down: false }, { x: 455, down: false }, { x: 560, down: false }, { x: 690, down: false }];
