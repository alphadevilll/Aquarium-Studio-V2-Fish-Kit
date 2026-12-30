/* HD visuals add-on: caustics, water depth, soft-focus room backdrop + reflections, glass, glow, HD plants and hardscape.
   Everything here sits on top of the existing renderer and can be switched off (Visuals tab > HD visuals). */
(function () {
const A = window.AQ, T3 = window.THREE, G = A.HDGeo, clamp = A.clamp;

Object.assign(A.DEFAULTS, {
  hd: true, hdBackdrop: 'soft', hdBlur: .09, hdBackBright: 1, hdReflect: .6, hdCaustics: 1.15, hdBright: 1.2, hdDepth: 1,
  hdGlass: 1, hdGlow: .3, hdVignette: .45, hdPlants: true
});

/* ------------------------------------------------------------- caustic map */
function causticTexture() {
  const N = 256, cells = 7, r = G.rng(5), pts = [];
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) pts.push([(x + r()) / cells, (y + r()) / cells]);
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 9, b = 9;
    for (const [cx, cy] of pts) {
      let dx = Math.abs(x / N - cx), dy = Math.abs(y / N - cy); if (dx > .5) dx = 1 - dx; if (dy > .5) dy = 1 - dy;
      const d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    const i = (y * N + x) * 4; data[i] = data[i + 1] = data[i + 2] = Math.round(Math.pow(Math.max(0, 1 - (b - a) * cells * 1.35), 4) * 255); data[i + 3] = 255;
  }
  const t = new T3.DataTexture(data, N, N); t.wrapS = t.wrapT = T3.RepeatWrapping; t.magFilter = T3.LinearFilter; t.minFilter = T3.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/* ------------------------------------------------------------- shared shading */
const H = {
  uHD: { value: 1 }, uCTex: { value: causticTexture() }, uHT: A.U.uT, uCaus: { value: .8 }, uCcol: { value: new T3.Color('#eafff2') },
  uDen: { value: .003 }, uBMin: { value: new T3.Vector3(-60, 0, -25) }, uBMax: { value: new T3.Vector3(60, 52, 25) },
  uTone: { value: new T3.Color('#1b4d55') }, uDayH: { value: 1 }, uGrain: { value: G.tex().stone }, uBark: { value: G.tex().bark }
};

const PARS = `
varying vec3 vHW;
uniform float uHD,uHT,uCaus,uDen,uDayH,uTrans;
uniform vec3 uCcol,uBMin,uBMax,uTone;
uniform sampler2D uCTex;
float hdCaustic(vec3 p){
  vec2 q=p.xz+p.y*vec2(.23,.17);
  float a=texture2D(uCTex,q*.019+vec2(uHT*.021,uHT*.013)).r;
  float b=texture2D(uCTex,q*.0233-vec2(uHT*.017,-uHT*.019)+.37).r;
  return min(a,b)*1.8+a*b*.6;
}
float hdPath(vec3 ro,vec3 p){
  vec3 rd=p-ro;float L=length(rd);
  vec3 inv=1./(rd+vec3(1e-5));
  vec3 a=(uBMin-ro)*inv,b=(uBMax-ro)*inv,mn=min(a,b),mx=max(a,b);
  float t0=max(max(mn.x,mn.y),max(mn.z,0.)),t1=min(min(mx.x,mx.y),min(mx.z,1.));
  return max(t1-t0,0.)*L;
}
`;

const body = lit => `
if(uHD>.5 && all(greaterThan(vHW,uBMin-vec3(3.))) && all(lessThan(vHW,uBMax+vec3(3.)))){
  float hdD=clamp((uBMax.y-vHW.y)/max(uBMax.y-uBMin.y,1.),0.,1.);
  float hdUp=${lit ? 'clamp(dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz))*.85+.3,0.,1.)' : '.45'};
  gl_FragColor.rgb+=(diffuseColor.rgb*.9+.012)*uCcol*hdCaustic(vHW)*uCaus*uDayH*hdUp*(1.25-hdD*.6);
  gl_FragColor.rgb+=diffuseColor.rgb*uTrans*uDayH*mix(1.,.45,hdD);
  float hdL=hdPath(cameraPosition,vHW);
  gl_FragColor.rgb=gl_FragColor.rgb*exp(-hdL*uDen*vec3(1.1,.28,.34))+uTone*(1.-exp(-hdL*uDen*.9));
}
`;

/** called from scene.patch() and from wrapped third-party fish materials */
const grain = map => `
if(uHD>.5){
  vec3 hw=abs(normalize(cross(dFdx(vHW),dFdy(vHW))));hw=pow(hw,vec3(4.));hw/=hw.x+hw.y+hw.z;
  float hg=texture2D(${map},vHW.zy*.045).r*hw.x+texture2D(${map},vHW.xz*.045).r*hw.y+texture2D(${map},vHW.xy*.045).r*hw.z;
  diffuseColor.rgb*=mix(1.,clamp(hg*2.1,.25,1.8),.8);
}
`;

A.hdShader = function (s, lit, trans, det) {
  Object.assign(s.uniforms, H, { uTrans: trans || { value: 0 } });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHW;')
    .replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 hw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nhw=instanceMatrix*hw;\n#endif\nvHW=(modelMatrix*hw).xyz;}');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS)
    .replace('#include <tonemapping_fragment>', body(lit) + '#include <tonemapping_fragment>');
  if (det === 1 || det === 4) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain,uBark;')
    .replace('#include <color_fragment>', '#include <color_fragment>\n' + grain(det === 1 ? 'uGrain' : 'uBark'));
};

/* Fish Kit fish bring their own materials, so they are wrapped once when first seen. */
const wrapped = new WeakSet(), fishTrans = { value: .11 };
function wrapMaterial(m) {
  if (!m || wrapped.has(m)) return; wrapped.add(m);
  if (m.onBeforeCompile && m.onBeforeCompile.aqPatched) return;   // already goes through scene.patch()
  const lit = m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial;
  if (!lit && !m.isMeshBasicMaterial) return;
  const obc = m.onBeforeCompile, key = m.customProgramCacheKey, plain = key === T3.Material.prototype.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) { obc.call(m, s, r); A.hdShader(s, lit, fishTrans); };
  m.customProgramCacheKey = () => 'hdfish' + (lit ? 1 : 0) + '|' + (plain ? obc.toString() : key.call(m));
  m.needsUpdate = true;
}
function wrapFish(sc) {
  sc.fishG.traverse(o => { if (o.isMesh && o.material) { if (Array.isArray(o.material)) o.material.forEach(wrapMaterial); else wrapMaterial(o.material); } });
}

/* ------------------------------------------------------------- rooms used for the backdrop and reflections */
const ROOMS = {
  soft: { wall: '#47666f', floor: '#2a2f30', window: '#cdeaf2', warm: '#ffd9a0', slats: '#4c5a5c', plants: '#35604a' },
  study: { wall: '#1c2425', floor: '#181210', window: '#9fc4d4', warm: '#ffb765', slats: '#38261b', plants: '#243d27' },
  daylight: { wall: '#8d948f', floor: '#5c4a38', window: '#eef8ff', warm: '#ffe6bd', slats: '#9a7a55', plants: '#4f7f43' },
  gallery: { wall: '#0a0d10', floor: '#08090a', window: '#1b2c3a', warm: '#5d7f99', slats: '#11151a', plants: '#0e1c17' },
  lounge: { wall: '#5a4a40', floor: '#33231a', window: '#fff0da', warm: '#ffb765', slats: '#6a4428', plants: '#2f4a2c' },
  night: { wall: '#080d1a', floor: '#05070d', window: '#35578f', warm: '#d99a55', slats: '#0d1322', plants: '#0b1a1d' }
};
const BACKDROPS = { soft: 'Soft blue studio', study: 'Evening study', daylight: 'Daylight loft', gallery: 'Dark gallery', night: 'Moonlit night', scene: '3D room (lounge or my Scene)' };
A.HD_BACKDROPS = BACKDROPS;

function roomScene(p) {
  const scene = new T3.Scene(), r = G.rng(21);
  const basic = (color, k = 1) => new T3.MeshBasicMaterial({ color: new T3.Color(color).multiplyScalar(k), side: T3.DoubleSide });
  const add = (geo, mat, x, y, z) => { const m = new T3.Mesh(geo, mat); m.position.set(x, y, z); scene.add(m); return m; };
  const B = (x, y, z) => new T3.BoxGeometry(x, y, z);
  const shell = add(B(70, 40, 60), basic(p.wall), 0, 10, 0); shell.material.side = T3.BackSide;
  add(B(70, .4, 60), basic(p.floor), 0, -9.8, 0);
  for (let i = 0; i < 8; i++) add(B(70, 2.2, .1), basic(p.wall, 1.5 - i * .09), 0, -2 + i * 2.2, -29.7);
  add(B(13, 19, .2), basic(p.window, 1.35), -19, 6, -29);
  for (let i = -1; i <= 1; i++) add(B(.45, 19, .3), basic(p.wall), -19 + i * 4.4, 6, -28.8);
  add(B(13, .45, .3), basic(p.wall), -19, 8, -28.8);
  for (let i = 0; i < 9; i++) add(B(1 + r() * 2.5, 3 + r() * 8, .1), basic(p.window, 1.05 + r() * .2), -25 + i * 1.6, -2 + r() * 2, -28.9);
  for (let i = 0; i < 17; i++) add(B(.75, 34, .6), basic(p.slats, .75 + r() * .6), 13 + i * 1.3, 6, -28.5);
  for (const y of [1.5, 8.5]) {
    add(B(19, .45, 2.5), basic(p.slats, 1.3), 1, y, -28);
    let x = -8;
    while (x < 10) {
      const w = .35 + r() * .8, h = 1.5 + r() * 2.8, c = new T3.Color(p.slats).offsetHSL(r() * .25 - .1, r() * .2, r() * .12);
      if (r() > .2) add(B(w, h, 1.4), new T3.MeshBasicMaterial({ color: c }), x + w / 2, y + h / 2 + .2, -28);
      x += w + .1 + (r() > .85 ? 2 : 0);
    }
    add(B(19, .15, .4), basic(p.warm, 1.6), 1, y - .35, -27.4);
  }
  add(new T3.SphereGeometry(1.3, 24, 16), basic(p.warm, 3.2), 21, 4, -22);
  const leaf = new T3.SphereGeometry(1, 10, 6);
  for (const [cx, cy, cz] of [[-9, 3, -22], [-29, -1, -10], [28, -2, 8], [9, 13, -26]]) {
    for (let i = 0; i < 60; i++) {
      const m = add(leaf, basic(p.plants, .6 + r()), cx + (r() - .5) * 6, cy + (r() - .5) * 7, cz + (r() - .5) * 3);
      m.scale.set(.95, .16, .42); m.rotation.set(r() * 3, r() * 3, r() * 3);
    }
    add(new T3.CylinderGeometry(1.7, 1.3, 3, 20), basic(p.slats, .8), cx, cy - 5.5, cz);
  }
  add(B(.3, 16, 10), basic(p.window, .75), -34.5, 4, 4);
  add(B(.3, 22, 9), basic(p.slats, 1.1), 34.5, 1, -6);
  add(B(18, 12, .3), basic(p.window, .55), 6, 5, 29.5);
  add(B(18, .3, 8), basic('#ffffff', 2.4), 0, 24, 3);
  add(B(7, .3, 20), basic(p.window, 1.2), -22, 22, 0);
  return scene;
}

function room(sc, id) {
  const cache = sc.hdRooms || (sc.hdRooms = new Map());
  if (cache.has(id)) return cache.get(id);
  const s = roomScene(ROOMS[id]), rd = sc.rd;
  const cube = new T3.WebGLCubeRenderTarget(512, { type: T3.HalfFloatType, generateMipmaps: true, minFilter: T3.LinearMipmapLinearFilter });
  const cam = new T3.CubeCamera(.5, 200, cube); cam.position.set(0, 3, 0); cam.update(rd, s);
  const pm = sc.hdPM || (sc.hdPM = new T3.PMREMGenerator(rd));
  const env = pm.fromScene(s, .02).texture;
  s.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  const out = { bg: cube.texture, env }; cache.set(id, out); return out;
}

/* ------------------------------------------------------------- glass */
function glassMaterial() {
  return new T3.ShaderMaterial({
    uniforms: { uTint: { value: new T3.Color('#9fe8e8') }, uReflect: { value: 1 }, uInv: { value: new T3.Vector2(.01, .02) }, uDayH: H.uDayH },
    transparent: true, depthWrite: false, fog: false, side: T3.DoubleSide,
    blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform vec3 uTint;uniform float uReflect,uDayH;uniform vec2 uInv;varying vec3 vW,vN;
void main(){
  vec3 v=normalize(cameraPosition-vW),n=normalize(vN);if(dot(n,v)<0.)n=-n;
  float ndv=clamp(dot(n,v),0.,1.),fr=.025+.975*pow(1.-ndv,5.);
  vec3 r=reflect(-v,n);float az=atan(r.x,r.z);
  float win=smoothstep(.10,0.,abs(az-.95)-.16)+.5*smoothstep(.06,0.,abs(az+1.55)-.07);
  win*=smoothstep(-.25,.15,r.y)*smoothstep(.8,.3,r.y);
  float bar=smoothstep(.55,.9,r.y);
  float q=(vW.x+vW.z)*uInv.x*1.1+vW.y*uInv.y*.45;
  float diag=smoothstep(.035,0.,abs(fract(q)-.32)-.012)*.022+smoothstep(.09,0.,abs(fract(q)-.43)-.02)*.011;
  vec3 refl=vec3(.75,.9,.95)*(win*.5+bar*.7)+vec3(.16,.24,.26);
  vec3 col=(refl*(fr+win*.035)+diag*vec3(.8,1.,1.))*uReflect*(.3+.7*uDayH)+uTint*.008*uReflect;
  gl_FragColor=vec4(col,fr*.2*uReflect);
}`
  });
}

/** polished, light-catching glass edges along the tank outline */
function glassEdges(sc) {
  const t = sc.tank, g = new T3.Group();
  const m = sc.hdEdgeMat = new T3.MeshBasicMaterial({ color: 0x9fe8d8, transparent: true, opacity: .55, depthWrite: false, fog: false });
  const seal = new T3.MeshBasicMaterial({ color: 0x07100f, fog: false });
  const th = clamp(Math.max(t.w, t.d) * .004, .28, 1.2);
  const bar = (a, b, y, sy, st, mat) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < .01) return;
    const o = new T3.Mesh(new T3.BoxGeometry(len, sy, st), mat); o.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2); o.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); o.renderOrder = 7; g.add(o);
  };
  if (t.fp === 'ellipse') {
    for (const y of [t.h, 0]) { const s = Math.max(.05, t.s(y)), tor = new T3.Mesh(new T3.TorusGeometry(t.A * s, th * .3, 6, 120), y ? m : seal); tor.rotation.x = Math.PI / 2; tor.scale.set(1, t.B / t.A, 1); tor.position.y = y; tor.renderOrder = 7; g.add(tor); }
  } else {
    const ol = t.outline();
    ol.forEach((p, i) => {
      const q = ol[(i + 1) % ol.length], s1 = t.s(t.h), s0 = t.s(0);
      bar([p[0] * s1, p[1] * s1], [q[0] * s1, q[1] * s1], t.h, th * .45, th * .6, m);
      bar([p[0] * s0, p[1] * s0], [q[0] * s0, q[1] * s0], 0, th * .9, th * 1.3, seal);
      const sw = t.s(t.waterY); bar([p[0] * sw, p[1] * sw], [q[0] * sw, q[1] * sw], t.waterY, th * .12, th * .12, m);
      if (!t.curved) { const post = new T3.Mesh(new T3.BoxGeometry(th * .6, t.h, th * .6), m); post.position.set(p[0], t.h / 2, p[1]); post.renderOrder = 7; g.add(post); }
    });
  }
  return g;
}

function contactShadow() {
  const tex = document.createElement('canvas'); tex.width = tex.height = 256;
  const c = tex.getContext('2d'), gr = c.createRadialGradient(128, 128, 30, 128, 128, 126);
  gr.addColorStop(0, 'rgba(0,0,0,.7)'); gr.addColorStop(.55, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
  const m = new T3.Mesh(new T3.PlaneGeometry(1, 1), new T3.MeshBasicMaterial({ map: new T3.CanvasTexture(tex), transparent: true, depthWrite: false, fog: false }));
  m.rotation.x = -Math.PI / 2; return m;
}

/* ------------------------------------------------------------- apply settings to the scene */
function apply(sc) {
  const S = sc.S, t = sc.tank; if (!S || !t) return;
  const on = !!S.hd, open = sc.immersive(), huge = sc.huge(), day = sc.day;
  H.uHD.value = on && !huge ? 1 : 0; H.uDayH.value = .08 + .92 * day; H.uCaus.value = S.hdCaustics * (open ? .7 : 1);
  H.uCcol.value.set(S.rayColor).lerp(new T3.Color(S.keyColor), .5);
  H.uDen.value = .0024 * S.hdDepth * clamp(S.murk, .2, 2.5) * clamp(90 / Math.max(t.w, t.d), .35, 1.4);
  H.uTone.value.set(S.waterColor).lerp(new T3.Color(.5, .75, .85), .3).multiplyScalar(.45 * (.2 + .8 * day));
  H.uBMin.value.set(-t.A, 0, -t.B); H.uBMax.value.set(t.A, t.waterY, t.B);

  // reflections + backdrop
  const backdrop = on && !open && !huge && S.hdBackdrop !== 'scene';
  if (on) {
    const r = room(sc, ROOMS[S.hdBackdrop] ? S.hdBackdrop : (S.room === 'lounge' ? 'lounge' : 'soft'));
    sc.sc.environment = r.env; sc.sc.environmentIntensity = S.hdReflect * (.2 + .8 * day);
    if (backdrop) {
      sc.hdBgColor = sc.hdBgColor || sc.sc.background;
      sc.sc.background = r.bg; sc.sc.backgroundBlurriness = S.hdBlur; sc.sc.backgroundIntensity = S.hdBackBright * (.15 + .85 * day);
    }
    sc.hemi.intensity *= .7; sc.key.intensity *= 1.15; sc.fill.intensity *= 2.2;
  } else sc.sc.environment = null;
  sc.envG.visible = !backdrop;
  sc.rd.toneMappingExposure = S.exposure * (on ? S.hdBright : 1);
  if (!sc.hdShadow) { sc.hdShadow = contactShadow(); sc.sc.add(sc.hdShadow); }
  sc.hdShadow.visible = backdrop;
  sc.hdShadow.position.set(0, S.stand === 'none' ? -.6 : -S.standH + .1, 0); sc.hdShadow.scale.set(t.w * 1.9, t.d * 3, 1);

  // glass, water body, rear gradient
  if (sc.hdGlassMesh) {
    if (on) {
      const g = sc.hdGlass || (sc.hdGlass = glassMaterial());
      g.uniforms.uTint.value.set(S.glassTint); g.uniforms.uReflect.value = S.hdGlass * clamp(S.glassOpacity / .07, .3, 2) * .8; g.uniforms.uInv.value.set(1 / Math.max(20, t.w), 1 / Math.max(20, t.h));
      sc.hdGlassMesh.material = g;
    } else sc.hdGlassMesh.material = sc.glassMat;
  }
  if (sc.hdEdges) { sc.hdEdges.visible = on && !sc.hdGlassHidden; sc.hdEdgeMat.color.set(S.glassTint); sc.hdEdgeMat.opacity = clamp(.55 * S.hdGlass, 0, .9) * (.25 + .75 * day); }
  if (sc.waterMat) sc.waterMat.opacity = clamp(.04 + S.tint * .3, 0, .5) * (on ? .4 : 1);
  if (sc.backMat && !open) sc.backMat.uniforms.uOp.value = on ? (S.back === 'water' ? .7 : S.back === 'smoke' ? .42 : .92) : .95;
}

/* ------------------------------------------------------------- glow + vignette (drawn over the finished frame) */
const VS = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
function makePost() {
  const quad = new T3.Mesh(new T3.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const scene = new T3.Scene(); scene.add(quad);
  const cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = (uniforms, fragmentShader, extra) => new T3.ShaderMaterial(Object.assign({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false }, extra));
  const rt = () => new T3.WebGLRenderTarget(4, 4, { depthBuffer: false, stencilBuffer: false });
  return {
    quad, scene, cam, w: 0, h: 0, fb: null, a: rt(), b: rt(), c: rt(), d: rt(),
    bright: mat({ t: { value: null }, px: { value: new T3.Vector2() } }, 'varying vec2 vU;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=(texture2D(t,vU+px).rgb+texture2D(t,vU-px).rgb+texture2D(t,vU+vec2(px.x,-px.y)).rgb+texture2D(t,vU+vec2(-px.x,px.y)).rgb)*.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.8,1.04,l),1.);}'),
    blur: mat({ t: { value: null }, d: { value: new T3.Vector2() } }, 'varying vec2 vU;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,vU).rgb*.227;c+=(texture2D(t,vU+d*1.385).rgb+texture2D(t,vU-d*1.385).rgb)*.316;c+=(texture2D(t,vU+d*3.231).rgb+texture2D(t,vU-d*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}'),
    out: mat({ a: { value: null }, c: { value: null }, glow: { value: .5 }, vig: { value: .4 } }, 'varying vec2 vU;uniform sampler2D a,c;uniform float glow,vig;void main(){float v=1.-vig*smoothstep(.3,.95,length((vU-.5)*vec2(1.15,1.3)));vec3 b=(texture2D(a,vU).rgb*.6+texture2D(c,vU).rgb)*glow;gl_FragColor=vec4(b*v,v);}',
      { transparent: true, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.SrcAlphaFactor })
  };
}
function post(sc) {
  const S = sc.S; if (!S || !S.hd || (S.hdGlow <= 0 && S.hdVignette <= 0) || sc.perf.id === 'potato') return;
  const glow = !['low', 'potato'].includes(sc.perf.id) && S.hdGlow > 0;
  const rd = sc.rd, P = sc.hdPost || (sc.hdPost = makePost()), db = rd.getDrawingBufferSize(sc._dbs3 || (sc._dbs3 = new T3.Vector2())), w = db.x | 0, h = db.y | 0;
  if (w < 16 || h < 16) return;
  if (P.w !== w || P.h !== h) {
    P.w = w; P.h = h; if (P.fb) P.fb.dispose();
    P.fb = new T3.FramebufferTexture(w, h); P.fb.minFilter = P.fb.magFilter = T3.LinearFilter;
    P.a.setSize(w >> 2, h >> 2); P.b.setSize(w >> 2, h >> 2); P.c.setSize(w >> 3, h >> 3); P.d.setSize(w >> 3, h >> 3);
  }
  const ac = rd.autoClear;
  const pass = (mat, target) => { P.quad.material = mat; rd.setRenderTarget(target); rd.render(P.scene, P.cam); };
  rd.autoClear = true;
  if (glow) {
    rd.copyFramebufferToTexture(P.fb);
    P.bright.uniforms.t.value = P.fb; P.bright.uniforms.px.value.set(1 / w, 1 / h); pass(P.bright, P.a);
    const blur = (src, tmp) => { const u = P.blur.uniforms; u.t.value = src.texture; u.d.value.set(1 / src.width, 0); pass(P.blur, tmp); u.t.value = tmp.texture; u.d.value.set(0, 1 / src.height); pass(P.blur, src); };
    blur(P.a, P.b);
    P.blur.uniforms.t.value = P.a.texture; P.blur.uniforms.d.value.set(1 / P.c.width, 0); pass(P.blur, P.c);
    blur(P.c, P.d);
  }
  P.out.uniforms.a.value = P.a.texture; P.out.uniforms.c.value = P.c.texture; P.out.uniforms.glow.value = glow ? S.hdGlow : 0; P.out.uniforms.vig.value = S.hdVignette;
  rd.autoClear = false; pass(P.out, null); rd.autoClear = ac;
}

/* ------------------------------------------------------------- hooks into the existing renderer */
const SP = A.Scene.prototype;
const look = SP.look, buildTank = SP.buildTank, buildEnv = SP.buildEnv, update = SP.update;
SP.look = function () {
  if (this.hdBgColor) { this.sc.background = this.hdBgColor; this.hdBgColor = null; }   // the original writes a colour into it
  look.call(this); apply(this);
};
SP.buildTank = function () {
  buildTank.call(this);
  this.hdGlassMesh = this.tankG.children.find(c => c.material === this.glassMat) || null;
  this.hdGlassHidden = !this.hdGlassMesh || !this.hdGlassMesh.visible;
  this.hdEdges = null;
  if (!this.hdGlassHidden && !this.immersive()) { this.hdEdges = glassEdges(this); this.tankG.add(this.hdEdges); }
};
SP.buildEnv = function () { buildEnv.call(this); this.envG.visible = !(this.hdShadow && this.hdShadow.visible); };
SP.update = function (dt, sim) {
  if (this.S && this.S.hd && (this.hdTick = (this.hdTick || 0) + 1) % 20 === 1) wrapFish(this);
  update.call(this, dt, sim);
  if (this.tank) post(this);
};

/* ------------------------------------------------------------- HD plants and hardscape as ordinary library items */
const P = A.PROC, cache = new Map();
let plantMats = null;
const add = (key, cat, label, extra) => { P[key] = Object.assign({ key, cat, label: 'HD · ' + label, h: 20, foot: 8, f: () => {}, hd: true }, extra); };

const PLANT = {
  hd_sword: ['sword', 'plants', 'Amazon sword'], hd_anubias: ['anubias', 'plants', 'Anubias'], hd_crypt: ['crypt', 'plants', 'Cryptocoryne'], hd_fern: ['fern', 'plants', 'Java fern'],
  hd_vallis: ['vallis', 'plants', 'Vallisneria'], hd_hairgrass: ['hairgrass', 'plants', 'Hair grass'], hd_carpet: ['carpet', 'plants', 'Grass carpet'], hd_clover: ['clover', 'plants', 'Clover carpet'],
  hd_red: ['red', 'plants', 'Red ludwigia'], hd_rotala: ['rotala', 'plants', 'Rotala'], hd_limno: ['limno', 'plants', 'Green ambulia'], hd_moss: ['moss', 'plants', 'Moss clump'],
  hd_kelp: ['kelp', 'plants', 'Giant kelp'], hd_seagrass: ['seagrass', 'plants', 'Seagrass'], hd_staghorn: ['staghorn', 'corals', 'Staghorn coral'], hd_pink: ['pink', 'corals', 'Branch coral'],
  hd_fan: ['fan', 'corals', 'Sea fan'], hd_anemone: ['anemone', 'corals', 'Anemone']
};
for (const [key, [type, cat, label]] of Object.entries(PLANT)) add(key, cat, label, { plant: type, sway: G.PLANTS[type].stiff ? 0 : 1, carpet: /carpet|clover/.test(type) ? 1 : 0 });
const ROCK = {
  hd_boulder: ['River boulder', { color: '#6b716d', facet: .35 }], hd_seiryu: ['Blue-grey crag', { sx: .8, sy: 1.35, sz: .65, rough: 1.1, facet: .85, color: '#56646b' }],
  hd_slate: ['Slate slab', { sx: 1.45, sy: .28, sz: .9, facet: .8, strata: 1, color: '#4e5657' }], hd_dragon: ['Dragon stone', { sy: .85, sz: .8, holes: 1, rough: .8, facet: .3, color: '#8b6a48' }],
  hd_lava: ['Lava rock', { holes: 1.2, rough: 1.3, facet: .1, color: '#553228' }]
};
for (const [key, [label, o]] of Object.entries(ROCK)) add(key, 'rocks', label, { rock: o });
add('hd_driftwood', 'wood', 'Branching driftwood', { wood: { seed: 3, color: '#7a543c', gnarl: .55, branch: .55, trunks: [{ from: [0, .15, 0], dir: [.7, 1, .1], len: 3.3, rad: .27 }, { from: [0, .15, 0], dir: [-.8, .55, .2], len: 2, rad: .2 }, { from: [0, .3, 0], dir: [1, .25, -.2], len: 1.9, rad: .17 }] } });
add('hd_roots', 'wood', 'Root tangle', { wood: { seed: 8, color: '#684a38', gnarl: .8, branch: .6, trunks: Array.from({ length: 6 }, (_, i) => ({ from: [0, 1, 0], dir: [Math.cos(i * 1.05), -.25 + (i % 2) * .5, Math.sin(i * 1.05)], len: 2.1, rad: .16 })) } });

function geometry(key, seed, lite) {
  const it = P[key], v = seed % (it.rock ? 5 : 6), id = key + '|' + v + (lite ? '|l' : '');
  if (cache.has(id)) return cache.get(id);
  let g;
  G.lite(!!lite);
  if (it.plant) g = G.mergeGeoms(G.PLANTS[it.plant].make(G.rng(v * 97 + it.plant.length * 13 + 1), 1));
  else if (it.rock) g = G.rockGeo(v * 31 + key.length, Object.assign({ detail: lite ? 8 : 18 }, it.rock));
  else g = G.mergeGeoms(G.woodGeo(G.rng(it.wood.seed + v), it.wood));
  G.lite(false);
  if (g.attributes.aSway) g.deleteAttribute('aSway');
  g.scale(10, 10, 10);                       // decimetres -> Studio centimetres
  g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.shared = true;
  cache.set(id, g); return g;
}
function material(it) {
  if (it.plant) {
    const def = G.PLANTS[it.plant], t = G.textures(), ribbon = def.group === 'Grass' || /vallis|kelp|carpet|seagrass/.test(it.plant);
    return new T3.MeshStandardMaterial({ map: def.matte ? null : ribbon ? t.ribbon : t.broad, vertexColors: true, side: T3.DoubleSide, roughness: def.matte ? .75 : .5 });
  }
  const t = G.tex(), map = it.rock ? t.stone : t.bark;
  return new T3.MeshStandardMaterial({ map, bumpMap: map, bumpScale: it.rock ? 2.5 : 2.2, vertexColors: true, roughness: it.rock ? .82 : .72 });
}
// tall items are tens of cm: widen the Store preview camera's range so they are not clipped
const thumbRenderer = A.Lib.prototype.thumbRenderer;
A.Lib.prototype.thumbRenderer = function () { const r = thumbRenderer.call(this); r.cam.far = 5000; return r; };
const proc = A.Lib.prototype.proc;
A.Lib.prototype.proc = function (key, seed, tint) {
  const it = P[key]; if (!it || !it.hd) return proc.call(this, key, seed, tint);
  const geo = geometry(key, seed || 1), bb = geo.boundingBox, h = Math.max(1, bb.max.y), mat = material(it);
  const trans = { value: it.plant ? (G.PLANTS[it.plant].matte ? .06 : .17) : 0 };
  A.patch(mat, it.sway ? [h, h * .035] : null, false, 0, trans);
  const mesh = new T3.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.lod = { full: geo, lite: () => geometry(key, seed || 1, true) };
  const obj = new T3.Group(); obj.add(mesh);
  return { obj, info: { h, r: Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2, sway: it.sway || 0, surface: false, tall: false, bubbler: false, mats: [mat], base: 1, noObstacle: !!it.carpet || it.cat === 'plants' } };
};

/* classic item -> HD counterpart (used by habitats and by the swap buttons) */
const TO_HD = {
  hair: 'hd_hairgrass', lawn: 'hd_carpet', vallis: 'hd_vallis', sword: 'hd_sword', anubias: 'hd_anubias', javafern: 'hd_fern', crypt: 'hd_crypt', ludwigia: 'hd_red', rotala: 'hd_rotala',
  cabomba: 'hd_limno', javamoss: 'hd_moss', seagrass: 'hd_seagrass', boulder: 'hd_boulder', seiryu: 'hd_seiryu', slate: 'hd_slate', dragon: 'hd_dragon', lava: 'hd_lava',
  driftwood: 'hd_driftwood', roots: 'hd_roots', staghorn: 'hd_staghorn', branch: 'hd_pink', fan: 'hd_fan', anemone: 'hd_anemone'
};
const FROM_HD = Object.fromEntries(Object.entries(TO_HD).map(([a, b]) => [b, a]));
A.hdKey = (key, S) => S && S.hd && S.hdPlants && key.startsWith('p:') && TO_HD[key.slice(2)] ? 'p:' + TO_HD[key.slice(2)] : key;

/** replace the placed plants / rocks / wood with the other style, keeping position, size and rotation */
A.hdSwap = async function (toHD) {
  const App = A.App, map = toHD ? TO_HD : FROM_HD; let n = 0;
  for (const rec of App.scene.decor.slice()) {
    const it = rec.item; if (!it || it.src !== 'p' || !map[it.id]) continue;
    const spec = Object.assign({}, rec.it, { key: 'p:' + map[it.id], tex: '' });
    if (App.sel && App.sel.rec === rec) App.select(null);
    App.scene.removeDecor(rec); await App.addDecor(spec, true); n++;
  }
  App.afterDecor(); App.dirty(); App.toast(n ? `Swapped ${n} items` : 'Nothing to swap');
};
})();
