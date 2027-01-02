/* Aquarium Studio interface: one menu system for phone and computer.
   Phone: dock at the bottom, menus in a sheet you can drag. Computer: dock on the left, menus in a side panel.
   It reuses the Studio's own panels (#pane, #R) so every setting keeps working, and replaces the store. */
(function () {
const A = window.AQ, V8 = A.V8, App = A.App, UI = A.UI, Store = A.Store;
const $ = q => document.querySelector(q), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e[a] = v; else if (a === 'html') e.innerHTML = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(a, v === true ? '' : v); } for (const c of k.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

/* pictures for the store are made when first looked at, not all at start-up */
App.thumbsAll = () => { };

/* the older phone layers are replaced by this one */
V8.mobile = () => { }; V8.v14 = () => { };

/* ------------------------------------------------------------------ icons */
const P = {
  plus: '<path d="M12 5v14M5 12h14"/>', fish: '<path d="M3 12c3-5 8-6.500 12-4l5-3v14l-5-3c-4 2.500-9 1-12-4z"/><circle cx="8" cy="11" r="1.100" fill="currentColor"/>',
  leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 14M5 19l7-7"/>', tank: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9c3-2 5 2 9 0s6-1 9 0"/>',
  more: '<circle cx="5" cy="12" r="1.600" fill="currentColor"/><circle cx="12" cy="12" r="1.600" fill="currentColor"/><circle cx="19" cy="12" r="1.600" fill="currentColor"/>',
  food: '<circle cx="8" cy="7" r="2"/><circle cx="15" cy="11" r="2"/><circle cx="9" cy="16" r="2"/>', camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', undo: '<path d="M9 7L4 12l5 5M4 12h11a5 5 0 015 5"/>', redo: '<path d="M15 7l5 5-5 5M20 12H9a5 5 0 00-5 5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.500-4.500"/>', next: '<path d="M8 5l8 7-8 7"/>', prev: '<path d="M16 5l-8 7 8 7"/>',
  chev: '<path d="M7 10l5 5 5-5"/>', star: '<path d="M12 3.500l2.600 5.300 5.900.900-4.300 4.100 1 5.800L12 16.900l-5.200 2.700 1-5.800-4.300-4.100 5.900-.900z"/>', back: '<path d="M15 5l-7 7 7 7"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', move: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'
};
const ic = (n, s = 22) => h('span', { class: 'ux-ic', html: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>` });

/* ------------------------------------------------------------------ pages */
const TANK = [['Habitats', 'Habitats'], ['Tank', 'Size & glass'], ['Gravel', 'Gravel'], ['Scene', 'Background'], ['Water', 'Water & light'], ['Visuals', 'Effects'], ['Terrain', 'Terrain'], ['Camera', 'Camera'], ['Files', 'Save & load']];
const SUB = {
  Fish: [['mine', 'My fish', /stocking|amount of each|mass school|special fish|roster/i], ['act', 'Behaviour', /movement|behaviour|feeding|hunting|bait|animation|clock/i], ['ev', 'Events', /.*/]],
  Decor: [['mine', 'My decor', /placed decor|amount of each/i], ['gravel', 'Gravel', /(?!)/], ['fill', 'Paint & fill', /paint|fill|distribution/i], ['size', 'Sizes', /.*/]]
};
const state = { mode: null, size: 'half', tank: 'Habitats', sub: { Fish: 'mine', Decor: 'mine', sel: 0 }, open: {}, dirty: true };

/* ------------------------------------------------------------------ cards: every section of a page becomes one collapsible card */
function splitCards(root) {
  const groups = []; let cur = null;
  const start = (title, open) => { cur = { title, nodes: [], open }; groups.push(cur); return cur; };
  const add = n => { if (!cur) start(''); cur.nodes.push(n); };
  const walk = list => {
    for (const n of list) {
      if (n.nodeType !== 1) continue;
      if (n.classList.contains('card') && !n.dataset.thumb) { cur = null; walk([...n.childNodes]); cur = null; }
      else if (n.tagName === 'DETAILS') { start(n.querySelector(':scope > summary')?.textContent || ''); for (const k of [...n.childNodes]) if (k.tagName !== 'SUMMARY') add(k); cur = null; }
      else if (n.classList.contains('ux-card')) { groups.push({ el: n, title: n.dataset.t, nodes: [] }); cur = null; }
      else if (n.tagName === 'H3') start(n.textContent.trim());
      else if ((n.id === 'dcounts' || n.id === 'texbox') && n.querySelector(':scope > h3')) { start(n.querySelector(':scope > h3').textContent.trim()); n.querySelector(':scope > h3').remove(); add(n); cur = null; }
      else add(n);
    }
  };
  walk([...root.childNodes]); return groups;
}
function cardEl(key, g, first) {
  if (g.el) return g.el;
  const body = h('div', { class: 'ux-b' }, ...g.nodes);
  if (!g.title) return h('section', { class: 'ux-card ux-plain', 'data-t': '' }, body);
  const title = g.title.replace(/\s*\(.*\)\s*$/, m => m.length > 24 ? '' : m), k = key + ':' + g.title.replace(/[\d·]+/g, '');
  const isOpen = state.open[k] === undefined ? first || key === 'Files' : state.open[k];
  const sec = h('section', { class: 'ux-card' + (isOpen ? '' : ' cl'), 'data-t': g.title });
  sec.append(h('button', { class: 'ux-h', 'aria-expanded': isOpen, onclick: e => { const closed = sec.classList.toggle('cl'); state.open[k] = !closed; e.currentTarget.setAttribute('aria-expanded', !closed); } }, h('span', {}, title), ic('chev', 20)), body);
  return sec;
}
function cardify(root, key, sub) {
  prune(root); let groups = splitCards(root).filter(g => g.el || g.nodes.some(useful) || (!g.title && g.nodes.length)); if (!groups.length) return;
  const els = []; let shown = 0;
  for (const g of groups) {
    const which = sub ? (sub.find(s => s[2].test(g.title || g.nodes.map(n => n.id || '').join(' '))) || sub[sub.length - 1])[0] : null;
    const el = cardEl(key + (sub ? which : ''), g, shown === 0 && (!sub || which === state.sub[key]));
    if (sub) { el.dataset.sub = which; el.hidden = which !== state.sub[key]; if (!el.hidden) shown++; } else shown++;
    els.push(el);
  }
  root.replaceChildren(...els);
}

/* ------------------------------------------------------------------ settings that had no visible purpose are not offered */
const DROP = {
  rows: /^(big fish chase|scale decor|glass strength|glass tint|substrate|terrain relief|custom backdrop|backdrop$|wall tint|cycle speed|sharpness$|forward glow|haze$|fade with depth|direction$|stream bubble size|stream density|stream spread|caustics$|hd visuals|backdrop & reflections|backdrop soft focus|backdrop brightness|hd brightness|new habitats use hd|camera limits|random angle|see-through: fade|sometimes show animated|random events: spawn|fish kit |simulation speed|fish bump apart|blood cloud|rarely spawn fish|grow small moss|cinematic zoom-out|fish alternate between|frosted-glass)/i,
  cards: /^(quality|display|camera moves|advanced animation|simulation clock|special fish|bait-ball schools|hd plants|fill gaps|plant height limits|randomise sizes|distribution|world size|water features|borders|interior features|behaviour extras)/i,
  buttons: /swap placed|swap back|trigger an event now|all hotkeys|undo last 10|^＋ (sardines|pilot fish)$/i
};
function prune(root) {
  for (const n of root.querySelectorAll('.row, .chk')) { const l = n.matches('label') ? n : n.querySelector('label') || n; if (DROP.rows.test(l.textContent.trim())) (n.closest('.row') || n).remove(); }
  for (const b of root.querySelectorAll('button')) if (DROP.buttons.test(b.textContent.trim())) b.remove();
  for (const s of root.querySelectorAll('summary')) if (DROP.cards.test(s.textContent.trim())) s.parentNode.remove();
  for (const h3 of [...root.querySelectorAll('h3')]) if (DROP.cards.test(h3.textContent.trim())) { let n = h3.nextSibling; while (n && !(n.nodeType === 1 && /^(H3|DETAILS)$/.test(n.tagName))) { const nx = n.nextSibling; n.remove(); n = nx; } h3.remove(); }
}
const useful = n => n.nodeType === 1 && !n.classList.contains('note') && (n.matches('button,.row,.chk,select,input,canvas') || !!n.querySelector('button,.row,.chk,select,input,canvas'));

/* ------------------------------------------------------------------ pages of our own: gravel and background */
const box = (title, ...k) => h('section', { class: 'ux-card', 'data-t': title }, h('div', { class: 'ux-h ux-static' }, title), h('div', { class: 'ux-b' }, ...k));
function slider(label, key, min, max, step, show, apply) {
  const v = +App.S[key] || 0, out = h('output', {}, show(v)), inp = h('input', { type: 'range', min, max, step, value: v, 'aria-label': label, oninput: e => { const n = +e.target.value; out.textContent = show(n); apply(n); } });
  return h('div', { class: 'row' }, h('label', {}, label), h('div', { class: 'sl' }, inp), out);
}
const FLOORS = ['aquasoil', 'fuji', 'oiso', 'tadasuna', 'white', 'sand', 'gravel', 'black', 'soil', 'coral', 'pebbles', 'lava', 'slate', 'clay', 'peat', 'mud'];
function gravelPage() {
  const S = App.S, tiles = h('div', { class: 'ux-tiles' }, ...FLOORS.filter(k => A.SUBS[k]).map(k => h('button', { class: 'ux-tile' + (S.substrate === k ? ' on' : ''), 'aria-pressed': S.substrate === k, 'data-sub': k,
    onclick: () => { App.S.subColor = '#ffffff'; App.set('substrate', k, 'tank'); for (const b of tiles.children) b.classList.toggle('on', b.dataset.sub === k); App.toast(A.SUBS[k].label); } }, h('img', { alt: '', src: A.subThumb(k) }), h('span', {}, A.SUBS[k].label))));
  const tint = h('input', { type: 'color', value: S.subColor || '#ffffff', 'aria-label': 'Gravel colour tint', onchange: e => App.set('subColor', e.target.value, 'tank') });
  return [box('Gravel for the whole tank', tiles), box('Shape of the floor', slider('Hills and slopes', 'relief', 0, 2.5, .05, v => Math.round(v * 100) + '%', v => App.set('relief', v, 'tank')), h('div', { class: 'row s' }, h('label', {}, 'Colour tint'), tint))];
}
function backPage() {
  const S = App.S, live = k => v => { App.S[k] = v; App.dirty(); };
  const pick = (label, key, map, tag) => h('div', { class: 'row s' }, h('label', {}, label), h('select', { 'aria-label': label, onchange: e => App.set(key, e.target.value, tag) }, ...Object.entries(map).map(([v, l]) => h('option', { value: v, selected: S[key] === v }, l))));
  const BACKS = { smoke: 'Clear glass (see the room)', black: 'Black', blue: 'Deep blue', teal: 'Teal' };
  return [box('Behind the tank', slider('Background blur', 'bgBlur', 0, 1, .02, v => v < .01 ? 'Off' : Math.round(v * 100) + '%', live('bgBlur')), slider('Darken background', 'bgDim', 0, .9, .02, v => v < .01 ? 'Off' : Math.round(v * 100) + '%', live('bgDim')),
    h('div', { class: 'note' }, 'Only the room is affected. The tank, fish and plants stay sharp.')),
    box('Scene', pick('Room', 'room', A.ROOMS, 'tank'), pick('Back glass', 'back', BACKS, 'tank'))];
}
function linesCard() {
  const S = App.S, FL = A.finLines, F = FL.get(), pct = v => Math.round(v * 100) + '%';
  const range = (label, key, min, max) => { const out = h('output', {}, pct(F[key])); return h('div', { class: 'row' }, h('label', {}, label), h('div', { class: 'sl' }, h('input', { type: 'range', min, max, step: .05, value: F[key], 'aria-label': label, oninput: e => { const n = +e.target.value; out.textContent = pct(n); FL.set({ [key]: n }); } })), out); };
  const check = (label, on, set) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: on, onchange: e => set(e.target.checked) }), ' ' + label);
  const card = box('Fin motion lines',
    check('Show motion lines', S.speedFx !== false, v => { S.speedFx = v; App.dirty(); }),
    range('Opacity', 'op', .05, 1), range('Thickness', 'w', .3, 2.5), range('Length', 'len', .3, 2), range('Swirl', 'swirl', 0, 1.5),
    h('div', { class: 'row s' }, h('label', {}, 'Colour'), h('select', { 'aria-label': 'Line colour', onchange: e => FL.set({ col: e.target.value }) }, ...Object.entries(FL.COL).map(([v, c]) => h('option', { value: v, selected: F.col === v }, c[0])))),
    check('Only when swimming fast', F.fast, v => FL.set({ fast: v })),
    h('div', { class: 'note' }, 'Which fins draw a line:'),
    ...FL.FINS.map(([id, label]) => check(label, !F.off[id], v => FL.set({ off: Object.assign({}, FL.get().off, { [id]: !v }) }))),
    h('button', { onclick: () => { S.speedFx = true; S.fin = undefined; App.dirty(); card.replaceWith(linesCard()); } }, 'Reset lines to default'),
    h('div', { class: 'note' }, 'Lines show on the fish you follow or tap.'));
  return card;
}
/* following: hop to another fish on a timer */
function autoCard() {
  const R = App.S.rig, out = h('output', {}, R.every + ' s');
  return box('Following a fish',
    h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!R.auto, onchange: e => { R.auto = e.target.checked; App.dirty(); if (R.auto && App.S.cam === 'free') App.setCam('follow'); } }), ' Switch to another fish automatically'),
    h('div', { class: 'row' }, h('label', {}, 'Switch after'), h('div', { class: 'sl' }, h('input', { type: 'range', min: 10, max: 180, step: 5, value: R.every, 'aria-label': 'Seconds before switching fish', oninput: e => { R.every = +e.target.value; out.textContent = R.every + ' s'; App.dirty(); } })), out),
    h('div', { class: 'note' }, 'Each fish gets at least one whole event first. If time runs out during an event, the switch waits until it ends.'));
}
function shuffle(what) { return async () => { if (V8.busy) return; V8.busy = true; try { await A.compose({ keep: what }); App.toast(what === 'decor' ? 'New fish, same decor' : 'New decor, same fish'); if (V8.saveBtn) V8.saveBtn(); } catch (e) { A.fail(e); } V8.busy = false; }; }
function shuffleCard(tab) {
  return h('section', { class: 'ux-card ux-plain ux-shuffle', 'data-t': '' }, h('div', { class: 'ux-b' }, h('button', { class: 'pri', style: 'width:100%', onclick: tab === 'Fish' ? shuffle('decor') : shuffle('fish') }, tab === 'Fish' ? '🎲 Different fish, same tank' : '🎲 Different decor, same tank')));
}

/* ------------------------------------------------------------------ the sheet */
let lens, sheet, body, pane, rins, chips, titleEl, subEl, searchRow, searchInp, results, morePage, followPill, pill, stats, dock = {};
const wide = () => (innerWidth >= 900 && innerHeight >= 500) || (innerWidth >= 640 && innerWidth > innerHeight * 1.35); // computer, or phone held sideways

function chipRow(list, cur, pick) {
  chips.replaceChildren(...list.map(([id, label]) => h('button', { class: id === cur ? 'on' : '', onclick: () => pick(id) }, label)));
  chips.hidden = !list.length; const on = chips.querySelector('.on'); if (on) requestAnimationFrame(() => chips.scrollTo({ left: on.offsetLeft - chips.clientWidth / 2 + on.offsetWidth / 2 }));
}
function show(el) { for (const e of [pane, rins, morePage, results]) e.classList.toggle('ux-off', e !== el); }
function fill(keep) {
  const m = state.mode; if (!m) return; const top = keep ? body.scrollTop : 0;
  lens.hidden = m !== 'tank' && m !== 'search'; searchRow.hidden = m !== 'search' && !(m === 'tank' && state.searching); subEl.textContent = '';
  if (m === 'tank') { titleEl.textContent = 'Tank'; if (state.tank === 'Terrain' && !App.tank.bank) state.tank = 'Tank'; chipRow(TANK.filter(t => t[0] !== 'Terrain' || App.tank.bank), state.tank, id => { state.tank = id; fill(); }); show(pane); UI.tab = state.tank; UI.render(); }
  else if (m === 'fish' || m === 'decor') { const tab = m === 'fish' ? 'Fish' : 'Decor'; titleEl.textContent = m === 'fish' ? 'Fish' : 'Decor'; subEl.textContent = m === 'fish' ? (App.sim.agents.length + App.schools.count()) + ' in the tank' : App.scene.decor.length + ' placed';
    chipRow(SUB[tab].map(s => [s[0], s[1]]), state.sub[tab], id => { state.sub[tab] = id; fill(); }); show(pane); UI.tab = tab; UI.render(); }
  else if (m === 'sel') { show(rins); selPage(); }
  else if (m === 'more') { titleEl.textContent = 'More'; chips.hidden = true; show(morePage); morePaint(); }
  body.scrollTop = top;
}
function open(mode, size) {
  state.mode = mode; state.size = size || (mode === 'sel' ? 'half' : state.size === 'full' ? 'full' : 'half'); if (mode === 'more' && !size) state.size = 'full';
  if (searchInp) searchInp.value = ''; state.searching = false; sheet.classList.add('open'); sheet.dataset.mode = mode; sheet.style.height = ''; sheet.classList.toggle('full', state.size === 'full');
  for (const k in dock) dock[k].classList.toggle('on', k === mode); document.body.classList.add('ux-open'); fill(); frame();
}
function close(fromSel) {
  const was = state.mode; state.mode = null; sheet.classList.remove('open', 'full'); sheet.style.height = ''; for (const k in dock) dock[k].classList.remove('on'); document.body.classList.remove('ux-open');
  if (was === 'sel' && !fromSel && App.sel) { if (App.sel.type === 'fish' && V8.tagShow) { App.sel.edit = false; V8.tagShow({ type: 'fish', agent: App.sel.agent, tap: true }); } else App.select(null); } if (document.activeElement && sheet.contains(document.activeElement)) document.activeElement.blur(); frame();
}
/* keep the tank in the part of the screen that the menus leave free */
function frame() {
  const sc = App.scene; if (!sc || !sheet) return;
  const B = document.body.classList, hidden = B.contains('hide-ui') || B.contains('zen') || B.contains('pilot');
  if (wide()) { sc.ux_d = 0; sc.setViewport(hidden ? 0 : state.mode ? 72 + Math.min(372, innerWidth * .48) : 72, 0); }
  else { sc.ux_d = state.mode && !hidden ? innerHeight * (state.size === 'full' ? .34 : .24) : 0; sc.setViewport(0, 0); }
}
UI.layout = frame;

/* ------------------------------------------------------------------ inspector page */
function selPage() {
  const s = App.sel; if (!s) return close(true);
  const fish = s.type !== 'decor';
  titleEl.textContent = fish ? (App.lib.fishItem(s.entry.id) || { label: 'Fish' }).label : s.rec.item.label;
  subEl.textContent = fish ? s.agent.len.toFixed(1) + ' cm' : 'Drag it on the sand to move';
  const groups = fish ? [['a', 'Basics'], ['c', 'Camera'], ['f', 'Animation & fixes']] : [['a', 'Shape'], ['t', 'Texture'], ['m', 'Save']];
  if (state.selType !== (fish ? 'f' : 'd')) { state.selType = fish ? 'f' : 'd'; state.sub.sel = 'a'; }
  const which = title => fish ? (/follow camera/i.test(title) ? 'c' : /animation|orientation|correction|special/i.test(title) ? 'f' : 'a') : (/texture/i.test(title) ? 't' : /custom|library|keys/i.test(title) ? 'm' : 'a');
  const gs = splitCards(rins).filter(g => g.el || g.nodes.length), els = []; const count = {};
  for (const g of gs) { const w = g.el ? g.el.dataset.sub : which(g.title); if (!g.el && g.title && g.title.toLowerCase() === titleEl.textContent.trim().toLowerCase()) g.title = ''; const el = cardEl('sel' + w, g, true); el.dataset.sub = w; el.hidden = w !== state.sub.sel; count[w] = 1; els.push(el); }
  rins.replaceChildren(...els);
  for (const b of rins.querySelectorAll('button')) if (/\s\([A-Z]\)$/.test(b.textContent)) b.textContent = b.textContent.replace(/\s\([A-Z]\)$/, '');
  chipRow(groups.filter(g => count[g[0]]), state.sub.sel, id => { state.sub.sel = id; selPage(); body.scrollTop = 0; });
  /* quick actions for the thing that is selected */
  const act = $('#ux-selact'); act.replaceChildren(...(fish ? [
    h('button', { onclick: () => { App.setCam('follow'); close(true); } }, ic('eye', 18), 'Follow'), h('button', { onclick: () => App.rigNext(1) }, ic('next', 18), 'Next fish'),
    h('button', { class: 'dng', onclick: () => { App.removeFish(s.agent); App.toast('Fish removed'); } }, ic('trash', 18), 'Remove')
  ] : [
    h('button', { onclick: () => { close(true); V8.tap('m'); } }, ic('move', 18), 'Move'), h('button', { onclick: () => App.dupDecor(s.rec) }, ic('copy', 18), 'Copy'),
    h('button', { class: 'dng', onclick: () => App.removeDecor(s.rec) }, ic('trash', 18), 'Delete')
  ]));
}

/* ------------------------------------------------------------------ settings search */
let index = null;
function buildIndex() {
  if (index) return index; index = []; const keep = UI.tab;
  for (const [tab, label] of [...TANK, ['Fish', 'Fish'], ['Decor', 'Decor']]) {
    try { UI.tab = tab; UI.render.raw(); } catch (e) { continue; }
    const seen = new Set(); let card = '';
    prune(pane);
    for (const g of splitCards(pane)) { card = g.title || card; for (const n of g.nodes) for (const e of [n, ...n.querySelectorAll('label,button')]) { if (!e.matches('label,button') || e.classList.contains('pm')) continue; const t = e.textContent.replace(/\s+/g, ' ').trim(); if (t.length < 3 || t.length > 80 || seen.has(t)) continue; seen.add(t); index.push({ tab, label, card, text: t }); } }
  }
  for (const [tab, label, text, card] of [['Gravel', 'Gravel', 'Gravel for the whole tank', ''], ['Gravel', 'Gravel', 'Hills and slopes', ''], ['Scene', 'Background', 'Background blur', ''], ['Scene', 'Background', 'Darken background', ''], ['Scene', 'Background', 'Room', ''], ['Scene', 'Background', 'Back glass', ''], ['Visuals', 'Effects', 'Fin motion lines', ''], ['Visuals', 'Effects', 'Motion line opacity', '']]) index.push({ tab, label, text, card });
  UI.tab = keep; return index;
}
function goSetting(e) {
  searchInp.value = ''; if (e.tab === 'Fish' || e.tab === 'Decor') { const s = SUB[e.tab].find(s => s[2].test(e.card)) || SUB[e.tab][2]; state.sub[e.tab] = s[0]; open(e.tab.toLowerCase(), 'full'); } else { state.tank = e.tab; open('tank', 'full'); }
  setTimeout(() => { const el = [...pane.querySelectorAll('label,button')].find(x => x.textContent.replace(/\s+/g, ' ').trim() === e.text); if (!el) return; const c = el.closest('.ux-card'); if (c) c.classList.remove('cl'); const t = el.closest('.row,label.chk') || el; t.scrollIntoView({ block: 'center' }); t.classList.add('ux-hit'); setTimeout(() => t.classList.remove('ux-hit'), 1800); }, 60);
}
function search() {
  const q = searchInp.value.trim().toLowerCase(); if (!q) { if (state.mode === 'search') { state.mode = 'tank'; fill(); state.searching = true; searchRow.hidden = false; } return; }
  const words = q.split(/\s+/), hits = buildIndex().filter(e => words.every(w => (e.text + ' ' + e.card + ' ' + e.label).toLowerCase().includes(w))).slice(0, 50);
  state.mode = 'search'; titleEl.textContent = 'Search'; chips.hidden = true; show(results);
  results.replaceChildren(...(hits.length ? hits.map(e => h('button', { class: 'ux-res', onclick: () => goSetting(e) }, h('b', {}, e.text), h('span', {}, e.label + (e.card && e.card !== e.text ? ' · ' + e.card : '')))) : [h('div', { class: 'note' }, 'No setting matches “' + searchInp.value + '”.')]));
}

/* ------------------------------------------------------------------ more page */
const clickTop = id => { const b = $('#' + id); if (b) b.click(); };
const topBtn = re => { const b = [...document.querySelectorAll('#top button')].find(x => re.test(x.textContent)); if (b) b.click(); };
function morePaint() {
  const act = (label, fn, keep) => h('button', { onclick: () => { if (!keep) close(); fn(); } }, label);
  const sec = (t, ...k) => h('section', { class: 'ux-card' }, h('div', { class: 'ux-h ux-static' }, t), h('div', { class: 'ux-b' }, h('div', { class: 'ux-grid' }, ...k)));
  const q = h('select', { onchange: e => setQuality(+e.target.value) }, [[1, 'Smooth (fastest)'], [1.25, 'Balanced'], [1.6, 'Sharp'], [2.2, 'Maximum']].map(([v, l]) => h('option', { value: v, selected: Math.abs(v - V8.cap) < .01 }, l)));
  const mode = h('select', { onchange: e => App.set('perfMode', e.target.value, 'perf') }, h('option', { value: 'auto', selected: App.S.perfMode === 'auto' }, 'Automatic'), ...A.PERF.map(p => h('option', { value: p.id, selected: App.S.perfMode === p.id }, p.label)));
  morePage.replaceChildren(
    sec('Camera', act('Whole tank', () => App.camPreset('front')), act('Angled', () => App.camPreset('q')), act('From top', () => App.camPreset('top')), act('Low', () => App.camPreset('low')), act('Side', () => App.camPreset('side')), act('Fish-eye', () => clickTop('bfpv')), act('Auto-orbit', () => V8.tap('t')), act('Follow angle', () => V8.tap('c')), act('See through plants', () => V8.tap('v'))),
    sec('Things to do', act('Habitat maker', () => { close(); A.Habitat.open(); }), act('Surprise me', () => clickTop('bsur')), act('Fish maker', () => { close(); A.Maker.open(); }), act('Different decor, same tank', shuffle('fish')), act('Different fish, same tank', shuffle('decor')), act('Drive a fish', () => clickTop('bdrive')), act('Random fish', () => clickTop('brf')), act('Random prop', () => clickTop('brp')), act('New plants', () => clickTop('bnp')), act('New decor', () => clickTop('bnd')), act('Move keys', () => V8.pad(true)), act('Choose an event', () => V8.showEvents && V8.showEvents(true))),
    autoCard(),
    sec('Screen', act('Screensaver', () => topBtn(/Screensaver/)), act('Hide menus', () => document.body.classList.add('hide-ui')), act('Hide everything', () => document.body.classList.add('zen')), act('Fullscreen', () => clickTop('bfs')), act('All shortcuts', () => V8.tap('?', true)), act('Save & load', () => { state.tank = 'Files'; open('tank', 'full'); }, true)),
    h('section', { class: 'ux-card' }, h('div', { class: 'ux-h ux-static' }, 'Picture and speed'), h('div', { class: 'ux-b' }, h('div', { class: 'row s' }, h('label', {}, 'Sharpness'), q), h('div', { class: 'row s' }, h('label', {}, 'Effects'), mode), h('div', { class: 'note' }, 'If a big tank stutters, choose Smooth.'))),
    h('div', { class: 'note' }, 'Drag to look around. Pinch to zoom. Tap a fish or plant to edit it. Double-tap the water to feed. Tap the name of a slider to set its own limits.'));
}
function setQuality(v) { V8.cap = v; store('aq.q', v); App.scene.look(); App.resize(); }

/* ------------------------------------------------------------------ store */
const PAGE = 48;
Object.assign(Store, {
  cat: 'fish', q: '', show: 'all', sel: null, n: 1, asSchool: false, detailsOpen: false,
  build() {
    const inp = h('input', { type: 'search', placeholder: 'Search fish and decor', 'aria-label': 'Search the store', autocomplete: 'off', enterkeyhint: 'search' }); let tm = 0;
    inp.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { this.q = inp.value.trim().toLowerCase(); this.grid(); }, 140); };
    const src = h('select', { 'aria-label': 'Source', onchange: e => { this.show = e.target.value; this.grid(); } }, [['all', 'All sources'], ['p', 'Built-in'], ['m', 'Models']].map(([v, l]) => h('option', { value: v }, l)));
    this.cEl = h('div', { id: 'ux-cats' }); this.gEl = h('div', { id: 'grid' }); this.bar = h('div', { id: 'ux-pick' });
    this.el = h('div', { id: 'store', class: 'p' }, h('div', { class: 'ux-sh' }, h('button', { class: 'ux-rb', 'aria-label': 'Close store', onclick: () => this.close() }, ic('back')), inp, src), this.cEl, this.gEl, this.bar);
    this.io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) this.more(); }, { root: this.gEl, rootMargin: '600px' });
    return this.el;
  },
  open(cat) { if (cat) this.cat = cat; this.el.classList.add('open'); document.body.classList.add('ux-store'); this.render(); },
  close() { this.el.classList.remove('open'); document.body.classList.remove('ux-store'); },
  refresh() { if (this.el && this.el.classList.contains('open')) { this.cats(); this.detail(); } },
  render() { this.cats(); this.grid(); },
  cats() {
    const list = [['fav', 'Favourites', this.favs.size], ['mine', 'My creatures', App.lib.items.filter(i => i.custom).length], ...A.CAT_ORDER.map(k => [k, A.CATS[k].replace(/ &.*/, ''), App.lib.items.filter(i => i.cat === k).length])];
    this.cEl.replaceChildren(h('button', { class: 'ux-make', onclick: () => { this.close(); close(); A.Maker.open(); } }, '✚ Fish maker'), h('button', { class: 'ux-make', onclick: () => { this.close(); close(); A.Habitat.open(); } }, '✚ Habitat maker'), ...list.map(([k, l, n]) => h('button', { class: this.cat === k ? 'on' : '', onclick: () => { this.cat = k; this.sel = null; this.cats(); this.grid(); } }, l, h('small', {}, n))));
  },
  items() { let l = App.lib.items.filter(i => this.cat === 'fav' ? this.favs.has(i.key) : this.cat === 'mine' ? i.custom : i.cat === this.cat); if (this.q) l = App.lib.items.filter(i => (i.label + ' ' + i.id).toLowerCase().includes(this.q)); if (this.show !== 'all') l = l.filter(i => i.src === this.show); return l.sort((a, b) => a.label.localeCompare(b.label)); },
  grid() {
    this.list = this.items(); this.count = 0; this.cards = new Map(); this.io.disconnect(); this.gEl.replaceChildren(); this.gEl.scrollTop = 0;
    if (!this.list.length) this.gEl.append(h('div', { class: 'note ux-empty' }, this.cat === 'mine' && !this.q ? 'Your creations appear here. Open the Fish maker to build one.' : this.cat === 'fav' && !this.q ? 'Tap the star on anything to keep it here.' : 'Nothing found' + (this.q ? ' for “' + this.q + '”' : '') + '.'));
    this.sentinel = h('div', { class: 'ux-more' }); this.gEl.append(this.sentinel); this.more(); this.io.observe(this.sentinel);
    if (this.sel && !this.list.includes(this.sel)) this.sel = null; this.detail();
  },
  more() {
    const next = this.list.slice(this.count, this.count + PAGE); this.count += next.length;
    for (const it of next) {
      const im = h('div', { class: 'im' });
      const card = h('div', { class: 'ux-item' + (this.sel === it ? ' on' : ''), role: 'button', tabindex: 0, onclick: () => this.pick(it), ondblclick: () => this.add(it) }, im, h('span', {}, it.label),
        h('button', { class: 'st' + (this.favs.has(it.key) ? ' on' : ''), 'aria-label': 'Favourite', onclick: ev => { ev.stopPropagation(); this.fav(it); ev.currentTarget.classList.toggle('on', this.favs.has(it.key)); } }, ic('star', 17)));
      this.thumbInto(im, it); this.cards.set(it, { im, card }); this.sentinel.before(card); if (!it.thumb && !it.fishKit) App.lib.queueThumb(it);
    }
    if (this.count >= this.list.length) this.io.disconnect(); else if (next.length) { this.io.disconnect(); this.io.observe(this.sentinel); }
  },
  thumbInto(el, it) {
    if (!it.thumb) { el.replaceChildren(it.thumb === '' || it.fishKit ? ic(it.cat === 'fish' ? 'fish' : 'leaf', 34) : h('i', { class: 'ux-spin' })); return; }
    const img = h('img', { alt: '', loading: 'lazy', decoding: 'async' });
    img.onerror = () => { if (it.thumbAlt && it.thumb !== it.thumbAlt) { it.thumb = it.thumbAlt; img.src = it.thumb; } else el.replaceChildren(ic(it.cat === 'fish' ? 'fish' : 'leaf', 34)); };
    img.src = it.thumb; el.replaceChildren(img);
  },
  refreshThumb(it) { if (!it || !this.cards) return; const c = this.cards.get(it); if (c) this.thumbInto(c.im, it); if (this.sel === it && this.el.classList.contains('open')) this.detail(); },
  fav(it) { this.favs.has(it.key) ? this.favs.delete(it.key) : this.favs.add(it.key); store('aq.favs', JSON.stringify([...this.favs])); this.cats(); if (this.sel === it) this.detail(); },
  pick(it) {
    if (this.sel !== it) { this.sel = it; this.n = it.cat === 'fish' && it.prof.school[1] > 1 ? it.prof.school[0] : 1; this.asSchool = false; this.detailsOpen = false; }
    for (const [k, c] of this.cards) c.card.classList.toggle('on', k === it); this.detail();
  },
  async put() {
    const it = this.sel, n = this.n; if (!it) return;
    if (it.cat === 'fish' && !it.custom && !it.critter && it.prof.kind === 'swimmer' && (this.asSchool || n > 60)) { await App.schools.add(it.id, n, {}); App.toast('Added ' + n + '× ' + it.label + ' as a school'); }
    else await this.add(it, n);
    this.detail();
  },
  detail() {
    const it = this.sel, bar = this.bar; if (!bar) return; bar.classList.toggle('open', !!it); if (!it) return bar.replaceChildren();
    const fish = it.cat === 'fish', max = fish ? 3000 : 500, inTank = fish ? (App.stock.find(s => s.id === it.id) || { n: 0 }).n : App.scene.decor.filter(x => x.item === it).length;
    const pic = h('div', { class: 'im' }); this.thumbInto(pic, it);
    const num = h('input', { type: 'number', min: 1, max, value: this.n, 'aria-label': 'Amount', inputmode: 'numeric' }), setN = v => { this.n = clamp(Math.round(v) || 1, 1, max); num.value = this.n; addB.textContent = 'Add ' + this.n; };
    num.onchange = () => setN(+num.value); num.onkeydown = e => e.stopPropagation();
    const addB = h('button', { class: 'pri ux-add', onclick: () => this.put() }, 'Add ' + this.n);
    const info = fish ? '~' + it.prof.len + ' cm' + (it.prof.school[1] > 1 ? ' · groups of ' + it.prof.school.join('–') : '') : A.CATS[it.cat];
    const extra = h('div', { class: 'ux-extra', hidden: !this.detailsOpen },
      h('div', { class: 'ux-amts' }, ...[1, 5, 10, 25, 50, 100, 250].filter(v => fish || v <= 50).map(v => h('button', { onclick: () => setN(v) }, v))),
      fish ? h('div', { class: 'note' }, it.prof.note + '. Shown ' + A.capLen(it.prof.len * App.S.fishScale, App.tank).toFixed(0) + ' cm in this tank.') : null,
      fish && !it.custom && !it.critter && it.prof.kind === 'swimmer' ? h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: this.asSchool, onchange: e => { this.asSchool = e.target.checked; } }), ' Add as a fast school (automatic above 60)') : null,
      h('div', { class: 'g2' }, !fish ? h('button', { onclick: () => { App.placing = it; App.emit('placing'); this.close(); close(); App.toast('Tap the sand to place. Press Done to stop.'); } }, 'Place by tapping') : null,
        h('button', { onclick: () => this.fav(it) }, this.favs.has(it.key) ? '★ Favourite' : '☆ Add favourite'),
        it.src === 'm' && !it.fishKit ? h('button', { onclick: () => { it.thumb = null; it._tq = false; App.lib.queueThumb(it); } }, 'Redo picture') : null));
    bar.replaceChildren(
      h('div', { class: 'ux-pt' }, pic, h('div', { class: 'ux-pn' }, h('b', {}, it.label), h('span', {}, info + (inTank ? ' · ' + inTank + ' in tank' : ''))),
        h('button', { class: 'ux-rb', 'aria-label': 'More options', 'aria-expanded': this.detailsOpen, onclick: () => { this.detailsOpen = !this.detailsOpen; this.detail(); } }, ic('more')),
        h('button', { class: 'ux-rb', 'aria-label': 'Close details', onclick: () => { this.sel = null; for (const c of this.cards.values()) c.card.classList.remove('on'); this.detail(); } }, ic('x', 18))),
      extra,
      h('div', { class: 'ux-pa' }, h('div', { class: 'ux-step' }, h('button', { 'aria-label': 'One less', onclick: () => setN(this.n - 1) }, '−'), num, h('button', { 'aria-label': 'One more', onclick: () => setN(this.n + 1) }, '+')), addB));
  },
  keys(e) {
    if (!this.el.classList.contains('open')) return; const typing = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName || ''), k = e.key;
    if (k === 'Escape') { if (this.sel) { this.sel = null; for (const c of this.cards.values()) c.card.classList.remove('on'); this.detail(); } else this.close(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (k === '/' && !typing) { e.preventDefault(); this.el.querySelector('input[type=search]').focus(); return; }
    if (typing || !this.list.length) return;
    const first = this.gEl.querySelector('.ux-item'), cols = first ? Math.max(1, Math.round(this.gEl.clientWidth / (first.offsetWidth + 10))) : 1, i = this.list.indexOf(this.sel);
    const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[k];
    if (move) { const j = clamp(i < 0 ? 0 : i + move, 0, this.list.length - 1); while (j >= this.count) this.more(); this.pick(this.list[j]); this.cards.get(this.list[j]).card.scrollIntoView({ block: 'nearest' }); e.preventDefault(); }
    else if (k === 'Enter' && this.sel) { this.put(); e.preventDefault(); }
  }
});

/* ------------------------------------------------------------------ detail budget: the plants and rocks that
   are largest on screen are drawn in full, the small and distant ones with fewer triangles */
const lod = { box: null, fr: null, m: null, v: null, stats: null };
function detail() {
  const sc = App.scene, T3 = window.THREE, cam = sc.cam; if (!sc.decor) return;
  if (!lod.fr) { lod.fr = new T3.Frustum(); lod.m = new T3.Matrix4(); lod.s = new T3.Sphere(); }
  cam.updateMatrixWorld(); lod.fr.setFromProjectionMatrix(lod.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const tier = sc.perf.id, phone = !wide();
  let budget = (phone ? 260000 : 900000) * ({ ultra: 1.6, high: 1.2, medium: 1, low: .8, potato: .6 }[tier] || 1);
  const list = [];
  for (const rec of sc.decor) rec.obj.traverse(o => {
    const L = o.isMesh && o.userData.lod; if (!L) return;
    const g = L.full, r = g.boundingSphere.radius * rec.obj.scale.y; lod.s.center.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); lod.s.radius = r;
    const seen = lod.fr.intersectsSphere(lod.s), size = r / Math.max(1, cam.position.distanceTo(lod.s.center));
    list.push({ o, L, seen, size: size * (o.geometry === L.full ? 1.15 : 1), tris: (L.full.index ? L.full.index.count : L.full.attributes.position.count) / 3 });
  });
  list.sort((a, b) => b.size - a.size);
  let full = 0, made = 0;
  for (const e of list) {
    if (!e.seen) continue;
    const want = budget >= e.tris || e.size > .45; if (want) { budget -= e.tris; full++; }
    let g = e.L.full; if (!want) { if (!e.L.g) { if (made > 3) continue; made++; e.L.g = e.L.lite(); } g = e.L.g; }
    if (e.o.geometry !== g) { e.o.geometry = g; sc.shDirty = true; }
  }
  lod.stats = { items: list.length, full };
}
V8.detail = detail; V8.lod = lod;

/* ------------------------------------------------------------------ build the interface */
V8.ux = function () {
  const B = document.body, sc = App.scene; B.classList.add('ux');
  const coarse = matchMedia('(pointer:coarse)').matches; const size = () => { B.classList.toggle('wide', wide()); B.classList.toggle('mob', coarse || !wide()); };
  size();
  const vp = $('meta[name=viewport]'); const vpc = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
  if (vp) vp.content = vpc; else document.head.append(h('meta', { name: 'viewport', content: vpc }));
  document.head.append(h('style', { id: 'ux-css' }, CSS));
  /* the camera window follows the free area */
  const av = sc.applyView.bind(sc); sc.ux_d = 0; sc.applyView = function () { av(); if (this.ux_d) { const c = this.cam; c.setViewOffset(this.W, this.H, -(this.vp.l - this.vp.r) / 2, this.ux_d, this.W, this.H); c.updateProjectionMatrix(); } };
  /* sharpness limit (pixels drawn per screen pixel) */
  V8.cap = +store('aq.q') || (coarse ? 1.25 : 2.2);
  const spr = sc.rd.setPixelRatio.bind(sc.rd); sc.rd.setPixelRatio = r => { const v = Math.max(Math.min(r, V8.cap), coarse ? .8 : 0); if (Math.abs(sc.rd.getPixelRatio() - v) > .001) spr(v); };
  sc.rd.setPixelRatio(sc.rd.getPixelRatio());

  const snap = App.photo.bind(App); App.photo = function () { const cap = V8.cap; V8.cap = 3; try { snap(); } finally { V8.cap = cap; setTimeout(() => App.scene.look(), 300); } };

  /* sheet: re-home the settings panel and the inspector */
  sheet = $('#L'); pane = $('#pane'); rins = $('#R');
  titleEl = h('b'); subEl = h('span'); chips = h('div', { id: 'ux-chips' });
  searchInp = h('input', { type: 'search', placeholder: 'Search settings', 'aria-label': 'Search settings', autocomplete: 'off', enterkeyhint: 'search', oninput: () => search() });
  searchInp.onkeydown = e => e.stopPropagation(); searchInp.onfocus = () => { if (state.size !== 'full') { state.size = 'full'; sheet.classList.add('full'); frame(); } setTimeout(buildIndex, 30); };
  searchRow = h('div', { id: 'ux-search' }, ic('search', 18), searchInp);
  lens = h('button', { class: 'ux-rb', 'aria-label': 'Search settings', onclick: () => { state.searching = !state.searching; searchRow.hidden = !state.searching; if (state.searching) searchInp.focus(); else { searchInp.value = ''; if (state.mode === 'search') open('tank'); } } }, ic('search', 18));
  const grip = h('div', { class: 'ux-grip', role: 'separator', 'aria-label': 'Drag to resize' }), head = h('header', {}, h('div', { class: 'ux-ht' }, titleEl, subEl), lens, h('button', { class: 'ux-rb ux-size', 'aria-label': 'Taller or shorter', onclick: () => { state.size = state.size === 'full' ? 'half' : 'full'; sheet.classList.toggle('full', state.size === 'full'); sheet.style.height = ''; frame(); } }, ic('chev')), h('button', { class: 'ux-rb', 'aria-label': 'Close', onclick: () => close() }, ic('x', 18)));
  results = h('div', { id: 'ux-results' }); morePage = h('div', { id: 'ux-morepage' });
  body = h('div', { id: 'ux-body' }, pane, rins, morePage, results);
  sheet.append(grip, head, h('div', { id: 'ux-selact' }), searchRow, chips, body);
  /* drag the top of the sheet: up = taller, down = shorter or closed */
  const drag = e => {
    if (wide() || e.target.closest('button,input')) return; const y0 = e.clientY, h0 = sheet.offsetHeight; let dy = 0; sheet.classList.add('drag');
    const mv = ev => { dy = ev.clientY - y0; sheet.style.height = clamp(h0 - dy, 90, innerHeight - 56) + 'px'; };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); sheet.classList.remove('drag'); const now = sheet.offsetHeight; if (Math.abs(dy) < 8) { sheet.style.height = ''; return; } if (now < innerHeight * .3) return close(); state.size = now > innerHeight * .68 ? 'full' : 'half'; sheet.classList.toggle('full', state.size === 'full'); sheet.style.height = ''; frame(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
  grip.addEventListener('pointerdown', drag); head.addEventListener('pointerdown', drag);

  /* dock */
  const dk = (id, label, icon, fn) => dock[id] = h('button', { id: 'ux-' + id, onclick: fn || (() => state.mode === id ? close() : open(id)) }, h('i', {}, ic(icon)), h('span', {}, label));
  const bar = h('nav', { id: 'ux-dock' }, dk('add', 'Add', 'plus', () => { close(); Store.open(); }), dk('fish', 'Fish', 'fish'), dk('decor', 'Decor', 'leaf'), dk('tank', 'Tank', 'tank'), dk('more', 'More', 'more'));
  /* top: tank facts, undo, redo, hide */
  stats = h('button', { id: 'ux-stats', onclick: () => { state.tank = 'Tank'; open('tank'); } });
  const tb = h('div', { id: 'ux-top' }, stats, h('span', { class: 'sp' }),
    h('button', { class: 'ux-rb', 'aria-label': 'Undo', onclick: () => clickTop('bundo') }, ic('undo', 20)), h('button', { class: 'ux-rb', 'aria-label': 'Redo', onclick: () => clickTop('bredo') }, ic('redo', 20)),
    h('button', { class: 'ux-rb', 'aria-label': 'Hide menus', onclick: () => { close(); B.classList.add('hide-ui'); } }, ic('eye', 20)));
  const fab = (label, icon, fn, id) => h('button', { id, onclick: fn }, ic(icon), h('span', {}, label));
  const fabs = h('div', { id: 'ux-fabs' }, fab('Feed', 'food', () => App.feed(), 'ux-feed'), fab('Photo', 'camera', () => App.photo(), 'ux-photo'), fab('Follow', 'eye', () => App.S.cam === 'follow' ? App.stopFollow() : App.setCam('follow'), 'ux-follow'));
  pill = h('span'); followPill = h('div', { id: 'ux-followpill' }, pill, h('button', { 'aria-label': 'Previous fish', onclick: () => App.rigNext(-1) }, ic('prev', 18)), h('button', { 'aria-label': 'Next fish', onclick: () => App.rigNext(1) }, ic('next', 18)), h('button', { 'aria-label': 'Barrel roll', title: 'Barrel roll (R)', onclick: () => V8.doRoll() }, '↻ Roll'), h('button', { onclick: () => App.stopFollow() }, 'Stop'));
  const back = h('button', { id: 'ux-showui', 'aria-label': 'Show menus', title: 'Show menus', onclick: () => { B.classList.remove('hide-ui', 'zen'); frame(); } }, ic('eye', 20));
  const done = h('button', { id: 'ux-done', onclick: () => { if (App.placing) { App.placing = null; App.emit('placing'); } V8.pad(false); if (V8.mv) V8.tap('Enter'); } }, 'Done');
  B.append(tb, fabs, followPill, bar, back, done);

  /* ---- keys other parts expect ---- */
  const keyEv = (type, k, shift) => { const code = k.length === 1 ? (/[a-z]/.test(k) ? 'Key' + k.toUpperCase() : k === ' ' ? 'Space' : k) : k; B.dispatchEvent(new KeyboardEvent(type, { key: k, code, shiftKey: !!shift, bubbles: true, cancelable: true })); };
  V8.tap = (k, shift) => { keyEv('keydown', k, shift); keyEv('keyup', k, shift); };
  const pb = (lab, k, hold, name) => { const b = h('button', { 'aria-label': name || lab }, lab); b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('hold'); keyEv('keydown', k); if (!hold) setTimeout(() => keyEv('keyup', k), 60); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => { if (b.classList.contains('hold')) { b.classList.remove('hold'); if (hold) keyEv('keyup', k); } }); return b; };
  const pad = h('div', { id: 'mpad' }, h('div', { class: 'cl' }, pb('↓', 'q', 1, 'Down'), pb('▲', 'w', 1, 'Forward'), pb('↑', 'e', 1, 'Up'), pb('◀', 'a', 1, 'Left'), pb('▼', 's', 1, 'Back'), pb('▶', 'd', 1, 'Right')), h('div', { class: 'cl' }, pb('⟲', 'ArrowLeft', 1, 'Turn left'), pb('＋', 'ArrowUp', 1, 'Bigger'), pb('⟳', 'ArrowRight', 1, 'Turn right'), pb('⌫', 'Delete', 0, 'Delete'), pb('−', 'ArrowDown', 1, 'Smaller'), pb('✓', 'Enter', 0, 'Confirm')));
  B.append(pad); V8.pad = on => { pad.classList.toggle('on', on === undefined ? !pad.classList.contains('on') : !!on); B.classList.toggle('ux-pad', pad.classList.contains('on')); };
  V8.more = on => { if (on === false) close(); else open('more'); };
  V8.sheet = (w, a) => { if (a === 'close') close(); else if (w !== 'R') open('tank'); else if (!(App.sel && App.sel.type === 'fish')) open('sel'); }; V8.shift = frame; V8.state = state;

  /* ---- redraw only what is on screen (menus rebuilt while hidden were a source of stutter) ---- */
  const inner = UI.render.bind(UI);
  const render = function () {
    if (!state.mode || state.mode === 'sel' || state.mode === 'more' || state.mode === 'search') return;
    const want = state.mode === 'tank' ? state.tank : state.mode === 'fish' ? 'Fish' : 'Decor'; if (UI.tab !== want) UI.tab = want;
    const top = body.scrollTop;
    if (want === 'Gravel' || (want === 'Decor' && state.sub.Decor === 'gravel')) pane.replaceChildren(...gravelPage());
    else if (want === 'Scene') pane.replaceChildren(...backPage());
    else { inner(); cardify(pane, want, SUB[want]); if ((want === 'Fish' || want === 'Decor') && state.sub[want] === 'mine') pane.prepend(shuffleCard(want)); if (want === 'Visuals') pane.prepend(linesCard()); }
    body.scrollTop = top;
  };
  render.raw = inner; UI.render = render;
  const late = new MutationObserver(() => { if (state.mode !== 'tank' && state.mode !== 'fish' && state.mode !== 'decor') return; if (![...pane.children].some(c => !c.classList.contains('ux-card'))) return; const top = body.scrollTop; cardify(pane, UI.tab, SUB[UI.tab]); body.scrollTop = top; });
  late.observe(pane, { childList: true });
  let pend = 0; const later = () => { if (pend) return; pend = setTimeout(() => { pend = 0; if (document.activeElement && sheet.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox') return later(); render(); }, 250); };
  /* events that used to redraw the menus immediately are now grouped */
  const em = App.emit.bind(App); App.emit = function (ev, ...a) { if (ev === 'stock' || ev === 'decor') { const tab = UI.tab; UI.tab = '_'; em(ev, ...a); UI.tab = tab; later(); return; } return em(ev, ...a); };

  /* selection opens the inspector */
  const oi = UI.inspect.bind(UI); UI.inspect = function (s) {
    const editing = state.mode === 'sel' && state.selType === 'f';
    if (s && s.type === 'fish' && !s.edit && !editing && V8.tagShow) { if (state.mode === 'sel' || (s.tap && state.mode)) close(true); V8.tagShow(s); return; }
    if (V8.tagShow && (!s || s.type !== 'fish')) V8.tagShow(s);
    const top = body.scrollTop; oi(s); if (s) { if (state.mode !== 'sel') open('sel', 'half'); else { selPage(); body.scrollTop = top; } } else if (state.mode === 'sel') close(true); };

  /* ---- live status ---- */
  const tick = () => {
    const t = App.tank; if (!t) return; const n = App.sim.agents.length + App.schools.count();
    const s = Math.round(t.litres()).toLocaleString() + ' L · ' + n + ' fish · ' + Math.round(App.fps || 0) + ' fps'; if (stats.textContent !== s) stats.textContent = s;
    const fol = App.S.cam !== 'free' && !V8.pilot; B.classList.toggle('ux-following', fol); $('#ux-follow').classList.toggle('on', fol);
    if (fol) { const a = App.sim.agents.find(x => x.id === App.followId), it = a && App.lib.fishItem(a.entry.id); pill.textContent = it ? it.label : 'Following'; }
    const busy = !!(App.placing || V8.mv); if (B.classList.contains('ux-busy') !== busy) { B.classList.toggle('ux-busy', busy); if (V8.mv) { V8.pad(true); close(true); } else if (!busy) V8.pad(false); }
  };
  setInterval(tick, 400); tick();
  setInterval(() => { if (!document.hidden) detail(); }, 350); detail();
  new MutationObserver(() => frame()).observe(B, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', () => { size(); frame(); });

  /* double tap on the water drops food there */
  let lt = 0, lx = 0, ly = 0, moved = 0, sx = 0, sy = 0; const cv = App.cv;
  cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; moved = 0; }, true); cv.addEventListener('pointermove', e => { moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy)); }, true);
  cv.addEventListener('pointerup', e => { if (e.pointerType === 'mouse' || moved > 12) return; const n = performance.now(); if (n - lt < 320 && Math.hypot(e.clientX - lx, e.clientY - ly) < 40) { cv.dispatchEvent(new MouseEvent('dblclick', { clientX: e.clientX, clientY: e.clientY, bubbles: true, cancelable: true })); lt = 0; } else { lt = n; lx = e.clientX; ly = e.clientY; } }, true);
  /* tap a slider name to set its limits */
  document.addEventListener('click', e => { const l = e.target.closest && e.target.closest('.row > label'); if (l && l.parentNode.querySelector('.sl')) l.parentNode.classList.toggle('mm'); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && state.mode && !(Store.el.classList.contains('open')) && !App.sel && !V8.mv && !App.placing) close(); });
  frame();
};
const bi = V8.init.bind(V8); V8.init = function () { bi(); try { this.ux(); } catch (e) { A.fail(e); } };

/* ------------------------------------------------------------------ look */
const CSS = `
.ux-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}
.ux .ux-tile{display:flex;flex-direction:column;align-items:stretch;gap:5px;padding:5px;min-height:0;text-align:center}
.ux-tile img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;display:block}.ux-tile span{font-size:11.5px;line-height:1.2;min-height:28px;display:flex;align-items:center;justify-content:center}
body.ux{--acc:#6fe7c8;--tx:#eaf6f5;--mut:#9ebcc0;--ln:rgba(160,230,220,.16);--glass:rgba(7,22,29,.94);--card:#102b34;--dockh:64px;font-size:14px;-webkit-tap-highlight-color:transparent;overscroll-behavior:none;user-select:none;-webkit-user-select:none}
.ux #cv{touch-action:none}
.ux .p{backdrop-filter:none;-webkit-backdrop-filter:none}
.ux #top,.ux #bar,.ux #unfollow,.ux #evtog,.ux #thumbp,.ux #tabs,.ux #unzen{display:none!important}
.ux.mob #hint{display:none}
.ux button{font:inherit;color:var(--tx);background:rgba(160,230,220,.09);border:1px solid var(--ln);border-radius:12px;min-height:40px;padding:8px 12px;touch-action:manipulation}
.ux button:hover{background:rgba(160,230,220,.16);border-color:rgba(111,231,200,.5)}
.ux button.on,.ux button.pri,.ux button.hold{background:var(--acc);color:#03201b;border-color:var(--acc);font-weight:600}
.ux button.dng{color:#ffb1a8}
.ux button:focus-visible,.ux select:focus-visible,.ux input:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.ux-ic{display:inline-flex;line-height:0;pointer-events:none}
.ux select,.ux input[type=text],.ux input[type=search]{min-height:42px;font-size:16px;border-radius:12px;background:#0a1f27;border:1px solid var(--ln);color:var(--tx);padding:6px 12px}
.ux .ux-rb{width:40px;height:40px;min-height:40px;padding:0;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex:none}
/* top */
#ux-top{position:fixed;left:8px;right:8px;top:max(8px,env(safe-area-inset-top));z-index:6;display:flex;gap:6px;align-items:center;pointer-events:none}
#ux-top>*{pointer-events:auto}#ux-top .sp{flex:1;pointer-events:none}
.ux #ux-top button{background:var(--glass)}
.ux #ux-stats{font-size:12px;border-radius:20px;font-variant-numeric:tabular-nums;white-space:nowrap;min-height:36px}
.ux.wide #ux-top{left:auto}.ux.wide #ux-top .sp{display:none}
/* dock */
#ux-dock{position:fixed;z-index:9;left:0;right:0;bottom:0;height:calc(var(--dockh) + env(safe-area-inset-bottom));padding:0 4px env(safe-area-inset-bottom);display:flex;background:var(--glass);border-top:1px solid var(--ln)}
.ux #ux-dock button{flex:1;background:none;border:0;border-radius:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:0;font-size:11.5px;color:var(--mut);font-weight:500}
#ux-dock i{display:flex;align-items:center;justify-content:center;width:52px;height:30px;border-radius:16px}
.ux #ux-dock button.on{color:var(--tx);background:none}.ux #ux-dock button.on i{background:var(--acc);color:#03201b}
.ux #ux-dock #ux-add i{background:rgba(111,231,200,.22);color:var(--acc)}
.ux.wide #ux-dock{top:0;right:auto;width:72px;height:auto;flex-direction:column;justify-content:center;gap:6px;border-top:0;border-right:1px solid var(--ln);padding:0}
.ux.wide #ux-dock button{flex:none;height:62px}
/* quick buttons */
#ux-fabs{position:fixed;z-index:5;right:8px;bottom:calc(var(--dockh) + 12px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px}
.ux #ux-fabs button{width:52px;height:52px;padding:0;border-radius:18px;background:var(--glass);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-size:10px}
.ux #ux-fabs button.on{background:var(--acc)}
.ux.wide #ux-fabs{bottom:16px;right:14px}
.ux.mob.ux-open #ux-fabs{display:none}
/* follow pill */
#ux-followpill{display:none;position:fixed;z-index:6;left:8px;right:8px;top:calc(max(8px,env(safe-area-inset-top)) + 48px);margin:0 auto;max-width:380px;align-items:center;gap:6px;background:var(--glass);border:1px solid var(--acc);border-radius:28px;padding:4px 4px 4px 14px}
#ux-followpill span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ux #ux-followpill button{min-height:38px;border-radius:20px;padding:6px 12px}
/* sheet */
.ux #L{position:fixed;z-index:8;left:0;right:0;top:auto;bottom:calc(var(--dockh) + env(safe-area-inset-bottom));width:auto!important;height:50%;max-height:calc(100% - 56px - var(--dockh));display:flex;flex-direction:column;background:var(--glass);border:0;border-top:1px solid var(--ln);border-radius:22px 22px 0 0;overflow:hidden;transform:translateY(calc(100% + var(--dockh) + 40px));visibility:hidden;transition:transform .2s ease,height .2s ease,visibility 0s linear .2s}
.ux #L.open{transform:none;visibility:visible;transition:transform .2s ease,height .2s ease}
.ux #L.full{height:calc(100% - 56px - var(--dockh))}
.ux #L.drag{transition:none}
.ux.wide #L{left:72px;right:auto;top:0;bottom:0;width:min(372px,48vw)!important;height:auto!important;max-height:none;border-radius:0;border-top:0;border-right:1px solid var(--ln);transform:translateX(-110%)}
.ux.wide #L.open{transform:none}
.ux-grip{flex:none;height:18px;display:flex;align-items:center;justify-content:center;touch-action:none;cursor:grab}
.ux-grip::after{content:'';width:44px;height:5px;border-radius:3px;background:rgba(200,240,235,.3)}
.ux #L header{flex:none;display:flex;align-items:center;gap:8px;padding:0 12px 8px;touch-action:none}
.ux-ht{flex:1;min-width:0}.ux-ht b{display:block;font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ux-ht span{display:block;font-size:12px;color:var(--mut)}.ux-ht span:empty{display:none}
.ux.wide .ux-grip,.ux.wide .ux-size{display:none!important}.ux.wide #L header{padding-top:14px}
#ux-selact{display:none;gap:8px;padding:0 12px 8px;flex:none}
.ux #L[data-mode=sel] #ux-selact{display:flex}
.ux #ux-selact button{flex:1;display:flex;align-items:center;justify-content:center;gap:6px}
#ux-search{flex:none;display:flex;align-items:center;gap:0;margin:0 12px 8px;background:#0a1f27;border:1px solid var(--ln);border-radius:12px;padding-left:12px;color:var(--mut)}
#ux-search[hidden],#ux-chips[hidden]{display:none}
.ux #ux-search input{flex:1;min-width:0;background:none;border:0;outline:0}
#ux-search:focus-within{border-color:var(--acc)}
#ux-chips{flex:none;display:flex;gap:6px;overflow-x:auto;padding:0 12px 10px;scrollbar-width:none;touch-action:pan-x}
#ux-chips::-webkit-scrollbar{display:none}
.ux #ux-chips button{flex:none;border-radius:20px;min-height:36px;padding:4px 14px;font-size:13px;white-space:nowrap}
#ux-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 10px 24px;touch-action:pan-y;-webkit-overflow-scrolling:touch}
.ux #pane,.ux #R,.ux #ux-morepage,.ux #ux-results{position:static;width:auto!important;max-width:none;max-height:none;overflow:visible;padding:0;margin:0;background:none;border:0;box-shadow:none;border-radius:0;flex:none}
.ux .ux-off{display:none!important}
.ux-card{background:var(--card);border-radius:16px;margin:0 0 10px;content-visibility:auto;contain-intrinsic-size:auto 56px}
.ux-card[hidden]{display:none}
.ux button.ux-h,.ux-h{width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;background:none;border:0;border-radius:16px;min-height:50px;padding:10px 14px;text-align:left;font-weight:600;font-size:14.5px;color:var(--tx)}
.ux button.ux-h:hover{background:rgba(160,230,220,.06)}
.ux-h .ux-ic{color:var(--mut);transform:rotate(180deg);transition:transform .15s}.ux-card.cl .ux-h .ux-ic{transform:none}
.ux-card.cl>.ux-b{display:none}
.ux-b{padding:0 14px 12px}
.ux [hidden]{display:none!important}.ux-plain>.ux-b{padding-top:12px}
.ux .ux-b h3{margin:14px 0 6px;font-size:13px;text-transform:none;letter-spacing:0;color:var(--acc)}
.ux .ux-b .row{display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;gap:2px 10px;padding:8px 0;margin:0;align-items:center;border-top:1px solid rgba(160,230,220,.08)}
.ux .ux-b .row:first-child,.ux .ux-b label.chk:first-child{border-top:0}
.ux .ux-b .row>label{grid-column:1;grid-row:1;color:var(--tx);font-size:13.5px}
.ux .ux-b .row>.vn,.ux .ux-b .row>output{grid-column:2;grid-row:1;justify-self:end}
.ux .ux-b .row>.sl,.ux .ux-b .row>input[type=range]{grid-column:1/-1;grid-row:2;display:flex;align-items:center;gap:8px;min-width:0}
.ux .ux-b .row.s{grid-template-columns:minmax(0,1fr)!important}.ux .ux-b .row.s>*{grid-column:1/-1;grid-row:auto}
.ux .ux-b .row.c>input,.ux .ux-b .row.b>input{grid-column:2;grid-row:1;justify-self:end}
.ux .sl .mm{display:none}.ux .row.mm .sl .mm{display:block;width:52px;height:36px;font-size:13px}
.ux .sl .pm{width:38px;height:38px;min-height:38px;padding:0;border-radius:50%;font-size:20px;flex:none}
.ux input[type=range]{-webkit-appearance:none;appearance:none;background:none;height:38px;flex:1;min-width:0;width:100%;touch-action:pan-y;margin:0}
.ux input[type=range]::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:#2a4d57}
.ux input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;margin-top:-9px;border-radius:50%;background:var(--acc);border:3px solid #0d2a31}
.ux input[type=range]::-moz-range-track{height:6px;border-radius:3px;background:#2a4d57}.ux input[type=range]::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:var(--acc);border:0}
.ux .vn{width:74px!important;height:34px;font-size:13px;text-align:right;background:#0a1f27;border:1px solid var(--ln);border-radius:9px;color:var(--tx);padding:2px 8px}
.ux .row>output{font-size:13px;font-variant-numeric:tabular-nums}
.ux .row>select{width:100%}
.ux input[type=color]{width:56px;height:34px}
.ux label.chk{display:flex!important;flex-direction:row-reverse;justify-content:space-between;align-items:center;gap:14px;padding:10px 0;margin:0;font-size:13.5px;line-height:1.35;border-top:1px solid rgba(160,230,220,.08);min-height:48px}
.ux input[type=checkbox]{-webkit-appearance:none;appearance:none;flex:none;width:46px;height:28px;border-radius:14px;background:#3a555e;position:relative;border:0;margin:0;cursor:pointer}
.ux input[type=checkbox]::after{content:'';position:absolute;top:4px;left:4px;width:20px;height:20px;border-radius:50%;background:#dde9ec;transition:left .15s}
.ux input[type=checkbox]:checked{background:var(--acc)}.ux input[type=checkbox]:checked::after{left:22px;background:#03201b}
.ux .note{font-size:12.5px;line-height:1.45;color:var(--mut);margin:6px 0 8px}
.ux .g2,.ux .g3{gap:8px;margin:8px 0}
.ux .g3{grid-template-columns:repeat(auto-fit,minmax(92px,1fr))}
.ux .ux-b>button{width:100%;margin:4px 0}
.ux .lst{gap:8px}
.ux .li{flex-wrap:wrap;gap:6px;padding:8px 10px;border-radius:12px;background:rgba(0,0,0,.18)}
.ux .li .n{flex:1 1 100%;white-space:normal;font-size:13.5px;font-weight:500;line-height:1.3;min-width:0}
.ux .li button{min-height:36px;min-width:40px;padding:4px 10px;flex:1}
.ux .li input[type=number]{width:70px;flex:none;height:36px;font-size:16px;text-align:center;border-radius:9px;background:#0a1f27;border:1px solid var(--ln);color:var(--tx)}
.ux .li>span:not(.n){min-width:28px;text-align:center}
.ux .li select{flex:1}
.ux .li:has(>.n+button:last-child){flex-wrap:nowrap}
.ux .li>.n+button:last-child{flex:none}
.ux .li:has(>.n+button:last-child) .n{flex:1 1 0}
.ux-hit{animation:uxhit 1.8s ease}@keyframes uxhit{0%,60%{background:rgba(111,231,200,.3)}100%{background:transparent}}
.ux button.ux-res{display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;margin:0 0 6px;text-align:left}
.ux-res b{font-weight:600;font-size:14px}.ux-res span{font-size:12px;color:var(--mut)}
.ux-static{min-height:44px}
.ux-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.ux .ux-grid button{min-height:52px;font-size:12.5px;line-height:1.2;padding:6px}
/* store */
.ux #store{position:fixed;inset:0;z-index:20;display:none;flex-direction:column;border:0;border-radius:0;background:#06171e;overflow:hidden;padding:env(safe-area-inset-top) 0 0}
.ux #store.open{display:flex}
body.ux #store.p{background:#06171e!important}
.ux.wide #store{inset:4vh 6vw;border:1px solid var(--ln);border-radius:20px;box-shadow:0 20px 70px rgba(0,0,0,.6)}
.ux-sh{flex:none;display:flex;gap:8px;padding:10px 10px 8px;align-items:center}
.ux .ux-sh input{flex:1;min-width:0;width:auto}.ux .ux-sh select{width:104px;flex:none;font-size:13px;padding:4px 6px}
#ux-cats{flex:none;display:flex;gap:6px;overflow-x:auto;padding:0 10px 10px;scrollbar-width:none;border-bottom:1px solid var(--ln)}
#ux-cats::-webkit-scrollbar{display:none}
.ux #ux-cats button{flex:none;border-radius:20px;min-height:38px;white-space:nowrap}
#ux-cats small{margin-left:6px;opacity:.6;font-size:11px}
.ux #grid{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));grid-auto-rows:max-content;gap:10px;align-content:start;scroll-behavior:auto;touch-action:pan-y}
.ux.wide #grid{grid-template-columns:repeat(auto-fill,minmax(140px,1fr))}
.ux-item{position:relative;background:var(--card);border:2px solid transparent;border-radius:14px;overflow:hidden;cursor:pointer;content-visibility:auto;contain-intrinsic-size:auto 150px;min-width:0}
.ux-item.on{border-color:var(--acc);background:#154049}
.ux-item:focus-visible{outline:2px solid var(--acc)}
.ux-item .im,#ux-pick .im{aspect-ratio:1;display:flex;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(circle at 50% 38%,#22707d,#0b2a34 78%);color:#7fb5bb;width:100%}
.ux-item .im img,#ux-pick .im img{width:100%;height:100%;object-fit:contain;display:block}
.ux-item>span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:11.5px;line-height:1.25;height:2.5em;margin:6px 6px 8px;text-align:center}
.ux .ux-item .st{position:absolute;top:4px;right:4px;width:30px;height:30px;min-height:30px;padding:0;border:0;border-radius:50%;background:rgba(0,0,0,.35);color:#cfe;display:flex;align-items:center;justify-content:center}
.ux .ux-item .st.on{color:#ffd35a}.ux .ux-item .st.on svg{fill:currentColor}
.ux-more{grid-column:1/-1;height:1px}.ux-empty{grid-column:1/-1;text-align:center;padding:40px 10px}
.ux-spin{width:24px;height:24px;border-radius:50%;border:3px solid rgba(255,255,255,.18);border-top-color:var(--acc);animation:uxsp .9s linear infinite}@keyframes uxsp{to{transform:rotate(360deg)}}
#ux-pick{display:none;flex:none;border-top:1px solid var(--ln);background:var(--card);padding:10px 12px calc(10px + env(safe-area-inset-bottom));max-height:55%;overflow-y:auto}
#ux-pick.open{display:block}
.ux-pt{display:flex;align-items:center;gap:10px}.ux-pt .im{width:56px!important;height:56px;border-radius:12px;flex:none}
.ux-pn{flex:1;min-width:0}.ux-pn b{display:block;font-size:14px;line-height:1.25}.ux-pn span{display:block;font-size:12px;color:var(--mut)}
.ux-extra{padding-top:8px}.ux-extra[hidden]{display:none}
.ux-amts{display:flex;gap:6px;overflow-x:auto}.ux .ux-amts button{flex:1;min-width:44px}
.ux-pa{display:flex;gap:10px;margin-top:10px}
.ux-step{display:flex;gap:4px;align-items:center}.ux .ux-step button{width:44px;height:44px;border-radius:50%;padding:0;font-size:22px}
.ux .ux-step input{width:64px;height:44px;text-align:center;font-size:17px;background:#0a1f27;border:1px solid var(--ln);border-radius:12px;color:var(--tx);-moz-appearance:textfield}
.ux-step input::-webkit-inner-spin-button{-webkit-appearance:none}
.ux .ux-add{flex:1;min-height:48px;font-size:15px}
/* overlays */
.ux #toast2{left:50%;right:auto;transform:translateX(-50%);bottom:auto;top:calc(max(8px,env(safe-area-inset-top)) + 96px);max-width:88vw;width:max-content;text-align:center}
.ux.ux-store #toast2{top:auto;bottom:40%}
.ux #err{bottom:calc(var(--dockh) + 8px)}
#ux-showui,#ux-done{display:none;position:fixed;z-index:35;left:50%;transform:translateX(-50%)}
.ux #ux-showui{left:auto;transform:none;right:8px;top:max(8px,env(safe-area-inset-top));width:40px;height:40px;min-height:0;padding:0;border-radius:20px;background:rgba(7,22,29,.5);opacity:.6;align-items:center;justify-content:center}
.ux.hide-ui #ux-showui,.ux.zen #ux-showui{display:flex}.ux.zen #ux-showui{opacity:.35}
.ux #ux-done{top:calc(max(8px,env(safe-area-inset-top)) + 48px);background:var(--acc);color:#03201b;font-weight:600;padding:8px 28px}
.ux.ux-busy #ux-done{display:block}
.ux.hide-ui :is(#ux-top,#ux-dock,#ux-fabs,#ux-followpill,#L),.ux.zen :is(#ux-top,#ux-dock,#ux-fabs,#ux-followpill,#L),.ux.pilot :is(#ux-top,#ux-dock,#ux-fabs,#ux-followpill,#L){display:none!important}
.ux #mpad{position:fixed;left:0;right:0;bottom:calc(var(--dockh) + 8px + env(safe-area-inset-bottom));z-index:9;display:none;justify-content:space-between;padding:0 8px;pointer-events:none;touch-action:none}
.ux #mpad.on{display:flex}
#mpad .cl{pointer-events:auto;display:grid;grid-template-columns:repeat(3,52px);grid-auto-rows:52px;gap:6px}
.ux #mpad button{padding:0;background:var(--glass);touch-action:none;font-size:18px}.ux #mpad button.hold{background:var(--acc)}
.ux.ux-pad #ux-fabs{display:none}
.ux #bsave{bottom:calc(var(--dockh) + 14px + env(safe-area-inset-bottom))!important;left:8px!important;transform:none!important;z-index:7!important}
.ux.ux-open.mob #bsave{display:none}
.ux.wide #bsave{left:82px!important;bottom:14px!important}.ux.wide.ux-open #bsave{display:none}
.ux #mvhud{bottom:auto!important;top:calc(max(8px,env(safe-area-inset-top)) + 96px)!important;font-size:11px;max-width:90vw}
.ux.mob #mvhud{display:none!important}
@media (max-height:500px){.ux.wide #ux-dock{gap:0}.ux.wide #ux-dock button{height:56px}.ux.wide #ux-fabs{flex-direction:row;bottom:10px}.ux.wide #store{inset:0;border-radius:0}.ux #ux-pick{max-height:62%}.ux-item{contain-intrinsic-size:auto 130px}}
@media (prefers-reduced-motion:reduce){.ux *{transition:none!important;animation:none!important}}
`;
})();
