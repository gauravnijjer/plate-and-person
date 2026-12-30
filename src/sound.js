// The soundtrack: a low hum made here, note by note, so there are no recordings and nothing to download.
import { cfg, setCfg, onChange } from './config.js';

// The journey. For each part of the visit: [brightness Hz, body, breath, voices, loudness, dread, seconds to get there].
// It starts slow and quiet, tightens as the camera and the label come closer, is darkest and loudest while the machine's label is up, and lets go when the label breaks.
const MOODS = { intro: [340, .7, .6, .5, .52, 0, 24], reading: [220, .4, .4, .12, .34, 0, 4], sea: [320, .75, 1, .4, .48, 0, 6], mirror: [360, .85, .6, .45, .5, 0, 5], dissolve: [800, 1, .9, .8, .5, 0, 7], context: [480, .95, .5, .5, .5, .05, 6],
  prompts: [560, .9, .5, .5, .55, .15, 8], hold: [260, 1, .2, .1, .6, .35, 5], held: [220, 1, .3, .1, .6, .4, 4], choose: [420, .9, .5, .3, .66, .45, 8], record: [300, 1, .35, .2, .74, .55, 8], refuse: [420, 1, .4, .15, .9, .75, 9],
  turn: [1000, .95, .8, 1, .52, 0, 7], back: [800, 1, .9, .9, .46, 0, 6], ask: [360, .85, .6, .3, .52, .25, 9], judge: [400, 1, .4, .12, .78, .65, 10], named: [620, 1, .5, .05, 1.05, 1, 7], freed: [260, .6, .9, .4, .3, 0, 2], crowd: [900, 1, 1, 1, .72, 0, 11], more: [480, .8, .8, .6, .5, 0, 8], depart: [360, .7, 1, .5, .48, 0, 6] };
const NOTES = { low: [110, 146.83, 164.81, 220], open: [164.81, 220, 246.94, 293.66, 329.63], dark: [110, 116.54, 155.56, 164.81] };

export function compose(ctx, out) {
  const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
  const slow = (param, hz, depth) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = hz; a.gain.value = depth; o.connect(a).connect(param); o.start(); };
  const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -12; limit.ratio.value = 12; limit.attack.value = .01; limit.release.value = .4; const swell = g(0, out); limit.connect(swell);
  // A large dark room.
  const len = ctx.sampleRate * 6 | 0, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < len; i++) { const t = i / len; y += ((Math.random() * 2 - 1) - y) * (.5 - .42 * t); d[i] = y * Math.pow(1 - t, 2.6) * Math.min(1, i / 900); } }
  const room = ctx.createConvolver(); room.buffer = ir; const wet = g(.8, limit); room.connect(wet);
  const dry = g(.6, limit), send = g(.55, room), bus = g(1, dry); bus.connect(send);
  const cut = ctx.createBiquadFilter(); cut.type = 'lowpass'; cut.frequency.value = 200; cut.Q.value = .4; const body = g(0, bus); cut.connect(body); slow(cut.frequency, .031, 60);
  // The hum: A and its fifth, each a slightly mistuned pair so that they beat slowly against each other.
  for (const [f, v, type, pan] of [[55, .30, 'sine', 0], [55.09, .17, 'sawtooth', -.4], [54.93, .17, 'sawtooth', .4], [82.41, .11, 'sawtooth', -.25], [82.5, .1, 'triangle', .25], [110.12, .15, 'triangle', .1], [164.9, .06, 'triangle', -.5], [220.3, .035, 'triangle', .5]]) {
    const o = ctx.createOscillator(), p = ctx.createStereoPanner(), a = g(v, p); o.type = type; o.frequency.value = f; p.pan.value = pan; p.connect(cut); o.connect(a); slow(a.gain, .02 + Math.random() * .05, v * .35); slow(o.detune, .013 + Math.random() * .03, 4); o.start(); }
  // Dread: notes a half step and a tritone away from the hum, so that they grind against it, and a slow pulse like a heart.
  const dread = g(0, bus), gloom = ctx.createBiquadFilter(); gloom.type = 'lowpass'; gloom.frequency.value = 160; gloom.Q.value = 1.2; gloom.connect(dread); slow(gloom.frequency, .09, 40);
  for (const [f, v, type, pan] of [[58.27, .2, 'sawtooth', 0], [77.78, .14, 'sawtooth', -.3], [116.54, .13, 'sawtooth', .35], [155.56, .1, 'sawtooth', -.5], [233.08, .07, 'triangle', .5]]) { const o = ctx.createOscillator(), p = ctx.createStereoPanner(), a = g(v, p); o.type = type; o.frequency.value = f; p.pan.value = pan; p.connect(gloom); o.connect(a); slow(a.gain, .07 + Math.random() * .08, v * .45); slow(o.detune, .05 + Math.random() * .05, 9); o.start(); }
  const thud = (at, v) => { const o = ctx.createOscillator(), h = ctx.createOscillator(), e = ctx.createGain(), k = g(.35, e); o.frequency.setValueAtTime(105, at); o.frequency.exponentialRampToValueAtTime(48, at + .14); h.type = 'triangle'; h.frequency.setValueAtTime(190, at); h.frequency.exponentialRampToValueAtTime(98, at + .12); e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(v, at + .012); e.gain.exponentialRampToValueAtTime(.0004, at + .55); o.connect(e); h.connect(k); e.connect(bus); for (const x of [o, h]) { x.start(at); x.stop(at + .6); } };
  // Breath: soft air that rises and falls.
  const nb = ctx.createBuffer(1, ctx.sampleRate * 8 | 0, ctx.sampleRate), nd = nb.getChannelData(0); let b0 = 0, b1 = 0; for (let i = 0; i < nd.length; i++) { const w = Math.random() * 2 - 1; b0 = .985 * b0 + .08 * w; b1 = .9 * b1 + .1 * w; nd[i] = (b0 + b1) * .4; }
  for (let i = 0; i < 4000; i++) { const k = i / 4000; nd[nd.length - 4000 + i] = nd[nd.length - 4000 + i] * (1 - k) + nd[i] * k; }
  const air = ctx.createBufferSource(), band = ctx.createBiquadFilter(); air.buffer = nb; air.loop = true; air.loopStart = 4000 / ctx.sampleRate; band.type = 'bandpass'; band.frequency.value = 420; band.Q.value = .6; const breath = g(0, bus), tide = g(.05, breath); air.connect(band).connect(tide); slow(tide.gain, .11, .035); slow(band.frequency, .047, 160); air.start();
  const voices = g(0, bus), hiss = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  // Now and then one long, soft note, like someone humming in another room.
  const hum = (f, at, dur) => { const e = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = Math.random() * 1.2 - .6; e.connect(p).connect(voices); e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(.085, at + dur * .4); e.gain.linearRampToValueAtTime(0, at + dur);
    for (const [m, v] of [[1, 1], [1.004, .6], [2, .18]]) { const o = ctx.createOscillator(), a = g(v, e); o.type = m === 2 ? 'sine' : 'triangle'; o.frequency.value = f * m; slow(o.detune, .2 + Math.random() * .1, 5); o.connect(a); o.start(at); o.stop(at + dur + .1); } };
  let mood = 'sea', fear = 0, was = 0, next = 0;
  const set = name => { mood = name; const [c, b, r, v, l, d, over] = MOODS[name] || MOODS.sea, t = ctx.currentTime, J = cfg.journey, D = d * J; for (const [p, x] of [[cut.frequency, c], [body.gain, b], [breath.gain, r], [voices.gain, v], [swell.gain, .7 + (l - .7) * J], [dread.gain, D ** 1.4 * 1.1], [gloom.frequency, 160 + 640 * D * D]]) { p.cancelScheduledValues(t); p.setTargetAtTime(x, t, (p === dread.gain && D < fear ? Math.min(over, 2.5) : over) / 3); } fear = D; };
  // Called a few times a second. Beats come closer together as the dread grows: about 27 a minute at first, 60 at the worst.
  const beat = dt => { const now = ctx.currentTime; was += (fear - was) * (1 - Math.exp(-dt / (fear < was ? .7 : 3))); if (was < .12) { next = 0; return; } if (next < now) next = now + .1; while (next < now + .9) { const v = .5 * was; thud(next, v); thud(next + .27, v * .55); next += 2.35 - 1.35 * was; } };
  const pick = () => { const n = fear > .5 ? NOTES.dark : mood === 'turn' || mood === 'dissolve' || mood === 'back' || mood === 'crowd' ? NOTES.open : NOTES.low; return n[Math.random() * n.length | 0]; };
  const cue = name => { const now = ctx.currentTime + .02, hit = (at, dur, f0, f1, q, v, up = .3) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), e = ctx.createGain(); s.buffer = hiss; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + dur); e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(v, at + dur * up); e.gain.exponentialRampToValueAtTime(.0004, at + dur); s.connect(f).connect(e).connect(bus); s.start(at, Math.random() * .8); s.stop(at + dur + .05); };
    if (name === 'page') { hit(now, 1.1, 900, 2600, .8, .10, .5); hit(now + 1.0, .35, 1500, 500, .7, .07, .1); }
    if (name === 'match') { hit(now, .7, 2600, 700, .6, .07, .12); hit(now + .3, 2.2, 500, 240, .5, .05); }
    if (name === 'stand') for (let i = 0; i < 26; i++) hit(now + i * .16 + Math.random() * .12, .09, 700 + Math.random() * 500, 300, 2.5, .05, .05);
    if (name === 'paper') for (let i = 0; i < 18; i++) hit(now + i * .2 + Math.random() * .2, .5, 1800 + Math.random() * 1400, 900, 1, .022, .4);
    if (name === 'shutter') { hit(now, .05, 2400, 900, 2, .22, .05); hit(now + .16, .07, 1500, 500, 2, .2, .05); } };
  return { set, hum, pick, cue, beat };
}

let ctx = null, piece = null, master = null, timer = 0, mood = 'intro'; const subs = [];
const level = () => cfg.sound && !document.hidden ? cfg.volume * .9 : 0;
const apply = (over = 1.2) => { if (master) master.gain.setTargetAtTime(level(), ctx.currentTime, over / 3); subs.forEach(f => f()); };
function start() {
  if (ctx) return; ctx = new AudioContext({ latencyHint: 'playback' }); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  piece = compose(ctx, master); piece.set(mood); ctx.onstatechange = () => apply(5); if (ctx.state === 'running') apply(5);
  let next = 5; timer = setInterval(() => { if (ctx.state === 'running' && !document.hidden) piece.beat(.25); if (ctx.state === 'running' && ctx.currentTime > next) { const d = 9 + Math.random() * 6; piece.hum(piece.pick(), ctx.currentTime + .05, d); next = ctx.currentTime + d * .55 + Math.random() * 4 + (mood === 'intro' || mood === 'sea' ? 4 : 0); } }, 250);
}
export const sound = {
  get blocked() { return !ctx || ctx.state !== 'running'; }, get on() { return cfg.sound && !this.blocked; }, get context() { return ctx; }, get master() { return master; },
  mood(name) { if (name === mood) return; mood = name; piece?.set(name); },
  wake() { start(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); },
  // One small sound: a page, a card, paper, a match, a shutter.
  cue(name) { if (piece && ctx.state === 'running') piece.cue(name); },
  toggle() { if (this.blocked) { setCfg({ sound: true }); this.wake(); } else setCfg({ sound: !cfg.sound }); },
  onChange(f) { subs.push(f); f(); } };
// Browsers stay silent until someone touches the page. Try at once, and again on the first touch.
start(); for (const e of ['pointerdown', 'keydown']) addEventListener(e, ev => { if (!ev.target.closest?.('#sound') && !document.body.classList.contains('gated')) sound.wake(); }, { capture: true });
document.addEventListener('visibilitychange', () => apply(1)); let journey = cfg.journey; onChange(() => { apply(); if (journey !== cfg.journey) { journey = cfg.journey; piece?.set(mood); } });
