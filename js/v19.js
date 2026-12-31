/* v19: rock-steady follow camera (rigid chase + mouse drag / wheel), cinematic shots only for special moments, race & prop-inspect rewrite,
   one event at a time, fin-tip vortex trails for speed */
(function () {
const A = window.AQ, V8 = A.V8, $ = q => document.querySelector(q), rr = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2, pick = a => a[(Math.random() * a.length) | 0];
const V3 = () => new THREE.Vector3(), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapA = a => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e[a] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(a, v === true ? '' : v); } for (const c of k.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const STABLE = ['chase', 'tail', 'second', 'front', 'side', 'above', 'orbit'];
/* [back, side, up, look-ahead] in body lengths; second/front sit in front of the fish */
const VIEWS = { chase: (D) => [D, 0, .35 * D, .6], tail: () => [.75, 0, .1, 4], second: (D) => [-D * .9, 0, .25, 0], front: () => [-1.4, 0, .05, 0], side: (D) => [0, D * .9, .1, 0], above: (D) => [.15, 0, D * 1.1, 0] };

/* ------------------------------------------------------------------ 1. follow camera: rigid to the fish (never lags), smoothed heading, drag to look around, wheel to zoom */
V8.mkFc = () => ({ id: 0, cy: 0, cp: 0, off: V3(), uy: 0, up: 0, zoom: 1, idle: 0, fresh: true, drag: false, pm: new Map(), pd: 0 });
V8.camMain = function (dt, orig) {
  const App = A.App, S = App.S, sc = App.scene, cam = sc.cam, ctl = sc.ctl, R = S.rig, T = App.tank;
  let ag = App.sim.agents.find(x => x.id === App.followId); const mode = S.cam === 'fpv' ? 'fpv' : R.mode;
  if (S.cam !== 'follow' || this.decorFollow || !ag || ag.dead || !STABLE.includes(mode)) { orig(dt); try { this.dirCam(dt); } catch (e) { A.fail(e); } return; }
  App.rigT += dt; if (R.auto && App.rigT > R.every) { App.rigPick(); ag = App.sim.agents.find(x => x.id === App.followId); if (!ag || this.decorFollow) { orig(dt); return; } }
  const F = this.fc || (this.fc = this.mkFc());
  if (F.id !== ag.id || App.rigFresh) { F.id = ag.id; F.cy = ag.yaw; F.cp = ag.pitch; F.fresh = true; App.rigFresh = false; } this.camSt = F;
  const L = ag.len, k = 1 - Math.exp(-dt * 4); F.cy = wrapA(F.cy + wrapA(ag.yaw - F.cy) * k); F.cp += (ag.pitch - F.cp) * k * .8;
  let D = R.dist; if (R.frame && R.frame !== 'custom') { const hf = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect), f = +R.frame; D = Math.max(.4, 1 / (f * 2 * Math.tan(hf / 2))); }
  const dirOn = this.dc && this.dc.w > .02, C = this.q19_c || (this.q19_c = V3()); C.set(ag.x, ag.y, ag.z);
  if (mode === 'orbit') {
    ctl.enabled = !dirOn; ctl.autoRotate = R.spin > 0 && !dirOn; ctl.autoRotateSpeed = R.spin;
    if (F.fresh) { cam.position.set(ag.x + Math.sin(F.cy + 2.4) * L * D, ag.y + L * .5, ag.z + Math.cos(F.cy + 2.4) * L * D); ctl.target.copy(C); F.fresh = false; }
    else { const d = this.q19_d || (this.q19_d = V3()); d.copy(C).sub(ctl.target); ctl.target.add(d); cam.position.add(d); }
    this.orbitFit(); App.rigLook && App.rigLook.copy(ctl.target);
  } else {
    ctl.enabled = false; ctl.autoRotate = false;
    if (!F.drag) { F.idle += dt; if (F.idle > 3.5) { const q = Math.exp(-dt * .8); F.uy *= q; F.up *= q; } }
    const cp = Math.cos(F.cp * .5), hx = Math.sin(F.cy), hz = Math.cos(F.cy), vy = Math.sin(F.cp * .6), [b, s, u, la] = VIEWS[mode](D), zm = F.zoom * (mode === 'tail' ? Math.sqrt(F.zoom) / F.zoom : 1);
    const off = this.q19_o || (this.q19_o = V3()); off.set((-hx * b + Math.cos(F.cy) * s) * L * zm, (u * L - vy * b * L * .6) * zm, (-hz * b - Math.sin(F.cy) * s) * L * zm);
    if (F.uy) { const c = Math.cos(F.uy), si = Math.sin(F.uy), x = off.x * c + off.z * si, z = -off.x * si + off.z * c; off.x = x; off.z = z; }
    let len = off.length() || 1; if (F.up) { off.y += len * Math.sin(F.up); const l2 = off.length() || 1; off.multiplyScalar(len / l2); }
    len = Math.max(len, L * .9); const dir = this.q19_n || (this.q19_n = V3()); dir.copy(off).normalize(); const des = this.q19_p || (this.q19_p = V3()); this.fitCam(C, dir, len, des, L * .8); des.sub(C);
    if (F.fresh) { F.off.copy(des); F.fresh = false; } else F.off.lerp(des, 1 - Math.exp(-dt * 9));
    cam.position.copy(C).add(F.off); const lk = this.q19_l || (this.q19_l = V3()); lk.set(C.x + hx * L * la * cp, C.y + Math.sin(F.cp) * L * la * .5, C.z + hz * L * la * cp); if (la === 0) lk.copy(C);
    cam.lookAt(lk); ctl.target.copy(lk); App.rigLook && App.rigLook.copy(lk);
  }
  if (R.see) this.seeThrough(dt, ag); else this.restoreAll(dt);
  try { this.dirCam(dt); } catch (e) { A.fail(e); }
};
/* orbit mode: keep the camera inside the water */
V8.orbitFit = function () {
  const App = A.App, sc = App.scene, cam = sc.cam, ctl = sc.ctl, T = App.tank; if (App.S.camLimit === 'free') return; const p = cam.position;
  if (T.inside(p.x, p.y, p.z, 2)) return; const dir = this.q19_od || (this.q19_od = V3()); dir.copy(p).sub(ctl.target); const d = dir.length() || 1; dir.multiplyScalar(1 / d); const o = this.q19_oo || (this.q19_oo = V3()); this.fitCam(ctl.target, dir, d, o, 4); cam.position.copy(o);
};
V8.camInput = function () {
  const App = A.App, sc = App.scene, cv = sc.rd.domElement, self = this; let last = null;
  const active = () => { const S = App.S; return self.pilot || (S.cam === 'follow' && !self.decorFollow && STABLE.includes(S.rig.mode) && S.rig.mode !== 'orbit' && !(App.paint && App.paint.on) && !(self.pt && self.pt.on) && !self.mv); };
  const gf = () => self.fc || (self.fc = self.mkFc());
  cv.addEventListener('pointerdown', e => { if (!active()) return; const F = gf(); F.pm.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (F.pm.size === 1) { F.drag = true; last = { x: e.clientX, y: e.clientY }; } F.idle = 0; });
  addEventListener('pointermove', e => { const F = self.fc; if (!F || !F.pm.has(e.pointerId)) return; const p = F.pm.get(e.pointerId); if (F.pm.size === 2) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...F.pm.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (F.pd) F.zoom = clamp(F.zoom * F.pd / Math.max(20, d), .35, 4); F.pd = d; return; } F.pd = 0; if (!F.drag || !last) return; F.uy -= (e.clientX - last.x) * .0065; F.up = clamp(F.up + (e.clientY - last.y) * .004, -1.15, 1.15); last = { x: e.clientX, y: e.clientY }; F.idle = 0; p.x = e.clientX; p.y = e.clientY; });
  const up = e => { const F = self.fc; if (!F) return; F.pm.delete(e.pointerId); F.pd = 0; if (!F.pm.size) { F.drag = false; last = null; } F.idle = 0; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { if (!active()) return; const F = gf(); e.preventDefault(); F.zoom = clamp(F.zoom * Math.exp(e.deltaY * .0012), .35, 4); F.idle = 0; }, { passive: false });
};

/* ------------------------------------------------------------------ 2. cinematic shots: only for special moments (bait ball is v17's own shot) */
V8.partners = function (a) {
  const App = A.App, ag = App.sim.agents, nm = a.xScr && a.xScr.name, out = []; if (!nm) return out;
  const add = o => { if (o && !o.dead) out.push(o); };
  if (nm === 'belly' || nm === 'trail') { let b = a.xSafe && a.xSafe.len ? a.xSafe : null; if (!b) { let bd = 1e9; for (const o of ag) { if (o === a || o.dead || o.kind !== 'swimmer' || o.len < a.len * 1.3) continue; const d = d3(o, a); if (d < bd) { bd = d; b = o; } } } if (b && !b.dead && d3(a, b) < Math.max(b.len * 4.5, a.len * 9, 50)) add(b); }
  else if (nm === 'loop-fish') { let b = null, bd = 1e9; for (const o of ag) { if (o === a || o.dead || o.kind !== 'swimmer') continue; const d = d3(o, a); if (d < bd) { bd = d; b = o; } } if (b && bd < Math.max(b.len * 4, a.len * 6, 40)) add(b); }
  return out;
};
{ const od = V8.dirCam; V8.dirCam = function (dt) {
    /* wider framing for big-fish moments, never while driving / in ball shot */
    return od.call(this, dt); }; }

/* ------------------------------------------------------------------ 3. events */
const H = () => V8._h, E = V8.EVENTS; V8.q19_dbg = {};
const runLen = (T, x, z, y, ang, pad) => { let r = 0, inside = false; const d0 = T.wall(x, z, y).d; for (; r < 1800; r += 5) { const d = T.wall(x + Math.sin(ang) * r, z + Math.cos(ang) * r, y).d; if (d <= -pad) inside = true; else if (inside || d > Math.min(-1, d0 + 1)) break; } return r; };
E.race = { label: 'Race!', big: true, ok: (a, c) => c.fish.some(f => f !== a && f.len > a.len * .5 && f.len < a.len * 2 && !f.xHunt && !f.xPilot), run(a, c) {
  const App = A.App, T = App.tank, h = H(), aim = h.aim, bigS = h.bigS;
  const cand = c.fish.filter(f => f !== a && !f.xHunt && !f.xGulp && !f.xPilot && f.len > a.len * .5 && f.len < a.len * 2).sort((x, y) => (x.key === a.key ? 0 : 1) - (y.key === a.key ? 0 : 1) || Math.abs(x.len - a.len) - Math.abs(y.len - a.len)); const b = cand[0]; if (!b) return null;
  const pad = a.len * .7 + 3; let need = Math.max(80, a.len * 14), best = null;
  for (let k = -4; k <= 4; k++) { const ang = a.yaw + k * Math.PI / 4, r = runLen(T, a.x, a.z, a.y, ang, pad), sc = (r >= Math.max(24, a.len * 2.4) ? 1000 : 0) + Math.min(r, need) - Math.abs(k) * 8; if (!best || sc > best.sc) best = { ang, r, sc }; }
  V8.q19_dbg = { r: best.r, len: a.len, pos: [a.x, a.y, a.z], A: T.A, B: T.B }; if (best.r < Math.max(24, a.len * 2.4)) return null; need = Math.min(need, Math.max(28, best.r * .8));
  const R = { ph: 'turn', k: 0, ang: best.ang, win: null, side: 1, t: 0, y: clamp(a.y, T.groundY(a.x, a.z) + a.len * 2 + 4, T.waterY - a.len * 2 - 4) };
  const lane = (a.len + b.len) * .55 + 5, E0 = {}; let opp = false;
  const spawn = () => { /* opponent appears off-screen to one side and swims in */
    const d = { x: Math.sin(R.ang), z: Math.cos(R.ang) }, r = { x: Math.cos(R.ang), z: -Math.sin(R.ang) }; let sides = Math.random() < .5 ? [1, -1] : [-1, 1], placed = false;
    for (const sd of sides) { if (placed) break; for (const m of [1.8, 2.6, 3.6, 5, 7]) { const lat = Math.max(a.len * 3, 24) * m, bx = a.x + d.x * a.len * 1.5 + r.x * sd * lat, bz = a.z + d.z * a.len * 1.5 + r.z * sd * lat, by = clamp(a.y + rr(-.5, .5) * a.len, T.groundY(bx, bz) + b.len * 1.2 + 2, T.waterY - b.len * 1.5 - 2); if (!T.inside(bx, by, bz, b.len + 3)) continue; if (V8.inViewPt(bx, by, bz) && m < 7) continue; b.x = bx; b.y = by; b.z = bz; R.side = sd; placed = true; break; } }
    if (!placed) { R.side = sides[0]; b.x = a.x + r.x * R.side * 40 - d.x * 30; b.z = a.z + r.z * R.side * 40 - d.z * 30; b.y = a.y; const q = { x: b.x, y: b.y, z: b.z }; T.clampPoint(q, b.len + 3, 0); b.x = q.x; b.y = q.y; b.z = q.z; }
    b.yaw = R.ang; b.pitch = 0; b.speed = Math.max(6, a.speed); const v = App.views.get(b.id); if (v) v.s = null; opp = true; };
  const end = p => { p.xSafe = null; };
  bigS(a, 'race', 48, (p, dt, s) => { R.k += dt; R.t += dt; const d = { x: Math.sin(R.ang), z: Math.cos(R.ang) }, r = { x: Math.cos(R.ang), z: -Math.sin(R.ang) };
    if (R.ph === 'turn') { const q = { x: p.x + d.x * (a.len * 5 + 40), y: R.y, z: p.z + d.z * (a.len * 5 + 40) }; T.clampPoint(q, a.len + 2, 0); aim(p, q.x, R.y, q.z, 1.05); if ((Math.abs(wrapA(p.yaw - R.ang)) < .22 && Math.abs(p.y - R.y) < a.len * 1.5) || R.t > 9) { R.ph = 'join'; R.t = 0; E0.sx = p.x; E0.sz = p.z; E0.run = Math.max(40, runLen(T, p.x, p.z, p.y, R.ang, pad) - a.len); R.len = E0.run; spawn(); } return; }
    const prog = (o) => (o.x - E0.sx) * d.x + (o.z - E0.sz) * d.z, lat = (o) => (o.x - E0.sx) * r.x + (o.z - E0.sz) * r.z;
    if (R.ph === 'join') { const ex = E0.sx + d.x * R.len, ez = E0.sz + d.z * R.len; aim(p, ex, R.y, ez, .8); /* slow a little so the rival can pull alongside */ if (Math.abs(prog(b) - prog(a)) < a.len * 1.1 && Math.abs(lat(b) - lat(a) - R.side * lane) < lane * .6) { R.ok = (R.ok || 0) + dt; if (R.ok > .5) { R.ph = 'go'; R.g = R.k; R.t = 0; R.L0 = lat(a); App.toast('🏁 Go!'); } } else R.ok = 0; if (R.t > 14) { R.ph = 'go'; R.g = R.k; R.t = 0; R.L0 = lat(a); } return; }
    const ex = E0.sx + d.x * (R.len + a.len * 3) + r.x * R.L0, ez = E0.sz + d.z * (R.len + a.len * 3) + r.z * R.L0; s.st.n = (s.st.n || 0) - dt; if (s.st.n <= 0) { s.st.n = rr(1.4, 2.6); s.st.sp = rr(2.2, 2.9); } aim(p, ex, R.y, ez, s.st.sp);
    if (!R.win && prog(a) >= R.len - a.len * .6) { R.win = a; App.toast('🏁 ' + (A.pretty ? A.pretty(a.key) : a.key) + ' wins!'); R.we = R.k; } if (!R.win && prog(b) >= R.len - b.len * .6) { R.win = b; App.toast('🏁 ' + (A.pretty ? A.pretty(b.key) : b.key) + ' wins!'); R.we = R.k; } if (R.win && R.k > R.we + 2.2) return true; }, end);
  bigS(b, 'race', 48, (p, dt, s) => { if (!opp) return; const d = { x: Math.sin(R.ang), z: Math.cos(R.ang) }, r = { x: Math.cos(R.ang), z: -Math.sin(R.ang) }, prog = (o) => (o.x - E0.sx) * d.x + (o.z - E0.sz) * d.z, lat = (o) => (o.x - E0.sx) * r.x + (o.z - E0.sz) * r.z;
    if (R.ph === 'join') { const ahead = prog(a) - prog(p), tx = a.x + r.x * R.side * lane + d.x * a.len * .2, tz = a.z + r.z * R.side * lane + d.z * a.len * .2; aim(p, tx, R.y, tz, clamp(1.2 + ahead / (p.len * 4), .8, 2.4)); return; }
    if (R.ph === 'go') { const ex = E0.sx + d.x * (R.len + p.len * 3) + r.x * (R.L0 + R.side * lane), ez = E0.sz + d.z * (R.len + p.len * 3) + r.z * (R.L0 + R.side * lane); s.st.n = (s.st.n || 0) - dt; if (s.st.n <= 0) { s.st.n = rr(1.4, 2.6); s.st.sp = rr(2.2, 2.9); } aim(p, ex, R.y, ez, s.st.sp); if (R.win && R.k > R.we + 2.2) return true; } }, end);
  return a; } };

E.props = { label: 'Inspecting a prop', big: false, ok: (a, c) => c.props.length + c.plants.length > 0, run(a, c) {
  const h = H(), T = A.App.tank, list = c.props.concat(c.plants).filter(d => d.obj).map(d => { const bb = new THREE.Box3().setFromObject(d.obj), sz = bb.getSize(new THREE.Vector3()); return { d, bb, sz, dist: Math.hypot(d.it.x - a.x, d.it.z - a.z) }; }).filter(o => Math.max(o.sz.x, o.sz.y, o.sz.z) > a.len * .5).sort((x, y) => x.dist - y.dist);
  const now = A.App.sim.time, recent = (V8.lastProps = (V8.lastProps || []).filter(l => now - l.t < 120)); for (const o of list) { o.c = o.bb.getCenter(new THREE.Vector3()); o.size = Math.max(o.sz.x, o.sz.y, o.sz.z); }
  /* a repeat inspection never picks the same prop, nor one that is practically the same spot: take the nearest other one, else the biggest other one */
  const fresh = list.filter(o => !recent.some(l => l.obj === o.d.obj || Math.hypot(o.c.x - l.x, o.c.z - l.z) < Math.max(o.size, l.size) * .6 + a.len * 2.5)); const t = fresh[0] || list.filter(o => !recent.some(l => l.obj === o.d.obj)).sort((x, y) => y.size - x.size)[0] || list[0]; if (!t) return null; recent.push({ obj: t.d.obj, x: t.c.x, z: t.c.z, size: t.size, t: now });
  const c0 = t.bb.getCenter(new THREE.Vector3()), sz = t.sz, R0 = Math.max(a.len * 2.6, Math.max(sz.x, sz.z) * .5 + a.len * 1.1 + 3), y0 = clamp(t.bb.min.y + a.len * .8, T.groundY(c0.x, c0.z) + a.len * .6, T.waterY - a.len), y1 = clamp(t.bb.max.y - a.len * .3, y0, T.waterY - a.len * 1.3);
  let s0 = null; const turns = rr(1.8, 2.6);
  const sc = V8.scr(a, 'props', 40, (p, dt, s) => { const st = s.st; st.k = (st.k || 0) + dt;
    if (!s0) { /* approach: swim to the ring around the prop, tangent to the circle so there is no sharp turn */ const ang0 = Math.atan2(p.z - c0.z, p.x - c0.x), dir = Math.random() < .5 ? 1 : -1, q = { x: c0.x + Math.cos(ang0) * R0, z: c0.z + Math.sin(ang0) * R0 }; h.CP(T, q, p.len * .5 + 2, 0); h.aimSafe(p, q.x, y0, q.z, 1.25); if (Math.hypot(p.x - q.x, p.z - q.z) < Math.max(R0 * .35, p.len * 1.2) || st.k > 14) { s0 = { ang: Math.atan2(p.z - c0.z, p.x - c0.x), dir, sweep: 0 }; st.near = true; } return; }
    h.orbitStep(p, s0, c0.x, y0 + (y1 - y0) * (.5 - .5 * Math.cos(clamp(s0.sweep / (TAU * turns), 0, 1) * TAU)), c0.z, R0, dt, 1.15); if (s0.sweep > TAU * turns) return true; }, p => { });
  return a; } };

/* ------------------------------------------------------------------ 4. fin-tip vortex trails: ribbons peel off the real fin tips of the followed fish (found from the model's own geometry) */
const NE = 7, NH = 26; let RB = null, kS = 0, fastT = 0, curId = 0;
const hist = Array.from({ length: NE }, () => ({ x: new Float32Array(NH), y: new Float32Array(NH), z: new Float32Array(NH), n: 0, last: 0 }));
const DEF_EM = [{ p: [.3, -.03, .12], w: 1 }, { p: [-.3, -.03, .12], w: 1 }, { p: [0, .27, -.02], w: .7 }, { p: [0, -.2, -.02], w: .55 }, { p: [0, .15, -.47], w: .55 }, { p: [0, -.15, -.47], w: .55 }];
/* scan the fish's vertices once (in the root's own space) and pick the outermost point of each fin: pectoral L/R, dorsal, belly fin, tail top/bottom, plus the longest extra fin tips */
function finPoints(root) {
  if (root.userData.q19em) return root.userData.q19em; root.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3(), pts = [];
  root.traverse(m => { if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return; const pa = m.geometry.attributes.position, st = Math.max(1, Math.floor(pa.count / 2500)); M.multiplyMatrices(inv, m.matrixWorld); for (let i = 0; i < pa.count; i += st) { v.fromBufferAttribute(pa, i).applyMatrix4(M); pts.push(v.x, v.y, v.z); } });
  const n = pts.length / 3; if (n < 20) return root.userData.q19em = DEF_EM;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const zr = z1 - z0 || 1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, em = [];
  /* body half-thickness around the spine at each length fraction -> how far a vertex sticks out */
  const best = (f0, f1, score) => { let b = null, bs = -1e9; for (let i = 0; i < n; i++) { const x = pts[i * 3] - cx, y = pts[i * 3 + 1] - cy, f = (pts[i * 3 + 2] - z0) / zr; if (f < f0 || f > f1) continue; const sc = score(x, y, f); if (sc > bs) { bs = sc; b = [pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], bs]; } } return b; };
  const add = (b, minExt) => { if (!b) return; const ext = b[3] / zr; if (ext < minExt) return; for (const e of em) if (Math.hypot(e.p[0] - b[0], e.p[1] - b[1], e.p[2] - b[2]) < zr * .1) return; em.push({ p: [b[0], b[1], b[2]], w: clamp(.45 + ext * 2.4, .45, 1.5) }); };
  add(best(.4, .92, (x, y) => x), .06); add(best(.4, .92, (x, y) => -x), .06);              /* pectoral fins: widest sideways */
  add(best(.15, .9, (x, y) => y), .08);                                                        /* dorsal */
  add(best(.1, .85, (x, y) => -y), .07);                                                       /* belly / anal fin */
  add(best(0, .16, (x, y) => y), .05); add(best(0, .16, (x, y) => -y), .05);                   /* tail lobes */
  add(best(.3, .9, (x, y) => Math.abs(x) * .6 + Math.max(0, -y) * 1.2), .08);                 /* pelvic */
  if (!em.length) return root.userData.q19em = DEF_EM; em.sort((a, b) => b.w - a.w); return root.userData.q19em = em.slice(0, NE);
}
V8.ribInit = function () {
  const nv = NE * NH * 2, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); const idx = [];
  for (let e = 0; e < NE; e++) for (let i = 0; i < NH - 1; i++) { const a = (e * NH + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
  RB = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); RB.frustumCulled = false; RB.renderOrder = 6; RB.visible = false; A.App.scene.fishG.add(RB);
};
const tmp = V3(), tmq = V3(), tcam = V3(), sx = new Float32Array(NH), sy = new Float32Array(NH), sz2 = new Float32Array(NH), oldFlow = V8.streakTick;
V8.streakTick = function (dt) {
  const App = A.App, S = App.S, sim = App.sim, cam = App.scene.cam; if (!RB) return; const fol = (S.cam === 'follow' || S.cam === 'fpv') ? sim.agents.find(a => a.id === App.followId) : null, v = fol && App.views.get(fol.id), selectedView = App.selAgent && App.views.get(App.selAgent.id);
  // The legacy fin-tip detector guesses emitters from the outermost vertices. On Fish Kit
  // actors that produces detached, oversized white ribbons rather than water-flow cues.
  // Suppress both old particle streaks and guessed ribbons for Fish Kit fish until a true
  // fin-socket emitter map is available for that model.
  if ((v && v.fishKit) || (selectedView && selectedView.fishKit)) {
    kS = 0; fastT = 0; this.q19_fl = 0; RB.visible = false;
    for (const e of hist) e.n = 0;
    const vg = document.getElementById('sfx'); if (vg) vg.style.opacity = '0';
    return;
  }
  let s = 0; if (fol && !fol.dead && v && S.speedFx !== false) s = clamp((fol.speed / Math.max(4, fol.len) - 2) / 2.6, 0, 1); kS += (s - kS) * Math.min(1, dt * (s > kS ? 6 : 2.4)); const k = kS;
  /* the faint outer flow lines only appear after a long, hard run */
  fastT = clamp(fastT + dt * (s > .6 ? 1 : -1.6), 0, 8); this.q19_fl = sstep(2.5, 6, fastT) * s; try { oldFlow.call(this, dt); } catch (e) { }
  const tg = S.speedFx !== false && S.cam === 'follow' ? k * 6 : 0, pk = this._kick || 0, nk = pk + (tg - pk) * Math.min(1, dt * 4); if (Math.abs(nk - pk) > .003 || (pk && !tg && nk < .02)) { cam.fov += nk - pk; this._kick = nk; cam.updateProjectionMatrix(); }
  const vg = document.getElementById('sfx'); if (vg) { const o = (k * .5).toFixed(2); if (vg._o !== o) { vg._o = o; vg.style.opacity = o; } }
  if (k < .03 || !fol || !v || S.cam === 'fpv') { RB.visible = false; for (const e of hist) e.n = 0; return; } RB.visible = true; if (curId !== fol.id) { curId = fol.id; for (const e of hist) e.n = 0; }
  const root = v.root, L = fol.len, now = performance.now() / 1000, P = RB.geometry.attributes.position.array, C = RB.geometry.attributes.color.array, EMS = finPoints(root); root.updateWorldMatrix(true, false); let o = 0;
  for (let e = 0; e < NE; e++) {
    const E1 = EMS[e], H1 = hist[e];
    if (!E1) { for (let i = 0; i < NH * 2; i++) { P[o] = P[o + 1] = P[o + 2] = 0; C[o] = C[o + 1] = C[o + 2] = 0; o += 3; } H1.n = 0; continue; }
    tmp.set(E1.p[0], E1.p[1], E1.p[2]); root.localToWorld(tmp); const cx = tmp.x, cy = tmp.y, cz = tmp.z;
    if (now - H1.last >= .016 || H1.n === 0) { for (let i = NH - 1; i > 0; i--) { H1.x[i] = H1.x[i - 1]; H1.y[i] = H1.y[i - 1]; H1.z[i] = H1.z[i - 1]; } H1.last = now; H1.n = Math.min(NH, H1.n + 1); } H1.x[0] = cx; H1.y[0] = cy; H1.z[0] = cz; if (H1.n === 1) { H1.x[1] = cx; H1.y[1] = cy; H1.z[1] = cz; }
    const n = H1.n; for (let i = 0; i < NH; i++) { const j = Math.min(i, n - 1); sx[i] = H1.x[j]; sy[i] = H1.y[j]; sz2[i] = H1.z[j]; }
    for (let p = 0; p < 2; p++) for (let i = 1; i < NH - 1; i++) { sx[i] = (sx[i - 1] + 2 * sx[i] + sx[i + 1]) * .25; sy[i] = (sy[i - 1] + 2 * sy[i] + sy[i + 1]) * .25; sz2[i] = (sz2[i - 1] + 2 * sz2[i] + sz2[i + 1]) * .25; }
    const W = L * .022 * (.55 + .5 * k) * E1.w;
    for (let i = 0; i < NH; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(NH - 1, i + 1); tmq.set(sx[i0] - sx[i1], sy[i0] - sy[i1], sz2[i0] - sz2[i1]); tcam.set(cam.position.x - sx[i], cam.position.y - sy[i], cam.position.z - sz2[i]); const cd = tcam.length(); tmq.cross(tcam); const sl = tmq.length() || 1; tmq.multiplyScalar(1 / sl);
      const u = i / (NH - 1), live = i < n ? 1 : 0, head = Math.min(1, (i + .6) / 2), w = W * Math.pow(1 - u, .75) * (.5 + .5 * head) * live * (.4 + .6 * sstep(8, 50, cd)), al = k * Math.pow(1 - u, 2) * head * live * sstep(5, 35, cd) * .85;
      P[o] = sx[i] + tmq.x * w; P[o + 1] = sy[i] + tmq.y * w; P[o + 2] = sz2[i] + tmq.z * w; P[o + 3] = sx[i] - tmq.x * w; P[o + 4] = sy[i] - tmq.y * w; P[o + 5] = sz2[i] - tmq.z * w;
      C[o] = C[o + 3] = .72 * al; C[o + 1] = C[o + 4] = .93 * al; C[o + 2] = C[o + 5] = al; o += 6; }
  }
  RB.geometry.attributes.position.needsUpdate = true; RB.geometry.attributes.color.needsUpdate = true;
};

/* ------------------------------------------------------------------ 5. eaten-fish chunk colours (vertex colours + texture pixels at the vertices' UVs), slow-mo only for the fish we control */
const texPix = new WeakMap();
const sampleTex = (tx, u, v) => { try { let t = texPix.get(tx); if (!t) { const im = tx.image; if (!im || !(im.width || im.videoWidth)) return null; const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.drawImage(im, 0, 0, 64, 64); t = g.getImageData(0, 0, 64, 64).data; texPix.set(tx, t); } u = u - Math.floor(u); v = v - Math.floor(v); const x = Math.min(63, (u * 64) | 0), y = Math.min(63, ((tx.flipY ? 1 - v : v) * 64) | 0), i = (y * 64 + x) * 4; if (t[i + 3] < 40) return null; return [t[i] / 255, t[i + 1] / 255, t[i + 2] / 255]; } catch (e) { return null; } };
V8.fishPalette = function (root, n = 4) {
  const bins = new Map(), tc = new THREE.Color();
  root.traverse(m => { if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return; const g = m.geometry, pa = g.attributes.position, ca = g.attributes.color, ua = g.attributes.uv, mts = [].concat(m.material), st = Math.max(1, Math.floor(pa.count / 120));
    for (let i = 0; i < pa.count; i += st) { const mt = mts[0] || {}; let r = 1, gg = 1, b = 1; if (mt.color) { r = mt.color.r; gg = mt.color.g; b = mt.color.b; } if (ca) { r *= ca.getX(i); gg *= ca.getY(i); b *= ca.getZ(i); } if (mt.map && ua) { const px = sampleTex(mt.map, ua.getX(i), ua.getY(i)); if (px) { r *= px[0]; gg *= px[1]; b *= px[2]; } }
      const key = ((r * 7.99) | 0) * 64 + ((gg * 7.99) | 0) * 8 + ((b * 7.99) | 0), o = bins.get(key) || { n: 0, r: 0, g: 0, b: 0 }; o.n++; o.r += r; o.g += gg; o.b += b; bins.set(key, o); } });
  const arr = [...bins.values()].sort((a, b) => b.n - a.n), out = []; for (const o of arr) { const c = [o.r / o.n, o.g / o.n, o.b / o.n]; if (out.some(q => Math.abs(q[0] - c[0]) + Math.abs(q[1] - c[1]) + Math.abs(q[2] - c[2]) < .22)) continue; out.push(c); if (out.length >= n) break; }
  return out.map(c => '#' + tc.setRGB(c[0], c[1], c[2]).getHexString());
};
{ const op = V8.preyCols; V8.preyCols = function (H0) { try { if (H0.tgt.ag) { const v = A.App.views.get(H0.tgt.ag.id); if (v && v.root) { const p = this.fishPalette(v.root); if (p.length) return p; } } } catch (e) { } return op.call(this, H0); }; }
V8.slowmo = function (p, Hh) { const App = A.App, S = App.S; if (S.slowmo === false) return; const fid = this.pilot ? this.pilot.a.id : (S.cam === 'follow' || S.cam === 'fpv') ? App.followId : null; if (!fid) return; const involved = p.id === fid || (Hh.tgt && Hh.tgt.ag && Hh.tgt.ag.id === fid); if (!involved) return; this.sm = { t0: performance.now(), dur: 4.4 }; };

/* ------------------------------------------------------------------ 6. event test panel */
V8.testPanel = function () {
  const App = A.App, self = this, E = V8.EVENTS; if ($('#evtest')) return;
  const subj = () => { let a = App.sim.agents.find(x => x.id === App.followId && !x.dead && x.kind === 'swimmer') || (App.selAgent && !App.selAgent.dead && App.selAgent.kind === 'swimmer' ? App.selAgent : null); if (!a) { const L = App.sim.agents.filter(x => !x.dead && x.kind === 'swimmer' && x.len > 6); a = L[(Math.random() * L.length) | 0]; } if (a) { App.selAgent = a; if (App.S.cam !== 'follow') { try { App.followId = a.id; App.setCam('follow'); } catch (e) { } } App.followId = a.id; } return a; };
  /* add a fish from the library of roughly the wanted size (relative to the subject) and park it just out of sight */
  const spawn = (a, want) => { const L = App.lib.items.filter(i => i.cat === 'fish'); if (!L.length) return null; const sc = App.S.fishScale || 1, cands = L.map(i => ({ i, len: i.prof.len * sc })).filter(o => want(o.len)).sort((x, y) => Math.abs(x.len - a.len * (want.t || 1)) - Math.abs(y.len - a.len * (want.t || 1))); const c = cands[0]; if (!c) return null; const before = new Set(App.sim.agents); App.addStock(c.i.id, 1); const f = App.sim.agents.find(x => !before.has(x)); if (f) { this.fetch(a, f) || this.fetch(a, f); f.x = f.x; } return f; };
  const need = {
    prey: a => { if (!App.sim.agents.some(f => f !== a && !f.dead && f.len >= a.len * 1.3)) { const w = l => l >= a.len * 1.8; w.t = 2.4; spawn(a, w) || App.toast('No bigger fish in the library to spawn'); } },
    hungry: a => { if (!(V8.nearestPrey(a, .8) || V8.anyPrey(a, .8))) { const w = l => l <= a.len * .6 && l > a.len * .15; w.t = .35; spawn(a, w) || App.toast('No smaller fish in the library to spawn'); } },
    belly: a => need.prey(a), trail: a => { if (App.sim.agents.filter(f => !f.dead && f.kind === 'swimmer').length < 2) spawn(a, l => l > 0); },
    race: a => { if (!App.sim.agents.some(f => f !== a && !f.dead && f.len > a.len * .5 && f.len < a.len * 2)) { const w = l => l > a.len * .6 && l < a.len * 1.6; w.t = 1; spawn(a, w); } }, mating: a => { if (!App.sim.agents.some(f => f !== a && f.key === a.key && !f.dead)) App.addStock(a.key, 1); } };
  const chipT = h('span'), chip = h('button', { id: 'evchip', 'aria-label': 'Current event. Tap to choose another', 'aria-expanded': 'false' }, chipT, h('i', {}, '▴'));
  const box = h('div', { id: 'evtest', role: 'dialog', 'aria-label': 'Events' });
  const show = on => { box.classList.toggle('open', on); chip.setAttribute('aria-expanded', on ? 'true' : 'false'); };
  chip.onclick = () => show(!box.classList.contains('open'));
  addEventListener('pointerdown', e => { if (box.classList.contains('open') && !box.contains(e.target) && !chip.contains(e.target) && !(e.target.closest && e.target.closest('[data-evopen]'))) show(false); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('open')) { show(false); e.stopImmediatePropagation(); } }, true);
  const names = Object.keys(E), order = ['prey', 'hungry', 'race', 'props', 'baitball', 'belly', 'trail', 'loop', 'mating'].filter(n => E[n]).concat(names.filter(n => !['prey', 'hungry', 'race', 'props', 'baitball', 'belly', 'trail', 'loop', 'mating'].includes(n)));
  const run = async n => { show(false); const a = subj(); if (!a) return App.toast('Add a fish first'); try { self.clr(a); need[n] && need[n](a); } catch (e) { A.fail(e); } await new Promise(r => setTimeout(r, 120)); await self.event(true, n); };
  box.append(h('div', { class: 'evh' }, h('b', {}, 'Choose an event'), h('button', { 'aria-label': 'Close', onclick: () => show(false) }, '✕')),
    h('div', { class: 'evl' }, ...order.map(n => h('button', { class: 'evb', 'data-ev': n, onclick: () => run(n) }, E[n].label)),
      h('button', { class: 'evb stop', onclick: () => { show(false); for (const a of App.sim.agents) if (!a.dead) self.clr(a); cur = null; App.toast('Events stopped'); } }, '⏹ Stop all events')));
  document.body.append(chip, box);
  self.runEvent = run; self.showEvents = show;
  /* what is happening right now */
  let cur = null;
  self.q19_note = (a, msg) => { const k = a && order.find(n => E[n].label === msg); if (k) cur = { a, k }; };
  const busy = a => a && !a.dead && (a.xScr || a.xHunt || a.xCarry || a.xGulp || a.xRollOn);
  setInterval(() => {
    if (document.hidden) return; if (cur && !busy(cur.a)) cur = null;
    const txt = cur ? E[cur.k].label : 'Swimming freely'; if (chipT.textContent !== txt) chipT.textContent = txt; chip.classList.toggle('live', !!cur);
    for (const b of box.querySelectorAll('.evb[data-ev]')) b.classList.toggle('on', !!cur && b.getAttribute('data-ev') === cur.k);
  }, 400);
  const css = h('style', {}, '#evchip{position:fixed;right:8px;bottom:calc(var(--dockh,0px) + 10px + env(safe-area-inset-bottom));z-index:11;display:flex;align-items:center;gap:6px;max-width:calc(100vw - 16px);min-height:32px;padding:5px 12px;border-radius:16px;border:1px solid rgba(160,230,220,.2);background:rgba(7,22,29,.72);color:#cfeee9;font:12px/1.2 system-ui,sans-serif;cursor:pointer}#evchip span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#evchip i{font-style:normal;opacity:.7}#evchip.live{border-color:#6fe7c8;color:#fff}'
    + '#evtest{position:fixed;right:8px;bottom:calc(var(--dockh,0px) + 48px + env(safe-area-inset-bottom));z-index:41;display:none;flex-direction:column;width:min(320px,calc(100vw - 16px));max-height:min(380px,48vh);border:1px solid rgba(160,230,220,.22);border-radius:16px;background:rgba(7,22,29,.92);color:#eaf6f5;box-shadow:0 10px 30px rgba(0,0,0,.4);overflow:hidden;font:12.5px system-ui,sans-serif}#evtest.open{display:flex}'
    + '#evtest .evh{flex:none;display:flex;justify-content:space-between;align-items:center;padding:6px 6px 6px 14px;border-bottom:1px solid rgba(160,230,220,.14)}#evtest .evh button{width:34px;height:34px;min-height:0;padding:0;border:0;border-radius:10px;background:rgba(160,230,220,.1);color:#eaf6f5;cursor:pointer}'
    + '#evtest .evl{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:8px}#evtest .evb{min-height:36px;padding:5px 8px;text-align:left;border-radius:10px;border:1px solid rgba(160,230,220,.14);background:rgba(160,230,220,.08);color:#eaf6f5;font:12px/1.25 system-ui,sans-serif;cursor:pointer}#evtest .evb.on{background:#6fe7c8;color:#03201b}#evtest .evb.stop{grid-column:1/-1;text-align:center}'
    + '.ux.wide #evchip{right:14px;bottom:12px}.ux.wide #evtest{right:14px;bottom:52px;max-height:min(440px,70vh)}body.hide-ui :is(#evchip,#evtest),body.zen :is(#evchip,#evtest),body.pilot :is(#evchip,#evtest),.ux.mob.ux-open #evchip,.ux.mob.ux-open #evtest,.ux.ux-pad :is(#evchip,#evtest){display:none!important}'
    + '.ux #ux-fabs{bottom:calc(var(--dockh) + 50px + env(safe-area-inset-bottom))}body.ux.wide #ux-fabs{bottom:56px}'); document.head.append(css);
};

/* ------------------------------------------------------------------ wiring */
const bi = V8.init.bind(V8); V8.init = function () { bi(); try { this.v19(); } catch (e) { A.fail(e); } };
V8.v19 = function () {
  const App = A.App, S = App.S, self = this; this.ribInit(); this.camInput(); this.testPanel();
  /* only one event at a time: a new automatic event waits until every running script / hunt has finished */
  this.evBusy = function () { for (const a of App.sim.agents) if (!a.dead && (a.xScr || a.xHunt || a.xCarry || a.xGulp)) return true; return false; };
  const ft = this.fishTab.bind(this); this.fishTab = function (P) { ft(P); P.append(h('div', { class: 'note' }, 'Chase cams: drag with the mouse (or one finger) to look around the fish, scroll (or pinch) to zoom; the view eases back by itself. The cinematic camera only steps in for a bait ball, a tail-along with a bigger fish, circling a prop and looping around another fish.')); };
};
})();
