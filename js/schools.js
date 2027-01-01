/* Mass schools: thousands of fish drawn with InstancedMesh (one draw call per mesh part), tail wag done in the vertex shader,
   steering with a hashed spatial grid and staggered updates. This is the same recipe big fish-sim demos use ("you have to instance them"). */
(function () {
const A = window.AQ, T3 = THREE, TAU = Math.PI * 2, clamp = A.clamp, rr = (a, b) => a + Math.random() * (b - a);
const hexc = h => { const c = new T3.Color(h); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/* ---- built-in low-poly schooling fish (~350 triangles) ---- */
const LF = {
  minnow: { label: 'Silver minnow', len: 8, h: .13, w: .075, top: '#6f8a86', bel: '#e8f0ee', stripe: '#b8d0d0', tail: .16, fork: 1, df: .07, fin: '#c9d6d6', sp: 1.5 },
  tetra: { label: 'Neon tetra', len: 4, h: .13, w: .07, top: '#2a5a8a', bel: '#e8e4e0', stripe: '#3ad8ff', tail: .13, fork: 1, df: .06, fin: '#e04a3a', sp: 1.5 },
  anthias: { label: 'Orange anthias', len: 9, h: .15, w: .075, top: '#ff7a2a', bel: '#ffb27a', stripe: '#ff5a8a', tail: .2, fork: 1, df: .11, fin: '#ff8a3a', sp: 1.3 },
  damsel: { label: 'Blue damsel', len: 7, h: .24, w: .09, top: '#1a5ad8', bel: '#4a9aff', stripe: null, tail: .14, fork: 0, df: .1, fin: '#2a6af0', sp: 1.2 },
  tang: { label: 'Yellow tang', len: 14, h: .27, w: .08, top: '#ffd81a', bel: '#ffea4a', stripe: null, tail: .15, fork: 0, df: .1, fin: '#ffe83a', sp: 1.1 },
  bluetang: { label: 'Blue tang', len: 18, h: .27, w: .08, top: '#1f4fe0', bel: '#2a78ff', stripe: '#101a40', tail: .16, fork: 0, df: .1, fin: '#ffd81a', sp: 1.1 },
  bream: { label: 'Golden bream', len: 22, h: .25, w: .09, top: '#8a6a28', bel: '#e8d08a', stripe: null, tail: .17, fork: 1, df: .1, fin: '#b88a30', sp: 1 },
  tuna: { label: 'Bluefin tuna', len: 60, h: .17, w: .13, top: '#1c3550', bel: '#d8e0e4', stripe: '#6a8aa4', tail: .26, fork: 1, df: .08, fin: '#34506a', sp: 1.6 },
  koi: { label: 'Koi', len: 35, h: .16, w: .11, top: '#f2f0ea', bel: '#faf8f2', stripe: '#ff5a1a', tail: .17, fork: 0, df: .05, fin: '#ffffff', sp: .6, patch: ['#ff5a1a', '#1a1a1a', '#ffb02a'] },
  sardine: { label: 'Sardines (bait ball)', len: 7, h: .15, w: .07, top: '#2d4f6e', bel: '#eef2f4', stripe: '#9fc0d8', tail: .2, fork: 1, df: .08, fin: '#8aa4b6', sp: 1.9 },
  pilot: { label: 'Pilot fish (striped)', len: 14, h: .16, w: .08, top: '#1b1f26', bel: '#e8e8e4', stripe: '#0c0c10', tail: .2, fork: 1, df: .1, fin: '#2a2a30', sp: 1.5 },
  silverside: { label: 'Sardine ball', len: 12, h: .15, w: .08, top: '#3a5a7a', bel: '#f2f4f6', stripe: '#c8d8e8', tail: .18, fork: 1, df: .08, fin: '#9ab0c0', sp: 1.7 },
};
A.LOWFISH = LF;
/* schools are drawn with the detailed Fish Kit models (their light level of detail); the simple shapes above only stand in when a model cannot load */
const KIT = { minnow: 'motsugo', tetra: 'neontetra', anthias: 'akanehanagoi', damsel: 'rurisuzume', tang: 'kiirohagi', bluetang: 'nanyouhagi', bream: 'madai', tuna: 'buri', koi: 'koi_kohaku', sardine: 'maiwashi', pilot: 'shimaaji', silverside: 'kibinago' };
A.SCHOOL_KIT = KIT;
async function kitModel(id) {
  const K = window.AQFishKit; if (!K || !K.swimMaterial || !A.FishKit) return null;
  try { if (!K.photoAsset(id)) A.FishKit.dispose(await A.FishKit.create(id, 10)); } catch (e) { return null; }
  return K.photoAsset(id) || null;
}
/* the kit's own swimming shader, drawn instanced, with the tank's water light and a tint per fish */
function kitMat(a) {
  const { material: m, uniforms: u } = window.AQFishKit.swimMaterial(a, true), swim = m.onBeforeCompile;
  A.patch(m); const water = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    swim(s); water(s);
    /* only the tail beat differs from fish to fish; the rest are constants, which keeps within the graphics card's input limit */
    s.vertexShader = s.vertexShader.replace('attribute vec4 iSwim, iNeck, iFlut;', 'attribute vec4 iSwim;const vec4 iNeck=vec4(0.,.23,.43,0.),iFlut=vec4(0.);').replace('attribute vec3 iMisc;', 'const vec3 iMisc=vec3(1.,0.,0.);');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aTint;varying vec3 vTn;')
      .replace('#include <project_vertex>', 'vTn=aTint;\n#include <project_vertex>')
      .replace('vW=(modelMatrix*vec4(transformed,1.)).xyz;', 'vW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTn;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vTn;');
  };
  m.customProgramCacheKey = () => 'aqkitschool';
  return { m, u };
}
function lowFish(kind, hi) {
  const K = LF[kind] || LF.minnow, pos = [], col = [], idx = [], R = hi ? 56 : 15, S = hi ? 26 : 9, top = hexc(K.top), bel = hexc(K.bel), st = K.stripe ? hexc(K.stripe) : null, fin = hexc(K.fin), P = K.patch ? K.patch.map(hexc) : null;
  const prof = t => { const s = Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), .62)), .75); return .07 + .93 * s; };
  for (let i = 0; i <= R; i++) {
    const t = i / R, z = .5 - t * .86, f = i === 0 ? 0 : prof(t);
    for (let k = 0; k < S; k++) {
      const a = k / S * TAU, y = Math.sin(a) * K.h * f, x = Math.cos(a) * K.w * f; pos.push(x, y, z);
      const u = Math.sin(a) * .5 + .5; let c = mixc(bel, top, Math.pow(u, .8));
      if (st && Math.abs(Math.sin(a)) < .3 && t > .22 && t < .92) c = st; else if (kind === 'bluetang' && t > .35 && t < .75 && Math.abs(Math.sin(a)) < .55) c = st;
      if (P) { const n = Math.sin(t * 17 + k * 1.3) + Math.sin(t * 7.3 - k * 2.1); if (n > .7 && u > .45) c = P[(Math.floor(t * 9) + k) % P.length]; }
      if (i < 3) c = mixc(c, bel, .3); col.push(c[0], c[1], c[2]);
    }
  }
  for (let i = 0; i < R; i++) for (let k = 0; k < S; k++) { const a = i * S + k, b = i * S + (k + 1) % S, c = (i + 1) * S + k, d = (i + 1) * S + (k + 1) % S; idx.push(a, c, b, b, c, d); }
  const tri = (a, b, c, cc) => { const n = pos.length / 3; for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); col.push(cc[0], cc[1], cc[2]); } idx.push(n, n + 1, n + 2); };
  const zt = -.355, tl = K.tail, base = K.h * prof(1);
  tri([0, base * .6, zt], [0, tl, -.5], [0, K.fork ? 0 : base * .1, K.fork ? -.43 : -.46], fin); tri([0, -base * .6, zt], [0, K.fork ? 0 : -base * .1, K.fork ? -.43 : -.46], [0, -tl, -.5], fin);
  tri([0, K.h * prof(.3), .17], [0, K.h * prof(.3) + K.df, -.06], [0, K.h * prof(.62), -.2], fin); tri([0, -K.h * prof(.55), -.05], [0, -K.h * prof(.55) - K.df * .6, -.18], [0, -K.h * prof(.7), -.24], fin);
  for (const sx of [-1, 1]) tri([sx * K.w * .75, -K.h * .25, .22], [sx * K.w * 2.2, -K.h * .55, .12], [sx * K.w * .75, -K.h * .4, .08], fin);
  if (hi) { // detail pass: curved ray-fins, eyes, gill line
    const strip = (A_, B_, ca, cb) => { const n = pos.length / 3; for (let i = 0; i < A_.length; i++) { pos.push(...A_[i], ...B_[i]); col.push(...ca, ...cb); } for (let i = 0; i < A_.length - 1; i++) { const a = n + i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, c, b, d); } };
    const lt = mixc(fin, [1, 1, 1], .35), N = 12;
    { const A_ = [], B_ = []; for (let i = 0; i <= N; i++) { const t = .26 + .4 * i / N, z = .5 - t * .86, s = Math.sin(Math.PI * i / N); A_.push([0, K.h * prof(t), z]); B_.push([0, K.h * prof(t) + K.df * (.35 + .65 * s) * (1 - .3 * i / N), z - .02 * i / N]); } strip(A_, B_, fin, lt); }
    { const A_ = [], B_ = []; for (let i = 0; i <= 8; i++) { const t = .56 + .22 * i / 8, z = .5 - t * .86, s = Math.sin(Math.PI * i / 8); A_.push([0, -K.h * prof(t), z]); B_.push([0, -K.h * prof(t) - K.df * .55 * (.4 + .6 * s), z - .015 * i / 8]); } strip(A_, B_, fin, lt); }
    { const A_ = [], B_ = [], M = 14; for (let i = 0; i <= M; i++) { const u = i / M * 2 - 1, y0 = u * base * .55, spread = K.fork ? .5 - .07 * (1 - Math.abs(u)) * 1.6 : .5 - .03 * (1 - u * u); A_.push([0, y0, zt]); B_.push([0, u * tl * 1.15, -spread - (K.fork ? 0 : .02 * (1 - u * u))]); } strip(A_, B_, fin, lt); }
    for (const sx of [-1, 1]) { const A_ = [], B_ = []; for (let i = 0; i <= 5; i++) { const u = i / 5; A_.push([sx * K.w * .8, -K.h * (.22 + .08 * u), .22 - .05 * u]); B_.push([sx * K.w * (1.8 + .8 * Math.sin(Math.PI * u)), -K.h * (.5 + .1 * u), .1 - .09 * u]); } strip(A_, B_, fin, lt); }
    const dk = [.04, .04, .05], wh = [.95, .95, .9], sph = (cx, cy, cz, r, c) => { const n0 = pos.length / 3, LA = 5, LO = 8; for (let a = 0; a <= LA; a++) for (let b = 0; b < LO; b++) { const th = a / LA * Math.PI, ph = b / LO * TAU; pos.push(cx + r * Math.sin(th) * Math.cos(ph), cy + r * Math.cos(th), cz + r * Math.sin(th) * Math.sin(ph)); col.push(...(a === 0 || a === 1 ? dk : c)); } for (let a = 0; a < LA; a++) for (let b = 0; b < LO; b++) { const i0 = n0 + a * LO + b, i1 = n0 + a * LO + (b + 1) % LO, i2 = n0 + (a + 1) * LO + b, i3 = n0 + (a + 1) * LO + (b + 1) % LO; idx.push(i0, i2, i1, i1, i2, i3); } };
    for (const sx of [-1, 1]) { const t = .1, f = prof(t); sph(sx * K.w * f * .92, K.h * f * .22, .5 - t * .86, Math.max(.012, K.h * .1), wh); }
  }
  return A.toGeo({ p: pos, c: col, i: idx });
}
A.lowFish = lowFish;
/* ---- instanced material: caustics/fog from patch(), plus per-instance wag + tint ---- */
function instMat(src, vcol) {
  const m = new T3.MeshStandardMaterial({ color: src.color ? src.color.clone() : new T3.Color(1, 1, 1), map: src.map || null, roughness: src.roughness == null ? .45 : src.roughness, metalness: Math.min(.25, src.metalness || 0), vertexColors: !!vcol, side: T3.DoubleSide, transparent: !!src.transparent, opacity: src.opacity == null ? 1 : src.opacity, alphaMap: src.alphaMap || null, alphaTest: src.alphaTest || 0 });
  A.patch(m); const prev = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    prev(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPh;attribute float aSp;attribute vec3 aTint;varying vec3 vTn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{float zz=clamp(.42-position.z,0.,1.);float ww=sin(uT*(4.+aSp*9.)+aPh-position.z*6.);transformed.x+=ww*zz*zz*(.05+.1*aSp);transformed.z-=abs(ww)*zz*zz*.01;vTn=aTint;}')
      .replace('vW=(modelMatrix*vec4(transformed,1.)).xyz;', 'vW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTn;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vTn;');
  };
  m.customProgramCacheKey = () => 'aqinst' + (vcol ? 1 : 0);
  return m;
}
/* ---- group ---- */
class Schools {
  constructor(app) { this.app = app; this.groups = []; this.root = new T3.Group(); app.scene.sc.add(this.root); this.frame = 0; this.t = 0; this.maxTris = Math.min(innerWidth, innerHeight) < 600 ? 1.4e6 : 2.4e6; this.hc = new Int32Array(4097); this.order = new Int32Array(1); this.hh = new Int32Array(1); }
  get tank() { return this.app.tank; }
  async parts(spec, n = 100) {
    const key = /^[lh]f:/.test(spec) ? KIT[spec.slice(3)] : spec, a = key && await kitModel(key);
    if (a) {
      const src = n <= 40 ? a.hi : a.lo || a.hi, geo = src.clone(), km = kitMat(a), it = this.app.lib.fishItem(key), low = /^[lh]f:/.test(spec) ? LF[spec.slice(3)] : null;
      const env = a.swim.env || [.02, -.08, .16], L = a.swim.length, k = a.swim.rigid ? a.swim.rigidBend || 0 : 1;
      return { geos: [{ geo, mat: km.m }], tris: (geo.index ? geo.index.count : geo.attributes.position.count) / 3, len: low ? low.len : it.prof.len, sp: low ? low.sp : it.prof.cruise || 1, label: low ? low.label : it.label,
        kit: { u: km.u, ik: 1 / L, off: .47 * L - a.swim.snout, amp: k / (a.swim.amp * (env[0] + env[1] + env[2])) } };
    }
    if (spec.startsWith('hf:')) { const g = lowFish(spec.slice(3), true); return { geos: [{ geo: g, mat: instMat({ roughness: .3, metalness: .15 }, true) }], tris: g.index.count / 3, len: LF[spec.slice(3)].len, sp: LF[spec.slice(3)].sp }; }
    if (spec.startsWith('lf:')) { const g = lowFish(spec.slice(3)); return { geos: [{ geo: g, mat: instMat({ roughness: .4 }, true) }], tris: g.index.count / 3, len: LF[spec.slice(3)].len, sp: LF[spec.slice(3)].sp }; }
    const it = this.app.lib.fishItem(spec); if (!it) return null; const v = await this.app.lib.fish(it); v.root.updateMatrixWorld(true);
    const list = []; v.root.traverse(o => { if (o.isMesh) { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); for (const k of ['skinIndex', 'skinWeight']) g.deleteAttribute(k); list.push({ geo: g, src: o.material }); } });
    if (!list.length) return null; const bb = new T3.Box3(); for (const l of list) { l.geo.computeBoundingBox(); bb.union(l.geo.boundingBox); }
    const sz = bb.getSize(new T3.Vector3()), c = bb.getCenter(new T3.Vector3()), L = sz.z >= Math.max(sz.x, sz.y) * .5 ? sz.z : Math.max(sz.x, sz.y, sz.z), k = 1 / Math.max(1e-4, L), M = new T3.Matrix4().makeScale(k, k, k).multiply(new T3.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
    let tris = 0; for (const l of list) { l.geo.applyMatrix4(M); tris += (l.geo.index ? l.geo.index.count : l.geo.attributes.position.count) / 3; l.mat = instMat(l.src, !!l.geo.attributes.color && l.src.vertexColors); }
    return { geos: list, tris, len: it.prof.len, sp: it.prof.cruise || 1, label: it.label };
  }
  /** add a school. spec = 'lf:minnow' or a fish model id */
  async add(spec, n, o = {}) {
    const P = await this.parts(spec, n); if (!P) return null; const t = this.tank, capN = Math.max(10, Math.floor(this.maxTris / Math.max(50, P.tris) - this.groups.reduce((s, g) => s + g.n * g.tris, 0) / Math.max(50, P.tris)));
    o.want = n; n = Math.max(1, Math.min(n | 0, capN)); const baseLen = o.baseLen || A.capLen(P.len * this.app.S.fishScale, t);
    const sizeScale = o.sizeScale == null ? (o.len ? clamp(o.len / Math.max(baseLen, 0.01), 0.025, 2.5) : 0.08) : clamp(o.sizeScale, 0.025, 2.5);
    const lenCm = o.len || Math.max(0.65, baseLen * sizeScale);
    const g = { spec, n, tris: P.tris, len: lenCm, baseLen, sourceLen: P.len, sizeScale, cruise: P.sp, zone: o.zone || [.12, .9], parts: [], sz: new Float32Array(n).map(() => rr(.94, 1.06)), pos: new Float32Array(n * 3), vel: new Float32Array(n * 3), spd: new Float32Array(n), dead: new Float32Array(n), sd: new Float32Array(n * 3), mat: new Float32Array(n * 16), ph: new Float32Array(n), sp: new Float32Array(n), tint: new Float32Array(n * 3), perc: lenCm * 3.2, label: P.label || (LF[spec.slice(3)] || {}).label || spec, tintHex: o.tint || '#ffffff', hue: o.hue == null ? .08 : o.hue };
    const ia = new T3.InstancedBufferAttribute(g.mat, 16); ia.setUsage(T3.DynamicDrawUsage); const pa = new T3.InstancedBufferAttribute(g.ph, 1), sa = new T3.InstancedBufferAttribute(g.sp, 1); sa.setUsage(T3.DynamicDrawUsage); const ta = new T3.InstancedBufferAttribute(g.tint, 3);
    g.ia = ia; g.sa = sa;
    if (P.kit) {
      const at = (size, fill) => { const a = new T3.InstancedBufferAttribute(new Float32Array(n * size), size); for (let i = 0; i < n; i++) a.array.set(fill, i * size); return a; };
      g.kit = P.kit; g.sw = at(4, [0, 1, 0, 0]); g.sw.setUsage(T3.DynamicDrawUsage); g.beat = new Float32Array(n).map(() => rr(0, 10));
      for (const p of P.geos) p.geo.setAttribute('iSwim', g.sw);
    }
    for (let i = 0; i < n; i++) { this.spawn(g, i); g.ph[i] = rr(0, TAU); g.spd[i] = rr(.8, 1.25); g.sd[i * 3] = rr(0, 100); g.sd[i * 3 + 1] = rr(0, 100); g.sd[i * 3 + 2] = rr(0, 100); const tc = new T3.Color(g.tintHex), hsl = {}; tc.getHSL(hsl); tc.setHSL((hsl.h + rr(-g.hue, g.hue) + 1) % 1, clamp(hsl.s + rr(-.05, .05), 0, 1), clamp(hsl.l * rr(.85, 1.12), 0, 1)); if (g.tintHex === '#ffffff') { const k = rr(.85, 1.1); tc.setRGB(k, k * rr(.95, 1.05), k * rr(.95, 1.05)); } g.tint[i * 3] = tc.r; g.tint[i * 3 + 1] = tc.g; g.tint[i * 3 + 2] = tc.b; }
    for (const p of P.geos) { const geo = p.geo; geo.setAttribute('aPh', pa); geo.setAttribute('aSp', sa); geo.setAttribute('aTint', ta); const im = new T3.InstancedMesh(geo, p.mat, n); im.instanceMatrix = ia; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; this.root.add(im); g.parts.push(im); }
    this.groups.push(g); this.app.emit('schools'); if (n < (o.want || n)) this.app.toast('Capped to ' + n + ' fish to keep it smooth.'); return g;
  }
  spawn(g, i) { const t = this.tank; for (let k = 0; k < 40; k++) { const x = rr(-t.A, t.A) * .95, z = rr(-t.B, t.B) * .95, gy = t.groundY(x, z), y = gy + (t.waterY - gy) * rr(g.zone[0], g.zone[1]); if (t.inside(x, y, z, g.len * 1.5)) { g.pos[i * 3] = x; g.pos[i * 3 + 1] = y; g.pos[i * 3 + 2] = z; break; } } const a = rr(0, TAU), s = g.cruise * g.len; g.vel[i * 3] = Math.sin(a) * s; g.vel[i * 3 + 1] = 0; g.vel[i * 3 + 2] = Math.cos(a) * s; }
  /** change a group's size to exactly n fish (0 deletes it) */
  async setCount(g, n) { n = Math.max(0, n | 0); const spec = g.spec, o = { len: g.len, baseLen: g.baseLen, sourceLen: g.sourceLen, sizeScale: g.sizeScale, tint: g.tintHex, zone: g.zone }; this.remove(g); if (n > 0) return this.add(spec, n, o); this.app.emit('schools'); return null; }
  /** add (n>0) or remove (n<0) fish of a species, merging with an existing group */
  async adjust(spec, n, o = {}) { const g = this.groups.find(q => q.spec === spec); if (!g) return n > 0 ? this.add(spec, n, o) : null; return this.setCount(g, g.n + n); }
  setSize(g, scale) { if (!g) return; g.sizeScale = clamp(+scale || 0.08, 0.025, 2.5); g.len = Math.max(0.65, g.baseLen * g.sizeScale); g.perc = g.len * 3.2; }
  setFishScale(scale) { for (const g of this.groups) { g.baseLen = A.capLen(g.sourceLen * scale, this.tank); g.len = Math.max(0.65, g.baseLen * g.sizeScale); g.perc = g.len * 3.2; } }
  remove(g) { const i = this.groups.indexOf(g); if (i < 0) return; for (const im of g.parts) { this.root.remove(im); im.geometry.dispose(); im.material.dispose(); } this.groups.splice(i, 1); this.app.emit('schools'); }
  clear() { for (const g of this.groups.slice()) this.remove(g); }
  count() { return this.groups.reduce((s, g) => s + g.n, 0); }
  setTank() { for (const g of this.groups) { g.baseLen = A.capLen(g.sourceLen * (this.app.S.fishScale || 1), this.tank); g.len = Math.max(0.65, g.baseLen * g.sizeScale); g.perc = g.len * 3.2; for (let i = 0; i < g.n; i++) { const t = this.tank, x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2]; if (!t.inside(x, y, z, g.len)) this.spawn(g, i); } } }
  buildGrid(g) {
    const n = g.n, H = 4096, inv = 1 / g.perc, P = g.pos; if (!g.hh || !g.cs || !g.ord || g.hh.length !== n || g.ord.length !== n) { g.hh = new Int32Array(n); g.ord = new Int32Array(n); g.cs = new Int32Array(H + 1); } const cs = g.cs; cs.fill(0);
    for (let i = 0; i < n; i++) { const h = this.hash(Math.floor(P[i * 3] * inv), Math.floor(P[i * 3 + 1] * inv), Math.floor(P[i * 3 + 2] * inv)); g.hh[i] = h; cs[h + 1]++; }
    for (let i = 0; i < H; i++) cs[i + 1] += cs[i]; const fill = g.fill || (g.fill = new Int32Array(H)); fill.fill(0); for (let i = 0; i < n; i++) { const h = g.hh[i]; g.ord[cs[h] + fill[h]++] = i; }
  }
  hash(x, y, z) { return ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 4095; }
  steer(g, i, dt, time) {
    const t = this.tank, P = g.pos, V = g.vel, inv = 1 / g.perc, px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], r2 = g.perc * g.perc, L = g.len, cx = Math.floor(px * inv), cy = Math.floor(py * inv), cz = Math.floor(pz * inv);
    let ax = 0, ay = 0, az = 0, qx = 0, qy = 0, qz = 0, sx = 0, sy = 0, sz = 0, nn = 0; const sep2 = (L * 1.3) * (L * 1.3), cs = g.cs, ord = g.ord;
    for (let dx = -1; dx <= 1 && nn < 10; dx++) for (let dy = -1; dy <= 1 && nn < 10; dy++) for (let dz = -1; dz <= 1 && nn < 10; dz++) { const h = this.hash(cx + dx, cy + dy, cz + dz); for (let s = cs[h]; s < cs[h + 1] && nn < 10; s++) { const j = ord[s]; if (j === i) continue; const ex = P[j * 3] - px, ey = P[j * 3 + 1] - py, ez = P[j * 3 + 2] - pz, d2 = ex * ex + ey * ey + ez * ez; if (d2 > r2) continue; nn++; ax += V[j * 3]; ay += V[j * 3 + 1]; az += V[j * 3 + 2]; qx += ex; qy += ey; qz += ez; if (d2 < sep2 && d2 > 1e-4) { const k = 1 / d2; sx -= ex * k; sy -= ey * k; sz -= ez * k; } } }
    let cruise = g.cruise * L * g.spd[i] * (g.xB ? g.xB.spd || 1 : 1) * Math.max(0, this.app.S.fishSpeed ?? 1) * Math.max(0, this.app.S.activity ?? 1) * (this.app.S.nightRest && this.app.scene.day < .16 ? .12 : 1); let dxs = 0, dys = 0, dzs = 0; const vx = V[i * 3], vy = V[i * 3 + 1], vz = V[i * 3 + 2], vl = Math.hypot(vx, vy, vz) || 1;
    dxs = vx / vl * .6; dys = vy / vl * .6; dzs = vz / vl * .6;
    if (nn) { const social = clamp((this.app.S.school ?? 2.5) / 2.5, 0, 1.5), al = Math.hypot(ax, ay, az) || 1, co = Math.hypot(qx, qy, qz) || 1; dxs += ax / al * .9 * social + qx / co * .45 * social; dys += ay / al * .9 * social + qy / co * .45 * social; dzs += az / al * .9 * social + qz / co * .45 * social; const sl = Math.hypot(sx, sy, sz); if (sl > 0) { dxs += sx / sl * 1.5; dys += sy / sl * 1.5; dzs += sz / sl * 1.5; } }
    const s0 = g.sd[i * 3], s1 = g.sd[i * 3 + 1], s2 = g.sd[i * 3 + 2]; dxs += Math.sin(time * .31 + s0) * .35; dys += Math.sin(time * .23 + s1) * .32; dzs += Math.cos(time * .27 + s2) * .35;
    const w = t.wall(px, pz, py), m = L * 6 + 20; if (w.d > -m) { const k = clamp((w.d + m) / m, 0, 1.4); dxs -= w.nx * k * 3; dzs -= w.nz * k * 3; if (w.d > -L) { P[i * 3] -= w.nx * (w.d + L); P[i * 3 + 2] -= w.nz * (w.d + L); } }
    const gy = t.groundY(px, pz), lo = gy + L * 1.4 + 4, hi = t.waterY - L * 1.2 - 2; if (py < lo + L * 3) dys += clamp((lo + L * 3 - py) / (L * 3), 0, 1) * 2.2; if (py > hi - L * 3) dys -= clamp((py - hi + L * 3) / (L * 3), 0, 1) * 2.2; if (py < lo) P[i * 3 + 1] = lo; if (py > hi) P[i * 3 + 1] = hi;
    const mid = gy + (t.waterY - gy) * (g.zone[0] + g.zone[1]) * .5; dys += clamp((mid - py) / Math.max(30, (t.waterY - gy) * .5), -.4, .4) * .42;
    const X = g.xB; if (X && X.c) { const cx_ = X.c.x - px, cy_ = X.c.y - py, cz_ = X.c.z - pz, dd = Math.hypot(cx_, cy_, cz_) + .01;
      if (X.mode === 'ball') { const k = clamp(dd / X.R, 0, 3); dxs += cx_ / dd * k * 2.4 + (-cz_ / dd) * 1.2 * X.dir; dys += cy_ / dd * k * 2.4; dzs += cz_ / dd * k * 2.4 + (cx_ / dd) * 1.2 * X.dir; }
      else if (X.mode === 'panic') { if (dd < X.R) { const k = 3.4 * (1 - dd / X.R) + 1.4; dxs -= cx_ / dd * k; dys -= cy_ / dd * k * .6; dzs -= cz_ / dd * k; dxs += Math.sin(g.sd[i * 3] * 3) * .8; dzs += Math.cos(g.sd[i * 3 + 2] * 3) * .8; } }
      else if (X.mode === 'regroup') { const k = clamp(dd / (X.R * 1.5), .2, 2.5); dxs += cx_ / dd * k * 1.3; dys += cy_ / dd * k * 1.3; dzs += cz_ / dd * k * 1.3; } }
    const dl = Math.hypot(dxs, dys, dzs) || 1, tx = dxs / dl * cruise, ty = dys / dl * cruise * .8, tz = dzs / dl * cruise, k = Math.min(1, dt * 2.4);
    V[i * 3] += (tx - vx) * k; V[i * 3 + 1] += (ty - vy) * k; V[i * 3 + 2] += (tz - vz) * k;
  }
  predate(dt) {
    const app = this.app, sim = app.sim; if (app.S.predation === false || !sim.agents.length) return; const respawn = app.S.respawnEaten === false ? 0 : 14, m = this._m || (this._m = { x: 0, y: 0, z: 0 });
    for (const p of sim.agents) {
      if (p.dead || !p.prof.predator || (p.kind !== 'swimmer' && !(p.kind === 'amph' && p.phase === 'swim'))) continue; p.eatCool2 = (p.eatCool2 || 0) - dt; if (p.eatCool2 > 0) continue; sim.mouth(p, m);
      for (const g of this.groups) { if (g.len > p.len * .4) continue; const r = p.len * .2 + g.len * .45, r2 = r * r, P = g.pos;
        for (let i = 0; i < g.n; i++) { if (g.dead[i] > 0) continue; const dx = P[i * 3] - m.x, dy = P[i * 3 + 1] - m.y, dz = P[i * 3 + 2] - m.z; if (dx * dx + dy * dy + dz * dz < r2) { g.dead[i] = respawn || 9999; app.scene.burst(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], g.len); p.eatCool2 = .45; break; } }
        if (p.eatCool2 > 0) break; }
    }
  }
  update(dt) {
    if (!this.groups.length) return; dt = Math.min(dt, .06); this.predate(dt); this.frame++; this.t += dt; const K = this.groups.reduce((sum, g) => sum + g.n, 0) <= 300 ? 1 : 2, ph = this.frame % K;
    for (const g of this.groups) {
      const n = g.n, K_ = g.kit; if (g.xB && g.xB.live) g.xB.live(g); if (K_) K_.u.uTime.value = this.t;
      if (ph === 0 || !g.cs) this.buildGrid(g); for (let i = ph; i < n; i += K) this.steer(g, i, dt * K, this.t);
      const P = g.pos, V = g.vel, M = g.mat, L = g.len, cr = Math.max(1e-3, g.cruise * L);
      for (let i = 0; i < n; i++) {
        if (g.dead[i] > 0) { g.dead[i] -= dt; const e = i * 16; for (let q = 0; q < 16; q++) M[e + q] = 0; M[e + 15] = 1; if (g.dead[i] <= 0) { g.dead[i] = 0; this.spawn(g, i); g.pop = g.pop || new Float32Array(n); } continue; }
        const o = i * 3, vx = V[o], vy = V[o + 1], vz = V[o + 2]; P[o] += vx * dt; P[o + 1] += vy * dt; P[o + 2] += vz * dt;
        const vl = Math.hypot(vx, vy, vz) || 1, yaw = Math.atan2(vx, vz), pitch = -Math.asin(clamp(vy / vl, -.7, .7)), cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), e = i * 16;
        const Li = L * g.sz[i]; M[e] = cy * Li; M[e + 1] = 0; M[e + 2] = -sy * Li; M[e + 3] = 0; M[e + 4] = sy * sx * Li; M[e + 5] = cx * Li; M[e + 6] = cy * sx * Li; M[e + 7] = 0; M[e + 8] = sy * cx * Li; M[e + 9] = -sx * Li; M[e + 10] = cy * cx * Li; M[e + 11] = 0; M[e + 12] = P[o]; M[e + 13] = P[o + 1]; M[e + 14] = P[o + 2]; M[e + 15] = 1;
        g.sp[i] = clamp(vl / cr, 0, 1.6) / 1.6;
        if (K_) {
          /* kit models face along their own x axis, in their own units */
          const ik = K_.ik, mx = M[e], my = M[e + 1], mz = M[e + 2], zx = M[e + 8], zy = M[e + 9], zz = M[e + 10], off = K_.off * ik;
          M[e] = zx * ik; M[e + 1] = zy * ik; M[e + 2] = zz * ik; M[e + 4] *= ik; M[e + 5] *= ik; M[e + 6] *= ik; M[e + 8] = -mx * ik; M[e + 9] = -my * ik; M[e + 10] = -mz * ik;
          M[e + 12] += zx * off; M[e + 13] += zy * off; M[e + 14] += zz * off;
          const sp = g.sp[i]; g.beat[i] += dt * (1.3 + 2.8 * sp) * (g.sz[i] > 1 ? .94 : 1.06); g.sw.array[i * 4] = g.beat[i]; g.sw.array[i * 4 + 1] = (.05 + .1 * sp) * K_.amp;
        }
      }
      g.ia.needsUpdate = true; g.sa.needsUpdate = true; if (K_) g.sw.needsUpdate = true;
    }
  }
}
A.Schools = Schools;
/* ---- huge biome presets (added to the habitats list) ---- */
Object.assign(A.HABITATS, {
  bio_ocean: { label: 'HUGE · Open ocean (~1500 fish)', huge: 1, sub: 'sand', water: 'deep', tank: [2600, 1000, 1500], noAdapt: 1, set: { back: 'water', frame: 'none', stand: 'none', room: 'none', env: 'st_ocean', exposure: .85 },
    decor: [['p:boulder', 26, 'any'], ['p:table', 14, 'any'], ['p:staghorn', 20, 'any'], ['p:branch', 20, 'any'], ['p:fan', 10, 'any'], ['p:brain', 12, 'any'], ['p:kelp', 16, 'any'], ['p:arch', 3, 'any']],
    schools: [['lf:tuna', 80, { zone: [.35, .9] }], ['lf:silverside', 700, { zone: [.2, .85] }], ['lf:anthias', 450, { zone: [.1, .6] }], ['lf:tang', 110, { zone: [.08, .5] }], ['lf:bluetang', 60, { zone: [.08, .5] }], ['lf:damsel', 130, { zone: [.05, .4] }]], fish: [['seaTurtle', 2], ['stingray', 2], ['reefGrouper', 2]] },
  bio_reef: { label: 'HUGE · Coral atoll (~1400 fish)', huge: 1, sub: 'white', water: 'reef', tank: [1800, 650, 1200], noAdapt: 1, set: { back: 'water', frame: 'none', stand: 'none', room: 'none', env: 'st_ocean', exposure: .9 },
    decor: [['p:table', 22, 'any'], ['p:staghorn', 30, 'any'], ['p:branch', 30, 'any'], ['p:brain', 24, 'any'], ['p:fan', 16, 'any'], ['p:bushy', 20, 'any'], ['p:mushroom', 24, 'any'], ['p:anemone', 10, 'any'], ['p:boulder', 14, 'any'], ['p:cave', 3, 'any'], ['p:pillar', 12, 'any']],
    schools: [['lf:anthias', 550, { zone: [.15, .75] }], ['lf:damsel', 250, { zone: [.05, .45] }], ['lf:tang', 130, { zone: [.1, .6] }], ['lf:bluetang', 100, { zone: [.1, .6] }], ['lf:silverside', 250, { zone: [.3, .9] }]], fish: [['clownfish', 4], ['seaTurtle', 1]] },
  bio_lake: { label: 'HUGE · Freshwater lake (~1000 fish)', huge: 1, sub: 'gravel', water: 'tropical', tank: [2200, 700, 1300], noAdapt: 1, set: { back: 'water', frame: 'none', stand: 'none', room: 'none', env: 'st_ocean', waterColor: '#2f8a78', murk: 1.5 },
    decor: [['p:vallis', 40, 'any'], ['p:giantval', 20, 'any'], ['p:boulder', 24, 'any'], ['p:driftwood', 12, 'any'], ['p:roots', 8, 'any'], ['p:lilypad', 30, 'any'], ['p:hornwort', 20, 'any'], ['p:eelgrass', 20, 'any']],
    schools: [['lf:minnow', 550, { zone: [.1, .9] }], ['lf:bream', 210, { zone: [.1, .7] }], ['lf:tetra', 250, { zone: [.4, .9] }], ['lf:koi', 20, { zone: [.1, .5] }]], fish: [] },
  bio_pond: { label: 'HUGE · Koi pond (~330 fish)', huge: 1, sub: 'gravel', water: 'murky', tank: [900, 220, 600], noAdapt: 1, set: { back: 'water', frame: 'none', stand: 'none', room: 'none', env: 'st_ocean', waterColor: '#4a7a50', murk: 1.6 },
    decor: [['p:boulder', 14, 'any'], ['p:lilypad', 40, 'any'], ['p:lotus', 8, 'any'], ['p:cobble', 12, 'any'], ['p:driftwood', 4, 'any'], ['p:hornwort', 14, 'any']],
    schools: [['lf:koi', 40, { zone: [.1, .6], len: 40 }], ['lf:minnow', 200, { zone: [.2, .9] }], ['lf:tetra', 100, { zone: [.4, .9] }]], fish: [] },
  bio_public: { label: 'HUGE · Public-aquarium wall (~700 fish)', huge: 1, sub: 'sand', water: 'clear', tank: [1600, 520, 600], noAdapt: 1, set: { back: 'water', frame: 'full', frameColor: '#0a0a0a', stand: 'black', standColor: '#0a0a0a', room: 'gallery', exposure: .85 },
    decor: [['p:boulder', 12, 'any'], ['p:table', 12, 'any'], ['p:branch', 16, 'any'], ['p:brain', 10, 'any'], ['p:fan', 8, 'any'], ['p:kelp', 10, 'any']],
    schools: [['lf:silverside', 350, { zone: [.2, .9] }], ['lf:anthias', 200, { zone: [.1, .7] }], ['lf:tang', 80, { zone: [.1, .6] }], ['lf:tuna', 30, { zone: [.4, .9] }], ['lf:bluetang', 40, { zone: [.1, .6] }]], fish: [['stingray', 1], ['seaTurtle', 1]] },
});
})();

/* ---- walled WORLD versions of every normal habitat: much bigger, natural sand/mud banks, mass schools ---- */
(function () {
  const A = window.AQ, clamp = A.clamp, MAPS = [[/tuna|barracuda|jack|mahi|trevally/i, 'tuna'], [/blue.?tang/i, 'bluetang'], [/tang|surgeon/i, 'tang'], [/koi|carp|goldfish/i, 'koi'], [/tetra|guppy|rasbora|danio|cardinal|neon|rainbow|platy|molly/i, 'tetra'],
    [/damsel|clown|chromis|wrasse|goby|blenny|dartfish/i, 'damsel'], [/anthias|basslet|firefish|pseudochromis/i, 'anthias'], [/minnow|silver|sardine|anchovy/i, 'silverside'], [/bream|cichlid|oscar|angel|discus|gourami|pleco|catfish|barb/i, 'bream']];
  const base = Object.entries(A.HABITATS).filter(([k, v]) => !v.huge && !v.world), W = {};
  for (const [k, h] of base) {
    const d = h.tank || A.SHAPES.panoramic.dims, rf = (d[0] * d[2]) ? 1 : 1, total0 = h.decor.reduce((s, x) => s + x[1], 0) || 1;
    const Wd = clamp(d[0] * 18, 2600, 6500), Dp = clamp(d[2] * 20, 1800, 4200), Ht = clamp(d[1] * 7, 600, 1500), fac = Math.min(Math.pow((Wd * Dp) / (d[0] * d[2]), .55), 260 / total0);
    const agg = {}, fish = [];
    for (const [id, n] of h.fish) { let pf; try { pf = A.fishProfile(id); } catch (e) { pf = { len: 10 }; } const m = MAPS.find(r => r[0].test(id)); if (m && pf.len <= 40) agg[m[1]] = (agg[m[1]] || 0) + n; else fish.push([id, Math.max(1, Math.min(pf.len > 30 ? 3 : 8, Math.round(n * 2)))]); }
    const schools = Object.entries(agg).map(([m, n]) => ['lf:' + m, clamp(n * 45, 60, 420), { zone: [.08, .85] }]); if (!schools.length) schools.push(['lf:silverside', 160, { zone: [.15, .85] }]);
    const set = Object.assign({}, h.set || {}, { frame: 'none', stand: 'none', room: 'none', back: 'water', env: 'st_ocean', exposure: .85, keyI: .85 }); delete set.lid; delete set.lidLight; delete set.glassTint; delete set.tint;
    W['world_' + k] = { label: 'WORLD · ' + h.label.replace(/ \(.*\)$/, ''), huge: 1, world: 1, noAdapt: 1, sub: h.sub, water: h.water, tank: [Wd, Ht, Dp], set, fxAuto: h.fxAuto, decor: h.decor.map(([r, n, z]) => [r, /trunk|mangrove$/.test(r) ? Math.max(2, Math.round(n * 1.6)) : Math.max(1, Math.round(n * fac)), 'any']), schools, fish };
  }
  Object.assign(A.HABITATS, W);
})();
