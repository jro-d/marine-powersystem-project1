// Keeps the walk smooth on a weak graphics card. The card itself is timed every few pictures. When a picture takes longer than it may
// for 60 a second, the picture is drawn a little coarser, just as much as needed, and sharp again as soon as there is time to spare.
import type * as THREE from 'three';

/** The time in ms that the card may take for a picture, and the coarsest it may become. */
const MAY = 12.5, COARSEST = 0.6;
interface Timer { TIME_ELAPSED_EXT: number }

export class Sharpness {
  /** Part of full sharpness, along each side. */
  value = 1;
  private gl: WebGL2RenderingContext; private timer: Timer | null; private query: WebGLQuery | null = null; private timing = false; private taken: number[] = []; private count = 0; private since = 0; private slow = 0; private quick = 0;
  constructor(private renderer: THREE.WebGLRenderer) { this.gl = renderer.getContext() as WebGL2RenderingContext; this.timer = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') as Timer | null; }

  /** Before the picture is drawn. */
  begin() {
    const { gl, timer } = this; if (!timer || this.query || ++this.count < 4) return;
    this.count = 0; this.query = gl.createQuery(); if (!this.query) return; gl.beginQuery(timer.TIME_ELAPSED_EXT, this.query); this.timing = true;
  }
  /** After it. */
  end() { if (this.timing) { this.gl.endQuery(this.timer!.TIME_ELAPSED_EXT); this.timing = false; } }
  /** Between two pictures; `dt`: seconds since the one before. */
  judge(dt: number) {
    const { gl, query } = this; if (query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) { this.taken.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(query); this.query = null; }
    if (dt > 0.25 || document.hidden) { this.taken.length = 0; return; } // loading, or in the background
    this.since += dt; if (this.timer) this.byCard(); else this.byPictures(dt);
  }
  private byCard() {
    if (this.taken.length < 5 || this.since < 0.4) return;
    const ms = this.taken.sort((a, b) => a - b)[this.taken.length >> 1]; this.taken.length = 0;
    // About a third of the time does not depend on the number of dots
    const want = this.value * Math.sqrt(Math.max(0.2, (MAY / ms - 0.33) / 0.67)), to = Math.round(Math.min(1, Math.max(COARSEST, want)) * 20) / 20;
    // Down at once; up only when it is clearly worth it, one step at a time
    if (to < this.value - 0.01) this.set(to); else if (to > this.value + 0.08 && this.since > 1.5) this.set(this.value + 0.1); else if (to === 1 && this.since > 4) this.set(1);
  }
  /** For a card that cannot be timed. */
  private byPictures(dt: number) {
    this.slow = dt > 0.021 ? this.slow + dt : Math.max(0, this.slow - dt * 2); this.quick = dt < 0.018 ? this.quick + dt : Math.max(0, this.quick - dt * 4);
    if (this.slow > 0.6) { this.slow = 0; this.quick = -20; this.set(this.value - 0.1); } else if (this.quick > 6) { this.quick = 0; this.set(this.value + 0.1); }
  }
  private set(to: number) { to = Math.min(1, Math.max(COARSEST, to)); if (Math.abs(to - this.value) < 0.01) return; this.since = 0; this.taken.length = 0; this.value = to; this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * to); }
}
