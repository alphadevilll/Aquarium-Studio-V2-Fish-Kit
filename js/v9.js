/* v9: keyboard move mode, event director, editable sliders, decor controls, fixes. Overrides parts of V8. */
(function () {
const A = window.AQ, V8 = A.V8, $ = q => document.querySelector(q), rr = (a, b) => a + (b - a) * Math.random(), pick = a => a[(Math.random() * a.length) | 0];
const h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e[a] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(a, v === true ? '' : v); } for (const c of k.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const KEEP_HAB = 'reef';
Object.assign(V8, {
  /* ------------------------------------------------ keyboard move mode */
  moveMode() {
    const App = A.App, sc = App.scene, cv = App.cv, self = this; let lp = null; const clr = () => { if (lp) { clearTimeout(lp.t); lp = null; } }; this.mk = {};
    cv.addEventListener('pointerdown', e => { if (self.mv || e.button !== 0 || App.placing || (App.paint && App.paint.on)) return; const hit = sc.pick(e, cv); if (!hit || !(hit.kind === 'decor' || (hit.kind === 'fish' && hit.agent))) return; lp = { x: e.clientX, y: e.clientY, hit, t: setTimeout(() => { const l = lp; lp = null; if (l) self.startMove(l.hit); }, 450) }; }, true);
    addEventListener('pointermove', e => { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 6) clr(); }, true); addEventListener('pointerup', clr, true);
    addEventListener('keydown', e => { const m = self.mv; if (!m || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName || '')) return; const k = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey) return;
      if (k === 'enter' || k === 'escape' || k === 'm') { e.stopImmediatePropagation(); e.preventDefault(); self.endMove(true); return; }
      if ('wasdqe'.includes(k) && k.length === 1 || k.startsWith('arrow') || k === 'pageup' || k === 'pagedown' || k === 'shift' || k === 'alt' || k === 'delete') { e.stopImmediatePropagation(); e.preventDefault(); self.mk[k] = true; } }, true);
    addEventListener('keyup', e => { delete self.mk[e.key.toLowerCase()]; }, true); addEventListener('blur', () => { self.mk = {}; });
    const of = App.frame.bind(App); App.frame = function (dt) { self.mvTick(dt); of(dt); };
    const os = App.sim.step.bind(App.sim); App.sim.step = function (dt) { os(dt); const m = self.mv; if (m && m.kind === 'fish') { const a = m.ag; a.x = m.pos.x; a.y = m.y; a.z = m.pos.z; a.yaw = m.yaw; a.pitch = 0; a.speed = 0; } self.separate(dt); };
  },
  startMove(hit) {
    const App = A.App, sc = App.scene; if (this.mv) return; let kind, rec, ag;
    if (hit) { if (hit.kind === 'decor') { kind = 'decor'; rec = hit.rec; App.select({ type: 'decor', rec }); } else { kind = 'fish'; ag = hit.agent; App.select({ type: 'fish', agent: ag, entry: ag.entry }); } }
    else if (App.sel) { if (App.sel.type === 'decor') { kind = 'decor'; rec = App.sel.rec; } else { kind = 'fish'; ag = App.sel.agent; } } else return App.toast('Select something first');
    if (App.S.cam !== 'free') App.setCam('free'); this.mv = { kind, rec, ag, y: ag ? ag.y : 0, yaw: ag ? ag.yaw : 0, pos: ag ? { x: ag.x, z: ag.z } : null, orig: kind === 'decor' ? { x: rec.it.x, z: rec.it.z, lift: rec.it.lift || 0, ry: rec.it.ry, s: rec.it.s } : { x: ag.x, y: ag.y, z: ag.z, yaw: ag.yaw, len: ag.len } };
    if (kind === 'decor') { this.mv.free0 = !!rec.it.free; rec.it.free = true; }
    const c = this.mvCenter(), r = this.mvSize(); const off = sc.cam.position.clone().sub(sc.ctl.target); off.y = Math.max(off.y, off.length() * .25); this.snap = { from: sc.cam.position.clone(), to: c.clone().add(off.normalize().multiplyScalar(Math.max(r * 2.6, 16))), t: 0, tfrom: sc.ctl.target.clone(), tto: c };
    document.body.classList.add('moving'); this.hud(true);
  },
  mvCenter() { const m = this.mv; if (m.kind === 'fish') return new THREE.Vector3(m.pos.x, m.y, m.pos.z); return new THREE.Box3().setFromObject(m.rec.obj).getCenter(new THREE.Vector3()); },
  mvSize() { const m = this.mv; if (m.kind === 'fish') return m.ag.len; return Math.max(...new THREE.Box3().setFromObject(m.rec.obj).getSize(new THREE.Vector3()).toArray()); },
  hud(on) { let d = $('#mvhud'); if (d) d.remove(); if (!on) return; d = h('div', { id: 'mvhud', style: 'position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:30;background:#0b1620ee;border:1px solid #3fd0c0;border-radius:10px;padding:8px 14px;font-size:13px;text-align:center;pointer-events:auto' }, h('b', { style: 'color:#3fd0c0' }, 'MOVE MODE'), h('div', {}, 'W A S D move · Q / E down / up · ← → rotate · ↑ ↓ scale · Shift = fast · Alt = fine · drag to orbit'), h('div', { style: 'margin-top:6px;display:flex;gap:8px;justify-content:center' }, h('button', { class: 'pri', onclick: () => this.endMove(true) }, 'Done (Enter)'), h('button', { onclick: () => this.endMove(false) }, 'Cancel (revert)'))); document.body.append(d); },
  mvTick(dt) {
    const App = A.App, sc = App.scene, m = this.mv; if (!m) return; const cam = sc.cam, K = this.mk, t = App.tank;
    if (this.snap) { const s = this.snap; s.t = Math.min(1, s.t + dt / .45); const k = 1 - Math.pow(1 - s.t, 3); cam.position.lerpVectors(s.from, s.to, k); sc.ctl.target.lerpVectors(s.tfrom, s.tto, k); if (s.t >= 1) this.snap = null; return; }
    const fw = new THREE.Vector3(); cam.getWorldDirection(fw); fw.y = 0; if (fw.lengthSq() < 1e-4) fw.set(0, 0, -1); fw.normalize(); const rt = new THREE.Vector3(-fw.z, 0, fw.x), size = this.mvSize(), sp = Math.max(6, size * .8) * dt * (K.shift ? 4 : K.alt ? .2 : 1);
    const f = (K.w ? 1 : 0) - (K.s ? 1 : 0), r = (K.d ? 1 : 0) - (K.a ? 1 : 0), u = (K.e || K.pageup ? 1 : 0) - (K.q || K.pagedown ? 1 : 0), rot = ((K.arrowright ? 1 : 0) - (K.arrowleft ? 1 : 0)) * 2 * dt * (K.shift ? 2.5 : K.alt ? .25 : 1), scl = Math.pow(1 + .9 * dt * (K.shift ? 2.5 : K.alt ? .25 : 1), (K.arrowup ? 1 : 0) - (K.arrowdown ? 1 : 0));
    const dx = fw.x * f * sp + rt.x * r * sp, dz = fw.z * f * sp + rt.z * r * sp;
    if (m.kind === 'decor') { const it = m.rec.it; if (dx || dz || u || rot || scl !== 1) { const q = { x: it.x + dx, z: it.z + dz }; t.clampPoint(q, .5, 0); it.x = q.x; it.z = q.z; it.lift = (it.lift || 0) + u * sp; it.ry += rot; it.s = Math.min(60, Math.max(.05, it.s * scl)); sc.placeDecor(m.rec); sc.select(m.rec); App.emit('selmove'); } if (K.delete) { this.mk = {}; const rec = m.rec; this.endMove(true); App.removeDecor(rec); return; } }
    else { const a = m.ag; const nx = m.pos.x + dx, nz = m.pos.z + dz, ny = m.y + u * sp; if (t.inside(nx, ny, nz, a.len * .15)) { m.pos.x = nx; m.pos.z = nz; m.y = ny; } m.yaw += rot; if (scl !== 1) { a.len = Math.min(2000, Math.max(.5, a.len * scl)); App.sim.fit && a.kind !== 'swimmer' && App.sim.fit(a); } }
    const c = this.mvCenter(), d = c.clone().sub(sc.ctl.target); if (d.lengthSq() > .0001) { const k = Math.min(1, dt * 8); d.multiplyScalar(k); cam.position.add(d); sc.ctl.target.add(d); }
  },
  endMove(ok) {
    const App = A.App, sc = App.scene, m = this.mv; if (!m) return; this.mv = null; this.snap = null; this.mk = {}; document.body.classList.remove('moving'); this.hud(false); if (m.kind === 'decor') { m.rec.it.free = m.free0; }
    if (!ok) { if (m.kind === 'decor') { Object.assign(m.rec.it, m.orig); sc.placeDecor(m.rec); } else Object.assign(m.ag, m.orig); }
    if (m.kind === 'decor') App.afterDecor(); else { m.ag.goal = { x: m.ag.x, y: m.ag.y, z: m.ag.z }; m.ag.retarget = 0; App.dirty(); }
  },
});
/* ------------------------------------------------ extra init */
const baseInit = V8.init.bind(V8);
V8.init = function () { baseInit(); this.v9(); };
V8.v9 = function () {
  const App = A.App, UI = A.UI, S = App.S, sc = App.scene, self = this;
  S.dc = Object.assign({ maxH: 0, minH: 0, cap: false, mode: 'random' }, S.dc); if (S.director === undefined) S.director = true;
  /* single habitat */
  /* toast: de-duplicate, move out of the way, no 'food dropped' spam */
  const st = document.createElement('style'); st.textContent = '#toast{top:auto!important;bottom:56px;left:auto!important;right:14px;transform:none!important;align-items:flex-end!important}#toast div{padding:5px 10px!important;font-size:12px;opacity:.9}body.moving #cv{cursor:move}'; document.head.append(st);
  const ot = App.toast.bind(App); App.toast = function (m) { if (m === 'Food dropped') return; const t = $('#toast'); if (t && t.children.length > 2) t.firstChild.remove(); ot(m); };
  /* feeding: everyone hears the food */
  const of = App.feed.bind(App); App.feed = function (x, z) { of(x, z); for (const a of App.sim.agents) if (!a.dead && !a.prey) a.hunger = Math.max(a.hunger, .55 + Math.random() * .45); };
  /* bubble streams stay inside the tank */
  const ob = sc.bubblerList.bind(sc); sc.bubblerList = function () { const L = ob(); const t = App.tank; for (const e of L) { const q = { x: e.x, z: e.z }; if (!t.inside(e.x, e.y + 2, e.z, 0)) { t.clampPoint(q, 4, 0); e.x = q.x; e.z = q.z; e.y = t.groundY(q.x, q.z) + 2; } } return L; };
  /* tank resize / tab: always show the whole tank */
  const orb = App.rebuildTank.bind(App); let last = ''; App.rebuildTank = function (fit) { const k = [S.w, S.h, S.d, S.shape, S.boundary].join(); const ch = k !== last; last = k; return orb(fit || (ch && App.loaded !== false && last !== '' && self.fitOnResize !== false)); }; last = [S.w, S.h, S.d, S.shape, S.boundary].join();
  /* see-through: also fade plants right in front of the lens (no more sliced foliage) */
  const so = this.seeThrough.bind(this); this.seeThrough = function (dt, ag) { const cam = sc.cam; if (cam.near > .14) { cam.near = .12; cam.updateProjectionMatrix(); } this._pt = (this._pt || 0) + dt; if (this._pt > .2) { this._pt = 0; this.near = this.near || new Map(); const R = Math.max(5, ag.len * .6); const nw = new Set(); for (const d of sc.decor) { if (!d.mats.length || d.obj.position.distanceTo(cam.position) > 600) continue; const bb = new THREE.Box3().setFromObject(d.obj); if (bb.distanceToPoint(cam.position) < R) { nw.add(d); if (!(this.fade && this.fade.has(d))) { this.fade = this.fade || new Map(); this.fade.set(d, { v: 1, goal: .12 }); } } } this.nearSet = nw; }
    so(dt, ag); if (this.nearSet && this.fade) for (const [rec, f] of this.fade) if (this.nearSet.has(rec)) f.goal = .12; };
  /* clickable slider numbers + wider speed range */
  document.addEventListener('click', e => { const o = e.target; if (o.tagName !== 'OUTPUT' || !o.parentNode) return; const inp = o.parentNode.querySelector('input[type=range]'); if (!inp) return; const ni = h('input', { type: 'number', step: 'any', value: inp.value, style: 'width:78px' }); o.replaceWith(ni); ni.focus(); ni.select(); let done = false;
    const fin = ok => { if (done) return; done = true; if (ok) { const v = parseFloat(ni.value); if (!isNaN(v)) { if (v > +inp.max) inp.max = v; if (v < +inp.min) inp.min = v; if (+inp.step > .001) inp.step = '0.001'; inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); } } ni.replaceWith(o); };
    ni.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') fin(true); if (ev.key === 'Escape') fin(false); }; ni.onblur = () => fin(true); });
  const oi = UI.inspect.bind(UI); UI.inspect = function (s) { oi(s); const P = $('#R'); if (!P || !s) return; for (const row of P.querySelectorAll('.row')) { const l = row.querySelector('label'), i = row.querySelector('input[type=range]'); if (l && i && /^Speed/.test(l.textContent)) { i.min = .02; i.step = .01; } } };
  /* tabs: snap on Tank, decor panel */
  let prev = UI.tab; const orn = UI.render.bind(UI); UI.render = function () { const was = prev; orn(); prev = this.tab; const P = $('#pane'); if (this.tab === 'Tank' && was !== 'Tank' && App.scene.tank) App.scene.fit(); if (this.tab === 'Decor' && P) self.decorPanel(P); if (this.tab === 'Camera' && P) P.append(h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.director !== false, onchange: e => { S.director = e.target.checked; App.dirty(); } }), ' Random events: spawn hunts / ball play / chases and cut to them while following'), h('button', { onclick: () => self.event(true) }, '🎬 Trigger an event now (Y)')); };
  /* buttons / hotkeys */
  $('#bfol').textContent = 'Follow fish (Space)'; const fit = [...document.querySelectorAll('#top button')].find(b => /Fit view/.test(b.textContent)); if (fit) fit.textContent = 'Fit view (Home)';
  const sur = $('#bsur'); sur.after(h('button', { id: 'brf', onclick: () => this.randFish() }, '+ Random fish'), h('button', { id: 'brp', onclick: () => this.randProp() }, '+ Random prop'));
  addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName || '') || this.mv || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(); if (k === 'y') { this.event(true); } else if (k === 'l') App.setCam(App.S.cam === 'free' ? 'follow' : 'free'); else if (k === '0') App.camPreset('front'); }, true);
  this.HK.push(['Y', 'Trigger a random event now'], ['L / Space', 'Follow fish on/off'], ['0 / Home', 'Fit view'], ['Move mode', 'WASD move · Q/E down/up · arrows rotate/scale · Enter done']);
  /* events */
  this.dirT = rr(15, 25); this.fn = []; this.enhance(); this.savesPatch(); const of2 = App.frame.bind(App); App.frame = function (dt) { of2(dt); try { self.dirTick(dt); } catch (e) { A.fail(e); } };
  UI.render();
};
/* ------------------------------------------------ prey: larger, fade in, positioned spawn */
V8.spawnPrey = function (kind, at, lenOverride) {
  const App = A.App, sc = App.scene, t = App.tank; kind = kind || (Math.random() < .3 ? 'snail' : 'minnow'); const g = new THREE.Group(), col = new THREE.Color().setHSL(rr(.05, .6), .55, .55);
  const x0 = at ? at.x : rr(-t.w * .38, t.w * .38), z0 = at ? at.z : rr(-t.d * .38, t.d * .38), gy = t.groundY(x0, z0); let len = lenOverride || (kind === 'minnow' ? rr(5, 8) : rr(3, 5)), y;
  if (kind === 'minnow') { const m = new THREE.MeshStandardMaterial({ color: col, roughness: .4, metalness: .35, flatShading: true, emissive: col, emissiveIntensity: .15 }), b = new THREE.Mesh(new THREE.ConeGeometry(len * .2, len, 6), m); b.rotation.x = Math.PI / 2; const tl = new THREE.Mesh(new THREE.ConeGeometry(len * .2, len * .3, 4), m); tl.rotation.x = -Math.PI / 2; tl.position.z = -len * .6; g.add(b, tl); y = at ? at.y : Math.min(gy + rr(10, t.h * .5), t.h * .7); }
  else { const sh = new THREE.Mesh(new THREE.SphereGeometry(len * .5, 7, 5), new THREE.MeshStandardMaterial({ color: new THREE.Color('#8a6a3a').lerp(col, .3), roughness: .7, flatShading: true })), bd = new THREE.Mesh(new THREE.SphereGeometry(len * .32, 6, 4), new THREE.MeshStandardMaterial({ color: '#c9b79a', roughness: .8 })); bd.scale.set(1, .5, 1.6); bd.position.set(0, -len * .2, len * .2); sh.position.y = len * .1; g.add(sh, bd); y = gy + len * .3; }
  if (!at && !t.inside(x0, y, z0, len)) return null; g.position.set(x0, y, z0); g.scale.setScalar(.01); sc.fishG.add(g); const p = { g, kind, len, x: x0, y, z: z0, yaw: rr(0, 6.28), t: 0, vy: 0, born: 0 }; this.prey.push(p); return p;
};
/* ------------------------------------------------ director: random events */
V8.hunters = function () { const L = A.App.sim.agents.filter(a => !a.dead && a.kind === 'swimmer' && !(this.mv && this.mv.ag === a)), pr = L.filter(a => a.prof.predator); if (pr.length) return pr; const big = [...L].sort((a, b) => b.len - a.len).slice(0, Math.max(1, Math.ceil(L.length / 4))); return big.filter(a => a.len >= 18); };
V8.dirTick = function (dt) {
  const App = A.App, sim = App.sim, sc = App.scene, t = App.tank, S = App.S; const ag = sim.agents; this.hideT = (this.hideT || 0) - dt;
  for (const a of ag) { if (a.dead || (this.mv && this.mv.ag === a)) continue;
    if (a.xOrb) { const o = a.xOrb; o.t -= dt; if (o.t <= 0) a.xOrb = null; else { o.ang += o.dir * o.w * dt; const yy = o.y0 + (o.y1 - o.y0) * (.5 + .5 * Math.sin(o.t * .4 + o.ph)); a.goal = { x: o.cx + Math.cos(o.ang + .5) * o.rad, y: Math.max(t.groundY(o.cx, o.cz) + a.len * .5, yy), z: o.cz + Math.sin(o.ang + .5) * o.rad }; a.retarget = 1; } }
    if (a.xChase) { const c = a.xChase; c.t -= dt; if (c.t <= 0 || c.tgt.dead) a.xChase = null; else { a.goal = { x: c.tgt.x, y: c.tgt.y, z: c.tgt.z }; a.retarget = 1; a.speed = Math.max(a.speed, a.speedVar * a.len * .8); } }
    if (a.xFlee) { const f = a.xFlee; f.t -= dt; if (f.t <= 0 || f.from.dead) a.xFlee = null; else { const dx = a.x - f.from.x, dz = a.z - f.from.z, d = Math.hypot(dx, dz) + .01, R = Math.max(a.len * 6, 40), q = { x: a.x + dx / d * R, z: a.z + dz / d * R }; t.clampPoint(q, a.len, 0); a.goal = { x: q.x, y: a.y, z: q.z }; a.retarget = 1; a.speed = Math.max(a.speed, a.speedVar * a.len * 1.1); } }
    if (a.xHide) { const hd = a.xHide; hd.t -= dt; if (hd.t <= 0) a.xHide = null; else { a.goal = { x: hd.x, y: hd.y, z: hd.z }; a.retarget = 1; } } }
  /* small fish dive into vegetation when a big fish is near */
  if (this.hideT <= 0) { this.hideT = 1.5; const hs = this.hunters(), plants = this._pl && this._plN === sc.decor.length ? this._pl : (this._plN = sc.decor.length, this._pl = sc.decor.filter(d => d.sway !== undefined)); if (hs.length && plants.length) for (const a of ag) { if (a.dead || a.kind !== 'swimmer' || a.xHide || a.len > 14 || a.xCarry || a.xOrb || a.xFlee) continue; for (const p of hs) { if (p === a || p.len < a.len * 3) continue; const d2 = (p.x - a.x) ** 2 + (p.y - a.y) ** 2 + (p.z - a.z) ** 2, R = Math.max(p.len * 2.2, 25); if (d2 < R * R) { let best = null, bd = 1e12; for (const d of plants) { const q = (d.it.x - a.x) ** 2 + (d.it.z - a.z) ** 2; if (q < bd) { bd = q; best = d; } } if (best && bd < 180 * 180) a.xHide = { t: rr(6, 11), x: best.it.x + rr(-3, 3), y: t.groundY(best.it.x, best.it.z) + a.len * .8 + rr(0, 8), z: best.it.z + rr(-3, 3) }; break; } } } }
  /* the director */
  if (S.director === false || this.mv) return; this.dirT -= dt; if (this.dirT <= 0) { const fol = S.cam === 'follow' || S.cam === 'fpv' || S.rig.auto; this.dirT = this.evInterval(fol); let busy = 0; for (const a of ag) if (a.xScr || a.xHunt || a.xCarry || a.xGulp) busy++; if (busy < 1 && (fol || Math.random() < .6)) this.event(); }
};
/* ------------------------------------------------ decor controls */
V8.plantsOf = function () { return A.App.scene.decor.filter(d => d.item.cat === 'plants'); };
V8.hOf = function (d) { return new THREE.Box3().setFromObject(d.obj).getSize(new THREE.Vector3()).y; };
V8.capPlant = function (d) { const dc = A.App.S.dc; if (d.item.cat !== 'plants') return; let hh = this.hOf(d); if (dc.maxH > 0 && hh > dc.maxH) { d.it.s *= dc.maxH / hh; A.App.scene.placeDecor(d); hh = this.hOf(d); } if (dc.minH > 0 && hh > 1 && hh < dc.minH) { d.it.s *= dc.minH / hh; A.App.scene.placeDecor(d); } };
V8.scatter = function (mode) {
  const App = A.App, t = App.tank, sc = App.scene, P = this.plantsOf(); const pt = () => { for (let i = 0; i < 30; i++) { let x, z; const A_ = t.A * .46, B_ = t.B * .46; if (mode === 'back') { x = rr(-A_, A_); z = -B_ * rr(.6, 1); } else if (mode === 'edges') { const s = Math.random() < .5; x = s ? rr(-A_, A_) : (Math.random() < .5 ? -1 : 1) * A_ * rr(.75, 1); z = s ? (Math.random() < .5 ? -1 : 1) * B_ * rr(.75, 1) : rr(-B_, B_); } else if (mode === 'clumps') { const c = this._cl[(Math.random() * this._cl.length) | 0]; x = c.x + rr(-1, 1) * A_ * .14; z = c.z + rr(-1, 1) * B_ * .14; } else if (mode === 'even') { x = rr(-A_, A_); z = rr(-B_, B_); } else { x = rr(-A_, A_); z = rr(-B_, B_); } if (t.inside(x, t.groundY(x, z) + 3, z, 2)) return { x, z }; } return null; };
  this._cl = Array.from({ length: 4 + (Math.random() * 3 | 0) }, () => ({ x: rr(-t.A * .4, t.A * .4), z: rr(-t.B * .4, t.B * .4) })); let n = 0; for (const d of P) { const p = pt(); if (!p) continue; d.it.x = p.x; d.it.z = p.z; sc.placeDecor(d); n++; } App.afterDecor(); App.toast('Re-scattered ' + n + ' plants');
};
V8.decorPanel = function (P) {
  const App = A.App, S = App.S, dc = S.dc, self = this, num = (l, k, ph) => h('div', { class: 'row s' }, h('label', {}, l), h('input', { type: 'number', min: 0, step: 1, value: dc[k] || '', placeholder: ph, style: 'width:90px', onchange: e => { dc[k] = Math.max(0, +e.target.value || 0); App.dirty(); } }));
  P.append(h('h3', {}, 'Plant controls'), h('div', { class: 'note' }, 'Keep plants sensible in huge or tiny tanks. 0 = no limit.'), num('Max plant height cm', 'maxH', 'off'), num('Min plant height cm', 'minH', 'off'),
    h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!dc.cap, onchange: e => { dc.cap = e.target.checked; App.dirty(); } }), ' Apply limits automatically to every new plant'),
    h('div', { class: 'g2' }, h('button', { onclick: () => { for (const d of self.plantsOf()) self.capPlant(d); App.afterDecor(); App.toast('Heights limited'); } }, 'Apply limits to all plants'), h('button', { onclick: () => { const L = self.plantsOf(); if (!L.length) return; const hs = L.map(d => self.hOf(d)); App.toast('Plants: ' + L.length + ' · tallest ' + Math.max(...hs).toFixed(0) + ' cm · average ' + (hs.reduce((a, b) => a + b, 0) / hs.length).toFixed(0) + ' cm'); } }, 'Measure plants')),
    h('div', { class: 'g3' }, h('button', { onclick: () => { for (const d of self.plantsOf()) { d.it.s *= .8; App.scene.placeDecor(d); } App.afterDecor(); } }, 'All plants ×0.8'), h('button', { onclick: () => { for (const d of self.plantsOf()) { d.it.s *= 1.25; App.scene.placeDecor(d); } App.afterDecor(); } }, 'All plants ×1.25'), h('button', { onclick: () => { for (const d of self.plantsOf()) { d.it.s *= rr(.7, 1.3); App.scene.placeDecor(d); } App.afterDecor(); } }, 'Randomise sizes')),
    h('h3', {}, 'Density & distribution'), h('div', { class: 'g3' }, h('button', { onclick: () => self.thin(.25) }, 'Thin out 25%'), h('button', { onclick: () => self.thin(.5) }, 'Thin out 50%'), h('button', { onclick: () => self.addPlants(10) }, '+10 plants')),
    h('div', { class: 'row s' }, h('label', {}, 'Layout'), (() => { const s = h('select', { onchange: e => { dc.mode = e.target.value; } }); for (const [k, l] of Object.entries({ random: 'Random', even: 'Even spread', clumps: 'Clumps', back: 'Along the back', edges: 'Around the edges' })) s.append(h('option', { value: k, selected: dc.mode === k }, l)); return s; })()), h('button', { onclick: () => self.scatter(dc.mode) }, 'Re-scatter all plants'));
};
V8.thin = function (f) { const App = A.App, P = this.plantsOf().sort(() => Math.random() - .5), n = Math.round(P.length * f); for (let i = 0; i < n; i++) A.App.scene.removeDecor(P[i]); App.afterDecor(); App.toast('Removed ' + n + ' plants'); };
V8.addPlants = async function (n) { const App = A.App, L = App.lib.items.filter(i => i.cat === 'plants'); if (!L.length) return; for (let i = 0; i < n; i++) { const it = pick(L); const p = this.scatterPoint(); await App.addDecor({ key: it.key, x: p.x, z: p.z, s: (App.sizeFactor ? App.sizeFactor(it) : 1) * rr(.85, 1.15) }, true); } App.afterDecor(); };
V8.scatterPoint = function () { const t = A.App.tank; for (let i = 0; i < 30; i++) { const x = rr(-t.A * .46, t.A * .46), z = rr(-t.B * .46, t.B * .46); if (t.inside(x, t.groundY(x, z) + 3, z, 2)) return { x, z }; } return { x: 0, z: 0 }; };
/* cap on add */
const oe = V8.extras.bind(V8); V8.extras = function () { oe(); const App = A.App, self = this, oa = App.addDecor.bind(App); App.addDecor = async function (spec, quiet) { const rec = await oa(spec, quiet); if (rec && App.S.dc && App.S.dc.cap) self.capPlant(rec); return rec; }; };
/* ------------------------------------------------ random buttons + surprise with the single habitat */
V8.randFish = function () { const App = A.App, L = App.lib.items.filter(i => i.cat === 'fish'); if (!L.length) return App.toast('No fish models'); const it = pick(L); App.addStock(it.id, 1); App.toast('Added ' + it.label); };
V8.randProp = async function () { const App = A.App, L = App.lib.items.filter(i => i.cat !== 'fish' && i.cat !== 'custom'); if (!L.length) return; const it = pick(L); await App.addItem(it, 1); App.toast('Added ' + it.label); };
V8.surprise = async function () {
  const App = A.App, S = App.S; if (this.busy) return; this.busy = true; App.toast('Surprise!');
  try { await App.applyHabitat(pick(Object.keys(A.HABITATS))); const shapes = Object.keys(A.SHAPES).filter(k => A.SHAPES[k].dims), sh = pick(shapes), d = A.SHAPES[sh].dims, k = rr(.8, 1.5); S.shape = sh; S.w = Math.round(d[0] * k); S.h = Math.round(d[1] * k); S.d = Math.round(d[2] * k); S.room = pick(Object.keys(A.ROOMS)); S.env = pick(Object.keys(A.ENVS).filter(e => e !== 'custom' && e !== 'photo')); S.sat = rr(1, 1.5);
    App.rebuildTank(true); const lib = App.lib, fish = lib.items.filter(i => i.cat === 'fish'), decor = lib.items.filter(i => i.cat !== 'fish' && i.cat !== 'custom'), t = App.tank;
    for (const f of [...fish].sort(() => Math.random() - .5).slice(0, 2 + (Math.random() * 3 | 0))) App.addStock(f.id, 1 + (Math.random() * 4 | 0));
    for (const d2 of [...decor].sort(() => Math.random() - .5).slice(0, 5 + (Math.random() * 8 | 0))) { const p = this.scatterPoint(); await App.addDecor({ key: d2.key, x: p.x, z: p.z, s: (App.sizeFactor ? App.sizeFactor(d2) : 1) * rr(.8, 1.3) }, true); }
    App.afterDecor(); App.scene.fit(); App.dirty(); this.saveBtn(); } catch (e) { A.fail(e); } this.busy = false;
};

/* ================= v9.1 additions ================= */
V8.hunters = function () { const L = A.App.sim.agents.filter(a => !a.dead && a.kind === 'swimmer' && !(this.mv && this.mv.ag === a)), pr = L.filter(a => a.prof.predator); if (pr.length) return pr; const big = [...L].sort((a, b) => b.len - a.len).slice(0, Math.max(1, Math.ceil(L.length / 4))); return big.filter(a => a.len >= 18); };
V8.focus = function (a, msg, force) {
  const App = A.App; if (!a) return; if (App.S.cam === 'free') { if (!force) return; App.selAgent = a; App.setCam('follow'); }
  this.decorFollow = null; App.followId = a.id; App.selAgent = a; App.rigT = 0; App.rigFresh = true; App.sel = { type: 'fish', agent: a, entry: a.entry }; App.emit('selection', App.sel); if (msg) App.toast('🎬 ' + msg);
};
const angd = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
V8.preyTick = function (dt) {
  const App = A.App, S = App.S, sc = App.scene, t = App.tank, sim = App.sim; if (App.loaded === false) return; const P = this.prey, hs = this.hunters(), m = this._m = this._m || {};
  this.preyT -= dt; if (S.prey && this.preyT <= 0) { this.preyT = rr(40, 80); if (hs.length && P.length < 4) this.spawnPrey(); }
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.t += dt; p.born += dt; p.g.scale.setScalar(Math.min(1, Math.max(.01, p.born))); let fx = 0, fz = 0, fy = 0, fear = 0, hsp = 0;
    for (const a of hs) { const dx = p.x - a.x, dy = p.y - a.y, dz = p.z - a.z, R = a.len * 3.5, d2 = dx * dx + dy * dy + dz * dz; if (d2 < R * R) { const d = Math.sqrt(d2) + .01, w = 1 - d / R; fx += dx / d * w; fz += dz / d * w; fy += dy / d * w; fear = Math.max(fear, w); hsp = Math.max(hsp, a.speed || 0); } }
    p.wd = (p.wd === undefined ? p.yaw : p.wd) + Math.sin(p.t * .5 + i * 1.7) * .6 * dt; let hd = fear > .05 ? Math.atan2(fx, fz) : p.wd;
    const lx = p.x + Math.sin(p.yaw) * p.len * 5, lz = p.z + Math.cos(p.yaw) * p.len * 5; if (!t.inside(lx, p.y, lz, p.len)) { const c = Math.atan2(-p.x, -p.z); hd = c; p.wd = c; }
    const rate = fear > .05 ? 7 : 2.2; p.yaw += Math.max(-rate * dt, Math.min(rate * dt, angd(hd, p.yaw)));
    const sp = p.kind === 'minnow' ? (fear > .05 ? Math.max(14, hsp * .9) : 6) : (fear > .05 ? 1.5 : .8); let nx = p.x + Math.sin(p.yaw) * sp * dt, nz = p.z + Math.cos(p.yaw) * sp * dt; const q = { x: nx, z: nz }; t.clampPoint(q, p.len, 0); p.x = q.x; p.z = q.z;
    const gy = t.groundY(p.x, p.z); if (p.kind === 'minnow') { const ty = Math.min(Math.max(p.y + fy * 10, gy + 5), t.waterY * .85); p.y += (ty - p.y) * Math.min(1, dt * 2); } else p.y = gy + p.len * .3;
    p.g.position.set(p.x, p.y, p.z); p.g.rotation.y = p.yaw;
    let eaten = false; for (const a of hs) { sim.mouth(a, m); const dx = p.x - m.x, dy = p.y - m.y, dz = p.z - m.z, r = a.len * .3 + p.len * .6; if (a.len > p.len * 1.8 && dx * dx + dy * dy + dz * dz < r * r) { eaten = true; a.xHuntT = 0; break; } }
    if (eaten) { sc.fishG.remove(p.g); p.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); P.splice(i, 1); sc.burst && sc.burst(p.x, p.y, p.z, p.len); this.bloodAt(p.x, p.y, p.z, p.len); }
  }
  for (const a of hs) { a.xHuntT = (a.xHuntT || 0) - dt; if (!P.length) continue; const R = a.xHuntT > 0 ? 1e9 : a.len * 8; let best = null, bd = R * R; for (const p of P) { if (a.len <= p.len * 1.8) continue; const d = (p.x - a.x) ** 2 + (p.y - a.y) ** 2 + (p.z - a.z) ** 2; if (d < bd) { bd = d; best = p; } } if (best) { a.goal = { x: best.x, y: best.y, z: best.z }; a.retarget = 1; a.state = 'swim'; a.speed = Math.max(a.speed, (a.speedVar || 1) * a.len * 1.2); } }
  for (let i = this.blood.length - 1; i >= 0; i--) { const b = this.blood[i]; b.t += dt; const k = b.t / 4; b.s.scale.setScalar(b.r * (1 + k * 2.4)); b.s.material.opacity = Math.max(0, .75 * (1 - k)); b.s.position.y += dt * 1.5; if (k >= 1) { sc.fishG.remove(b.s); b.s.material.dispose(); this.blood.splice(i, 1); } }
};
V8.event = function (manual) { this._man = !!manual; const want = null;
  const App = A.App, sim = App.sim, sc = App.scene, t = App.tank, fish = sim.agents.filter(a => !a.dead && a.kind === 'swimmer'); if (fish.length < 1) { App.toast('Events need fish in the tank'); return false; }
  const hs = this.hunters(), balls = sc.decor.filter(d => this.isBall(d)), poles = sc.decor.filter(d => /pole|post|stick|bamboo|trunk|log|branch|root|column|pillar|reed|kelp|wood|plant|grass/i.test(d.item.key + ' ' + (d.item.label || '')) && d.obj && new THREE.Box3().setFromObject(d.obj).getSize(new THREE.Vector3()).y > 10), plants = sc.decor.filter(d => d.sway !== undefined);
  const ok = [];
  if (hs.length) ok.push('hunt', 'hunt'); if (balls.length) ok.push('ball'); if (poles.length) ok.push('circle'); if (fish.length > 1) ok.push('chase'); if (hs.length && plants.length && fish.some(f => f.len < 14 && !hs.includes(f))) ok.push('hide');
  const order = [...new Set(ok.sort(() => Math.random() - .5))]; if (want) order.unshift(want);
  for (const kind of order) { if (this.runEvent(kind, fish, hs, balls, poles, plants)) return true; }
  App.toast('No event could start — try adding a big fish, a pole-like plant or a ball'); return false;
};
V8.runEvent = function (kind, fish, hs, balls, poles, plants) {
  const App = A.App, t = App.tank;
  if (kind === 'hunt') { if (!hs.length) return false; const p = pick(hs), cp = Math.cos(p.pitch), d = Math.max(p.len * 4.5, 40); let n = 0; for (let i = 0; i < 3 + (Math.random() * 3 | 0); i++) { const q = { x: p.x + Math.sin(p.yaw) * cp * d + rr(-10, 10), z: p.z + Math.cos(p.yaw) * cp * d + rr(-10, 10) }; t.clampPoint(q, 4, 0); const y = Math.min(Math.max(p.y + rr(-6, 6), t.groundY(q.x, q.z) + 6), t.waterY * .85); if (this.spawnPrey('minnow', { x: q.x, y, z: q.z }, Math.min(10, Math.max(4, p.len * rr(.12, .22))))) n++; } if (!n) return false; p.xHuntT = 25; this.focus(p, 'Hunt!', this._man); return true; }
  if (kind === 'ball') { if (!balls.length) return false; const b = pick(balls), pool = fish.filter(f => f.len < 70), a = pick(pool.length ? pool : fish); a.xCur = { rec: b, t: 26 }; this.focus(a, 'Ball play', this._man); return true; }
  if (kind === 'circle') { if (!poles.length) return false; const d = pick(poles), bb = new THREE.Box3().setFromObject(d.obj), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), crew = [...fish].filter(f => f.len < 50).sort(() => Math.random() - .5).slice(0, 1 + (Math.random() * 3 | 0)); if (!crew.length) return false; const dir = Math.random() < .5 ? 1 : -1; crew.forEach((a, i) => { a.xOrb = { cx: c.x, cz: c.z, ang: rr(0, 6.28), dir, rad: Math.max(sz.x, sz.z) * .5 + a.len * .9, w: Math.min(1.6, 30 / (a.len + 10)), y0: bb.min.y + a.len * .6, y1: bb.max.y - a.len * .3, t: 20, ph: i }; }); this.focus(crew[0], 'Circling', this._man); return true; }
  if (kind === 'chase') { if (fish.length < 2) return false; const s = [...fish].sort((a, b) => b.len - a.len), big = pick(s.slice(0, Math.max(1, Math.ceil(s.length / 3)))), sm = fish.filter(f => f !== big && f.len < big.len * .85), tg = sm.length ? pick(sm) : pick(fish.filter(f => f !== big)); big.xChase = { tgt: tg, t: 16 }; tg.xFlee = { from: big, t: 16 }; this.focus(big, 'Chase!', this._man); return true; }
  if (kind === 'hide') { if (!hs.length) return false; const p = pick(hs), sm = fish.filter(f => f.len < 14 && !hs.includes(f)); if (!sm.length) return false; const v = pick(sm); p.xChase = { tgt: v, t: 12 }; v.xFlee = { from: p, t: 12 }; this.focus(v, 'Hide!', this._man); return true; }
  return false;
};
/* ---- decor distribution ---- */
V8.regionFn = function (mode, clear) {
  const t = A.App.tank, hx = t.A * .46, hz = t.B * .46, M = { whole: () => true, center: (u, v) => Math.hypot(u, v) < .5, ring: (u, v) => Math.max(Math.abs(u), Math.abs(v)) > .55, left: u => u < -.1, right: u => u > .1, back: (u, v) => v < -.15, front: (u, v) => v > .15, corners: (u, v) => Math.abs(u) > .55 && Math.abs(v) > .55, edges: (u, v) => Math.max(Math.abs(u), Math.abs(v)) > .72, lane: u => Math.abs(u) > .25 }[mode] || (() => true);
  return { fits: (x, z) => { const u = x / hx, v = z / hz; return M(u, v) && Math.hypot(u, v) >= clear; }, sample: (avoid) => { let best = null, bd = -1; for (let k = 0; k < (avoid ? 10 : 1); k++) { for (let i = 0; i < 40; i++) { const x = rr(-hx, hx), z = rr(-hz, hz); if (!this.fits_(M, clear, x / hx, z / hz) || !t.inside(x, t.groundY(x, z) + 3, z, 2)) continue; if (!avoid) return { x, z }; let md = 1e9; for (const d of avoid) { const q = (d.it.x - x) ** 2 + (d.it.z - z) ** 2; if (q < md) md = q; } if (md > bd) { bd = md; best = { x, z }; } break; } } return best; } };
};
V8.fits_ = (M, clear, u, v) => M(u, v) && Math.hypot(u, v) >= clear;
V8.catOf = function (c) { return A.App.scene.decor.filter(d => c === 'all' ? d.item.cat !== 'fish' : d.item.cat === c); };
V8.spread = function (c, mode, clear) { const App = A.App, R = this.regionFn(mode, clear), L = this.catOf(c); let n = 0; for (const d of L) { const p = R.sample(); if (!p) continue; d.it.x = p.x; d.it.z = p.z; App.scene.placeDecor(d); this.capPlant(d); n++; } App.afterDecor(); App.toast('Spread ' + n + ' items'); };
V8.fillGaps = async function (c, mode, clear, count) {
  const App = A.App, R = this.regionFn(mode, clear), tpl = this.catOf(c); if (!tpl.length) return App.toast('Place at least one item of that type first — new ones copy its size and style'); let n = 0; const all = App.scene.decor.slice();
  for (let i = 0; i < count; i++) { const T = pick(tpl), p = R.sample(all); if (!p) continue; const rec = await App.addDecor({ key: T.item.key, x: p.x, z: p.z, s: T.it.s * rr(.8, 1.2), tint: T.it.tint, ry: rr(0, 6.28) }, true); if (rec) { this.capPlant(rec); all.push(rec); n++; } }
  App.afterDecor(); App.toast('Added ' + n + ' items in empty areas');
};
V8.shrinkOutside = function (c, mode, clear, pct) { const App = A.App, R = this.regionFn(mode, clear); let n = 0; for (const d of this.catOf(c)) { if (R.fits(d.it.x, d.it.z)) continue; d.it.s *= pct / 100; App.scene.placeDecor(d); n++; } App.afterDecor(); App.toast('Scaled ' + n + ' items outside the zone to ' + pct + '%'); };
V8.removeOutside = function (c, mode, clear) { const App = A.App, R = this.regionFn(mode, clear); let n = 0; for (const d of this.catOf(c).slice()) { if (R.fits(d.it.x, d.it.z)) continue; App.scene.removeDecor(d); n++; } App.afterDecor(); App.toast('Removed ' + n + ' items outside the zone'); };
V8.emptyReport = function () { const App = A.App, t = App.tank, N = 10, g = new Set(); for (const d of App.scene.decor) { const u = Math.floor((d.it.x / (t.A * 1.84) + .5) * N), v = Math.floor((d.it.z / (t.B * 1.84) + .5) * N); g.add(u + ',' + v); } let tot = 0, ok = 0; for (let u = 0; u < N; u++) for (let v = 0; v < N; v++) { const x = (u + .5) / N - .5, z = (v + .5) / N - .5; if (!t.inside(x * t.A * 1.84, t.groundY(x * t.A * 1.84, z * t.B * 1.84) + 3, z * t.B * 1.84, 2)) continue; tot++; if (g.has(u + ',' + v)) ok++; } App.toast('Floor coverage: ' + Math.round(ok / Math.max(1, tot) * 100) + '% of ' + tot + ' zones have decor'); };
V8.decorPanel = function (P) {
  const App = A.App, S = App.S, dc = S.dc, self = this; dc.cat = dc.cat || 'plants'; dc.region = dc.region || 'whole'; dc.clear = dc.clear || 0; dc.count = dc.count || 20; dc.shrink = dc.shrink || 50;
  const num = (l, k, ph) => h('div', { class: 'row s' }, h('label', {}, l), h('input', { type: 'number', min: 0, step: 1, value: dc[k] || '', placeholder: ph, style: 'width:90px', onchange: e => { dc[k] = Math.max(0, +e.target.value || 0); App.dirty(); } }));
  const sel = (l, k, o) => h('div', { class: 'row s' }, h('label', {}, l), (() => { const s = h('select', { onchange: e => { dc[k] = k === 'clear' ? +e.target.value : e.target.value; App.dirty(); } }); for (const [v, t] of Object.entries(o)) s.append(h('option', { value: v, selected: String(dc[k]) === String(v) }, t)); return s; })());
  const cats = { plants: 'Plants', corals: 'Corals', rocks: 'Rocks', wood: 'Wood / roots', props: 'Props', all: 'Everything' }, have = new Set(App.scene.decor.map(d => d.item.cat)); for (const c of have) if (!cats[c]) cats[c] = c;
  P.append(h('h3', {}, 'Plant height limits'), num('Max plant height cm', 'maxH', 'off'), num('Min plant height cm', 'minH', 'off'), h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!dc.cap, onchange: e => { dc.cap = e.target.checked; App.dirty(); } }), ' Apply limits to every new plant'),
    h('div', { class: 'g2' }, h('button', { onclick: () => { for (const d of self.plantsOf()) self.capPlant(d); App.afterDecor(); App.toast('Heights limited'); } }, 'Apply to all plants'), h('button', { onclick: () => { const L = self.plantsOf(); if (!L.length) return; const hs = L.map(d => self.hOf(d)); App.toast('Plants: ' + L.length + ' · tallest ' + Math.max(...hs).toFixed(0) + ' cm · avg ' + (hs.reduce((a, b) => a + b, 0) / hs.length).toFixed(0) + ' cm'); } }, 'Measure plants')),
    h('div', { class: 'g3' }, h('button', { onclick: () => { for (const d of self.catOf(dc.cat)) { d.it.s *= .8; App.scene.placeDecor(d); } App.afterDecor(); } }, 'Selected type ×0.8'), h('button', { onclick: () => { for (const d of self.catOf(dc.cat)) { d.it.s *= 1.25; App.scene.placeDecor(d); } App.afterDecor(); } }, 'Selected type ×1.25'), h('button', { onclick: () => { for (const d of self.catOf(dc.cat)) { d.it.s *= rr(.7, 1.3); App.scene.placeDecor(d); } App.afterDecor(); } }, 'Randomise sizes')),
    h('h3', {}, 'Distribution'), h('div', { class: 'note' }, 'Choose a type and a zone, then fill empty areas with matching items, spread what you have, or shrink / remove what sits outside the zone.'),
    sel('Type', 'cat', cats), sel('Zone', 'region', { whole: 'Whole floor', center: 'Centre', ring: 'Outer ring', left: 'Left half', right: 'Right half', back: 'Back', front: 'Front', corners: 'Corners only', edges: 'Edges only', lane: 'Both sides (open centre lane)' }),
    sel('Keep clear (open water in the middle)', 'clear', { 0: 'None', .2: 'Small', .4: 'Medium', .6: 'Large', .8: 'Huge' }), num('How many to add', 'count', '20'),
    h('button', { class: 'pri', onclick: () => self.fillGaps(dc.cat, dc.region, dc.clear, dc.count) }, '➕ Fill empty areas with matching items'),
    h('div', { class: 'g2' }, h('button', { onclick: () => self.spread(dc.cat, dc.region, dc.clear) }, 'Spread existing over zone'), h('button', { onclick: () => self.emptyReport() }, 'Show floor coverage')),
    num('Shrink outside zone to %', 'shrink', '50'), h('div', { class: 'g2' }, h('button', { onclick: () => self.shrinkOutside(dc.cat, dc.region, dc.clear, dc.shrink) }, 'Shrink outside zone'), h('button', { class: 'dng', onclick: () => self.removeOutside(dc.cat, dc.region, dc.clear) }, 'Remove outside zone')),
    h('div', { class: 'g3' }, h('button', { onclick: () => self.thin(.25) }, 'Thin plants 25%'), h('button', { onclick: () => self.thin(.5) }, 'Thin plants 50%'), h('button', { onclick: () => self.addPlants(10) }, '+10 plants')));
};
/* ---- slider number boxes: min / value / max for every slider ---- */
V8.enhance = function () {
  const st = document.createElement('style'); st.textContent = '#L{width:calc(var(--w) + 80px)!important}#R{width:370px!important}.row{grid-template-columns:minmax(64px,.9fr) 1.9fr auto!important}.sl{display:flex;gap:3px;align-items:center;min-width:0}.sl input[type=range]{flex:1;min-width:30px}.sl .mm,.vn{background:#0b1620;color:#cfe;border:1px solid #2a4a5a;border-radius:4px;font-size:10px;padding:1px 2px;text-align:center;-moz-appearance:textfield}.sl .mm{width:36px;color:#7fa}.vn{width:56px;font-size:11px}input[type=number]::-webkit-inner-spin-button,input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}input[type=number]{-moz-appearance:textfield}.sl .pm{width:20px;height:20px;padding:0;line-height:1;font-size:15px;border-radius:5px;flex:none;cursor:pointer}'; document.head.append(st);
  let store = {}; try { store = JSON.parse(localStorage.getItem('aq.rng') || '{}'); } catch (e) { }
  const save = () => { try { localStorage.setItem('aq.rng', JSON.stringify(store)); } catch (e) { } };
  const nb = (v, c, fn) => { const i = h('input', { type: 'number', step: 'any', value: v, class: c }); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }); i.addEventListener('change', () => { const x = parseFloat(i.value); if (!isNaN(x)) fn(x); }); return i; };
  const proc = inp => {
    if (inp.dataset.enh || inp.closest('.sl')) return; inp.dataset.enh = 1; const row = inp.parentNode; if (!row) return; const lab = row.querySelector('label'), key = lab ? lab.textContent.trim() : ''; const out = row.querySelector('output');
    if (key && store[key]) { const [a, b] = store[key]; if (a < +inp.min) inp.min = a; if (b > +inp.max) inp.max = b; }
    const sl = h('span', { class: 'sl' }); inp.before(sl); const setVal = x => { if (x > +inp.max) inp.max = x; if (x < +inp.min) inp.min = x; if (+inp.step > .001 && Math.abs(x / +inp.step - Math.round(x / +inp.step)) > 1e-6) inp.step = '0.001'; inp.value = x; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); mn.value = inp.min; mx.value = inp.max; };
    const mn = nb(inp.min, 'mm', x => { inp.min = x; if (key) { store[key] = [+inp.min, +inp.max]; save(); } }), mx = nb(inp.max, 'mm', x => { inp.max = x; if (key) { store[key] = [+inp.min, +inp.max]; save(); } }), vn = nb(inp.value, 'vn', setVal); mn.title = 'slider minimum'; mx.title = 'slider maximum'; vn.title = 'type any value (can go beyond the slider)';
    const stp = () => { const s0 = +inp.step; return s0 > 0 ? Math.max(s0, (+inp.max - +inp.min) / 200) : 1; }, pm = (t, d) => h('button', { class: 'pm', type: 'button', title: (d > 0 ? 'increase' : 'decrease') + ' (Shift = ×10)', onclick: e => { const k = stp() * (e.shiftKey ? 10 : 1); setVal(+((+inp.value + d * k)).toFixed(4)); } }, t);
    sl.append(mn, pm('−', -1), inp, pm('+', 1), mx); if (inp.closest('#sd')) row.style.gridTemplateColumns = '58px 1fr auto'; if (out) { out.style.display = 'none'; out.after(vn); } else row.append(vn);
    const sync = () => { if (document.activeElement !== vn) vn.value = +(+inp.value).toFixed(4); }; inp.addEventListener('input', sync); syncSet.add(sync); sync.inp = inp;
  };
  const syncSet = new Set(); setInterval(() => { if (document.hidden) return; for (const f of syncSet) { if (!f.inp.isConnected) syncSet.delete(f); else if (f.inp.offsetParent) f(); } }, 900);
  let q = false; const run = () => { q = false; for (const i of document.querySelectorAll('#L input[type=range], #R input[type=range], #sd input[type=range]')) proc(i); };
  const mo = new MutationObserver(() => { if (!q) { q = true; requestAnimationFrame(run); } }); for (const id of ['#L', '#R', '#sd']) { const e = document.querySelector(id); if (e) mo.observe(e, { childList: true, subtree: true }); } run();
};
/* ---- saves: time + sorting ---- */
V8.savesPatch = function () {
  const UI = A.UI, of = UI.filesTab.bind(UI);
  UI.filesTab = async function (P) { await of(P); const l = P.querySelector('.lst'); if (!l) return; let info = []; try { info = await (await fetch('/api/saves2')).json(); } catch (e) { return; } const M = new Map(info.map(i => [i.name, i.mtime])), rows = [...l.querySelectorAll('.li')]; if (!rows.length) return;
    let mode = localStorage.getItem('aq.sort') || 'new'; const fmt = t => { const d = new Date(t * 1000); return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); };
    for (const r of rows) { const n = r.querySelector('.n'); if (!n || r.querySelector('.tm')) continue; const t = M.get(n.textContent.replace(/ ·.*$/, '')); r.dataset.t = t || 0; n.after(h('span', { class: 'tm', style: 'font-size:10px;color:#7fa;white-space:nowrap;margin:0 6px' }, t ? fmt(t) : '')); }
    const order = () => { const rs = [...l.querySelectorAll('.li')]; rs.sort((a, b) => mode === 'name' ? a.querySelector('.n').textContent.localeCompare(b.querySelector('.n').textContent) : mode === 'old' ? a.dataset.t - b.dataset.t : b.dataset.t - a.dataset.t); for (const r of rs) l.append(r); };
    const s = h('select', { onchange: e => { mode = e.target.value; localStorage.setItem('aq.sort', mode); order(); } }, h('option', { value: 'new', selected: mode === 'new' }, 'Newest first'), h('option', { value: 'old', selected: mode === 'old' }, 'Oldest first'), h('option', { value: 'name', selected: mode === 'name' }, 'Name A–Z')); l.before(s); order(); };
};
})();
