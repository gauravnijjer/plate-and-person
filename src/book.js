// The book as an object. The pages are photographs of the real pages of Volume One. The binding is ours and is left without a title.
import * as THREE from 'three';
import { solid, CAST, ease, clamp, mix } from './space.js';
const W = .2, H = W / .6877, T = .034, load = new THREE.TextureLoader();
export const tex = src => { const t = load.load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const canvas = (w, h, f) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
const rnd = (a, b) => a + Math.random() * (b - a);
// Woven bookcloth, worn at the corners.
const weave = canvas(512, 512, (x, w, h) => { const im = x.createImageData(w, h), d = im.data; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = 128 + 52 * Math.sin(i * Math.PI / 2) * Math.sin(j * Math.PI / 2) + 26 * Math.sin((i + j) * .7) + rnd(-26, 26), k = (j * w + i) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; } x.putImageData(im, 0, 0); }); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(3, 4.4);
const worn = canvas(512, 740, (x, w, h) => { x.fillStyle = '#4d1f19'; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const a = rnd(0, w), b = rnd(0, h), r = rnd(20, 110), g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, i % 2 ? 'rgba(20,6,5,.10)' : 'rgba(150,80,56,.05)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); }
  for (let i = 0; i < 900; i++) { const e = Math.random() < .5, a = e ? (Math.random() < .5 ? rnd(0, 9) : w - rnd(0, 9)) : rnd(0, w), b = e ? rnd(0, h) : (Math.random() < .5 ? rnd(0, 9) : h - rnd(0, 9)); x.fillStyle = `rgba(172,128,96,${rnd(.05, .4)})`; x.fillRect(a, b, rnd(1, 7), rnd(1, 7)); } }); worn.colorSpace = THREE.SRGBColorSpace;
const leaves = canvas(64, 512, (x, w, h) => { for (let i = 0; i < h; i++) { const v = rnd(150, 222) | 0; x.fillStyle = `rgb(${v},${v * .9 | 0},${v * .7 | 0})`; x.fillRect(0, i, w, 1); } }); leaves.colorSpace = THREE.SRGBColorSpace;
const blank = canvas(256, 372, (x, w, h) => { x.fillStyle = '#e3d5b0'; x.fillRect(0, 0, w, h); for (let i = 0; i < 50; i++) { const a = rnd(0, w), b = rnd(0, h), r = rnd(8, 70), g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, 'rgba(150,112,60,.07)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); } const g = x.createLinearGradient(w, 0, 0, 0); g.addColorStop(0, 'rgba(70,45,20,.45)'); g.addColorStop(.12, 'rgba(70,45,20,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }); blank.colorSpace = THREE.SRGBColorSpace;
const paper = map => solid({ map, roughness: .92, metalness: 0, specularIntensity: .25, envMapIntensity: .6 });
const S = 28;
function sheetGeo() { const g = new THREE.PlaneGeometry(1, 1, S, 1); g.attributes.position.setUsage(THREE.DynamicDrawUsage); return g; }
// Lay a page along a curve that starts at the spine. a is how far it has turned (0 to pi), k is how much it bends.
function curl(g, a, k, lift, back) { const p = g.attributes.position.array, n = g.attributes.normal.array; let x = 0, z = lift; const X = [0], Z = [z], A = []; for (let i = 0; i < S; i++) { const s = (i + .5) / S, t = a + k * Math.sin(Math.PI * Math.min(1, s * 1.15)) * (1 - s * .55); A.push(t); x += Math.cos(t) * W / S; z += Math.sin(t) * W / S; X.push(x); Z.push(z); }
  for (let r = 0; r < 2; r++) for (let i = 0; i <= S; i++) { const j = (r * (S + 1) + i) * 3, c = back ? S - i : i, t = A[Math.min(S - 1, c)]; p[j] = X[c]; p[j + 1] = (.5 - r) * H; p[j + 2] = Z[c]; const f = back ? -1 : 1; n[j] = -Math.sin(t) * f; n[j + 1] = 0; n[j + 2] = Math.cos(t) * f; }
  g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; g.computeBoundingSphere(); }
export class Book {
  constructor(pages) { const cloth = solid({ map: worn, bumpMap: weave, bumpScale: .55, roughness: .74, sheen: .35, sheenRoughness: .6, sheenColor: new THREE.Color('#8a4a38') }), gilt = solid({ color: '#d9ab5c', metalness: 1, roughness: .34 }), edge = solid({ map: leaves, roughness: .95 });
    this.group = new THREE.Group(); this.all = []; const put = (o, to = this.group) => { o.castShadow = o.receiveShadow = true; o.layers.enable(CAST); this.all.push(o); to.add(o); return o; }, B = .0036, O = .0055;
    const board = () => { const g = new THREE.Group(), m = put(new THREE.Mesh(new THREE.BoxGeometry(W + O, H + O * 2, B, 1, 1, 1), cloth), g); m.position.x = (W + O) / 2;
      for (const [i, t] of [[.0105, .0011], [.0145, .0005]]) { const w = W + O - i * 2, h = H + O * 2 - i * 2; for (const [x, y, a, b] of [[0, h / 2, w, t], [0, -h / 2, w, t], [w / 2, 0, t, h], [-w / 2, 0, t, h]]) { const e = put(new THREE.Mesh(new THREE.BoxGeometry(a, b, .0007), gilt), g); e.position.set((W + O) / 2 + x, y, B / 2); e.castShadow = false; } } return g; };
    this.back = board(); this.back.rotation.y = 0; this.back.position.z = -T - B; this.group.add(this.back);
    // Front board, hinged on the spine.
    this.front = board(); this.hinge = new THREE.Group(); this.front.position.z = B / 2 + .001; this.hinge.add(this.front); this.group.add(this.hinge);
    const pasted = put(new THREE.Mesh(new THREE.PlaneGeometry(W, H), paper(blank)), this.front); pasted.position.set(W / 2, 0, -B / 2 - .0004); pasted.rotation.y = Math.PI;
    this.spine = put(new THREE.Mesh(new THREE.CylinderGeometry(T / 2 + B, T / 2 + B, H + O * 2, 24, 1, false, Math.PI, Math.PI), cloth)); this.spine.scale.x = .42; this.spine.position.set(0, 0, -T / 2 - B / 2);
    this.block = put(new THREE.Mesh(new THREE.BoxGeometry(W, H, T), [edge, edge, edge, edge, edge, edge])); this.block.position.set(W / 2, 0, -T / 2 - .0008);
    // The turned leaves pile up on the left.
    this.sheets = pages.map((src, i) => { const f = sheetGeo(), b = sheetGeo(), m = new THREE.Group(), F = put(new THREE.Mesh(f, paper(tex(src))), m), K = put(new THREE.Mesh(b, paper(blank)), m); F.castShadow = i > 0; this.group.add(m); return { f, b, a: -1, m }; });
    this.turned = 0; this.open(0); this.turn(0); }
  // 0 closed, 1 lying open.
  // On a table the cover falls all the way back; in the air it stays a little raised.
  open(k) { this.hinge.rotation.y = -ease(k) * (this.flat ? 3.27 : 2.86); this.o = k; const f = k < .5 ? .93 : mix(.93, 1, ease((k - .5) * 2)); this.sheets?.forEach(s => s.m.scale.set(f, .985, 1)); }
  // How many leaves have turned. Fractions are leaves in the air.
  turn(n) { this.sheets.forEach((s, i) => { const last = i === this.sheets.length - 1, t = last ? 0 : ease(clamp(n - i)), under = i - Math.floor(n) > 1.01; s.m.visible = !under || t > 0; const id = t + (this.o < .5 ? 0 : 9) + (this.flat ? 20 : 0); if (id === s.a) return; s.a = id; const a = t * (this.flat ? 3.2 : 2.93), k = Math.sin(t * Math.PI) * -.95 + (this.o < .5 ? 0 : t < .5 ? .05 : -.05), lift = .0004 + (t < .5 ? (this.sheets.length - i) * .00025 : i * .00025); curl(s.f, a, k, lift + .0002, false); curl(s.b, a, k, lift, true); }); }
  dim(l) { for (const o of this.all) for (const m of [].concat(o.material)) { m.userData.c ??= m.color.clone(); m.color.copy(m.userData.c).multiplyScalar(l); m.envMapIntensity = l * .8; } }
}
export const PAGE = [W, H];
