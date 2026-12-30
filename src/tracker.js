import * as THREE from 'three';
import { raw } from './unpack.js';

// MediaPipe blendshape -> GNM OpenXR blendshape(s). '#' is the side, swapped because the screen is a mirror.
const MAP = { 'browDown#': 'brow_lowerer_#', browInnerUp: 'inner_brow_raiser_*', 'browOuterUp#': 'outer_brow_raiser_#', cheekPuff: 'cheek_puff_*', 'cheekSquint#': 'cheek_raiser_#',
  'eyeBlink#': 'eyes_closed_#', 'eyeLookDown#': 'eyes_look_down_#', 'eyeLookUp#': 'eyes_look_up_#', 'eyeSquint#': 'lid_tightener_#', 'eyeWide#': 'upper_lid_raiser_#', jawForward: 'jaw_thrust', jawOpen: 'jaw_drop',
  mouthClose: 'lips_toward', 'mouthDimple#': 'dimpler_#', 'mouthFrown#': 'lip_corner_depressor_#', 'mouthLowerDown#': 'lower_lip_depressor_#', 'mouthPress#': 'lip_pressor_#', mouthPucker: 'lip_pucker_*',
  mouthRollLower: 'lip_suck_*b', mouthRollUpper: 'lip_suck_*t', mouthShrugLower: 'chin_raiser_b', mouthShrugUpper: 'chin_raiser_t', 'mouthSmile#': 'lip_corner_puller_#', 'mouthStretch#': 'lip_stretcher_#',
  'mouthUpperUp#': 'upper_lip_raiser_#', 'noseSneer#': 'nose_wrinkler_#', mouthFunnel: 'lip_funneler_*&', jawLeft: 'jaw_sideways_right', jawRight: 'jaw_sideways_left', mouthLeft: 'mouth_right', mouthRight: 'mouth_left' };
const TABLE = []; for (const [a, b] of Object.entries(MAP)) {
  if (a.includes('#')) { TABLE.push([a.replace('#', 'Left'), [b.replace('#', 'r')]], [a.replace('#', 'Right'), [b.replace('#', 'l')]]); continue; }
  let o = b.includes('*') ? ['l', 'r'].map(s => b.replace('*', s)) : [b]; if (b.includes('&')) o = o.flatMap(s => ['b', 't'].map(t => s.replace('&', t))); TABLE.push([a, o]); }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export class Tracker {
  constructor(video) { this.video = video; this.face = null; this.error = 'Starting camera'; this.last = 0; this.fps = 0; }
  // The tracker loads straight away. The camera is not touched until the visitor agrees.
  async init(agreed) { await Promise.all([this.load(), Promise.resolve(agreed).then(() => this.open())]); }
  async load() {
    const at = p => new URL(p, document.baseURI).href, T = { bundle: at('vendor/mediapipe/vision_bundle.mjs'), loader: at('vendor/mediapipe/wasm/vision_wasm_internal.js'), wasm: at('vendor/mediapipe/wasm/vision_wasm_internal.wasm.z'), model: at('models/face_landmarker.task') };
    try { await this.inWorker(T); } catch (e) { console.warn('Tracking runs on the page instead', e); await this.onPage(T); }
  }
  inWorker(T) { return new Promise((yes, no) => { const w = new Worker(new URL('./tracker.worker.js', import.meta.url)); w.onerror = e => { w.terminate(); no(new Error(e.message)); };
    w.onmessage = ({ data: m }) => { if (m.failed) { w.terminate(); return no(new Error(m.failed)); } if (m.ready) { this.edges = m.edges; this.worker = w; return yes(); } if (m.bad) console.warn(m.bad); this.busy = false; if (m.mask) this.mask = { ...m.mask, n: (this.mask?.n || 0) + 1 }; if (!this.error) this.take(m.r); }; w.postMessage({ init: true, ...T }); }); }
  // For browsers that cannot track in the background.
  async onPage(T) { const bin = await raw(T.wasm), make = delegate => FaceLandmarker.createFromOptions({ wasmLoaderPath: T.loader, wasmBinaryPath: URL.createObjectURL(new Blob([bin], { type: 'application/wasm' })) }, { baseOptions: { modelAssetPath: T.model, delegate }, runningMode: 'VIDEO', numFaces: 2, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
    const { FaceLandmarker } = await import('../vendor/mediapipe/vision_bundle.mjs'); try { this.lm = await make('GPU'); } catch { this.lm = await make('CPU'); } }
  async open() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: 'user' } });
      this.video.srcObject = s; await this.video.play(); this.error = '';
      s.getVideoTracks()[0].addEventListener('ended', () => { this.face = null; this.error = 'Camera disconnected'; this.retry(); });
    } catch (e) { this.error = e.name === 'NotAllowedError' ? 'The camera is off. To take part, allow it in the browser and reload the page.' : 'No camera found. Trying again.'; e.name === 'NotAllowedError' ? this.wait() : this.retry(); }
  }
  // A no is a no: do not ask again unless the visitor changes the setting themselves.
  async wait() { try { const p = await navigator.permissions.query({ name: 'camera' }); p.onchange = () => { if (p.state === 'granted') { p.onchange = null; this.open(); } }; } catch {} }
  // Load the outline model shortly before the ending needs it.
  prepare() { this.worker?.postMessage({ outline: new URL('models/selfie_multiclass.tflite', document.baseURI).href, small: new URL('models/selfie_segmenter.tflite', document.baseURI).href }); }
  retry() { clearTimeout(this.t); this.t = setTimeout(() => this.open(), 4000); }
  // Returns null when no one is there. Everything stays in memory; no frame is kept.
  read(now, interval) {
    const v = this.video; if (!(this.lm || this.worker) || this.error || this.busy || v.readyState < 2 || now - this.last < interval || v.currentTime === this.vt) return this.face;
    this.vt = v.currentTime; this.fps += (1000 / Math.max(1, now - this.last) - this.fps) * .1; this.last = now;
    if (this.worker) { this.busy = true; createImageBitmap(v).then(frame => this.worker.postMessage({ frame, now, full: this.full }, [frame]), () => { this.busy = false; }); return this.face; }
    return this.take(this.lm.detectForVideo(v, now));
  }
  take(r) { const v = this.video; this.box = this.points = null; if (!r) return this.face = null; let best = -1, size = 0;
    r.faceLandmarks.forEach((l, i) => { const h = Math.hypot((l[10].x - l[152].x) * v.videoWidth / v.videoHeight, l[10].y - l[152].y); if (h > size) { size = h; best = i; } });
    this.wire = best < 0 ? null : r.wire?.[best] || null;
    if (best < 0 || !r.facialTransformationMatrixes[best]) return this.face = null;
    this.points = r.faceLandmarks[best];
    { const L = r.faceLandmarks[best], h = Math.hypot((L[10].x - L[152].x) * v.videoWidth / v.videoHeight, L[10].y - L[152].y); this.box = { x: (L[10].x + L[152].x + L[33].x + L[263].x) / 4, y: (L[10].y + L[152].y) / 2, w: h * v.videoHeight / v.videoWidth, h }; }
    const l = r.faceLandmarks[best], q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(new THREE.Matrix4().fromArray(r.facialTransformationMatrixes[best].data)));
    q.y *= -1; q.z *= -1;                                   // reflect left-right
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q), yaw = Math.asin(clamp(f.x, -1, 1)) * 57.3, pitch = Math.asin(clamp(f.y, -1, 1)) * 57.3;
    const s = Object.fromEntries(r.faceBlendshapes[best].categories.map(c => [c.categoryName, c.score])), w = {};
    for (const [a, o] of TABLE) { let x = s[a] || 0; if (a.startsWith('eyeBlink')) x = clamp((x - .25) / .4); if (/Smile|cheekSquint|Stretch/.test(a)) x *= .65; if (a === 'jawOpen') x *= .85; for (const n of o) w[n] = clamp(x); }
    const ex = (l[263].x - l[33].x) * v.videoWidth, ey = (l[263].y - l[33].y) * v.videoHeight;
    // Mirrored gaze: positive x looks towards screen right.
    const gx = ((s.eyeLookInLeft + s.eyeLookOutRight) - (s.eyeLookOutLeft + s.eyeLookInRight)) / 2, gy = ((s.eyeLookUpLeft + s.eyeLookUpRight) - (s.eyeLookDownLeft + s.eyeLookDownRight)) / 2;
    return this.face = { size, q, yaw, pitch, w, gaze: [gx * .5, -gy * .4], eye: [1 - (l[33].x + l[263].x + l[133].x + l[362].x) / 4, (l[33].y + l[263].y + l[133].y + l[362].y) / 4], span: Math.hypot(ex, ey) / Math.max(.5, Math.cos(yaw / 57.3)) / v.videoHeight, raw: { nose: l[1].x - (l[33].x + l[263].x) / 2, noseY: l[1].y - (l[33].y + l[263].y) / 2 } };
  }
}
