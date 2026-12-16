/* v15: crash guard, new event set, hold-until-finished, collisions, speed streaks */
(function () {
const A = window.AQ, V8 = A.V8, $ = q => document.querySelector(q), rr = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
const h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e[a] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(a, v === true ? '' : v); } for (const c of k.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const fin = v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 1e5;
const CP = (T, q, p, yp) => { if (q.y === undefined) q.y = T.waterY * .5; return T.clampPoint(q, p, yp); };
const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const fwd = a => { const cp = Math.cos(a.pitch); return { x: Math.sin(a.yaw) * cp, y: Math.sin(a.pitch), z: Math.cos(a.yaw) * cp }; };
const aim = (a, x, y, z, sp) => { a.goal = { x, y, z }; a.retarget = 1; a.xAim = V8.mkAim(a, x, y, z, sp || 1); };
const safeY = (a, y, x, z) => { const T = A.App.tank; return clamp(y, T.groundY(x, z) + a.len * .4 + 1, T.waterY - a.len * .6 - 1); };
const aimSafe = (a, x, y, z, sp) => { const T = A.App.tank, q = { x, z, y }; CP(T, q, a.len * .3 + 1.5, 0); aim(a, q.x, safeY(a, y, q.x, q.z), q.z, sp); };
const near = (a, list) => list.filter(f => f !== a).sort((x, y) => d3(x, a) - d3(y, a));
const bigS = (a, name, t, step, end) => { const s = V8.scr(a, name, t, step, end); s.big = true; return s; };

/* ---------------------------------------------------------------- crash guard (grey screen) */
V8.recover = function (why) {
  const App = A.App, sim = App.sim, T = App.tank; let n = 0;
  for (const a of sim.agents) { let bad = false; for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'speed', 'len']) if (!fin(a[k])) { bad = true; break; }
    if (a.goal && !(fin(a.goal.x) && fin(a.goal.y) && fin(a.goal.z))) { a.goal = null; a.retarget = 0; bad = true; }
    if (bad || why === 'all') { try { this.clr(a); } catch (e) { } a.xHunt = a.xGulp = a.xHunted = a.xAim = null; if (bad) { n++; if (!fin(a.len)) a.len = 10; if (!fin(a.x) || !fin(a.y) || !fin(a.z)) { const p = T.randomPoint(a.len, .2, .7); a.x = p.x; a.y = p.y; a.z = p.z; } a.yaw = fin(a.yaw) ? a.yaw : 0; a.pitch = fin(a.pitch) ? a.pitch : 0; a.roll = 0; a.speed = 0; } }
    const v = App.views.get(a.id); if (v && v.s && !(fin(v.s.yaw) && fin(v.s.pitch) && fin(v.s.roll))) { v.s = null; n++; } }
  const sc = App.scene, cam = sc.cam; if (!(fin(cam.position.x) && fin(cam.position.y) && fin(cam.position.z) && fin(sc.ctl.target.x) && fin(sc.ctl.target.y) && fin(sc.ctl.target.z) && fin(cam.fov))) { n++; try { App.setCam('free'); } catch (e) { } cam.fov = 45; cam.position.set(0, T.waterY * .55, Math.max(T.A, T.B) * 1.6); sc.ctl.target.set(0, T.waterY * .4, 0); cam.updateProjectionMatrix(); sc.ctl.update(); }
  if (App.rigLook && !(fin(App.rigLook.x) && fin(App.rigLook.y) && fin(App.rigLook.z))) App.rigLook.set(0, T.waterY * .4, 0);
  return n;
};

/* ---------------------------------------------------------------- prey / cover / hunts */
V8.pickCover = function (o) {
  const App = A.App, T = App.tank, L = App.scene.decor.filter(d => d.it && d.obj && d.item && d.item.cat !== 'fish'); let best = null, bd = 220 * 220;
  for (const d of L) { const q = (d.it.x - o.x) ** 2 + (d.it.z - o.z) ** 2, mn = Math.max(30, o.len * 3.5); if (q < bd && q > mn * mn) { bd = q; best = d; } }
  if (!best) return null; let h = o.len * .8 + rr(0, 6), top = h + 10; if (best.sway !== undefined) { const bb = new THREE.Box3().setFromObject(best.obj), ph = Math.max(10, bb.max.y - T.groundY(best.it.x, best.it.z)); h = Math.max(o.len * .6, ph * rr(.15, .55)); top = ph; } return { x: best.it.x + rr(-3, 3), y: T.groundY(best.it.x, best.it.z) + h, z: best.it.z + rr(-3, 3), top: T.groundY(best.it.x, best.it.z) + top };
};
V8.nearestPrey = function (p, k) {
  const App = A.App; let best = null, bd = Infinity;
  for (const o of App.sim.agents) { if (o === p || o.dead || o.kind !== 'swimmer' || o.len > p.len * k || o.len < p.len * .03 || o.xGulp || o.xHunted || o.xHunt || o.xGrow || o.xSafe) continue; const d = d3(o, p); if (d < bd) { bd = d; best = { ag: o }; } }
  for (const g of App.schools.groups) { if (g.len > p.len * k) continue; for (let i = 0; i < g.n; i++) { if (g.dead[i] > 0) continue; const d = Math.hypot(g.pos[i * 3] - p.x, g.pos[i * 3 + 1] - p.y, g.pos[i * 3 + 2] - p.z); if (d < bd * .85) { bd = d; best = { g, i }; } } }
  return best;
};
/* anything that wanders into the mouth of a hunting fish gets eaten */
const oh = V8.hunting; V8.hunting = function (p, dt) {
  const H = p.xHunt; if (H && H.phase === 'chase') { const sim = A.App.sim, m = sim.mouth(p, {}); for (const o of sim.agents) { if (o === p || o.dead || o.kind !== 'swimmer' || o.len > p.len * .5 || o.xGulp || o.xSafe || o.xHunted && o !== (H.tgt && H.tgt.ag)) continue; if (H.tgt && H.tgt.ag === o) continue; if (Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z) < p.len * .2 + o.len * .35) { if (H.tgt && H.tgt.ag) { H.tgt.ag.xHunted = null; H.tgt.ag.xFlee = null; } H.tgt = { ag: o }; o.xHunted = p; H.esc = false; break; } } }
  return oh.call(this, p, dt);
};

/* ---------------------------------------------------------------- dust */
V8.puff = function (x, y, z, size, col, n) {
  const sc = A.App.scene; V8.fx3 = V8.fx3 || []; for (let i = 0; i < (n || 3); i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex(), color: col || 0xc9b48a, transparent: true, opacity: 0, depthWrite: false, rotation: rr(0, 6.28) })); sp.position.set(x + rr(-.5, .5) * size, y + rr(0, .4) * size, z + rr(-.5, .5) * size); sc.fishG.add(sp);
    V8.fx3.push({ sp, t: -rr(0, .15), life: rr(1.4, 2.6), s0: size * rr(.5, 1), ax: rr(.8, 1.3), ay: rr(.7, 1.1), g: rr(1.6, 2.8), v: new THREE.Vector3(rr(-1, 1), rr(.3, 1), rr(-1, 1)).multiplyScalar(size * .5), rs: rr(-.4, .4), pk: rr(.3, .5) }); }
};
let _dt = null; const dustTex = () => { if (_dt) return _dt; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return _dt = new THREE.CanvasTexture(c); };

/* ---------------------------------------------------------------- orbit helper */
const orbitStep = (p, s, cx, cy, cz, R, dt, sp) => { const w = clamp(p.len * 1.5 / Math.max(R, 4), .35, 2.2); s.ang += s.dir * w * dt; s.sweep += w * dt; const q = s.ang + s.dir * .5; aimSafe(p, cx + Math.cos(q) * R, cy, cz + Math.sin(q) * R, sp || 1.25); };
const startOrbit = (a, cx, cz) => ({ ang: Math.atan2(a.z - cz, a.x - cx), dir: Math.random() < .5 ? 1 : -1, sweep: 0 });

/* ---------------------------------------------------------------- the event set */
const E = V8.EVENTS = {};
E.barrel = { label: 'Barrel roll', big: false, ok: () => true, run(a) { const f = fwd(a), T = A.App.tank, s = V8.scr(a, 'barrel', 4, (p, dt, s) => { s.st.ang += 7.5 * dt; p.xRollAng = s.st.ang; p.xRollOn = true; V8.xroll = true; const c = { x: p.x + f.x * a.len * 5, z: p.z + f.z * a.len * 5 }; CP(T, c, a.len * .5, 0); aim(p, c.x, clamp(p.y, T.groundY(c.x, c.z) + a.len, T.waterY - a.len * 1.2), c.z, 1.7); if (s.st.ang > 4 * Math.PI) return true; }, p => { const v = A.App.views.get(p.id); p.xRollOn = false; if (v && v.s) { const k = Math.round(v.s.roll / TAU) * TAU; v.s.roll -= k; } p.roll = 0; }); s.st.ang = 0; return a; } };

E.hungry = { label: 'Hungry — on the hunt', big: true, ok: (a) => !!V8.nearestPrey(a, .8) || !!V8.anyPrey(a, .8), run(a) { let pr = V8.nearestPrey(a, .8); if (!pr || V8.prDist(a, pr) > 140 || Math.random() < .3) { const alt = V8.anyPrey(a, .8, true); if (alt) { V8.fetchPrey(a, alt); pr = alt; } } if (!pr) return null; V8.clr(a); if (pr.ag) V8.clr(pr.ag); return V8.startHunt(a, pr, true, { escP: .5 }) ? a : null; } };

E.prey = { label: 'Hunted — being chased', big: true, ok: (a, c) => c.fish.some(f => f !== a && f.len >= a.len * 1.5 && !f.xHunt && !f.xGulp), run(a, c) { let big = near(a, c.fish.filter(f => f.len >= a.len * 1.5 && !f.xHunt && !f.xGulp))[0]; if (!big) return null; if (d3(a, big) > 150 || Math.random() < .3) { const alt = c.fish.filter(f => f.len >= a.len * 1.5 && !f.xHunt && !f.xGulp && !V8.inView(f)).sort(() => Math.random() - .5)[0]; if (alt) { big = alt; V8.fetch(a, big); } } V8.clr(big); V8.clr(a); return V8.startHunt(big, { ag: a }, true, { escP: .45 }) ? a : null; } };

E.schooling = { label: 'Schooling together', big: false, ok: () => true, run(a, c) {
  const mates = near(a, c.fish.filter(f => f.key === a.key && !f.xHunt && !f.xScr)).slice(0, 7); if (!mates.length) return a;
  mates.forEach((m, i) => V8.scr(m, 'school', 16, (p, dt) => { const f = fwd(a), side = (i % 2 ? 1 : -1) * (Math.floor(i / 2) + 1) * a.len * .85, back = (Math.floor(i / 2) + 1) * a.len * .7 + a.len * .6, sx = -f.z, sz = f.x, x = a.x - f.x * back + sx * side, y = a.y + Math.sin(i * 1.7) * a.len * .35, z = a.z - f.z * back + sz * side, d = Math.hypot(x - p.x, y - p.y, z - p.z); aimSafe(p, x, y, z, clamp(.9 + d / (p.len * 3), .9, 2)); }));
  return a; } };

E.trail = { label: 'Tailing a neighbour', big: true, ok: (a, c) => c.fish.length > 1, run(a, c) { const b = near(a, c.fish.filter(f => !f.xHunt && !f.xGulp))[0]; if (!b) return null; V8.fetch(a, b); bigS(a, 'trail', 15, (p, dt, s) => { s.st.k = (s.st.k || 0) + dt; const f = fwd(b), gap = (a.len + b.len) * .55 + 4, x = b.x - f.x * gap + Math.cos(s.st.k * .8) * a.len * .25, y = b.y - f.y * gap, z = b.z - f.z * gap + Math.sin(s.st.k * .8) * a.len * .25, d = d3(p, b); aimSafe(p, x, y, z, clamp(d / (p.len * 3), .6, 2.2)); }); return a; } };

E.loop = { label: 'Looping', big: false, ok: () => true, run(a, c) {
  const T = A.App.tank, kinds = [...new Set(['prop', 'plant', 'prop', 'fish'].sort(() => Math.random() - .5))].concat('circle'), props = c.props, plants = c.plants;
  for (const k of kinds) {
    if (k === 'fish') { const b = near(a, c.fish)[0]; if (!b) continue; const s0 = startOrbit(a, b.x, b.z); bigS(a, 'loop-fish', 14, (p, dt, s) => { orbitStep(p, s0, b.x, b.y, b.z, Math.max((a.len + b.len) * .65 + 6, a.len * 3 + 16), dt, 1.3); if (s0.sweep > TAU) return true; }); return a; }
    if (k === 'circle') { const f = fwd(a), R = clamp(a.len * 5 + 24, 30, Math.max(31, Math.min(T.A, T.B) * .35)), cx = a.x + f.x * R, cz = a.z + f.z * R, q = { x: cx, z: cz }; CP(T, q, R + 3, 0); const s0 = startOrbit(a, q.x, q.z), cy = a.y; V8.scr(a, 'loop-circle', 14, (p, dt) => { orbitStep(p, s0, q.x, cy, q.z, R, dt, 1.2); if (s0.sweep > TAU * 1.1) return true; }); return a; }
    const L = k === 'prop' ? props : plants; if (!L.length) continue; const d = L.slice().sort((x, y) => (x.it.x - a.x) ** 2 + (x.it.z - a.z) ** 2 - ((y.it.x - a.x) ** 2 + (y.it.z - a.z) ** 2))[0], bb = new THREE.Box3().setFromObject(d.obj), c0 = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), R = Math.max(sz.x, sz.z) * .5 + a.len * .9 + 3, s0 = startOrbit(a, c0.x, c0.z), y0 = bb.min.y + a.len * .6, y1 = Math.max(y0 + 1, bb.max.y - a.len * .4);
    V8.scr(a, 'loop-' + k, 18, (p, dt, s_) => { s_.st.near = true; orbitStep(p, s0, c0.x, y0 + (y1 - y0) * clamp(s0.sweep / TAU, 0, 1) * (k === 'plant' ? 1 : .5), c0.z, R, dt, 1.2); if (s0.sweep > TAU * 1.05) return true; }); a.xFocus = { x: c0.x, y: (bb.min.y + bb.max.y) / 2, z: c0.z, len: Math.max(sz.x, sz.y, sz.z) * 1.25 + 4 }; a.xCine = Math.random() < .5; return a; }
  return a; } };

E.surface = { label: 'Surface sip', big: false, ok: () => true, run(a) { const T = A.App.tank, App = A.App, ty = () => T.waterY - a.len * .12 - .6, y0 = a.y, bx = a.x, bz = a.z;
  V8.scr(a, 'surface', 18, (p, dt, s) => { const st = s.st; if (!st.ph) st.ph = 'up';
    if (st.ph === 'up') { aim(p, bx, ty(), bz, 1.4); if (p.y > ty() - Math.max(2, a.len * .08)) { st.ph = 'sip'; st.h = 0; } }
    else if (st.ph === 'sip') { st.h += dt; p.speed = 0; aim(p, p.x, ty(), p.z, .2); if (!st.b || st.h > st.b + .6) { st.b = st.h; App.scene.burst(p.x, T.waterY - 2, p.z, a.len * .5); } if (st.h > 2) { V8.splash(p.x, p.z, a.len * .6); st.ph = 'down'; st.bt = 0; } }
    else { st.bt += dt; aim(p, p.x + rr(-1, 1), Math.min(y0, ty() - a.len * 2), p.z, 1.1); if (Math.floor(st.bt * 5) !== st.bf) { st.bf = Math.floor(st.bt * 5); App.scene.burst(p.x, p.y + a.len * .2, p.z, a.len * .35); } if (p.y < y0 + a.len * .6 || st.bt > 5) return true; } }); return a; } };

E.bottom = { label: 'Bottom dwelling', big: false, ok: () => true, run(a) { const T = A.App.tank; V8.scr(a, 'bottom', rr(9, 13), (p, dt, s) => { const st = s.st; st.k = (st.k || 0) - dt; if (st.k <= 0 || !st.t) { st.k = rr(2, 3.5); const q = { x: p.x + rr(-35, 35), z: p.z + rr(-35, 35) }; CP(T, q, a.len * .4 + 2, 0); st.t = q; } aim(p, st.t.x, T.groundY(st.t.x, st.t.z) + a.len * .45 + 1, st.t.z, .55); }); return a; } };

E.itchy = { label: 'Itchy — rubbing the glass', big: false, ok: () => true, run(a) { const T = A.App.tank, App = A.App;
  let best = null, bd = 1e9; for (let i = 0; i < 12; i++) { const ang = i / 12 * TAU, dx = Math.cos(ang), dz = Math.sin(ang); for (let r = 2; r < 800; r += 4) { const w = T.wall(a.x + dx * r, a.z + dz * r, a.y); if (w.d > -1) { if (r < bd) { bd = r; best = { x: a.x + dx * r, z: a.z + dz * r, nx: w.nx, nz: w.nz }; } break; } } }
  if (!best) return null; const nl = Math.hypot(best.nx, best.nz) || 1, nx = best.nx / nl, nz = best.nz / nl, tx = -nz, tz = nx, gap = a.len * .22 + 1.2, y0 = clamp(a.y, T.groundY(best.x, best.z) + a.len, T.waterY - a.len * 1.3);
  V8.scr(a, 'itchy', 14, (p, dt, s) => { const st = s.st; st.k = (st.k || 0) + dt; const wx = best.x - nx * gap, wz = best.z - nz * gap;
    if (!st.rub) { aim(p, wx, y0, wz, 1.4); if (Math.hypot(p.x - wx, p.z - wz) < a.len * .9) { st.rub = 1; st.t0 = st.k; } return; }
    const u = st.k - st.t0, sw = Math.sin(u * 1.9) * a.len * 1.4; aim(p, wx + tx * sw, y0 + Math.sin(u * .9) * a.len * .15, wz + tz * sw, .55); p.xRollAng = Math.atan2(nx * Math.cos(p.yaw) - nz * Math.sin(p.yaw), 1) * .8; p.xRollOn = true; p.roll = p.xRollAng;
    if (Math.floor(u * 2) !== st.bf) { st.bf = Math.floor(u * 2); App.scene.burst(p.x + nx * a.len * .2, p.y, p.z + nz * a.len * .2, a.len * .25); } if (u > 8) return true; }, p => { p.xRollOn = false; p.roll = 0; }); return a; } };

E.props = { label: 'Inspecting a prop', big: false, ok: (a, c) => c.props.length > 0, run(a, c) { const list = c.props.slice().sort((x, y) => (x.it.x - a.x) ** 2 + (x.it.z - a.z) ** 2 - ((y.it.x - a.x) ** 2 + (y.it.z - a.z) ** 2)).slice(0, 2), T = A.App.tank;
  V8.scr(a, 'props', 22, (p, dt, s) => { const d = list[s.st.i || 0]; if (!d) return true; const bb = new THREE.Box3().setFromObject(d.obj), c0 = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), rad = Math.max(sz.x, sz.z) * .5 + p.len * .8 + 2; s.st.ang = (s.st.ang === undefined ? Math.atan2(p.z - c0.z, p.x - c0.x) : s.st.ang) + dt * .7; s.st.dw = (s.st.dw || 0) + dt; aimSafe(p, c0.x + Math.cos(s.st.ang) * rad, clamp(c0.y + Math.sin(s.st.ang * .7) * sz.y * .3, bb.min.y + p.len * .4, bb.max.y + p.len * .4), c0.z + Math.sin(s.st.ang) * rad, .8); if (s.st.dw > 7) { s.st.i = (s.st.i || 0) + 1; s.st.dw = 0; s.st.ang = undefined; } }); return a; } };

E.play = { label: 'Playing in the sand', big: false, ok: () => true, run(a, c) { const T = A.App.tank, App = A.App, crawl = App.sim.agents.filter(o => !o.dead && o.kind !== 'swimmer'), tgt = crawl.length ? near(a, crawl)[0] : null;
  V8.scr(a, 'play', rr(14, 18), (p, dt, s) => { const st = s.st; st.k = (st.k || 0) + dt; st.ph = st.ph || 'dash'; st.pt = (st.pt || 0) + dt; if (!st.tg) st.tg = { x: p.x, z: p.z };
    if (st.ph === 'dash') { if (tgt && !tgt.dead && Math.random() < 1) { st.tg.x = tgt.x + Math.sin(st.k * 2) * a.len * .4; st.tg.z = tgt.z + Math.cos(st.k * 2) * a.len * .4; } else if (st.pt < dt * 1.5) { const q = { x: p.x + rr(-60, 60), z: p.z + rr(-60, 60) }; CP(T, q, a.len * .4 + 2, 0); st.tg = q; } aim(p, st.tg.x, T.groundY(st.tg.x, st.tg.z) + a.len * .45 + 1, st.tg.z, 2.5); if (st.pt > rr(1.1, 1.7)) { st.ph = 'glide'; st.pt = 0; } }
    else { aim(p, p.x + Math.sin(st.k) * 10, T.groundY(p.x, p.z) + a.len * .6 + 2, p.z + Math.cos(st.k) * 10, .45); if (st.pt > rr(1.2, 2)) { st.ph = 'dash'; st.pt = 0; if (!(tgt && !tgt.dead)) { const q = { x: p.x + rr(-60, 60), z: p.z + rr(-60, 60) }; CP(T, q, a.len * .4 + 2, 0); st.tg = q; } } }
    const gy = T.groundY(p.x, p.z); if (p.y - gy < a.len * .9 && p.speed > a.len * 1.2 && (st.dust = (st.dust || 0) + dt) > .12) { st.dust = 0; V8.puff(p.x, gy + .5, p.z, Math.max(2.5, a.len * .35), 0xcdb98f, 2); } }); return a; } };

E.zigzag = { label: 'Zig-zag through the plants', big: false, ok: () => true, run(a, c) { const T = A.App.tank, ps = c.plants;
  let ex, ez; if (ps.length && Math.random() < .75) { const far = ps.filter(d => Math.hypot(d.it.x - a.x, d.it.z - a.z) > 40).sort(() => Math.random() - .5)[0] || pick(ps); ex = far.it.x; ez = far.it.z; } else { const f = fwd(a); ex = a.x + f.x * 140; ez = a.z + f.z * 140; }
  const sx = a.x, sz = a.z, L0 = Math.hypot(ex - sx, ez - sz) + .01, L = Math.max(L0 + 25, 100), ux = (ex - sx) / L0, uz = (ez - sz) / L0, amp = clamp(a.len * 1.1 + 3, 5, 22), y0 = a.y;
  V8.scr(a, 'zigzag', 16, (p, dt, s) => { const st = s.st; st.k = (st.k || 0) + dt; const dotp = Math.max(0, (p.x - sx) * ux + (p.z - sz) * uz), prog = Math.min(L, dotp + a.len * 3), ph = prog / Math.max(14, a.len * 4) * TAU; aimSafe(p, sx + ux * prog - uz * Math.sin(ph) * amp, y0 + Math.sin(ph * .5) * a.len * .5, sz + uz * prog + ux * Math.sin(ph) * amp, 1.15); if (dotp >= L - a.len * 2) return true; }); return a; } };

E.sleepy = { label: 'Sleepy', big: false, ok: () => true, run(a, c) { const T = A.App.tank, App = A.App, spots = c.plants.concat(c.props).filter(d => Math.hypot(d.it.x - a.x, d.it.z - a.z) < 130).sort((x, y) => (x.it.x - a.x) ** 2 + (x.it.z - a.z) ** 2 - ((y.it.x - a.x) ** 2 + (y.it.z - a.z) ** 2)); let sx, sz; if (spots.length) { const d = spots[0]; sx = d.it.x + rr(-6, 6); sz = d.it.z + rr(-6, 6); } else { sx = a.x; sz = a.z; }
  const sy = T.groundY(sx, sz) + a.len * .5 + 1.5; V8.scr(a, 'sleepy', rr(11, 15), (p, dt, s) => { const st = s.st; st.k = (st.k || 0) + dt; if (!st.on) { aim(p, sx, sy, sz, .6); if (Math.hypot(p.x - sx, p.z - sz) < a.len * .8 && Math.abs(p.y - sy) < a.len) st.on = 1; return; } p.speed *= .9; aim(p, sx + Math.sin(st.k * .3) * .6, sy + Math.sin(st.k * .7) * .5, sz, .08); p.pitch += (-.08 - p.pitch) * Math.min(1, dt * 2); if (Math.floor(st.k / 3.2) !== st.bf) { st.bf = Math.floor(st.k / 3.2); App.scene.burst(p.x, p.y + a.len * .3, p.z, a.len * .2); } }); return a; } };

E.idle = { label: 'Idle — hovering', big: false, ok: () => true, run(a) { V8.scr(a, 'idle', rr(7, 10), (p, dt, s) => { const st = s.st; st.k = (st.k || 0) + dt; if (st.y === undefined) st.y = p.y; p.speed *= .94; const ang = p.yaw + Math.sin(st.k * .35) * .5; aim(p, p.x + Math.sin(ang) * a.len, st.y + Math.sin(st.k * .8) * .6, p.z + Math.cos(ang) * a.len, .1); }); return a; } };

E.belly = { label: 'Under a bigger fish', big: true, ok: (a, c) => c.fish.some(f => f !== a && f.len >= a.len * 1.8 && !f.xHunt), run(a, c) { const b = near(a, c.fish.filter(f => f.len >= a.len * 1.8 && !f.xHunt))[0]; if (!b) return null; V8.fetch(a, b); a.xSafe = b;
  bigS(a, 'belly', 16, (p, dt, s) => { if (b.dead) return true; const f = fwd(b), off = (a.len + b.len) * .3 + 1, x = b.x - f.x * b.len * .12, y = b.y - off, z = b.z - f.z * b.len * .12, d = d3(p, { x, y, z }); aimSafe(p, x + f.x * 2, y, z + f.z * 2, clamp(.8 + d / (p.len * 3), .8, 2.2)); }, p => { p.xSafe = null; }); return a; } };

E.race = { label: 'Race!', big: true, ok: (a, c) => c.fish.some(f => f !== a && f.len > a.len * .5 && f.len < a.len * 2 && !f.xHunt), run(a, c) {
  const App = A.App, T = App.tank, b = near(a, c.fish.filter(f => f.len > a.len * .5 && f.len < a.len * 2 && !f.xHunt))[0]; if (!b) return null; V8.clr(b); V8.fetch(a, b);
  const ax = T.A >= T.B, dir = Math.random() < .5 ? 1 : -1, e0 = (ax ? T.A : T.B) * .38, lane = Math.max(a.len, b.len) * 1.1 + 4, y = clamp((a.y + b.y) / 2, T.groundY(0, 0) + 20, T.waterY * .75), R = { ph: 'gather', k: 0, win: null };
  [a, b].forEach((m, i) => bigS(m, 'race', 26, (p, dt, s) => { if (i === 0) R.k += dt; const off = (i ? 1 : -1) * lane / 2, sx = -dir * e0, ex = dir * e0, gx = ax ? sx : off, gz = ax ? off : sx, tx = ax ? ex : off, tz = ax ? off : ex;
    if (R.ph === 'gather') { aim(p, gx, y, gz, clamp(1 + Math.hypot(p.x - gx, p.z - gz) / 80, 1, 2)); if (i === 0 && R.k > 3 && Math.hypot(a.x - (ax ? sx : -lane / 2), a.z - (ax ? -lane / 2 : sx)) < 14 && Math.hypot(b.x - (ax ? sx : lane / 2), b.z - (ax ? lane / 2 : sx)) < 14 || R.k > 9) { R.ph = 'go'; R.g = R.k; App.toast('🏁 3… 2… 1… go!'); } }
    else { s.st.bs = s.st.bs || rr(2.2, 2.7); if (!s.st.sw || R.k - s.st.sw > rr(1.5, 3)) { s.st.sw = R.k; s.st.bs = rr(2, 2.9); } aim(p, tx, y, tz, s.st.bs); if (!R.win && Math.hypot(p.x - tx, p.z - tz) < p.len * 1.8) { R.win = p; App.toast('🏁 ' + (A.pretty ? A.pretty(p.key) : p.key) + ' wins!'); } if (R.win && R.k > R.g + 2) return true; } })); return a; } };

E.quick = { label: 'Quick dash', big: false, ok: () => true, run(a) { const T = A.App.tank, ax = T.A >= T.B, f = fwd(a), dirx = ax ? (a.x > 0 ? -1 : 1) : 0, dirz = ax ? 0 : (a.z > 0 ? -1 : 1), ex = ax ? dirx * (T.A - T.inset) * .85 : a.x, ez = ax ? a.z : dirz * (T.B - T.inset) * .85;
  V8.scr(a, 'quick', 7, (p, dt) => { aim(p, ex, a.y, ez, 3); if (Math.hypot(p.x - ex, p.z - ez) < p.len * 2.5) return true; }); return a; } };

E.mating = { label: 'Mating dance', big: true, ok: (a, c) => c.fish.some(f => f !== a && f.key === a.key && !f.xHunt && !f.xScr), run(a, c) {
  const b = near(a, c.fish.filter(f => f.key === a.key && !f.xHunt))[0]; if (!b) return null; V8.clr(b); V8.fetch(a, b); const T = A.App.tank, App = A.App; const M = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; CP(T, M, (a.len + b.len) * .8, 0); const my = clamp((a.y + b.y) / 2, T.groundY(M.x, M.z) + a.len * 1.2, T.waterY - a.len * 1.5);
  let ux = b.x - a.x, uz = b.z - a.z; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul; const S = { ph: 'meet', k: 0, ang: Math.atan2(-uz, -ux), sweep: 0, dir: Math.random() < .5 ? 1 : -1, n: 0, nx: 0 }, Ls = (a.len + b.len), far = Ls * .62, kiss = Ls * .47;
  [a, b].forEach((m, i) => bigS(m, 'mating', 24, (p, dt, s) => { const o = i ? a : b, sgn = i ? 1 : -1; if (i === 0) { S.k += dt; if (S.ph === 'meet' && S.k > 4.5) { S.ph = 'face'; S.k = 0; } else if (S.ph === 'face' && S.k > 1.6) { S.k = 0; S.n++; S.ph = (S.n % 2 ? 'kiss' : (Math.random() < .55 ? 'circle' : 'kiss')); S.sweep = 0; } else if (S.ph === 'kiss' && S.k > 1.5) { S.k = 0; S.ph = Math.random() < .6 ? 'circle' : 'face'; S.sweep = 0; S.ang = Math.atan2(a.z - M.z, a.x - M.x); } else if (S.ph === 'circle') { S.ang += S.dir * .9 * dt; S.sweep += .9 * dt; if (S.sweep > TAU * 1.1) { S.k = 0; S.ph = 'kiss'; if (S.nx++ > 2) S.ph = 'end'; } } if (S.k > 14 || S.ph === 'end') S.done = true; }
    if (S.done) return true;
    if (S.ph === 'circle') { const R = Ls * .3 + 3, q = S.ang + (i ? Math.PI : 0); aim(p, M.x + Math.cos(q) * R, my, M.z + Math.sin(q) * R, .9); return; }
    const D = S.ph === 'kiss' ? kiss : S.ph === 'face' ? Ls * .52 : far, sx = M.x + ux * D / 2 * sgn, sz = M.z + uz * D / 2 * sgn, dd = Math.hypot(sx - p.x, sz - p.z) + Math.abs(my - p.y);
    if (dd > p.len * .5) aim(p, sx, my, sz, clamp(.6 + dd / (p.len * 4), .6, 1.8)); else { aim(p, o.x, o.y, o.z, .08); p.speed *= .8; p.x += (sx - p.x) * Math.min(1, dt * 2); p.z += (sz - p.z) * Math.min(1, dt * 2); p.y += (my - p.y) * Math.min(1, dt * 2); }
    if (S.ph === 'kiss' && i === 0 && !S.pf) { S.pf = 1; setTimeout(() => { S.pf = 0; }, 700); App.scene.burst(M.x, my + 1, M.z, Ls * .15); } })); return a; } };

/* ---------------------------------------------------------------- event runner, locking, director */
V8.bigActive = function () { for (const a of A.App.sim.agents) { if (a.dead) continue; if (a.xHunt) return true; if (a.xScr && a.xScr.big) return true; } return false; };
V8.evBusy = function () { const S = A.App.S; if (S.evLock !== false && this.bigActive()) return true; let n = 0; for (const a of A.App.sim.agents) if (a.xScr || a.xHunt) n++; return n >= 4; };
V8.event = async function (manual, name) {
  const App = A.App, sim = App.sim, sc = App.scene, S = App.S; if (this._evBusy) return false; const fish = sim.agents.filter(a => !a.dead && a.kind === 'swimmer'); if (!fish.length) { App.toast('Events need fish in the tank'); return false; }
  const a = this.subject(!manual); if (!a) return false; if (!manual && this.evBusy()) return false; this._evBusy = true;
  try {
    const dec = sc.decor.filter(d => d.obj && d.it && d.item), ctx = { fish, plants: dec.filter(d => d.sway !== undefined), props: dec.filter(d => d.item.cat !== 'plants' && d.item.cat !== 'fish') };
    const off = S.evOff || {}, names = (name ? [name] : Object.keys(E).filter(n => n !== this.lastEv && !off[n])).filter(n => E[n] && (name || E[n].ok(a, ctx))).sort(() => Math.random() - .5);
    for (const n of names) { let who = null; this.clr(a); try { who = await E[n].run(a, ctx); } catch (e) { A.fail(e); } if (who) { this.lastEv = n; this.focus(who, E[n].label, !!manual); if (manual || S.cam !== 'free') App.toast('🎬 ' + E[n].label); return true; } }
    App.toast(name ? 'That event cannot start right now (' + (E[name] ? E[name].label : name) + ')' : 'No event could start'); return false;
  } finally { this._evBusy = false; }
};
const oFo = V8.dirTick; V8.dirTick = function (dt) { const S = A.App.S; if (S.director !== false && !this.mv && this.dirT - dt <= 0 && this.evBusy()) { this.dirT = 2; } return oFo.call(this, dt); };

/* ---------------------------------------------------------------- collisions: driven fish never phase through others */
V8.nophase = function () {
  const L = A.App.sim.agents, drv = []; for (const a of L) if (!a.dead && a.kind === 'swimmer' && (a.xAim || a.xScr || a.xChase || a.xFlee || a.xOrb || a.xHide || a.xHunt || a.xPilot)) drv.push(a); if (!drv.length) return;
  for (const a of drv) for (const b of L) { if (b === a || b.dead || b.kind !== 'swimmer' || a.xGulp || b.xGulp || a.xSafe === b || b.xSafe === a) continue; const d0 = (a.len + b.len) * .3; let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const d2 = dx * dx + dy * dy + dz * dz; if (d2 >= d0 * d0) continue; const d = Math.sqrt(d2) || .01; if (d < .02) { dx = rr(-1, 1); dz = rr(-1, 1); dy = 0; } const k = (d0 - d) / d, ra = b.xAim || b.xScr ? .5 : .75; a.x -= dx * k * ra; a.y -= dy * k * ra; a.z -= dz * k * ra; b.x += dx * k * (1 - ra); b.y += dy * k * (1 - ra); b.z += dz * k * (1 - ra); }
};

/* ---------------------------------------------------------------- speed streaks + FOV kick */
const MAXS = 220; let streak = null; const parts = [];
V8.streakInit = function () {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXS * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAXS * 6), 3)); g.setDrawRange(0, 0);
  streak = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); streak.frustumCulled = false; streak.renderOrder = 6; A.App.scene.fishG.add(streak);
};
V8.streakTick = function (dt) {
  const App = A.App, S = App.S; if (!streak) return; if (S.speedFx === false) { streak.visible = false; return; } streak.visible = true;
  const em = new Set(); const fol = App.followId ? App.sim.agents.find(a => a.id === App.followId) : null; if (fol) em.add(fol); if (App.selAgent) em.add(App.selAgent); for (const a of this.actors()) em.add(a); for (const a of App.sim.agents) if (a.xAim && a.xAim.sp > 1.5 && em.size < 7) em.add(a);
  let kick = 0;
  for (const a of em) { if (!a || a.dead || a.kind !== 'swimmer') continue; const bl = a.speed / Math.max(5, a.len), s = clamp((bl - 1.9) / 2.6, 0, 1); if (a === fol) kick = Math.max(kick, s); if (s <= 0) continue; const f = fwd(a), rate = (a === fol ? 70 : 38) * s; let n = rate * dt; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    for (let i = 0; i < n && parts.length < MAXS; i++) { const ang = rr(0, TAU), rad = a.len * rr(.28, .85) + 1, ux = -f.z, uz = f.x, vy = f.y * 0 + 1, back = rr(-.45, .4) * a.len, ox = Math.cos(ang) * rad, oy = Math.sin(ang) * rad; parts.push({ x: a.x + f.x * back + ux * ox, y: a.y + f.y * back + oy, z: a.z + f.z * back + uz * ox, dx: f.x, dy: f.y, dz: f.z, L: clamp(a.speed * .22, a.len * .7, a.len * 3.2), t: 0, life: rr(.45, .9), b: .35 + .65 * s }); } }
  const P = streak.geometry.attributes.position.array, C = streak.geometry.attributes.color.array; let k = 0;
  for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.t += dt; const u = q.t / q.life; if (u >= 1) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } }
  for (const q of parts) { const u = q.t / q.life, al = (u < .15 ? u / .15 : 1 - (u - .15) / .85) * q.b * .75, len = q.L * (1 + u * .4), o = k * 6; P[o] = q.x; P[o + 1] = q.y; P[o + 2] = q.z; P[o + 3] = q.x - q.dx * len; P[o + 4] = q.y - q.dy * len; P[o + 5] = q.z - q.dz * len; C[o] = .75 * al; C[o + 1] = .95 * al; C[o + 2] = al; C[o + 3] = C[o + 4] = C[o + 5] = 0; k++; if (k >= MAXS) break; }
  streak.geometry.setDrawRange(0, k * 2); streak.geometry.attributes.position.needsUpdate = true; streak.geometry.attributes.color.needsUpdate = true;
  const cam = App.scene.cam, tgt = (S.cam === 'follow' || S.cam === 'fpv') && S.speedFx !== false ? kick * 9 : 0, pk = this._kick || 0, nk = pk + (tgt - pk) * Math.min(1, dt * 3.5); if (Math.abs(nk - pk) > .002 || (pk && !tgt && nk < .01)) { cam.fov += nk - pk; this._kick = nk; cam.updateProjectionMatrix(); }
};

/* ---------------------------------------------------------------- wiring */
const bi = V8.init.bind(V8); V8.init = function () { bi(); try { this.v15(); } catch (e) { A.fail(e); } };
V8.v15 = function () {
  const App = A.App, sim = App.sim, self = this, S = App.S; if (S.evLock === undefined) S.evLock = true; S.evOff = S.evOff || {};
  /* camera auto-switch waits for a big event */
  const rp = App.rigPick && App.rigPick.bind(App); if (rp) App.rigPick = function () { if (S.evLock !== false && self.bigActive()) { this.rigT = Math.max(0, (S.rig.every || 20) - 6); return; } return rp(); };
  /* collisions after everything else has moved fish */
  const os = sim.step.bind(sim); let errT = 0; sim.step = function (dt) { try { os(dt); self.nophase(); } catch (e) { if (performance.now() - errT > 4000) { errT = performance.now(); A.fail(e); } self.recover('all'); } };
  /* frame guard: a throwing frame must never leave the screen grey */
  const of = App.frame.bind(App); let bad = 0; App.frame = function (dt) { try { of(dt); if (++bad > 6) { bad = 0; if (self.recover()) console.warn('Recovered from a bad value (fish pose / camera)'); } } catch (e) { if (performance.now() - errT > 4000) { errT = performance.now(); A.fail(e); } self.recover('all'); try { App.scene.update(dt, sim); } catch (x) { } } };
  this.streakInit(); const of2 = App.frame.bind(App); App.frame = function (dt) { of2(dt); try { self.streakTick(dt); } catch (e) { if (performance.now() - errT > 4000) { errT = performance.now(); A.fail(e); } } };
  /* Fish tab: event controls */
  const ft = this.fishTab.bind(this); this.fishTab = function (P) { ft(P);
    P.append(h('h3', {}, 'Events'), h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.evLock !== false, onchange: e => { S.evLock = e.target.checked; App.dirty(); } }), ' Big events (hunt, race, mating…) finish before the camera switches fish or a new event starts'),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.speedFx !== false, onchange: e => { S.speedFx = e.target.checked; App.dirty(); } }), ' Speed streaks in the water + lens zoom when a fish dashes'),
      h('div', { class: 'note' }, 'Tap an event to run it now on the followed / selected fish. Untick to keep it out of the automatic events.'),
      ...Object.keys(E).map(n => h('div', { class: 'g2' }, h('button', { onclick: () => self.event(true, n) }, '▶ ' + E[n].label), h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !S.evOff[n], onchange: e => { S.evOff[n] = !e.target.checked; App.dirty(); } }), ' auto'))));
  };
};
V8._h = { aim, aimSafe, orbitStep, startOrbit, bigS, fwd, CP, d3, near };
})();
