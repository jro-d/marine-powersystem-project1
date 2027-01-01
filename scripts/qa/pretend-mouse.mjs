/** Runs in the page before anything else: capturing the mouse only seems to happen. For `addInitScript`; see no-mouse.ts. */
export function pretendMouse() {
  let held = null; const tell = () => setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')));
  Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => held });
  Element.prototype.requestPointerLock = function () { held = this; tell(); return Promise.resolve(); };
  Document.prototype.exitPointerLock = () => { if (held) { held = null; tell(); } };
}
