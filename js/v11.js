/* v11: scripted-event driver, one-slot toast, undo/redo text, decor reroll + paint brush + even gap fill, fish removal, decor kept inside tank. */
(function () {
const A = window.AQ, V8 = A.V8, $ = q => document.querySelector(q), rr = (a, b) => a + (b - a) * Math.random(), pick = a => a[(Math.random() * a.length) | 0], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
const wrapA = d => { while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
const h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e[a] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(a, v === true ? '' : v); } for (const c of k.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const CP = (T, q, p, yp) => { if (q.y === undefined) q.y = T.waterY * .5; T.clampPoint(q, p, yp); };
const baseInit = V8.init.bind(V8); V8.init = function () { baseInit(); this.v11(); };
const nm = k => { const it = A.App.lib.items.find(i => i.key === k); return it ? it.label : String(k).replace(/^p:/, ''); };
const FRIENDLY = { w: 'tank width', h: 'tank height', d: 'tank depth', shape: 'tank shape', waterLevel: 'water level', room: 'room', env: 'water look', tint: 'water tint', fishScale: 'fish size', fishSpeed: 'swim speed', timeScale: 'tank speed' };
function desc(a, b) {
  const App = A.App; let X, Y; try { X = JSON.parse(a); Y = JSON.parse(b); } catch (e) { return 'a change'; } const out = [];
  const cnt = (arr, f) => { const m = {}; for (const x of arr || []) { const k = f(x); m[k] = (m[k] || 0) + (x.n || 1); } return m; };
  const dif = (m1, m2, f) => { const ks = new Set([...Object.keys(m1), ...Object.keys(m2)]); for (const k of ks) { const d = (m2[k] || 0) - (m1[k] || 0); if (d) out.push((d > 0 ? 'added ' : 'removed ') + Math.abs(d) + '× ' + f(k)); } };
  const dx = cnt(X.decor, d => d.key), dy = cnt(Y.decor, d => d.key); dif(dx, dy, nm);
  const nx = (X.decor || []).length, ny = (Y.decor || []).length;
  if (nx === ny && JSON.stringify(X.decor) !== JSON.stringify(Y.decor)) { let mv = 0, rs = 0, rc = 0, ro = 0; for (let i = 0; i < nx; i++) { const p = X.decor[i], q = Y.decor[i]; if (!p || !q) continue; if (Math.abs(p.x - q.x) + Math.abs(p.z - q.z) > .01) mv++; if (Math.abs((p.s || 1) - (q.s || 1)) > .001) rs++; if (p.tint !== q.tint) rc++; if (Math.abs((p.ry || 0) - (q.ry || 0)) > .001) ro++; } const t = []; if (mv) t.push('moved ' + mv); if (rs) t.push('resized ' + rs); if (rc) t.push('recoloured ' + rc); if (ro) t.push('rotated ' + ro); if (t.length) out.push(t.join(', ') + ' decor item' + ((mv + rs + rc + ro) > 1 ? 's' : '')); }
  dif(cnt(X.stock, e => e.id), cnt(Y.stock, e => e.id), k => { try { return App.lib.fishItem(k).label; } catch (e) { return k; } });
  if (JSON.stringify(X.schools) !== JSON.stringify(Y.schools)) out.push('mass school change');
  const ks = []; for (const k of new Set([...Object.keys(X.S || {}), ...Object.keys(Y.S || {})])) if (JSON.stringify((X.S || {})[k]) !== JSON.stringify((Y.S || {})[k])) ks.push(FRIENDLY[k] || k.replace(/([A-Z])/g, ' $1').toLowerCase()); if (ks.length) out.push('changed ' + ks.slice(0, 3).join(', ') + (ks.length > 3 ? ' +' + (ks.length - 3) : ''));
  return out.length ? out.slice(0, 3).join(' · ') : 'a small change';
}
V8.v11 = function () {
  const App = A.App, UI = A.UI, S = App.S, sc = App.scene, sim = App.sim, self = this;
  /* ---------- one-slot toast ---------- */
  const st = document.createElement('style'); st.textContent = '#toast{display:none!important}#toast2{position:fixed;right:14px;bottom:56px;z-index:60;pointer-events:none;max-width:60vw}#toast2 div{background:rgba(12,24,32,.92);color:#e8fbff;border:1px solid rgba(120,240,210,.35);padding:7px 13px;border-radius:9px;font-size:13px;opacity:0}#toast2 div.on{animation:t2 2.6s ease forwards}@keyframes t2{0%{opacity:0;transform:translateY(8px)}10%{opacity:1;transform:none}82%{opacity:1}100%{opacity:0}}#bpaintring{outline:2px solid #5ef0c8}'; document.head.append(st);
  const tb = h('div', { id: 'toast2' }, h('div')); document.body.append(tb); const tel = tb.firstChild;
  App.toast = function (m) { if (!m) return; tel.classList.remove('on'); tel.textContent = m; void tel.offsetWidth; tel.classList.add('on'); };
  /* ---------- event driver: scripted fish are steered here, after the sim, so the sim cannot override them ---------- */
  const os = sim.step.bind(sim);
  sim.step = function (dt) {
    const L = sim.agents, pre = new Map(); for (const a of L) if (!a.dead && a.kind === 'swimmer') pre.set(a, [a.x, a.y, a.z, a.yaw, a.pitch, a.speed, a.w || 0]);
    os(dt); const T = App.tank;
    for (const [a, p] of pre) {
      if (a.xCur) { a.xCur.t -= dt; if (a.xCur.t <= 0) a.xCur = null; }
      let G = a.xAim; if (G) { G.age -= dt; if (G.age <= 0) { a.xAim = G = null; } }
      if (!G && (a.xChase || a.xFlee || a.xOrb || a.xHide || (a.xCur && a.xCur.t > 0)) && a.goal) G = { x: a.goal.x, y: a.goal.y, z: a.goal.z, sp: a.xFlee || a.xChase ? 1.8 : 1.1 };
      if (!G) continue;
      a.x = p[0]; a.y = p[1]; a.z = p[2]; a.yaw = p[3]; a.pitch = p[4]; a.speed = p[5];
      const Lg = a.len, pf = a.prof || {}; let dx = G.x - a.x, dy = G.y - a.y, dz = G.z - a.z; const dl = Math.hypot(dx, dy, dz) || 1; let ux = dx / dl, uy = dy / dl, uz = dz / dl;
      for (const o of sim.obstacles || []) { const ox = a.x - o.x, oy = a.y - o.y, oz = a.z - o.z, d = Math.hypot(ox, oy, oz), R = (o.r + Lg * .7 + 3) * 1.4; if (d < R && d > 1e-4) { const k = (1 - d / R) * 2.2; ux += ox / d * k; uy += oy / d * k; uz += oz / d * k; } }
      const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul; const ty = Math.atan2(ux, uz); const mxp = G.min ? Math.max(pf.maxPitch || 1, 1.25) : (pf.maxPitch || 1); let tp = clamp(Math.asin(clamp(uy, -1, 1)), -mxp, mxp);
      if (tp > 0) tp *= clamp((T.waterY - 1 - Lg * .07 - a.y) / (Lg * .4), 0, 1);
      let dy_ = wrapA(ty - a.yaw), rate = (pf.turn || 1.5) * 2 * (G.sp > 1.3 ? 1.25 : 1) * (a.xHunt ? 1.4 : 1); a.pendDyaw = dy_;
      rate = Math.min(rate, Math.abs(a.speed) / (Lg * 1.1 + 1) + .3); const trn = Math.abs(a.speed) / Math.max(.3, rate); let dyU = dy_; if (dl < Math.max(Lg * 1.5, trn * 1.7) && Math.abs(dy_) > .9) dyU = dy_ * clamp(dl / (trn * 1.7 + Lg), 0, .6);
      rate = Math.min(rate, 3); a.w = p[6] + (clamp(dyU * 2, -rate, rate) - p[6]) * Math.min(1, dt * 5); a.yaw += a.w * dt; a.pitch += clamp(tp - a.pitch, -rate * dt * .7, rate * dt * .7);
      const arrive = clamp(dl / (Lg * 2 + 4), .35, 1); let tgt = (pf.cruise || 1) * Lg * (a.speedVar || 1) * (sim.params ? sim.params.speed : 1) * G.sp * arrive * Math.max(.62, 1 - Math.abs(dy_) / (Math.PI * 1.1)); if (G.min) tgt = Math.max(tgt, G.min * arrive * Math.max(.62, 1 - Math.abs(dy_) / (Math.PI * 1.1))); tgt = Math.min(tgt, Math.max(Lg * 1.4, (G.min || 0) * 1.3), Lg * 9); a.speed += (tgt - a.speed) * Math.min(1, dt * 1.8);
      const cp = Math.cos(a.pitch); a.x += Math.sin(a.yaw) * cp * a.speed * dt; a.y += Math.sin(a.pitch) * a.speed * dt; a.z += Math.cos(a.yaw) * cp * a.speed * dt;
      const y0 = a.y; App.sim.easeInside(a, Lg * .3 + 1.5, .5, dt); const gy = T.groundY(a.x, a.z) + .5 + Lg * .12, up = Math.abs(Math.sin(a.pitch)) * Lg * .25 + Lg * .07, lim = Math.max(gy, T.waterY - 1 - up); a.y = clamp(y0, gy, lim);
    }
  };
  /* ---------- undo / redo text ---------- */
  const og = this.goto; this.goto = async function (i) { const H = this.H; if (!H || H.busy || i < 0 || i >= H.stack.length) return; const f = H.i, txt = i < f ? '↶ Undid: ' + desc(H.stack[i], H.stack[f]) : '↷ Redid: ' + desc(H.stack[f], H.stack[i]); await og.call(this, i); App.toast(txt); };
  const osu = this.syncUndo; this.syncUndo = function () { osu.call(this); const H = this.H; if (!H || !this.bUndo) return; if (!this.bUndo._t) { this.bUndo._t = this.bRedo._t = 1; this.bUndo.onmouseenter = () => { this.bUndo.title = H.i > 0 ? 'Undo: ' + desc(H.stack[H.i - 1], H.stack[H.i]) : 'Nothing to undo'; }; this.bRedo.onmouseenter = () => { this.bRedo.title = H.i < H.stack.length - 1 ? 'Redo: ' + desc(H.stack[H.i], H.stack[H.i + 1]) : 'Nothing to redo'; }; } };
  /* ---------- decor always stays inside the tank ---------- */
  const opd = sc.placeDecor.bind(sc); sc.placeDecor = function (rec) { try { if (rec && rec.item && rec.it && !rec.it.free && !self._noFit) self.fitIn(rec); } catch (e) { } opd(rec); };
  /* ---------- fish removal ---------- */
  App.removeFish = function (a) { const e = a.entry; sim.remove(a); const v = this.views.get(a.id); if (v) { this.scene.fishG.remove(v.root); this.views.delete(a.id); } if (this.followId === a.id) this.setCam('free'); if (e) { e.n = sim.agents.filter(x => x.entry === e).length; if (!e.n) { const i = this.stock.indexOf(e); if (i >= 0) this.stock.splice(i, 1); } } this.select(null); this.emit('stock'); this.dirty(); };
  App.removeSpecies = function (e) { const n = e.n; this.setStockN(e, 0); this.select(null); this.toast('Removed all ' + n + ' of that fish'); };
  const oi = UI.inspect.bind(UI); UI.inspect = function (s) { oi(s); const P = $('#R'); if (!P || !s || !s.agent) return; const btn = [...P.querySelectorAll('button')].find(b => b.textContent.trim() === 'Remove this one'); if (!btn) return; const a = s.agent, e = s.entry || a.entry; btn.onclick = () => { App.removeFish(a); App.toast('Fish removed'); }; let lab = 'this species'; try { lab = App.lib.fishItem(e.id).label; } catch (x) { } const all = h('button', { class: 'dng', style: 'width:100%;margin-top:6px', onclick: () => App.removeSpecies(e) }, '🗑 Remove ALL ' + lab + ' (' + sim.agents.filter(x => x.entry === e).length + ')'); btn.parentNode.after(all); };
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName || '') || self.mv || (A.Store && A.Store.el && A.Store.el.classList.contains('open'))) return;
    if ((k === 'delete' || k === 'backspace') && App.sel) { e.preventDefault(); e.stopImmediatePropagation(); if (App.sel.type === 'decor') App.removeDecor(App.sel.rec); else if (App.sel.type === 'fish' && App.sel.agent) { if (e.shiftKey && App.sel.entry) App.removeSpecies(App.sel.entry); else { App.removeFish(App.sel.agent); App.toast('Fish removed (Shift+Del removes the whole species)'); } } }
    else if (k === 'j' && !e.ctrlKey && !e.metaKey) { e.stopImmediatePropagation(); self.paintToggle(); } }, true);
  this.HK.push(['Del / Shift+Del', 'Delete selected (fish: Shift = whole species)'], ['J', 'Decor paint brush on/off']);
  /* ---------- buttons ---------- */
  const ev = $('#bev') || $('#bsur'); const b1 = h('button', { id: 'bnp', title: 'Keep the tank, replace all plants', onclick: () => this.reroll('plants') }, '🌿 New plants'), b2 = h('button', { id: 'bnd', title: 'Keep the tank, replace rocks / wood / corals / props', onclick: () => this.reroll('decor') }, '🪨 New decor'); ev.after(b1, b2);
  /* decor panel: brush on top */
  const d1 = this.decorPanel; this.decorPanel = function (P) { d1.call(this, P); const t = document.createElement('div'); this.paintPanel(t); P.prepend(...t.childNodes); };
  this.pt = { on: false, mode: 'add', cat: 'plants', sp: '', r: 40, dens: 3, size: 1 }; this.paintInit();
  UI.render();
};
/* ---------- keep decor inside ---------- */
V8.fitIn = function (rec) {
  const App = A.App, T = App.tank, s = rec.it, cat = rec.item && rec.item.cat; if (!cat || cat === 'fish' || rec.surface) return; const sig = s.x + '|' + s.z + '|' + s.s + '|' + T.w + T.d + T.h; if (rec.xSig === sig) return;
  const rad = (rec.r || 4) * (s.s || 1) * .45, q = { x: s.x, y: T.waterY * .5, z: s.z }; T.clampPoint(q, Math.min(rad + 1, Math.min(T.A, T.B) * .35), 0); s.x = q.x; s.z = q.z;
  if (cat === 'plants' || cat === 'corals') { const depth = T.waterY - T.groundY(s.x, s.z) - 1, hh = this.hOf ? this.hOf(rec) : (rec.h || 10) * (s.s || 1); if (depth > 4 && hh > depth) s.s = Math.max(.05, (s.s || 1) * depth / hh); }
  rec.xSig = s.x + '|' + s.z + '|' + s.s + '|' + T.w + T.d + T.h;
};
/* ---------- reroll: keep tank, change plants or decor ---------- */
const decorPts = () => A.App.scene.decor.filter(d => d.item && d.item.cat !== 'fish').map(d => [d.it.x, d.it.z]);
const bestPoint = (pts, pad, tries) => { const T = A.App.tank; let best = null, bd = -1; for (let k = 0; k < (tries || 14); k++) { const p = T.randomPoint(pad, 0, 0); let dm = 1e12; for (const q of pts) { const d = Math.hypot(p.x - q[0], p.z - q[1]); if (d < dm) dm = d; } if (dm > bd) { bd = dm; best = p; } } return best && { x: best.x, z: best.z, d: bd }; };
V8.poolOf = function (cat) { return A.App.lib.items.filter(i => i.cat === cat); };
V8.spawnMany = async function (specs) { const App = A.App; this._noFit = false; const recs = await Promise.all(specs.map(s => App.addDecor(s, true))); for (const r of recs) if (r) { this.fitIn(r); if (r.item.cat === 'plants' && this.capPlant) this.capPlant(r); App.scene.placeDecor(r); } App.afterDecor(); return recs.filter(Boolean).length; };
V8.reroll = async function (kind) {
  const App = A.App, sc = App.scene, T = App.tank; if (this.busy) return; this.busy = true;
  try { const cats = kind === 'plants' ? ['plants'] : ['rocks', 'wood', 'corals', 'props']; App.select(null); for (const d of sc.decor.slice()) if (d.item && cats.includes(d.item.cat) && !d.it.free) sc.removeDecor(d);
    const area = T.w * T.d, pts = decorPts(), specs = [], plan = kind === 'plants' ? [['plants', clamp(Math.round(area / 240), 10, 260)]] : [['rocks', .4], ['wood', .2], ['corals', .25], ['props', .08]].map(([c, f]) => [c, Math.max(0, Math.round(clamp(area / 2500, 3, 60) * f))]);
    for (const [cat, n] of plan) { const pool = this.poolOf(cat); if (!pool.length || !n) continue; const mix = pool.slice().sort(() => Math.random() - .5).slice(0, Math.min(pool.length, 2 + (Math.random() * 3 | 0))); let last = null;
      for (let i = 0; i < n; i++) { let p = bestPoint(pts, 3); if (!p) continue; if (last && Math.random() < .35) { const a = rr(0, TAU), r = rr(6, 22), q = { x: last.x + Math.cos(a) * r, y: T.waterY * .5, z: last.z + Math.sin(a) * r }; T.clampPoint(q, 4, 0); p = q; } pts.push([p.x, p.z]); last = p; const it = pick(mix); specs.push({ key: it.key, x: p.x, z: p.z, ry: rr(0, TAU), s: App.sizeFactor(it) * (cat === 'plants' ? rr(.8, 1.3) : rr(.7, 1.5)) }); } }
    const n = await this.spawnMany(specs); App.dirty(); App.toast(kind === 'plants' ? '🌿 Replanted: ' + n + ' plants' : '🪨 New decor: ' + n + ' items'); } catch (e) { A.fail(e); } this.busy = false;
};
V8.evenFill = async function (cat, gap, limit) {
  const App = A.App, T = App.tank, sc = App.scene, pool = this.poolOf(cat); if (!pool.length) return App.toast('No ' + cat + ' in the library');
  const have = sc.decor.filter(d => d.item && d.item.cat === cat), keys = [...new Set(have.map(d => d.item.key))], items = keys.length ? keys.map(k => pool.find(i => i.key === k)).filter(Boolean) : pool.slice().sort(() => Math.random() - .5).slice(0, 4), med = have.length ? have.map(d => d.it.s || 1).sort((a, b) => a - b)[have.length >> 1] : 1, pts = decorPts(), specs = [];
  while (specs.length < limit) { const p = bestPoint(pts, 2, 24); if (!p || p.d < gap) break; pts.push([p.x, p.z]); const it = pick(items); specs.push({ key: it.key, x: p.x, z: p.z, ry: rr(0, TAU), s: med * rr(.85, 1.2) }); }
  const n = await this.spawnMany(specs); App.dirty(); App.toast(n ? 'Filled ' + n + ' gaps' : 'No gaps bigger than ' + gap + ' cm'); return n;
};
/* ---------- paint brush ---------- */
V8.paintToggle = function (on) { const B = this.pt; B.on = on === undefined ? !B.on : on; const App = A.App; this.ring.visible = false; if (!B.on) { App.scene.ctl.enabled = true; } App.toast(B.on ? '🖌 Brush on — drag over the floor (Alt+drag to orbit, J or Esc to stop)' : 'Brush off'); document.body.classList.toggle('painting', B.on); const b = $('#bpaint'); if (b) b.textContent = B.on ? '🖌 Brush ON (J)' : '🖌 Start brush (J)'; };
V8.paintPool = function () { const B = this.pt, App = A.App; let cat = B.cat; if (cat === 'sel') { const s = App.sel && App.sel.type === 'decor' ? App.sel.rec : null; return s ? [s.item] : []; } const pool = this.poolOf(cat); if (B.sp) { const x = pool.find(i => i.key === B.sp); if (x) return [x]; } return pool.slice().sort(() => Math.random() - .5).slice(0, 4); };
V8.stamp = function (x, z) {
  const App = A.App, sc = App.scene, B = this.pt, T = App.tank; if (B.mode === 'erase') { let n = 0; for (const d of sc.decor.slice()) { if (!d.item || d.item.cat === 'fish') continue; if (B.cat !== 'sel' && d.item.cat !== B.cat && B.cat !== 'all') continue; if (Math.hypot(d.it.x - x, d.it.z - z) < B.r) { sc.removeDecor(d); n++; } } if (n) this._dirty = true; return; }
  if (sc.decor.length > 700) return App.toast('Decor limit reached (700)'); const pool = this._pool || (this._pool = this.paintPool()); if (!pool.length) return App.toast('Select a decor item first or pick a type'); const minD = Math.max(2, B.r / (B.dens * 2.4)), near = sc.decor.filter(d => d.item && Math.abs(d.it.x - x) < B.r + 30 && Math.abs(d.it.z - z) < B.r + 30), specs = [];
  for (let k = 0; k < B.dens; k++) { const a = rr(0, TAU), r = Math.sqrt(Math.random()) * B.r, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!T.inside(px, T.groundY(px, pz) + 2, pz, 1)) continue; if (near.some(d => Math.hypot(d.it.x - px, d.it.z - pz) < minD) || specs.some(q => Math.hypot(q.x - px, q.z - pz) < minD)) continue; const it = pick(pool); specs.push({ key: it.key, x: px, z: pz, ry: rr(0, TAU), s: App.sizeFactor(it) * B.size * rr(.8, 1.25) }); }
  if (!specs.length) return; this._dirty = true; this.spawnMany(specs);
};
V8.paintInit = function () {
  const App = A.App, sc = App.scene, cv = App.cv, self = this; this.ring = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 56), new THREE.MeshBasicMaterial({ color: 0x5ef0c8, transparent: true, opacity: .9, depthTest: false, side: THREE.DoubleSide })); this.ring.rotation.x = -Math.PI / 2; this.ring.renderOrder = 99; this.ring.visible = false; sc.sc.add(this.ring);
  let down = false, last = null; const at = e => sc.floorPoint(e, cv);
  const moveRing = e => { const p = at(e); if (!p) { self.ring.visible = false; return null; } const y = App.tank.groundY(p.x, p.z) + .6; self.ring.position.set(p.x, y, p.z); self.ring.scale.setScalar(self.pt.r); self.ring.material.color.set(self.pt.mode === 'erase' ? 0xff6a6a : 0x5ef0c8); self.ring.visible = true; return p; };
  cv.addEventListener('pointerdown', e => { if (!self.pt.on || e.button !== 0 || e.altKey) return; const p = at(e); if (!p) return; down = true; sc.ctl.enabled = false; self._pool = null; self._dirty = false; last = p; self.stamp(p.x, p.z); e.stopImmediatePropagation(); e.preventDefault(); }, true);
  addEventListener('pointermove', e => { if (!self.pt.on) return; if (e.target !== cv && !down) { self.ring.visible = false; return; } const p = moveRing(e); if (down && p && (!last || Math.hypot(p.x - last.x, p.z - last.z) > self.pt.r * .45)) { last = p; self.stamp(p.x, p.z); } }, true);
  addEventListener('pointerup', () => { if (!down) return; down = false; sc.ctl.enabled = true; if (self._dirty) { App.afterDecor(); App.dirty(); } }, true);
  for (const t of ['click', 'dblclick']) cv.addEventListener(t, e => { if (self.pt.on) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && self.pt.on) { self.paintToggle(false); } }, true);
};
V8.paintPanel = function (P) {
  const App = A.App, self = this, B = this.pt, cats = [['plants', 'Plants'], ['rocks', 'Rocks'], ['corals', 'Corals'], ['wood', 'Wood / roots'], ['props', 'Props'], ['sel', 'Same as selected item'], ['all', 'Everything (erase only)']];
  const sp = h('select', { onchange: e => { B.sp = e.target.value; } }), fill = () => { sp.innerHTML = ''; sp.append(h('option', { value: '' }, 'Random mix')); if (B.cat !== 'sel' && B.cat !== 'all') for (const i of this.poolOf(B.cat)) sp.append(h('option', { value: i.key, selected: B.sp === i.key }, i.label)); }; fill();
  const sl = (l, min, max, step, k, fmt) => { const out = h('output', {}, fmt(B[k])), inp = h('input', { type: 'range', min, max, step, value: B[k], oninput: () => { B[k] = +inp.value; out.textContent = fmt(B[k]); } }); return h('div', { class: 'row' }, h('label', {}, l), inp, out); };
  const e2 = h('button', { onclick: () => { B.mode = B.mode === 'add' ? 'erase' : 'add'; e2.textContent = 'Mode: ' + (B.mode === 'add' ? 'Add' : 'Erase'); } }, 'Mode: ' + (B.mode === 'add' ? 'Add' : 'Erase'));
  P.append(h('h3', {}, 'Paint / fill'), h('div', { class: 'note' }, 'Like the foliage brush in game editors: turn the brush on, then drag over the floor to scatter, or switch to Erase to wipe an area. Alt+drag still orbits.'),
    h('div', { class: 'g2' }, h('button', { id: 'bpaint', class: 'pri', onclick: () => self.paintToggle() }, B.on ? '🖌 Brush ON (J)' : '🖌 Start brush (J)'), e2),
    h('div', { class: 'row s' }, h('label', {}, 'Paint type'), h('select', { onchange: e => { B.cat = e.target.value; B.sp = ''; fill(); } }, cats.map(([v, l]) => h('option', { value: v, selected: B.cat === v }, l)))), h('div', { class: 'row s' }, h('label', {}, 'Species'), sp),
    sl('Brush radius cm', 5, 300, 1, 'r', v => v.toFixed(0)), sl('Density (items per stamp)', 1, 12, 1, 'dens', v => v.toFixed(0)), sl('Item size ×', .2, 3, .05, 'size', v => v.toFixed(2)));
  let gap = 30; const go = h('output', {}, '30'), gi = h('input', { type: 'range', min: 8, max: 150, step: 1, value: 30, oninput: () => { gap = +gi.value; go.textContent = gap; } }), ct = h('select', {}, ['plants', 'rocks', 'corals', 'wood', 'props'].map(c => h('option', { value: c }, c)));
  P.append(h('h3', {}, 'Fill gaps evenly'), h('div', { class: 'note' }, 'Adds items only where the nearest decor is further than the gap size — no clumps, no bare patches. Uses the species already in your tank.'), h('div', { class: 'row s' }, h('label', {}, 'Type'), ct), h('div', { class: 'row' }, h('label', {}, 'Gap cm'), gi, go), h('button', { class: 'pri', onclick: () => self.evenFill(ct.value, gap, 300) }, '＋ Fill every gap bigger than this'));
};
})();
