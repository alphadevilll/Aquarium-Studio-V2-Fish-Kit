/* v14: actor gating (perf), richer predation FX, texture presets + bulk apply, phone view on PC, Android-Settings style mobile UI */
(function () {
const A = window.AQ, V8 = A.V8, $ = q => document.querySelector(q), rr = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];
const h = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e[a] = v; else if (v !== null && v !== undefined && v !== false) e.setAttribute(a, v === true ? '' : v); } for (const c of k.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };

/* ---------- 1. only a few fish are "actors": followed/selected fish, else up to 3 inside the camera view ---------- */
V8.actors = function () {
  const App = A.App, now = performance.now(); if (this._act && now - this._actT < 2000) return this._act;
  const cam = App.scene.cam; cam.updateMatrixWorld(); const m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), fr = this._fr || (this._fr = new THREE.Frustum()), v = this._v || (this._v = new THREE.Vector3()); fr.setFromProjectionMatrix(m);
  const ag = App.sim.agents, set = new Set(), inV = a => fr.containsPoint(v.set(a.x, a.y, a.z));
  const fol = App.followId ? ag.find(a => a.id === App.followId && !a.dead && a.kind === 'swimmer') : null; if (fol) set.add(fol);
  const sel = App.selAgent; if (sel && !sel.dead && sel.kind === 'swimmer') set.add(sel);
  if (this._act) for (const a of this._act) { if (set.size >= 3) break; if (!a.dead && !set.has(a) && inV(a)) set.add(a); }
  const vis = ag.filter(a => !a.dead && a.kind === 'swimmer' && !set.has(a) && inV(a)).sort((a, b) => b.len * Math.random() - a.len * Math.random());
  for (const a of vis) { if (set.size >= 3) break; set.add(a); }
  this._act = set; this._actT = now; return set;
};

/* ---------- 2. blood: irregular soft clouds + droplets + bubbles ---------- */
const bloodTexPool = [];
const bloodTex = () => {
  if (bloodTexPool.length < 8) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), n = 5 + (Math.random() * 6 | 0);
    for (let i = 0; i < n; i++) { const x = 64 + (Math.random() - .5) * 64, y = 64 + (Math.random() - .5) * 64, r = 14 + Math.random() * 34, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(160,12,16,.8)'); gr.addColorStop(.55, 'rgba(125,8,12,.35)'); gr.addColorStop(1, 'rgba(100,5,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
    const t = new THREE.CanvasTexture(c); bloodTexPool.push(t); return t; }
  return pick(bloodTexPool);
};
V8.fx3 = V8.fx3 || [];
V8.biteFx = function (m, p, preyLen) {
  const App = A.App, sc = App.scene, f = new THREE.Vector3(Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch)), L = Math.max(2.5, preyLen);
  const pts = (n, col, size, spread, life, drift, op) => { const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), vel = []; for (let i = 0; i < n; i++) { pos[i * 3] = m.x + rr(-.3, .3) * L; pos[i * 3 + 1] = m.y + rr(-.3, .3) * L; pos[i * 3 + 2] = m.z + rr(-.3, .3) * L; const d = new THREE.Vector3(rr(-1, 1), rr(-.6, 1), rr(-1, 1)).normalize().multiplyScalar(Math.pow(Math.random(), 1.6) * spread * L).addScaledVector(f, rr(-.3, 1) * L * .9); vel.push([d.x, d.y, d.z]); } g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const P = new THREE.Points(g, new THREE.PointsMaterial({ color: col, size, transparent: true, opacity: op || .9, depthWrite: false, sizeAttenuation: true })); P.frustumCulled = false; sc.fishG.add(P); this.fx2.push({ pts: P, vel, t: 0, life, drift, op: op || .9 }); };
  pts(12 + (Math.random() * 14 | 0), 0xdfe9ef, Math.max(.4, L * .07), 2.2, rr(.9, 1.5), .5);           // bubbles
  if (App.S.blood !== false && Math.random() < .95) {
    pts(10 + (Math.random() * 14 | 0), 0x8f1010, Math.max(.5, L * rr(.06, .12)), 2.6, rr(1, 1.8), -.1, .95); // droplets
    const n = 4 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bloodTex(), color: new THREE.Color().setHSL(rr(-.01, .02), rr(.7, 1), rr(.28, .42)), transparent: true, opacity: 0, depthWrite: false, rotation: rr(0, 6.28) })), s0 = Math.max(2.2, L * rr(.5, 1.2));
      sp.position.set(m.x + rr(-.4, .4) * L + f.x * L * rr(0, .7), m.y + rr(-.4, .4) * L + f.y * L * rr(0, .7), m.z + rr(-.4, .4) * L + f.z * L * rr(0, .7));
      sc.fishG.add(sp); V8.fx3.push({ sp, t: -rr(0, .25), life: rr(2.2, 4.2), s0, ax: rr(.7, 1.4), ay: rr(.7, 1.4), g: rr(2, 3.6), v: new THREE.Vector3(rr(-1, 1), rr(-.3, 1), rr(-1, 1)).multiplyScalar(L * .25).addScaledVector(f, L * rr(.1, .5)), rs: rr(-.5, .5), pk: rr(.45, .8) }); }
  }
  sc.burst(m.x, m.y, m.z, L * .5);
};
const ft = V8.fxTick2; V8.fxTick2 = function (dt) {
  ft.call(this, dt); const sc = A.App.scene, L = this.fx3; for (let i = L.length - 1; i >= 0; i--) { const d = L[i]; d.t += dt; if (d.t < 0) continue; const k = d.t / d.life, e = 1 - Math.exp(-dt * 1.8); d.sp.position.addScaledVector(d.v, dt); d.v.multiplyScalar(1 - e); d.v.y += dt * .6; d.sp.material.rotation += d.rs * dt;
    const sz = d.s0 * (1 + d.g * (1 - Math.pow(1 - Math.min(1, k), 2))); d.sp.scale.set(sz * d.ax, sz * d.ay, 1); d.sp.material.opacity = k < .12 ? d.pk * k / .12 : d.pk * Math.max(0, 1 - (k - .12) / .88) ** 1.4;
    if (k >= 1) { sc.fishG.remove(d.sp); d.sp.material.dispose(); L.splice(i, 1); } }
};

/* ---------- 3. textures: procedural presets, own images, apply to one / all similar ---------- */
const N = 64, mul = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mkNoise = seed => { const r = mul(seed), Lt = new Float32Array(N * N); for (let i = 0; i < Lt.length; i++) Lt[i] = r(); return (x, y) => { x = ((x % N) + N) % N; y = ((y % N) + N) % N; const xi = x | 0, yi = y | 0, xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), x1 = (xi + 1) % N, y1 = (yi + 1) % N, a = Lt[yi * N + xi], b = Lt[yi * N + x1], c = Lt[y1 * N + xi], d = Lt[y1 * N + x1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; };
const ramp = (R, t) => { t = Math.max(0, Math.min(1, t)); for (let i = 1; i < R.length; i++) if (t <= R[i][0]) { const a = R[i - 1], b = R[i], k = (t - a[0]) / (b[0] - a[0] || 1); return [a[1][0] + (b[1][0] - a[1][0]) * k, a[1][1] + (b[1][1] - a[1][1]) * k, a[1][2] + (b[1][2] - a[1][2]) * k]; } return R[R.length - 1][1]; };
const PRESETS = {
  granite: { n: 'Granite', mode: 'fbm', f: [3, 3], o: 4, spk: .7, R: [[0, [88, 86, 90]], [.5, [160, 156, 152]], [1, [226, 222, 216]]] },
  slate: { n: 'Slate', mode: 'band', f: [2, 8], o: 4, R: [[0, [38, 44, 52]], [.6, [70, 80, 90]], [1, [110, 120, 128]]] },
  sandstone: { n: 'Sandstone', mode: 'band', f: [2, 6], o: 4, R: [[0, [150, 110, 68]], [.5, [205, 165, 112]], [1, [236, 205, 156]]] },
  bark: { n: 'Tree bark', mode: 'fbm', f: [10, 2], o: 4, R: [[0, [30, 20, 14]], [.5, [78, 54, 36]], [1, [128, 96, 66]]] },
  driftwood: { n: 'Driftwood', mode: 'band', f: [1, 12], o: 4, R: [[0, [96, 84, 70]], [.5, [158, 144, 124]], [1, [208, 196, 176]]] },
  moss: { n: 'Moss', mode: 'fbm', f: [6, 6], o: 4, spk: .2, R: [[0, [24, 52, 20]], [.5, [58, 104, 36]], [1, [128, 168, 66]]] },
  lava: { n: 'Lava rock', mode: 'ridge', f: [3, 3], o: 4, R: [[0, [20, 16, 16]], [.55, [48, 36, 32]], [.85, [220, 90, 20]], [1, [255, 200, 70]]], inv: 1 },
  marble: { n: 'Marble', mode: 'marble', f: [2, 2], o: 4, R: [[0, [236, 236, 238]], [.7, [214, 216, 222]], [1, [92, 96, 108]]] },
  coral: { n: 'Coral', mode: 'cell', f: [5, 5], o: 3, R: [[0, [176, 62, 90]], [.5, [236, 120, 110]], [1, [255, 214, 190]]] },
  ice: { n: 'Ice crystal', mode: 'ridge', f: [3, 3], o: 4, R: [[0, [150, 190, 220]], [.6, [200, 228, 244]], [1, [248, 252, 255]]], inv: 1 },
  mud: { n: 'Wet mud', mode: 'fbm', f: [4, 4], o: 5, R: [[0, [36, 26, 18]], [.5, [78, 58, 40]], [1, [118, 92, 66]]] },
  rust: { n: 'Rusty iron', mode: 'fbm', f: [5, 5], o: 5, spk: .35, R: [[0, [70, 36, 20]], [.5, [140, 70, 30]], [1, [190, 120, 60]]] }
};
const texCache = new Map(), imgCache = new Map();
const genPreset = id => {
  const P = PRESETS[id]; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), im = g.createImageData(256, 256), d = im.data, seed = [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7), no = mkNoise(seed), n2 = mkNoise(seed + 5), sp = mkNoise(seed + 9);
  const fb = (x, y) => { let s = 0, a = .5, tot = 0; for (let i = 0; i < P.o; i++) { s += a * no(x * (1 << i), y * (1 << i)); tot += a; a *= .5; } return s / tot; };
  for (let py = 0; py < 256; py++) for (let px = 0; px < 256; px++) {
    const x = px / 256 * 8, y = py / 256 * 8, fx = x * P.f[0] / 3, fy = y * P.f[1] / 3; let t;
    if (P.mode === 'fbm') t = fb(fx, fy); else if (P.mode === 'ridge') { const v = fb(fx, fy); t = 1 - Math.abs(2 * v - 1); t = P.inv ? 1 - Math.pow(t, 3) : t; t = Math.pow(1 - t, 1.2) * .9 + .1 * v; if (P.inv) t = 1 - t; }
    else if (P.mode === 'marble') { const v = fb(fx, fy); t = Math.abs(Math.sin((px / 256 * 3 + v * 2.4) * Math.PI)); t = 1 - Math.pow(t, .35); t = Math.max(0, Math.min(1, t * .9 + n2(x * 4, y * 4) * .1)); }
    else if (P.mode === 'cell') { const v = fb(fx, fy), w = n2(fx * 3, fy * 3); t = Math.abs(v - .5) * 2 * .6 + w * .4; }
    else { const v = fb(fx, fy); t = v * .7 + .3 * (.5 + .5 * Math.sin((py / 256 * 8 * P.f[1] / 3 + v * 3) * Math.PI)); }
    let c = ramp(P.R, t); if (P.spk) { const s = sp(x * 28, y * 28); if (s > 1 - P.spk * .3) c = [c[0] * .35, c[1] * .35, c[2] * .35]; else if (s < P.spk * .12) c = [Math.min(255, c[0] * 1.35), Math.min(255, c[1] * 1.35), Math.min(255, c[2] * 1.35)]; }
    const o = (py * 256 + px) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; }
  g.putImageData(im, 0, 0); return cv;
};
const getImg = id => { const S = A.App.S; if (imgCache.has(id)) return imgCache.get(id); const src = id.startsWith('lib:') ? ((S.texLib || {})[id.slice(4)] || '') : id; const p = new Promise(res => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); imgCache.set(id, p); return p; };
const getTex = async (id, scale) => {
  const key = id + '|' + scale; if (texCache.has(key)) return texCache.get(key); let src;
  if (id.startsWith('preset:')) { const k = id.slice(7); if (!PRESETS[k]) return null; const ck = 'cv|' + k; if (!texCache.has(ck)) texCache.set(ck, genPreset(k)); src = texCache.get(ck); } else src = await getImg(id);
  if (!src) return null; const tx = new THREE.Texture(src); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(scale, scale); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; tx.needsUpdate = true; texCache.set(key, tx); return tx;
};
const ob = V8.extras.bind(V8); V8.extras = function () {
  ob(); const App = A.App, sc = App.scene, T3 = THREE;
  sc.setDecorTex = function (rec, url) {
    const o = rec.obj, it = rec.it; it.tex = url || ''; const id = it.tex, tag = rec._texJob = (rec._texJob || 0) + 1;
    const apply = tex => { o.traverse(c => { if (!c.isMesh) return; const g = c.geometry; if (tex && !g.attributes.uv) { g.computeBoundingBox(); const bb = g.boundingBox, sz = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, 1e-3), P = g.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = (P.getX(i) - bb.min.x) / sz * 2 + P.getZ(i) / sz; uv[i * 2 + 1] = (P.getY(i) - bb.min.y) / sz * 2; } g.setAttribute('uv', new T3.BufferAttribute(uv, 2)); }
      for (const m of [].concat(c.material)) { if (!m.userData.map0) m.userData.map0 = { m: m.map || null, c: m.color.clone() }; const z = m.userData.map0; if (z.b === undefined) { z.b = m.bumpMap || null; z.bs = m.bumpScale; }
        if (tex) { m.map = tex; m.color.set(it.tint || '#ffffff'); m.bumpMap = tex; m.bumpScale = (it.texR === undefined ? 1 : it.texR); } else { m.map = z.m; m.color.copy(z.c); m.bumpMap = z.b; m.bumpScale = z.bs; } m.needsUpdate = true; } }); };
    if (!id) { apply(null); return; } getTex(id, it.texS || 1).then(tx => { if (tx && rec._texJob === tag) apply(tx); });
  };
};
V8.texTargets = function (d, scope) { const sc = A.App.scene; if (!scope || scope === 'one') return [d]; return sc.decor.filter(r => r.item && (scope === 'cat' ? r.item.cat === d.item.cat : r.item.key === d.item.key)); };
const oiT = A.UI.inspect.bind(A.UI); A.UI.inspect = function (s) {
  oiT(s); const P = $('#R'); if (!P || !s || s.type !== 'decor') return; const App = A.App, d = s.rec, it = d.it, sc = App.scene; if (P.querySelector('#texbox')) return;
  const h3 = [...P.querySelectorAll('h3')].find(e => e.textContent.trim() === 'Custom texture'), host = h3 ? h3.parentNode : P; let ref = null;
  if (h3) { let e = h3; const dead = [h3]; for (let i = 0; i < 3 && e.nextElementSibling; i++) { e = e.nextElementSibling; dead.push(e); } ref = e.nextSibling; dead.forEach(x => x.remove()); }
  const S = App.S; S.texLib = S.texLib || {}; const st = V8._tex = V8._tex || { all: false, scope: 'model' };
  const scope = () => st.all ? (st.scope === 'cat' ? 'cat' : 'model') : 'one';
  const applyAll = (id, redo) => { const T = V8.texTargets(d, scope()); for (const r of T) { r.it.texS = it.texS || 1; r.it.texR = it.texR === undefined ? 1 : it.texR; if (redo !== 'param' || r.it.tex) sc.setDecorTex(r, id !== undefined ? id : r.it.tex); } App.dirty(); return T.length; };
  const sel = h('select', { onchange: e => { const v = e.target.value; if (v === '__up') { file.click(); sel.value = it.tex || ''; return; } const n = applyAll(v); App.toast(v ? 'Texture applied to ' + n + (n > 1 ? ' objects' : ' object') : 'Texture removed from ' + n + (n > 1 ? ' objects' : ' object')); } },
    h('option', { value: '' }, 'None (original look)'), ...Object.entries(PRESETS).map(([k, p]) => h('option', { value: 'preset:' + k, selected: it.tex === 'preset:' + k }, p.n)), ...Object.keys(S.texLib).map((k, i) => h('option', { value: 'lib:' + k, selected: it.tex === 'lib:' + k }, 'My image ' + (i + 1))), h('option', { value: '__up' }, '⬆ Upload my own image…'));
  const file = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: ev => { const f = ev.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 512 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); const id = 'u' + Date.now().toString(36); S.texLib[id] = cv.toDataURL('image/jpeg', .85); const n = applyAll('lib:' + id); App.toast('Image applied to ' + n + (n > 1 ? ' objects' : ' object')); A.UI.inspect(s); }; im.src = rd.result; }; rd.readAsDataURL(f); } });
  const rng = (l, min, max, step, get, set) => { const out = h('output', {}, get().toFixed(2)), i = h('input', { type: 'range', min, max, step, value: get() }); let tm = 0; i.oninput = () => { set(+i.value); out.textContent = (+i.value).toFixed(2); clearTimeout(tm); tm = setTimeout(() => applyAll(undefined, 'param'), 90); }; return h('div', { class: 'row' }, h('label', {}, l), i, out); };
  const scopeSel = h('select', { onchange: e => { st.scope = e.target.value; } }, h('option', { value: 'model', selected: st.scope !== 'cat' }, 'Same model (e.g. this exact rock)'), h('option', { value: 'cat', selected: st.scope === 'cat' }, 'Whole category (all ' + (d.item.cat || 'similar') + ')'));
  const cnt = sc.decor.filter(r => r.item && r.item.key === d.item.key).length, cc = sc.decor.filter(r => r.item && r.item.cat === d.item.cat).length;
  const chk = h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: st.all, onchange: e => { st.all = e.target.checked; scopeSel.parentNode.style.cssText = st.all ? '' : 'display:none!important'; } }), ' Apply to all similar objects (' + cnt + ' of this model · ' + cc + ' in category)');
  const box = h('div', { id: 'texbox' }, h('h3', {}, 'Surface texture'), h('div', { class: 'note' }, 'Pick a material or upload a photo. Tick the box to restyle every similar rock / trunk / plant in one go.'),
    h('div', { class: 'row s' }, h('label', {}, 'Material'), sel), chk, h('div', { class: 'row s', style: st.all ? '' : 'display:none!important' }, scopeSel),
    rng('Pattern size', .25, 6, .05, () => it.texS || 1, v => { it.texS = v; }), rng('Relief', 0, 4, .05, () => it.texR === undefined ? 1 : it.texR, v => { it.texR = v; }), file,
    h('div', { class: 'g2' }, h('button', { onclick: () => { it.tint = ''; d.mats.forEach(m => m.userData.tint0 && m.color.copy(m.userData.tint0)); applyAll(it.tex); } }, 'Clear tint'), h('button', { onclick: () => { const n = applyAll(''); sel.value = ''; App.toast('Texture removed from ' + n); } }, 'Remove texture')));
  host.insertBefore(box, ref);
};

/* ---------- 4. PC: phone view button ---------- */
const bi = V8.init.bind(V8); V8.init = function () {
  bi(); const App = A.App; try { this.v14(); } catch (e) { A.fail(e); }
};
V8.v14 = function () {
  const App = A.App, UI = A.UI, B = document.body, top = $('#top');
  if (!B.classList.contains('mob')) { if (top && !$('#bphone')) top.append(h('button', { id: 'bphone', title: 'Preview the Android / phone layout on this PC (switch back from ⋯ More → Use desktop layout)', onclick: () => { try { localStorage.setItem('aq.m', '1'); } catch (e) { } location.search = '?m=1'; } }, '📱 Phone view')); return; }
  this.settingsUI();
};

/* ---------- 5. Android-Settings style mobile layout ---------- */
const CSS = `
.mob #L{background:#071820}
.mob #msec{display:none}
.mob .mh .srch{flex:1;min-width:0;position:relative}
.mob .mh .srch input{width:100%;box-sizing:border-box;border-radius:22px;padding:0 14px 0 38px;height:42px;background:rgba(255,255,255,.08);border:1px solid transparent;color:inherit;font-size:15px}
.mob .mh .srch input:focus{border-color:var(--acc);outline:0}
.mob .mh .srch::before{content:'🔍';position:absolute;left:12px;top:50%;transform:translateY(-50%);font-size:15px;opacity:.7}
.mob #mchips{display:flex;gap:8px;overflow-x:auto;padding:8px 12px 2px;flex:none;scrollbar-width:none;touch-action:pan-x}
.mob #mchips::-webkit-scrollbar{display:none}
.mob #mchips button{flex:none;border-radius:18px;min-height:34px;padding:0 16px;font-size:13.5px;background:rgba(255,255,255,.07);border:0}
.mob #mchips button.on{background:var(--acc);color:#04201c;font-weight:600}
.mob #mnav{display:flex;flex:none;border-top:1px solid var(--ln);background:#06141a;padding:6px 2px calc(4px + env(safe-area-inset-bottom))}
.mob #mnav button{flex:1;background:none;border:0;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:11px;padding:0;min-height:50px;color:#9fb4bc}
.mob #mnav button i{font-style:normal;font-size:19px;width:54px;height:28px;display:flex;align-items:center;justify-content:center;border-radius:14px;transition:background .2s}
.mob #mnav button.on{color:#e8fbf8;font-weight:600}.mob #mnav button.on i{background:rgba(70,220,200,.28)}
.mob #pane,.mob #Rbody{background:#07151b;padding:4px 12px 20px}
.mob .card{background:#0d242d;border-radius:20px;margin:12px 0;padding:0 16px 6px;overflow:hidden}
.mob .card>h3{display:flex;align-items:center;justify-content:space-between;margin:0;padding:15px 0 11px;font-size:12.5px;letter-spacing:.9px;text-transform:uppercase;color:var(--acc);cursor:pointer;min-height:22px}
.mob .card>h3::after{content:'⌃';font-size:17px;opacity:.7;transition:transform .2s;transform:rotate(180deg)}
.mob .card.cl>h3::after{transform:none}
.mob .card.cl>*:not(h3){display:none!important}
.mob .card.cl{padding-bottom:0}
.mob .card .row,.mob .card label.chk,.mob .card .g2,.mob .card .g3{border-top:1px solid rgba(255,255,255,.06)}
.mob .card>h3+*{border-top:0!important}
.mob .card .row{padding:11px 0}
.mob .card .note{font-size:12.5px;opacity:.7;padding:2px 0 8px;line-height:1.4}
.mob .card .g2,.mob .card .g3{padding:10px 0;gap:8px}
.mob label.chk{display:flex!important;flex-direction:row-reverse;justify-content:space-between;align-items:center;gap:14px;padding:13px 0;font-size:14.5px}
.mob input[type=checkbox]{-webkit-appearance:none;appearance:none;flex:none;width:48px!important;height:28px!important;border-radius:14px;background:#41525a;position:relative;border:0;margin:0;transition:background .2s}
.mob input[type=checkbox]::after{content:'';position:absolute;top:4px;left:4px;width:20px;height:20px;border-radius:50%;background:#d3dde1;transition:left .2s,background .2s,width .2s}
.mob input[type=checkbox]:checked{background:var(--acc)}
.mob input[type=checkbox]:checked::after{left:24px;background:#04201c}
.mob .hit{animation:hit 1.6s ease}
@keyframes hit{0%,60%{background:rgba(70,220,200,.28)}100%{background:transparent}}
.mob #msr{flex:1;min-height:0;overflow-y:auto;padding:6px 12px 20px;display:none;background:#07151b}
.mob #msr.on{display:block}
.mob #msr .it{display:flex;flex-direction:column;gap:2px;padding:12px 4px;border-bottom:1px solid rgba(255,255,255,.07)}
.mob #msr .it b{font-weight:500;font-size:15px}.mob #msr .it span{font-size:12px;opacity:.6}
.mob #msr .em{opacity:.6;padding:30px 10px;text-align:center}
.mob #L.srching #pane,.mob #L.srching #mchips{display:none}
#bphone{white-space:nowrap}
`;
V8.settingsUI = function () {
  const App = A.App, UI = A.UI, L = $('#L'), pane = $('#pane'), tabs = L.querySelector('#tabs'), self = this; const st = h('style', {}); st.textContent = CSS; document.head.append(st);
  const GR = [['Tank', '🐠', ['Tank', 'Visuals', 'Water', 'Scene', 'Terrain']], ['Decor', '🌿', ['Decor']], ['Fish', '🐟', ['Fish', 'Habitats']], ['Camera', '🎥', ['Camera']], ['Files', '💾', ['Files']]];
  const names = () => [...tabs.querySelectorAll('button')].map(b => b.textContent.trim()), groupOf = n => GR.find(g => g[2].includes(n));
  const nav = h('div', { id: 'mnav' }), chips = h('div', { id: 'mchips' }), res = h('div', { id: 'msr' });
  const go = n => { UI.tab = n; UI.render(); };
  const sync = () => { const cur = groupOf(UI.tab), have = names(); nav.innerHTML = ''; const gs = GR.filter(g => g[2].some(n => have.includes(n))); for (const g of gs) nav.append(h('button', { class: g === cur ? 'on' : '', onclick: () => go(g[2].find(n => have.includes(n))) }, h('i', {}, g[1]), g[0]));
    for (const n of have) if (!groupOf(n)) nav.append(h('button', { class: n === UI.tab ? 'on' : '', onclick: () => go(n) }, h('i', {}, '⚙'), n));
    chips.innerHTML = ''; const sub = cur ? cur[2].filter(n => have.includes(n)) : []; chips.style.display = sub.length > 1 ? 'flex' : 'none'; for (const n of sub) chips.append(h('button', { class: n === UI.tab ? 'on' : '', onclick: () => go(n) }, n)); };
  const hd = L.querySelector('.mh'), msec = $('#msec'), inp = h('input', { type: 'search', placeholder: 'Search all settings…', autocomplete: 'off', enterkeyhint: 'search' }), box = h('div', { class: 'srch' }, inp); hd.insertBefore(box, msec);
  L.insertBefore(chips, pane); pane.after(res); L.append(nav);
  /* cards */
  const mkGroup = (pn, collapse) => { const group = () => { const kids = [...pn.children]; if (!kids.length) return; let cur = pn.lastElementChild && pn.lastElementChild.classList.contains('card') ? pn.lastElementChild : null; const first = !pn.querySelector(':scope > .card'); const loose = kids.filter(k => !k.classList.contains('card')); if (!loose.length) return; mo.disconnect();
      for (const k of loose) { if (k.tagName === 'H3') { cur = h('div', { class: 'card' }); pn.insertBefore(cur, k); cur.append(k); k.onclick = () => k.parentNode.classList.toggle('cl'); } else { if (!cur) { cur = h('div', { class: 'card' }); pn.insertBefore(cur, k); } cur.append(k); } }
      if (first && collapse) { const cs = [...pn.querySelectorAll(':scope > .card')]; if (cs.length > 4) cs.forEach((c, i) => { if (i >= 3 && c.querySelector(':scope > h3')) c.classList.add('cl'); }); }
      mo.observe(pn, { childList: true }); }; const mo = new MutationObserver(group); mo.observe(pn, { childList: true }); group(); return { group, mo }; };
  const G1 = mkGroup(pane, true), mo = G1.mo, group = G1.group, rb = $('#Rbody'); if (rb) mkGroup(rb, false);
  const ur = UI.render.bind(UI); UI.render = function () { ur(); sync(); group(); }; sync();
  /* search index (built once, lazily, by rendering every tab) */
  let idx = null; const build = () => { if (idx) return idx; idx = []; const keep = UI.tab; mo.disconnect(); for (const n of names()) { try { UI.tab = n; ur(); } catch (e) { continue; } const seen = new Set(); let card = ''; for (const e of pane.querySelectorAll('h3,.row>label,label.chk,.row.s>label,button,.note')) { let t = (e.textContent || '').replace(/\s+/g, ' ').trim(); if (!t || t.length > 90 || seen.has(t)) continue; if (e.tagName === 'H3') card = t; else if (e.classList.contains('note')) continue; seen.add(t); idx.push({ tab: n, text: t, card, key: t.toLowerCase() }); } } UI.tab = keep; ur(); mo.observe(pane, { childList: true }); group(); sync(); return idx; };
  const flash = txt => { const all = [...pane.querySelectorAll('h3,.row>label,label.chk,button,.row.s>label')]; const el = all.find(e => e.textContent.replace(/\s+/g, ' ').trim() === txt); if (!el) return; const cd = el.closest('.card'); if (cd) cd.classList.remove('cl'); const tgt = el.closest('.row,label.chk,.card>h3') || el; tgt.scrollIntoView({ block: 'center', behavior: 'smooth' }); tgt.classList.add('hit'); setTimeout(() => tgt.classList.remove('hit'), 1700); };
  let tm = 0; const run = () => { const q = inp.value.trim().toLowerCase(); L.classList.toggle('srching', !!q); res.classList.toggle('on', !!q); if (!q) return; const I = build(), words = q.split(/\s+/), hits = I.filter(e => words.every(w => e.key.includes(w) || e.tab.toLowerCase().includes(w) || e.card.toLowerCase().includes(w))).slice(0, 60); res.innerHTML = ''; if (!hits.length) res.append(h('div', { class: 'em' }, 'No settings match “' + inp.value + '”')); for (const e of hits) res.append(h('div', { class: 'it', onclick: () => { inp.value = ''; run(); go(e.tab); setTimeout(() => flash(e.text), 80); } }, h('b', {}, e.text), h('span', {}, e.tab + (e.card && e.card !== e.text ? ' › ' + e.card : '')))); };
  inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 160); }); inp.addEventListener('focus', () => { if (self.state && self.state.L === 'half') self.sheet('L', 'size'); setTimeout(build, 50); });
};
})();
