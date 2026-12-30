// Unpacks one person's sculpted parts away from the page, so the picture never waits for it.
import { unpack } from './unpack.js';
onmessage = async ({ data: { key, name, man } }) => {
  try { const out = await unpack(name), move = [];
    for (const [k, h] of Object.entries(out)) { const e = man[k];
      if (h.q) h.p = Float32Array.from(h.q, x => x * 2e-5); delete h.q;
      if (e.sw) { // strands are regular tubes, so their triangles are rebuilt here instead of stored
        let c = h.i.length; for (const [, n, r, s] of e.sw) c += n * (r - 1) * s * 6;
        const I = new Uint32Array(c); I.set(h.i); let o = h.i.length;
        for (const [v0, n, r, s] of e.sw) for (let j = 0; j < n; j++) for (let y = 0; y < r - 1; y++) for (let x = 0; x < s; x++) { const a = v0 + (j * r + y) * s, i = a + x, l = a + (x + 1) % s; I[o++] = i; I[o++] = l; I[o++] = i + s; I[o++] = l; I[o++] = l + s; I[o++] = i + s; }
        h.i = I; }
      for (const x of Object.values(h)) move.push(x.buffer); }
    postMessage({ key, out }, move);
  } catch (e) { postMessage({ key, error: String(e) }); } };
