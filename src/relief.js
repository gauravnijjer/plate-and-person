// Words as solid letters. The page lays the text out as usual, unseen, and each letter is then cut from its font and set in the room at that place.
import * as THREE from 'three';
import { cfg, onChange } from './config.js';
import { scene, hud, every, unit, spot, ease, mix, clamp, onSize } from './space.js';
import { shared } from './heads.js';
export const type = await fetch('fonts/type.json').then(r => r.json()); await Promise.all(['300 20px Voice', '400 20px Book'].map(f => document.fonts.load(f)));
const area = c => { let a = 0; for (let i = 0; i < c.length; i++) { const p = c[i].slice(-2), q = c[(i + 1) % c.length].slice(-2); a += p[0] * q[1] - q[0] * p[1]; } return a; }, cache = {};
const inside = (p, c) => { let r = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) { const a = c[i].slice(-2), b = c[j].slice(-2); if (a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
// One letter, one unit high, with a softened edge.
export function glyph(font, ch, depth = .09) { const id = font + ch + depth; if (id in cache) return cache[id]; const g = type[font].g[ch]; if (!g || !g[1].length) return cache[id] = null;
  const C = g[1].map(c => ({ c, a: area(c) })).sort((x, y) => Math.abs(y.a) - Math.abs(x.a)), sign = Math.sign(C[0].a), path = (P, c) => { P.moveTo(...c[0]); for (const s of c.slice(1)) s.length === 2 ? P.lineTo(...s) : s.length === 4 ? P.quadraticCurveTo(...s) : P.bezierCurveTo(...s); return P; };
  const S = C.filter(o => Math.sign(o.a) === sign).map(o => ({ c: o.c, s: path(new THREE.Shape(), o.c) })); for (const o of C) if (Math.sign(o.a) !== sign) (S.filter(s => inside(o.c[0].slice(-2), s.c)).pop() || S[0]).s.holes.push(path(new THREE.Path(), o.c));
  const G = new THREE.ExtrudeGeometry(S.map(s => s.s), { depth, curveSegments: 4, bevelEnabled: true, bevelThickness: .012, bevelSize: .006, bevelOffset: -.004, bevelSegments: 1 }); G.deleteAttribute('uv'); G.translate(0, 0, -depth); return cache[id] = G; }
// Letters at given places, joined into one shape. u runs 0 to 1 along the reading direction.
export function join(list) { let n = 0; for (const l of list) n += l.g.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n); let o = 0, i = 0;
  for (const { g, x, y, s } of list) { const p = g.attributes.position.array, q = g.attributes.normal.array, u = i++ / Math.max(1, list.length - 1); for (let k = 0; k < p.length; k += 3) { P[o * 3] = x + p[k] * s; P[o * 3 + 1] = y + p[k + 1] * s; P[o * 3 + 2] = p[k + 2] * s; N[o * 3] = q[k]; N[o * 3 + 1] = q[k + 1]; N[o * 3 + 2] = q[k + 2]; T[o++] = u; } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('u', new THREE.BufferAttribute(T, 1)); return G; }
export function setLine(font, text, size, align = 0) { let x = 0; const L = [], f = type[font]; [...text].forEach((c, i) => { const g = glyph(font, c); if (g) L.push({ g, x, y: 0, s: size }); x += ((f.g[c]?.[0] ?? .3) + (f.k[c + text[i + 1]] || 0)) * size; }); for (const l of L) l.x -= x * align; return { geo: join(L), width: x, list: L }; }
export function ink(o = {}) { return new THREE.ShaderMaterial({ transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uA: { value: 0 }, uInk: { value: new THREE.Color(1, 1, 1) }, uKey: shared.uKey, uS: { value: .02 }, uDark: { value: +!!o.dark }, uLift: { value: 0 } },
  vertexShader: `attribute float u;varying vec3 vN,vP;varying float vA;uniform float uA,uS;void main(){vA=smoothstep(0.,1.,uA*1.7-u*.7);vec3 p=position;p.z-=(1.-vA)*uS*2.2;p.y-=(1.-vA)*uS*.35;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `precision highp float;varying vec3 vN,vP;varying float vA;uniform vec3 uInk,uKey;uniform float uDark,uLift;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float f=smoothstep(.75,.97,dot(N,V)),k=max(dot(N,uKey),0.),s=pow(max(dot(N,normalize(uKey+V)),0.),30.);
  vec3 c=uInk*mix(.10+.62*k,.84+.2*k+uLift,f)+vec3(1.,.85,.62)*s*.28*(1.-f*.6);if(uDark>.5)c=uInk*(.45+.9*k)+vec3(1.,.9,.75)*s*.35*(1.-f);gl_FragColor=vec4(c*vA,vA);}` }); }
// A soft shadow behind words, so they stay readable over anything.
const shadeMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { a: { value: 0 }, r: { value: new THREE.Vector2(1, 1) } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 v;uniform float a;uniform vec2 r;void main(){vec2 q=max(abs(v)-r,0.)/(1.-r);float d=1.-smoothstep(0.,1.,length(q));gl_FragColor=vec4(0.,0.,0.,d*a);}' });
const plane = new THREE.PlaneGeometry(1, 1), all = []; const linear = new THREE.Color();
onChange(() => linear.set(cfg.ink).convertLinearToSRGB());
export class Relief {
  // sel picks the pieces that appear one by one. Each shows while it has the class "on".
  constructor(root, o = {}) { this.root = root; this.o = { z: .1, font: 'voice', back: 0, max: 1, ...o }; this.group = o.group || new THREE.Group(); if (!o.group) (o.hud ? hud : scene).add(this.group); this.units = []; this.dirty = true; new MutationObserver(() => this.dirty = true).observe(root, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); all.push(this); }
  build() { this.dirty = false; const o = this.o, els = o.sel ? [...this.root.querySelectorAll(o.sel)] : [this.root], old = this.units; this.units = [];
    for (const u of old) if (!els.includes(u.el)) { u.gone = true; this.units.push(u); }
    for (const el of els) { const was = old.find(u => u.el === el && !u.gone), made = this.cut(el); if (!made) { if (was) { was.gone = true; this.units.push(was); } continue; } if (was) { made.a = was.a; this.free(was); } this.units.push(made); } }
  cut(el) { const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize), z = this.o.z, U = unit(z), w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), R = document.createRange(), L = [], f = type[this.o.font]; let n, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    while (n = w.nextNode()) { let i = 0; for (const c of n.data) { const k = i; i += c.length; if (c === ' ' || c === '\n') continue; R.setStart(n, k); R.setEnd(n, i); const b = R.getBoundingClientRect(); if (!b.width) continue; const ch = cs.textTransform === 'uppercase' ? c.toUpperCase() : c, g = glyph(this.o.font, ch, this.o.depth); if (!g) continue;
      const base = b.top + b.height * f.asc / (f.asc - f.desc); L.push({ g, px: b.left, py: base, ch }); x0 = Math.min(x0, b.left); x1 = Math.max(x1, b.right); y0 = Math.min(y0, b.top); y1 = Math.max(y1, b.bottom); } }
    if (!L.length) return null; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; for (const l of L) { l.x = (l.px - cx) * U; l.y = (cy - l.py) * U; l.s = fs * U; }
    const u = { el, a: 0, w: (x1 - x0) * U, h: (y1 - y0) * U, list: L, g: new THREE.Group(), mat: ink(this.o) }; u.mat.uniforms.uS.value = fs * U; spot(cx, cy, z, u.g.position); if (this.o.group) u.g.position.sub(this.o.group.userData.home);
    if (this.o.loose) { u.bits = L.map((l, i) => { const m = new THREE.Mesh(l.g, u.mat); m.scale.setScalar(l.s); m.position.set(l.x, l.y, 0); m.userData = { x: l.x, y: l.y, i }; m.renderOrder = 21; m.castShadow = true; return m; }); u.g.add(...u.bits); } else { u.mesh = new THREE.Mesh(join(L), u.mat); u.mesh.renderOrder = 21; u.mesh.frustumCulled = false; u.g.add(u.mesh); }
    if (this.o.back) { const p = .09, s = new THREE.Mesh(plane, shadeMat()), W = u.w + p * 2, H = u.h + p * 1.3; s.scale.set(W, H, 1); s.material.uniforms.r.value.set(1 - p * 2 / W, 1 - p * 1.3 / H); s.position.z = -fs * U * .4; s.renderOrder = 20; u.shade = s; u.g.add(s); }
    this.group.add(u.g); return u; }
  free(u) { this.group.remove(u.g); u.mesh?.geometry.dispose(); u.mat.dispose(); u.shade?.material.dispose(); }
  update(dt) { if (this.dirty) this.build(); const fade = this.o.fade ?? cfg.fade;
    this.units = this.units.filter(u => { const lit = !u.gone && ((this.o.sel || this.o.line) && !this.o.whole ? u.el.classList.contains('on') : true) && (this.o.when ? this.o.when() : true), to = lit ? 1 : 0; u.a = clamp(u.a + Math.sign(to - u.a) * dt / fade * (lit ? 1 : 1.5)); if (Math.abs(u.a - to) < dt / fade) u.a = to;
      const e = ease(u.a), hov = this.o.button && (u.el.matches(':hover') || u.el.matches(':focus-visible') || u.el.classList.contains('call') && Math.sin(performance.now() / 420) > -.35); u.hov = mix(u.hov || 0, +!!hov, 1 - Math.exp(-dt * 12)); u.g.visible = u.a > 0; u.mat.uniforms.uA.value = e; u.mat.uniforms.uInk.value.copy(this.o.dark ? DARK : linear).multiplyScalar(this.o.max * (1 - u.hov) + u.hov); if (this.o.button) { u.g.position.z = u.z0 ??= u.g.position.z; u.g.position.z += u.hov * .012; }
      if (u.shade) u.shade.material.uniforms.a.value = e * this.o.back; if (u.gone && u.a <= 0) { this.free(u); return false; } return true; }); }
}
const DARK = new THREE.Color(.11, .075, .05);
onSize(() => all.forEach(r => r.dirty = true)); onChange(() => all.forEach(r => r.dirty = true)); every(dt => all.forEach(r => r.update(dt)));
