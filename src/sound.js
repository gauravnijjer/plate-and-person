// The soundtrack: a low hum made here, note by note, so there are no recordings and nothing to download.
import { cfg, setCfg, onChange } from './config.js';

// How open the sound is in each part of the visit: [brightness Hz, body, breath, voices].
const MOODS = { intro: [420, .8, .7, .55], sea: [300, .75, 1, .35], mirror: [340, .85, .6, .45], dissolve: [900, 1, .9, .8], prompts: [620, .9, .5, .6], context: [480, .95, .5, .5], back: [900, 1, .9, .9], ask: [340, .8, .6, .35], more: [420, .8, .8, .5], record: [260, 1, .35, .2], turn: [1100, .95, .8, 1], depart: [420, .7, 1, .5], reading: [220, .4, .4, .12] };
const NOTES = { low: [110, 146.83, 164.81, 220], open: [164.81, 220, 246.94, 293.66, 329.63] };

export function compose(ctx, out) {
  const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
  const slow = (param, hz, depth) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = hz; a.gain.value = depth; o.connect(a).connect(param); o.start(); };
  const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -12; limit.ratio.value = 12; limit.attack.value = .01; limit.release.value = .4; limit.connect(out);
  // A large dark room.
  const len = ctx.sampleRate * 6 | 0, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < len; i++) { const t = i / len; y += ((Math.random() * 2 - 1) - y) * (.5 - .42 * t); d[i] = y * Math.pow(1 - t, 2.6) * Math.min(1, i / 900); } }
  const room = ctx.createConvolver(); room.buffer = ir; const wet = g(.8, limit); room.connect(wet);
  const dry = g(.6, limit), send = g(.55, room), bus = g(1, dry); bus.connect(send);
  const cut = ctx.createBiquadFilter(); cut.type = 'lowpass'; cut.frequency.value = 200; cut.Q.value = .4; const body = g(0, bus); cut.connect(body); slow(cut.frequency, .031, 60);
  // The hum: A and its fifth, each a slightly mistuned pair so that they beat slowly against each other.
  for (const [f, v, type, pan] of [[55, .30, 'sine', 0], [55.09, .17, 'sawtooth', -.4], [54.93, .17, 'sawtooth', .4], [82.41, .11, 'sawtooth', -.25], [82.5, .1, 'triangle', .25], [110.12, .15, 'triangle', .1], [164.9, .06, 'triangle', -.5], [220.3, .035, 'triangle', .5]]) {
    const o = ctx.createOscillator(), p = ctx.createStereoPanner(), a = g(v, p); o.type = type; o.frequency.value = f; p.pan.value = pan; p.connect(cut); o.connect(a); slow(a.gain, .02 + Math.random() * .05, v * .35); slow(o.detune, .013 + Math.random() * .03, 4); o.start(); }
  // Breath: soft air that rises and falls.
  const nb = ctx.createBuffer(1, ctx.sampleRate * 8 | 0, ctx.sampleRate), nd = nb.getChannelData(0); let b0 = 0, b1 = 0; for (let i = 0; i < nd.length; i++) { const w = Math.random() * 2 - 1; b0 = .985 * b0 + .08 * w; b1 = .9 * b1 + .1 * w; nd[i] = (b0 + b1) * .4; }
  for (let i = 0; i < 4000; i++) { const k = i / 4000; nd[nd.length - 4000 + i] = nd[nd.length - 4000 + i] * (1 - k) + nd[i] * k; }
  const air = ctx.createBufferSource(), band = ctx.createBiquadFilter(); air.buffer = nb; air.loop = true; air.loopStart = 4000 / ctx.sampleRate; band.type = 'bandpass'; band.frequency.value = 420; band.Q.value = .6; const breath = g(0, bus), tide = g(.05, breath); air.connect(band).connect(tide); slow(tide.gain, .11, .035); slow(band.frequency, .047, 160); air.start();
  const voices = g(0, bus), hiss = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  // Now and then one long, soft note, like someone humming in another room.
  const hum = (f, at, dur) => { const e = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = Math.random() * 1.2 - .6; e.connect(p).connect(voices); e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(.085, at + dur * .4); e.gain.linearRampToValueAtTime(0, at + dur);
    for (const [m, v] of [[1, 1], [1.004, .6], [2, .18]]) { const o = ctx.createOscillator(), a = g(v, e); o.type = m === 2 ? 'sine' : 'triangle'; o.frequency.value = f * m; slow(o.detune, .2 + Math.random() * .1, 5); o.connect(a); o.start(at); o.stop(at + dur + .1); } };
  let mood = 'sea';
  const set = (name, over = 4) => { mood = name; const [c, b, r, v] = MOODS[name] || MOODS.sea, t = ctx.currentTime; for (const [p, x] of [[cut.frequency, c], [body.gain, b], [breath.gain, r], [voices.gain, v]]) p.setTargetAtTime(x, t, over / 3); };
  const pick = () => { const n = mood === 'turn' || mood === 'dissolve' || mood === 'back' ? NOTES.open : NOTES.low; return n[Math.random() * n.length | 0]; };
  const cue = name => { const now = ctx.currentTime + .02, hit = (at, dur, f0, f1, q, v, up = .3) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), e = ctx.createGain(); s.buffer = hiss; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + dur); e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(v, at + dur * up); e.gain.exponentialRampToValueAtTime(.0004, at + dur); s.connect(f).connect(e).connect(bus); s.start(at, Math.random() * .8); s.stop(at + dur + .05); };
    if (name === 'page') { hit(now, 1.1, 900, 2600, .8, .10, .5); hit(now + 1.0, .35, 1500, 500, .7, .07, .1); }
    if (name === 'match') { hit(now, .7, 2600, 700, .6, .07, .12); hit(now + .3, 2.2, 500, 240, .5, .05); }
    if (name === 'stand') for (let i = 0; i < 26; i++) hit(now + i * .16 + Math.random() * .12, .09, 700 + Math.random() * 500, 300, 2.5, .05, .05);
    if (name === 'paper') for (let i = 0; i < 18; i++) hit(now + i * .2 + Math.random() * .2, .5, 1800 + Math.random() * 1400, 900, 1, .022, .4);
    if (name === 'shutter') { hit(now, .05, 2400, 900, 2, .22, .05); hit(now + .16, .07, 1500, 500, 2, .2, .05); } };
  return { set, hum, pick, cue };
}

let ctx = null, piece = null, master = null, timer = 0, mood = 'intro'; const subs = [];
const level = () => cfg.sound && !document.hidden ? cfg.volume * .9 : 0;
const apply = (over = 1.2) => { if (master) master.gain.setTargetAtTime(level(), ctx.currentTime, over / 3); subs.forEach(f => f()); };
function start() {
  if (ctx) return; ctx = new AudioContext({ latencyHint: 'playback' }); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  piece = compose(ctx, master); piece.set(mood, 6); ctx.onstatechange = () => apply(5); if (ctx.state === 'running') apply(5);
  let next = 5; timer = setInterval(() => { if (ctx.state === 'running' && ctx.currentTime > next) { const d = 9 + Math.random() * 6; piece.hum(piece.pick(), ctx.currentTime + .05, d); next = ctx.currentTime + d * .55 + Math.random() * 4; } }, 500);
}
export const sound = {
  get blocked() { return !ctx || ctx.state !== 'running'; }, get on() { return cfg.sound && !this.blocked; }, get context() { return ctx; }, get master() { return master; },
  mood(name) { mood = name; piece?.set(name, name === 'turn' || name === 'dissolve' ? 7 : 4); },
  wake() { start(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); },
  // One small sound: a page, a card, paper, a match, a shutter.
  cue(name) { if (piece && ctx.state === 'running') piece.cue(name); },
  toggle() { if (this.blocked) { setCfg({ sound: true }); this.wake(); } else setCfg({ sound: !cfg.sound }); },
  onChange(f) { subs.push(f); f(); } };
// Browsers stay silent until someone touches the page. Try at once, and again on the first touch.
start(); for (const e of ['pointerdown', 'keydown']) addEventListener(e, ev => { if (!ev.target.closest?.('#sound') && !document.body.classList.contains('gated')) sound.wake(); }, { capture: true });
document.addEventListener('visibilitychange', () => apply(1)); onChange(() => apply());
