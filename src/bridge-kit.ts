// Pieces that the drawings of the bridge and the radio share. A drawing is 300 wide and 150 high.
export const say = (x: number, y: number, t: string, anchor = 'middle', cls = '') => `<text x="${x}" y="${y}" text-anchor="${anchor}"${cls ? ` class="${cls}"` : ''}>${t}</text>`;
/** A ship from above, bow to the top. */
export const ship = (x: number, y: number, l: number, cls = 'steel', turn = 0) => `<path class="${cls}" transform="translate(${x} ${y}) rotate(${turn})" d="M0 ${-l}C${l * .32} ${-l * .6} ${l * .3} ${-l * .3} ${l * .3} 0V${l}H${-l * .3}V0C${-l * .3} ${-l * .3} ${-l * .32} ${-l * .6} 0 ${-l}Z"/>`;
export const wedge = (x: number, y: number, r: number, from: number, to: number, cls: string) => { const p = (a: number) => `${(x + r * Math.sin(a * Math.PI / 180)).toFixed(1)} ${(y - r * Math.cos(a * Math.PI / 180)).toFixed(1)}`; return `<path class="${cls}" d="M${x} ${y}L${p(from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${p(to)}Z"/>`; };
export const box = (x: number, y: number, w: number, t: string, cls = 'step') => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="30" rx="3"/>${t.split('/').map((s, i, a) => say(x + w / 2, y + 19 + (i - (a.length - 1) / 2) * 12, s)).join('')}`;
export const flow = (d: string) => `<path class="data" d="${d}"/><path class="data-pulse" d="${d}"/>`;
export const sound = (x: number, y: number, turn: number, n = 3, s = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})">${Array.from({ length: n }, (_, i) => `<path class="wave w${i}" d="M${-8 - i * 7} ${12 + i * 13}Q0 ${19 + i * 17} ${8 + i * 7} ${12 + i * 13}"/>`).join('')}</g>`;
export const sea = (y: number) => `<path class="sea-line" d="M0 ${y}q10 -5 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0"/>`;
