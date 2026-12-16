/* Tank shape maths (pure, no three.js). Units are cm. +z is the front glass (camera side), -z the back. */
(function () {
const A = window.AQ = window.AQ || {}, clamp = A.clamp;
const hs = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise2(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hs(xi, yi), b = hs(xi + 1, yi), c = hs(xi, yi + 1), d = hs(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const fbm2 = (x, y) => noise2(x, y) * .55 + noise2(x * 2.1, y * 2.1) * .3 + noise2(x * 4.3, y * 4.3) * .15;
A.noise2 = noise2; A.fbm2 = fbm2;
const SQ3_2 = Math.sqrt(3) / 2;
const HEXN = Array.from({ length: 6 }, (_, i) => [Math.cos(Math.PI / 6 + i * Math.PI / 3), Math.sin(Math.PI / 6 + i * Math.PI / 3)]);

class Tank {
  constructor(shape = 'panoramic', w, h, d, opt = {}) {
    const S = A.SHAPES[shape] || A.SHAPES.panoramic;
    this.shape = A.SHAPES[shape] ? shape : 'panoramic'; this.S = S;
    this.w = w || S.dims[0]; this.h = h || S.dims[1]; this.d = d || S.dims[2];
    if (S.lockD) this.d = this.w;
    if (S.lockH) this.h = this.w;
    this.A = this.w / 2; this.B = this.d / 2; this.fp = S.fp; this.prof = S.prof;
    this.relief = opt.relief === undefined ? 1 : opt.relief;
    this.level = opt.level || .94; this.waterY = this.h * this.level;
    this._w = { d: 0, nx: 0, nz: 1 };
    // natural walled world: sand/mud banks rise at the edge instead of glass; sim/camera keep `inset` clear of them
    this.bank = null; this.inset = 0; this.feat = null; this.bumps = opt.bumps || [];
    if (opt.bank && this.fp !== 'ellipse' || opt.bank) { const m = Math.min(this.A, this.B), ty = opt.terrain || 'natural', bw = clamp(opt.bankW || 1, .3, 2.5), bh = clamp(opt.bankH || 1, .4, 5), sd = opt.sides || { n: 1, s: 1, e: 1, w: 1 }, rim = clamp(m * (ty === 'cliffs' ? .3 : ty === 'crater' ? .5 : .42) * bw, 30, 1400);
      this.bank = { rim, type: ty, pw: { natural: 1.35, ridged: 1.2, round: 1.35, bowl: 1, crater: 2, cliffs: 3.2 }[ty] || 1.35, top: this.waterY + Math.max(40, this.h * .08) * bh, rough: opt.wallRough === undefined ? 1 : opt.wallRough, sides: sd, partial: !(sd.n && sd.s && sd.e && sd.w) }; this.feat = this.makeFeat(opt.feat); this.inset = rim * .42; }
  }
  /** interior rock masses (canyon spine / gorge walls): positive = inside rock, in cm to the surface */
  makeFeat(kind) {
    const A_ = this.A, B_ = this.B, m = Math.min(A_, B_); if (!kind || kind === 'none') return null;
    if (kind === 'gorge') return (x, z) => { const cz = B_ * .22 * Math.sin(x / A_ * 1.9 + .6) + B_ * .08 * Math.sin(x / A_ * 5.3), half = m * (.16 + .05 * Math.sin(x / A_ * 3.1 + 1)); return Math.abs(z - cz) - half + (fbm2(x * .01, z * .01) - .5) * m * .06; };
    if (kind === 'canyon') return (x, z) => { const cz = B_ * .1 * Math.sin(x / A_ * 2.3 + 1), nz = noise2(x / (A_ * .32) + 7, 3.3), hw = m * (.3 + .08 * Math.sin(x / A_ * 5 + 2)) * Math.min(1, Math.max(0, (nz - .3) * 4.5)); return hw - Math.abs(z - cz) + (fbm2(x * .012, z * .012) - .5) * m * .05; };
    if (kind === 'mesas') return (x, z) => { const a = noise2(x / (m * .55) + 4, z / (m * .55) + 9); return (a - .62) * m * .9; };
    return null;
  }
  /** horizontal scale (0..1] of the cross-section at height y (bowls and orbs narrow) */
  s(y) {
    const h = this.h;
    if (this.prof === 'bowl') { const cy = h * .55, R = cy / .8; return Math.sqrt(Math.max(.05, 1 - ((y - cy) / R) ** 2)); }
    if (this.prof === 'orb') { const cy = h / 2, R = h * .56; return Math.sqrt(Math.max(.05, 1 - ((y - cy) / R) ** 2)); }
    return 1;
  }
  get curved() { return this.prof !== 'straight'; }
  /** top of the sand */
  groundY(x, z) {
    const k = this.relief, m = Math.max(this.A, this.B);
    const dunes = (fbm2(x * .045 + 11.3, z * .045 + 4.7) - .5) * 10 * k, fine = (noise2(x * .22 + 3, z * .22 + 9) - .5) * 1.1 * k;
    const slope = 3 * k * clamp(-z / this.B, -1, 1);
    let g = Math.max(1.6, 3.6 + dunes + fine + slope);
    if (this.bank) { const b = this.bank, k2 = b.rough === undefined ? 1 : b.rough, sc = 700 / Math.max(300, b.rim * 2.4), ty = b.type, sd = b.sides, Mn = Math.min(this.A, this.B);
      let e;
      if (ty === 'round' || ty === 'crater' || ty === 'bowl') e = (1 - Math.hypot(x / this.A, z / this.B)) * Mn;
      else if (b.partial) { e = 1e9; if (sd.w) e = Math.min(e, x + this.A); if (sd.e) e = Math.min(e, this.A - x); if (sd.n) e = Math.min(e, z + this.B); if (sd.s) e = Math.min(e, this.B - z); }
      else e = -this.rawWall(x, z, 0).d;
      if (e < 1e8) e += (fbm2(x * .0045 * sc + 21.7, z * .0045 * sc + 3.1) - .5) * b.rim * .9 * k2 * (ty === 'bowl' ? .15 : 1) * clamp(e / (b.rim * .35), 0, 1);   // coves and headlands, fading out at the wall so the water never meets open air
      const u0 = clamp(1 - e / b.rim, 0, 1);
      if (u0 > 0) { const ter = ty === 'bowl' ? 0 : Math.sin(u0 * 15 + fbm2(x * .01 * sc, z * .01 * sc) * 9) * .035 * k2 * Math.min(1, u0 * 4), u = clamp(u0 + ter, 0, 1), env = Math.pow(Math.sin(Math.PI * Math.min(1, u0 * 1.04)), .7), km = ty === 'bowl' ? .25 : 1;
        const rough = ((fbm2(x * .012 * sc + 5.1, z * .012 * sc + 8.3) - .5) * b.rim * (.35 + .35 * k2) + (noise2(x * .06, z * .06) - .5) * 4 * (.4 + .6 * k2) + (fbm2(x * .03 + 9, z * .03 + 2) - .5) * 8 * k2) * env * km;
        const slump = Math.pow(Math.max(0, fbm2(x * .02 * sc + 40, z * .02 * sc + 7) - .52) * 3, 1.6) * b.rim * .08 * k2 * env * km;   // rock falls / bulges
        const ridge = ty === 'ridged' ? Math.pow(1 - Math.abs(fbm2(x * .014 * sc + 13, z * .014 * sc + 4) * 2 - 1), 2.2) * b.rim * .55 * env * Math.max(.3, k2) : 0;   // sharp ridge lines
        g = Math.max(g, b.top * Math.pow(u, b.pw) + rough + slump + ridge, u0 > .92 ? b.top * .98 : 0); }
      if (ty === 'crater') { const r = Math.hypot(x / this.A, z / this.B); g = Math.max(g, b.top * (.85 + (fbm2(x * .02, z * .02) - .5) * .5 * k2) * Math.exp(-Math.pow((r - 1.02) / .1, 2))); } }
    if (this.feat && this.bank) { const o = this.feat(x, z), H = this.waterY * 1.12 + 40, wd = Math.max(60, H * .5), u = clamp((o + wd * .3) / wd, 0, 1); if (u > 0) { const st = u * u * (3 - 2 * u), terr = Math.sin(st * 9 + fbm2(x * .02, z * .02) * 7) * 4 * Math.min(1, st * 3); g = Math.max(g, H * st + ((fbm2(x * .035 + 3, z * .035 + 8) - .5) * 14 + terr) * Math.min(1, st * 2.5)); } }
    for (const b of this.bumps) { const d = Math.hypot(x - b.x, z - b.z); if (d < b.r) { const u = clamp((b.r - d) / (b.r * .2), 0, 1), st = u * u * (3 - 2 * u); g = Math.max(g, b.h * st + (fbm2(x * .04 + 2, z * .04 + 6) - .5) * 10 * Math.min(1, st * 3)); } }
    return g;
  }
  /** signed horizontal distance to the glass at height y (negative = inside) and the outward normal */
  wall(x, z, y, out = this._w) { this.rawWall(x, z, y, out); out.d += this.inset;
    if (this.feat) { const o = this.feat(x, z); if (o > out.d) { const e = 3, gx = this.feat(x + e, z) - this.feat(x - e, z), gz = this.feat(x, z + e) - this.feat(x, z - e), l = Math.hypot(gx, gz) || 1; out.d = o; out.nx = gx / l; out.nz = gz / l; } }
    return out; }
  rawWall(x, z, y, out = this._w) {
    const s = this.s(y), Ah = this.A * s, Bh = this.B * s;
    if (this.fp === 'ellipse') {
      const k = Math.hypot(x / Ah, z / Bh);
      if (k < 1e-6) { out.d = -Math.min(Ah, Bh); out.nx = 1; out.nz = 0; return out; }
      const gx = x / (Ah * Ah * k), gz = z / (Bh * Bh * k), gl = Math.hypot(gx, gz);
      out.d = (k - 1) / gl; out.nx = gx / gl; out.nz = gz / gl; return out;
    }
    if (this.fp === 'hex') {
      const a = Ah * SQ3_2; let best = -1e9, bi = 0;
      for (let i = 0; i < 6; i++) { const v = x * HEXN[i][0] + z * HEXN[i][1]; if (v > best) { best = v; bi = i; } }
      out.d = best - a; out.nx = HEXN[bi][0]; out.nz = HEXN[bi][1]; return out;
    }
    const qx = Math.abs(x) - Ah, qz = Math.abs(z) - Bh, ox = Math.max(qx, 0), oz = Math.max(qz, 0), outside = Math.hypot(ox, oz);
    out.d = outside + Math.min(Math.max(qx, qz), 0);
    if (outside > 1e-6) { out.nx = Math.sign(x) * ox / outside; out.nz = Math.sign(z) * oz / outside; }
    else if (qx > qz) { out.nx = Math.sign(x) || 1; out.nz = 0; } else { out.nx = 0; out.nz = Math.sign(z) || 1; }
    return out;
  }
  inside(x, y, z, pad = 0) { return y <= this.waterY - pad && y >= this.groundY(x, z) + pad * .5 && this.wall(x, z, y).d <= -pad; }
  /** highest y that still leaves `pad` clearance to the glass (bowls/orbs narrow at the top) */
  topY(pad) {
    let hi = this.waterY - pad * .5;
    if (this.curved) { const m = Math.min(this.A, this.B); while (hi > 1 && this.s(hi) * m < pad * 1.6 + 2) hi -= 1; }
    return hi;
  }
  /** push a point {x,y,z} into the water volume in place */
  clampPoint(p, pad = 1, yPad = pad) {
    const g = this.groundY(p.x, p.z), hi = Math.max(g + yPad, this.topY(pad));
    p.y = clamp(p.y, g + yPad, hi);
    for (let i = 0; i < 4; i++) { const w = this.wall(p.x, p.z, p.y); if (w.d > -pad) { const push = w.d + pad; p.x -= w.nx * push; p.z -= w.nz * push; } else break; }
    return p;
  }
  /** random point in open water; lo/hi are fractions of the column above the sand */
  randomPoint(pad = 4, lo = 0, hi = 1, out = { x: 0, y: 0, z: 0 }, rnd = Math.random) {
    for (let i = 0; i < 40; i++) {
      out.x = (rnd() * 2 - 1) * (this.A - this.inset); out.z = (rnd() * 2 - 1) * (this.B - this.inset);
      const g = this.groundY(out.x, out.z), top = this.topY(pad);
      out.y = g + pad + (top - g - pad) * (lo + rnd() * (hi - lo));
      if (this.inside(out.x, out.y, out.z, pad)) return out;
    }
    out.x = 0; out.z = 0; out.y = this.h * .5; return out;
  }
  /** unit footprint polygon [[x,z],...] (closed implicitly) */
  outline(n = 96) {
    if (this.fp === 'ellipse') return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * this.A, Math.sin(a) * this.B]; });
    if (this.fp === 'hex') return Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3) * this.A, Math.sin(i * Math.PI / 3) * this.A]);
    return [[this.A, this.B], [-this.A, this.B], [-this.A, -this.B], [this.A, -this.B]];
  }
  /** y rows for building glass walls */
  rows() { if (!this.curved) return [0, this.h]; const a = []; for (let i = 0; i <= 32; i++) a.push(this.h * i / 32); return a; }
  area(y) { const s = this.s(y); return this.fp === 'ellipse' ? Math.PI * this.A * this.B * s * s : this.fp === 'hex' ? 3 * Math.sqrt(3) / 2 * this.A * this.A * s * s : 4 * this.A * this.B; }
  /** litres of water */
  litres() { const n = 40, top = this.waterY; let v = 0; for (let i = 0; i < n; i++) v += this.area((i + .5) / n * top) * top / n; return Math.max(1, (v - this.area(0) * 3.6) / 1000); }
  /** radius of the floor footprint (stands, shadows) */
  floorRadius() { const s = this.s(.5); return { A: this.A * s, B: this.B * s }; }
}
A.Tank = Tank;
})();
