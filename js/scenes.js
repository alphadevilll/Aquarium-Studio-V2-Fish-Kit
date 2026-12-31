/* The other scenes, built to the same standard as the lounge: designed rooms and places with their own light,
   painted once into vertex colours, so each one is a handful of draw calls. */
(function () {
const A = window.AQ, T3 = window.THREE, K = A.kit; if (!K) return;
const { builder, soft, box, cyl, plane, glow, stone, herringbone, lightBar } = K;
const TAU = Math.PI * 2, clamp = A.clamp, V = T3.Vector3, C = h => new T3.Color(h);
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd(), pick = a => a[(rnd() * a.length) | 0];
const ball = (r, a = 20, b = 14) => new T3.SphereGeometry(r, a, b);
const stick = (a, b, h, s = 7) => new T3.CylinderGeometry(a, b, h, s, 1);

/* ============================================================ textures */
const cache = {};
function tex(key, w, h, draw, repeat) {
  if (cache[key]) return cache[key];
  const keep = seed; seed = 1234 + key.length * 77;
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); seed = keep;
  const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T3.RepeatWrapping; t.userData.keep = true; return cache[key] = t;
}
const speckle = (x, W, H, n, a, r = 2) => { for (let i = 0; i < n; i++) { x.fillStyle = rnd() < .5 ? `rgba(0,0,0,${rr(.02, a)})` : `rgba(255,255,255,${rr(.02, a)})`; const s = rr(.6, r); x.fillRect(rnd() * W, rnd() * H, s, s); } };
const blob = (x, cx, cy, rx, ry, col, a) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); x.save(); x.translate(cx, cy); x.scale(rx, ry); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill(); x.restore(); };
const planks = (key, rgb, rows, vary = .22) => tex(key, 512, 512, (x, W, H) => {
  const ph = H / rows;
  for (let i = 0; i < rows; i++) {
    let o = -rnd() * W;
    while (o < W) {
      const w = rr(W * .35, W * .8), l = 1 + rr(-vary, vary);
      x.fillStyle = `rgb(${rgb[0] * l | 0},${rgb[1] * l | 0},${rgb[2] * l | 0})`; x.fillRect(o, i * ph, w, ph);
      for (let g = 0; g < 16; g++) { x.strokeStyle = rnd() < .6 ? `rgba(50,28,10,${rr(.05, .2)})` : `rgba(255,235,205,${rr(.04, .14)})`; x.lineWidth = rr(.6, 2.2); x.beginPath(); const gy = i * ph + rr(2, ph - 2); x.moveTo(o, gy); for (let px = o; px <= o + w; px += 40) x.lineTo(px, gy + Math.sin(px * .02 + g) * rr(.3, 2.2)); x.stroke(); }
      x.fillStyle = 'rgba(20,10,4,.45)'; x.fillRect(o, i * ph, 1.6, ph); o += w;
    }
    x.fillStyle = 'rgba(20,10,4,.4)'; x.fillRect(0, i * ph, W, 1.6);
  }
}, true);
const concrete = (key, base) => tex(key, 512, 512, (x, W, H) => {
  x.fillStyle = base; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) blob(x, rnd() * W, rnd() * H, rr(30, 130), rr(20, 90), rnd() < .5 ? '0,0,0' : '255,255,255', rr(.02, .09));
  speckle(x, W, H, 5000, .2);
}, true);
const brick = () => tex('brick', 512, 512, (x, W, H) => {
  x.fillStyle = '#4a3a32'; x.fillRect(0, 0, W, H);
  const rows = 16, bh = H / rows, bw = W / 6;
  for (let r = 0; r < rows; r++) for (let i = -1; i < 7; i++) {
    const l = rr(.72, 1.18), base = pick([[150, 78, 56], [138, 70, 52], [166, 92, 62], [112, 62, 50]]);
    x.fillStyle = `rgb(${base[0] * l | 0},${base[1] * l | 0},${base[2] * l | 0})`; x.fillRect(i * bw + (r % 2) * bw / 2 + 2, r * bh + 2, bw - 4, bh - 4);
  }
  speckle(x, W, H, 7000, .22);
}, true);
const tiles = (key, base, n, grout, vary = 10) => tex(key, 512, 512, (x, W, H) => {
  x.fillStyle = grout; x.fillRect(0, 0, W, H); const s = W / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = rr(-vary, vary); x.fillStyle = `rgb(${base[0] + k | 0},${base[1] + k | 0},${base[2] + k | 0})`; x.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3); }
  speckle(x, W, H, 3500, .12);
}, true);
const sand = () => tex('beachsand', 512, 512, (x, W, H) => {
  x.fillStyle = '#e4ca96'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) blob(x, rnd() * W, rnd() * H, rr(40, 120), rr(10, 40), rnd() < .5 ? '150,115,70' : '255,240,205', rr(.1, .22));
  speckle(x, W, H, 14000, .28, 2.4);
}, true);
const fabric = (key, base) => tex(key, 256, 256, (x, W, H) => {
  x.fillStyle = base; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 256; i += 3) { x.fillStyle = `rgba(0,0,0,${rr(.02, .09)})`; x.fillRect(i, 0, 1, H); x.fillStyle = `rgba(255,255,255,${rr(.02, .08)})`; x.fillRect(0, i + 1, W, 1); }
}, true);
const persian = () => tex('persian', 512, 320, (x, W, H) => {
  x.fillStyle = '#6e1f22'; x.fillRect(0, 0, W, H);
  const frame = (m, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.strokeRect(m, m, W - 2 * m, H - 2 * m); };
  frame(8, '#1c2c46', 14); frame(22, '#c9a86a', 5); frame(36, '#1c2c46', 12); frame(48, '#d8c49a', 3);
  const dia = (cx, cy, rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(cx - rx, cy); x.lineTo(cx, cy - ry); x.lineTo(cx + rx, cy); x.lineTo(cx, cy + ry); x.fill(); };
  dia(W / 2, H / 2, 150, 96, '#1c2c46'); dia(W / 2, H / 2, 112, 70, '#c9a86a'); dia(W / 2, H / 2, 86, 52, '#8a2a2a'); dia(W / 2, H / 2, 40, 24, '#1c2c46');
  for (let i = 0; i < 24; i++) for (const cy of [36, H - 36]) dia(36 + i * (W - 72) / 23, cy, 6, 6, '#c9a86a');
  for (let i = 0; i < 260; i++) { const px = rr(60, W - 60), py = rr(60, H - 60); dia(px, py, 4, 4, pick(['#c9a86a', '#d8c49a', '#1c2c46', '#a33b32'])); dia(W - px, H - py, 4, 4, '#c9a86a'); }
  speckle(x, W, H, 9000, .18);
});
const weave = (key, base, line) => tex(key, 512, 320, (x, W, H) => {
  x.fillStyle = base; x.fillRect(0, 0, W, H); x.strokeStyle = line; x.lineWidth = 3;
  for (const m of [14, 26]) x.strokeRect(m, m, W - 2 * m, H - 2 * m);
  speckle(x, W, H, 12000, .14, 3);
});
/* paintings: each its own composition */
const art = i => tex('paint' + i, 512, 384, (x, W, H) => {
  if (i === 0) { x.fillStyle = '#efe6d6'; x.fillRect(0, 0, W, H); [['#c4532f', 150, 150, 92], ['#223a5e', 340, 250, 110], ['#d9a13b', 330, 110, 52]].forEach(([c, px, py, r]) => { x.fillStyle = c; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); }); x.strokeStyle = '#1a1a1a'; x.lineWidth = 5; x.beginPath(); x.moveTo(30, 310); x.bezierCurveTo(160, 200, 280, 380, 480, 60); x.stroke(); }
  else if (i === 1) { x.fillStyle = '#18242c'; x.fillRect(0, 0, W, H); for (let k = 0; k < 90; k++) { x.strokeStyle = pick(['rgba(70,150,160,.55)', 'rgba(222,200,150,.5)', 'rgba(30,90,110,.7)', 'rgba(235,235,225,.35)']); x.lineWidth = rr(3, 22); x.beginPath(); const y = rr(40, H - 40); x.moveTo(-20, y); x.bezierCurveTo(W * .3, y + rr(-90, 90), W * .6, y + rr(-90, 90), W + 20, y + rr(-50, 50)); x.stroke(); } }
  else if (i === 2) { x.fillStyle = '#d9c3a0'; x.fillRect(0, 0, W, H); [['#a63d2a', 30, 150], ['#3b4a3a', 196, 70], ['#c9823b', 282, 74]].forEach(([c, y, h]) => { for (let k = 0; k < 70; k++) { x.fillStyle = c + '30'; x.fillRect(34 + rr(-10, 10), y + rr(-8, 8), W - 68 + rr(-10, 10), h); } }); }
  else if (i === 3) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#efe9dc'); g.addColorStop(1, '#d9cfbd'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(20,20,22,.85)'; for (let k = 0; k < 26; k++) { x.lineWidth = rr(1, 9); x.beginPath(); x.arc(W / 2 + rr(-4, 4), H / 2 + rr(-4, 4), 112 + rr(-6, 6), rr(-.2, .5), rr(4.6, 5.6)); x.stroke(); } x.fillStyle = '#b02d22'; x.fillRect(400, 290, 34, 34); }
  else { x.fillStyle = '#cfd8d2'; x.fillRect(0, 0, W, H); [['#8fa9a0', .5], ['#5d857c', .64], ['#2f5a54', .78], ['#17352f', .9]].forEach(([c, b]) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, H); for (let k = 0; k <= 7; k++) x.lineTo(k * W / 7, H * b + rr(-44, 24)); x.lineTo(W, H); x.fill(); }); x.fillStyle = '#e8b35a'; x.beginPath(); x.arc(W * .7, H * .25, 36, 0, TAU); x.fill(); }
  speckle(x, W, H, 4000, .08);
});
/* skies: gradient, sun and soft clouds, wrapped round the outdoor scenes */
const sky = (key, stops, o = {}) => tex(key, 2048, 512, (x, W, H) => {
  const g = x.createLinearGradient(0, 0, 0, H); stops.forEach(([p, c]) => g.addColorStop(p, c)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (o.stars) for (let i = 0; i < 520; i++) { x.fillStyle = `rgba(230,240,255,${rr(.2, .9)})`; x.fillRect(rnd() * W, rnd() * H * o.stars, 1.4, 1.4); }
  if (o.sun) { const [sx, sy, r, col] = o.sun, k = .55; blob(x, W * sx, H * sy, r * 9 * k, r * 6, col, .55); blob(x, W * sx, H * sy, r * 3 * k, r * 3, '255,240,210', .8); x.fillStyle = `rgb(${col})`; x.beginPath(); x.ellipse(W * sx, H * sy, r * k, r, 0, 0, TAU); x.fill(); }
  for (const [n, y0, y1, col, a, rx, ry] of o.clouds || []) for (let i = 0; i < n * 2; i++) { const cx = rnd() * W, cy = H * rr(y0, y1), w = rr(rx * .5, rx); for (let k = 0; k < 9; k++) { const bx = cx + rr(-w, w), by = cy + rr(-ry, ry) * .5, ex = rr(w * .3, w * .8), ey = rr(ry * .5, ry); for (const o of [-W, 0, W]) if (bx + o + ex > 0 && bx + o - ex < W) blob(x, bx + o, by, ex, ey, col, a); } }
});
/* transparent silhouettes: city blocks with lit windows, and hill ranges */
const city = (key, body, lit, density, hMin, hMax) => tex(key, 2048, 384, (x, W, H) => {
  x.clearRect(0, 0, W, H); let px = 0;
  while (px < W) {
    const w = Math.min(rr(34, 96), W - px), h = H * rr(hMin, hMax); x.fillStyle = body; x.fillRect(px, H - h, w, h);
    if (rnd() < .35) x.fillRect(px + w * .3, H - h - rr(8, 26), w * .4, 30);
    if (rnd() < .2) x.fillRect(px + w * .5, H - h - 44, 2.5, 44);
    for (let wy = H - h + 8; wy < H - 10; wy += 11) for (let wx = px + 5; wx < px + w - 7; wx += 9) if (rnd() < density) { x.fillStyle = pick(lit); x.fillRect(wx, wy, 4, 5.5); }
    px += w + rr(-6, 4);
  }
});
const hills = (key, col, lo, hi, snow) => tex(key, 2048, 256, (x, W, H) => {
  x.clearRect(0, 0, W, H); const pts = []; let y = H * rr(lo, hi);
  for (let i = 0; i <= 64; i++) { y = clamp(y + rr(-.09, .09) * H, H * lo, H * hi); pts.push([i * W / 64, y]); }
  for (let i = 0; i <= 12; i++) { const q = pts[64 - i]; q[1] += (pts[0][1] - q[1]) * (1 - i / 12); }   // ends meet, so it wraps
  x.fillStyle = col; x.beginPath(); x.moveTo(0, H); pts.forEach(p => x.lineTo(p[0], p[1])); x.lineTo(W, H); x.fill();
});

/* ============================================================ geometry helpers */
function tri(P, N, a, b, c) {   // double-sided triangle
  const u = new V().subVectors(b, a), v = new V().subVectors(c, a), n = u.cross(v).normalize(); if (n.y < 0) n.negate();
  for (const p of [a, b, c, a, c, b]) { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); }
}
const geoFrom = (P, N) => { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); return g; };
/** a pointed leaf with a centre fold, lying along +x */
function leafGeo(len, wid) {
  const P = [], N = [], mid = [], l = [], r = [];
  for (let i = 0; i <= 4; i++) { const t = i / 4, w = Math.sin(Math.PI * clamp(t * .92 + .04, 0, 1)) * wid * (i === 4 ? 0 : 1), y = -t * t * len * .18; mid.push(new V(t * len, y, 0)); l.push(new V(t * len, y + w * .25, -w)); r.push(new V(t * len, y + w * .25, w)); }
  for (let i = 0; i < 4; i++) for (const side of [l, r]) { tri(P, N, mid[i], side[i], side[i + 1]); tri(P, N, mid[i], side[i + 1], mid[i + 1]); }
  return geoFrom(P, N);
}
/** a drooping frond: a stem with paired leaflets, starting at the origin and reaching along +x */
function frondGeo(len, rise, droop, n, ll) {
  const P = [], N = [], at = t => new V(t * len, Math.sin(t * Math.PI * .6) * rise - t * t * droop, 0);
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n, p = at(t), q = at(t + .7 / n), s = ll * Math.sin(Math.PI * (t * .85 + .1));
    for (const d of [-1, 1]) tri(P, N, p, q, new V(p.x + s * .75, p.y - s * .35, d * s));
    tri(P, N, p, q, new V(p.x, p.y - 1.1, 0));
  }
  return geoFrom(P, N);
}
/** a tall tapering blade (grasses, snake plant) */
function bladeGeo(h, w, lean) {
  const P = [], N = []; let pl, pr;
  for (let i = 0; i <= 5; i++) { const t = i / 5, x = lean * t * t, y = h * t, ww = w * (1 - t * t) + .1, a = new V(x, y, -ww), b = new V(x, y, ww); if (i) { tri(P, N, pl, pr, b); tri(P, N, pl, b, a); } pl = a; pr = b; }
  return geoFrom(P, N);
}
/** a rock: a sphere pushed about */
function rockGeo(r, rough = .35) {
  const g = ball(r, 16, 12), P = g.attributes.position, p = new V(), o = rr(0, 9);
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const d = p.clone().divideScalar(r), k = 1 + rough * (Math.sin(d.x * 3.1 + o) * Math.cos(d.y * 2.7 + o * 2) * Math.sin(d.z * 3.7 + o) + .35 * Math.sin(d.x * 7 + d.z * 6 + o)); P.setXYZ(i, p.x * k, p.y * k, p.z * k); }
  g.computeVertexNormals(); return g;
}
const tube = (pts, rad, seg = 24, sides = 6) => new T3.TubeGeometry(new T3.CatmullRomCurve3(pts.map(p => new V(...p))), seg, rad, sides);

/* ============================================================ props */
function foliage(B, x, y, z, n, rad, ht, cols, len, wid) {
  const g = leafGeo(len, wid);
  for (let i = 0; i < n; i++) { const a = rr(0, TAU), k = Math.sqrt(rnd()), hh = rr(-1, 1); B.add(g, pick(cols), x + Math.cos(a) * rad * k * (1 - Math.abs(hh) * .4), y + hh * ht, z + Math.sin(a) * rad * k * .7, { ry: -a + rr(-.6, .6), rz: rr(-.55, .45), rx: rr(-.5, .5) }); }
}
function pot(B, x, z, r, h, col, y = 0) { B.add(cyl(r, r * .72, h, 28), col, x, y + h / 2, z); B.add(cyl(r * 1.06, r * 1.04, 3, 28), col, x, y + h, z); B.add(cyl(r * .94, r * .94, 1, 24), '#2b1f16', x, y + h + 1.1, z); }
const GREENS = ['#3f7040', '#2f5a34', '#568a47', '#7aa04e'];
function figTree(B, x, z, s, potCol) {
  pot(B, x, z, 17 * s, 34 * s, potCol);
  for (const [dx, h] of [[-3, 96], [4, 78], [0, 112]]) B.add(tube([[x, 32 * s, z], [x + dx * s, h * .6 * s, z + 2], [x + dx * 2.4 * s, h * s, z]], 1.5 * s, 10, 5), '#5a4330', 0, 0, 0);
  foliage(B, x, 112 * s, z, 190, 30 * s, 40 * s, GREENS, 15 * s, 6.5 * s);
}
function palmPot(B, x, z, s, potCol, y = 0) {
  pot(B, x, z, 15 * s, 28 * s, potCol, y);
  const g = frondGeo(62 * s, 46 * s, 34 * s, 14, 13 * s);
  for (let i = 0; i < 11; i++) B.add(g, pick(GREENS), x, y + 30 * s, z, { ry: i / 11 * TAU + rr(-.2, .2), rz: rr(.25, .95), sx: rr(.75, 1.1) });
}
function grassPot(B, x, z, s, potCol, cols = ['#8a9a58', '#b0ac6a', '#6f8a4a'], y = 0) {
  pot(B, x, z, 14 * s, 26 * s, potCol, y);
  for (let i = 0; i < 70; i++) { const a = rr(0, TAU), r = rr(0, 10) * s; B.add(bladeGeo(rr(30, 66) * s, 1.3 * s, rr(6, 26) * s), pick(cols), x + Math.cos(a) * r, y + 26 * s, z + Math.sin(a) * r, { ry: -a }); }
}
function snakePot(B, x, z, s, potCol, y = 0) {
  pot(B, x, z, 11 * s, 24 * s, potCol, y);
  for (let i = 0; i < 13; i++) { const a = rr(0, TAU); B.add(bladeGeo(rr(28, 52) * s, 3.6 * s, rr(2, 9) * s), pick(['#3c6a44', '#55804a', '#2f5a3c']), x + Math.cos(a) * 5 * s, y + 24 * s, z + Math.sin(a) * 5 * s, { ry: -a }); }
}
const BOOKS = ['#6d5a48', '#8b4a36', '#3f5450', '#b7a688', '#2f3440', '#7a2e2a', '#284a3c', '#c29a52', '#33415e', '#d5c6aa'];
function bookRow(B, x0, x1, y, z, hMax, depth = 11, cols = BOOKS) {
  let x = x0;
  while (x < x1 - 2) {
    if (rnd() < .06) { x += rr(5, 11); continue; }
    const w = Math.min(rr(2.2, 4.8), x1 - x), h = hMax * rr(.68, 1), col = pick(cols), lean = rnd() < .05 ? .16 : 0;
    B.add(box(w, h, depth * rr(.82, 1)), col, x + w / 2, y + h / 2, z, { rz: lean });
    if (rnd() < .55) B.add(box(w * .92, .9, .4), '#d8bc7a', x + w / 2, y + h * rr(.7, .84), z + depth / 2);
    x += w + .25 + lean * 14;
  }
}
/** a sofa facing +z, turned by ry about its own centre */
function sofa(B, x, z, ry, w, cloth, cush, o = {}) {
  const c = Math.cos(ry), s = Math.sin(ry), y0 = o.y || 0;
  const put = (g, col, dx, dy, dz, rx = 0, rz = 0, opt = {}) => B.add(g, col, x + dx * c + dz * s, y0 + dy, z - dx * s + dz * c, Object.assign({ ry, rx, rz }, opt));
  put(soft(w, 22, 66, 8), cloth, 0, 24, 0); put(soft(w, 44, 20, 9), cloth, 0, 52, -25);
  for (const d of [-1, 1]) put(soft(20, 38, 68, 9), cloth, d * (w / 2 + 2), 35, 0);
  const n = Math.max(1, Math.round((w - 10) / 55)), cw = (w - 8) / n;
  for (let i = 0; i < n; i++) { const dx = -(w - 8) / 2 + cw * (i + .5); put(soft(cw - 1.5, 14, 52, 6), cush, dx, 41, 6); put(soft(cw - 3, 30, 13, 6), cush, dx, 61, -11, -.17); }
  (o.pillows || []).forEach((col, i) => { const d = i ? 1 : -1; put(soft(30, 27, 11, 5), col, d * (w / 2 - 20), 62, 0, -.2, -d * .15); });
  for (const dx of [-w / 2, w / 2]) for (const dz of [-27, 27]) put(cyl(2.2, 1.3, 13, 8), o.leg || '#2a1d14', dx, 6.5, dz);
}
function sideTable(B, x, z, r, h, top, leg, y = 0) { B.add(cyl(r, r, 3, 36), top, x, y + h, z); B.add(cyl(2.2, 2.2, h, 10), leg, x, y + h / 2, z); B.add(cyl(r * .62, r * .66, 2, 28), leg, x, y + 1, z); }
function vase(B, x, y, z, s, col) { B.add(ball(7 * s), col, x, y + 7 * s, z, { sy: 1.1 }); B.add(cyl(2.4 * s, 3.4 * s, 9 * s, 14), col, x, y + 17 * s, z); }
/** framed picture hung flat on a wall that faces +z */
function picture(B, i, x, y, z, w, h, frame = '#1b140f', lit = .8) {
  B.add(box(w + 7, h + 7, 2.4), frame, x, y, z); B.add(box(w + 2.6, h + 2.6, 2.6), '#efeae0', x, y, z + .2); B.add(plane(w - 4, h - 4), '#ffffff', x, y, z + 1.8, { map: art(i), emit: lit });
}
/** a string of little warm bulbs sagging between two points */
function stringLights(B, R, a, b, sag, n) {
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * sag, a[2] + (b[2] - a[2]) * t]); }
  const curve = new T3.CatmullRomCurve3(pts.map(p => new V(...p)));
  B.add(new T3.TubeGeometry(curve, 40, .35, 4), '#1a1612', 0, 0, 0);
  for (let i = 0; i < n; i++) { const p = curve.getPoint((i + .5) / n); B.add(cyl(.7, .9, 2.4, 6), '#1a1612', p.x, p.y - 1.4, p.z); B.add(ball(1.7, 8, 6), '#ffe0a8', p.x, p.y - 4, p.z, { emit: 1.1 }); if (i % 2 === 0) glow(R, '#ffbb66', 24, p.x, p.y - 4, p.z + 2, .34); }
}
function pendant(B, R, x, y, z, top, shade, bulb = '#ffdca8') {
  B.add(cyl(.45, .45, top - y, 5), '#17130f', x, (top + y) / 2, z);
  B.add(cyl(4, 15, 14, 28, true), shade, x, y - 4, z); B.add(cyl(4, 4, 1, 20), shade, x, y + 3, z); B.add(ball(5, 14, 10), bulb, x, y - 8, z, { emit: 1.05 });
  glow(R, '#ffc27a', 90, x, y - 10, z + 8, .32);
}
/** flat soft patch of light or shade on the floor */
const pool = (R, col, size, x, z, op, y = .8) => glow(R, col, size, x, y, z, op, true);

/* ---------- shells ---------- */
function room(B, c, o) {
  const { back, front, W, H } = c, d = front - back, mz = (front + back) / 2;
  const floor = plane(W * 2, d, 72, 72), U = floor.attributes.uv;
  for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * W * 2 / (o.floorScale || 190), U.getY(i) * d / (o.floorScale || 190));
  B.add(floor, o.floorTint || '#ffffff', 0, 0, mz, { rx: -Math.PI / 2, map: o.floorTex, floor: { w: c.tw / 2 + 6, d: c.td / 2 + 6 } });
  const wall = (w, h, sx, sy) => { const g = plane(w, h, sx, sy); if (o.wallTex) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / (o.wallScale || 160), u.getY(i) * h / (o.wallScale || 160)); } return g; };
  const m = o.wallTex ? { map: o.wallTex } : {};
  B.add(wall(W * 2, H, 96, 44), o.wall, 0, H / 2, back, m);
  B.add(wall(d, H, 40, 20), o.side || o.wall, -W, H / 2, mz, Object.assign({ ry: Math.PI / 2 }, m));
  B.add(wall(d, H, 40, 20), o.side || o.wall, W, H / 2, mz, Object.assign({ ry: -Math.PI / 2 }, m));
  B.add(wall(W * 2, H, 20, 12), o.side || o.wall, 0, H / 2, front, Object.assign({ ry: Math.PI }, m));
  B.add(plane(W * 2, d, 16, 16), o.ceil, 0, H, mz, { rx: Math.PI / 2 });
  if (o.skirt) B.add(box(W * 2, 9, 2.4), o.skirt, 0, 4.5, back + 1.2);
}
/** open-air ground with a painted sky wrapped round it */
function outdoors(B, c, skyTex, o = {}) {
  const g = new T3.CylinderGeometry(1150, 1150, 1000, 72, 1, true, 0, TAU); g.scale(-1, 1, 1);
  B.add(g, '#ffffff', 0, o.skyY === undefined ? 220 : o.skyY, 250, { map: skyTex, emit: 1 });
}
/** ring-arc layer for silhouettes (hills, city), r from the tank */
function ring(B, texture, r, h, y, reps = 1, emit = 1) {
  const g = new T3.CylinderGeometry(r, r, h, 72, 1, true, 0, TAU); g.scale(-1, 1, 1);
  const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * Math.max(1, Math.round(reps * TAU / 3.8)));
  texture.wrapS = T3.RepeatWrapping; B.add(g, '#ffffff', 0, y + h / 2, 250, { map: texture, emit, alpha: true });
}
/** sea: distance colours, moving ripples, a glittering path under the sun and (for beaches) a breathing shoreline */
function water(R, o) {
  const m = new T3.ShaderMaterial({
    fog: false, uniforms: { uT: A.U.uT, near: { value: C(o.near) }, far: { value: C(o.far) }, sun: { value: C(o.sun) }, sx: { value: o.sunX || 0 }, shore: { value: o.shore === undefined ? 1e5 : o.shore }, z0: { value: o.z }, len: { value: o.len || 850 } },
    vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vP;uniform float uT,sx,shore,z0,len;uniform vec3 near,far,sun;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float t=uT;float d=clamp((z0-vP.z)/len,0.,1.);
      vec3 c=mix(near,far,pow(d,.6));
      float w=n(vP.xz*vec2(.022,.075)+vec2(t*.25,t*.5))+.5*n(vP.xz*vec2(.06,.19)-vec2(t*.5,-t*.35));
      c*=.86+.19*w;
      float path=exp(-pow((vP.x-sx*(.5+d))/(40.+d*130.),2.));
      float g=smoothstep(1.02,1.3,n(vP.xz*vec2(.09,.3)+vec2(t*.9,t*1.4))+.45*n(vP.xz*.19-t*1.1));
      c+=sun*(g*path*1.3+path*.16);
      float edge=shore+sin(vP.x*.022+t*.5)*9.+sin(vP.x*.061-t*.8)*4.+sin(t*.7)*14.;
      float foam=smoothstep(34.,0.,edge-vP.z)*step(vP.z,edge);
      c=mix(c,vec3(.95,.97,.98),foam*(.55+.45*n(vP.xz*.25+t)));
      if(vP.z>edge)discard;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`
  });
  const zNear = o.shore === undefined ? o.z : o.shore + 40, g = new T3.PlaneGeometry(2600, zNear - (o.z - (o.len || 850)) , 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, o.y, (zNear + o.z - (o.len || 850)) / 2);
  R.add(new T3.Mesh(g, m));
}
function glassRail(B, R, x0, x1, z, y0, h, post, top) {
  const n = Math.max(2, Math.round((x1 - x0) / 80));
  for (let i = 0; i <= n; i++) B.add(box(3, h, 3), post, x0 + (x1 - x0) * i / n, y0 + h / 2, z);
  B.add(soft(x1 - x0 + 6, 4, 7, 1.6), top, (x0 + x1) / 2, y0 + h + 1, z); B.add(box(x1 - x0, 3, 4), post, (x0 + x1) / 2, y0 + 4, z);
  const m = new T3.Mesh(new T3.PlaneGeometry(x1 - x0, h - 8), new T3.MeshBasicMaterial({ color: 0xbfe4ee, transparent: true, opacity: .11, depthWrite: false, fog: false, side: T3.DoubleSide, toneMapped: false })); m.position.set((x0 + x1) / 2, y0 + h / 2 + 1, z); m.renderOrder = 1; R.add(m);
}

/* ============================================================ the scenes */
const L = (x, y, z, c, i, r) => ({ x, y, z, c: C(c), i, r });
const SCENES = {
  /* ------------------------------------------------ photo studio: a seamless sweep, one soft light behind the tank */
  none: {
    name: 'Photo studio', bg: '#0c1015', fill: '#eef4ff', fillK: .8, sky: '#e8eef6', ground: '#59606a', amb: '#3a414b',
    lights: c => [L(0, 100, c.back + 55, '#b9d0ea', 2.3, 88), L(0, 260, 90, '#eef4ff', .9, 130), L(0, 40, 130, '#cfdcea', .45, 100), L(-240, 140, c.back + 90, '#ffb98a', .5, 90), L(240, 140, c.back + 90, '#7fd8d0', .5, 90)],
    build(B, R, c) {
      const rad = 130, H = 330, run = c.front - c.back - rad, total = run + rad * Math.PI / 2 + H, g = plane(1500, total, 110, 150), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        const s = (.5 - U.getY(i)) * total + total / 2;   // distance walked from the front edge up the back
        let y, z, ny, nz;
        const t = total - s;
        if (t < run) { y = 0; z = c.front - t; ny = 1; nz = 0; }
        else if (t < run + rad * Math.PI / 2) { const a = (t - run) / rad; y = rad * (1 - Math.cos(a)); z = c.back + rad - rad * Math.sin(a); ny = Math.cos(a); nz = Math.sin(a); }
        else { y = rad + (t - run - rad * Math.PI / 2); z = c.back; ny = 0; nz = 1; }
        P.setXYZ(i, P.getX(i), y, z); N.setXYZ(i, 0, ny, nz);
      }
      B.add(g, '#56616d', 0, 0, 0, { floor: { w: c.tw / 2 + 6, d: c.td / 2 + 6 } });
      for (const d of [-1, 1]) {   // two tall soft boxes on stands
        const x = d * 190, z = c.back + 62, ry = -d * .5;
        B.add(soft(34, 118, 9, 3), '#15181c', x, 112, z, { ry }); B.add(plane(28, 110), d < 0 ? '#ffe9d6' : '#dff4ff', x - d * 2.5, 112, z + 5, { ry, emit: .98 });
        B.add(cyl(1.4, 1.4, 56, 8), '#14161a', x, 28, z - 2); B.add(cyl(19, 20, 2.4, 28), '#14161a', x, 1.2, z - 2);
        glow(R, d < 0 ? '#ffc9a0' : '#9fd8f0', 190, x - d * 6, 112, z + 12, .17); pool(R, d < 0 ? '#ffc9a0' : '#9fd8f0', 150, x - d * 24, z + 46, .12);
      }
      glow(R, '#9ec4ec', 380, 0, 105, c.back + 12, .16); pool(R, '#dbe8ff', Math.max(c.tw, c.td) * 2.8 + 90, 0, c.td * .5 + 16, .12);
      lightBar(c.G, c.t, c.S, 0);
    }
  },
  /* ------------------------------------------------ sunlit living room */
  living: {
    name: 'Sunlit living room', bg: '#d8d2c6', fill: '#fff4e4', fillK: .95, sky: '#fffaf0', ground: '#b09a7c', amb: '#a9a6a2',
    lights: c => [L(-190, 180, c.back + 90, '#fff0d8', 1.1, 130), L(120, 220, 90, '#fff6ea', .55, 170), L(0, 260, 320, '#e8f0ff', .35, 220)],
    build(B, R, c) {
      const b = c.back;
      room(B, c, { floorTex: planks('oak', [196, 158, 110], 9, .13), floorScale: 170, wall: '#e6e1d6', side: '#ded7ca', ceil: '#f2efe8', skirt: '#f4f1ea' });
      // wide window onto a bright garden
      const view = tex('dayview', 512, 512, (x, W, H) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8fc4ec'); g.addColorStop(.55, '#e6f2f6'); g.addColorStop(1, '#cfe0c0'); x.fillStyle = g; x.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) blob(x, rnd() * W, H * rr(.62, 1), rr(16, 46), rr(16, 40), pick(['90,140,80', '130,170,90', '60,110,70', '170,200,120']), rr(.5, .9)); for (let i = 0; i < 8; i++) blob(x, rnd() * W, H * rr(.08, .35), rr(50, 120), rr(18, 36), '255,255,255', .75); });
      const wx = -128; B.add(plane(150, 196), '#ffffff', wx, 118, b + .7, { map: view, emit: 1.0 });
      for (const dx of [-77, -26, 26, 77]) B.add(box(3.2, 202, 4), '#f6f4ee', wx + dx, 118, b + 2.4);
      for (const y of [18, 152, 219]) B.add(box(160, 3.6, 5), '#f6f4ee', wx, y, b + 2.6);
      for (const side of [-1, 1]) { const cw = 40, g = plane(cw, 244, 48, 16), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getX(i) / cw * TAU * 4) * 4); g.computeVertexNormals(); B.add(g, '#efe9dc', wx + side * 96, 123, b + 10); }
      B.add(cyl(1.2, 1.2, 240, 8), '#b08a4c', wx, 247, b + 10, { rz: Math.PI / 2 });
      pool(R, '#fff0cc', 210, wx + 40, b + 85, .28); glow(R, '#fff6e0', 260, wx, 130, b + 16, .13);
      // slatted oak feature wall
      B.add(plane(220, 290), '#4a3626', 140, 145, b + .5);
      for (let x = 34; x <= 248; x += 8.6) B.add(box(4.8, 290, 3.6), '#c59a68', x, 145, b + 2.4);
      picture(B, 3, 72, 162, b + 7, 66, 52, '#2a2018', .9); picture(B, 4, 160, 144, b + 7, 50, 66, '#2a2018', .9);
      // linen sofa, cushions, rug
      B.add(plane(260, 150, 20, 12), '#ffffff', 80, .9, b + 118, { rx: -Math.PI / 2, map: weave('cream', '#e6ddcb', '#b9a98c') });
      sofa(B, 118, b + 46, 0, 158, '#d9d3c6', '#e8e3d8', { pillows: ['#c0663a', '#5f7d70'], leg: '#b98e5c' });
      sideTable(B, 6, b + 96, 26, 34, '#c59a68', '#22201e'); vase(B, -2, 35.5, b + 92, 1, '#e8e2d6'); B.add(box(20, 3, 14), '#35434e', 14, 37, b + 104, { ry: .4 });
      figTree(B, 236, b + 52, 1.15, '#e4ded2');
      // low oak console under the window
      B.add(soft(128, 30, 34, 1.5), '#c59a68', -150, 30, b + 30); for (const dx of [-56, 56]) B.add(cyl(1.8, 1.2, 16, 8), '#2a1d14', -150 + dx, 8, b + 40);
      vase(B, -186, 45, b + 30, 1.3, '#31555a'); vase(B, -166, 45, b + 34, .8, '#d8a05a'); bookRow(B, -140, -112, 45, b + 28, 20);
      snakePot(B, -236, b + 56, 1.25, '#3a3632');
      pendant(B, R, 62, 205, b + 70, c.H, '#d9b274');
      pool(R, '#fff4dc', Math.max(c.tw, c.td) * 2.4 + 80, 0, c.td * .5 + 14, .12);
      lightBar(c.G, c.t, c.S, c.ceil);
    }
  },
  /* ------------------------------------------------ library */
  study: {
    name: 'Library', bg: '#0e1613', fill: '#ffe0b8', fillK: .65, sky: '#ffe9cc', ground: '#4a3020', amb: '#4a4844',
    lights: c => [L(-130, 150, c.back + 55, '#ffc888', 1.7, 66), L(130, 150, c.back + 55, '#ffc888', 1.7, 66), L(0, 205, c.back + 40, '#ffd9a0', 1.3, 48), L(0, 230, 120, '#ffe4c0', .8, 120), L(0, 200, 330, '#ffd0a0', .5, 190)],
    build(B, R, c) {
      const b = c.back, wood = planks('walnut', [122, 78, 48], 5, .14);
      room(B, c, { floorTex: herringbone(), floorScale: 170, floorTint: '#a89080', wall: '#27493f', side: '#213e36', ceil: '#d9cdb6' });
      B.add(box(c.W * 2, 12, 5), '#4a3020', 0, 6, b + 2.5); B.add(box(c.W * 2, 6, 6), '#4a3020', 0, 74, b + 3);
      for (let x = -70; x <= 70; x += 46) { B.add(box(38, 44, 1.6), '#2f564a', x, 42, b + .9); B.add(box(31, 37, 1), '#23433a', x, 42, b + 1.8); }
      B.add(box(c.W * 2, 9, 10), '#e4d8c0', 0, c.H - 14, b + 5);
      // two walls of books
      for (const d of [-1, 1]) {
        const x0 = d * 78, x1 = d * 248, lo = Math.min(x0, x1), hi = Math.max(x0, x1), mid = (lo + hi) / 2, w = hi - lo;
        B.add(plane(w, 236), '#20130c', mid, 128, b + 1.4);
        for (const x of [lo, mid, hi]) B.add(box(5, 240, 24), '#6a452c', x, 126, b + 12, { map: wood });
        B.add(box(w + 14, 11, 30), '#6a452c', mid, 249, b + 15, { map: wood }); B.add(box(w + 8, 34, 28), '#5c3b26', mid, 17, b + 14, { map: wood });
        for (const y of [34, 76, 118, 160, 202]) {
          B.add(box(w, 2.6, 23), '#6a452c', mid, y, b + 12, { map: wood });
          for (const [s0, s1] of [[lo + 3, mid - 3], [mid + 3, hi - 3]]) {
            const gap = rnd() < .3 ? rr(14, 26) : 0; bookRow(B, s0, s1 - gap, y + 1.3, b + 12, 34, 15);
            if (gap > 17) { if (rnd() < .5) vase(B, s1 - gap / 2, y + 1.3, b + 14, .85, pick(['#c9b79a', '#8e3b2c', '#2f5560'])); else B.add(ball(7), '#c79c58', s1 - gap / 2, y + 8.5, b + 14); }
          }
        }
      }
      // gilt painting with a brass picture light
      B.add(box(96, 74, 4), '#b58c46', 0, 160, b + 2); B.add(box(88, 66, 4.4), '#8a672e', 0, 160, b + 2.2); B.add(plane(82, 60), '#ffffff', 0, 160, b + 4.8, { map: art(4), emit: .66 });
      B.add(cyl(2, 2, 44, 10), '#c79c58', 0, 203, b + 10, { rz: Math.PI / 2, emit: .8 }); glow(R, '#ffc57a', 150, 0, 176, b + 8, .2);
      // rug, leather chair, lamp table and globe
      B.add(plane(300, 180, 24, 16), '#ffffff', 0, .9, b + 112, { rx: -Math.PI / 2, map: persian() });
      sofa(B, 160, b + 82, -.5, 56, '#6a241c', '#7c2e22', { leg: '#3a2414' });
      sideTable(B, -138, b + 66, 24, 50, '#4a2c1a', '#2a1a10');
      B.add(cyl(9, 11, 3, 24), '#b08a4c', -138, 53.5, b + 66); B.add(cyl(1.2, 1.2, 24, 8), '#b08a4c', -138, 66, b + 66); B.add(soft(34, 9, 14, 4.4), '#1f6a48', -138, 80, b + 68, { emit: .85 }); B.add(box(28, 1, 10), '#ffe6b0', -138, 75.4, b + 68, { emit: 1.1 });
      glow(R, '#ffc072', 110, -138, 72, b + 82, .3); pool(R, '#ffb860', 90, -138, b + 68, .3, 52.2);
      bookRow(B, -130, -118, 51.5, b + 74, 7, 9);
      { const gx = -196, gz = b + 100; B.add(ball(19, 28, 20), '#3d6a72', gx, 62, gz); for (let i = 0; i < 26; i++) { const n = new V(rr(-1, 1), rr(-.8, .8), rr(.1, 1)).normalize(); B.add(ball(rr(2.5, 6), 8, 6), pick(['#b9a368', '#97a066', '#c4a878']), gx + n.x * 17.6, 62 + n.y * 17.6, gz + n.z * 17.6, { sz: .35 }); }
        B.add(new T3.TorusGeometry(22, 1, 8, 48, Math.PI * 1.25), '#c79c58', gx, 62, gz, { rz: -Math.PI * .42 }); B.add(cyl(2, 2, 40, 10), '#3a2414', gx, 20, gz); B.add(cyl(14, 17, 4, 28), '#3a2414', gx, 2, gz); }
      pool(R, '#ffd9a8', Math.max(c.tw, c.td) * 2.4 + 80, 0, c.td * .5 + 14, .1);
      lightBar(c.G, c.t, c.S, c.ceil);
    }
  },
  /* ------------------------------------------------ loft over the city at night */
  loft: {
    name: 'City loft at night', bg: '#100d0d', fill: '#ffd8b0', fillK: .65, sky: '#c8d4f0', ground: '#4a3428', amb: '#48444a',
    lights: c => [L(-90, 190, c.back + 50, '#ffbe7a', 1.5, 62), L(150, 170, c.back + 60, '#ffbe7a', 1.7, 66), L(-200, 140, c.back + 30, '#6f8fd0', 1.1, 110), L(0, 240, 150, '#ffe0c0', .7, 150)],
    build(B, R, c) {
      const b = c.back, bk = brick();
      room(B, c, { floorTex: concrete('loftfloor', '#77736e'), floorScale: 240, wallTex: bk, wall: '#b9a49a', side: '#9a877e', wallScale: 150, ceil: '#2c2a2a' });
      // the big steel window
      const view = tex('loftnight', 1024, 640, (x, W, H) => {
        const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a1230'); g.addColorStop(.55, '#2b3868'); g.addColorStop(.8, '#8a5a6a'); g.addColorStop(1, '#c4805a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
        for (let i = 0; i < 130; i++) { x.fillStyle = `rgba(225,235,255,${rr(.2, .85)})`; x.fillRect(rnd() * W, rnd() * H * .42, 1.5, 1.5); }
        blob(x, W * .73, H * .18, 90, 90, '190,205,255', .3); x.fillStyle = '#eef0ff'; x.beginPath(); x.arc(W * .73, H * .18, 22, 0, TAU); x.fill();
        for (const [body, hMin, hMax, dens] of [['#28305a', .3, .6, .16], ['#171d3a', .2, .5, .24], ['#0b0f22', .1, .36, .3]]) {
          let px = 0; while (px < W) { const w = rr(34, 92), h = H * rr(hMin, hMax); x.fillStyle = body; x.fillRect(px, H - h, w, h); for (let wy = H - h + 9; wy < H - 6; wy += 12) for (let wx = px + 6; wx < px + w - 7; wx += 10) if (rnd() < dens) { x.fillStyle = pick(['#ffd58a', '#ffe9bd', '#9fd4ff', '#ffb86a']); x.fillRect(wx, wy, 4, 6); } px += w + rr(-4, 6); }
        }
      });
      const wx = -55, ww = 320, wh = 206, wy = 42 + wh / 2;
      B.add(plane(ww, wh), '#ffffff', wx, wy, b + .8, { map: view, emit: 1 });
      for (let i = 0; i <= 5; i++) B.add(box(i % 5 ? 2.6 : 6, wh + 6, 5), '#121214', wx - ww / 2 + ww * i / 5, wy, b + 3);
      for (let i = 0; i <= 3; i++) B.add(box(ww + 6, i % 3 ? 2.6 : 6, 5), '#121214', wx, wy - wh / 2 + wh * i / 3, b + 3);
      B.add(box(ww + 26, 8, 22), '#7a756e', wx, 37, b + 10);
      // steel shelving with plants on the right
      for (const x of [146, 250]) B.add(box(3, 200, 3), '#141414', x, 100, b + 26), B.add(box(3, 200, 3), '#141414', x, 100, b + 4);
      for (const y of [52, 104, 156, 198]) B.add(box(108, 3, 26), '#8a6246', 198, y, b + 15, { map: planks('loftwood', [150, 104, 66], 4) });
      bookRow(B, 150, 196, 105.5, b + 15, 24); vase(B, 224, 105.5, b + 15, 1.1, '#2f5560'); grassPot(B, 172, b + 15, .55, '#c8c2b6', GREENS, 157.5); vase(B, 214, 157.5, b + 15, .9, '#b4572c'); B.add(box(22, 26, 3), '#d8cfc0', 236, 171, b + 12, { rx: -.08 });
      snakePot(B, 168, b + 15, .7, '#2a2a2c', 53.5); bookRow(B, 196, 244, 53.5, b + 15, 20);
      // neon fish on the brick
      { const pts = [[-22, 0, 0], [-6, 13, 0], [14, 9, 0], [24, 0, 0], [14, -9, 0], [-6, -13, 0], [-22, 0, 0]].map(p => [p[0] + 198, p[1] + 232, b + 7]);
        B.add(tube(pts, 1.1, 90, 8), '#ff8a5c', 0, 0, 0, { emit: 1.2 }); B.add(tube([[176, 232, b + 7], [164, 244, b + 7], [164, 220, b + 7], [176, 232, b + 7]], 1.1, 40, 8), '#54e0d0', 0, 0, 0, { emit: 1.2 }); B.add(ball(2.2, 10, 8), '#54e0d0', 210, 235, b + 7, { emit: 1.2 });
        glow(R, '#ff7a58', 110, 204, 232, b + 10, .26); glow(R, '#48d8c8', 80, 172, 232, b + 10, .22); }
      // cognac sofa, rug, plants
      B.add(plane(250, 150, 16, 12), '#ffffff', -60, .9, b + 118, { rx: -Math.PI / 2, map: weave('ink', '#37383e', '#8a8478') });
      sofa(B, -130, b + 66, .16, 140, '#9a5428', '#ad6432', { pillows: ['#d8cfc0', '#2f3a48'], leg: '#181412' });
      sideTable(B, 156, b + 86, 26, 36, '#2a2a2c', '#121212'); vase(B, 150, 37.5, b + 84, .9, '#c79c58');
      figTree(B, 238, b + 76, 1.05, '#26262a');
      for (const [x, y, z] of [[-100, 196, b + 46], [-62, 216, b + 60], [112, 178, b + 50]]) {
        B.add(cyl(.4, .4, c.H - y, 5), '#0e0c0a', x, (c.H + y) / 2, z); B.add(cyl(2.4, 2.4, 6, 10), '#b08a4c', x, y + 2, z); B.add(ball(5.5, 14, 10), '#ffcf8a', x, y - 5, z, { emit: 1.1, sy: 1.25 }); glow(R, '#ffa850', 76, x, y - 5, z + 8, .42);
      }
      pool(R, '#8fa8ff', 300, -60, b + 80, .09); pool(R, '#ffd4a8', Math.max(c.tw, c.td) * 2.4 + 80, 0, c.td * .5 + 14, .1);
      lightBar(c.G, c.t, c.S, c.ceil);
    }
  },
  /* ------------------------------------------------ art gallery */
  gallery: {
    name: 'Art gallery', bg: '#141416', fill: '#f6f4ff', fillK: .8, sky: '#f4f4f8', ground: '#4c4a48', amb: '#66666a',
    lights: c => [L(-170, 218, c.back + 40, '#fff2de', 2.1, 46), L(0, 232, c.back + 40, '#fff2de', 1.9, 46), L(170, 218, c.back + 40, '#fff2de', 2.1, 46), L(0, 250, 120, '#eef2ff', .7, 130), L(0, 220, 340, '#fff0e0', .4, 180)],
    build(B, R, c) {
      const b = c.back;
      room(B, c, { floorTex: concrete('galfloor', '#4c4c50'), floorScale: 300, wall: '#dbd8d1', side: '#c9c6bf', ceil: '#1a1a1c' });
      B.add(box(c.W * 2, 3, 2), '#101012', 0, 1.5, b + 1);
      picture(B, 2, -172, 130, b + 2, 84, 112, '#111', .84); picture(B, 1, 0, 176, b + 2, 140, 82, '#111', .8); picture(B, 0, 172, 130, b + 2, 104, 78, '#111', .84);
      for (const x of [-95, 100]) { B.add(box(12, 8, .8), '#f4f2ec', x, 82, b + 1); B.add(box(8, 1, .3), '#55524c', x, 83, b + 1.6); }
      // track with spot cans and their washes
      B.add(box(470, 3, 4), '#0e0e10', 0, c.H - 16, b + 52);
      for (const x of [-170, 0, 170]) { B.add(cyl(5, 6.5, 14, 18), '#141416', x, c.H - 26, b + 50, { rx: .75 }); B.add(cyl(5, 5, 1, 18), '#fff4dc', x, c.H - 31.5, b + 45, { rx: .75, emit: 1.1 }); glow(R, '#fff0d4', 190, x, x ? 140 : 176, b + 7, .14); pool(R, '#fff2dc', 130, x, b + 42, .13); }
      // plinths and sculpture
      for (const [x, z, h] of [[-108, b + 62, 72], [236, b + 70, 56]]) { B.add(box(30, h, 30), '#eeebe4', x, h / 2, z); B.add(box(32, 2, 32), '#f8f6f0', x, h + 1, z); }
      B.add(new T3.TorusKnotGeometry(11, 3.4, 140, 18, 2, 3), '#c9a04e', -108, 89, b + 62); glow(R, '#ffd890', 70, -108, 90, b + 80, .14);
      B.add(rockGeo(14, .28), '#4a5058', 236, 72, b + 70, { sy: 1.25 });
      // leather bench
      B.add(soft(104, 11, 34, 4), '#242326', 118, 36, b + 86); for (const dx of [-44, 44]) B.add(box(4, 31, 28), '#8c8f94', 118 + dx, 15.5, b + 86);
      pool(R, '#e8f0ff', Math.max(c.tw, c.td) * 2.6 + 90, 0, c.td * .5 + 16, .12);
      lightBar(c.G, c.t, c.S, c.ceil);
    }
  },
  /* ------------------------------------------------ sunset terrace over the sea */
  terrace: {
    name: 'Sunset terrace', bg: '#2c2440', fill: '#ffd2b0', fillK: .8, sky: '#ffd9c0', ground: '#6a4a3a', amb: '#8a706c', outdoor: true,
    lights: c => [L(-260, 130, c.back - 30, '#ffa264', 1.5, 190), L(150, 190, c.back + 60, '#ffc890', .35, 110), L(0, 260, 220, '#b8c4ff', .6, 200)],
    build(B, R, c) {
      const b = c.back - 40, deck = planks('deck', [158, 110, 76], 10, .14);
      outdoors(B, c, sky('sunset', [[0, '#1c2352'], [.34, '#53468a'], [.52, '#c9637a'], [.62, '#f79a62'], [.7, '#ffd08a'], [1, '#ffd9a0']], { sun: [.452, .655, 22, '255,214,140'], clouds: [[12, .28, .52, '255,150,130', .16, 130, 14], [9, .46, .6, '255,196,140', .22, 100, 9], [8, .1, .34, '70,60,120', .2, 150, 18]] }), { skyY: 110 });
      water(R, { y: -110, z: b - 4, len: 820, near: '#2c4566', far: '#d9856c', sun: '#ffc070', sunX: -95 });
      ring(B, hills('isles', '#5a4066', .52, .86), 860, 120, -110, 1);
      // deck
      const front = 1150, d = front - b, fl = plane(1800, d, 100, 80), U = fl.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 1800 / 170, U.getY(i) * d / 170);
      B.add(fl, '#ffffff', 0, 0, (front + b) / 2, { rx: -Math.PI / 2, map: deck, floor: { w: c.tw / 2 + 6, d: c.td / 2 + 6 } });
      B.add(box(1800, 16, 6), '#6a4632', 0, -8, b - 2);
      glassRail(B, R, -360, 360, b + 3, 0, 62, '#8c8a90', '#8a5c3c');
      // pergola with string lights
      for (const x of [-236, 236]) { B.add(box(11, 250, 11), '#5a3b28', x, 125, b + 24, { map: deck }); B.add(box(11, 12, 150), '#5a3b28', x, 252, b + 92, { map: deck }); }
      B.add(box(494, 12, 11), '#5a3b28', 0, 252, b + 24, { map: deck });
      stringLights(B, R, [-236, 240, b + 30], [0, 232, b + 34], 40, 9); stringLights(B, R, [0, 232, b + 34], [236, 240, b + 30], 40, 9);
      // loungers, lantern, plants
      sofa(B, 150, b + 68, -.28, 118, '#e6dccc', '#f1eade', { pillows: ['#e07a4a', '#3f6a78'], leg: '#6a4632' });
      sideTable(B, 56, b + 76, 20, 30, '#8a5c3c', '#2a2220'); vase(B, 52, 31.5, b + 74, .8, '#3f6a78');
      for (const [x, z, s] of [[-92, b + 36, 1], [-70, b + 48, .7]]) { B.add(box(14 * s, 2, 14 * s), '#2a2420', x, 1, z); B.add(box(11 * s, 20 * s, 11 * s), '#ffcf8a', x, 2 + 10 * s, z, { emit: 1.05 }); for (const dx of [-6, 6]) for (const dz of [-6, 6]) B.add(box(1.3, 22 * s, 1.3), '#2a2420', x + dx * s, 2 + 11 * s, z + dz * s); B.add(cyl(1, 9 * s, 8 * s, 4), '#2a2420', x, 27 * s, z, { ry: Math.PI / 4 }); glow(R, '#ffaa55', 80 * s, x, 14 * s, z + 10, .4); pool(R, '#ffaa55', 100 * s, x, z + 6, .25); }
      palmPot(B, -188, b + 56, 1.25, '#e4ddd0'); palmPot(B, 248, b + 92, 1, '#c8714a'); grassPot(B, -232, b + 100, 1.1, '#e4ddd0');
      pool(R, '#ffc890', Math.max(c.tw, c.td) * 2.4 + 80, 0, c.td * .5 + 14, .1);
      lightBar(c.G, c.t, c.S, 0);
    }
  },
  /* ------------------------------------------------ tropical beach */
  beach: {
    name: 'Tropical beach', bg: '#9fd4ee', fill: '#fff6e8', fillK: 1, sky: '#e4f6ff', ground: '#d8bc8a', amb: '#a8b4c0', outdoor: true,
    lights: c => [L(-260, 420, 160, '#fff0d0', 2.2, 330), L(220, 120, c.back, '#cfeaff', .35, 200)],
    build(B, R, c) {
      const shore = c.back - 130, s = sand();
      outdoors(B, c, sky('tropic', [[0, '#1d6fc4'], [.4, '#4fa6e2'], [.62, '#a8dcf2'], [.72, '#e6f6f6'], [1, '#e6f6f6']], { clouds: [[9, .34, .62, '255,255,255', .4, 80, 24], [14, .55, .68, '255,255,255', .35, 90, 9]] }), { skyY: 110 });
      water(R, { y: -3, z: shore, len: 700, shore, near: '#4fdccc', far: '#1668a8', sun: '#e8fbff', sunX: -130 });
      ring(B, hills('cay', '#4f8a72', .62, .9), 880, 90, -20, 1);
      const front = 1150, d = front - shore + 24, gnd = plane(2200, d, 150, 110), P = gnd.attributes.position, U = gnd.attributes.uv;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), wz = -y + (front + shore - 24) / 2, far = clamp(Math.hypot(Math.max(0, Math.abs(x) - 130), Math.max(0, wz - c.back - 20, c.back - 60 - wz)) / 90, 0, 1); P.setZ(i, (Math.sin(x * .021 + y * .013) * 3 + Math.sin(x * .05 - y * .06) * 1.4) * far + (wz < shore + 6 ? -6 : 0)); U.setXY(i, x / 190, y / 190); }
      gnd.computeVertexNormals(); B.add(gnd, '#ffffff', 0, 0, (front + shore - 24) / 2, { rx: -Math.PI / 2, map: s, floor: { w: c.tw / 2 + 6, d: c.td / 2 + 6 } });
      B.add(plane(2200, 46, 40, 2), '#b79a6c', 0, .7, shore + 26, { rx: -Math.PI / 2 });
      // palms
      for (const [x, z, h, lean] of [[-205, c.back - 46, 205, 46], [-258, c.back + 26, 150, 22], [228, c.back - 60, 190, -52]]) {
        const top = [x + lean, h, z], pts = [[x, -4, z], [x + lean * .14, h * .36, z], [x + lean * .48, h * .72, z], top];
        B.add(tube(pts, 6, 40, 10), '#8a6c48', 0, 0, 0);
        const curve = new T3.CatmullRomCurve3(pts.map(p => new V(...p))); for (let t = .05; t < .97; t += .055) { const p = curve.getPoint(t); B.add(new T3.TorusGeometry(6.1, 1.2, 6, 16), '#6b5236', p.x, p.y, p.z, { rx: Math.PI / 2 }); }
        const fr = frondGeo(108, 44, 66, 24, 25);
        for (let i = 0; i < 11; i++) B.add(fr, pick(['#2f8a44', '#46a04c', '#237038', '#68ae48']), ...top, { ry: i / 11 * TAU + rr(-.2, .2), rz: rr(-.15, .5), sx: rr(.8, 1.15) });
        for (let i = 0; i < 4; i++) B.add(ball(6.5, 12, 10), '#6a4a26', top[0] + Math.cos(i * 1.7) * 7, h - 8, z + Math.sin(i * 1.7) * 7);
      }
      // thatched umbrella and a lounger
      { const ux = 118, uz = c.back - 6; B.add(cyl(2.2, 2.6, 118, 10), '#8a6a45', ux, 59, uz); B.add(cyl(2, 52, 30, 44), '#c9a45c', ux, 126, uz); B.add(cyl(52, 55, 7, 44, true), '#a88442', ux, 108.5, uz);
        for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; B.add(box(1.4, rr(7, 13), .8), pick(['#b8923f', '#cfae66', '#9a7836']), ux + Math.cos(a) * 54, 101, uz + Math.sin(a) * 54, { ry: -a + Math.PI / 2 }); }
        const lx = 130, lz = c.back + 34; B.add(soft(34, 4, 76, 2), '#a87a4c', lx, 19, lz); B.add(soft(32, 7, 66, 3.4), '#f4f0e6', lx, 24, lz + 4); B.add(soft(32, 7, 30, 3.4), '#f4f0e6', lx, 36, lz - 37, { rx: .72 }); for (const dx of [-15, 15]) for (const dz of [-30, 30]) B.add(box(3, 18, 3), '#7a5634', lx + dx, 9, lz + dz); B.add(soft(30, 3, 16, 1.4), '#2f9ab0', lx, 29, lz + 18); }
      // rocks, driftwood, shells
      for (const [x, z, r] of [[-168, c.back - 8, 19], [-140, c.back + 2, 11], [-186, c.back + 14, 8], [252, c.back + 40, 24], [228, c.back + 58, 12], [-300, shore + 40, 34]]) B.add(rockGeo(r, .3), pick(['#8a8278', '#9a9084', '#767068']), x, r * .45, z, { sy: .72 });
      B.add(tube([[-130, 5, c.back + 72], [-96, 9, c.back + 66], [-70, 5, c.back + 80], [-44, 4, c.back + 76]], 4.2, 30, 8), '#a8927a', 0, 0, 0); B.add(tube([[-96, 9, c.back + 66], [-88, 22, c.back + 58], [-92, 32, c.back + 52]], 2, 16, 6), '#a8927a', 0, 0, 0);
      for (let i = 0; i < 46; i++) B.add(ball(rr(1.2, 3), 10, 6), pick(['#f6e8d8', '#e8b8a0', '#fff6ee', '#d89880']), rr(-230, 230), .8, rr(c.back - 40, c.back + 130), { sy: .4, sx: rr(.8, 1.5), ry: rr(0, TAU) });
      lightBar(c.G, c.t, c.S, 0);
    }
  },
  /* ------------------------------------------------ Japanese garden */
  garden: {
    name: 'Japanese garden', bg: '#c8d4d0', fill: '#f4f6ee', fillK: .9, sky: '#e8f4f0', ground: '#8a8a6a', amb: '#98a2a0', outdoor: true,
    lights: c => [L(-240, 380, 140, '#fff0d8', 1.7, 300), L(150, 80, c.back + 50, '#ffb46a', 1.2, 46)],
    build(B, R, c) {
      const b = c.back - 60;
      outdoors(B, c, sky('mist', [[0, '#8fb0c4'], [.42, '#c3d6d8'], [.62, '#eceee4'], [.72, '#f4ead8'], [1, '#e8e4d4']], { sun: [.59, .47, 26, '255,236,200'], clouds: [[10, .2, .55, '255,255,255', .3, 150, 16]] }), { skyY: 120 });
      ring(B, hills('far', '#a9bfbf', .2, .66), 900, 250, -40, 1); ring(B, hills('mid', '#7d9a94', .4, .82), 760, 200, -50, 1);
      // raked gravel with rings round the stones
      const stones = [[-132, c.back + 26, 27], [150, c.back + 4, 22], [196, c.back + 96, 15]];
      const W = 900, D = c.front - b, gravel = tex('rake' + Math.round(c.back) + ':' + Math.round(D), 1024, 1024, (x, TW, TH) => {
        const X = wx => (wx + W / 2) / W * TW, Z = wz => (wz - b) / D * TH, sx = TW / W, sz = TH / D;
        x.fillStyle = '#cfc9ba'; x.fillRect(0, 0, TW, TH); speckle(x, TW, TH, 26000, .22, 2.6);
        const groove = () => { x.strokeStyle = 'rgba(90,82,64,.3)'; x.lineWidth = 3; x.stroke(); x.save(); x.translate(0, 3); x.strokeStyle = 'rgba(255,252,240,.55)'; x.lineWidth = 2; x.stroke(); x.restore(); };
        for (let wz = b + 6; wz < c.front; wz += 9) { x.beginPath(); for (let px = 0; px <= TW; px += 8) x.lineTo(px, Z(wz) + Math.sin(px * .018 + wz * .02) * 2.4); groove(); }
        for (const [rx, rz, r] of stones) { x.fillStyle = '#cfc9ba'; x.beginPath(); x.ellipse(X(rx), Z(rz), (r + 38) * sx, (r + 38) * sz, 0, 0, TAU); x.fill(); for (let q = r + 8; q < r + 40; q += 8) { x.beginPath(); x.ellipse(X(rx), Z(rz), q * sx, q * sz, 0, 0, TAU); groove(); } }
      });
      B.add(plane(W, D, 80, 80), '#ffffff', 0, 0, (c.front + b) / 2, { rx: -Math.PI / 2, map: gravel, floor: { w: c.tw / 2 + 6, d: c.td / 2 + 6 } });
      B.add(plane(2200, 2200, 24, 24), '#bfb9aa', 0, -.8, 250, { rx: -Math.PI / 2 });
      for (const [x, z, r] of stones) {
        B.add(rockGeo(r, .3), '#6d7068', x, r * .5, z, { sy: .85 }); B.add(rockGeo(r * .55, .32), '#62665e', x + r * 1.05, r * .24, z + r * .4, { sy: .7 });
        for (let i = 0; i < 16; i++) { const a = rr(0, TAU), q = r * rr(.6, 1.25); B.add(ball(rr(5, 11), 8, 5), pick(['#4a7034', '#5d8440', '#3c5e2c']), x + Math.cos(a) * q, 0, z + Math.sin(a) * q, { sy: .34 }); }
      }
      // bamboo fence
      for (let x = -420; x <= 420; x += 7.4) { const h = 92 + rr(-3, 3), col = pick(['#b59a58', '#a88c4a', '#c2a866', '#99864a']); B.add(stick(3.2, 3.4, h), col, x, h / 2, b + 4); B.add(stick(3.6, 3.6, 1.2), '#7a6530', x, h * .62, b + 4); B.add(stick(3.6, 3.6, 1.2), '#7a6530', x, h * .26, b + 4); }
      for (const y of [20, 74]) B.add(cyl(2.4, 2.4, 850, 8), '#5a4824', 0, y, b + 9, { rz: Math.PI / 2 });
      // tall bamboo grove behind the fence on the right
      for (let i = 0; i < 34; i++) { const x = rr(150, 400), z = b - rr(8, 90), h = rr(190, 290), col = pick(['#6f8a3a', '#83a046', '#5c7a30']); B.add(stick(2.4, 3, h), col, x, h / 2, z); for (let y = 30; y < h; y += 34) B.add(stick(3.4, 3.4, 1.4), '#4c6424', x, y, z); foliage(B, x, h - 20, z, 22, 18, 34, ['#6f9a3a', '#86b048', '#56802c'], 16, 2.6); }
      // red maple
      { const tz = b + 22, tx = -176; B.add(tube([[tx - 8, 0, tz], [tx - 2, 55, tz], [tx + 14, 100, tz + 4], [tx + 10, 148, tz]], 7, 30, 10), '#4a362a', 0, 0, 0);
        for (const br of [[[tx + 6, 82, tz], [tx + 48, 122, tz + 10], [tx + 80, 130, tz + 14]], [[tx + 10, 110, tz], [tx - 34, 142, tz + 6], [tx - 62, 156, tz]], [[tx + 12, 130, tz], [tx + 34, 172, tz], [tx + 48, 190, tz]]]) B.add(tube(br, 2.6, 16, 6), '#4a362a', 0, 0, 0);
        const reds = ['#c2342a', '#d8502c', '#a82824', '#e0743a', '#b83a30'];
        for (const [x, y, z, r] of [[tx + 80, 138, tz + 16, 34], [tx - 62, 166, tz + 4, 38], [tx + 46, 196, tz, 36], [tx + 6, 176, tz + 6, 48], [tx + 26, 136, tz + 10, 30], [tx - 26, 134, tz + 4, 28]]) foliage(B, x, y, z, 260, r, r * .42, reds, 8, 3.4);
        for (let i = 0; i < 70; i++) B.add(leafGeo(6, 2.6), pick(reds), tx + rr(-40, 130), 1.2, tz + rr(0, 110), { ry: rr(0, TAU) }); }
      // stone lantern
      { const x = 138, z = c.back + 52, st = '#94968c'; B.add(cyl(13, 16, 8, 6), st, x, 4, z); B.add(cyl(5, 6.5, 34, 6), st, x, 25, z); B.add(cyl(14, 10, 7, 6), st, x, 45, z); B.add(box(15, 15, 15), '#ffc678', x, 56, z, { emit: 1.05 }); for (const dx of [-8, 8]) for (const dz of [-8, 8]) B.add(box(3.4, 17, 3.4), st, x + dx, 56, z + dz); B.add(cyl(6, 22, 11, 6), '#80847a', x, 69, z); B.add(ball(4.4, 12, 8), st, x, 79, z); glow(R, '#ffb055', 90, x, 56, z + 14, .42); pool(R, '#ffb055', 110, x, z + 10, .2); }
      // clipped shrubs and stepping stones
      for (const [x, z, r] of [[-236, c.back + 6, 30], [-266, c.back + 50, 20], [240, c.back - 14, 34], [276, c.back + 40, 22], [60, b + 34, 22], [88, b + 28, 16]]) { B.add(rockGeo(r, .09), '#3e6a32', x, r * .55, z, { sy: .72 }); foliage(B, x, r * .7, z, 80, r * 1.02, r * .42, ['#4f8038', '#3c682c', '#6a9444'], 5, 2.4); }
      for (let i = 0; i < 7; i++) B.add(rockGeo(17, .18), '#8b8e86', -74 - i * 30 + (i % 2) * 8, 1, c.td / 2 + 20 + i * 8 - 70 + (i % 2) * 14, { sy: .18, sx: rr(1, 1.25) });
      lightBar(c.G, c.t, c.S, 0);
    }
  },
  /* ------------------------------------------------ rooftop at dusk */
  rooftop: {
    name: 'Rooftop at dusk', bg: '#1a1a34', fill: '#ffd4b4', fillK: .75, sky: '#c8ccf8', ground: '#4a3a3c', amb: '#5c5872', outdoor: true,
    lights: c => [L(-300, 150, c.back - 40, '#ff8a70', 1.0, 210), L(146, 46, c.back + 78, '#ff9a48', 1.5, 38), L(0, 230, c.back + 20, '#ffc888', 1.0, 90), L(0, 280, 260, '#9aacff', .7, 220)],
    build(B, R, c) {
      const b = c.back - 56;
      outdoors(B, c, sky('dusk', [[0, '#0a0f2c'], [.4, '#2a2a62'], [.56, '#6a4a80'], [.66, '#d4707a'], [.72, '#ffa878'], [1, '#ffb884']], { stars: .42, clouds: [[10, .44, .64, '255,140,130', .15, 140, 11], [7, .2, .46, '60,56,110', .24, 160, 18]] }), { skyY: 110 });
      const lit = ['#ffd58a', '#ffe9bd', '#9fd4ff', '#ffb86a'];
      ring(B, city('c3', '#5a4a78', lit, .1, .34, .74), 900, 540, -200, 3); ring(B, city('c2', '#362e58', lit, .2, .26, .64), 640, 440, -215, 2); ring(B, city('c1', '#1a1834', lit, .26, .16, .5), 450, 340, -225, 2);
      const d = c.front - b, fl = plane(640, d, 60, 60), U = fl.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 640 / 200, U.getY(i) * d / 200);
      B.add(fl, '#ffffff', 0, 0, (c.front + b) / 2, { rx: -Math.PI / 2, map: tiles('slate', [96, 92, 100], 4, '#2a2830', 9), floor: { w: c.tw / 2 + 6, d: c.td / 2 + 6 } });
      B.add(box(640, 240, 4), '#1c1a28', 0, -122, b - 4);
      B.add(box(640, 24, 16), '#56525e', 0, 12, b + 2); B.add(box(648, 4, 20), '#8a8690', 0, 26, b + 2);
      glassRail(B, R, -310, 310, b + 2, 28, 40, '#8c8a94', '#b0aeb8');
      // planters with grasses along the edge
      for (const x of [-214, -140, 216]) { B.add(soft(62, 30, 26, 3), '#2a2830', x, 15, b + 30); for (let i = 0; i < 110; i++) B.add(bladeGeo(rr(24, 58), 1.1, rr(4, 20)), pick(['#8a9a68', '#c2a86a', '#76845a', '#d8bc7c']), x + rr(-27, 27), 29, b + 30 + rr(-9, 9), { ry: rr(0, TAU) }); }
      // outdoor sofa and fire table
      B.add(plane(230, 140, 16, 12), '#ffffff', 112, .9, c.back + 62, { rx: -Math.PI / 2, map: weave('outrug', '#6a5650', '#c8b49c') });
      sofa(B, 150, c.back + 18, -.14, 140, '#3c4252', '#d9d0c2', { pillows: ['#d8764a', '#4a7a80'], leg: '#15141a' });
      { const x = 146, z = c.back + 80; B.add(soft(58, 24, 34, 3), '#3a3840', x, 12, z); B.add(box(44, 1.4, 20), '#14120f', x, 24.6, z); for (let i = 0; i < 26; i++) B.add(rockGeo(rr(1.6, 3), .2), '#2a2420', x + rr(-19, 19), 25.6, z + rr(-7, 7));
        for (let i = 0; i < 24; i++) B.add(bladeGeo(rr(7, 19), rr(1.4, 2.6), rr(-5, 5)), pick(['#ff7a22', '#ffa830', '#ffd060', '#ff5a18']), x + rr(-17, 17), 25, z + rr(-5, 5), { emit: 1.25, ry: rr(-.5, .5) }); glow(R, '#ff8a30', 110, x, 34, z + 12, .5); pool(R, '#ff8a30', 160, x, z + 6, .24); }
      for (const [x, s] of [[-258, 1.15], [268, .95]]) palmPot(B, x, c.back + 30, s, '#d8d0c4');
      for (const x of [-250, 250]) B.add(cyl(2.4, 3, 228, 10), '#201c24', x, 114, b + 14);
      stringLights(B, R, [-250, 226, b + 14], [0, 214, b + 40], 44, 10); stringLights(B, R, [0, 214, b + 40], [250, 226, b + 14], 44, 10);
      pool(R, '#ffc8a0', Math.max(c.tw, c.td) * 2.4 + 80, 0, c.td * .5 + 14, .1);
      lightBar(c.G, c.t, c.S, 0);
    }
  }
};

/* the whole set grows with the tank, so a public-aquarium tank gets the same composition as a desk one */
const scaleFor = t => Math.max(1, t.w / 190, t.h / 110, t.d / 150);

function build(def, scene, G, t, S) {
  seed = 11;
  const fy = -S.standH, k = scaleFor(t);
  const R = new T3.Group(); R.position.y = fy; R.scale.setScalar(k); G.add(R);
  const sh = Math.max(20, S.standH) / k, tw = t.w / k, td = t.d / k, th = t.h / k, H = 300;
  const c = { t, S, G, k, sh, tw, td, th, H, W: 430, back: -(td / 2 + 125), front: Math.max(560, td / 2 + 420), ceil: H * k };
  const lights = def.lights(c); lights.push(L(0, sh + th + 14, 10, '#fff0da', .8, 80));
  const B = builder(lights, C(def.amb));
  def.build(B, R, c);
  B.build(R);
  if (scene.domeMat) scene.domeMat.visible = false;
}

const names = {}; for (const k in SCENES) { names[k] = SCENES[k].name; A.LOOKS[k] = SCENES[k]; }
A.ROOMS = Object.assign({ lounge: A.ROOMS.lounge }, names);
const buildRoom = A.buildRoom;
A.buildRoom = function (kind, scene, G, tank, S) {
  const def = SCENES[kind];
  if (!def) { if (scene.domeMat) scene.domeMat.visible = true; return buildRoom.apply(this, arguments); }
  scene.dayMats = [];
  try { build(def, scene, G, tank, S); } catch (e) { A.fail(e); return false; }
  if (def.outdoor) scene.ctl.maxDistance = 700;
  return true;
};
const SP = A.Scene.prototype, buildEnv = SP.buildEnv;
SP.buildEnv = function () {   // big sets need a longer view distance
  const r = buildEnv.apply(this, arguments);
  if (A.LOOKS[this.S.room]) { const far = 2400 * scaleFor(this.tank) + Math.max(this.tank.w, this.tank.d) * 4; if (far > this.cam.far) { this.cam.far = far; this.cam.updateProjectionMatrix(); } }
  return r;
};
})();
