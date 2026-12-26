// Symbols of a drawing that can be clicked. `go` leads to the real thing on the ship; `bit` lights up a part of the open device.
const tap = (attr: string, label: string, body: string) => `<g class="tap" ${attr} tabindex="0" role="button" aria-label="${label}"><title>${label}</title>${body}</g>`;
export const go = (id: string, label: string, body: string) => tap(`data-go="${id}"`, label, body);
export const bit = (name: string, label: string, body: string) => tap(`data-bit="${name}"`, label, body);
