/* Fish maker: build your own creatures from any fish, shrimp or squid, keep them in a library and put them in the tank. */
(function () {
const A = window.AQ, C = A.Critters, V8 = A.V8; if (!C || !V8) return;
const App = A.App, T3 = THREE, clamp = T3.MathUtils.clamp;
const h = (t, p = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(p)) { if (k.startsWith('on')) e[k] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c); return e; };
const toast = m => App.toast(m);
const pick = a => a[(Math.random() * a.length) | 0], rr = (a, b) => a + Math.random() * (b - a), r2 = v => Math.round(v * 100) / 100;

/* ================================================================ the library */
const LS = 'aq.creatures';
let mine = {}; try { mine = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { }
const keep = () => { try { localStorage.setItem(LS, JSON.stringify(mine)); } catch (e) { toast('This browser would not store the creature'); } };
const DEPTH = { top: [.6, .92], middle: [.32, .68], bottom: [.05, .3] };
const thumbOf = base => { const it = App.lib.fishItem(base); return it && it.thumb; };
function baseProfile(id) {
  const it = App.lib.fishItem(id); if (it && it.prof) return it.prof;
  return A.fishProfile(id);
}
function register(spec) {
  const key = 'cf:' + spec.id, sp = C.fill(spec), bp = baseProfile(sp.base);
  let it = App.lib.get(key);
  if (!it) it = App.lib.add({ key, src: 'm', cat: 'fish', id: spec.id, label: sp.name || 'My creature', fishKit: true, custom: true });
  it.spec = spec; it.label = sp.name || 'My creature'; it.thumb = spec.thumb || thumbOf(sp.base) || null; it.tags = ['my creature'];
  it.prof = Object.assign({}, bp, { id: spec.id, len: sp.len || bp.len, cruise: (bp.cruise || 1) * sp.speed, turn: (bp.turn || 2) * sp.agility, school: sp.social === 'school' ? [5, 10] : [1, 1], zone: DEPTH[sp.depth] || bp.zone, note: 'your creature' });
  return it;
}
function registerBase() {
  for (const [id, d] of Object.entries(C.CRITTERS)) {
    if (App.lib.fishItem(id)) continue;
    const it = App.lib.add({ key: 'fk:' + id, src: 'm', cat: 'fish', id, label: d.label, tags: ['shrimp', 'squid', d.kit], fishKit: true, critter: true, thumb: 'thumbnails/fishkit/' + id + '.webp' });
    it.prof = Object.assign(A.fishProfile(id), { len: d.len, kind: d.kind, school: d.group > 1 ? [Math.max(2, d.group - 2), d.group + 2] : [1, 1], zone: d.kind === 'crawler' ? [0, .02] : [.2, .75], cruise: d.kit === 'squid' ? .55 : .5, note: d.kind === 'crawler' ? 'walks and grazes on the floor' : 'hovers and jets' });
  }
  for (const s of Object.values(mine)) register(s);
}
/* private storage on the hosted page keeps the library across devices */
const cloud = (async () => {
  if (!window.claude || !window.claude.use) return null;
  try {
    const got = await Promise.race([Promise.all([window.claude.use('db'), window.claude.use('user')]), new Promise(ok => setTimeout(() => ok(null), 8000))]);
    if (!got || !got[0] || !got[1]) return null;
    const id = await got[1].id(); return id ? got[0].collection('data/users/' + id + '/lists/creatures') : null;
  } catch (e) { return null; }
})();
async function pull() {
  const col = await cloud; if (!col) return;
  try {
    const snap = await col.get(); let n = 0;
    for (const d of snap.docs) { const s = d.data(); if (s && s.id && (!mine[s.id] || (mine[s.id].mtime || 0) < (s.mtime || 0))) { mine[s.id] = JSON.parse(JSON.stringify(s)); if (App.lib) register(mine[s.id]); n++; } }
    if (n) keep();
  } catch (e) { console.warn('creature library', e); }
}
async function save(spec) {
  spec.mtime = Date.now(); mine[spec.id] = spec; keep(); register(spec);
  const col = await cloud; if (col) col.doc(spec.id).set(spec).catch(e => console.warn('creature not synced', e));
}
async function forget(id) {
  delete mine[id]; keep(); const it = App.lib.get('cf:' + id);
  if (it) { App.lib.items.splice(App.lib.items.indexOf(it), 1); App.lib.byKey.delete(it.key); }
  const col = await cloud; if (col) col.doc(id).delete().catch(() => { });
}
const newId = () => 'cf_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const reg0 = A.FishKit.registerObjectKit.bind(A.FishKit);
A.FishKit.registerObjectKit = function (lib) { const n = reg0(lib); try { registerBase(); pull(); } catch (e) { A.fail(e); } return n; };
const create0 = A.FishKit.create.bind(A.FishKit);
A.FishKit.create = async function (id, len) {
  const it = App.lib && App.lib.fishItem(id), spec = it && it.spec;
  if (!spec) return create0(id, len);
  const actor = await create0(spec.base, len); C.dress(actor, spec); return actor;
};
/* saved tanks carry the recipes of the creatures they use */
const state0 = App.state, load0 = App.loadState;
App.state = function () { const st = state0.call(this); const used = st.stock.map(e => mine[e.id] || (this.lib.get('cf:' + e.id) || {}).spec).filter(Boolean); if (used.length) st.creatures = used.map(s => Object.assign({}, s, { thumb: undefined })); return st; };
App.loadState = async function (st) { for (const s of (st && st.creatures) || []) if (s && s.id && !mine[s.id]) register(s); return load0.call(this, st); };

/* ================================================================ putting creatures in the tank */
function swap(agents, id) {
  const spots = agents.map(a => ({ x: a.x, y: a.y, z: a.z, yaw: a.yaw })), follow = agents.findIndex(a => a.id === App.followId || a === App.selAgent), old = agents[0] && agents[0].entry;
  const look = old && old.id === id ? { scale: old.scale, speed: old.speed, tint: old.tint } : null;
  for (const a of agents) App.removeFish(a);
  const before = new Set(App.sim.agents); App.addStock(id, agents.length);
  const fresh = App.sim.agents.filter(a => !before.has(a));
  fresh.forEach((a, i) => { if (spots[i]) { Object.assign(a, spots[i]); App.sim.fit(a); } });
  if (look && fresh[0]) { Object.assign(fresh[0].entry, look); App.refreshStock(fresh[0].entry); }
  if (follow >= 0 && fresh[follow]) { App.selAgent = fresh[follow]; if (App.S.cam !== 'free') { App.followId = fresh[follow].id; App.rigFresh = true; } }
  return fresh;
}

/* ink, bubbles and glitter trails */
const NFX = 600; let fx = null, fxNext = 0, clock = 0;
function fxInit() {
  const g = new T3.BufferGeometry(), at = (n, k) => { const a = new T3.BufferAttribute(new Float32Array(NFX * k), k); a.setUsage(T3.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  at('position', 3); at('aCol', 4); at('aSize', 2);
  const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 800 } },
    vertexShader: 'attribute vec4 aCol;attribute vec2 aSize;uniform float uH;varying vec4 vC;varying float vK;void main(){vC=aCol;vK=aSize.y;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize.x*uH*projectionMatrix[1][1]*.5/max(.1,-mv.z),0.,300.);}',
    fragmentShader: 'varying vec4 vC;varying float vK;void main(){vec2 p=gl_PointCoord*2.-1.;float d=length(p);if(d>1.)discard;float a=vK>1.5?smoothstep(1.,.15,d):vK>.5?smoothstep(.55,.9,d)*smoothstep(1.,.9,d)+.9*smoothstep(.3,0.,length(p-vec2(-.35,-.4))):exp(-d*d*3.5)*(1.-d*d);gl_FragColor=vec4(vC.rgb,vC.a*a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const pts = new T3.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7;
  fx = { pts, list: Array.from({ length: NFX }, () => ({ life: 0 })) };
}
function spawn(o) { fx.list[fxNext] = o; fxNext = (fxNext + 1) % NFX; }
const nose = (a, k) => { const cp = Math.cos(a.pitch || 0); return [a.x + Math.sin(a.yaw) * cp * a.len * k, a.y + Math.sin(a.pitch || 0) * a.len * k, a.z + Math.cos(a.yaw) * cp * a.len * k]; };
function effects(dt) {
  let live = false;
  for (const a of App.sim.agents) {
    const v = App.views.get(a.id), ac = v && v.fishKit && v.actor; if (!ac) continue;
    if (ac.aqTick) ac.aqTick(clock);
    const f = ac._aqFx; if (!f || a.dead) continue; const L = a.len, c = new T3.Color();
    if (f.ink) {
      ac._ink = (ac._ink === undefined ? 2 + Math.random() * 5 : ac._ink) - dt;
      if (ac._ink <= 0 || (a.speed > L * 2.2 && ac._ink < 6)) {
        ac._ink = 9 + Math.random() * 7; c.set(f.ink); const p = nose(a, -.35);
        for (let i = 0; i < 22; i++) spawn({ x: p[0], y: p[1], z: p[2], vx: rr(-1, 1) * L * .35 - Math.sin(a.yaw) * L * .6, vy: rr(-.6, .8) * L * .3, vz: rr(-1, 1) * L * .35 - Math.cos(a.yaw) * L * .6, life: rr(3, 5), t: 0, s: L * rr(.18, .34), g: L * .17, r: c.r, gr: c.g, b: c.b, a: .62, k: 0, drag: 1.4 });
      }
    }
    if (f.bubbles > 0 && Math.random() < dt * f.bubbles * 7) { const p = nose(a, .45); spawn({ x: p[0], y: p[1], z: p[2], vx: rr(-.6, .6), vy: rr(3, 7), vz: rr(-.6, .6), life: rr(1.5, 3), t: 0, s: rr(.25, .7) * Math.min(2, .4 + L * .05), g: 0, r: .85, gr: .95, b: 1, a: .75, k: 1, drag: 0 }); }
    if (f.sparkle > 0 && Math.random() < dt * f.sparkle * 30) { c.set(f.spark || '#ffe9a0'); const p = nose(a, rr(-.65, .1)); spawn({ x: p[0] + rr(-1, 1) * L * .12, y: p[1] + rr(-1, 1) * L * .12, z: p[2] + rr(-1, 1) * L * .12, vx: 0, vy: -L * .04, vz: 0, life: rr(.7, 1.8), t: 0, s: L * rr(.04, .11), g: 0, r: c.r * 2, gr: c.g * 2, b: c.b * 2, a: 1, k: 2, drag: 0 }); }
  }
  if (!fx) { if (!fxNext && !App.sim.agents.some(a => { const v = App.views.get(a.id); return v && v.actor && v.actor._aqFx; })) return; }
  if (fx.pts.parent !== App.scene.fishG) App.scene.fishG.add(fx.pts);
  const at = fx.pts.geometry.attributes, P = at.position.array, Cl = at.aCol.array, S = at.aSize.array; let n = 0;
  for (const o of fx.list) {
    if (!(o.life > 0)) continue; o.t += dt; if (o.t >= o.life) { o.life = 0; continue; }
    const k = Math.exp(-o.drag * dt); o.vx *= k; o.vz *= k; o.vy *= k; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.s += o.g * dt; live = true;
    if (o.k === 1 && o.y > App.tank.waterY) { o.life = 0; continue; }
    const u = o.t / o.life, al = o.a * Math.min(1, o.t * 6) * (1 - u * u) * (o.k === 2 ? .55 + .45 * Math.sin(o.t * 17 + o.x) : 1);
    P.set([o.x, o.y, o.z], n * 3); Cl.set([o.r, o.gr, o.b, al], n * 4); S.set([o.s, o.k], n * 2); n++;
  }
  fx.pts.geometry.setDrawRange(0, n); for (const k in at) at[k].needsUpdate = true;
  fx.pts.material.uniforms.uH.value = innerHeight * Math.min(2, devicePixelRatio || 1);
}
const frame0 = App.frame;
App.frame = function (dt) {
  if (UI && UI.open) return;                                   /* the tank rests while the maker covers it */
  frame0.call(this, dt);
  try { if (this.loaded) { const s = Math.min(.05, dt); clock = (clock + s) % 1000; if (!fx) fxInit(); effects(s); } } catch (e) { A.fail(e); }
};

/* ================================================================ random and ready-made recipes */
const ADJ = ['Abyss', 'Ember', 'Ghost', 'Neon', 'Royal', 'Midnight', 'Coral', 'Storm', 'Velvet', 'Lunar', 'Toxic', 'Crystal', 'Golden', 'Shadow', 'Candy', 'Frost'];
const NOUN = ['Dragon', 'Fang', 'Dancer', 'Wraith', 'Puff', 'Blade', 'Lantern', 'Serpent', 'Phantom', 'Jester', 'Warden', 'Sprite', 'Reaper', 'Bloom'];
const HUES = ['#ff5a3c', '#ffb000', '#ffe55c', '#5cff8a', '#35ffd2', '#37b6ff', '#7a5cff', '#ff4fd8', '#ffffff', '#101418', '#c9102e'];
const bases = () => App.lib.items.filter(i => i.cat === 'fish' && i.fishKit && !i.custom);
function random() {
  const s = C.DEF(), list = bases(), critters = list.filter(i => i.critter);
  s.base = (Math.random() < .14 && critters.length ? pick(critters) : pick(list.filter(i => !i.critter))).id;
  const wild = () => Math.random() < .35;
  Object.assign(s.shape, { head: r2(wild() ? rr(1.15, 1.7) : rr(.9, 1.15)), length: r2(wild() ? rr(.7, 1.6) : rr(.9, 1.1)), height: r2(wild() ? rr(.7, 1.7) : rr(.9, 1.1)), width: r2(rr(.85, 1.35)), belly: wild() ? r2(rr(0, .8)) : 0, hump: wild() ? r2(rr(0, .8)) : 0, kink: Math.random() < .08 ? r2(rr(.3, .8)) : 0, fins: r2(wild() ? rr(1.3, 2.4) : rr(.9, 1.2)), flow: wild() ? r2(rr(.2, 1)) : 0, tail: r2(rr(.85, 1.6)), tailLen: r2(wild() ? rr(1.2, 2) : 1), pect: r2(rr(.8, 1.6)), eyes: r2(wild() ? rr(1.2, 1.9) : 1) });
  Object.assign(s.look, { hue: r2(Math.random() < .5 ? rr(0, 1) : 0), sat: r2(rr(.9, 1.6)), light: r2(rr(.85, 1.25)), tint: pick(HUES), mix: Math.random() < .4 ? r2(rr(.35, .8)) : 0, irid: wild() ? r2(rr(.2, .7)) : 0, shine: Math.random() < .2 ? r2(rr(.3, .9)) : 0, ghost: Math.random() < .08 ? r2(rr(.3, .7)) : 0 });
  Object.assign(s.pattern, { type: Math.random() < .8 ? pick(C.PATTERNS.slice(1)) : 'none', color: pick(HUES), amount: r2(rr(.6, 1)), scale: r2(rr(.6, 1.8)), soft: r2(rr(0, .6)), seed: r2(rr(0, 9)) });
  if (Math.random() < .42) Object.assign(s.glow, { color: pick(HUES.slice(0, 8)), amount: r2(rr(.4, 1.1)), where: pick(C.WHERE), pulse: Math.random() < .5 ? r2(rr(.3, .9)) : 0 });
  const kinds = Object.keys(C.PARTS), n = Math.random() < .2 ? 0 : 1 + (Math.random() * 3 | 0);
  for (let i = 0; i < n; i++) { const k = kinds.splice(Math.random() * kinds.length | 0, 1)[0], d = C.PARTS[k].def; s.parts.push(Object.assign({ kind: k }, d, { len: r2(rr(.7, 1.6)), size: r2(rr(.7, 1.3)), color: pick(HUES), glow: Math.random() < .25 ? r2(rr(.4, 1)) : d.glow })); }
  s.speed = r2(rr(.6, 1.7)); s.beat = r2(rr(.75, 1.3)); s.len = Math.round((App.lib.fishItem(s.base).prof.len || 10) * rr(.8, 1.5) * 10) / 10;
  if (Math.random() < .2) s.fx.sparkle = r2(rr(.3, .8)); if (C.CRITTERS[s.base] && C.CRITTERS[s.base].kit === 'squid' && Math.random() < .5) s.fx.ink = '#0a0a14';
  s.name = pick(ADJ) + ' ' + pick(NOUN);
  return s;
}
const part = (kind, o) => Object.assign({ kind }, C.PARTS[kind].def, o);
const PRESETS = [
  ['Dragon koi', { base: 'koi_showa', len: 34, shape: { fins: 1.7, flow: .6, tailLen: 1.5 }, look: { irid: .35 }, parts: [part('horns', { color: '#ffd36a', len: 1.1 }), part('barbels', { color: '#ffcf7a', len: 1.5 }), part('sail', { color: '#ff4a2a' }), part('streamers', { color: '#ff9a3c', n: 2 })] }],
  ['Abyss angler', { base: 'kasago', len: 22, shape: { head: 1.6, belly: .5, eyes: 1.5 }, look: { light: .45, sat: .6 }, glow: { color: '#4dffc8', amount: .5, where: 'dots', pulse: .6 }, parts: [part('lure', { len: 1.2 }), part('fangs', { n: 10, len: 1.5 }), part('spines', { color: '#1a1a22', n: 20 })], depth: 'bottom', speed: .7 }],
  ['Ghost tetra', { base: 'neontetra', len: 7, look: { ghost: .6, light: 1.3, irid: .5 }, glow: { color: '#7fe8ff', amount: 1, where: 'line', pulse: .4 }, social: 'school' }],
  ['Neon rave', { base: 'discus_turq', len: 16, look: { light: .55 }, pattern: { type: 'circuit', color: '#06141c', amount: .8 }, glow: { color: '#ff3df0', amount: 1.2, where: 'pattern', pulse: .35 }, fx: { sparkle: .5, spark: '#ff8af5' } }],
  ['Sea dragon', { base: 'tatsunootoshigo', len: 20, look: { tint: '#ffb000', mix: .4 }, parts: [part('frill', { color: '#ff7a2a', len: 1.5 }), part('streamers', { color: '#8aff9a', n: 6 }), part('crest', { color: '#ff4d6d' })] }],
  ['Cyber squid', { base: 'squid_aori', len: 28, look: { tint: '#37b6ff', mix: .6 }, glow: { color: '#35ffd2', amount: .7, pulse: .7 }, parts: [part('orbs', { color: '#6fffe0', n: 9 })], fx: { ink: '#1a0b3a', sparkle: .4, spark: '#7fffe8' } }]
];

/* ================================================================ the screen */
const UI = { open: false };
let root, els = {}, spec = null, target = null, tab = 'Start', actor = null, actorBase = null, building = 0, R = null, scene, cam, view = { yaw: 1.5707963, pitch: .08, dist: 44, spin: true }, raf = 0, q = '', filter = 'all';
const dirtyLook = () => { if (actor) try { actor.aqRestyle(spec); } catch (e) { A.fail(e); } };
let pend = 0; const restyleSoon = () => { if (!pend) pend = setTimeout(() => { pend = 0; dirtyLook(); }, 60); };
const critterBase = () => !!C.CRITTERS[spec.base];

function preview() {
  if (R) return true;
  try {
    R = new T3.WebGLRenderer({ canvas: els.cv, antialias: true, alpha: true }); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.toneMapping = T3.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  } catch (e) { R = null; return false; }
  scene = new T3.Scene(); cam = new T3.PerspectiveCamera(34, 1.3, .5, 600);
  scene.add(new T3.HemisphereLight(0xe4f8ff, 0x22323c, 1.9));
  const key = new T3.DirectionalLight(0xffffff, 2.1); key.position.set(40, 60, 25); scene.add(key);
  const rim = new T3.DirectionalLight(0x6fd8ff, 1.6); rim.position.set(-50, 15, -30); scene.add(rim);
  const fill_ = new T3.DirectionalLight(0xffe2c0, .7); fill_.position.set(30, -20, 40); scene.add(fill_);
  return true;
}
function drawOnce() {
  const w = els.cv.clientWidth || 360, ht = els.cv.clientHeight || 260;
  if (els.cv._w !== w || els.cv._h !== ht) { els.cv._w = w; els.cv._h = ht; R.setSize(w, ht, false); cam.aspect = w / ht; cam.updateProjectionMatrix(); }
  const sh = spec ? spec.shape : null, big = sh ? clamp(Math.max(sh.length * .85, sh.height * (.5 + sh.fins * .35), sh.head * .8), 1, 2.4) : 1;
  const d = view.dist * big * (w / ht < 1.25 ? 1.25 / Math.max(.6, w / ht) : 1), cp = Math.cos(view.pitch);
  cam.position.set(Math.sin(view.yaw) * cp * d, Math.sin(view.pitch) * d, Math.cos(view.yaw) * cp * d); cam.lookAt(0, 0, 0);
  R.render(scene, cam);
}
let last = 0, ptime = 0;
function loop(now) {
  if (!UI.open) return; raf = requestAnimationFrame(loop);
  const dt = clamp((now - last) / 1000, 0, .05); last = now; advance(dt); drawOnce();
}
function advance(dt) {
  ptime += dt;
  if (view.spin) view.yaw = 1.5707963 + Math.sin(ptime * .35) * .6;
  if (actor) { actor.drive = { speed: .055, turnRate: 0 }; actor.update(dt); if (actor.aqTick) actor.aqTick(ptime); }
}
/* (re)build the model on the turntable when the base creature changes */
async function rebuild() {
  const mine_ = ++building; els.busy.hidden = false;
  try {
    const a = await create0(spec.base, 20);
    if (mine_ !== building || !UI.open) { A.FishKit.dispose(a); return; }
    drop(); actor = a; actorBase = spec.base; C.dress(a, spec); a.object.position.set(0, 0, 0); a.object.quaternion.identity(); scene.add(a.object);
    for (let i = 0; i < 30; i++) a.update(1 / 60);
  } catch (e) { console.warn(e); toast('Could not load that creature'); }
  if (mine_ === building) els.busy.hidden = true;
}
function drop() { if (actor) { scene.remove(actor.object); A.FishKit.dispose(actor); actor = null; actorBase = null; } }
function snapshot() {
  if (!R || !actor) return null;
  const keepV = Object.assign({}, view); view.yaw = 1.5707963 + .28; view.pitch = .1; view.dist = 52; drawOnce();
  const s = els.cv, t = document.createElement('canvas'); t.width = s.width; t.height = s.height;
  const tx = t.getContext('2d', { willReadFrequently: true }); tx.drawImage(s, 0, 0);
  Object.assign(view, keepV); drawOnce();
  /* crop to the creature so long tails and feelers are never cut off */
  const d = tx.getImageData(0, 0, t.width, t.height).data; let x0 = t.width, y0 = t.height, x1 = 0, y1 = 0;
  for (let y = 0; y < t.height; y += 2) for (let x = 0; x < t.width; x += 2) if (d[(y * t.width + x) * 4 + 3] > 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 <= x0 || y1 <= y0) { x0 = 0; y0 = 0; x1 = t.width; y1 = t.height; }
  const c = document.createElement('canvas'); c.width = 240; c.height = 180;
  const w = x1 - x0 + 2, ht = y1 - y0 + 2, k = Math.min(228 / w, 168 / ht);
  c.getContext('2d').drawImage(t, x0, y0, w, ht, (240 - w * k) / 2, (180 - ht * k) / 2, w * k, ht * k);
  let out = c.toDataURL('image/webp', .82); if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/png'); return out;
}

/* ---------------------------------------------------------------- controls */
function slider(label, obj, key, min, max, step = .05, fmt) {
  const show = v => fmt ? fmt(v) : (+v).toFixed(2).replace(/\.?0+$/, '') || '0', out = h('output', {}, show(obj[key]));
  return h('label', { class: 'mk-sl' }, h('span', {}, label), h('input', { type: 'range', min, max, step, value: obj[key], 'aria-label': label, oninput: e => { obj[key] = +e.target.value; out.textContent = show(obj[key]); if (key === 'head') view.spin = view.spin; restyleSoon(); } }), out);
}
const pct = v => Math.round(v * 100) + '%';
function chips(list, value, on, cls = '') {
  const row = h('div', { class: 'mk-chips ' + cls });
  for (const [v, label] of list) row.append(h('button', { class: v === value ? 'on' : '', onclick: () => { for (const b of row.children) b.classList.remove('on'); row.children[list.findIndex(x => x[0] === v)].classList.add('on'); on(v); } }, label));
  return row;
}
function colour(label, value, on) {
  const row = h('div', { class: 'mk-col', role: 'group', 'aria-label': label });
  const input = h('input', { type: 'color', value, 'aria-label': label + ', custom', oninput: e => { mark(); on(e.target.value); } });
  const mark = () => { for (const b of row.querySelectorAll('button')) b.classList.toggle('on', b.dataset.c === input.value); };
  row.append(...HUES.map(c => h('button', { 'data-c': c, class: c === value ? 'on' : '', style: 'background:' + c, 'aria-label': label + ' ' + c, onclick: () => { input.value = c; mark(); on(c); } })), input);
  return h('div', { class: 'mk-f' }, h('small', {}, label), row);
}
const head_ = t => h('h4', {}, t);
const nice = s => s[0].toUpperCase() + s.slice(1);

const TABS = ['Start', 'Body', 'Colour', 'Pattern', 'Glow', 'Parts', 'Effects', 'Traits'];
const PAGES = {
  Start() {
    const grid = h('div', { class: 'mk-grid' });
    const list = () => {
      let l = filter === 'mine' ? Object.values(mine).sort((a, b) => b.mtime - a.mtime).map(s => App.lib.get('cf:' + s.id)).filter(Boolean) : bases().filter(i => filter !== 'crit' || i.critter);
      if (q) l = l.filter(i => (i.label + ' ' + i.id).toLowerCase().includes(q));
      l.sort((a, b) => filter === 'mine' ? 0 : (b.critter ? 1 : 0) - (a.critter ? 1 : 0) || a.label.localeCompare(b.label));
      grid.replaceChildren(...(l.length ? l.map(it => h('button', { class: 'mk-card' + (!it.custom && spec.base === it.id ? ' on' : ''), title: it.label, onclick: () => it.custom ? edit(it.spec) : choose(it.id) },
        it.thumb ? h('img', { src: it.thumb, alt: '', loading: 'lazy' }) : h('i', {}, '🐟'), h('span', {}, it.label),
        it.custom ? h('em', { role: 'button', 'aria-label': 'Delete ' + it.label, onclick: e => { e.stopPropagation(); const b = e.currentTarget; if (b.dataset.sure) { if (App.stock.some(s => s.id === it.id)) return toast('Take it out of the tank first'); forget(it.id); list(); } else { b.dataset.sure = 1; b.textContent = 'Delete?'; } } }, '✕') : null)) : [h('p', { class: 'mk-note' }, filter === 'mine' ? 'Nothing saved yet. Shape something, then Save.' : 'Nothing found.')]));
    };
    const search = h('input', { type: 'search', placeholder: 'Search ' + bases().length + ' creatures', value: q, 'aria-label': 'Search creatures', oninput: e => { q = e.target.value.trim().toLowerCase(); list(); } });
    const page = [head_('Ready-made ideas'), h('div', { class: 'mk-chips scroll' }, PRESETS.map(([name, s]) => h('button', { onclick: () => edit(Object.assign(C.fill(s), { name, id: undefined }), true) }, name))),
      head_('Start from'), search, chips([['all', 'Everything'], ['crit', 'Shrimp & squid'], ['mine', 'My creatures']], filter, v => { filter = v; list(); }), grid];
    list(); return page;
  },
  Body() {
    const s = spec.shape, c = critterBase();
    return [slider('Length', spec, 'len', 1, 80, .5, v => v + ' cm'), slider('Body length', s, 'length', .5, 2.2), slider('Body height', s, 'height', .5, 2.4), slider('Thickness', s, 'width', .5, 2.6), slider('Belly', s, 'belly', 0, 1.4),
      ...(c ? [h('p', { class: 'mk-note' }, 'Shrimp and squid keep their own joints, so only their size and proportions change here. Use Parts for the rest.')] : [
        head_('Head and eyes'), slider('Head size', s, 'head', .6, 2.2), slider('Eye size', s, 'eyes', .3, 2.8), h('label', { class: 'mk-chk' }, h('input', { type: 'checkbox', checked: !!s.oneEye, onchange: e => { s.oneEye = e.target.checked ? 1 : 0; dirtyLook(); } }), ' Blind on one side (one eye)'),
        head_('Fins and tail'), slider('Fin height', s, 'fins', .15, 3.2), slider('Flowing fins', s, 'flow', 0, 1.8), slider('Tail spread', s, 'tail', .3, 2.8), slider('Tail length', s, 'tailLen', .4, 2.8), slider('Side fins', s, 'pect', .2, 3), slider('Torn fins', s, 'torn', 0, 1),
        head_('Disfigurements'), slider('Hunchback', s, 'hump', -.4, 1.5), slider('Bent spine', s, 'kink', -1, 1), slider('Twisted body', s, 'wave', -1, 1)]),
      h('button', { class: 'mk-wide', onclick: () => { spec.shape = C.DEF().shape; dirtyLook(); paint(); } }, 'Reset the body')];
  },
  Colour() {
    const l = spec.look, c = critterBase();
    return [colour('Dye colour', l.tint, v => { l.tint = v; if (!l.mix) { l.mix = .6; paint(); } restyleSoon(); }), slider('Dye strength', l, 'mix', 0, 1, .05, pct), slider('Brightness', l, 'light', .15, 2, .05, pct),
      ...(c ? [] : [slider('Hue shift', l, 'hue', 0, 1, .01, v => Math.round(v * 360) + '°'), slider('Saturation', l, 'sat', 0, 2.4, .05, pct), slider('Metallic', l, 'shine', 0, 1, .05, pct), slider('Rainbow sheen', l, 'irid', 0, 1, .05, pct)]),
      slider('See-through', l, 'ghost', 0, 1, .05, pct), h('button', { class: 'mk-wide', onclick: () => { spec.look = C.DEF().look; dirtyLook(); paint(); } }, 'Natural colours')];
  },
  Pattern() {
    if (critterBase()) return [h('p', { class: 'mk-note' }, 'Shrimp and squid keep their own skin. Try Colour, Glow or Parts.')];
    const p = spec.pattern, icons = { none: 'None', bars: 'Bars', stripes: 'Stripes', spots: 'Spots', patches: 'Patches', marble: 'Marble', scales: 'Scales', rings: 'Rings', fade: 'Two-tone', galaxy: 'Galaxy', circuit: 'Circuit' };
    return [chips(C.PATTERNS.map(k => [k, icons[k]]), p.type, v => { p.type = v; dirtyLook(); }), colour('Pattern colour', p.color, v => { p.color = v; restyleSoon(); }), slider('Strength', p, 'amount', 0, 1, .05, pct), slider('Size', p, 'scale', .3, 3), slider('Soft edges', p, 'soft', 0, 1.5),
      h('button', { class: 'mk-wide', onclick: () => { p.seed = r2(rr(0, 9)); dirtyLook(); } }, '↻ Rearrange the markings')];
  },
  Glow() {
    const g = spec.glow, names = { pattern: 'On pattern', line: 'Side line', belly: 'Belly', fins: 'Fins', body: 'Whole body', dots: 'Dots', eyes: 'Eyes' };
    return [slider('Bioluminescence', g, 'amount', 0, 1.6, .05, pct), colour('Glow colour', g.color, v => { g.color = v; if (!g.amount) { g.amount = .8; paint(); } restyleSoon(); }),
      ...(critterBase() ? [] : [h('small', { class: 'mk-lbl' }, 'Where it glows'), chips(C.WHERE.map(k => [k, names[k]]), g.where, v => { g.where = v; if (!g.amount) { g.amount = .8; paint(); } dirtyLook(); })]),
      slider('Pulsing', g, 'pulse', 0, 1, .05, pct), h('p', { class: 'mk-note' }, 'Glow shows best under night or actinic blue lighting.')];
  },
  Parts() {
    const add = h('div', { class: 'mk-chips' }, Object.entries(C.PARTS).map(([k, d]) => h('button', { onclick: () => { spec.parts.push(part(k, {})); dirtyLook(); paint(); els.panel.scrollTop = els.panel.scrollHeight; } }, '+ ' + d.label)));
    const counted = { sail: 'Rays', crest: 'Rays', frill: 'Points', orbs: 'Per side' };
    return [head_('Bolt something on'), add, ...spec.parts.map((p, i) => h('div', { class: 'mk-part' },
      h('div', { class: 'mk-ph' }, h('b', {}, C.PARTS[p.kind].label), h('button', { 'aria-label': 'Remove ' + C.PARTS[p.kind].label, onclick: () => { spec.parts.splice(i, 1); dirtyLook(); paint(); } }, 'Remove')),
      p.kind === 'wings' ? null : slider(counted[p.kind] || 'How many', p, 'n', 1, ['spines', 'barbs', 'frill'].includes(p.kind) ? 60 : ['sail', 'crest', 'orbs', 'tentacles'].includes(p.kind) ? 24 : 10, 1, v => v),
      slider('Length', p, 'len', .2, 3), slider(p.kind === 'wings' || p.kind === 'tails' ? 'Spread' : 'Thickness', p, 'size', .2, 3), slider('Glow', p, 'glow', 0, 1.5, .05, pct), colour('Colour', p.color, v => { p.color = v; restyleSoon(); }))),
      spec.parts.length ? h('button', { class: 'mk-wide', onclick: () => { spec.parts = []; dirtyLook(); paint(); } }, 'Remove all parts') : h('p', { class: 'mk-note' }, 'No extra parts yet. Add as many as you like, even the same one twice.')];
  },
  Effects() {
    const f = spec.fx;
    return [h('label', { class: 'mk-chk' }, h('input', { type: 'checkbox', checked: !!f.ink, onchange: e => { f.ink = e.target.checked ? '#0a0a14' : ''; dirtyLook(); paint(); } }), ' Squirts ink clouds'), f.ink ? colour('Ink colour', f.ink, v => { f.ink = v; restyleSoon(); }) : null,
      slider('Bubble breath', f, 'bubbles', 0, 1, .05, pct), slider('Glitter trail', f, 'sparkle', 0, 1, .05, pct), f.sparkle ? colour('Glitter colour', f.spark, v => { f.spark = v; restyleSoon(); }) : null,
      h('p', { class: 'mk-note' }, 'Ink, bubbles and glitter appear once the creature is swimming in your tank.')];
  },
  Traits() {
    return [slider('Swim speed', spec, 'speed', .2, 3, .05, v => v.toFixed(2) + '×'), slider('Tail beat', spec, 'beat', .3, 2.5, .05, v => v.toFixed(2) + '×'), slider('Agility', spec, 'agility', .3, 2.5, .05, v => v.toFixed(2) + '×'),
      h('small', { class: 'mk-lbl' }, 'Company'), chips([['solo', 'Loner'], ['school', 'Schools']], spec.social, v => { spec.social = v; }),
      h('small', { class: 'mk-lbl' }, 'Favourite depth'), chips([['any', 'Anywhere'], ['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']], spec.depth, v => { spec.depth = v; }),
      target.agent ? h('button', { class: 'mk-wide', onclick: () => { const a = target.agent; close(); if (App.sim.agents.includes(a)) App.select({ type: 'fish', agent: a, entry: a.entry, edit: true }); } }, 'Model settings of the original fish') : null];
  }
};
function paint() {
  const top = els.panel.scrollTop;
  els.tabs.replaceChildren(...TABS.map(t => h('button', { class: t === tab ? 'on' : '', onclick: () => { tab = t; els.panel.scrollTop = 0; paint(); els.panel.scrollTop = 0; } }, t === 'Parts' && spec.parts.length ? 'Parts ' + spec.parts.length : t)));
  els.panel.replaceChildren(...PAGES[tab]().filter(Boolean)); els.panel.scrollTop = top;
  els.name.value = spec.name; els.foot.replaceChildren(...footer().filter(Boolean));
}
function footer() {
  const b = (label, cls, fn) => h('button', { class: cls, onclick: fn }, label), a = target.agent && App.sim.agents.includes(target.agent) ? target.agent : null, own = spec.id && mine[spec.id];
  if (own) return [b('Save as new', '', () => commit('copy')), a && a.entry.id !== spec.id ? b('Give this fish the look', 'pri', () => commit('one')) : b('Save changes', 'pri', () => commit('save')), a && a.entry.id === spec.id ? null : b('Add to tank', '', () => commit('add'))];
  if (a) return [b('Save only', '', () => commit('save')), a.entry.n > 1 ? b('All ' + a.entry.n, '', () => commit('all')) : null, b('Apply to this fish', 'pri', () => commit('one'))];
  return [b('Save', '', () => commit('save')), b('Add to tank', 'pri', () => commit('add'))];
}
async function commit(how) {
  if (!actor || actorBase !== spec.base) return toast('Still loading, one moment');
  if (pend) { clearTimeout(pend); pend = 0; dirtyLook(); }
  spec.name = els.name.value.trim() || (App.lib.fishItem(spec.base).label.split('/')[0].trim() + ' remix');
  const out = JSON.parse(JSON.stringify(spec)), existed = how !== 'copy' && out.id && mine[out.id];
  if (!existed) out.id = newId();
  if (how === 'copy' && mine[spec.id] && out.name === mine[spec.id].name) out.name += ' II';
  out.thumb = snapshot();
  await save(out); spec = C.fill(out); spec.id = out.id;
  /* copies already swimming pick up the new recipe */
  const swimming = existed ? App.sim.agents.filter(a => a.entry && a.entry.id === out.id) : [];
  const a = target.agent && App.sim.agents.includes(target.agent) ? target.agent : null;
  close();
  if (swimming.length) swap(swimming, out.id);
  let shown = null;
  if (how === 'one' && a && a.entry.id !== out.id) shown = swap([a], out.id)[0];
  else if (how === 'all' && a) shown = swap(App.sim.agents.filter(x => x.entry === a.entry), out.id)[0];
  else if (how === 'add') { const before = new Set(App.sim.agents); App.addStock(out.id, 1); shown = App.sim.agents.find(x => !before.has(x)); }
  toast(how === 'save' || how === 'copy' ? '“' + out.name + '” saved to your creatures' : '“' + out.name + '” is in the tank');
  if (shown && V8.tagShow) V8.tagShow({ type: 'fish', agent: shown, tap: true });
}
function choose(base) {
  if (spec.base === base) { tab = 'Body'; return paint(); }
  spec.base = base; spec.len = App.lib.fishItem(base).prof.len; if (C.CRITTERS[base]) { spec.shape = C.DEF().shape; spec.pattern.type = 'none'; }
  rebuild(); paint();
}
/* load a recipe onto the turntable */
function edit(s, fresh) {
  spec = C.fill(s); spec.id = fresh ? undefined : s.id; if (!spec.len) spec.len = (App.lib.fishItem(spec.base) || { prof: { len: 10 } }).prof.len;
  if (actorBase === spec.base) dirtyLook(); else rebuild(); paint();
}
function surprise() { const s = random(); edit(s, true); }

function build() {
  els.cv = h('canvas', { 'aria-label': 'Preview of your creature. Drag to turn it.' }); els.busy = h('div', { class: 'mk-busy' }, 'Loading…');
  els.name = h('input', { class: 'mk-name', type: 'text', maxlength: 40, placeholder: 'Name your creature', 'aria-label': 'Name', oninput: e => { spec.name = e.target.value; } });
  els.tabs = h('nav', { class: 'mk-tabs' }); els.panel = h('div', { class: 'mk-panel' }); els.foot = h('footer', {});
  root = h('div', { id: 'maker', role: 'dialog', 'aria-label': 'Fish maker' },
    h('header', {}, h('button', { class: 'mk-x', 'aria-label': 'Close the fish maker', onclick: () => close() }, '✕'), els.name, h('button', { class: 'mk-dice', onclick: surprise }, '🎲 Go wild')),
    h('div', { class: 'mk-view' }, els.cv, els.busy), h('div', { class: 'mk-side' }, els.tabs, els.panel, els.foot));
  document.body.append(h('style', {}, CSS), root);
  let drag = null, pinch = 0; const pts = new Map();
  els.cv.addEventListener('pointerdown', e => { els.cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); view.spin = false; drag = [e.clientX, e.clientY]; pinch = 0; });
  els.cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size > 1) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) view.dist = clamp(view.dist * pinch / d, 14, 120); pinch = d; return; }
    view.yaw -= (e.clientX - drag[0]) * .01; view.pitch = clamp(view.pitch + (e.clientY - drag[1]) * .007, -1.3, 1.3); drag = [e.clientX, e.clientY];
  });
  const up = e => { pts.delete(e.pointerId); pinch = 0; if (pts.size) drag = [...pts.values()][0]; };
  els.cv.addEventListener('pointerup', up); els.cv.addEventListener('pointercancel', up);
  els.cv.addEventListener('wheel', e => { e.preventDefault(); view.dist = clamp(view.dist * (1 + Math.sign(e.deltaY) * .08), 14, 120); }, { passive: false });
  root.addEventListener('keydown', e => { if (e.key === 'Escape') close(); e.stopPropagation(); });
}
function open(opts = {}) {
  if (!App.loaded) return;
  if (!root) build();
  const a = opts.agent && opts.agent.entry ? opts.agent : null; target = { agent: a };
  view = { yaw: 1.5707963, pitch: .08, dist: 44, spin: true }; q = ''; els.panel.scrollTop = 0;
  UI.open = true; root.classList.add('open'); document.body.classList.add('mk-open'); root.tabIndex = -1; root.focus();
  if (!preview()) { close(); return toast('This device cannot open a second 3D view'); }
  if (a) {
    const it = App.lib.fishItem(a.entry.id);
    if (it.spec) { tab = 'Body'; edit(it.spec, !mine[it.spec.id]); }
    else { tab = 'Body'; const s = C.DEF(); s.base = it.id; s.len = it.prof.len; s.social = a.entry.social; edit(s, true); }
  } else if (opts.id && mine[opts.id]) { tab = 'Body'; edit(mine[opts.id]); }
  else { tab = 'Start'; const s = spec ? spec : Object.assign(C.DEF(), { base: 'neontetra', len: 5 }); edit(s, !(s.id && mine[s.id])); }
  last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
}
function close() {
  UI.open = false; cancelAnimationFrame(raf); building++; if (root) root.classList.remove('open'); document.body.classList.remove('mk-open'); drop();
}
V8.editFish = a => open({ agent: a });

const CSS = `
#maker{position:fixed;inset:0;z-index:60;display:none;grid-template-columns:100%;grid-template-rows:auto minmax(190px,36%) 1fr;background:radial-gradient(120% 70% at 50% 18%,#17475a 0,#0a222d 55%,#061219 100%);color:#eef9f8;font:13px/1.35 system-ui,sans-serif;padding-top:env(safe-area-inset-top)}
#maker.open{display:grid}
body.mk-open #toast{z-index:70}
#maker button{min-height:0;border:0;background:rgba(190,240,235,.1);color:inherit;border-radius:11px;cursor:pointer;font:inherit;padding:8px 11px}
#maker button:hover{background:rgba(190,240,235,.18)}
#maker button.on{background:#6fe7c8;color:#03201b}
#maker button.pri{background:#6fe7c8;color:#03201b;font-weight:600}
#maker header{display:flex;gap:8px;align-items:center;padding:8px 10px}
#maker .mk-x{width:36px;height:36px;padding:0;flex:none}
#maker .mk-name{flex:1;min-width:0;background:rgba(190,240,235,.08);border:1px solid rgba(190,240,235,.16);border-radius:11px;color:inherit;font:600 15px system-ui,sans-serif;padding:8px 10px}
#maker .mk-dice{flex:none;height:36px;white-space:nowrap}
#maker .mk-view{position:relative;min-height:0;touch-action:none}
#maker canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none}
.mk-busy{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);background:rgba(0,0,0,.45);padding:5px 12px;border-radius:20px;pointer-events:none}
#maker .mk-side{display:flex;flex-direction:column;min-height:0;background:rgba(8,24,32,.78);border-radius:20px 20px 0 0;border-top:1px solid rgba(190,240,235,.16)}
.mk-tabs{flex:none;display:flex;gap:5px;overflow-x:auto;padding:9px 10px 7px;scrollbar-width:none}
#maker .mk-tabs button{flex:none;padding:7px 13px;border-radius:18px}
.mk-panel{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:4px 12px 14px;display:flex;flex-direction:column;gap:10px}
.mk-panel>*{flex:none}
.mk-panel h4{margin:6px 0 -2px;font-size:12px;letter-spacing:.05em;text-transform:uppercase;opacity:.62}
.mk-lbl,.mk-f small{opacity:.72}
.mk-note{opacity:.68;margin:2px 0}
.mk-sl{display:grid;grid-template-columns:96px 1fr 48px;align-items:center;gap:9px}
#maker .mk-sl input{width:100%;margin:0;accent-color:#6fe7c8;min-height:28px}
.mk-sl output{text-align:right;opacity:.75;font-size:12px}
.mk-chk{display:flex;align-items:center;gap:6px}
.mk-chips{display:flex;flex-wrap:wrap;gap:6px}
.mk-chips.scroll{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.mk-chips.scroll button{flex:none}
.mk-col{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:4px}
#maker .mk-col button{width:23px;height:23px;padding:0;border-radius:12px;border:2px solid rgba(255,255,255,.22)}
#maker .mk-col button.on{border-color:#fff;box-shadow:0 0 0 2px #6fe7c8}
.mk-col input{width:34px;height:28px;padding:0;border:0;background:none}
#maker input[type=search]{background:rgba(190,240,235,.08);border:1px solid rgba(190,240,235,.16);border-radius:11px;color:inherit;font:inherit;padding:8px 10px;width:100%;box-sizing:border-box}
.mk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:7px}
#maker .mk-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 4px;min-width:0}
.mk-card img,.mk-card i{width:100%;height:58px;object-fit:contain;font-style:normal;font-size:28px;text-align:center}
.mk-card span{font-size:11px;line-height:1.2;max-width:100%;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.mk-card em{position:absolute;top:3px;right:3px;font-style:normal;font-size:11px;background:rgba(0,0,0,.5);color:#fff;border-radius:9px;padding:2px 7px}
.mk-part{background:rgba(190,240,235,.06);border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:8px}
.mk-ph{display:flex;justify-content:space-between;align-items:center}
#maker .mk-ph button{padding:5px 10px;color:#ffb1a8}
#maker .mk-wide{width:100%}
#maker footer{flex:none;display:flex;gap:8px;padding:8px 10px calc(8px + env(safe-area-inset-bottom));border-top:1px solid rgba(190,240,235,.14)}
#maker footer button{flex:1;min-height:42px}
#maker footer button.pri{flex:1.7}
@media (min-width:860px){
  #maker{grid-template-columns:1fr 430px;grid-template-rows:auto 1fr}
  #maker header{grid-column:1/-1}
  #maker .mk-side{border-radius:18px 0 0 0;border-left:1px solid rgba(190,240,235,.16)}
}
`;

A.Maker = { open, close, save, forget, register, random, swap, list: () => Object.values(mine), ui: UI, get actor() { return actor; }, get spec() { return spec; }, snapshot, view: () => view, edit, fx: () => fx, frames(n = 1) { for (let i = 0; i < n; i++) advance(1 / 60); if (R && UI.open) drawOnce(); } };
})();
