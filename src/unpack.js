// Reads the packed models that tools/pack.py writes: gzip, then byte planes, then differences. The result is exact.
export const raw = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
const TYPES = { p: Float32Array, q: Int16Array, n: Int8Array, i: Uint32Array, a: Uint8Array, t: Uint8Array, r: Uint32Array, tri: Uint16Array, ext: Uint16Array, part: Uint8Array, ao: Uint8Array, skin: Float32Array, heads: Int16Array, expr: Int16Array };
const manifest = fetch(new URL('../models/pack.json', import.meta.url)).then(r => r.json());
export async function unpack(name) {
  const [man, buf] = await Promise.all([manifest.then(m => m[name]), raw(new URL(`../models/${name}.z`, import.meta.url))]), src = new Uint8Array(buf), out = {}; let o = 0;
  for (const [part, k, n, lags] of man) { const C = TYPES[k], S = C.BYTES_PER_ELEMENT, u = new (S === 1 ? Uint8Array : S === 2 ? Uint16Array : Uint32Array)(n);
    for (let b = 0; b < S; b++, o += n) { const s = b * 8; for (let i = 0; i < n; i++) u[i] |= src[o + i] << s; }
    for (let j = lags.length - 1; j >= 0; j--) { const l = lags[j]; for (let i = l; i < n; i++) u[i] += u[i - l]; }
    (out[part] ||= {})[k] = new C(u.buffer); }
  return out; }
