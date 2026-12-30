// Entry point. The opening plays while the faces, the camera and the face tracker load behind it.
import { cfg } from './config.js';
import { raceHere } from './guess.js';
import { sound } from './sound.js';
const $ = i => document.getElementById(i), root = $('intro'), words = $('intro-words'), about = $('about');
const N = 10, beats = () => cfg.opening.split('\n').filter(Boolean).map(b => b.split(' / '));
// Someone at home is told about the camera and asked first. In a gallery (?gallery) there is no one to press a button, so the piece just starts.
const gate = $('gate'); let waiting = !new URLSearchParams(location.search).has('gallery'), open; const begun = new Promise(r => { open = r; }); if (!waiting) open();
let t = 0, goal = -1, last = 0, k = -1, ready = false, by = '', leaving = 0;
export const intro = { active: false, begun, get waiting() { return waiting; }, ended: -1e9, get by() { return by; }, get beat() { return k; }, get time() { return t; }, set time(v) { t = v; goal = -1; },
  play(who = 'page') { if (!cfg.openSecs) return false; by = who; k = -1; leaving = 0; t = 0; goal = -1; this.active = true; root.hidden = false; words.replaceChildren(...beats().map(b => { const d = document.createElement('div'); d.append(...b.map(t => Object.assign(document.createElement('p'), { textContent: t }))); return d; })); sound.mood('intro'); return true; },
  // Leave early, or at the end. The last picture waits until everything behind it has loaded.
  stop() { if (!this.active) return; if (!ready && by === 'page') { t = N; return; } this.active = false; this.ended = performance.now(); words.querySelectorAll('.on').forEach(e => e.classList.remove('on')); setTimeout(() => { if (!this.active) root.hidden = true; }, 900); } };
// Move one step on or back. The story glides there rather than cutting.
const step = d => { if (waiting || !intro.active || leaving) return; const from = goal >= 0 ? goal : t; goal = Math.max(0, d > 0 ? Math.floor(from + .0001) + 1 : Math.ceil(from - .35) - 1); if (goal >= N) { goal = -1; skip(); } };
export const skip = () => { if (intro.active && !leaving && !waiting) leaving = performance.now(); };
$('skip').onclick = skip;
const ask = () => { waiting = true; intro.active = true; by = 'page'; document.body.classList.add('gated'); $('gate-words').replaceChildren(...(raceHere && cfg.race && cfg.machine ? cfg.gate.replace('age, gender and mood', 'age, gender, race and mood') : cfg.gate).split('\n').filter(Boolean).map(t => Object.assign(document.createElement('p'), { textContent: t }))); gate.hidden = false; };
const start = () => { if (!waiting) return; waiting = false; document.body.classList.remove('gated'); gate.inert = true; setTimeout(() => { gate.hidden = true; }, 1200); open(); sound.wake(); if (!intro.play('page')) t = N; };
$('begin').onclick = start;
addEventListener('keydown', e => { if (!intro.active || about.open || e.target.closest?.('#panel')) return; if (waiting) { if (e.key === 'Enter' && !e.target.closest?.('button')) { e.preventDefault(); start(); } return; } const f = { Escape: skip, ArrowRight: () => step(1), ArrowLeft: () => step(-1), ...(e.target.closest?.('button') ? {} : { Enter: () => step(1), ' ': () => step(1) }) }[e.key]; if (f) { e.preventDefault(); e.stopImmediatePropagation(); f(); } }, true);
addEventListener('click', e => { if (intro.active && !about.open && !e.target.closest?.('button,#panel,dialog')) step(1); });
let mouse = 0; addEventListener('pointermove', () => { document.body.classList.add('mouse'); clearTimeout(mouse); mouse = setTimeout(() => document.body.classList.remove('mouse'), 3000); });

// ---- sound and reading
const btn = $('sound'); btn.onclick = () => sound.toggle(); sound.onChange(() => { const t = sound.on ? 'Turn sound off' : 'Turn sound on'; if (btn.textContent !== t) btn.textContent = t; });
let quiet = 0; const awake = () => { clearTimeout(quiet); if (about.open) quiet = setTimeout(() => about.close(), 180000); };
$('open-about').onclick = () => { if (intro.active && !waiting) { leaving = 0; t = N; ready ? intro.stop() : 0; } about.showModal(); about.scrollTop = 0; $('about-title').focus({ preventScroll: true }); sound.mood('reading'); awake(); };
$('close-about').onclick = () => about.close(); about.addEventListener('close', () => { clearTimeout(quiet); sound.mood(waiting ? 'intro' : 'sea'); });
for (const e of ['scroll', 'pointermove', 'keydown', 'pointerdown', 'touchmove']) about.addEventListener(e, awake, { passive: true });
// In a gallery there is no way back from another website, so addresses are shown but do not open.
if (new URLSearchParams(location.search).has('gallery')) { document.body.classList.add('gallery'); about.querySelectorAll('a[href^=http]').forEach(a => { const u = a.href; a.removeAttribute('href'); a.after(Object.assign(document.createElement('span'), { className: 'address', textContent: u })); }); }

// ---- the room
const fail = e => { console.error(e); document.body.classList.remove('r3'); $('notice').textContent = 'The 3D picture could not start. Reload the page, or try Chrome.'; };
try {
  document.body.classList.add('r3'); const [{ every, dim, mix, begin }, { opening, plaque }, { Relief }] = await Promise.all([import('./space.js'), import('./opening.js'), import('./relief.js')]);
  const free = () => !about.open; for (const id of ['sound', 'open-about', 'skip']) new Relief($(id), { z: .16, hud: true, button: true, fade: .5, max: .74, when: id === 'skip' ? () => intro.active && !leaving && !waiting : free });
  new Relief(words, { z: .16, hud: true, sel: 'p', fade: 1.1 }); let lit = 0, shown = false;
  if (waiting) { const up = () => waiting && free(); new Relief($('gate-words'), { z: .16, hud: true, sel: 'p', whole: true, fade: 1.6, when: up }); new Relief($('gate-note'), { z: .16, hud: true, fade: 1.6, max: .72, when: up }); new Relief($('begin'), { z: .165, hud: true, button: true, dark: true, fade: 1.2, when: up }); plaque($('begin'), up); }
  every((dt, now) => { const read = about.open; if (read) { opening.read(Math.min(1, about.scrollTop / Math.max(1, about.scrollHeight - about.clientHeight) * 1.12), dt, now); shown = true; dim.value = mix(dim.value, 1, 1 - Math.exp(-dt * 3)); return; }
    if (waiting) { shown = true; lit = Math.min(1, lit + dt / 2); dim.value = lit; opening.wait(dt, now); return; }
    if (intro.active) { shown = true; if (!leaving) { if (goal >= 0) { t += (goal - t) * (1 - Math.exp(-dt * 2.6)) + Math.sign(goal - t) * dt * .12; if (Math.abs(goal - t) < .02) { t = goal; goal = -1; } } else t = Math.min(N, t + dt * N / cfg.openSecs); }
      const b = t, i = Math.min(N - 1, Math.floor(b)), u = b - i; k = i;
      // The second sentence waits until the first has been read.
      [...words.children].forEach((c, j) => [...c.children].forEach((p, m) => p.classList.toggle('on', j === i && goal < 0 && u > .2 + m * .25 && u < (i === N - 1 ? .8 : .93))));
      lit = Math.min(1, lit + dt / 1.2); const out = leaving ? 1 - (performance.now() - leaving) / 600 : 1; dim.value = Math.max(0, Math.min(lit, out)); opening.play(b, dt, now); if (out <= 0) { if (ready || by !== 'page') { leaving = 0; intro.stop(); lit = 0; } else dim.value = 0; } else if (t >= N && ready) { intro.stop(); lit = 0; dim.value = 0; } }
    else { if (shown) { shown = false; opening.rest(); opening.shut(); lit = 0; } lit = Math.min(1, lit + dt / 1.2); dim.value = lit; } });
  if (waiting) { ask(); dim.value = 0; } else if (intro.play('page')) dim.value = 0; begin();
  import('./main.js').then(() => { ready = true; }, fail);
} catch (e) { fail(e); }
