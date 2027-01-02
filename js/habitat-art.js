/* Habitat scenery: planted rock landscapes built from instanced leaves, mossy stone, a water surface,
   light shafts, bubbles and clouds of tiny fish. One shared light model, a handful of draw calls. */
(function () {
const A = window.AQ, T3 = window.THREE, clamp = A.clamp, TAU = Math.PI * 2;
const V = T3.Vector3, Col = T3.Color, FOV = 46, TAN = Math.tan(FOV * Math.PI / 360);
const mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rng = s => { let a = s >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/* ------------------------------------------------------------ palettes and presets */
const PAL = {
  emerald: { name: 'Emerald', main: ['#3d7d22', '#5a9c2c', '#2a6a28', '#7cb838', '#24541c'], lime: ['#86c22e', '#a4d640'], accent: ['#2f7a3a', '#6a8a26'], moss: '#3f7a1c' },
  jewel: { name: 'Jewel', main: ['#2c6e3c', '#3f8a44', '#1f5a36', '#5c9a3a', '#17482e'], lime: ['#63c43c', '#8ad84a'], accent: ['#d6587a', '#b83a6a', '#e07a92'], moss: '#2f6a2c' },
  crimson: { name: 'Crimson', main: ['#3a7020', '#578e26', '#28581c', '#70a42c'], lime: ['#86b828', '#9ccc34'], accent: ['#d01a20', '#ee3038', '#a80c18', '#ff4a3a'], moss: '#42701c', lift: .16 },
  sakura: { name: 'Sakura', main: ['#39705a', '#548a62', '#2a5a4a', '#6e9e6a'], lime: ['#a0d080', '#c0e09a'], accent: ['#f28ab4', '#ffbcd4', '#dc5a92', '#ffe4ee'], moss: '#4a7a4a', lift: .1 },
  amber: { name: 'Amber', main: ['#5c7020', '#7a8a22', '#44581a', '#96982a'], lime: ['#c8b42a', '#e0c838'], accent: ['#d8821a', '#f0aa28', '#a84a10', '#c86418'], moss: '#6a7418' },
  glow: { name: 'Bioluminescent', main: ['#0e3a3c', '#155050', '#0c2a38', '#1c5a4a'], lime: ['#1f8a6a', '#28a880'], accent: ['#2a8cff', '#9a4cff', '#1ae0d0', '#ff48c8'], moss: '#125048', glow: true }
};
const WATERS = { lagoon: ['Lagoon teal', '#14505a'], forest: ['Forest green', '#123c30'], slate: ['Slate blue', '#1f4558'], black: ['Black water', '#0b1a18'], deep: ['Deep blue', '#102a58'], violet: ['Twilight violet', '#2c1e50'], amber: ['Tea amber', '#3a2a12'] };
const PATHS = { white: ['White sand', '#d8d4c4'], gold: ['Golden sand', '#c8a260'], black: ['Black sand', '#24262a'], none: ['No path', null] };
const FRAMES = { arch: 'Rock canyon', walls: 'Hanging garden', mounds: 'Planted mounds', open: 'Open floor' };
const BASE = { seed: 7, palette: 'emerald', water: 'forest', path: 'white', frame: 'arch', density: 1, moss: 1, walls: 1, accent: .35, light: 1, rays: 1, beam: 0, haze: 1, surface: 1, tiny: 360, fishTone: 0, bubbles: 30, motes: 260, pool: false, items: [] };
const PRESETS = {
  canyon: { name: 'Moss canyon', dot: '#5a9c2c', frame: 'arch', palette: 'emerald', water: 'forest', path: 'white', rays: 1.25, beam: 0, haze: 1, accent: .12, tiny: 420, fishTone: 0, bubbles: 12, fish: [['cardinal', 12], ['neontetra', 12]], seed: 11 },
  garden: { name: 'Hanging garden', dot: '#d6587a', frame: 'walls', palette: 'jewel', water: 'slate', path: 'white', rays: .55, beam: -.15, haze: 1.05, accent: .3, pool: true, bubbles: 150, tiny: 160, fishTone: 2, fish: [['espei', 10], ['congotetra', 6], ['cardinal', 8]], seed: 23 },
  bloom: { name: 'Crimson bloom', dot: '#e0242c', frame: 'mounds', palette: 'crimson', water: 'black', path: 'none', rays: .6, beam: .2, haze: .55, accent: .6, light: 1.15, tiny: 520, fishTone: 1, bubbles: 60, motes: 500, fish: [['neontetra', 16], ['cardinal', 10]], seed: 5 },
  sakura: { name: 'Sakura pool', dot: '#ffbcd4', frame: 'mounds', palette: 'sakura', water: 'violet', path: 'white', rays: .8, beam: -.1, haze: .9, accent: .7, pool: true, tiny: 260, fishTone: 2, fish: [['glowlight', 10], ['espei', 10]], seed: 31 },
  amber: { name: 'Amber forest', dot: '#f0aa28', frame: 'walls', palette: 'amber', water: 'amber', path: 'gold', rays: 1.1, beam: .25, haze: 1.1, accent: .45, bubbles: 20, tiny: 220, fishTone: 0, motes: 420, fish: [['glowlight', 14], ['cherrybarb', 8]], seed: 47 },
  night: { name: 'Night glow', dot: '#1ae0d0', frame: 'arch', palette: 'glow', water: 'deep', path: 'black', rays: .5, beam: 0, haze: .9, accent: .5, light: .7, tiny: 300, fishTone: 3, motes: 520, fish: [['cardinal', 14], ['neontetra', 10]], seed: 61 },
  blank: { name: 'Empty canvas', dot: '#8a9698', frame: 'open', palette: 'emerald', water: 'lagoon', path: 'white', rays: 1, accent: .3, tiny: 0, bubbles: 0, fish: [], seed: 3 }
};
const fill = spec => { const p = PRESETS[spec.preset] || {}; const o = Object.assign({}, BASE, p, spec); o.items = (spec.items || []).map(i => Object.assign({}, i)); delete o.name; delete o.dot; delete o.fish; return o; };

/* ------------------------------------------------------------ the picture frame: everything is placed in screen terms */
function layout(aspect) {
  const h = 170, wy = h * .94, camY = wy * .42, tgY = wy * .5, dist = (wy * 1.04 / 2) / TAN, asp = clamp(aspect, .46, 2.2);
  const hw = z => TAN * (dist - z) * asp;                       // half the screen width at depth z
  const midY = z => camY + (dist - z) * (tgY - camY) / dist;
  const vy = (v, z) => midY(z) + (v - .5) * 2 * TAN * (dist - z);   // v: 0 bottom of the screen, 1 top
  const w = Math.round(clamp(hw(0) * 2, 80, 260));
  return { h, wy, camY, tgY, dist, asp, hw, vy, w, d: 80, fov: FOV, su: clamp(hw(0), 40, 62), kx: clamp(hw(0) / 46, 1, 3) };
}
/* the ground: rising to the back and towards the sides, with a winding channel for the sand path */
function terrain(L, sp) {
  const s = sp.seed % 97, yF = L.vy(sp.pool ? .205 : .075, 46), yB = L.vy(sp.pool ? .37 : .29, -60), sideK = sp.frame === 'open' ? .25 : sp.frame === 'mounds' ? .7 : 1;
  const pathX = z => (.16 * Math.sin((z + 20 + s) * .058) + .11 * Math.sin(z * .029 + s * .7)) * L.hw(z);
  const pathW = z => sp.path === 'none' ? 0 : mix(2.2, 7.5, smooth(-90, 46, z));
  const f = (x, z) => {
    const u = x / L.hw(z), t = clamp((46 - z) / 106, -.2, 1.7);
    let y = mix(yF, yB, t <= 1 ? t : 1 + (t - 1) * .45);
    y += smooth(.42, 1.1, Math.abs(u)) * sp.walls * sideK * L.wy * .17;
    const d = Math.abs(x - pathX(z)), pw = pathW(z), on = pw ? 1 - smooth(pw * .7, pw * 1.5, d) : 0;
    y += (A.fbm2(x * .075 + s, z * .075) - .5) * 9 * (1 - on) - on * 2.4;
    return y;
  };
  f.pathX = pathX; f.pathW = pathW;
  return f;
}

/* ------------------------------------------------------------ shared shading */
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float n31(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const LIGHT = `
uniform float uT,uWy,uHW,uDist,uDen,uNear,uLight,uBeam,uCaus;
uniform vec3 uFog,uSun,uTop,uBot;
float beamAt(vec3 w){float sx=w.x/max(1.,uHW*(uDist-w.z)/uDist);return (1.-smoothstep(.05,1.25,abs(sx-uBeam)))*mix(.35,1.,smoothstep(.05,.75,w.y/uWy));}
vec3 hazed(vec3 c,vec3 w){float d=distance(cameraPosition,w);float f=1.-exp(-max(d-uNear,0.)*uDen);
vec3 fc=uFog*(.35+1.1*beamAt(w));return mix(c,fc,clamp(f,0.,.94));}
float caustic(vec3 w){vec2 p=w.xz*.11+w.y*.035;p+=vec2(sin(p.y*1.7+uT*.6),cos(p.x*1.5-uT*.5))*.8;
return pow(1.-abs(sin(p.x*1.6+uT*.35)+sin(p.y*1.9-uT*.3))*.5,5.);}`;
const VERT = `
uniform float uT,uSway,uWave;
varying vec3 vN,vW;
#include <color_pars_vertex>
void main(){
  #include <color_vertex>
  mat4 M=modelMatrix;
  #ifdef USE_INSTANCING
  M=modelMatrix*instanceMatrix;
  #endif
  vec4 w=M*vec4(position,1.);
  float ph=w.x*.11+w.z*.17+w.y*.045;
  float k=uSway*clamp(position.y,0.,1.);
  w.x+=sin(uT*1.05+ph)*k;w.z+=cos(uT*.85+ph*1.3)*k*.7;
  #ifdef MIRROR
  w.x+=sin(w.y*.55+uT*1.9+w.z*.07)*uWave;
  #endif
  vN=normalize(mat3(M)*normal);vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const FRAG = `
uniform float uMoss,uGlow,uDim;
uniform vec3 uMossC,uSunDir;
varying vec3 vN,vW;
#include <color_pars_fragment>
${NOISE}${LIGHT}
void main(){
  vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
  vec3 V=normalize(cameraPosition-vW);
  vec3 base=vColor.rgb;
  #ifdef ROCK
  vec3 q=vec3(vW.x+vW.y*.43-vW.z*.31,vW.y-vW.x*.38+vW.z*.22,vW.z+vW.x*.29+vW.y*.17);
  float a=n31(q*.17)*.6+n31(q.zxy*.41+3.)*.4,b=n31(q*.83),c=n31(q.yzx*2.3);
  base*=(.55+.9*a)*(.74+.52*b)*(.84+.32*c);
  float m=smoothstep(.28,.72,n.y*.75+(n31(vW*.085+7.)-.5)*1.3+(b-.5)*.5+uMoss*.55-.35);
  base=mix(base,uMossC*(.25+1.3*n31(vW*1.35))*(.6+.8*c),m*step(.001,uMoss));
  float fine=mix(n31(q*2.9+11.),.5,smoothstep(70.,170.,distance(cameraPosition,vW)));base*=.45+1.1*fine;
  n=normalize(n+(vec3(b,c,n31(vW*1.9+3.))-.5)*.7);
  #endif
  #ifdef GROUND
  float g=n31(vW*1.9),g2=n31(vW*.23);
  base*=.72+.45*g+.2*g2;
  #endif
  float key=clamp(dot(n,uSunDir)*.62+.38,0.,1.);
  float pool=beamAt(vW);
  vec3 col=base*(mix(uBot,uTop,n.y*.5+.5)+uSun*key*key*(.18+1.5*pool))*uLight;
  col+=base*uSun*pow(1.-abs(dot(n,V)),3.)*.55*pool*uLight;
  col+=base*uSun*caustic(vW)*uCaus*clamp(n.y,0.,1.)*pool*1.7;
  #ifdef GLOWS
  col+=vColor.rgb*uGlow*(1.15+.45*sin(uT*1.4+vW.x*.21+vW.y*.17));
  #endif
  col=hazed(col,vW);
  #ifdef MIRROR
  col=mix(uBot*.08,col,uDim);
  #endif
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const uniforms = () => ({ uT: { value: 0 }, uWy: { value: 160 }, uHW: { value: 46 }, uDist: { value: 196 }, uDen: { value: .006 }, uNear: { value: 150 }, uLight: { value: 1 }, uBeam: { value: 0 }, uCaus: { value: .6 }, uFog: { value: new Col() }, uSun: { value: new Col() }, uTop: { value: new Col() }, uBot: { value: new Col() }, uSunDir: { value: new V(-.25, .9, .35).normalize() }, uMoss: { value: 1 }, uMossC: { value: new Col() }, uGlow: { value: 1 }, uDim: { value: .85 }, uWave: { value: .9 } });
function material(U, defines, sway) {
  const u = Object.assign({}, U, { uSway: { value: sway || 0 } });
  return new T3.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, vertexColors: true, side: T3.DoubleSide, defines: defines || {} });
}

/* ------------------------------------------------------------ leaf shapes (base at the origin, tip one unit up) */
function geo(pos, col, idx) {
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function blade(rows, wid, bend, cup, shade) {
  const p = [], c = [], I = [], R = rows.length;
  rows.forEach(t => { const w = wid(t), z = bend * t * t, k = shade[0] + (shade[1] - shade[0]) * t; p.push(-w, t, z + cup * w, 0, t, z - cup * w * .4, w, t, z + cup * w); c.push(k, k, k, k * 1.25, k * 1.25, k * 1.25, k, k, k); });
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 1, d = a + 3, e = d + 1; I.push(a, b, d, b, e, d); }
  return geo(p, c, I);
}
function tuft() {   // a little rosette: carpet plants and moss
  const p = [], c = [], I = []; const n = 7;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + (i % 2) * .4, lift = .35 + (i % 3) * .28, L = .75 + (i % 2) * .25, cx = Math.cos(a), cz = Math.sin(a), px = -cz * .24, pz = cx * .24, b = p.length / 3;
    p.push(0, 0, 0, cx * L * .55 + px, lift * .6, cz * L * .55 + pz, cx * L, lift, cz * L, cx * L * .55 - px, lift * .6, cz * L * .55 - pz);
    c.push(.35, .35, .35, 1, 1, 1, 1.35, 1.35, 1.35, .9, .9, .9); I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return geo(p, c, I);
}
const LEAF = {
  oval: () => blade([0, .18, .45, .74, 1], t => .3 * Math.pow(Math.sin(Math.PI * clamp(t * .92 + .04, 0, 1)), .8) * (t === 1 ? 0 : 1), .22, .35, [.45, 1.12]),
  needle: () => blade([0, .5, 1], t => t === 1 ? 0 : .085, .28, .5, [.4, 1.25]),
  grass: () => blade([0, .2, .4, .6, .8, 1], t => .034 * (1 - t * t * t), .42, .6, [.35, 1.15]),
  tuft
};
function rockGeo(seed, detail, jag) {
  const raw = new T3.IcosahedronGeometry(1, detail); raw.deleteAttribute('uv'); raw.deleteAttribute('normal');
  const g = T3.BufferGeometryUtils.mergeVertices(raw), P = g.attributes.position, R = rng(seed), o = [R() * 9, R() * 9, R() * 9], v = new V(), C = new Float32Array(P.count * 3);
  const n = (x, y, z) => A.fbm2(x + z * .7 + o[0], y - z * .4 + o[1]);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    let k = 1 + (n(v.x * 1.6, v.y * 1.6, v.z * 1.6) - .5) * .95 * jag + (n(v.x * 4.2, v.y * 4.2, v.z * 4.2) - .5) * .32 * jag;
    k += (Math.round(n(v.x * 2.7, v.y * 2.7, v.z * 2.7) * 5) / 5 - .5) * .22 * jag;   // ledges
    v.multiplyScalar(k); if (jag === .75) { const taper = 1 - .72 * clamp(v.y, 0, 1); v.x *= taper; v.z *= taper; v.y *= 1.12; } P.setXYZ(i, v.x, v.y, v.z);
    const s = .8 + .35 * n(v.x * 3, v.y * 3, v.z * 3); C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = s;
  }
  g.setAttribute('color', new T3.BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
let shapes = null;
const getShapes = () => shapes || (shapes = { oval: LEAF.oval(), needle: LEAF.needle(), grass: LEAF.grass(), tuft: LEAF.tuft(), rock0: rockGeo(3, 6, 1), rock1: rockGeo(19, 6, 1.25), rock2: rockGeo(41, 6, .8), spire: rockGeo(77, 2, .75) });

/* ------------------------------------------------------------ a collector: plants and stones become instances */
function collector() {
  const pools = new Map(), M = new T3.Matrix4(), Q = new T3.Quaternion(), Q2 = new T3.Quaternion(), S = new V(), P = new V(), D = new V(), UP = new V(0, 1, 0), c = new Col();
  const push = (key, color) => { let p = pools.get(key); if (!p) pools.set(key, p = { m: [], c: [] }); for (let i = 0; i < 16; i++) p.m.push(M.elements[i]); p.c.push(color.r, color.g, color.b); };
  return {
    pools,
    leaf(kind, x, y, z, dx, dy, dz, len, wide, hex, shade, roll, glow) {
      D.set(dx, dy, dz).normalize(); Q.setFromUnitVectors(UP, D); Q2.setFromAxisAngle(UP, roll); Q.multiply(Q2);
      M.compose(P.set(x, y, z), Q, S.set(len * wide, len, len)); c.set(hex).multiplyScalar(shade); push(kind + (glow ? '+glow' : ''), c);
    },
    stone(kind, x, y, z, rx, ry, rz, rotY, tilt, hex, shade) {
      Q.setFromEuler(new T3.Euler(tilt || 0, rotY, (tilt || 0) * .6)); M.compose(P.set(x, y, z), Q, S.set(rx, ry, rz)); c.set(hex).multiplyScalar(shade === undefined ? 1 : shade); push(kind, c);
    },
    /** turn what was collected into meshes */
    build(U, group) {
      const G = getShapes();
      for (const [key, p] of pools) {
        const [kind, flag] = key.split('+'), n = p.c.length / 3, rock = /rock|spire/.test(kind);
        const mat = material(U, Object.assign({}, rock ? { ROCK: 1 } : {}, flag ? { GLOWS: 1 } : {}), rock ? 0 : kind === 'grass' ? 2.6 : kind === 'tuft' ? .25 : 1.1);
        if (kind === 'spire') mat.uniforms.uMoss = { value: 0 };
        const mesh = new T3.InstancedMesh(G[kind], mat, n);
        mesh.instanceMatrix.array.set(p.m); mesh.instanceColor = new T3.InstancedBufferAttribute(new Float32Array(p.c), 3);
        mesh.frustumCulled = false; mesh.userData.kind2 = kind; group.add(mesh);
      }
      return group;
    }
  };
}

/* ------------------------------------------------------------ plant and stone builders */
function builders(K, L, sp, ground, R) {
  const pal = PAL[sp.palette] || PAL.emerald, pick = a => a[(R() * a.length) | 0], rr = (a, b) => a + (b - a) * R(), dens = sp.density * (L.asp < .8 ? .9 : 1) * (sp.q || 1);
  const dirUp = (bias) => { const a = R() * TAU, y = mix(-.35, 1, Math.pow(R(), bias || 1)), r = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  const B = {
    /** a cushion of stem tops: the bushy red, pink and green domes */
    mound(x, y, z, rad, cols, kind, glow) {
      const heads = Math.round(clamp(9 + rad * .9, 8, 30)), kindL = kind || 'oval', fine = cols === pal.accent;
      for (let h = 0; h < heads; h++) {
        const d = dirUp(.8), q = Math.pow(R(), .45), hx = x + d[0] * rad * q, hy = y + d[1] * rad * .75 * q, hz = z + d[2] * rad * q, tone = pick(cols), lift = .5 + .62 * clamp((hy - y) / rad * .8 + .5, 0, 1);
        const hr = rad * rr(.2, .34) * (fine ? .88 : 1), n = Math.round((kindL === 'needle' ? 34 : fine ? 38 : 24) * dens);
        for (let i = 0; i < n; i++) { const e = dirUp(.7); K.leaf(kindL, hx, hy, hz, e[0], e[1], e[2], hr * rr(.8, 1.35), kindL === 'needle' ? (fine ? 1.5 : 1.1) : fine ? rr(.5, .72) : rr(.8, 1.15), tone, lift * rr(.75, 1.2) * (.65 + .45 * clamp(e[1] + .35, 0, 1)), R() * TAU, glow); }
      }
      for (let i = 0; i < 26 * dens; i++) { const e = dirUp(1); K.leaf('oval', x + e[0] * rad * .25, y - rad * .15, z + e[2] * rad * .25, e[0], e[1], e[2], rad * rr(.45, .75), 1, pick(pal.main), .3, R() * TAU); }
    },
    /** broad leaves on stalks (anubias, ferns) */
    broad(x, y, z, size, cols) {
      const n = Math.round(26 * dens);
      for (let i = 0; i < n; i++) { const a = R() * TAU, up = rr(-.05, 1), r = size * rr(0, .35), len = size * rr(.4, .85); K.leaf('oval', x + Math.cos(a) * r, y + rr(0, size * .45), z + Math.sin(a) * r, Math.cos(a), up, Math.sin(a), len, rr(.75, 1.2), pick(cols), rr(.5, 1.15), rr(-.7, .7)); }
    },
    /** feathery stems: whorls of fine leaves up a curving stalk */
    feather(x, y, z, size, cols, glow) {
      const stems = Math.round(7 * dens);
      for (let s = 0; s < stems; s++) {
        const a = R() * TAU, bx = x + Math.cos(a) * size * .3 * R(), bz = z + Math.sin(a) * size * .3 * R(), H = size * rr(.7, 1.25), lx = rr(-.35, .35), lz = rr(-.25, .25), tone = pick(cols), seg = 9;
        for (let k = 1; k <= seg; k++) { const t = k / seg, px = bx + lx * H * t * t, py = y + H * t, pz = bz + lz * H * t * t; for (let i = 0; i < 7; i++) { const b = i / 7 * TAU + k; K.leaf('needle', px, py, pz, Math.cos(b), rr(.15, .7), Math.sin(b), size * .24 * (.75 + t * .4), 1, tone, .45 + t * .75, R() * TAU, glow && t > .6); } }
      }
    },
    grass(x, y, z, size, cols) {
      const n = Math.round(30 * dens);
      for (let i = 0; i < n; i++) { const a = R() * TAU, r = size * .18 * R(); K.leaf('grass', x + Math.cos(a) * r, y - 1, z + Math.sin(a) * r, Math.cos(a) * rr(0, .5), 1, Math.sin(a) * rr(0, .5), size * rr(.55, 1.2), rr(.8, 1.4), pick(cols), rr(.55, 1.1), a); }
    },
    carpet(x, y, z, size, col, shade) { K.leaf('tuft', x, y - .3, z, rr(-.3, .3), 1, rr(-.3, .3), size, 1, col, shade, R() * TAU); },
    /** a boulder; moss tufts settle on its upper side */
    rock(x, y, z, rx, ry, rz, hex, shade, mossy) {
      const kind = 'rock' + ((R() * 3) | 0); K.stone(kind, x, y, z, rx, ry, rz, R() * TAU, rr(-.18, .18), hex || '#3a443c', shade);
      const m = mossy === undefined ? 1 : mossy; if (!m || !sp.moss) return;
      const n = Math.round(clamp((rx + rz) * (rx + rz) * .17, 6, 230) * sp.moss * dens * m);
      for (let i = 0; i < n; i++) { const a = R() * TAU, e = Math.acos(mix(1, .12, R())), nx = Math.sin(e) * Math.cos(a), ny = Math.cos(e), nz = Math.sin(e) * Math.sin(a); if (A.fbm2(nx * 2.3 + x * .13, nz * 2.3 + y * .11) < .43) continue; K.leaf('tuft', x + nx * rx * .93, y + ny * ry * .93, z + nz * rz * .93, nx, ny + .35, nz, rr(1.1, 2.6), 1, R() < .3 ? pick(pal.lime) : pal.moss, rr(.55, 1.25) * (shade === undefined ? 1 : Math.min(1, shade + .15)), R() * TAU); }
    },
    spire(x, y, z, r, h) { K.stone('spire', x, y, z, r, h, r * .7, R() * TAU, rr(-.25, .25), '#aab6a8', 1); },
    /** a trailing vine, dark against the light */
    vine(x, y, z, len, hex, shade) {
      let px = x, py = y, pz = z, dx = rr(-.5, .5), dz = rr(-.2, .2); const step = 2.3, n = Math.round(len / step);
      for (let k = 0; k < n; k++) { dx += rr(-.25, .25); dx *= .92; px += dx * step * .6; py -= step * rr(.7, 1); pz += dz; const s = rr(3.2, 6) * (1 - .45 * k / n); for (const side of [-1, 1]) K.leaf('oval', px, py, pz, side * rr(.4, 1), rr(-.8, .3), rr(-.5, .7), s, rr(.9, 1.3), hex, shade * rr(.7, 1.3), rr(-1.4, 1.4)); }
    }
  };
  /** one element of a kind, used by the presets and the planting brush */
  B.one = (t, x, y, z, s, glow) => {
    const g = pal.glow || pal.lift || glow;
    if (t === 'accent') B.mound(x, y + s * .5, z, s, pal.accent, 'oval', g);
    else if (t === 'needle') B.mound(x, y + s * .5, z, s, pal.accent, 'needle', g);
    else if (t === 'green') B.mound(x, y + s * .5, z, s, pal.main, 'oval');
    else if (t === 'lime') B.mound(x, y + s * .5, z, s, pal.lime, 'needle', g);
    else if (t === 'leaf') B.broad(x, y, z, s * 1.5, pal.main);
    else if (t === 'feather') B.feather(x, y, z, s * 2, pal.accent, g);
    else if (t === 'grass') B.grass(x, y, z, s * 3, R() < .5 ? pal.main : pal.lime);
    else if (t === 'moss') { for (let i = 0; i < 70 * dens; i++) { const a = R() * TAU, r = Math.sqrt(R()) * s; B.carpet(x + Math.cos(a) * r, y + (1 - r / s) * s * .35, z + Math.sin(a) * r, rr(1.4, 2.8), R() < .4 ? pick(pal.lime) : pal.moss, rr(.6, 1.2)); } }
    else if (t === 'rock') B.rock(x, y + s * .35, z, s * rr(.8, 1.15), s * rr(.7, 1.1), s * rr(.7, 1), '#46524a', 1);
    else if (t === 'spire') B.spire(x, y + s * .9, z, s * .55, s * 1.5);
    else if (t === 'vine') B.vine(x, Math.max(y + s * 3, L.wy - 2), z, s * 5, pick(pal.main), .35);
  };
  B.pal = pal; B.pick = pick; B.rr = rr; B.dens = dens;
  return B;
}

/* ------------------------------------------------------------ the compositions */
function compose(K, L, sp, ground) {
  const R = rng(sp.seed * 977 + 13), B = builders(K, L, sp, ground, R), pal = B.pal, rr = B.rr, pick = B.pick, su = L.su, kx = L.kx, W = sp.walls, dens = B.dens;
  const at = (u, v, z) => [u * L.hw(z), L.vy(v, z), z];
  const onGround = (x, z) => ground(x, z);
  const bushes = (x, y, z, s, allowAccent) => {
    const q = R();
    if (allowAccent !== false && q < sp.accent * .55) B.mound(x, y, z, s, pal.accent, R() < .25 ? 'needle' : 'oval', pal.glow || pal.lift);
    else if (q < .62) B.mound(x, y, z, s, R() < .3 ? pal.lime : pal.main, R() < .3 ? 'needle' : 'oval', pal.glow && R() < .3);
    else if (q < .86) B.broad(x, y - s * .4, z, s * 1.35, R() < .25 ? pal.lime : pal.main);
    else B.grass(x, y - s * .6, z, s * 2.4, pal.main);
  };
  /* floor: carpet plants everywhere except the sand */
  const carpetN = Math.round(3600 * dens * kx * (sp.frame === 'open' ? .55 : 1) * (sp.path === 'none' ? .8 : 1));
  for (let i = 0; i < carpetN; i++) {
    const z = mix(sp.pool ? 23 : 47, -82, Math.pow(R(), 1.35)), x = rr(-1.15, 1.15) * L.hw(z);
    const d = Math.abs(x - ground.pathX(z)); if (ground.pathW(z) && d < ground.pathW(z) * 1.25) continue;
    const clump = A.fbm2(x * .09 + sp.seed, z * .09); if (clump < .36) continue;
    B.carpet(x, onGround(x, z), z, rr(1.4, 3) * (.7 + clump), clump > .62 ? pick(pal.lime) : R() < .5 ? pal.moss : pick(pal.main), rr(.45, 1.05) * (clump + .35));
  }
  /* pebbles that line the path */
  if (sp.path !== 'none') for (let i = 0; i < 90; i++) { const z = mix(sp.pool ? 22 : 44, -80, R()), side = R() < .5 ? -1 : 1, x = ground.pathX(z) + side * ground.pathW(z) * rr(1.05, 1.9), s = rr(.9, 3.2); B.rock(x, onGround(x, z) + s * .2, z, s * rr(.9, 1.5), s * .75, s, '#566058', rr(.6, 1.1), .25); }

  if (!sp.pool) for (let i = 0; i < 34 * kx; i++) {
    const u = rr(-1.2, 1.2), z = rr(40, 52), s = su * rr(.07, .13), p = at(u, rr(-.035, .045) + Math.abs(u) * Math.abs(u) * .07, z);
    if (ground.pathW(z) && Math.abs(p[0] - ground.pathX(z)) < ground.pathW(z) * 1.1) continue;
    B.rock(p[0], p[1] - s * .3, z, s * 1.3, s, s, '#0a100c', .6, .08);
    if (R() < .75) B.broad(p[0], p[1], z + 1, s * .85, ['#102a14', '#1a3a1c', '#0c2010']);
  }
  if (sp.pool) for (let i = 0; i < 30 * kx; i++) {
    const x = rr(-1.15, 1.15) * L.hw(27), z = rr(23, 27), s = su * rr(.045, .095);
    if (ground.pathW(z) && Math.abs(x - ground.pathX(z)) < ground.pathW(z) * .8) continue;
    B.rock(x, onGround(x, z) - s * .4, z, s * 1.3, s * .85, s, '#17211c', rr(.5, .9), .25);
    if (R() < .45) B.broad(x, onGround(x, z), z, s * 1.2, pal.main);
  }
  if (sp.frame === 'arch') {
    for (const side of [-1, 1]) {
      /* the dark rock frame nearest the glass */
      for (let v = -.02; v < 1.08; v += .085) { const z = rr(22, 36), s = su * rr(.15, .25) * (.6 + W * .4), u = side * (1.2 - W * .16 - (v < .22 ? (.22 - v) * .9 : 0) + Math.sin(v * 13 + side * 2 + sp.seed) * .09 + (v > .88 ? -(v - .88) * 1.5 : 0)); const p = at(u, v, z); B.rock(p[0], p[1], z, s * rr(.8, 1.15), s * rr(1, 1.5), s * .8, '#0c120f', .42, v < .5 ? .22 : 0); }
      /* three walls stepping back into the canyon, each with planted ledges */
      for (const [z, u0, uLow, top, shade, sz] of [[2, .98, .74, .82, .9, .2], [-32, .84, .46, .6, 1, .19], [-74, .74, .3, .5, 1, .2]]) {
        for (let v = .08; v < top; v += .07) {
          const t = v / top, u = side * (mix(uLow, u0, smooth(.15, .75, t)) + rr(-.09, .09) + (1 - W) * .25), zz = z + rr(-9, 9), s = su * sz * rr(.65, 1.15) * (1.12 - t * .4), p = at(u, v, zz);
          B.rock(p[0], p[1], zz, s * rr(.8, 1.2), s * rr(.85, 1.35), s * .85, '#2e3b32', shade * rr(.8, 1.15), 1.5);
          B.rock(p[0] + side * s * 1.1, p[1] - s * .5, zz - 4, s * 1.1, s * 1.2, s * .9, '#222e27', shade * .8, .5);
          if (R() < .5 * dens) bushes(p[0] - side * s * rr(0, .6), p[1] + s * .75, zz + s * .35, s * rr(.28, .5));
          if (R() < .22 * dens) B.grass(p[0] - side * s * .5, p[1] + s * .6, zz + s * .4, s * 1.1, pal.main);
        }
      }
      for (let i = 0; i < 4; i++) { const z = rr(-20, 26), x = side * L.hw(z) * rr(.42, .95); bushes(x, onGround(x, z) + 3, z, su * rr(.07, .12)); }
      /* the arch overhead */
      for (let i = 0; i < 3; i++) { const p = at(side * (.98 - i * .22), 1.05 + i * .012, 6 - i * 5); B.rock(p[0], p[1], p[2], su * .2, su * .11, su * .18, '#101815', .45, .15); if (R() < .7) B.vine(p[0] + rr(-6, 6), p[1] - 4, p[2] + 8, rr(14, 30), pick(pal.main), .16); }
    }
    for (const [u, v, z, s] of [[-.4, .47, -38, 1], [.4, .43, -30, .85], [.2, .52, -72, .9], [-.16, .36, -96, .8]]) { const p = at(u + rr(-.04, .04), v + rr(-.02, .02), z); B.spire(p[0], p[1], z, su * .075 * s, su * .16 * s); B.rock(p[0], p[1] - su * .2 * s, z - 3, su * .12 * s, su * .13 * s, su * .1, '#2c3a31', 1); B.mound(p[0], p[1] - su * .1 * s, z + 2, su * .055, pal.main);
      for (let y = p[1] - su * .34 * s; y > ground(p[0], z) - 4; y -= su * .15 * s) { B.rock(p[0] + rr(-3, 3), y, z - 5, su * .11 * s, su * .13 * s, su * .09, '#25342a', .85, .7); if (R() < .6) bushes(p[0] + rr(-6, 6), y + su * .06, z, su * .05); } }
    for (let i = 0; i < 16 * kx; i++) { const z = rr(-120, -85), x = rr(-1, 1) * L.hw(z); const y = onGround(x, z) + rr(0, 12), a = rr(6, 15), b = rr(8, 24); B.rock(x, y, z, a, b, rr(6, 12), '#263830', rr(.7, 1), .3); if (R() < .7) B.grass(x + rr(-4, 4), y + b * .8, z + 3, rr(6, 11), pal.main); if (R() < .45) B.broad(x + rr(-6, 6), y + b * .6, z + 5, rr(5, 9), pal.main); }
  }

  if (sp.frame === 'walls') {
    for (const side of [-1, 1]) {
      for (let v = .02; v < .72; v += .085) { const z = rr(-18, 8), p = at(side * (1.06 - W * .1 - Math.max(0, .35 - v) * .45 + rr(-.04, .06)), v, z), s = su * rr(.14, .22); B.rock(p[0], p[1], z, s, s * rr(1, 1.4), s * .8, '#1c2824', rr(.6, .95), .5); }
      for (let v = .11; v < .72; v += .052) {
        const n = v < .3 ? 2 : 1;
        for (let k = 0; k < n; k++) { const z = rr(-26, 24), u = side * (.93 - W * .07 - Math.max(0, .36 - v) * 1.15 * R() + rr(-.08, .1) + Math.max(0, v - .58) * .8), p = at(u, v, z), s = su * rr(.075, .14) * (.65 + W * .35); bushes(p[0], p[1], z, s); }
      }
      /* the two showpiece bushes */
      const p = side < 0 ? at(-.64, .575, -6) : at(.69, .5, -2); if (side < 0) B.mound(p[0], p[1], p[2], su * .16, pal.accent, 'needle', pal.glow); else B.mound(p[0], p[1], p[2], su * .2, pal.lime, 'needle', pal.glow);
      for (let i = 0; i < 5; i++) { const z = rr(-38, 14), x = side * L.hw(z) * rr(.5, 1); B.grass(x, onGround(x, z), z, su * rr(.3, .55), pal.main); }
      /* leaves and vines overhanging the top corners */
      for (let i = 0; i < 24 * kx; i++) { const z = rr(8, 40), u = side * mix(1.15, .34, Math.pow(R(), 1.3)), p = at(u, rr(1.0, 1.1), z); B.vine(p[0], p[1], z, (rr(8, 20) + Math.pow(Math.abs(u), 3) * 22), R() < .5 ? '#16331c' : '#1e4426', rr(.12, .3)); }
      for (let i = 0; i < 40; i++) { const z = rr(-10, 30), u = side * rr(.6, 1.2), p = at(u, rr(.99, 1.08), z); B.broad(p[0], p[1] - 8, z, su * rr(.12, .2), ['#0f2616', '#16331c']); }
    }
    for (let i = 0; i < 24 * kx; i++) { const z = rr(-34, 2), x = rr(-1, 1) * L.hw(z); if (Math.abs(x - ground.pathX(z)) < 9) continue; const s = su * rr(.07, .13); B.rock(x, onGround(x, z) + s * .3, z, s * 1.2, s, s, '#26332e', rr(.65, 1), .7); if (R() < .6) bushes(x + rr(-4, 4), onGround(x, z) + s, z + 2, s * .6); }
    for (let i = 0; i < 10 * kx; i++) { const z = rr(-130, -90), x = rr(-1, 1) * L.hw(z); B.rock(x, onGround(x, z), z, rr(8, 20), rr(8, 20), rr(6, 14), '#1e3030', 1, .2); }
  }

  if (sp.frame === 'mounds') {
    const k = (.72 + W * .28);
    /* [u, v, z, size, what] : two hills of colour, the left one taller */
    const plan = [[-.62, .66, -10, .17, 'accent'], [-1, .68, -16, .14, 'accent'], [-.92, .56, -4, .16, 'lime'], [-.52, .53, -6, .12, 'main'], [-.76, .45, 4, .17, 'accent'], [-.4, .43, -2, .14, 'accent'], [-1, .38, 8, .15, 'main'], [-.62, .33, 12, .13, 'lime'], [-.36, .27, 6, .12, 'leaf'], [-.88, .24, 18, .15, 'accent'], [-.55, .19, 22, .11, 'main'], [-.72, .12, 30, .12, 'accent'],
    [-.86, .61, -22, .13, 'accent'], [.98, .4, 6, .12, 'accent'], [.56, .24, 2, .11, 'accent'], [-.5, .36, 16, .1, 'accent'], [1.02, .54, -14, .17, 'accent'], [.82, .45, -20, .12, 'leaf'], [.9, .36, -4, .16, 'accent'], [.62, .31, -8, .13, 'lime'], [1.05, .26, 10, .15, 'main'], [.7, .21, 16, .13, 'accent'], [.9, .13, 26, .12, 'accent'], [.46, .16, 10, .1, 'main'], [.24, .105, 30, .15, 'lime'], [-.04, .16, 24, .085, 'accent'], [-.3, .11, 32, .09, 'main']];
    for (const [u, v, z, s, t] of plan) {
      const p = at(u * (1 + (1 - W) * .12) + rr(-.05, .05), v * (v > .3 ? k : 1) + rr(-.015, .015), z + rr(-4, 4)), r = su * s * rr(.9, 1.15), g = onGround(p[0], p[2]);
      if (t === 'accent') B.mound(p[0], p[1], p[2], r * 1.22, pal.accent, R() < .55 ? 'needle' : 'oval', pal.glow || pal.lift);
      else if (t === 'lime') B.mound(p[0], p[1], p[2], r, pal.lime, 'needle', pal.glow);
      else if (t === 'leaf') B.broad(p[0], p[1] - r * .5, p[2], r * 1.5, pal.main);
      else B.mound(p[0], p[1], p[2], r, pal.main, 'oval');
      /* what holds it up: dark stone, wood and shaded leaves down to the floor */
      for (let y = p[1] - r * 1.1; y > g; y -= r * .95) { B.rock(p[0] + rr(-3, 3), y, p[2] - r * .6, r * .7, r * .8, r * .6, '#18201a', rr(.5, .85), .25); for (let i = 0; i < 2; i++) bushes(p[0] + rr(-r, r), y + rr(-2, 4), p[2] - rr(-2, 5), r * .45, false); }
    }
    for (let i = 0; i < 26 * kx; i++) { const z = rr(-4, 40), x = rr(-.95, .95) * L.hw(z), s = rr(1.8, 5); B.rock(x, onGround(x, z) + s * .35, z, s * 1.25, s * rr(.7, 1.3), s, '#8a948c', rr(.5, .95), .12); }
    for (let i = 0; i < 24 * kx; i++) { const z = rr(-70, 6), x = rr(-1, 1) * L.hw(z); bushes(x, onGround(x, z) + 3, z, su * rr(.06, .11)); }
    for (let i = 0; i < 16 * kx; i++) { const z = rr(-125, -75), x = rr(-1.1, 1.1) * L.hw(z), s = rr(6, 14); B.rock(x, onGround(x, z), z, s, s * rr(.7, 1.6), s * .8, '#121a14', rr(.5, .9), .15); if (R() < .6) bushes(x, onGround(x, z) + s, z + 3, s * .7, false); }
  }

  if (sp.frame === 'open') for (let i = 0; i < 22 * kx; i++) { const z = rr(-90, -60), x = rr(-1.1, 1.1) * L.hw(z); B.rock(x, onGround(x, z), z, rr(8, 18), rr(6, 16), rr(6, 12), '#2a3c34', rr(.6, .9), .3); }
}
/** what the planting brush has added */
function composeItems(K, L, sp, ground) {
  for (const it of sp.items || []) {
    const R = rng(it.seed || 1), B = builders(K, L, sp, ground, R), x = it.u * L.hw(it.z), g = ground(x, it.z), y = g + (it.lift || 0);
    if (it.pillar) { let w = Math.max(4, it.s * .75); for (let py = y - w * .7; py > g - 3; py -= w * 1.05) { B.rock(x + B.rr(-2, 2), py, it.z - 2, w * B.rr(.85, 1.1), w * 1.05, w * .85, '#2e3b32', .9, .9); w = Math.min(it.s * 1.6, w * 1.08); } }
    B.one(it.t, x, y, it.z, it.s);
  }
}

const poolY = L => L.vy(.17, 46);

/* ------------------------------------------------------------ ground mesh with its sand path */
function groundMesh(U, L, sp, ground) {
  const pal = PAL[sp.palette] || PAL.emerald, zF = sp.pool ? 26 : 50, zB = -150, nz = 150, nx = Math.round(150 * Math.min(2, L.kx)), P = [], C = [], I = [];
  const soil = new Col('#171c14'), moss = new Col(pal.moss).multiplyScalar(.55), sandHex = (PATHS[sp.path] || PATHS.white)[1], sand = sandHex ? new Col(sandHex) : null, c = new Col();
  for (let j = 0; j <= nz; j++) {
    const t = j / nz, z = mix(zF, zB, Math.pow(t, 1.25)), half = L.hw(z) * 1.35;
    for (let i = 0; i <= nx; i++) {
      const x = mix(-half, half, i / nx), y = ground(x, z); P.push(x, y, z);
      c.copy(soil).lerp(moss, smooth(.4, .62, A.fbm2(x * .1 + sp.seed * .7, z * .1)) * smooth(-95, -30, z));
      if (sand) { const d = Math.abs(x - ground.pathX(z)) + (A.noise2(x * .6, z * .6) - .5) * 2.4, pw = ground.pathW(z); c.lerp(sand, 1 - smooth(pw * .72, pw * 1.12, d)); }
      C.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; I.push(a, b, d, b, e, d); }
  /* the front face, so nothing shows under the floor */
  const base = P.length / 3, down = sp.pool ? poolY(L) - 6 : -40;
  for (let i = 0; i <= nx; i++) { const x = P[i * 3], z = zF, y = P[i * 3 + 1]; P.push(x, y, z, x, Math.min(y, down), z); C.push(soil.r * .4, soil.g * .4, soil.b * .4, 0, 0, 0); }
  for (let i = 0; i < nx; i++) { const a = base + i * 2, b = a + 2; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new T3.Mesh(g, material(U, { GROUND: 1 }, 0)); m.frustumCulled = false; m.userData.kind2 = 'ground'; return m;
}

/* ------------------------------------------------------------ water: the far wall of it, its surface, light shafts */
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
function backdrop(U) {
  const m = new T3.ShaderMaterial({ side: T3.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'varying vec3 vW;' + NOISE + LIGHT + 'void main(){vec3 d=normalize(vW-cameraPosition);float sx=d.x/max(.05,-d.z)*uDist/max(1.,uHW);float up=d.y/max(.05,-d.z);'
      + 'float bx=(sx-uBeam)*1.25,by=(up-.3)*3.4;float spot=exp(-bx*bx-by*by);vec3 c=uFog*mix(.12,1.15,smoothstep(-.2,.3,up))*mix(.35,1.,1.-smoothstep(.3,1.5,abs(sx-uBeam)));'
      + 'c+=(uFog*1.15+uSun*.035)*spot*uLight;c*=.9+.2*n31(vec3(sx*3.,up*9.,uT*.08));gl_FragColor=vec4(c,1.);' + OUT + '}' });
  const s = new T3.Mesh(new T3.SphereGeometry(900, 32, 24), m); s.renderOrder = -10; s.frustumCulled = false; return s;
}
function surface(U, L, sp) {
  const u = Object.assign({}, U, { uAmt: { value: sp.surface } });
  const m = new T3.ShaderMaterial({ side: T3.DoubleSide, transparent: true, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform float uAmt;varying vec3 vW;' + NOISE + LIGHT
      + 'float hh(vec2 p){float t=uT*.6;vec2 q=p+vec2(n31(vec3(p*.7,t*.35)),n31(vec3(p*.7+5.,t*.3)))*1.9;return n31(vec3(q,t*.55))+.55*n31(vec3(q*2.3,t*.8))+.25*n31(vec3(q*5.1,t*1.1));}'
      + 'void main(){vec2 p=mat2(.82,.57,-.57,.82)*(vW.xz*vec2(.062,.095))+vec2(17.37,8.61);float h=hh(p),e=.07;vec2 g=vec2(hh(p+vec2(e,0.))-h,hh(p+vec2(0.,e))-h)/e;'
      + 'float sx=vW.x/max(1.,uHW*(uDist-vW.z)/uDist);float bx=(sx-uBeam)*1.35,bz=(vW.z+35.)/105.;float spot=exp(-bx*bx-bz*bz);'
      + 'float rip=smoothstep(.1,1.35,abs(g.x+g.y*.8));float spark=pow(clamp((g.y*.7-g.x*.4)*.75,0.,1.),5.);'
      + 'vec3 c=uFog*(.6+1.*rip*(.3+spot))+(uSun*.22+uFog)*(spot*spot*(.12+.9*rip)+spark*spot*2.4)*uLight;'
      + 'float dist=distance(cameraPosition,vW);float a=clamp(.45+.5*rip+spot*.35,0.,1.)*(1.-smoothstep(260.,470.,dist))*uAmt;'
      + 'a*=.25+.75*(1.-smoothstep(.55,1.5,abs(sx-uBeam)));gl_FragColor=vec4(c,a);' + OUT + '}' });
  const g = new T3.PlaneGeometry(900, 430); g.rotateX(Math.PI / 2); const s = new T3.Mesh(g, m); s.position.set(0, L.wy, -215 + 70); s.renderOrder = 4; s.frustumCulled = false; return s;
}
function shafts(U, L, sp) {
  const group = new T3.Group(); if (sp.rays <= 0) return group;
  const R = rng(sp.seed + 400), g = new T3.PlaneGeometry(1, 1); g.translate(0, -.5, 0);
  const vs = 'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
  const fs = 'uniform float uT,uAmt,uPh,uLight;uniform vec3 uFog,uSun;varying vec2 vU;varying vec3 vW;' + NOISE
    + 'void main(){float x=vU.x*2.-1.;float edge=pow(max(0.,1.-x*x),3.);float len=smoothstep(0.,.75,vU.y)*(1.-smoothstep(.94,1.,vU.y));'
    + 'float st=n31(vec3(vU.x*5.+uPh*7.,uT*.22+uPh,0.))*.75+n31(vec3(vU.x*14.-uPh*3.,uT*.4,3.))*.5;float a=edge*len*smoothstep(.25,1.,st)*uAmt*uLight;'
    + 'gl_FragColor=vec4((uSun*.4+uFog)*a,1.);' + OUT + '}';
  const n = 13;
  for (let i = 0; i < n; i++) {
    const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending, uniforms: Object.assign({}, U, { uAmt: { value: sp.rays * (.035 + R() * .055) }, uPh: { value: R() * 9 } }), vertexShader: vs, fragmentShader: fs });
    const s = new T3.Mesh(g, m), t = (i + R() * .6) / n * 2 - 1, z = -70 + R() * 90;
    s.position.set((sp.beam + t * .42) * L.hw(z), L.wy + 4, z); s.rotation.z = t * .33 + (R() - .5) * .08; s.scale.set(6 + R() * 17, L.wy * (.65 + R() * .45), 1); s.renderOrder = 5; s.frustumCulled = false; group.add(s);
  }
  return group;
}
/* a dark, rippled pool under the front edge; the scene is drawn again upside down beneath it */
function poolPlane(U, L, y) {
  const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'varying vec3 vW;' + NOISE + LIGHT + 'void main(){float r=n31(vec3(vW.x*.09,vW.z*.55-uT*.7,uT*.25));float line=smoothstep(.66,.9,r);vec3 c=uFog*.1+(uSun*.07+uFog*.55)*line*(.35+beamAt(vW));float a=mix(.04,.62,smoothstep(30.,110.,vW.z))+line*.16;gl_FragColor=vec4(c,clamp(a,0.,1.));' + OUT + '}' });
  const g = new T3.PlaneGeometry(L.w * 3, 90); g.rotateX(-Math.PI / 2); const s = new T3.Mesh(g, m); s.position.set(0, y, 70); s.renderOrder = 3; s.frustumCulled = false; return s;
}
function mirrorOf(base, U, y) {
  const group = new T3.Group();
  base.traverse(o => {
    if (!o.isMesh || /tuft|rock0|rock2|needle/.test(o.userData.kind2 || '')) return;
    const m = o.material.clone(); m.uniforms = Object.assign({}, o.material.uniforms); m.defines = Object.assign({ MIRROR: 1 }, o.material.defines);
    let c; if (o.isInstancedMesh) { c = new T3.InstancedMesh(o.geometry, m, o.count); c.instanceMatrix = o.instanceMatrix; c.instanceColor = o.instanceColor; } else c = new T3.Mesh(o.geometry, m);
    c.frustumCulled = false; group.add(c);
  });
  group.scale.y = -1; group.position.y = y * 2; return group;
}

/* ------------------------------------------------------------ bubbles, drifting specks and clouds of tiny fish (all moved on the graphics card) */
function dots(U, L, n, seed, bubbles, beam) {
  const R = rng(seed), p = new Float32Array(n * 3), q = new Float32Array(n * 3);
  const cols = bubbles ? Array.from({ length: 5 }, (_, i) => { const z = -50 + R() * 70; return [(i < 3 ? beam + (R() - .5) * .5 : (R() < .5 ? -1 : 1) * (.3 + R() * .3)) * L.hw(z), z]; }) : null;
  for (let i = 0; i < n; i++) {
    const z = bubbles ? 0 : -90 + R() * 130, c = cols && cols[i % cols.length];
    p.set(c ? [c[0] + (R() - .5) * 2.4, R() * L.wy, c[1] + (R() - .5) * 2.4] : [(R() * 2 - 1) * L.hw(z), R() * L.wy, z], i * 3);
    q.set([R(), R(), R()], i * 3);
  }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(p, 3)); g.setAttribute('aQ', new T3.BufferAttribute(q, 3));
  const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending, uniforms: Object.assign({}, U, { uPx: { value: 700 } }),
    vertexShader: 'attribute vec3 aQ;uniform float uPx;varying float vA;varying vec3 vW;' + LIGHT + 'void main(){vec3 p=position;'
      + (bubbles ? 'p.y=mod(position.y+uT*(9.+aQ.x*8.),uWy*.96)+4.;p.x+=sin(uT*2.3+aQ.y*20.+p.y*.09)*.7;float s=.45+aQ.z*aQ.z*1.3;vA=.75;'
        : 'p.y=mod(position.y+uT*(.35+aQ.x*.5),uWy);p.x+=sin(uT*.21+aQ.y*30.)*4.;p.z+=cos(uT*.17+aQ.x*30.)*3.;float s=.35+aQ.z*.75;vA=.16+.5*beamAt(p)*(.5+.5*sin(uT*.8+aQ.y*40.));')
      + 'vW=p;vec4 mv=viewMatrix*vec4(p,1.);gl_PointSize=clamp(s*uPx/max(1.,-mv.z),1.,34.);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform vec3 uFog,uSun;varying float vA;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;'
      + (bubbles ? 'float a=(smoothstep(.45,.9,r)*(1.-smoothstep(.9,1.,r))+smoothstep(.35,0.,length(gl_PointCoord-vec2(.35,.3)))*.9+.08)*vA;' : 'float a=(1.-smoothstep(.2,1.,r))*vA;')
      + 'gl_FragColor=vec4((uSun*.6+uFog*1.5)*a,a);' + OUT + '}' });
  const o = new T3.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; return o;
}
function tinyFish(U, L, sp, count) {
  if (count <= 0) return null;
  /* one little body: a flattened spindle with a forked tail, nose towards +x */
  const pos = [], idx = [], prof = [[.5, .012], [.36, .085], [.16, .125], [-.06, .11], [-.24, .06], [-.33, .028]], S = 8;
  prof.forEach(([x, r]) => { for (let k = 0; k < S; k++) { const a = k / S * TAU; pos.push(x, Math.sin(a) * r, Math.cos(a) * r * .45); } });
  for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < S; k++) { const a = i * S + k, b = i * S + (k + 1) % S, c = a + S, d = b + S; idx.push(a, c, b, b, c, d); }
  const t = pos.length / 3; pos.push(-.31, 0, 0, -.52, .12, 0, -.43, 0, 0, -.52, -.12, 0, .06, .11, 0, -.14, .2, 0, -.18, .08, 0); idx.push(t, t + 1, t + 2, t, t + 2, t + 3, t + 4, t + 5, t + 6);
  const g = new T3.InstancedBufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.instanceCount = count;
  const R = rng(sp.seed + 900), a = new Float32Array(count * 4), b = new Float32Array(count * 4), c = new Float32Array(count * 4);
  const groups = Array.from({ length: 11 }, (_, i) => { const z = -75 + R() * 95; return { x: (sp.beam * .4 + (R() * 2 - 1) * (i < 4 ? .25 : .75)) * L.hw(z), y: L.wy * (.46 + R() * .42), z, rx: 8 + R() * 22, ry: 3 + R() * 8, sp: (.07 + R() * .11) * (R() < .5 ? -1 : 1), ph: R() * 9 }; });
  for (let i = 0; i < count; i++) {
    const G = groups[i % groups.length], s = () => (R() + R() + R()) / 3 * 2 - 1;
    a.set([G.x + s() * 19, G.y + s() * 14, G.z + s() * 14, R() * TAU], i * 4);
    b.set([G.rx * (.8 + R() * .4), G.ry, G.sp * (.9 + R() * .2), G.ph + (R() - .5) * .9], i * 4);
    c.set([1.7 + R() * 2.2, R(), R(), R()], i * 4);
  }
  g.setAttribute('aA', new T3.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new T3.InstancedBufferAttribute(b, 4)); g.setAttribute('aC', new T3.InstancedBufferAttribute(c, 4));
  const m = new T3.ShaderMaterial({ side: T3.DoubleSide, uniforms: Object.assign({}, U, { uTone: { value: sp.fishTone } }),
    vertexShader: 'attribute vec4 aA,aB,aC;uniform float uT;varying vec3 vW,vP;varying vec3 vK;varying float vS;'
      + 'vec3 way(float t){float q=t*aB.z*3.+aB.w;return aA.xyz+vec3(sin(q)*aB.x+sin(t*.9+aA.w)*1.6,sin(q*1.7+aB.w)*aB.y*.4+sin(t*1.3+aA.w*2.)*.9,cos(q*.8)*aB.x*.45);}'
      + 'void main(){vec3 p0=way(uT);vec3 f=way(uT+.12)-p0;f.y*=.5;f=normalize(f+vec3(1e-4,0.,0.));vec3 r=normalize(cross(f,vec3(0.,1.,0.)));vec3 u=cross(r,f);'
      + 'vec3 q=position;q.z+=sin(uT*(11.+aC.y*5.)+aA.w*3.-q.x*6.)*.07*clamp(.3-q.x,0.,1.);'
      + 'vec3 w=p0+(f*q.x+u*q.y+r*q.z)*aC.x;vW=w;vP=position;vK=aC.yzw;vS=q.x;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: 'uniform float uTone;varying vec3 vW,vP,vK;varying float vS;' + NOISE + LIGHT
      + 'void main(){float back=smoothstep(-.02,.09,vP.y),belly=smoothstep(.01,-.08,vP.y);vec3 c;'
      + 'if(uTone<.5){c=vK.x<.62?vec3(.012,.016,.018):(vK.x<.82?mix(vec3(.05,.09,.1),vec3(.75,.07,.04),belly*step(vP.x,.1))+vec3(0.,.35,.6)*exp(-pow((vP.y-.015)*38.,2.)):vec3(.16,.2,.2));}'
      + 'else if(uTone<1.5){c=mix(vec3(.06,.08,.09),vec3(.8,.05,.04),belly*step(vP.x,.08))+vec3(.02,.55,.9)*exp(-pow((vP.y-.012)*36.,2.))*step(-.25,vP.x);if(vK.x>.75)c=mix(vec3(.28,.3,.3),vec3(.05,.06,.07),back);}'
      + 'else if(uTone<2.5){c=mix(vec3(.38,.42,.62),vec3(.06,.07,.16),back);if(vK.x>.7)c=vec3(.015,.02,.025);else if(vK.x>.5)c=mix(c,vec3(.5,.28,.62),.6);}'
      + 'else{c=mix(vec3(0.,.4,.8),vec3(.5,0.,.8),vK.x);}'
      + 'c*=.35+1.3*beamAt(vW)*uLight;if(uTone>2.5)c+=mix(vec3(0.,.5,.9),vec3(.6,.1,.9),vK.x)*(.7+.5*sin(uT*2.+vK.y*30.))*exp(-pow(vP.y*30.,2.));'
      + 'if(vP.x>.33&&vP.x<.41&&vP.y>-.005&&vP.y<.04)c=vec3(.004);gl_FragColor=vec4(hazed(c,vW),1.);' + OUT + '}' });
  const o = new T3.Mesh(g, m); o.frustumCulled = false; return o;
}

/* ------------------------------------------------------------ put it all together */
function light(U, L, sp) {
  const fog = new Col((WATERS[sp.water] || WATERS.forest)[1]), pal = PAL[sp.palette] || PAL.emerald;
  U.uWy.value = L.wy; U.uHW.value = L.hw(0); U.uDist.value = L.dist; U.uBeam.value = sp.beam;
  U.uFog.value.copy(fog).multiplyScalar(.62); U.uDen.value = .0058 * sp.haze; U.uNear.value = L.dist - 42;
  U.uSun.value.set(sp.water === 'amber' ? '#ffd9a0' : sp.water === 'violet' ? '#ecd8ff' : sp.water === 'deep' ? '#bcd8ff' : '#eafff0').multiplyScalar(1.55);
  U.uTop.value.copy(fog).lerp(new Col('#ffffff'), .35).multiplyScalar(.6); U.uBot.value.copy(fog).multiplyScalar(.18);
  U.uLight.value = sp.light; U.uMoss.value = sp.moss; U.uMossC.value.set(pal.moss).multiplyScalar(.75); U.uGlow.value = pal.glow ? .9 : (pal.lift || 0);
}
function free(g) { g.traverse(o => { if (o.geometry && !Object.values(shapes || {}).includes(o.geometry)) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); }); if (g.parent) g.parent.remove(g); }
function build(L, sp, quality) {
  const U = uniforms(), ground = terrain(L, sp), root = new T3.Group(); light(U, L, sp);
  const solid = new T3.Group(), K = collector(); compose(K, L, sp, ground); K.build(U, solid); solid.add(groundMesh(U, L, sp, ground)); root.add(solid);
  const world = { U, L, sp, ground, root, solid, items: new T3.Group(), mirror: null, dots: [] };
  root.add(world.items);
  root.add(backdrop(U)); if (sp.surface > 0) root.add(surface(U, L, sp)); root.add(shafts(U, L, sp));
  if (sp.bubbles > 0) world.dots.push(dots(U, L, Math.round(sp.bubbles), sp.seed + 5, true, sp.beam));
  if (sp.motes > 0) world.dots.push(dots(U, L, Math.round(sp.motes), sp.seed + 6, false, sp.beam));
  for (const d of world.dots) root.add(d);
  const fish = tinyFish(U, L, sp, Math.round(sp.tiny * (quality < 1 ? .8 : 1) * Math.sqrt(L.kx))); if (fish) root.add(fish);
  world.replant = () => {
    for (const c of world.items.children.slice()) free(c);
    const K2 = collector(); composeItems(K2, L, sp, ground); const g = K2.build(U, new T3.Group()); world.items.add(g);
    if (world.mirror) { free(world.mirror); world.mirror = null; }
    if (sp.pool) { const y = poolY(L), both = new T3.Group(); both.add(mirrorOf(solid, U, y), mirrorOf(g, U, y)); both.children.forEach(c => 0); world.mirror = both; root.add(both); }
  };
  world.replant();
  if (sp.pool) root.add(poolPlane(U, L, poolY(L)));
  world.dispose = () => { free(root); };
  return world;
}

A.HabitatArt = { PRESETS, PAL, WATERS, PATHS, FRAMES, fill, layout, terrain, build, FOV };
})();
