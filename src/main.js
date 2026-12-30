import * as THREE from 'three';
import { cfg, onChange } from './config.js';
import { loadHeads, LiveHead, Sea, syncLook, CENTRE_Y, EYE_SPAN } from './heads.js';
import { Tracker } from './tracker.js';
import { buildPanel } from './panel.js';
import { intro } from './intro.js';
import { sound } from './sound.js';
import { gl, scene, cam, CAM, TAN, rig, view, light, casters, every, onSize, clock, ease, mix } from './space.js';
import { Relief } from './relief.js';
import { Glass, Plate } from './stage.js';
import { Self } from './self.js';

const $ = i => document.getElementById(i), video = $('mirror');
function look() { syncLook(view.ratio); const r = document.documentElement.style, b = document.body.classList;
  r.setProperty('--bg', cfg.bg); r.setProperty('--ink', cfg.ink); r.setProperty('--size', cfg.textSize); r.setProperty('--track', cfg.track + 'em'); r.setProperty('--weight', cfg.weight); r.setProperty('--font', `"${cfg.font}",Helvetica,Arial,sans-serif`); r.setProperty('--plate', cfg.plateSize);
  const side = cfg.layout === 'side' && innerWidth > innerHeight; b.toggle('side', side); b.toggle('below', !side); }
onChange(look); onSize(look);
const glass = new Glass(), plate = new Plate(), self = new Self(glass.map), seen3 = { idle: .55, prompt: .6 };
for (const id of ['idle', 'prompt']) new Relief($(id), { z: .16, sel: '.line', back: seen3[id] }); new Relief($('source'), { z: .1, sel: '.line', max: .66, when: () => cfg.showSource });

const deck = n => { let d = []; return () => { if (!d.length) { d = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } } return d.pop(); }; };
const [data, db] = await Promise.all([loadHeads(), fetch('data/plates.json').then(r => r.json())]);
const deal = deck(data.count), only = db.plates.findIndex(p => p.id === new URLSearchParams(location.search).get('plate')); let upcoming = only >= 0 ? only : deal(); // who comes next is known early, so their model can be ready
const nextHead = () => { const k = upcoming; upcoming = only >= 0 ? only : deal(); return k; }, head = new LiveHead(data, scene), sea = new Sea(data, scene), tracker = new Tracker(video); casters.push(() => head.forBeam());
tracker.init(intro.begun).catch(e => { console.error(e); tracker.error = 'Face tracking could not start.'; });

// ---- words
const lines = (box, list) => { box.replaceChildren(...list.map(t => Object.assign(document.createElement('div'), { className: 'line', textContent: t }))); };
const show = (box, n = 99) => [...box.children].forEach((c, i) => c.classList.toggle('on', i < n));
function say(t) { const p = $('prompt'); if (p.dataset.t === t) return; p.dataset.t = t; show(p, 0); clearTimeout(p.h); p.h = setTimeout(() => { lines(p, t ? t.split('\n') : []); requestAnimationFrame(() => requestAnimationFrame(() => show(p))); }, p.children.length ? cfg.fade * 600 : 0); }
const cap = s => s[0].toUpperCase() + s.slice(1);
const split = t => t.split('\n').filter(Boolean), on = (id, v) => $(id).classList.toggle('on', v);
// The plate as the book prints it. The photograph itself is never altered.
const setPlate = r => { $('photo').src = r.image; plate.set(r.image); $('photo').alt = `Photograph from plate ${r.id}`; $('label').classList.remove('struck');
  $('label').replaceChildren(...r.label.map((t, i) => { const s = Object.assign(document.createElement('span'), { textContent: t }); s.style.setProperty('--i', i); return s; })); $('quote').textContent = `“${r.quote}”`; $('note').textContent = r.note || '';
  lines($('source'), [`The People of India, Volume One, edited by J. Forbes Watson and John William Kaye, 1868. Plate ${r.id}.`]); };
const clearWords = () => { say(''); for (const k of ['photo', 'label', 'quote', 'note']) on(k, false); show($('record'), 0); show($('source'), 0); };

// ---- the visit
let state = 'sea', t0 = performance.now() / 1000, now = t0, seen = 0, gone = 0, rec = null, step = 0, base = null, moved = 0, demo = null, list = [], barred = false, visits = 0, level = 0;
const go = s => { state = s; t0 = now; step = 0; sound.mood(s); }, age = () => now - t0;
const enter = {
  mirror() { if (intro.active) intro.stop(true); const k = nextHead(); head.pick(k); rec = db.plates[k]; head.setHair(rec.id); setTimeout(setPlate, cfg.depart > 3 ? 0 : 1, rec); show($('idle'), 0); visits++; first = true; clearWords(); go('mirror'); },
  dissolve() { go('dissolve'); }, prompts() { base = pose && [pose.yaw, pose.pitch]; moved = 0; go('prompts'); },
  context() { tracker.prepare(); go('context'); }, record() { say(''); go('record'); },
  back() { on('photo', false); show($('record'), 0); given = true; fresh = true; tracker.full = true; go('back'); }, ask() { say(''); go('ask'); }, more() { go('more'); $('open-about').classList.add('call'); },
  turn() { say(''); on('photo', true); $('label').classList.add('struck'); show($('source'), 0); list = null; aimed = false; go('turn'); }, depart() { clearWords(); $('open-about').classList.remove('call'); from = place(); go('depart'); }, sea() { head.group.visible = false; given = tracker.full = false; lines($('idle'), split(cfg.idle)); idleAt = now; demo = null; seen = 0; go('sea'); head.fetchHair(db.plates[upcoming].id); } };
let given = false, fresh = false, aimed = false, idleAt = 0, pose = null, first = true, from = null; const cur = { q: new THREE.Quaternion(), w: {}, gaze: [0, 0], eye: [.5, .45], span: .12 };
const place = () => ({ p: head.group.position.clone(), s: head.group.scale.x });

function demoFace() { // a stand-in for a visitor, for setting the look without a camera
  const t = now - demo, i = state === 'prompts' ? step : -1, k = i >= 0 ? ease((age0() - .8) / 1.4) : 0, y = [-28, 28, 0, 0][i] || 0, p = [0, 0, 18, -16][i] || 0;
  const yaw = y * k + 6 * Math.sin(t * .5), pitch = p * k + 2 * Math.sin(t * .37), blink = Math.max(0, 1 - Math.abs((t % 4.3) - .15) / .12);
  return { size: .5, yaw, pitch, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch / 57.3, yaw / 57.3, .04 * Math.sin(t * .4), 'YXZ')), w: { eyes_closed_l: blink, eyes_closed_r: blink, jaw_drop: .12 * Math.max(0, Math.sin(t * .6)), lip_corner_puller_l: .15, lip_corner_puller_r: .12 }, gaze: [.12 * Math.sin(t * .7), 0], eye: [.5 + .02 * Math.sin(t * .3), .42], span: .15 }; }
let t1 = 0, stepT = 0, slide = 0, slideT = 0; const age0 = () => now - stepT;

function script() {
  const reading = $('about').open; if (reading && state !== 'sea' && state !== 'depart') return enter.depart(); // someone is reading: the visit makes way
  if (state === 'sea') show($('idle'), now - idleAt > 1 && !seen && !reading && !intro.active ? 99 : 0);
  const present = pose && pose.size >= cfg.minFace * (state === 'sea' ? 1 : .6), a = age();
  if (state === 'sea') { if (!pose) barred = false; if (reading) { seen = 0; return; }
    if (intro.active) { seen = 0; idleAt = now; gone = present ? 0 : gone || now; if (intro.by === 'visitor' && now - gone > cfg.leave && gone) { gone = 0; intro.stop(true); } return; } gone = 0; if (present && !barred) { if (!seen) seen = now; if (now - seen > cfg.arrive && !(performance.now() - intro.ended > 60000 && intro.play('visitor'))) enter.mirror(); } else seen = 0; return; }
  if (state === 'depart') { if (a > cfg.depart) enter.sea(); return; }
  gone = present ? 0 : gone || now; if (gone && now - gone > cfg.leave) { gone = 0; return enter.depart(); }
  if (state === 'mirror' || state === 'dissolve') { const I = split(cfg.intro), last = I.length - 1, w = cfg.mirrorHold / Math.max(1, last), k = Math.floor((a - cfg.mirrorIn * .6) / w);
    if (state === 'mirror') say(k >= 0 && k < last ? I[k] : k >= last ? I[last - 1] || '' : ''); else say(a > cfg.dissolve * .3 && a < cfg.dissolve ? I[last] || '' : ''); }
  if (state === 'mirror' && a > cfg.mirrorIn + cfg.mirrorHold) enter.dissolve();
  else if (state === 'dissolve' && a > cfg.dissolve + cfg.settle) { enter.prompts(); stepT = now; }
  else if (state === 'prompts') { const P = cfg.prompts.split('\n').filter(Boolean); if (step >= P.length) return enter.context(); say(P[step]);
    if (!base && pose) base = [pose.yaw, pose.pitch];
    if (pose && base) { const y = pose.yaw - base[0], p = pose.pitch - base[1]; if ([-y > cfg.turnAngle, y > cfg.turnAngle, p > cfg.nodAngle, -p > cfg.nodAngle, true][step] ?? true) moved ||= now; }
    if ((moved && now - moved > .9 && age0() > cfg.promptMin) || age0() > cfg.promptMax) { step++; stepT = now; moved = 0; } }
  else if (state === 'context') { const C = split(cfg.context), i = Math.floor(a / cfg.readTime); if (i >= C.length) return enter.record(); say(a % cfg.readTime > cfg.readTime - cfg.fade * .7 ? '' : C[i]); }
  else if (state === 'back') { say(a > 1 && a < cfg.giveBack * .6 ? cfg.back : ''); if (a > cfg.giveBack) enter.ask(); }
  else if (state === 'ask') { const Q = split(cfg.ask), i = Math.floor(a / cfg.askTime); if (i >= Q.length) return enter.more(); say(a % cfg.askTime > cfg.askTime - cfg.fade * .7 ? '' : Q[i]); }
  else if (state === 'more') { say(a < cfg.askTime ? cfg.more : ''); if (a > cfg.askTime + 1.5) { barred = true; enter.depart(); } }
  else if (state === 'record') { const g = cfg.lineGap; on('photo', a > (document.body.classList.contains('side') ? .6 : 2)); on('label', a > .6 + g); on('quote', a > .6 + g * 2); if (a > .6 + g * 3) show($('source')); on('note', a > .6 + g * 3.5); if (a > .6 + g * 3.5 + cfg.recordHold) enter.turn(); }
  else if (state === 'turn') { const u = cfg.unlabel; on('quote', a < u * .8); on('note', a < u * .8); on('label', a < u);
    if (!list && a > u + cfg.fade) { list = [rec.name ? cfg.named.replace('{name}', rec.name) : cfg.noname, ...split(cfg.turn)]; lines($('record'), list); t1 = now; }
    if (list) { const b = now - t1; if (b < 0) return show($('record'), 0); if (list.due) { list.due = false; lines($('record'), list); } show($('record'), Math.floor(b / (cfg.lineGap * 1.4)) + (b > .1)); if (b > list.length * cfg.lineGap * 1.4 + cfg.turnHold) {
      if (!aimed && cfg.aim.trim()) { aimed = true; list = split(cfg.aim); list.due = true; t1 = now + cfg.fade; }
      else if (cfg.giveBack && pose && !demo) enter.back(); else { barred = true; enter.depart(); } } } }
}

const MOOD = { sea: () => ({ power: .6, cone: .18, key: .9, x: 0, y: 0, env: .42 }), mirror: () => ({ power: .5, cone: .15, key: .9, x: 0, y: .03, env: .4 }), dissolve: () => ({ power: 1, cone: .13, key: .8, x: 0, y: .02, env: .3 }), prompts: () => ({ power: .8, cone: .125, key: 1, x: 0, y: .02, env: .3 }),
  context: () => ({ power: .7, cone: .125, key: 1, x: 0, y: .02, env: .3 }), back: () => ({ power: .9, cone: .14, key: .85, x: 0, y: .02, env: .3 }), ask: () => ({ power: .45, cone: .13, key: .8, x: 0, y: .0, env: .3 }), more: () => ({ power: .4, cone: .14, key: .7, x: 0, y: 0, env: .3 }),
  record: s => ({ power: .62, cone: .13, key: 1, x: s ? -.18 : 0, y: s ? .02 : .13, env: .34 }), turn: s => ({ power: 1.1, cone: .16, key: 1, x: s ? -.12 : 0, y: s ? .03 : .12, env: .38 }), depart: () => ({ power: .6, cone: .18, key: .9, x: 0, y: 0, env: .4 }) };
let headFit = 1;
function draw(dt) {
  const f = pose, a = age(), snap = first && f; if (snap) first = false;
  if (f) { const kp = snap ? 1 : 1 - Math.exp(-dt / Math.max(.001, cfg.poseLag)), kf = snap ? 1 : 1 - Math.exp(-dt / Math.max(.001, cfg.faceLag));
    const q = new THREE.Quaternion().slerp(f.q, Math.min(1, cfg.poseGain)); if (cfg.poseGain > 1) q.slerp(f.q.clone().multiply(f.q), cfg.poseGain - 1);
    cur.q.slerp(q, kp); for (const k in f.w) cur.w[k] = mix(cur.w[k] || 0, Math.min(1, f.w[k] * (k.startsWith('eyes_closed') ? 1 : cfg.faceGain)), kf);
    for (const i of [0, 1]) { cur.gaze[i] = mix(cur.gaze[i], f.gaze[i], kf); cur.eye[i] = mix(cur.eye[i], f.eye[i], kp); } cur.span = mix(cur.span, f.span, kp); }
  else if (state !== 'sea') { const k = 1 - Math.exp(-dt / 1.6); cur.q.slerp(new THREE.Quaternion(), k); for (const n in cur.w) cur.w[n] = mix(cur.w[n], n.startsWith('eyes_closed') ? .92 : 0, k); }

  const want = state === 'sea' ? cfg.seaBright : state === 'depart' ? mix(cfg.seaVisit, cfg.seaBright, ease(a / cfg.depart)) : state === 'mirror' ? 0 : cfg.seaVisit; level = mix(level, want, 1 - Math.exp(-dt / (state === 'mirror' ? .8 : 1.8))); sea.level = level;
  if (intro.active) sea.level = level = 0; if ($('about').open) sea.level = level = mix(level, .04, .2);
  sea.update(dt, now, cam.aspect, TAN, CAM); glass.pose(state === 'mirror' ? a / cfg.mirrorIn : state === 'dissolve' ? 1 : 0, state === 'dissolve' ? (a / cfg.dissolve - .3) / .7 : state === 'mirror' ? 0 : 1, !!demo); plate.update(dt, now, state, a);
  // The room answers to where the visitor stands, as it would through a window.
  const still = state === 'mirror' || state === 'dissolve', mouse = performance.now() - (rig.mt || -1e9) < 4000; rig.px = still ? 0 : f ? (cur.eye[0] - .5) * 2 : mouse ? rig.mx * .7 : 0; rig.py = still ? 0 : f ? -(cur.eye[1] - .45) * 1.2 : mouse ? rig.my * .5 : 0;
  if (!intro.active && !$('about').open) light(MOOD[state](document.body.classList.contains('side')));

  const active = state !== 'sea' && state !== 'mirror'; const home = state === 'back' || state === 'ask' || state === 'more'; let grow = 0; head.group.visible = active && !(given && (!home || state !== 'back' || a > cfg.giveBack * .62));
  if (active) {
    head.q.copy(cur.q); head.weights = cur.w; head.gaze = cur.gaze; const br = cfg.breath * .0035 * Math.sin(now * 1.5); head.update();
    slide = state === 'dissolve' || state === 'prompts' || state === 'context' ? 0 : given ? (slideT = Math.max(0, Math.min(1, slideT) - dt / 4)) : Math.min(1, slideT += dt / (document.body.classList.contains('side') ? 6 : 3)); if (!slide) slideT = 0; slide = ease(slide);
    const H = 2 * CAM * TAN, W = H * cam.aspect, side = document.body.classList.contains('side');
    // Where the visitor's own eyes are on screen in the looking-glass.
    const [gw, gh] = glass.fit(!!demo);
    const ex = (cur.eye[0] - .5) * gw, ey = -(cur.eye[1] - .5) * gh + glass.y, s0 = cur.span * gh / EYE_SPAN * .94;
    let s1 = cfg.headSize * H / .33 * (side ? mix(.88, 1, slide) : 1 - .42 * slide), tx = (side ? -.17 * slide : 0) * W, ty = side ? mix(.062, 0, slide) * H : mix(.09, .235, slide) * H;
    // A tall hat or topknot must not be cut off by the top of the screen, even when the visitor looks up.
    const fit = Math.min(1, ((side ? .455 : .42) * H - ty) / ((head.top - CENTRE_Y) * s1)); headFit = mix(headFit, fit, 1 - Math.exp(-dt * 3)); s1 *= headFit;
    const T = state === 'dissolve' ? ease((a - cfg.dissolve * .45) / (cfg.dissolve * .55 + cfg.settle)) : 1, s = mix(s0, s1, T);
    const px = mix(ex - head.eye.x * s0, tx + ex * cfg.sway * .35, T), py = mix(ey - head.eye.y * s0, ty - CENTRE_Y * s1 + ey * cfg.sway * .12, T);
    const u = head.mat.uniforms; head.group.position.set(px, py + br, 0); head.group.scale.setScalar(s); u.uOpacity.value = 1; u.uReveal.value = state === 'dissolve' ? ease(a / (cfg.dissolve * .85)) : 1;
    if (home) { grow = state === 'back' ? a / cfg.giveBack : 1; const q = self.place(dt, cur, [gw, gh], { x: px + head.eye.x * s, y: py + head.eye.y * s }, s / s0 * mix(1, side ? 1.28 : .92, ease((grow - .55) / .4)), fresh); fresh = false; const j = ease(a / 2); if (state === 'back') { head.group.position.x = mix(px, q.x - head.eye.x * s, j); head.group.position.y = mix(py, q.y - head.eye.y * s, j) + br; u.uReveal.value = 1 - ease((grow - .2) / .4); } }
    if (state === 'depart') { const k = ease(a / cfg.depart), far = -cfg.seaDepth * .8; head.group.position.lerpVectors(from.p, new THREE.Vector3(from.p.x * .3, .1 - CENTRE_Y * cfg.seaScale, far), k); head.group.scale.setScalar(mix(from.s, cfg.seaScale, k)); u.uOpacity.value = mix(1, 0, ease(a / cfg.depart)) ; u.uReveal.value = 1 - .6 * k; }
    self.update(dt, tracker, home && grow > .42 ? 1 : 0, home ? ease((grow - .45) / .5) : 1, state === 'back' ? +(grow > .16 && grow < .72) : state === 'ask' && a > cfg.askTime * 2 ? .75 : 0, state === 'ask' ? a - 1.2 : state === 'more' ? 1e3 : -1);
    if (cfg.shadows) head.shadow(gl); else u.uShOn.value = 0;
  } else { if (state === 'mirror') glass.fit(!!demo); self.update(dt, tracker, 0, 1, 0, -1); }
}

const panel = buildPanel($('panel'), {
  demo() { if (state !== 'sea') enter.sea(); demo = now; enter.mirror(); },
  next() { if (state === 'sea') { demo = now; return enter.mirror(); } ({ mirror: enter.dissolve, dissolve() { enter.prompts(); stepT = now; }, prompts: enter.context, context: enter.record, record: enter.turn, turn: demo ? enter.depart : enter.back, back: enter.ask, ask: enter.more, more: enter.depart, depart: enter.sea })[state](); },
  sea() { barred = true; if (state !== 'sea') enter.depart(); } });

every((dt, t) => { now = t; const live = tracker.read(t * 1000, state === 'sea' ? 120 : 30); pose = demo ? demoFace() : live; view.strain = !!tracker.worker && !demo && state !== 'sea' && age() > 2 && tracker.fps < 14; $('notice').textContent = demo || intro.waiting ? '' : tracker.error; script(); draw(dt);
  panel.status(`${state}, ${age().toFixed(1)} s\n${clock.fps.toFixed(0)} frames/s at ${view.ratio.toFixed(2)}x, tracking ${tracker.fps.toFixed(0)}/s\n${pose ? `turn ${pose.yaw.toFixed(0)}°, nod ${pose.pitch.toFixed(0)}°, face ${pose.size.toFixed(2)}` : 'no face'}\n${visits} visits${rec ? `, plate ${rec.id}` : ''}`); });
await gl.compileAsync(scene, cam).catch(() => {}); enter.sea(); head.fetchHair(db.plates[upcoming].id);
window.__piece = { intro, sound, get state() { return state; }, get age() { return age(); }, get pose() { return pose; }, get fps() { return clock.fps; }, view, glass, plate, get step() { return step; }, get rec() { return rec; }, get head() { return head.id; }, get sea() { return sea.items.length; }, tracker, cfg };
