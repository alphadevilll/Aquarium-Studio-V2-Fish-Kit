/* v16: custom number boxes for every count (stock, schools, decor types, store amount) */
(function () {
const A = window.AQ, V8 = A.V8, $ = q => document.querySelector(q);
const h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e[a] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(a, v === true ? '' : v); } for (const c of k.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const num = (val, w, on) => { const i = h('input', { type: 'number', min: 0, step: 1, inputmode: 'numeric', value: val, class: 'cnum', style: 'width:' + (w || 70) + 'px' }); i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); e.stopPropagation(); }); i.addEventListener('change', () => on(Math.max(0, Math.round(+i.value || 0)))); i.addEventListener('focus', () => i.select()); return i; };
const busy = { v: false }; const guard = async f => { if (busy.v) return; busy.v = true; try { await f(); } catch (e) { A.fail(e); } finally { busy.v = false; } };
const kb = (n, cap) => Math.min(cap, n);

/* ---- decor: count per type ---- */
V8.setDecorCount = async function (it, n) {
  const App = A.App, sc = App.scene, cur = sc.decor.filter(d => d.item === it); n = Math.min(n, 3000);
  if (n > cur.length) await App.addItem(it, n - cur.length); else for (const d of cur.slice(n).reverse()) App.removeDecor(d);
};
V8.countsDecor = function (P) {
  const App = A.App, UI = A.UI, sc = App.scene, by = new Map(); for (const d of sc.decor) if (d.item) { if (!by.has(d.item.key)) by.set(d.item.key, { it: d.item, n: 0 }); by.get(d.item.key).n++; }
  const rows = [...by.values()].sort((a, b) => a.it.label.localeCompare(b.it.label)), L = h('div', { class: 'lst' });
  const setN = (it, n) => guard(async () => { await this.setDecorCount(it, n); UI.render(); });
  for (const r of rows) L.append(h('div', { class: 'li' }, h('span', { class: 'n' }, r.it.label), num(r.n, 64, n => setN(r.it, n)), h('button', { onclick: () => setN(r.it, Math.max(0, r.n - 1)) }, '−'), h('button', { onclick: () => setN(r.it, r.n + 1) }, '+'), h('button', { onclick: () => setN(r.it, Math.round(r.n * .5)) }, '½'), h('button', { onclick: () => setN(r.it, Math.max(r.n + 1, r.n * 2)) }, '×2'), h('button', { class: 'dng', onclick: () => setN(r.it, 0) }, '✕')));
  const all = num(10, 70, () => { }), tot = sc.decor.length;
  return h('div', { id: 'dcounts' }, h('h3', {}, 'Amount of each decor type · ' + tot + ' total'), rows.length ? L : h('div', { class: 'note' }, 'No decor placed yet.'),
    rows.length ? h('div', { class: 'row c', style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap' }, h('label', {}, 'Set every type to'), all, h('button', { onclick: () => guard(async () => { const n = Math.max(0, Math.round(+all.value || 0)); for (const r of rows) await this.setDecorCount(r.it, n); UI.render(); }) }, 'Apply'), h('button', { onclick: () => guard(async () => { for (const r of rows) await this.setDecorCount(r.it, Math.round(r.n * .5)); UI.render(); }) }, 'All ½'), h('button', { onclick: () => guard(async () => { for (const r of rows) await this.setDecorCount(r.it, r.n * 2); UI.render(); }) }, 'All ×2')) : null);
};

/* ---- fish: stock list with number boxes + mass schools +/- ---- */
V8.countsFish = function (P) {
  const App = A.App, UI = A.UI, sch = App.schools;
  const old = [...P.querySelectorAll('.lst')][0]; const stockH = [...P.querySelectorAll('h3')].find(e => e.textContent.trim() === 'Stocking');
  const setN = (e, n) => guard(async () => { await App.setStockN(e, n); UI.render(); });
  const L = h('div', { class: 'lst', id: 'fcounts' });
  for (const e of App.stock) { const it = App.lib.fishItem(e.id), sel = App.sel && App.sel.entry === e;
    L.append(h('div', { class: 'li' + (sel ? ' on' : '') }, h('span', { class: 'n', onclick: () => { const a = App.sim.agents.find(x => x.entry === e); if (a) App.select({ type: 'fish', agent: a, entry: e, tap: true }); } }, it ? it.label : e.id), num(e.n, 64, n => setN(e, n)), h('button', { onclick: () => setN(e, Math.max(0, e.n - 1)) }, '−'), h('button', { onclick: () => setN(e, e.n + 1) }, '+'), h('button', { onclick: () => setN(e, Math.round(e.n * .5)) }, '½'), h('button', { onclick: () => setN(e, Math.max(e.n + 1, e.n * 2)) }, '×2'), h('button', { class: 'dng', onclick: () => setN(e, 0) }, '✕'))); }
  const all = num(10, 70, () => { }), tot = App.stock.reduce((s, e) => s + e.n, 0);
  const bulk = h('div', { class: 'row c', style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap' }, h('label', {}, 'Set every species to'), all, h('button', { onclick: () => guard(async () => { const n = Math.max(0, Math.round(+all.value || 0)); for (const e of App.stock.slice()) await App.setStockN(e, n); UI.render(); }) }, 'Apply'), h('button', { onclick: () => guard(async () => { for (const e of App.stock.slice()) await App.setStockN(e, Math.round(e.n * .5)); UI.render(); }) }, 'All ½'), h('button', { onclick: () => guard(async () => { for (const e of App.stock.slice()) await App.setStockN(e, e.n * 2); UI.render(); }) }, 'All ×2'));
  if (stockH) stockH.textContent = 'Stocking · ' + tot + ' fish · ' + App.stock.length + ' species';
  if (old) { old.replaceWith(L); L.after(bulk); } else if (stockH) { const g = stockH.nextElementSibling; (g || stockH).after(L); L.after(bulk); }
  /* mass schools list: add − / + */
  const sh = [...P.querySelectorAll('h3')].find(e => e.textContent.startsWith('Mass schools')); if (sh) { let n = sh.nextElementSibling, lst = null; while (n && !n.matches('h3')) { if (n.classList && n.classList.contains('lst')) lst = n; n = n.nextElementSibling; }
    if (lst) { [...lst.children].forEach((row, i) => { const g = sch.groups[i]; if (!g || row.querySelector('.pm')) return; const ni = row.querySelector('input[type=number]'); const ap = n2 => guard(async () => { await sch.setCount(g, Math.max(0, n2)); UI.render(); }); ni.after(h('button', { class: 'pm', onclick: () => ap(g.n - 10) }, '−10'), h('button', { class: 'pm', onclick: () => ap(g.n + 10) }, '+10')); });
      const a2 = num(100, 70, () => { }); lst.after(h('div', { class: 'row c', style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap' }, h('label', {}, 'Set every school to'), a2, h('button', { onclick: () => guard(async () => { const n = Math.max(0, Math.round(+a2.value || 0)); for (const g of sch.groups.slice()) await sch.setCount(g, n); UI.render(); }) }, 'Apply'))); } }
};

/* ---- store details "Amount": number box + quick chips, bigger range ---- */
V8.countsStore = function () {
  const d = $('#sd'); if (!d || d.querySelector('.xamt')) return; const row = [...d.querySelectorAll('.row')].find(r => r.querySelector('label') && r.querySelector('label').textContent.trim() === 'Amount'); if (!row) return;
  const rg = row.querySelector('input[type=range]'), out = row.querySelector('output'); if (!rg) return; const fish = +rg.max >= 300; rg.max = fish ? 3000 : 500; const cap = +rg.max;
  const box = num(rg.value, 74, n => { rg.value = Math.min(cap, n); box.value = rg.value; rg.dispatchEvent(new Event('input')); }); box.classList.add('xamt'); box.min = 1;
  rg.addEventListener('input', () => { box.value = rg.value; }); if (out) out.replaceWith(box); else row.append(box);
  row.style.gridTemplateColumns = '60px 1fr 78px'; const chips = h('div', { class: 'g3', style: 'margin-top:4px;display:flex;gap:4px;flex-wrap:wrap' }, ...[1, 5, 10, 25, 50, 100, 250].filter(n => n <= cap).map(n => h('button', { style: 'flex:1;min-width:42px', onclick: () => { rg.value = n; box.value = n; rg.dispatchEvent(new Event('input')); } }, '' + n)));
  row.after(chips);
};

const bi = V8.init.bind(V8); V8.init = function () { bi(); try { this.v16(); } catch (e) { A.fail(e); } };
V8.v16 = function () {
  const UI = A.UI, self = this, ft = this.fishTab.bind(this); this.fishTab = function (P) { ft(P); try { self.countsFish(P); } catch (e) { A.fail(e); } };
  const dt = UI.decorTab.bind(UI); UI.decorTab = function (P) { dt(P); try { const b = self.countsDecor(P), h3 = P.querySelector('h3'), g = h3 && h3.nextElementSibling; (g || h3 || P).after(b); } catch (e) { A.fail(e); } };
  const sd = $('#sd'); if (sd) new MutationObserver(() => { try { self.countsStore(); } catch (e) { } }).observe(sd, { childList: true });
  const st = document.createElement('style'); st.textContent = '.cnum{text-align:center;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);border-radius:8px;color:inherit;padding:4px;font-size:14px;-moz-appearance:textfield}.cnum::-webkit-outer-spin-button,.cnum::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}.lst .li .cnum{flex:none}.mob .cnum{height:38px;font-size:16px}'; document.head.append(st);
};
})();
