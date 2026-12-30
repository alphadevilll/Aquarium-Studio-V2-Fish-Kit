/* Fish brain. Pure maths (no three.js) so it can be tested headlessly.
   Every agent has a heading (yaw, pitch), a speed and a *capped turn rate*, and "up" is locked to the world,
   so a fish can never flip over or spin on the spot. Kinds: swimmer, jelly, crawler, surface, sessile. */
(function () {
const A = window.AQ = window.AQ || {}, clamp = A.clamp, TAU = Math.PI * 2;
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const rr = (a, b) => a + (b - a) * Math.random();

class Sim {
  constructor(tank) {
    this.tank = tank; this.agents = []; this.obstacles = []; this.food = []; this.groups = new Map(); this.time = 0;
    this.params = { speed: 1, school: 1, activity: 1, night: false, predation: true, respawn: 14 }; this.events = [];
    this._v = { x: 0, y: 0, z: 0 }; this._w = { d: 0, nx: 0, nz: 1 }; this.uid = 1; this._obsCell = 120; this._obsGrid = new Map(); this._maxObstacleRadius = 0; this._ray = null; this._rayOrigin = null; this._rayDir = null; this._rayHits = [];
  }
  setTank(t) { this.tank = t; for (const a of this.agents) this.fit(a); }
  setObstacles(list) {
    this.obstacles = list || []; this._obsGrid.clear(); this._maxObstacleRadius = 0; this._vox = null; this._voxDirty = true;
    const c = this._obsCell;
    for (const o of this.obstacles) {
      this._maxObstacleRadius = Math.max(this._maxObstacleRadius, o.r || 0);
      const key = Math.floor(o.x / c) + ',' + Math.floor(o.z / c);
      let bucket = this._obsGrid.get(key); if (!bucket) this._obsGrid.set(key, bucket = []); bucket.push(o);
    }
  }
  nearbyObstacles(x, y, z, radius) {
    // Keep direct obstacle-array users (headless tests and extensions) compatible.
    if (!this._obsGrid.size && this.obstacles.length) return this.obstacles;
    const c = this._obsCell, out = [];
    const nx = Math.ceil(radius / c), cx = Math.floor(x / c), cz = Math.floor(z / c);
    // Each obstacle is stored in exactly one X/Z cell, so a Set is unnecessary.
    for (let ix = -nx; ix <= nx; ix++) for (let iz = -nx; iz <= nx; iz++) {
      const bucket = this._obsGrid.get((cx + ix) + ',' + (cz + iz));
      if (bucket) for (const o of bucket) out.push(o);
    }
    return out;
  }
  /** spec: {key, prof, len, x,y,z, group, social, zone} - position optional (random if omitted) */
  add(spec) {
    const T = this.tank, pf = spec.prof, L = spec.len;
    const a = { id: this.uid++, key: spec.key, prof: pf, len: L, kind: pf.kind, x: 0, y: 0, z: 0, yaw: Math.random() * TAU - Math.PI, pitch: 0, roll: 0, speed: 0, speedVar: rr(.8, 1.2),
      group: spec.group || null, social: spec.social || (pf.school[1] > 1 ? 'school' : 'solo'), zone: spec.zone || pf.zone, off: { x: rr(-1, 1), y: rr(-.5, .5), z: rr(-1, 1) },
      state: 'swim', t: 0, retarget: 0, depthTarget: rr(pf.zone[0], pf.zone[1]), depthTimer: rr(8, 14), goal: { x: 0, y: 0, z: 0 }, hunger: rr(.3, 1), turnDir: 1, cool: rr(3, 10), ph: Math.random() * TAU, mode: 'walk', mt: rr(1, 6), lift: 0, ratio: 0, pulse: 0, fedT: 0, preyId: 0, dead: false, respawn: 0, spawnT: 1, hh: .1, anim: 'auto' };
    const k = Math.max(L * 2.6, 6); a.off.x *= k; a.off.y *= k * .6; a.off.z *= k;
    if (spec.x !== undefined) { a.x = spec.x; a.y = spec.y; a.z = spec.z; } else {
      const p = this.pick(this._v, L * .6 + 2, ...(this.kindZone(a)), L + 4); a.x = p.x; a.y = p.y; a.z = p.z;
    }
    if (spec.yaw !== undefined) a.yaw = spec.yaw;
    this.fit(a); a.goal.x = a.x; a.goal.y = a.y; a.goal.z = a.z; this.agents.push(a); return a;
  }
  remove(a) { const i = this.agents.indexOf(a); if (i >= 0) this.agents.splice(i, 1); }
  kindZone(a) { if (a.kind === 'amph') return a.zone; if (a.kind === 'crawler' || a.kind === 'sessile') return [0, .02]; if (a.kind === 'surface') return [.98, 1]; return a.zone; }
  fit(a) {
    const T = this.tank, L = a.len;
    if (a.kind === 'crawler' || a.kind === 'sessile') { T.clampPoint(a, L * .5 + 2, 0); a.y = T.groundY(a.x, a.z) + (a.kind === 'crawler' ? (a.hh || .1) * L : 0); }
    else if (a.kind === 'amph') T.clampPoint(a, L * .47 + 2, L * .2 + 1.2);
    else if (a.kind === 'surface') { T.clampPoint(a, L * .5 + 2, 0); a.y = T.waterY; }
    else T.clampPoint(a, L * .47 + 2, L * .2 + 1.2);
  }
  groupGoal(a) {
    const key = a.group; if (!key) return null; let g = this.groups.get(key);
    if (!g) { g = { goal: { x: a.x, y: a.y, z: a.z }, t: 0, zone: a.zone, len: a.len }; this.groups.set(key, g); }
    return g;
  }
  drop(x, z, n = 8) {
    const T = this.tank;
    for (let i = 0; i < n; i++) {
      const p = { x: x + rr(-8, 8), y: T.waterY - .5, z: z + rr(-8, 8) }; T.clampPoint(p, 3, 0); p.y = T.waterY - .5;
      this.food.push({ x: p.x, y: p.y, z: p.z, alive: true, age: 0, sink: rr(2.5, 5) });
    }
  }
  /** clearance a fish of length L keeps from the glass at height y */
  margin(L, y) { const T = this.tank, nar = Math.min(T.A, T.B) * Math.max(.4, T.s(y)); return Math.min(L * 1.0 + 7, Math.max(L * .62 + 3.5, nar * .4)); }
  /** random open-water point that is not inside decor */
  pick(out, pad, lo, hi, clear) {
    const T = this.tank;
    for (let i = 0; i < 14; i++) {
      T.randomPoint(pad, lo, hi, out); let ok = true;
      for (const o of this.nearbyObstacles(out.x, out.y, out.z, clear + 45)) if (Math.hypot(out.x - o.x, out.y - o.y, out.z - o.z) < o.r + clear) { ok = false; break; }
      if (ok) return out;
    }
    return out;
  }
  nearestFood(a, range, floorOnly) {
    let best = null, bd = range * range;
    for (const f of this.food) {
      if (!f.alive) continue;
      if (floorOnly && f.y > this.tank.groundY(f.x, f.z) + 2) continue;
      const dx = f.x - a.x, dy = f.y - a.y, dz = f.z - a.z, d = dx * dx + dy * dy + dz * dz;
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  step(dt) {
    dt = Math.min(dt, .05); if (!(dt > 0)) return;
    this.time += dt; const T = this.tank;
    for (const f of this.food) { f.age += dt; const g = T.groundY(f.x, f.z) + .5; if (f.y > g) f.y = Math.max(g, f.y - f.sink * dt); if (f.age > 80) f.alive = false; }
    if (this.food.length && this.food.some(f => !f.alive)) this.food = this.food.filter(f => f.alive);
    for (const g of this.groups.values()) {
      g.t -= dt; if (g.t <= 0) { this.pick(g.goal, Math.max(g.len * .8 + 3, this.margin(g.len, T.h * .5) + 3), ...(this.params.night ? [g.zone[0] * .4, Math.min(.45, g.zone[1])] : g.zone), g.len * 3 + 8); g.t = rr(6, 14); }
    }
    this._preds = this.agents.filter(a => a.prof.predator && a.state === 'hunt');
    for (const a of this.agents) {
      if (a.dead) { a.respawn -= dt; if (a.respawn <= 0 && this.params.respawn > 0) { const p = this.pick(this._v, a.len * .6 + 2, ...(this.kindZone(a)), a.len + 4); a.x = p.x; a.y = p.y; a.z = p.z; this.fit(a); a.dead = false; a.spawnT = 0; a.goal.x = a.x; a.goal.y = a.y; a.goal.z = a.z; } continue; }
      if (a.spawnT < 1) a.spawnT += dt / .7;
      a.t += dt; a.hunger = Math.min(1.5, a.hunger + dt / 90); if (a.fedT > 0) a.fedT -= dt;
      const act = this.params.activity * (this.params.night && a.kind !== 'jelly' ? .22 : 1);
      if (a.kind === 'swimmer') this.swim(a, dt, act); else if (a.kind === 'jelly') this.jelly(a, dt, act);
      else if (a.kind === 'crawler') this.crawl(a, dt, act); else if (a.kind === 'amph') this.amph(a, dt, act); else if (a.kind === 'surface') this.surface(a, dt, act);
      else { a.y = T.groundY(a.x, a.z); a.speed = 0; }
      if (!(a.x === a.x && a.y === a.y && a.z === a.z)) this.fit(Object.assign(a, { x: 0, y: T.h * .5, z: 0 })); // NaN guard
      a.ratio = a.speed / Math.max(.01, a.prof.cruise * a.len * this.params.speed);
      if (a.kind === 'swimmer' || a.kind === 'jelly' || (a.kind === 'amph' && a.phase === 'swim')) this.solid(a);
    }
    if (this.params.predation) this.predate(dt);
  }
  /** hard collision with decor: fish are pushed out of rocks instead of slipping through them */
  solid(a) {
    const L = a.len * .32;
    // Query only nearby X/Z cells. The previous full obstacle scan ran once per fish
    // per fixed simulation step, even when most decorations were across the tank.
    const radius = L + this._maxObstacleRadius;
    const candidates = this.nearbyObstacles(a.x, a.y, a.z, radius);
    for (const o of candidates) {
      if (o.soft) continue;
      const dx = a.x - o.x, dy = a.y - o.y, dz = a.z - o.z;
      const R = o.r + L, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < R * R) {
        const d = Math.sqrt(d2) || 1e-3, k = (R - d) / d * (d < R * .6 ? 1 : .3);
        a.x += dx * k; a.y += dy * k; a.z += dz * k;
      }
    }
  }
  /** predators swallow small fish that swim into their mouth: the victim vanishes in a bubble burst and respawns later */
  predate(dt) {
    for (const p of this.agents) {
      if (p.dead || !p.prof.predator || (p.kind !== 'swimmer' && !(p.kind === 'amph' && p.phase === 'swim'))) continue; p.eatCool = (p.eatCool || 0) - dt; if (p.eatCool > 0) continue;
      const L = p.len, cp = Math.cos(p.pitch), mx = p.x + Math.sin(p.yaw) * cp * L * .45, my = p.y + Math.sin(p.pitch) * L * .45, mz = p.z + Math.cos(p.yaw) * cp * L * .45;
      for (const o of this.agents) {
        if (o === p || o.dead || o.kind !== 'swimmer' || o.prof.predator || o.len > L * .4) continue; const r = L * .2 + o.len * .45, dx = o.x - mx, dy = o.y - my, dz = o.z - mz;
        if (dx * dx + dy * dy + dz * dz < r * r) { o.dead = true; o.respawn = this.params.respawn || 14; p.eatCool = 1.3; p.state = 'swim'; p.cool = rr(4, 9); this.events.push({ type: 'eat', x: o.x, y: o.y, z: o.z, s: o.len, id: o.id }); break; }
      }
    }
  }
  /** mouth position of a predator (used by instanced schools) */
  mouth(p, out) { const cp = Math.cos(p.pitch), L = p.len; out.x = p.x + Math.sin(p.yaw) * cp * L * .45; out.y = p.y + Math.sin(p.pitch) * L * .45; out.z = p.z + Math.cos(p.yaw) * cp * L * .45; return out; }
  amph(a, dt, act) {
    const T = this.tank, L = a.len; a.pt = (a.pt === undefined ? rr(6, 16) : a.pt) - dt;
    if (!a.phase) a.phase = 'floor';
    if (a.phase === 'floor') {
      this.crawl(a, dt, act); if (a.pt <= 0) { a.phase = 'swim'; a.pt = rr(12, 28); a.zone = [.3, .8]; a.retarget = 0; a.landing = false; }
    } else {
      if (a.pt <= 0 && !a.landing) { a.landing = true; a.zone = [.0, .06]; a.retarget = 0; a.pt = 30; }
      this.swim(a, dt, act); const g = T.groundY(a.x, a.z), hh = (a.hh || .12) * L;
      if (a.landing && a.y - g < hh + L * .45 + 4) { a.phase = 'floor'; a.pt = rr(8, 20); a.landing = false; a.zone = a.prof.zone; a.mode = 'walk'; a.mt = rr(3, 7); a.pitch = 0; }
    }
  }
  /** steer a heading towards (Dx,Dy,Dz) with a capped turn rate; returns the turn actually applied (rad) */
  turn(a, Dx, Dy, Dz, dt, rate, maxP, rmin) {
    if (rmin) rate = Math.min(rate, a.speed / rmin + .25);
    rate = Math.min(rate, 2.8);
    const dl = Math.hypot(Dx, Dy, Dz); let dyaw;
    if (dl < 1e-6) dyaw = 0; else {
      dyaw = wrap(Math.atan2(Dx, Dz) - a.yaw);
      if (Math.abs(dyaw) > 2.6) dyaw = a.turnDir * Math.abs(dyaw); else if (Math.abs(dyaw) > .05) a.turnDir = Math.sign(dyaw);
      const pt = clamp(Math.asin(clamp(Dy / dl, -1, 1)), -maxP, maxP);
      a.pitch += clamp(pt - a.pitch, -rate * dt * .7, rate * dt * .7);
    }
    a.w = (a.w || 0) + (clamp(dyaw * 1.8, -rate, rate) - (a.w || 0)) * Math.min(1, dt * 4.5); const ap = a.w * dt; a.yaw = wrap(a.yaw + ap);
    a.pendDyaw = dyaw; return ap;
  }
  /** wall / floor / ceiling / decor avoidance in `out` (roughly unit length when something is close) */
  avoid(a, hx, hy, hz, out, flat) {
    const T = this.tank, L = a.len, w = this._w, nar = Math.min(T.A, T.B) * Math.max(.4, T.s(a.y));
    const m = this.margin(L, a.y), la = Math.min(L * 2.2 + 8 + a.speed * .7, nar * .7 + L); out.x = out.y = out.z = 0;
    for (let s = 0; s < 2; s++) {
      const k = s ? la : 0, wt = s ? 1 : 2, px = a.x + hx * k, py = a.y + hy * k, pz = a.z + hz * k;
      T.wall(px, pz, flat ? a.y + 6 : py, w);
      if (w.d > -m) {
        const st = clamp((w.d + m) / m, 0, 1.6) * wt; out.x -= w.nx * st; out.z -= w.nz * st;
        let tx = -w.nz, tz = w.nx; if (hx * tx + hz * tz < 0) { tx = -tx; tz = -tz; } out.x += tx * st * .8; out.z += tz * st * .8;
      }
      if (!flat) {
        const g = T.groundY(px, pz), cl = L * (a.prof.flat ? .25 : .5) + 4;
        if (py - g < cl) out.y += clamp((cl - (py - g)) / cl, 0, 1.5) * wt;
        const top = T.waterY - cl; if (py > top) out.y -= clamp((py - top) / cl, 0, 1.5) * wt;
      }
    }
    if (this._voxDirty) this.buildVox();
    if (this._vox) this.avoidVox(a, hx, hy, hz, la, out, flat);
    const ax = a.x + hx * la * .6, ay = a.y + hy * la * .6, az = a.z + hz * la * .6;
    const candidates = this.nearbyObstacles(ax, ay, az, la + L * 3 + 65);
    for (const o of candidates) {
      if (o.soft || (this._vox && o.obj)) continue;   // real meshes are covered by the grid above
      const dx = ax - o.x, dy = flat ? 0 : ay - o.y, dz = az - o.z, R = o.r + L * .7 + 3, d = Math.hypot(dx, dy, dz);
      if (d >= R * 1.5 || d <= 1e-4) continue;
      const st = (1 - d / (R * 1.5)) * 2.2; out.x += dx / d * st; out.y += dy / d * st; out.z += dz / d * st;
    }
    return out;
  }
  /** coarse occupancy grid of the solid decor (rocks, wood, props). Built once per layout change, then each fish
      only looks up a few cells, so arches and branches still work without testing triangles every step. */
  buildVox() {
    this._voxDirty = false; this._vox = null; const T = this.tank;
    if (typeof THREE === 'undefined' || !THREE.Vector3) return;
    const objs = [...new Set(this.obstacles.filter(o => !o.soft && o.obj && o.obj.traverse).map(o => o.obj))];
    if (!objs.length) return;
    const cell = clamp(Math.max(T.w, T.d, T.h) / 36, 2.2, 40), x0 = -T.A - cell * 2, y0 = -cell * 4, z0 = -T.B - cell * 2;
    const nx = Math.ceil((T.w + cell * 4) / cell) + 1, ny = Math.ceil((T.h + cell * 8) / cell) + 1, nz = Math.ceil((T.d + cell * 4) / cell) + 1;
    const data = new Uint8Array(nx * ny * nz);
    const mark = (x, y, z) => { const i = Math.floor((x - x0) / cell), j = Math.floor((y - y0) / cell), k = Math.floor((z - z0) / cell); if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) data[i + nx * (j + ny * k)] = 1; };
    const p = new THREE.Vector3(), q = new THREE.Vector3(), r = new THREE.Vector3();
    for (const obj of objs) {
      obj.updateWorldMatrix(true, true);
      obj.traverse(m => {
        const g = m.isMesh && m.geometry, P = g && g.attributes && g.attributes.position; if (!P) return;
        const full = m.userData.lod && m.userData.lod.full, G = full || g, V = G.attributes.position, I = G.index;
        const tris = ((I ? I.count : V.count) / 3) | 0, stride = Math.max(1, Math.floor(tris / 2500));
        for (let t = 0; t < tris; t += stride) {
          const ia = I ? I.getX(t * 3) : t * 3, ib = I ? I.getX(t * 3 + 1) : t * 3 + 1, ic = I ? I.getX(t * 3 + 2) : t * 3 + 2;
          p.fromBufferAttribute(V, ia).applyMatrix4(m.matrixWorld); q.fromBufferAttribute(V, ib).applyMatrix4(m.matrixWorld); r.fromBufferAttribute(V, ic).applyMatrix4(m.matrixWorld);
          const e = Math.max(p.distanceTo(q), p.distanceTo(r), q.distanceTo(r)), n = Math.min(8, Math.ceil(e / cell));
          if (n <= 1) { mark(p.x, p.y, p.z); mark(q.x, q.y, q.z); mark(r.x, r.y, r.z); continue; }
          for (let u = 0; u <= n; u++) for (let v = 0; u + v <= n; v++) { const a = u / n, b = v / n, c = 1 - a - b; mark(p.x * c + q.x * a + r.x * b, p.y * c + q.y * a + r.y * b, p.z * c + q.z * a + r.z * b); }
        }
      });
    }
    this._vox = { data, cell, x0, y0, z0, nx, ny, nz };
  }
  avoidVox(a, hx, hy, hz, la, out, flat) {
    const V = this._vox, c = V.cell, L = a.len, rad = Math.max(L * .55, c * .9) + c * .5, span = Math.ceil(rad / c), st = Math.max(1, Math.ceil(span / 2));
    const reach = [L * .35, Math.max(L, la * .5), la], wt = [3.2, 2.2, 1.2];
    for (let s = 0; s < 3; s++) {
      const px = a.x + hx * reach[s], py = a.y + (flat ? L * .2 : hy * reach[s]), pz = a.z + hz * reach[s];
      const ci = Math.floor((px - V.x0) / c), cj = Math.floor((py - V.y0) / c), ck = Math.floor((pz - V.z0) / c);
      let sx = 0, sy = 0, sz = 0, mx = 0;
      for (let k = ck - span; k <= ck + span; k += st) { if (k < 0 || k >= V.nz) continue;
        for (let j = cj - span; j <= cj + span; j += st) { if (j < 0 || j >= V.ny) continue;
          for (let i = ci - span; i <= ci + span; i += st) { if (i < 0 || i >= V.nx || !V.data[i + V.nx * (j + V.ny * k)]) continue;
            const dx = px - (V.x0 + (i + .5) * c), dy = py - (V.y0 + (j + .5) * c), dz = pz - (V.z0 + (k + .5) * c), d = Math.hypot(dx, dy, dz);
            if (d >= rad) continue; const w = 1 - d / rad, id = 1 / Math.max(d, .2);
            sx += dx * id * w; sy += dy * id * w; sz += dz * id * w; if (w > mx) mx = w; } } }
      if (!mx) continue;
      let l = Math.hypot(sx, sy, sz); if (l < 1e-4) { sx = -hz; sy = .6; sz = hx; l = Math.hypot(sx, sy, sz) || 1; }
      sx /= l; sy /= l; sz /= l; const f = Math.min(1, mx * 1.6) * wt[s];
      let tx = -sz, tz = sx; if (hx * tx + hz * tz < 0) { tx = -tx; tz = -tz; }   // slide around rather than stop dead
      out.x += (sx + tx * .6) * f; out.z += (sz + tz * .6) * f; if (!flat) out.y += sy * f;
    }
  }
  swim(a, dt, act) {
    const T = this.tank, pf = a.prof, L = a.len, P = this.params, cp = Math.cos(a.pitch), hx = Math.sin(a.yaw) * cp, hy = Math.sin(a.pitch), hz = Math.cos(a.yaw) * cp;
    let gx, gy, gz, boost = 1, goalW = 1, pad = L * .47 + 2;
    const g = a.social === 'school' ? this.groupGoal(a) : null;
    const food = (a.hunger > .1 && this.food.length && !P.night) ? this.nearestFood(a, Math.max(14 * L + 60, Math.max(T.A, T.B) * 1.3), false) : null;
    let prey = null;
    if (pf.predator) {
      a.cool -= dt;
      if (a.state === 'hunt') {
        prey = this.agents.find(o => o.id === a.preyId); a.mt -= dt;
        if (!prey || a.mt <= 0 || Math.hypot(prey.x - a.x, prey.y - a.y, prey.z - a.z) < L * .6) { a.state = 'swim'; a.cool = rr(25, 55); prey = null; }
      } else if (a.cool <= 0 && !P.night) {
        let best = null, bd = (L * 9) ** 2;
        for (const o of this.agents) { if (o === a || o.kind !== 'swimmer' || o.prof.predator || o.len > L * .7) continue; const d = (o.x - a.x) ** 2 + (o.y - a.y) ** 2 + (o.z - a.z) ** 2; if (d < bd) { bd = d; best = o; } }
        if (best) { a.state = 'hunt'; a.preyId = best.id; a.mt = rr(2, 3.5); prey = best; } else a.cool = rr(6, 12);
      }
    }
    if (prey) { gx = prey.x + Math.sin(prey.yaw) * prey.speed * .4; gy = prey.y; gz = prey.z + Math.cos(prey.yaw) * prey.speed * .4; boost = 2.3; }
    else if (food) { gx = food.x; gy = food.y; gz = food.z; boost = 1.5; a.state = 'feeding';
      if (Math.hypot(food.x - a.x, food.y - a.y, food.z - a.z) < L * .7 + 2) { food.alive = false; a.hunger = 0; a.fedT = 2; } }
    else {
      if (a.state === 'feeding' || a.state === 'hunt') a.state = 'swim';
      if (g) { gx = g.goal.x + a.off.x; gy = g.goal.y + a.off.y; gz = g.goal.z + a.off.z; }
      else {
        a.retarget -= dt; const d0 = Math.hypot(a.goal.x - a.x, a.goal.y - a.y, a.goal.z - a.z);
        if (a.retarget <= 0 || d0 < L * 1.5 + 3) { const z = P.night ? [a.zone[0] * .4, Math.min(.45, a.zone[1])] : a.zone; this.pick(a.goal, Math.max(pad + 2, this.margin(L, T.h * .5) + 3), z[0], z[1], L + 6); for (let k = 0; k < 6 && Math.hypot(a.goal.x - a.x, a.goal.z - a.z) < Math.min(L * 4, Math.min(T.A, T.B) * .7); k++) this.pick(a.goal, Math.max(pad + 2, this.margin(L, T.h * .5) + 3), z[0], z[1], L + 6); a.retarget = rr(6, 15); }
        gx = a.goal.x; gy = a.goal.y; gz = a.goal.z;
      }
      const c = { x: gx, y: gy, z: gz }; T.clampPoint(c, Math.max(pad + 2, this.margin(L, gy) + 2), pad); gx = c.x; gy = c.y; gz = c.z;
    }
    // anti-stuck: a fish that makes little headway (and is not feeding / hunting / resting) is sent somewhere far away
    a.sT = (a.sT || 0) + dt;
    if (a.sT > 5) { const mv = a.sx0 === undefined ? 1e9 : Math.hypot(a.x - a.sx0, a.y - a.sy0, a.z - a.sz0); a.sx0 = a.x; a.sy0 = a.y; a.sz0 = a.z; a.sT = 0;
      if (mv < L * .8 && !prey && !food && !(a.fedT > 0) && !P.night && !(a.unstick > 0)) { a.unstick = 6; const far = Math.min(L * 8, Math.min(T.A, T.B) * .7); for (let k = 0; k < 12; k++) { this.pick(a.goal, Math.max(pad + 2, this.margin(L, T.h * .5) + 3), 0, 1, L + 6); if (Math.hypot(a.goal.x - a.x, a.goal.z - a.z) > far) break; } a.retarget = rr(8, 14); a.pin = 0; a.esc = 0; } }
    if (a.unstick > 0 && !prey && !food) { a.unstick -= dt; gx = a.goal.x; gy = a.goal.y; gz = a.goal.z; if (Math.hypot(gx - a.x, gz - a.z) < L * 2) a.unstick = 0; }
    let dx = gx - a.x, dy = gy - a.y, dz = gz - a.z; const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
    const arrive = L * 3 + 6; goalW = clamp(dl / arrive, .12, 1);
    let Dx = dx * goalW + hx * (1 - goalW) * .9, Dy = dy * goalW + hy * (1 - goalW) * .5, Dz = dz * goalW + hz * (1 - goalW) * .9;
    // Gentle independent depth exploration keeps free-swimming fish from remaining in one horizontal layer.
    // Scripted behaviours, feeding, hunting and predator cover retain full control of their vertical targets.
    if (!prey && !food && !a.xHide && !a.xFlee && !a.xChase && !a.xAim && !a.xScr && !P.night) {
      a.depthTimer = (a.depthTimer || 0) - dt;
      if (a.depthTimer <= 0) {
        const lo = clamp(Math.min(a.zone[0], .1), .08, .88), hi = clamp(Math.max(a.zone[1], .9), lo + .08, .94);
        let next = rr(lo, hi);
        if (Math.abs(next - (a.depthTarget || .5)) < .22) next = next < .5 ? Math.min(hi, next + .3) : Math.max(lo, next - .3);
        a.depthTarget = clamp(next, lo, hi); a.depthTimer = rr(10, 18);
      }
      const ground = T.groundY(a.x, a.z), targetY = ground + (T.waterY - ground) * (a.depthTarget || .5);
      Dy += clamp((targetY - a.y) / Math.max(L * 4, 20), -.7, .7) * .95;
    }
    const av = this.avoid(a, hx, hy, hz, this._v); Dx += av.x * 3; Dy += av.y * 3; Dz += av.z * 3;
    // neighbours: separation for everybody, cohesion + alignment inside a school
    let n = 0, cx = 0, cy = 0, cz = 0, ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0, flee = 0, fx = 0, fy = 0, fz = 0;
    const sr = L * 1.7, nr = L * 11 * P.school, schooling = g || (P.school > 1.2 && !pf.predator);
    for (const o of this.agents) {
      if (o === a) continue; const ox = a.x - o.x, oy = a.y - o.y, oz = a.z - o.z, d = Math.hypot(ox, oy, oz);
      if (d < 1e-4) continue;
      if (d < sr && o.kind === 'swimmer') { const k = (sr - d) / sr / d; sx += ox * k; sy += oy * k; sz += oz * k; }
      if (((g && o.group === a.group) || (!g && P.school > 1.2 && o.key === a.key && !pf.predator && o.kind === 'swimmer')) && d < nr * (g ? 1 : 1.4)) { n++; cx += o.x; cy += o.y; cz += o.z; const oc = Math.cos(o.pitch); ax += Math.sin(o.yaw) * oc; ay += Math.sin(o.pitch); az += Math.cos(o.yaw) * oc; }
    }
    Dx += sx * 2; Dy += sy * 2; Dz += sz * 2;
    if (n && schooling) { cx = cx / n - a.x; cy = cy / n - a.y; cz = cz / n - a.z; const cl = Math.hypot(cx, cy, cz);
      if (cl > L * 2.2) { Dx += cx / cl * .8 * P.school; Dy += cy / cl * .5 * P.school; Dz += cz / cl * .5 * P.school; }
      const al = Math.hypot(ax, ay, az) || 1; Dx += ax / al * .95 * P.school; Dy += ay / al * .4 * P.school; Dz += az / al * .95 * P.school; }
    if (!pf.predator) for (const pr of this._preds) {
      const ox = a.x - pr.x, oy = a.y - pr.y, oz = a.z - pr.z, d = Math.hypot(ox, oy, oz);
      const R = pr.len * (pr.preyId === a.id ? 4 : 1.8) + 6, wgt = pr.preyId === a.id ? 1 : .35;
      if (d < R && d > 1e-4) { const k = (1 - d / R) * wgt; fx += ox / d * k; fy += oy / d * k; fz += oz / d * k; flee = Math.max(flee, k); }
    }
    a.flee = flee > 0.05; if (flee > 0) { Dx += fx * 3; Dy += fy * 1.5; Dz += fz * 3; boost = Math.max(boost, 1 + flee * 1.8); }
    a.dbg = { g: [dx, dy, dz], av: [av.x, av.y, av.z], sep: [sx, sy, sz], n, D: [Dx, Dy, Dz], boost, flee };
    const rate = pf.turn * 1.4 * (boost > 1 ? 1.35 : 1) * Math.max(.5, act), nar = Math.min(T.A, T.B) * Math.max(.4, T.s(a.y));
    const wd = T.wall(a.x, a.z, a.y, this._w).d;
    a.pin = wd > -(pad + .6) ? (a.pin || 0) + dt : Math.max(0, (a.pin || 0) - dt * 2);
    if (a.pin > 1.5 && !(a.esc > 0) && Math.hypot(a.x, a.z) > Math.min(T.A, T.B) * .45) { a.esc = 3.5; const h = Math.atan2(-a.x, -a.z); a.turnDir = Math.sign(wrap(h - a.yaw)) || 1; }
    if (a.esc > 0) { a.esc -= dt; const l = Math.hypot(a.x, a.z) || 1; Dx = -a.x / l; Dz = -a.z / l; Dy = (T.h * .4 - a.y) * .02; if (a.esc <= 0) a.pin = 0; }
    { const l = Math.hypot(Dx, Dy, Dz) || 1, ux = Dx / l, uy = Dy / l, uz = Dz / l; if (!a.sd) a.sd = { x: ux, y: uy, z: uz }; const kk = Math.min(1, dt * (a.pin > 1 || a.esc > 0 || a.flee ? 10 : 3.4)); a.sd.x += (ux - a.sd.x) * kk; a.sd.y += (uy - a.sd.y) * kk; a.sd.z += (uz - a.sd.z) * kk; Dx = a.sd.x; Dy = a.sd.y; Dz = a.sd.z; }
    const ap = this.turn(a, Dx, Dy, Dz, dt, a.pin > 1 ? rate * 1.6 : rate, pf.maxPitch, a.pin > 1 ? 0 : L * .9);
    const slow = 1 - .4 * clamp(Math.abs(a.pendDyaw) / (Math.PI * .5), 0, 1);
    const ds = Math.max(.18, act) * pf.cruise * L * P.speed * a.speedVar * boost * (a.state === 'swim' && a.fedT > 0 ? .6 : 1);
    a.speed += (Math.min(ds, rate * nar * .5) * slow - a.speed) * Math.min(1, dt * 2.2);
    a.roll += (clamp(-ap / dt * .12, -.45, .45) * (pf.flat ? .4 : 1) - a.roll) * Math.min(1, dt * 4);
    const cp2 = Math.cos(a.pitch);
    a.x += Math.sin(a.yaw) * cp2 * a.speed * dt; a.y += Math.sin(a.pitch) * a.speed * dt; a.z += Math.cos(a.yaw) * cp2 * a.speed * dt;
    this.easeInside(a, pad, L * .2 + 1.2, dt);
  }
  easeInside(a, pad, yp, dt) {
    const T = this.tank, x = a.x, y = a.y, z = a.z, k = Math.min(1, dt * 2.5); T.clampPoint(a, pad, yp); a.x = x + (a.x - x) * k; a.y = y + (a.y - y) * k; a.z = z + (a.z - z) * k; T.clampPoint(a, Math.min(pad, a.len * .15 + .5), Math.min(yp, 1));
  }
  /** shared 2D walker for crawlers and surface floaters */
  walk(a, dt, act, onFloor, floorOnlyFood) {
    const T = this.tank, pf = a.prof, L = a.len, P = this.params, h = this.tank;
    a.mt -= dt;
    const food = (a.hunger > .4 && this.food.length && !P.night && onFloor) ? this.nearestFood(a, 10 * L + 50, true) : null;
    if (a.mt <= 0) { if (a.mode === 'walk') { a.mode = 'rest'; a.mt = rr(2, 7); } else { a.mode = 'walk'; a.mt = rr(3, 9); this.pick(a.goal, Math.max(L + 3, this.margin(L, T.h * .5) + 3), 0, 0, L + 4); } }
    let gx = a.goal.x, gz = a.goal.z, boost = 1;
    if (food) { gx = food.x; gz = food.z; boost = 1.5; a.mode = 'walk'; a.mt = Math.max(a.mt, 1);
      if (Math.hypot(food.x - a.x, food.z - a.z) < L * .8 + 2) { food.alive = false; a.hunger = 0; a.fedT = 2; } }
    if (a.mode === 'walk' && Math.hypot(gx - a.x, gz - a.z) < L + 2) { a.mode = 'rest'; a.mt = Math.max(a.mt, rr(1, 3)); }
    const hx = Math.sin(a.yaw), hz = Math.cos(a.yaw); let dx = gx - a.x, dz = gz - a.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    const av = this.avoid(a, hx, 0, hz, this._v, true); let Dx = dx + av.x * 3, Dz = dz + av.z * 3;
    for (const o of this.agents) { if (o === a || o.kind !== a.kind) continue; const ox = a.x - o.x, oz = a.z - o.z, d = Math.hypot(ox, oz), sr = L * 1.4 + 2; if (d < sr && d > 1e-4) { Dx += ox / d * (sr - d) / sr * 2; Dz += oz / d * (sr - d) / sr * 2; } }
    const ap = this.turn(a, Dx, 0, Dz, dt, pf.turn * 1.8, 0, L * .25); a.pitch = 0;
    const walking = a.mode === 'walk' && act > .05, slow = 1 - .7 * clamp(Math.abs(a.pendDyaw) / (Math.PI * .5), 0, 1);
    const ds = walking ? Math.max(.25, act) * pf.cruise * L * P.speed * a.speedVar * boost * slow : 0;
    a.speed += (ds - a.speed) * Math.min(1, dt * 3);
    a.x += Math.sin(a.yaw) * a.speed * dt; a.z += Math.cos(a.yaw) * a.speed * dt; a.roll = 0;
    return ap;
  }
  crawl(a, dt, act) {
    const T = this.tank, L = a.len; this.walk(a, dt, act, true);
    T.clampPoint(a, L * .5 + 2, 0); const g = T.groundY(a.x, a.z), f = L * .6, g2 = T.groundY(a.x + Math.sin(a.yaw) * f, a.z + Math.cos(a.yaw) * f);
    const ty = g + (a.hh || .1) * L; a.y = a.kind === 'amph' ? a.y + (ty - a.y) * Math.min(1, dt * 4) : ty; a.pitch += (clamp(Math.atan2(g2 - g, f), -.6, .6) - a.pitch) * Math.min(1, dt * 5);
  }
  surface(a, dt, act) {
    const T = this.tank, L = a.len; this.walk(a, dt, act, false);
    T.clampPoint(a, L * .5 + 2, 0); a.y = T.waterY + Math.sin(this.time * 1.4 + a.ph) * .25; a.pitch = Math.sin(this.time * 1.1 + a.ph) * .04;
  }
  jelly(a, dt, act) {
    const T = this.tank, L = a.len, pf = a.prof, P = this.params;
    a.pulse = .5 + .5 * Math.sin(this.time * 2.6 + a.ph);
    a.retarget -= dt; if (a.retarget <= 0 || Math.hypot(a.goal.x - a.x, a.goal.y - a.y, a.goal.z - a.z) < L) { this.pick(a.goal, Math.max(L + 3, this.margin(L, T.h * .5) + 3), pf.zone[0], pf.zone[1], L + 6); a.retarget = rr(10, 22); }
    const hx = Math.sin(a.yaw), hz = Math.cos(a.yaw), av = this.avoid(a, hx, 0, hz, this._v);
    let Dx = a.goal.x - a.x, Dz = a.goal.z - a.z; const dl = Math.hypot(Dx, Dz) || 1; Dx = Dx / dl + av.x * 3; Dz = Dz / dl + av.z * 3;
    this.turn(a, Dx, 0, Dz, dt, .7, 0); a.pitch = 0; a.roll = 0;
    const ds = pf.cruise * L * P.speed * Math.max(.15, act) * (.35 + .9 * a.pulse * a.pulse);
    a.speed += (ds - a.speed) * Math.min(1, dt * 1.5);
    const vy = clamp((a.goal.y - a.y) * .08, -4, 4) * (.3 + a.pulse) + av.y * 3;
    a.x += Math.sin(a.yaw) * a.speed * dt; a.z += Math.cos(a.yaw) * a.speed * dt; a.y += vy * dt - 1.2 * dt * (1 - a.pulse);
    T.clampPoint(a, L * .5 + 2, L * .6 + 2);
  }
}
A.Sim = Sim;
})();
