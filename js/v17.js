/* v17: sprints + teleport-fetch, mood speeds, bait balls (schools disperse / regroup), kelp-hide cinematic cam, slow-mo + prey pieces,
   ball play, WASD drive mode, event timers */
(function () {
const A = window.AQ, V8 = A.V8, $ = q => document.querySelector(q), rr = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
const h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e[a] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(a, v === true ? '' : v); } for (const c of k.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const H = () => V8._h, d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/* ------------------------------------------------------------------ sprint aim */
V8.isHero = a => { const App = A.App; return !!a && (!!a.xPilot || a.id === App.followId || App.selAgent === a || !!a.xHunt || !!a.xHunted || !!(a.xScr && a.xScr.name === 'race')); };
V8.mkAim = (a, x, y, z, sp) => { const T = A.App.tank; let mn = 0; sp = Math.min(sp, V8.isHero(a) ? 2.2 : 1.35); if (V8.isHero(a) && sp > 1.6) mn = Math.min(a.len * 1.3 * sp, Math.min(T.A, T.B) * .4); return { x, y, z, sp, age: .35, min: mn }; };

/* ------------------------------------------------------------------ view test + teleport "fetch" */
V8.inViewPt = function (x, y, z) { this.actors(); return this._fr.containsPoint(this._v.set(x, y, z)); };
V8.inView = function (a) { return this.inViewPt(a.x, a.y, a.z); };
V8.schoolCen = function (g) { let sx = 0, sy = 0, sz = 0, m = 0; for (let i = 0; i < g.n; i++) { if (g.dead[i] > 0) continue; sx += g.pos[i * 3]; sy += g.pos[i * 3 + 1]; sz += g.pos[i * 3 + 2]; m++; } return m ? { x: sx / m, y: sy / m, z: sz / m, m } : null; };
V8.moveSchool = function (g, tx, ty, tz) { const c = this.schoolCen(g); if (!c) return; const T = A.App.tank, CP = H().CP, dx = tx - c.x, dy = ty - c.y, dz = tz - c.z;
  for (let i = 0; i < g.n; i++) { const q = { x: g.pos[i * 3] + dx, z: g.pos[i * 3 + 2] + dz, y: g.pos[i * 3 + 1] + dy }; CP(T, q, g.len * 1.5, 0); g.pos[i * 3] = q.x; g.pos[i * 3 + 2] = q.z; g.pos[i * 3 + 1] = clamp(q.y, T.groundY(q.x, q.z) + g.len * 1.6 + 4, T.waterY - g.len * 1.4 - 2); } g.cs = null; };
V8.fetch = function (a, f) {
  if (!f || f === a || f.dead) return false; if (d3(a, f) < 110 || this.inView(f)) return false; const App = A.App, T = App.tank;
  for (let k = 0; k < 16; k++) { const ang = rr(0, TAU), r = Math.min((a.len + f.len) * rr(.9, 1.5) + rr(16, 36), Math.max(a.len * 1.2, Math.min(T.A, T.B) * .75)), x = a.x + Math.cos(ang) * r, z = a.z + Math.sin(ang) * r, y = clamp(a.y + rr(-1, 1) * a.len * .8, T.groundY(x, z) + f.len, T.waterY - f.len); if (!T.inside(x, y, z, f.len)) continue; if (k < 11 && this.inViewPt(x, y, z)) continue;
    f.x = x; f.y = y; f.z = z; f.yaw = Math.atan2(a.x - x, a.z - z); f.pitch = 0; f.speed = 0; const v = App.views.get(f.id); if (v) v.s = null; this.clr(f); return true; }
  return false;
};
V8.prPos = function (pr) { return pr.ag ? pr.ag : { x: pr.g.pos[pr.i * 3], y: pr.g.pos[pr.i * 3 + 1], z: pr.g.pos[pr.i * 3 + 2] }; };
V8.prDist = function (a, pr) { return d3(a, this.prPos(pr)); };
V8.anyPrey = function (p, k, off) {
  const App = A.App, L = []; for (const o of App.sim.agents) { if (o === p || o.dead || o.kind !== 'swimmer' || o.len > p.len * k || o.len < p.len * .03 || o.xGulp || o.xHunted || o.xHunt || o.xGrow || o.xSafe || o.xPilot) continue; if (off && this.inView(o)) continue; L.push({ ag: o }); }
  for (const g of App.schools.groups) { if (g.len > p.len * k) continue; const c = this.schoolCen(g); if (!c || c.m < 3) continue; if (off && this.inViewPt(c.x, c.y, c.z)) continue; L.push({ g, c }); }
  const r = L.length ? pick(L) : null; if (!r || r.ag) return r; let i = (Math.random() * r.g.n) | 0; for (let t = 0; t < r.g.n && r.g.dead[i] > 0; t++) i = (i + 1) % r.g.n; r.i = i; return r;
};
V8.fetchPrey = function (a, pr) { if (pr.ag) return this.fetch(a, pr.ag); const f = H().fwd(a), c = this.schoolCen(pr.g); if (!c || d3(a, c) < 110 || this.inViewPt(c.x, c.y, c.z)) return false; this.moveSchool(pr.g, a.x + f.x * (a.len * 3 + 45), a.y + rr(-1, 1) * a.len * .4, a.z + f.z * (a.len * 3 + 45)); let bi = pr.i, bd = 1e12; for (let i = 0; i < pr.g.n; i++) { if (pr.g.dead[i] > 0) continue; const d = (pr.g.pos[i * 3] - a.x) ** 2 + (pr.g.pos[i * 3 + 1] - a.y) ** 2 + (pr.g.pos[i * 3 + 2] - a.z) ** 2; if (d < bd) { bd = d; bi = i; } } pr.i = bi; return true; };

/* ------------------------------------------------------------------ school panic / bait ball / regroup */
const nowMs = () => performance.now();
const liveFn = function (g) {
  const X = g.xB; if (!X) return; const c = V8.schoolCen(g); if (c) g.cen = c; const t = nowMs();
  if (X.mode === 'ball' || X.mode === 'regroup') X.c = g.cen || X.c; else if (X.mode === 'panic') { X.c = X.p && !X.p.dead ? { x: X.p.x, y: X.p.y, z: X.p.z } : X.c; }
  if (X.until && t > X.until) { if (X.mode === 'panic') { if (X.after === 'ball') { X.mode = 'ball'; X.until = 0; X.spd = 1.25; X.R = X.R0; } else { X.mode = 'regroup'; X.until = t + 9000; X.spd = 1.1; X.R = X.R0; } } else g.xB = null; }
};
V8.panic = function (g, p, ms, after) { const old = g.xB; if (old && old.mode === 'ball' && !after) after = 'ball'; const R0 = old && old.R0 || clamp(g.len * Math.cbrt(g.n) * 1.4, 22, 140); g.xB = { mode: 'panic', p, c: { x: p.x, y: p.y, z: p.z }, R: R0 * 3 + (p.len || 20) * 2, R0, spd: 1.9, dir: old ? old.dir : 1, until: nowMs() + ms, after: after || 'regroup', live: liveFn }; };
V8.ball = function (g) { const c = V8.schoolCen(g) || { x: 0, y: 0, z: 0 }, R = clamp(g.len * Math.cbrt(g.n) * 1.4, 22, 140); g.xB = { mode: 'ball', c, R, R0: R, spd: 1.25, dir: Math.random() < .5 ? 1 : -1, until: 0, live: liveFn }; return g.xB; };
V8.relax = function (g) { if (g.xB) { g.xB.mode = 'regroup'; g.xB.until = nowMs() + 9000; g.xB.spd = 1.1; g.xB.R = g.xB.R0 || 40; g.xB.live = liveFn; } };
const oHunt = V8.hunting; V8.hunting = function (p, dt) { const H0 = p.xHunt; if (H0 && H0.tgt && H0.tgt.g && !H0.pn) { H0.pn = 1; const g = H0.tgt.g; if (!(g.xB && g.xB.mode === 'ball')) V8.panic(g, p, (H0.max || 8) * 1000 + 1500, 'regroup'); else V8.panic(g, p, 3000, 'ball'); } return oHunt.call(this, p, dt); };

/* ------------------------------------------------------------------ prey colours + pieces + slow motion */
const avgCache = new WeakMap();
const matCol = mt => { try { const c = new THREE.Color(mt.color || 0xffffff); if (mt.map && mt.map.image) { let a = avgCache.get(mt.map); if (!a) { const cv = document.createElement('canvas'); cv.width = cv.height = 8; const g = cv.getContext('2d'); g.drawImage(mt.map.image, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 40) continue; r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; } a = n ? [r / n / 255, gg / n / 255, b / n / 255] : [.7, .7, .7]; avgCache.set(mt.map, a); } c.multiply(new THREE.Color(a[0], a[1], a[2])); } return '#' + c.getHexString(); } catch (e) { return null; } };
V8.preyCols = function (H0) {
  const App = A.App, cols = [];
  if (H0.tgt.ag) { const o = H0.tgt.ag, v = App.views.get(o.id); if (v && v.root) v.root.traverse(m => { if (!m.isMesh || cols.length >= 3) return; for (const mt of [].concat(m.material)) { const c = matCol(mt); if (c && !cols.includes(c) && cols.length < 3) cols.push(c); } }); }
  else { const g = H0.tgt.g, i = H0.tgt.i, lf = A.LOWFISH[(g.spec || '').slice(3)]; if (lf) cols.push(lf.top, lf.bel, lf.stripe || lf.top); else cols.push('#' + new THREE.Color(g.tint[i * 3], g.tint[i * 3 + 1], g.tint[i * 3 + 2]).getHexString()); }
  return cols.length ? cols : ['#b8bcc6', '#e6e8ee'];
};
V8.fx4 = V8.fx4 || []; let _tg = null; const _pm = new Map();
const chunkGeo = () => { if (_tg) return _tg; const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, seen = new Map(); for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3); let j = seen.get(k); if (!j) { j = [rr(.7, 1.2), rr(.7, 1.2), rr(.7, 1.2)]; seen.set(k, j); } p.setXYZ(i, p.getX(i) * j[0], p.getY(i) * j[1], p.getZ(i) * j[2]); } g.computeVertexNormals(); return _tg = g; };
const chunkMat = c => { let m = _pm.get(c); if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: .8, metalness: 0 }); _pm.set(c, m); } return m; };
V8.pieces = function (m, p, L, cols, n) {
  const App = A.App, sc = App.scene, G = chunkGeo(); n = n || (12 + (Math.random() * 8 | 0)); cols = cols && cols.length ? cols : ['#b8bcc6'];
  const shade = c => { const k = new THREE.Color(c), hsl = {}; k.getHSL(hsl); k.setHSL(hsl.h, hsl.s, clamp(hsl.l * rr(.7, 1.12), .06, .9)); return '#' + k.getHexString(); };
  for (let i = 0; i < n; i++) { const c = shade(pick(cols)), me = new THREE.Mesh(G, chunkMat(c)), s = clamp(L * rr(.02, .05), .12, 1.5);
    me.scale.set(s * rr(.8, 1.3), s * rr(.7, 1.1), s * rr(.8, 1.3)); me.position.set(m.x, m.y, m.z); sc.fishG.add(me);
    const f = H().fwd(p); V8.fx4.push({ me, p, hold: rr(.4, 1.1), t: 0, life: rr(2.6, 4.2), s, v: new THREE.Vector3(rr(-1, 1), rr(-.6, .8), rr(-1, 1)).multiplyScalar(L * rr(.25, .9)).addScaledVector(f, L * rr(.1, .9)), sp: new THREE.Vector3(rr(-6, 6), rr(-6, 6), rr(-6, 6)), jx: rr(-.1, .1) * p.len, jy: rr(-.07, .07) * p.len, jz: rr(-.1, .1) * p.len }); }
};
const bFx = V8.biteFx; V8.biteFx = function (m, p, L, cols) { bFx.call(this, m, p, L); try { this.pieces(m, p, Math.max(2.5, L), cols); } catch (e) { A.fail(e); } };
const fx2 = V8.fxTick2; V8.fxTick2 = function (dt) { fx2.call(this, dt); const sc = A.App.scene, sim = A.App.sim, mm = this._mm || (this._mm = {}), L = this.fx4;
  for (let i = L.length - 1; i >= 0; i--) { const d = L[i]; d.t += dt; if (d.t < d.hold && !d.p.dead) { sim.mouth(d.p, mm); d.me.position.set(mm.x + d.jx, mm.y + d.jy, mm.z + d.jz); } else { d.v.multiplyScalar(Math.exp(-dt * 1.3)); d.v.y -= dt * 5; d.me.position.addScaledVector(d.v, dt); d.me.rotation.x += d.sp.x * dt * .3; d.me.rotation.y += d.sp.y * dt * .3; }
    const k = d.t / d.life; if (k > .75) d.me.scale.multiplyScalar(Math.max(.01, 1 - dt * 2.5)); if (k >= 1) { sc.fishG.remove(d.me); L.splice(i, 1); } } };
V8.slowmo = function (p, Hh) { const App = A.App, S = App.S; if (S.slowmo === false) return; const fid = App.S.cam === 'follow' || App.S.cam === 'fpv' ? App.followId : (App.selAgent && App.selAgent.id); const involved = fid && (p.id === fid || (Hh.tgt.ag && Hh.tgt.ag.id === fid)); if (!involved) return; this.sm = { t0: nowMs(), dur: 4.4 }; };
V8.timeScale = function () { const s = this.sm; if (!s) return 1; const t = (nowMs() - s.t0) / 1000; if (t > s.dur) { this.sm = null; return 1; } const lo = .18; if (t < .25) return 1 + (lo - 1) * (t / .25); if (t > s.dur - .8) return lo + (1 - lo) * ((t - (s.dur - .8)) / .8); return lo; };

/* ------------------------------------------------------------------ kelp hide + cinematic camera */
V8.afterEscape = function (p, o, Hh) {
  const App = A.App, T = App.tank, h = H(), c = Hh.cover; if (!c) return; const top = c.top || c.y + 20, R = Math.max(p.len * .8, 22), s0 = h.startOrbit(p, c.x, c.z), dur = rr(6, 8);
  h.bigS(p, 'patrol', dur + 4, (q, dt, s) => { h.orbitStep(q, s0, c.x, Math.min(T.waterY - q.len, top + q.len * .8 + 8), c.z, R, dt, 1.0); s.st.k = (s.st.k || 0) + dt; if (s.st.k > dur) return true; });
  if (o.xHide) o.xHide.t = Math.max(o.xHide.t, dur + 3);
  this.cine = { o, p, c, top, t0: nowMs(), until: nowMs() + (dur + 1.2) * 1000 };
};
V8.cineTick = function () {
  const C = this.cine; if (!C) return; const App = A.App, S = App.S, now = nowMs(); if (now > C.until || C.o.dead || C.p.dead) { this.cine = null; return; }
  if (S.cinema === false || S.cam !== 'follow' || (App.followId !== C.o.id && App.followId !== C.p.id)) return;
  const w = Math.min(1, (now - C.t0) / 1300, (C.until - now) / 1300), e = w * w * (3 - 2 * w), sc = App.scene, cam = sc.cam, T = App.tank;
  const mid = new THREE.Vector3((C.c.x + C.p.x) / 2, (C.c.y + C.p.y) / 2 + (C.top - C.c.y) * .15, (C.c.z + C.p.z) / 2), dx = C.p.x - C.c.x, dz = C.p.z - C.c.z, hl = Math.hypot(dx, dz) || 1, dist = clamp(hl * 1.3 + (C.top - C.c.y) * 1.4 + 55, 70, 320);
  const des = new THREE.Vector3(mid.x - dz / hl * dist, mid.y + dist * .3 + 8, mid.z + dx / hl * dist); des.y = clamp(des.y, T.groundY(des.x, des.z) + 6, T.waterY * 1.6 + 40);
  cam.position.lerp(des, e); const look = App.rigLook.clone().lerp(mid, e); cam.lookAt(look); sc.ctl.target.copy(look); App.rigLook.copy(look);
};

/* ------------------------------------------------------------------ new events: bait ball, ball play */
const E = V8.EVENTS;
const alive = g => { let n = 0; for (let i = 0; i < g.n; i++) if (g.dead[i] <= 0) n++; return n; };
E.baitball = { label: 'Bait ball — picking off a school', big: true, ok: (a, c) => { const big = Math.max(0, ...c.fish.map(f => f.len)); return big >= 6 && A.App.schools.groups.some(g => alive(g) >= 12 && g.len <= Math.min(20, big * .4)); },
  run(a, c) {
    const App = A.App, h = H(), P = a.len >= 6 && A.App.schools.groups.some(g => alive(g) >= 12 && g.len <= a.len * .4) ? a : c.fish.slice().sort((x, y) => y.len - x.len)[0]; if (!P || P.len < 6) return null;
    const gs = App.schools.groups.filter(g => alive(g) >= 12 && g.len <= P.len * .4).sort((x, y) => { const cx = V8.schoolCen(x), cy = V8.schoolCen(y); return d3(P, cx) - d3(P, cy); }); const g = gs[0]; if (!g) return null;
    V8.clr(P); const c0 = V8.schoolCen(g); if (d3(P, c0) > 160 && !V8.inViewPt(c0.x, c0.y, c0.z)) { const f = h.fwd(P); V8.moveSchool(g, P.x + f.x * 70, P.y, P.z + f.z * 70); }
    const X = V8.ball(g), nStr = Math.round(rr(3, 5)), respawn = App.S.respawnEaten === false ? 9999 : 16;
    h.bigS(P, 'baitball', 70, (p, dt, s) => { const st = s.st, cen = g.cen || V8.schoolCen(g); if (!cen) return true; st.k = (st.k || 0) + dt; if (!st.ph) { st.ph = 'circle'; st.pt = 0; st.n = 0; st.s0 = h.startOrbit(p, cen.x, cen.z); } st.pt += dt; const R = (g.xB && g.xB.R0 || X.R0);
      if (st.ph === 'circle') { h.orbitStep(p, st.s0, cen.x, cen.y + R * .1, cen.z, R * 1.8 + p.len * .7, dt, 1.7); if (st.pt > (st.n ? rr(2, 3) : 4)) { st.ph = 'strike'; st.pt = 0; if (!g.xB || g.xB.mode !== 'ball') V8.ball(g); } }
      else if (st.ph === 'strike') { const m = App.sim.mouth(p, {}); h.aim(p, cen.x, cen.y, cen.z, 3.4); const d = Math.hypot(m.x - cen.x, m.y - cen.y, m.z - cen.z);
        st.dm = Math.min(st.dm === undefined ? 1e9 : st.dm, d); const passed = st.dm < R * 1.3 + p.len * .6 && d > st.dm + 8; if (d < R * .75 + p.len * .25 || passed || st.pt > 7) { const idx = []; for (let i = 0; i < g.n; i++) { if (g.dead[i] > 0) continue; const dd = Math.hypot(g.pos[i * 3] - m.x, g.pos[i * 3 + 1] - m.y, g.pos[i * 3 + 2] - m.z); idx.push([dd, i]); } idx.sort((x, y) => x[0] - y[0]); const lim = Math.max(p.len * .9, R * .8); while (idx.length > 2 && idx[idx.length - 1][0] > lim) idx.pop(); st.dm = undefined; st.dbg = [idx.length, Math.round(d), Math.round(R)]; const k = Math.min(idx.length, Math.round(rr(2, 5)));
          const cols = []; if (A.LOWFISH[(g.spec || '').slice(3)]) { const lf = A.LOWFISH[g.spec.slice(3)]; cols.push(lf.top, lf.bel, lf.stripe || lf.top); } else cols.push('#' + new THREE.Color(g.tint[0], g.tint[1], g.tint[2]).getHexString());
          for (let j = 0; j < k; j++) { const i = idx[j][1]; g.dead[i] = respawn; if (j < 2) { V8.biteFx(m, p, g.len, cols); } else App.scene.burst(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2], g.len); }
          if (k) V8.slowmo(p, { tgt: { ag: null } }); V8.panic(g, p, rr(2400, 3400), 'ball'); st.n++; st.ph = 'pass'; st.pt = 0; } }
      else { const f = h.fwd(p); h.aim(p, p.x + f.x * 80, clamp(p.y + rr(-1, 1) * 8, 8, App.tank.waterY - 6), p.z + f.z * 80, 2.3); if (st.pt > 1.4) { st.ph = 'circle'; st.pt = 0; st.s0 = h.startOrbit(p, cen.x, cen.z); if (st.n >= nStr) return true; } } },
    () => { if (g.xB) V8.relax(g); }); return P; } };

E.ballplay = { label: 'Playing with the ball', big: false, ok: (a, c) => A.App.scene.decor.some(d => V8.isBall(d)), run(a, c) {
  const App = A.App, sc = App.scene, h = H(), balls = sc.decor.filter(d => V8.isBall(d)); if (!balls.length) return null; V8.ballTick(0); const b = balls.slice().sort((x, y) => (x.it.x - a.x) ** 2 + (x.it.z - a.z) ** 2 - ((y.it.x - a.x) ** 2 + (y.it.z - a.z) ** 2))[0]; if (!b.bs) return null;
  const others = h.near(a, c.fish.filter(f => !f.xHunt && !f.xScr && f.len < 90)).slice(0, 2), crawl = h.near(a, App.sim.agents.filter(o => !o.dead && o.kind !== 'swimmer' && o.kind !== 'sessile' && o.kind !== 'jelly')).slice(0, 3), dur = rr(18, 24);
  [a, ...others].forEach((m, i) => V8.scr(m, 'ballplay', dur, (p, dt, s) => { const st = s.st, bs = b.bs; if (!bs) return true; st.k = (st.k || 0) + dt + (i ? 0 : 0); st.pt = (st.pt || 0) + dt; st.ph = st.ph || 'dash'; const big = p.len > bs.r * 5;
    if (bs.xCarry === p) { h.aimSafe(p, bs.x + rr(-60, 60), Math.min(App.tank.waterY * .8, bs.y + 30), bs.z + rr(-60, 60), 1.3); return; }
    if (st.ph === 'dash') { h.aim(p, bs.x, bs.y, bs.z, 2.6 - i * .3); if (st.pt > rr(1, 1.6)) { st.ph = 'back'; st.pt = 0; } } else { const ang = st.k * 1.4 + i * 2; h.aimSafe(p, bs.x + Math.cos(ang) * (bs.r + p.len * 1.6 + 6), bs.y + Math.sin(st.k) * 4, bs.z + Math.sin(ang) * (bs.r + p.len * 1.6 + 6), .8); if (st.pt > rr(1, 2)) { st.ph = 'dash'; st.pt = 0; } } }));
  V8.crawlPlay = { b, list: crawl, until: nowMs() + dur * 1000 }; return a; } };
V8.crawlTick = function (dt) { const C = this.crawlPlay; if (!C) return; if (nowMs() > C.until || !C.b.bs) { this.crawlPlay = null; return; } const bs = C.b.bs;
  for (const o of C.list) { if (o.dead) continue; o.goal = { x: bs.x, y: bs.y, z: bs.z }; o.retarget = 1; o.xBc = (o.xBc || 0) - dt; const dx = bs.x - o.x, dz = bs.z - o.z, d = Math.hypot(dx, dz) + .01; if (d < bs.r + o.len * .7 && o.xBc <= 0 && bs.cool <= 0) { o.xBc = .6; const v = rr(9, 17); bs.vx += dx / d * v; bs.vz += dz / d * v; bs.vy += rr(2, 6); bs.cool = .4; } } };

/* ------------------------------------------------------------------ drive mode (WASD) */
V8.pilotOn = function (a) {
  const App = A.App, S = App.S; if (!a) a = App.selAgent && App.selAgent.kind === 'swimmer' ? App.selAgent : (App.followId && App.sim.agents.find(x => x.id === App.followId && x.kind === 'swimmer')) || App.sim.agents.filter(x => !x.dead && x.kind === 'swimmer').sort((x, y) => y.len - x.len)[0];
  if (!a) { App.toast('Add a fish first'); return; } if (this.pilot) this.pilotOff(true); this.clr(a); a.xHunt = null; a.xPilot = true; a.xSafe = true;
  this.pilot = { a, keys: {}, roll: 0, rollT: null, bt: 0, sv: { cam: S.cam, mode: S.rig.mode, auto: S.rig.auto }, yv: 0 }; S.rig.mode = 'chase'; S.rig.auto = false; App.followId = a.id; App.setCam('follow'); App.toast('🎮 Driving — W/S swim · A/D turn · Space/C up/down · Shift boost · Q/E roll · R barrel roll · F bubbles · B bite · U exit'); document.body.classList.add('pilot'); const hb = $('#bdrive'); if (hb) hb.classList.add('on');
};
V8.pilotOff = function (quiet) { const P = this.pilot; if (!P) return; const App = A.App, S = App.S, a = P.a; a.xPilot = false; a.xSafe = null; a.xRollOn = false; a.roll = 0; S.rig.mode = P.sv.mode; S.rig.auto = P.sv.auto; this.pilot = null; document.body.classList.remove('pilot'); const hb = $('#bdrive'); if (hb) hb.classList.remove('on'); if (!quiet) App.toast('Drive mode off'); };
V8.pilotStep = function (dt) {
  const P = this.pilot, App = A.App, sc = App.scene, T = App.tank, a = P.a, K = P.keys; if (a.dead || !App.sim.agents.includes(a)) { this.pilotOff(true); return; } const h = H();
  const turn = (K.a ? 1 : 0) - (K.d ? 1 : 0) + (K.ax || 0), vert = (K[' '] ? 1 : 0) - (K.c ? 1 : 0), boost = !!K.shift, cr = a.len * 2.2 + 8, top = a.len * 6 + Math.min(T.A, T.B) * .2;
  const fw = (K.w ? 1 : 0) - (K.s ? .45 : 0) + (K.ay || 0); const tgt = fw > 0 ? (boost ? top : cr) * fw : fw * cr; a.speed += (tgt - a.speed) * Math.min(1, dt * (Math.abs(tgt) > Math.abs(a.speed) ? 2.4 : 3));
  P.yv += (turn * (1.9 + (boost ? .4 : 0)) - P.yv) * Math.min(1, dt * 6); a.yaw += P.yv * dt; a.pitch += (vert * .95 - a.pitch) * Math.min(1, dt * 3.2);
  const cp = Math.cos(a.pitch); const q = { x: a.x + Math.sin(a.yaw) * cp * a.speed * dt, z: a.z + Math.cos(a.yaw) * cp * a.speed * dt, y: a.y + Math.sin(a.pitch) * a.speed * dt + vert * a.len * 1.2 * dt }; h.CP(T, q, a.len * .3 + 1.5, 0);
  const lo = T.groundY(q.x, q.z) + a.len * .4 + 1, hi = T.waterY - a.len * .5 - 1; if (q.y < lo || q.y > hi) { q.y = clamp(q.y, lo, hi); } if (Math.hypot(q.x - a.x, q.z - a.z) < a.speed * dt * .3 && a.speed > 4) a.speed *= .92; a.x = q.x; a.y = q.y; a.z = q.z;
  if (K.q) P.roll += 6 * dt; else if (K.e) P.roll -= 6 * dt; else if (P.rollT !== null) { const d = P.rollT - P.roll; P.roll += clamp(d, -9 * dt, 9 * dt); if (Math.abs(P.rollT - P.roll) < .02) P.rollT = null; } else P.roll += (Math.round(P.roll / TAU) * TAU - P.roll) * Math.min(1, dt * 2.5);
  a.xRollOn = true; a.xRollAng = P.roll - P.yv * .3 * Math.min(1, a.speed / (a.len * 2)); a.goal = { x: a.x, y: a.y, z: a.z };
  const m = App.sim.mouth(a, this._pm || (this._pm = {}));
  if (K.f) { P.bt -= dt; if (P.bt <= 0) { P.bt = .1; sc.burst(m.x, m.y, m.z, a.len * .25); } }
  if (boost && fw > 0) for (const g of App.schools.groups) { const c = g.cen || this.schoolCen(g); if (c && d3(a, c) < a.len * 10 + g.len * 8 && !(g.xB && g.xB.mode === 'panic')) this.panic(g, a, 1800, g.xB && g.xB.mode === 'ball' ? 'ball' : 'regroup'); }
};
V8.pilotBite = function () {
  const P = this.pilot; if (!P) return; const App = A.App, a = P.a, m = App.sim.mouth(a, {}); let best = null, bd = a.len * .7 + 6; for (const o of App.sim.agents) { if (o === a || o.dead || o.kind !== 'swimmer' || o.len > a.len * .6 || o.xGulp || o.xHunted) continue; const d = Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z); if (d < bd) { bd = d; best = { ag: o }; } }
  if (!best) for (const g of App.schools.groups) { if (g.len > a.len * .6) continue; for (let i = 0; i < g.n; i++) { if (g.dead[i] > 0) continue; const d = Math.hypot(g.pos[i * 3] - m.x, g.pos[i * 3 + 1] - m.y, g.pos[i * 3 + 2] - m.z); if (d < bd) { bd = d; best = { g, i }; } } }
  if (best) { a.xPilot = false; if (this.startHunt(a, best, true, { escP: 0 })) { a.xHunt.max = 3; a.xPilot = true; } else a.xPilot = true; } else App.scene.burst(m.x, m.y, m.z, a.len * .3);
};
V8.pilotInit = function () {
  const self = this, App = A.App, map = { w: 'w', arrowup: 'w', s: 's', arrowdown: 's', a: 'a', arrowleft: 'a', d: 'd', arrowright: 'd', ' ': ' ', c: 'c', shift: 'shift', q: 'q', e: 'e', f: 'f' };
  addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName || '')) return; const k = e.key.toLowerCase(); if (k === 'u' && !e.ctrlKey && !e.metaKey && !e.altKey) { if (self.pilot) self.pilotOff(); else self.pilotOn(); e.stopImmediatePropagation(); return; } const P = self.pilot; if (!P || e.ctrlKey || e.metaKey || e.altKey) return; if (map[k]) { P.keys[map[k]] = true; e.preventDefault(); e.stopImmediatePropagation(); } else if (k === 'r') { P.rollT = P.roll + TAU * (Math.random() < .5 ? 1 : -1); e.preventDefault(); e.stopImmediatePropagation(); } else if (k === 'b') { self.pilotBite(); e.preventDefault(); e.stopImmediatePropagation(); } else if (k === 'escape') self.pilotOff(); }, true);
  addEventListener('keyup', e => { const P = self.pilot; if (!P) return; const k = e.key.toLowerCase(); if (map[k]) { P.keys[map[k]] = false; e.stopImmediatePropagation(); } }, true);
  addEventListener('blur', () => { if (self.pilot) self.pilot.keys = {}; });
  const sur = $('#bev'); if (sur) sur.after(h('button', { id: 'bdrive', title: 'Take control of the current fish (U): WASD swim, Shift boost, Q/E roll', onclick: () => { if (self.pilot) self.pilotOff(); else self.pilotOn(); } }, '🎮 Drive (U)'));
  /* touch pad (phones) */
  const mk = (cls, txt, key, pos) => { const b = h('button', { class: 'pb ' + cls, style: pos }, txt); const on = v => e => { e.preventDefault(); if (self.pilot) { if (key === 'roll') { if (v) self.pilot.rollT = self.pilot.roll + TAU; } else if (key === 'bite') { if (v) self.pilotBite(); } else self.pilot.keys[key] = v; } }; b.addEventListener('touchstart', on(true), { passive: false }); b.addEventListener('touchend', on(false), { passive: false }); b.addEventListener('touchcancel', on(false)); b.addEventListener('mousedown', on(true)); b.addEventListener('mouseup', on(false)); b.addEventListener('mouseleave', on(false)); return b; };
  const pad = h('div', { id: 'ppad' }, mk('', '▲', 'w', 'left:62px;bottom:128px'), mk('', '▼', 's', 'left:62px;bottom:20px'), mk('', '◀', 'a', 'left:8px;bottom:74px'), mk('', '▶', 'd', 'left:116px;bottom:74px'), mk('', '⬆', ' ', 'right:70px;bottom:128px'), mk('', '⬇', 'c', 'right:70px;bottom:20px'), mk('big', '⚡', 'shift', 'right:8px;bottom:74px'), mk('', '↻', 'roll', 'right:124px;bottom:74px'), mk('', '🫧', 'f', 'right:8px;bottom:170px'), mk('', '🦷', 'bite', 'right:124px;bottom:170px'), h('button', { class: 'pb x', style: 'right:8px;top:70px', onclick: () => self.pilotOff() }, '✕'));
  document.body.append(pad);
  const st = document.createElement('style'); st.textContent = '#ppad{display:none;position:fixed;inset:0;pointer-events:none;z-index:40}body.pilot #ppad{display:block}#ppad .pb{pointer-events:auto;position:absolute;width:52px;height:52px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(10,30,40,.55);color:#fff;font-size:20px;touch-action:none;backdrop-filter:blur(4px)}#ppad .pb.big{width:60px;height:60px;background:rgba(255,160,40,.5)}#ppad .pb:active{background:rgba(70,220,200,.6)}body:not(.mob):not(.touch) #ppad{display:none!important}#bdrive.on{background:#46dcc8;color:#04201c}';
  document.head.append(st); if ('ontouchstart' in window) document.body.classList.add('touch');
};

/* ------------------------------------------------------------------ intervals / durations */
V8.evInterval = function (fol) { const S = A.App.S, e = S.evEvery; if (e && e[0] > 0) return rr(e[0] * 60, Math.max(e[0], e[1] || e[0]) * 60); return fol ? rr(9, 18) : rr(25, 45); };

/* ------------------------------------------------------------------ wiring */
const bi = V8.init.bind(V8); V8.init = function () { bi(); try { this.v17(); } catch (e) { A.fail(e); } };
V8.v17 = function () {
  const App = A.App, sim = App.sim, self = this, S = App.S; S.evDur = S.evDur || {};
  /* the director: custom interval */
  /* sim.step: mood speeds + pilot integration */
  const os = sim.step.bind(sim); sim.step = function (dt) {
    if (S.moodSpeed !== false) for (const a of sim.agents) { if (a.dead || a.kind !== 'swimmer' || a.xPilot) continue; if (a.xSv === undefined) a.xSv = a.speedVar; const hero = a.id === App.followId || App.selAgent === a;
      if (!hero) { if (a.xMood && a.speedVar !== a.xSv) { a.speedVar = a.xSv; a.xMood = null; } continue; }
      let m = a.xMood; if (!m) m = a.xMood = { m: 1, tgt: 1, t: rr(2, 12), b: 0 }; const busy = a.xScr || a.xHunt || a.xHunted || a.xAim;
      m.t -= dt; if (busy) { m.b = 0; m.tgt = 1; m.t = Math.min(m.t, 1); } else if (m.t <= 0) { if (m.b) { m.b = 0; m.tgt = rr(.7, .95); m.t = rr(6, 14); } else if (Math.random() < .25) { m.b = 1; m.tgt = rr(1.45, 1.9); m.t = rr(1.5, 3); } else { m.tgt = rr(.8, 1.1); m.t = rr(5, 12); } } m.m += (m.tgt - m.m) * Math.min(1, dt * 1.2); a.speedVar = a.xSv * m.m; }
    const P = self.pilot; let sv = null; if (P && !P.a.dead) { const a = P.a; sv = [a.x, a.y, a.z, a.yaw, a.pitch, a.speed]; }
    os(dt); if (sv) { const a = self.pilot && self.pilot.a; if (a) { a.x = sv[0]; a.y = sv[1]; a.z = sv[2]; a.yaw = sv[3]; a.pitch = sv[4]; a.speed = sv[5]; self.pilotStep(dt); } }
  };
  /* frame: slow motion scale, cinema camera, crawler play */
  const of = App.frame.bind(App); App.frame = function (dt) { dt *= self.timeScale(); of(dt); try { self.crawlTick(dt); self.cineTick(); } catch (e) { A.fail(e); } };
  /* events: custom durations, never during drive */
  const oe = this.event.bind(this); this.event = async function (manual, name) { if (self.pilot && !manual) return false; const r = await oe(manual, name); if (r) { const n = self.lastEv, d = S.evDur[n]; if (d > 0) for (const a of sim.agents) { if (a.xScr && !a.xScr._cd) { a.xScr.t = a.xScr.T = d; a.xScr._cd = 1; } if (a.xHunt && !a.xHunt._cd) { a.xHunt.max = d; a.xHunt._cd = 1; } } } return r; };
  this.pilotInit();
  /* Fish tab additions */
  const ft = this.fishTab.bind(this); this.fishTab = function (P) { ft(P); try { self.v17Panel(P); } catch (e) { A.fail(e); } };
};
V8.v17Panel = function (P) {
  const App = A.App, S = App.S, E = V8.EVENTS, self = this, sch = App.schools, UI = A.UI;
  /* duration boxes beside every event */
  const label2name = {}; for (const n of Object.keys(E)) label2name['▶ ' + E[n].label] = n;
  for (const b of [...P.querySelectorAll('button')]) { const n = label2name[b.textContent.trim()]; if (!n || b.parentNode.querySelector('.evd')) continue; const box = h('input', { type: 'number', class: 'cnum evd', min: 0, step: 1, value: S.evDur[n] || '', placeholder: 'rand', title: 'How many seconds this event lasts (empty = random)', style: 'width:58px' }); box.addEventListener('keydown', e => e.stopPropagation()); box.addEventListener('change', () => { S.evDur[n] = Math.max(0, +box.value || 0); App.dirty(); }); b.after(box); }
  const tf = (k, i) => h('input', { type: 'number', class: 'cnum', min: 0, step: .05, value: (S.evEvery && S.evEvery[i]) || '', placeholder: i ? 'max' : 'min', style: 'width:64px', onkeydown: e => e.stopPropagation(), onchange: e => { S.evEvery = S.evEvery || [0, 0]; S.evEvery[i] = Math.max(0, +e.target.value || 0); App.dirty(); } });
  const chk = (key, txt) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S[key] !== false, onchange: e => { S[key] = e.target.checked; App.dirty(); } }), ' ' + txt);
  const nb = (v, w) => h('input', { type: 'number', class: 'cnum', min: 1, value: v, style: 'width:' + (w || 70) + 'px', onkeydown: e => e.stopPropagation() });
  const ns = nb(300), np = nb(14), nw = h('div', { class: 'row c', style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap' });
  P.append(h('h3', {}, 'Event timing'), h('div', { class: 'row c', style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap' }, h('label', {}, 'Automatic event every'), tf(0, 0), 'to', tf(1, 1), 'minutes'), h('div', { class: 'note' }, 'Leave empty for the default rhythm (about every 10–20 s while following, 25–45 s otherwise). The seconds box next to each event sets how long it lasts; empty = random.'),
    h('h3', {}, 'Cinematic & motion'), chk('slowmo', 'Slow motion while a fish is swallowed (blood + prey pieces play in slow-mo)'), chk('cinema', 'Cinematic zoom-out when a hunted fish hides in plants'), chk('moodSpeed', 'Fish alternate between casual swimming and sudden fast bursts'),
    h('h3', {}, 'Bait-ball schools'), h('div', { class: 'note' }, 'Low-poly sardines and striped pilot fish. A big fish circles the ball, strikes through it and eats chunks; the school bursts apart and then regroups.'),
    h('div', { class: 'row c', style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap' }, ns, h('button', { onclick: async () => { await sch.adjust('lf:sardine', Math.max(1, +ns.value || 1), {}); UI.render(); } }, '＋ Sardines')),
    h('div', { class: 'row c', style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap' }, np, h('button', { onclick: async () => { await sch.adjust('lf:pilot', Math.max(1, +np.value || 1), {}); UI.render(); } }, '＋ Pilot fish')),
    h('div', { class: 'g2' }, h('button', { class: 'pri', onclick: () => self.event(true, 'baitball') }, '🦈 Start bait-ball hunt'), h('button', { onclick: () => self.pilotOn() }, '🎮 Drive current fish (U)')));
};
})();
