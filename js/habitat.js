/* Habitat maker: pick a scene, shape it, plant it by tapping, keep it. Your fish swim inside it. */
(function () {
const A = window.AQ, T3 = window.THREE, Art = A.HabitatArt; if (!Art) return;
const App = A.App, clamp = A.clamp, TAN = Math.tan(Art.FOV * Math.PI / 360);
const h = (t, p = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(p)) { if (k.startsWith('on')) e[k] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c); return e; };
const toast = m => App.toast(m);
const spec = () => App.S && App.S.habitat;
const aspect = () => innerWidth / Math.max(1, innerHeight);
const layout = () => Art.layout(aspect());

A.DEFAULTS.habitat = null;
/* every setting the habitat takes over, so leaving puts the ordinary tank back */
const TAKEN = ['habitat', 'shape', 'w', 'h', 'd', 'frame', 'stand', 'room', 'substrate', 'subColor', 'water', 'waterColor', 'murk', 'tint', 'fov', 'bubbles', 'specks', 'rayI', 'bgBlur', 'bgDim', 'shadows', 'hdBackdrop', 'hdVignette', 'hdGlow', 'fx', 'streams', 'cam', 'spin', 'fishScale', 'boundary', 'back', 'tod', 'todAuto', 'relief', 'camLimit'];
const resetLook = () => { for (const k of TAKEN) if (A.DEFAULTS[k] !== undefined) App.S[k] = Array.isArray(A.DEFAULTS[k]) ? [] : A.DEFAULTS[k]; App.S.habitat = null; };
function takeOver(sp) {
  const L = layout(), f = Art.fill(sp);
  Object.assign(App.S, { habitat: sp, shape: 'panoramic', w: L.w, h: L.h, d: L.d, frame: 'none', stand: 'none', room: 'none', substrate: f.path === 'black' ? 'black' : 'soil', subColor: '#ffffff', water: 'clear', waterColor: (Art.WATERS[f.water] || Art.WATERS.forest)[1], murk: .8, tint: .1, fov: Art.FOV, bubbles: 0, specks: 0, rayI: 0, bgBlur: 0, bgDim: 0, shadows: false, hdBackdrop: 'scene', hdVignette: .72, hdGlow: .3, fx: [], streams: [], cam: 'free', spin: false, fishScale: 1, boundary: false, back: 'water', tod: 13.5, todAuto: false, relief: .8, camLimit: 'free' });
}

/* the fish and the sand grains of the simulation follow the same ground as the scenery */
const Base = A.Tank, g0 = Base.prototype.groundY;
Base.prototype.groundY = function (x, z) { return this.hab ? this.hab(x, z) : g0.call(this, x, z); };
A.Tank = class extends Base { constructor(...a) { super(...a); const sp = spec(); if (sp) this.hab = Art.terrain(layout(), Art.fill(sp)); } };

/* ------------------------------------------------------------ the renderer */
let world = null, sig = '', time = 0;
const quality = () => { const s = App.scene; return (s.perf && s.perf.q < .9) || Math.min(innerWidth, innerHeight) < 600 ? .85 : 1; };
const signature = sp => JSON.stringify(Object.assign({}, sp, { items: 0, name: 0, thumb: 0, id: 0, mtime: 0 })) + aspect().toFixed(2) + (quality() < 1 ? 'l' : 'h');
let itemSig = '';
function sync(sc) {
  const sp = sc.S && sc.S.habitat;
  if (!sp) { if (world) { world.dispose(); world = null; sig = ''; } sc.tankG.visible = true; return; }
  sc.tankG.visible = false;
  const s = signature(sp), items = JSON.stringify(sp.items || []);
  if (!world || s !== sig) {
    if (world) world.dispose();
    world = Art.build(layout(), Object.assign(Art.fill(sp), { q: quality() }), quality()); sig = s; itemSig = items; sc.sc.add(world.root);
  } else if (items !== itemSig) { itemSig = items; world.sp.items = JSON.parse(items); world.replant(); }
}
const SP = A.Scene.prototype, buildTank = SP.buildTank, buildEnv = SP.buildEnv, look = SP.look, update = SP.update, fit = SP.fit;
SP.buildTank = function () { buildTank.apply(this, arguments); try { sync(this); } catch (e) { A.fail(e); } };
SP.buildEnv = function () { buildEnv.apply(this, arguments); if (this.S && this.S.habitat) this.envG.visible = false; };
function habLook(sc) {
  if (!world) return; const U = world.U, fog = U.uFog.value, wy = world.L.wy, sun = U.uSun.value;
  sc.envG.visible = false; if (sc.hdShadow) sc.hdShadow.visible = false; if (sc.rays) sc.rays.visible = false;
  sc.sc.fog.color.copy(fog); sc.habBg = (sc.habBg || new T3.Color()).copy(fog).multiplyScalar(.5); sc.sc.background = sc.habBg; sc.sc.environmentIntensity = .25;
  sc.key.color.copy(sun).multiplyScalar(1 / 1.55); sc.key.intensity = 1.9 * U.uLight.value; sc.key.castShadow = false; sc.rd.shadowMap.enabled = false;
  sc.hemi.color.copy(fog).lerp(new T3.Color('#ffffff'), .6); sc.hemi.groundColor.copy(fog).multiplyScalar(.4); sc.hemi.intensity = .75; sc.fill.color.set(0x8fd8d0); sc.fill.intensity = .45;
  sc.key.target.position.set(0, wy * .4, 0); sc.key.position.set(-50, wy * 1.6, 90);
}
SP.look = function () { look.apply(this, arguments); if (this.S && this.S.habitat) habLook(this); };
const applyView = SP.applyView;
SP.applyView = function () {
  applyView.apply(this, arguments);
  const el = UI.el; if (!(this.S && this.S.habitat) || !el || el.hidden || innerWidth >= 900) return;
  const W = this.W, H = this.H, k = clamp(1 - (el.offsetHeight + 4) / Math.max(1, innerHeight), .52, 1);
  this.cam.setViewOffset(W * k, H * k, -(W - W * k) / 2, 0, W, H); this.cam.updateProjectionMatrix();
};
function camLock(sc, on) {
  const c = sc.ctl;
  if (on) { const d = world.L.dist; c.minAzimuthAngle = -.3; c.maxAzimuthAngle = .3; c.minPolarAngle = Math.PI * .4; c.minDistance = d * .34; c.maxDistance = d * 1.04; c.enablePan = false; sc.camLocked = true; }
  else if (sc.camLocked) { c.minAzimuthAngle = -Infinity; c.maxAzimuthAngle = Infinity; c.minPolarAngle = 0; c.minDistance = 8; c.maxDistance = 900; c.enablePan = true; sc.camLocked = false; }
}
SP.update = function (dt, sim) {
  const on = !!(world && this.S && this.S.habitat);
  camLock(this, on && !this.followFn);
  if (on) {
    time += dt * Math.max(.2, this.S.current || 1); world.U.uT.value = time; this.envG.visible = false; if (this.rays) this.rays.visible = false;
    const px = this.rd.getDrawingBufferSize(this._dbsH || (this._dbsH = new T3.Vector2())).y * .5 / Math.tan(this.cam.fov * Math.PI / 360);
    for (const d of world.dots) d.material.uniforms.uPx.value = px;
  }
  return update.apply(this, arguments);
};
SP.fit = function () {
  if (!(this.S && this.S.habitat) || !this.tank) return fit.apply(this, arguments);
  const L = layout(); this.ctl.target.set(0, L.tgY, 0); this.cam.position.set(0, L.camY, L.dist); this.ctl.update();
};

/* ------------------------------------------------------------ entering, changing, leaving */
const PREV = 'aq.before-habitat';
async function rebuild(fitToo) { App._resized = false; App.rebuildTank(false); if (fitToo) App.scene.fit(); App.scene.look(); }
function enter(sp, o = {}) {
  if (!spec()) { try { localStorage.setItem(PREV, JSON.stringify(App.state())); } catch (e) { } }
  const p = Art.PRESETS[sp.preset] || {};
  App.select(null);
  if (!o.keepDecor) App.clearDecor();
  if (!o.keepFish) { App.clearFish(); if (App.schools) App.schools.clear(); }
  takeOver(sp); rebuild(true);
  if (!o.keepFish) for (const [id, n] of sp.fish || p.fish || []) if (App.lib.fishItem(id)) App.addStock(id, n);
  App.emit('settings'); App.emit('stock'); App.dirty();
}
async function leave() {
  if (!spec()) return;
  let prev = null; try { prev = JSON.parse(localStorage.getItem(PREV) || 'null'); } catch (e) { }
  resetLook(); UI.close();
  if (prev && prev.v === 1 && !(prev.S && prev.S.habitat)) await App.loadState(prev); else if (A.compose) await A.compose({ first: true });
  App.scene.look(); App.scene.fit(); App.emit('settings'); App.dirty();
}
let timer = 0;
function change(patch, delay) {
  const sp = Object.assign({}, spec(), patch); App.S.habitat = sp;
  clearTimeout(timer); timer = setTimeout(() => { takeOver(spec()); rebuild(false); App.dirty(); }, delay === undefined ? 120 : delay);
}
const val = k => Art.fill(spec())[k];

/* other ways of changing tank drop the habitat first */
const compose0 = A.compose;
if (compose0) A.compose = function (o = {}) {
  if (spec()) {
    if (o.keep === 'fish') { change({ seed: (Math.random() * 1e5) | 0 }, 0); return Promise.resolve(); }
    if (!o.keep) { resetLook(); UI.close(); App.scene.rd.shadowMap.enabled = true; }
  }
  return compose0.apply(this, arguments);
};
const habitat0 = App.applyHabitat;
if (habitat0) App.applyHabitat = function () { if (spec()) { resetLook(); UI.close(); } return habitat0.apply(this, arguments); };
const resize0 = App.resize; let rz = 0, lastAsp = aspect();
App.resize = function () {
  resize0.apply(this, arguments);
  clearTimeout(rz); rz = setTimeout(() => { if (spec() && this.loaded && Math.abs(aspect() - lastAsp) > .08) { lastAsp = aspect(); takeOver(spec()); rebuild(true); } }, 300);
};

/* ------------------------------------------------------------ saved habitats */
const LS = 'aq.habitats';
let mine = {}; try { mine = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { }
const keep = () => { try { localStorage.setItem(LS, JSON.stringify(mine)); } catch (e) { toast('This browser would not store the habitat'); } };
let cloudP = null;
const cloud = () => cloudP || (cloudP = (async () => {
  if (!window.claude || !window.claude.use) return null;
  try {
    const got = await Promise.race([Promise.all([window.claude.use('db'), window.claude.use('user')]), new Promise(ok => setTimeout(() => ok(null), 8000))]);
    if (!got || !got[0] || !got[1]) return null;
    const id = await got[1].id(); return id ? got[0].collection('data/users/' + id + '/lists/habitats') : null;
  } catch (e) { return null; }
})());
let pulled = false;
async function pull() {
  if (pulled) return; const col = await cloud(); if (!col) return; pulled = true;
  try { const snap = await col.get(); let n = 0; for (const d of snap.docs) { const s = d.data(); if (s && s.id && (!mine[s.id] || (mine[s.id].mtime || 0) < (s.mtime || 0))) { mine[s.id] = JSON.parse(JSON.stringify(s)); n++; } } if (n) { keep(); UI.paint(); } } catch (e) { console.warn('habitat library', e); }
}
function snapshot() {
  const sc = App.scene; sc.update(0, App.sim);
  const src = sc.rd.domElement, c = document.createElement('canvas'); c.width = 132; c.height = 176;
  const s = Math.max(c.width / src.width, c.height / src.height), w = c.width / s, hh = c.height / s;
  c.getContext('2d').drawImage(src, (src.width - w) / 2, (src.height - hh) / 2, w, hh, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .8);
}
async function save(name) {
  const cur = spec(); if (!cur) return;
  const id = cur.id || 'hb_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const rec = { id, name: name || cur.name || (Art.PRESETS[cur.preset] || {}).name || 'My habitat', mtime: Date.now(), thumb: snapshot(), spec: Object.assign({}, cur, { id, name, fish: App.stock.map(e => [e.id, e.n]) }) };
  mine[id] = rec; keep(); App.S.habitat = Object.assign({}, cur, { id, name: rec.name }); sig = signature(App.S.habitat); App.dirty(); toast('Saved “' + rec.name + '”');
  const col = await cloud(); if (col) col.doc(id).set(rec).catch(e => console.warn('habitat not synced', e));
}
async function forget(id) { delete mine[id]; keep(); const col = await cloud(); if (col) col.doc(id).delete().catch(() => { }); }

/* ------------------------------------------------------------ planting by tapping */
const BRUSH = [['accent', 'Colour bush', 7], ['needle', 'Needle bush', 7], ['green', 'Green dome', 7], ['lime', 'Lime pompom', 7], ['leaf', 'Broad leaves', 7], ['feather', 'Feather plant', 7], ['grass', 'Tall grass', 7], ['moss', 'Moss patch', 8], ['rock', 'Mossy rock', 7], ['spire', 'Pale stone', 6], ['vine', 'Hanging vine', 6]];
const brush = { t: 'accent', s: 1 };
function plantAt(ev) {
  const sc = App.scene, cv = App.cv, r = cv.getBoundingClientRect(), rc = new T3.Raycaster();
  rc.setFromCamera(new T3.Vector2((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1), sc.cam);
  const solids = world.solid.children.concat(...world.items.children.map(g => g.children)).filter(o => /ground|rock|spire/.test(o.userData.kind2 || ''));
  for (const o of solids) if (o.isInstancedMesh) o.boundingSphere = null;
  const hit = rc.intersectObjects(solids, false)[0];
  let p = hit && hit.point; const open = !p || p.z < -100;
  if (open) { const t = -rc.ray.origin.z / rc.ray.direction.z; p = rc.ray.at(t, new T3.Vector3()); }   // open water: hang it in the middle plane
  const L = world.L, z = clamp(p.z, -95, 44), ground = world.ground, x = p.x, base = BRUSH.find(b => b[0] === brush.t);
  const item = { t: brush.t, u: +(x / L.hw(z)).toFixed(3), z: +z.toFixed(1), lift: +Math.max(0, p.y - ground(x, z)).toFixed(1), s: +(base[2] * brush.s).toFixed(1), seed: (Math.random() * 1e6) | 0 };
  if (open && brush.t !== 'vine' && item.lift > 12) item.pillar = true;
  change({ items: [...(spec().items || []), item].slice(-160) }, 0);
}
let tap = null;
const planting = () => UI.el && !UI.el.hidden && UI.tab === 'plant' && !UI.min && spec() && world;
addEventListener('pointerdown', e => { tap = null; if (e.target !== App.cv || e.button !== 0 || !planting()) return; tap = { x: e.clientX, y: e.clientY, t: performance.now() }; e.stopPropagation(); }, true);
addEventListener('pointerup', e => { if (!tap) return; const ok = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12 && performance.now() - tap.t < 700; tap = null; e.stopPropagation(); if (ok) { try { plantAt(e); } catch (x) { A.fail(x); } } }, true);

/* ------------------------------------------------------------ the panel */
const CSS = `
#hab{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(8px + env(safe-area-inset-bottom,0px));width:min(440px,calc(100vw - 16px));height:43vh;display:flex;flex-direction:column;z-index:60;color:#eaf4f2;font:13px/1.35 system-ui,sans-serif;background:rgba(9,20,23,.84);backdrop-filter:blur(16px) saturate(1.3);-webkit-backdrop-filter:blur(16px) saturate(1.3);border:1px solid rgba(255,255,255,.13);border-radius:20px;box-shadow:0 14px 44px rgba(0,0,0,.5);overflow:hidden}
#hab[hidden]{display:none}
#hab header{display:flex;align-items:center;gap:8px;padding:8px 10px 6px 16px}
#hab header b{flex:1;font-size:15px;letter-spacing:.01em}
#hab button{font:inherit;color:inherit;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);border-radius:999px;padding:7px 12px;cursor:pointer;touch-action:manipulation}
#hab button.on{background:#7fe0cc;border-color:#7fe0cc;color:#04231e;font-weight:600}
#hab .x{width:32px;height:32px;padding:0;font-size:15px}
#hab .presets,#hab .tabs{display:flex;gap:6px;overflow-x:auto;padding:2px 12px 8px;flex:none;scrollbar-width:none}
#hab .presets button{white-space:nowrap;display:flex;align-items:center;gap:7px}
#hab .dot{width:10px;height:10px;border-radius:50%;flex:none;box-shadow:0 0 8px currentColor}
#hab .tabs{border-bottom:1px solid rgba(255,255,255,.09);padding-bottom:7px}
#hab .tabs button{flex:1;padding:6px 4px;background:none;border-color:transparent;white-space:nowrap}
#hab .tabs button.on{background:rgba(127,224,204,.18);color:#9ff0de;border-color:rgba(127,224,204,.4)}
#hab .body{flex:1;overflow-y:auto;padding:10px 14px 14px;min-height:0;overscroll-behavior:contain}
#hab.min{height:auto}
#hab.min .body,#hab.min .presets,#hab.min .tabs{display:none}
#hab label{display:grid;grid-template-columns:96px 1fr 40px;align-items:center;gap:10px;margin:7px 0}
#hab label output{text-align:right;color:#9db8b3;font-variant-numeric:tabular-nums}
#hab input[type=range]{width:100%;accent-color:#7fe0cc;height:24px;margin:0}
#hab h4{margin:12px 0 6px;font-size:11px;font-weight:600;letter-spacing:.09em;text-transform:uppercase;color:#8fb0aa}
#hab h4:first-child{margin-top:0}
#hab .chips{display:flex;flex-wrap:wrap;gap:6px}
#hab .chips button{display:flex;align-items:center;gap:6px}
#hab .note{color:#9db8b3;margin:0 0 8px}
#hab .row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
#hab input[type=text]{flex:1;min-width:0;font:inherit;color:inherit;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:8px 10px}
#hab .saved{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px;margin-top:10px}
#hab .saved figure{margin:0;position:relative}
#hab .saved img{width:100%;border-radius:10px;display:block;cursor:pointer;aspect-ratio:3/4;object-fit:cover}
#hab .saved figcaption{font-size:11px;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#hab .saved figure button{position:absolute;top:4px;right:4px;width:24px;height:24px;padding:0;background:rgba(0,0,0,.65);font-size:11px}
@media (min-width:900px){#hab{left:auto;right:14px;transform:none;top:14px;bottom:auto;height:calc(100vh - 28px);width:360px}#hab.min{bottom:auto}}
body.hab-open #ux-dock,body.hab-open #evchip,body.hab-open #ev-chip,body.hab-open #fishtag,body.hab-open #ntag{display:none!important}
body.hide-ui #hab,body.zen #hab{display:none!important}
`;
const slider = (label, key, min, max, step, fmt) => {
  const out = h('output', {}, fmt(val(key)));
  return h('label', {}, h('span', {}, label), h('input', { type: 'range', min, max, step, value: val(key), 'aria-label': label, oninput: e => { out.textContent = fmt(+e.target.value); }, onchange: e => change({ [key]: +e.target.value }) }), out);
};
const pct = v => Math.round(v * 100) + '%', num = v => String(Math.round(v)), side = v => Math.abs(v) < .03 ? 'Mid' : (v < 0 ? 'Left' : 'Right');
const chips = (list, cur, on, dotOf) => h('div', { class: 'chips' }, list.map(([k, label]) => { const d = dotOf && dotOf(k); return h('button', { class: cur === k ? 'on' : '', onclick: () => on(k) }, d ? h('i', { class: 'dot', style: 'background:' + d + ';color:' + d }) : null, label); }));
const pickChange = (patch) => { change(patch, 0); setTimeout(() => UI.paint(), 30); };
const UI = {
  el: null, tab: 'scene', min: false,
  make() {
    if (this.el) return; document.head.append(h('style', {}, CSS));
    this.el = h('section', { id: 'hab', hidden: true, 'aria-label': 'Habitat maker' }); document.body.append(this.el);
    for (const t of ['pointerdown', 'wheel', 'keydown']) this.el.addEventListener(t, e => e.stopPropagation());
  },
  open() {
    this.make(); if (!spec()) enter({ preset: 'canyon' });
    this.min = false; this.el.hidden = false; document.body.classList.add('hab-open'); document.body.classList.remove('hide-ui', 'zen'); this.paint(); pull();
  },
  close() { if (this.el) this.el.hidden = true; document.body.classList.remove('hab-open'); this.reframe(); },
  reframe() { const sc = App.scene; if (sc && sc.W) sc.applyView(); },
  paint() {
    if (!this.el || this.el.hidden || !spec()) return;
    const sp = spec(), keepTop = this.body && this.body.scrollTop, rowLeft = this.row && this.row.scrollLeft;
    this.el.classList.toggle('min', this.min);
    const header = h('header', {}, h('b', {}, 'Habitat maker'),
      h('button', { class: 'x', 'aria-label': this.min ? 'Show controls' : 'Fold away', onclick: () => { this.min = !this.min; this.paint(); } }, this.min ? '▴' : '▾'),
      h('button', { class: 'x', 'aria-label': 'Close', onclick: () => this.close() }, '✕'));
    this.row = h('div', { class: 'presets' }, Object.entries(Art.PRESETS).map(([k, p]) => h('button', { class: sp.preset === k && !sp.id ? 'on' : '', onclick: () => { enter({ preset: k }); this.paint(); } }, h('i', { class: 'dot', style: 'background:' + p.dot + ';color:' + p.dot }), p.name)));
    const tabs = h('div', { class: 'tabs' }, [['scene', 'Scene'], ['look', 'Colours'], ['plant', 'Plant'], ['life', 'Life'], ['save', 'Saved']].map(([k, l]) => h('button', { class: this.tab === k ? 'on' : '', onclick: () => { this.tab = k; this.body.scrollTop = 0; this.paint(); } }, l)));
    this.body = h('div', { class: 'body' }, this['tab_' + this.tab]());
    this.el.replaceChildren(header, this.row, tabs, this.body); this.body.scrollTop = keepTop || 0; this.row.scrollLeft = rowLeft || 0; this.reframe();
  },
  tab_scene() {
    return [h('h4', {}, 'Layout'), chips(Object.entries(Art.FRAMES), val('frame'), k => pickChange({ frame: k, pool: k === 'walls' && val('pool') })),
      h('h4', {}, 'Shape'), slider('Plant density', 'density', .35, 1.6, .05, pct), slider('Moss', 'moss', 0, 1.5, .05, pct), slider('Walls', 'walls', .3, 1.4, .05, pct), slider('Colour bushes', 'accent', 0, 1, .05, pct),
      h('div', { class: 'row' }, h('button', { onclick: () => change({ seed: (Math.random() * 1e5) | 0 }, 0) }, '⟳ New arrangement'), h('button', { class: val('pool') ? 'on' : '', onclick: () => pickChange({ pool: !val('pool') }) }, 'Mirror pool'), h('button', { onclick: () => { this.close(); document.body.classList.add('hide-ui'); } }, 'Just watch'))];
  },
  tab_look() {
    return [h('h4', {}, 'Plants'), chips(Object.entries(Art.PAL).map(([k, p]) => [k, p.name]), val('palette'), k => pickChange({ palette: k }), k => Art.PAL[k].accent[0]),
      h('h4', {}, 'Water'), chips(Object.entries(Art.WATERS).map(([k, w]) => [k, w[0]]), val('water'), k => pickChange({ water: k }), k => Art.WATERS[k][1]),
      h('h4', {}, 'Sand path'), chips(Object.entries(Art.PATHS).map(([k, p]) => [k, p[0]]), val('path'), k => pickChange({ path: k }), k => Art.PATHS[k][1]),
      h('h4', {}, 'Light'), slider('Brightness', 'light', .4, 1.8, .05, pct), slider('Light shafts', 'rays', 0, 2.2, .05, pct), slider('Light from', 'beam', -.6, .6, .05, side), slider('Depth haze', 'haze', .2, 2, .05, pct), slider('Water surface', 'surface', 0, 1.3, .05, pct)];
  },
  tab_plant() {
    const n = (spec().items || []).length;
    return [h('p', { class: 'note' }, 'Tap anywhere in the scene to plant. Tap rocks and the floor to set things on them, or open water to place at that height.'),
      chips(BRUSH.map(b => [b[0], b[1]]), brush.t, k => { brush.t = k; this.paint(); }),
      h('label', {}, h('span', {}, 'Size'), h('input', { type: 'range', min: .5, max: 2.2, step: .05, value: brush.s, 'aria-label': 'Size', oninput: e => { brush.s = +e.target.value; e.target.nextSibling.textContent = pct(brush.s); } }), h('output', {}, pct(brush.s))),
      h('div', { class: 'row' }, h('button', { onclick: () => { change({ items: (spec().items || []).slice(0, -1) }, 0); setTimeout(() => this.paint(), 30); } }, '↶ Undo'), h('button', { onclick: () => { change({ items: [] }, 0); setTimeout(() => this.paint(), 30); } }, 'Remove my planting'), n ? h('span', { class: 'note' }, n + ' placed') : null)];
  },
  tab_life() {
    return [h('h4', {}, 'Tiny fish far and near'), slider('How many', 'tiny', 0, 900, 20, num),
      chips([[0, 'Dark shoal'], [1, 'Neon tetras'], [2, 'Silver violet'], [3, 'Glowing']], val('fishTone'), k => pickChange({ fishTone: k })),
      h('h4', {}, 'Water'), slider('Bubbles', 'bubbles', 0, 320, 10, num), slider('Drifting specks', 'motes', 0, 900, 20, num),
      h('h4', {}, 'Your fish'), h('p', { class: 'note' }, 'Fish you add swim inside the habitat. Tap one to follow, tag or edit it.'),
      h('div', { class: 'row' }, h('button', { onclick: () => { this.close(); const b = document.querySelector('#ux-dock button'); if (b) b.click(); } }, '+ Add fish'), h('button', { onclick: () => { App.clearFish(); App.emit('stock'); App.dirty(); } }, 'Remove all fish'))];
  },
  tab_save() {
    const name = h('input', { type: 'text', maxlength: 40, placeholder: 'Name this habitat', value: spec().name || '', 'aria-label': 'Habitat name' });
    const list = Object.values(mine).sort((a, b) => b.mtime - a.mtime);
    return [h('div', { class: 'row', style: 'margin-top:0' }, name, h('button', { class: 'on', onclick: () => save(name.value.trim()).then(() => this.paint()) }, 'Save')),
      spec().id ? h('div', { class: 'row' }, h('button', { onclick: () => { const c = Object.assign({}, spec()); delete c.id; App.S.habitat = c; save((name.value.trim() || c.name || 'My habitat') + ' copy').then(() => this.paint()); } }, 'Save as a copy')) : null,
      list.length ? h('div', { class: 'saved' }, list.map(r => h('figure', {}, h('img', { src: r.thumb, alt: r.name, onclick: () => { enter(Object.assign({}, r.spec, { id: r.id, name: r.name })); this.paint(); } }), h('button', { 'aria-label': 'Delete ' + r.name, onclick: e => { const b = e.currentTarget; if (b.dataset.sure) forget(r.id).then(() => this.paint()); else { b.dataset.sure = 1; b.textContent = '🗑'; toast('Tap again to delete “' + r.name + '”'); } } }, '✕'), h('figcaption', {}, r.name)))) : h('p', { class: 'note', style: 'margin-top:10px' }, 'Saved habitats appear here.'),
      h('div', { class: 'row' }, h('button', { onclick: () => leave() }, 'Leave habitat, back to my tank'))];
  }
};
A.Habitat = { open: () => UI.open(), close: () => UI.close(), enter, leave, change, save, ui: UI, plantAt, brush, world: () => world, spec };
})();
