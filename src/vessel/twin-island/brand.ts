// The ship's colours and mark. GCC stands for Gemini, ChatGPT and Claude, the three AI tools this simulator was built with;
// the palette takes its colours from theirs.
export const NAME = 'GCC';
export const COLOR = {
  space: 0x0a1128, blue: 0x1b6ef3, violet: 0x9b51e0, magenta: 0xec4899, cyan: 0x38bdf8,
  green: 0x10a37f, forest: 0x0b6b52, mint: 0x55d4b2, charcoal: 0x1e1f20, slate: 0x2d3748, white: 0xf7f7f8,
  terracotta: 0xcc5a37, rust: 0xe27d56, ochre: 0xd99b58, cream: 0xfbf7f0, parchment: 0xe9dcc9, rose: 0xf1a990
};
/** Topsides in Claude's orange over an ordinary rust red bottom; the pilot boat keeps a steel blue. */
export const HULL_ORANGE = COLOR.terracotta, RUST_RED = 0x7a2a20, BOAT_BLUE = 0x2c557f;
export const css = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** The mark: a three-bladed propeller, one blade for each tool, on a cream disc. */
export function drawLogo(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.save(); g.translate(x, y); g.scale(r, r);
  g.fillStyle = css(COLOR.cream); g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill();
  g.strokeStyle = css(COLOR.space); g.lineWidth = 0.05; g.beginPath(); g.arc(0, 0, 0.92, 0, 7); g.stroke();
  [COLOR.blue, COLOR.green, COLOR.terracotta].forEach((c, i) => {
    g.save(); g.rotate(i * Math.PI * 2 / 3); g.fillStyle = css(c);
    g.beginPath(); g.moveTo(-0.13, -0.04); g.bezierCurveTo(-0.2, -0.3, -0.5, -0.42, -0.4, -0.68); g.bezierCurveTo(-0.3, -0.9, 0.2, -0.88, 0.38, -0.64); g.bezierCurveTo(0.52, -0.44, 0.2, -0.3, 0.13, -0.04); g.closePath(); g.fill(); g.restore();
  });
  g.fillStyle = css(COLOR.space); g.beginPath(); g.arc(0, 0, 0.17, 0, 7); g.fill(); g.restore();
}
