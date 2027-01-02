/* v20: one steady camera director, calm natural swimming, clean slow-motion eating shot, barrel roll on R,
   schools that visibly feed, fin motion lines. Loads after v19 and replaces the older camera / effect code. */
(function () {
const A = window.AQ, V8 = A.V8, TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rr = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];
const wrap = a => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, k_ = (dt, rate) => 1 - Math.exp(-dt * rate);
const V3 = () => new THREE.Vector3(), nowS = () => performance.now() / 1000;
A.DEFAULTS.moodSpeed = false; A.DEFAULTS.blood = false;

const FOLLOW = ['chase', 'tail', 'second', 'front', 'side', 'above', 'orbit'];
/* [back, side, up, look-ahead] in body lengths */
const VIEWS = { chase: D => [D, 0, .3 * D, .5], tail: () => [1.1, 0, .25, 3], second: D => [-D, 0, .3, 0], front: () => [-2, 0, .1, 0], side: D => [0, D, .12, 0], above: D => [.2, 0, D * 1.1, 0] };

const C = V8.cam20 = { id: 0, mode: '', yaw: 0, pitch: 0, dir: V3(), len: 0, lk: V3(), from: V3(), fromL: V3(), g: 1, fresh: true, t: 0, shot: null, slowW: 0, slowUntil: 0 };
const tmp = { p: V3(), o: V3(), l: V3(), d: V3(), pos: V3(), look: V3() };

/* interpolated (render) pose of a fish, so the camera never steps at the simulation rate */
function pose(a, out) {
  const App = A.App, p = a._prevPose || a, al = clamp(App._alpha === undefined ? 1 : App._alpha, 0, 1), jump = Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) > a.len;
  const q = jump ? a : p; out.x = q.x + (a.x - q.x) * al; out.y = q.y + (a.y - q.y) * al; out.z = q.z + (a.z - q.z) * al; return out;
}
const fwd = (a, out) => { const cp = Math.cos(a.pitch); return out.set(Math.sin(a.yaw) * cp, Math.sin(a.pitch), Math.cos(a.yaw) * cp); };

/* keep the camera in front of the back glass and above the sand WITHOUT changing its distance: it swings round instead */
function fitKeep(c, off, L) {
  const T = A.App.tank; if (!off.lengthSq()) return off;
  if (T.bank) { const q = { x: c.x + off.x, y: c.y + off.y, z: c.z + off.z }; T.clampPoint(q, 4, 2); q.y = clamp(q.y, T.groundY(q.x, q.z) + 3, T.waterY - 2); return off.set(q.x - c.x, q.y - c.y, q.z - c.z); }
  const zmin = -T.B + 2 - c.z;
  if (off.z < zmin) {   /* would end up behind the back glass: swing to one side at the same height and distance */
    const h = Math.hypot(off.x, off.z); if (Math.abs(off.x) > h * .45 || !C.side) C.side = Math.abs(off.x) > h * .15 ? Math.sign(off.x) : (c.x > 0 ? -1 : 1);
    off.z = Math.min(zmin, h); off.x = C.side * Math.sqrt(Math.max(0, h * h - off.z * off.z));
  }
  const x = c.x + off.x, z = c.z + off.z, lo = T.groundY(clamp(x, -T.A, T.A), clamp(z, -T.B, T.B)) + 3, hi = T.waterY + T.h * .35;
  off.y = clamp(c.y + off.y, lo, hi) - c.y;
  return off;
}

/* ------------------------------------------------------------------ the camera */
function followCam(dt, a) {
  const App = A.App, S = App.S, R = S.rig, sc = App.scene, cam = sc.cam, ctl = sc.ctl;
  const mode = S.cam === 'fpv' ? 'fpv' : (FOLLOW.includes(R.mode) ? R.mode : 'chase');
  const P = pose(a, tmp.p), L = a.len, al = App._alpha === undefined ? 1 : App._alpha, pv = a._prevPose || a;
  const yaw = pv.yaw + wrap(a.yaw - pv.yaw) * al;
  const F = V8.fc || (V8.fc = V8.mkFc());
  const switched = C.id !== a.id || C.mode !== mode;
  if (switched) {
    if (!C.fresh) { C.from.copy(cam.position); C.fromL.copy(ctl.target); C.g = 0; } else C.g = 1;
    C.id = a.id; C.mode = mode; C.yaw = yaw; C.pitch = a.pitch; C.len = 0;
  }
  /* heading eases in slowly and never faster than about 60 degrees a second */
  C.yaw = wrap(C.yaw + clamp(wrap(yaw - C.yaw) * k_(dt, 1.4), -1.05 * dt, 1.05 * dt));
  C.pitch += (a.pitch - C.pitch) * k_(dt, 1);
  if (mode === 'orbit') {
    ctl.enabled = C.g >= 1; ctl.autoRotate = R.spin > 0; ctl.autoRotateSpeed = R.spin;
    if (switched) { tmp.pos.set(P.x + Math.sin(yaw + 2.4) * L * R.dist, P.y + L * .6, P.z + Math.cos(yaw + 2.4) * L * R.dist); cam.position.copy(tmp.pos); ctl.target.copy(P); }
    else { const d = tmp.d.copy(P).sub(ctl.target).multiplyScalar(k_(dt, 6)); ctl.target.add(d); cam.position.add(d); }
    tmp.look.copy(ctl.target); tmp.pos.copy(cam.position);
  } else {
    ctl.enabled = false; ctl.autoRotate = false;
    const hx = Math.sin(C.yaw), hz = Math.cos(C.yaw), cp = Math.cos(C.pitch * .5), vy = Math.sin(C.pitch * .5);
    if (mode === 'fpv') {
      const f = fwd(a, tmp.d); tmp.pos.copy(P).addScaledVector(f, L * .45); tmp.pos.y += L * .08; tmp.look.copy(tmp.pos).addScaledVector(f, 50);
    } else {
      let D = R.dist; if (R.frame && R.frame !== 'custom') { const hf = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect); D = 1 / (+R.frame * 2 * Math.tan(hf / 2)); }
      D = clamp(D, 2, 12) * (cam.aspect < .8 ? 1.2 : 1);
      const [b, s, u, la] = VIEWS[mode](D), off = tmp.o.set((-hx * b + Math.cos(C.yaw) * s) * L, u * L - vy * b * L * .5, (-hz * b - Math.sin(C.yaw) * s) * L);
      if (F.uy) off.applyAxisAngle(THREE.Object3D.DEFAULT_UP, F.uy);
      let len = Math.max(off.length(), 16); if (F.up) { off.y += len * Math.sin(F.up); } off.setLength(len * F.zoom);
      fitKeep(P, off, L);
      const want = off.length(); off.normalize();
      if (!C.len) { C.dir.copy(off); C.len = want; }
      else { const ang = C.dir.angleTo(off); if (ang > 1e-4) C.dir.lerp(off, F.drag ? k_(dt, 12) : Math.min(ang * k_(dt, 2.5), 1 * dt) / ang).normalize(); C.len += (want - C.len) * k_(dt, F.drag ? 10 : 2.5); }
      tmp.pos.copy(P).addScaledVector(C.dir, C.len);
      const lk = tmp.l.set(hx * L * la * cp, Math.sin(C.pitch * .5) * L * la, hz * L * la * cp);
      if (switched) C.lk.copy(lk); else C.lk.lerp(lk, k_(dt, 3));
      tmp.look.copy(P).add(C.lk);
    }
  }
  C.fresh = false; App.rigFresh = false;
  if (C.g < 1) { C.g = Math.min(1, C.g + dt / 1.2); const e = ease(C.g); tmp.pos.lerpVectors(C.from, tmp.d.copy(tmp.pos), e); tmp.look.lerpVectors(C.fromL, tmp.l.copy(tmp.look), e); }
  if (R.see && V8.seeThrough) V8.seeThrough(dt, a); else if (V8.restoreAll) V8.restoreAll(dt);
}

/* ------------------------------------------------------------------ eating shot and bait-ball shot: one smooth blend, then back */
function involved(p, t, fid) { return !!fid && (p.id === fid || !!(t.ag && t.ag.id === fid)); }
const heroId = () => V8.pilot ? V8.pilot.a.id : (A.App.S.cam === 'follow' || A.App.S.cam === 'fpv') ? A.App.followId : 0;
function preyPos(t) { if (t.ag) return t.ag; const g = t.g, i = t.i; return { x: g.pos[i * 3], y: g.pos[i * 3 + 1], z: g.pos[i * 3 + 2], len: g.len }; }

function watch(dt) {
  const App = A.App, S = App.S, sim = App.sim, fid = heroId();
  let near = false;
  for (const p of sim.agents) {
    const H = p.xHunt; if (!H || p.dead || !involved(p, H.tgt, fid)) continue;
    const t = preyPos(H.tgt), m = sim.mouth(p, {}), d = Math.hypot(t.x - m.x, t.y - m.y, t.z - m.z);
    if (H.phase === 'gulp' || (!H.esc && d < p.len * .9 + 4)) {
      near = true;
      if (!C.shot && !V8.pilot && S.cam === 'follow' && S.cinema !== false && !(S.evOff && S.evOff.shot)) C.shot = { kind: 'bite', p, t: 0, hold: 1, w: 0, side: 0, yaw: p.yaw, m: V3().set(m.x, m.y, m.z) };
    }
    break;
  }
  if (near) C.slowUntil = nowS() + .55;
  /* bait ball: a steady wide view of predator and school */
  if (!C.shot && !V8.pilot && S.cam === 'follow' && S.cinema !== false) {
    const p = sim.agents.find(a => a.id === App.followId && a.xScr && a.xScr.name === 'baitball');
    if (p) { const g = App.schools.groups.find(g => g.xB && g.cen); if (g) C.shot = { kind: 'ball', p, g, t: 0, hold: 1, w: 0, yaw: null, m: V3().copy(g.cen) }; }
  }
}
function shotCam(dt) {
  const s = C.shot; if (!s) return;
  const App = A.App, sim = App.sim, sc = App.scene, cam = sc.cam, ctl = sc.ctl, T = App.tank, p = s.p, L = p.len;
  s.t += dt;
  let live = !p.dead && sim.agents.includes(p) && App.S.cam === 'follow' && !V8.pilot;
  let aim, dist, up;
  if (s.kind === 'bite') {
    const m = sim.mouth(p, tmp.p); if (live && (p.xHunt || p.xChew > .35)) s.hold = .5; else s.hold -= dt;
    s.m.lerp(m, k_(dt, 8)); aim = s.m; dist = Math.max(L * 2.3, 18); up = .14;
    if (s.t > 6) s.hold = 0;
  } else {
    const g = s.g, on = live && p.xScr && p.xScr.name === 'baitball' && g.cen; if (on) s.hold = .8; else s.hold -= dt;
    if (on) { const pp = pose(p, tmp.p); tmp.d.set(g.cen.x * .65 + pp.x * .35, g.cen.y * .65 + pp.y * .35, g.cen.z * .65 + pp.z * .35); s.m.lerp(tmp.d, k_(dt, 1.6)); }
    aim = s.m; const R = (g.xB && g.xB.R0) || 30; dist = Math.max(30, R * 2.7 + L * 2); up = .16;
  }
  if (cam.aspect < .8) dist *= 1.25;
  if (s.yaw === null || (s.kind === 'bite' && !s.side)) {
    const base = s.kind === 'bite' ? s.yaw + Math.PI / 2 : Math.atan2(cam.position.x - aim.x, cam.position.z - aim.z);
    if (s.kind === 'bite') { const pref = a => -Math.hypot(aim.x + Math.sin(a) * dist - cam.position.x, aim.z + Math.cos(a) * dist - cam.position.z) - Math.max(0, -T.B + 6 - (aim.z + Math.cos(a) * dist)) * 8; s.side = 1; s.yaw = pref(base) >= pref(base + Math.PI) ? base : base + Math.PI; }
    else s.yaw = clamp(wrap(base), -.4, .4);
  }
  const off = tmp.o.set(Math.sin(s.yaw) * dist, dist * up, Math.cos(s.yaw) * dist); fitKeep(aim, off, L);
  s.w = clamp(s.w + (s.hold > 0 ? dt / .9 : -dt / 1.1), 0, 1);
  if (s.w <= 0 && s.hold <= 0) { C.shot = null; return; }
  const e = ease(s.w); tmp.pos.lerp(tmp.d.copy(aim).add(off), e); tmp.look.lerp(aim, e);
}

V8.rig20 = function () {
  const App = A.App, S = App.S, sc = App.scene, cam = sc.cam, ctl = sc.ctl, t = nowS(), dt = clamp(t - (C.t || t), 0, .1); C.t = t;
  V8.decorFollow = null;
  let a = App.sim.agents.find(x => x.id === App.followId);
  if (a && a.xGulp && !a.dead) { a = a.xGulp; App.followId = a.id; App.selAgent = a; }   /* the fish we watched was swallowed: glide to the hunter */
  if (!a || a.dead) { App.rigPick(); a = App.sim.agents.find(x => x.id === App.followId); if (!a) { App.setCam('free'); return; } }
  App.rigT += dt; autoSwitch(a);
  followCam(dt, a); shotCam(dt);
  if (S.cam === 'follow' && S.rig.mode === 'orbit' && !C.shot && C.g >= 1) return;
  cam.position.copy(tmp.pos); cam.lookAt(tmp.look); ctl.target.copy(tmp.look); App.rigLook && App.rigLook.copy(tmp.look);
  clearView(dt, a, tmp.pos);
};
/* auto switch: every fish gets at least one whole event, then the timer decides; a running event is never cut off */
const W = V8.q20_watch = { id: 0, ran: false, next: 0, tries: 0 };
function autoSwitch(a) {
  const App = A.App, S = App.S; if (!S.rig.auto) { W.id = 0; return; }
  if (W.id !== a.id) { W.id = a.id; W.ran = false; W.next = 2.5; W.tries = 0; }
  if (a.xScr || a.xHunt || a.xCarry || a.xGulp || a.xRollOn) { W.ran = true; return; }
  if (C.shot || V8._evBusy) return;
  if (!W.ran) { if (App.rigT > W.next) { W.next = App.rigT + 4; if (++W.tries > 3) W.ran = true; else V8.event(true); } return; }
  if (App.rigT > Math.max(10, S.rig.every || 30)) App.rigPick();
}
/* fish shy away from the lens: whoever swims between the camera and the followed fish drifts aside */
function clearView(dt, a, C0) {
  if (C.shot || !dt) return;
  const dx = a.x - C0.x, dy = a.y - C0.y, dz = a.z - C0.z, L2 = dx * dx + dy * dy + dz * dz; if (L2 < 1) return;
  for (const b of A.App.sim.agents) {
    if (b === a || b.dead || b.kind !== 'swimmer' || b.xScr || b.xHunt || b.xGulp) continue;
    const k = ((b.x - C0.x) * dx + (b.y - C0.y) * dy + (b.z - C0.z) * dz) / L2; if (k < -.15 || k > .82) continue;
    let px = b.x - (C0.x + dx * k), py = b.y - (C0.y + dy * k), pz = b.z - (C0.z + dz * k), d = Math.hypot(px, py, pz), room = b.len * .75 + a.len * .25;
    if (d >= room) continue;
    if (d < .5) { px = -dz; py = 0; pz = dx; d = Math.hypot(px, pz) || 1; }
    const push = Math.min(room - d, b.len * .9 * dt * (.35 + (room - d) / room));
    b.x += px / d * push; b.y += py / d * push * .6; b.z += pz / d * push; A.App.tank.clampPoint(b, b.len * .3, b.len * .25);
  }
}

/* ------------------------------------------------------------------ barrel roll on command */
V8.doRoll = function (a, turns) {
  const App = A.App; if (!a) { const id = heroId(); a = App.sim.agents.find(x => x.id === id && !x.dead) || (App.selAgent && !App.selAgent.dead ? App.selAgent : null); }
  if (!a || a.kind !== 'swimmer' || a.xGulp) { App.toast('Follow or tap a fish first'); return false; }
  if (V8.pilot && V8.pilot.a === a) { if (V8.pilot.rollT === null) V8.pilot.rollT = V8.pilot.roll + TAU; return true; }
  if (a.xRoll) return true; a.xRoll = { t: 0, turns: turns || 1, dur: 1.25 * (turns || 1) * clamp(Math.sqrt(a.len / 15), .85, 1.5), dir: Math.random() < .5 ? 1 : -1 }; return true;
};
function rollTick(dt) { for (const a of A.App.sim.agents) { const R = a.xRoll; if (!R) continue; R.t += dt; const k = clamp(R.t / R.dur, 0, 1); a.xSpin = R.dir * TAU * R.turns * ease(k); if (k >= 1) { a.xRoll = null; a.xSpin = 0; } } }

/* ------------------------------------------------------------------ fin motion lines: thin ribbons shed from the fin tips that drift back and curl */
const NE = 7, NH = 26, NF = 3, LIFE = .9;
let RB = null; const trails = new Map();
/* the viewer's own look for the lines (menu: Tank > Effects) */
const FINS = [['tailTop', 'Tail, upper tip'], ['tailBot', 'Tail, lower tip'], ['left', 'Left side fin'], ['right', 'Right side fin'], ['top', 'Top (dorsal) fin'], ['anal', 'Bottom (anal) fin'], ['belly', 'Belly fins']];
const FIN_DEF = { op: .2, w: 1, len: .75, swirl: .4, col: 'ice', fast: true, off: { tailTop: true, tailBot: true } };
const FIN_COL = { ice: ['Ice blue', .7, .9, 1], white: ['White', .92, .94, .95], gold: ['Warm gold', 1, .8, .46], aqua: ['Aqua', .42, 1, .86], rose: ['Rose', 1, .62, .78] };
A.finLines = { FINS, DEF: FIN_DEF, COL: FIN_COL, get: () => { const F = Object.assign({}, FIN_DEF, A.App.S.fin); F.off = Object.assign({}, F.off); return F; }, set(patch) { A.App.S.fin = Object.assign(this.get(), patch); A.App.dirty(); } };
function tips(v) {
  const A_ = v.actor; if (A_.isCritter) return null; if (A_._tips) return A_._tips;
  const body = A_.body || A_.mesh.root; A_.object.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), M = new THREE.Matrix4(), p = V3(), pts = [];
  body.traverse(m => { if (!m.isMesh || m.userData.aqPart || !m.geometry || !m.geometry.attributes.position) return; const pa = m.geometry.attributes.position, fn = m.geometry.attributes._fin, st = Math.max(1, Math.floor(pa.count / 2500)); M.multiplyMatrices(inv, m.matrixWorld); for (let i = 0; i < pa.count; i += st) { p.fromBufferAttribute(pa, i); if (A_.aqShape) A_.aqShape(p.x, p.y, p.z, fn ? Math.round(fn.getX(i)) : 0, p); p.applyMatrix4(M); pts.push([p.x, p.y, p.z]); } });
  if (pts.length < 30) return null;
  const box = [0, 1, 2].map(i => [Math.min(...pts.map(q => q[i])), Math.max(...pts.map(q => q[i]))]), [bx, by, bz] = box, cx = (bx[0] + bx[1]) / 2, cy = (by[0] + by[1]) / 2, zr = bz[1] - bz[0] || 1;
  const out = [], best = (fin, f0, f1, score) => { let b = null, s = -1e18; for (const q of pts) { const f = (q[2] - bz[0]) / zr; if (f < f0 || f > f1) continue; const v_ = score(q[0] - cx, q[1] - cy); if (v_ > s) { s = v_; b = q; } } if (b) out.push({ fin, p: b, tail: clamp(1 - (b[2] - bz[0]) / zr / .35, 0, 1) }); };
  best('tailTop', 0, .14, (x, y) => y); best('tailBot', 0, .14, (x, y) => -y);
  best('left', .35, .85, x => x); best('right', .35, .85, x => -x);        /* pectorals (the head is +z) */
  best('top', .2, .8, (x, y) => y); best('anal', .16, .46, (x, y) => -y); best('belly', .55, .82, (x, y) => -y + Math.abs(x) * .5);   /* rear and front underside */
  return A_._tips = { list: out.slice(0, NE), len: zr };
}
function ribInit() {
  const n = NF * NE * NH * 3, g = new THREE.BufferGeometry(), idx = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  for (let r = 0; r < NF * NE; r++) for (let i = 0; i < NH - 1; i++) { const a = (r * NH + i) * 3; for (const s of [0, 1]) idx.push(a + s, a + s + 1, a + s + 3, a + s + 1, a + s + 4, a + s + 3); }
  g.setIndex(idx);
  RB = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  RB.frustumCulled = false; RB.renderOrder = 6; A.App.scene.fishG.add(RB);
}
const e1 = V3(), e2 = V3(), e3 = V3(), pts_ = Array.from({ length: NH }, () => V3());
function trailTick(dt) {
  if (!RB) return; const App = A.App, S = App.S, sim = App.sim, cam = App.scene.cam;
  const want = [];
  if (S.speedFx !== false && S.cam !== 'fpv') {
    const add = a => { if (a && !a.dead && !want.includes(a) && want.length < NF && App.views.get(a.id) && App.views.get(a.id).fishKit) want.push(a); };
    add(sim.agents.find(a => a.id === heroId())); add(App.selAgent);
    for (const a of sim.agents) if (a.xHunt || a.xRoll || (a.xScr && a.xScr.name === 'race')) add(a);
  }
  for (const id of [...trails.keys()]) if (!want.some(a => a.id === id)) trails.delete(id);
  const P = RB.geometry.attributes.position.array, Cl = RB.geometry.attributes.color.array; let o = 0;
  const F = A.finLines.get(), C_ = FIN_COL[F.col] || FIN_COL.ice;
  for (const a of want) {
    const v = App.views.get(a.id), T_ = tips(v); if (!T_) continue;
    let tr = trails.get(a.id); if (!tr) trails.set(a.id, tr = { e: T_.list.map(() => []), acc: 0, spd: 0, t: 0, last: V3().set(a.x, a.y, a.z) });
    if (tr.last.distanceTo(pose(a, e1)) > a.len * 2) for (const q of tr.e) q.length = 0; tr.last.copy(e1);
    tr.spd += (clamp((a.speed / Math.max(1, a.len) - .25) / 1.6 + (a.xRoll ? .7 : 0), 0, 1) - tr.spd) * k_(dt, 2);
    const act = v.actor, body = act.body || act.mesh.root, L = a.len; act.object.updateWorldMatrix(false, true);
    const f = fwd(a, e3), flow = L * .35 + a.speed * .25; tr.acc += dt; tr.t += dt;
    /* a line never grows much past two body lengths, however fast the fish is */
    const life = clamp(L * 2.4 / (a.speed * 1.25 + L * .35 + .01), .2, LIFE) * F.len, emit = tr.acc >= life / (NH - 2); if (emit) tr.acc %= life / (NH - 2);
    const shown = [];
    T_.list.forEach((tip, ei) => {
      const q = tr.e[ei];
      /* switched off, or sitting on top of a fin that is already drawing a line */
      if (F.off[tip.fin] || shown.some(p => Math.hypot(p[0] - tip.p[0], p[1] - tip.p[1], p[2] - tip.p[2]) < T_.len * .09)) { q.length = 0; return; }
      shown.push(tip.p); for (const d of q) { d.age += dt; d.x -= f.x * flow * dt; d.y -= f.y * flow * dt; d.z -= f.z * flow * dt; }
      while (q.length && q[q.length - 1].age > life) q.pop();
      e1.set(tip.p[0], tip.p[1], tip.p[2]); e1.x += Math.sin((act.phase || 0) - 1.4) * .07 * T_.len * tip.tail; body.localToWorld(e1);
      const head = { x: e1.x, y: e1.y, z: e1.z, age: 0, ph: tr.t * 3.4 + ei * 1.7 };
      if (emit || !q.length) q.unshift(head);
      /* points along the line, curling more the older they are */
      const n = Math.min(NH, q.length + 1);
      for (let i = 0; i < NH; i++) {
        const d = i === 0 || n < 2 ? head : q[Math.min(i, n - 1) - 1], u = d.age / life, amp = (L * .09 * u * u + L * .025 * u) * F.swirl * 1.4;
        const sw = Math.sin(d.ph + d.age * 2.6) * amp, sv = Math.cos(d.ph * .8 + d.age * 3.2) * amp * .8;
        pts_[i].set(d.x + f.z * sw, d.y + sv, d.z - f.x * sw);
      }
      /* each line is a soft ribbon: bright in the middle, fading to nothing at both edges */
      const W = L * .0078 * F.w, str = (F.fast ? .44 * clamp((tr.spd - .3) / .4, 0, 1) : .1 + .34 * tr.spd) * (ei < 4 ? 1 : .65) * F.op * 1.8;
      for (let i = 0; i < NH; i++) {
        const c = pts_[i]; e1.copy(pts_[Math.max(0, i - 1)]).sub(pts_[Math.min(NH - 1, i + 1)]); e2.copy(cam.position).sub(c); const cd = e2.length(); e1.cross(e2).normalize();
        const u = i / (NH - 1), live = i < n ? 1 : 0, w = W * (1 - u * .7) * Math.min(1, .35 + i * .3), al = str * Math.pow(1 - u, 1.6) * Math.min(1, i / 2) * live * ease((cd - 6) / 24);
        P[o] = c.x + e1.x * w; P[o + 1] = c.y + e1.y * w; P[o + 2] = c.z + e1.z * w; P[o + 3] = c.x; P[o + 4] = c.y; P[o + 5] = c.z; P[o + 6] = c.x - e1.x * w; P[o + 7] = c.y - e1.y * w; P[o + 8] = c.z - e1.z * w;
        Cl[o] = Cl[o + 1] = Cl[o + 2] = Cl[o + 6] = Cl[o + 7] = Cl[o + 8] = 0; Cl[o + 3] = C_[1] * al; Cl[o + 4] = C_[2] * al; Cl[o + 5] = C_[3] * al; o += 9;
      }
    });
  }
  RB.geometry.setDrawRange(0, o / 9 / NH * (NH - 1) * 12);
  RB.geometry.attributes.position.needsUpdate = true; RB.geometry.attributes.color.needsUpdate = true;
}

/* ------------------------------------------------------------------ a neat bite: a puff of bubbles and a few silver scales */
const flecks = [];
V8.biteFx = function (m, p, preyLen, cols) {
  const App = A.App, sc = App.scene, L = Math.max(2, preyLen || p.len * .2), f = fwd(p, V3());
  const n = 14, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) { pos.set([m.x + rr(-.2, .2) * L, m.y + rr(-.2, .2) * L, m.z + rr(-.2, .2) * L], i * 3); const d = V3().set(rr(-1, 1), rr(-.7, .7), rr(-1, 1)).normalize().multiplyScalar(rr(.3, 1.3) * L).addScaledVector(f, -rr(0, .7) * L); vel.push(d); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const col = cols && cols.length ? new THREE.Color(cols[0]).lerp(new THREE.Color(0xffffff), .65) : new THREE.Color(0xdfeaf0);
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: col, size: clamp(L * .09, .35, 1.6), map: sc.snowTex || null, transparent: true, depthWrite: false })); pts.frustumCulled = false; sc.fishG.add(pts); flecks.push({ pts, vel, t: 0 });
  sc.burst(m.x, m.y, m.z, L * .6);
};
function fleckTick(dt) {
  const sc = A.App.scene;
  for (let i = flecks.length - 1; i >= 0; i--) { const d = flecks[i]; d.t += dt; const P = d.pts.geometry.attributes.position, dr = Math.exp(-dt * 2); d.vel.forEach((v, k) => { v.multiplyScalar(dr); v.y -= dt * 1.2; P.array[k * 3] += v.x * dt; P.array[k * 3 + 1] += v.y * dt; P.array[k * 3 + 2] += v.z * dt; }); P.needsUpdate = true; d.pts.material.opacity = Math.max(0, 1 - Math.pow(d.t / 1.8, 2)); if (d.t >= 1.8) { sc.fishG.remove(d.pts); d.pts.geometry.dispose(); d.pts.material.dispose(); flecks.splice(i, 1); } }
}

/* ------------------------------------------------------------------ wiring */
const bi = V8.init.bind(V8); V8.init = function () { bi(); try { this.v20(); } catch (e) { A.fail(e); } };
V8.v20 = function () {
  const App = A.App, S = App.S, sc = App.scene, sim = App.sim, self = this;
  const calm = () => { if (S.v20) return; S.v20 = 1; S.moodSpeed = false; S.blood = false; if (S.rig) { S.rig.auto = false; S.rig.decor = false; } App.dirty(); };
  calm(); App.on('settings', calm);
  /* features whose settings are gone: the moss cones on rocks, shells stuck to fish, old backdrop variants, auto day cycle */
  const tidy = () => { if (S.v21) return; S.v21 = 1; S.moss = false; S.hitch = false; S.hdBackdrop = 'scene'; S.todAuto = false; App.dirty(); };
  tidy(); App.on('settings', tidy);

  /* one camera: nothing else moves it while following */
  App.rigStep = function () { if (self.pilot) { try { self.pilotCam(clamp(nowS() - C.t, 0, .1)); C.t = nowS(); C.fresh = true; C.id = 0; } catch (e) { A.fail(e); } return; } try { self.rig20(); } catch (e) { A.fail(e); } };
  this.cineTick = () => { }; this.dirCam = () => { }; this.streakTick = () => { };
  this.timeScale = () => 1;
  this.slowmo = function (p, H) { if (S.slowmo === false || (H && H.tgt && H.tgt.ag === null && p.id !== heroId())) return; const id = heroId(); if (id && (p.id === id || (H && H.tgt && H.tgt.ag && H.tgt.ag.id === id))) C.slowUntil = nowS() + 1; };

  /* events never steal the camera or open the menu */
  this.focus = function (a, msg, force) {
    if (self.q19_note) self.q19_note(a, msg);
    if (!a) return; this.decorFollow = null;
    if (force) {
      const cur = sim.agents.find(x => x.id === App.followId && !x.dead);
      const linked = cur && (cur === a || (a.xHunt && a.xHunt.tgt.ag === cur) || cur.xScr || cur.xHunt || cur.xHunted);
      if (S.cam === 'free') { App.selAgent = a; App.setCam('follow'); } else if (!linked) { App.followId = a.id; App.selAgent = a; }
    }
    if (msg && (force || S.cam !== 'free')) App.toast('🎬 ' + msg);
  };
  const selOpen = () => !!document.querySelector('#L.open[data-mode=sel]');
  const watchFish = ag => { App.followId = ag.id; App.selAgent = ag; App.rigT = 0; App.sel = { type: 'fish', agent: ag, entry: ag.entry }; if (selOpen()) App.emit('selection', App.sel); };
  App.rigPick = function () { if (self.pilot) return; const live = sim.agents.filter(x => !x.dead && !x.xGulp && x.id !== this.followId), sw = live.filter(x => x.kind === 'swimmer'); if (live.length) watchFish(pick(sw.length ? sw : live)); };
  const hist = [];
  App.rigNext = function (dir = 1) {
    if (self.pilot) return; const live = sim.agents.filter(x => !x.dead && !x.xGulp); if (!live.length) return; const cur = live.find(x => x.id === this.followId) || this.selAgent; let ag = null;
    if (dir < 0) while (hist.length && !ag) { const id = hist.pop(); ag = live.find(x => x.id === id && x !== cur); }
    if (!ag) { if (cur) hist.push(cur.id); let pool = live.filter(x => x !== cur && cur && x.key !== cur.key); if (!pool.length) pool = live.filter(x => x !== cur); if (!pool.length) return; ag = pick(pool); }
    self.decorFollow = null; if (this.S.cam === 'free') { this.selAgent = ag; this.setCam('follow'); }
    watchFish(ag); this.toast(A.pretty ? A.pretty(ag.key) : ag.key);
  };
  /* leaving follow mode glides back to the full tank instead of cutting */
  let glide = null;
  App.stopFollow = function () {
    if (this.S.cam === 'free') return; const from = sc.cam.position.clone(), fromL = sc.ctl.target.clone(); this.setCam('free'); sc.fit(); sc.ctl.update();
    glide = { from, fromL, to: sc.cam.position.clone(), toL: sc.ctl.target.clone(), t: 0 }; sc.cam.position.copy(from); sc.ctl.target.copy(fromL);
  };
  this.glideTick = dt => { if (!glide) return; if (S.cam !== 'free') { glide = null; return; } glide.t += dt / 1.3; const e = ease(glide.t); sc.cam.position.lerpVectors(glide.from, glide.to, e); sc.ctl.target.lerpVectors(glide.fromL, glide.toL, e); sc.cam.lookAt(sc.ctl.target); if (glide.t >= 1) glide = null; };
  App.cv.addEventListener('pointerdown', () => { glide = null; }, true); App.cv.addEventListener('wheel', () => { glide = null; }, true);
  const sc0 = App.setCam.bind(App); App.setCam = function (mode) { glide = null; if (mode !== 'free' && this.S.cam === 'free') { C.fresh = false; C.id = 0; C.g = 1; } if (mode === 'free') C.shot = null; return sc0(mode); };
  const lab = App.label.bind(App); App.label = function () { if (this.S.cam !== 'free') { if (this._lab) this._lab.style.display = 'none'; return; } lab(); };

  /* calm events */
  this.fetch = () => false; this.fetchPrey = () => false; this.moveSchool = () => { };
  this.evInterval = fol => { const e = S.evEvery; return e && e[0] > 0 ? rr(e[0] * 60, Math.max(e[0], e[1] || e[0]) * 60) : fol ? rr(28, 50) : rr(45, 90); };
  const E = this.EVENTS;
  if (E.barrel) E.barrel.run = a => self.doRoll(a, 1) ? a : null;
  if (E.hungry) E.hungry.run = a => { const pr = self.nearestPrey(a, .8) || self.anyPrey(a, .8); if (!pr) return null; self.clr(a); if (pr.ag) self.clr(pr.ag); return self.startHunt(a, pr, true, { escP: self._man ? 0 : .4 }) ? a : null; };
  if (E.prey) E.prey.run = (a, c) => { const big = c.fish.filter(f => f !== a && f.len >= a.len * 1.3 && !f.xHunt && !f.xGulp).sort((x, y) => Math.hypot(x.x - a.x, x.y - a.y, x.z - a.z) - Math.hypot(y.x - a.x, y.y - a.y, y.z - a.z))[0]; if (!big) return null; self.clr(big); self.clr(a); return self.startHunt(big, { ag: a }, true, { escP: .45 }) ? a : null; };
  /* a menu event that lacks a partner brings one in instead of failing */
  const ev0 = this.event.bind(this); this.event = async function (manual, name) {
    if (manual && name && !self.pilot) { try { await provide(name); } catch (e) { A.fail(e); } }
    self._man = !!manual; return ev0(manual, name);
  };
  const pause = ms => new Promise(r => setTimeout(r, ms));
  async function addBig(minLen) {
    const list = App.lib.items.filter(i => i.cat === 'fish').map(i => ({ i, len: A.capLen(i.prof.len * S.fishScale, App.tank) })).filter(o => o.len >= minLen * 1.12).sort((x, y) => x.len - y.len);
    if (!list.length) return null;
    const before = new Set(sim.agents); App.addStock(list[0].i.id, 1); App.toast('Added a bigger fish: ' + list[0].i.label);
    for (let k = 0; k < 50; k++) { await pause(200); const f = sim.agents.find(x => !before.has(x) && App.views.has(x.id)); if (f) return f; }
    return sim.agents.find(x => !before.has(x)) || null;
  }
  async function provide(name) {
    const a = self.subject(false); if (!a) return;
    if (name === 'baitball') {
      /* a predator only has to dwarf the school, so a normal tank can stage this too */
      let P = sim.agents.filter(f => !f.dead && f.kind === 'swimmer').sort((x, y) => y.len - x.len)[0];
      if (!P || P.len < 6) { P = await addBig(6); if (!P) { App.toast('A bait ball needs a bigger fish than this tank can hold'); return; } }
      if (!App.schools.groups.some(g => g.len <= Math.min(20, P.len * .4) && g.n - g.dead.filter(v => v > 0).length >= 12)) { await App.schools.add('lf:sardine', 70, { len: clamp(P.len * .22, 1.2, 8) }); App.toast('Added a sardine school for the bait ball'); await pause(400); }
      return;
    }
    const others = sim.agents.filter(f => f !== a && !f.dead && f.kind === 'swimmer');
    const similar = others.some(f => f.len > a.len * .5 && f.len < a.len * 2);
    if ((name === 'race' && !similar) || (name === 'mating' && !others.some(f => f.key === a.key))) { App.addStock(a.key, 1); App.toast('Added a partner for your fish'); await pause(900); }
    else if (name === 'hungry' && !(self.nearestPrey(a, .8) || self.anyPrey(a, .8))) {
      if (a.len < 7) {
        const big = sim.agents.filter(f => !f.dead && f.kind === 'swimmer' && f.len >= 7).sort((x, y) => y.len - x.len)[0];
        if (!big) { App.toast('No fish here is big enough to hunt'); return; }
        watchFish(big); App.toast('This one is too small to hunt, so switching to a bigger fish'); await pause(1200); await provide(name); return; }
      await App.schools.add('lf:sardine', 24, { len: clamp(a.len * .28, 1.6, 10) }); App.toast('Added some small fish to hunt'); }
    else if (name === 'prey' || name === 'belly') {
      const hasBig = f => sim.agents.some(o => o !== f && !o.dead && o.kind === 'swimmer' && o.len >= f.len * 1.3);
      if (!hasBig(a) && !(await addBig(a.len * 1.4))) {
        const s = sim.agents.filter(f => !f.dead && f.kind === 'swimmer' && hasBig(f)).sort((x, y) => x.len - y.len)[0];
        if (s) { watchFish(s); App.toast('This one is the biggest here, so switching to a smaller fish'); await pause(1200); } else App.toast('This one needs a second, bigger fish');
      }
    } else if (name === 'ballplay' && !App.scene.decor.some(d => self.isBall(d))) {
      const q = { x: a.x + rr(-12, 12), z: a.z + rr(-6, 6) }; App.tank.clampPoint && App.tank.clampPoint(Object.assign(q, { y: a.y }), 8, 0);
      await App.addDecor({ key: 'p:playball', x: q.x, z: q.z, s: clamp(App.tank.h / 60, .6, 1.4) }, true); App.afterDecor(); App.toast('Added a play ball'); await pause(400);
    }
  }

  /* feeding: schools swim to the flakes and eat them */
  const sch = App.schools, st0 = sch.steer;
  sch.steer = function (g, i, dt, time) {
    st0.call(this, g, i, dt, time);
    const F = sim.food; if (!F.length || (g.xB && g.xB.mode !== 'regroup')) return;
    const eat = g.xEat || (g.xEat = new Float32Array(g.pos.length / 3 + 64));
    if (eat[i] > 0) { eat[i] -= dt; return; }
    const P = g.pos, V = g.vel, px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], R = Math.max(110, g.len * 25); let best = null, bd = R * R;
    for (const f of F) { if (!f.alive) continue; const dx = f.x - px, dy = f.y - py, dz = f.z - pz, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; best = f; } }
    if (!best) return; const d = Math.sqrt(bd) || 1;
    if (d < g.len * 1.1 + 2) { best.alive = false; eat[i] = rr(1.5, 4); return; }
    const sp = g.cruise * g.len * g.spd[i] * 1.6, k = Math.min(1, dt * 2.5);
    V[i * 3] += ((best.x - px) / d * sp - V[i * 3]) * k; V[i * 3 + 1] += ((best.y - py) / d * sp - V[i * 3 + 1]) * k; V[i * 3 + 2] += ((best.z - pz) / d * sp - V[i * 3 + 2]) * k;
  };
  const feed = App.feed; App.feed = function (x, z) {
    if (x === undefined) { x = rr(-.3, .3) * this.tank.A; z = rr(-.2, .4) * this.tank.B; }
    feed.call(this, x, z); const extra = Math.min(60, Math.round(sch.count() / 6)); if (extra) sim.drop(x, z, extra);
  };
  if (sc.pel) { sc.pel.material.size = 2.2; sc.pel.material.blending = THREE.NormalBlending; sc.pel.material.color.set(0xe8a640); sc.pel.material.needsUpdate = true; }

  /* per-frame extras */
  ribInit();
  const of = App.frame.bind(App); let last = nowS();
  App.frame = function (dt) {
    const t = nowS(), real = clamp(t - last, 0, .1); last = t;
    const want = S.slowmo !== false && t < C.slowUntil ? 1 : 0;
    C.slowW = clamp(C.slowW + (want ? real / .35 : -real / .7), 0, 1); this.slow = 1 - .6 * ease(C.slowW);
    of(dt);
    try { const s = dt * this.slow; rollTick(s); trailTick(s); fleckTick(s); watch(real); self.glideTick(real); } catch (e) { A.fail(e); }
  };

  /* R = barrel roll */
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName || '') || self.pilot || self.mv) return;
    if (e.key.toLowerCase() !== 'r' || e.repeat || (App.sel && App.sel.type === 'decor')) return;
    if (heroId() || App.selAgent) { self.doRoll(); e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  if (this.HK) this.HK.push(['R', 'Barrel roll (followed or selected fish)']);
  const vg = document.getElementById('sfx'); if (vg) vg.style.opacity = '0';
};
})();
