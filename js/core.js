/* Aquarium Studio core: helpers, tank footprints, terrain, species database and the fish brain.
   Pure logic (no three.js) so it can be unit-tested in Node. */
(function (root) {
const AQ = root.AQ = root.AQ || {};
const R = Math.random, TAU = Math.PI * 2;
const rr = (a, b) => a + (b - a) * R();
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
const hs = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vn(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf), L = lerp, H = (i, j, k) => hs(xi + i, yi + j, zi + k);
  return L(L(L(H(0, 0, 0), H(1, 0, 0), u), L(H(0, 1, 0), H(1, 1, 0), u), v), L(L(H(0, 0, 1), H(1, 0, 1), u), L(H(0, 1, 1), H(1, 1, 1), u), v), w);
}
const fbm = (x, y, z) => vn(x, y, z) * .55 + vn(x * 2.1, y * 2.1, z * 2.1) * .28 + vn(x * 4.3, y * 4.3, z * 4.3) * .17;
AQ.U = { R, TAU, rr, cl, lerp, wrap, hs, vn, fbm };

/* ------------------------------------------------------------------ tank footprints (all convex) */
AQ.SHAPES = {
  rect: 'Rectangle', round: 'Round / cylinder', hex: 'Hexagon', oct: 'Octagon', bow: 'Bow-front',
  dshape: 'Half-round (D)', quarter: 'Quarter-round corner', pent: 'Corner (cut)', tri: 'Triangle corner'
};
function polyFor(kind, w, d) {
  const a = w / 2, b = d / 2, P = [];
  const ell = (n, rx, rz) => { for (let i = 0; i < n; i++) { const t = i / n * TAU; P.push([rx * Math.cos(t), rz * Math.sin(t)]); } };
  switch (kind) {
    case 'round': ell(48, a, b); break;
    case 'hex': ell(6, a, b); break;
    case 'oct': ell(8, a, b); break;
    case 'bow': { const bow = d * .22; P.push([-a, -b], [a, -b]); for (let i = 0; i <= 14; i++) { const t = i / 14 * Math.PI; P.push([a * Math.cos(t), b - bow + bow * Math.sin(t)]); } break; }
    case 'dshape': { P.push([-a, -b], [a, -b]); for (let i = 1; i < 18; i++) { const t = i / 18 * Math.PI; P.push([a * Math.cos(t), -b + d * Math.sin(t)]); } break; }
    case 'quarter': { P.push([-a, -b]); for (let i = 0; i <= 14; i++) { const t = i / 14 * Math.PI / 2; P.push([-a + w * Math.cos(t), -b + d * Math.sin(t)]); } break; }
    case 'pent': P.push([-a, -b], [a, -b], [a, -b + d * .45], [-a + w * .45, b], [-a, b]); break;
    case 'tri': P.push([-a, -b], [a, -b], [-a, b]); break;
    default: P.push([-a, -b], [a, -b], [a, b], [-a, b]);
  }
  return P;
}
AQ.footprint = function (kind, w, d) {
  const poly = polyFor(kind, w, d); let cx = 0, cz = 0;
  poly.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= poly.length; cz /= poly.length;
  const E = [];
  for (let i = 0; i < poly.length; i++) {
    const A = poly[i], B = poly[(i + 1) % poly.length], tx = B[0] - A[0], tz = B[1] - A[1], len = Math.hypot(tx, tz);
    if (len < 1e-6) continue;
    let nx = tz / len, nz = -tx / len; const mx = (A[0] + B[0]) / 2 - cx, mz = (A[1] + B[1]) / 2 - cz;
    if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
    E.push({ ax: A[0], az: A[1], bx: B[0], bz: B[1], nx, nz, d: nx * A[0] + nz * A[1], len });
  }
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; poly.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); });
  const fp = { kind, w, d, poly, E, x0, x1, z0, z1, cx, cz };
  fp.inside = (x, z, m) => { m = m || 0; for (const e of E) if (e.nx * x + e.nz * z - e.d + m > 0) return false; return true; };
  fp.clamp = (p, m) => { m = m || 0; let moved = false; for (let it = 0; it < 24; it++) { let any = false; for (const e of E) { const s = e.nx * p.x + e.nz * p.z - e.d + m; if (s > 0) { p.x -= e.nx * s; p.z -= e.nz * s; any = true; moved = true; } } if (!any) break; }
    for (let k = 0; k < 40 && !fp.inside(p.x, p.z, m * .5); k++) { p.x += (cx - p.x) * .15; p.z += (cz - p.z) * .15; moved = true; }
    return moved; };
  fp.edgeDist = (x, z) => { let m = 1e9; for (const e of E) m = Math.min(m, e.d - (e.nx * x + e.nz * z)); return m; };
  fp.rand = m => { for (let i = 0; i < 40; i++) { const x = rr(x0, x1), z = rr(z0, z1); if (fp.inside(x, z, m)) return { x, z }; } return { x: cx, z: cz }; };
  return fp;
};

/* ------------------------------------------------------------------ terrain */
AQ.terrain = {
  hills: 1, slope: 0, d: 50,
  h(x, z) {
    const t = vn(x * .03, 0, z * .03), s = this.slope * (.5 - z / this.d);
    return Math.max(0, this.hills * (t - .2) * 7 + s);
  }
};

/* ------------------------------------------------------------------ species database (sizes in cm) */
// kind: swim | crawl | bottom | surface | jelly | octo | sessile       cruise: body lengths per second
const FISH = [
  [/greatBarracuda/, { len: 120, cruise: .9, turn: 1.4, predator: 1, depth: [.3, .85], tags: ['predator', 'ocean', 'big'] }],
  [/barracuda/, { len: 90, cruise: 1, turn: 1.5, predator: 1, depth: [.3, .85], tags: ['predator', 'ocean', 'big'] }],
  [/shark/, { len: 130, cruise: .7, turn: 1.1, predator: 1, depth: [.25, .8], tags: ['predator', 'reef', 'ocean', 'big'] }],
  [/dolphin/, { len: 220, cruise: .8, turn: 1, depth: [.35, .9], tags: ['ocean', 'big'] }],
  [/moonJelly/, { kind: 'jelly', len: 28, cruise: .12, depth: [.2, .9], tags: ['jelly', 'ocean'] }],
  [/jelly/, { kind: 'jelly', len: 22, cruise: .12, depth: [.2, .9], tags: ['jelly', 'ocean'] }],
  [/octopus/, { kind: 'octo', len: 55, cruise: .35, turn: 1.6, depth: [.03, .4], tags: ['reef', 'ruins'] }],
  [/mantisShrimp/, { kind: 'crawl', len: 10, cruise: .8, tags: ['crawler', 'reef'] }],
  [/hermit/, { kind: 'crawl', len: 6, cruise: .6, tags: ['crawler', 'reef'] }],
  [/reefCrab/, { kind: 'crawl', len: 9, cruise: .7, tags: ['crawler', 'reef'] }],
  [/crab/, { kind: 'crawl', len: 6, cruise: .8, tags: ['crawler', 'reef', 'lagoon'] }],
  [/shrimp/, { kind: 'crawl', len: 5, cruise: .8, tags: ['crawler', 'reef'] }],
  [/urchin/, { kind: 'crawl', len: 12, cruise: .12, tags: ['crawler', 'reef'] }],
  [/snail|turbo/, { kind: 'crawl', len: 8, cruise: .12, tags: ['crawler', 'reef', 'lagoon'] }],
  [/slug/, { kind: 'crawl', len: 12, cruise: .15, tags: ['crawler', 'garden'] }],
  [/aphid/, { kind: 'crawl', len: 2.5, cruise: .5, tags: ['crawler', 'garden'] }],
  [/mantis/, { kind: 'crawl', len: 9, cruise: .5, tags: ['crawler', 'garden'] }],
  [/clam/, { kind: 'sessile', len: 45, cruise: 0, tags: ['crawler', 'reef'] }],
  [/beelzebufo/, { kind: 'crawl', len: 22, cruise: .5, turn: 2, tags: ['crawler', 'lagoon'] }],
  [/frog/, { kind: 'crawl', len: 7, cruise: .6, turn: 2.2, tags: ['crawler', 'lagoon', 'garden'] }],
  [/crocodile/, { kind: 'crawl', len: 180, cruise: .25, turn: .8, predator: 1, tags: ['predator', 'crawler', 'lagoon', 'big'] }],
  [/penguin/, { len: 45, cruise: 1.3, turn: 2, depth: [.1, .85], tags: ['arctic'] }],
  [/duck|gull/, { kind: 'surface', len: 40, cruise: .4, tags: ['lagoon'] }],
  [/turtle/, { len: 75, cruise: .55, turn: 1, depth: [.3, .85], tags: ['reef', 'lagoon', 'big'] }],
  [/stingray|manta/, { len: 80, cruise: .6, turn: 1.2, depth: [.03, .22], flat: 1, tags: ['reef', 'ocean'] }],
  [/moray|eel/, { len: 110, cruise: .4, turn: 1.6, predator: 1, depth: [.02, .3], tags: ['predator', 'ruins', 'reef'] }],
  [/coelacanth/, { len: 90, cruise: .5, turn: 1.1, depth: [.15, .6], tags: ['ocean', 'ruins'] }],
  [/grouper/, { len: 55, cruise: .5, turn: 1.2, predator: 1, depth: [.1, .5], tags: ['predator', 'reef', 'ruins'] }],
  [/tuna/, { len: 70, cruise: 1.3, turn: 1.6, school: [6, 14], depth: [.25, .9], tags: ['ocean'] }],
  [/clownfish/, { len: 8, cruise: 1.1, school: [2, 4], depth: [.2, .6], tags: ['reef', 'tropical'] }],
  [/royalGramma/, { len: 7, cruise: 1.2, school: [3, 6], depth: [.2, .65], tags: ['reef', 'tropical', 'ruins'] }],
  [/cardinal/, { len: 7, cruise: 1, school: [5, 9], depth: [.15, .55], tags: ['reef', 'tropical', 'ruins'] }],
  [/firefish/, { len: 8, cruise: 1.3, school: [3, 6], depth: [.3, .8], tags: ['reef', 'tropical'] }],
  [/yellowTang/, { len: 17, cruise: 1, school: [3, 6], depth: [.2, .8], tags: ['reef', 'tropical'] }],
  [/blueTang/, { len: 25, cruise: 1, school: [3, 5], depth: [.2, .8], tags: ['reef', 'tropical'] }],
  [/foxface|rabbitfish/, { len: 22, cruise: .8, school: [1, 2], depth: [.15, .7], tags: ['reef', 'tropical'] }],
  [/flameAngel/, { len: 10, cruise: .7, school: [1, 2], depth: [.25, .8], tags: ['reef', 'tropical'] }],
  [/angelfish/, { len: 15, cruise: .7, school: [1, 3], depth: [.25, .8], tags: ['reef', 'tropical', 'garden', 'lagoon'] }],
  [/wrasse/, { len: 10, cruise: 1.2, school: [1, 2], depth: [.1, .7], tags: ['reef'] }],
  [/reefFish/, { len: 14, cruise: .9, school: [2, 4], depth: [.2, .8], tags: ['reef', 'tropical'] }],
  [/guppy/, { len: 4.5, cruise: 1.5, school: [6, 12], depth: [.2, .85], tags: ['garden', 'lagoon', 'tropical'] }],
  [/koi/, { len: 45, cruise: .6, turn: 1.1, school: [1, 3], depth: [.12, .7], tags: ['pond', 'lagoon'] }],
  [/goby/, { kind: 'bottom', len: 9, cruise: .8, turn: 2.5, tags: ['crawler', 'lagoon', 'garden', 'reef'] }],
  [/neon|tetra/, { len: 4, cruise: 1.6, school: [6, 12], depth: [.3, .8], tags: ['garden', 'tropical'] }]
];
const FISHCI = FISH.map(([re, v]) => [new RegExp(re.source, 'i'), v]);
AQ.fishProfile = function (id) {
  let o = {}; for (const [re, v] of FISHCI) if (re.test(id)) { o = v; break; }
  const kind = o.kind || 'swim', len = o.len || 15;
  const p = {
    id, kind, len, cruise: o.cruise != null ? o.cruise : 1, turn: o.turn || (kind === 'swim' ? cl(3.2 - Math.log10(len) * 1.1, 1, 3) : 1.8),
    predator: !!o.predator, flat: !!o.flat, depth: o.depth || [.15, .85], tags: o.tags || ['tropical'],
    school: o.school || [1, 1], maxPitch: o.flat ? .35 : (o.predator ? .5 : .7)
  };
  p.schooling = p.school[1] > 1; return p;
};
const PLANTS = [
  [/seagrass|grass|reed|sugarCane|horsetail|bamboo|taro|marram|meadow|corn/i, { h: .34, sway: 1, tags: ['grass'] }],
  [/algae|kelp|frond/i, { h: .5, sway: 1.1, tags: ['kelp'] }],
  [/lily/i, { h: .12, sway: .15, tags: ['lily'], surface: 1 }],
  [/anemone|xenia|polyp|mushroom|coral|bladder|fungus/i, { h: .2, sway: .7, tags: ['coral'] }],
  [/fern|moss|leafLitter|pile|weed|thistle|daisy|dandelion|celandine|iceplant|tumble|cempas|buddleia|cowParsley/i, { h: .2, sway: .6, tags: ['low'] }],
  [/log|root|snag|dead|trunk/i, { h: .42, sway: 0, tags: ['wood'] }],
  [/tree|palm|pine|redwood|maple|magnolia|ginkgo|cottonwood|rowan|espino|mesquite|sapling|coppice|banana|nopal|ramada/i, { h: .62, sway: .35, tags: ['tree'] }],
  [/bush|shrub|sage|creosote|thorn|columnar|mahute/i, { h: .32, sway: .45, tags: ['shrub'] }]
];
AQ.plantProfile = id => { for (const [re, v] of PLANTS) if (re.test(id)) return { h: v.h, sway: v.sway, tags: v.tags, surface: !!v.surface }; return { h: .3, sway: .5, tags: ['other'], surface: false }; };
const PROPS = [
  [/^ball|basketball|apple/i, { f: .12, tags: ['toy'] }],
  [/castle|gatehouse|saloon|shack|tent|mine|fountain|windmill|pool|jet|halfTrack|dragonSkeleton|crashBarrier|ramada|diverProp/i, { f: .75, tags: ['structure', 'shelter'] }],
  [/skull|chest|orb|cart|table|rack|sign|board|churn|koiPond|stair|ladder/i, { f: .4, tags: ['decor', 'shelter'] }],
  [/vent|bubbleColumn/i, { f: .3, tags: ['bubbles'], emit: 1 }],
  [/fence|railing|string|light|run$|bunting|vine|guirnalda|festoon|papel|clothes|windsock|beacon/i, { f: .7, tags: ['lines'] }]
];
AQ.propProfile = id => { for (const [re, v] of PROPS) if (re.test(id)) return { f: v.f, tags: v.tags, emit: !!v.emit }; return { f: .45, tags: ['decor'], emit: false }; };
AQ.prettyName = id => id.replace(/_/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());

/* ------------------------------------------------------------------ fish brain */
function mkFish(sp, W, o) {
  o = o || {};
  const p = o.pos || randomSpot(sp, W, sp.len), th = R() * TAU;
  const f = {
    sp, mode: modeOf(sp.kind), b: o.b || null, pos: { x: p.x, y: p.y, z: p.z }, yaw: th, pitch: 0, roll: 0, speed: sp.cruise * sp.len * .5,
    tgt: { x: p.x, y: p.y, z: p.z }, tgtT: 0, grp: null, state: 'cruise', stateT: 0, hunger: R() * .6, huntCd: rr(5, 15), prey: null,
    userScale: o.userScale || 1, speedMul: o.speedMul || 1, ph: R() * TAU, restT: 0, jet: 0, dyaw: 0, depth: null, L: sp.len, ratio: .5, vy: 0
  };
  f.L = lenOf(f, W); return f;
}
const modeOf = k => k === 'crawl' || k === 'bottom' ? 'floor' : k === 'surface' ? 'surface' : k === 'jelly' ? 'jelly' : k === 'sessile' ? 'sessile' : 'swim';
function range(f, W) {
  const sp = f.sp, wy = W.waterY, d = f.depth || sp.depth, lo = Math.max(2 + f.L * .25, d[0] * wy), hi = Math.max(lo + 4, Math.min(wy - f.L * .3 - 1, d[1] * wy));
  return [lo, hi];
}
function randomSpot(sp, W, L) {
  const q = W.fp.rand(L * .8 + 2), wy = W.waterY, d = sp.depth || [.15, .85], mode = modeOf(sp.kind);
  let y = rr(d[0], d[1]) * wy;
  if (mode === 'floor' || mode === 'sessile') y = W.floorH(q.x, q.z); else if (mode === 'surface') y = wy - L * .25;
  return { x: q.x, y, z: q.z };
}
const lenOf = (f, W) => { let L = f.sp.len * (W.params.fishScale || 1) * f.userScale; if (W.params.fit !== false) L = Math.min(L, Math.max(4, Math.min(W.waterY * .6, W.fp.w * .3)) * Math.max(1, f.userScale)); return L; };
AQ.lenOf = lenOf;
AQ.newFish = (sp, W, o) => mkFish(sp, W, o);
AQ.setFishMode = (f, b) => { const nat = modeOf(f.sp.kind); f.b = b; f.mode = b === 'bottom' ? 'floor' : (nat === 'floor' ? 'swim' : nat); };
AQ.worldDefaults = () => ({ params: { speed: 1.2, fit: true, schooling: true, predators: true, avoid: true, fishScale: 1, daylight: 1 }, fish: [], foods: [], obstacles: [], waterY: 55, fp: AQ.footprint('rect', 120, 50), floorH: (x, z) => AQ.terrain.h(x, z), time: 0 });

function steer(f, W, dt) {                       // returns the desired direction vector (not normalised)
  const sp = f.sp, L = f.L, p = f.pos, D = { x: 0, y: 0, z: 0 }, fp = W.fp, [y0, y1] = range(f, W);
  const fx = Math.sin(f.yaw) * Math.cos(f.pitch), fy = Math.sin(f.pitch), fz = Math.cos(f.yaw) * Math.cos(f.pitch);
  const add = (v, k) => { D.x += v.x * k; D.y += v.y * k; D.z += v.z * k; };
  // --- goal
  const tg = f.tgt; let gx = tg.x - p.x, gy = tg.y - p.y, gz = tg.z - p.z; const gl = Math.hypot(gx, gy, gz) || 1;
  D.x += gx / gl; D.y += gy / gl * .8; D.z += gz / gl;
  // --- other fish
  const school = sp.schooling && W.params.schooling && f.b !== 'drift';
  let cx = 0, cy = 0, cz = 0, ax = 0, ay = 0, az = 0, n = 0, sx = 0, sy = 0, sz = 0;
  for (const o of W.fish) {
    if (o === f || o.mode === 'sessile') continue;
    const dx = p.x - o.pos.x, dy = p.y - o.pos.y, dz = p.z - o.pos.z, d2 = dx * dx + dy * dy + dz * dz, same = o.grp === f.grp && o.sp === sp;
    const near = (L + o.L) * .6;
    if (d2 < near * near && d2 > 1e-6) { const d = Math.sqrt(d2), k = (near - d) / near; sx += dx / d * k; sy += dy / d * k; sz += dz / d * k; }
    if (school && same && d2 < L * L * 140) { n++; cx += o.pos.x; cy += o.pos.y; cz += o.pos.z; ax += Math.sin(o.yaw) * Math.cos(o.pitch); ay += Math.sin(o.pitch); az += Math.cos(o.yaw) * Math.cos(o.pitch); }
    if (W.params.predators && f.mode === 'swim' && o.sp.predator && !sp.predator && o.L > L * 2.2 && d2 < (o.L * 5) * (o.L * 5)) {
      const d = Math.sqrt(d2) || 1; sx += dx / d * 2.4; sy += dy / d * 1.2; sz += dz / d * 2.4; f.state = 'flee'; f.stateT = 1.6;
    }
  }
  D.x += sx * 1.8; D.y += sy * 1.4; D.z += sz * 1.8;
  if (n) {
    cx = cx / n - p.x; cy = cy / n - p.y; cz = cz / n - p.z; const cd = Math.hypot(cx, cy, cz);
    if (cd > L * 2.5) { D.x += cx / cd * .7; D.y += cy / cd * .5; D.z += cz / cd * .7; }
    const al = Math.hypot(ax, ay, az) || 1; D.x += ax / al * .6; D.y += ay / al * .3; D.z += az / al * .6;
  }
  if (W.params.avoid === false) return D;
  // --- walls (footprint), water surface and floor
  const mg = L * 2 + 4 + f.speed * (.7 + .5 / sp.turn);
  for (const e of fp.E) {
    const d = e.d - (e.nx * p.x + e.nz * p.z);
    if (d < mg) { const k = (1 - d / mg); D.x -= e.nx * k * k * 3.2; D.z -= e.nz * k * k * 3.2; }
  }
  const ahead = L * 1.5 + f.speed * 1.1;
  if (!fp.inside(p.x + fx * ahead, p.z + fz * ahead, L * .6)) {
    const tx = fp.cx - p.x, tz = fp.cz - p.z, tl = Math.hypot(tx, tz) || 1; D.x += tx / tl * 1.6; D.z += tz / tl * 1.6;
  }
  if (f.mode === 'swim') {
    const my = L * 1.2 + 4;
    if (p.y < y0 + my) D.y += (1 - (p.y - y0) / my) * 2; if (p.y > y1 - my) D.y -= (1 - (y1 - p.y) / my) * 2;
  }
  // --- decor obstacles
  for (const o of W.obstacles) {
    const dx = p.x - o.x, dy = (f.mode === 'floor' ? 0 : p.y - o.y), dz = p.z - o.z, d = Math.hypot(dx, dy, dz) || 1, Rr = o.r + L * 1.1 + f.speed * .5;
    if (d < Rr) { const k = (Rr - d) / Rr * 2.6; D.x += dx / d * k; D.y += dy / d * k * .7; D.z += dz / d * k; }
  }
  return D;
}

function pickTarget(f, W) {
  const sp = f.sp, [y0, y1] = range(f, W), m = f.L * 1.5 + 3;
  if (f.mode === 'swim' && sp.schooling && W.params.schooling && f.b !== 'drift' && f.grp) {
    const g = f.grp; if (g.t <= 0 || !g.tgt) { const q = W.fp.rand(m + 6); g.tgt = { x: q.x, y: rr(y0, y1), z: q.z }; g.t = rr(7, 13); }
    const off = f.off || (f.off = { x: rr(-1, 1) * f.L * 3, y: rr(-.5, .5) * f.L * 2, z: rr(-1, 1) * f.L * 3 });
    f.tgt.x = g.tgt.x + off.x; f.tgt.y = cl(g.tgt.y + off.y, y0, y1); f.tgt.z = g.tgt.z + off.z; f.tgtT = rr(2, 4);
  } else {
    const q = W.fp.rand(m); f.tgt.x = q.x; f.tgt.z = q.z; f.tgtT = rr(5, 12);
    f.tgt.y = f.mode === 'floor' ? W.floorH(q.x, q.z) : f.mode === 'surface' ? W.waterY - f.L * .25 : rr(y0, y1);
  }
}

function stepSwim(f, W, dt) {
  const sp = f.sp, L = f.L, P = W.params, day = .35 + .65 * (P.daylight == null ? 1 : P.daylight);
  f.tgtT -= dt; f.stateT -= dt; f.huntCd -= dt; f.hunger += dt / 80;
  if (f.grp) f.grp.t -= dt / Math.max(1, f.grp.n * .15);
  if (f.state === 'flee' && f.stateT <= 0) f.state = 'cruise';
  // hunting: predators stalk smaller swimmers, then lose interest (nothing is ever eaten)
  if (sp.predator && P.predators && f.state === 'cruise' && f.huntCd <= 0) {
    let best = null, bd = L * 9; for (const o of W.fish) { if (o.mode !== 'swim' || o.sp.predator || o.L > L * .4) continue; const d = Math.hypot(o.pos.x - f.pos.x, o.pos.y - f.pos.y, o.pos.z - f.pos.z); if (d < bd) { bd = d; best = o; } }
    if (best) { f.state = 'hunt'; f.stateT = rr(4, 7); f.prey = best; } f.huntCd = rr(14, 28);
  }
  if (f.state === 'hunt') { if (f.stateT <= 0 || !f.prey) f.state = 'cruise'; else { f.tgt.x = f.prey.pos.x; f.tgt.y = f.prey.pos.y; f.tgt.z = f.prey.pos.z; f.tgtT = 1; } }
  // feeding
  if (f.state === 'cruise' && W.foods.length && !sp.predator && f.hunger > .5) {
    let best = null, bd = 90; for (const fd of W.foods) { const d = Math.hypot(fd.x - f.pos.x, fd.y - f.pos.y, fd.z - f.pos.z); if (d < bd) { bd = d; best = fd; } }
    if (best) { f.state = 'feed'; f.stateT = 6; f.food = best; }
  }
  if (f.state === 'feed') {
    const fd = f.food; if (!fd || fd.dead || f.stateT <= 0) f.state = 'cruise';
    else { f.tgt.x = fd.x; f.tgt.y = fd.y; f.tgt.z = fd.z; f.tgtT = 1; if (Math.hypot(fd.x - f.pos.x, fd.y - f.pos.y, fd.z - f.pos.z) < L * .7 + 1.5) { fd.dead = true; f.hunger = 0; f.state = 'cruise'; } }
  }
  if (f.state === 'cruise' || f.state === 'flee') {
    if (f.tgtT <= 0 || Math.hypot(f.tgt.x - f.pos.x, f.tgt.y - f.pos.y, f.tgt.z - f.pos.z) < L * 1.3) pickTarget(f, W);
  }
  if (f.mode === 'jelly') return stepJelly(f, W, dt);
  const D = steer(f, W, dt), dl = Math.hypot(D.x, D.y, D.z);
  let dyaw = 0;
  if (dl > 1e-4) {
    const yd = Math.atan2(D.x, D.z), pd = cl(Math.atan2(D.y, Math.hypot(D.x, D.z)), -sp.maxPitch, sp.maxPitch);
    dyaw = wrap(yd - f.yaw); const turn = sp.turn * (f.state === 'flee' ? 1.6 : 1) * dt, ap = cl(dyaw, -turn, turn);
    f.yaw = wrap(f.yaw + ap); f.pitch += cl(pd - f.pitch, -1.1 * dt, 1.1 * dt); f.dyaw = lerp(f.dyaw, ap / dt, Math.min(1, dt * 6));
  }
  f.roll += (cl(-f.dyaw * .22, -.45, .45) - f.roll) * Math.min(1, dt * 4);
  let base = sp.cruise * L * f.speedMul * P.speed * day;
  if (f.mode === 'swim' && sp.flat) base *= .8;
  base = Math.min(base, .5 * Math.min(W.fp.w, W.fp.d) * sp.turn);
  let tgtSp = base * (f.state === 'flee' ? 2.6 : f.state === 'hunt' ? 2.2 : f.state === 'feed' ? 1.1 : 1);
  if (f.sp.kind === 'octo') { f.jet -= dt; if (f.jet <= 0 && R() < dt * .08) f.jet = .9; if (f.jet > 0) tgtSp = base * 4; }
  tgtSp *= 1 - .55 * Math.min(1, Math.abs(dyaw) / (Math.PI * .6));
  f.speed += cl(tgtSp - f.speed, -base * 2 * dt, base * 1.4 * dt);
  f.ratio = base > 0 ? f.speed / base : 0;
  const cp = Math.cos(f.pitch); f.pos.x += Math.sin(f.yaw) * cp * f.speed * dt; f.pos.y += Math.sin(f.pitch) * f.speed * dt; f.pos.z += Math.cos(f.yaw) * cp * f.speed * dt;
  constrain(f, W, dt, true);
}
function constrain(f, W, dt, allowY) {
  const [y0, y1] = range(f, W), L = f.L;
  if (W.fp.clamp(f.pos, L * .5 + 1)) { const t = Math.atan2(W.fp.cx - f.pos.x, W.fp.cz - f.pos.z); const tl = f.sp.turn * 1.5 * dt; f.yaw = wrap(f.yaw + cl(wrap(t - f.yaw), -tl, tl)); f.speed *= .98; }
  if (allowY) {
    const fl = W.floorH(f.pos.x, f.pos.z) + L * (f.sp.flat ? .12 : .3) + 1;
    f.pos.y = cl(f.pos.y, Math.max(y0 * .5, fl), Math.max(y1, fl + 1));
  }
}
function stepJelly(f, W, dt) {
  const L = f.L, [y0, y1] = range(f, W), t = W.time, day = .5 + .5 * (W.params.daylight == null ? 1 : W.params.daylight);
  const D = steer(f, W, dt); const dl = Math.hypot(D.x, D.z);
  if (dl > 1e-3) { const yd = Math.atan2(D.x, D.z); f.yaw = wrap(f.yaw + cl(wrap(yd - f.yaw), -.5 * dt, .5 * dt)); }
  const base = f.sp.cruise * L * f.speedMul * W.params.speed * day, pulse = .6 + .4 * Math.sin(t * 1.3 + f.ph);
  f.speed += (base * pulse - f.speed) * Math.min(1, dt * 2); f.ratio = pulse;
  f.pos.x += Math.sin(f.yaw) * f.speed * dt; f.pos.z += Math.cos(f.yaw) * f.speed * dt;
  const ty = cl(f.tgt.y, y0, y1); f.pos.y += cl((ty - f.pos.y) * .15, -2, 2) * dt + Math.sin(t * .5 + f.ph) * .6 * dt + (pulse - .6) * 1.2 * dt;
  f.pitch = 0; f.roll = Math.sin(t * .4 + f.ph) * .06; constrain(f, W, dt, true);
}
function stepFloor(f, W, dt) {
  const sp = f.sp, L = f.L, P = W.params, day = .4 + .6 * (P.daylight == null ? 1 : P.daylight);
  f.tgtT -= dt; f.hunger += dt / 80;
  if (f.restT > 0) { f.restT -= dt; f.speed += (0 - f.speed) * Math.min(1, dt * 4); }
  else {
    if (f.tgtT <= 0 || Math.hypot(f.tgt.x - f.pos.x, f.tgt.z - f.pos.z) < L * .8) {
      if (R() < .55) { f.restT = rr(2, 9); f.tgtT = 0; }
      pickTarget(f, W);
    }
    const D = steer(f, W, dt); D.y = 0; const dl = Math.hypot(D.x, D.z);
    let dyaw = 0; if (dl > 1e-4) { dyaw = wrap(Math.atan2(D.x, D.z) - f.yaw); const turn = sp.turn * dt, ap = cl(dyaw, -turn, turn); f.yaw = wrap(f.yaw + ap); f.dyaw = lerp(f.dyaw, ap / dt, Math.min(1, dt * 6)); }
    const base = sp.cruise * L * f.speedMul * P.speed * day;
    const tgtSp = base * (1 - .8 * Math.min(1, Math.abs(dyaw) / (Math.PI * .5)));
    f.speed += cl(tgtSp - f.speed, -base * 3 * dt, base * 2 * dt); f.ratio = base > 0 ? f.speed / base : 0;
  }
  f.pos.x += Math.sin(f.yaw) * f.speed * dt; f.pos.z += Math.cos(f.yaw) * f.speed * dt;
  W.fp.clamp(f.pos, L * .5 + 1);
  const gy = W.floorH(f.pos.x, f.pos.z), e = Math.max(.5, L * .3), fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
  const sl = Math.atan2(W.floorH(f.pos.x + fx * e, f.pos.z + fz * e) - gy, e);
  f.pitch += (cl(sl, -.5, .5) - f.pitch) * Math.min(1, dt * 5); f.roll *= .9; f.pos.y = gy + (sp.kind === 'bottom' ? L * .12 : 0);
}
function stepSurface(f, W, dt) {
  stepSwim(Object.assign(f, { mode: 'swim' }), W, dt); f.mode = 'surface';
  f.pos.y = W.waterY - f.L * .22 + Math.sin(W.time * 1.4 + f.ph) * .25; f.pitch = Math.sin(W.time * 1.1 + f.ph) * .03; f.roll *= .8;
}
AQ.stepFish = function (f, W, dt) {
  dt = Math.min(dt, .05); f.L = lenOf(f, W);
  switch (f.mode) {
    case 'sessile': f.speed = 0; f.ratio = 0; f.pos.y = W.floorH(f.pos.x, f.pos.z); break;
    case 'floor': stepFloor(f, W, dt); break;
    case 'surface': stepSurface(f, W, dt); break;
    case 'jelly': stepSwim(f, W, dt); break;
    default: stepSwim(f, W, dt);
  }
};
/* assign school groups: groups fill up to the species' maximum school size */
AQ.assignGroup = function (f, W) {
  if (!f.sp.schooling) { f.grp = null; return; }
  const max = f.sp.school[1], gs = W.groups || (W.groups = []);
  let g = gs.find(g => g.sp === f.sp && g.n < max);
  if (!g) { g = { sp: f.sp, n: 0, t: 0, tgt: null }; gs.push(g); }
  g.n++; f.grp = g;
};
AQ.dropGroup = f => { if (f.grp) f.grp.n = Math.max(0, f.grp.n - 1); f.grp = null; };
})(typeof window !== 'undefined' ? window : globalThis);
