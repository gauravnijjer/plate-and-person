// The visitor, given back their own face: cut out from their surroundings, with the outline the software reads, and a label that stays blank.
import * as THREE from 'three';
import { scene, solid, unit, spot, ease, mix, clamp } from './space.js';
import { Relief } from './relief.js';
import { cfg } from './config.js';
const own = document.getElementById('own'), box = new THREE.BoxGeometry(1, 1, 1);
export class Self {
  constructor(map) {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.at = new THREE.Vector2(); this.k = 0; this.a = 0; this.la = 0; this.n = -1;
    this.mask = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); this.mask.needsUpdate = true;
    const u = this.u = { map: { value: map }, uM: { value: this.mask }, uHas: { value: 0 }, uA: { value: 0 }, uFill: { value: 0 }, uEye: { value: new THREE.Vector2(.5, .5) }, uSp: { value: .15 }, uAsp: { value: 1.78 } };
    this.pic = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D map,uM;uniform float uHas,uA,uFill,uSp,uAsp;uniform vec2 uEye;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 t=vec2(1.-v.x,v.y),d=(v-uEye)*vec2(uAsp,1.)/uSp;float m=0.;
if(uHas>.5){for(int i=0;i<9;i++)m+=texture2D(uM,vec2(t.x,1.-t.y)+(vec2(mod(float(i),3.),floor(float(i)/3.))-1.)*.004).r;m=smoothstep(.42,.86,m/9.);}else m=1.-smoothstep(.82,1.12,length((d+vec2(0.,.35))/vec2(1.15,1.65)));
m*=smoothstep(-3.1,-1.7,d.y)*smoothstep(0.,.16,v.y)*(1.-smoothstep(2.1,3.1,abs(d.x)))*smoothstep(0.,.03,v.x)*smoothstep(0.,.03,1.-v.x)*smoothstep(0.,.03,1.-v.y);
float g=n(d*2.6)*.6+n(d*8.)*.4;m*=smoothstep(g-.2,g+.2,uFill*1.4-.2);
vec3 c=texture2D(map,t).rgb;c*=(1.1-.16*(d.x+1.)*.5)*vec3(1.03,1.,.95);c*=mix(.55,1.,smoothstep(-2.6,-.9,d.y));gl_FragColor=vec4(c*m*uA,m*uA);}` })); this.pic.renderOrder = 9; this.g.add(this.pic);
    // The outline: fine rods of light between the points the tracker finds.
    this.wire = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }), 160); this.wire.frustumCulled = false; this.wire.renderOrder = 15; this.wire.count = 0; this.g.add(this.wire); this.w = 0;
    // The label.
    this.tag = new THREE.Group(); this.slip = new THREE.Mesh(box, solid({ color: '#b39a6c', roughness: .95 })); this.rule = [0, 1, 2, 3].map(() => new THREE.Mesh(box, solid({ color: '#2a2016', roughness: .9 }))); this.bar = new THREE.Mesh(box, solid({ color: '#7d1710', roughness: .6 })); this.bar.renderOrder = 22; this.slip.castShadow = this.slip.receiveShadow = true; this.tag.add(this.slip, ...this.rule, this.bar); this.tag.visible = false; scene.add(this.tag);
    this.words = new Relief(own, { z: .1, sel: 'span', dark: true, depth: .13, fade: .5 }); this.guess = -1; }
  // face: the visitor's eyes in the camera picture. eye: where the sculpture's eyes are in the room. s: the sculpture's size over the size that fits the picture.
  place(dt, face, size, eye, s, snap) { const [w, h] = size, k = snap ? 1 : 1 - Math.exp(-dt / .8), ex = (face.eye[0] - .5) * w, ey = -(face.eye[1] - .5) * h; this.k = mix(this.k || s, s, k); if (snap) this.k = s; this.at.set(mix(this.at.x, eye.x - this.k * ex, k), mix(this.at.y, eye.y - this.k * ey, k)); this.size = size;
    this.pic.position.set(this.at.x, this.at.y, -.02); this.pic.scale.set(w * this.k, h * this.k, 1); this.u.uEye.value.set(face.eye[0], 1 - face.eye[1]); this.u.uSp.value = face.span; this.u.uAsp.value = w / h; return { x: this.at.x + this.k * ex, y: this.at.y + this.k * ey }; }
  // see, fill, trace: 0 to 1. How visible the person is, how much of them has filled in, how much of the outline is drawn.
  update(dt, tracker, see, fill, trace, label) {
    const e = 1 - Math.exp(-dt * 2.2); this.a = mix(this.a, see, e); this.w = mix(this.w, trace, e); this.g.visible = this.a > .004 || this.w > .004; this.u.uA.value = this.a; this.u.uFill.value = fill;
    const m = tracker.mask; if (m && m.n !== this.n && this.g.visible) { this.n = m.n; if (this.mask.image.width !== m.w) { this.mask.dispose(); this.mask = new THREE.DataTexture(m.d, m.w, m.h, THREE.RedFormat); this.mask.minFilter = this.mask.magFilter = THREE.LinearFilter; this.u.uM.value = this.mask; } else this.mask.image.data = m.d; this.mask.needsUpdate = true; this.u.uHas.value = 1; }
    const P = tracker.wire, E = tracker.edges; if (P && E && this.size && this.w > .004) { const [w, h] = this.size, k = this.k, q = i => A[i].set(this.at.x + k * (.5 - P[id * 3]) * w, this.at.y - k * (P[id * 3 + 1] - .5) * h, .004 - P[id * 3 + 2] * w * k * .6); let id = 0, c = 0; const total = Math.min(160, E.length);
      for (let i = 0; i < total; i++) { id = E[i][0]; q(0); id = E[i][1]; q(1); D.subVectors(A[1], A[0]); const l = D.length(); O.position.addVectors(A[0], A[1]).multiplyScalar(.5); O.quaternion.setFromUnitVectors(UP, D.normalize()); O.scale.set(.00062, l * 1.03, .00062); O.updateMatrix(); this.wire.setMatrixAt(c++, O.matrix); } this.wire.count = Math.floor(c * clamp(this.w * 1.25)); this.wire.instanceMatrix.needsUpdate = true; this.wire.material.color.setRGB(1.5, 1.2, .8).multiplyScalar(ease(this.w) * .8); this.wire.visible = true; } else this.wire.visible = false;
    this.label(dt, label); }
  // t: seconds since the label came, or -1. It tries one guess after another, strikes each out, and ends blank.
  label(dt, t) { this.la = clamp(this.la + (t >= 0 ? dt / 1.8 : -dt / 1.4)); this.tag.visible = this.la > 0; const G = cfg.guesses.split('\n').filter(Boolean), each = cfg.askTime * 2 / (G.length + .6), i = t < 1.6 ? -1 : Math.floor((t - 1.6) / each), v = ((t - 1.6) / each) % 1, live = i >= 0 && i < G.length;
    if (live ? this.guess !== i : this.guess !== -1) { this.guess = live ? i : -1; own.replaceChildren(...(live ? [Object.assign(document.createElement('span'), { textContent: G[i] })] : [])); } own.firstChild?.classList.toggle('on', live && v < .82);
    if (!this.tag.visible) return; const r = own.getBoundingClientRect(), U = unit(.085), l = 1 - Math.pow(1 - this.la, 3), fs = r.height / 1.5, W = Math.min(innerWidth * .7, fs * 13) * U, H = fs * 2.7 * U, lum = (m, x) => { m.userData.c ??= m.color.clone(); m.color.copy(m.userData.c).multiplyScalar(x); m.envMapIntensity = x * .5; }; spot(innerWidth / 2, r.top + r.height / 2, .085, this.tag.position); this.tag.position.z -= .004; this.tag.rotation.x = (1 - l) * -1.5; this.slip.scale.set(W, H, .006); const p = fs * .3 * U, w = .0006;
    [[0, H / 2 - p, W - p * 2, w], [0, p - H / 2, W - p * 2, w], [W / 2 - p, 0, w, H - p * 2], [p - W / 2, 0, w, H - p * 2]].forEach(([x, y, a, b], j) => { this.rule[j].position.set(x, y, .0031); this.rule[j].scale.set(a, b, .0006); lum(this.rule[j].material, ease(this.la * 1.6)); }); lum(this.slip.material, ease(this.la * 1.6));
    const word = this.words.units.find(x => !x.gone), cut = live && word ? ease((v - .5) / .2) * (1 - ease((v - .84) / .12)) : 0; this.bar.visible = cut > .01; if (word) { this.bar.scale.set((word.w + .012) * ease((v - .5) / .2), .0018, .0022); this.bar.position.set(-(word.w + .012) * (1 - ease((v - .5) / .2)) / 2, 0, .017); lum(this.bar.material, cut); } }
}
const A = [new THREE.Vector3(), new THREE.Vector3()], D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), O = new THREE.Object3D();
