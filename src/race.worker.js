// Runs FairFace away from the page, on the graphics chip. Each picture is used once and forgotten.
import * as F from '../vendor/faceapi/face-api.esm.js';
import { load, BOXES } from './race.js';
const c = new OffscreenCanvas(224, 224), x = c.getContext('2d', { willReadFrequently: true }); let ask = null;
const ready = (async () => { try { await F.tf.setBackend('webgl'); await F.tf.ready(); } catch { await F.tf.setBackend('cpu'); } ask = await load(F.tf, new URL('../models/fairface.bin', import.meta.url)); await ask(new Uint8ClampedArray(224 * 224 * 4)); postMessage({ ready: true }); })().catch(e => postMessage({ failed: String(e) }));
onmessage = async ({ data: { face } }) => { await ready; if (!ask) return; try { x.drawImage(face, 0, 0, 224, 224); face.close(); const p = await ask(x.getImageData(0, 0, 224, 224).data); postMessage({ boxes: Object.fromEntries(BOXES.map((b, i) => [b, p[i]])) }); } catch (e) { postMessage({ failed: String(e) }); } };
