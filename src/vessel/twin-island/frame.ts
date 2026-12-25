// The ship's frame of reference: metres from the stern and keel, and how they map to scene units.
import GA from '../general-arrangement.json';

export const M = GA.hull.metresPerUnit;
export const LENGTH = 400, BEAM = 61.4, DRAUGHT = -GA.hull.keel * M, DEPTH = (GA.hull.mainDeck - GA.hull.keel) * M;
/** Scene units to metres from the stern / keel. */
export const mx = (x: number) => x * M + LENGTH / 2, my = (y: number) => y * M + DRAUGHT;
export const ux = (x: number) => (x - LENGTH / 2) / M, uy = (y: number) => (y - DRAUGHT) / M;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
