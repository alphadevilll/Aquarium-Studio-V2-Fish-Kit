/* HD plants and hardscape: original procedural geometry and textures. Units here are decimetres (hd.js scales to cm). */
(function () {
const THREE = window.THREE, A = window.AQ;
function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash3 = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = smooth(x - xi), v = smooth(y - yi), w = smooth(z - zi);
  const c = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v),
    w
  );
}
function fbm(x, y, z, oct = 4) {
  let s = 0, a = 0.5;
  for (let i = 0; i < oct; i++) {
    s += a * noise3(x, y, z);
    x = x * 2.03 + 11.7; y = y * 2.03 + 3.1; z = z * 2.03 + 7.9;
    a *= 0.5;
  }
  return s;
}

function mergeGeoms(list) {
  // All inputs must share the same attribute set.
  const names = Object.keys(list[0].attributes);
  const out = new THREE.BufferGeometry();
  let vCount = 0, iCount = 0;
  for (const g of list) {
    vCount += g.attributes.position.count;
    iCount += g.index ? g.index.count : g.attributes.position.count;
  }
  for (const n of names) {
    const size = list[0].attributes[n].itemSize;
    const arr = new Float32Array(vCount * size);
    let off = 0;
    for (const g of list) {
      arr.set(g.attributes[n].array, off);
      off += g.attributes[n].array.length;
    }
    out.setAttribute(n, new THREE.BufferAttribute(arr, size));
  }
  const idx = new Uint32Array(iCount);
  let off = 0, base = 0;
  for (const g of list) {
    const c = g.attributes.position.count;
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[off++] = g.index.array[i] + base;
    else for (let i = 0; i < c; i++) idx[off++] = i + base;
    base += c;
    g.dispose();
  }
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

function canvasTex(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

const leafTexture = (style) => canvasTex(256, 512, (g, w, h) => {
  const r = rng(style.length * 7 + 3);
  const base = g.createLinearGradient(0, 0, w, 0);
  base.addColorStop(0, '#d2d2d2'); base.addColorStop(0.5, '#ececec'); base.addColorStop(1, '#cccccc');
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '90,90,90'},${r() * 0.09})`;
    g.beginPath(); g.arc(r() * w, r() * h, r() * 3, 0, 7); g.fill();
  }
  g.lineCap = 'round';
  if (style === 'broad') {
    for (let y = h - 30; y > 30; y -= 34) for (const s of [-1, 1]) {
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * 70, y - 30, w / 2 + s * 122, y - 105); g.stroke();
    }
    for (const x of [0.25, 0.75]) {
      g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(w / 2, h); g.quadraticCurveTo(w * x, h / 2, w / 2, 0); g.stroke();
    }
  } else {
    for (const x of [0.22, 0.38, 0.62, 0.78]) {
      g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(w * x, h); g.lineTo(w * x, 0); g.stroke();
    }
  }
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, h * 0.04); g.stroke();
});

let TEX;
const textures = () => (TEX ||= { broad: leafTexture('broad'), ribbon: leafTexture('ribbon') });

const V = THREE.Vector3;

// A curved, folded leaf blade.
let LITE = false;
function leaf(o) {
  let nu = o.segments || 12, nv = o.across || 4;
  if (LITE) { nu = Math.max(2, Math.ceil(nu * 0.5)); nv = nv >= 4 ? 2 : 1; }
  const pos = [], uv = [], col = [], sway = [], idx = [];
  const dirAz = new V(Math.cos(o.az), 0, Math.sin(o.az));
  const side = new V(-dirAz.z, 0, dirAz.x);
  const p = o.origin.clone();
  const c = new THREE.Color();
  let el = o.lift;
  const step = o.length / nu;
  for (let i = 0; i <= nu; i++) {
    const t = i / nu;
    const dir = dirAz.clone().multiplyScalar(Math.cos(el)).add(new V(0, Math.sin(el), 0));
    const up = new V().crossVectors(side, dir).normalize();
    const tw = (o.twist || 0) * t;
    const s2 = side.clone().applyAxisAngle(dir, tw), u2 = up.clone().applyAxisAngle(dir, tw);
    const stem = o.petiole ? THREE.MathUtils.smoothstep(t, o.petiole, o.petiole + 0.12) * 0.94 + 0.06 : 1;
    const tt = o.petiole ? Math.max(0, (t - o.petiole) / (1 - o.petiole)) : t;
    let prof = o.ribbon
      ? Math.min(1, 0.55 + t * 2) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 5)))
      : Math.pow(Math.sin(Math.PI * Math.min(0.995, Math.pow(tt, o.belly || 0.75) * 0.97 + 0.015)), 0.85);
    prof = Math.max(prof * stem, o.petiole && t < o.petiole + 0.05 ? 0.07 : 0.015);
    for (let j = 0; j <= nv; j++) {
      const s = (j / nv) * 2 - 1;
      const wave = Math.sin(t * 17 + s * 2 + (o.phase || 0)) * (o.wavy || 0) * Math.abs(s);
      const q = p.clone()
        .addScaledVector(s2, s * o.width * (LITE ? 0.58 : 0.5) * prof)
        .addScaledVector(u2, Math.abs(s) * (o.fold ?? 0.22) * o.width * 0.5 * prof + wave * o.width);
      pos.push(q.x, q.y, q.z);
      uv.push(j / nv, t);
      c.copy(o.base).lerp(o.tip, Math.pow(t, 1.3));
      col.push(c.r, c.g, c.b);
      sway.push(Math.min(1.6, Math.max(0, q.y) / 3.2), o.phase || 0);
    }
    p.addScaledVector(dir, step);
    el -= (o.bend / nu) * (0.3 + t * 1.4);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + 1, d = a + nv + 1, e = d + 1;
    idx.push(a, b, d, b, e, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Tapered tube along points, for stems, coral and wood-like parts.
function tube(points, r0, r1, color, { radial = 6, rough = 0, phase = 0, segments, swayK = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points);
  let n = segments || Math.max(4, points.length * 4);
  if (LITE) { n = Math.max(3, Math.round(n * 0.5)); radial = Math.max(3, Math.round(radial * 0.6)); }
  const frames = curve.computeFrenetFrames(n, false);
  const pos = [], uv = [], col = [], sway = [], idx = [];
  const len = curve.getLength();
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = curve.getPointAt(t);
    const rad = r0 + (r1 - r0) * t;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const nrm = frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a));
      const k = 1 + (rough ? (fbm(p.x * 6 + nrm.x * 2.5, p.y * 6 + nrm.y * 2.5, p.z * 6 + nrm.z * 2.5) - 0.47) * rough : 0);
      const q = p.clone().addScaledVector(nrm, rad * k);
      pos.push(q.x, q.y, q.z);
      uv.push(j / radial, t * len);
      col.push(color.r, color.g, color.b);
      sway.push(Math.min(1.6, Math.max(0, q.y) / 3.2) * swayK, phase);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + 1, d = a + radial + 1, e = d + 1;
    idx.push(a, b, d, b, e, d);
  }
  // closed tip
  const tip = curve.getPointAt(1).addScaledVector(curve.getTangentAt(1), r1 * 0.8);
  const ti = pos.length / 3;
  pos.push(tip.x, tip.y, tip.z); uv.push(0.5, len); col.push(color.r, color.g, color.b);
  sway.push(Math.min(1.6, Math.max(0, tip.y) / 3.2) * swayK, phase);
  for (let j = 0; j < radial; j++) idx.push(n * (radial + 1) + j, n * (radial + 1) + j + 1, ti);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const C = (h) => new THREE.Color(h);

function rosette(r, d, o) {
  const out = [];
  const n = Math.round(o.count * d);
  for (let i = 0; i < n; i++) {
    const k = i / n; // 0 = old outer leaves, 1 = young centre
    const len = o.len * (0.55 + r() * 0.55) * (1 - k * 0.25);
    out.push(leaf({
      origin: new V((r() - 0.5) * o.spread, 0, (r() - 0.5) * o.spread),
      az: i * 2.39996 + r() * 0.5,
      lift: o.lift[0] + (o.lift[1] - o.lift[0]) * k + (r() - 0.5) * 0.18,
      length: len, width: o.width * (0.75 + r() * 0.5) * (len / o.len),
      bend: o.bend * (0.4 + r() * 0.9), twist: (r() - 0.5) * (o.twist || 0.6), wavy: o.wavy,
      fold: o.fold, petiole: o.petiole, belly: o.belly, ribbon: o.ribbon,
      base: C(o.base).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.06),
      tip: C(o.tip).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.08),
      phase: r() * 6.3, segments: o.segments, across: o.across,
    }));
  }
  return out;
}

function stems(r, d, o) {
  const out = [];
  const n = Math.round(o.stems * d);
  for (let s = 0; s < n; s++) {
    const h = o.height * (0.6 + r() * 0.5);
    const x = (r() - 0.5) * o.spread, z = (r() - 0.5) * o.spread;
    const lx = (r() - 0.5) * 0.5 + x * 0.35, lz = (r() - 0.5) * 0.5 + z * 0.35;
    const phase = r() * 6.3;
    const at = (t) => new V(x + lx * t * t, h * t, z + lz * t * t);
    out.push(tube([at(0), at(0.35), at(0.7), at(1)], o.stemR, o.stemR * 0.5, C(o.stem), { radial: 4, phase }));
    const nodes = Math.round(h / o.gap);
    for (let k = 1; k <= nodes; k++) {
      const t = k / (nodes + 0.2);
      const red = THREE.MathUtils.smoothstep(t, o.blend[0], o.blend[1]);
      for (let l = 0; l < o.whorl; l++) {
        const size = (0.65 + 0.5 * Math.sin(t * 2.6)) * (0.85 + r() * 0.3) * (k === nodes ? 0.7 : 1);
        out.push(leaf({
          origin: at(t), az: (l / o.whorl) * Math.PI * 2 + k * 1.5 + r() * 0.3,
          lift: 0.15 + t * t * 0.95 + (r() - 0.5) * 0.2,
          length: o.leafLen * size, width: o.leafW * size, bend: 0.5, fold: 0.3, twist: (r() - 0.5) * 0.5,
          base: C(o.low).lerp(C(o.high), red).multiplyScalar(0.8),
          tip: C(o.lowTip).lerp(C(o.highTip), red).offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.08),
          phase, segments: 6, across: 2,
        }));
      }
    }
  }
  return out;
}

function tufts(r, d, o) {
  const out = [];
  const n = Math.round(o.tufts * d);
  for (let t = 0; t < n; t++) {
    const a = r() * 6.3, rr = Math.sqrt(r()) * o.radius;
    const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
    for (let b = 0; b < o.blades; b++) {
      out.push(leaf({
        origin: new V(cx + (r() - 0.5) * 0.06, -0.02, cz + (r() - 0.5) * 0.06),
        az: r() * 6.3, lift: 1.0 + r() * 0.55, length: o.len * (0.5 + r() * 0.8), width: o.width,
        bend: 0.4 + r() * 1.4, fold: 0.35, ribbon: true,
        base: C(o.base), tip: C(o.tip).offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.1),
        phase: r() * 6.3, segments: 5, across: 2,
      }));
    }
  }
  return out;
}

function branching(r, o) {
  const out = [];
  const grow = (p, dir, len, rad, depth, phase) => {
    const mid = p.clone().addScaledVector(dir, len * 0.5).add(new V((r() - 0.5) * len * o.wobble, 0, (r() - 0.5) * len * o.wobble * o.flat));
    const end = p.clone().addScaledVector(dir, len);
    out.push(tube([p, mid, end], rad, rad * o.taper, C(o.color).lerp(C(o.tip), 1 - depth / o.depth), { radial: o.radial || 7, rough: o.rough, phase, segments: 6, swayK: o.sway || 0 }));
    if (depth <= 0) return;
    for (let i = 0; i < o.kids; i++) {
      const nd = dir.clone().add(new V((r() - 0.5) * o.spread, (r() - 0.3) * o.spread * 0.6, (r() - 0.5) * o.spread * o.flat)).normalize();
      grow(end, nd, len * (0.65 + r() * 0.25), rad * o.taper, depth - 1, phase);
    }
  };
  for (let i = 0; i < o.trunks; i++) {
    grow(new V((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3 * o.flat), new V((r() - 0.5) * 0.7, 1, (r() - 0.5) * 0.7 * o.flat).normalize(), o.len, o.rad, o.depth, r() * 6);
  }
  return out;
}

const PLANTS = {
  sword: { name: 'Amazon sword', group: 'Rosette', icon: '#4fae3f', make: (r, d) => rosette(r, d, { count: 26, len: 2.6, width: 0.56, spread: 0.3, lift: [0.55, 1.5], bend: 0.95, petiole: 0.16, base: '#1f5c22', tip: '#8fd83f' }) },
  anubias: { name: 'Anubias', group: 'Rosette', icon: '#2e6b34', stiff: true, make: (r, d) => rosette(r, d, { count: 18, len: 1.25, width: 0.62, spread: 0.55, lift: [0.45, 1.35], bend: 0.8, petiole: 0.38, belly: 0.65, fold: 0.12, base: '#14381c', tip: '#3f8a35' }) },
  crypt: { name: 'Cryptocoryne', group: 'Rosette', icon: '#7a6232', make: (r, d) => rosette(r, d, { count: 28, len: 1.35, width: 0.3, spread: 0.3, lift: [0.4, 1.4], bend: 1.2, petiole: 0.22, wavy: 0.08, base: '#3b3018', tip: '#98883a' }) },
  fern: { name: 'Java fern', group: 'Rosette', icon: '#3f7d2c', make: (r, d) => rosette(r, d, { count: 30, len: 1.8, width: 0.26, spread: 0.4, lift: [0.5, 1.45], bend: 1.0, wavy: 0.1, belly: 0.85, base: '#1c451b', tip: '#62a432' }) },
  vallis: { name: 'Vallisneria', group: 'Grass', icon: '#77b83a', make: (r, d) => rosette(r, d, { count: 26, len: 5.0, width: 0.15, spread: 0.55, lift: [1.3, 1.55], bend: 0.55, ribbon: true, twist: 3.5, segments: 22, across: 2, base: '#2c6420', tip: '#9bd34a' }) },
  hairgrass: { name: 'Hairgrass', group: 'Grass', icon: '#6fae35', make: (r, d) => tufts(r, d, { tufts: 36, blades: 12, radius: 0.8, len: 0.75, width: 0.025, base: '#2e5d1e', tip: '#9ccc4a' }) },
  carpet: { name: 'Grass carpet', group: 'Carpet', icon: '#8cc63f', make: (r, d) => tufts(r, d, { tufts: 55, blades: 7, radius: 1.0, len: 0.34, width: 0.06, base: '#2f6a1f', tip: '#a6dc4c' }) },
  clover: { name: 'Clover carpet', group: 'Carpet', icon: '#55a83c', make: (r, d) => {
    const out = [];
    for (let i = 0; i < 150 * d; i++) {
      const a = r() * 6.3, rr = Math.sqrt(r()) * 0.95, x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = 0.05 + r() * 0.22 * (1.1 - rr);
      for (let l = 0; l < 4; l++) out.push(leaf({ origin: new V(x, y, z), az: l * 1.571 + i, lift: 0.3 + r() * 0.3, length: 0.14, width: 0.12, bend: 0.5, base: C('#2b6a26'), tip: C('#7cc848'), phase: r() * 6, segments: 3, across: 2 }));
    }
    return out;
  } },
  red: { name: 'Red ludwigia', group: 'Stem', icon: '#c22a52', make: (r, d) => stems(r, d, { stems: 9, height: 3.3, spread: 0.9, gap: 0.26, whorl: 3, leafLen: 0.55, leafW: 0.25, stemR: 0.028, stem: '#5a3322', low: '#31551f', lowTip: '#7f8c32', high: '#8e1236', highTip: '#f2557a', blend: [0.25, 0.75] }) },
  rotala: { name: 'Rotala', group: 'Stem', icon: '#d98a4a', make: (r, d) => stems(r, d, { stems: 18, height: 2.9, spread: 1.0, gap: 0.17, whorl: 3, leafLen: 0.34, leafW: 0.085, stemR: 0.018, stem: '#6b4a28', low: '#48702a', lowTip: '#8aa63c', high: '#b4502a', highTip: '#ffab6b', blend: [0.45, 0.95] }) },
  limno: { name: 'Green ambulia', group: 'Stem', icon: '#9bd34a', make: (r, d) => stems(r, d, { stems: 11, height: 3.0, spread: 0.85, gap: 0.19, whorl: 8, leafLen: 0.36, leafW: 0.045, stemR: 0.022, stem: '#4d6a24', low: '#3d7325', lowTip: '#86bd3c', high: '#69a62c', highTip: '#cbf27a', blend: [0.5, 1] }) },
  moss: { name: 'Moss clump', group: 'Carpet', icon: '#3d6b23', make: (r, d) => {
    const out = [];
    for (let i = 0; i < 700 * d; i++) {
      const a = r() * 6.3, b = Math.acos(r()), rr = 0.55 + r() * 0.15;
      const o = new V(Math.cos(a) * Math.sin(b) * rr, Math.cos(b) * rr * 0.55, Math.sin(a) * Math.sin(b) * rr);
      out.push(leaf({ origin: o, az: r() * 6.3, lift: r() * 1.4 - 0.2, length: 0.11 + r() * 0.1, width: 0.05, bend: 0.8, base: C('#1b3d12'), tip: C('#72a232'), phase: r() * 6, segments: 2, across: 1 }));
    }
    return out;
  } },
  kelp: { name: 'Giant kelp', group: 'Marine', icon: '#8a7a2a', make: (r, d) => {
    const out = [];
    for (let s = 0; s < Math.round(4 * d); s++) {
      const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.9, h = 4 + r() * 2, phase = r() * 6;
      const at = (t) => new V(x + Math.sin(t * 4 + phase) * 0.18, h * t, z + Math.cos(t * 3 + phase) * 0.15);
      out.push(tube([at(0), at(0.25), at(0.5), at(0.75), at(1)], 0.045, 0.02, C('#5c5320'), { radial: 5, phase }));
      for (let k = 1; k < 14; k++) out.push(leaf({ origin: at(k / 14), az: k * 2.4 + s, lift: 0.7, length: 0.9 + r() * 0.5, width: 0.24, bend: 1.2, wavy: 0.12, twist: r() - 0.5, base: C('#4a4716'), tip: C('#a89a35'), phase, segments: 10, across: 2 }));
    }
    return out;
  } },
  seagrass: { name: 'Seagrass', group: 'Marine', icon: '#6c9a4a', make: (r, d) => tufts(r, d, { tufts: 16, blades: 6, radius: 0.85, len: 2.0, width: 0.1, base: '#274a22', tip: '#94b95a' }) },
  staghorn: { name: 'Staghorn coral', group: 'Reef', icon: '#e8a15c', stiff: true, matte: true, make: (r) => branching(r, { trunks: 6, depth: 2, kids: 3, len: 0.65, rad: 0.12, taper: 0.7, spread: 1.7, flat: 1, wobble: 0.5, rough: 0.5, color: '#b96a35', tip: '#ffe1b0' }) },
  pink: { name: 'Branch coral', group: 'Reef', icon: '#e0527c', stiff: true, matte: true, make: (r) => branching(r, { trunks: 9, depth: 2, kids: 2, len: 0.5, rad: 0.15, taper: 0.8, spread: 1.5, flat: 1, wobble: 0.4, rough: 0.8, color: '#8d2348', tip: '#ff8fb0' }) },
  fan: { name: 'Sea fan', group: 'Reef', icon: '#a14bc4', matte: true, make: (r) => branching(r, { trunks: 3, depth: 4, kids: 3, len: 0.62, rad: 0.055, taper: 0.7, spread: 1.5, flat: 0.08, wobble: 0.45, rough: 0, radial: 4, color: '#5c2277', tip: '#d98bff', sway: 0.45 }) },
  anemone: { name: 'Anemone', group: 'Reef', icon: '#d8c04a', matte: true, make: (r, d) => {
    const out = [tube([new V(0, 0, 0), new V(0, 0.2, 0), new V(0, 0.4, 0)], 0.32, 0.44, C('#8d4a5c'), { radial: 16, rough: 0.2, swayK: 0 })];
    for (let i = 0; i < 130 * d; i++) {
      const a = i * 2.39996, rr = Math.sqrt(i / (130 * d)) * 0.44;
      const p = new V(Math.cos(a) * rr, 0.42, Math.sin(a) * rr);
      const len = 0.45 + r() * 0.45;
      const e = p.clone().add(new V(Math.cos(a) * rr * len * 1.6 + (r() - 0.5) * 0.3, len, Math.sin(a) * rr * len * 1.6 + (r() - 0.5) * 0.3));
      const m = p.clone().lerp(e, 0.5).add(new V((r() - 0.5) * 0.2, 0.08, (r() - 0.5) * 0.2));
      const g = tube([p, m, e], 0.04, 0.026, C(r() > 0.85 ? '#ff9ec0' : '#d9b648'), { radial: 5, phase: r() * 6, segments: 5 });
      const sw = g.attributes.aSway, ps = g.attributes.position;
      for (let v = 0; v < sw.count; v++) sw.setX(v, Math.max(0, ps.getY(v) - 0.4) * 1.3);
      out.push(g);
    }
    return out;
  } },
};

const stoneTex = () => canvasTex(512, 512, (g, w, h) => {
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = fbm(x / 60, y / 60, 1, 5), b = fbm(x / 9, y / 9, 4, 3);
    const vein = Math.pow(1 - Math.abs(fbm(x / 110, y / 40, 8, 4) - 0.47) * 2, 14);
    const v = Math.max(0, Math.min(255, 105 + a * 150 + (b - 0.45) * 110 + vein * 45));
    const i = (y * w + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}, { repeat: true });

const barkTex = () => canvasTex(256, 512, (g, w, h) => {
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = fbm(x / 8, y / 70, 2, 4), b = fbm(x / 40, y / 40, 9, 4);
    const v = Math.max(0, Math.min(255, 50 + a * 200 + b * 90));
    const i = (y * w + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}, { repeat: true });

let DTEX;
const tex = () => (DTEX ||= { stone: stoneTex(), bark: barkTex() });

function boxUV(g, scale) {
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const u = ax > ay && ax > az ? p.getZ(i) : p.getX(i);
    const v = ay >= ax && ay > az ? p.getZ(i) : p.getY(i);
    uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

function rockGeo(seed, { sx = 1, sy = 0.75, sz = 0.85, detail = 24, rough = 0.85, facet = 0.5, holes = 0, strata = 0, color = '#59615f' }) {
  const r = rng(seed);
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const planes = Array.from({ length: 11 }, () => ({ n: new V(r() - 0.5, r() - 0.4, r() - 0.5).normalize(), d: 0.62 + r() * 0.4 }));
  const col = new Float32Array(p.count * 3);
  const c = C(color), c2 = new THREE.Color();
  const v = new V();
  const off = r() * 50;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const dir = v.clone().normalize();
    let k = 1 + (fbm(v.x * 1.6 + off, v.y * 1.6, v.z * 1.6, 4) - 0.47) * rough;
    k += (fbm(v.x * 6 + off, v.y * 6, v.z * 6, 3) - 0.45) * 0.16;
    for (const pl of planes) {
      const dp = dir.dot(pl.n);
      if (dp > 0) k = Math.min(k, THREE.MathUtils.lerp(k, pl.d / Math.max(dp, 0.2), facet));
    }
    let cav = 0;
    if (holes) {
      cav = Math.max(0, fbm(v.x * 4 + off, v.y * 4, v.z * 4, 3) - 0.5) * 3;
      k -= Math.min(0.3, cav * 0.5) * holes;
    }
    if (strata) k += Math.sin(dir.y * 22 + fbm(v.x * 2, v.y, v.z * 2) * 5) * 0.035 * strata;
    v.copy(dir).multiplyScalar(Math.max(0.2, k));
    p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
    c2.copy(c).multiplyScalar(0.7 + fbm(v.x * 3, v.y * 3 + off, v.z * 3) * 0.75 - cav * holes * 0.35 + Math.max(0, v.y) * 0.15);
    col.set([c2.r, c2.g, c2.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals(); // non-indexed: keeps crisp, chiselled facets
  g.translate(0, sy * 0.45, 0);
  boxUV(g, 0.55);
  return g;
}

function woodGeo(r, o) {
  const out = [];
  const grow = (start, dir, len, rad, depth) => {
    const pts = [start.clone()];
    const p = start.clone(), d = dir.clone();
    for (let i = 0; i < 5; i++) {
      d.add(new V((r() - 0.5) * o.gnarl, (r() - 0.45) * o.gnarl * 0.7, (r() - 0.5) * o.gnarl)).normalize();
      p.addScaledVector(d, len / 5);
      if (p.y < 0.05) p.y = 0.05;
      pts.push(p.clone());
      if (depth > 0 && i >= 1 && r() < o.branch) {
        const nd = d.clone().add(new V((r() - 0.5) * 1.8, r() * 1.0, (r() - 0.5) * 1.4)).normalize();
        grow(p.clone(), nd, len * (0.45 + r() * 0.35), rad * (1 - i / 7) * 0.65, depth - 1);
      }
    }
    out.push(tube(pts, rad, rad * 0.22, C(o.color).multiplyScalar(0.8 + r() * 0.45), { radial: rad > 0.1 ? 12 : 6, rough: 0.75, segments: 24, swayK: 0 }));
  };
  for (const t of o.trunks) grow(new V(...t.from), new V(...t.dir).normalize(), t.len, t.rad, 2);
  return out;
}

A.HDGeo = { lite: v => { LITE = v; }, rng, fbm, mergeGeoms, textures, PLANTS, tex, rockGeo, woodGeo };
})();
