/* The creature engine: custom body shapes, colours, patterns, glow and add-on parts for the Fish Kit fish,
   plus the shrimp and squid kits wrapped so the tank can treat them like any other swimmer. */
(function () {
const A = window.AQ; if (!A || !A.FishKit) return;
const T3 = THREE, clamp = T3.MathUtils.clamp, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const NP = 12;

/* ---------------------------------------------------------------- the recipe of a creature */
const DEF = () => ({
  base: 'neontetra', name: '', len: 0, speed: 1, beat: 1, agility: 1, social: 'solo', depth: 'any',
  shape: { head: 1, length: 1, height: 1, width: 1, belly: 0, hump: 0, kink: 0, wave: 0, tail: 1, tailLen: 1, fins: 1, flow: 0, pect: 1, eyes: 1, torn: 0, oneEye: 0 },
  look: { hue: 0, sat: 1, light: 1, tint: '#ff5a3c', mix: 0, shine: 0, irid: 0, ghost: 0 },
  pattern: { type: 'none', color: '#10131c', amount: .9, scale: 1, soft: .25, seed: 1 },
  glow: { color: '#35ffd2', amount: 0, where: 'pattern', pulse: 0 },
  parts: [], fx: { ink: '', bubbles: 0, sparkle: 0, spark: '#ffe9a0' }
});
function fill(s) {
  const d = DEF(), o = Object.assign(d, JSON.parse(JSON.stringify(s || {})));
  const base = DEF(); for (const k of ['shape', 'look', 'pattern', 'glow', 'fx']) o[k] = Object.assign(base[k], o[k]);
  o.parts = (o.parts || []).map(p => Object.assign({}, PARTS[p.kind] ? PARTS[p.kind].def : {}, p)).filter(p => PARTS[p.kind]);
  return o;
}
const PATTERNS = ['none', 'spots', 'stripes', 'bars', 'patches', 'marble', 'scales', 'rings', 'fade', 'galaxy', 'circuit'];
const WHERE = ['pattern', 'line', 'belly', 'fins', 'body', 'dots', 'eyes'];

/* kind -> label, defaults, and which slider means what */
const P = (label, def) => ({ label, def: Object.assign({ n: 1, len: 1, size: 1, color: '#d8c8a0', glow: 0 }, def) });
const PARTS = {
  sail: P('Back sail', { n: 9, color: '#ff7a45' }), crest: P('Head crest', { n: 6, color: '#ff4d6d' }), tails: P('Extra tails', { n: 2, color: '#ff9a5a' }),
  streamers: P('Ribbons', { n: 4, color: '#ff86c4' }), wings: P('Wings', { n: 2, color: '#7fd6ff' }), frill: P('Neck frill', { n: 18, color: '#c9a0ff' }),
  spines: P('Needles', { n: 26, color: '#e9e2c8' }), barbs: P('Barbs', { n: 18, color: '#c7b48a' }), horns: P('Horns', { n: 2, color: '#efe6cf' }),
  barbels: P('Whiskers', { n: 4, color: '#e8d2b0' }), tentacles: P('Tentacles', { n: 8, color: '#e58aa8' }), antennae: P('Antennae', { n: 2, color: '#f0d0a0' }),
  lure: P('Lantern lure', { n: 1, color: '#9dffd8', glow: 1 }), orbs: P('Light organs', { n: 7, color: '#5fd8ff', glow: .8 }),
  eyes: P('Extra eyes', { n: 2, color: '#f2efe6' }), fangs: P('Fangs', { n: 8, color: '#f8f4e8' })
};

/* ---------------------------------------------------------------- body profile of a model (model space: +x head, y up) */
const profiles = new WeakMap();
function profileOf(asset) {
  let pr = profiles.get(asset); if (pr) return pr;
  const g = asset.hi, pa = g.attributes.position, fin = g.attributes._fin, snout = asset.swim.snout, len = asset.swim.length;
  const top = new Array(NP).fill(-1e9), bot = new Array(NP).fill(1e9), hw = new Array(NP).fill(0), eye = [0, 0, 0, 0];
  for (let i = 0; i < pa.count; i++) {
    const part = fin ? Math.round(fin.getX(i)) : 0, x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    if (part === 6 && z > 0) { eye[0] += x; eye[1] += y; eye[2] += z; eye[3]++; }
    if (part !== 0) continue;
    const k = clamp(Math.floor((snout - x) / len * NP), 0, NP - 1); top[k] = Math.max(top[k], y); bot[k] = Math.min(bot[k], y); hw[k] = Math.max(hw[k], Math.abs(z));
  }
  for (let k = 0; k < NP; k++) if (top[k] < -1e8) { let j = 1; while (j < NP) { const q = [k - j, k + j].find(i => i >= 0 && i < NP && top[i] > -1e8); if (q !== undefined) { top[k] = top[q]; bot[k] = bot[q]; hw[k] = hw[q]; break; } j++; } }
  let H = 0, W = 0, cy = 0; for (let k = 0; k < NP; k++) { H = Math.max(H, (top[k] - bot[k]) / 2); W = Math.max(W, hw[k]); }
  for (let k = 3; k < 8; k++) cy += (top[k] + bot[k]) / 10;
  const n = eye[3] || 1;
  pr = { snout, len, top, bot, hw, H: H || len * .12, W: W || len * .05, cy, eye: eye[3] ? [eye[0] / n, eye[1] / n, eye[2] / n] : [snout - len * .08, cy, len * .03] };
  profiles.set(asset, pr); return pr;
}
/* a plain spindle for creatures that have no fish profile */
function spindle(len) {
  const H = len * .12, W = len * .09, f = k => { const s = (k + .5) / NP; return .25 + .75 * Math.sin(Math.PI * clamp(s * .92 + .04, 0, 1)); };
  return { snout: len * .5, len, top: Array.from({ length: NP }, (_, k) => H * f(k)), bot: Array.from({ length: NP }, (_, k) => -H * f(k)), hw: Array.from({ length: NP }, (_, k) => W * f(k)), H, W, cy: 0, eye: [len * .38, H * .3, W * .8] };
}
/* a rough outline for shrimp and squid, whose bodies are not one fish-shaped mesh */
function outline(kit) {
  const squid = kit === 'squid', pr = spindle(1);
  pr.H = squid ? .085 : .08; pr.W = squid ? .09 : .055;
  const f = k => { const s = (k + .5) / NP; return squid ? (s < .34 ? .4 : Math.max(.15, Math.sin(Math.PI * clamp((s - .2) / .84, 0, 1)))) : .25 + .75 * Math.sin(Math.PI * clamp(s * .9 + .05, 0, 1)); };
  pr.top = Array.from({ length: NP }, (_, k) => pr.H * f(k)); pr.bot = pr.top.map(v => -v); pr.hw = Array.from({ length: NP }, (_, k) => pr.W * f(k));
  pr.eye = [.14, .02, pr.W * .6]; return pr;
}
function sample(pr, s) {
  const x = clamp(s * NP - .5, 0, NP - 1), i = Math.floor(x), j = Math.min(NP - 1, i + 1), f = x - i, L = a => a[i] + (a[j] - a[i]) * f;
  return { top: L(pr.top), bot: L(pr.bot), hw: L(pr.hw) };
}
/* the same shape change as the shader below, for placing parts and fin lines */
function shape(pr, sh, x, y, z, part, out) {
  const { snout, len, cy, H } = pr, s = (snout - x) / len;
  if (part === 6) { const e = pr.eye, sz = z < 0 ? -1 : 1; x = e[0] + (x - e[0]) * sh.eyes; y = e[1] + (y - e[1]) * sh.eyes; z = sz * e[2] + (z - sz * e[2]) * sh.eyes; }
  let ex = 0;
  if (part === 1 || part === 2) { const q = sample(pr, s); if (y > q.top) { ex = y - q.top; y = q.top; } else if (y < q.bot) { ex = y - q.bot; y = q.bot; } }
  const hw = 1 - smooth(.2, .46, s); if (hw > 0) { const hx = snout - .28 * len, k = 1 + (sh.head - 1) * hw; x = hx + (x - hx) * k; y = cy + (y - cy) * k; z *= k; }
  const body = smooth(0, .22, s) * (1 - .6 * smooth(.7, .96, s));
  y = cy + (y - cy) * (1 + (sh.height - 1) * body); z *= 1 + (sh.width - 1) * body;
  const mid = Math.exp(-Math.pow((s - .42) / .17, 2)), low = smooth(0, 1, (cy - y) / H);
  y -= sh.belly * mid * low * H; z *= 1 + sh.belly * .7 * mid * (1 - smooth(-.2, .8, (y - cy) / H));
  y += sh.hump * Math.exp(-Math.pow((s - .3) / .13, 2)) * smooth(-.1, .9, (y - cy) / H) * H;
  y += ex * sh.fins; x -= Math.abs(ex) * sh.flow * 1.4;
  const tw = smooth(.72, .93, s); if (tw > 0) { const px = snout - .72 * len; x += (x - px) * (sh.tailLen - 1) * tw; y = cy + (y - cy) * (1 + (sh.tail - 1) * tw); }
  y += sh.kink * len * .1 * Math.sin(s * 8.5) * smooth(.1, .45, s); z += sh.wave * len * .07 * Math.sin(s * 11 + 1);
  const xm = snout - .45 * len; x = xm + (x - xm) * sh.length;
  return out.set(x, y, z);
}

const V_HEAD = `
uniform vec4 uAq0,uAq1,uAq2,uAq3,uAqB;uniform vec3 uAqE;uniform vec4 uAqProf[${NP}];
varying vec3 vAqM;varying float vAqPart;
vec3 aqShape(vec3 p,float fp,vec3 piv){
  float len=uLen,snout=uSnout,cy=uAqB.x,H=uAqB.y,s=(snout-p.x)/len;float part=floor(fp+.5);
  if(part==6.){float sz=p.z<0.?-1.:1.;vec3 c=vec3(uAqE.xy,sz*uAqE.z);p=c+(p-c)*uAq3.y;}
  if(part==4.&&dot(piv,piv)>1e-10){p=piv+(p-piv)*uAq3.x;}
  float ex=0.;
  if(part==1.||part==2.){float x=clamp(s*${NP}.-.5,0.,${NP - 1}.);int i=int(floor(x));int j=i+1>${NP - 1}?${NP - 1}:i+1;vec4 q=mix(uAqProf[i],uAqProf[j],x-floor(x));
    if(p.y>q.x){ex=p.y-q.x;p.y=q.x;}else if(p.y<q.y){ex=p.y-q.y;p.y=q.y;}}
  float hw=1.-smoothstep(.2,.46,s);if(hw>0.){float hx=snout-.28*len,k=1.+(uAq0.x-1.)*hw;p=vec3(hx+(p.x-hx)*k,cy+(p.y-cy)*k,p.z*k);}
  float body=smoothstep(0.,.22,s)*(1.-.6*smoothstep(.7,.96,s));
  p.y=cy+(p.y-cy)*(1.+(uAq0.z-1.)*body);p.z*=1.+(uAq0.w-1.)*body;
  float md=(s-.42)/.17,mid=exp(-md*md),low=smoothstep(0.,1.,(cy-p.y)/H);
  p.y-=uAq1.x*mid*low*H;p.z*=1.+uAq1.x*.7*mid*(1.-smoothstep(-.2,.8,(p.y-cy)/H));
  float hd=(s-.3)/.13;p.y+=uAq1.y*exp(-hd*hd)*smoothstep(-.1,.9,(p.y-cy)/H)*H;
  p.y+=ex*uAq2.z;p.x-=abs(ex)*uAq2.w*1.4;
  float tw=smoothstep(.72,.93,s);if(tw>0.){float px=snout-.72*len;p.x+=(p.x-px)*(uAq2.y-1.)*tw;p.y=cy+(p.y-cy)*(1.+(uAq2.x-1.)*tw);}
  p.y+=uAq1.z*len*.1*sin(s*8.5)*smoothstep(.1,.45,s);p.z+=uAq1.w*len*.07*sin(s*11.+1.);
  float xm=snout-.45*len;p.x=xm+(p.x-xm)*uAq0.y;
  return p;
}
`;
const F_HEAD = `
uniform vec4 uAqL,uAqL2,uAqP,uAqG,uAqB,uAq3;uniform vec3 uAqTint,uAqPC,uAqGC;uniform float uAqT,uAqR;
varying vec3 vAqM;varying float vAqPart;float aqM_=0.,aqG_=0.;
float aqH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float aqN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(aqH(i),aqH(i+vec2(1,0)),f.x),mix(aqH(i+vec2(0,1)),aqH(i+vec2(1,1)),f.x),f.y);}
float aqF(vec2 p){return .55*aqN(p)+.3*aqN(p*2.13+7.)+.15*aqN(p*4.7+3.);}
float aqDot(vec2 p){vec2 i=floor(p),f=fract(p);float d=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),o=g+.18+.64*vec2(aqH(i+g),aqH(i+g+19.7));d=min(d,length(o-f)-.16*(aqH(i+g+41.)-.5));}return d;}
float aqPat(float t){
  float k=1./max(uAqP.z,.15),sf=uAqP.w*.35+.02,seed=uAqL2.z;vec2 q=vec2(vAqM.x*uAqR*.5,vAqM.y)+seed*3.17;
  if(t<.5)return 0.;
  if(t<1.5)return 1.-smoothstep(.3-sf,.3+sf,aqDot(q*3.*k));
  if(t<2.5)return smoothstep(-sf*3.,sf*3.,sin((vAqM.y+.16*aqN(q*3.))*10.*k));
  if(t<3.5)return smoothstep(-sf*3.,sf*3.,sin((q.x+.22*aqN(q*2.))*7.5*k)-.15);
  if(t<4.5)return smoothstep(.52-sf*.4,.52+sf*.4,aqF(q*1.7*k));
  if(t<5.5)return 1.-smoothstep(.015,.05+sf*.5,abs(aqF(q*2.2*k+aqF(q*3.5)*1.6)-.5));
  if(t<6.5){vec2 g=q*7.*k;float r=mod(floor(g.y),2.);g.x+=r*.5;vec2 f=fract(g)-vec2(.5,.5);return smoothstep(.36-sf*.3,.5+sf*.2,length(f*vec2(1.,1.15)));}
  if(t<7.5){float d=aqDot(q*2.6*k);return (1.-smoothstep(.34,.34+sf,d))*smoothstep(.16-sf,.16+sf,d);}
  if(t<8.5)return smoothstep(.5-sf*1.6,.5+sf*1.6,vAqM.x+.12*(aqN(q*4.)-.5)-(uAqP.z-1.)*.3);
  if(t<9.5){float st=1.-smoothstep(.06,.12+sf*.3,aqDot(q*8.*k));return clamp(st+.55*smoothstep(.5,.8,aqF(q*1.8*k)),0.,1.);}
  vec2 g=q*5.*k,c=floor(g),f=fract(g);float h=aqH(c+seed),ln=h<.5?abs(f.y-.5):abs(f.x-.5),nd=length(f-.5);return clamp((1.-smoothstep(.04,.08+sf*.2,ln))+(h>.72?1.-smoothstep(.14,.2,nd):0.),0.,1.);
}
vec3 aqHue(vec3 c,float a){const vec3 k=vec3(.57735);float cs=cos(a),sn=sin(a);return c*cs+cross(k,c)*sn+k*dot(k,c)*(1.-cs);}
`;
const F_COLOR = `
{vec3 c=diffuseColor.rgb;if(abs(uAqL.x)>.001)c=max(aqHue(c,uAqL.x*6.2831853),0.);
float lm=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(lm),c,uAqL.y),0.)*uAqL.z;
c=mix(c,uAqTint*(lm*1.7+.08),uAqL.w);
float part=floor(vAqPart+.5);
aqM_=aqPat(uAqP.x);if(part!=6.)c=mix(c,uAqPC*(.35+.65*clamp(lm*1.8,0.,1.)),aqM_*uAqP.y);
float w=uAqG.y;
if(w<.5)aqG_=uAqP.x>.5?aqM_:1.-smoothstep(.06,.17,abs(vAqM.y-.05));
else if(w<1.5)aqG_=(1.-smoothstep(.05,.16,abs(vAqM.y-.05)))*smoothstep(.1,.2,vAqM.x)*(1.-smoothstep(.82,.94,vAqM.x));
else if(w<2.5)aqG_=1.-smoothstep(-.75,-.15,vAqM.y);
else if(w<3.5)aqG_=(part==1.||part==2.||part==4.)?1.:0.;
else if(w<4.5)aqG_=.55;
else if(w<5.5)aqG_=1.-smoothstep(.14,.24,aqDot(vec2(vAqM.x*uAqR*.5,vAqM.y)*4.2));
else aqG_=part==6.?1.6:0.;
if(uAq3.z>.001&&(part==1.||part==2.||part==4.)){vec2 tq=vec2(vAqM.x*uAqR*.5,vAqM.y);if(aqN(tq*9.)*.65+aqN(tq*23.)*.35<uAq3.z*.62&&abs(vAqM.y)>.55)discard;}
if(uAq3.w>.5&&part==6.&&vAqM.z<0.)discard;
diffuseColor.rgb=c;diffuseColor.a*=1.-uAqL2.w*.8;}
`;
const F_EMIT = `
{float pl=1.-uAqG.z*(.5+.5*sin(uAqT*3.2-vAqM.x*6.));totalEmissiveRadiance+=uAqGC*aqG_*uAqG.x*2.1*pl;
if(uAqL2.y>.001){float fr=1.-abs(dot(normalize(normal),normalize(vViewPosition)));vec3 ir=.5+.5*cos(6.2831853*(fr*1.4+vAqM.x*.9+vAqM.y*.25+uAqT*.06+vec3(0.,.33,.67)));totalEmissiveRadiance+=ir*uAqL2.y*(.1+.75*fr*fr)*(.35+diffuseColor.rgb);}}
`;

const col = (v, fallback) => new T3.Color(v || fallback || '#ffffff');
function uniformsFor(pr) {
  const u = { uAq0: new T3.Vector4(), uAq1: new T3.Vector4(), uAq2: new T3.Vector4(), uAq3: new T3.Vector4(), uAqB: new T3.Vector4(pr.cy, pr.H, pr.W, 0), uAqE: new T3.Vector3(...pr.eye), uAqProf: Array.from({ length: NP }, (_, k) => new T3.Vector4(pr.top[k], pr.bot[k], pr.hw[k], 0)),
    uAqL: new T3.Vector4(), uAqL2: new T3.Vector4(), uAqP: new T3.Vector4(), uAqG: new T3.Vector4(), uAqTint: new T3.Color(), uAqPC: new T3.Color(), uAqGC: new T3.Color(), uAqT: 0, uAqR: pr.len / pr.H, uAqPulse: 0 };
  const o = {}; for (const k in u) o[k] = { value: u[k] }; return o;
}
function setUniforms(u, sp) {
  const s = sp.shape, l = sp.look, p = sp.pattern, g = sp.glow;
  u.uAq0.value.set(s.head, s.length, s.height, s.width); u.uAq1.value.set(s.belly, s.hump, s.kink, s.wave); u.uAq2.value.set(s.tail, s.tailLen, s.fins, s.flow); u.uAq3.value.set(s.pect, s.eyes, s.torn, s.oneEye ? 1 : 0);
  u.uAqL.value.set(l.hue, l.sat, l.light, l.mix); u.uAqL2.value.set(l.shine, l.irid, p.seed % 10, l.ghost); u.uAqTint.value.copy(col(l.tint));
  u.uAqP.value.set(Math.max(0, PATTERNS.indexOf(p.type)), p.amount, p.scale, p.soft); u.uAqPC.value.copy(col(p.color));
  u.uAqG.value.set(g.amount, Math.max(0, WHERE.indexOf(g.where)), g.pulse, 0); u.uAqGC.value.copy(col(g.color));
}

/* ---------------------------------------------------------------- dressing a fish body */
function dressBody(actor, u) {
  const lod = actor.mesh.root.children[0], mats = new Set(); lod.levels.forEach(l => mats.add(l.object.material));
  for (const m of mats) {
    const obc = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
    m.onBeforeCompile = function (sh, r) {
      obc.call(m, sh, r); Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('void main() {', V_HEAD + '\nvoid main() {').replace('vec3 transformed = fishP;',
        'vec3 aqPv=vec3(_piv.x,_piv.z,-_piv.y);vec3 transformed = fishP + aqShape(position,_fin.x,aqPv) - position;\nvAqM=vec3((uSnout-position.x)/uLen,(position.y-uAqB.x)/uAqB.y,position.z/uAqB.z);vAqPart=_fin.x;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + F_HEAD).replace('#include <color_fragment>', '#include <color_fragment>\n' + F_COLOR)
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=max(metalnessFactor,uAqL2.x*.9);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=1.-uAqL2.x*.7;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + F_EMIT);
    };
    m.customProgramCacheKey = () => key + '|aqcf'; m.needsUpdate = true;
  }
  return mats;
}

/* ---------------------------------------------------------------- add-on parts */
const V = (x, y, z) => new T3.Vector3(x, y, z);
function partMat(swimU, u, see) {
  const m = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .08, side: T3.DoubleSide, transparent: !!see, opacity: see ? .82 : 1, depthWrite: !see });
  const K = window.AQFishKit;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, swimU || {}, { uAqT: u.uAqT, uAqPulse: u.uAqPulse });
    const decl = 'attribute vec3 aOff,aWave;attribute float aGlow;uniform float uAqT;varying float vAqGlow;\n';
    const wave = 'vec3 aqW=vec3(0.,sin(uAqT*2.6+aWave.z-aWave.y*5.)*.6,sin(uAqT*3.1+aWave.z*1.7-aWave.y*6.))*aWave.x*aWave.y;vAqGlow=aGlow;';
    sh.vertexShader = swimU
      ? sh.vertexShader.replace('#include <common>', '#include <common>\n' + K.SWIM_HEAD + decl).replace('#include <beginnormal_vertex>', K.SWIM_BODY).replace('#include <begin_vertex>', wave + '\nvec3 transformed=fishP+aOff+aqW;')
      : sh.vertexShader.replace('#include <common>', '#include <common>\n' + decl).replace('#include <begin_vertex>', wave + '\nvec3 transformed=position+aOff+aqW;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAqGlow;uniform float uAqT,uAqPulse;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vAqGlow*2.4*(1.-uAqPulse*(.5+.5*sin(uAqT*3.2)));');
  };
  m.customProgramCacheKey = () => 'aqpart' + (swimU ? 's' : 'p') + (see ? 't' : '');
  return m;
}
function buildParts(pr, sh, list) {
  const mk = () => ({ pos: [], fin: [], rest: [], col: [], glow: [], wave: [], idx: [] }), solid = mk(), see = mk();
  const { len: L, H, snout } = pr, tmp = V();
  /* a point on the skin: s = 0 nose .. 1 tail, ang = 0 top, PI belly, +-PI/2 flanks */
  function skin(s, ang) {
    const q = sample(pr, s), cy = (q.top + q.bot) / 2, ry = (q.top - q.bot) / 2;
    const rest = V(snout - s * L, cy + ry * Math.cos(ang) * .94, q.hw * Math.sin(ang) * .94);
    return { rest, at: shape(pr, sh, rest.x, rest.y, rest.z, 0, V()), n: V(0, Math.cos(ang), Math.sin(ang)) };
  }
  const minX = snout - 1.12 * L, maxX = snout + .02 * L;
  function vert(b, anchor, off, color, glow, amp, t, ph) {
    const p = tmp.copy(anchor.at).add(off);
    b.pos.push(p.x, p.y, p.z); b.rest.push(clamp(anchor.rest.x + off.x, minX, maxX), anchor.rest.y, anchor.rest.z); b.col.push(color.r, color.g, color.b); b.glow.push(glow); b.wave.push(amp, t, ph);
    return b.pos.length / 3 - 1;
  }
  /* tapering round limb along points (offsets from its anchor) */
  function tube(an, pts, r0, r1, c0, c1, glow, amp = 0, ph = 0, sides = 5) {
    const b = solid, n = pts.length, rings = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), d = V().subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(), a = Math.abs(d.y) < .9 ? V(0, 1, 0) : V(1, 0, 0), u = V().crossVectors(d, a).normalize(), v = V().crossVectors(d, u);
      const r = r0 + (r1 - r0) * t, c = c0.clone().lerp(c1, t), ring = [];
      for (let k = 0; k < sides; k++) { const q = k / sides * Math.PI * 2; ring.push(vert(b, an, pts[i].clone().addScaledVector(u, Math.cos(q) * r).addScaledVector(v, Math.sin(q) * r), c, glow, amp, t, ph)); }
      rings.push(ring);
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) { const a = rings[i][k], c = rings[i][(k + 1) % sides], d = rings[i + 1][k], e = rings[i + 1][(k + 1) % sides]; b.idx.push(a, d, c, c, d, e); }
  }
  /* thin membrane between a root line and an edge line; each entry = [anchor, offsetAtRoot, offsetAtTip] */
  function web(strips, c0, c1, glow, amp = 0, ph = 0, rays = true, closed = false) {
    const M = 5, grid = strips.map(([an, a, z]) => { const col_ = []; for (let j = 0; j <= M; j++) { const t = j / M; col_.push(vert(see, an, a.clone().lerp(z, t), c0.clone().lerp(c1, t), glow * (.4 + .6 * t), amp, t, ph)); } return col_; });
    const n = grid.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < M; j++) { const g = grid[i], q = grid[(i + 1) % n]; see.idx.push(g[j], q[j], g[j + 1], g[j + 1], q[j], q[j + 1]); }
    if (rays) for (const [an, a, z] of strips) tube(an, [a, a.clone().lerp(z, .5), z.clone()], H * .022, H * .006, c0, c1, glow, amp, ph, 3);
  }
  function ball(an, off, r, color, glow, amp = 0) {
    const b = solid, U = 8, W = 6, rows = [];
    for (let j = 0; j <= W; j++) { const th = j / W * Math.PI, row = []; for (let i = 0; i < U; i++) { const ph = i / U * Math.PI * 2; row.push(vert(b, an, V(off.x + r * Math.sin(th) * Math.cos(ph), off.y + r * Math.cos(th), off.z + r * Math.sin(th) * Math.sin(ph)), color, glow, amp, 1, 0)); } rows.push(row); }
    for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const a = rows[j][i], c = rows[j][(i + 1) % U], d = rows[j + 1][i], e = rows[j + 1][(i + 1) % U]; b.idx.push(a, c, d, c, e, d); }
  }
  const path = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
  const rnd = (i, k) => { const x = Math.sin(i * 91.7 + k * 13.3) * 43758.5; return x - Math.floor(x); };

  for (const part of list) {
    const kind = part.kind, n = Math.max(1, Math.round(part.n)), ln = part.len, sz = part.size, c = col(part.color), dark = c.clone().multiplyScalar(.55), lite = c.clone().lerp(col('#ffffff'), .45), glow = part.glow;
    if (kind === 'spines') for (let i = 0; i < n; i++) {
      const s = .1 + .72 * (i + .5) / n, ang = (rnd(i, 1) - .5) * 3.6, a = skin(s, ang), d = a.n.clone().add(V(-.55, 0, 0)).normalize(), l = H * .85 * ln * (.6 + .6 * rnd(i, 2));
      tube(a, [V(0, 0, 0), d.clone().multiplyScalar(l * .55), d.clone().multiplyScalar(l)], H * .055 * sz, H * .002, dark, lite, glow, 0, 0, 4);
    }
    else if (kind === 'barbs') for (let i = 0; i < n; i++) {
      const s = .18 + .65 * (i >> 1) / Math.max(1, (n >> 1)), ang = (i % 2 ? 1 : -1) * (1.25 + .35 * Math.sin(i)), a = skin(s, ang), l = H * .42 * ln;
      tube(a, [V(0, 0, 0), a.n.clone().multiplyScalar(l * .75), a.n.clone().multiplyScalar(l).add(V(-l * .55, 0, 0)), a.n.clone().multiplyScalar(l * .6).add(V(-l * .95, 0, 0))], H * .075 * sz, H * .004, c, dark, glow, 0, 0, 4);
    }
    else if (kind === 'horns') for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, row = i >> 1, a = skin(.1 + row * .07, side * .55), l = H * 1.15 * ln * (1 - row * .18);
      tube(a, path(6, t => V(-l * .8 * t * t + l * .15 * t, l * Math.sin(t * 2), side * l * .45 * t)), H * .15 * sz, H * .004, dark, lite, glow, 0, 0, 6);
    }
    else if (kind === 'barbels') for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, row = i >> 1, a = skin(.035 + row * .03, Math.PI - side * (.55 + row * .25)), l = L * .3 * ln * (1 - row * .12);
      tube(a, path(8, t => V(-l * .75 * t, -l * .55 * Math.sin(t * 1.8) * (.6 + .4 * t), side * l * .35 * t)), H * .045 * sz, H * .008, c, lite, glow, L * .035, i * 1.7, 4);
    }
    else if (kind === 'antennae') for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, row = i >> 1, a = skin(.07 + row * .03, side * (.45 + row * .2)), l = L * .55 * ln;
      tube(a, path(12, t => V(l * (.6 * t - 1.25 * t * t), l * .5 * Math.sin(t * 2.4), side * l * .32 * t)), H * .032 * sz, H * .006, c, lite, glow, L * .04, i * 2.1, 3);
    }
    else if (kind === 'tentacles') for (let i = 0; i < n; i++) {
      const f = n === 1 ? .5 : i / (n - 1), ang = Math.PI + (f - .5) * 2.4, a = skin(.14 + .13 * rnd(i, 3), ang), l = L * .75 * ln * (.65 + .5 * rnd(i, 4)), spread = (f - .5) * 2;
      tube(a, path(12, t => V(-l * .85 * t - l * .05 * Math.sin(t * 6 + i), -l * .42 * Math.sin(t * 2.1) * (.7 + .5 * rnd(i, 5)), spread * l * .22 * t + l * .04 * Math.sin(t * 8 + i * 2) * t)), H * .14 * sz, H * .012, c, lite, glow, L * .07, i * .9);
    }
    else if (kind === 'lure') for (let i = 0; i < n; i++) {
      const a = skin(.13 + i * .07, (i % 2 ? 1 : -1) * .12 * i), l = L * .42 * ln * (1 - i * .15);
      const pts = path(9, t => V(l * .95 * Math.sin(t * 1.9) * t, l * .75 * Math.sin(t * 2.3), 0));
      tube(a, pts, H * .045 * sz, H * .018, dark, dark, 0, L * .02, i, 4);
      ball(a, pts[8], H * .17 * sz, lite, Math.max(.5, glow) * 1.6, L * .02);
    }
    else if (kind === 'orbs') for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
      const s = .14 + .68 * (i + .5) / n, a = skin(s, side * 2.05);
      ball(a, V(0, 0, side * H * .02), H * .075 * sz * (1 - .35 * s), c, Math.max(.35, glow) * 1.4);
    }
    else if (kind === 'eyes') for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, row = i >> 1, a = skin(.09 + .065 * row, side * (.95 - .4 * (row % 2))), r = H * .14 * sz * (1 - row * .1), o = V(0, side * 0, side * r * .35);
      ball(a, o, r, c, glow * .3); ball(a, o.clone().add(V(r * .25, 0, side * r * .72)), r * .5, col('#0a0a0c'), 0);
    }
    else if (kind === 'fangs') for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, row = i >> 1, up = row % 2, a = skin(.015 + .022 * (row >> 1), up ? side * 2.45 : side * 2.75), l = H * .3 * ln * (1 - row * .08);
      tube(a, [V(0, 0, 0), V(l * .25, (up ? -1 : .9) * l * .65, side * l * .25), V(l * .15, (up ? -1 : 1) * l * 1.15, side * l * .2)], H * .05 * sz, H * .002, c, lite, glow, 0, 0, 4);
    }
    else if (kind === 'sail' || kind === 'crest') {
      const crest = kind === 'crest', s0 = crest ? .05 : .2, s1 = crest ? .27 : .72, strips = [];
      for (let i = 0; i < n + 1; i++) {
        const t = i / n, a = skin(s0 + (s1 - s0) * t, 0), hgt = H * (crest ? .95 : 1.35) * ln * (.35 + .65 * Math.sin(Math.PI * (t * .82 + .08))) * (i % 2 ? .82 : 1);
        strips.push([a, V(0, -H * .05, 0), V(-hgt * .6, hgt, 0)]);
      }
      web(strips, c, lite, glow, L * .018 * ln, 0);
    }
    else if (kind === 'tails') for (let i = 0; i < n; i++) {
      const spread = n === 1 ? 0 : (i / (n - 1) - .5) * 2, a = skin(.84, Math.PI / 2 * spread), l = L * .34 * ln, strips = [];
      for (let k = 0; k < 7; k++) { const t = k / 6 - .5, ang = t * 1.5 * sz, r = l * (.75 + .25 * Math.abs(t) * 2); strips.push([a, V(0, t * H * .25, 0), V(-Math.cos(ang) * r, Math.sin(ang) * r + spread * l * .12, spread * l * .42)]); }
      web(strips, c, lite, glow, L * .05, i * 1.9);
    }
    else if (kind === 'streamers') for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, row = i >> 1, a = skin(.35 + .2 * row, Math.PI - side * (.5 + .35 * row)), l = L * .85 * ln * (1 - row * .1), w = H * .22 * sz, N = 12, strips = [];
      const dummy = [];
      for (let k = 0; k <= N; k++) { const t = k / N; dummy.push(V(-l * t, -l * .22 * t + l * .06 * Math.sin(t * 7 + i), side * l * .14 * t)); }
      /* a ribbon waves along its length, so the two edges share the wave position */
      const A_ = [], B_ = [];
      for (let k = 0; k <= N; k++) { const t = k / N, ww = w * (1 - .75 * t); A_.push(vert(see, a, dummy[k].clone().add(V(0, ww, 0)), c, glow, L * .11, t, i * 1.3)); B_.push(vert(see, a, dummy[k].clone().add(V(0, -ww, 0)), lite, glow, L * .11, t, i * 1.3)); }
      for (let k = 0; k < N; k++) see.idx.push(A_[k], B_[k], A_[k + 1], A_[k + 1], B_[k], B_[k + 1]);
    }
    else if (kind === 'wings') for (const side of [-1, 1]) {
      const a = skin(.3, side * 1.45), l = L * .48 * ln, strips = [];
      for (let k = 0; k < 8; k++) { const t = k / 7, r = l * (1 - .6 * t) * (k % 2 ? .86 : 1); strips.push([a, V(-L * .22 * t, 0, 0), V(-L * .22 * t - r * (.15 + .8 * t), r * .38 * (1 - t), side * r * .95 * sz)]); }
      web(strips, c, lite, glow, L * .09, 0);
    }
    else if (kind === 'frill') {
      const strips = [];
      for (let i = 0; i < n; i++) { const ang = i / n * Math.PI * 2, a = skin(.25, ang), l = H * .8 * ln * (i % 2 ? .65 : 1); strips.push([a, a.n.clone().multiplyScalar(-H * .04), a.n.clone().multiplyScalar(l).add(V(-l * .75, 0, 0))]); }
      web(strips, c, lite, glow, L * .015, 0, true, true);
    }
  }
  const finish = b => {
    if (!b.idx.length) return null;
    const g = new T3.BufferGeometry(), f32 = (a, k) => new T3.Float32BufferAttribute(a, k);
    g.setAttribute('position', f32(b.pos, 3)); g.setIndex(b.idx); g.computeVertexNormals();
    const off = new Float32Array(b.pos.length); for (let i = 0; i < off.length; i++) off[i] = b.pos[i] - b.rest[i];
    g.setAttribute('position', f32(b.rest, 3)); g.setAttribute('aOff', new T3.BufferAttribute(off, 3)); g.setAttribute('color', f32(b.col, 3)); g.setAttribute('aGlow', f32(b.glow, 1)); g.setAttribute('aWave', f32(b.wave, 3));
    return g;
  };
  return { solid: finish(solid), see: finish(see) };
}
function attach(host, pr, sh, sp, swimU, u) {
  const geo = buildParts(pr, sh, sp.parts), out = [];
  for (const [g, see] of [[geo.solid, false], [geo.see, true]]) {
    if (!g) continue;
    const m = new T3.Mesh(g, partMat(swimU, u, see)); m.userData.aqPart = true; m.frustumCulled = false; host.add(m); out.push(m);
  }
  return out;
}

/* give a freshly made actor its custom look; returns nothing, but leaves actor.aqRestyle for live editing */
function dress(actor, spec) {
  const sp = fill(spec), critter = !!actor.isCritter;
  const pr = critter ? outline(actor.def.kit) : profileOf(window.AQFishKit.photoAsset(spec.base));
  const u = uniformsFor(pr), host = critter ? actor.partsHost : actor.mesh.root.children[0];
  let parts = [], partsKey = null, cur = sp;
  const mats = critter ? null : dressBody(actor, u);
  const restyle = next => {
    cur = fill(next); setUniforms(u, cur);
    const key = JSON.stringify([cur.parts, cur.shape]);
    if (key !== partsKey) {
      partsKey = key; actor._tips = null; for (const m of parts) { host.remove(m); m.geometry.dispose(); m.material.dispose(); }
      parts = attach(host, pr, critter ? fill({}).shape : cur.shape, cur, critter ? null : actor.mesh.uniforms, u);
    }
    if (critter) actor.tune(cur);
    else {
      const ghost = cur.look.ghost > .01;
      for (const m of mats) if (ghost !== !!m._aqGhost) { m._aqGhost = ghost; m.transparent = ghost; m.alphaTest = ghost ? .05 : .5; m.needsUpdate = true; }
      actor.mesh.root.traverse(o => { if (o.isMesh && !o.userData.aqPart) o.frustumCulled = false; });
    }
    actor._aqBeat = cur.beat; actor._aqFx = cur.fx;
  };
  actor.aqRestyle = restyle;
  actor.aqTick = t => { u.uAqT.value = t; u.uAqPulse.value = cur.glow.pulse; };
  if (!critter) actor.aqShape = (x, y, z, part, out) => shape(pr, cur.shape, x, y, z, part, out);
  const dispose = actor.dispose.bind(actor);
  actor.dispose = () => { for (const m of parts) { m.geometry.dispose(); } dispose(); };
  restyle(sp);
}

/* ---------------------------------------------------------------- shrimp and squid */
const CRITTERS = {
  shrimp_redbee: { kit: 'shrimp', kid: 'redbee', label: 'Red bee shrimp', natural: .026, len: 3, kind: 'crawler', group: 8 },
  shrimp_tenaga: { kit: 'shrimp', kid: 'tenaga', label: 'Long-arm river prawn', natural: .07, len: 9, kind: 'crawler', group: 2 },
  squid_aori: { kit: 'squid', kid: 'aori', label: 'Bigfin reef squid', natural: .46, len: 30, kind: 'swimmer', group: 3 },
  squid_kouika: { kit: 'squid', kid: 'kouika', label: 'Golden cuttlefish', natural: .28, len: 22, kind: 'swimmer', group: 1 }
};
let shrimpMod = null, squidMod = null;
const load = file => import(new URL('assets/' + file, document.baseURI).href);
class Critter {
  constructor(def, lengthCm) {
    this.isCritter = true; this.def = def; this.length = lengthCm / 100; this.time = Math.random() * 20; this.mode = '';
    this.object = new T3.Group(); this.body = new T3.Group(); this.object.add(this.body); this.mesh = { root: this.body };
    this.stretch = new T3.Group(); this.body.add(this.stretch); this.pin = new T3.Group(); this.stretch.add(this.pin);
    this.body.scale.setScalar(this.length / def.natural);
    /* parts use the fish convention (+x forward, unit length) */
    this.partsHost = new T3.Group(); this.partsHost.rotation.y = -Math.PI / 2; this.partsHost.scale.setScalar(def.natural * (def.kit === 'squid' ? .8 : .85)); this.stretch.add(this.partsHost);
    this.mats = [];
  }
  adopt(root) { this.pin.add(root); root.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; for (const m of [].concat(o.material)) if (!this.mats.includes(m)) this.mats.push(m); }); }
  tune(sp) {
    const s = sp.shape, l = sp.look, g = sp.glow;
    this.stretch.scale.set(s.width * (1 + s.belly * .3), s.height, s.length);
    const tint = col('#ffffff').lerp(col(l.tint), l.mix).multiplyScalar(l.light);
    for (const m of this.mats) {
      if (m.color) { if (!m._aqBase) m._aqBase = m.color.clone(); m.color.copy(m._aqBase).multiply(tint); }
      if (m.emissive) { m.emissive.copy(col(g.color)); m.emissiveIntensity = g.amount * .7; }
      const ghost = l.ghost > .01; if (ghost || m._aqGhost) { if (m._aqOp === undefined) m._aqOp = [m.transparent, m.opacity]; m._aqGhost = ghost; m.transparent = ghost || m._aqOp[0]; m.opacity = ghost ? 1 - l.ghost * .8 : m._aqOp[1]; m.needsUpdate = true; }
    }
  }
  setDetail(d) { if (this.shrimp) this.shrimp.setDetail(d === 'low' ? 'low' : 'high'); }
  setMotion(m) { this.motion = m; }
  get currentSpeed() { return 0; }
  update(dt) {
    this.time += dt;
    const speed = this.drive ? this.drive.speed : .05, moving = speed > this.length * .12;
    if (this.shrimp) {
      const want = moving ? 'walk' : 'graze'; if (want !== this.mode) { this.mode = want; this.shrimp.setMotion(want); }
      const o = this.shrimp.body.object, keep = o.parent;
      o.parent = null; this.shrimp.update(dt); o.parent = keep;          /* the kit thinks it walks a world of its own */
      const a = -Math.PI / 2 - this.shrimp.body.heading; this.pin.rotation.y = a;
      this.pin.position.set(-o.position.x, 0, -o.position.z).applyAxisAngle(T3.Object3D.DEFAULT_UP, a); this.pin.position.y = -this.def.natural * .1;
    } else if (this.squid) {
      const want = moving ? 'forward' : 'hover'; if (want !== this.mode) { this.mode = want; this.squid.setMotion(want); }
      const s = this.squid.squid, r = s.root;
      this.squid.brain.update(dt); r.position.set(0, 0, 0); r.rotation.set(0, 0, 0); s.update(dt);
    }
  }
  dispose() { this.object.removeFromParent(); if (this.squid) this.squid.dispose(); if (this.shrimp) this.shrimp.dispose(); }
}
async function makeCritter(id, lengthCm) {
  const def = CRITTERS[id], c = new Critter(def, lengthCm);
  if (def.kit === 'shrimp') {
    shrimpMod = shrimpMod || await load('shrimp-kit.js');
    c.shrimp = await shrimpMod.createShrimp(def.kid, { folder: 'assets/', floorY: 0, range: .35 });
    c.adopt(c.shrimp.object);
  } else {
    squidMod = squidMod || await load('squid-kit.js');
    await squidMod.loadSquids('assets', [def.kid]);
    c.squid = squidMod.createSquid(def.kid, { floorY: -1, home: V(0, 0, 0) });
    c.adopt(c.squid.squid.root);
  }
  for (let i = 0; i < 3; i++) c.update(1 / 60);
  return c;
}
for (const id in CRITTERS) A.FishKit.factory[id] = len => makeCritter(id, len);

A.Critters = { DEF, fill, dress, PARTS, PATTERNS, WHERE, CRITTERS };
})();
