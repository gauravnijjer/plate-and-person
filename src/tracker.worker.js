// Finds the face in each camera frame, away from the page, so the picture never waits for it. Frames are dropped at once.
const KEEP = [1, 10, 33, 133, 152, 263, 362]; let lm = null, seg = null;
const SETS = ['FACE_OVAL', 'LEFT_EYE', 'RIGHT_EYE', 'LEFT_EYEBROW', 'RIGHT_EYEBROW', 'LIPS'];
let ids = [], T = null, files = null;
onmessage = async ({ data: m }) => {
  if (m.outline) { // the outline of a person, asked for only when the ending is near
    if (!seg && T) try { seg = await T.ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: m.outline, delegate: 'CPU' }, runningMode: 'VIDEO', outputCategoryMask: false, outputConfidenceMasks: true }); } catch (e) { console.warn('No outline', e); } return; }
  if (m.init) { try { T = await import(m.bundle); const { FaceLandmarker } = T, z = await fetch(m.wasm), bin = await new Response(z.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      files = { wasmLoaderPath: m.loader, wasmBinaryPath: URL.createObjectURL(new Blob([bin], { type: 'application/wasm' })) }; const make = delegate => FaceLandmarker.createFromOptions(files, { canvas: new OffscreenCanvas(1, 1), baseOptions: { modelAssetPath: m.model, delegate }, runningMode: 'VIDEO', numFaces: 2, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
      try { lm = await make('GPU'); } catch (e) { console.warn('GPU tracking unavailable, using CPU', e); lm = await make('CPU'); }
      const E = SETS.flatMap(n => FaceLandmarker['FACE_LANDMARKS_' + n].map(e => [e.start, e.end])); ids = [...new Set(E.flat())]; postMessage({ ready: true, edges: E.map(e => e.map(i => ids.indexOf(i))) }); } catch (e) { postMessage({ failed: String(e?.stack || e) }); } return; }
  try { const r = lm.detectForVideo(m.frame, m.now); const out = pick(r), send = []; let mask = null; if (m.full) { out.wire = r.faceLandmarks.map(l => { const a = new Float32Array(ids.length * 3); ids.forEach((i, k) => a.set([l[i].x, l[i].y, l[i].z], k * 3)); return a; });
      if (seg) { const s = seg.segmentForVideo(m.frame, m.now), c = s.confidenceMasks[0], f = c.getAsFloat32Array(), d = new Uint8Array(f.length); for (let i = 0; i < f.length; i++) d[i] = f[i] * 255; mask = { d, w: c.width, h: c.height }; send.push(d.buffer); s.close(); } }
    postMessage({ now: m.now, r: out, mask }, send); } catch (e) { postMessage({ now: m.now, r: null, bad: String(e) }); } finally { m.frame.close(); } };
const pick = r => ({ faceLandmarks: r.faceLandmarks.map(l => Object.fromEntries(KEEP.map(i => [i, { x: l[i].x, y: l[i].y }]))), facialTransformationMatrixes: r.facialTransformationMatrixes.map(m => ({ data: Array.from(m.data) })), faceBlendshapes: r.faceBlendshapes.map(b => ({ categories: b.categories.map(c => ({ categoryName: c.categoryName, score: c.score })) })) });
