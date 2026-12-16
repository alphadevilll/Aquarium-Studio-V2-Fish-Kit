/* v12: new predation (chase -> gulp -> offscreen respawn), swim-zone control, species-aware Next fish, room-colour sync, hotkey table. */
(function () {
const A = window.AQ, V8 = A.V8, $ = q => document.querySelector(q), rr = (a, b) => a + (b - a) * Math.random(), pick = a => a[(Math.random() * a.length) | 0], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
const h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e[a] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(a, v === true ? '' : v); } for (const c of k.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const baseInit = V8.init.bind(V8); V8.init = function () { baseInit(); this.v12(); };
const ZONES = { top: [.72, 1], mid: [.35, .65], bottom: [0, .28], free: [0, 1] };
V8.v12 = function () {
  const App = A.App, UI = A.UI, S = App.S, sc = App.scene, sim = App.sim, self = this; if (S.huntRate === undefined) S.huntRate = 1; if (!S.zoneAll) S.zoneAll = 'free'; this.fx2 = [];
  /* old eating systems off */
  sim.predate = () => { }; App.schools.predate = () => { }; this.bloodAt = () => { };
  const sp0 = App.schools.spawn.bind(App.schools); App.schools.spawn = function (g, i) { sp0(g, i); if (g.xEaten && g.xEaten.has(i)) { g.xEaten.delete(i); const q = self.offscreen(g.len); g.pos[i * 3] = q.x; g.pos[i * 3 + 1] = q.y; g.pos[i * 3 + 2] = q.z; if (g.xSz && g.xSz[i] !== undefined) { g.sz[i] = g.xSz[i]; delete g.xSz[i]; } } };
  const os = sim.step.bind(sim);
  sim.step = function (dt) { try { self.zonePre(dt); self.huntPre(dt); } catch (e) { A.fail(e); } os(dt); try { self.huntPost(dt); } catch (e) { A.fail(e); } };
  const of = App.frame.bind(App); App.frame = function (dt) { of(dt); try { self.fxTick2(dt); } catch (e) { A.fail(e); } };
  /* Next fish: prefer another species */
  const hist = this.navH = [];
  App.rigNext = function (dir = 1) {
    const live = this.sim.agents.filter(x => !x.dead && !x.xGulp); if (!live.length) return; const cur = live.find(x => x.id === this.followId) || this.selAgent; let ag = null;
    if (dir < 0) { while (hist.length && !ag) { const id = hist.pop(); ag = live.find(x => x.id === id && x !== cur); } }
    if (!ag) { if (cur) { hist.push(cur.id); if (hist.length > 30) hist.shift(); } const rec = self.recentSp = (self.recentSp || []); let pool = live.filter(x => x !== cur && x.key !== (cur && cur.key) && !rec.includes(x.key)); if (!pool.length) pool = live.filter(x => x !== cur && x.key !== (cur && cur.key)); if (!pool.length || Math.random() < .08) pool = live.filter(x => x !== cur); if (!pool.length) return; ag = pick(pool); rec.push(ag.key); const nsp = new Set(live.map(x => x.key)).size; while (rec.length > Math.max(1, Math.min(4, nsp - 1))) rec.shift(); }
    self.decorFollow = null; if (this.S.cam === 'free') { this.selAgent = ag; this.setCam('follow'); }
    this.followId = ag.id; this.selAgent = ag; this.rigT = 0; this.rigFresh = true; this.sel = { type: 'fish', agent: ag, entry: ag.entry }; this.emit('selection', this.sel); this.toast(A.pretty ? A.pretty(ag.key) : ag.key);
  };
  /* inspector: swim zone per species */
  const oi = UI.inspect.bind(UI); UI.inspect = function (s) { oi(s); const P = $('#R'); if (!P || !s || !s.agent || s.agent.kind !== 'swimmer') return; const e = s.entry || s.agent.entry; if (!e || P.querySelector('#zsel')) return; const sel = h('select', { id: 'zsel', onchange: ev => { e.zone = ev.target.value; for (const a of sim.agents) if (a.entry === e) a.retarget = 0; App.dirty(); } }, [['auto', 'Automatic (follow the tank-wide default)'], ['free', 'Whole tank — up and down'], ['top', 'Stay near the top'], ['mid', 'Stay mid-water'], ['bottom', 'Stay near the bottom'], ['cycle', 'Rotate: bottom → middle → top']].map(([v, l]) => h('option', { value: v, selected: (e.zone || 'auto') === v }, l)));
    const row = h('div', { class: 'row s' }, h('label', {}, 'Swim zone'), sel), anchor = [...P.querySelectorAll('.row')].find(r => /Behaviour/.test(r.textContent)); if (anchor) anchor.after(row); else P.append(row); };
  /* hotkey table */
  this.HK.length = 0; this.HK.push(['N / B', 'Next (another species) / previous fish — starts following'], ['Space / L', 'Follow camera on/off'], ['C', 'Cycle follow angle'], ['V', 'See-through plants on/off'], ['Y', 'Trigger a random event for the current fish'], ['F', 'Drop food under the mouse cursor'], ['K', 'Surprise me'], ['M', 'Move selected object / fish (WASD · Q/E · arrows · Enter)'], ['J', 'Paint brush on/off (Decor tab)'], ['D / R', 'Duplicate / rotate selected decor'], ['Del', 'Delete selected (fish: Shift+Del = whole species)'], ['Ctrl+Z / Ctrl+Y', 'Undo / redo'], ['G', 'Focus camera on selection'], ['Home / 0', 'Fit whole tank'], ['1 – 5', 'Camera presets: front, 3/4, top, low, side'], ['T', 'Auto-orbit'], ['W A S D Q E', 'Fly the camera (Shift = fast)'], ['P', 'Photo'], ['H / X', 'Hide panels / hide everything'], ['F11', 'Fullscreen'], ['Z', 'Screensaver mode'], ['Esc', 'Cancel / deselect / stop following / brush off'], ['?', 'This list']);
  /* Surprise: show real room colours in the menus */
  const sur = this.surprise; this.surprise = async function () { await sur.call(this); try { this.syncRoom(); } catch (e) { } UI.render(); App.emit('settings'); };
  const ob = App.rebuildTank ? App.rebuildTank.bind(App) : null; /* manual room changes also refresh */
  const ft = this.fishTab; this.fishTab = function (P) { ft.call(this, P); const rg = h('input', { type: 'range', min: .1, max: 4, step: .1, value: S.huntRate }), ro = h('output', {}, S.huntRate.toFixed(1)); rg.oninput = () => { S.huntRate = +rg.value; ro.textContent = S.huntRate.toFixed(1); };
    P.append(h('h3', {}, 'Hunting & swim height'), h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.predation !== false, onchange: e => { S.predation = e.target.checked; App.dirty(); } }), ' Big fish chase and eat much smaller fish (the eaten fish returns offscreen, so counts never change)'), h('div', { class: 'row' }, h('label', {}, 'Hunt frequency'), rg, ro),
      h('div', { class: 'row s' }, h('label', {}, 'Default swim height'), h('select', { onchange: e => { S.zoneAll = e.target.value; for (const a of sim.agents) a.retarget = 0; App.dirty(); } }, [['free', 'Whole tank — up and down'], ['top', 'Near the top'], ['mid', 'Mid-water'], ['bottom', 'Near the bottom'], ['cycle', 'Rotate: bottom → middle → top']].map(([v, l]) => h('option', { value: v, selected: S.zoneAll === v }, l)))), h('div', { class: 'note' }, 'Per species: select a fish and use “Swim zone” in the right-hand panel.')); };
  UI.render();
};
V8.partColor = function (o) { const m = o.material, c = m.color.clone(); try { if (m.map && m.map.image) { const cv = document.createElement('canvas'); cv.width = cv.height = 4; const x = cv.getContext('2d'); x.drawImage(m.map.image, 0, 0, 4, 4); const d = x.getImageData(0, 0, 4, 4).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 64; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } c.multiply(new THREE.Color(r / 16 / 255, g / 16 / 255, b / 16 / 255)); } } catch (e) { } return '#' + c.getHexString(); };
V8.syncRoom = function () { const S = A.App.S, got = {}; A.App.scene.sc.traverse(o => { const p = o.userData && o.userData.part; if (p && o.material && o.material.color && !got[p]) got[p] = this.partColor(o); }); if (got.wall) S.roomWall = got.wall; if (got.floor) S.roomFloor = got.floor; if (got.ceil) S.roomCeil = got.ceil; if (got.skirt) S.roomSkirt = got.skirt; };
/* ---------- swim zones + never park at the surface/floor ---------- */
V8.zoneFor = function (a) { const S = A.App.S; let m = a.entry && a.entry.zone && a.entry.zone !== 'auto' ? a.entry.zone : S.zoneAll; if (m === 'cycle') m = ['bottom', 'mid', 'top'][Math.floor(performance.now() / 30000 + a.id * .37) % 3]; return ZONES[m] || ZONES.free; };
V8.zonePre = function (dt) {
  const App = A.App, T = App.tank, sim = App.sim;
  for (const a of sim.agents) { if (a.dead || a.kind !== 'swimmer') continue; const z = this.zoneFor(a); if (!a.zone || a.zone[0] !== z[0] || a.zone[1] !== z[1]) { a.zone = z.slice(); if (!a.xAim) a.retarget = 0; }
    if (z[0] === 0 && z[1] === 1 && !a.xAim && !a.xScr && !a.xHunt) { const gy = T.groundY(a.x, a.z), rel = (a.y - gy) / Math.max(1, T.waterY - gy); if (rel > .9 || rel < .05) a.xEdge = (a.xEdge || 0) + dt; else a.xEdge = 0; if (a.xEdge > 12) { a.xEdge = 0; try { sim.pick(a.goal, Math.max(a.len * .47 + 4, sim.margin(a.len, T.h * .5) + 3), .22, .78, a.len + 6); a.retarget = rr(7, 12); } catch (e) { } } } }
};
/* ---------- predation ---------- */
V8.offscreen = function (len) {
  const App = A.App, T = App.tank, cam = App.scene.cam; cam.updateMatrixWorld(); const fr = new THREE.Frustum(), M = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(M); let far = null, fd = -1;
  for (let k = 0; k < 70; k++) { const p = T.randomPoint(len * .6 + 2, 0, 1); if (!p) continue; const c = new THREE.Vector3(p.x, p.y, p.z); if (!fr.intersectsSphere(new THREE.Sphere(c, len * 1.6 + 2))) return { x: p.x, y: p.y, z: p.z, hidden: true }; const d = c.distanceTo(cam.position); if (d > fd) { fd = d; far = p; } }
  far = far || { x: 0, y: T.waterY * .5, z: 0 }; return { x: far.x, y: far.y, z: far.z, hidden: false };
};
V8.startHunt = function (p, pref, force, opt) {
  const App = A.App, sim = App.sim, maxL = p.len * .4; let best = pref || null, bd = Infinity;
  if (!best) { const R = force ? 1e9 : p.len * 14 + 80, R2 = R * R;
    for (const o of sim.agents) { if (o === p || o.dead || o.kind !== 'swimmer' || o.key === p.key || o.len > maxL || o.len < p.len * .035 || o.xGulp || o.xHunted || o.xHunt || o.xGrow) continue; const d = (o.x - p.x) ** 2 + (o.y - p.y) ** 2 + (o.z - p.z) ** 2; if (d < R2 && d < bd) { bd = d; best = { ag: o }; } }
    for (const g of App.schools.groups) { if (g.len > maxL) continue; for (let i = 0; i < g.n; i++) { if (g.dead[i] > 0) continue; const d = (g.pos[i * 3] - p.x) ** 2 + (g.pos[i * 3 + 1] - p.y) ** 2 + (g.pos[i * 3 + 2] - p.z) ** 2; if (d < R2 && d < bd * .8) { bd = d; best = { g, i }; } } } }
  if (!best) return false; V8.clr && V8.clr(p); p.xHunt = { tgt: best, t: 0, max: force ? 24 : 16, phase: 'chase' }; p.xHunt.force = !!force; const eP = opt && opt.escP !== undefined ? opt.escP : .4; if (Math.random() < eP) { if (best.ag) { const o = best.ag, c = V8.pickCover(o); if (c) { p.xHunt.esc = true; p.xHunt.cover = c; p.xHunt.fast = rr(2.3, 3.3); p.xHunt.max = rr(5, 6); } } else { p.xHunt.esc = true; p.xHunt.max = rr(5, 6); } } else if (opt && opt.escP !== undefined) p.xHunt.max = 14; if (best.ag) best.ag.xHunted = p; return true;
};
V8.endHunt = function (p) { const H = p.xHunt; if (!H) return; if (H.tgt.ag) { H.tgt.ag.xHunted = null; H.tgt.ag.xFlee = null; } p.xHunt = null; p.xAim = null; p.xHCd = rr(30, 75) / Math.max(.1, A.App.S.huntRate); };
V8.huntPre = function (dt) {
  const App = A.App, S = App.S, sim = App.sim, L = sim.agents; const noAuto = S.predation === false; if (noAuto) for (const p of L) if (p.xHunt && !p.xHunt.force) this.endHunt(p);
  const act = this.actors(); let active = 0; for (const p of L) { if (p.prof && p.prof.predator) p.cool = Math.max(p.cool || 0, 8); if (p.xHunt) active++; }
  for (const p of L) { if (p.dead || p.kind !== 'swimmer' || p.xHunt || p.len < 12 || p.xGulp || p.xScr || p.xPilot || noAuto || (this.mv && this.mv.ag === p) || !act.has(p)) continue; p.xHCd = (p.xHCd === undefined ? rr(8, 35) : p.xHCd) - dt * S.huntRate; if (p.xHCd <= 0) { if (active < 2 && this.startHunt(p, null, false)) active++; else p.xHCd = rr(10, 20); } }
  for (const p of L) if (p.xHunt && p.xHunt.phase === 'chase') this.hunting(p, dt);
};
V8.hunting = function (p, dt) {
  const App = A.App, H = p.xHunt, m = App.sim.mouth(p, {}); H.t += dt; let tx, ty, tz, tl, px, py, pz, ok = true;
  if (H.tgt.ag) { const o = H.tgt.ag; if (o.dead || o.xGulp || !App.sim.agents.includes(o)) ok = false; else { px = o.x; py = o.y; pz = o.z; tx = o.x + Math.sin(o.yaw) * (o.speed || 0) * .3; ty = o.y; tz = o.z + Math.cos(o.yaw) * (o.speed || 0) * .3; tl = o.len; o.xFlee = { from: p, t: 1.2 }; if (H.esc) { const c = H.cover; o.xHide = { t: 3, x: c.x, y: c.y, z: c.z }; o.xAim = V8.mkAim(o, c.x, c.y, c.z, H.fast || 2.4); if (H.t > 2.5 && Math.hypot(o.x - c.x, o.z - c.z) < 5 + o.len) { H.escaped = true; ok = false; } } } }
  else { const g = H.tgt.g, i = H.tgt.i; if (!App.schools.groups.includes(g) || g.dead[i] > 0) ok = false; else { px = tx = g.pos[i * 3]; py = ty = g.pos[i * 3 + 1]; pz = tz = g.pos[i * 3 + 2]; tl = g.len; const dx = px - p.x, dy = py - p.y, dz = pz - p.z, d = Math.hypot(dx, dy, dz) + .01; if (d < p.len * 5) { const k = dt * g.cruise * g.len * 3 / d; g.vel[i * 3] += dx * k; g.vel[i * 3 + 1] += dy * k * .5; g.vel[i * 3 + 2] += dz * k; } } }
  if (!ok || H.t > H.max) { const o = H.tgt.ag; const esc = H.escaped; this.endHunt(p); if (esc && o) { o.xHide = { t: rr(7, 12), x: H.cover.x, y: H.cover.y, z: H.cover.z }; o.xFlee = null; try { V8.afterEscape(p, o, H); } catch (e) { } } return; }
  const d = Math.hypot(px - m.x, py - m.y, pz - m.z); const cl = d < p.len * .9; if (cl) { tx = px; ty = py; tz = pz; } p.xAim = V8.mkAim(p, tx, ty, tz, cl ? 3 : 2.2); p.goal = { x: tx, y: ty, z: tz }; p.retarget = 1;
  if ((!H.esc || H.tgt.g && false) && d < p.len * .22 + tl * .35) { H.phase = 'gulp'; H.gt = 0; H.big = !!(H.tgt.ag && H.tgt.ag.len > p.len * .28); H.dur = H.big ? .95 : .45; try { H.cols = V8.preyCols(H); V8.slowmo(p, H); } catch (e) { } H.P0 = [px, py, pz]; H.tl = tl; if (H.tgt.ag) { const o = H.tgt.ag; o.xGulp = p; H.L0 = o.len; o.xFlee = o.xHide = o.xAim = null; } else { const g = H.tgt.g, i = H.tgt.i; g.xSz = g.xSz || {}; g.xSz[i] = g.sz[i]; H.L0 = g.sz[i]; g.xEaten = g.xEaten || new Set(); g.xEaten.add(i); } p.xAim = null; }
};
V8.huntPost = function (dt) {
  const App = A.App, sim = App.sim;
  for (const p of sim.agents) { if (p.xChew > 0) { p.xChew -= dt; p.speed *= 1 - Math.min(1, dt * 2.5); p.roll = Math.sin(p.xChew * 34) * .28 * Math.min(1, p.xChew * 2); }
    const H = p.xHunt; if (!H || H.phase !== 'gulp') continue; H.gt += dt; const k = clamp(H.gt / H.dur, 0, 1), kk = H.big ? clamp(k * 3.2, 0, 1) : k, e = kk * kk * (3 - 2 * kk), m = sim.mouth(p, {}), x = H.P0[0] + (m.x - H.P0[0]) * e, y = H.P0[1] + (m.y - H.P0[1]) * e, z = H.P0[2] + (m.z - H.P0[2]) * e;
    if (H.tgt.ag) { const o = H.tgt.ag; if (!sim.agents.includes(o)) { p.xHunt = null; continue; } o.x = x; o.y = y; o.z = z; o.speed = 0; if (H.big) { /* big prey: clamp it crosswise in the jaws and shake, no shrinking; the burst of pieces hides the end */ o.yaw = p.yaw + Math.PI / 2 + Math.sin(H.gt * 22) * .28; o.pitch = 0; o.roll = Math.sin(H.gt * 17) * .3; p.yaw += Math.cos(H.gt * 24) * 5 * dt; p.speed *= 1 - Math.min(1, dt * 3); o.len = H.L0 * (k < .9 ? 1 : 1 - (k - .9) / .1 * .96); } else { o.yaw = p.yaw; o.pitch = p.pitch; o.len = H.L0 * (1 - e * .96); } } else { const g = H.tgt.g, i = H.tgt.i; if (!App.schools.groups.includes(g)) { p.xHunt = null; continue; } g.pos[i * 3] = x; g.pos[i * 3 + 1] = y; g.pos[i * 3 + 2] = z; g.vel[i * 3] = g.vel[i * 3 + 1] = g.vel[i * 3 + 2] = 0; g.sz[i] = H.L0 * (1 - e * .96); }
    if (k >= 1) { this.biteFx(m, p, H.tl, H.cols); if (H.tgt.ag) { const o = H.tgt.ag, q = this.offscreen(H.L0); o.xFlee = o.xHide = o.xChase = o.xAim = null; o.xGulp = null; o.xHunted = null; o.x = q.x; o.y = q.y; o.z = q.z; o.goal = { x: q.x, y: q.y, z: q.z }; o.retarget = 0; o.len = H.L0 * .05; o.xGrow = { t: 0, L0: H.L0, dur: q.hidden ? 1 : 2.2 }; o.speed = 0; o.roll = 0; } else { const g = H.tgt.g, i = H.tgt.i; g.dead[i] = rr(5, 9); } p.hunger = 0; p.fedT = 3; p.xChew = 1; p.xHunt = null; p.xAim = null; p.xHCd = rr(30, 75) / Math.max(.1, App.S.huntRate); } }
  for (const o of sim.agents) if (o.xGrow) { const G = o.xGrow; G.t += dt; const k = clamp(G.t / G.dur, 0, 1); o.len = G.L0 * (.05 + .95 * k * k * (3 - 2 * k)); if (k >= 1) { o.len = G.L0; o.xGrow = null; } }
};
V8.biteFx = function (m, p, preyLen) {
  const App = A.App, sc = App.scene, f = new THREE.Vector3(Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch)), L = Math.max(2, preyLen);
  const mk = (n, col, size, spread, life) => { const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), vel = []; for (let i = 0; i < n; i++) { pos[i * 3] = m.x + rr(-.3, .3) * L; pos[i * 3 + 1] = m.y + rr(-.3, .3) * L; pos[i * 3 + 2] = m.z + rr(-.3, .3) * L; const d = new THREE.Vector3(rr(-1, 1), rr(-.6, 1), rr(-1, 1)).normalize().multiplyScalar(Math.pow(Math.random(), 1.6) * spread * L).addScaledVector(f, rr(-.2, 1) * L * .8); vel.push([d.x, d.y, d.z]); } g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: col, size, transparent: true, opacity: .9, depthWrite: false, sizeAttenuation: true })); pts.frustumCulled = false; sc.fishG.add(pts); this.fx2.push({ pts, vel, t: 0, life, drift: col === 0xb02a2a ? .5 : 0 }); };
  mk(10 + (Math.random() * 10 | 0), 0xdfe9ef, Math.max(.4, L * .07), 2.2, rr(.8, 1.2));
  if (App.S.blood !== false && Math.random() < .4) { mk(3 + (Math.random() * 4 | 0), 0xb02a2a, Math.max(.8, L * rr(.18, .32)), 1.2, rr(1.2, 2)); }
  sc.burst(m.x, m.y, m.z, L * .5);
};
V8.fxTick2 = function (dt) {
  const sc = A.App.scene; for (let i = this.fx2.length - 1; i >= 0; i--) { const d = this.fx2[i]; d.t += dt; const P = d.pts.geometry.attributes.position, dr = Math.exp(-dt * 2.2); for (let k = 0; k < d.vel.length; k++) { const v = d.vel[k]; v[0] *= dr; v[1] = v[1] * dr + d.drift * dt * 3; v[2] *= dr; P.array[k * 3] += v[0] * dt; P.array[k * 3 + 1] += v[1] * dt; P.array[k * 3 + 2] += v[2] * dt; } P.needsUpdate = true; const k = d.t / d.life; d.pts.material.opacity = Math.max(0, .9 * (1 - k * k)); if (k >= 1) { sc.fishG.remove(d.pts); d.pts.geometry.dispose(); d.pts.material.dispose(); this.fx2.splice(i, 1); } }
};
/* event: Hunt (uses the real system) */
V8.EVENTS.predation = { label: 'The hunt is on', ok: (a, c) => c.fish.some(f => f.len >= 12), async run(a, c) {
  const App = A.App, big = c.fish.filter(f => f.len >= 12), canPrey = a.len < Math.max(...c.fish.map(f => f.len)) * .4; let pred = null, ag = a;
  const preyFor = p => c.fish.some(o => o !== p && o.key !== p.key && o.len <= p.len * .4) || App.schools.groups.some(g => g.len <= p.len * .4);
  if (canPrey) { pred = c.fish.filter(f => f.len >= a.len * 2.5 && f.key !== a.key).sort((x, y) => (x.x - a.x) ** 2 + (x.z - a.z) ** 2 - ((y.x - a.x) ** 2 + (y.z - a.z) ** 2))[0]; if (pred && V8.startHunt(pred, { ag: a }, true)) return a; }
  pred = a.len >= 12 && preyFor(a) ? a : (big.filter(preyFor).sort((x, y) => y.len - x.len)[0] || a); if (pred.len < 12) return null;
  if (!preyFor(pred)) { const kind = pick(['minnow', 'tetra', 'anthias', 'silverside', 'damsel']), g = await App.schools.add('hf:' + kind, 16, { len: clamp(pred.len * .2, 3, 12) }); if (!g) return null; const T = App.tank, cp = Math.cos(pred.pitch), d = Math.max(pred.len * 3.5, 40), q = { x: pred.x + Math.sin(pred.yaw) * cp * d, y: pred.y, z: pred.z + Math.cos(pred.yaw) * cp * d }; T.clampPoint(q, 6, 0); const cy = clamp(pred.y, T.groundY(q.x, q.z) + 8, T.waterY * .85); for (let i = 0; i < g.n; i++) { g.pos[i * 3] = q.x + rr(-12, 12); g.pos[i * 3 + 1] = cy + rr(-8, 8); g.pos[i * 3 + 2] = q.z + rr(-12, 12); g.vel[i * 3] = g.vel[i * 3 + 1] = g.vel[i * 3 + 2] = 0; g.dead[i] = 0; } }
  return V8.startHunt(pred, null, true) ? pred : null; } };
})();
