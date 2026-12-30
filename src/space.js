// The room everything stands in: one camera, one set of lights, light you can see in the air, and the final picture.
import * as THREE from 'three';
import { N8AOPass } from '../vendor/n8ao/n8ao.js';
import { cfg } from './config.js';
export const FOV = 22, CAM = 1.6, TAN = Math.tan(FOV * Math.PI / 360);
export const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const gl = new THREE.WebGLRenderer({ canvas: document.getElementById('stage'), antialias: false, powerPreference: 'high-performance' });
gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.autoClear = false; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
export const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, .05, 20);
export const rig = { pos: new THREE.Vector3(0, 0, CAM), at: new THREE.Vector3(), sway: 1, px: 0, py: 0, fov: FOV, focus: 1.6, blur: 0, near: .75, set: false }; // where the camera wants to be
// Words that belong to the visitor rather than the scene hang in front of the picture, with a camera of their own.
export const hud = new THREE.Scene(), hudCam = new THREE.PerspectiveCamera(FOV, 1, .05, 20);
export const CAST = 1; // layer of things that throw shadows into the lit air

// ---- light. Everything made of ordinary material goes through solid(), so it matches the clay.
const key = new THREE.SpotLight(0xffe6c8, 7, 6, .5, .6, 2), beamLight = new THREE.SpotLight(0xffd9ad, 5, 6, .42, .7, 2), low = new THREE.HemisphereLight(0x6d6a72, 0x1a1008, .35);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = .4; key.shadow.camera.far = 4; key.shadow.bias = -.0006; key.shadow.normalBias = .0015; key.shadow.radius = 5;
scene.add(key, key.target, beamLight, beamLight.target, low);
{ const room = new THREE.Scene(), pane = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.background = new THREE.Color(0x070605); pane(0xffe2bd, 14, 3, 1.4, -4, 3.5, 3); pane(0xffd0a0, 7, .5, 5, 5, 1, 1.5); pane(0x9fb4d0, 2.2, 5, 1, 1, -4, 3); pane(0xffe9d0, 5, 4, .25, 0, 4, -4);
  const P = new THREE.PMREMGenerator(gl); scene.environment = P.fromScene(room, .03).texture; scene.environmentIntensity = .42; P.dispose(); }
export function solid(o, extra) {
  const m = new THREE.MeshPhysicalMaterial(o); m.onBeforeCompile = s => { extra?.(s); s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', `vec3 q=max(gl_FragColor.rgb,0.);q=pow(q/(1.+max(0.,max(q.r,max(q.g,q.b))-.75)*.8),vec3(1./2.2));gl_FragColor=vec4(q${o.transparent ? '*gl_FragColor.a' : ''},gl_FragColor.a);`); };
  if (o.transparent) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; }
  m.customProgramCacheKey = () => (extra ? extra.toString() : '') + !!o.transparent; return m; }

// ---- the beam: a shaft of light from high up behind, with real shadows in it
export const beam = { from: new THREE.Vector3(-1.02, .74, -.62), at: new THREE.Vector3(.02, -.02, .05), power: 0, cone: .2, key: 1 }, goal = { power: .5, cone: .2, key: 1, x: .02, y: -.02, env: .42 };
export const light = (o) => Object.assign(goal, o);
const beamCam = new THREE.PerspectiveCamera(40, 1, .5, 3.4); beamCam.layers.set(CAST);
const beamRT = new THREE.WebGLRenderTarget(1024, 1024, { depthTexture: new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType) });
const flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); flat.colorWrite = false;
export const casters = []; // extra scenes drawn into the beam (the sculpture brings its own)
const U = { uBeam: { value: beam.from }, uDir: { value: new THREE.Vector3() }, uCone: { value: .2 }, uPower: { value: 0 }, uTime: { value: 0 }, uBM: { value: new THREE.Matrix4() }, uBD: { value: beamRT.depthTexture } };
const cone = `uniform vec3 uBeam,uDir;uniform float uCone,uPower,uTime;uniform mat4 uBM;uniform sampler2D uBD;
float inCone(vec3 p){vec3 v=p-uBeam;float d=length(v),c=acos(clamp(dot(v/d,uDir),-1.,1.));return smoothstep(uCone,uCone*.35,c)*min(1.8,1.3/(d*d+.12));}
float lit(vec3 p){vec4 q=uBM*vec4(p,1.);vec3 s=q.xyz/q.w*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||q.w<0.)return 1.;return step(s.z-.0012,texture2D(uBD,s.xy).r);}`;

const sceneRT = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
const small = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), airRT = small(), b1 = small(), b2 = small();
const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); tri.frustumCulled = false; const post = new THREE.Scene(); post.add(tri); const still = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const pass = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;varying vec2 v;' + f, depthTest: false, depthWrite: false });
const run = (m, to) => { tri.material = m; gl.setRenderTarget(to); gl.render(post, still); };
const air = pass({ ...U, uD: { value: sceneRT.depthTexture }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uA: { value: .75 } }, cone + `uniform sampler2D uD;uniform mat4 uInv;uniform vec3 uCam;uniform float uA;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){if(uPower<.002){gl_FragColor=vec4(0.);return;}vec4 w=uInv*vec4(v*2.-1.,texture2D(uD,v).r*2.-1.,1.);vec3 r=w.xyz/w.w-uCam;float far=min(length(r),3.3);r=normalize(r);
float j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),a=uA,st=(far-a)/30.,s=0.;
for(int i=0;i<30;i++){vec3 p=uCam+r*(a+(float(i)+j)*st);float c=inCone(p);if(c>.002)s+=c*lit(p)*(.45+.95*n(p*4.2+vec3(uTime*.035,-uTime*.02,uTime*.02))*n(p*11.+vec3(0.,uTime*.03,0.)));}
float ph=.35+.65*pow(max(0.,dot(r,-uDir)*.5+.5),3.);gl_FragColor=vec4(s*st*uPower*ph*3.4);}`);
const blur = pass({ t: { value: null }, o: { value: new THREE.Vector2() }, k: { value: 0 } }, `uniform sampler2D t;uniform vec2 o;uniform float k;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);vec3 c=texture2D(t,v+o*float(i)).rgb;if(k>.5)c=max(c-.72,0.)*1.6;s+=min(c,vec3(3.))*g;w+=g;}gl_FragColor=vec4(s/w,1.);}`);
// Only for the furnished room: soft shadow where things touch (N8AO), and a lens that focuses at one distance.
const aoRT = small(), nearRT = small(), blurRT = small(), hudRT = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType });
let ao = null, turn = 0; const makeAO = () => { ao = new N8AOPass(scene, cam, sceneRT.width, sceneRT.height); ao.autoDetectTransparency = false; ao.beautyRenderTarget.dispose(); ao.beautyRenderTarget = sceneRT; Object.assign(ao.configuration, { autoRenderBeauty: false, transparencyAware: false, gammaCorrection: false, halfRes: true, aoRadius: .07, distanceFalloff: .6, intensity: 2.6, aoSamples: 12, denoiseSamples: 6, denoiseRadius: 10 }); ao.setSize(sceneRT.width, sceneRT.height); };
const lens = 'uniform sampler2D c,d;uniform vec4 L;uniform float asp;float dist(vec2 u){float z=texture2D(d,u).r*2.-1.;return 2.*L.z*L.w/(L.w+L.z-z*(L.w-L.z));}float coc(vec2 u){float z=dist(u);return clamp((z-L.x)/z*L.y,-1.,1.);}';
const LU = { c: { value: null }, d: { value: sceneRT.depthTexture }, L: { value: new THREE.Vector4(1, 0, .05, 20) }, asp: { value: 1 } };
const halve = pass(LU, lens + 'void main(){gl_FragColor=vec4(min(texture2D(c,v).rgb,vec3(4.)),coc(v));}');
const bokeh = pass({ t: { value: nearRT.texture }, r: { value: new THREE.Vector2() } }, `uniform sampler2D t;uniform vec2 r;void main(){vec4 m=texture2D(t,v);vec3 s=m.rgb;float w=1.,a=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.283,big=abs(m.a),q=1.;
for(int i=1;i<44;i++){float f=sqrt(float(i)/44.),g=float(i)*2.399963+a;vec4 k=texture2D(t,v+vec2(cos(g),sin(g))*f*r);float o=abs(k.a),b=k.a<m.a?o:min(o,abs(m.a)+.02),p=smoothstep(f-.12,f+.12,b+.02);p*=1.+dot(k.rgb,vec3(.25));s+=k.rgb*p;w+=p;if(k.a<0.)big=max(big,o*p*.9);}gl_FragColor=vec4(s/w,big);}`);
const focus = pass({ ...LU, px: { value: new THREE.Vector2() }, f: { value: blurRT.texture } }, lens + 'uniform sampler2D f;uniform vec2 px;void main(){vec4 b=vec4(0.);float z=0.;for(int i=0;i<9;i++){vec2 o=vec2(mod(float(i),3.),floor(float(i)/3.))-1.;float w=(2.-abs(o.x))*(2.-abs(o.y))/16.;b+=texture2D(f,v+o*px*2.)*w;z+=abs(coc(v+o*px*1.3))*w;}float k=smoothstep(.02,.15,max(z,b.a));gl_FragColor=vec4(mix(texture2D(c,v).rgb,b.rgb,k),1.);}'), lensRT = small();
const final = pass({ s: { value: sceneRT.texture }, hd: { value: hudRT.texture }, a: { value: airRT.texture }, b: { value: b1.texture }, px: { value: new THREE.Vector2() }, low: { value: 0 }, vig: { value: .5 }, gr: { value: .07 }, uTime: U.uTime, dim: { value: 1 } }, `uniform sampler2D s,a,b,hd;uniform vec2 px;uniform float vig,gr,uTime,dim,low;
float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=texture2D(s,v).rgb;float l=0.;for(int y=0;y<4;y++)for(int x=0;x<4;x++)l+=texture2D(a,v+(vec2(x,y)-1.5)*px).r;l/=16.;
c+=vec3(1.,.8,.56)*l*(1.-.45*min(1.,dot(c,vec3(.33))));c+=texture2D(b,v).rgb*vec3(1.,.9,.78)*.42;
vec2 q=(v-.5)*1.414;c*=1.-vig*smoothstep(.45,1.05,length(q));c*=1.-low*(.93*smoothstep(.40,.13,v.y)+.45*smoothstep(.88,1.,v.y));c*=dim;vec4 hh=texture2D(hd,v);c=c*(1.-hh.a)+hh.rgb;c=mix(c,1.-exp(-(c-.7)*1.6)*.3-vec3(0.),step(.7,c));
float g=r(floor(gl_FragCoord.xy)+fract(uTime*7.)*91.)-.5;c+=g*gr*.34*(.35+.65*sqrt(max(0.,dot(c,vec3(.33)))));gl_FragColor=vec4(c+(r(gl_FragCoord.xy)-.5)/255.,1.);}`);
export const dim = final.uniforms.dim, shade = final.uniforms.low; // shade darkens the foot of the picture, where the words are

// ---- dust in the beam
const N = 420, dp = new Float32Array(N * 3), ds = new Float32Array(N); for (let i = 0; i < N; i++) { dp[i * 3] = (Math.random() - .5) * 1.7; dp[i * 3 + 1] = (Math.random() - .5) * 1.3; dp[i * 3 + 2] = Math.random() * 1.5 - .75; ds[i] = Math.random(); }
const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('s', new THREE.BufferAttribute(ds, 1));
const motes = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  vertexShader: cone + `attribute float s;varying float l;uniform float uPx;void main(){vec3 p=position;float t=uTime*.012*(.4+s);p.x=mod(p.x+t+.03*sin(uTime*.13+s*40.)+.85,1.7)-.85;p.y=mod(p.y-t*.6+.02*sin(uTime*.17+s*70.)+.65,1.3)-.65;p.z+=.03*sin(uTime*.1+s*90.);l=inCone(p)*uPower*(.15+.85*pow(fract(s*77.),3.))*(.7+.3*sin(uTime*(.4+s)+s*50.));vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uPx*(1.4+2.6*fract(s*31.))/-m.z;}`,
  fragmentShader: 'varying float l;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.86,.66)*l*smoothstep(1.,.1,d)*.75,0.);}' })); motes.frustumCulled = false; motes.renderOrder = 30; scene.add(motes);

// ---- size, and stepping down if this computer can't keep up
let scale = 1; export const view = { get ratio() { return Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(6e6 / (innerWidth * innerHeight)))) * scale; } }; const sized = [];
export const onSize = f => { sized.push(f); f(); };
function size() { const r = view.ratio, w = Math.max(2, Math.round(innerWidth * r)), h = Math.max(2, Math.round(innerHeight * r)); gl.setPixelRatio(r); gl.setSize(innerWidth, innerHeight, false); sceneRT.setSize(w, h); hudRT.setSize(w, h); focus.uniforms.px.value.set(1 / w, 1 / h); aoRT.setSize(w, h); lensRT.setSize(w, h); nearRT.setSize(w >> 1, h >> 1); blurRT.setSize(w >> 1, h >> 1); ao?.setSize(w, h); airRT.setSize(innerWidth >> 1, innerHeight >> 1); for (const b of [b1, b2]) b.setSize(innerWidth >> 2, innerHeight >> 2);
  final.uniforms.px.value.set(1 / (innerWidth >> 1), 1 / (innerHeight >> 1)); motes.material.uniforms.uPx.value = r * 1.6 * innerHeight / 900; hudCam.aspect = cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); hudCam.updateProjectionMatrix(); sized.forEach(f => f()); }
addEventListener('resize', size); size(); gl.domElement.addEventListener('webglcontextlost', () => setTimeout(() => location.reload(), 1500));
let slow = 0; const pace = (dt, now) => { if (now < 4 || document.hidden) return; slow = clamp(slow + (dt > 1 / 45 || view.strain ? dt : -dt * .5), 0, 4); if (slow > 2 && scale > .55) { slow = 0; scale *= .85; size(); } };

// Screen pixels to a point in the room, at a chosen depth.
export const unit = z => 2 * (CAM - z) * TAN / innerHeight, spot = (x, y, z, v = new THREE.Vector3()) => v.set((x - innerWidth / 2) * unit(z), (innerHeight / 2 - y) * unit(z), z);

const jobs = []; export const every = f => jobs.push(f); let prev = 0, time = 0, errs = 0; const c0 = new THREE.Color(), v0 = new THREE.Vector3(), K = { x: 0, y: 0 };
export const clock = { fps: 60, get now() { return time; } };
function frame(ms) { requestAnimationFrame(frame); const dt = Math.min(.1, (ms - prev) / 1000); prev = ms; time = ms / 1000; clock.fps = mix(clock.fps, 1 / Math.max(.001, dt), .05); pace(dt, time);
  try { for (const f of jobs) f(dt, time); render(dt); errs = 0; } catch (e) { if (!errs++) console.error(e); if (errs > 120) location.reload(); } }
function render(dt) {
  const k = 1 - Math.exp(-dt * 1.7); beam.power = mix(beam.power, goal.power, k); beam.cone = mix(beam.cone, goal.cone, k); beam.key = mix(beam.key, goal.key, k); beam.at.x = mix(beam.at.x, goal.x, k); beam.at.y = mix(beam.at.y, goal.y, k); scene.environmentIntensity = mix(scene.environmentIntensity, goal.env, k);
  const a = cfg.keyAngle * Math.PI / 180, h = cfg.keyHeight * Math.PI / 180; key.position.set(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)).multiplyScalar(1.7); key.intensity = 7.6 * beam.key * cfg.key; key.target.position.set(beam.at.x * .5, beam.at.y * .5, 0);
  beamLight.position.copy(beam.from); beamLight.target.position.copy(beam.at); beamLight.angle = Math.min(1, beam.cone * 1.7); beamLight.intensity = 7 * beam.power; low.intensity = .3 * beam.key;
  K.x = mix(K.x, rig.px, 1 - Math.exp(-dt * 2.2)); K.y = mix(K.y, rig.py, 1 - Math.exp(-dt * 2.2)); cam.position.copy(rig.pos).add(v0.set((K.x + .1 * Math.sin(time * .13)) * .13 * rig.sway, (K.y + .1 * Math.sin(time * .17)) * .08 * rig.sway, 0)); cam.lookAt(rig.at); if (Math.abs(cam.fov - rig.fov) > 1e-4) { cam.fov = rig.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
  hudCam.position.set((K.x + .1 * Math.sin(time * .13)) * .10, (K.y + .1 * Math.sin(time * .17)) * .06, CAM); hudCam.lookAt(0, 0, 0); hudCam.updateMatrixWorld();
  U.uDir.value.copy(beam.at).sub(beam.from).normalize(); U.uCone.value = beam.cone; U.uPower.value = beam.power * cfg.beam; U.uTime.value = time;
  // What the beam sees.
  beamCam.fov = Math.min(110, beam.cone * 2 * 57.3 + 4); beamCam.position.copy(beam.from); beamCam.lookAt(beam.at); beamCam.updateProjectionMatrix(); beamCam.updateMatrixWorld(); U.uBM.value.multiplyMatrices(beamCam.projectionMatrix, beamCam.matrixWorldInverse);
  scene.updateMatrixWorld(); gl.shadowMap.autoUpdate = false; gl.setRenderTarget(beamRT); gl.clear(); if (U.uPower.value > .002) { scene.overrideMaterial = flat; gl.render(scene, beamCam); scene.overrideMaterial = null; for (const c of casters) { const s = c(); if (s) { beamCam.layers.enable(0); gl.render(s, beamCam); beamCam.layers.set(CAST); } } }
  gl.shadowMap.needsUpdate = true; gl.shadowMap.autoUpdate = true;
  gl.setRenderTarget(sceneRT); gl.setClearColor(c0.set(cfg.bg).convertLinearToSRGB(), 1); gl.clear(); gl.render(scene, cam);
  air.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); air.uniforms.uCam.value.copy(cam.position); air.uniforms.uA.value = rig.near; run(air, airRT);
  let pic = sceneRT; if (rig.set) { if (!ao) makeAO(); ao.render(gl, aoRT, null, dt, false); LU.c.value = aoRT.texture; LU.L.value.set(rig.focus, rig.blur, cam.near, cam.far); run(halve, nearRT); const R = .021; bokeh.uniforms.r.value.set(R / cam.aspect, R); run(bokeh, blurRT); run(focus, lensRT); pic = lensRT; }
  final.uniforms.s.value = pic.texture;
  if (rig.set || ++turn & 1) { gl.setRenderTarget(hudRT); gl.setClearColor(0, 0); gl.clear(); gl.render(hud, hudCam); }
  const w = b1.width, H = b1.height; let src = pic.texture; for (const [i, r] of [.5, 1, 2.2].entries()) for (const [x, y, to] of [[r / w, 0, b2], [0, r / H, b1]]) { blur.uniforms.t.value = src; blur.uniforms.k.value = +(!i && to === b2); blur.uniforms.o.value.set(x, y); run(blur, to); src = to.texture; }
  final.uniforms.vig.value = cfg.vignette; final.uniforms.gr.value = cfg.grain; run(final, null);
}
export const begin = () => requestAnimationFrame(frame);
addEventListener('pointermove', e => { rig.mx = e.clientX / innerWidth * 2 - 1; rig.my = 1 - e.clientY / innerHeight * 2; rig.mt = performance.now(); });
