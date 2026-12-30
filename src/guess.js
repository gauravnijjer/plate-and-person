// The machine that labels the visitor. It looks a few times, averages what it thinks, and keeps only that until the visit ends.
// Where FairFace expects the corners of the eyes and the base of the nose, in a picture of 224 points (dlib's five points, with a quarter of padding).
const AT = [[263, .85957, .2135], [362, .64606, .22897], [33, .12058, .21373], [133, .33409, .22906], [2, .49011, .6278]].map(([i, x, y]) => [i, (.25 + x) / 1.5 * 224, (.25 + y) / 1.5 * 224]);
// The guess of race runs only on this computer, never on a public page: some laws forbid it. See the README.
import { cfg } from './config.js';
export const raceHere = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
export class Guess {
  constructor(tracker) { this.tracker = tracker; this.clear(); }
  clear() { this.n = 0; this.age = 0; this.male = 0; this.mood = {}; this.at = 0; this.boxes = {}; this.rn = 0; this.rat = 0; }
  get race() { return raceHere && cfg.race; }
  prepare() { this.prepareRace(); if (this.w || this.failed) return; try { this.w = new Worker(new URL('./guess.worker.js', import.meta.url), { type: 'module' }); } catch (e) { this.fail(e); return; } this.w.onerror = e => this.fail(e.message);
    this.w.onmessage = ({ data: m }) => { this.busy = false; if (m.failed) return this.fail(m.failed); if (m.ready) { this.ready = true; return; } if (!this.open) return; this.n++; this.age += m.age; this.male += m.male; for (const k in m.mood) this.mood[k] = (this.mood[k] || 0) + m.mood[k]; }; }
  prepareRace() { if (!this.race || this.rw || this.noRace) return; const no = e => { console.warn('No race guess', e); this.noRace = true; this.rready = false; this.rw?.terminate(); this.rw = null; };
    try { this.rw = new Worker(new URL('./race.worker.js', import.meta.url), { type: 'module' }); } catch (e) { no(e); return; } this.rw.onerror = e => no(e.message); this.rw.onmessage = ({ data: m }) => { this.rbusy = false; if (m.failed) return no(m.failed); if (m.ready) { this.rready = true; return; } if (!this.open) return; this.rn++; for (const k in m.boxes) this.boxes[k] = (this.boxes[k] || 0) + m.boxes[k]; }; }
  // Turns and scales the face the way FairFace was taught to see it.
  lookRace(now) { const L = this.tracker.points, v = this.tracker.video; if (!this.race || !this.rready || this.rbusy || !L?.[2] || this.rn >= 4 || now - this.rat < 1.1) return; this.rat = now; this.rbusy = this.open = true; const W = v.videoWidth, H = v.videoHeight, P = AT.map(([i, x, y]) => [L[i].x * W, L[i].y * H, x, y]), m = k => P.reduce((s, p) => s + p[k], 0) / P.length, [ux, uy, vx, vy] = [m(0), m(1), m(2), m(3)]; let a = 0, b = 0, d = 0;
    for (const [x, y, X, Y] of P) { const p = x - ux, q = y - uy, r = X - vx, t = Y - vy; a += p * r + q * t; b += p * t - q * r; d += p * p + q * q; } a /= d; b /= d; const c = new OffscreenCanvas(224, 224), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.setTransform(a, b, -b, a, vx - a * ux + b * uy, vy - b * ux - a * uy); g.drawImage(v, 0, 0, W, H); const face = c.transferToImageBitmap(); this.rw.postMessage({ face }, [face]); }
  get box() { return this.race && this.rn ? Object.entries(this.boxes).sort((a, b) => b[1] - a[1])[0][0].replace('_', ' ') : ''; }
  fail(e) { console.warn('No guesses', e); this.failed = true; this.ready = false; this.w?.terminate(); this.w = null; }
  // Called often while the visitor's own face is on show. Looks about once a second, six times at most.
  look(now) { this.lookRace(now); const b = this.tracker.box, v = this.tracker.video; if (!this.ready || this.busy || !b || this.n >= 6 || now - this.at < .9) return; this.at = now; this.busy = this.open = true; const W = v.videoWidth, H = v.videoHeight, s = Math.min(H, Math.max(b.w * W, b.h * H) * 1.12), x = Math.max(0, Math.min(W - s, b.x * W - s / 2)), y = Math.max(0, Math.min(H - s, b.y * H - s / 2)); createImageBitmap(v, x, y, s, s, { resizeWidth: 160, resizeHeight: 160 }).then(face => this.w?.postMessage({ face }, [face]), () => { this.busy = false; }); }
  get label() { if (!this.n) return ''; const mood = Object.entries(this.mood).sort((a, b) => b[1] - a[1])[0][0]; return `${this.male / this.n > .5 ? 'MALE' : 'FEMALE'}. AGED ${Math.round(this.age / this.n)}. ${this.box ? this.box.toUpperCase() + '. ' : ''}${mood.toUpperCase()}.`; }
}
