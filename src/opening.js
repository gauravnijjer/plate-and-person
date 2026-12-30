// The opening, told like a story: one idea at a time, in one room, in one unbroken shot. Ten steps.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { gsap } from '../vendor/gsap/gsap.js';
import { scene, hud, solid, gl, ease, mix, clamp, light, rig, dim, shade, every, unit, spot, CAM, TAN, FOV } from './space.js';
import { Book, tex, PAGE } from './book.js';
import { setLine, ink, type } from './relief.js';
import { room, put, live, look, lampLight, rigCam, lensAt, brass, oldBrass, Y, PAD, LENS } from './set.js';
import { sound } from './sound.js';
const db = await fetch('data/plates.json').then(r => r.json());
export const STEPS = 10, book = new Book([1, 2, 3, 4, 5, 6, 7].map(i => `data/book/page${i}.jpg`)); scene.add(book.group); book.group.visible = false;
const sweep = { value: new THREE.Vector4(9, 0, 0, 0) }; // where the scanning light is
const V3 = (...a) => new THREE.Vector3(...a);

// ---- the photographs: thick cards in brass feet, each with its printed label in front of it
const H = .132, W = H * .8, cards = [], names = [], G = new THREE.Group(); room.add(G);
const back = (() => { const c = Object.assign(document.createElement('canvas'), { width: 256, height: 320 }), x = c.getContext('2d'); x.fillStyle = '#9c8560'; x.fillRect(0, 0, 256, 320); for (let i = 0; i < 120; i++) { const a = Math.random() * 256, b = Math.random() * 320, r = 10 + Math.random() * 60, g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, i % 2 ? 'rgba(60,36,14,.10)' : 'rgba(220,196,150,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 320); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const slipTex = lines => { const w = 512, h = 208, c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'); x.fillStyle = '#c9ab76'; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const a = Math.random() * w, b = Math.random() * h, r = 20 + Math.random() * 90, g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, 'rgba(110,74,30,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  x.strokeStyle = 'rgba(60,34,14,.7)'; x.lineWidth = 2; x.strokeRect(12, 12, w - 24, h - 24); x.fillStyle = '#23140a'; x.textAlign = 'center'; x.textBaseline = 'middle'; lines = lines.slice(0, 3); lines.forEach((t, i) => { let s = i ? 32 : 42; do { x.font = `400 ${s}px Book`; x.letterSpacing = `${s * .06}px`; s -= 2; } while (x.measureText(t).width > w - 56 && s > 14); x.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * 52 + 2); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const board = new RoundedBoxGeometry(W + .006, H + .006, .0042, 2, .0016), face = new THREE.PlaneGeometry(W, H), foot = new RoundedBoxGeometry(.05, .0085, .017, 3, .0025), slipG = new THREE.BoxGeometry(.082, .0333, .0007), rod = new THREE.BoxGeometry(1, 1, 1);
const scanMat = map => solid({ map, roughness: .5, clearcoat: .45, clearcoatRoughness: .28, envMapIntensity: .75 }, s => { s.uniforms.uSweep = sweep; s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vW;void main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vW;uniform vec4 uSweep;void main() {').replace('#include <emissivemap_fragment>', 'float d=vW.x-uSweep.x;totalEmissiveRadiance+=uSweep.y*diffuseColor.rgb*vec3(1.,.93,.82)*(exp(-d*d*30000.)*2.6+exp(-d*d*900.)*.7);'); });
const red = new THREE.MeshBasicMaterial({ color: '#8f1a10' }), edge = solid({ map: back, roughness: .85 }), paper = solid({ color: '#d9bd88', roughness: .9, emissive: '#d9bd88', emissiveIntensity: .10 });
// Front row first. The two people the book names stand in the front row.
const order = db.plates.slice().sort((a, b) => !!b.name - !!a.name), rows = [[7, .75, .128], [9, .94, .124], [10, 1.13, .132], [10, 1.32, .146]]; { const n = order.splice(0, 2); order.splice(2, 0, n[0]); order.splice(4, 0, n[1]); }
{ let i = 0; rows.forEach(([n, r, gap], row) => { for (let k = 0; k < n; k++, i++) { const p = order[i], a = (k - (n - 1) / 2) * gap / r, g = new THREE.Group(), hinge = new THREE.Group(), c = { p, g, hinge, row, k, a, up: 0, slip: 0, lone: !!p.name, l: 1, mk: 0, seed: Math.random(), spin: Math.random() * 2 - 1 };
  g.position.set(Math.sin(a) * r, Y, .44 - Math.cos(a) * r); g.rotation.y = -a * .8 + c.spin * .05; c.home = g.position.clone();
  const m = c.m = new THREE.Mesh(face, scanMat(tex(`data/book/thumbs/${p.id}.jpg`))), b = new THREE.Mesh(board, edge); b.position.y = m.position.y = H / 2 + .003; m.position.z = .0023; hinge.add(b, m); hinge.position.y = .0045;
  const f = new THREE.Mesh(foot, oldBrass); f.position.y = .00425; c.foot = f;
  c.slipM = new THREE.Mesh(slipG, [paper, paper, paper, paper, solid({ map: slipTex(p.label), roughness: .85 }), paper]); c.slipM.position.set(0, .017, .022);
  c.marks = new THREE.Group(); for (const x of [-1, 1]) for (const y of [-1, 1]) for (const v of [0, 1]) { const q = new THREE.Mesh(rod, red); q.scale.set(v ? .0011 : .013, v ? .013 : .0011, .0011); q.position.set(x * (.032 - (v ? 0 : .006)), y * (.037 - (v ? .006 : 0)), 0); c.marks.add(q); } c.marks.position.set(0, H * .56, .012); hinge.add(c.marks); c.marks.visible = false;
  put(hinge, g); put(f, g); put(c.slipM, g); c.marks.traverse(q => { q.castShadow = false; q.layers.disable(1); }); m.castShadow = false; G.add(g); cards.push(c);
  if (p.name) { const L = setLine('voice', p.name, .0125, .5), n = new THREE.Mesh(L.geo, ink()); n.position.set(0, .0125, .03); n.rotation.x = -.3; n.material.uniforms.uS.value = .01; n.castShadow = true; g.add(n); c.name = n; } } }); }

// ---- the story, as one timeline (GSAP). One unit of time is one step.
const S = { fire: 0, key: 0, power: 0, open: 0, page: 0, up: 0, two: 0, glass: 0, sweep: -.1, sweepOn: 0, marks: 0, fall: 0, out: 0 };
const tl = gsap.timeline({ paused: true, defaults: { ease: 'sine.inOut' } });
tl.to(S, { fire: 1, duration: .3, ease: 'power2.out' }, .1).to(S, { key: .55, power: .5, duration: .8 }, .16)
  .to(S, { open: 1, duration: .62, ease: 'power1.inOut' }, 1.0).to(S, { key: .62, power: .6, duration: .6 }, 1.1)
  .to(S, { page: 1, duration: .42 }, 2.12).to(S, { page: 2, duration: .42 }, 2.6).to(S, { page: 3, duration: .42 }, 3.02)
  .to(S, { up: 1, duration: .72, ease: 'none' }, 4.1)
  .to(S, { two: 1, duration: .32 }, 5.12).to(S, { two: 0, duration: .3 }, 5.98)
  .to(S, { glass: .45, duration: .5 }, 6.2)
  .to(S, { glass: 1, duration: .12, ease: 'power2.in' }, 7.28).to(S, { sweepOn: 1, duration: .1 }, 7.3).to(S, { sweep: 1.1, duration: .56, ease: 'sine.inOut' }, 7.3).to(S, { marks: 1, duration: .1 }, 7.34).to(S, { sweepOn: 0, glass: .25, duration: .14 }, 7.84)
  .to(S, { marks: 0, duration: .2 }, 8.0).to(S, { glass: 0, duration: .3 }, 8.0).to(S, { fall: 1, duration: .8, ease: 'none' }, 8.16)
  .to(S, { key: .74, power: 1, duration: .5 }, 9.05).to(S, { key: 0, power: .25, duration: .22 }, 9.66).to(S, { fire: 0, duration: .1, ease: 'power2.in' }, 9.76).to(S, { out: 1, duration: .14 }, 9.84).set({}, {}, 10);

// ---- the camera. Each step has a slow drift of its own, and the drifts melt into one another, so the camera never stops or jerks.
// from, to, what it looks at, angle of view, how strongly it blurs what is not in focus, what it focuses on
const T = Y, shots = [
  [[.42, .36, 1.72], [.24, .29, 1.46], [.0, T + .06, -.2], 30, .35, [0, T, 0]],
  [[-.08, .25, .62], [.10, .235, .50], [.055, T + .02, -.005], 30, .8, [.08, T + .03, .02]],
  [[-.38, .10, .40], [-.27, .13, .38], [.03, T + .035, -.01], 30, 1., [.05, T + .05, .03]],
  [[.26, T + .30, .35], [.10, T + .27, .32], [.088, T + .04, .042], 27, .9, [.085, T + .04, .06]],
  [[-.44, T + .24, .30], [-.12, T + .27, .46], [.02, T + .05, -.42], 32, .7, [0, T + .06, -.36]],
  [[.11, T + .23, .09], [-.02, T + .20, .06], [.0, T + .022, -.25], 40, .5, [0, T + .05, -.24]],
  [[-.20, T + .13, -.24], [.03, T + .125, -.17], [.375, T + .095, .10], 27, .8, lensAt.toArray()],
  [[.70, T + .285, .66], [.60, T + .265, .70], [.17, T + .062, -.10], 34, .32, [.2, T + .1, .0]],
  [[.16, T + .15, -.02], [-.08, T + .17, .05], [.0, T + .045, -.33], 38, .8, [0, T + .04, -.29]],
  [[.0, T + .24, .72], [.0, T + .52, 1.36], [.0, T + .05, -.3], 32, .5, [0, T + .06, -.3]]].map(([a, b, at, fov, blur, f]) => ({ a: V3(...a), b: V3(...b), at: V3(...at), fov, blur, f: V3(...f) }));
const smoother = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, pv = V3(), av = V3(), fv = V3(), dirv = V3(), q = V3();
const shot = (i, t, o) => { const s = shots[i], u = clamp((t - i + .1) / 1.6); o.p.lerpVectors(s.a, s.b, u); return s; }, A = { p: V3() }, B2 = { p: V3() };
function film(t) { const i = Math.min(STEPS - 1, Math.floor(t)), w = i ? smoother((t - i) / .6) : 1, s1 = shot(i, t, A), s0 = i ? shot(i - 1, t, B2) : s1; if (!i) B2.p.copy(A.p);
  pv.lerpVectors(B2.p, A.p, w); { const h = Math.sin(Math.PI * w); pv.y += h * (i === 7 ? .05 : i === 6 ? -.02 : i === 4 ? .04 : 0); if (i === 7) { pv.x += .44 * h; pv.z -= .16 * h; } } av.lerpVectors(s0.at, s1.at, w); fv.lerpVectors(s0.f, s1.f, w); const fov = mix(s0.fov, s1.fov, w), wide = Math.max(1, mix(i === 6 || i === 9 ? 1.5 : 1.28, i === 5 || i === 8 ? 1.5 : 1.28, w) / (innerWidth / innerHeight)); // a tall screen looks wider, so nothing is cut off
  rig.pos.copy(pv); rig.at.copy(av); rig.fov = Math.min(82, Math.atan(Math.tan(fov * Math.PI / 360) * wide) * 360 / Math.PI); if (wide > 1) rig.at.y -= .012 * wide; dirv.subVectors(rig.at, rig.pos).normalize(); rig.focus = Math.max(.08, q.subVectors(fv, rig.pos).dot(dirv)); rig.blur = mix(s0.blur, s1.blur, w) * 1.5 / wide; rig.near = .1; rig.sway = .22; rig.set = true; }

// ---- ten small brass beads under the words show where we are in the story
const beads = new THREE.Group(); beads.visible = false; hud.add(beads); const beadM = Array.from({ length: STEPS }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(.0032, 20, 14), solid({ color: '#c08d3c', metalness: .3, roughness: .35 })); beads.add(m); return m; }); hud.add(Object.assign(new THREE.HemisphereLight(0xffe8c8, 0x3a2614, 2.2)));
// A brass plate behind a button's word.
export function plaque(el, when) { const m = new THREE.Mesh(new THREE.BufferGeometry(), solid({ color: '#c79445', metalness: .92, roughness: .34, envMap: scene.environment, envMapIntensity: 1.5, transparent: true, opacity: 0 })); let key = '', a = 0, h = 0; m.renderOrder = 19; hud.add(m); const sun = new THREE.DirectionalLight(0xffe2ba, 1.6); sun.position.set(-1, 1.4, 1.2); hud.add(sun);
  every(dt => { const r = el.getBoundingClientRect(), k = [r.left, r.top, r.width, r.height, innerHeight].join(); if (r.width && k !== key) { key = k; const U = unit(.155); m.geometry.dispose(); m.geometry = new RoundedBoxGeometry(r.width * U, r.height * U, .012, 5, .0045); spot(r.left + r.width / 2, r.top + r.height / 2, .155, m.position); }
    a = clamp(a + (when() ? dt : -dt * 1.5) / 1.2); h = mix(h, +(el.matches(':hover') || el.matches(':focus-visible')), 1 - Math.exp(-dt * 12)); m.position.z = .155 + h * .012; m.material.opacity = ease(a); m.material.envMapIntensity = 1.5 + h * 1.1; m.visible = a > 0; }); }
let odd = 0; const cue = {}; const once = (k, on, f) => { if (on && !cue[k]) f(); cue[k] = on; };
export const opening = {
  // t is the place in the story, 0 to 10. Safe to call with any t, so it can be moved forward and back.
  play(t, dt, now) { tl.time(clamp(t, 0, 9.999)); room.visible = true; book.flat = true; const B = book.group, o = ease(S.open); B.visible = true; B.scale.setScalar(1); B.rotation.set(-Math.PI / 2, 0, 0); B.position.set(mix(-PAGE[0] / 2, 0, o), PAD + .0385, 0); book.open(S.open); book.turn(S.page); book.dim(1);
    lampLight.flame = S.fire; lampLight.glass = S.glass; live(now); beads.visible = true; const act = Math.min(STEPS - 1, Math.floor(t)), U = 2 * CAM * TAN / innerHeight; beadM.forEach((m, i) => { m.position.set((i - (STEPS - 1) / 2) * .0165, (innerHeight / 2 - innerHeight * .945) * U, 0); m.l = mix(m.l ?? 0, i === act ? 1 : i < act ? .42 : .13, 1 - Math.exp(-dt * 3)); m.material.color.set('#e0a548').multiplyScalar(m.l); m.material.envMapIntensity = m.l; m.scale.setScalar(.75 + .35 * m.l); });
    shade.value = ease(t * 3); if (t > 7.05 && t < 8.4 && ++odd & 1) look(gl); sweep.value.set(mix(-.75, .75, S.sweep), S.sweepOn, 0, 0);
    cards.forEach((c, i) => { const s = clamp((S.up * 1.0 - (c.row * .16 + Math.abs(c.a) * .16 + c.seed * .05)) / .38), e = s <= 0 ? 0 : s >= 1 ? 1 : ease(s) + .045 * Math.sin(Math.PI * s) * Math.sin(s * 9) * (1 - s); c.hinge.rotation.x = mix(-Math.PI / 2 + .012, -.13, e); c.hinge.position.y = mix(.0025, .0045, e); c.hinge.position.z = mix(.055, 0, ease(s)); c.foot.scale.setScalar(Math.max(.001, ease(s * 2.2)));
      const third = S.two; c.g.position.copy(c.home); if (c.lone) c.g.position.addScaledVector(q.set(0, 0, 1), .055 * third); if (c.lone && innerWidth < innerHeight) c.g.position.x *= 1 - .22 * third; const l = c.lone ? 1 + .15 * third : 1 - .8 * third; c.m.material.color.setScalar(l); c.m.material.envMapIntensity = .75 * l; c.m.material.clearcoat = .45 * l; if (c.name) { const a = c.name.material.uniforms.uA.value = clamp(third * 1.6 - .6); c.name.visible = a > .01; }
      // the label: lies flat, stands up with its photograph, and at the end lifts off and drifts down
      const st = ease((s - .35) / .65), f = clamp((S.fall * 1.25 - .05 - c.seed * .28 - c.row * .05) / .62), L = c.slipM, h = Math.sin(Math.PI * Math.min(1, f * 1.04)); L.visible = s > .02; L.scale.setScalar(Math.max(.001, ease(s * 3) * (1 - .999 * ease(third * 1.4) * +c.lone))); const fl = ease(f);
      L.position.set(c.spin * .05 * fl + Math.sin(f * 9 + c.seed * 6) * .014 * h, mix(mix(.0012, .0168, st), .0016 + .0012 * c.seed, fl) + h * (.045 + .03 * c.seed), mix(.030, .022, st) + fl * (.03 + .035 * c.seed)); L.rotation.set(mix(-Math.PI / 2, -.34, st) + fl * (Math.PI * 2 - Math.PI / 2 - Math.PI + .34) + Math.sin(f * 8) * .35 * h, Math.sin(f * 7 + 2) * .4 * h, fl * c.spin * 1.2);
      const seen = S.marks > 0 && sweep.value.x > c.home.x ? 1 : 0; c.mk = mix(c.mk, seen * (t < 8 ? 1 : 0), 1 - Math.exp(-dt * 8)); c.marks.visible = c.mk > .02 && s > .9; c.marks.scale.set(1 + (1 - c.mk) * .4, 1 + (1 - c.mk) * .4, 1); });
    film(t); const aim = t < 1 ? [.0, -.12] : t < 4 ? [.05, -.15] : t < 6 ? [0, -.12] : t < 7 ? [.25, -.08] : [0, -.12]; light({ power: S.power * .85, cone: t < 4 ? .17 : .25, key: S.key, x: aim[0], y: aim[1], env: .06 + .26 * S.key }); dim.value = Math.min(dim.value, 1 - S.out);
    for (const k of [1, 2, 3]) once('page' + k, S.page > k - .85 && S.page < k, () => sound.cue('page')); once('fall', S.fall > .06 && S.fall < .6, () => sound.cue('paper')); once('up', S.up > .03 && S.up < .8, () => sound.cue('stand')); once('click', S.sweepOn > .4 && t < 7.7, () => sound.cue('shutter')); once('fire', S.fire > .05 && S.fire < .9 && t < 1, () => sound.cue('match')); },
  // Before anyone has begun: the same room, with the lamp still out.
  wait(dt, now) { this.play(0, dt, now); beads.visible = false; shade.value = 0; light({ power: .42, cone: .15, key: .2, x: 0, y: -.12, env: .09 }); dim.value *= .5; },
  rest() { shade.value = 0; room.visible = false; beads.visible = false; book.group.visible = false; book.flat = false; Object.assign(rig, { fov: FOV, set: false, near: .75, blur: 0, sway: 1 }); rig.pos.set(0, 0, CAM); rig.at.set(0, 0, 0); },
  // While someone reads, the book lies open beside the words, and its pages follow them.
  read(k, dt, t) { if (rig.set) this.rest(); const B = book.group, wide = innerWidth > innerHeight * 1.25; B.visible = wide; if (!wide) return; this.rk = mix(this.rk ?? 0, k, 1 - Math.exp(-dt * 1.6)); this.ra = mix(this.ra ?? 0, 1, 1 - Math.exp(-dt * 1.4)); book.open(1); book.turn(this.rk * 5.99); book.dim(this.ra * .95); const W = 2 * CAM * TAN * innerWidth / innerHeight; B.scale.setScalar(Math.min(1, W * .4 / .42)); B.position.set(-W * .275, .0, -.06); B.rotation.set(-.3, .2 + .03 * Math.sin(t * .3), .02); light({ power: .8, cone: .2, key: .95, x: -W * .27, y: 0, env: .36 }); },
  shut() { this.ra = 0; this.rk = 0; book.group.visible = false; } };
