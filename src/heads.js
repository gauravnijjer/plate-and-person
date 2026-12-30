import * as THREE from 'three';
import { ease, mix } from './space.js';
import { cfg } from './config.js';
import { unpack } from './unpack.js';

export const CENTRE_Y = .272, EYE_SPAN = .092;
export async function loadHeads() {
  const [man, all] = await Promise.all([fetch('models/busts.json').then(r => r.json()), unpack('busts')]), d = { ...man, ...all[''] };
  // Sculpted hair, brows, moustache and beard, for the busts that have them.
  d.hair = await fetch('models/hair.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
  // Clothes, necklaces, feathers and flowers.
  d.wear = await fetch('models/wear.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
  d.index = Object.fromEntries(man.expressions.map((n, i) => [n, i]));
  // Keep only the vertices each expression moves.
  d.sparse = man.expressions.map((_, e) => { const o = e * d.verts * 3, id = [], v = [];
    for (let i = 0; i < d.verts; i++) { const a = o + i * 3, x = d.expr[a], y = d.expr[a + 1], z = d.expr[a + 2]; if (x || y || z) { id.push(i * 3); v.push(x * man.eScale, y * man.eScale, z * man.eScale); } }
    return [Uint32Array.from(id), Float32Array.from(v)]; });
  delete d.expr; return d;
}
export const shared = { uKey: { value: new THREE.Vector3() }, uTone: { value: new THREE.Color() }, uShade: { value: new THREE.Color() },
  uL: { value: new THREE.Vector4() }, uM: { value: new THREE.Vector4() }, uEdge: { value: 60 }, uPoint: { value: 3 } };
export function syncLook(pxRatio) {
  const a = cfg.keyAngle * Math.PI / 180, h = cfg.keyHeight * Math.PI / 180;
  shared.uKey.value.set(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h));
  shared.uTone.value.set(cfg.tone).convertLinearToSRGB(); shared.uShade.value.set(cfg.shade).convertLinearToSRGB();
  shared.uL.value.set(cfg.key, cfg.wrap, cfg.fill, cfg.rim); shared.uM.value.set(cfg.ao, cfg.gloss, cfg.detail, cfg.glow);
  shared.uEdge.value = cfg.edge; shared.uPoint.value = cfg.dustSize * pxRatio;
}
// One person's sculpted parts. Fetched just before they are needed, so only one or two people are in memory.
let hands = null; const jobs = new Map();
function loadHair(id, man, kind = 'hair') {
  if (!hands) { hands = new Worker(new URL('./models.worker.js', import.meta.url), { type: 'module' }); hands.onmessage = ({ data: { key, out, error } }) => { const j = jobs.get(key); jobs.delete(key); error ? j.no(new Error(error)) : j.yes(out); }; hands.onerror = e => { for (const j of jobs.values()) j.no(new Error(e.message)); jobs.clear(); hands = null; }; }
  const { lines, ...parts } = man, name = `${kind}_${id}`, key = name + Math.random(); return new Promise((yes, no) => { jobs.set(key, { yes, no }); hands.postMessage({ key, name, man: parts }); });
}
const vert = `attribute float part,ao;attribute vec3 rest;varying vec3 vN,vP,vR;varying float vA,vPart;uniform float uPoint;
void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vR=rest;vA=ao;vPart=part;gl_Position=projectionMatrix*viewMatrix*w;gl_PointSize=uPoint;}`;
const frag = `precision highp float;varying vec3 vN,vP,vR;varying float vA,vPart;
uniform vec3 uKey,uTone,uShade;uniform vec4 uL,uM;uniform float uReveal,uOpacity,uEdge,uDust;uniform vec4 uFade;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
#ifndef SEA
uniform sampler2D uShMap;uniform mat4 uSh;uniform float uScale,uShOn;
float shade(vec3 p,vec3 N){vec4 q=uSh*vec4(p+N*.0016*uScale,1.);vec3 s=q.xyz/q.w*.5+.5;if(uShOn<.5||s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;
float a=h(p*4000.)*6.283,o=0.;mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
for(int i=0;i<14;i++){float t=float(i)*2.4,d=sqrt((float(i)+.5)/14.)*.0075;o+=step(s.z-.0022,texture2D(uShMap,s.xy+r*vec2(cos(t),sin(t))*d).r);}return o/14.;}
// Hand-finished clay: fine pores, soft tool marks and slight unevenness, fixed to the surface so they move with it.
// Each sitter's own facial lines, pressed into the clay.
uniform vec4 uLa[48],uLb[48];uniform int uLn;
float crease(vec3 p){float s=0.;for(int i=0;i<48;i++){if(i>=uLn)break;vec3 a=uLa[i].xyz,b=uLb[i].xyz-a,q=p-a;float t=clamp(dot(q,b)/dot(b,b),0.,1.),w=uLb[i].w*1.5,d=length(q-b*t)/w;if(d<3.)s+=uLa[i].w*exp(-d*d)*.8;}return -min(s,.0009)*(.82+.36*n(p*150.));}
float relief(vec3 p){return (n(p*1500.)*.00005+n(p*720.)*.00009+n(p*vec3(120.,430.,120.)+n(p*40.)*3.)*.00027+n(p*70.)*.0007)*uM.z*uScale
#ifndef HAIR
+crease(p)*uScale
#endif
;}
vec3 bump(vec3 P,vec3 N,float e){vec3 sx=dFdx(P),sy=dFdy(P),a=cross(sy,N),b=cross(N,sx);float d=dot(sx,a);return normalize(abs(d)*N-sign(d)*(dFdx(e)*a+dFdy(e)*b));}
#endif
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float p=vPart;bool eye=p>.5&&p<3.5;
float ao=pow(clamp((p>=3.5&&p<4.5?max(vA,.62):vA)*1.15,0.,1.),1.5*uM.x),sh=1.,mott=1.,rough=.52;
#ifndef SEA
vec3 G=N;float rl=relief(vR);
#ifdef CLOTH
rl=((sin(vR.y*3600.+sin(vR.x*90.))+sin((vR.x+vR.z)*3600.+sin(vR.y*80.)))*.00006+n(vR*950.)*.00022+n(vR*160.)*.0004)*uScale;
#endif
if(!eye)N=bump(vP,N,rl);
sh=shade(vP,G);mott=.86+.2*n(vR*85.)+.1*n(vR*420.);rough=.56+.2*n(vR*110.);
#endif
float nl=dot(N,uKey),d=max((nl+uL.y)/(1.+uL.y),0.);float ds=d*mix(1.,ao,.75)*mix(.0,1.,sh);
float nv=max(dot(N,V),0.),fr=pow(1.-nv,4.);
float rim=pow(1.-nv,3.)*uL.w*ao*(.35+.65*smoothstep(-.2,.8,dot(N,normalize(vec3(-uKey.x*1.4,.45,-.55)))));
vec3 Hh=normalize(uKey+V);float a2=rough*rough;a2*=a2;float nh=max(dot(N,Hh),0.),q=nh*nh*(a2-1.)+1.;float sp=a2/(3.14*q*q)*uM.y*(.35+fr)*ao*sh*max(nl,0.)*2.2;
// A broad, dim window of light on the shadow side.
float fl=max(dot(N,normalize(vec3(-uKey.x,.15,.75))),0.);
vec3 tone=uTone*mott,alb=vec3(1.);
#ifdef HAIR
#ifdef CLOTH
alb=vec3(.93,1.,1.06)*p*.0105;sp*=.25;
#else
alb=p>.5?mix(vec3(1.,.95,.91),vec3(.92,1.02,1.12),smoothstep(100.,180.,p))*p*.0115:vec3(.5,.44,.41);
#endif
p=0.;eye=false;sp*=.7;
#endif
if(p>.5&&p<1.5)alb=vec3(1.18,1.2,1.2);else if(p>=1.5&&p<2.5)alb=vec3(.3,.24,.2);else if(p>=2.5&&p<3.5)alb=vec3(.02);else if(p>=3.5&&p<4.5)alb=vec3(1.1);else if(p>=4.5)alb=vec3(.4,.32,.3);
if(eye){sp=pow(nh,260.)*1.5*sh+pow(max(dot(N,normalize(normalize(vec3(-uKey.x*.8,.5,.8))+V)),0.),120.)*.22;sp*=smoothstep(.0,.12,ao);sp+=pow(max(dot(N,normalize(normalize(vec3(uKey.x*.45,.35,1.))+V)),0.),420.)*.75;}
float lum=ds*uL.x+uL.z*ao*(.45+.35*N.y+.5*fl);
// Warm light carried through the edge of the shadow.
vec3 warm=uTone*vec3(1.1,.75,.5)*uM.w*exp(-pow((nl+.02)*5.,2.))*(.35+.65*sh)*ao*.3;
vec3 c=(mix(uShade,tone,clamp(lum,0.,1.35))+(eye?vec3(0.):warm))*alb+mix(uTone,vec3(1.,.96,.9),.55)*(rim+sp);
#ifdef WEAR
float fade=smoothstep(.058,.118,vR.y+.012*smoothstep(0.,.1,vR.z))*(1.-smoothstep(.108,.168,abs(vR.x)));
#else
float fade=smoothstep(uFade.x,uFade.y,vR.y+.02*smoothstep(0.,.1,vR.z))*(1.-smoothstep(uFade.z,uFade.w,abs(vR.x))*(1.-smoothstep(.15,.2,vR.y)));
#ifdef CLOTH
fade*=smoothstep(.118,.185,vR.y);
#endif
#endif
float g=n(vR*uEdge)*.6+n(vR*uEdge*.27+4.)*.4;
float s=smoothstep(g-.22,g+.22,uReveal*1.5-.25)*fade,a=s*uOpacity;
if(uDust>.5&&distance(gl_PointCoord,vec2(.5))>.5)discard;
#ifdef SEA
#if defined(CROWD)||defined(HAIR)
gl_FragColor=vec4(c*a,s*clamp(uOpacity*5.,0.,1.));
#else
gl_FragColor=vec4(c*a,s*.92*clamp(uOpacity*5.,0.,1.));
#endif
#else
gl_FragColor=vec4(c*a,a);
#endif
}`;
export function headMaterial(sea, more = {}) {
  return new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, defines: { ...(sea ? { SEA: 1 } : {}), ...more }, transparent: true, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...shared, uReveal: { value: 1 }, uOpacity: { value: 1 }, uFade: { value: new THREE.Vector4(.095, .2, .075, .15) }, uDust: { value: 0 }, uShMap: { value: null }, uSh: { value: new THREE.Matrix4() }, uScale: { value: 1 }, uShOn: { value: 0 },
      ...(sea ? {} : { uLa: { value: Array.from({ length: 48 }, () => new THREE.Vector4()) }, uLb: { value: Array.from({ length: 48 }, () => new THREE.Vector4(0, 0, 1, 1)) }, uLn: { value: 0 } }) } });
}
export function normals(P, tri, N) {
  N.fill(0);
  for (let t = 0; t < tri.length; t += 3) { const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3;
    const ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; }
}
export function geometry(d, tri) {
  const g = new THREE.BufferGeometry(), n = d.verts * 3, dyn = () => new THREE.BufferAttribute(new Float32Array(n), 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', dyn()); g.setAttribute('normal', dyn()); g.setAttribute('rest', dyn());
  g.setAttribute('part', new THREE.BufferAttribute(d.part, 1)); g.setAttribute('ao', new THREE.BufferAttribute(d.ao, 1, true));
  g.setIndex(new THREE.BufferAttribute(tri, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .25, 0), .5); return g;
}
export function neutral(d, i, out) { const o = i * d.verts * 3; for (let k = 0; k < out.length; k++) out[k] = d.heads[o + k] * d.vScale; }
export function addExpr(d, name, w, out) { const [id, v] = d.sparse[d.index[name]]; for (let k = 0, j = 0; k < id.length; k++, j += 3) { const a = id[k]; out[a] += v[j] * w; out[a + 1] += v[j + 1] * w; out[a + 2] += v[j + 2] * w; } }

// The one head a visitor inhabits.
export class LiveHead {
  constructor(d, scene) {
    this.d = d; this.geo = geometry(d, d.tri); this.base = new Float32Array(d.verts * 3); this.tmp = new Float32Array(d.verts * 3);
    this.group = new THREE.Group(); this.mat = headMaterial(false);
    const pre = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: 'void main(){gl_FragColor=vec4(0.);}', uniforms: { uPoint: { value: 1 } }, colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pre.renderOrder = 10;
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.renderOrder = 11; this.mat.depthFunc = THREE.LessEqualDepth;
    this.points = new THREE.Points(this.geo, this.mat); this.points.renderOrder = 11;
    // The key light's own view of the head, for shadows under the brow, nose and jaw.
    this.rt = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) });
    this.lightCam = new THREE.OrthographicCamera(-.24, .24, .24, -.24, 0, 1); this.lightScene = new THREE.Scene();
    this.caster = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: 'varying vec3 vR;uniform float uCut;void main(){if(uCut>.5&&(vR.y<.105||abs(vR.x)>.145))discard;gl_FragColor=vec4(1.);}', uniforms: { uPoint: { value: 1 }, uCut: { value: 0 } }, side: THREE.DoubleSide }));
    this.caster.matrixAutoUpdate = false; this.caster.frustumCulled = false; this.lightScene.add(this.caster); this.mat.uniforms.uShMap.value = this.rt.depthTexture;
    this.group.add(pre, this.mesh, this.points); this.group.visible = false; scene.add(this.group);
    this.hairMat = headMaterial(false); this.hairMat.uniforms = this.mat.uniforms; this.hairMat.defines.HAIR = 1; this.hair = null;
    this.clothMat = headMaterial(false); this.clothMat.uniforms = this.mat.uniforms; Object.assign(this.clothMat.defines, { HAIR: 1, CLOTH: 1 });
    this.wearMats = [{ HAIR: 1, WEAR: 1 }, { HAIR: 1, CLOTH: 1, WEAR: 1 }].map(d => { const m = headMaterial(false); m.uniforms = this.mat.uniforms; Object.assign(m.defines, d); return m; });
    this.q = new THREE.Quaternion(); this.eye = new THREE.Vector3(); this.weights = {}; this.gaze = [0, 0]; this.pick(0);
  }
  pick(i) { this.id = i; neutral(this.d, i, this.base); this.geo.attributes.rest.array.set(this.base); this.geo.attributes.rest.needsUpdate = true;
    this.J = this.d.joints[i].map(j => new THREE.Vector3(...j)); this.rest = this.J[2].clone().add(this.J[3]).multiplyScalar(.5).add(new THREE.Vector3(0, 0, .012)); }
  // Scalp locks ride rigidly on the skull. Facial hair is rooted in the skin, so it moves with every expression.
  fetchHair(id) { if (this.ahead?.id === id) return this.ahead.parts; const man = this.d.hair[id], worn = this.d.wear[id], part = (m, k) => m ? loadHair(id, m, k).catch(e => (console.error(e), {})) : {};
    const parts = Promise.all([part(man, 'hair'), part(worn, 'wear')]).then(([a, b]) => { const all = { ...a }; for (const k in b) all[k in a ? '+' + k : k] = b[k]; return all; }); this.ahead = { id, parts }; return parts; }
  async setHair(id) {
    this.who = id; this.clearHair(); const man = this.d.hair[id], worn = this.d.wear[id], L = man?.lines || [], u = this.mat.uniforms;
    u.uLn.value = L.length; L.forEach((l, i) => { u.uLa.value[i].set(l[0], l[1], l[2], l[3]); u.uLb.value[i].set(l[4], l[5], l[6], l[7]); });
    if (!man && !worn) return; const parts = await this.fetchHair(id); if (this.ahead?.id === id) this.ahead = null; if (this.who === id) { this.clearHair(); this.addHair(parts); }
  }
  // Highest point of hair or headwear, in head units.
  get top() { return this.hair?.length ? this.hairTop : CENTRE_Y + .14; }
  clearHair() { for (const m of this.hair || []) { this.group.remove(m.mesh); this.lightScene.remove(m.cast); m.mesh.geometry.dispose(); } this.hair = null; }
  addHair(parts) {
    const over = Object.keys(parts).some(k => k === 'wearcloth' && parts[k].t.length > 3e4), on = over || 'wearmetal' in parts; this.mat.uniforms.uFade.value.set(...(over ? [.07, .13, .10, .14] : on ? [.078, .142, .082, .134] : [.095, .2, .075, .15]));
    this.hairTop = CENTRE_Y + .14; for (const h of Object.values(parts)) for (let i = 1; i < h.p.length; i += 3) if (h.p[i] > this.hairTop) this.hairTop = h.p[i];
    this.hair = Object.entries(parts).map(([k, h]) => { const g = new THREE.BufferGeometry(), n = h.p.length / 3, N = Float32Array.from(h.n, x => x / 127);
      g.setAttribute('position', new THREE.BufferAttribute(h.p.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N.slice(), 3)); g.setAttribute('rest', new THREE.BufferAttribute(h.p, 3));
      g.setAttribute('ao', new THREE.BufferAttribute(h.a, 1, true)); g.setAttribute('part', new THREE.BufferAttribute(h.t || new Uint8Array(n), 1)); g.setIndex(new THREE.BufferAttribute(h.i, 1));
      const mesh = new THREE.Mesh(g, k.startsWith('wear') ? this.wearMats[+k.endsWith('cloth')] : k.endsWith('cloth') ? this.clothMat : this.hairMat), cast = new THREE.Mesh(g, this.caster.material); mesh.renderOrder = 12; for (const o of [mesh, cast]) { o.matrixAutoUpdate = false; o.frustumCulled = false; }
      this.group.add(mesh); this.lightScene.add(cast); return { mesh, cast, h, N, face: !!h.r, wear: k.startsWith('wear') }; });
  }
  poseHair(Mh, Mn) {
    const e = Mh.elements, P = this.geo.attributes.position.array;
    for (const m of this.hair || []) { if (!m.face) { m.mesh.matrix.copy(m.wear ? Mn : Mh); continue; }
      const { p, r } = m.h, N = m.N, A = m.mesh.geometry.attributes, a = A.position.array, n = A.normal.array, B = this.base;
      for (let i = 0, v = 0; i < r.length; i++, v += 3) { const q = r[i] * 3, x = p[v] - B[q], y = p[v + 1] - B[q + 1], z = p[v + 2] - B[q + 2], u = N[v], w = N[v + 1], t = N[v + 2];
        a[v] = P[q] + e[0] * x + e[4] * y + e[8] * z; a[v + 1] = P[q + 1] + e[1] * x + e[5] * y + e[9] * z; a[v + 2] = P[q + 2] + e[2] * x + e[6] * y + e[10] * z;
        n[v] = e[0] * u + e[4] * w + e[8] * t; n[v + 1] = e[1] * u + e[5] * w + e[9] * t; n[v + 2] = e[2] * u + e[6] * w + e[10] * t; }
      A.position.needsUpdate = A.normal.needsUpdate = true; }
  }
  // What the light beam sees: only the part of the bust that is visible, not the faded lower edge.
  forBeam() { this.caster.material.uniforms.uCut.value = 1; return this.group.visible ? this.lightScene : null; }
  shadow(gl) { this.caster.material.uniforms.uCut.value = 0; this.group.updateMatrixWorld();
    for (const m of this.hair || []) { m.cast.matrix.multiplyMatrices(this.group.matrixWorld, m.mesh.matrix); m.cast.matrixWorldNeedsUpdate = true; }
    this.group.updateMatrixWorld(); const s = this.group.scale.x, c = new THREE.Vector3(0, .25, .02).applyMatrix4(this.group.matrixWorld), L = this.lightCam;
    L.left = L.bottom = -.24 * s; L.right = L.top = .24 * s; L.far = s; L.position.copy(c).addScaledVector(shared.uKey.value, .5 * s); L.up.set(0, 1, .001); L.lookAt(c); L.updateProjectionMatrix(); L.updateMatrixWorld();
    this.caster.matrix.copy(this.group.matrixWorld); this.caster.matrixWorldNeedsUpdate = true; gl.setRenderTarget(this.rt); gl.clear(); gl.render(this.lightScene, L); gl.setRenderTarget(null);
    const u = this.mat.uniforms; u.uSh.value.multiplyMatrices(L.projectionMatrix, L.matrixWorldInverse); u.uScale.value = s; u.uShOn.value = cfg.shadows ? 1 : 0;
  }
  update() {
    const { d, tmp, J } = this; tmp.set(this.base);
    for (const k in this.weights) if (this.weights[k] > .004) addExpr(d, k, this.weights[k], tmp);
    const I = new THREE.Quaternion(), qn = I.clone().slerp(this.q, .35), qh = qn.clone().invert().multiply(this.q);
    const about = (p, q) => new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition(p.clone().sub(p.clone().applyQuaternion(q)));
    const Mn = about(J[0], qn), Mh = Mn.clone().multiply(about(J[1], qh));
    const qe = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.gaze[1], this.gaze[0], 0, 'YXZ'));
    const M = [Mn, Mh, Mh.clone().multiply(about(J[2], qe)), Mh.clone().multiply(about(J[3], qe))].map(m => m.elements);
    const P = this.geo.attributes.position.array, S = d.skin;
    for (let i = 0, v = 0; i < d.verts; i++, v += 3) { const x = tmp[v], y = tmp[v + 1], z = tmp[v + 2]; let X = 0, Y = 0, Z = 0;
      for (let j = 0; j < 4; j++) { const w = S[i * 4 + j]; if (!w) continue; const m = M[j]; X += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); Y += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); Z += w * (m[2] * x + m[6] * y + m[10] * z + m[14]); }
      P[v] = X; P[v + 1] = Y; P[v + 2] = Z; }
    this.poseHair(Mh, Mn); normals(P, d.tri, this.geo.attributes.normal.array);
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
    this.eye.copy(this.rest).applyMatrix4(Mh);
    const dust = cfg.material === 'dust'; this.mesh.visible = !dust; this.points.visible = dust; this.mat.uniforms.uDust.value = +dust;
  }
}

// Faces adrift: each fades up, wanders, fades out, and returns as someone else.
export class Sea {
  constructor(d, scene) { this.d = d; this.items = []; this.group = new THREE.Group(); scene.add(this.group); this.level = 0; this.tmp = new Float32Array(d.verts * 3); }
  spawn(it, first) {
    it.id = Math.floor(Math.random() * this.d.count); const P = it.geo.attributes.position.array; neutral(this.d, it.id, P);
    addExpr(this.d, 'eyes_closed_l', .92, P); addExpr(this.d, 'eyes_closed_r', .92, P); normals(P, this.d.ext, it.geo.attributes.normal.array); it.geo.attributes.rest.array.set(P);
    for (const k of ['position', 'normal', 'rest']) it.geo.attributes[k].needsUpdate = true;
    // Best of several candidates, so faces do not pile up.
    let best = -1; for (let n = 0; n < 12; n++) { const c = [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random()];
      const m = Math.min(9, ...this.items.filter(o => o !== it && o.at).map(o => Math.hypot(o.at[0] - c[0], o.at[1] - c[1], .5 * (o.at[2] - c[2])))); if (m > best) { best = m; it.at = c; } }
    it.age = first ? Math.random() : 0; it.life = .7 + Math.random() * .6; it.s = Array.from({ length: 6 }, () => Math.random() * 2 - 1); it.open = 0; it.f = 0; if (it.shut) it.geo.setIndex(it.shut);
  }
  // Open or close the eyes of one face, a little at a time.
  lids(it, n) { it.open = n; const P = it.geo.attributes.position.array, c = .92 * (1 - n / 6); neutral(this.d, it.id, P); addExpr(this.d, 'eyes_closed_l', c, P); addExpr(this.d, 'eyes_closed_r', c, P); normals(P, n ? this.d.tri : this.d.ext, it.geo.attributes.normal.array); if (!it.shut) { it.shut = it.geo.index; it.full = new THREE.BufferAttribute(this.d.tri, 1); } it.geo.setIndex(n ? it.full : it.shut); it.geo.attributes.position.needsUpdate = it.geo.attributes.normal.needsUpdate = true; }
  update(dt, time, aspect, tan, camZ, facing = 0, ex = 0, ey = 0) {
    while (this.items.length < cfg.seaCount) { const geo = geometry(this.d, this.d.ext), mat = headMaterial(true), m = new THREE.Mesh(geo, mat); m.frustumCulled = false; const it = { geo, mat, m }; this.items.push(it); this.group.add(m); this.spawn(it, true); if (this.items.length % 4 === 0) break; }
    while (this.items.length > cfg.seaCount) { const it = this.items.pop(); this.group.remove(it.m); it.geo.dispose(); it.mat.dispose(); }
    this.group.visible = this.level > .002; const k = cfg.seaDrift;
    { const it = this.items.find(i => i.at[2] < .6 && i.open !== (facing > .5 ? (i.f > .35 ? 6 : i.open) : 0)); if (it) this.lids(it, it.open + (facing > .5 ? 1 : -1)); }
    for (const it of this.items) {
      it.age += dt / (cfg.seaLife * it.life); if (it.age >= 1) this.spawn(it, false);
      const [x, y, z] = it.at, s = it.s, depth = -.25 - z * cfg.seaDepth, half = (camZ - depth) * tan, u = it.age - .5;
      it.m.position.set((x * 1.02 + u * s[0] * .35 * k) * half * aspect, (y * .92 + u * s[1] * .25 * k + .02 * Math.sin(time * .2 + s[2] * 9)) * half - CENTRE_Y * cfg.seaScale, depth);
      it.m.rotation.set(.12 * s[3] + .06 * Math.sin(time * .11 * k + s[4] * 9), .5 * s[2] + .25 * Math.sin(time * .07 * k + s[5] * 9), .12 * s[4]); it.m.scale.setScalar(cfg.seaScale); it.f = mix(it.f, facing, 1 - Math.exp(-dt * (.55 + .4 * s[0]))); if (it.f > .002) { const k = ease(it.f), p = it.m.position, dz = camZ - depth; it.m.rotation.set(mix(it.m.rotation.x, -Math.atan2(ey - p.y - CENTRE_Y * cfg.seaScale, dz), k), mix(it.m.rotation.y, Math.atan2(ex - p.x, dz), k), it.m.rotation.z * (1 - k)); }
      const e = Math.sin(Math.PI * it.age) ** 2; it.mat.uniforms.uOpacity.value = e * this.level * (1 - .72 * z) * mix(1, ease(((it.m.position.y + CENTRE_Y * cfg.seaScale) / half + .78) / .42), it.f); it.mat.uniforms.uReveal.value = .25 + .75 * e;
    }
  }
}
