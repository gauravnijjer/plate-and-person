// The machine that labels the visitor. It looks a few times, averages what it thinks, and keeps only that until the visit ends.
export class Guess {
  constructor(tracker) { this.tracker = tracker; this.clear(); }
  clear() { this.n = 0; this.age = 0; this.male = 0; this.mood = {}; this.at = 0; }
  prepare() { if (this.w || this.failed) return; try { this.w = new Worker(new URL('./guess.worker.js', import.meta.url), { type: 'module' }); } catch (e) { this.fail(e); return; } this.w.onerror = e => this.fail(e.message);
    this.w.onmessage = ({ data: m }) => { this.busy = false; if (m.failed) return this.fail(m.failed); if (m.ready) { this.ready = true; return; } if (!this.open) return; this.n++; this.age += m.age; this.male += m.male; for (const k in m.mood) this.mood[k] = (this.mood[k] || 0) + m.mood[k]; }; }
  fail(e) { console.warn('No guesses', e); this.failed = true; this.ready = false; this.w?.terminate(); this.w = null; }
  // Called often while the visitor's own face is on show. Looks about once a second, six times at most.
  look(now) { const b = this.tracker.box, v = this.tracker.video; if (!this.ready || this.busy || !b || this.n >= 6 || now - this.at < .9) return; this.at = now; this.busy = this.open = true; const W = v.videoWidth, H = v.videoHeight, s = Math.min(H, Math.max(b.w * W, b.h * H) * 1.12), x = Math.max(0, Math.min(W - s, b.x * W - s / 2)), y = Math.max(0, Math.min(H - s, b.y * H - s / 2)); createImageBitmap(v, x, y, s, s, { resizeWidth: 160, resizeHeight: 160 }).then(face => this.w?.postMessage({ face }, [face]), () => { this.busy = false; }); }
  get label() { if (!this.n) return ''; const mood = Object.entries(this.mood).sort((a, b) => b[1] - a[1])[0][0]; return `${this.male / this.n > .5 ? 'MALE' : 'FEMALE'}. AGED ${Math.round(this.age / this.n)}. ${mood.toUpperCase()}.`; }
}
