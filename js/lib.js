/* Model library: scans /api/manifest (models/ folder), loads GLB files, normalises them (Y-up, nose along +Z, nominal size),
   builds fish views with animation blending, procedural decor objects, and renders thumbnails once (saved to thumbnails/). */
(function () {
const A = window.AQ, T3 = THREE, clamp = A.clamp, TAU = Math.PI * 2, patch = (...a) => A.patch(...a);
const CATS = { fish: 'Fish & creatures', plants: 'Plants', corals: 'Corals & reef', rocks: 'Rocks', wood: 'Wood & logs', props: 'Props & ruins' };
const CAT_ORDER = ['fish', 'plants', 'corals', 'rocks', 'wood', 'props'];
A.CATS = CATS; A.CAT_ORDER = CAT_ORDER;

class Lib {
  constructor(scene) {
    this.scene = scene; this.items = []; this.byKey = new Map(); this.cache = new Map(); this.cfg = {}; this.thumbQueue = []; this.thumbBusy = false; this.online = false; this.local = null;
    try { this.cfg = JSON.parse(localStorage.getItem('aq.fishcfg') || '{}'); } catch (e) { }
    this.loader = new T3.GLTFLoader(); if (T3.DRACOLoader) { const d = new T3.DRACOLoader(); d.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.1/'); this.loader.setDRACOLoader(d); }
    this.onChange = () => { };
  }
  /* ------------------------------------------------------------- catalogue */
  async init() {
    let man = null; try { const r = await fetch('/api/manifest', { cache: 'no-store' }); if (r.ok) { man = await r.json(); this.online = true; } } catch (e) { }
    this.items = []; this.byKey.clear();
    for (const [k, v] of Object.entries(A.PROC)) this.add({ key: 'p:' + k, src: 'p', cat: v.cat, id: k, label: v.label, tags: [v.cat], thumb: null });
    if (man) this.addManifest(man);
    this.onChange(); return !!man;
  }
  add(it) { it.label = it.label || A.pretty(it.id); this.items.push(it); this.byKey.set(it.key, it); return it; }
  addManifest(man) {
    const basic = new Set(man.basicThumbs || []);
    for (const it of this.items) if (it.src === 'p' && basic.has(it.id)) it.thumb = 'thumbnails/basic/' + it.id + '.png';
    for (const folder of ['fish', 'plants', 'props']) for (const e of man[folder] || []) {
      const cat = A.modelCat(folder, e.id), it = this.add({ key: 'm:' + folder + '/' + e.id, src: 'm', cat, id: e.id, folder, entry: e, thumb: e.thumb || null, kb: e.kb });
      if (cat === 'fish') it.prof = A.fishProfile(e.id); else if (cat === 'props' || cat === 'rocks') it.prof = A.propProfile(e.id); else it.prof = A.plantProfile(e.id);
    }
  }
  /** user picked a models folder in the browser (no server) */
  addFiles(files, forcedFolder) {
    const man = { fish: [], plants: [], props: [] };
    for (const f of files) { if (!/\.glb$/i.test(f.name) || /_(lo|head|cover|blind|fixed|lo3)\.glb$/i.test(f.name)) continue; const rel = (f.webkitRelativePath || f.name).toLowerCase(), folder = forcedFolder || (/\/plants\//.test(rel) ? 'plants' : /\/(props|objects)\//.test(rel) ? 'props' : 'fish');
      const id = f.name.replace(/\.glb$/i, ''), key = 'm:' + folder + '/' + id; if (this.byKey.has(key)) continue;
      man[folder].push({ id, url: URL.createObjectURL(f), orient: 'auto', clips: {}, bbox: null }); }
    this.addManifest(man); this.onChange(); return man.fish.length + man.plants.length + man.props.length;
  }
  get(key) { return this.byKey.get(key); }
  fishItem(id) { return this.items.find(i => i.cat === 'fish' && i.id === id); }
  modelItem(id) { return this.items.find(i => i.src === 'm' && i.cat !== 'fish' && i.id === id) || this.items.find(i => i.src === 'm' && i.id === id); }
  /* ------------------------------------------------------------- loading + normalising */
  load(it) {
    if (this.cache.has(it.key)) return this.cache.get(it.key);
    const p = new Promise((res, rej) => this.loader.load(it.entry.url, g => res(g), undefined, e => rej(e))).then(g => this.prepare(it, g));
    this.cache.set(it.key, p); p.catch(() => this.cache.delete(it.key)); return p;
  }
  /** returns template {root, clips, skinned, size, h, r, len} ; for fish root has length 1 along +Z, centred; for decor: base at y=0, centred, max height 1 */
  prepare(it, gltf) {
    const root = gltf.scene, clips = gltf.animations || []; let skinned = false; root.traverse(o => { if (o.isSkinnedMesh) skinned = true; if (o.isLight || o.isCamera) o.visible = false; });
    root.updateMatrixWorld(true); const isFish = it.cat === 'fish', bb = new T3.Box3().setFromObject(root), size = bb.getSize(new T3.Vector3()), ctr = bb.getCenter(new T3.Vector3());
    let rot = 0, scale, off = new T3.Vector3();
    if (isFish) {
      const auto = !(it.entry.orient === 'pack'); if (auto && size.x > size.z * 1.4 && size.x >= size.y * .8) rot = -Math.PI / 2;
      const c = this.cfg[it.id] || {}; rot += c.yaw90 ? Math.PI / 2 : 0;
      const len = (rot !== 0 && Math.abs(Math.abs(rot) - Math.PI / 2) < .01) ? size.x : size.z; scale = 1 / Math.max(.0001, len); off.copy(ctr).negate();
    } else {
      const dim = it.cat === 'plants' || it.cat === 'corals' ? size.y : Math.max(size.x, size.y, size.z); scale = 1 / Math.max(.0001, Math.min(dim, Math.max(size.x, size.y, size.z) * 1.0)); off.set(-ctr.x, -bb.min.y, -ctr.z);
    }
    let out = root, bakeable = !skinned && !clips.length;
    if (bakeable) {   // bake node transforms + orientation + scale into the geometry so shaders see model space
      const g = new T3.Group(), M = new T3.Matrix4().makeRotationY(rot).multiply(new T3.Matrix4().makeScale(scale, scale, scale)).multiply(new T3.Matrix4().makeTranslation(off.x, off.y, off.z));
      root.traverse(o => { if (o.isMesh) { const geo = o.geometry.clone(); geo.applyMatrix4(new T3.Matrix4().multiplyMatrices(M, o.matrixWorld)); geo.userData.shared = true; const m = new T3.Mesh(geo, o.material); g.add(m); } });
      out = g; if (!isFish) { /* decor is baked to unit size already */ }
    } else { const pivot = new T3.Group(), holder = new T3.Group(); root.position.copy(off); holder.add(root); holder.scale.setScalar(scale); holder.rotation.y = rot; pivot.add(holder); out = pivot; }
    const b2 = new T3.Box3().setFromObject(out), s2 = b2.getSize(new T3.Vector3());
    return { root: out, clips, skinned, baked: bakeable, size: s2, h: s2.y, r: Math.max(s2.x, s2.z) / 2, rawSize: size };
  }
  /* ------------------------------------------------------------- decor */
  proc(key, seed, tint) {
    const raw = A.buildProc(key, seed), it = A.PROC[key], geo = A.toGeo(raw), bb = geo.boundingBox, h = Math.max(1, bb.max.y), sway = it.sway ? 1 : 0;
    const mat = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, side: raw.dbl ? T3.DoubleSide : T3.FrontSide }); patch(mat, it.sway ? [h, h * .045] : null, false, A.detKind(it, key));
    const mesh = new T3.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; const g = new T3.Group(); g.add(mesh);
    return { obj: g, info: { h, r: Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2, sway, surface: !!it.surface, tall: !!it.tall, bubbler: !!it.bubbler, mats: [mat], base: 1, noObstacle: !!it.carpet || it.cat === 'plants' } };
  }
  /** async: object for a pack model, sized for the current tank */
  async model(it, tank) {
    const tpl = await this.load(it), prof = it.prof || {}, t = tank;
    let target = it.cat === 'props' || it.cat === 'rocks' ? (prof.f || .38) * t.h : (prof.h || .3) * t.h; target = clamp(target, 5, Math.min(t.h * .95, 150));
    const obj = new T3.Group(), mats = [], inst = tpl.skinned ? T3.SkeletonUtils.clone(tpl.root) : tpl.root.clone(true); obj.add(inst);
    const swayAmt = (prof.sway || 0), isPlant = it.cat === 'plants' || it.cat === 'corals';
    inst.traverse(o => { if (o.isMesh) { const m = o.material.clone(); o.material = m; o.castShadow = o.receiveShadow = true; if (m.map) m.map.encoding = T3.sRGBEncoding; if (isPlant && swayAmt && !tpl.skinned) patch(m, [1, .045 * swayAmt]); else patch(m); m.side = isPlant ? T3.DoubleSide : m.side; m.userData.tint0 = m.color ? m.color.clone() : null; mats.push(m); if (o.isSkinnedMesh) o.frustumCulled = false; } });
    let mixer = null; if (tpl.clips.length) { mixer = new T3.AnimationMixer(inst); const a = mixer.clipAction(tpl.clips[0]); a.play(); a.time = Math.random() * tpl.clips[0].duration; obj.userData.mixer = mixer; }
    const surf = !!prof.surface;
    return { obj, info: { h: tpl.h * target, r: tpl.r * target, sway: swayAmt, surface: surf, mats, base: target, bubbler: !!prof.emit, noObstacle: isPlant && it.cat === 'plants' && !/tree|palm|log|root|snag/i.test(it.id) }, mixer };
  }
  /* ------------------------------------------------------------- fish */
  /** which way does this model face? the tail end of a skinned fish moves most during its swim clip, so if that end is at +Z the model is backwards */
  autoFlipOf(it, tpl) { this.autoFlip = this.autoFlip || {}; if (it.id in this.autoFlip) return this.autoFlip[it.id];
    let r; try { const root = tpl.root, mx = new T3.AnimationMixer(root), act = mx.clipAction(tpl.clips[0]); act.play(); const d = tpl.clips[0].duration || 1, bones = []; root.traverse(o => { if (o.isBone) bones.push(o); });
      if (bones.length >= 3) { const P = bones.map(() => []), v = new T3.Vector3(); for (let k = 0; k < 6; k++) { mx.setTime(d * k / 6); root.updateMatrixWorld(true); bones.forEach((b, i) => { b.getWorldPosition(v); P[i].push(v.clone()); }); }
        mx.stopAllAction(); mx.uncacheRoot(root); const mean = P.map(a => { const m = new T3.Vector3(); a.forEach(p => m.add(p)); return m.multiplyScalar(1 / a.length); }), dis = P.map((a, i) => a.reduce((s, p) => s + p.distanceTo(mean[i]), 0) / a.length), zc = mean.reduce((s, m) => s + m.z, 0) / mean.length; let w = 0, zs = 0; dis.forEach((x, i) => { w += x; zs += x * (mean[i].z - zc); });
        if (w > 1e-6) { const tz = zs / w; r = Math.abs(tz) < .02 ? undefined : tz > 0; } } } catch (e) { r = undefined; }
    this.autoFlip[it.id] = r; return r; }
  async fish(it) {
    const tpl = await this.load(it), c0 = this.cfg[it.id] || {}, c = c0.flip === undefined && tpl.skinned && tpl.clips.length ? Object.assign({}, c0, { flip: this.autoFlipOf(it, tpl) }) : c0, inst = tpl.skinned ? T3.SkeletonUtils.clone(tpl.root) : tpl.root.clone(true), mats = [], wag = !tpl.skinned && !tpl.clips.length;
    inst.traverse(o => { if (o.isMesh) { const m = o.material.clone(); o.material = m; o.castShadow = true; o.receiveShadow = true; if (m.map) m.map.encoding = T3.sRGBEncoding; patch(m, null, wag); m.userData.tint0 = m.color ? m.color.clone() : null; mats.push(m); o.frustumCulled = false; } });
    const pivot = new T3.Group(); pivot.add(inst); pivot.rotation.y = (c.flip ? Math.PI : 0) + (c.yaw90 ? Math.PI / 2 : 0); if (c.up) pivot.rotation.z = Math.PI;
    const root = new T3.Group(); root.add(pivot); root.userData.kind = 'fish';
    const v = { root, pivot, baseYaw: pivot.rotation.y, mats, wag, mixer: null, acts: {}, flip: !!c.flip, prof: it.prof, item: it, ph: Math.random() * TAU, sp: 0 };
    { const bb = new T3.Box3().setFromObject(root); v.hh = clamp(-bb.min.y, .015, .5); }
    if (tpl.clips.length) {
      v.mixer = new T3.AnimationMixer(inst); v.byName = {}; v.w = {}; v.names = tpl.clips.map(k => k.name || 'clip'); const nm = re => { const k = tpl.clips.find(q => re.test(q.name)); return k ? k.name : null; };
      tpl.clips.forEach((clip, i) => { const a = v.mixer.clipAction(clip); a.enabled = true; a.setEffectiveWeight(0); a.play(); a.time = Math.random() * clip.duration; v.byName[clip.name || 'clip'] = a; v.w[clip.name || 'clip'] = 0; });
      const idle = nm(/idle|rest|breath|stand/i), walk = nm(/walk|crawl|run|trot|scuttle|step/i), swim0 = nm(/swim|glide|fly|paddle|float|move/i), fast = nm(/fast|sprint|flee|attack|bite/i), other = v.names.find(n => n !== idle && n !== fast) || v.names[0];
      v.role = { idle, walk: walk || swim0 || other, swim: swim0 || walk || other, fast, swimReal: swim0 };
    }
    return v;
  }
  setFlip(it, flip) { const c = this.cfg[it.id] = this.cfg[it.id] || {}; c.flip = flip; this.saveCfg(); }
  setCfg(it, k, v) { const c = this.cfg[it.id] = this.cfg[it.id] || {}; c[k] = v; this.saveCfg(); }
  saveCfg() { try { localStorage.setItem('aq.fishcfg', JSON.stringify(this.cfg)); } catch (e) { } }
  /** drive a fish view from a sim agent */
  poseFish(v, a, dt, S, user) {
    const r = v.root; if (a.dead) { r.visible = false; return; }
    if (v.pivot) v.pivot.rotation.y = v.baseYaw + (a.fixYaw || 0);
    if (!v.s) v.s = { yaw: a.yaw, pitch: a.pitch, roll: a.roll, sr: 0 }; const q = v.s, k = 1 - Math.exp(-dt / .11), wr = d => { while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
    q.yaw += wr(a.yaw - q.yaw) * k; q.pitch += (a.pitch - q.pitch) * k; q.roll += (a.roll - q.roll) * k;
    const pop = a.spawnT === undefined ? 1 : Math.min(1, a.spawnT), pe = pop * pop * (3 - 2 * pop);
    r.position.set(a.x, a.y, a.z); r.rotation.set(-q.pitch, q.yaw, q.roll, 'YXZ'); r.scale.setScalar(Math.max(.001, a.len * pe));
    const cr = Math.max(.01, a.prof.cruise * a.len), sr0 = clamp(a.speed / cr, 0, 2.2); q.sr += (sr0 - q.sr) * Math.min(1, dt * 4); const sr = q.sr, kind = a.kind, base = kind === 'jelly' ? 1 : kind === 'sessile' ? .3 : 1, sp = (user && user.speed || 1) * S.fishSpeed;
    if (v.mixer) {
      const want = a.anim && a.anim !== 'auto' && v.byName[a.anim] ? a.anim : null, R = v.role, tgt = {};
      if (want) tgt[want] = 1;
      else if (kind === 'crawler' || (kind === 'amph' && a.phase !== 'swim')) { const m = clamp(sr * 2.2, 0, 1); if (R.idle && R.idle !== R.walk) { tgt[R.walk] = m; tgt[R.idle] = 1 - m; } else tgt[R.walk] = 1; }
      else if (kind === 'amph') { if (R.swimReal) tgt[R.swimReal] = 1; else if (R.idle) tgt[R.idle] = 1; else tgt[R.walk] = 1; }
      else { const idle = R.idle ? clamp(1 - sr * 1.6, 0, 1) : 0, fast = R.fast && R.fast !== R.swim ? clamp(sr - 1.05, 0, 1) * 1.4 : 0; if (R.idle && R.idle !== R.swim) { tgt[R.idle] = idle; tgt[R.swim] = clamp(1 - idle - Math.min(fast, 1 - idle), 0, 1); if (fast) tgt[R.fast] = Math.min(fast, 1 - idle); } else tgt[R.swim] = 1; }
      const kw = Math.min(1, dt * 6); for (const n of v.names) { const w0 = v.w[n] || 0, w1 = w0 + ((tgt[n] || 0) - w0) * kw; v.w[n] = w1; v.byName[n].setEffectiveWeight(w1); }
      const walking = kind === 'crawler' || (kind === 'amph' && a.phase !== 'swim');
      const glide = kind === 'amph' && a.phase === 'swim' && !want && !R.swimReal; v.mixer.timeScale = want ? 1 : glide ? (R.idle ? .5 : 0) : (walking ? clamp(sr * 1.2, .15, 2) : .55 + sr * .8) * base * (kind === 'jelly' ? .8 : 1); v.mixer.update(dt * (.7 + .3 * sp));
    } else if (v.wag) {
      v.ph += dt * (2 + sr * 7) * sp; for (const m of v.mats) { const u = m.userData.u; if (!u || !u.uPh) continue; u.uPh.value = v.ph; u.uW.value = (.012 + Math.min(sr, 1.6) * .035) * (a.prof.flat ? .5 : 1); u.uDir.value = v.flip ? -1 : 1; }
    }
    r.visible = true;
  }
    tintFish(v, hex) { for (const m of v.mats) if (m.color && m.userData.tint0) { m.color.copy(m.userData.tint0); if (hex && hex !== '#ffffff') m.color.multiply(new T3.Color(hex)); } if (v.varSeed) this.variate(v); }
    /** individual-to-individual colour variation (subtle hue / lightness / saturation shift per fish) */
    variate(v) { let t = (v.varSeed >>> 0) || 1; const rnd = () => { t = (t * 1664525 + 1013904223) >>> 0; return t / 4294967296; }, dh = (rnd() - .5) * .07, dl = 1 - rnd() * .16, ds = 1 + (rnd() - .5) * .35, tint = rnd() * .14, hsl = {};
      for (const m of v.mats) if (m.color && m.userData.tint0) { m.color.getHSL(hsl); if (hsl.s < .08) m.color.setHSL((dh + 1) % 1, tint * .7, Math.min(1, hsl.l * dl)); else m.color.setHSL((hsl.h + dh + 1) % 1, clamp(hsl.s * ds, 0, 1), clamp(hsl.l * dl, 0, 1)); } }
    /** spots + scars painted into a copy of the body texture, only while a fish is selected / followed */
    markFish(v, seed, on) {
      if (!v) return; if (!on) { if (v.marked) { for (const m of v.mats) if (m.userData.mapSaved !== undefined) { if (m.map && m.map !== m.userData.mapSaved) m.map.dispose(); m.map = m.userData.mapSaved; delete m.userData.mapSaved; m.needsUpdate = true; } v.marked = false; } return; }
      if (v.marked) return; v.marked = true; let t = (seed * 2654435761 + 12345) >>> 0; const rnd = () => { t = (t * 1664525 + 1013904223) >>> 0; return t / 4294967296; };
      try { for (const m of v.mats) { const im = m.map && m.map.image; if (!im || !im.width) continue; const W = Math.min(512, im.width), H = Math.min(512, im.height), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.drawImage(im, 0, 0, W, H);
        for (let i = 0, n = 5 + (rnd() * 9 | 0); i < n; i++) { g.fillStyle = 'rgba(35,22,16,' + (.22 + rnd() * .3) + ')'; g.beginPath(); g.ellipse(rnd() * W, rnd() * H, W * (.004 + rnd() * .011), H * (.004 + rnd() * .011), rnd() * 3, 0, 6.3); g.fill(); }
        for (let i = 0, n = rnd() < .75 ? 1 + (rnd() * 2 | 0) : 0; i < n; i++) { const x = rnd() * W * .8 + W * .1, y = rnd() * H * .8 + H * .1, a = rnd() * 3, l = W * (.04 + rnd() * .08); g.strokeStyle = 'rgba(240,205,195,.8)'; g.lineWidth = Math.max(1, W * .004); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + 3, y + Math.sin(a) * l * .5 - 3, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); g.strokeStyle = 'rgba(150,70,60,.5)'; g.lineWidth = Math.max(1, W * .0025); for (let k = 1; k < 4; k++) { const u = k / 4; g.beginPath(); g.moveTo(x + Math.cos(a) * l * u - 3, y + Math.sin(a) * l * u + 3); g.lineTo(x + Math.cos(a) * l * u + 3, y + Math.sin(a) * l * u - 3); g.stroke(); } }
        const tx = new T3.CanvasTexture(cv); tx.flipY = m.map.flipY; tx.encoding = m.map.encoding; tx.wrapS = m.map.wrapS; tx.wrapT = m.map.wrapT; tx.anisotropy = 4; m.userData.mapSaved = m.map; m.map = tx; m.needsUpdate = true; } } catch (e) { console.warn('marks', e); }
    }
  /* ------------------------------------------------------------- thumbnails */
  queueThumb(it) { if (it.thumb || it._tq) return; it._tq = true; this.thumbQueue.push(it); this.pump(); }
  async pump() {
    if (this.thumbBusy) return; this.thumbBusy = true;
    while (this.thumbQueue.length) { const it = this.thumbQueue.shift(); try { await this.makeThumb(it); } catch (e) { it.thumb = it.thumb || ''; console.warn('thumb failed', it.key, e); } await new Promise(r => setTimeout(r, 20)); }
    this.thumbBusy = false;
  }
  thumbRenderer() {
    if (this._tr) return this._tr; const cv = document.createElement('canvas'), rd = new T3.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); rd.setSize(256, 256, false); rd.setClearColor(0x000000, 0); rd.outputEncoding = T3.sRGBEncoding; rd.toneMapping = T3.ACESFilmicToneMapping; rd.toneMappingExposure = 1.15;
    const sc = new T3.Scene(), cam = new T3.PerspectiveCamera(32, 1, .01, 100), hemi = new T3.HemisphereLight(0xffffff, 0x445566, .9), key = new T3.DirectionalLight(0xffffff, 2.2); key.position.set(2, 3, 2.5); const rim = new T3.DirectionalLight(0x9fd8ff, .8); rim.position.set(-2, 1, -2); sc.add(hemi, key, rim);
    return this._tr = { rd, sc, cam };
  }
  async makeThumb(it) {
    const { rd, sc, cam } = this.thumbRenderer(); let obj, mixers = [];
    if (it.src === 'p') { const o = this.proc(it.id, 7); obj = o.obj; o.info.mats.forEach(m => { m.onBeforeCompile = () => { }; m.customProgramCacheKey = () => 'thumb'; m.needsUpdate = true; }); }
    else { const tpl = await this.load(it); obj = (tpl.skinned ? T3.SkeletonUtils.clone(tpl.root) : tpl.root.clone(true)); if (tpl.clips.length) { const mx = new T3.AnimationMixer(obj); mx.clipAction(tpl.clips.find(c => /swim|idle/i.test(c.name)) || tpl.clips[0]).play(); mx.update(.2); } }
    const holder = new T3.Group(); holder.add(obj); sc.add(holder); holder.updateMatrixWorld(true);
    const bb = new T3.Box3().setFromObject(holder), size = bb.getSize(new T3.Vector3()), c = bb.getCenter(new T3.Vector3()), rad = Math.max(size.length() * .5, .001); holder.position.sub(c);
    const isFish = it.cat === 'fish', d = rad / Math.tan(cam.fov * Math.PI / 360) * 1.02; cam.position.set(isFish ? d * .75 : d * .6, rad * (isFish ? .25 : .55), isFish ? d * .65 : d * .8); cam.lookAt(0, isFish ? 0 : -size.y * .04, 0); cam.updateProjectionMatrix();
    holder.traverse(o => { if (o.isMesh && o.material) for (const m of [].concat(o.material)) { m.needsUpdate = true; } });
    rd.render(sc, cam); const url = rd.domElement.toDataURL('image/png'); sc.remove(holder);
    holder.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
    it.thumb = url; this.onChange(it);
    if (this.online) { const cat = it.src === 'p' ? 'basic' : it.folder, name = it.id; fetch('/api/thumb?cat=' + cat + '&name=' + encodeURIComponent(name), { method: 'POST', body: await (await fetch(url)).blob() }).catch(() => { }); }
  }
}
A.Lib = Lib;
})();

