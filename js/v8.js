/* v8: camera framing, next-fish, see-through plants, move mode, undo/redo, fullscreen, hotkeys, Surprise me, bulk save tools. */
(function () {
const A = window.AQ, $ = q => document.querySelector(q), h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e[a] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(a, v === true ? '' : v); } for (const c of k.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const rr = (a, b) => a + (b - a) * Math.random(), pick = a => a[(Math.random() * a.length) | 0];
const V8 = A.V8 = {
  init() {
    const App = A.App, UI = A.UI, S = App.S, sc = App.scene;
    S.rig = Object.assign({ frame: 'custom', see: false, decor: false, decorEvery: 5 }, S.rig); this.decorFollow = null;
    this.camFeel(); this.followPatch(); this.topbar(); this.history(); this.moveMode(); this.hotkeys(); this.uiPatch(); this.scaleRanges(); this.files(); this.fx(); this.extras();
  },
  /* ------------------------------------------------------------ camera feel */
  camFeel() {
    const ctl = A.App.scene.ctl; ctl.rotateSpeed = .75; ctl.zoomSpeed = .9; ctl.panSpeed = .9; ctl.dampingFactor = .09; ctl.screenSpacePanning = true; ctl.keyPanSpeed = 14;
  },
  /* ------------------------------------------------------------ follow camera */
  FR: { custom: 'Custom (use distance slider)', 1: 'Fish fills the screen (100%)', .75: 'Fish = 3/4 of the screen width', .5: 'Fish = 1/2 of the screen width', .33: 'Fish = 1/3', .25: 'Fish = 1/4', .125: 'Fish = 1/8', .06: 'Fish = 1/16 (wide shot)' },
  followPatch() {
    const App = A.App, sc = App.scene, self = this, orig = App.rigStep.bind(App), origPick = App.rigPick.bind(App);
    App.rigStep = function (dt) {
      const R = this.S.rig; self.tick = (self.tick || 0) + dt;
      /* animated-vegetation interludes */
      const df = self.decorFollow; if (df) { if (df.rec.dead || !sc.decor.includes(df.rec) || (self.tick - df.t0) > Math.max(4, R.every * .6)) { self.decorFollow = null; this.rigFresh = true; } else { self.stepDecor(dt, df); return; } }
      const keep = R.dist, ag = this.sim.agents.find(x => x.id === this.followId);
      if (R.frame && R.frame !== 'custom' && this.S.cam === 'follow') { const hf = 2 * Math.atan(Math.tan(sc.cam.fov * Math.PI / 360) * sc.cam.aspect), f = +R.frame; R.dist = Math.max(.4, 1 / (f * 2 * Math.tan(hf / 2))); }
      try { orig(dt); } finally { R.dist = keep; }
      if (R.see && ag) self.seeThrough(dt, ag); else self.restoreAll(dt);
      if (R.decor && R.auto === false) { /* manual follow: nothing */ }
    };
    App.rigPick = function (a) { const R = this.S.rig; if (R.decor && Math.random() < .22 && self.startDecor()) return; origPick(a); };
    App.rigNext = function (dir = 1) {
      const live = this.sim.agents.filter(x => !x.dead).sort((a, b) => a.id - b.id); if (!live.length) return; let i = live.findIndex(x => x.id === this.followId); if (i < 0 && this.selAgent) i = live.indexOf(this.selAgent); i = (i + dir + live.length * 4) % live.length; const ag = live[i]; self.decorFollow = null;
      if (this.S.cam === 'free') { this.selAgent = ag; this.setCam('follow'); }
      this.followId = ag.id; this.selAgent = ag; this.rigT = 0; this.rigFresh = true; this.sel = { type: 'fish', agent: ag, entry: ag.entry }; this.emit('selection', this.sel); this.toast(A.pretty ? A.pretty(ag.key) : ag.key);
    };
  },
  startDecor() {
    const App = A.App, sc = App.scene, c = sc.decor.filter(d => d.item && d.item.src !== 'x' && d.sway !== undefined && /anemone|coral|kelp|plume|tube|sea|fan|weed|grass|reed|plant|frond|polyp|flower/i.test(d.item.key + d.item.label) || (d.obj.userData.mixer));
    if (!c.length) return false; this.decorFollow = { rec: pick(c), t0: this.tick || 0, a: Math.random() * 6.28 }; App.rigFresh = true; App.followId = App.followId; return true;
  },
  stepDecor(dt, df) {
    const App = A.App, sc = App.scene, cam = sc.cam, ctl = sc.ctl, o = df.rec.obj, bb = new THREE.Box3().setFromObject(o), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), r = Math.max(sz.x, sz.y, sz.z, 6);
    const hf = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect), dist = r * .6 / Math.tan(hf / 2) + r * .6, a = df.a + (this.tick - df.t0) * .12;
    const P = new THREE.Vector3(c.x + Math.sin(a) * dist, c.y + r * .15, c.z + Math.cos(a) * dist), k = App.rigFresh ? 1 : 1 - Math.exp(-dt * 2.5); App.rigFresh = false;
    ctl.enabled = false; cam.position.lerp(P, k); App.rigLook = App.rigLook || c.clone(); App.rigLook.lerp(c, k); ctl.target.copy(App.rigLook); cam.lookAt(App.rigLook);
  },
  /* ------------------------------------------------------------ see-through vegetation */
  seeThrough(dt, ag) {
    const App = A.App, sc = App.scene, cam = sc.cam; this._rc = this._rc || new THREE.Raycaster(); this._acc = (this._acc || 0) + dt; this.fade = this.fade || new Map();
    if (this._acc > .2) {
      this._acc = 0; const rc = this._rc, from = cam.position, L = ag.len, pts = [[0, 0, 0], [.3, 0, 0], [-.3, 0, 0], [0, .25, 0], [0, -.2, 0]], cnt = new Map();
      const cand = sc.decor.filter(d => d.sway !== undefined && d.mats.length); const objs = cand.map(d => d.obj);
      const up = new THREE.Vector3(0, 1, 0), dir0 = new THREE.Vector3(ag.x, ag.y, ag.z).sub(from), side = new THREE.Vector3().crossVectors(dir0, up).normalize();
      for (const p of pts) { const to = new THREE.Vector3(ag.x, ag.y, ag.z).addScaledVector(side, p[0] * L).addScaledVector(up, p[1] * L), dir = to.clone().sub(from), dist = dir.length(); rc.set(from, dir.normalize()); rc.far = Math.max(0, dist - L * .3); const hits = rc.intersectObjects(objs, true), seen = new Set(); for (const hh of hits) { let o = hh.object; while (o && !o.userData.rec) o = o.parent; if (o && !seen.has(o.userData.rec)) { seen.add(o.userData.rec); cnt.set(o.userData.rec, (cnt.get(o.userData.rec) || 0) + 1); } } }
      for (const [rec, n] of cnt) if (n >= 3 && !this.fade.has(rec)) this.fade.set(rec, { v: 1, goal: .12 });
      for (const [rec, f] of this.fade) f.goal = cnt.get(rec) >= 3 ? .12 : 1;
    }
    this.applyFade(dt);
  },
  applyFade(dt) {
    for (const [rec, f] of this.fade || []) {
      f.v += (f.goal - f.v) * Math.min(1, dt * 5); const done = f.goal === 1 && f.v > .985; if (done) f.v = 1;
      for (const m of rec.mats) { if (!m.userData.o0) m.userData.o0 = { t: m.transparent, o: m.opacity, w: m.depthWrite }; const o0 = m.userData.o0, tr = f.v < 1 ? true : o0.t; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = o0.o * f.v; m.depthWrite = f.v < 1 ? false : o0.w; }
      if (done) this.fade.delete(rec);
    }
  },
  restoreAll(dt) { if (this.fade && this.fade.size) { for (const f of this.fade.values()) f.goal = 1; this.applyFade(dt || .05); } },
  /* ------------------------------------------------------------ top bar */
  topbar() {
    const App = A.App, top = $('#top'), fol = $('#bfol'), hide = [...top.querySelectorAll('button')].find(b => /Hide UI/.test(b.textContent));
    const nx = h('button', { id: 'bnext', title: 'Next fish (N)', onclick: () => App.rigNext(1) }, 'Next fish (N)'); fol.after(nx);
    this.bUndo = h('button', { id: 'bundo', title: 'Undo (Ctrl+Z)', onclick: () => this.undo() }, '↶'); this.bRedo = h('button', { id: 'bredo', title: 'Redo (Ctrl+Y)', onclick: () => this.redo() }, '↷');
    const fs = h('button', { id: 'bfs', title: 'Fullscreen (F11)', onclick: () => this.fullscreen() }, '⛶ Fullscreen');
    hide.before(this.bUndo, this.bRedo, fs); this.syncUndo();
    const sur = h('button', { id: 'bsur', title: 'Surprise me (K)', onclick: () => this.surprise() }, '🎲 Surprise me'); nx.after(sur);
    const mv = h('button', { id: 'bmove', title: 'Move selected (M)', style: 'display:none', onclick: () => this.startMove() }, 'Move (M)'); sur.after(mv); App.on('selection', s => { mv.style.display = s ? '' : 'none'; });
    this.screensaver = h('button', { title: 'Screensaver (Z)', onclick: () => this.saver() }, 'Screensaver (Z)'); fs.after(this.screensaver);
  },
  fullscreen(on) { const d = document; try { if (d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen(); } catch (e) { A.App.toast('Fullscreen blocked by the browser'); } },
  saver() {
    const App = A.App, R = App.S.rig; if (!document.fullscreenElement) this.fullscreen(); document.body.classList.add('zen'); R.auto = true; R.decor = true; R.see = true; if (R.frame === 'custom') R.frame = '.25'; if (App.S.cam === 'free') App.setCam('follow'); R.randAngle = true; App.toast('Screensaver: Esc to exit');
  },
  /* ------------------------------------------------------------ undo / redo */
  history() {
    const App = A.App, H = this.H = { stack: [], i: -1, busy: false }; const snap = () => { const st = App.state(); st.schools = st.schools; return JSON.stringify(st); };
    setTimeout(() => { H.stack = [snap()]; H.i = 0; }, 1500); const od = App.dirty.bind(App);
    App.dirty = () => { od(); if (H.busy) return; clearTimeout(H._t); H._t = setTimeout(() => { if (H.busy || H.i < 0) return; const s = snap(); if (s === H.stack[H.i]) return; H.stack = H.stack.slice(0, H.i + 1); H.stack.push(s); if (H.stack.length > 40) H.stack.shift(); H.i = H.stack.length - 1; this.syncUndo(); }, 500); };
  },
  syncUndo() { const H = this.H; if (!H || !this.bUndo) return; this.bUndo.disabled = H.i <= 0; this.bRedo.disabled = H.i >= H.stack.length - 1; this.bUndo.style.opacity = this.bUndo.disabled ? .4 : 1; this.bRedo.style.opacity = this.bRedo.disabled ? .4 : 1; },
  async goto(i) {
    const H = this.H, App = A.App; if (H.busy || i < 0 || i >= H.stack.length) return; H.busy = true; clearTimeout(H._t); const st = JSON.parse(H.stack[i]); const cur = H.stack[H.i] ? JSON.parse(H.stack[H.i]) : null;
    st._keep = !!cur && JSON.stringify(cur.schools) === JSON.stringify(st.schools); const cp = A.App.scene.cam.position.clone(), tg = A.App.scene.ctl.target.clone(), cm = App.S.cam;
    try { await App.loadState(st); } catch (e) { A.fail(e); } A.App.scene.cam.position.copy(cp); A.App.scene.ctl.target.copy(tg); H.i = i; H.busy = false; this.syncUndo(); App.toast(i < H.stack.length ? 'History ' + (i + 1) + '/' + H.stack.length : '');
  },
  undo() { if (this.H.i > 0) this.goto(this.H.i - 1); else A.App.toast('Nothing to undo'); }, redo() { if (this.H.i < this.H.stack.length - 1) this.goto(this.H.i + 1); else A.App.toast('Nothing to redo'); },
  /* ------------------------------------------------------------ move mode */
  moveMode() {
    const App = A.App, sc = App.scene, cv = App.cv, self = this; let lp = null, ctlWas = true;
    const clearLp = () => { if (lp) { clearTimeout(lp.t); lp = null; } };
    cv.addEventListener('pointerdown', e => { if (self.mv) { if (e.button === 0 && !self.mv.arm) { e.stopImmediatePropagation(); e.preventDefault(); self.endMove(true); } return; } if (e.button !== 0 || App.placing || (App.paint && App.paint.on)) return;
      const hit = sc.pick(e, cv); if (!hit || !(hit.kind === 'decor' || (hit.kind === 'fish' && hit.agent))) return; lp = { x: e.clientX, y: e.clientY, hit, t: setTimeout(() => { const l = lp; lp = null; if (l) { self.startMove(l.hit); } }, 450) }; }, true);
    addEventListener('pointermove', e => { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 6) clearLp(); if (self.mv) self.moveTo(e); }, true);
    addEventListener('pointerup', e => { clearLp(); if (self.mv && self.mv.arm) { self.mv.arm = false; e.stopImmediatePropagation(); } }, true);
    cv.addEventListener('wheel', e => { const m = self.mv; if (!m) return; e.preventDefault(); e.stopImmediatePropagation(); const k = (e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? 4 : 1); if (m.kind === 'decor') { m.rec.it.lift = (m.rec.it.lift || 0) + k * 3; sc.placeDecor(m.rec); } else m.y += k * Math.max(2, m.ag.len * .12); }, { capture: true, passive: false });
    this.sim_wrap();
  },
  sim_wrap() {
    const App = A.App, os = App.sim.step.bind(App.sim), self = this;
    App.sim.step = function (dt) { os(dt); const m = self.mv; if (m && m.kind === 'fish' && m.pos) { const a = m.ag; a.x = m.pos.x; a.y = m.y; a.z = m.pos.z; a.speed = 0; } self.separate(dt); };
  },
  startMove(hit) {
    const App = A.App, sc = App.scene; if (this.mv) return; let kind, rec, ag;
    if (hit) { if (hit.kind === 'decor') { kind = 'decor'; rec = hit.rec; App.select({ type: 'decor', rec }); } else { kind = 'fish'; ag = hit.agent; App.select({ type: 'fish', agent: ag, entry: ag.entry }); } }
    else if (App.sel) { if (App.sel.type === 'decor') { kind = 'decor'; rec = App.sel.rec; } else { kind = 'fish'; ag = App.sel.agent; } } else return;
    this.ctlWas = sc.ctl.enabled; sc.ctl.enabled = false; this.mv = { kind, rec, ag, arm: !!hit, y: ag ? ag.y : 0, pos: ag ? { x: ag.x, z: ag.z } : null, orig: kind === 'decor' ? { x: rec.it.x, z: rec.it.z, lift: rec.it.lift || 0 } : { x: ag.x, y: ag.y, z: ag.z } };
    document.body.classList.add('moving'); App.toast('Move mode: slide the mouse, wheel = height, click = place, Esc = cancel');
  },
  moveTo(e) {
    const App = A.App, sc = App.scene, m = this.mv; if (m.kind === 'decor') { const p = sc.floorPoint(e, App.cv); if (p) { m.rec.it.x = p.x; m.rec.it.z = p.z; sc.placeDecor(m.rec); sc.select(m.rec); App.emit('selmove'); } return; }
    const r = App.cv.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), rc = new THREE.Raycaster(); rc.setFromCamera(v, sc.cam); const pt = new THREE.Vector3();
    if (rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -m.y), pt)) { const t = App.tank; if (!t.inside || t.inside(pt.x, m.y, pt.z, m.ag.len * .3) || true) m.pos = { x: pt.x, z: pt.z }; }
  },
  endMove(ok) {
    const App = A.App, sc = App.scene, m = this.mv; if (!m) return; this.mv = null; sc.ctl.enabled = this.ctlWas !== false; document.body.classList.remove('moving');
    if (!ok) { if (m.kind === 'decor') { Object.assign(m.rec.it, { x: m.orig.x, z: m.orig.z, lift: m.orig.lift }); sc.placeDecor(m.rec); } else { Object.assign(m.ag, m.orig); } }
    if (m.kind === 'decor') App.afterDecor(); else { m.ag.goal = { x: m.ag.x, y: m.ag.y, z: m.ag.z }; m.ag.retarget = 0; App.dirty(); }
  },
  /* ------------------------------------------------------------ scale ranges + inspector */
  scaleRanges() {
    const UI = A.UI, App = A.App, oi = UI.inspect.bind(UI), self = this;
    UI.inspect = function (s) {
      oi(s); if (!s) return; const P = $('#R'); if (!P) return;
      for (const row of P.querySelectorAll('.row')) { const l = row.querySelector('label'), i = row.querySelector('input[type=range]'); if (!l || !i) continue; const t = l.textContent; if (/^Size/.test(t)) { i.max = s.type === 'decor' ? 40 : 25; i.step = s.type === 'decor' ? .05 : .05; } if (/^Height cm/.test(t)) { i.max = 600; i.min = -50; } }
      const g = [...P.querySelectorAll('button')].find(b => /Duplicate/.test(b.textContent)); const mvb = h('button', { onclick: () => self.startMove() }, 'Move (M)');
      if (g && g.parentNode) { g.parentNode.append(mvb); g.parentNode.style.gridTemplateColumns = 'repeat(3,1fr)'; } else P.prepend(mvb);
      if (s.type === 'fish') self.fishExtras(P, s); else P.append(h('h3', {}, 'Custom library'), h('button', { onclick: () => self.saveCustom(s.rec) }, '💾 Save as custom prop (with texture/tint)'));
    };
  },
  /* ------------------------------------------------------------ UI patches (Camera tab etc.) */
  uiPatch() {
    const UI = A.UI, App = A.App, self = this, orn = UI.render.bind(UI);
    UI.render = function () { orn(); const P = $('#pane'); if (this.tab === 'Camera' && P) self.cameraTab(P); if (this.tab === 'Fish' && P) self.fishTab(P); };
    UI.render();
  },
  fishTab(P) {
    const App = A.App, S = App.S, self = this, R = this.roster();
    P.append(h('h3', {}, 'Prey & predators'), h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.prey !== false, onchange: e => { S.prey = e.target.checked; App.dirty(); } }), ' Occasionally spawn small low-poly fish / snails for big fish to hunt'),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.preyOnly !== false, onchange: e => { S.preyOnly = e.target.checked; App.dirty(); } }), ' Predators eat ONLY spawned prey (never your normal fish)'),
      h('div', { class: 'g2' }, h('button', { onclick: () => self.spawnPrey('minnow') }, 'Spawn minnow'), h('button', { onclick: () => self.spawnPrey('snail') }, 'Spawn snail')),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.collide !== false, onchange: e => { S.collide = e.target.checked; } }), ' Fish bump apart instead of passing through each other'),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.hitch !== false, onchange: e => { S.hitch = e.target.checked; } }), ' Rarely spawn fish with small shells / weeds attached'), h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.moss !== false, onchange: e => { S.moss = e.target.checked; } }), ' Grow small moss on rocks (fish graze it)'),
      h('h3', {}, 'Special fish'), h('button', { onclick: () => self.spawnSpecial() }, '✨ Spawn special fish (random colour variant)'));
    if (R.length) P.append(h('div', { class: 'note' }, 'Roster:'), ...R.map((r, i) => h('div', { class: 'g2' }, h('button', { onclick: () => self.spawnSpecial(r) }, '+ ' + (A.pretty ? A.pretty(r.id) : r.id) + ' ' + r.tint), h('button', { class: 'dng', onclick: () => { R.splice(i, 1); localStorage.setItem('aq.roster', JSON.stringify(R)); A.UI.render(); } }, '✕'))));
    this.schoolsPanel(P);
  },
  cameraTab(P) {
    const App = A.App, R = App.S.rig, sel = (o, v, f) => { const s = h('select', { onchange: e => f(e.target.value) }); for (const [k, l] of Object.entries(o)) s.append(h('option', { value: k, selected: String(k) === String(v) }, l)); return s; };
    const chk = (l, k, f) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!R[k], onchange: e => { R[k] = e.target.checked; if (f) f(); App.dirty(); } }), ' ' + l);
    P.append(h('h3', {}, 'Follow camera'), h('div', { class: 'row s' }, h('label', {}, 'Angle'), sel({ chase: '3rd person (behind)', tail: 'Tail cam', second: '2nd person (looking back)', front: 'Front', side: 'Side', above: 'Above', orbit: 'Orbit' }, R.mode, v => { R.mode = v; App.rigFresh = true; })),
      h('div', { class: 'row s' }, h('label', {}, 'Framing'), sel(this.FR, R.frame || 'custom', v => { R.frame = v; App.rigFresh = true; App.dirty(); })), h('div', { class: 'note' }, 'Framing keeps the fish the same size on screen whatever its real size. “Custom” uses the distance slider in the Fish inspector.'),
      h('div', { class: 'g3' }, h('button', { onclick: () => { if (App.S.cam === 'free') App.setCam('follow'); else App.setCam('free'); } }, 'Follow / stop'), h('button', { onclick: () => { if (App.S.cam === 'free') App.setCam('follow'); App.rigNext(-1); } }, '◀ Previous (B)'), h('button', { onclick: () => { if (App.S.cam === 'free') App.setCam('follow'); App.rigNext(1); } }, 'Next fish (N) ▶')),
      chk('Auto-switch to a random fish', 'auto', () => { if (R.auto && App.S.cam === 'free') App.setCam('follow'); }), chk('Random angle on each switch', 'randAngle'),
      chk('See-through: fade only the plant that blocks the fish', 'see'), chk('Sometimes show animated vegetation (anemones, corals…) while following', 'decor'),
      h('h3', {}, 'Camera moves'), h('div', { class: 'g2' }, ...[['Front', 'front'], ['3/4 view', 'q'], ['Top', 'top'], ['Low angle', 'low'], ['Side', 'side']].map(([l, k]) => h('button', { onclick: () => App.camPreset(k) }, l)), h('button', { onclick: () => { App.S.spin = !App.S.spin; App.scene.ctl.autoRotate = App.S.spin; } }, 'Auto-orbit on/off')),
      h('h3', {}, 'Display'), h('div', { class: 'g2' }, h('button', { onclick: () => this.fullscreen() }, 'Fullscreen (F11)'), h('button', { onclick: () => this.saver() }, 'Screensaver (Z)')),
      h('button', { onclick: () => this.hotkeyModal() }, 'All hotkeys (?)'));
  },
  /* ------------------------------------------------------------ hotkeys */
  HK: [['N / B', 'Next / previous fish (starts following)'], ['Space', 'Toggle follow camera'], ['C', 'Cycle follow angle'], ['V', 'See-through plants on/off'], ['M', 'Move selected object / fish (also: long-press it)'], ['Wheel (in move)', 'Raise / lower (Shift = faster)'], ['Ctrl+Z / Ctrl+Y', 'Undo / redo'], ['G', 'Focus camera on selection'], ['Home', 'Fit whole tank'], ['1 – 5', 'Camera presets: front, 3/4, top, low, side'], ['T', 'Auto-orbit'], ['W A S D Q E', 'Fly the camera (Shift = fast)'], ['F', 'Feed'], ['P', 'Photo'], ['H / X', 'Hide panels / hide everything'], ['F11 / Alt+Enter', 'Fullscreen'], ['Z', 'Screensaver mode'], ['K', 'Surprise me'], ['D / R / Del', 'Duplicate / rotate / delete selected decor'], ['Esc', 'Cancel / deselect / stop following'], ['?', 'This list']],
  hotkeyModal() {
    let m = $('#hkm'); if (m) { m.remove(); return; } m = h('div', { id: 'hkm', style: 'position:fixed;inset:0;z-index:99;background:#000a;display:flex;align-items:center;justify-content:center', onclick: () => m.remove() }, h('div', { class: 'p', style: 'max-width:560px;width:92%;max-height:80vh;overflow:auto;padding:16px;background:#0e1822;border-radius:10px', onclick: e => e.stopPropagation() }, h('h3', {}, 'Hotkeys'), ...this.HK.map(([k, d]) => h('div', { style: 'display:flex;gap:12px;padding:3px 0' }, h('b', { style: 'min-width:150px;color:#8cf' }, k), h('span', {}, d))), h('button', { onclick: () => m.remove() }, 'Close'))); document.body.append(m);
  },
  hotkeys() {
    const App = A.App, self = this, modes = ['chase', 'tail', 'second', 'front', 'side', 'above', 'orbit'];
    addEventListener('keydown', e => {
      if (/INPUT|SELECT|TEXTAREA/.test((e.target.tagName || '')) || (A.Store.el && A.Store.el.classList.contains('open'))) return; const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && k === 'z' && !e.shiftKey) { e.preventDefault(); self.undo(); return; } if (ctrl && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); self.redo(); return; } if (ctrl || e.altKey && k !== 'enter') return;
      if (self.mv && k === 'escape') { e.stopImmediatePropagation(); self.endMove(false); return; }
      if (k === 'f11' || (e.altKey && k === 'enter')) { e.preventDefault(); self.fullscreen(); return; }
      if (k === 'n') App.rigNext(1); else if (k === 'b') App.rigNext(-1); else if (k === ' ') { e.preventDefault(); App.setCam(App.S.cam === 'free' ? 'follow' : 'free'); }
      else if (k === 'c') { const R = App.S.rig; R.mode = modes[(modes.indexOf(R.mode) + 1) % modes.length]; App.rigFresh = true; App.toast('Angle: ' + R.mode); } else if (k === 'v') { App.S.rig.see = !App.S.rig.see; App.toast('See-through plants ' + (App.S.rig.see ? 'on' : 'off')); }
      else if (k === 'm') self.startMove(); else if (k === 'g') self.focusSel(); else if (k === 'home') App.camPreset('front'); else if ('12345'.includes(k) && k.length === 1) App.camPreset(['front', 'q', 'top', 'low', 'side'][+k - 1]);
      else if (k === 't') { App.S.spin = !App.S.spin; App.scene.ctl.autoRotate = App.S.spin; } else if (k === 'z') self.saver(); else if (k === 'k') self.surprise(); else if (e.key === '?') self.hotkeyModal();
    }, true);
    addEventListener('keydown', e => { if (e.key === 'F11') e.preventDefault(); });
  },
  focusSel() {
    const App = A.App, sc = App.scene, s = App.sel; if (!s) return App.toast('Select something first'); let c, r; if (s.type === 'decor') { const bb = new THREE.Box3().setFromObject(s.rec.obj); c = bb.getCenter(new THREE.Vector3()); r = Math.max(...bb.getSize(new THREE.Vector3()).toArray()); } else { const a = s.agent; c = new THREE.Vector3(a.x, a.y, a.z); r = a.len; }
    if (App.S.cam !== 'free') App.setCam('free'); const d = sc.cam.position.clone().sub(sc.ctl.target).normalize().multiplyScalar(Math.max(r * 2.2, 12)); sc.ctl.target.copy(c); sc.cam.position.copy(c).add(d); sc.ctl.update();
  },
  /* ------------------------------------------------------------ surprise me */
  async surprise() {
    const App = A.App, S = App.S, keys = Object.keys(A.HABITATS); if (this.busy) return; this.busy = true; App.toast('Surprise!');
    try {
      await App.applyHabitat(pick(keys)); const lib = App.lib, fish = lib.items.filter(i => i.cat === 'fish' && lib.fishItem(i.id) && i.prof !== undefined || i.cat === 'fish'), decor = lib.items.filter(i => i.cat !== 'fish' && i.src !== 'x');
      for (const f of [...fish].sort(() => Math.random() - .5).slice(0, 2 + (Math.random() * 3 | 0))) { try { App.addStock(f.id, 1 + (Math.random() * 4 | 0)); } catch (e) { } }
      const t = App.tank; for (const d of [...decor].sort(() => Math.random() - .5).slice(0, 4 + (Math.random() * 6 | 0))) { try { await App.addDecor({ key: d.key, x: rr(-t.w * .35, t.w * .35), z: rr(-t.d * .35, t.d * .35), s: App.sizeFactor ? App.sizeFactor(d) * rr(.8, 1.3) : 1 }, true); } catch (e) { } }
      App.afterDecor(); if (Math.random() < .5) { S.cam = 'free'; App.setCam('follow'); } App.dirty(); this.saveBtn();
    } catch (e) { A.fail(e); } this.busy = false;
  },
  saveBtn() {
    const old = $('#bsave'); if (old) old.remove(); const b = h('button', { id: 'bsave', class: 'pri', style: 'position:fixed;left:50%;bottom:54px;transform:translateX(-50%);z-index:20', onclick: async () => { const nm = 'surprise ' + new Date().toISOString().slice(5, 16).replace('T', ' ').replace(':', '-'); try { await A.App.saveServer(nm); } catch (e) { A.App.exportFile(); } b.remove(); } }, '💾 Save this tank'); document.body.append(b); setTimeout(() => b.remove(), 45000);
  },
  /* ------------------------------------------------------------ files tab: bulk + rename */
  files() {
    const UI = A.UI, App = A.App, self = this, of = UI.filesTab.bind(UI), os = App.saveServer.bind(App); S: { }
    const names = async () => { try { return await (await fetch('/api/saves')).json(); } catch (e) { return []; } };
    const uniq = async n => { const ex = new Set(await names()); if (!ex.has(n) || App.S.overwriteSaves) return n; let i = 2; while (ex.has(n + ' (' + i + ')')) i++; return n + ' (' + i + ')'; };
    App.saveServer = async function (name) { const nn = await uniq(name); if (nn !== name) this.toast('Name taken — saved as "' + nn + '"'); return os(nn); };
    const putRaw = async (name, st) => { const r = await fetch('/api/save?name=' + encodeURIComponent(name), { method: 'POST', body: JSON.stringify(st) }); return (await r.json()).ok; };
    UI.filesTab = async function (P) {
      await of.call(this, P); const bx = h('div', {}), re = () => this.render();
      bx.append(h('h3', {}, 'Bulk tools'), h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!App.S.overwriteSaves, onchange: e => { App.S.overwriteSaves = e.target.checked; } }), ' Overwrite when a name already exists (otherwise new saves are auto-renamed “name (2)”)'),
        h('div', { class: 'g2' }, h('button', { onclick: async () => { const all = {}; for (const n of await names()) { try { all[n] = await (await fetch('saves/' + encodeURIComponent(n) + '.json', { cache: 'no-store' })).json(); } catch (e) { } } if (!Object.keys(all).length) return App.toast('No saved tanks to export'); const b = new Blob([JSON.stringify({ aqBundle: 1, tanks: all })], { type: 'application/json' }), a = h('a', { href: URL.createObjectURL(b), download: 'aquarium-all-tanks.json' }); a.click(); App.toast('Exported ' + Object.keys(all).length + ' tanks'); } }, 'Export ALL tanks'),
          h('button', { onclick: () => $('#impm').click() }, 'Import many files…')),
        h('input', { type: 'file', id: 'impm', accept: '.json', multiple: true, style: 'display:none', onchange: async e => { let n = 0; for (const f of e.target.files) { try { const j = JSON.parse(await f.text()); const items = j.aqBundle ? Object.entries(j.tanks) : [[f.name.replace(/\.json$/i, ''), j]]; for (const [nm, st] of items) { if (await putRaw(await uniq(nm), st)) n++; } } catch (x) { } } App.toast('Imported ' + n + ' tank(s)'); re(); } }));
      const l = P.querySelector('.lst'); if (l) { const q = h('input', { type: 'text', placeholder: 'Search saved tanks…', oninput: () => { for (const r of l.querySelectorAll('.li')) r.style.display = r.textContent.toLowerCase().includes(q.value.toLowerCase()) ? '' : 'none'; } }); l.before(q);
        for (const r of l.querySelectorAll('.li')) { const n = r.querySelector('.n'); if (!n) continue; const nm = n.textContent; r.insertBefore(h('button', { title: 'Rename', onclick: async () => { const to = prompt('Rename to', nm); if (!to || to === nm) return; const st = await (await fetch('saves/' + encodeURIComponent(nm) + '.json', { cache: 'no-store' })).json(); if (await putRaw(await uniq(to), st)) { await fetch('/api/delete-save?name=' + encodeURIComponent(nm), { method: 'POST', body: '{}' }); re(); } } }, '✎'), r.querySelector('.dng')); r.insertBefore(h('button', { title: 'Duplicate', onclick: async () => { const st = await (await fetch('saves/' + encodeURIComponent(nm) + '.json', { cache: 'no-store' })).json(); const o = App.S.overwriteSaves; App.S.overwriteSaves = false; await putRaw(await uniq(nm), st); App.S.overwriteSaves = o; re(); } }, '⧉'), r.querySelector('.dng')); } }
      P.append(bx);
    };
  },
  /* ------------------------------------------------------------ sim extras (collisions, prey, etc.) */
  fx() {
    const App = A.App, sim = App.sim, sc = App.scene, self = this, S = App.S; if (S.prey === undefined) S.prey = true; if (S.preyOnly === undefined) S.preyOnly = true;
    const op = sim.predate.bind(sim); sim.predate = function (dt) { if (S.preyOnly !== false) return; op(dt); };
    this.prey = []; this.blood = []; this.preyT = rr(8, 20); const of = App.frame.bind(App);
    App.frame = function (dt) { of(dt); self.preyTick(dt); };
  },
  mkTex() { if (this._tex) return this._tex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(150,0,0,.9)'); g.addColorStop(.5, 'rgba(110,0,0,.45)'); g.addColorStop(1, 'rgba(80,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return this._tex = new THREE.CanvasTexture(c); },
  spawnPrey(kind) {
    const App = A.App, sc = App.scene, t = App.tank; kind = kind || (Math.random() < .35 ? 'snail' : 'minnow'); const g = new THREE.Group(); const col = new THREE.Color().setHSL(rr(.05, .6), .5, .55);
    let len, y; const x = rr(-t.w * .38, t.w * .38), z = rr(-t.d * .38, t.d * .38), gy = t.groundY(x, z);
    if (kind === 'minnow') { len = rr(2.5, 4.5); const m = new THREE.MeshStandardMaterial({ color: col, roughness: .5, metalness: .3, flatShading: true }); const b = new THREE.Mesh(new THREE.ConeGeometry(len * .22, len, 5), m); b.rotation.x = Math.PI / 2; const tl = new THREE.Mesh(new THREE.ConeGeometry(len * .22, len * .3, 4), m); tl.rotation.x = -Math.PI / 2; tl.position.z = -len * .6; g.add(b, tl); y = Math.min(gy + rr(10, t.h * .5), t.h * .7); }
    else { len = rr(2, 3.5); const sh = new THREE.Mesh(new THREE.SphereGeometry(len * .5, 7, 5), new THREE.MeshStandardMaterial({ color: new THREE.Color('#8a6a3a').lerp(col, .3), roughness: .7, flatShading: true })), bd = new THREE.Mesh(new THREE.SphereGeometry(len * .32, 6, 4), new THREE.MeshStandardMaterial({ color: '#c9b79a', roughness: .8 })); bd.scale.set(1, .5, 1.6); bd.position.set(0, -len * .2, len * .2); sh.position.y = len * .1; g.add(sh, bd); y = gy + len * .3; }
    if (!t.inside(x, y, z, len)) return; g.position.set(x, y, z); g.userData.prey = true; sc.fishG.add(g); this.prey.push({ g, kind, len, x, y, z, yaw: rr(0, 6.28), t: 0, vy: 0 }); sc.burst && sc.burst(x, y, z, len * .5);
  },
  preyTick(dt) {
    const App = A.App, S = App.S, sc = App.scene, t = App.tank, sim = App.sim; if (App.loaded === false) return; const P = this.prey;
    this.preyT -= dt; if (S.prey && this.preyT <= 0) { this.preyT = rr(20, 50); if (P.length < 10) this.spawnPrey(); }
    const hunters = sim.agents.filter(a => !a.dead && a.prof.predator && a.kind === 'swimmer' && !(this.mv && this.mv.ag === a));
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t += dt; let fx = 0, fz = 0, fy = 0, fear = false;
      for (const a of hunters) { const dx = p.x - a.x, dy = p.y - a.y, dz = p.z - a.z, d2 = dx * dx + dy * dy + dz * dz, R = a.len * 3; if (d2 < R * R) { const d = Math.sqrt(d2) + .01; fx += dx / d; fz += dz / d; fy += dy / d; fear = true; } }
      const sp = (p.kind === 'minnow' ? (fear ? 22 : 7) : (fear ? 1.2 : .8)); if (!fear) p.yaw += Math.sin(p.t * .7 + i) * dt * 1.2; else p.yaw = Math.atan2(fx, fz);
      p.x += Math.sin(p.yaw) * sp * dt; p.z += Math.cos(p.yaw) * sp * dt; if (p.kind === 'minnow') p.y = Math.min(Math.max(p.y + fy * sp * dt * .4, t.groundY(p.x, p.z) + 4), t.h * .8); else p.y = t.groundY(p.x, p.z) + p.len * .3;
      if (!t.inside(p.x, p.y, p.z, p.len)) { p.x -= Math.sin(p.yaw) * sp * dt * 2; p.z -= Math.cos(p.yaw) * sp * dt * 2; p.yaw += 2.5; }
      p.g.position.set(p.x, p.y, p.z); p.g.rotation.y = p.yaw; if (p.kind === 'minnow') p.g.rotation.z = Math.sin(p.t * 14) * .15;
      /* eaten? */
      let eaten = false; for (const a of hunters) { const m = sim.mouth(a, this._m = this._m || {}), dx = p.x - m.x, dy = p.y - m.y, dz = p.z - m.z, r = a.len * .22 + p.len * .5; if (dx * dx + dy * dy + dz * dz < r * r && a.len > p.len * 2) { eaten = true; a.eatCool = 1; a.cool = rr(4, 9); break; } }
      if (eaten) { sc.fishG.remove(p.g); P.splice(i, 1); sc.burst(p.x, p.y, p.z, p.len); this.bloodAt(p.x, p.y, p.z, p.len); continue; }
    }
    for (const a of hunters) { if (a.len < 8 || !P.length) continue; let best = null, bd = (a.len * 7) ** 2; for (const p of P) { const d = (p.x - a.x) ** 2 + (p.y - a.y) ** 2 + (p.z - a.z) ** 2; if (d < bd && a.len > p.len * 2) { bd = d; best = p; } } if (best) { a.goal = { x: best.x, y: best.y, z: best.z }; a.retarget = 1; a.state = 'swim'; a.speed = Math.max(a.speed, a.speedVar * a.len * .9); } }
    for (let i = this.blood.length - 1; i >= 0; i--) { const b = this.blood[i]; b.t += dt; const k = b.t / 4; b.s.scale.setScalar(b.r * (1 + k * 2.4)); b.s.material.opacity = Math.max(0, .75 * (1 - k)); b.s.position.y += dt * 1.5; if (k >= 1) { sc.fishG.remove(b.s); b.s.material.dispose(); this.blood.splice(i, 1); } }
  },
  bloodAt(x, y, z, len) { const sc = A.App.scene; for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.mkTex(), transparent: true, opacity: .75, depthWrite: false })); s.position.set(x + rr(-1, 1) * len * .4, y + rr(-1, 1) * len * .3, z + rr(-1, 1) * len * .4); s.scale.setScalar(len); sc.fishG.add(s); this.blood.push({ s, t: 0, r: len * rr(1.5, 3) }); } },
  /* ------------------------------------------------------------ v8b: balls, grazing, hitchhikers, custom library */
  extras() {
    const App = A.App, sc = App.scene, sim = App.sim, S = App.S, self = this; this.tufts = []; this.ballT = rr(6, 12); this.mossT = 1;
    const of = App.frame.bind(App); App.frame = function (dt) { of(dt); try { self.ballTick(dt); self.grazeTick(dt); } catch (e) { A.fail(e); } };
    /* hitchhikers */
    const om = App.makeView.bind(App); App.makeView = async function (a, it) { await om(a, it); if (S.hitch !== false && Math.random() < .07 && a.len > 6) setTimeout(() => { try { self.hitch(a); } catch (e) { } }, 400); };
    /* custom library */
    A.CATS.custom = 'Custom'; if (!A.CAT_ORDER.includes('custom')) A.CAT_ORDER.push('custom'); this.loadCustom();
    const oa = App.addDecor.bind(App); App.addDecor = function (spec, quiet) { const it = App.lib.get(spec.key); if (it && it.custom) { spec = Object.assign({ tex: it.custom.tex || '', tint: it.custom.tint || '' }, spec); } return oa(spec, quiet); };
  },
  loadCustom() {
    const lib = A.App.lib; let L = []; try { L = JSON.parse(localStorage.getItem('aq.custom') || '[]'); } catch (e) { }
    for (const c of L) { const base = lib.get(c.base); if (!base || lib.get(c.key)) continue; const it = Object.assign({}, base, { key: c.key, cat: 'custom', label: c.label, custom: c, thumb: c.thumb || base.thumb, src: base.src }); lib.add(it); }
  },
  saveCustom(rec) {
    const App = A.App, it = rec.it, base = rec.item.custom ? rec.item.custom.base : rec.item.key; const name = prompt('Name for this custom prop', rec.item.label + ' (custom)'); if (!name) return;
    let thumb = ''; try { if (it.tex) { const im = new Image(); im.src = it.tex; const c = document.createElement('canvas'); c.width = c.height = 96; c.getContext('2d').drawImage(im, 0, 0, 96, 96); thumb = c.toDataURL('image/jpeg', .7); } else if (it.tint) { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.fillStyle = it.tint; x.fillRect(0, 0, 96, 96); thumb = c.toDataURL(); } } catch (e) { }
    const c = { key: 'c:' + Date.now(), base, label: name, tex: it.tex || '', tint: it.tint || '', thumb: thumb || (rec.item.thumb || '') }; let L = []; try { L = JSON.parse(localStorage.getItem('aq.custom') || '[]'); } catch (e) { } L.push(c);
    try { localStorage.setItem('aq.custom', JSON.stringify(L)); } catch (e) { return App.toast('Too big to store (use a smaller image)'); } this.loadCustom(); A.Store.refresh && A.Store.refresh(); App.toast('Saved to Custom category in the Store');
  },
  /* balls */
  isBall(d) { return /ball|basketball|football|soccer/i.test(d.item.key) && !/marimo/i.test(d.item.key); },
  ballTick(dt) {
    const App = A.App, sc = App.scene, sim = App.sim, t = App.tank, S = App.S; const balls = sc.decor.filter(d => this.isBall(d)); if (!balls.length) return; const fish = sim.agents.filter(a => !a.dead && a.kind === 'swimmer'); this.ballT -= dt; const m = this._bm = this._bm || {};
    if (this.ballT <= 0 && fish.length) { this.ballT = rr(10, 25); const b = pick(balls), near = fish.filter(a => !(a.prof.predator && a.len < 8)).sort(() => Math.random() - .5).slice(0, 2); for (const a of near) { a.xCur = { rec: b, t: rr(5, 9) }; } }
    for (const a of fish) { if (a.xCur) { a.xCur.t -= dt; const bs = a.xCur.rec.bs; if (a.xCur.t <= 0 || !bs) { a.xCur = null; } else { a.goal = { x: bs.x, y: bs.y, z: bs.z }; a.retarget = 1; } } if (a.xCarry) { a.goal = { x: a.xCarry.gx, y: a.xCarry.gy, z: a.xCarry.gz }; a.retarget = 1; } }
    for (const d of balls) {
      if (App.mv && App.mv.rec === d) { d.bs = null; continue; } const it = d.it; const bs = d.bs = d.bs || (() => { const bb = new THREE.Box3().setFromObject(d.obj), c = bb.getCenter(new THREE.Vector3()); return { x: c.x, y: c.y, z: c.z, vx: 0, vy: 0, vz: 0, r: Math.max(2, bb.getSize(new THREE.Vector3()).y / 2), carry: null, cool: 0 }; })();
      const r = bs.r; bs.cool -= dt; let moved = false;
      if (bs.xCarry) { const a = bs.xCarry; if (a.dead || (bs.hold -= dt) <= 0) { bs.xCarry = null; a.xCarry = null; a.xBallCool = 40; bs.vx = bs.vy = bs.vz = 0; } else { sim.mouth(a, m); bs.x = m.x; bs.y = m.y; bs.z = m.z; bs.vx = bs.vy = bs.vz = 0; moved = true; } }
      else {
        for (const a of fish) { sim.mouth(a, m); const dx = bs.x - m.x, dy = bs.y - m.y, dz = bs.z - m.z, R = r + a.len * .2; if (dx * dx + dy * dy + dz * dz > R * R) continue;
          if (a.len > r * 2 / .4 && !a.xCarry && (a.xBallCool = (a.xBallCool || 0) - dt) < 0 && Math.random() < .015) { a.xCarry = { gx: bs.x + rr(-40, 40), gy: Math.min(t.waterY * .85, bs.y + 50), gz: bs.z + rr(-40, 40) }; bs.xCarry = a; bs.hold = rr(6, 11); a.xBallCool = 0; break; }
          if (bs.cool <= 0) { const cp = Math.cos(a.pitch), v = Math.max(10, a.speed * 1.2 + a.len * .3); bs.vx += Math.sin(a.yaw) * cp * v; bs.vz += Math.cos(a.yaw) * cp * v; bs.vy += Math.sin(a.pitch) * v * .6 + 3; bs.cool = .4; } }
        if (!bs.xCarry) { bs.vy -= 55 * dt; bs.vy = Math.max(bs.vy, -30); const damp = Math.exp(-dt * 1.4); bs.vx *= damp; bs.vz *= damp; bs.vy *= Math.exp(-dt * .6); const nx = bs.x + bs.vx * dt, nz = bs.z + bs.vz * dt; if (t.inside(nx, bs.y, nz, r * .5)) { bs.x = nx; bs.z = nz; } else { bs.vx *= -.4; bs.vz *= -.4; } bs.y += bs.vy * dt; const g = t.groundY(bs.x, bs.z) + r; if (bs.y < g) { bs.y = g; bs.vy = Math.abs(bs.vy) > 6 ? -bs.vy * .3 : 0; bs.vx *= .94; bs.vz *= .94; } if (bs.y > t.waterY - r) { bs.y = t.waterY - r; bs.vy = Math.min(0, bs.vy); } moved = Math.abs(bs.vx) + Math.abs(bs.vz) + Math.abs(bs.vy) > .05; }
      }
      if (moved) { it.x = bs.x; it.z = bs.z; it.lift = bs.y - r - t.groundY(bs.x, bs.z); sc.placeDecor(d); d.obj.rotation.y += bs.vx * dt * .05; }
    }
  },
  /* moss on rocks, eaten by grazers */
  grazeTick(dt) {
    const App = A.App, sc = App.scene, sim = App.sim, S = App.S; this.mossT -= dt; if (this.mossT <= 0) { this.mossT = 3;
      for (const d of sc.decor) { if (d.moss !== undefined) continue; d.moss = null; if (S.moss === false || d.item.cat !== 'rocks' || (d.it.id % 2)) continue; this.growMoss(d); }
      for (let i = this.tufts.length - 1; i >= 0; i--) { const f = this.tufts[i]; if (!sc.decor.includes(f.rec)) { sc.fishG.remove(f.m); this.tufts.splice(i, 1); } else if (f.state === 'gone' && (f.regrow -= 3) <= 0) { f.state = 'grow'; f.k = 0; f.m.visible = true; } } }
    const m = this._gm = this._gm || {}, gr = sim.agents.filter(a => !a.dead && a.kind === 'swimmer' && !a.prof.predator && a.len < 40 && !a.xCarry);
    for (const f of this.tufts) { const w = f.rec.obj.localToWorld(f.local.clone()); f.m.position.copy(w); if (f.state === 'grow') { f.k = Math.min(1, f.k + dt / 40); f.m.scale.setScalar(f.s * f.k); if (f.k >= 1) f.state = 'ok'; } if (f.state !== 'ok' && f.state !== 'grow') continue; if (f.state === 'grow' && f.k < .5) continue;
      for (const a of gr) { sim.mouth(a, m); const dx = w.x - m.x, dy = w.y - m.y, dz = w.z - m.z, r = a.len * .22 + f.s; if (dx * dx + dy * dy + dz * dz < r * r) { f.state = 'gone'; f.m.visible = false; f.regrow = rr(90, 180); break; } } }
    this.grT = (this.grT || 0) - dt; if (this.grT <= 0 && gr.length) { this.grT = rr(8, 18); const live = this.tufts.filter(f => f.state === 'ok'); if (live.length) { const a = pick(gr), f = pick(live); if (!a.xCur) { a.goal = { x: f.m.position.x, y: f.m.position.y + 2, z: f.m.position.z }; a.retarget = 1; a.xCur = { rec: { bs: { x: f.m.position.x, y: f.m.position.y + 2, z: f.m.position.z } }, t: 6 }; } } }
  },
  growMoss(d) {
    const sc = A.App.scene, bb = new THREE.Box3().setFromObject(d.obj), sz = bb.getSize(new THREE.Vector3()); if (sz.x < 8) return; const rc = new THREE.Raycaster(), n = 3 + (Math.random() * 4 | 0), geo = this._tg = this._tg || (() => { const g = new THREE.ConeGeometry(.5, 2.2, 5); return g; })();
    for (let i = 0; i < n; i++) { const x = rr(bb.min.x, bb.max.x), z = rr(bb.min.z, bb.max.z); rc.set(new THREE.Vector3(x, bb.max.y + 5, z), new THREE.Vector3(0, -1, 0)); const h = rc.intersectObject(d.obj, true)[0]; if (!h || h.point.y < bb.min.y + sz.y * .35) continue;
      const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(rr(.22, .35), .6, rr(.25, .4)), roughness: .8, flatShading: true }); for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(geo, mat); c.position.set(rr(-.5, .5), 1, rr(-.5, .5)); c.rotation.set(rr(-.4, .4), 0, rr(-.4, .4)); g.add(c); }
      const s = Math.max(1, Math.min(sz.x, sz.z) * .08); g.scale.setScalar(s); g.position.copy(h.point); sc.fishG.add(g); this.tufts.push({ rec: d, m: g, local: d.obj.worldToLocal(h.point.clone()), s, k: 1, state: 'ok', regrow: 0 }); }
  },
  /* shellfish / weed hitchhikers on a fish */
  hitch(a) {
    const App = A.App, v = App.views.get(a.id); if (!v || !v.root) return; let best = null, bn = 0; v.root.traverse(o => { if (o.isMesh && o.geometry && o.geometry.attributes.position) { const n = o.geometry.attributes.position.count; if (n > bn) { bn = n; best = o; } } }); if (!best) return; v.root.updateMatrixWorld(true);
    const ws = best.getWorldScale(new THREE.Vector3()).x || 1, pos = best.geometry.attributes.position, nor = best.geometry.attributes.normal, kind = pick(['shell', 'shell', 'weed', 'barnacle']), cnt = kind === 'barnacle' ? 3 + (Math.random() * 3 | 0) : 1;
    const base = (a.len * rr(.035, .06)) / ws;
    for (let i = 0; i < cnt; i++) { const k = (Math.random() * pos.count) | 0, p = new THREE.Vector3().fromBufferAttribute(pos, k), nn = nor ? new THREE.Vector3().fromBufferAttribute(nor, k) : new THREE.Vector3(0, 1, 0); let o;
      if (kind === 'weed') { o = new THREE.Group(); const mt = new THREE.MeshStandardMaterial({ color: '#3e7a38', roughness: .8, flatShading: true }); for (let j = 0; j < 5; j++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.12, 1.8, 4), mt); c.position.set(rr(-.3, .3), .8, rr(-.3, .3)); c.rotation.set(rr(-.5, .5), 0, rr(-.5, .5)); o.add(c); } }
      else { const mt = new THREE.MeshStandardMaterial({ color: kind === 'shell' ? '#c9a77a' : '#b8b0a0', roughness: .7, flatShading: true }); o = new THREE.Mesh(kind === 'shell' ? new THREE.SphereGeometry(.7, 7, 5) : new THREE.ConeGeometry(.5, .7, 6), mt); if (kind === 'shell') o.scale.set(1, .8, 1.15); }
      o.scale.multiplyScalar(base * (kind === 'barnacle' ? .5 : 1)); o.position.copy(p).addScaledVector(nn, base * .35); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nn.normalize()); best.add(o); }
  },
  /* special fish + roster + mass-school editing */
  roster() { try { return JSON.parse(localStorage.getItem('aq.roster') || '[]'); } catch (e) { return []; } },
  async spawnSpecial(e0) {
    const App = A.App, lib = App.lib, fish = lib.items.filter(i => i.cat === 'fish'); if (!fish.length) return App.toast('No fish models loaded');
    const base = e0 ? lib.fishItem(e0.id) : pick(fish), col = e0 ? e0.tint : '#' + new THREE.Color().setHSL(Math.random(), rr(.5, 1), rr(.45, .65)).getHexString();
    const e = { sid: 's' + (++App.uid), id: base.id, n: 0, scale: e0 ? e0.scale : rr(.9, 1.8), speed: 1, tint: col, social: 'solo', special: true }; App.stock.push(e); App.setStockN(e, 1); App.toast('Special ' + base.label + ' spawned');
    const a = App.sim.agents.find(x => x.entry === e); if (a) { App.select({ type: 'fish', agent: a, entry: e }); } return e;
  },
  fishExtras(P, s) {
    const App = A.App, e = s.entry, self = this; P.append(h('h3', {}, 'Special fish'), h('div', { class: 'note' }, 'This fish is its own colour/size variant. Save it to your permanent roster to reuse it in any tank.'),
      h('div', { class: 'g2' }, h('button', { onclick: () => { const r = self.roster(); r.push({ id: e.id, tint: e.tint, scale: e.scale }); localStorage.setItem('aq.roster', JSON.stringify(r)); App.toast('Added to roster'); } }, '⭐ Add to roster'), h('button', { onclick: () => self.spawnSpecial() }, '✨ Spawn special fish')));
  },
  schoolsPanel(P) {
    const App = A.App, gs = App.schools.groups; if (!gs.length) return; P.append(h('h3', {}, 'Mass schools (edit)'));
    gs.forEach((g, i) => { const sl = (l, mn, mx, st, v, f) => { const out = h('output', {}, v.toFixed(2)), inp = h('input', { type: 'range', min: mn, max: mx, step: st, value: v, onchange: () => f(+inp.value), oninput: () => out.textContent = (+inp.value).toFixed(2) }); return h('div', { class: 'row' }, h('label', {}, l), inp, out); };
      const col = h('input', { type: 'color', value: g.tintHex || '#ffffff' }); P.append(h('div', { class: 'note' }, g.spec.replace(/^.*:/, '') + ' ×' + g.n), sl('Size', .3, 6, .05, g.len / (g.len0 || (g.len0 = g.len)), v => { g.len = g.len0 * v; App.schools.setCount(g, g.n).then(() => this.render && 0); }),
        h('div', { class: 'row c' }, h('label', {}, 'Colour'), col, h('button', { onclick: () => { g.tintHex = col.value; App.schools.setCount(g, g.n); } }, 'Apply'), h('button', { onclick: () => { g.tintHex = '#' + new THREE.Color().setHSL(Math.random(), .6, .6).getHexString(); App.schools.setCount(g, g.n); } }, 'Random')),
        h('button', { onclick: () => { for (let k = 0; k < g.n; k++) g.sz[k] = rr(.5, 1.6); App.toast('Sizes randomised'); } }, 'Randomise sizes')); });
  },
  separate(dt) {
    const sim = A.App.sim, ag = sim.agents; if (A.App.S.collide === false) return; const n = ag.length; if (n < 2 || n > 160) return;
    for (let i = 0; i < n; i++) { const a = ag[i]; if (a.dead || a.kind === 'crawler') continue; for (let j = i + 1; j < n; j++) { const b = ag[j]; if (b.dead || b.kind === 'crawler') continue; const ra = a.len * .32, rb = b.len * .32, R = ra + rb; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; if (Math.abs(dx) > R || Math.abs(dy) > R || Math.abs(dz) > R) continue; const d2 = dx * dx + dy * dy + dz * dz; if (d2 >= R * R || d2 < 1e-6) continue; const d = Math.sqrt(d2), push = (R - d) * Math.min(1, dt * 6), w = rb / (ra + rb); const mA = a === (this.mv && this.mv.ag) ? 0 : w, mB = b === (this.mv && this.mv.ag) ? 0 : 1 - w; const nx = dx / d, ny = dy / d * .5, nz = dz / d; a.x -= nx * push * mA; a.y -= ny * push * mA; a.z -= nz * push * mA; b.x += nx * push * mB; b.y += ny * push * mB; b.z += nz * push * mB; } }
  },
};
})();
