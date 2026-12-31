/* UI: left settings tabs, right inspector, store (category sidebar + thumbnail grid + detail pane), save/load. */
(function () {
const A = window.AQ, App = A.App, $ = q => document.querySelector(q), clamp = A.clamp;
const h = (tag, at, ...kids) => { const e = document.createElement(tag); for (const k in at || {}) { if (k === 'class') e.className = at[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), at[k]); else if (k === 'html') e.innerHTML = at[k]; else if (at[k] !== undefined && at[k] !== null && at[k] !== false) e.setAttribute(k, at[k]); } for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const opts = o => Array.isArray(o) ? o : Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v : v.label]);
const fmt = (v, st) => st < .1 ? (+v).toFixed(2) : st < 1 ? (+v).toFixed(1) : Math.round(v);
const ACCORDION_STATE = Object.create(null);
/* ---------- schema-driven rows ---------- */
const R = (k, l, min, max, step, t = 'look') => ({ t: 'r', k, l, min, max, step, tag: t });
const C = (k, l, t = 'look') => ({ t: 'c', k, l, tag: t }), Sel = (k, l, o, t = 'look') => ({ t: 's', k, l, o, tag: t }), B = (k, l, t = 'look') => ({ t: 'b', k, l, tag: t });
const grp = Object.entries(A.ENVS).reduce((m, [k, v]) => { (m[v.g] = m[v.g] || []).push([k, v.label]); return m; }, {});
const SCHEMA = {
  Tank: [['Shape & size', [Sel('shape', 'Tank shape', Object.fromEntries(Object.entries(A.SHAPES).map(([k, v]) => [k, v.label])), 'tank'), R('w', 'Width / diameter cm', 15, 12000, 1, 'tank'), R('h', 'Height cm', 15, 3000, 1, 'tank'), R('d', 'Depth cm', 15, 8000, 1, 'tank'), R('waterLevel', 'Water level', .6, 1, .01, 'tank'), B('adaptDecor', 'Scale decor with tank size', 'look'), { t: 'n', l: 'Untick to keep plants, rocks & corals at their current size when you resize — handy for huge tanks with small decor.' }]],
    ['Glass, frame & lid', [R('glassOpacity', 'Glass strength', 0, .4, .005), C('glassTint', 'Glass tint'), Sel('frame', 'Frame style', A.FRAMES, 'tank'), C('frameColor', 'Frame colour', 'tank'), B('lid', 'Hood / lid with light', 'tank'), C('lidLight', 'Hood light colour')]],
    ['Stand', [Sel('stand', 'Stand style', A.STANDS, 'tank'), C('standColor', 'Stand colour', 'tank'), R('standH', 'Stand height cm', 20, 140, 1, 'tank')]],
    ['Substrate & backdrop', [Sel('substrate', 'Substrate', Object.fromEntries(Object.entries(A.SUBS).map(([k, v]) => [k, v.label])), 'tank'), C('subColor', 'Substrate tint', 'tank'), R('relief', 'Terrain relief', 0, 2.5, .05, 'tank'), Sel('back', 'Backdrop', A.BACKS, 'tank'), C('backA', 'Custom backdrop top', 'tank'), C('backB', 'Custom backdrop bottom', 'tank')]]],
  Water: [['Water', [Sel('water', 'Water type', Object.fromEntries(Object.entries(A.WATER).map(([k, v]) => [k, v.label])), 'tank'), C('waterColor', 'Water colour'), R('murk', 'Murkiness', .2, 3.5, .05), R('tint', 'Wall tint', 0, .8, .01), R('waves', 'Surface waves', 0, 3, .05), R('current', 'Current / plant sway', 0, 3, .05)]],
    ['Light', [R('exposure', 'Exposure', .4, 2.2, .02), R('keyI', 'Key light', 0, 2.5, .05), R('sat', 'Vibrance (punchy colour)', .6, 2.2, .02), C('keyColor', 'Light colour'), R('tod', 'Time of day', 0, 24, .1), B('todAuto', 'Cycle day & night'), R('todSpeed', 'Cycle speed', .1, 10, .1), B('shadows', 'Shadows')]],
    ['Light rays', [R('rayI', 'Intensity', 0, 3, .05), R('raySpread', 'Spread (ray width)', .2, 3, .05), R('raySharp', 'Sharpness', .8, 6, .1), R('rayGlow', 'Forward glow', 0, .9, .02), R('rayHaze', 'Haze', 0, 3, .05), R('rayFade', 'Fade with depth', 0, 3, .05), R('rayAngle', 'Angle (tilt)', 0, 50, 1), R('rayDir', 'Direction', 0, 360, 1), C('rayColor', 'Ray colour')]],
    ['Particles', [R('caustics', 'Caustics', 0, 2.5, .05), R('bubbles', 'Bubble rate', 0, 100, 1), R('bubbleSize', 'Bubble size', .8, 8, .1), R('specks', 'Floating specks', 0, 900, 10)]]],
  Scene: [['Environment', [Sel('env', 'Backdrop scene', grp, 'env'), C('envTop', 'Custom sky top', 'env'), C('envMid', 'Custom sky mid', 'env'), C('envBot', 'Custom sky bottom', 'env'), C('envFloor', 'Custom floor', 'env'), Sel('room', 'Room', A.ROOMS, 'env')]],
    ['Room & lights', [Sel('noneMode', 'No-scene style', { open: 'Open expanse', closed: 'Closed room' }, 'env'), B('roomWallOn', 'Custom wall colour', 'env'), C('roomWall', 'Wall colour', 'env'), B('roomFloorOn', 'Custom floor colour', 'env'), C('roomFloor', 'Floor colour', 'env'), B('roomSkirtOn', 'Custom trim / seam colour', 'env'), C('roomSkirt', 'Trim / seam colour', 'env'), B('roomCeilOn', 'Custom ceiling colour', 'env'), C('roomCeil', 'Ceiling colour', 'env'), R('roomLamp', 'Extra room light', 0, 3, .05, 'env'), C('roomLampColor', 'Room light colour', 'env'), Sel('roomLampPos', 'Room light position', { ceiling: 'Ceiling centre', left: 'Left of tank', right: 'Right of tank', behind: 'Behind the tank', front: 'In front' }, 'env')]],
    ['Quality', [Sel('perfMode', 'Performance mode', Object.assign({ auto: 'Auto (adapts to your FPS)' }, Object.fromEntries(A.PERF.map(p => [p.id, p.label]))), 'perf'), R('quality', 'Resolution scale', .4, 1.5, .05)]]],
  Terrain: [['Walled world', [B('boundary', 'Walled world (terrain walls instead of glass; camera stays inside)', 'tank'), Sel('terrain', 'Terrain type', { natural: 'Natural banks', ridged: 'Ridged mountains', round: 'Circular basin', crater: 'Crater (raised lip)', bowl: 'Smooth bowl', cliffs: 'Steep cliffs' }, 'tank'), R('bankW', 'Bank width', .3, 2.5, .05, 'tank'), R('bankH', 'Bank height above water', .4, 5, .05, 'tank'), R('wallRough', 'Irregularity (coves, ledges, slumps)', 0, 2.5, .05, 'tank'), Sel('wallSub', 'Wall soil', Object.assign({ same: 'Same as floor' }, Object.fromEntries(Object.entries(A.SUBS).map(([k, v]) => [k, v.label]))), 'tank')]],
    ['Borders (which sides get terrain)', [B('sideN', 'Back side', 'tank'), B('sideS', 'Front side', 'tank'), B('sideW', 'Left side', 'tank'), B('sideE', 'Right side', 'tank'), { t: 'n', l: 'Sides left off keep plain glass. Turn all four off for an open glass tank.' }]],
    ['Interior features', [Sel('feat', 'Terrain feature', { none: 'None', gorge: 'Winding gorge (cliff walls)', canyon: 'Canyon spine (ridge with gaps)', mesas: 'Mesas & pillars' }, 'tank'), B('trunks', 'Giant tree trunks with roots (applies on rebuild)', 'look'), R('trunkDen', 'Trunk density', 0, 3, .1, 'look')]]],
  Fish: [['Movement & size', [R('fishScale', 'Fish size', .2, 8, .05, 'fish'), R('fishSpeed', 'Swim speed', .02, 3, .01), R('school', 'Schooling tightness', 0, 2.5, .05), R('activity', 'Activity', .2, 2, .05)]], ['Behaviour & feeding', [B('nightRest', 'Fish rest at night'), R('feed', 'Pellets per feed', 2, 40, 1), B('predation', 'Big fish eat small fish (bubble pop)'), B('respawnEaten', 'Respawn eaten fish')]], ['Advanced animation', [Sel('fishKitMotion', 'Fish Kit animation', { auto: 'Automatic', swim: 'Cruise', power: 'Full speed', turn: 'Turning', hover: 'Hover', range: 'Fin / gill demonstration' }), B('fishKitPectAuto', 'Fish Kit automatic pectoral fins')]], ['Simulation clock', [R('timeScale', 'Simulation speed (everything)', 0, 5, .05, 'look')]]],
  Camera: [['Camera', [R('spinSpeed', 'Auto-orbit speed', .1, 3, .05), B('spin', 'Auto-orbit'), R('fov', 'Lens (field of view)', 20, 80, 1, 'cam'), Sel('camLimit', 'Camera limits', { free: 'Free (anywhere)', stage: 'Stay inside stage', inside: 'Stay underwater, inside tank', insideAbove: 'Inside tank, may rise above water' }, 'look')]]],
};
SCHEMA.Water[0][1].find(r => r.k === 'waterColor').tag = 'tank';
if (A.HD_BACKDROPS) SCHEMA.Visuals = [
  ['HD graphics', [B('hd', 'HD visuals (untick for the classic look)'), Sel('hdBackdrop', 'Backdrop & reflections', A.HD_BACKDROPS), R('hdBlur', 'Backdrop soft focus', 0, .3, .005), R('hdBackBright', 'Backdrop brightness', 0, 2, .05), R('hdReflect', 'Reflections / ambient light', 0, 1.6, .05), R('hdBright', 'HD brightness', .6, 1.8, .05)]],
  ['Water, glass & glow', [R('hdCaustics', 'Caustic light ripples', 0, 2, .05), R('hdDepth', 'Water depth haze', 0, 2.5, .05), R('hdGlass', 'Glass shine & edges', 0, 2, .05), R('hdGlow', 'Soft glow', 0, 1.5, .05), R('hdVignette', 'Darkened corners', 0, 1, .05)]],
  ['HD plants & rocks', [B('hdPlants', 'New habitats use HD plants & rocks', 'look'), { t: 'x', l: 'Swap placed plants & rocks to HD', fn: () => A.hdSwap(true) }, { t: 'x', l: 'Swap back to classic', fn: () => A.hdSwap(false) }, { t: 'n', l: 'HD items are also in the Store (names start with HD).' }]]];
function section(title, rows, ui) {
  const key = ui.tab + ':' + title;
  const box = h('details', { class: 'settings-section' });
  if (ACCORDION_STATE[key] === undefined ? title === (SCHEMA[ui.tab] || [])[0]?.[0] : ACCORDION_STATE[key]) box.open = true;
  const summary = h('summary', {}, title); summary.addEventListener('click', () => { queueMicrotask(() => ACCORDION_STATE[key] = box.open); });
  box.append(summary); const S = App.S;
  for (const r of rows) {
    const id = 'f_' + r.k;
    if (r.t === 'r') { const out = h('output', {}, fmt(S[r.k], r.step)), inp = h('input', { type: 'range', min: r.min, max: r.max, step: r.step, value: S[r.k], id, oninput: () => { out.textContent = fmt(inp.value, r.step); App.set(r.k, +inp.value, r.tag); } }); box.append(h('div', { class: 'row' }, h('label', { for: id }, r.l), inp, out)); }
    if (r.t === 'c') { const inp = h('input', { type: 'color', id, value: S[r.k], oninput: () => App.set(r.k, inp.value, r.tag) }); box.append(h('div', { class: 'row c' }, h('label', { for: id }, r.l), inp)); }
    if (r.t === 'x') { box.append(h('button', { onclick: r.fn }, r.l)); continue; }
    if (r.t === 'n') { box.append(h('div', { class: 'note' }, r.l)); continue; }
    if (r.t === 'b') { const inp = h('input', { type: 'checkbox', id, onchange: () => App.set(r.k, inp.checked, r.tag) }); inp.checked = !!S[r.k]; box.append(h('div', { class: 'row b' }, h('label', { for: id }, r.l), inp)); }
    if (r.t === 's') { const inp = h('select', { id, onchange: () => App.set(r.k, inp.value, r.tag) }); if (Array.isArray(r.o) || !Object.values(r.o).some(Array.isArray)) for (const [v, l] of opts(r.o)) inp.append(h('option', { value: v }, l)); else for (const g in r.o) { const og = h('optgroup', { label: g }); for (const [v, l] of r.o[g]) og.append(h('option', { value: v }, l)); inp.append(og); } inp.value = S[r.k]; box.append(h('div', { class: 'row s' }, h('label', { for: id }, r.l), inp)); }
  }
  return box;
}
const TABS = ['Tank', 'Visuals', 'Water', 'Scene', 'Terrain', 'Decor', 'Fish', 'Habitats', 'Camera', 'Files'];
const UI = A.UI = {
  tab: 'Tank',
  init() {
    const top = h('div', { id: 'top', class: 'p' }, h('b', {}, 'Aquarium Studio'), h('button', { class: 'pri', onclick: () => Store.open() }, '＋ Store'), h('button', { onclick: () => App.feed() }, 'Feed (F)'), h('button', { onclick: () => App.photo() }, 'Photo (P)'), h('button', { onclick: () => App.camPreset('front') }, 'Fit view'),
      h('button', { id: 'bfol', onclick: () => App.setCam(App.S.cam === 'follow' ? 'free' : 'follow') }, 'Follow fish'), h('button', { id: 'bfpv', onclick: () => App.setCam(App.S.cam === 'fpv' ? 'free' : 'fpv') }, 'Fish-eye'), h('span', { class: 'sp' }), h('span', { id: 'thumbp', class: 'note' }), h('button', { onclick: () => document.body.classList.toggle('hide-ui') }, 'Hide UI (H)'), h('button', { onclick: () => document.body.classList.add('zen') }, 'Hide all (X)'));
    const L = h('div', { id: 'L', class: 'p' }, h('div', { id: 'tabs' }), h('div', { id: 'pane' })), Rr = h('div', { id: 'R', class: 'p', style: 'display:none' });
    const bar = h('div', { id: 'bar', class: 'p' }, h('span', { id: 'st1' }), h('span', { id: 'st2' }), h('span', { id: 'st3' }));
    document.body.append(h('button', { id: 'unfollow', onclick: () => { App.setCam('free'); } }, 'Stop following (Esc)'), h('button', { id: 'unzen', onclick: () => document.body.classList.remove('zen') }, 'Show UI (X)'), top, L, Rr, bar, h('div', { id: 'hint' }, 'Drag to orbit · scroll to zoom · click a fish or decor to edit · double-click the water to feed there'), Store.build());
    for (const t of TABS) $('#tabs').append(h('button', { 'data-t': t, onclick: () => { this.tab = t; this.render(); } }, t));
    App.on('settings', () => this.render()); App.on('decor', () => { if (this.tab === 'Decor') this.render(); }); App.on('stock', () => { if (this.tab === 'Fish') this.render(); Store.refresh(); }); App.on('selection', s => this.inspect(s)); App.on('selmove', () => this.inspectValues());
    App.on('stats', () => this.stats()); App.on('cam', () => { $('#bfol').classList.toggle('on', App.S.cam === 'follow'); $('#bfpv').classList.toggle('on', App.S.cam === 'fpv'); });
    App.on('placing', () => { $('#hint').textContent = App.placing ? 'Click the sand to place “' + App.placing.label + '” · right-click or Esc to stop' : 'Drag to orbit · scroll to zoom · click a fish or decor to edit · double-click the water to feed there'; });
    App.on('lib', it => { Store.refreshThumb(it); const q = App.lib.thumbQueue.length; $('#thumbp').textContent = q ? 'Rendering thumbnails… ' + q + ' left' : ''; });
    this.render(); this.layout(); addEventListener('resize', () => this.layout());
  },
  layout() { const l = document.body.classList.contains('hide-ui') || document.body.classList.contains('zen') ? 0 : $('#L').offsetWidth + 20, r = document.body.classList.contains('hide-ui') || document.body.classList.contains('zen') || $('#R').style.display === 'none' ? 0 : 310; App.scene.setViewport(innerWidth < 900 ? 0 : l, innerWidth < 900 ? 0 : r); },
  render() {
    for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.t === this.tab); const P = $('#pane'), top = P.scrollTop; P.innerHTML = '';
    if (SCHEMA[this.tab]) { for (const [t, rows] of SCHEMA[this.tab]) P.append(section(t, rows, this)); if (this.tab === 'Terrain') { P.append(h('h3', {}, 'World size'), h('div', { class: 'note' }, 'Regenerates the current walled habitat at a new size (scenery and schools are re-laid for it).'), h('div', { class: 'g2' }, ...[['Tiny pond ×0.4', .4], ['Small ×0.65', .65], ['Normal ×1', 1], ['Big ×1.6', 1.6], ['Huge ×2.4', 2.4], ['Colossal ×3.5', 3.5], ['Vast ×6', 6]].map(([l, k]) => h('button', { onclick: () => App.resizeWorld(k) }, l)))); P.append(h('h3', {}, 'Water features'), h('div', { class: 'note' }, 'Waterfalls, underwater (brine) falls and whirlpools. Falls need a walled world; set Camera limits to Free to fly outside.'), h('div', { class: 'g2' }, h('button', { onclick: () => App.addFx('fall') }, '+ Waterfall'), h('button', { onclick: () => App.addFx('under') }, '+ Underwater fall'), h('button', { onclick: () => App.addFx('whirl') }, '+ Whirlpool'), h('button', { onclick: () => App.clearFx() }, 'Remove all'))); P.append(h('div', { class: 'note', id: 'tinfo' })); } if (this.tab === 'Water') this.bubbleTab(P); if (this.tab === 'Camera') this.cameraTab(P); if (this.tab === 'Fish') this.fishTab(P); }
    else this[{ Decor: 'decorTab', Habitats: 'habTab', Files: 'filesTab' }[this.tab]](P);
    // Existing features stay intact; long panels become compact, remembered sections.
    {
      const nodes = Array.from(P.childNodes); let current = null, sectionIndex = 0;
      for (const node of nodes) {
        if (node.nodeType === 1 && node.tagName === 'H3') {
          const key = this.tab + ':' + node.textContent.trim(); current = h('details', { class: 'settings-section' });
          current.open = ACCORDION_STATE[key] === undefined ? sectionIndex++ === 0 : ACCORDION_STATE[key];
          const detail = current; const summary = h('summary', {}, node.textContent); summary.addEventListener('click', () => { queueMicrotask(() => ACCORDION_STATE[key] = detail.open); });
          current.append(summary); P.insertBefore(current, node); P.removeChild(node); continue;
        }
        if (current && node.parentNode === P) { P.removeChild(node); current.append(node); }
      }
    }
    P.scrollTop = top; this.stats();
  },
  bubbleTab(P) {
    const pt = App.paint, S = App.S; const sl = (l, min, max, st, k) => { const out = h('output', {}, fmt(pt[k], st)), i = h('input', { type: 'range', min, max, step: st, value: pt[k], oninput: () => { pt[k] = +i.value; out.textContent = fmt(i.value, st); } }); return h('div', { class: 'row' }, h('label', {}, l), i, out); };
    const b = h('button', { class: pt.on ? 'on' : '', onclick: () => { pt.on = !pt.on; this.render(); } }, pt.on ? '🖌 Painting… (click tank floor, Esc to stop)' : '🖌 Paint bubble streams');
    P.append(h('h3', {}, 'Bubble streams'), h('div', { class: 'note' }, 'Turn painting on, then click or drag across the tank floor. Each dot is a bubble column.'), b, sl('Stream bubble size', .5, 8, .1, 'size'), sl('Stream density', .2, 4, .1, 'rate'), sl('Stream spread', 0, 3, .1, 'spread'),
      h('div', { class: 'g2' }, h('button', { onclick: () => { S.streams.splice(-10); App.refreshEmitters(); App.dirty(); this.render(); } }, 'Undo last 10'), h('button', { class: 'dng', onclick: () => { S.streams.length = 0; App.refreshEmitters(); App.dirty(); this.render(); } }, 'Clear all')), h('div', { class: 'note' }, S.streams.length + ' stream dots'));
  },
  cameraTab(P) {
    P.append(h('h3', {}, 'View'), h('div', { class: 'g2' }, ...[['Front', 'front'], ['3/4 view', 'q'], ['Top', 'top'], ['Low angle', 'low'], ['Side', 'side']].map(([l, k]) => h('button', { onclick: () => App.camPreset(k) }, l)), h('button', { onclick: () => App.setCam('follow') }, 'Follow selected fish'), h('button', { onclick: () => App.setCam('fpv') }, 'Fish-eye view'), h('button', { onclick: () => App.setCam('free') }, 'Free camera')),
      h('div', { class: 'note' }, 'Tip: select a fish first, then use Follow or Fish-eye. Mouse wheel zooms, right-drag pans.'));
  },
  fishTab(P) {
    P.append(h('h3', {}, 'Stocking'), h('div', { class: 'g2' }, h('button', { class: 'pri', onclick: () => Store.open('fish') }, '＋ Add fish'), h('button', { class: 'dng', onclick: () => App.clearFish() }, 'Remove all')));
    const l = h('div', { class: 'lst' }); for (const e of App.stock) { const it = App.lib.fishItem(e.id), sel = App.sel && App.sel.entry === e;
      l.append(h('div', { class: 'li' + (sel ? ' on' : '') }, h('span', { class: 'n', onclick: () => { const a = App.sim.agents.find(x => x.entry === e); if (a) App.select({ type: 'fish', agent: a, entry: e, tap: true }); } }, it ? it.label : e.id), h('button', { onclick: () => App.setStockN(e, e.n - 1) }, '−'), h('span', {}, e.n), h('button', { onclick: () => App.setStockN(e, e.n + 1) }, '+'))); }
    P.append(l); if (!App.stock.length) P.append(h('div', { class: 'note' }, 'No fish yet. Open the Store or load a habitat.'));
    const sch = App.schools, opts = Object.assign({}, ...Object.entries(A.LOWFISH).map(([k, v]) => ({ ['lf:' + k]: v.label + ' (low-poly)' })), ...Object.entries(A.LOWFISH).map(([k, v]) => ({ ['hf:' + k]: v.label + ' (HIGH-poly)' })), ...App.lib.items.filter(i => i.cat === 'fish' && i.prof.kind === 'swimmer' && !i.fishKit).map(i => ({ [i.id]: i.label + ' (model)' })));
    let sp = 'lf:minnow'; const sel = h('select', { onchange: e => sp = e.target.value }); for (const [k, v] of Object.entries(opts)) sel.append(h('option', { value: k }, v));
    const num = h('input', { type: 'number', min: 1, max: 5000, value: 200, style: 'width:80px' }), schoolSize = h('input', { type: 'range', min: .025, max: 1.5, step: .005, value: .08 }), schoolSizeOut = h('output', {}, '8%'), val = () => Math.max(1, Math.min(5000, +num.value || 1));
    schoolSize.oninput = () => schoolSizeOut.textContent = Math.round(+schoolSize.value * 100) + '%';
    const bump = (d) => h('button', { onclick: () => { num.value = Math.max(1, Math.min(5000, val() + d)); } }, (d > 0 ? '+' : '−') + Math.abs(d));
    P.append(h('h3', {}, 'Mass schools · ' + sch.count() + ' fish'), h('div', { class: 'note' }, 'Instanced fish: pick a species, type how many, add or remove. Works in every tank size.'), sel,
      h('div', { class: 'row', style: 'display:flex;gap:4px;align-items:center;flex-wrap:wrap' }, num, bump(-100), bump(-10), bump(10), bump(100)),
      h('div', { class: 'row s' }, h('label', {}, 'Default school fish size'), schoolSize, schoolSizeOut),
      h('div', { class: 'g2' }, h('button', { class: 'pri', onclick: async () => { await sch.adjust(sp, val(), { sizeScale: +schoolSize.value }); this.render(); } }, 'Add this many'), h('button', { class: 'dng', onclick: async () => { await sch.adjust(sp, -val(), {}); this.render(); } }, 'Remove this many')));
    const sl = h('div', { class: 'lst' }); for (const g of sch.groups) { const ni = h('input', { type: 'number', min: 0, max: 5000, value: g.n, style: 'width:70px', onchange: async () => { await sch.setCount(g, Math.max(0, Math.min(5000, +ni.value || 0))); this.render(); } });
      const si = h('input', { type: 'range', min: .025, max: 2.5, step: .005, value: g.sizeScale || .08, title: 'School fish size', oninput: () => { sch.setSize(g, +si.value); so.textContent = Math.round(+si.value * 100) + '%'; } }), so = h('output', {}, Math.round((g.sizeScale || .08) * 100) + '%');
      sl.append(h('div', { class: 'li' }, h('span', { class: 'n' }, g.label), ni, h('button', { onclick: async () => { await sch.setCount(g, Math.round(g.n * .5)); this.render(); } }, '½'), h('button', { onclick: async () => { await sch.setCount(g, Math.round(g.n * 2)); this.render(); } }, '×2'), h('button', { class: 'dng', onclick: () => { sch.remove(g); this.render(); } }, '✕')), h('div', { class: 'row s' }, h('label', {}, 'Fish size'), si, so)); } P.append(sl,
      h('div', { class: 'g2' }, h('button', { class: 'dng', onclick: () => { sch.clear(); this.render(); } }, 'Remove all schools'), h('button', { class: 'dng', onclick: () => { sch.clear(); App.clearFish(); this.render(); } }, 'Remove EVERY fish')));
  },
  decorTab(P) {
    P.append(h('h3', {}, 'Placed decor (' + App.scene.decor.length + ')'), h('div', { class: 'g2' }, h('button', { class: 'pri', onclick: () => Store.open('plants') }, '＋ Add decor'), h('button', { class: 'dng', onclick: () => App.clearDecor() }, 'Clear all')));
    const l = h('div', { class: 'lst' }); App.scene.decor.forEach(d => l.append(h('div', { class: 'li' + (App.sel && App.sel.rec === d ? ' on' : '') }, h('span', { class: 'n', onclick: () => App.select({ type: 'decor', rec: d }) }, d.item.label), h('button', { class: 'dng', onclick: () => App.removeDecor(d) }, '✕')))); P.append(l);
  },
  habTab(P) {
    P.append(h('h3', {}, 'One-click habitats'), h('div', { class: 'note' }, 'Replaces the current tank contents with a ready-made scene (plants, rocks, wood, fish). Tweak everything afterwards.'));
    const row = ([k, v]) => P.append(h('div', { class: 'li' }, h('span', { class: 'n' }, v.label), h('button', { class: 'pri', onclick: async () => { await App.applyHabitat(k); } }, 'Build')));
    Object.entries(A.HABITATS).filter(([k, v]) => !v.huge).forEach(row);
    P.append(h('h3', {}, 'Walled worlds (huge, natural banks, fly with WASD/QE)')); Object.entries(A.HABITATS).filter(([k, v]) => v.world).forEach(row);
    P.append(h('h3', {}, 'Huge biomes'), h('div', { class: 'note' }, 'Tanks 10–25 m wide with thousands of fish. Schools are drawn as instanced meshes with GPU tail animation and a spatial-grid flocking sim, so they stay smooth. Rooms are replaced by a public-aquarium hall for tanks this big.'));
  },
  async filesTab(P) {
    const nm = h('input', { type: 'text', value: 'my tank', id: 'svn' }); P.append(h('h3', {}, 'Save & load'), nm, h('div', { class: 'g2' }, h('button', { class: 'pri', onclick: () => App.saveServer(nm.value || 'tank').then(() => this.render()).catch(() => App.toast('Save needs the local server')) }, 'Save'), h('button', { onclick: () => App.exportFile() }, 'Export file')),
      h('input', { type: 'file', accept: '.json', id: 'imp', style: 'display:none', onchange: e => e.target.files[0] && App.importFile(e.target.files[0]) }), h('button', { onclick: () => $('#imp').click() }, 'Import file…'), h('h3', {}, 'Saved tanks'));
    const l = h('div', { class: 'lst' }); P.append(l);
    try { const names = await (await fetch('/api/saves')).json(); for (const n of names) l.append(h('div', { class: 'li' }, h('span', { class: 'n', onclick: () => App.loadServer(n) }, n), h('button', { onclick: () => App.loadServer(n) }, 'Load'), h('button', { class: 'dng', onclick: async () => { await fetch('/api/delete-save?name=' + encodeURIComponent(n), { method: 'POST', body: '{}' }); this.render(); } }, '✕'))); if (!names.length) l.append(h('div', { class: 'note' }, 'Nothing saved yet.')); } catch (e) { l.append(h('div', { class: 'note' }, 'Saving to the saves/ folder needs the local server (Start Aquarium.bat). Export/Import works anywhere.')); }
    P.append(h('h3', {}, 'Asset locations'), h('div', { class: 'note' }, 'Use the project folders for assets stored inside this Aquarium Studio copy, or register a permanent external folder anywhere on your PC. Existing root /fish and /kit-objects folders continue to work.'),
      h('div', { class: 'li' }, h('span', { class: 'n' }, 'Project assets: assets/fish · assets/objects · assets/props'), h('button', { onclick: async () => { try { const r = await A.AssetManager.scanProject(true); this.render(); } catch (x) { App.toast('Project scan failed: ' + x.message); } } }, 'Rescan project')),
      h('div', { class: 'li' }, h('span', { class: 'n' }, 'External folder: ' + (A.AssetManager.handle ? A.AssetManager.handle.name : 'Not set')), h('button', { class: 'pri', onclick: async () => { try { const n = await A.AssetManager.chooseExternal(); App.toast('Permanent asset folder set: ' + n); this.render(); } catch (x) { App.toast('Folder selection: ' + x.message); } } }, 'Choose folder')),
      h('button', { onclick: async () => { try { const r = await A.AssetManager.scanExternal(true); this.render(); } catch (x) { App.toast('External scan failed: ' + x.message); } } }, 'Rescan external folder'),
      h('label', {}, 'Session-only import (Fish Kit folder)'),
      h('input', { type: 'file', webkitdirectory: '', multiple: '', onchange: async e => { const files = Array.from(e.target.files || []); if (!files.length) return; try { const r = await A.FishKit.importFishKitFolder(files, App.lib); App.toast('Fish Kit: ' + r.added + ' new species added (' + r.found + ' models found).'); this.render(); } catch (x) { App.toast('Fish Kit import failed: ' + x.message); } e.target.value = ''; } }),
      h('label', {}, 'Session-only import (ordinary GLB models)'),
      h('select', { id:'assetCategory' }, h('option', { value:'fish' }, 'Fish & creatures'), h('option', { value:'plants' }, 'Plants / corals'), h('option', { value:'props' }, 'Rocks / wood / props')),
      h('input', { type: 'file', accept: '.glb,model/gltf-binary', multiple: '', onchange: e => { const n = App.lib.addFiles(e.target.files, $('#assetCategory').value); App.toast('Imported ' + n + ' GLB models for this session.'); this.render(); e.target.value = ''; } }),
      h('div', { class: 'note' }, 'Permanent external folder access is remembered by this browser on this PC. If Chrome asks again after restart, grant read access.'));

  },
  stats() {
    const t = App.tank; if (!t || !$('#st1')) return; const fish = App.sim.agents.length, L = t.litres(), cm = App.sim.agents.reduce((s, a) => s + a.len, 0);
    $('#st1').textContent = Math.round(L) + ' L (' + Math.round(L * .264) + ' gal)'; $('#st2').textContent = fish + ' fish · ' + App.scene.decor.length + ' decor'; $('#st3').textContent = Math.round(App.fps) + ' fps · stocking ' + (cm / L).toFixed(2) + ' cm/L'; const ti = $('#tinfo'); if (ti) ti.textContent = 'Water: ' + Math.round(L) + ' litres · ' + t.w.toFixed(0) + ' × ' + t.d.toFixed(0) + ' × ' + t.h.toFixed(0) + ' cm';
  },
  /* ---------- inspector ---------- */
  inspect(s) {
    const P = $('#R'); P.innerHTML = ''; if (!s) { P.style.display = 'none'; this.layout(); if (this.tab === 'Decor' || this.tab === 'Fish') this.render(); return; } P.style.display = 'block'; this.layout();
    const slider = (l, min, max, step, get, set) => { const out = h('output', {}, fmt(get(), step)), i = h('input', { type: 'range', min, max, step, value: get(), oninput: () => { set(+i.value); out.textContent = fmt(i.value, step); } }); i.dataset.get = '1'; i._get = get; i._out = out; P.append(h('div', { class: 'row' }, h('label', {}, l), i, out)); };
    if (s.type === 'decor') { const d = s.rec, it = d.it; P.append(h('h3', {}, d.item.label), h('div', { class: 'note' }, 'Drag the selected object on the sand to move it.'));
      const mv = () => App.moveDecor(d); slider('Size', .1, 6, .02, () => it.s, v => { it.s = v; mv(); }); slider('Rotate °', 0, 360, 1, () => (((it.ry * 180 / Math.PI) % 360) + 360) % 360, v => { it.ry = v * Math.PI / 180; mv(); }); slider('Tilt °', -60, 60, 1, () => it.tilt, v => { it.tilt = v; mv(); }); slider('Lean °', -60, 60, 1, () => it.roll, v => { it.roll = v; mv(); }); slider('Height cm', -15, 140, .5, () => it.lift, v => { it.lift = v; mv(); });
      if (d.sway !== undefined && d.mats.some(m => m.userData.u && m.userData.u.uA)) slider('Sway', 0, 4, .05, () => it.sway, v => { it.sway = v; mv(); });
      const file = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: ev => { const f = ev.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 512 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); App.scene.setDecorTex(d, cv.toDataURL('image/jpeg', .85)); App.dirty(); this.inspect(s); }; im.src = rd.result; }; rd.readAsDataURL(f); } });
      P.append(h('h3', {}, 'Custom texture'), h('div', { class: 'note' }, 'Wrap your own image (leaf, scale, coral photo…) over this object.'), file, h('div', { class: 'g2' }, h('button', { onclick: () => file.click() }, it.tex ? 'Change image…' : 'Upload image…'), h('button', { onclick: () => { App.scene.setDecorTex(d, ''); App.dirty(); this.inspect(s); } }, 'Remove image')));
      const tint = h('input', { type: 'color', value: it.tint || '#ffffff', oninput: () => { it.tint = tint.value; mv(); } }); P.append(h('div', { class: 'row c' }, h('label', {}, 'Tint'), tint), h('div', { class: 'g2' }, h('button', { onclick: () => { it.tint = ''; d.mats.forEach(m => m.userData.tint0 && m.color.copy(m.userData.tint0)); if (d.item.src === 'p') d.mats.forEach(m => m.color.set(0xffffff)); this.inspect(s); } }, 'Reset tint'), h('button', { onclick: () => { it.flip = !it.flip; mv(); } }, 'Mirror')),
        h('div', { class: 'g2' }, h('button', { onclick: () => App.dupDecor(d) }, 'Duplicate (D)'), h('button', { class: 'dng', onclick: () => App.removeDecor(d) }, 'Delete')), d.item.src === 'p' ? h('button', { onclick: () => App.reroll(d) }, '🎲 Re-roll shape') : null, h('div', { class: 'note' }, 'Keys: R rotate · D duplicate · Del delete')); }
    else { const e = s.entry, it = App.lib.fishItem(e.id), a = s.agent, v = App.views.get(a.id); P.append(h('h3', {}, it.label), h('div', { class: 'note' }, it.prof.note + ' · ' + a.len.toFixed(1) + ' cm · ' + e.n + ' in tank'));
      slider('Size (species)', .3, 3, .02, () => e.scale, v => { e.scale = v; App.refreshStock(e); }); slider('Speed', .2, 3, .05, () => e.speed, v => { e.speed = v; App.refreshStock(e); });
      const tint = h('input', { type: 'color', value: e.tint, oninput: () => { e.tint = tint.value; App.refreshStock(e); } }); P.append(h('div', { class: 'row c' }, h('label', {}, 'Tint'), tint), h('div', { class: 'row s' }, h('label', {}, 'Behaviour'), h('select', { onchange: ev => { e.social = ev.target.value; App.refreshStock(e); } }, ['school', 'solo'].map(v => h('option', { value: v, selected: e.social === v }, v === 'school' ? 'Schools with its kind' : 'Solo')))),
        h('div', { class: 'g2' }, h('button', { onclick: () => { App.setStockN(e, e.n + 1); } }, 'Add another'), h('button', { class: 'dng', onclick: () => { const ag = a; App.sim.remove(ag); const v = App.views.get(ag.id); if (v) App.scene.fishG.remove(v.root); e.n--; if (!e.n) App.stock.splice(App.stock.indexOf(e), 1); App.emit('stock'); App.select(null); } }, 'Remove this one')),
        h('div', { class: 'g2' }, h('button', { onclick: () => App.setCam('follow') }, 'Follow'), h('button', { onclick: () => App.setCam('fpv') }, 'Fish-eye')),
        h('h3', {}, 'Animation'), (() => { const v = App.views.get(a.id), nm = v && v.fishKit ? (window.AQFishKit.MOTIONS || []).map(m => [m.id, m.en]) : (v && v.names ? v.names.map(n => [n,n]) : []); return h('div', { class: 'row s' }, h('label', {}, 'Play'), h('select', { onchange: ev => { a.anim = ev.target.value || null; } }, h('option', { value: '' }, 'Automatic'), ...nm.map(([id,n]) => h('option', { value: id, selected: a.anim === id }, n)))); })(),
        h('h3', {}, 'Follow camera'), h('div', { class: 'row s' }, h('label', {}, 'Angle'), h('select', { onchange: ev => { App.S.rig.mode = ev.target.value; if (App.S.cam === 'free') App.setCam('follow'); else App.rigFresh = true; } }, ...Object.entries({ chase: '3rd person (behind)', tail: 'Tail cam', second: '2nd person (looking at fish)', front: 'Front / face', side: 'Side', above: 'Above', orbit: 'Orbit around fish' }).map(([k, l]) => h('option', { value: k, selected: App.S.rig.mode === k }, l)))),
        (() => { const R = App.S.rig; const sl2 = (l, mn, mx, st, k) => { const out = h('output', {}, fmt(R[k], st)), i = h('input', { type: 'range', min: mn, max: mx, step: st, value: R[k], oninput: () => { R[k] = +i.value; out.textContent = fmt(i.value, st); App.dirty(); } }); return h('div', { class: 'row' }, h('label', {}, l), i, out); };
          return h('div', {}, sl2('Distance (× body)', 1, 14, .1, 'dist'), sl2('Orbit speed', 0, 8, .1, 'spin'), sl2('Switch every s', 3, 60, 1, 'every'),
            h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: R.auto, onchange: ev => { R.auto = ev.target.checked; if (R.auto && App.S.cam === 'free') App.setCam('follow'); } }), ' Auto-switch to a random fish'),
            h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: R.randAngle, onchange: ev => { R.randAngle = ev.target.checked; } }), ' Random angle on each switch'), h('button', { onclick: () => { if (App.S.cam === 'free') App.setCam('follow'); App.rigPick(); } }, 'Next random fish')); })(),
        h('h3', {}, 'Model orientation'), h('div', { class: 'note' }, 'If this fish swims backwards or sideways, fix it once here — it is remembered.'),
        h('h3', {}, 'Swim correction'), h('div', { class: 'note' }, 'Swimming backwards or sideways? Fix just this fish, or every fish of this type.'),
        h('div', { class: 'g2' }, h('button', { onclick: () => { a.fixYaw = (a.fixYaw || 0) + Math.PI; } }, 'This fish: turn 180°'), h('button', { onclick: () => { a.fixYaw = (a.fixYaw || 0) + Math.PI / 2; } }, 'This fish: rotate 90°')),
        h('div', { class: 'g2' }, h('button', { onclick: () => { for (const q of App.sim.agents) if (q.key === a.key) q.fixYaw = (q.fixYaw || 0) + Math.PI; } }, 'All of this type: 180° now'), h('button', { onclick: () => { a.fixYaw = 0; } }, 'Reset this fish')),
        h('div', { class: 'note' }, 'Make it permanent for the species (also for future fish):'),
        h('div', { class: 'g3' }, h('button', { onclick: () => { if (v && v.fishKit) { const c = A.FishKit.orientations[it.id] || { yaw: 0 }; A.FishKit.setOrientation(it.id, 'yaw', (c.yaw || 0) + Math.PI); } else { App.lib.setFlip(it, !(App.lib.cfg[it.id] || {}).flip); App.reloadSpecies(it.id); } } }, 'Turn around'), h('button', { onclick: () => { if (v && v.fishKit) { const c = A.FishKit.orientations[it.id] || { yaw: 0 }; A.FishKit.setOrientation(it.id, 'yaw', (c.yaw || 0) + Math.PI / 2); } else { App.lib.setCfg(it, 'yaw90', !(App.lib.cfg[it.id] || {}).yaw90); App.reloadSpecies(it.id); } } }, 'Rotate 90°'), h('button', { onclick: () => { if (v && v.fishKit) A.FishKit.toggleUpright(it.id); else { App.lib.setCfg(it, 'up', !(App.lib.cfg[it.id] || {}).up); App.reloadSpecies(it.id); } } }, 'Flip upright'), h('button', { onclick: () => { if (v && v.fishKit) A.FishKit.setOrientation(it.id, 'reset'); else { App.lib.setFlip(it, false); App.lib.setCfg(it, 'yaw90', false); App.lib.setCfg(it, 'up', false); App.reloadSpecies(it.id); } } }, 'Reset species orientation'))); }
  },
  inspectValues() { for (const i of document.querySelectorAll('#R input[data-get]')) { i.value = i._get(); i._out.textContent = fmt(i.value, +i.step); } },
};
/* ---------- store ---------- */
const Store = {
  cat: 'fish', q: '', sel: null, favs: new Set(JSON.parse(localStorage.getItem('aq.favs') || '[]')), sort: 'name', show: 'all',
  build() { return this.el = h('div', { id: 'store', class: 'p' }, h('div', { id: 'sc' }), h('div', { id: 'sm' }, h('div', { class: 'hd' }, h('input', { type: 'search', placeholder: 'Search…', oninput: e => { this.q = e.target.value.toLowerCase(); this.grid(); } }), h('select', { style: 'width:150px', onchange: e => { this.show = e.target.value; this.grid(); } }, [['all', 'All'], ['p', 'Built-in (procedural)'], ['m', 'My models']].map(([v, l]) => h('option', { value: v }, l))), h('button', { onclick: () => this.close() }, '✕ Close')), h('div', { id: 'grid' })), h('div', { id: 'sd' })); },
  keys(e) {
    if (!this.el.classList.contains('open')) return; const g = $('#grid'), inp = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName || ''), k = e.key;
    if (k === 'Escape') { this.close(); e.preventDefault(); return; }
    if (k === '/' && !inp) { e.preventDefault(); const q = this.el.querySelector('input[type=search]'); q && q.focus(); return; }
    if (inp && !['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(k)) return;
    const items = this.items(), i = Math.max(0, items.indexOf(this.sel)); if (!items.length) return;
    const cols = Math.max(1, Math.floor(g.clientWidth / 138)), go = j => { this.sel = items[Math.max(0, Math.min(items.length - 1, j))]; this.grid(); this.detail(); const c = g.querySelector('.card.on'); c && c.scrollIntoView({ block: 'nearest' }); e.preventDefault(); };
    if (k === 'ArrowRight') go(i + 1); else if (k === 'ArrowLeft') go(i - 1); else if (k === 'ArrowDown') go(i + cols); else if (k === 'ArrowUp') go(i - cols);
    else if (k === 'PageDown') { g.scrollBy({ top: g.clientHeight * .85 }); e.preventDefault(); } else if (k === 'PageUp') { g.scrollBy({ top: -g.clientHeight * .85 }); e.preventDefault(); }
    else if (k === 'Home') go(0); else if (k === 'End') go(items.length - 1); else if (k === 'Enter' && !inp) { this.add(this.sel); e.preventDefault(); }
    else if (e.key === 'Tab') { /* default */ }
  },
  open(cat) { if (cat) this.cat = cat; this.el.classList.add('open'); this.render(); },
  close() { this.el.classList.remove('open'); }, refresh() { if (this.el.classList.contains('open')) { this.cats(); this.detail(); } },
  render() { this.cats(); this.grid(); this.detail(); },
  cats() {
    const c = $('#sc'); c.innerHTML = ''; const list = [['fav', '★ Favourites', this.favs.size], ...A.CAT_ORDER.map(k => [k, A.CATS[k], App.lib.items.filter(i => i.cat === k).length])];
    for (const [k, l, n] of list) c.append(h('button', { class: this.cat === k ? 'on' : '', onclick: () => { this.cat = k; this.render(); } }, l, h('span', {}, n)));
    c.append(h('div', { class: 'note', style: 'margin-top:12px' }, 'Thumbnails are rendered once and saved in thumbnails/. Add your own .glb files to models/ and they appear here.'));
  },
  items() { let l = App.lib.items.filter(i => this.cat === 'fav' ? this.favs.has(i.key) : i.cat === this.cat); if (this.show !== 'all') l = l.filter(i => i.src === this.show); if (this.q) l = l.filter(i => (i.label + ' ' + i.id).toLowerCase().includes(this.q)); return l.sort((a, b) => a.label.localeCompare(b.label)); },
  grid() {
    const g = $('#grid'); g.innerHTML = ''; const items = this.items(); this.cards = new Map();
    for (const it of items) { const im = h('div', { class: 'im' }), card = h('div', { class: 'card' + (this.sel === it ? ' on' : ''), onclick: () => { this.sel = it; this.grid(); this.detail(); }, ondblclick: () => this.add(it) }, im, h('span', {}, it.label), h('div', { class: 'st' + (this.favs.has(it.key) ? ' on' : ''), onclick: ev => { ev.stopPropagation(); this.fav(it); } }, '★'));
      this.thumbInto(im, it); g.append(card); this.cards.set(it, im); if (!it.thumb && !it.fishKit) App.lib.queueThumb(it); }
    if (!items.length) g.append(h('div', { class: 'note' }, this.cat === 'fav' ? 'Star items to keep them here.' : 'Nothing here' + (this.q ? ' for “' + this.q + '”' : '') + '.'));
    if (!this.sel || !items.includes(this.sel)) { this.sel = items[0] || null; this.detail(); }
  },
  thumbInto(el, it) { el.innerHTML = ''; if (it.thumb) el.append(h('img', { src: it.thumb, loading: 'lazy', onerror: e => { if (it.thumbAlt && it.thumb !== it.thumbAlt) { it.thumb = it.thumbAlt; e.target.src = it.thumb; } } })); else el.append(it.thumb === '' ? '–' : '…'); },
  refreshThumb(it) { if (!it) return; const el = this.cards && this.cards.get(it); if (el) this.thumbInto(el, it); if (this.sel === it) this.detail(); },
  fav(it) { this.favs.has(it.key) ? this.favs.delete(it.key) : this.favs.add(it.key); localStorage.setItem('aq.favs', JSON.stringify([...this.favs])); this.grid(); this.cats(); },
  async add(it, n = 1) { await App.addItem(it, n); App.toast('Added ' + (n > 1 ? n + '× ' : '') + it.label); },
  detail() {
    const d = $('#sd'); d.innerHTML = ''; const it = this.sel; if (!it) return; const big = h('div', { class: 'big' }); this.thumbInto(big, it); const fish = it.cat === 'fish', inTank = fish ? (App.stock.find(s => s.id === it.id) || { n: 0 }).n : App.scene.decor.filter(x => x.item === it).length;
    d.append(big, h('h2', {}, it.label), h('div', {}, h('span', { class: 'chip' }, A.CATS[it.cat]), h('span', { class: 'chip' }, it.src === 'p' ? 'built-in' : 'your model' + (it.kb ? ' · ' + (it.kb > 1024 ? (it.kb / 1024).toFixed(1) + ' MB' : it.kb + ' KB') : '')), inTank ? h('span', { class: 'chip' }, inTank + ' in tank') : null));
    if (fish) { const p = it.prof, t = App.tank; d.append(h('div', { class: 'note' }, 'Adult size ~' + p.len + ' cm (shown ' + A.capLen(p.len * App.S.fishScale, t).toFixed(0) + ' cm in this tank) · ' + p.note + (p.school[1] > 1 ? ' · best in groups of ' + p.school.join('–') : ''))); }
    else if (it.src === 'p') d.append(h('div', { class: 'note' }, 'Generated in code — every “Re-roll” gives a new variation. No file needed.'));
    const inst = h('input', { type: 'checkbox', id: 'asSchool' }), cnt = h('input', { type: 'range', min: 1, max: fish ? 300 : 30, value: fish && it.prof.school[1] > 1 ? it.prof.school[0] : 1 }), out = h('output', {}, cnt.value); cnt.oninput = () => out.textContent = cnt.value;
    d.append(h('div', { class: 'row', style: 'grid-template-columns:60px 1fr 30px' }, h('label', {}, 'Amount'), cnt, out), h('button', { class: 'pri', style: 'width:100%;margin-top:6px', onclick: async () => { const n = +cnt.value; if (fish && it.prof.kind === 'swimmer' && (inst.checked || n > 60)) { await App.schools.add(it.id, n, {}); App.toast('Added ' + n + '× ' + it.label + ' as an instanced school'); } else this.add(it, n); } }, fish ? 'Add to tank' : 'Add to tank (random spot)'));
    if (fish && it.prof.kind === 'swimmer') d.append(h('div', { class: 'row b' }, h('label', { for: 'asSchool' }, 'Instanced school (fast, up to 300 here · more than 60 switches on automatically)'), inst));
    if (!fish) d.append(h('button', { style: 'width:100%;margin-top:6px', onclick: () => { App.placing = it; App.emit('placing'); this.close(); } }, 'Place by clicking the sand'));
    d.append(h('button', { style: 'width:100%;margin-top:6px', onclick: () => this.fav(it) }, this.favs.has(it.key) ? '★ Remove favourite' : '☆ Favourite'));
    if (it.src === 'm') d.append(h('button', { style: 'width:100%;margin-top:6px', onclick: () => { it.thumb = null; it._tq = false; App.lib.queueThumb(it); } }, '↻ Re-render thumbnail'));
  },
};
A.Store = Store; addEventListener('keydown', e => Store.keys(e), true);
addEventListener('keydown', e => { if (Store.el && Store.el.classList.contains('open')) return; if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName || '')) return; const P = document.getElementById('pane'); if (!P) return; if (e.key === 'PageDown') P.scrollBy({ top: P.clientHeight * .85 }); else if (e.key === 'PageUp') P.scrollBy({ top: -P.clientHeight * .85 }); });
})();
