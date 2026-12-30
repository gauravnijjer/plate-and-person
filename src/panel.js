import { SCHEMA, DEFAULTS, PRESETS, cfg, setCfg, onChange } from './config.js';
const el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
export function buildPanel(root, act) {
  const sync = []; const btn = (t, f) => el('button', { type: 'button', textContent: t, onclick: f });
  const status = el('p', { id: 'status' });
  root.append(el('h1', { textContent: 'Settings' }), el('p', { textContent: 'S to close. F for full screen. Changes save themselves.' }), status,
    el('div', { className: 'btns' }, btn('Simulate visitor', act.demo), btn('Next stage', act.next), btn('Return to sea', act.sea)),
    el('div', { className: 'btns' }, ...Object.entries(PRESETS).map(([n, p]) => btn(n, () => { const look = {}; Object.values(PRESETS).forEach(q => Object.keys(q).forEach(k => look[k] = DEFAULTS[k])); setCfg({ ...look, ...p }); }))));
  SCHEMA.forEach(([title, rows], n) => { const d = el('details', { open: n === 0 }, el('summary', { textContent: title }));
    for (const [k, label, def, a, b, step] of rows) { const row = el('label', { className: 'row' }, el('span', { textContent: label })); let i;
      if (Array.isArray(a)) { i = el('select', {}, ...a.map(v => el('option', { value: v, textContent: v }))); i.onchange = () => setCfg({ [k]: i.value }); sync.push(() => i.value = cfg[k]); row.append(i); }
      else if (a === 'color') { i = el('input', { type: 'color' }); i.oninput = () => setCfg({ [k]: i.value }); sync.push(() => i.value = cfg[k]); row.append(i); }
      else if (a === 'bool') { i = el('input', { type: 'checkbox' }); i.onchange = () => setCfg({ [k]: i.checked }); sync.push(() => i.checked = cfg[k]); row.append(i); }
      else if (a === 'text') { row.classList.add('wide'); i = el('textarea'); i.oninput = () => setCfg({ [k]: i.value }); sync.push(() => { if (document.activeElement !== i) i.value = cfg[k]; }); row.append(i); }
      else { i = el('input', { type: 'range', min: a, max: b, step }); const o = el('output'); i.oninput = () => setCfg({ [k]: +i.value }); i.ondblclick = () => setCfg({ [k]: def }); sync.push(() => { i.value = cfg[k]; o.textContent = +(+cfg[k]).toFixed(3); }); row.append(i, o); }
      d.append(row); }
    root.append(d); });
  const file = el('input', { type: 'file', accept: 'application/json', hidden: true });
  file.onchange = async () => { try { setCfg(JSON.parse(await file.files[0].text())); } catch { status.textContent = 'That file is not a settings file.'; } file.value = ''; };
  root.append(el('details', { open: true }, el('summary', { textContent: 'Settings file' }), el('div', { className: 'btns' },
    btn('Save to file', () => { const u = URL.createObjectURL(new Blob([JSON.stringify(cfg, null, 1)], { type: 'application/json' })); el('a', { href: u, download: 'people-of-india-settings.json' }).click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }),
    btn('Load from file', () => file.click()), btn('Reset all', () => { if (confirm('Reset every setting?')) setCfg(DEFAULTS); }), file)));
  onChange(() => sync.forEach(f => f()));
  const toggle = o => { root.classList.toggle('open', o); root.inert = !root.classList.contains('open'); document.body.classList.toggle('live', root.inert); if (root.inert) document.activeElement?.blur(); };
  toggle(false);
  addEventListener('keydown', e => { if (document.getElementById('about').open) return; if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches?.('textarea')) { if (e.key === 'Escape') e.target.blur?.(); return; }
    const k = e.key.toLowerCase(); if (k === 's') { toggle(); e.preventDefault(); } else if (k === 'escape') toggle(false); else if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); });
  return { status: t => { if (!root.inert) status.textContent = t; } };
}
