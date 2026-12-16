/* v18: performance (cached terrain height), calmer speed model, drive-mode rewrite with its own chase camera, director camera that frames both fish, water-flow speed effect */
(function () {
const A = window.AQ, V8 = A.V8, $ = q => document.querySelector(q), rr = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
const h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e[a] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(a, v === true ? '' : v); } for (const c of k.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };

/* ------------------------------------------------------------------ 1. terrain height cache (groundY is by far the hottest function with hundreds of fish) */
{ const TP = A.Tank.prototype, raw = TP.groundY, M = new Map(); let owner = null, nb = -1;
  TP.groundY = function (x, z) { if (owner !== this || nb !== this.bumps.length) { M.clear(); owner = this; nb = this.bumps.length; } const ix = Math.round(x * 2), iz = Math.round(z * 2), k = ix * 131072 + iz; let v = M.get(k); if (v === undefined) { if (M.size > 160000) M.clear(); v = raw.call(this, ix * .5, iz * .5); M.set(k, v); } return v; };
  V8.gClear = () => M.clear(); }

const V3 = () => new THREE.Vector3(), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapA = a => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
const fwdOf = a => { const cp = Math.cos(a.pitch); return { x: Math.sin(a.yaw) * cp, y: Math.sin(a.pitch), z: Math.cos(a.yaw) * cp }; };
const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const isFol = a => { const App = A.App; return !!a && (a.id === App.followId || a.xPilot); };

/* ------------------------------------------------------------------ 2. throttle moss/graze scan (was per fish per tuft per frame) */
{ const gt = V8.grazeTick; if (gt) V8.grazeTick = function (dt) { this._gA = (this._gA || 0) + dt; if (this._gA < .2) return; const d = this._gA; this._gA = 0; return gt.call(this, d); }; }

/* ------------------------------------------------------------------ 3. camera helper: keep a camera position inside the glass, pulling in when against a wall */
V8.fitCam = function (c, dir, D, out, minD) {
  const T = A.App.tank; for (let k = 0; k < 9; k++) { const d = Math.max(minD || 4, D * (1 - k * .11)); let x = c.x + dir.x * d, y = c.y + dir.y * d, z = c.z + dir.z * d; y = clamp(y, T.groundY(x, z) + 2.5, T.waterY - 1.5); if (T.inside(x, y, z, 3)) return out.set(x, y, z); }
  const q = { x: c.x + dir.x * (minD || 4), y: c.y + dir.y * (minD || 4), z: c.z + dir.z * (minD || 4) }; T.clampPoint(q, 3, 2); return out.set(q.x, q.y, q.z);
};

/* ------------------------------------------------------------------ 4. watchdog: nobody circles in place or sits in one spot / one plane for long */
V8.stuckTick = function (dt) {
  const App = A.App, sim = App.sim, T = App.tank; this._sk = (this._sk || 0) - dt; if (this._sk > 0) return; this._sk = 1.2; if (sim.params && sim.params.night) return; const now = sim.time; for (const a of sim.agents) if (a.xHide && !a.dead) { a.xHide.t -= 1.2; if (a.xHide.t <= 0) a.xHide = null; }
  for (const a of sim.agents) {
    if (a.dead || a.kind !== 'swimmer' || a.xPilot || a.xGulp || a.xHunt || a.xHunted || a.xCarry) continue; let w = a.xW; if (!w) { a.xW = { x: a.x, y: a.y, z: a.z, t: now, y0: a.y, ty: now }; continue; }
    if (Math.hypot(a.x - w.x, a.y - w.y, a.z - w.z) > Math.max(a.len * 2.4, 12)) { w.x = a.x; w.y = a.y; w.z = a.z; w.t = now; }
    if (Math.abs(a.y - w.y0) > Math.max(a.len * 1.12, 6)) { w.y0 = a.y; w.ty = now; }
    const nm = a.xScr && a.xScr.name || '', calm = /sleepy|idle|surface|itchy|bottom|mating|belly|props|play|ball|school/.test(nm) || (a.xCur && a.xCur.t > 0), low = a.zone && a.zone[1] < .25;
    const noMove = !calm && now - w.t > 5, noPlane = !calm && !low && now - w.ty > 16; if (!noMove && !noPlane) continue;
    if (a.xScr) continue; a.xAim = null; w.t = w.ty = now; w.x = a.x; w.y = a.y; w.z = a.z; w.y0 = a.y;
    const f = clamp((a.y - T.groundY(a.x, a.z)) / Math.max(10, T.waterY - T.groundY(a.x, a.z)), 0, 1), lo = noPlane ? (f < .5 ? .55 : .08) : .1, hi = noPlane ? (f < .5 ? .92 : .45) : .9, g = a.goal;
    let best = null, bs = -1e9; const tmp = { x: 0, y: 0, z: 0 }; for (let i = 0; i < 14; i++) { sim.pick(tmp, a.len * .6 + 6, lo, hi, 4); const dx = tmp.x - a.x, dz = tmp.z - a.z, dd = Math.hypot(dx, dz); if (dd < Math.max(40, a.len * 6)) continue; let clr = 1e9; for (const o of sim.obstacles) clr = Math.min(clr, Math.hypot(tmp.x - o.x, tmp.z - o.z) - o.r); const sc = Math.min(clr, 40) - Math.abs(wrapA(Math.atan2(dx, dz) - a.yaw)) * 18 + Math.min(dd, 200) * .05; if (sc > bs) { bs = sc; best = { x: tmp.x, y: tmp.y, z: tmp.z }; } }
    if (!best) { sim.pick(tmp, a.len * .6 + 6, lo, hi, 4); best = { x: tmp.x, y: tmp.y, z: tmp.z }; } g.x = best.x; g.y = best.y; g.z = best.z; a.retarget = rr(9, 14); w.n = (w.n && now - w.nt < 30) ? w.n + 1 : 1; w.nt = now; if (w.n > 1) a.yaw = Math.atan2(g.x - a.x, g.z - a.z);
    const dd = Math.hypot(g.x - a.x, g.y - a.y, g.z - a.z); a.xAim = { x: g.x, y: g.y, z: g.z, sp: 1.05, age: clamp(dd / Math.max(8, a.len * .9) * .8, 3, 8), min: 0 };
  }
};

/* ------------------------------------------------------------------ 5. speed effect: curved, fading water-flow streaks + soft lens vignette + FOV swell */
const NS = 150, NP = 8; let SL = null, FXD = null; const Pt = { x: new Float32Array(NS), y: new Float32Array(NS), z: new Float32Array(NS), a1: new Float32Array(NS), a2: new Float32Array(NS), ls: new Float32Array(NS), al: new Float32Array(NS) }; let seeded = false, fxS = 0, e1 = V3(), e2 = V3(), dirV = V3();
V8.fxInit = function () {
  const g = new THREE.BufferGeometry(), nv = NS * (NP - 1) * 2; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setDrawRange(0, 0);
  SL = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); SL.frustumCulled = false; SL.renderOrder = 6; SL.visible = false; A.App.scene.fishG.add(SL);
  FXD = h('div', { id: 'sfx' }); document.body.append(FXD);
  const st = document.createElement('style'); st.textContent = '#sfx{position:fixed;inset:0;pointer-events:none;z-index:3;opacity:0;background:radial-gradient(ellipse 75% 70% at 50% 50%,rgba(0,0,0,0) 52%,rgba(120,215,255,.10) 78%,rgba(10,40,70,.32) 100%);transition:opacity .12s linear;will-change:opacity}body:not(.glass) .p{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;background:rgba(8,20,26,.9)!important}'; document.head.append(st);
};
V8.streakTick = function (dt) {
  const App = A.App, S = App.S, sim = App.sim, cam = App.scene.cam; if (!SL) return; const fol = (S.cam === 'follow' || S.cam === 'fpv') ? sim.agents.find(a => a.id === App.followId) : null;
  let s = 0; if (fol && !fol.dead && S.speedFx !== false) s = this.q19_fl || 0; fxS += (s - fxS) * Math.min(1, dt * (s > fxS ? 5 : 2.2)); const k = fxS;
  if (k < .02 || !fol) { SL.visible = false; seeded = false; return; } SL.visible = true;
  const f = fwdOf(fol); dirV.set(f.x, f.y, f.z); if (Math.abs(f.y) > .96) e1.set(1, 0, 0); else e1.set(0, 1, 0).cross(dirV).normalize(); e2.copy(dirV).cross(e1);
  const cd = cam.position.distanceTo(V3().set(fol.x, fol.y, fol.z)), Rm = clamp(cd * .85 + fol.len * 2.2, 22, 400), ahead = Math.max(70, cd * 2.2, fol.speed * .9), back = cd * 1.1 + 25, Ls = clamp(fol.speed * .075, fol.len * .8, fol.len * 3 + 10) * (.55 + .45 * k);
  const P = SL.geometry.attributes.position.array, C = SL.geometry.attributes.color.array; let o = 0;
  for (let i = 0; i < NS; i++) {
    let rx = Pt.x[i] - fol.x, ry = Pt.y[i] - fol.y, rz = Pt.z[i] - fol.z, z = rx * f.x + ry * f.y + rz * f.z, lx = rx * e1.x + ry * e1.y + rz * e1.z, ly = rx * e2.x + ry * e2.y + rz * e2.z, r = Math.hypot(lx, ly);
    if (!seeded || z < -back || z > ahead * 1.1 || r > Rm * 1.15) { z = seeded ? rr(ahead * .55, ahead) : rr(-back * .6, ahead); r = Rm * Math.sqrt(rr(.04, 1)); const ph = rr(0, TAU); lx = Math.cos(ph) * r; ly = Math.sin(ph) * r; Pt.x[i] = fol.x + f.x * z + e1.x * lx + e2.x * ly; Pt.y[i] = fol.y + f.y * z + e1.y * lx + e2.y * ly; Pt.z[i] = fol.z + f.z * z + e1.z * lx + e2.z * ly; Pt.a1[i] = rr(.04, .22); Pt.a2[i] = rr(-.35, .35); Pt.ls[i] = rr(.6, 1.35); Pt.al[i] = rr(.45, 1); }
    const rl = r || 1, rxn = (e1.x * lx + e2.x * ly) / rl, ryn = (e1.y * lx + e2.y * ly) / rl, rzn = (e1.z * lx + e2.z * ly) / rl, tx = -(e1.x * ly) + e2.x * lx, ty = -(e1.y * ly) + e2.y * lx, tz = -(e1.z * ly) + e2.z * lx, tl = Math.hypot(tx, ty, tz) || 1;
    const cdp = Math.hypot(Pt.x[i] - cam.position.x, Pt.y[i] - cam.position.y, Pt.z[i] - cam.position.z), L = Ls * Pt.ls[i] * (.45 + .55 * sstep(10, 90, cdp)), A1 = Pt.a1[i] * L, A2 = Pt.a2[i] * L, env = k * Pt.al[i] * sstep(0, .18, 1 - r / Rm) * sstep(0, 25, ahead - z + 25) * sstep(0, 12, z + back) * sstep(12, 70, cdp);
    let px = Pt.x[i], py = Pt.y[i], pz = Pt.z[i];
    for (let j = 1; j < NP; j++) { const t = j / (NP - 1), t0 = (j - 1) / (NP - 1), q = t * t, q0 = t0 * t0, a0 = Math.pow(1 - t0, 1.5) * Math.min(1, (t0 + .1) * 4) * env, a1 = Math.pow(1 - t, 1.5) * Math.min(1, (t + .1) * 4) * env;
      const nx = Pt.x[i] - f.x * L * t + (rxn * A1 + tx / tl * A2) * q, ny = Pt.y[i] - f.y * L * t + (ryn * A1 + ty / tl * A2) * q, nz = Pt.z[i] - f.z * L * t + (rzn * A1 + tz / tl * A2) * q;
      P[o] = px; P[o + 1] = py; P[o + 2] = pz; P[o + 3] = nx; P[o + 4] = ny; P[o + 5] = nz; C[o] = .36 * a0; C[o + 1] = .46 * a0; C[o + 2] = .55 * a0; C[o + 3] = .36 * a1; C[o + 4] = .46 * a1; C[o + 5] = .55 * a1; o += 6; px = nx; py = ny; pz = nz; }
  }
  seeded = true; SL.geometry.setDrawRange(0, o / 3); SL.geometry.attributes.position.needsUpdate = true; SL.geometry.attributes.color.needsUpdate = true;
};

/* ------------------------------------------------------------------ 6. drive mode (rewrite): few keys, own third-person camera, all other keys disabled */
const CAMA = [['Behind', 0, .26], ['Over the left shoulder', .6, .32], ['Over the right shoulder', -.6, .32], ['High', 0, 1.0], ['Low', 0, -.04], ['Front', Math.PI, .14]], CAMD = [['Close', 2.6], ['Medium', 4.4], ['Far', 7.5], ['Wide', 12]];
V8.pilotKey = function (e, down) {
  const P = this.pilot; if (!P) return false; const t = e.target && e.target.tagName || ''; if (/INPUT|SELECT|TEXTAREA/.test(t)) return false; if (A.Store && A.Store.el && A.Store.el.classList.contains('open')) return false; if (e.ctrlKey || e.metaKey || e.altKey) return false; if (/^F\d+$/.test(e.key)) return false;
  const k = e.key.toLowerCase(), map = { w: 'w', arrowup: 'w', s: 's', arrowdown: 's', a: 'a', arrowleft: 'a', d: 'd', arrowright: 'd', q: 'q', e: 'e', shift: 'shift' };
  if (map[k]) { P.keys[map[k]] = down; return true; } if (!down) return true; if (e.repeat) return true;
  if (k === 'u' || k === 'escape') this.pilotOff(); else if (k === ' ') P.rollT = P.roll + TAU * (Math.random() < .5 ? 1 : -1); else if (k === 'f') this.pilotBite(); else if (k === 'z') { P.ca = (P.ca + 1) % CAMA.length; A.App.toast('Camera: ' + CAMA[P.ca][0]); } else if (k === 'x') { P.cd = (P.cd + 1) % CAMD.length; A.App.toast('Camera distance: ' + CAMD[P.cd][0]); }
  return true;
};
V8.pilotOn = function (a) {
  const App = A.App, S = App.S; if (!a) a = App.selAgent && App.selAgent.kind === 'swimmer' ? App.selAgent : (App.followId && App.sim.agents.find(x => x.id === App.followId && x.kind === 'swimmer')) || App.sim.agents.filter(x => !x.dead && x.kind === 'swimmer').sort((x, y) => y.len - x.len)[0];
  if (!a) { App.toast('Add a fish first'); return; } if (this.pilot) this.pilotOff(true); this.clr(a); a.xHunt = null; a.xAim = null; a.xPilot = true; a.xSafe = true; this.cine = null; this.decorFollow = null;
  this.pilot = { a, keys: {}, roll: 0, rollT: null, yv: 0, ca: 0, cd: 1, cyaw: a.yaw, sv: { cam: S.cam, mode: S.rig.mode, auto: S.rig.auto, dist: S.rig.dist }, pos: V3().copy(App.scene.cam.position), look: V3().set(a.x, a.y, a.z) };
  S.rig.auto = false; App.followId = a.id; App.selAgent = a; if (S.cam !== 'follow') App.setCam('follow'); App.followId = a.id; window.AQK.fn = (e, d) => this.pilotKey(e, d);
  App.toast('🎮 Driving — W/S swim · A/D turn · Q/E up/down · Shift boost · Space roll · F bite · Z/X camera · U exit'); document.body.classList.add('pilot'); const hb = $('#bdrive'); if (hb) hb.classList.add('on');
};
V8.pilotOff = function (quiet) { const P = this.pilot; if (!P) return; const App = A.App, S = App.S, a = P.a; a.xPilot = false; a.xSafe = null; a.xRollOn = false; a.roll = 0; S.rig.mode = P.sv.mode; S.rig.auto = P.sv.auto; this.pilot = null; window.AQK.fn = null; App.rigFresh = true; document.body.classList.remove('pilot'); const hb = $('#bdrive'); if (hb) hb.classList.remove('on'); if (!quiet) App.toast('Drive mode off'); };
V8.pilotStep = function (dt) {
  const P = this.pilot, App = A.App, sc = App.scene, T = App.tank, a = P.a, K = P.keys; if (a.dead || !App.sim.agents.includes(a)) { this.pilotOff(true); return; } const h = this._h;
  const turn = (K.a ? 1 : 0) - (K.d ? 1 : 0) + (K.ax || 0), upk = (K.q ? 1 : 0) - (K.e ? 1 : 0), fw = (K.w ? 1 : 0) - (K.s ? .4 : 0) + (K.ay || 0), boost = !!K.shift && fw > 0, cr = a.len * 2.4 + 6, top = clamp(a.len * 9.5, 55, Math.max(80, Math.min(T.A, T.B) * .45));
  const tgt = fw > 0 ? (boost ? top : cr) * fw : fw * cr * .6; a.speed += (tgt - a.speed) * Math.min(1, dt * (Math.abs(tgt) > Math.abs(a.speed) ? 2.2 : 3.2));
  const w = Math.min(1.7, Math.abs(a.speed) / (a.len * 1.0 + 1) + .35) * (boost ? .75 : 1); P.yv += (turn * w - P.yv) * Math.min(1, dt * 5); a.yaw = wrapA(a.yaw + P.yv * dt); a.pitch += (upk * .6 - a.pitch) * Math.min(1, dt * 3.4);
  const cp = Math.cos(a.pitch), q = { x: a.x + Math.sin(a.yaw) * cp * a.speed * dt, z: a.z + Math.cos(a.yaw) * cp * a.speed * dt, y: a.y + Math.sin(a.pitch) * a.speed * dt + upk * a.len * .9 * dt }; h.CP(T, q, a.len * .3 + 1.5, 0);
  const lo = T.groundY(q.x, q.z) + a.len * .4 + 1, hi = T.waterY - a.len * .5 - 1; q.y = clamp(q.y, lo, hi); if (Math.hypot(q.x - a.x, q.z - a.z) < Math.abs(a.speed) * dt * .3 && Math.abs(a.speed) > 4) a.speed *= .92; a.x = q.x; a.y = q.y; a.z = q.z;
  if (P.rollT !== null) { const d = P.rollT - P.roll; P.roll += clamp(d, -9 * dt, 9 * dt); if (Math.abs(P.rollT - P.roll) < .02) { P.roll = P.rollT; P.rollT = null; } } else P.roll += (Math.round(P.roll / TAU) * TAU - P.roll) * Math.min(1, dt * 3);
  a.xRollOn = true; a.xRollAng = P.roll; a.goal = { x: a.x, y: a.y, z: a.z };
  if (boost) for (const g of App.schools.groups) { const c = g.cen || this.schoolCen(g); if (c && d3(a, c) < a.len * 10 + g.len * 8 && !(g.xB && g.xB.mode === 'panic')) this.panic(g, a, 1800, g.xB && g.xB.mode === 'ball' ? 'ball' : 'regroup'); }
};
V8.pilotCam = function (dt) {
  const App = A.App, sc = App.scene, cam = sc.cam, ctl = sc.ctl, P = this.pilot, a = P.a; ctl.enabled = false; ctl.autoRotate = false; App.followId = a.id;
  P.cyaw += wrapA(a.yaw - P.cyaw) * Math.min(1, dt * (K_(P) ? 2.2 : 3.2)); P.cp = (P.cp || 0) + (a.pitch - (P.cp || 0)) * Math.min(1, dt * 4); const F = this.fc || (this.fc = this.mkFc()); if (!F.drag) { F.idle += dt; if (F.idle > 3.5) { const q = Math.exp(-dt * .8); F.uy *= q; F.up *= q; } } const [, az, el] = CAMA[P.ca], D = Math.max(CAMD[P.cd][1] * a.len * F.zoom, 16), ang = P.cyaw + Math.PI + az + F.uy, ee = clamp(el - P.cp * .8 + F.up, -1.25, 1.35), ce = Math.cos(ee);
  const dir = this.q18_pd || (this.q18_pd = V3()).set(0, 0, 0); dir.set(Math.sin(ang) * ce, Math.sin(ee), Math.cos(ang) * ce); const des = this.q18_pp || (this.q18_pp = V3()); this.fitCam({ x: a.x, y: a.y, z: a.z }, dir, D, des, a.len * 1.3);
  const k = P.fresh ? 1 : 1 - Math.exp(-dt * 10); P.fresh = false; P.pos.lerp(des, k); const f = fwdOf(a); const tl = this.q18_pl || (this.q18_pl = V3()); { const cp = Math.cos(P.cp), la = a.len * 1.8; tl.set(a.x + Math.sin(P.cyaw) * cp * la, a.y + Math.sin(P.cp) * la, a.z + Math.cos(P.cyaw) * cp * la); } P.look.lerp(tl, 1 - Math.exp(-dt * 16));
  cam.position.copy(P.pos); cam.lookAt(P.look); ctl.target.copy(P.look); App.rigLook && App.rigLook.copy(P.look); if (App.S.rig.see) this.seeThrough(dt, a);
};
const K_ = P => !!P.keys.shift;
{ /* new touch pad */
  V8.padRebuild = function () {
    const self = V8, old = $('#ppad'); if (old) old.remove();
    const mk = (txt, key, pos, cls) => { const b = h('button', { class: 'pb ' + (cls || ''), style: pos }, txt); const on = v => e => { e.preventDefault(); const P = self.pilot; if (!P) return; if (key === 'roll') { if (v) P.rollT = P.roll + TAU; } else if (key === 'bite') { if (v) self.pilotBite(); } else if (key === 'cama') { if (v) { P.ca = (P.ca + 1) % CAMA.length; A.App.toast('Camera: ' + CAMA[P.ca][0]); } } else if (key === 'camd') { if (v) { P.cd = (P.cd + 1) % CAMD.length; A.App.toast('Camera distance: ' + CAMD[P.cd][0]); } } else P.keys[key] = v; }; b.addEventListener('touchstart', on(true), { passive: false }); b.addEventListener('touchend', on(false), { passive: false }); b.addEventListener('touchcancel', on(false)); b.addEventListener('mousedown', on(true)); b.addEventListener('mouseup', on(false)); b.addEventListener('mouseleave', on(false)); return b; };
    document.body.append(h('div', { id: 'ppad' }, mk('▲', 'w', 'left:62px;bottom:128px'), mk('▼', 's', 'left:62px;bottom:20px'), mk('◀', 'a', 'left:8px;bottom:74px'), mk('▶', 'd', 'left:116px;bottom:74px'), mk('⤒', 'q', 'right:70px;bottom:128px'), mk('⤓', 'e', 'right:70px;bottom:20px'), mk('⚡', 'shift', 'right:8px;bottom:74px', 'big'), mk('↻', 'roll', 'right:124px;bottom:74px'), mk('🦷', 'bite', 'right:124px;bottom:170px'), mk('📷', 'cama', 'right:8px;bottom:170px'), mk('🔍', 'camd', 'right:66px;bottom:224px'), h('button', { class: 'pb x', style: 'right:8px;top:70px', onclick: () => self.pilotOff() }, '✕')));
  };
}

/* ------------------------------------------------------------------ 7. director camera: frames the followed fish together with whoever it is hunting / fleeing / racing / courting */
V8.partners = function (a) {
  const App = A.App, ag = App.sim.agents, out = []; const add = o => { if (o && !o.dead && Math.hypot(o.x - a.x, o.y - a.y, o.z - a.z) < 500) out.push(o); };
  if (a.xHunt && a.xHunt.tgt) { const t = a.xHunt.tgt; if (t.ag) add(t.ag); else if (t.g && t.i !== undefined && !(t.g.dead[t.i] > 0)) add({ x: t.g.pos[t.i * 3], y: t.g.pos[t.i * 3 + 1], z: t.g.pos[t.i * 3 + 2], len: t.g.len }); }
  if (a.xHunted) add(a.xHunted); for (const o of ag) if (o !== a && !o.dead && o.xHunt && o.xHunt.tgt && o.xHunt.tgt.ag === a) add(o);
  const nm = a.xScr && a.xScr.name; if (nm === 'race' || nm === 'mating') { for (const o of ag) if (o !== a && o.xScr && o.xScr.name === nm) add(o); } else if (nm === 'trail' || nm === 'belly' || nm === 'loop-fish') { let b = null, bd = 1e9; for (const o of ag) { if (o === a || o.dead || o.kind !== 'swimmer') continue; const d = Math.hypot(o.x - a.x, o.y - a.y, o.z - a.z); if (d < bd) { bd = d; b = o; } } add(b); }
  return out;
};
V8.dirCam = function (dt) {
  const App = A.App, S = App.S, sc = App.scene, cam = sc.cam, ctl = sc.ctl, D = this.dc || (this.dc = { w: 0, pos: V3(), look: V3(), on: false });
  let hero = null, pts = null; if (S.cinema !== false && S.cam === 'follow' && !this.pilot && !this.cine && !this.decorFollow) { hero = App.sim.agents.find(x => x.id === App.followId); if (hero && !hero.dead) { pts = this.partners(hero); if (!pts.length) pts = null; } }
  const want = !!pts; D.w += ((want ? 1 : 0) - D.w) * Math.min(1, dt * (want ? 1.5 : 1.1)); if (!want && D.w < .02) { D.w = 0; D.on = false; return; } if (!want && !D.last) return; if (want) D.last = { hero, pts };
  const hh = D.last.hero, pp = want ? pts : D.last.pts; if (!hh || hh.dead) { D.w = 0; D.on = false; return; }
  let mnx = hh.x, mxx = hh.x, mny = hh.y, mxy = hh.y, mnz = hh.z, mxz = hh.z, rad = hh.len; for (const o of pp) { mnx = Math.min(mnx, o.x); mxx = Math.max(mxx, o.x); mny = Math.min(mny, o.y); mxy = Math.max(mxy, o.y); mnz = Math.min(mnz, o.z); mxz = Math.max(mxz, o.z); rad = Math.max(rad, o.len || 0); }
  const C = this.q18_dc || (this.q18_dc = V3()); C.set((mnx + mxx) / 2 * .6 + hh.x * .4, (mny + mxy) / 2 * .6 + hh.y * .4, (mnz + mxz) / 2 * .6 + hh.z * .4);
  let R = rad; for (const o of [hh].concat(pp)) R = Math.max(R, Math.hypot(o.x - C.x, o.y - C.y, o.z - C.z) + (o.len || hh.len) * .7);
  const vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect), Dm = R / Math.tan(Math.min(vf, hf) / 2) * 1.25, Dist = clamp(Math.max(Dm, (S.rig.dist || 3.5) * hh.len, pp.some(o => o.kind) ? rad * 2.6 : 0), 12, Math.max(60, Math.min(App.tank.A, App.tank.B) * 1.4));
  const f = fwdOf(hh); let sx = pp[0].x - hh.x, sz = pp[0].z - hh.z; const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl; const nm = hh.xScr && hh.xScr.name; let n1x = -sz, n1z = sx; if (n1x * -f.x + n1z * -f.z < 0) { n1x = -n1x; n1z = -n1z; }
  const wp = (nm === 'mating' || nm === 'loop-fish') ? .95 : clamp(sl / (hh.len * 3.5), .25, .8), bx = -f.x, bz = -f.z; let dx = n1x * wp + bx * (1 - wp * .5), dz = n1z * wp + bz * (1 - wp * .5); const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl; const el = .3 + clamp(sl / 200, 0, .25), ce = Math.cos(el);
  const dir = this.q18_dd || (this.q18_dd = V3()); dir.set(dx * ce, Math.sin(el), dz * ce); const des = this.q18_dp || (this.q18_dp = V3()); this.fitCam(C, dir, Dist, des, hh.len * 2);
  if (!D.on) { D.on = true; D.pos.copy(cam.position); D.look.copy(ctl.target); }
  D.pos.lerp(des, 1 - Math.exp(-dt * 3)); D.look.lerp(C, 1 - Math.exp(-dt * 4.5)); const e = D.w * D.w * (3 - 2 * D.w);
  cam.position.lerp(D.pos, e); const lk = this.q18_dl || (this.q18_dl = V3()); lk.copy(ctl.target).lerp(D.look, e); ctl.enabled = false; ctl.autoRotate = false; cam.lookAt(lk); ctl.target.copy(lk);
};

/* ------------------------------------------------------------------ wiring */
const bi = V8.init.bind(V8); V8.init = function () { bi(); try { this.v18(); } catch (e) { A.fail(e); } };
V8.v18 = function () {
  const App = A.App, S = App.S, self = this, sim = App.sim; if (S.cinema === undefined) S.cinema = true; this.fxInit(); this.padRebuild();
  document.body.classList.toggle('glass', !!S.uiBlur); let hz = ''; new MutationObserver(() => { const k = document.body.classList.contains('hide-ui') + '' + document.body.classList.contains('zen'); if (k !== hz) { hz = k; try { A.UI.layout(); } catch (e) { } } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const orig = App.rigStep.bind(App); App.rigStep = function (dt) { if (self.pilot) { try { self.pilotCam(dt); } catch (e) { A.fail(e); } return; } try { self.camMain(dt, orig); } catch (e) { A.fail(e); orig(dt); } };
  const dt0 = this.dirTick.bind(this); this.dirTick = function (dt) { if (self.pilot) return; return dt0(dt); };
  const rp = App.rigPick.bind(App); App.rigPick = function (a) { if (self.pilot) return; return rp(a); };
  const rn = App.rigNext && App.rigNext.bind(App); if (rn) App.rigNext = function (d) { if (self.pilot) return; return rn(d); };
  const of = App.frame.bind(App); App.frame = function (dt) { of(dt); try { self.stuckTick(dt); } catch (e) { A.fail(e); } };
  const ft = this.fishTab.bind(this); this.fishTab = function (P) { ft(P); const chk = (k, t, on) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S[k] !== false && (k !== 'uiBlur' || S[k]), onchange: e => { S[k] = e.target.checked; if (on) on(); App.dirty(); } }), ' ' + t);
    P.append(h('h3', {}, 'Camera & speed'), chk('cinema', 'Cinematic camera: zoom out to show both fish in hunts, races, courting and tailing', null), chk('uiBlur', 'Frosted-glass blur on panels (looks nicer, costs FPS)', () => document.body.classList.toggle('glass', !!S.uiBlur)),
      h('div', { class: 'note' }, 'Drive mode (U): W/S swim · A/D turn · Q/E nose up / down · Shift boost · Space barrel roll · F bite · Z camera angle · X camera distance. Every other key is disabled while driving.')); };
};
})();
