/* Procedural decor library: plants, corals, rocks, wood, props. Pure maths -> raw {p,c,i} arrays (positions, vertex colours, indices).
   scene.js turns them into BufferGeometry. Every item is seeded, so "re-roll" gives a new variation. Item origin = base centre at y=0 (surface items sit at the water line). */
(function () {
const A = window.AQ = window.AQ || {}, TAU = Math.PI * 2;
const mul32 = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const jit = (c, r, k) => { const j = 1 + (r() - .5) * k; return [c[0] * j, c[1] * j, c[2] * j]; };
const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const n3 = (x, y, z) => A.noise2(x + z * .73, y + z * 1.31);
class Rng { constructor(s) { const f = this.f = mul32(s * 9973 + 13); this.r = () => f(); this.rr = (a, b) => a + (b - a) * f(); this.pick = a => a[Math.floor(f() * a.length) % a.length]; } }
class Acc {
  constructor() { this.p = []; this.c = []; this.i = []; }
  v(x, y, z, c) { this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  get n() { return this.p.length / 3; }
  /** transform everything added since index `from` : scale, tilt about X, spin about Y, translate */
  xf(from, o) {
    const s = o.s === undefined ? 1 : o.s, sx = (o.sx || 1) * s, sy = (o.sy || 1) * s, sz = (o.sz || 1) * s, cx = Math.cos(o.rx || 0), snx = Math.sin(o.rx || 0), cz = Math.cos(o.rz || 0), snz = Math.sin(o.rz || 0), cy = Math.cos(o.ry || 0), sny = Math.sin(o.ry || 0);
    for (let k = from; k < this.n; k++) {
      let x = this.p[k * 3] * sx, y = this.p[k * 3 + 1] * sy, z = this.p[k * 3 + 2] * sz, t;
      t = y * cx - z * snx; z = y * snx + z * cx; y = t;
      t = x * cz - y * snz; y = x * snz + y * cz; x = t;
      t = x * cy + z * sny; z = -x * sny + z * cy; x = t;
      this.p[k * 3] = x + (o.x || 0); this.p[k * 3 + 1] = y + (o.y || 0); this.p[k * 3 + 2] = z + (o.z || 0);
    }
  }
}
/* tube along points with radius/colour functions of t (0..1); closed tip */
function tube(a, pts, rad, col, sides = 6) {
  const n = pts.length, rings = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n - 1, i + 1)], t = nrm([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]);
    let u = cross(t, Math.abs(t[1]) > .95 ? [1, 0, 0] : [0, 1, 0]); u = nrm(u); const w = cross(t, u), r = rad(i / (n - 1)), c = col(i / (n - 1)), ring = [];
    for (let s = 0; s < sides; s++) { const an = s / sides * TAU, ca = Math.cos(an) * r, sa = Math.sin(an) * r; ring.push(a.v(pts[i][0] + u[0] * ca + w[0] * sa, pts[i][1] + u[1] * ca + w[1] * sa, pts[i][2] + u[2] * ca + w[2] * sa, c)); }
    rings.push(ring);
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) a.quad(rings[i][s], rings[i][(s + 1) % sides], rings[i + 1][(s + 1) % sides], rings[i + 1][s]);
  const tip = a.v(pts[n - 1][0], pts[n - 1][1], pts[n - 1][2], col(1)); for (let s = 0; s < sides; s++) a.i.push(rings[n - 1][s], rings[n - 1][(s + 1) % sides], tip);
}
/* flat ribbon (blade/leaf) along points, width wid(t), facing angle ang */
function ribbon(a, pts, wid, col, ang, mid = 0) {
  const n = pts.length, wx = Math.cos(ang), wz = Math.sin(ang), rows = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n - 1, i + 1)], t = nrm([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]), d = wx * t[0] + wz * t[2];
    let w = nrm([wx - t[0] * d, -t[1] * d, wz - t[2] * d]); const h = wid(i / (n - 1)) / 2, c = col(i / (n - 1)), p = pts[i];
    const L = a.v(p[0] - w[0] * h, p[1] - w[1] * h, p[2] - w[2] * h, c), R = a.v(p[0] + w[0] * h, p[1] + w[1] * h, p[2] + w[2] * h, c);
    if (mid) { const M = a.v(p[0] + wz * mid * h * .3, p[1] + mid * h * .35, p[2] - wx * mid * h * .3, mix(c, [1, 1, 1], .12)); rows.push([L, M, R]); } else rows.push([L, R]);
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < rows[i].length - 1; s++) a.quad(rows[i][s], rows[i][s + 1], rows[i + 1][s + 1], rows[i + 1][s]);
}
/* displaced sphere */
function blob(a, cx, cy, cz, rx, ry, rz, o, rnd) {
  const seg = o.seg || 14, ring = o.ring || 10, amp = o.amp === undefined ? .25 : o.amp, f = o.f || 1.4, off = rnd.rr(0, 50), idx = [];
  for (let j = 0; j <= ring; j++) { const th = j / ring * Math.PI, st = Math.sin(th), ct = Math.cos(th), row = [];
    for (let i = 0; i < seg; i++) { const ph = i / seg * TAU, dx = st * Math.cos(ph), dy = ct, dz = st * Math.sin(ph);
      let k = 1 + (n3(dx * f + off, dy * f + off, dz * f) - .5) * 2 * amp; if (o.ridge) k += Math.sin((dx + dz) * o.ridge + dy * o.ridge * .5) * o.rAmp;
      if (o.flat && dy < -.2) k *= .8 + .2 * (dy + 1) / .8;
      row.push(a.v(cx + dx * rx * k, cy + dy * ry * k, cz + dz * rz * k, o.col(dx, dy, dz, k))); }
    idx.push(row); }
  for (let j = 0; j < ring; j++) for (let i = 0; i < seg; i++) a.quad(idx[j][i], idx[j][(i + 1) % seg], idx[j + 1][(i + 1) % seg], idx[j + 1][i]);
}
/* lathe from profile [[r,y],...] ; wob = radial noise */
function lathe(a, prof, seg, col, rnd, wob = 0) {
  const off = rnd.rr(0, 40), rows = prof.map(([r, y], j) => { const row = []; for (let i = 0; i < seg; i++) { const an = i / seg * TAU, k = 1 + (n3(Math.cos(an) * 1.5 + off, y * .08, Math.sin(an) * 1.5) - .5) * wob; row.push(a.v(Math.cos(an) * r * k, y, Math.sin(an) * r * k, col(j / (prof.length - 1), an))); } return row; });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) a.quad(rows[j][i], rows[j][(i + 1) % seg], rows[j + 1][(i + 1) % seg], rows[j + 1][i]);
}
const curve = (a, h, bend, ang, n = 6, wob = 0, rnd) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), b = bend * t * t * h; return [Math.cos(ang) * b + (wob && rnd ? Math.sin(t * 6 + rnd.r() * .1) * wob * t : 0), t * h * (1 - bend * .25 * t), Math.sin(ang) * b]; });

/* ============================ archetypes ============================ */
function grass(a, R, o) {  // o: n, h:[min,max], w, spread, bend, cols[2], wob, seg
  const c0 = hex(o.cols[0]), c1 = hex(o.cols[1]);
  for (let i = 0; i < o.n; i++) {
    const ang = R.rr(0, TAU), rad = Math.sqrt(R.r()) * o.spread, x = Math.cos(R.rr(0, TAU)) * rad, z = Math.sin(R.rr(0, TAU)) * rad, h = R.rr(o.h[0], o.h[1]), s0 = a.n, base = jit(mix(c0, c1, R.r()), R.r, .25);
    const pts = curve(a, h, R.rr(.1, o.bend), R.rr(0, TAU), o.seg || 6, o.wob || 0, R).map(p => [p[0] + x, p[1], p[2] + z]);
    ribbon(a, pts, t => o.w * (o.taper === 0 ? 1 : (1 - Math.pow(t, o.taper || 3) * .96)), t => mix(base, mix(c1, [1, 1, .6], .15), t * .7), ang, o.mid || 0);
  }
}
function rosette(a, R, o) {  // o: n, len, w, lift, droop, cols, stalk, round, ruffle
  const c0 = hex(o.cols[0]), c1 = hex(o.cols[1]);
  for (let i = 0; i < o.n; i++) {
    const ang = i / o.n * TAU * 2.4 + R.rr(-.3, .3), up = R.rr(o.lift[0], o.lift[1]), L = o.len * R.rr(.75, 1.15), dirx = Math.cos(ang), dirz = Math.sin(ang), seg = 7, pts = [], st = o.stalk ? o.stalk * R.rr(.7, 1.2) : 0;
    for (let k = 0; k < seg; k++) { const t = k / (seg - 1), h = Math.sin(up * (1 + t * (1 - o.droop))) * t * L, r = Math.cos(up * (1 - t * o.droop)) * t * L + .3; pts.push([dirx * r, st * Math.min(1, t * 3) + h * (up > .1 ? 1 : .5), dirz * r]); }
    const base = jit(mix(c0, c1, R.r()), R.r, .2); const sd = a.n;
    if (st) { const sp = [[0, 0, 0], [dirx * 1, st * .5, dirz * 1], [dirx * 2, st, dirz * 2]]; tube(a, sp, () => .18, () => mix(c0, [.2, .3, .1], .5), 4); }
    const rb = o.round ? t => o.w * Math.sin(Math.pow(t, .55) * Math.PI) : t => o.w * (Math.sin(Math.min(1, t * 1.15) * Math.PI) * .75 + .25 * (1 - t));
    ribbon(a, pts.map(p => [p[0], p[1], p[2]]), rb, t => mix(c0, base, t), ang + Math.PI / 2, o.ruffle || .6);
  }
}
function stems(a, R, o) {  // o: n, h, leaf:[len,w], pairs, cols, spread, feather, tipc
  const c0 = hex(o.cols[0]), c1 = hex(o.cols[1]);
  for (let i = 0; i < o.n; i++) {
    const x = R.rr(-1, 1) * o.spread, z = R.rr(-1, 1) * o.spread, h = o.h * R.rr(.7, 1.15), ba = R.rr(0, TAU), bend = R.rr(.05, .3);
    const pts = Array.from({ length: 8 }, (_, k) => { const t = k / 7; return [x + Math.cos(ba) * bend * h * t * t, t * h, z + Math.sin(ba) * bend * h * t * t]; });
    tube(a, pts, t => .22 * (1 - t * .5), t => mix([.3, .35, .15], c0, t), 4);
    for (let l = 1; l < o.pairs; l++) { const t = l / o.pairs, p = pts[Math.min(7, Math.floor(t * 7))], sz = (1 - t * .6) * o.leaf[0] * (o.spread0 || 1);
      for (let s = 0; s < (o.whorl || 2); s++) { const an = l * 1.7 + s * TAU / (o.whorl || 2), dx = Math.cos(an), dz = Math.sin(an);
        if (o.feather) for (let f = 0; f < 3; f++) { const fa = an + (f - 1) * .35; ribbon(a, [[p[0], p[1], p[2]], [p[0] + Math.cos(fa) * sz * .5, p[1] + sz * .25, p[2] + Math.sin(fa) * sz * .5], [p[0] + Math.cos(fa) * sz, p[1] + sz * .15, p[2] + Math.sin(fa) * sz]], t2 => o.leaf[1] * (1 - t2 * .7), t2 => mix(c0, c1, (t + t2) * .5), fa + 1.57); }
        else ribbon(a, [[p[0], p[1], p[2]], [p[0] + dx * sz * .55, p[1] + sz * .35, p[2] + dz * sz * .55], [p[0] + dx * sz, p[1] + sz * .2, p[2] + dz * sz]], t2 => o.leaf[1] * Math.sin(Math.min(1, t2 * 1.2 + .15) * Math.PI) * (o.pointy ? 1 - t2 * .5 : 1), t2 => mix(mix(c0, c1, t), jit(c1, R.r, .3), t2 * .5), an + 1.57, .4); } }
  }
}
function rock(a, R, o) {  // o: r, sx, sy, sz, amp, f, cols[], strata, pit, ridge, vein, flat
  const cols = o.cols.map(hex), off = R.rr(0, 60);
  blob(a, 0, o.r * (o.sy || .7) * .75, 0, o.r * (o.sx || 1), o.r * (o.sy || .7), o.r * (o.sz || 1), { seg: 22, ring: 16, amp: o.amp, f: o.f, ridge: o.ridge, rAmp: o.rAmp, flat: 1, col: (dx, dy, dz, k) => {
    const s = o.strata ? Math.sin((dy * o.r * .55 + n3(dx * 2, dy, dz * 2) * 2) * o.strata) * .5 + .5 : n3(dx * 3 + off, dy * 3, dz * 3);
    let c = mix(cols[0], cols[1 % cols.length], s); if (cols[2]) c = mix(c, cols[2], Math.max(0, n3(dx * 5 + off, dy * 5, dz * 5) - .55) * 2.2); if (o.vein && Math.sin((dx * 2 + dy * 3 + dz) * o.vein + n3(dx * 4, dy * 4, dz * 4) * 4) > .93) c = mix(c, hex('#f2f0e8'), .8);
    return mix(c, [c[0] * .6, c[1] * .6, c[2] * .6], o.pit ? Math.max(0, (k - 1) * -3) : Math.max(0, -(k - 1) * 1.4)); } }, R);
}
function limb(a, R, p, d, len, rad, depth, o, cols) {  // branching wood / coral
  const pts = [p.slice()], n = 5; let q = p.slice(), dir = d.slice();
  for (let i = 1; i < n; i++) { dir = nrm([dir[0] + R.rr(-1, 1) * o.curl, dir[1] + R.rr(-.3, .3) * o.curl + (o.up || 0), dir[2] + R.rr(-1, 1) * o.curl]); q = [q[0] + dir[0] * len / (n - 1), q[1] + dir[1] * len / (n - 1), q[2] + dir[2] * len / (n - 1)]; pts.push(q.slice()); }
  const bump = R.rr(0, 99); tube(a, pts, t => rad * (1 - t * (o.taper === undefined ? .55 : o.taper)) * (1 + (o.knob || 0) * (n3(t * 5 + bump, depth, 1) - .5)), t => mix(cols[0], cols[1], t * .7 + n3(t * 8 + bump, depth * 3, 2) * .3), o.sides || 6);
  if (depth > 0) { const kids = o.kids || 2; for (let k = 0; k < kids; k++) { const from = pts[Math.min(n - 1, 2 + (k % 3))], sp = o.spread || .8, nd = nrm([dir[0] + R.rr(-sp, sp), dir[1] + R.rr(-sp * .3, sp * .6), dir[2] + R.rr(-sp, sp)]); limb(a, R, from, nd, len * R.rr(.55, .78), rad * .62, depth - 1, o, cols); } }
  else if (o.tip) { const c = hex(o.tip); blob(a, q[0], q[1], q[2], rad * .8, rad * .8, rad * .8, { seg: 6, ring: 4, amp: .1, col: () => c }, R); }
}
const WOODC = { drift: ['#7a6048', '#c9b79a'], dark: ['#3a2a1e', '#6a5038'], red: ['#6b3a22', '#a8683e'], grey: ['#6c675f', '#aaa496'] };
function wood(a, R, o) { const cols = o.cols.map(hex); for (let i = 0; i < o.n; i++) { const an = R.rr(0, TAU), v = o.up || .15; limb(a, R, [R.rr(-1, 1) * o.sp, 0, R.rr(-1, 1) * o.sp], nrm([Math.cos(an) * (1 - v), v + R.rr(0, .3), Math.sin(an) * (1 - v)]), o.len * R.rr(.7, 1.1), o.rad, o.depth, o, cols); } }
function coralBranch(a, R, o) { const cols = [hex(o.cols[0]), hex(o.cols[1])]; for (let i = 0; i < o.n; i++) { const an = R.rr(0, TAU), el = R.rr(.5, 1.1); limb(a, R, [Math.cos(an) * o.sp * R.r(), 0, Math.sin(an) * o.sp * R.r()], nrm([Math.cos(an) * Math.cos(el) * o.lean, Math.sin(el), Math.sin(an) * Math.cos(el) * o.lean]), o.len * R.rr(.8, 1.1), o.rad, o.depth, o, cols); } }

/* ============================ item catalogue ============================ */
const P = A.PROC = {}; 
const def = (key, cat, label, h, foot, f, x = {}) => { P[key] = Object.assign({ key, cat, label, h, foot, f }, x); };
// ---- grasses & carpets
def('hair', 'plants', 'Hair grass', 18, 7, (a, R) => grass(a, R, { n: 46, h: [10, 24], w: .28, spread: 6, bend: .5, cols: ['#4f8f2e', '#9ccf4a'], wob: .6, seg: 6 }), { sway: 1 });
def('lawn', 'plants', 'Dwarf grass carpet', 4, 10, (a, R) => grass(a, R, { n: 190, h: [2.2, 4.6], w: .3, spread: 9, bend: .5, cols: ['#3f9d3a', '#8fd45a'], seg: 3 }), { sway: 1, carpet: 1 });
def('vallis', 'plants', 'Vallisneria', 40, 8, (a, R) => grass(a, R, { n: 22, h: [28, 46], w: 1.1, spread: 5, bend: .5, cols: ['#2f7a2a', '#8cc84c'], wob: 1.5, seg: 9, mid: .3 }), { sway: 1 });
def('giantval', 'plants', 'Giant vallis', 72, 9, (a, R) => grass(a, R, { n: 18, h: [55, 85], w: 2, spread: 6, bend: .6, cols: ['#2a6e2c', '#7fbd45'], wob: 3, seg: 11, mid: .3 }), { sway: 1 });
def('corkval', 'plants', 'Corkscrew val', 30, 8, (a, R) => grass(a, R, { n: 18, h: [20, 34], w: .9, spread: 5, bend: .3, cols: ['#3f8a2a', '#a0d050'], wob: 3.5, seg: 12 }), { sway: 1 });
def('eelgrass', 'plants', 'Eelgrass', 38, 8, (a, R) => grass(a, R, { n: 26, h: [24, 44], w: .9, spread: 6, bend: .6, cols: ['#4a7a30', '#a8c860'], wob: 2, seg: 9, taper: 6 }), { sway: 1 });
def('seagrass', 'plants', 'Turtle seagrass', 26, 9, (a, R) => grass(a, R, { n: 34, h: [16, 30], w: 1.4, spread: 8, bend: .4, cols: ['#3a8a3a', '#9bd070'], wob: 1, seg: 7, taper: 5, mid: .2 }), { sway: 1 });
def('kelp', 'plants', 'Giant kelp', 110, 6, (a, R) => {
  const c0 = hex('#6a5a1c'), c1 = hex('#b49a2e');
  for (let s = 0; s < 3; s++) { const h = R.rr(80, 130), ba = R.rr(0, TAU), x = R.rr(-2, 2), z = R.rr(-2, 2), pts = Array.from({ length: 14 }, (_, k) => { const t = k / 13; return [x + Math.cos(ba) * t * t * h * .22 + Math.sin(t * 9 + s) * 1.2 * t, t * h, z + Math.sin(ba) * t * t * h * .22]; });
    tube(a, pts, t => .5 - t * .25, t => mix(c0, c1, t), 5);
    for (let k = 2; k < 14; k++) { const p = pts[k], an = R.rr(0, TAU), L = R.rr(9, 15); blob(a, p[0], p[1] + .8, p[2], .8, 1.1, .8, { seg: 6, ring: 5, amp: .1, col: () => hex('#8a7a22') }, R);
      ribbon(a, [[p[0], p[1], p[2]], [p[0] + Math.cos(an) * L * .5, p[1] + L * .3, p[2] + Math.sin(an) * L * .5], [p[0] + Math.cos(an) * L * .9, p[1] + L * .55, p[2] + Math.sin(an) * L * .9], [p[0] + Math.cos(an) * L, p[1] + L * .9, p[2] + Math.sin(an) * L]], t => 3.4 * Math.sin(Math.PI * Math.min(1, t * 1.2 + .1)), t => mix(hex('#8e7a1e'), hex('#c9b040'), t), an + 1.57, .5); } }
}, { sway: 1 });
def('sealettuce', 'plants', 'Sea lettuce', 14, 8, (a, R) => rosette(a, R, { n: 9, len: 12, w: 8, lift: [.5, 1.2], droop: .5, cols: ['#2f9a3a', '#9fe070'], round: 1, ruffle: 1.4 }), { sway: 1 });
def('redalgae', 'plants', 'Red algae', 22, 8, (a, R) => stems(a, R, { n: 10, h: 20, leaf: [5, 1.2], pairs: 7, cols: ['#a02838', '#e0607a'], spread: 4, feather: 1, spread0: 1 }), { sway: 1 });
def('caulerpa', 'plants', 'Grape caulerpa', 12, 7, (a, R) => { for (let s = 0; s < 8; s++) { const x = R.rr(-4, 4), z = R.rr(-4, 4), h = R.rr(6, 13), pts = [[x, 0, z], [x + R.rr(-2, 2), h * .5, z + R.rr(-2, 2)], [x + R.rr(-3, 3), h, z + R.rr(-3, 3)]]; tube(a, pts, () => .18, () => hex('#2c7a2c'), 4);
  for (let g = 0; g < 9; g++) { const t = R.rr(.2, 1), p = pts[Math.min(2, Math.floor(t * 2.99))]; blob(a, p[0] + R.rr(-1.2, 1.2), p[1] * (.6 + t * .4) + R.rr(0, 1.5), p[2] + R.rr(-1.2, 1.2), .6, .6, .6, { seg: 6, ring: 5, amp: .1, col: () => jit(hex('#4fc050'), R.r, .2) }, R); } } }, { sway: 1 });
// ---- rosettes
def('sword', 'plants', 'Amazon sword', 38, 14, (a, R) => rosette(a, R, { n: 16, len: 34, w: 5.4, lift: [.9, 1.35], droop: .4, cols: ['#2e7a2a', '#69b840'], stalk: 4 }), { sway: 1 });
def('redsword', 'plants', 'Red melon sword', 34, 14, (a, R) => rosette(a, R, { n: 14, len: 30, w: 5.5, lift: [.9, 1.3], droop: .4, cols: ['#7a2a1c', '#c2603a'], stalk: 4 }), { sway: 1 });
def('anubias', 'plants', 'Anubias', 13, 8, (a, R) => rosette(a, R, { n: 9, len: 9, w: 5.8, lift: [.7, 1.1], droop: .3, cols: ['#1f5a26', '#4a9a40'], stalk: 5, round: 1, ruffle: .3 }), { sway: 1 });
def('javafern', 'plants', 'Java fern', 28, 10, (a, R) => rosette(a, R, { n: 18, len: 26, w: 2.2, lift: [.8, 1.3], droop: .5, cols: ['#2a5a24', '#5ea03a'], ruffle: .9 }), { sway: 1 });
def('crypt', 'plants', 'Cryptocoryne', 20, 10, (a, R) => rosette(a, R, { n: 13, len: 16, w: 3.2, lift: [.8, 1.2], droop: .5, cols: ['#5a3a1c', '#9a7a3a'], stalk: 2, ruffle: 1.4 }), { sway: 1 });
def('lotus', 'plants', 'Water lotus', 55, 14, (a, R) => { for (let i = 0; i < 6; i++) { const an = R.rr(0, TAU), r = R.rr(2, 9), x = Math.cos(an) * r, z = Math.sin(an) * r, h = R.rr(35, 52), pts = [[x, 0, z], [x + R.rr(-2, 2), h * .5, z + R.rr(-2, 2)], [x, h, z]]; tube(a, pts, () => .35, () => hex('#4a7a3a'), 5);
  const s = a.n, sg = 22, ctr = a.v(x, h + 1.5, z, hex('#3d8a3a')), ring = []; for (let k = 0; k < sg; k++) { const t = k / sg * TAU, rd = 10 + Math.sin(t * 5 + i) * .8; ring.push(a.v(x + Math.cos(t) * rd, h + 3.5 + Math.sin(t * 3) * .3, z + Math.sin(t) * rd, mix(hex('#2f7a30'), hex('#79b858'), Math.abs(Math.sin(t * 2))))); } for (let k = 0; k < sg; k++) a.i.push(ctr, ring[k], ring[(k + 1) % sg]); } }, { sway: 1 });
def('lilypad', 'plants', 'Lily pads', 2, 14, (a, R) => { for (let i = 0; i < 4; i++) { const an = R.rr(0, TAU), r = R.rr(0, 10), x = Math.cos(an) * r, z = Math.sin(an) * r, rd = R.rr(4, 7.5), gap = R.rr(0, TAU), sg = 20, c = a.v(x, .1, z, hex('#3a8a32')), ring = [];
  for (let k = 0; k <= sg; k++) { const t = k / sg * TAU, rr = (Math.abs(((t - gap + TAU) % TAU) - 0) < .3) ? 0 : rd; ring.push(a.v(x + Math.cos(t) * rr, .15 + (rr ? .4 * Math.sin(k * .6) * 0 : 0), z + Math.sin(t) * rr, mix(hex('#2d7a2c'), hex('#6cb050'), (k % 6) / 6))); } for (let k = 0; k < sg; k++) a.i.push(c, ring[k], ring[k + 1]);
  if (R.r() < .5) blob(a, x + R.rr(-1, 1), .5, z, 1.5, 1, 1.5, { seg: 8, ring: 5, amp: .1, col: (dx, dy) => mix(hex('#f0a0c0'), hex('#fff2f8'), dy) }, R); } }, { surface: 1, sway: 1 });
def('frogbit', 'plants', 'Frogbit / duckweed', 1.5, 16, (a, R) => { for (let i = 0; i < 70; i++) { const an = R.rr(0, TAU), r = Math.sqrt(R.r()) * 15, x = Math.cos(an) * r, z = Math.sin(an) * r, rd = R.rr(.8, 1.7), c = a.v(x, .05, z, hex('#6cc040')), ring = []; for (let k = 0; k < 7; k++) { const t = k / 7 * TAU; ring.push(a.v(x + Math.cos(t) * rd, .1, z + Math.sin(t) * rd * .85, hex('#4aa83a'))); } for (let k = 0; k < 7; k++) a.i.push(c, ring[k], ring[(k + 1) % 7]); } }, { surface: 1 });
// ---- stem plants
def('cabomba', 'plants', 'Cabomba', 40, 8, (a, R) => stems(a, R, { n: 7, h: 40, leaf: [6, .8], pairs: 14, cols: ['#4a8a38', '#8ac860'], spread: 3, feather: 1 }), { sway: 1 });
def('ludwigia', 'plants', 'Ludwigia (red)', 34, 8, (a, R) => stems(a, R, { n: 9, h: 32, leaf: [5.2, 1.6], pairs: 12, cols: ['#a83a22', '#e0703a'], spread: 4, pointy: 1 }), { sway: 1 });
def('rotala', 'plants', 'Rotala (pink)', 28, 7, (a, R) => stems(a, R, { n: 11, h: 26, leaf: [3.4, .9], pairs: 14, cols: ['#d0607a', '#f0a0a8'], spread: 3.5, pointy: 1, whorl: 3 }), { sway: 1 });
def('wisteria', 'plants', 'Water wisteria', 38, 9, (a, R) => stems(a, R, { n: 6, h: 36, leaf: [8, 2.4], pairs: 9, cols: ['#3f8a30', '#8ccb50'], spread: 4, pointy: 1 }), { sway: 1 });
def('hornwort', 'plants', 'Hornwort', 42, 8, (a, R) => stems(a, R, { n: 8, h: 42, leaf: [4.5, .5], pairs: 18, cols: ['#2a6a2a', '#5aa040'], spread: 3, feather: 1, whorl: 4 }), { sway: 1 });
def('bacopa', 'plants', 'Bacopa', 30, 8, (a, R) => stems(a, R, { n: 8, h: 30, leaf: [3.4, 1.6], pairs: 12, cols: ['#4a8a3a', '#9ad060'], spread: 4 }), { sway: 1 });
def('javamoss', 'plants', 'Java moss', 8, 8, (a, R) => { for (let k = 0; k < 120; k++) { const an = R.rr(0, TAU), r = Math.sqrt(R.r()) * 7, p = [Math.cos(an) * r, R.rr(0, 4) * (1 - r / 9), Math.sin(an) * r]; tube(a, [p, [p[0] + R.rr(-1.2, 1.2), p[1] + R.rr(.5, 2.5), p[2] + R.rr(-1.2, 1.2)], [p[0] + R.rr(-2, 2), p[1] + R.rr(1, 4), p[2] + R.rr(-2, 2)]], t => .16 * (1 - t * .6), t => mix(hex('#2a6a24'), hex('#6cb040'), t), 3); } }, { sway: 1 });
def('marimo', 'plants', 'Marimo balls', 6, 6, (a, R) => { for (let i = 0; i < 4; i++) blob(a, R.rr(-3, 3), 1.4, R.rr(-3, 3), 1.8 + R.r(), 1.8, 1.8 + R.r(), { seg: 14, ring: 10, amp: .12, f: 5, col: (x, y, z) => mix(hex('#1f6a2a'), hex('#6cc050'), n3(x * 8, y * 8, z * 8)) }, R); });
def('playball', 'props', 'Play ball', 9, 5, (a, R) => blob(a, 0, 4.5, 0, 4.5, 4.5, 4.5, { seg: 24, ring: 18, amp: 0, col: (x, y, z) => Math.abs(y) > .86 ? hex('#f4f1e8') : (Math.floor((Math.atan2(z, x) / TAU + .5) * 6) % 2 ? hex('#e2483d') : hex('#f4f1e8')) }, R));
// ---- rocks
const rk = (key, label, h, r, o, x = {}) => def(key, 'rocks', label, h, r, (a, R) => { const n = o.n || 1; for (let i = 0; i < n; i++) { const s = a.n, rr = n > 1 ? R.rr(.45, 1) : 1; rock(a, R, Object.assign({}, o, { r: (o.r || 10) * rr })); if (n > 1) a.xf(s, { x: R.rr(-1, 1) * o.sp, z: R.rr(-1, 1) * o.sp, ry: R.rr(0, TAU) }); } }, x);
rk('boulder', 'Granite boulder', 14, 13, { r: 13, sx: 1.2, sy: .85, sz: 1, amp: .22, f: 1.2, cols: ['#6d6a64', '#a39f94', '#51504c'] });
rk('slate', 'Slate slab', 18, 14, { r: 14, sx: 1.2, sy: .3, sz: .8, amp: .18, f: 1.6, strata: 6, cols: ['#4a4e52', '#7a7e82'] });
rk('seiryu', 'Seiryu stone', 18, 14, { r: 14, sx: 1.05, sy: 1, sz: .85, amp: .3, f: 1.6, cols: ['#66707a', '#8e949a'], vein: 6 });
rk('dragon', 'Dragon stone', 18, 14, { r: 14, sx: 1, sy: 1.05, sz: .9, amp: .3, f: 2.2, pit: 1, cols: ['#8a7a5a', '#c0b090', '#5a4a38'] });
rk('lava', 'Lava rock', 16, 12, { r: 12, sx: 1, sy: .9, sz: 1, amp: .38, f: 2.8, pit: 1, cols: ['#4a3630', '#8a4a38', '#2a2426'] });
rk('sandstone', 'Sandstone', 16, 12, { r: 12, sx: 1.1, sy: .8, sz: .9, amp: .2, f: 1.4, strata: 9, cols: ['#c08a5a', '#e0b888', '#9a6a46'] });
rk('cobble', 'River cobbles', 6, 14, { n: 6, sp: 9, r: 5, sx: 1.2, sy: .7, sz: 1, amp: .08, f: 1.2, cols: ['#7a766e', '#aaa498', '#4e4c48'] });
rk('pebbles', 'Pebble patch', 3, 12, { n: 14, sp: 10, r: 2.2, sx: 1.2, sy: .7, sz: 1, amp: .08, f: 1.2, cols: ['#8a867c', '#c8c0aa', '#5a5650'] });
rk('spires', 'Rock spires', 34, 14, { n: 4, sp: 7, r: 9, sx: .5, sy: 2.3, sz: .5, amp: .25, f: 1.8, strata: 8, cols: ['#605a54', '#8c847a'] });
rk('terrace', 'Stacked terrace', 28, 18, { n: 4, sp: 5, r: 13, sx: 1.2, sy: .35, sz: .9, amp: .12, f: 1.5, strata: 5, cols: ['#5a5e60', '#868a88'] });
P.terrace.f = (a, R) => { for (let i = 0; i < 4; i++) { const s = a.n; rock(a, R, { r: 17 - i * 3.2, sx: 1.2, sy: .3, sz: .9, amp: .12, f: 1.5, strata: 5, cols: ['#5a5e60', '#868a88'] }); a.xf(s, { y: i * 5, x: R.rr(-2, 2), z: R.rr(-2, 2), ry: R.rr(0, TAU) }); } };
def('cave', 'rocks', 'Rock cave', 28, 22, (a, R) => { for (let i = 0; i < 9; i++) { const an = i / 9 * Math.PI + R.rr(-.1, .1) - .1, s = a.n; rock(a, R, { r: 9 + R.rr(0, 3), sx: 1, sy: 1.1, sz: .95, amp: .2, f: 1.4, cols: ['#6d6a64', '#a39f94', '#51504c'] }); a.xf(s, { x: Math.cos(an) * 17, z: Math.sin(an) * 7 * -1, y: 0, ry: R.rr(0, TAU) }); }
  for (let i = 0; i < 4; i++) { const s = a.n; rock(a, R, { r: 10, sx: 1.3, sy: .6, sz: 1, amp: .2, f: 1.4, cols: ['#6d6a64', '#a39f94', '#51504c'] }); a.xf(s, { x: (i - 1.5) * 10, y: 16 + R.rr(-1, 2), z: -3 + R.rr(-2, 2) }); } });
def('arch', 'rocks', 'Rock arch', 30, 20, (a, R) => { for (let i = 0; i < 9; i++) { const t = i / 8 * Math.PI, s = a.n; rock(a, R, { r: 6.5, sx: 1, sy: 1, sz: 1.1, amp: .22, f: 1.6, cols: ['#8a7a5a', '#c0b090', '#5a4a38'] }); a.xf(s, { x: Math.cos(t) * 15, y: Math.sin(t) * 18 + 4, z: R.rr(-1, 1), ry: R.rr(0, TAU) }); } });
// ---- wood
const wd = (key, label, h, f, o, x = {}) => def(key, 'wood', label, h, f, (a, R) => wood(a, R, o), x);
wd('driftwood', 'Driftwood', 30, 22, { n: 3, len: 30, rad: 2.6, depth: 2, curl: .55, knob: .5, kids: 2, spread: .9, up: .12, sp: 3, sides: 7, taper: .5, cols: WOODC.drift });
wd('roots', 'Tangled roots', 36, 20, { n: 6, len: 28, rad: 2, depth: 3, curl: .7, knob: .4, kids: 2, spread: 1.1, up: .5, sp: 3, taper: .6, cols: WOODC.dark });
wd('mopani', 'Mopani wood', 34, 20, { n: 2, len: 32, rad: 4.2, depth: 2, curl: .5, knob: .9, kids: 2, spread: .8, up: .45, sp: 3, sides: 8, taper: .45, cols: WOODC.red });
wd('manzanita', 'Manzanita branches', 44, 22, { n: 3, len: 40, rad: 1.5, depth: 4, curl: .5, knob: .3, kids: 2, spread: .9, up: .6, sp: 4, taper: .6, cols: WOODC.red });
wd('twigs', 'Twig litter', 10, 18, { n: 9, len: 16, rad: .6, depth: 1, curl: .4, kids: 2, spread: .9, up: 0, sp: 10, taper: .5, sides: 4, cols: WOODC.grey });
wd('bogwood', 'Bog wood', 28, 24, { n: 2, len: 34, rad: 3.4, depth: 1, curl: .35, knob: .7, kids: 1, spread: .7, up: .05, sp: 6, sides: 8, taper: .3, cols: WOODC.dark });
def('hollowlog', 'wood', 'Hollow log', 14, 18, (a, R) => { const pr = [[6.2, 0], [7, 2], [7, 18], [6.6, 24], [5, 25], [5, 24.4], [4.8, 18], [4.8, 2], [5.4, 0.2]]; const s = a.n; lathe(a, pr, 14, (t, an) => mix(hex('#5a3a24'), hex('#9a7048'), n3(an * 3, t * 4, 1)), R, .25); a.xf(s, { rz: Math.PI / 2, x: -12, y: 7, ry: .0 }); });
def('stump', 'wood', 'Tree stump', 20, 10, (a, R) => lathe(a, [[10, 0], [8, 2], [6.4, 8], [6, 16], [6.6, 20], [3.4, 20.2], [0, 19.4]], 14, (t, an) => mix(hex('#4a3020'), hex('#8a6a48'), t > .9 ? .8 : n3(an * 4, t * 3, 2)), R, .3));
def('archwood', 'wood', 'Arched root', 36, 28, (a, R) => { const cols = WOODC.drift.map(hex), pts = Array.from({ length: 14 }, (_, i) => { const t = i / 13 * Math.PI; return [Math.cos(t) * 24, Math.sin(t) * 28 + R.rr(-.5, .5), R.rr(-1, 1) + Math.sin(t * 2)]; }); tube(a, pts, t => 3.2 - Math.sin(t * Math.PI) * 1.1 + (n3(t * 9, 1, 1) - .5) * 1.4, t => mix(cols[0], cols[1], n3(t * 7, 3, 3)), 8);
  for (let i = 0; i < 3; i++) { const s = pts[3 + i * 3]; limb(a, R, s, nrm([R.rr(-1, 1), .6, R.rr(-1, 1)]), 10, 1, 1, { curl: .5, kids: 2, spread: .8, taper: .6 }, cols); } });
// ---- corals
const cb = (key, label, h, f, o, x = {}) => def(key, 'corals', label, h, f, (a, R) => coralBranch(a, R, o), x);
cb('branch', 'Branching coral', 26, 14, { n: 5, sp: 3, len: 14, rad: 1.1, depth: 3, curl: .25, kids: 2, spread: .7, lean: .7, up: .12, taper: .5, cols: ['#d0508a', '#f4a8c8'], tip: '#fff0f4' });
cb('staghorn', 'Staghorn coral', 30, 16, { n: 4, sp: 4, len: 18, rad: 1.4, depth: 2, curl: .15, kids: 2, spread: .5, lean: .6, up: .1, taper: .55, cols: ['#8a6a3a', '#d0b070'], tip: '#f6f0d8' });
cb('finger', 'Finger coral', 18, 12, { n: 14, sp: 6, len: 12, rad: 1.5, depth: 0, curl: .08, taper: .15, lean: .2, up: .05, cols: ['#c0a070', '#f0e0b0'], tip: '#ffffff' });
cb('whip', 'Sea whip', 50, 10, { n: 4, sp: 3, len: 44, rad: .45, depth: 0, curl: .12, taper: .2, lean: .25, up: .08, sides: 4, cols: ['#c04a2a', '#f08a4a'] }, { sway: 1 });
cb('bushy', 'Bushy gorgonian', 30, 14, { n: 3, sp: 2, len: 14, rad: .7, depth: 4, curl: .25, kids: 3, spread: .9, lean: .8, up: .2, taper: .5, sides: 4, cols: ['#7a2a6a', '#d060b0'] }, { sway: 1 });
def('fan', 'corals', 'Sea fan', 34, 14, (a, R) => { const c0 = hex('#a02a4a'), c1 = hex('#f06a8a'), W = 28, H = 34, cols = 12; for (let i = 0; i < cols; i++) { const t = i / (cols - 1) * 2 - 1, pts = Array.from({ length: 6 }, (_, k) => { const u = k / 5; return [t * W * .5 * (.25 + u * .75), 3 + u * H * (1 - Math.abs(t) * .3), Math.sin(u * 3 + i) * .6]; }); tube(a, pts, u => .35 * (1 - u * .6), u => mix(c0, c1, u), 4); }
  for (let k = 1; k < 7; k++) { const u = k / 7, pa = []; for (let i = 0; i < cols; i++) { const t = i / (cols - 1) * 2 - 1; pa.push([t * W * .5 * (.25 + u * .75), 3 + u * H * (1 - Math.abs(t) * .3), Math.sin(u * 3 + i) * .6]); } tube(a, pa, () => .12, () => mix(c0, c1, u), 3); } tube(a, [[0, 0, 0], [0, 3, 0]], () => .9, () => hex('#5a2a30'), 5); }, { sway: 1 });
def('table', 'corals', 'Table coral', 16, 16, (a, R) => { tube(a, [[0, 0, 0], [0, 6, 0], [0, 9, 0]], t => 2.4 - t, () => hex('#9a7a4a'), 7); const rings = 5, seg = 26, idx = []; for (let j = 0; j <= rings; j++) { const r = j / rings * 17, row = []; for (let i = 0; i < seg; i++) { const an = i / seg * TAU, k = 1 + (n3(Math.cos(an) * 2, 1, Math.sin(an) * 2) - .5) * .35; row.push(a.v(Math.cos(an) * r * k, 9 + j * .28 + Math.sin(an * 7) * .15 * j, Math.sin(an) * r * k, mix(hex('#b8803a'), hex('#f0d890'), j / rings))); } idx.push(row); }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) a.quad(idx[j][i], idx[j][(i + 1) % seg], idx[j + 1][(i + 1) % seg], idx[j + 1][i]); }, { dbl: 1 });
def('brain', 'corals', 'Brain coral', 9, 9, (a, R) => blob(a, 0, 4, 0, 8, 6, 7, { seg: 24, ring: 16, amp: .05, ridge: 14, rAmp: .06, flat: 1, col: (x, y, z) => mix(hex('#3a8a6a'), hex('#a8e0a0'), (Math.sin((x + z) * 18 + y * 9) + 1) * .5) }, R));
def('star', 'corals', 'Star coral', 10, 9, (a, R) => blob(a, 0, 3.5, 0, 8, 4.8, 7.4, { seg: 22, ring: 12, amp: .07, ridge: 22, rAmp: .04, flat: 1, col: (x, y, z) => mix(hex('#c06a2a'), hex('#f0b060'), (Math.sin(x * 30) * Math.sin(z * 30) + 1) * .5) }, R));
def('bubble', 'corals', 'Bubble coral', 9, 8, (a, R) => { for (let i = 0; i < 26; i++) { const an = R.rr(0, TAU), r = Math.sqrt(R.r()) * 6, h = 2 + R.rr(0, 3) * (1 - r / 8); blob(a, Math.cos(an) * r, h + 1.2, Math.sin(an) * r, 1.5, 1.6, 1.5, { seg: 8, ring: 6, amp: .04, col: (x, y) => mix(hex('#b8e0b0'), hex('#f0fff0'), y * .5 + .5) }, R); } }, { sway: 1 });
def('mushroom', 'corals', 'Mushroom coral', 7, 8, (a, R) => { for (let i = 0; i < 3; i++) { const s = a.n, c = R.pick(['#2a8a5a', '#8a3ac0', '#c03a4a']); tube(a, [[0, 0, 0], [0, 1.4, 0]], () => 1, () => hex('#5a4a40'), 6); blob(a, 0, 2, 0, 3.6, 1.1, 3.6, { seg: 16, ring: 6, amp: .12, ridge: 10, rAmp: .08, col: (x, y, z) => mix(hex(c), hex('#ffffff'), Math.max(0, y) * .25 + n3(x * 4, 0, z * 4) * .2) }, R); a.xf(s, { x: R.rr(-5, 5), z: R.rr(-5, 5), s: R.rr(.6, 1.1) }); } });
def('duster', 'corals', 'Feather duster worm', 14, 6, (a, R) => { for (let i = 0; i < 4; i++) { const s = a.n, c0 = hex(R.pick(['#f0a02a', '#d04a8a', '#e8e0d0'])); tube(a, [[0, 0, 0], [0, 4, 0], [.3, 8, 0]], () => .8, () => hex('#c8b898'), 6);
  for (let k = 0; k < 16; k++) { const an = k / 16 * TAU, p = [[0, 8, 0], [Math.cos(an) * 3, 9.5, Math.sin(an) * 3], [Math.cos(an) * 4.8, 7.4, Math.sin(an) * 4.8]]; ribbon(a, p, t => 1.2 * (1 - t * .6), t => mix(c0, hex('#ffffff'), t * .5), an + 1.57); } a.xf(s, { x: R.rr(-4, 4), z: R.rr(-4, 4), s: R.rr(.6, 1.1) }); } }, { sway: 1 });
def('zoa', 'corals', 'Zoanthid colony', 5, 9, (a, R) => { const c = hex(R.pick(['#40d060', '#f08a20', '#d03a7a'])), ce = hex('#f0ff60'); for (let i = 0; i < 26; i++) { const an = R.rr(0, TAU), r = Math.sqrt(R.r()) * 7.5, s = a.n; tube(a, [[0, 0, 0], [0, 1.2, 0]], () => .5, () => hex('#5a4a3a'), 5); blob(a, 0, 1.6, 0, 1.3, .5, 1.3, { seg: 10, ring: 4, amp: .04, col: (x, y, z) => mix(c, ce, 1 - Math.hypot(x, z) * 1.6) }, R); a.xf(s, { x: Math.cos(an) * r, z: Math.sin(an) * r, y: 0 }); } }, { sway: 1 });
def('barrel', 'corals', 'Barrel sponge', 20, 10, (a, R) => lathe(a, [[5, 0], [7, 4], [8, 12], [7.6, 18], [6.6, 20], [5.2, 19], [5.2, 18], [6.2, 12], [5.4, 3], [2, 0]], 16, (t, an) => mix(hex('#8a4a2a'), hex('#c88a5a'), n3(an * 3, t * 5, 3)), R, .45));
def('tubesponge', 'corals', 'Tube sponges', 28, 10, (a, R) => { for (let i = 0; i < 6; i++) { const s = a.n, h = R.rr(12, 28), c = hex(R.pick(['#c03a8a', '#e8a02a', '#7a3ac0'])); lathe(a, [[1.6, 0], [2.4, h * .3], [2.2, h * .8], [2.5, h], [1.5, h - .4], [1.5, h * .4], [1, 0]], 10, (t) => mix(c, hex('#ffffff'), t * .2), R, .2); a.xf(s, { x: R.rr(-5, 5), z: R.rr(-5, 5), rx: R.rr(-.15, .15), rz: R.rr(-.15, .15) }); } });
def('anemone', 'corals', 'Sea anemone', 14, 9, (a, R) => { const c = hex(R.pick(['#e0603a', '#c04a9a', '#9ac03a', '#e8d070'])), tip = hex(R.pick(['#ffffff', '#ffd0f0', '#ff8aa0'])); tube(a, [[0, 0, 0], [0, 3, 0], [0, 6, 0]], t => 3.6 - t, () => hex('#a05a40'), 8);
  for (let k = 0; k < 70; k++) { const an = R.rr(0, TAU), r = Math.sqrt(R.r()) * 6.8, L = R.rr(6, 10); tube(a, [[Math.cos(an) * r, 5.5, Math.sin(an) * r], [Math.cos(an) * (r + 1.4), 5.5 + L * .5, Math.sin(an) * (r + 1.4)], [Math.cos(an) * (r + 2.4), 5.5 + L * .95, Math.sin(an) * (r + 2.4)]], t => .55 * (1 - t * .7), t => mix(c, tip, t * t), 4); } }, { sway: 1 });
def('carpet', 'corals', 'Carpet anemone', 5, 18, (a, R) => { const c = hex('#7aa03a'); blob(a, 0, 1, 0, 15, 2, 15, { seg: 26, ring: 8, amp: .18, f: 2.5, flat: 1, col: (x, y, z) => mix(c, hex('#d8e090'), n3(x * 6, 0, z * 6)) }, R);
  for (let k = 0; k < 140; k++) { const an = R.rr(0, TAU), r = Math.sqrt(R.r()) * 13; tube(a, [[Math.cos(an) * r, 2, Math.sin(an) * r], [Math.cos(an) * r, 3.4, Math.sin(an) * r + .3]], () => .35, t => mix(c, hex('#ffd0e0'), t), 3); } }, { sway: 1 });
def('pillar', 'corals', 'Pillar coral', 30, 10, (a, R) => { for (let i = 0; i < 5; i++) { const s = a.n, h = R.rr(14, 30); lathe(a, [[2.8, 0], [3.2, h * .4], [3, h * .9], [1.6, h + 1], [0, h + 1.2]], 10, t => mix(hex('#8a8a60'), hex('#d8d8a0'), t), R, .3); a.xf(s, { x: R.rr(-6, 6), z: R.rr(-6, 6) }); } });
// ---- props
def('bubbler', 'props', 'Air stone bubbler', 3, 5, (a, R) => lathe(a, [[3.6, 0], [3.6, 1.4], [2, 2.4], [0, 2.6]], 14, () => hex('#c8c4b8'), R, .1), { bubbler: 1 });
def('conch', 'props', 'Conch shell', 11, 8, (a, R) => { const pts = Array.from({ length: 28 }, (_, i) => { const t = i / 27, r = 5.4 * (1 - t * .85), an = t * 3.4 * TAU; return [Math.cos(an) * r * .7, 2 + t * 9, Math.sin(an) * r * .7]; }); tube(a, pts, t => 2.6 * (1 - t * .9) + .3, t => mix(hex('#e8c8a0'), hex('#f8ece0'), Math.sin(t * 20) * .5 + .5), 8); a.xf(0, { rz: 1.2, y: 3 }); });
def('amphora', 'props', 'Clay amphora', 30, 10, (a, R) => { const s = a.n; lathe(a, [[0, 0], [3, .2], [6.5, 6], [8, 14], [6.8, 22], [3.4, 26], [3, 29], [3.8, 30.5], [3.2, 31.2]], 16, (t, an) => mix(hex('#a0502a'), hex('#d08a50'), n3(an * 2, t * 6, 4) * .8 + (Math.sin(t * 40) > .8 ? .2 : 0)), R, .1);
  for (const sg of [-1, 1]) tube(a, [[sg * 3.4, 29, 0], [sg * 8, 25, 0], [sg * 8.6, 20, 0], [sg * 7, 16, 0]], () => .6, () => hex('#9a4a24'), 5); a.xf(s, { rz: R.rr(-.6, .6) + 1.2, y: 8, ry: R.rr(0, TAU) }); });
def('column', 'props', 'Ruined column', 42, 10, (a, R) => lathe(a, [[8, 0], [8, 3], [6.2, 4], [6, 20], [6, 36], [6.8, 40 + R.rr(-3, 0)], [4, 44], [3, 40]], 16, (t, an) => mix(hex('#8c8a80'), hex('#cac6b6'), n3(an * 3 + Math.floor(an * 2.5 / TAU * 8) * 7, t * 3, 5)) , R, .22));
def('pipe', 'props', 'Clay pipe', 12, 10, (a, R) => { const s = a.n; lathe(a, [[4, 0], [4.2, 1], [4.2, 15], [4.9, 16], [3.2, 16], [3.2, 15], [3.2, 1], [3.4, 0]], 14, () => hex('#b86a3a'), R, .06); a.xf(s, { rz: Math.PI / 2, y: 4.2, x: -8 }); });
def('ship', 'props', 'Shipwreck hull', 34, 32, (a, R) => { const cols = [hex('#4a3626'), hex('#7a5a3a')]; for (let i = 0; i < 9; i++) { const t = i / 8 * 2 - 1, x = t * 22, h = 10 + (1 - t * t) * 12, s = a.n; tube(a, [[x, 0, -9 * (1 - t * t * .4)], [x, h * .6, -12 * (1 - t * t * .3)], [x, h, -11 * (1 - t * t * .3)]], () => .9, () => mix(cols[0], cols[1], R.r()), 4); tube(a, [[x, 0, 9 * (1 - t * t * .4)], [x, h * .6, 12 * (1 - t * t * .3)], [x, h, 11 * (1 - t * t * .3)]], () => .9, () => mix(cols[0], cols[1], R.r()), 4); }
  tube(a, [[-6, 0, 0], [-6, 40, 1], [-5, 48, 2]], t => 1.2 - t * .5, () => cols[0], 6); a.xf(0, { rz: .12 }); });
def('treasure', 'props', 'Treasure chest', 16, 10, (a, R) => { const w = 12, d = 7, h = 7; const box = (x0, y0, z0, x1, y1, z1, c) => { const v = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].map(p => a.v(p[0], p[1], p[2], c)); [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]].forEach(q => a.quad(v[q[0]], v[q[1]], v[q[2]], v[q[3]])); };
  box(-w, 0, -d, w, h, d, hex('#6a4426')); box(-w - .3, h, -d - .3, w + .3, h + 3, d + .3, hex('#7a5230')); box(-1.2, h - 1, d, 1.2, h + 1.5, d + .6, hex('#d4a82a')); for (let i = 0; i < 14; i++) blob(a, R.rr(-w, w), h + 3.2, R.rr(-d, d), 1.3, .5, 1.3, { seg: 6, ring: 3, amp: 0, col: () => hex(R.pick(['#e8c030', '#f0d870', '#d8a020'])) }, R); a.xf(0, { ry: .3, rx: -.1, x: 0 }); });
def('skull', 'props', 'Sunken skull', 9, 6, (a, R) => { blob(a, 0, 4.4, 0, 4.2, 4, 4.4, { seg: 14, ring: 10, amp: .05, col: (x, y) => mix(hex('#c8c0a8'), hex('#eee8d4'), y * .5 + .5) }, R); blob(a, 0, 1.6, 1.2, 2.6, 1.6, 2.6, { seg: 10, ring: 6, amp: .05, col: () => hex('#d6cfb8') }, R); for (const sg of [-1, 1]) blob(a, sg * 1.6, 4.8, 3.4, 1, 1.1, .8, { seg: 8, ring: 6, amp: 0, col: () => hex('#1a1612') }, R); });

// ---- trees of flooded forests, swamps, mangroves and river banks (bottoms with roots; tops run out of sight)
const BARK = { oak: ['#3e2e22', '#7a6450'], cyp: ['#5a3a2c', '#9a7258'], mang: ['#3a2a1e', '#6e5238'], pale: ['#6a5c4c', '#b0a08a'] };
function rootArc(a, R, x0, z0, ang, y0, reach, drop, rad, cols, sides = 7) {   // a buttress / prop root: leaves the trunk, arcs out, dives into the ground
  const n = 11, pts = Array.from({ length: n }, (_, i) => { const t = i / (n - 1), r = x0 + reach * Math.pow(t, .8), w = (n3(t * 5 + ang, 3, 7) - .5) * reach * .22; return [Math.cos(ang) * r - Math.sin(ang) * w + z0 * 0, y0 * (1 - t) ** 1.7 + (t > .8 ? -drop * (t - .8) * 5 : 0) + (n3(t * 6, ang, 1) - .5) * 1.4, Math.sin(ang) * r + Math.cos(ang) * w]; });
  tube(a, pts.map(p => [p[0] + x0 * 0, p[1], p[2]]), t => rad * (1 - t * .78) * (1 + (n3(t * 8 + ang, 1, 2) - .5) * .5), t => mix(cols[0], cols[1], .25 + n3(t * 6, ang, 4) * .7), sides);
}
function trunkBody(a, R, H, r0, r1, cols, o = {}) {
  const n = 18, lean = o.lean || 0, ph = R.rr(0, 9), pts = Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [Math.sin(t * 3 + ph) * H * .012 + lean * t * t * H, -6 + t * (H + 6), Math.cos(t * 2.4 + ph) * H * .012]; });
  tube(a, pts, t => (r0 + (r1 - r0) * Math.pow(t, .6)) * (1 + (n3(t * 12, ph, 1) - .5) * .16) * (1 + .5 * Math.pow(1 - t, 6)), t => mix(cols[0], cols[1], .2 + .8 * n3(t * 30 + ph, ph * 2, 5)), o.sides || 14);
  return pts;
}
def('trunk', 'wood', 'Giant tree trunk (buttress roots)', 420, 34, (a, R) => {
  const cols = BARK.oak.map(hex); trunkBody(a, R, 420, 17, 12, cols, { sides: 14 });
  const k = 7 + (R.r() * 3 | 0); for (let i = 0; i < k; i++) rootArc(a, R, 8, 0, i / k * TAU + R.rr(-.25, .25), R.rr(26, 48), R.rr(34, 66), 6, R.rr(5, 8), cols, 8);
  for (let i = 0; i < 5; i++) rootArc(a, R, 12, 0, R.rr(0, TAU), R.rr(6, 14), R.rr(30, 50), 3, R.rr(1.6, 2.6), cols, 6);
}, { tall: 1 });
def('cyptrunk', 'wood', 'Bald cypress trunk (flared base)', 380, 36, (a, R) => {
  const cols = BARK.cyp.map(hex), pr = []; for (let j = 0; j <= 16; j++) { const t = j / 16; pr.push([(13 + 24 * Math.pow(1 - t, 3.2)) * (1 + .12 * Math.sin(t * 40)), t * 380 - 6]); }
  lathe(a, pr, 22, (t, an) => mix(cols[0], cols[1], .2 + .8 * Math.abs(Math.sin(an * 5 + n3(an * 2, t * 8, 3) * 3))), R, .22);
  for (let i = 0; i < 6; i++) rootArc(a, R, 22, 0, R.rr(0, TAU), R.rr(8, 14), R.rr(26, 48), 4, R.rr(2, 3.4), cols, 6);
}, { tall: 1 });
def('mangrove', 'wood', 'Mangrove tree (prop roots)', 200, 40, (a, R) => {
  const cols = BARK.mang.map(hex); trunkBody(a, R, 200, 7.5, 6, cols, { lean: R.rr(-.1, .1), sides: 10 }).length;
  const k = 11; for (let i = 0; i < k; i++) { const ang = i / k * TAU + R.rr(-.3, .3), h0 = R.rr(30, 70), reach = R.rr(26, 60), pts = Array.from({ length: 12 }, (_, j) => { const t = j / 11, r = 3 + reach * Math.pow(t, .7); return [Math.cos(ang) * r, h0 * Math.pow(1 - t, 1.4) + (n3(t * 7, ang, 2) - .5) * 3 - (t > .85 ? 3 : 0), Math.sin(ang) * r]; });
    tube(a, pts, t => 2.2 * (1 - t * .65) + .4, t => mix(cols[0], cols[1], .2 + n3(t * 7, ang, 6) * .7), 6); }
  for (let i = 0; i < 6; i++) { const x = R.rr(-8, 8), z = R.rr(-8, 8), y0 = R.rr(90, 160), L = y0 + 3; tube(a, [[x, y0, z], [x + R.rr(-2, 2), y0 * .6, z + R.rr(-2, 2)], [x + R.rr(-3, 3), -2, z + R.rr(-3, 3)]], t => .35 + t * .2, t => mix(cols[1], cols[0], t), 4); }
}, { tall: 1 });
def('cypknees', 'wood', 'Cypress knees', 22, 22, (a, R) => {
  const cols = BARK.cyp.map(hex), n = 7 + (R.r() * 5 | 0); for (let i = 0; i < n; i++) { const x = R.rr(-18, 18), z = R.rr(-18, 18), h = R.rr(7, 24), r = R.rr(1.8, 4.2); tube(a, [[x, -2, z], [x + R.rr(-1, 1), h * .45, z + R.rr(-1, 1)], [x + R.rr(-1.2, 1.2), h * .9, z + R.rr(-1.2, 1.2)], [x, h, z]], t => r * (1 - t * .55) * (t > .94 ? .6 : 1), t => mix(cols[0], cols[1], .3 + .6 * t), 7); }
});
def('pneumato', 'wood', 'Mangrove breathing roots', 14, 22, (a, R) => {
  const cols = BARK.mang.map(hex), n = 40; for (let i = 0; i < n; i++) { const an = R.rr(0, TAU), r = Math.sqrt(R.r()) * 22, x = Math.cos(an) * r, z = Math.sin(an) * r, h = R.rr(5, 15); tube(a, [[x, -1, z], [x + R.rr(-.5, .5), h * .5, z + R.rr(-.5, .5)], [x + R.rr(-.8, .8), h, z + R.rr(-.8, .8)]], t => .45 * (1 - t * .45), t => mix(cols[0], cols[1], t), 4); }
});
def('reeds', 'plants', 'Reeds / bulrush', 70, 12, (a, R) => grass(a, R, { n: 34, h: [45, 85], w: .9, spread: 9, bend: .18, cols: ['#5a7a32', '#b4c466'], wob: 1, seg: 8, taper: 5 }), { sway: 1 });
def('swampgrass', 'plants', 'Swamp sedge', 34, 12, (a, R) => grass(a, R, { n: 60, h: [18, 40], w: .7, spread: 10, bend: .55, cols: ['#3f6a2a', '#98b84a'], wob: 1.4, seg: 7, taper: 5 }), { sway: 1 });
def('mangleaf', 'plants', 'Mangrove propagules', 38, 8, (a, R) => stems(a, R, { n: 6, h: 36, leaf: [3.4, 1.4], pairs: 10, spread: 5, cols: ['#3a6a2a', '#8ab84a'] }), { sway: 1 });
// aliases used by older habitats / spec text
P.pebblebed = P.pebbles;
A.procKeys = Object.keys(P);
A.geo = { Acc, Rng, tube, ribbon, blob, lathe, hex, mix, jit, n3, curve, TAU };
/** build raw geometry for an item. returns {p,c,i,dbl} */
A.buildProc = (key, seed = 1) => { const it = P[key]; if (!it) return null; const a = new Acc(), R = new Rng(seed); it.f(a, R); return { p: a.p, c: a.c, i: a.i, dbl: !!(it.sway || it.dbl || it.cat === 'plants' || it.cat === 'corals') }; };
})();
