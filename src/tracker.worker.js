// Finds the face in each camera frame, away from the page, so the picture never waits for it. Frames are dropped at once.
const KEEP = [1, 2, 10, 33, 133, 152, 263, 362]; let lm = null, seg = null, big = false; const near = new OffscreenCanvas(512, 512), nx = near.getContext('2d', { willReadFrequently: true });
const SETS = ['FACE_OVAL', 'LEFT_EYE', 'RIGHT_EYE', 'LEFT_EYEBROW', 'RIGHT_EYEBROW', 'LIPS'];
let ids = [], T = null, files = null;
onmessage = async ({ data: m }) => {
  if (m.outline) { // the outline of a person, asked for only when the ending is near
    // The large model knows hair, skin and clothes apart, but needs the graphics chip. Without one, the small model does it.
    if (!seg && T) { const warm = () => { try { nx.fillRect(0, 0, 512, 512); seg.segmentForVideo(near, performance.now()).close(); } catch {} }, make = (modelAssetPath, delegate) => T.ImageSegmenter.createFromOptions(files, { canvas: new OffscreenCanvas(1, 1), baseOptions: { modelAssetPath, delegate }, runningMode: 'VIDEO', outputCategoryMask: false, outputConfidenceMasks: true });
      try { seg = await make(m.outline, 'GPU'); big = true; } catch (e) { console.warn('Using the small outline model', e); try { seg = await make(m.small, 'CPU'); } catch (e) { console.warn('No outline', e); } } if (seg) warm(); } return; }
  if (m.init) { try { T = await import(m.bundle); const { FaceLandmarker } = T, z = await fetch(m.wasm), bin = await new Response(z.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      files = { wasmLoaderPath: m.loader, wasmBinaryPath: URL.createObjectURL(new Blob([bin], { type: 'application/wasm' })) }; const make = delegate => FaceLandmarker.createFromOptions(files, { canvas: new OffscreenCanvas(1, 1), baseOptions: { modelAssetPath: m.model, delegate }, runningMode: 'VIDEO', numFaces: 2, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
      try { lm = await make('GPU'); } catch (e) { console.warn('GPU tracking unavailable, using CPU', e); lm = await make('CPU'); }
      const E = SETS.flatMap(n => FaceLandmarker['FACE_LANDMARKS_' + n].map(e => [e.start, e.end])); ids = [...new Set(E.flat())]; postMessage({ ready: true, edges: E.map(e => e.map(i => ids.indexOf(i))) }); } catch (e) { postMessage({ failed: String(e?.stack || e) }); } return; }
  try { const r = lm.detectForVideo(m.frame, m.now); const out = pick(r), send = []; let mask = null; if (m.full) { out.wire = r.faceLandmarks.map(l => { const a = new Float32Array(ids.length * 3); ids.forEach((i, k) => a.set([l[i].x, l[i].y, l[i].z], k * 3)); return a; });
      if (seg && r.faceLandmarks.length) mask = outline(m, r.faceLandmarks, send); }
    postMessage({ now: m.now, r: out, mask }, send); } catch (e) { postMessage({ now: m.now, r: null, bad: String(e) }); } finally { m.frame.close(); } };
const pick = r => ({ faceLandmarks: r.faceLandmarks.map(l => Object.fromEntries(KEEP.map(i => [i, { x: l[i].x, y: l[i].y }]))), facialTransformationMatrixes: r.facialTransformationMatrixes.map(m => ({ data: Array.from(m.data) })), faceBlendshapes: r.faceBlendshapes.map(b => ({ categories: b.categories.map(c => ({ categoryName: c.categoryName, score: c.score })) })) });
// Looks only at a square around the head, so that all of the model's detail goes to the hair and the edge.
// Four numbers for each point: person, clothes, and how far inside the person it is (for the shadow).
function outline(m, faces, send) { const W = m.frame.width, H = m.frame.height, tall = l => Math.hypot((l[10].x - l[152].x) * W, (l[10].y - l[152].y) * H), l = faces.reduce((a, b) => tall(b) > tall(a) ? b : a), s = tall(l) * 2.6, x = (l[10].x + l[152].x) / 2 * W - s / 2, y = (l[10].y + l[152].y) / 2 * H - s * .54;
  nx.clearRect(0, 0, 512, 512); nx.drawImage(m.frame, x, y, s, s, 0, 0, 512, 512); const o = seg.segmentForVideo(near, performance.now()), c = o.confidenceMasks, w = c[0].width, h = c[0].height, a = c[0].getAsFloat32Array(), k = big ? c[4].getAsFloat32Array() : null, d = new Uint8Array(w * h * 4); let p = new Float32Array(w * h);
  for (let i = 0; i < p.length; i++) { p[i] = big ? 1 - a[i] : a[i]; d[i * 4] = p[i] * 255; d[i * 4 + 1] = k ? k[i] * 255 : 0; d[i * 4 + 3] = 255; } o.close();
  const R = Math.round(w * .045); for (let n = 0; n < 2; n++) { p = soften(p, w, h, 1, w, R); p = soften(p, h, w, w, 1, R); } for (let i = 0; i < p.length; i++) d[i * 4 + 2] = p[i] * 255;
  send.push(d.buffer); return { d, w, h, at: [x / W, y / H, s / W, s / H] }; }
function soften(p, n, rows, step, row, R) { const q = new Float32Array(p.length), t = 2 * R + 1; for (let r = 0; r < rows; r++) { const o = r * row, v = i => p[o + Math.max(0, Math.min(n - 1, i)) * step]; let sum = 0; for (let i = -R; i <= R; i++) sum += v(i); for (let i = 0; i < n; i++) { q[o + i * step] = sum / t; sum += v(i + R + 1) - v(i - R); } } return q; }
