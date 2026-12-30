// Finds the face in each camera frame, away from the page, so the picture never waits for it. Frames are dropped at once.
const KEEP = [1, 10, 33, 133, 152, 263, 362]; let lm = null;
onmessage = async ({ data: m }) => {
  if (m.init) { try { const { FaceLandmarker } = await import(m.bundle), z = await fetch(m.wasm), bin = await new Response(z.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const make = delegate => FaceLandmarker.createFromOptions({ wasmLoaderPath: m.loader, wasmBinaryPath: URL.createObjectURL(new Blob([bin], { type: 'application/wasm' })) }, { canvas: new OffscreenCanvas(1, 1), baseOptions: { modelAssetPath: m.model, delegate }, runningMode: 'VIDEO', numFaces: 2, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
      try { lm = await make('GPU'); } catch (e) { console.warn('GPU tracking unavailable, using CPU', e); lm = await make('CPU'); }
      postMessage({ ready: true }); } catch (e) { postMessage({ failed: String(e?.stack || e) }); } return; }
  try { const r = lm.detectForVideo(m.frame, m.now); postMessage({ now: m.now, r: pick(r) }); } catch (e) { postMessage({ now: m.now, r: null, bad: String(e) }); } finally { m.frame.close(); } };
const pick = r => ({ faceLandmarks: r.faceLandmarks.map(l => Object.fromEntries(KEEP.map(i => [i, { x: l[i].x, y: l[i].y }]))), facialTransformationMatrixes: r.facialTransformationMatrixes.map(m => ({ data: Array.from(m.data) })), faceBlendshapes: r.faceBlendshapes.map(b => ({ categories: b.categories.map(c => ({ categoryName: c.categoryName, score: c.score })) })) });
