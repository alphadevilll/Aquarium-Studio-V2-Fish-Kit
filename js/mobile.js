/* Mobile layer: same app, touch-first chrome. Active on phones/tablets (or ?m=1). Desktop is untouched. */
(function () {
const A = window.AQ, V8 = A.V8, $ = q => document.querySelector(q), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const qs = new URLSearchParams(location.search); let force = qs.get('m'); try { if (force === null) force = localStorage.getItem('aq.m'); else localStorage.setItem('aq.m', force); } catch (e) { }
const isMob = force === '1' || (force !== '0' && (matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 700));
const h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e[a] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(a, v === true ? '' : v); } for (const c of k.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const baseInit = V8.init.bind(V8); V8.init = function () { baseInit(); if (isMob) try { this.mobile(); } catch (e) { A.fail(e); } };
const CSS = `
body.mob{overscroll-behavior:none;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.mob #cv{touch-action:none}
.mob #bar,.mob #hint,.mob #thumbp,.mob #top b,.mob #top .sp{display:none!important}
.mob #top{top:max(6px,env(safe-area-inset-top));left:6px;right:6px;padding:5px 6px;gap:7px;overflow-x:auto;overflow-y:hidden;flex-wrap:nowrap;scrollbar-width:none;border-radius:30px;touch-action:pan-x}
.mob #top::-webkit-scrollbar{display:none}
.mob #top button{flex:none;width:50px;height:50px;border-radius:50%;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:0;line-height:1;gap:1px}
.mob #top button::before{content:attr(data-ic);font-size:21px;line-height:22px}
.mob #top button::after{content:attr(data-cap);font-size:8.5px;opacity:.85;letter-spacing:.2px}
.mob #top button.pri{background:var(--acc);color:#04201c}
.mob #top .msep{flex:none;width:1px;height:30px;background:var(--ln)}
.mob #L,.mob #R{left:0;right:0;width:auto;top:auto;bottom:0;max-height:none;height:var(--sh,48vh);border-radius:18px 18px 0 0;z-index:8;transform:translateY(105%);transition:transform .25s ease;padding-bottom:env(safe-area-inset-bottom);display:flex;flex-direction:column}
.mob #R{overflow:hidden;padding:0}.mob #L{overflow:hidden}
.mob #L,.mob #R{width:100%!important;max-width:none!important;box-sizing:border-box;margin:0}
.mob #L.open,.mob #R.open{transform:none}
.mob #L #tabs{display:none}
.mob .mh{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid var(--ln);flex:none;touch-action:none}
.mob .mh .grip{flex:none;width:36px;height:5px;border-radius:3px;background:var(--ln);margin:0 2px}
.mob .mh select{flex:1;min-width:0}.mob .mh b{flex:1}
.mob .mh button{flex:none;width:38px;height:38px;padding:0;border-radius:50%;font-size:16px}
.mob #pane,.mob #Rbody{overflow-y:auto;overscroll-behavior:contain;flex:1;min-height:0;padding:6px 12px 24px;touch-action:pan-y}
.mob #Rbody{padding-top:6px}
.mob select,.mob button,.mob input[type=number],.mob input[type=text]{min-height:40px;font-size:15px}
.mob input[type=number]{font-size:16px}
.mob .chk,.mob label.chk{padding:8px 4px;font-size:14px}.mob input[type=checkbox]{width:24px;height:24px}
.mob .row{display:grid!important;grid-template-columns:1fr auto!important;gap:4px 8px;padding:7px 0;align-items:center}
.mob .row>label{grid-column:1;font-size:13.5px}
.mob .row>.sl{grid-column:1/-1;grid-row:2;display:flex;align-items:center;gap:6px}
.mob .row>.vn,.mob .row>output{grid-column:2;grid-row:1}
.mob .row.s{grid-template-columns:1fr!important}.mob .row.s>*{grid-column:1/-1;grid-row:auto}
.mob .sl .mm{display:none}.mob .row.mm .sl .mm{display:block}
.mob .sl .pm{width:36px;height:36px;font-size:20px;border-radius:50%}
.mob input[type=range]{height:34px;flex:1;min-width:0;touch-action:pan-x}
.mob input[type=range]::-webkit-slider-thumb{width:28px;height:28px}
.mob .vn{width:76px!important}
.mob .g2{grid-template-columns:1fr 1fr}
.mob #toast2{top:max(70px,calc(env(safe-area-inset-top) + 66px));bottom:auto;right:50%;transform:translateX(50%);max-width:92vw;text-align:center}
.mob #err{bottom:6px;font-size:11px;max-height:35vh;overflow:auto}
.mob #unzen{opacity:.9;font-size:13px;padding:10px 14px}
.mob #store{inset:0!important;border-radius:0;grid-template-columns:1fr!important;grid-template-rows:auto minmax(0,1fr)!important}
.mob #sc{display:flex;align-items:flex-start;align-self:start;height:auto!important;max-height:68px;gap:6px;overflow-x:auto;border-right:0;border-bottom:1px solid var(--ln);padding:8px;touch-action:pan-x}
.mob #sc button{width:auto;flex:none;margin:0;white-space:nowrap;height:44px;gap:8px}
.mob #grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}
.mob #sd{display:block!important;position:fixed;left:0;right:0;bottom:0;max-height:55vh;z-index:14;background:var(--bg2,#0c1c24);border-top:1px solid var(--ln);border-radius:16px 16px 0 0;padding:12px 14px calc(14px + env(safe-area-inset-bottom));box-shadow:0 -8px 30px rgba(0,0,0,.5)}
.mob #sd.empty{display:none!important}
.mob #sd .big{height:110px}
#mpad{position:fixed;left:0;right:0;bottom:calc(8px + env(safe-area-inset-bottom));z-index:9;display:none;justify-content:space-between;padding:0 10px;pointer-events:none;touch-action:none}
#mpad.on{display:flex}
#mpad .cl{pointer-events:auto;display:grid;grid-template-columns:repeat(3,54px);grid-auto-rows:54px;gap:6px}
#mpad button{border-radius:14px;background:rgba(10,30,40,.78);border:1px solid var(--ln);color:#dff;font-size:17px;padding:0;min-height:0;touch-action:none}
#mpad button:active,#mpad button.hold{background:var(--acc);color:#04201c}
body.mob.mvup #L.open,body.mob.mvup #R.open{--sh:30vh}
#mmore{position:fixed;inset:0;z-index:40;background:rgba(2,10,14,.92);display:none;flex-direction:column;padding:max(10px,env(safe-area-inset-top)) 12px 12px;overflow:auto}
#mmore.on{display:flex}
#mmore h3{margin:14px 0 6px;font-size:12px;letter-spacing:1px;color:var(--acc);text-transform:uppercase}
#mmore .gr{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#mmore .gr button{height:64px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11px;padding:4px}
#mmore .gr button i{font-style:normal;font-size:22px}
#mmore .hd{display:flex;align-items:center;gap:8px}#mmore .hd b{flex:1;font-size:17px}
`;
V8.mobile = function () {
  const App = A.App, UI = A.UI, sc = App.scene, self = this, B = document.body; B.classList.add('mob');
  if (!$('meta[name=viewport][content*=user-scalable]')) { const m = $('meta[name=viewport]'); m.content = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover'; }
  const st = h('style', {}); st.textContent = CSS; document.head.append(st);
  /* --- quality (pixel ratio) --- */
  let q = 1.25; try { q = +localStorage.getItem('aq.q') || 1.25; } catch (e) { }
  const rd = sc.rd, spr = rd.setPixelRatio.bind(rd); rd.setPixelRatio = r => spr(Math.min(r, this.cap)); this.cap = q; spr(q); sc.resize(innerWidth, innerHeight);
  /* --- top bar: round icon keys --- */
  const top = $('#top'), IC = { bfol: ['👁', 'Follow'], bnext: ['⏭', 'Next'], bsur: ['🎲', 'Surprise'], bev: ['🎬', 'Event'], bnp: ['🌿', 'Plants'], bnd: ['🪨', 'Decor'], brf: ['🐟', '+Fish'], brp: ['📦', '+Prop'], bmove: ['✥', 'Move'], bfpv: ['🐠', 'Fish-eye'], bundo: ['↶', 'Undo'], bredo: ['↷', 'Redo'], bfs: ['⛶', 'Full'] }, TX = { '＋ Store': ['🛒', 'Store'], 'Feed': ['🍤', 'Feed'], 'Photo': ['📷', 'Photo'], 'Fit view': ['⤢', 'Fit'], 'Screensaver': ['🖼', 'Saver'], 'Hide UI': ['🙈', 'Hide UI'], 'Hide all': ['✖', 'Hide all'] };
  const tag = () => { for (const b of top.querySelectorAll('button')) { if (b.dataset.ic) continue; let ic = IC[b.id]; if (!ic) { const t = b.textContent.replace(/\s*\(.*\)/, '').trim(); ic = TX[t]; } if (ic) { b.dataset.ic = ic[0]; b.dataset.cap = ic[1]; b.title = ic[1]; } else { b.dataset.ic = '•'; b.dataset.cap = b.textContent.slice(0, 8); } } };
  const mk = (ic, cap, fn, id) => { const b = h('button', { 'data-ic': ic, 'data-cap': cap, onclick: fn, id }); return b; };
  const bMenu = mk('☰', 'Menu', () => this.sheet('L', 'toggle'), 'bmenu'), bPad = mk('🎮', 'Pad', () => this.pad(), 'bpad'), bMore = mk('⋯', 'More', () => this.more(true), 'bmoreb');
  top.prepend(bMenu); top.append(h('span', { class: 'msep' }), bPad, bMore); tag();
  new MutationObserver(tag).observe(top, { childList: true });
  /* --- sheets --- */
  const L = $('#L'), R = $('#R'); const tabs = L.querySelector('#tabs'), pane = $('#pane'); const sel = h('select', { id: 'msec', onchange: e => { UI.tab = e.target.value; UI.render(); } });
  const hdL = h('div', { class: 'mh' }, h('span', { class: 'grip' }), sel, h('button', { title: 'taller / shorter', onclick: () => this.sheet('L', 'size') }, '⇕'), h('button', { title: 'close', onclick: () => this.sheet('L', 'close') }, '✕')); L.prepend(hdL);
  const fillSel = () => { const names = [...tabs.querySelectorAll('button')].map(b => b.textContent.trim()); if (sel.options.length !== names.length) { sel.innerHTML = ''; for (const n of names) sel.append(h('option', { value: n }, n)); } sel.value = UI.tab; };
  fillSel(); new MutationObserver(fillSel).observe(tabs, { childList: true, subtree: true, attributes: true });
  const rb = h('div', { id: 'Rbody' }), hdR = h('div', { class: 'mh' }, h('span', { class: 'grip' }), h('b', {}, 'Selected'), h('button', { title: 'taller / shorter', onclick: () => this.sheet('R', 'size') }, '⇕'), h('button', { title: 'deselect', onclick: () => { App.select(null); this.sheet('R', 'close'); } }, '✕')); R.innerHTML = ''; R.append(hdR, rb);
  /* the inspector rebuilds #R from scratch: re-home its content into the scrolling body */
  const oInspect = UI.inspect.bind(UI); UI.inspect = function (s) { oInspect(s); const extra = [...R.children].filter(e => e !== hdR && e !== rb); rb.innerHTML = ''; R.innerHTML = ''; R.append(hdR, rb); for (const e of extra) rb.append(e); };
  this.state = { L: 'closed', R: 'closed' }; this.sheet = (w, a) => { const el = w === 'L' ? L : R, o = w === 'L' ? R : L, S = this.state; const open = v => { S[w] = v; el.classList.add('open'); el.style.setProperty('--sh', v === 'full' ? '86vh' : '48vh'); const oo = w === 'L' ? 'R' : 'L'; S[oo] = 'closed'; o.classList.remove('open'); }; if (a === 'toggle') { if (S[w] === 'closed') open('half'); else { S[w] = 'closed'; el.classList.remove('open'); } } else if (a === 'size') open(S[w] === 'half' ? 'full' : 'half'); else if (a === 'close') { S[w] = 'closed'; el.classList.remove('open'); } else if (a === 'half') open('half'); this.shift(); };
  /* keep the tank visible above an open sheet by shifting the camera view window */
  this.shift = () => { const cam = sc.cam, open = L.classList.contains('open') || R.classList.contains('open'), f = this.state.L === 'full' || this.state.R === 'full' ? .86 : .48, d = open ? innerHeight * f * .5 : 0; if (d) cam.setViewOffset(innerWidth, innerHeight, 0, d, innerWidth, innerHeight); else cam.clearViewOffset(); cam.updateProjectionMatrix(); };
  addEventListener('resize', () => this.shift());
  /* selection opens the inspector sheet */
  let last = null; setInterval(() => { const s = App.sel; if (s !== last) { last = s; if (s) this.sheet('R', 'half'); else if (this.state.R !== 'closed') this.sheet('R', 'close'); } }, 250);
  /* --- slider range boxes: tap a row label to show min/max --- */
  document.addEventListener('click', e => { const l = e.target.closest && e.target.closest('.row > label'); if (l && l.parentNode.querySelector('.sl')) l.parentNode.classList.toggle('mm'); }, true);
  /* --- store: details panel only when something is chosen --- */
  const sd = $('#sd'); if (sd) { const f = () => sd.classList.toggle('empty', !sd.querySelector('button,input,h2')); f(); new MutationObserver(f).observe(sd, { childList: true, subtree: true }); }
  /* --- key pad (dispatches the same keys the desktop uses) --- */
  const keyEv = (type, k, shift) => { const code = k.length === 1 ? (/[a-z]/.test(k) ? 'Key' + k.toUpperCase() : k === ' ' ? 'Space' : k) : k; B.dispatchEvent(new KeyboardEvent(type, { key: k, code, shiftKey: !!shift, bubbles: true, cancelable: true })); };
  this.tap = (k, shift) => { keyEv('keydown', k, shift); keyEv('keyup', k, shift); }; let shiftOn = false;
  const pb = (lab, k, hold) => { const b = h('button', {}, lab); const dn = e => { e.preventDefault(); b.classList.add('hold'); keyEv('keydown', k, shiftOn); if (!hold) setTimeout(() => keyEv('keyup', k, shiftOn), 60); }, up = () => { if (b.classList.contains('hold')) { b.classList.remove('hold'); if (hold) keyEv('keyup', k, shiftOn); } }; b.addEventListener('pointerdown', dn); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, up); return b; };
  const shiftB = h('button', {}, '⇧'); shiftB.onclick = () => { shiftOn = !shiftOn; shiftB.classList.toggle('hold', shiftOn); };
  const pad = h('div', { id: 'mpad' }, h('div', { class: 'cl' }, pb('Q↓', 'q', 1), pb('W', 'w', 1), pb('E↑', 'e', 1), pb('A', 'a', 1), pb('S', 's', 1), pb('D', 'd', 1), shiftB, h('span'), pb('✕', 'Escape')), h('div', { class: 'cl' }, pb('⟲', 'ArrowLeft', 1), pb('▲', 'ArrowUp', 1), pb('⟳', 'ArrowRight', 1), pb('−', 'ArrowDown', 1), pb('＋', 'ArrowUp', 1), pb('✓', 'Enter'), h('span'), h('span'), pb('⌫', 'Delete'))); B.append(pad);
  this.pad = on => { pad.classList.toggle('on', on === undefined ? !pad.classList.contains('on') : on); bPad.classList.toggle('pri', pad.classList.contains('on')); };
  setInterval(() => { const mv = !!this.mv; if (mv !== this._mv) { this._mv = mv; if (mv) { this.pad(true); this.sheet('L', 'close'); this.sheet('R', 'close'); } } }, 300);
  /* --- double-tap the water = drop food there --- */
  let lt = 0, lx = 0, ly = 0, mvd = 0, sx = 0, sy = 0; const cv = App.cv; cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; mvd = 0; }, true); cv.addEventListener('pointermove', e => { mvd = Math.max(mvd, Math.hypot(e.clientX - sx, e.clientY - sy)); }, true);
  cv.addEventListener('pointerup', e => { if (e.pointerType === 'mouse' || mvd > 12) return; const n = performance.now(); if (n - lt < 320 && Math.hypot(e.clientX - lx, e.clientY - ly) < 40) { cv.dispatchEvent(new MouseEvent('dblclick', { clientX: e.clientX, clientY: e.clientY, bubbles: true, cancelable: true })); lt = 0; } else { lt = n; lx = e.clientX; ly = e.clientY; } }, true);
  /* --- More sheet: everything else --- */
  const act = (ic, l, fn) => h('button', { onclick: () => { this.more(false); fn(); } }, h('i', {}, ic), l), key = (ic, l, k) => act(ic, l, () => this.tap(k)), clk = (ic, l, id) => act(ic, l, () => { const b = $('#' + id) || [...top.querySelectorAll('button')].find(x => x.dataset.cap === id); b && b.click(); });
  const qSel = h('select', { onchange: e => { this.cap = +e.target.value; try { localStorage.setItem('aq.q', this.cap); } catch (x) { } spr(this.cap); sc.resize(innerWidth, innerHeight); } }, [[1, 'Low (fastest)'], [1.25, 'Medium'], [1.6, 'High'], [2.2, 'Ultra']].map(([v, l]) => h('option', { value: v, selected: Math.abs(v - this.cap) < .01 }, l)));
  const more = h('div', { id: 'mmore' }, h('div', { class: 'hd' }, h('b', {}, 'Controls'), h('button', { onclick: () => this.more(false) }, '✕')),
    h('h3', {}, 'Camera'), h('div', { class: 'gr' }, key('🎯', 'Focus selection', 'g'), key('⤢', 'Fit tank', 'Home'), key('🔄', 'Auto-orbit', 't'), key('🎥', 'Follow angle', 'c'), key('🌿', 'See-through plants', 'v'), key('⏮', 'Previous fish', 'b'), key('▣', 'Front', '1'), key('◩', '3/4 view', '2'), key('⬒', 'Top', '3'), key('◫', 'Low', '4'), key('◨', 'Side', '5')),
    h('h3', {}, 'Selected item'), h('div', { class: 'gr' }, key('⧉', 'Duplicate', 'd'), key('⟳', 'Rotate', 'r'), key('🗑', 'Delete', 'Delete'), key('✥', 'Move mode', 'm'), key('🖌', 'Paint brush', 'j'), key('⌫', 'Deselect', 'Escape')),
    h('h3', {}, 'Tank'), h('div', { class: 'gr' }, clk('🛒', 'Store', 'Store'), clk('🍤', 'Feed centre', 'Feed'), clk('🎲', 'Surprise', 'bsur'), clk('🎬', 'Event', 'bev'), clk('🌿', 'New plants', 'bnp'), clk('🪨', 'New decor', 'bnd'), clk('🐟', 'Random fish', 'brf'), clk('📦', 'Random prop', 'brp'), clk('↶', 'Undo', 'bundo'), clk('↷', 'Redo', 'bredo')),
    h('h3', {}, 'View'), h('div', { class: 'gr' }, clk('📷', 'Photo', 'Photo'), clk('🖼', 'Screensaver', 'Saver'), clk('🙈', 'Hide panels', 'Hide UI'), clk('✖', 'Hide all', 'Hide all'), clk('⛶', 'Fullscreen', 'bfs'), clk('🐠', 'Fish-eye', 'bfpv')),
    h('h3', {}, 'Graphics quality (lower = smoother on phones)'), qSel, h('h3', {}, 'Tips'), h('div', { class: 'note' }, 'Drag = orbit · two fingers = zoom/pan · tap = select · double-tap water = drop food · 🎮 shows move/fly keys · tap a slider label to reveal its min/max boxes · brush mode paints with one finger (switch it off to orbit).'), h('div', { class: 'g2', style: 'margin-top:12px' }, h('button', { onclick: () => { try { localStorage.setItem('aq.m', '0'); } catch (e) { } location.search = '?m=0'; } }, 'Use desktop layout'), h('button', { onclick: () => this.more(false) }, 'Close')));
  B.append(more); this.more = on => more.classList.toggle('on', on !== false);
  this.sheet('L', 'close'); UI.render();
};
})();
