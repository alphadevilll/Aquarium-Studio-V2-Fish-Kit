/* Fish name tag: tap a fish and a small glass card names it, with roll / edit / event / camera / boost,
   and a drop-down with everything about it. Following on its own puts nothing on the screen. */
(function () {
const A = window.AQ, V8 = A.V8; if (!V8) return;
const h = (t, p = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(p)) { if (k.startsWith('on')) e[k] = v; else if (k === 'html') e.innerHTML = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c); return e; };
const PATH = {
  roll: '<path d="M20 12a8 8 0 11-2.500-5.800"/><path d="M19 3v4h-4"/>', edit: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01"/>', cam: '<path d="M4 8h3l2-2h6l2 2h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  boost: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', down: '<path d="M6 9l6 6 6-6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', fish: '<path d="M3 12c3-5 10-6 14 0-4 6-11 5-14 0zM17 12l4-4v8z"/>'
};
const icon = (n, s = 20) => h('span', { class: 'ft-ic', html: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATH[n]}</svg>` });
const ANGLES = [['chase', 'Behind'], ['tail', 'Tail'], ['second', 'Facing'], ['front', 'Face'], ['side', 'Side'], ['above', 'Above'], ['orbit', 'Orbit']];
const SWATCHES = [['#ffffff', 'Natural'], ['#ff9c8a', 'Coral'], ['#ffd06a', 'Gold'], ['#b6ee86', 'Lime'], ['#7fd6ff', 'Sky'], ['#bfa0ff', 'Violet'], ['#ff86c4', 'Rose'], ['#6a7486', 'Smoke']];

let App, root, fish = null, more = false, cams = false, parts = {};
const alive = () => fish && !fish.dead && App.sim.agents.includes(fish);
const item = () => App.lib.fishItem(fish.entry.id) || { label: 'Fish', prof: { note: '' } };

/* make sure the camera is on this fish */
function watch() {
  App.selAgent = fish;
  if (App.S.cam === 'free') App.setCam('follow'); else { App.followId = fish.id; App.rigFresh = true; }
}
const ACTS = {
  roll: () => V8.doRoll(fish),
  edit: () => V8.editFish(fish),
  event: () => { watch(); V8.event(true); },
  cam: () => { cams = !cams; paint(); },
  boost: () => { const e = V8.EVENTS.quick; if (!e || fish.kind !== 'swimmer') return App.toast('This one cannot sprint'); V8.clr(fish); if (e.run(fish, {})) { if (V8.q19_note) V8.q19_note(fish, e.label); App.toast('⚡ Boost'); } }
};

function swatches() {
  const e = fish.entry, set = c => { e.tint = c; App.refreshStock(e); for (const b of row.children) b.classList.toggle('on', b.dataset.c === c); };
  const row = h('div', { class: 'ft-sw' }, SWATCHES.map(([c, name]) => h('button', { 'data-c': c, class: (e.tint || '#ffffff').toLowerCase() === c ? 'on' : '', style: 'background:' + (c === '#ffffff' ? 'linear-gradient(135deg,#fff 45%,#9bb 100%)' : c), 'aria-label': name, title: name, onclick: () => set(c) })),
    h('input', { type: 'color', value: e.tint || '#ffffff', 'aria-label': 'Custom colour', title: 'Custom colour', oninput: x => set(x.target.value) }));
  return row;
}
function slider(label, key, min, max) {
  const e = fish.entry, out = h('output', {}, (+e[key]).toFixed(2) + '×');
  return h('label', { class: 'ft-sl' }, h('span', {}, label), h('input', { type: 'range', min, max, step: .05, value: e[key], 'aria-label': label, oninput: x => { e[key] = +x.target.value; out.textContent = e[key].toFixed(2) + '×'; App.refreshStock(e); } }), out);
}
function details() {
  const it = item(), e = fish.entry, fact = (k, v) => h('div', { class: 'ft-fact' }, h('small', {}, k), h('b', {}, v));
  return h('div', { class: 'ft-more' },
    it.thumb ? h('img', { class: 'ft-pic', src: it.thumb, alt: it.label }) : null,
    h('div', { class: 'ft-facts' }, parts.len = fact('Length', fish.len.toFixed(1) + ' cm'), fact('In the tank', String(e.n)), fact('Swims', e.social === 'school' ? 'in a school' : 'on its own'), parts.spd = fact('Speed now', '…')),
    h('div', { class: 'ft-h' }, 'Colour', h('small', {}, ' (all of this species)')), swatches(),
    slider('Size', 'scale', .3, 3), slider('Swim speed', 'speed', .2, 3),
    h('div', { class: 'ft-row' },
      h('button', { onclick: () => { if (App.S.cam === 'free') App.selAgent = fish; App.rigNext(-1); adopt(); } }, '‹ Previous'),
      h('button', { onclick: () => { if (App.S.cam === 'free') App.selAgent = fish; App.rigNext(1); adopt(); } }, 'Next ›')),
    h('div', { class: 'ft-row' },
      h('button', { onclick: () => { if (App.S.cam === 'free') watch(); else App.stopFollow(); paint(); } }, App.S.cam === 'free' ? 'Follow' : 'Stop following'),
      h('button', { class: 'dng', onclick: () => { const a = fish; hide(); App.removeFish(a); App.toast('Fish removed'); } }, 'Remove')),
    h('button', { class: 'pri', onclick: () => V8.editFish(fish) }, icon('edit', 18), 'Edit this fish'));
}
/* after Previous / Next the card moves to the new fish */
function adopt() { const a = App.sim.agents.find(x => x.id === (App.S.cam === 'free' ? -1 : App.followId)) || App.selAgent; if (a && a.entry && a !== fish) { fish = a; paint(); } }

function paint() {
  if (!alive()) return hide();
  const it = item(), top = root.querySelector('.ft-body'), keep = top ? top.scrollTop : 0;
  parts = {};
  const head = h('div', { class: 'ft-head' },
    h('span', { class: 'ft-ava' }, it.thumb ? h('img', { src: it.thumb, alt: '' }) : icon('fish', 24)),
    h('button', { class: 'ft-name', onclick: () => { more = !more; paint(); } }, h('b', {}, it.label), parts.sub = h('small', {}, fish.len.toFixed(1) + ' cm · ' + fish.entry.n + ' in tank')),
    h('button', { class: 'ft-round' + (more ? ' up' : ''), 'aria-label': more ? 'Show less' : 'Show details', 'aria-expanded': more ? 'true' : 'false', onclick: () => { more = !more; paint(); } }, icon('down', 18)),
    h('button', { class: 'ft-round', 'aria-label': 'Close', onclick: () => { hide(); App.select(null); } }, icon('x', 16)));
  const act = (id, ic, label) => h('button', { class: 'ft-act' + (id === 'cam' && cams ? ' on' : ''), 'data-a': id, onclick: ACTS[id] }, icon(ic), h('small', {}, label));
  const bar = h('div', { class: 'ft-bar' }, act('roll', 'roll', 'Roll'), act('edit', 'edit', 'Edit'), act('event', 'dice', 'Event'), act('cam', 'cam', 'Camera'), act('boost', 'boost', 'Boost'));
  const angles = cams ? h('div', { class: 'ft-cams' }, ANGLES.map(([k, l]) => h('button', { class: App.S.cam !== 'free' && App.S.rig.mode === k ? 'on' : '', onclick: () => { App.S.rig.mode = k; watch(); App.dirty(); paint(); } }, l))) : null;
  const body = more || cams ? h('div', { class: 'ft-body' }, angles, more ? details() : null) : null;
  root.replaceChildren(head, bar, ...(body ? [body] : [])); if (body) body.scrollTop = keep;
}
function show(a) { if (!a || !a.entry) return hide(); const same = a === fish; fish = a; if (!same) cams = false; root.classList.add('open'); paint(); }
function hide() { fish = null; more = false; cams = false; if (root) { root.classList.remove('open'); root.replaceChildren(); } }

/* called for every selection: a tap (or an already open card) shows the fish; anything else leaves the screen alone */
V8.tagShow = function (s) {
  if (!root) return;
  if (!s || s.type !== 'fish') return hide();
  if (s.tap || root.classList.contains('open')) show(s.agent);
};
/* the Edit button: for now the fish's settings page */
V8.editFish = function (a) { if (!a || !a.entry) return; App.select({ type: 'fish', agent: a, entry: a.entry, edit: true }); };

const bi = V8.init.bind(V8); V8.init = function () { bi(); try { this.tag(); } catch (e) { A.fail(e); } };
V8.tag = function () {
  App = A.App;
  root = h('div', { id: 'fishtag', role: 'dialog', 'aria-label': 'Fish' }); document.body.append(h('style', { html: CSS }), root);
  addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('open')) { hide(); App.select(null); } });
  setInterval(() => {
    if (!fish || document.hidden) return; if (!alive()) return hide();
    /* the camera moved on to another fish (auto switch, next, an event): the card follows it */
    if (App.S.cam !== 'free' && App.followId && App.followId !== fish.id) { const a = App.sim.agents.find(x => x.id === App.followId && !x.dead); if (a && a.entry) { fish = a; paint(); } }
    if (parts.spd) parts.spd.lastChild.textContent = (fish.speed || 0).toFixed(0) + ' cm/s';
  }, 400);
};

const CSS = `
.tag.fishsel{display:none!important}
#fishtag{position:fixed;z-index:12;display:none;flex-direction:column;left:8px;right:8px;top:calc(max(8px,env(safe-area-inset-top)) + 50px);margin:0 auto;max-width:380px;max-height:calc(100vh - var(--dockh,64px) - 120px);
  border-radius:20px;border:1px solid rgba(190,240,235,.22);background:rgba(8,24,32,.62);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:#eef9f8;box-shadow:0 12px 32px rgba(0,0,0,.35);font:13px/1.3 system-ui,sans-serif;overflow:hidden}
#fishtag.open{display:flex}
.ux.wide #fishtag{left:auto;right:14px;top:58px;margin:0;width:340px}
body.hide-ui #fishtag,body.zen #fishtag,body.pilot #fishtag,.ux.ux-pad #fishtag,.ux.mob.ux-open #fishtag{display:none}
.ux #fishtag button{min-height:0;border:0;background:rgba(190,240,235,.09);color:inherit;border-radius:12px;cursor:pointer;font:inherit;padding:0}
.ux #fishtag button:hover{background:rgba(190,240,235,.18)}
.ux #fishtag button.on{background:#6fe7c8;color:#03201b}
.ux #fishtag button.pri{background:#6fe7c8;color:#03201b;font-weight:600}
.ux #fishtag button.dng{color:#ffb1a8}
.ft-ic{display:inline-flex;line-height:0;pointer-events:none}
.ft-head{flex:none;display:flex;align-items:center;gap:8px;padding:8px 8px 6px}
.ft-ava{width:40px;height:40px;border-radius:12px;background:rgba(190,240,235,.12);display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none}
.ft-ava img{width:100%;height:100%;object-fit:cover}
.ux #fishtag button.ft-name{flex:1;min-width:0;background:none;text-align:left;display:block}
.ft-name b{display:block;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ft-name small{opacity:.72;font-size:11.5px}
.ux #fishtag button.ft-round{width:34px;height:34px;border-radius:17px;display:flex;align-items:center;justify-content:center;flex:none}
.ft-round svg{transition:transform .2s}.ft-round.up svg{transform:rotate(180deg)}
.ft-bar{flex:none;display:grid;grid-template-columns:repeat(5,1fr);gap:6px;padding:0 8px 8px}
.ux #fishtag button.ft-act{display:flex;flex-direction:column;align-items:center;gap:2px;padding:7px 0 5px}
.ft-act small{font-size:10.5px;opacity:.85}
.ft-body{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;border-top:1px solid rgba(190,240,235,.14);padding:8px}
.ft-cams{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.ux #fishtag .ft-cams button{min-height:32px;font-size:12px}
.ft-cams+.ft-more{margin-top:10px}
.ft-more{display:flex;flex-direction:column;gap:9px}
.ft-pic{width:100%;max-height:130px;object-fit:contain;border-radius:12px;background:radial-gradient(circle at 50% 40%,rgba(120,200,220,.22),rgba(0,0,0,.18))}
.ft-facts{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.ft-fact{background:rgba(190,240,235,.08);border-radius:10px;padding:5px 9px}.ft-fact small{display:block;opacity:.65;font-size:10.5px}.ft-fact b{font-size:13px}
.ft-h{font-weight:600}.ft-h small{font-weight:400;opacity:.65}
.ft-sw{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
.ux #fishtag .ft-sw button{width:28px;height:28px;border-radius:14px;border:2px solid rgba(255,255,255,.25)}
.ux #fishtag .ft-sw button.on{border-color:#fff;box-shadow:0 0 0 2px #6fe7c8}
.ft-sw input{width:34px;height:30px;padding:0;border:0;background:none}
.ft-sl{display:grid;grid-template-columns:78px 1fr 44px;align-items:center;gap:8px}.ft-sl output{text-align:right;opacity:.75;font-size:12px}.ux #fishtag .ft-sl input{width:100%;margin:0}
.ft-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ux #fishtag .ft-row button,.ux #fishtag .ft-more>button{min-height:38px;display:flex;align-items:center;justify-content:center;gap:6px;flex:none}
`;
})();
