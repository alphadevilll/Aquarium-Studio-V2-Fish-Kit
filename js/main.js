/* Aquarium Studio app: state, tank/decor/fish management, interaction, save/load, main loop. */
(function () {
const A = window.AQ, clamp = A.clamp, rr = (a, b) => a + (b - a) * Math.random(), $ = q => document.querySelector(q);
const App = A.App = {
  S: Object.assign({}, A.DEFAULTS), stock: [], sel: null, placing: null, ev: {}, uid: 1, fps: 60, hooks: {}, followId: 0, loaded: false,
  on(e, f) { (this.ev[e] = this.ev[e] || []).push(f); }, emit(e, a) { for (const f of this.ev[e] || []) try { f(a); } catch (x) { A.fail(x); } },
  toast(m) { const t = $('#toast'), d = document.createElement('div'); d.textContent = m; t.appendChild(d); setTimeout(() => d.remove(), 2600); },
  /* ---------------------------------------------------------------- boot */
  async boot() {
    const cv = $('#cv'); this.cv = cv; const sc = this.scene = new A.Scene(cv); this.lib = new A.Lib(sc);
    this.tank = new A.Tank(this.S.shape, this.S.w, this.S.h, this.S.d, { relief: this.S.relief, level: this.S.waterLevel, bank: this.wantBank(this.S), wallRough: this.S.wallRough, terrain: this.S.terrain, bankW: this.S.bankW, bankH: this.S.bankH, sides: { n: this.S.sideN !== false, s: this.S.sideS !== false, e: this.S.sideE !== false, w: this.S.sideW !== false }, feat: this.S.feat, bumps: this.bumpsOf(this.S) }); this.sim = new A.Sim(this.tank); this.views = new Map(); this.decorSeq = 0;
    let st = null; try { st = JSON.parse(localStorage.getItem('aq.state') || 'null'); } catch (e) { }
    this.lib.onChange = it => this.emit('lib', it); await this.lib.init();
    if (A.AssetManager) await A.AssetManager.init();
    await A.FishKit.init();
    if (A.AssetManager) await A.AssetManager.restoreExternal();
    if (!this.lib.fishItem('abeny')) { const abeny = this.lib.add({ key: 'fk:abeny', src: 'm', cat: 'fish', id: 'abeny', label: 'Abeny / Dwarf pufferfish', tags: ['puffer', 'fish kit'], thumb: 'thumbnails/fishkit/abeny.webp', thumbAlt: 'assets/fish/abeny_cover.webp', fishKit: true }); abeny.prof = A.fishProfile('abeny'); abeny.prof.len = 5; abeny.prof.cruise = 0.35; abeny.prof.school = [1, 1]; }
    A.FishKit.registerObjectKit(this.lib);
    sc.setTank(this.tank, this.S); this.schools = new A.Schools(this); this.resize(); addEventListener('resize', () => this.resize()); this.bindInput();
    if (st && st.v === 1 && st.S) { if (st.S.hdGlow === .5) st.S.hdGlow = .3; await this.loadState(st); } else if (A.compose) await A.compose({ first: true }); else await this.applyHabitat('planted');
    sc.fit(); this.applyPerfMode(); this.loaded = true; this.emit('boot'); this.afterDecor(); let last = performance.now(), acc = 0, fr = 0;
    this._bootAt = last; const loop = (now) => { requestAnimationFrame(loop); const raw = Math.max(0, (now - last) / 1000), dt = Math.min(.1, raw); last = now; this.frame(dt * Math.max(0, this.S.timeScale === undefined ? 1 : this.S.timeScale)); acc += Math.min(raw, 1.5); fr++; if (acc > .5) { this.fps = fr / acc; fr = 0; acc = 0; this.governor(now); this.emit('stats'); } };
    requestAnimationFrame(loop); setTimeout(() => this.thumbsAll(), 1200);
  },
  resize() { this.scene.resize(innerWidth, innerHeight); },
  thumbsAll() { const its = this.lib.items.filter(i => !i.thumb && !i.fishKit); its.sort((a, b) => (a.src === 'p' ? 0 : a.cat === 'fish' ? 1 : 2) - (b.src === 'p' ? 0 : b.cat === 'fish' ? 1 : 2)); this.thumbTotal = its.length; its.forEach(i => this.lib.queueThumb(i)); },
  /* ---------------------------------------------------------------- frame */
  frame(dt) {
    this.fly(dt);
    const S = this.S, sim = this.sim, sc = this.scene; sim.params.speed = S.fishSpeed; sim.params.school = S.school; sim.params.activity = S.activity; sim.params.night = !!S.nightRest && sc.day < .16; sim.params.predation = S.predation !== false; sim.params.respawn = S.respawnEaten === false ? 0 : 14;
    // Deterministic fixed-step brain simulation. Render interpolation prevents the fish
    // heading/body from visibly stepping when the browser frame rate fluctuates.
    const slow = this.slow || 1, fixed = slow / 60; dt *= slow;
    this._simAccumulator = Math.min((this._simAccumulator || 0) + Math.min(dt, .1), fixed * 3);
    let steps = 0;
    while (this._simAccumulator >= fixed - 1e-6 && steps < 3) {
      for (const a of sim.agents) {
        const p = a._prevPose || (a._prevPose = { x: a.x, y: a.y, z: a.z, yaw: a.yaw, pitch: a.pitch });
        p.x = a.x; p.y = a.y; p.z = a.z; p.yaw = a.yaw; p.pitch = a.pitch;
      }
      sim.step(fixed);
      this._simAccumulator -= fixed;
      steps++;
    }
    const renderAlpha = this._alpha = Math.min(1, this._simAccumulator / fixed);
    for (const a of sim.agents) { const v = this.views.get(a.id); if (v) { if (v.fishKit) A.FishKit.update(v.actor, a, dt, S, renderAlpha); else { this.lib.poseFish(v, a, dt, S, a.entry); if (a.xSpin) v.root.rotateZ(a.xSpin); const p = a._prevPose; if (p && Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) < a.len) { v.root.position.x -= (a.x - p.x) * (1 - renderAlpha); v.root.position.y -= (a.y - p.y) * (1 - renderAlpha); v.root.position.z -= (a.z - p.z) * (1 - renderAlpha); } } } }
    if (sim.events.length) { for (const e of sim.events.splice(0)) if (e.type === 'eat') sc.burst(e.x, e.y, e.z, e.s); }
    for (const d of sc.decor) { const m = d.obj.userData.mixer; if (m) m.update(dt); }
    if (S.cam === 'fpv' && this.followId) { const v = this.views.get(this.followId); if (v) v.root.visible = false; }
    this.schools.update(dt); this.label();
    sc.update(dt, sim);
  },
  label() {
    let el = this._lab; if (!el) { el = this._lab = document.createElement('div'); el.className = 'tag'; document.body.appendChild(el); }
    const s = this.sel, sc = this.scene; if (!s || document.body.classList.contains('hide-ui') || document.body.classList.contains('zen') || (this.S.cam === 'fpv')) { el.style.display = 'none'; return; }
    const v = this._v3 || (this._v3 = new THREE.Vector3()); let txt;
    el.classList.toggle('fishsel', s.type === 'fish'); if (s.type === 'fish') { const a = s.agent, it = this.lib.fishItem(a.key); v.set(a.x, a.y + a.len * .55 + 1.5, a.z); txt = (it ? it.label : a.key) + ' · ' + a.len.toFixed(0) + ' cm'; }
    else { const d = s.rec; v.set(d.obj.position.x, d.obj.position.y + d.h * (d.it.s || 1) + 2, d.obj.position.z); txt = d.item.label; }
    v.project(sc.cam); if (v.z > 1) { el.style.display = 'none'; return; }
    el.style.display = 'block'; el.textContent = txt; el.style.left = ((v.x * .5 + .5) * innerWidth) + 'px'; el.style.top = ((-v.y * .5 + .5) * innerHeight) + 'px';
  },
  /* ---------------------------------------------------------------- settings changes */
  applyPerfMode() { const m = this.S.perfMode, i = A.PERF.findIndex(p => p.id === m); if (i >= 0) this.scene.setPerf(i); else if (this.scene.perfIdx == null) this.scene.setPerf(1); this.emit('stats'); },
  /** adaptive quality: drops detail fast when fps is low, climbs back slowly when there is headroom */
  governor(now) {
    if (!this.loaded) return; const fps = this.fps;
    const kitViews = [...this.views.values()].filter(v => v.fishKit);
    const kitQuality = fps < 40 ? 'low' : fps > 50 ? 'auto' : (this._kitQuality || 'auto');
    if (kitQuality !== this._kitQuality) { this._kitQuality = kitQuality; for (const v of kitViews) { try { v.actor.setDetail(kitQuality); } catch (e) {} } }
    if (this.S.perfMode !== 'auto') return;
    const sc = this.scene, idx = sc.perfIdx == null ? 1 : sc.perfIdx; this._g = this._g || { hi: 0, lo: 0, cool: 0, noUp: 0 };
    const g = this._g; if (now < g.cool || now < (this._bootAt || 0) + 7000) return;   // loading hitches must not lower quality
    const touch = matchMedia('(pointer:coarse)').matches, low = touch ? 26 : 38, high = touch ? 45 : 54;
    const floor = fps < 15 ? A.PERF.length - 1 : A.PERF.length - 2;
    if (fps < low) { g.hi = 0; if (++g.lo >= 4 && idx < floor) { sc.setPerf(idx + 1); g.lo = 0; g.cool = now + 2000; g.noUp = now + 12000; } }
    else { g.lo = 0; if (fps > high) { if (++g.hi >= 6 && idx > 1 && now > g.noUp) { sc.setPerf(idx - 1); g.hi = 0; g.cool = now + 3000; } } else g.hi = 0; }
  },
  set(k, v, tag) {
    const S = this.S; S[k] = v; if (k === 'perfMode') { this.applyPerfMode(); this.dirty(); return; } const sh = A.SHAPES[S.shape];
    if (k === 'shape') { const d = sh.dims; S.w = d[0]; S.h = d[1]; S.d = d[2]; tag = 'tank'; }
    if (k === 'w') { if (sh.lockD) S.d = v; if (sh.lockH) S.h = v; }
    if (k === 'd' && sh.lockD) S.w = v; if (k === 'h' && sh.lockH) S.w = v;
    if (k === 'water') { const w = A.WATER[v]; S.waterColor = w.color; S.murk = w.murk; S.tint = w.tint; S.rayHaze = w.haze; tag = 'tank'; }
    if (k === 'stand') { S.standColor = A.STANDC[v] || S.standColor; }
    if (k === 'frame' && v !== 'none' && S.frameColor === '#000000') S.frameColor = '#0f1418';
    if (k === 'fishScale') { tag = 'fish'; if (this.schools) this.schools.setFishScale(v); }
    if (k === 'boundary') { this.rebuildTank(); this.scene.fit(); this.dirty(); return; }
    if (tag === 'tank') { this._resized = k === 'w' || k === 'd' || k === 'h'; this.rebuildTank(); this._resized = false; } else if (tag === 'env') { this.scene.buildEnv(); this.scene.look(); } else if (tag === 'fish') this.refit(); else if (tag === 'cam') this.camSettings(); else this.scene.look();
    if (['shape', 'water', 'stand'].includes(k) || (['w', 'h', 'd'].includes(k) && (sh.lockD || sh.lockH))) { if (['shape', 'water', 'stand'].includes(k)) this.emit('settings'); else { for (const kk of ['w', 'h', 'd']) { const i = document.getElementById('f_' + kk); if (i) { i.value = S[kk]; if (i.nextSibling) i.nextSibling.textContent = Math.round(S[kk]); } } } } this.dirty();
  },
  camSettings() { this.scene.cam.fov = this.S.fov; this.scene.applyView(); this.scene.look(); },
  rebuildTank(fit) {
    const S = this.S, old = this.tank; this.tank = new A.Tank(S.shape, S.w, S.h, S.d, { relief: S.relief, level: S.waterLevel, bank: this.wantBank(S), wallRough: S.wallRough, terrain: S.terrain, bankW: S.bankW, bankH: S.bankH, sides: { n: S.sideN !== false, s: S.sideS !== false, e: S.sideE !== false, w: S.sideW !== false }, feat: S.feat, bumps: this.bumpsOf(S) }); this.sim.setTank(this.tank); if (this.schools) this.schools.setTank();
    if (S.adaptDecor && old && !this._noAdapt && (old.A !== this.tank.A || old.B !== this.tank.B || old.h !== this.tank.h)) { const rx = this.tank.A / old.A, rz = this.tank.B / old.B, k = clamp(Math.cbrt(rx * rz * this.tank.h / old.h), .2, 6); for (const d of this.scene.decor) { d.it.x *= rx; d.it.z *= rz; d.it.s = (d.it.s || 1) * k; } }
    let relay = null;
    if (this._resized && !S.adaptDecor && old && (old.A !== this.tank.A || old.B !== this.tank.B)) { const rx = this.tank.A / old.A, rz = this.tank.B / old.B; relay = { rx, rz, ar: rx * rz };   // spread scenery and fish across the new floor
      for (const d of this.scene.decor) { if (d.it.free) continue; d.it.x *= rx; d.it.z *= rz; } for (const a of this.sim.agents) { a.x *= rx; a.z *= rz; a.goal.x *= rx; a.goal.z *= rz; } }
    this.scene.setTank(this.tank, S);
    for (const d of this.scene.decor) this.scene.placeDecor(d);
    if (relay && relay.ar > 1.3) this.topUp(relay.ar); this.refit(); this.afterDecor(); if (fit !== false && (old.w !== this.tank.w || old.h !== this.tank.h || old.d !== this.tank.d || old.shape !== this.tank.shape)) this.scene.fit(); this.emit('stats');
  },
  /** after a tank grows: add more of what is already in it (plants, rocks, fish) so the bigger floor is not empty */
  async topUp(ar) {
    const t = this.tank, src = this.scene.decor.filter(d => d.item && !d.it.free && !d.surface), want = clamp(Math.round(src.length * (Math.min(ar, 8) - 1) * .55), 0, Math.max(0, 380 - this.scene.decor.length)), jobs = [];
    for (let i = 0; i < want && src.length; i++) { const d = src[(Math.random() * src.length) | 0], p = t.randomPoint(Math.max(3, d.r * .4), 0, 0); jobs.push(this.addDecor({ key: d.item.key, x: p.x, z: p.z, ry: rr(0, 6.28), s: (d.it.s || 1) * rr(.8, 1.2), tilt: d.it.tilt, roll: d.it.roll, tint: d.it.tint }, true)); }
    for (const e of this.stock.slice()) { const f = clamp(Math.round(e.n * Math.min(ar, 6) * .7), e.n, 80); if (f > e.n) this.setStockN(e, f); }
    await Promise.all(jobs); this.settleAll(); this.afterDecor();  this.refit();
  },
  /** fish lengths depend on species size, global scale and tank */
  refit() { for (const a of this.sim.agents) { const e = a.entry; a.len = A.capLen(a.prof.len * this.S.fishScale, this.tank) * e.scale * (e.k || 1); a.speedVar = a.speedBase * e.speed; this.sim.fit(a); } this.emit('stats'); },
  /** keep plants/corals out of rocks and wood (they used to grow through them) */
  settle(rec) {
    const solid = c => c.item && ['rocks', 'wood', 'props'].includes(c.item.cat); if (!rec.item || solid(rec) || rec.it.free) return; const s = rec.it, pr = (rec.r || 4) * (rec.se || s.s || 1) * .35;
    for (let k = 0; k < 3; k++) { let moved = false; for (const o of this.scene.decor) { if (o === rec || !solid(o)) continue; const os = o.it, R = Math.max(o.r, o.h * .3) * (o.se || os.s || 1) * .72, dx = s.x - os.x, dz = s.z - os.z, d = Math.hypot(dx, dz), need = R + pr; if (d < need) { const u = d > 1e-3 ? [dx / d, dz / d] : [Math.cos(k * 2), Math.sin(k * 2)]; s.x = os.x + u[0] * need; s.z = os.z + u[1] * need; moved = true; } } if (!moved) break; }
    this.scene.placeDecor(rec);
  },
  settleAll() { for (const d of this.scene.decor) this.settle(d); },
  afterDecor() { this.sim.setObstacles ? this.sim.setObstacles(this.scene.obstacles()) : (this.sim.obstacles = this.scene.obstacles()); this.scene.emitters = this.scene.bubblerList(); this.emit('decor'); this.dirty(); },
  /* ---------------------------------------------------------------- decor */
  zoneXZ(zone) {
    const t = this.tank; let z, x = rr(-.85, .85) * t.A;
    if (zone === 'back') z = rr(-.9, -.4) * t.B; else if (zone === 'mid') z = rr(-.45, .25) * t.B; else if (zone === 'front') z = rr(.15, .8) * t.B; else if (zone === 'focal') { x = rr(-.45, .45) * t.A; z = rr(-.4, .1) * t.B; } else z = rr(-.8, .8) * t.B;
    const p = { x, y: 0, z }; t.clampPoint(p, 6, 0); return p;
  },
  async addDecor(spec, quiet) {
    const it = this.lib.get(spec.key); if (!it) return null; const s = Object.assign({ id: ++this.decorSeq, seed: (Math.random() * 1e6) | 0, x: 0, z: 0, ry: rr(0, Math.PI * 2), s: 1, lift: 0, tilt: 0, roll: 0, tint: '', sway: 1, flip: false }, spec); s.id = spec.id || ++this.decorSeq;
    let o; if (it.src === 'p') o = this.lib.proc(it.id, s.seed); else { try { o = await this.lib.model(it, this.tank); } catch (e) { this.toast('Could not load ' + it.id); return null; } }
    const rec = this.scene.addDecor(s, o.obj, o.info); rec.item = it; if (it.cat === 'plants') this.scene.setShadowFlags(rec.obj, false); if (s.tex) this.scene.setDecorTex(rec, s.tex); if (!quiet) this.settle(rec); if (s.tint) this.scene.placeDecor(rec); if (!quiet) { this.afterDecor(); this.select({ type: 'decor', rec }); } return rec;
  },
  /** add one item to a sensible spot (decor) or the water (fish) */
  async addItem(it, n = 1) {
    if (it.cat === 'fish') { this.addStock(it.id, n); return; }
    const key = it.key, zone = it.cat === 'plants' || it.cat === 'corals' ? 'any' : 'focal', f = this.sizeFactor(it); let last;
    for (let i = 0; i < n; i++) { const p = this.zoneXZ(n > 1 ? 'any' : zone); last = await this.addDecor({ key, x: p.x, z: p.z, s: f * rr(.85, 1.15) }, n > 1); }
    if (n > 1) this.afterDecor(); return last;
  },
  sizeFactor(it) { if (it.src === 'm' || !this.S.adaptDecor) return 1; const t = this.tank; return clamp(Math.min(t.h / 55, Math.max(.75, t.w / 110)), .6, 2.4); },
  removeDecor(rec) { if (this.sel && this.sel.rec === rec) this.select(null); this.scene.removeDecor(rec); this.afterDecor(); },
  async dupDecor(rec) { const s = rec.it; const n = await this.addDecor({ key: rec.item.key, x: s.x + 6, z: s.z + 4, ry: s.ry, s: s.s, lift: s.lift, tilt: s.tilt, roll: s.roll, tint: s.tint, sway: s.sway, flip: s.flip }); return n; },
  async reroll(rec) { const it = rec.item; if (it.src !== 'p') return; const s = rec.it; const keep = { key: it.key, x: s.x, z: s.z, ry: s.ry, s: s.s, lift: s.lift, tilt: s.tilt, roll: s.roll, tint: s.tint, sway: s.sway, flip: s.flip }; this.removeDecor(rec); await this.addDecor(keep); },
  moveDecor(rec) { this.scene.placeDecor(rec); this.afterDecor(); if (this.scene.sel === rec) this.scene.select(rec); },
  clearDecor() { for (const d of this.scene.decor.slice()) this.scene.removeDecor(d); this.select(null); this.afterDecor(); },
  /* ---------------------------------------------------------------- fish */
  addStock(id, n = 1) {
    let e = this.stock.find(s => s.id === id); const it = this.lib.fishItem(id); if (!it) return;
    if (!e) { const prof = it.prof, soc = prof.school[1] > 1 ? 'school' : 'solo'; e = { sid: 's' + (++this.uid), id, n: 0, scale: 1, speed: 1, tint: '#ffffff', social: soc }; this.stock.push(e); }
    this.setStockN(e, e.n + n);
  },
  setStockN(e, n) {
    n = clamp(Math.round(n), 0, 80); const cur = this.sim.agents.filter(a => a.entry === e); const it = this.lib.fishItem(e.id);
    while (cur.length > n) { const a = cur.pop(); this.sim.remove(a); const v = this.views.get(a.id); if (v) { this.scene.fishG.remove(v.fishKit ? v.actor.object : v.root); if (v.fishKit) A.FishKit.dispose(v.actor); this.views.delete(a.id); } if (this.selAgent === a) this.select(null); }
    while (cur.length < n) { const prof = it.prof, len = A.capLen(prof.len * this.S.fishScale, this.tank) * e.scale * rr(.86, 1.14); const a = this.sim.add({ key: e.id, prof, len, group: e.social === 'school' ? e.sid : null, social: e.social }); a.entry = e; a.speedBase = a.speedVar; a.speedVar *= e.speed; cur.push(a); this.makeView(a, it); }
    e.n = n; if (!n) this.stock.splice(this.stock.indexOf(e), 1); this.emit('stock'); this.dirty();
  },
  async makeView(a, it) { try { if (it.fishKit) { const actor = await A.FishKit.create(it.id, a.len); if (!this.sim.agents.includes(a)) { A.FishKit.dispose(actor); return; } actor.object.userData.agent = a; actor.object.userData.kind = 'fish'; actor.object.position.set(a.x, a.y, a.z); A.FishKit.setTint(actor, a.entry.tint); this.views.set(a.id, { fishKit: true, actor, root: actor.object }); this.scene.fishG.add(actor.object); return; } const v = await this.lib.fish(it); if (!this.sim.agents.includes(a)) return; v.root.userData.agent = a; v.root.userData.kind = 'fish'; this.views.set(a.id, v); a.hh = v.hh; if (a.kind === 'crawler' || a.kind === 'amph') this.sim.fit(a); this.scene.fishG.add(v.root); v.varSeed = (a.id * 2654435761 + 977) >>> 0; this.lib.tintFish(v, a.entry.tint); if (this.selAgent === a && !v.fishKit) this.lib.markFish(v, a.id, true); } catch (e) { console.warn('fish load failed', it.id, e); this.toast('Could not load fish ' + it.id); } },
  refreshStock(e) { const it = this.lib.fishItem(e.id); this.refit(); for (const a of this.sim.agents) if (a.entry === e) { const v = this.views.get(a.id); if (v && v.fishKit) A.FishKit.setTint(v.actor, e.tint); else if (v) this.lib.tintFish(v, e.tint); a.group = e.social === 'school' ? e.sid : null; a.social = e.social; } this.dirty(); },
  async reloadSpecies(id) { this.lib.cache.delete('m:fish/' + id); const it = this.lib.fishItem(id); this.lib.cache.delete(it.key); for (const a of this.sim.agents) if (a.key === id) { const old = this.views.get(a.id); if (old) { this.scene.fishG.remove(old.fishKit ? old.actor.object : old.root); if (old.fishKit) A.FishKit.dispose(old.actor); this.views.delete(a.id); } this.makeView(a, it); } },
  clearFish() { for (const e of this.stock.slice()) this.setStockN(e, 0); this.select(null); },
  feed(x, z) { if (x === undefined) { x = rr(-.4, .4) * this.tank.A; z = rr(-.4, .4) * this.tank.B; } this.sim.drop(x, z, Math.round(this.S.feed)); this.toast('Food dropped'); },
  /* ---------------------------------------------------------------- habitats */
  async applyHabitat(key) {
    const h = A.HABITATS[key]; if (!h) return; this.curHab = key; const S = this.S, keepFx = Object.assign({}, S);
    this.clearDecor(); this.clearFish(); this.schools.clear(); S.adaptDecor = false; if (h.tank) { S.w = h.tank[0]; S.h = h.tank[1]; S.d = h.tank[2]; S.shape = 'panoramic'; if (h.tank[0] === h.tank[2]) S.shape = 'cube'; } else if (!['panoramic', 'cube', 'large', 'wideCube', 'tallCube', 'nano'].includes(S.shape)) { const d = A.SHAPES.panoramic.dims; S.shape = 'panoramic'; S.w = d[0]; S.h = d[1]; S.d = d[2]; }
    else if (S.shape === 'panoramic') { const d = A.SHAPES.panoramic.dims; S.w = d[0]; S.h = d[1]; S.d = d[2]; }
    if (h.world && h.tank) { const k = clamp(S.worldScale || 1, .3, 6); S.w = Math.round(h.tank[0] * k); S.d = Math.round(h.tank[2] * k); S.h = Math.round(h.tank[1] * Math.pow(k, .6)); }
    for (const k of ['back', 'frame', 'frameColor', 'stand', 'standColor', 'room', 'env', 'lid', 'lidLight', 'keyColor', 'rayColor', 'keyI', 'rayI', 'raySpread', 'raySharp', 'rayGlow', 'rayHaze', 'rayFade', 'rayAngle', 'rayDir', 'caustics', 'bubbles', 'bubbleSize', 'specks', 'exposure', 'waterColor', 'murk']) if (A.DEFAULTS[k] !== undefined && !(k in (h.set || {}))) S[k] = A.DEFAULTS[k];
    S.substrate = h.sub; if (h.set) Object.assign(S, h.set); const w = A.WATER[h.water]; S.water = h.water; S.waterColor = w.color; S.murk = w.murk; S.tint = w.tint; S.rayHaze = w.haze; if (h.world) { S.murk = Math.min(S.murk, .45); S.rayHaze = Math.min(S.rayHaze || 1, .8); if (!/tea|black/.test(h.water)) { const m = (x, y) => { const c = new THREE.Color(x), d = new THREE.Color(y); return '#' + c.lerp(d, .55).getHexString(); }; S.waterColor = m(S.waterColor, '#1b90c4'); } } this.rebuildTank(false); this.sim.food = [];
    const t = this.tank, areaF = h.huge ? 1 : clamp(Math.sqrt(t.w * t.d / (120 * 50)), .6, 2.2), volF = clamp(t.litres() / 330, .3, 2.2); const jobs = [];
    for (const [ref, n0, zone] of (h.world ? [] : h.decor)) { const key = ref.startsWith('p:') ? (A.hdKey ? A.hdKey(ref, this.S) : ref) : 'm:' + ref.slice(2); const it = this.lib.get(key); if (!it) continue; const n = Math.max(1, Math.round(n0 * (it.cat === 'plants' || it.cat === 'corals' || it.cat === 'rocks' ? areaF : 1)));
      for (let i = 0; i < n; i++) { const p = this.zoneXZ(zone === 'surface' ? 'any' : zone); jobs.push(this.addDecor({ key, x: p.x, z: p.z, s: (h.world ? rr(1, 2.1) * (it.cat === 'rocks' ? 1.3 : 1) : h.huge ? rr(1.5, 3.4) * (it.cat === 'rocks' ? 1.8 : 1) : this.sizeFactor(it)) * rr(.85, 1.2) * (zone === 'focal' ? 1.15 : 1) }, true)); } }
    S.fx = []; if (h.world) jobs.push(...(await this.worldFloor(h)));
    if (t.bank) jobs.push(...(await this.scatterWalls(h)));
    await Promise.all(jobs); this.settleAll(); this.afterDecor(); A.Fx.build(this.scene); for (const [ty, n] of h.fxAuto || []) for (let i = 0; i < n; i++) this.addFx(ty, true); if ((h.fxAuto || []).some(f => f[0] === 'fall')) { this.rebuildTank(false); this.settleAll(); }
    if (h.schools) for (const [sp, n, o] of h.schools) await this.schools.add(sp, n, o);
    for (const [id, n] of h.fish) { if (!this.lib.fishItem(id)) continue; const it = this.lib.fishItem(id), big = it.prof.len > 30; this.addStock(id, Math.max(1, Math.round(n * (big ? Math.min(volF, 1.3) : volF)))); }
    if (h.huge && S.perfMode === 'auto' && this.scene.perfIdx < 2) this.scene.setPerf(2);
    this.scene.fit(); this.emit('settings'); this.toast('Habitat: ' + h.label);
  },
  /* ---------------------------------------------------------------- selection & interaction */
  select(s) {
    /* some callers hand over the fish or the object itself instead of a selection */
    if (s && !s.type) s = s.entry && s.kind ? { type: 'fish', agent: s, entry: s.entry } : s.item || s.obj ? { type: 'decor', rec: s } : null;
    { const pv = this.selAgent ? this.views.get(this.selAgent.id) : null; if (pv && !pv.fishKit) this.lib.markFish(pv, 0, false); }
    this.sel = s; this.selAgent = s && s.type === 'fish' ? s.agent : null; { const nv = this.selAgent ? this.views.get(this.selAgent.id) : null; if (nv && !nv.fishKit) this.lib.markFish(nv, this.selAgent.id, true); } if (s && s.type === 'fish' && this.followId && this.S.cam !== 'free') { this.followId = s.agent.id; this.rigFresh = true; } this.scene.select(s && s.type === 'decor' ? s.rec : null);
    this.emit('selection', s);
  },
  bumpsOf(S) { return (S.fx || []).filter(f => f.t === 'fall' && f.r).map(f => ({ x: f.cx, z: f.cz, r: f.r, h: f.hb })); },
  addFx(type, quiet) { const t = this.tank, sp = A.Fx.spot(t, type); if ((type !== 'whirl') && !t.bank && !quiet) { this.toast('Waterfalls need a walled world (Scene → Walled world)'); } this.S.fx = this.S.fx || []; this.S.fx.push(Object.assign({ t: type }, sp)); if (sp.r && !quiet) this.rebuildTank(false); else A.Fx.build(this.scene); this.dirty(); },
  clearFx() { this.S.fx = []; this.rebuildTank(false); this.dirty(); },
  resizeWorld(k) { this.S.worldScale = k; const h = A.HABITATS[this.curHab]; if (h && h.world) this.applyHabitat(this.curHab); else this.toast('Load a walled “WORLD” habitat first, then pick a size'); },
  /* ---- ecology helpers for walled worlds ---- */
  groundNormal(x, z, d = 4) { const t = this.tank, gx = (t.groundY(x + d, z) - t.groundY(x - d, z)) / (2 * d), gz = (t.groundY(x, z + d) - t.groundY(x, z - d)) / (2 * d), l = Math.hypot(gx, 1, gz); return { x: -gx / l, y: 1 / l, z: -gz / l }; },
  refsOf(h) { return (h.decor || []).map(d => this.lib.get(d[0].startsWith('p:') ? d[0] : 'm:' + d[0].slice(2))).filter(Boolean); },
  /** floor scenery for a walled world: clumps and drifts like real habitats (plant beds, boulder fields, marginal fringes at the foot of the banks) rather than uniform scatter */
  async worldFloor(h) {
    const t = this.tank, S = this.S, jobs = [], k = clamp(S.worldScale || 1, .3, 6), dk = clamp(Math.pow(k * k, .7), .25, 4), g = () => rr(-1, 1) + rr(-1, 1) + rr(-1, 1);
    const EDGE = /lotus|lilypad|frogbit|reeds|swampgrass|mangleaf|cypknees|pneumato|cattail|mangrove/, rim = t.bank.rim, A_ = t.A - t.inset, B_ = t.B - t.inset;
    const floorPt = () => { for (let i = 0; i < 30; i++) { const x = rr(-1, 1) * A_, z = rr(-1, 1) * B_; if (t.groundY(x, z) < t.waterY * .45) return { x, z }; } return { x: 0, z: 0 }; };
    const edgePt = () => { for (let i = 0; i < 40; i++) { const sd = Math.random() * 2 * (t.w + t.d), e = rim * rr(.45, 1.05); let x, z; const w = t.w, d = t.d; if (sd < w) { x = -t.A + sd; z = -t.B + e; } else if (sd < w + d) { x = t.A - e; z = -t.B + (sd - w); } else if (sd < 2 * w + d) { x = t.A - (sd - w - d); z = t.B - e; } else { x = -t.A + e; z = t.B - (sd - 2 * w - d); } const gy = t.groundY(x, z); if (gy < t.waterY * .8 && Math.abs(x) < A_ && Math.abs(z) < B_) return { x, z }; } return floorPt(); };
    for (const [ref, n0] of h.decor) {
      const key = ref.startsWith('p:') ? ref : 'm:' + ref.slice(2), it = this.lib.get(key); if (!it) continue;
      const isTrunk = /trunk|mangrove$/.test(key), edge = EDGE.test(key);
      if (isTrunk && S.trunks === false) continue;
      let n = Math.max(1, Math.round(n0 * (isTrunk ? clamp(S.trunkDen === undefined ? 1 : S.trunkDen, 0, 3) : dk))); if (isTrunk && !n) continue;
      const rock = it.cat === 'rocks', plant = it.cat === 'plants' || it.cat === 'corals', nc = isTrunk ? n : Math.max(1, Math.ceil(n / (rock ? 4 : plant ? 8 : 3))), rad = clamp(Math.min(A_, B_) * (plant ? .07 : .05), 14, 90);
      const centres = Array.from({ length: nc }, () => isTrunk || edge ? edgePt() : floorPt());
      for (let i = 0; i < n; i++) {
        const c = centres[i % nc]; let x = c.x, z = c.z, sc;
        if (!isTrunk) { x += g() * rad * .55; z += g() * rad * .55; }
        else { const q = Math.random() < .6 ? floorPt() : edgePt(); x = q.x; z = q.z; }
        if (Math.abs(x) > A_ || Math.abs(z) > B_) continue;
        sc = isTrunk ? rr(.8, 1.5) : rr(1, 2.1) * (rock ? (i % nc === i ? 1.6 : rr(.5, 1.2)) : 1) * rr(.85, 1.2);
        jobs.push(this.addDecor({ key, x, z, s: sc, ry: rr(0, Math.PI * 2), tilt: rock ? rr(-12, 12) : plant ? rr(-4, 4) : isTrunk ? rr(-2.5, 2.5) : 0, roll: rock ? rr(-10, 10) : 0 }, true));
      }
    }
    return jobs;
  },
  /** growth out of the sand/mud banks: plants sprout sideways from the slope and droop under gravity, boulders are rare, drifts are clumped */
  async scatterWalls(h) {
    const t = this.tank, jobs = []; if (!t.bank || t.fp === 'ellipse' || t.fp === 'hex') return jobs;
    const per = 2 * (t.w + t.d), refs = this.refsOf(h), k = clamp(this.S.worldScale || 1, .3, 4);
    const grow = refs.filter(i => (i.cat === 'plants' || i.cat === 'corals') && !/lilypad|lotus|frogbit|kelp/.test(i.key)), rocks = refs.filter(i => i.cat === 'rocks'), roots = refs.filter(i => i.cat === 'wood' && !/trunk|mangrove$/.test(i.key));
    const gk = this.lib.get('p:crypt'); if (!grow.length && gk) grow.push(gk); const rk = this.lib.get('p:boulder'); if (!rocks.length && rk) rocks.push(rk);
    const ws = A.SUBS[(this.S.wallSub && this.S.wallSub !== 'same' ? this.S.wallSub : this.S.substrate)] || A.SUBS.sand, wm = Math.max(...ws.b), hexOf = (mix, dark) => '#' + ws.b.map(c => Math.round(clamp((255 * (1 - mix) + c / wm * 255 * mix) * dark, 0, 255)).toString(16).padStart(2, '0')).join('');
    const nAnch = clamp(Math.round(per / 110), 10, 46), A_ = t.A - 2, B_ = t.B - 2, rim = t.bank.rim, sd0 = () => Math.random() * per;
    const perim = (sd, e) => { const w = t.w, d = t.d; if (sd < w) return [-t.A + sd, -t.B + e]; if (sd < w + d) return [t.A - e, -t.B + (sd - w)]; if (sd < 2 * w + d) return [t.A - (sd - w - d), t.B - e]; return [-t.A + e, t.B - (sd - 2 * w - d)]; };
    for (let a = 0; a < nAnch; a++) {
      const roll = Math.random(), kind = roll < .07 && rocks.length ? 'rock' : roll < .2 && roots.length ? 'root' : 'plant', pool = kind === 'rock' ? rocks : kind === 'root' ? roots : grow; if (!pool.length) continue;
      let p = null, nrm = null; for (let tr = 0; tr < 14 && !p; tr++) { const [x, z] = perim(sd0(), rim * rr(.1, .95)), gy = t.groundY(x, z); if (gy < 14 || gy > t.waterY - 12) continue; const n = this.groundNormal(x, z); if (n.y > .86) continue; p = [x, z]; nrm = n; }
      if (!p) continue;
      const it = pool[(Math.random() * pool.length) | 0], m = kind === 'rock' ? 1 : Math.round(rr(2, 6)), tx = -nrm.z, tz = nrm.x, tl = Math.hypot(tx, tz) || 1;   // tangent along the contour
      for (let j = 0; j < m; j++) {
        const o = (j - (m - 1) / 2) * rr(9, 20) * clamp(k, .5, 1.6), x = p[0] + tx / tl * o + rr(-4, 4), z = p[1] + tz / tl * o + rr(-4, 4); if (Math.abs(x) > A_ || Math.abs(z) > B_) continue;
        const n = this.groundNormal(x, z); if (n.y > .92) continue;
        let dx = n.x + rr(-.18, .18), dy = n.y * .6 + .1 + rr(-.1, .12), dz = n.z + rr(-.18, .18); const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
        if (kind === 'rock') { jobs.push(this.addDecor({ key: it.key, x, z, free: true, s: rr(.8, 1.8), tint: hexOf(.8, .62), lift: -rr(4, 14), ry: rr(0, 6.28), tilt: rr(-30, 30), roll: rr(-30, 30) }, true)); continue; }
        jobs.push(this.addDecor({ key: it.key, x, z, free: true, s: rr(.55, 1.3) * rr(.8, 1.2), tint: hexOf(kind === 'root' ? .85 : .5, kind === 'root' ? .6 : .66), lift: -3, ry: Math.atan2(dx, dz), tilt: Math.acos(clamp(dy, -1, 1)) * 180 / Math.PI, roll: rr(-14, 14), droop: kind === 'root' ? 0 : rr(.45, .9) }, true));
      }
    }
    return jobs;
  },
  wantBank(S) { return !!(S.boundary && S.frame === 'none' && S.stand === 'none' && S.room === 'none' && Math.min(S.w, S.d || S.w) >= 90); },
  keys: {},
  /** WASD / QE fly in walled worlds (and free cam): moves camera and orbit target together */
  fly(dt) {
    const K = this.keys, sc = this.scene; if (this.S.cam !== 'free' || (this.sel && this.sel.type === 'decor')) return; const f = (K.w ? 1 : 0) - (K.s ? 1 : 0), r = (K.d ? 1 : 0) - (K.a ? 1 : 0), u = (K.e ? 1 : 0) - (K.q ? 1 : 0); if (!f && !r && !u) return;
    const t = this.tank, sp = Math.max(40, Math.min(t.A, t.B) * (sc.immersive() ? .45 : .8)) * (K.shift ? 3.5 : 1) * dt, cam = sc.cam, tg = sc.ctl.target, fw = new THREE.Vector3(); cam.getWorldDirection(fw); if (!sc.immersive()) fw.y = 0; fw.normalize(); const rt = new THREE.Vector3(-fw.z, 0, fw.x);
    const dx = (fw.x * f + rt.x * r) * sp, dz = (fw.z * f + rt.z * r) * sp, dy = (u * .7 + fw.y * f) * sp; cam.position.x += dx; cam.position.z += dz; cam.position.y += dy; tg.x += dx; tg.z += dz; tg.y += dy;
  },
  paint: { on: false, size: 1, rate: 1, spread: 1 }, painting: false,
  refreshEmitters() { this.scene.emitters = this.scene.bubblerList(); this.dirty(); },
  paintAt(e) {
    const p = this.scene.floorPoint(e, this.cv); if (!p) return; const L = this.lastPaint, gap = 4 + this.paint.size * 2; if (L && Math.hypot(p.x - L.x, p.z - L.z) < gap) return; this.lastPaint = { x: p.x, z: p.z };
    const q = { x: p.x, z: p.z }; this.tank.clampPoint(q, 2, 0); this.S.streams.push({ x: q.x, y: this.tank.groundY(q.x, q.z) + 1.5, z: q.z, size: this.paint.size, rate: this.paint.rate, spread: this.paint.spread }); if (this.S.streams.length > 200) this.S.streams.shift(); this.refreshEmitters();
  },
  bindInput() {
    const cv = this.cv, sc = this.scene; let down = null, drag = null;
    cv.addEventListener('pointerdown', e => { if (e.button !== 0) return; if (this.paint && this.paint.on) { down = null; this.painting = true; this.lastPaint = null; sc.ctl.enabled = false; this.paintAt(e); return; } down = { x: e.clientX, y: e.clientY, t: performance.now() }; const hit = sc.pick(e, cv); drag = null;
      if (hit && hit.kind === 'decor' && !this.placing && this.sel && this.sel.rec === hit.rec) { drag = hit.rec; sc.ctl.enabled = false; } });
    cv.addEventListener('pointermove', e => { if (this.painting) { this.paintAt(e); return; } if (drag) { const p = sc.floorPoint(e, cv); if (p) { drag.it.x = p.x; drag.it.z = p.z; sc.placeDecor(drag); sc.select(drag); this.emit('selmove'); } } });
    addEventListener('pointerup', e => { if (this.painting) { this.painting = false; sc.ctl.enabled = this.S.cam === 'free' || (this.S.cam === 'follow' && this.S.rig.mode === 'orbit'); this.refreshEmitters(); this.emit('streams'); return; } if (drag) { drag = null; sc.ctl.enabled = this.S.cam === 'free' || (this.S.cam === 'follow' && this.S.rig.mode === 'orbit'); this.afterDecor(); }
      if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (moved > 5 || e.target !== cv) return;
      if (this.placing) { const p = sc.floorPoint(e, cv); if (p) this.addDecor({ key: this.placing.key, x: p.x, z: p.z, s: this.sizeFactor(this.placing) * rr(.9, 1.1) }); return; }
      const hit = sc.pick(e, cv); if (!hit) { this.select(null); return; }
      if (hit.kind === 'decor') this.select({ type: 'decor', rec: hit.rec }); else if (hit.kind === 'fish' && hit.agent) this.select({ type: 'fish', agent: hit.agent, entry: hit.agent.entry, tap: true }); });
    cv.addEventListener('dblclick', e => { const p = sc.floorPoint(e, cv); if (!p) return; this.feed(p.x, p.z); });
    cv.addEventListener('contextmenu', e => { e.preventDefault(); if (this.placing) { this.placing = null; this.emit('placing'); } });
    addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; if (e.key === 'Shift') this.keys.shift = false; }); addEventListener('blur', () => { this.keys = {}; });
    addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test((e.target.tagName || '')) || (A.Store.el && A.Store.el.classList.contains('open'))) return; const k = e.key.toLowerCase(); this.keys[k] = true; this.keys.shift = e.shiftKey;
      if (k === 'escape') { if (document.body.classList.contains('zen')) { document.body.classList.remove('zen'); return; } if (this.paint && this.paint.on) { this.paint.on = false; this.emit('streams'); } else if (this.placing) { this.placing = null; this.emit('placing'); } else { this.select(null); if (this.S.cam !== 'free') (this.stopFollow ? this.stopFollow() : this.setCam('free')); } this.emit('esc'); }
      if ((k === 'delete' || k === 'backspace') && this.sel && this.sel.type === 'decor') this.removeDecor(this.sel.rec);
      if (k === 'f') this.feed(); if (k === 'h') document.body.classList.toggle('hide-ui'); if (k === 'x') document.body.classList.toggle('zen'); if (k === 'p') this.photo(); if (k === 'r' && this.sel && this.sel.type === 'decor') this.sel.rec.it.ry += .3, this.moveDecor(this.sel.rec); if (k === 'd' && this.sel && this.sel.type === 'decor') this.dupDecor(this.sel.rec); });
  },
  /* ---------------------------------------------------------------- camera */
  setCam(mode) {
    const sc = this.scene, ctl = sc.ctl, cam = sc.cam; this.S.cam = mode; ctl.enabled = true; ctl.autoRotate = false; sc.followFn = null; this.followId = 0; setTimeout(() => document.body.classList.toggle('following', this.S.cam === 'follow' || this.S.cam === 'fpv'), 0); ctl.minDistance = 8; ctl.maxPolarAngle = Math.PI * .56; cam.near = 1; cam.updateProjectionMatrix();
    if (mode === 'follow' || mode === 'fpv') { const a = this.selAgent && !this.selAgent.dead ? this.selAgent : (this.sim.agents.find(x => x.kind === 'swimmer' && !x.dead) || this.sim.agents.find(x => !x.dead)); if (!a) { this.S.cam = 'free'; this.toast('Add a fish first'); this.emit('cam'); return; }
      this.followId = a.id; this.selAgent = a; this.rigT = 0; this.rigLook = new THREE.Vector3(a.x, a.y, a.z); this.rigFresh = true; cam.near = .25; cam.updateProjectionMatrix(); ctl.minDistance = .05; ctl.maxPolarAngle = Math.PI; sc.followFn = dt => this.rigStep(dt); }
    this.emit('cam');
  },
  /** pick another fish to watch (random or next) */
  rigPick(announce) {
    const live = this.sim.agents.filter(x => !x.dead && x.id !== this.followId); if (!live.length) return; const ag = live[(Math.random() * live.length) | 0]; this.followId = ag.id; this.selAgent = ag; this.rigT = 0; this.rigFresh = true;
    const R = this.S.rig; if (R.randAngle && this.S.cam === 'follow') { const m = ['chase', 'tail', 'second', 'front', 'side', 'above', 'orbit']; R.mode = m[(Math.random() * m.length) | 0]; }
    this.sel = { type: 'fish', agent: ag, entry: ag.entry }; this.emit('selection', this.sel);
  },
  rigStep(dt) {
    const sc = this.scene, ctl = sc.ctl, cam = sc.cam, R = this.S.rig; let ag = this.sim.agents.find(x => x.id === this.followId); if (!ag || ag.dead) { this.rigPick(); ag = this.sim.agents.find(x => x.id === this.followId); if (!ag) { this.setCam('free'); return; } }
    this.rigT += dt; if (R.auto && this.rigT > R.every) this.rigPick();
    const mode = this.S.cam === 'fpv' ? 'fpv' : R.mode, v = this.views.get(ag.id), q = v && v.s ? v.s : ag, cy = Math.cos(q.pitch), fx = Math.sin(q.yaw) * cy, fy = Math.sin(q.pitch), fz = Math.cos(q.yaw) * cy, rx = Math.cos(q.yaw), rz = -Math.sin(q.yaw), L = ag.len, D = R.dist;
    const P = new THREE.Vector3(), T = new THREE.Vector3(ag.x, ag.y, ag.z);
    if (mode === 'orbit') { ctl.enabled = true; ctl.autoRotate = R.spin > 0; ctl.autoRotateSpeed = R.spin; if (this.rigFresh) { cam.position.set(ag.x + Math.sin(q.yaw + 2.4) * L * D, ag.y + L * .5, ag.z + Math.cos(q.yaw + 2.4) * L * D); ctl.target.copy(T); this.rigFresh = false; return; } const d = T.clone().sub(ctl.target); ctl.target.add(d.clone().multiplyScalar(Math.min(1, dt * 7))); cam.position.add(d.multiplyScalar(Math.min(1, dt * 7))); return; }
    ctl.enabled = false; ctl.autoRotate = false;
    if (mode === 'chase') { P.set(ag.x - fx * L * D, ag.y - fy * L * D + L * .35 * D, ag.z - fz * L * D); T.set(ag.x + fx * L * .6, ag.y + fy * L * .6, ag.z + fz * L * .6); }
    else if (mode === 'tail') { P.set(ag.x - fx * L * .75, ag.y - fy * L * .75 + L * .1, ag.z - fz * L * .75); T.set(ag.x + fx * L * 4, ag.y + fy * L * 4, ag.z + fz * L * 4); }
    else if (mode === 'second') { P.set(ag.x + fx * L * D * .9, ag.y + fy * L * D * .9 + L * .25, ag.z + fz * L * D * .9); }
    else if (mode === 'front') { P.set(ag.x + fx * L * 1.4, ag.y + fy * L * 1.4 + L * .05, ag.z + fz * L * 1.4); }
    else if (mode === 'side') { P.set(ag.x + rx * L * D * .9, ag.y + L * .1, ag.z + rz * L * D * .9); }
    else if (mode === 'above') { P.set(ag.x - fx * L * .15, ag.y + L * D * 1.1, ag.z - fz * L * .15); }
    else { P.set(ag.x + fx * L * .42, ag.y + fy * L * .42 + L * .06, ag.z + fz * L * .42); T.set(ag.x + fx * 50, ag.y + fy * 50, ag.z + fz * 50); }
    const k = this.rigFresh || mode === 'fpv' ? 1 : 1 - Math.exp(-dt * 5); this.rigFresh = false; cam.position.lerp(P, k); this.rigLook.lerp(T, k); ctl.target.copy(this.rigLook); cam.lookAt(this.rigLook);
  },
  camPreset(k) { const t = this.tank, sc = this.scene; this.setCam('free'); sc.fit(); const d = sc.cam.position.length(), tg = sc.ctl.target;
    if (k === 'front') return; if (k === 'q') sc.cam.position.set(d * .6, t.h * .8, d * .75); if (k === 'top') sc.cam.position.set(0, d * 1.05, d * .2); if (k === 'low') sc.cam.position.set(d * .1, 4, d * .75); if (k === 'side') sc.cam.position.set(d, t.h * .5, 0); sc.ctl.update(); },
  photo() { const sc = this.scene, was = document.body.classList.contains('hide-ui'); document.body.classList.add('hide-ui'); sc.rd.setPixelRatio(2); sc.resize(innerWidth, innerHeight); sc.update(0, this.sim);
    sc.rd.domElement.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'aquarium-' + Date.now() + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); if (!was) document.body.classList.remove('hide-ui'); sc.look(); this.toast('Photo saved'); }, 'image/png'); },
  /* ---------------------------------------------------------------- save / load */
  dirty() { clearTimeout(this._sv); this._sv = setTimeout(() => { try { localStorage.setItem('aq.state', JSON.stringify(this.state())); } catch (e) { } }, 700); },
  state() { return { v: 1, schools: this.schools ? this.schools.groups.map(g => ({ spec: g.spec, n: g.n, len: g.len, baseLen: g.baseLen, sizeScale: g.sizeScale, tint: g.tintHex })) : [], S: this.S, decor: this.scene.decor.map(d => Object.assign({}, d.it, { key: d.item.key })), stock: this.stock.map(e => ({ id: e.id, n: e.n, scale: e.scale, speed: e.speed, tint: e.tint, social: e.social })) }; },
  async loadState(st) {
    if (A.relook) A.relook(st.S); this.clearDecor(); this.clearFish(); Object.assign(this.S, A.DEFAULTS, st.S); this.rebuildTank(false); const jobs = (st.decor || []).map(d => this.addDecor(Object.assign({}, d), true)); await Promise.all(jobs); this.afterDecor();
    for (const s of st.stock || []) { this.addStock(s.id, s.n); const e = this.stock.find(x => x.id === s.id); if (e) { Object.assign(e, { scale: s.scale, speed: s.speed, tint: s.tint, social: s.social }); this.refreshStock(e); } }
    if (!st._keep) { this.schools.clear(); for (const g of st.schools || []) await this.schools.add(g.spec, g.n, { len: g.len, baseLen: g.baseLen, sizeScale: g.sizeScale, tint: g.tint }); }
    this.refreshEmitters(); if (!st._keep) this.scene.fit(); this.emit('settings'); this.emit('stock');
  },
  async saveServer(name) { const r = await fetch('/api/save?name=' + encodeURIComponent(name), { method: 'POST', body: JSON.stringify(this.state()) }); const j = await r.json(); this.toast(j.ok ? 'Saved "' + name + '"' : 'Save failed'); },
  async loadServer(name) { const r = await fetch('saves/' + encodeURIComponent(name) + '.json', { cache: 'no-store' }); await this.loadState(await r.json()); this.toast('Loaded "' + name + '"'); },
  exportFile() { const b = new Blob([JSON.stringify(this.state())], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-aquarium.json'; a.click(); },
  async importFile(f) { await this.loadState(JSON.parse(await f.text())); this.toast('Imported'); },
};
A.fail = e => { const d = $('#err'); const msg = String(e && (e.stack || e.message) || e).slice(0, 600); console.error(e); if (!d) return; if (!d._init) { d._init = 1; d.innerHTML = '<div style="position:sticky;top:0;text-align:right"><button id="errx" style="cursor:pointer">✕ Close</button> <button id="errc" style="cursor:pointer">Clear</button></div><pre id="errt" style="margin:0;white-space:pre-wrap"></pre>'; $('#errx').onclick = () => { d.style.display = 'none'; }; $('#errc').onclick = () => { $('#errt').textContent = ''; d.style.display = 'none'; }; addEventListener('keydown', ev => { if (ev.key === 'Escape' && d.style.display === 'block') d.style.display = 'none'; }); }
  const t = $('#errt'); d._last = d._last || ''; if (msg === d._last) { d._n = (d._n || 1) + 1; return; } d._last = msg; d._n = 1; if (t.textContent.length > 3000) t.textContent = ''; t.textContent += msg + '\n'; d.style.display = 'block'; clearTimeout(d._t); d._t = setTimeout(() => { d.style.display = 'none'; }, 12000); };
addEventListener('error', e => A.fail(e.error || e.message)); addEventListener('unhandledrejection', e => A.fail(e.reason));
})();
