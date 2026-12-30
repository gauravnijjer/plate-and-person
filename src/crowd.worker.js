// Builds the crowd's hair and clothes from models/crowd.z, one person at a time, away from the page.
import { raw } from './unpack.js';
const at = f => new URL('../models/' + f, import.meta.url), all = Promise.all([fetch(at('crowd.json')).then(r => r.json()), raw(at('crowd.z'))]);
const undo = (B, o, n, lag) => { const A = new Uint16Array(n); for (let i = 0; i < n; i++) A[i] = B[o + i] | B[o + n + i] << 8; for (let i = lag; i < n; i++) A[i] += A[i - lag]; return A; }, SIDES = 3;
onmessage = async ({ data: { id } }) => { try { const [man, buf] = await all, B = new Uint8Array(buf), by = {};
  for (const e of man[id] || []) (by[e.m] ||= []).push(e);
  const out = [], move = []; for (const m in by) { by[m].sort((x, y) => (y.scalp || 0) - (x.scalp || 0)); const scalp = by[m].reduce((n, e) => n + (e.scalp ? e.s[0] * e.s[1] * SIDES : 0), 0); let nv = 0, ni = 0; for (const e of by[m]) { nv += e.s ? e.s[0] * e.s[1] * SIDES : e.v; ni += e.s ? e.s[0] * (e.s[1] - 1) * SIDES * 6 : e.i[0]; }
    const p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), a = new Uint8Array(nv), t = new Uint8Array(nv), I = new Uint32Array(ni); let v = 0, k = 0;
    for (const e of by[m]) if (e.s) { const [N, R] = e.s, T = N * R, C = undo(B, e.c, T * 3, 3), P = new Float32Array(T * 3); for (let i = 0; i < P.length; i++) P[i] = C[i] / 6e4 - .33;
        for (let s = 0; s < N; s++) for (let y = 0; y < R; y++) { const o = s * R + y, u = (s * R + Math.max(0, y - 1)) * 3, w = (s * R + Math.min(R - 1, y + 1)) * 3; let dx = P[w] - P[u], dy = P[w + 1] - P[u + 1], dz = P[w + 2] - P[u + 2], l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
          let ax = Math.abs(dy) < .9 ? -dz : 0, ay = Math.abs(dy) < .9 ? 0 : dz, az = Math.abs(dy) < .9 ? dx : -dy; l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; const bx = dy * az - dz * ay, by_ = dz * ax - dx * az, bz = dx * ay - dy * ax, r = B[e.e + o] * 2e-5;
          for (let x = 0; x < SIDES; x++) { const g = x * 2.0944, c = Math.cos(g), q = Math.sin(g), nx = ax * c + bx * q, ny = ay * c + by_ * q, nz = az * c + bz * q; p[v * 3] = P[o * 3] + nx * r; p[v * 3 + 1] = P[o * 3 + 1] + ny * r; p[v * 3 + 2] = P[o * 3 + 2] + nz * r; n[v * 4] = nx * 127; n[v * 4 + 1] = ny * 127; n[v * 4 + 2] = nz * 127; a[v] = B[e.e + T + o]; t[v] = B[e.e + T * 2 + o];
            if (y < R - 1) { const j = v - x + (x + 1) % SIDES; I[k++] = v; I[k++] = j; I[k++] = v + SIDES; I[k++] = j; I[k++] = j + SIDES; I[k++] = v + SIDES; } v++; } } }
      else { const N = e.v, C = undo(B, e.c, N * 3, 3), X = undo(B, e.i[1], e.i[0], 3), v0 = v; for (let i = 0; i < N; i++, v++) { for (let d = 0; d < 3; d++) { p[v * 3 + d] = C[i * 3 + d] / 6e4 - .33; n[v * 4 + d] = B[e.e + i * 3 + d] - 128; } a[v] = B[e.e + N * 3 + i]; t[v] = B[e.e + N * 4 + i]; } for (let i = 0; i < X.length; i++) I[k++] = X[i] + v0; }
    out.push({ m: +m, scalp, p, n, a, t, I }); move.push(p.buffer, n.buffer, a.buffer, t.buffer, I.buffer); }
  postMessage({ id, out }, move); } catch (e) { postMessage({ id, error: String(e) }); } };
