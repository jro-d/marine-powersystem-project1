// The live screens of the bridge. Each is one canvas, shared by the ship and the details panel. Drawn in units of 600 x 400.
import { bridge, round360, turnTo, type BridgeData, type Contact, type ScreenId } from './core/bridge';
import { sliding } from './core/walk';
import { BULKHEADS, ENGINE, PASS, SHAFT, WATERTIGHT } from './core/walk-ship';

const W = 600, H = 400, SHARP = 1.4, MILE = 1852, RAD = Math.PI / 180, FONT = '"IBM Plex Sans", Arial, sans-serif';
export const screens = {} as Record<ScreenId, HTMLCanvasElement>;
/** Counts the drawings of each screen, so that a texture is sent to the graphics card only when it changed. */
export const drawn: Partial<Record<ScreenId, number>> = {};
export function screenOf(id: ScreenId) {
  if (!screens[id]) { const c = document.createElement('canvas'); c.width = W * SHARP; c.height = H * SHARP; c.className = 'bridge-screen'; screens[id] = c; }
  return screens[id];
}
type G = CanvasRenderingContext2D;
const text = (g: G, t: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', weight = 500) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); };
const deg = (a: number) => String(Math.round(round360(a)) % 360).padStart(3, '0') + '°';
const random = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const rows = (g: G, x: number, y: number, step: number, list: [string, string][], dim: string, bright: string, right = 588) => list.forEach(([a, b], i) => { text(g, a, x, y + i * step, 15, dim); text(g, b, right, y + i * step, 19, bright, 'right', 600); });
/** North-up place on the picture of something that lies `x` ahead and `z` to starboard on the first course. */
const northUp = (x: number, z: number, perMetre: number): [number, number] => { const a = bridge.base * RAD; return [(x * Math.sin(a) + z * Math.cos(a)) * perMetre, (-x * Math.cos(a) + z * Math.sin(a)) * perMetre]; };
const shipShape = (g: G, x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x + r * 0.5, y); g.arc(x, y, r * 0.5, 0, 7); g.stroke(); };
function triangle(g: G, x: number, y: number, course: number, color: string) {
  g.save(); g.translate(x, y); g.rotate(course * RAD); g.strokeStyle = color; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, -13); g.lineTo(8, 9); g.lineTo(-8, 9); g.closePath(); g.moveTo(0, -13); g.lineTo(0, -38); g.stroke(); g.restore();
}
const otherCourse = () => round360(bridge.base + 180);

/** One turn of the scanner in 2.5 seconds. */
export const sweepAt = (time: number) => (time / 2.5 % 1) * 360;
function radar(g: G, d: BridgeData, long: boolean) {
  const cx = 200, cy = 200, R = 184, miles = bridge.port ? 1.5 : 6, per = R / (miles * MILE), sweep = sweepAt(performance.now() / 1000 + (long ? 1.1 : 0));
  g.fillStyle = '#071a14'; g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); g.fillStyle = '#020c09'; g.fillRect(0, 0, 400, 400);
  const glow = g.createConicGradient((sweep - 90) * RAD, cx, cy); glow.addColorStop(0, 'rgba(60,220,140,0)'); glow.addColorStop(0.8, 'rgba(60,220,140,0)'); glow.addColorStop(1, 'rgba(60,220,140,.34)'); g.fillStyle = glow; g.fillRect(0, 0, 400, 400);
  /** An echo is bright just after the beam passed it, and fades until the next turn. */
  const echo = (x: number, y: number, r: number, wide = 0) => { const a = Math.atan2(x, -y) / RAD, age = round360(sweep - a) / 360; g.fillStyle = `rgba(244,212,80,${(1 - age * 0.62).toFixed(2)})`; g.save(); g.translate(cx + x, cy + y); g.rotate(a * RAD); g.beginPath(); g.ellipse(0, 0, r + wide, r, 0, 0, 7); g.fill(); g.restore(); };
  if (bridge.port && d.land) {
    // The edge of the land that faces the ship
    for (const l of d.land) for (const ring of [l.outer, ...l.holes]) for (let i = 0; i + 3 < ring.length; i += 2) {
      const ax = ring[i] - 200, az = ring[i + 1], bx = ring[i + 2] - 200, bz = ring[i + 3], n = Math.min(24, Math.ceil(Math.hypot(bx - ax, bz - az) / 45));
      for (let k = 0; k < n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; if (Math.hypot(x, z) * per > R) continue; const [px, py] = northUp(x, z, per); echo(px, py, 2 + random(i + k) * 1.8, long ? 2.4 : 0.8); }
    }
  } else for (const c of d.contacts) {
    if (c.kind === 'land') { for (let k = 0; k < 26; k++) { const a = (k / 25 - 0.5) * 2.6 + Math.atan2(-c.z, -c.x), r = c.size * (0.42 + 0.12 * random(c.id * 40 + k)), [px, py] = northUp(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, per); if (Math.hypot(px, py) < R + 6) echo(px, py, 3 + random(k + c.id) * 2.5, long ? 4 : 2); } }
    else { const [px, py] = northUp(c.x, c.z, per); echo(px, py, c.kind === 'ship' ? 4 : 2.6, long ? 3.4 : 1.6); }
  }
  // Echoes of the waves close to the ship
  if (!bridge.port) for (let i = 0; i < (long ? 14 : 34); i++) { const a = random(i + Math.floor(performance.now() / 2500)) * 360, r = 5 + random(i * 3.3) ** 2 * 26; echo(r * Math.sin(a * RAD), -r * Math.cos(a * RAD), 0.9); }
  g.strokeStyle = 'rgba(70,170,120,.55)'; g.lineWidth = 1; for (let i = 1; i < 3; i++) { g.beginPath(); g.arc(cx, cy, R * i / 3, 0, 7); g.stroke(); }
  g.strokeStyle = '#7fe0b0'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + R * Math.sin(sweep * RAD), cy - R * Math.cos(sweep * RAD)); g.stroke();
  g.strokeStyle = '#e7f5ee'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + R * Math.sin(bridge.heading * RAD), cy - R * Math.cos(bridge.heading * RAD)); g.stroke();
  if (!bridge.port && d.works('b-ais')) { const [x, y] = northUp(bridge.other.x, bridge.other.z, per); if (Math.hypot(x, y) < R) { triangle(g, cx + x, cy + y, otherCourse(), '#63e08d'); text(g, bridge.other.name, cx + x + (x > 60 ? -14 : 14), cy + y + 20, 15, '#9df0b9', x > 60 ? 'right' : 'left', 600); } }
  g.restore();
  g.strokeStyle = '#3f9b72'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, 7); for (let a = 0; a < 360; a += 10) { const l = a % 30 ? 5 : 11; g.moveTo(cx + R * Math.sin(a * RAD), cy - R * Math.cos(a * RAD)); g.lineTo(cx + (R + l) * Math.sin(a * RAD), cy - (R + l) * Math.cos(a * RAD)); } g.stroke();
  g.fillStyle = '#0c241c'; g.fillRect(402, 0, 198, H); const s = bridge.otherSeen, dim = '#7fb39b', bright = '#e7f5ee';
  text(g, long ? 'Radar 2, 10 cm' : 'Radar 1, 3 cm', 414, 24, 18, bright, 'left', 600);
  rows(g, 414, 60, 28, [['Range', `${miles} miles`], ['Rings', `${miles / 3} miles`], ['Heading', deg(bridge.heading)], ['Speed', `${bridge.kn.toFixed(1)} kn`]], dim, bright);
  g.fillStyle = '#12362a'; g.fillRect(410, 182, 182, 206);
  if (bridge.port) { text(g, 'Alongside', 420, 206, 17, bright, 'left', 600); text(g, 'Echoes: quays', 420, 236, 15, dim); text(g, 'and breakwaters', 420, 258, 15, dim); }
  else { text(g, bridge.other.name, 420, 204, 17, '#9df0b9', 'left', 600); rows(g, 420, 238, 30, [['Distance', `${s.range.toFixed(1)} mi`], ['Bearing', deg(s.bearing)], ['Speed', `${bridge.other.kn} kn`], ['Will pass at', `${s.cpa.toFixed(1)} mi`], ['In', s.minutes ? `${s.minutes.toFixed(0)} min` : 'passed']], dim, bright, 584); }
}
function chart(g: G, d: BridgeData) {
  const w = 410, cx = w / 2, cy = H / 2, miles = bridge.port ? 1.4 : 6, per = 190 / (miles * MILE);
  g.save(); g.beginPath(); g.rect(0, 0, w, H); g.clip(); g.fillStyle = '#d8ebf4'; g.fillRect(0, 0, w, H);
  const land = (path: () => void) => { g.beginPath(); path(); g.fillStyle = '#efdf9f'; g.strokeStyle = '#6d6a55'; g.lineWidth = 1.4; g.fill('evenodd'); g.stroke(); };
  if (bridge.port) { g.fillStyle = '#b7d9ea'; g.fillRect(0, 0, w, H); if (d.land) for (const l of d.land) land(() => { for (const ring of [l.outer, ...l.holes]) { for (let i = 0; i < ring.length; i += 2) { const [x, y] = northUp(ring[i] - 200, ring[i + 1], per); if (i) g.lineTo(cx + x, cy + y); else g.moveTo(cx + x, cy + y); } g.closePath(); } }); }
  else {
    // Shallower water round the islands, then the islands
    for (const grow of [2.1, 1.55, 1]) for (const c of d.contacts) if (c.kind === 'land') { const [x, y] = northUp(c.x, c.z, per), path = () => { for (let k = 0; k < 30; k++) { const a = k / 30 * Math.PI * 2, r = c.size * per * (0.44 + 0.1 * Math.sin(a * 3 + c.id) + 0.05 * Math.sin(a * 7 + c.id * 2)) * grow; if (k) g.lineTo(cx + x + r * Math.cos(a), cy + y + r * 0.8 * Math.sin(a)); else g.moveTo(cx + x + r, cy + y); } g.closePath(); }; if (grow === 1) land(path); else { g.beginPath(); path(); g.fillStyle = grow > 2 ? '#c4e0ee' : '#a9d2e6'; g.fill(); g.strokeStyle = '#7fa9bf'; g.lineWidth = 1; g.stroke(); } }
    // Depths in metres drift past with the ship
    const past = (bridge.time * bridge.kn * 0.5144) % (MILE * 2); for (let i = -4; i <= 4; i++) for (let k = -3; k <= 3; k++) { const [x, y] = northUp(i * 2 * MILE - past, (k + (i & 1) / 2) * 2 * MILE, per); text(g, String(38 + Math.round(random(i * 7 + k) * 12)), cx + x, cy + y, 13, '#5f8396', 'center'); }
    const h = bridge.course * RAD, a = bridge.base * RAD; g.strokeStyle = '#d23a2e'; g.lineWidth = 2.4; g.setLineDash([9, 5]); g.beginPath(); g.moveTo(cx - 300 * Math.sin(a), cy + 300 * Math.cos(a)); g.lineTo(cx, cy); g.lineTo(cx + 300 * Math.sin(h), cy - 300 * Math.cos(h)); g.stroke(); g.setLineDash([]);
  }
  g.strokeStyle = '#14222a'; g.lineWidth = 2; const h = bridge.heading * RAD;
  if (bridge.port) { g.save(); g.translate(cx, cy); g.rotate(h); g.fillStyle = '#14222a'; const l = 200 * per, b = 30 * per; g.beginPath(); g.moveTo(0, -l); g.lineTo(b, -l * 0.8); g.lineTo(b, l); g.lineTo(-b, l); g.lineTo(-b, -l * 0.8); g.fill(); g.restore(); }
  else { shipShape(g, cx, cy, 11); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 60 * Math.sin(h), cy - 60 * Math.cos(h)); g.stroke(); }
  if (!bridge.port && d.works('b-ais')) { const [x, y] = northUp(bridge.other.x, bridge.other.z, per); triangle(g, cx + x, cy + y, otherCourse(), '#177a3c'); text(g, bridge.other.name, cx + x + (x > 60 ? -14 : 14), cy + y + 20, 15, '#145c30', x > 60 ? 'right' : 'left', 600); }
  text(g, 'N', 22, 40, 18, '#14222a', 'center', 600); g.beginPath(); g.moveTo(22, 28); g.lineTo(22, 10); g.moveTo(16, 18); g.lineTo(22, 10); g.lineTo(28, 18); g.stroke();
  g.restore(); g.fillStyle = '#e9eef0'; g.fillRect(w, 0, W - w, H); g.fillStyle = '#b8c3c8'; g.fillRect(w, 0, 2, H);
  text(g, 'Electronic chart', w + 14, 24, 18, '#16242b', 'left', 600);
  rows(g, w + 14, 62, 30, [['Heading', deg(bridge.heading)], ['Course set', bridge.port ? 'none' : deg(bridge.course)], ['Speed', `${bridge.kn.toFixed(1)} kn`], ['Water depth', `${bridge.depth.toFixed(0)} m`], ['Under keel', `${bridge.underKeel.toFixed(0)} m`]], '#4b5a63', '#16242b');
  g.fillStyle = '#d5dde0'; g.fillRect(w + 10, 232, W - w - 20, 156); text(g, bridge.port ? 'In port' : 'Route', w + 20, 252, 16, '#16242b', 'left', 600);
  (bridge.port ? ['The ship lies', 'at its berth.'] : ['Depths in metres.', 'Sand yellow: land.', 'The chart area is', 'made up.']).forEach((t, i) => text(g, t, w + 20, 282 + i * 25, 15, '#33424a'));
}
function dial(g: G, x: number, y: number, r: number, value: number, max: number, color: string) {
  g.lineWidth = 12; g.lineCap = 'butt'; g.strokeStyle = '#28424f'; g.beginPath(); g.arc(x, y, r, Math.PI * 0.8, Math.PI * 2.2); g.stroke(); g.strokeStyle = color; g.beginPath(); g.arc(x, y, r, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * Math.max(0, Math.min(1, value / max)))); g.stroke();
}
function rudderBar(g: G, x: number, y: number, w: number, dim: string, bright: string) {
  const at = (v: number) => x + w / 2 + v / 35 * w / 2; g.fillStyle = '#28424f'; g.fillRect(x, y, w, 14); g.fillStyle = bridge.rudder < 0 ? '#e0584a' : '#3fbf74'; g.fillRect(Math.min(at(0), at(bridge.rudder)), y, Math.abs(at(bridge.rudder) - at(0)), 14);
  g.fillStyle = bright; g.fillRect(at(0) - 1, y - 6, 2, 26); g.beginPath(); g.moveTo(at(bridge.rudder), y + 14); g.lineTo(at(bridge.rudder) - 8, y + 28); g.lineTo(at(bridge.rudder) + 8, y + 28); g.fill(); for (const v of [-35, -20, 20, 35]) text(g, String(Math.abs(v)), at(v), y - 12, 14, dim, v === -35 ? 'left' : v === 35 ? 'right' : 'center');
}
const side = (v: number) => Math.abs(v) < 0.5 ? 'amidships' : `${Math.abs(v).toFixed(0)}° to ${v < 0 ? 'port' : 'starboard'}`;
function conning(g: G, d: BridgeData) {
  const dim = '#8fb0bf', bright = '#eaf4f8'; g.fillStyle = '#0f1d25'; g.fillRect(0, 0, W, H); g.fillStyle = '#1a303b'; g.fillRect(0, 0, W, 40); text(g, 'Ship data', 16, 21, 19, bright, 'left', 600);
  text(g, 'Heading', 20, 66, 16, dim); text(g, deg(bridge.heading), 20, 104, 50, bright, 'left', 600); text(g, 'Speed, knots', 200, 66, 16, dim); text(g, bridge.kn.toFixed(1), 200, 104, 50, bright, 'left', 600);
  text(g, 'Water under the keel', 380, 66, 16, dim); text(g, d.works('b-echo') ? `${bridge.underKeel.toFixed(1)} m` : 'no signal', 380, 104, d.works('b-echo') ? 50 : 30, bright, 'left', 600);
  g.fillStyle = '#28424f'; g.fillRect(16, 146, W - 32, 1.5); (['Port engine', 'Starboard engine'] as const).forEach((t, i) => { const x = 90 + i * 168; dial(g, x, 230, 52, d.rpm[i], 85, '#4fb4e8'); text(g, String(Math.round(d.rpm[i])), x, 226, 32, bright, 'center', 600); text(g, 'rpm', x, 252, 15, dim, 'center'); text(g, t, x, 294, 16, dim, 'center'); });
  const wind = bridge.wind, x = 480, yy = 220, a = (wind.angle - 90) * RAD; g.strokeStyle = '#28424f'; g.lineWidth = 3; g.beginPath(); g.arc(x, yy, 52, 0, 7); g.stroke(); g.strokeStyle = '#8fb0bf'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, yy - 24); g.quadraticCurveTo(x + 14, yy - 8, x + 9, yy + 24); g.lineTo(x - 9, yy + 24); g.quadraticCurveTo(x - 14, yy - 8, x, yy - 24); g.stroke();
  g.save(); g.translate(x + 52 * Math.cos(a), yy + 52 * Math.sin(a)); g.rotate(a); g.fillStyle = '#f0c44a'; g.beginPath(); g.moveTo(-18, 0); g.lineTo(9, -11); g.lineTo(9, 11); g.fill(); g.restore(); text(g, d.works('b-wind') ? `Wind on board ${wind.kn.toFixed(0)} kn` : 'Wind: no signal', x, 294, 16, dim, 'center');
  text(g, `Rudder ${side(bridge.rudder)}`, 20, 334, 17, bright); text(g, `Turning ${Math.abs(bridge.rate * 60).toFixed(0)}° a minute`, W - 20, 334, 17, dim, 'right'); rudderBar(g, 60, 362, W - 120, 'transparent', bright);
}
function pilot(g: G) {
  const dim = '#8fb0bf', bright = '#eaf4f8'; g.fillStyle = '#0f1d25'; g.fillRect(0, 0, W, H); g.fillStyle = '#1a303b'; g.fillRect(0, 0, W, 44); text(g, 'Autopilot', 16, 23, 22, bright, 'left', 600);
  const on = !bridge.port && bridge.kn >= 1; g.fillStyle = on ? '#2f8f4e' : '#4b5a63'; g.fillRect(470, 8, 116, 28); text(g, on ? 'Automatic' : 'Waiting', 528, 23, 18, '#fff', 'center', 600);
  // A strip of the compass, with the heading in the middle and the course marked on it
  const per = 13, cx = W / 2; g.save(); g.beginPath(); g.rect(20, 58, W - 40, 84); g.clip(); g.fillStyle = '#f2f4f1'; g.fillRect(20, 58, W - 40, 84);
  for (let a = Math.floor(bridge.heading) - 23; a <= bridge.heading + 23; a++) { const x = cx + (a - bridge.heading) * per, big = a % 10 === 0; g.fillStyle = '#16242b'; g.fillRect(x - 1, 58, big ? 3 : 1.5, big ? 26 : a % 5 ? 11 : 18); if (big) text(g, deg(a), x, 104, 26, '#16242b', 'center', 600); }
  const cx2 = cx + turnTo(bridge.course - bridge.heading) * per; g.fillStyle = '#d23a2e'; g.beginPath(); g.moveTo(cx2, 122); g.lineTo(cx2 - 11, 142); g.lineTo(cx2 + 11, 142); g.fill(); g.restore(); g.fillStyle = '#e98a15'; g.fillRect(cx - 1.5, 52, 3, 94);
  text(g, 'Heading', 30, 176, 19, dim); text(g, `${round360(bridge.heading).toFixed(1)}°`, 30, 222, 56, bright, 'left', 600); text(g, 'Course set', 330, 176, 19, dim); text(g, deg(bridge.course), 330, 222, 56, '#ff9e93', 'left', 600);
  text(g, `Rudder ${side(bridge.rudder)}`, 30, 292, 22, bright); rudderBar(g, 30, 340, W - 60, dim, bright);
}
const HISTORY: number[] = Array.from({ length: 142 }, (_, i) => 26.5 + 5 * Math.sin((i - 142) * 0.25 * 0.045) + 1.6 * Math.sin((i - 142) * 0.25 * 0.17)); let last = 0;
/** Notes the depth a few times a second, for the picture of the echo sounder. */
export function noteDepth() { if (bridge.time - last < 0.25 && bridge.time >= last) return; last = bridge.time; HISTORY.push(bridge.underKeel); if (HISTORY.length > 142) HISTORY.shift(); }
function echo(g: G) {
  const x0 = 20, x1 = 446, y0 = 54, y1 = 384, max = 60, yOf = (v: number) => y0 + v / max * (y1 - y0); g.fillStyle = '#0b1620'; g.fillRect(0, 0, W, H); text(g, 'Echo sounder', 16, 26, 20, '#eaf4f8', 'left', 600);
  g.fillStyle = '#0c2d44'; g.fillRect(x0, y0, x1 - x0, y1 - y0); HISTORY.forEach((v, i) => { const x = x1 - (HISTORY.length - i) * 3, y = yOf(v), n = random(i + Math.floor(bridge.time)) * 5; g.fillStyle = '#c9542e'; g.fillRect(x, y, 3.4, 9 + n); g.fillStyle = '#e8b04a'; g.fillRect(x, y + 9 + n, 3.4, 16 + n * 2); g.fillStyle = '#5d6b3c'; g.fillRect(x, y + 25 + n * 3, 3.4, Math.max(0, y1 - y - 25 - n * 3)); });
  g.strokeStyle = 'rgba(200,225,240,.25)'; g.lineWidth = 1; for (let v = 0; v <= max; v += 20) { g.beginPath(); g.moveTo(x0, yOf(v)); g.lineTo(x1, yOf(v)); g.stroke(); text(g, `${v} m`, x0 + 6, yOf(v) + 12, 15, '#a9c8dc'); }
  text(g, 'Under the keel', 462, 80, 16, '#8fb0bf'); text(g, bridge.underKeel.toFixed(1), 462, 122, 46, '#eaf4f8', 'left', 600); text(g, 'metres', 462, 156, 16, '#8fb0bf');
  text(g, 'Echo after', 462, 220, 16, '#8fb0bf'); text(g, (bridge.underKeel * 2 / 1500).toFixed(3), 462, 256, 34, '#eaf4f8', 'left', 600); text(g, 'seconds', 462, 286, 16, '#8fb0bf');
}
function ais(g: G, d: BridgeData) {
  const dim = '#8fb0bf', bright = '#eaf4f8'; g.fillStyle = '#0f1d25'; g.fillRect(0, 0, W, H); g.fillStyle = '#1a303b'; g.fillRect(0, 0, W, 44); text(g, 'Ships nearby (AIS)', 16, 23, 21, bright, 'left', 600);
  [['Name', 20], ['Distance', 290], ['Bearing', 410], ['Speed', 520]].forEach(([t, x]) => text(g, t as string, x as number, 72, 17, dim)); g.fillStyle = '#28424f'; g.fillRect(16, 90, W - 32, 2);
  if (bridge.port) text(g, 'The ship lies in port.', 20, 122, 20, bright);
  else { const s = bridge.otherSeen; g.fillStyle = '#1b4a33'; g.fillRect(12, 100, W - 24, 44); text(g, bridge.other.name, 20, 123, 22, '#9df0b9', 'left', 600); [[`${s.range.toFixed(1)} mi`, 290], [deg(s.bearing), 410], [`${bridge.other.kn} kn`, 520]].forEach(([t, x]) => text(g, t as string, x as number, 123, 21, bright, 'left', 600)); const n = d.contacts.filter((c) => c.kind === 'boat').length; text(g, `The radar also sees ${n} small boats. They send no data.`, 20, 176, 18, dim); }
  text(g, 'This ship sends', 20, 250, 17, dim); g.fillStyle = '#28424f'; g.fillRect(16, 268, W - 32, 2); [['Heading', deg(bridge.heading)], ['Speed', `${bridge.kn.toFixed(1)} kn`], ['Status', bridge.port ? 'Moored' : bridge.lights === 'anchor' ? 'At anchor' : 'Under way using engine']].forEach(([a, b], i) => { text(g, a, 20, 296 + i * 34, 18, dim); text(g, b, 160, 296 + i * 34, 21, bright, 'left', 600); });
}
/** The ship from above, wider than she is, with her watertight bulkheads and a lamp for each door. */
function doors(g: G) {
  const X = (m: number) => 26 + m * 1.37, mid = 178, Z = (m: number) => mid + m * 2.7, dim = '#8fb0bf', bright = '#eaf4f8', open = WATERTIGHT.filter((d) => d.open > 0), moving = WATERTIGHT.some((d) => d.open > 0 && !d.want);
  g.fillStyle = '#0f1d25'; g.fillRect(0, 0, W, H); g.fillStyle = '#1a303b'; g.fillRect(0, 0, W, 44); text(g, 'Watertight doors', 16, 23, 21, bright, 'left', 600);
  const hull = new Path2D(); hull.moveTo(X(2), Z(-22)); hull.quadraticCurveTo(X(20), Z(-32), X(60), Z(-32)); hull.lineTo(X(310), Z(-32)); hull.quadraticCurveTo(X(376), Z(-26), X(398), Z(0)); hull.quadraticCurveTo(X(376), Z(26), X(310), Z(32)); hull.lineTo(X(60), Z(32)); hull.quadraticCurveTo(X(20), Z(32), X(2), Z(22)); hull.closePath();
  g.fillStyle = '#14303d'; g.fill(hull); g.save(); g.clip(hull); g.fillStyle = '#1f4657'; g.fillRect(X(ENGINE.aft), Z(-32), X(ENGINE.fore) - X(ENGINE.aft), Z(32) - Z(-32)); g.strokeStyle = '#6f95a5'; g.lineWidth = 2; for (const x of BULKHEADS) { g.beginPath(); g.moveTo(X(x), 60); g.lineTo(X(x), 300); g.stroke(); } g.restore(); g.strokeStyle = '#a9c8d6'; g.lineWidth = 2.4; g.stroke(hull);
  g.fillStyle = '#33637a'; for (const s of [-1, 1]) { g.fillRect(X(PASS.x0), Z(s * 25) - 4, X(PASS.x1) - X(PASS.x0), 8); g.fillRect(X(SHAFT.aft), Z(s * 10) - 4, X(SHAFT.fore) - X(SHAFT.aft), 8); }
  text(g, 'Engine', X((ENGINE.aft + ENGINE.fore) / 2), mid - 10, 18, bright, 'center'); text(g, 'room', X((ENGINE.aft + ENGINE.fore) / 2), mid + 10, 18, bright, 'center'); text(g, 'Stern', 20, 66, 17, dim); text(g, 'Bow', W - 20, 66, 17, dim, 'right');
  for (const d of WATERTIGHT) { const x = X(d.at), y = Z(Math.sign(d.mid) * (Math.abs(d.mid) > 20 ? 25 : 10)), on = d.open <= 0 ? '#2fd07f' : d.open >= 1 && d.want ? '#ff5a4a' : '#ffb52e'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fillStyle = on; g.fill(); g.strokeStyle = '#07131a'; g.lineWidth = 2; g.stroke(); text(g, String(d.no), x, y + 1, 13, '#07131a', 'center', 700); }
  g.fillStyle = '#28424f'; g.fillRect(16, 292, W - 32, 2); const names = open.map((d) => d.no).join(', ');
  text(g, open.length ? `${moving ? 'Closing' : 'Open'}: ${open.length > 1 ? 'doors' : 'door'} ${names}` : 'All 14 doors are closed', 20, 322, 25, open.length ? moving ? '#ffb52e' : '#ff7a6c' : '#7fe8ae', 'left', 600);
  text(g, sliding.stay ? 'A door stays open until somebody closes it' : 'A door closes by itself behind people', 20, 360, 18, dim);
}
/** The device that a screen belongs to; without its power, the screen is dark. */
const OWNER: Record<ScreenId, string> = { radar: 'b-radar', radarS: 'b-radar', chart: 'b-ecdis', conning: 'b-console', pilot: 'b-autopilot', echo: 'b-echo', ais: 'b-ais', doors: 'b-doors' };
const dark = new Set<ScreenId>();
export function drawScreen(id: ScreenId, d: BridgeData) {
  const c = screenOf(id), g = c.getContext('2d')!;
  if (!d.works(OWNER[id])) { if (!dark.has(id)) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#07090a'; g.fillRect(0, 0, c.width, c.height); dark.add(id); drawn[id] = (drawn[id] ?? 0) + 1; } return; }
  dark.delete(id); g.setTransform(SHARP, 0, 0, SHARP, 0, 0);
  if (id === 'radar') radar(g, d, false); else if (id === 'radarS') radar(g, d, true); else if (id === 'chart') chart(g, d); else if (id === 'conning') conning(g, d); else if (id === 'pilot') pilot(g); else if (id === 'echo') echo(g); else if (id === 'doors') doors(g); else ais(g, d);
  drawn[id] = (drawn[id] ?? 0) + 1;
}
export const isDark = (id: ScreenId) => dark.has(id);
/** Contacts of the radar: the sea around the ship and the other ship. */
export const withOther = (list: Contact[]): Contact[] => [...list, { kind: 'ship', x: bridge.other.x, z: bridge.other.z, size: 200, id: 99 }];
