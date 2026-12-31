/* Evening lounge: a warm, quiet room with a walnut cabinet and rimless glass.
   All light on the room is painted into vertex colours once, so the whole room is a handful of cheap draw calls. */
(function () {
const A = window.AQ, T3 = window.THREE, TAU = Math.PI * 2, clamp = A.clamp;
const V = T3.Vector3, C = h => new T3.Color(h);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();

/* ------------------------------------------------------------ textures */
function tex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T3.RepeatWrapping; t.userData.keep = true; return t;
}
const cache = {};
const once = (k, f) => cache[k] || (cache[k] = f());
const herringbone = () => once('floor', () => {
  const s = 500, P = 48, n = 5, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'), img = x.createImageData(s, s), d = img.data, w = s / (2 * n);
  const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, mod = (a, m) => ((a % m) + m) % m;
  for (let py = 0; py < s; py++) for (let px = 0; px < s; px++) {
    const u = px / w, v = py / w, i = Math.floor(u), j = Math.floor(v), m = mod(i - j, 2 * n);
    const horiz = m < n, a = horiz ? u - (i - m) : v - (j - (2 * n - 1 - m)), b = horiz ? v - j : u - i;   // along / across the plank
    const id = horiz ? hash(mod(j, 2 * n), mod(i - m, 2 * n)) : hash(mod(i, 2 * n) + 31, mod(j - (2 * n - 1 - m), 2 * n));
    const gap = Math.min(b, 1 - b) * w < .9 || Math.min(a, n - a) * w < .9;
    const grain = Math.sin((b * 9 + id * 20) * 2.3 + Math.sin(a * 1.7 + id * 9) * 1.4) * .5 + .5;
    const l = gap ? .45 : .82 + id * .32 + grain * .1, o = (py * s + px) * 4;
    d[o] = 122 * l; d[o + 1] = 82 * l; d[o + 2] = 50 * l; d[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = T3.RepeatWrapping; t.userData.keep = true; return t;
});
const wood = () => once('wood', () => tex(512, 512, (x, W, H) => {
  x.fillStyle = '#c9a078'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 240; i++) { const gx = rnd() * W, a = rr(.05, .3); x.strokeStyle = rnd() < .6 ? `rgba(60,30,12,${a})` : `rgba(255,226,190,${a * .6})`; x.lineWidth = rr(.6, 4); x.beginPath(); x.moveTo(gx, 0); for (let y = 0; y <= H; y += 64) x.lineTo(gx + Math.sin(y * .012 + i) * rr(1, 6), y); x.stroke(); }
}, 1));
const stone = () => once('stone', () => tex(256, 256, (x, W, H) => {
  x.fillStyle = '#d9d3c6'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { x.fillStyle = rnd() < .5 ? `rgba(120,108,92,${rr(.05, .3)})` : `rgba(255,252,244,${rr(.1, .5)})`; x.beginPath(); x.arc(rnd() * W, rnd() * H, rr(.5, 2.2), 0, TAU); x.fill(); }
  for (let i = 0; i < 7; i++) { x.strokeStyle = 'rgba(130,118,100,.16)'; x.lineWidth = rr(.6, 2); x.beginPath(); let px = rnd() * W, py = rnd() * H; x.moveTo(px, py); for (let k = 0; k < 6; k++) x.lineTo(px += rr(-30, 46), py += rr(-20, 24)); x.stroke(); }
}, 1));
const painting = () => once('art', () => tex(512, 340, (x, W, H) => {
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e3cfa8'); g.addColorStop(1, '#cda87c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#c8643a'; x.beginPath(); x.arc(W * .68, H * .3, 38, 0, TAU); x.fill();
  [['#8a9a8e', .52, 60], ['#55736b', .66, 46], ['#2f4f4a', .78, 34], ['#1d3330', .9, 20]].forEach(([c, base, amp], k) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 8; i++) x.lineTo(i * W / 8, H * base - (i % 2 ? amp : amp * .2) * rr(.4, 1.3) + (k === 3 ? 10 : 0)); x.lineTo(W, H); x.fill(); });
  for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '0,0,0'},.04)`; x.fillRect(rnd() * W, rnd() * H, 2, 2); }
}));
const nightView = () => once('night', () => tex(512, 640, (x, W, H) => {
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d1a30'); g.addColorStop(.6, '#203a55'); g.addColorStop(1, '#2b3a3c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(220,235,255,${rr(.2, .8)})`; x.fillRect(rnd() * W, rnd() * H * .35, 1.6, 1.6); }
  for (let layer = 0; layer < 2; layer++) { x.fillStyle = layer ? '#07130f' : '#132a2a'; for (let i = 0; i < 90; i++) { const cx = rnd() * W, cy = H * (.66 + layer * .14) + rr(-50, 40); x.beginPath(); x.ellipse(cx, cy, rr(18, 46), rr(24, 70), 0, 0, TAU); x.fill(); } x.fillRect(0, H * (.74 + layer * .12), W, H); }
  for (let i = 0; i < 9; i++) { const cx = rnd() * W, cy = H * rr(.66, .82), r = rr(3, 9), gr = x.createRadialGradient(cx, cy, 0, cx, cy, r * 3); gr.addColorStop(0, 'rgba(255,205,130,.85)'); gr.addColorStop(1, 'rgba(255,190,110,0)'); x.fillStyle = gr; x.fillRect(cx - r * 3, cy - r * 3, r * 6, r * 6); }
}));
const glowTex = () => once('glow', () => tex(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(.6, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));

/* ------------------------------------------------------------ baked builder */
function builder(lights, amb) {
  const bins = new Map(), p = new V(), n = new V(), l = new V(), nm = new T3.Matrix3(), M = new T3.Matrix4(), Q = new T3.Quaternion(), E = new T3.Euler();
  return {
    /** add a geometry with a flat colour (or a texture), lit by the room lamps */
    add(geo, color, x, y, z, o = {}) {
      const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      M.compose(new V(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), new V(o.sx || 1, o.sy || 1, o.sz || 1)); nm.getNormalMatrix(M);
      const key = o.map ? o.map.uuid : 'flat'; let b = bins.get(key); if (!b) bins.set(key, b = { map: o.map || null, alpha: !!o.alpha, p: [], c: [], u: [] });
      const base = C(color), em = o.emit;
      for (let i = 0; i < P.count; i++) {
        p.fromBufferAttribute(P, i).applyMatrix4(M); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        b.p.push(p.x, p.y, p.z);
        let r, gg, bb;
        if (em) { r = base.r * em; gg = base.g * em; bb = base.b * em; }
        else {
          let lr = amb.r, lg = amb.g, lb = amb.b;
          for (const L of lights) { l.set(L.x - p.x, L.y - p.y, L.z - p.z); const d = l.length() || 1, lam = Math.max(0, n.dot(l) / d) * .75 + .25, k = L.i * lam / (1 + (d / L.r) * (d / L.r)); lr += L.c.r * k; lg += L.c.g * k; lb += L.c.b * k; }
          let ao = .55 + .45 * clamp(p.y / 55, 0, 1); if (n.y > .9 && p.y < 3) ao = 1;
          if (o.floor) { const dx = Math.max(0, Math.abs(p.x) - o.floor.w), dz = Math.max(0, Math.abs(p.z) - o.floor.d); ao *= .3 + .7 * clamp(Math.hypot(dx, dz) / 38, 0, 1); }
          r = base.r * lr * ao; gg = base.g * lg * ao; bb = base.b * lb * ao;
        }
        b.c.push(r, gg, bb); b.u.push(U ? U.getX(i) * (o.uvx || 1) : 0, U ? U.getY(i) * (o.uvy || 1) : 0);
      }
    },
    build(G) {
      for (const b of bins.values()) {
        const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(b.p, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(b.c, 3)); if (b.map) g.setAttribute('uv', new T3.Float32BufferAttribute(b.u, 2)); g.computeBoundingSphere();
        const m = new T3.MeshBasicMaterial({ vertexColors: true, map: b.map, fog: false, toneMapped: false, alphaTest: b.alpha ? .5 : 0 }); const mesh = new T3.Mesh(g, m); mesh.matrixAutoUpdate = false; G.add(mesh);
      }
    }
  };
}
/** box with softly rounded edges, for cushions and furniture */
function soft(w, h, d, r, seg = 4) {
  const g = new T3.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2), P = g.attributes.position, N = g.attributes.normal, p = new V(), q = new V();
  r = Math.min(r, w / 2, h / 2, d / 2);
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i);
    q.set(clamp(p.x, -w / 2 + r, w / 2 - r), clamp(p.y, -h / 2 + r, h / 2 - r), clamp(p.z, -d / 2 + r, d / 2 - r));
    p.sub(q); const l = p.length(); if (l > 1e-5) { p.divideScalar(l); N.setXYZ(i, p.x, p.y, p.z); p.multiplyScalar(r).add(q); P.setXYZ(i, p.x, p.y, p.z); }
  }
  return g;
}
const box = (w, h, d, s = 1) => new T3.BoxGeometry(w, h, d, s, s, s);
const cyl = (a, b, h, s = 24, open) => new T3.CylinderGeometry(a, b, h, s, 4, open);
const plane = (w, h, sx = 1, sy = 1) => new T3.PlaneGeometry(w, h, sx, sy);

function glow(G, color, size, x, y, z, op, flat) {
  const m = new T3.MeshBasicMaterial({ map: glowTex(), color: C(color), transparent: true, opacity: op, depthWrite: false, blending: T3.AdditiveBlending, fog: false, toneMapped: false });
  const s = new T3.Mesh(plane(size, size), m); s.position.set(x, y, z); if (flat) s.rotation.x = -Math.PI / 2; s.renderOrder = 2; G.add(s); return s;
}

/* ------------------------------------------------------------ the room */
function lounge(scene, G, t, S) {
  seed = 7;
  const fy = -S.standH, k = Math.max(1, t.w / 190, t.h / 110, t.d / 150);
  const R = new T3.Group(); R.position.y = fy; R.scale.setScalar(k); G.add(R);
  const sh = Math.max(20, S.standH) / k, tw = t.w / k, td = t.d / k, th = t.h / k;
  const back = -(td / 2 + 125), W = 430, H = 300, front = Math.max(560, td / 2 + 420);
  const warm = C('#ffc48a'), cool = C('#86a9d6');
  const lights = [
    { x: -74, y: 118, z: back + 45, c: warm, i: 2.1, r: 62 },
    { x: 84, y: 160, z: back + 50, c: warm, i: 1.9, r: 70 },
    { x: 0, y: sh + th + 14, z: 10, c: C('#fff0da'), i: 1.0, r: 90 },
    { x: -260, y: 190, z: back + 60, c: cool, i: .5, r: 120 },
    { x: 140, y: 220, z: 320, c: C('#ffd9ae'), i: .7, r: 190 }
  ];
  const B = builder(lights, C('#4a4442').multiplyScalar(1.0));
  const floorTex = herringbone(), woodTex = wood();

  // floor, walls, ceiling
  const floor = plane(W * 2, front - back, 72, 72), U = floor.attributes.uv; for (let i = 0; i < U.count; i++) { const u = U.getX(i) * W * 2 / 170, v = U.getY(i) * (front - back) / 170; U.setXY(i, (u + v) * .7071, (v - u) * .7071); }
  B.add(floor, '#b9a794', 0, 0, (front + back) / 2, { rx: -Math.PI / 2, map: floorTex, floor: { w: tw / 2 + 6, d: td / 2 + 6 } });
  B.add(plane(W * 2, H, 90, 40), '#53514e', 0, H / 2, back);
  B.add(plane(front - back, H, 40, 20), '#4a4744', -W, H / 2, (front + back) / 2, { ry: Math.PI / 2 });
  B.add(plane(front - back, H, 40, 20), '#4a4744', W, H / 2, (front + back) / 2, { ry: -Math.PI / 2 });
  B.add(plane(W * 2, H, 20, 12), '#4c4440', 0, H / 2, front, { ry: Math.PI });
  B.add(plane(W * 2, front - back, 16, 16), '#3b3632', 0, H, (front + back) / 2, { rx: Math.PI / 2 });
  B.add(box(W * 2, 8, 2.4, 1), '#2b221d', 0, 4, back + 1.2);

  // tall window with night garden, mullions and curtains
  const wx = -168;
  B.add(plane(118, 210), '#ffffff', wx, 112, back + .6, { map: nightView(), emit: .9 });
  for (const dx of [-59, -20, 20, 59]) B.add(box(3.4, 214, 4), '#141110', wx + dx, 112, back + 2.4);
  for (const y of [8, 76, 146, 217]) B.add(box(122, 3.4, 4), '#141110', wx, y, back + 2.4);
  for (const side of [-1, 1]) {
    const cw = 46, g = plane(cw, 236, 48, 14), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, Math.sin(x / cw * TAU * 4.5) * 4.4 * (1 - (y + 118) / 800) + Math.sin(x * .7) * .5); }
    g.computeVertexNormals(); B.add(g, '#44505e', wx + side * 76, 120, back + 9);
  }
  B.add(cyl(1.4, 1.4, 220, 8), '#2a2420', wx, 240, back + 9, { rz: Math.PI / 2 });

  // walnut sideboard with books and ceramics
  const sb = -64;
  B.add(soft(96, 44, 36, 1.5), '#8a6246', sb, 34, back + 20, { map: woodTex });
  for (const dx of [-32, 0, 32]) { B.add(box(29, 36, .8), '#7a543b', sb + dx, 34, back + 38.4, { map: woodTex }); B.add(box(1.2, 10, 1.4), '#c79c58', sb + dx + 9, 38, back + 39.4); }
  for (const dx of [-42, 42]) B.add(cyl(1.6, 1, 12, 8), '#231a14', sb + dx, 6, back + 30);
  B.add(cyl(6.5, 9, 22, 24), '#8e3b2c', sb - 10, 67, back + 20); B.add(cyl(2, 2, 6, 10), '#2a2220', sb - 10, 80, back + 20);
  B.add(cyl(13, 18, 20, 28, true), '#ffd7a0', sb - 10, 93, back + 20, { emit: .96 }); B.add(cyl(13, 13, 1, 28), '#e8b47a', sb - 10, 103, back + 20, { emit: .9 });
  B.add(new T3.SphereGeometry(7, 20, 14), '#26211f', sb + 24, 64, back + 22, { sy: 1.15 }); B.add(cyl(2.2, 3, 7, 12), '#26211f', sb + 24, 73, back + 22);
  B.add(cyl(11, 6, 5, 28), '#d8cfc0', sb + 3, 58.5, back + 27);
  { let bx = sb + 30; for (const [w, h, c] of [[4, 22, '#5d6e66'], [3, 19, '#b0673f'], [5, 24, '#d5c6aa'], [3.4, 17, '#3c4a5c']]) { B.add(box(w, h, 15), c, bx + w / 2, 56 + h / 2, back + 16); bx += w + .4; } }

  // painting with a picture light, shelf wall behind the tank
  B.add(box(84, 58, 2.5), '#1b140f', 6, 170, back + 1.6); B.add(plane(78, 52), '#c9c0b4', 6, 170, back + 3.2, { map: painting(), emit: .62 });
  B.add(box(40, 1.6, 3), '#b08a4c', 6, 202, back + 6, { emit: .7 }); glow(R, '#ffc57a', 120, 6, 180, back + 4.2, .1);
  for (const y of [208, 234]) { B.add(box(70, 3, 18), '#7b5640', -118, y, back + 9, { map: woodTex }); let bx = -148; while (bx < -114) { const w = rr(2.4, 4.6), h = rr(13, 20); B.add(box(w, h, 11), ['#6d5a48', '#8b4a36', '#3f5450', '#b7a688', '#2f3440'][(rnd() * 5) | 0], bx + w / 2, y + 1.5 + h / 2, back + 9); bx += w + .35; } B.add(new T3.SphereGeometry(6, 16, 12), y > 220 ? '#c9b79a' : '#8e3b2c', -96, y + 7.5, back + 9); }

  // sofa with cushions, rug and side table
  const sx = 100, sz = back + 46;
  B.add(soft(168, 26, 68, 9), '#bcae98', sx, 26, sz); B.add(soft(168, 46, 22, 10), '#b3a590', sx, 55, sz - 26);
  for (const side of [-1, 1]) B.add(soft(22, 42, 70, 10), '#b3a590', sx + side * 88, 38, sz);
  for (let i = -1; i <= 1; i++) { B.add(soft(52, 15, 54, 7), '#c6b9a3', sx + i * 53, 44, sz + 6); B.add(soft(50, 32, 14, 7), '#c2b49e', sx + i * 53, 63, sz - 12, { rx: -.16 }); }
  B.add(soft(32, 30, 12, 6), '#b4572c', sx - 56, 63, sz - 2, { rz: .16, rx: -.2 }); B.add(soft(30, 28, 12, 6), '#3f5142', sx + 54, 63, sz - 2, { rz: -.14, rx: -.2 });
  for (const dx of [-90, 90]) for (const dz of [-28, 28]) B.add(cyl(2.4, 1.4, 13, 8), '#2a1d14', sx + dx, 6.5, sz + dz);
  B.add(soft(230, 1.6, 120, .7, 6), '#6d4c3c', sx - 6, .9, sz + 58);
  B.add(cyl(22, 22, 3, 40), '#8a6246', sx - 74, 38, sz + 66, { map: woodTex }); B.add(cyl(2.6, 2.6, 36, 10), '#221a15', sx - 74, 19, sz + 66); B.add(cyl(14, 14, 2, 24), '#221a15', sx - 74, 2, sz + 66);
  B.add(box(20, 3, 14), '#d8cbb0', sx - 72, 41, sz + 66, { ry: .3 }); B.add(box(17, 2.4, 12), '#8b4a36', sx - 72, 43.6, sz + 66, { ry: .5 });

  // floor lamp
  B.add(cyl(14, 15, 3, 28), '#2c2622', 84, 1.5, back + 14); B.add(cyl(1.1, 1.1, 168, 10), '#b08a4c', 84, 84, back + 14);
  B.add(cyl(15, 23, 28, 32, true), '#ffdaa8', 84, 176, back + 14, { emit: .95 }); B.add(cyl(15, 15, 1, 32), '#e8b47a', 84, 190, back + 14, { emit: .9 });

  // large leafy plant in the corner
  const px = 252, pz = back + 40;
  B.add(cyl(19, 13, 36, 28), '#3b352f', px, 18, pz);
  const leaf = new T3.SphereGeometry(1, 12, 8);
  for (let i = 0; i < 46; i++) { const a = rr(0, TAU), rad = rr(4, 40), y = rr(48, 142) - rad * .3, c = ['#3f6b3a', '#2f5532', '#547f45'][(rnd() * 3) | 0];
    B.add(leaf, c, px + Math.cos(a) * rad, y, pz + Math.sin(a) * rad * .6, { sx: rr(8, 15), sy: 1.2, sz: rr(5, 9), ry: -a, rz: rr(-.6, .3) }); }
  B.add(cyl(1.6, 2.4, 80, 8), '#4a3a28', px, 72, pz);

  B.build(R);
  glow(R, '#ffb866', 120, sb - 10, 93, back + 33, .42); glow(R, '#ffc58a', 140, 84, 176, back + 27, .38);
  glow(R, '#ffab55', 150, sb - 10, 57, back + 40.5, .2, true); glow(R, '#ffab55', 190, 124, 1.9, back + 70, .16, true);
  glow(R, '#ffe2bd', Math.max(tw, td) * 2.6 + 80, 0, .7, td * .5 + 14, .1, true);

  lightBar(G, t, S, H * k);
}

/* slim light bar above the tank: hung from the ceiling indoors, on two slim legs outdoors (in tank units) */
function lightBar(G, t, S, ceil) {
  const bar = new T3.Group(), yb = t.h + Math.max(9, t.h * .24);
  const dark = new T3.MeshBasicMaterial({ color: 0x0c0b0a, fog: false, toneMapped: false }), lit = new T3.MeshBasicMaterial({ color: C('#fff1d8'), fog: false, toneMapped: false });
  const bw = t.w * .84, bd = clamp(t.d * .22, 4, 30);
  const top = new T3.Mesh(box(bw, 1.6, bd), dark); top.position.y = yb; bar.add(top);
  const led = new T3.Mesh(box(bw * .97, .35, bd * .8), lit); led.position.y = yb - .95; bar.add(led);
  const edge = new T3.Mesh(box(bw * .97, .25, .25), lit); edge.position.set(0, yb - .55, bd / 2 + .05); bar.add(edge);
  for (const s of [-1, 1]) {
    const len = ceil ? ceil - yb - S.standH : yb - t.h, wire = new T3.Mesh(cyl(ceil ? .14 : .45, ceil ? .14 : .45, len, 6), dark);
    wire.position.set(s * (ceil ? bw * .42 : bw * .5 - .6), ceil ? yb + len / 2 : yb - len / 2, ceil ? 0 : -t.d * .46); bar.add(wire);
    if (!ceil) { const arm = new T3.Mesh(box(.9, .9, t.d * .46), dark); arm.position.set(s * (bw * .5 - .6), yb, -t.d * .23); bar.add(arm); }
  }
  bar.userData.sharp = true; bar.traverse(o => o.userData.sharp = true);
  if (!t.curved) G.add(bar);
}

A.ROOMS = Object.assign({ lounge: 'Evening lounge' }, A.ROOMS);
const buildRoom = A.buildRoom;
A.buildRoom = function (kind, scene, G, tank, S) {
  if (kind !== 'lounge') return buildRoom.apply(this, arguments);
  scene.dayMats = [];
  try { lounge(scene, G, tank, S); } catch (e) { A.fail(e); return false; }
  return true;
};

A.kit = { builder, soft, box, cyl, plane, glow, tex, wood, stone, herringbone, lightBar };
A.LOOKS = { lounge: { bg: '#15110e', fill: '#ffe4c4', fillK: .7, sky: '#f6f0e6', ground: '#7a6550' } };

/* ------------------------------------------------------------ cabinet */
function cabinet(scene, G) {
  const t = scene.tank, S = scene.S, h = S.standH, round = t.fp !== 'rect';
  const woodTex = wood(), stoneTex = stone(), col = C(S.standColor);
  const tone = { walnut: '#a9714a', black: '#3a3531', white: '#eee8dc', oak: '#e3bd8a' }[S.stand] || col;
  const mk = (c, o) => { const m = new T3.MeshStandardMaterial(Object.assign({ color: C(c), roughness: .5 }, o)); m.fog = false; return m; };
  const flatStand = S.stand === 'white' || S.stand === 'black';
  const body = mk(tone, { map: flatStand ? null : woodTex, roughness: .48 }), door = mk(tone, { map: flatStand ? null : woodTex, roughness: .42 });
  const dark = mk('#140f0c', { roughness: .8 }), top = mk('#e9e2d4', { map: stoneTex, roughness: .32 }), brass = mk('#d9ac5f', { roughness: .28, metalness: .85 });
  const add = (g, m, x, y, z) => { const o = new T3.Mesh(g, m); o.position.set(x, y, z); o.castShadow = false; o.receiveShadow = true; G.add(o); return o; };
  const lip = clamp(Math.max(t.w, t.d) * .025, 1.6, 4), th = clamp(h * .055, 2.4, 6), ph = clamp(h * .09, 3, 9), bh = h - th - ph;
  /** many thin half-round slats merged into one mesh */
  const reeds = (list, rad, len) => {
    if (!list.length) return; const m = new T3.InstancedMesh(new T3.CylinderGeometry(rad, rad, len, 8, 1, true), door, list.length), M = new T3.Matrix4();
    list.forEach(([x, y, z], i) => m.setMatrixAt(i, M.makeTranslation(x, y, z))); m.instanceMatrix.needsUpdate = true; m.receiveShadow = true; m.frustumCulled = false; G.add(m);
  };
  if (round) {
    const R = Math.max(t.A, t.B) * 1.0 + lip, sq = t.fp === 'ellipse' ? (t.B + lip) / (t.A + lip) : 1, seg = t.fp === 'hex' ? 6 : 64;
    const disc = (r, hh, m, y) => { const o = add(new T3.CylinderGeometry(r, r, hh, seg), m, 0, y, 0); if (t.fp === 'ellipse') o.scale.z = sq; return o; };
    disc(R + lip * .7, th, top, -th / 2 - .05);
    disc(R - lip, bh, t.fp === 'hex' ? body : dark, -th - bh / 2);
    disc(R - lip * 2.2, ph, dark, -h + ph / 2);
    if (t.fp !== 'hex') {
      const n = clamp(Math.round(TAU * (R - lip) / 2.6), 30, 180), rad = TAU * (R - lip) / n * .52, list = [];
      for (let i = 0; i < n; i++) { const a = i / n * TAU; list.push([Math.cos(a) * (R - lip), -th - bh / 2, Math.sin(a) * (R - lip) * sq]); }
      reeds(list, rad, bh);
    }
    return;
  }
  const W = t.w + lip * 2, D = t.d + lip * 2;
  add(new T3.BoxGeometry(W + lip * 1.6, th, D + lip * 1.6), top, 0, -th / 2 - .05, 0);
  add(new T3.BoxGeometry(W, bh, D), body, 0, -th - bh / 2, 0);
  add(new T3.BoxGeometry(W - 6, ph, D - 6), dark, 0, -h + ph / 2, -1.5);
  const n = clamp(Math.round(W / 34), 2, 10), dw = W / n, dh = bh - 2.4, y = -th - bh / 2, z = D / 2, list = [];
  for (let i = 0; i < n; i++) {
    const cx = -W / 2 + dw * (i + .5);
    add(new T3.BoxGeometry(dw - .9, dh, .7), dark, cx, y, z + .36);
    const ns = Math.max(4, Math.floor((dw - 2.2) / 2.3)), step = (dw - 1.8) / ns;
    for (let j = 0; j < ns; j++) list.push([cx - (dw - 1.8) / 2 + step * (j + .5), y, z + .62]);
    const side = i % 2 ? -1 : 1, hx = cx + side * (dw / 2 - 3.2);
    add(new T3.CylinderGeometry(.55, .55, Math.min(14, dh * .26), 12), brass, hx, y + dh * .2, z + 2.3);
  }
  reeds(list, Math.min(1.15, ((W / n) - 1.8) / Math.max(4, Math.floor((W / n - 2.2) / 2.3)) * .5), dh);
}
const SP = A.Scene.prototype, stand = SP.buildStand, fit = SP.fit;
SP.fit = function () {   // look slightly down on the tank, as you would standing in the room
  fit.call(this);
  if (this.immersive() || !this.S || !A.LOOKS[this.S.room]) return;
  const tg = this.ctl.target, d = this.cam.position.distanceTo(tg), el = .23;
  this.cam.position.set(tg.x, tg.y + Math.sin(el) * d, tg.z + Math.cos(el) * d); this.ctl.update();
};
SP.buildStand = function (G) {
  const S = this.S, t = this.tank;
  if (A.LOOKS[S.room] && ['walnut', 'black', 'white', 'oak'].includes(S.stand) && t.w <= 700 && S.standH > 12) return cabinet(this, G);
  return stand.call(this, G);
};

/* ------------------------------------------------------------ the new clean default look */
const LOOK = { room: 'lounge', hdBackdrop: 'scene', back: 'smoke', waterColor: '#4f9a92', murk: .45, tint: .05, hdCaustics: 1.7, glassTint: '#cfeee6', glassOpacity: .05 };
Object.assign(A.WATER.clear, { color: LOOK.waterColor, murk: LOOK.murk, haze: .5, tint: LOOK.tint });
Object.assign(A.BACKS, { smoke: 'Clear glass (see the room)' });
const OLD = { room: 'living', hdBackdrop: 'soft', back: 'water', waterColor: '#1288a0', tint: .16, hdCaustics: 1.15, glassTint: '#9fe8e8', glassOpacity: .07 };
Object.assign(A.DEFAULTS, LOOK, { lk: 1 });
/** tanks saved before this look keep anything the person had changed, and pick up the new look where they had not */
A.relook = st => {
  if (!st || st.lk) return st;
  if ((st.hdBackdrop === undefined || st.hdBackdrop === 'soft') && st.room !== 'none') st.room = 'lounge';   // the old room was hidden behind the blurred backdrop
  for (const k in OLD) if (st[k] === undefined || st[k] === OLD[k]) st[k] = LOOK[k];
  if (st.water === 'clear' && st.waterColor === LOOK.waterColor) { st.murk = LOOK.murk; st.rayHaze = Math.min(st.rayHaze || .5, .5); }
  st.lk = 1; return st;
};
const look = SP.look, update = SP.update, frame = SP.buildFrame;
SP.look = function () {
  look.call(this);
  const S = this.S, L = S && A.LOOKS[S.room]; if (!L || this.immersive()) return;
  this.fill.color.set(L.fill); this.fill.intensity *= L.fillK; this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground);
  if (S.hdBackdrop === 'scene' || !S.hd) { const c = this.roomBg || (this.roomBg = C('#000')); c.set(L.bg); this.sc.background = c; }
};
SP.update = function () {   // from outside the glass the water stays clear; murk settings still thicken it
  const r = update.apply(this, arguments), f = this.sc.fog;
  if (this.S && this.S.hd && !this.immersive()) f.far = f.near + (f.far - f.near) * 2.6;
  return r;
};
SP.buildFrame = function (G) {   // rimless: the polished glass edges replace the old dark silicone line
  const S = this.S; if (S.hd && S.frame === 'thin' && S.frameColor === '#0f1418') return;
  return frame.apply(this, arguments);
};
})();
