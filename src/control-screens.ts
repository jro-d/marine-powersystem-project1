// The three screens of the control room console. The same pictures are used on the ship and in the details panel.
import { INSTRUMENTS, type InstrumentSystem } from './core/instruments';
import type { ControlSystem } from './core/control';
import { GROUPS, machineStatus } from './core/groups';
import type { SimState } from './core/network';
import type { SimAlarm } from './core/sim-engine';

const W = 1040, H = 600, INK = '#16242b', SOFT = '#46545d', LINE = '#d5dce0', GOOD = '#2f8f4e', BAD = '#b42323', WARN = '#a86400', OIL = '#e08a1e';
const NAMES = ['Values', 'Lubricating oil', 'Alarms', 'Ship'];

class ConsoleScreens {
  readonly canvases = NAMES.map((name) => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${name} screen`); return c; });
  /** Goes up when a screen has been drawn again. */
  version = 0;
  private keys = ['', '', '', ''];
  /** The screens of the console, and those of the panel on the bridge. */
  get console() { return this.canvases.slice(0, 3); }
  get bridge() { return [this.canvases[3], this.canvases[2]]; }

  update(r: InstrumentSystem, control: ControlSystem, alarms: SimAlarm[], state: SimState, live: Set<string>) {
    const rows = INSTRUMENTS.filter((i) => i.box), values = rows.map((i) => r.shown(i.id)), list = alarms.filter((a) => a.severity !== 'INFO').slice(0, 5);
    this.draw(0, values.join(), (c, text) => rows.forEach((i, n) => {
      const x = n % 2 * 520, y = 76 + Math.floor(n / 2) * 65; text(i.id, x + 24, y + 33, 30, SOFT); text(values[n], x + 496, y + 33, 34, r.odd(i.id) ? BAD : INK, 'right', 600); c.fillStyle = LINE; c.fillRect(x, y + 64, 520, 2);
    }));
    const groups = GROUPS.map((g) => { const tones = g.members.map((m) => machineStatus(m, state, live).tone); return [g.name, tones.includes('alarm') ? 2 : tones.includes('warn') ? 1 : 0] as const; });
    this.draw(3, groups.join(), (c, text) => groups.forEach(([name, tone], n) => {
      const x = n % 3 * 346 + 4, y = 72 + Math.floor(n / 3) * 176; c.fillStyle = ['#e3f1e7', '#fbeed3', '#f9dedd'][tone]; c.fillRect(x, y, 338, 168); c.fillStyle = [GOOD, WARN, BAD][tone]; c.fillRect(x, y, 338, 12);
      const words = name.split(' '), half = Math.ceil(words.length / 2), lines = words.length > 2 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [name]; lines.forEach((l, i) => text(l, x + 169, y + 62 + (i - (lines.length - 1) / 2) * 36, 31, INK, 'center', 600)); text(['Normal', 'Check', 'Alarm'][tone], x + 169, y + 134, 29, [GOOD, WARN, BAD][tone], 'center', 600);
    }));
    const p = r.shown('PT-101'), low = r.odd('PT-101'), one = control.text('ST-1'), two = control.text('ST-2');
    this.draw(1, [p, one, two, low].join(), (c, text) => {
      const line = (...pts: number[]) => { c.strokeStyle = OIL; c.lineWidth = 10; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); };
      line(190, 330, 260, 330, 260, 210, 330, 210); line(260, 330, 260, 450, 330, 450); line(330, 210, 640, 210, 640, 330, 800, 330); line(330, 450, 640, 450, 640, 330);
      c.lineWidth = 3; c.strokeStyle = SOFT; c.fillStyle = '#fbe6cc'; c.fillRect(40, 250, 150, 160); c.strokeRect(40, 250, 150, 160); text('Oil sump', 115, 330, 28, INK, 'center');
      [[210, 'Pump 1', one], [450, 'Pump 2', two]].forEach(([y, name, state]) => { const on = state !== 'Stopped'; c.beginPath(); c.arc(400, y as number, 46, 0, 7); c.fillStyle = on ? GOOD : '#fff'; c.fill(); c.strokeStyle = SOFT; c.lineWidth = 3; c.stroke(); c.fillStyle = on ? '#fff' : SOFT; c.beginPath(); c.moveTo(384, (y as number) - 24); c.lineTo(428, y as number); c.lineTo(384, (y as number) + 24); c.fill(); text(name as string, 400, (y as number) - 70, 30, INK, 'center', 600); text(state as string, 400, (y as number) + 72, 26, SOFT, 'center'); });
      c.fillStyle = '#e6ebee'; c.fillRect(800, 220, 200, 220); c.strokeStyle = SOFT; c.lineWidth = 3; c.strokeRect(800, 220, 200, 220); text('Main', 900, 312, 30, INK, 'center'); text('engines', 900, 350, 30, INK, 'center');
      text('Pressure', 700, 140, 26, SOFT, 'center'); text(p, 700, 184, 44, low ? BAD : INK, 'center', 600);
    });
    this.draw(2, list.map((a) => a.id + a.acknowledged).join(), (c, text) => {
      if (!list.length) return text('No alarms', 520, 330, 40, SOFT, 'center');
      list.forEach((a, n) => {
        const y = 76 + n * 104, words = a.message.split(' '), lines = ['']; c.font = '500 28px "IBM Plex Sans", sans-serif';
        for (const w of words) { const next = `${lines.at(-1)} ${w}`.trim(); if (c.measureText(next).width > 800) lines.push(w); else lines[lines.length - 1] = next; }
        if (!a.acknowledged) { c.fillStyle = a.severity === 'CRITICAL' ? '#f9dedd' : '#fbeed3'; c.fillRect(0, y, W, 102); } c.fillStyle = a.severity === 'CRITICAL' ? BAD : WARN; c.fillRect(0, y, 10, 102);
        text(a.time, 30, y + 51, 28, SOFT); lines.slice(0, 2).forEach((l, i, all) => text(l, 180, y + 51 + (i - (all.length - 1) / 2) * 36, 28, INK)); c.fillStyle = LINE; c.fillRect(0, y + 102, W, 2);
      });
    });
  }
  private draw(n: number, key: string, paint: (c: CanvasRenderingContext2D, text: (t: string, x: number, y: number, px: number, col: string, align?: CanvasTextAlign, weight?: number) => void) => void) {
    key += '.'; if (this.keys[n] === key) return; this.keys[n] = key; this.version++;
    const c = this.canvases[n].getContext('2d')!; c.fillStyle = '#f7f9fa'; c.fillRect(0, 0, W, H); c.textBaseline = 'middle';
    const text = (t: string, x: number, y: number, px: number, col: string, align: CanvasTextAlign = 'left', weight = 500) => { c.fillStyle = col; c.font = `${weight} ${px}px "IBM Plex Sans", sans-serif`; c.textAlign = align; c.fillText(t, x, y); };
    c.fillStyle = '#22323b'; c.fillRect(0, 0, W, 64); text(NAMES[n], 24, 34, 32, '#fff', 'left', 600); paint(c, text);
  }
}
export const consoleScreens = new ConsoleScreens();
