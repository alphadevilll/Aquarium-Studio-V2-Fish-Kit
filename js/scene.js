/* Aquarium Studio renderer: tank (glass/frame/lid/stand/substrate/backdrop), water look, volumetric rays, particles, environment, decor, camera.
   Uses three.js r128 globals. Units are cm. */
(function () {
const A = window.AQ, T3 = THREE, C = T3.Color, V3 = T3.Vector3, clamp = A.clamp, TAU = Math.PI * 2;
const rr = (a, b) => a + (b - a) * Math.random();
const SKIN = (v) => new C(v);

/* ---------- shader patches: caustics, plant sway, fish wag ---------- */
const U = { uSat: { value: 1.3 }, uDet: { value: 1 }, uT: { value: 0 }, uCc: { value: new C(1, 1, 1) }, uCi: { value: 1 }, uTop: { value: 55 }, uSc: { value: .085 }, uSw: { value: 1 } };
const CAUS = 'float caus(vec2 p){vec2 a=p*uSc;float s=0.;for(int i=0;i<3;i++){a+=vec2(sin(a.y*1.7+uT*.55),cos(a.x*1.5-uT*.45))*.55;s+=abs(sin(a.x*2.1)+sin(a.y*2.3));}return pow(clamp(1.-s*.3,0.,1.),3.)*3.;}\n';
const CF = '{float cu=max(dot(normalize(normal),normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)),0.)*.75+.25;float dp=clamp(1.-(uTop-vW.y)/uTop*.85,0.,1.);gl_FragColor.rgb+=uCc*uCi*caus(vW.xz)*cu*dp*.32;}\n';
const CB = '{float dp=clamp(1.-(uTop-vW.y)/uTop*.85,0.,1.);gl_FragColor.rgb+=uCc*uCi*caus(vW.xz)*dp*.2;}\n';
const SW = '\nfloat hh=clamp(position.y/uH,0.,1.);hh*=hh;float ph=modelMatrix[3].x*.11+modelMatrix[3].z*.17+position.x*.25;transformed.x+=sin(uT*1.1+ph+position.y*.07)*uA*uSw*hh;vec3 gd=normalize((vec4(0.,-1.,0.,0.)*modelMatrix).xyz);gd.y=0.;transformed+=gd*uDr*uH*hh*.5;transformed.z+=cos(uT*.85+ph*1.3+position.y*.06)*uA*uSw*.7*hh;\n';
const WG = '\nfloat tl=clamp(.5-uDir*position.z/uL,0.,1.);transformed.x+=sin(uPh-uDir*position.z*6./uL)*uW*uL*tl*tl;\n';
/** patch a material. sw=[height, amplitude] makes it sway; wag=true gives it a tail wag (uniform uL/uW/uPh set by the caller via m.userData.u) */

const NOISE = 'float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}'
;
/* kind: 1 rock, 2 coral, 3 plant, 4 wood. Sets diffuseColor + a height field for bump. */
const DETF = [null,
 'float fa=fbm3(vO*.07),fb=fbm3(vO*.35),fc=n3(vO*1.6);float str=sin(vO.y*.55+fa*6.)*.5+.5;float crk=smoothstep(.07,.0,abs(fb-.5)-.02);H=fa*1.4+fb*.6+fc*.08+str*.25-crk*.35;diffuseColor.rgb*=.62+.7*fb+.14*str;diffuseColor.rgb*=1.-.3*crk;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.1,1.05,.9),smoothstep(.45,.7,fa));float up=smoothstep(.55,.9,vON.y);float lich=smoothstep(.55,.72,fbm3(vO*.25+3.))*up;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.2,.05)*(.8+fc),lich*.75);diffuseColor.rgb+=(fc-.5)*.07;rgh=.9-lich*.1;',
 'vec3 pq=vO*.75;float id=h3(floor(pq));float dc=1.-smoothstep(.2,.8,n3(pq));float dome=1.-smoothstep(0.,.62,dc);float f2=fbm3(vO*.12);H=dome*1.1+fbm3(vO*1.7)*.25;float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(vec3(lum),diffuseColor.rgb,1.55);diffuseColor.rgb*=.78+.5*f2+.22*dome;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+vec3(.05),smoothstep(.55,.0,dc)*.35*(.6+id*.8));diffuseColor.rgb*=.9+.2*id;rgh=.55;sss=.3;',
 'float st=fbm3(vec3(vO.x*1.4,vO.y*.07,vO.z*1.4));float vein=abs(sin(vO.x*2.2+vO.z*2.2+st*3.))*.5;H=st*.9+vein*.3;diffuseColor.rgb*=.72+.6*st;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.1,1.08,.8),smoothstep(.55,.9,fbm3(vO*.1+5.)));diffuseColor.rgb*=1.-.25*vein;diffuseColor.rgb=pow(diffuseColor.rgb,vec3(1.18));rgh=.5;sss=.25;',
 'float gr=fbm3(vec3(vO.x*.5,vO.y*.06,vO.z*.5)*vec3(3.,1.,3.));float rid=sin(gr*10.+vO.y*.25)*.5+.5;H=gr*1.1+rid*.25+fbm3(vO*.9)*.1;diffuseColor.rgb*=.6+.8*gr;diffuseColor.rgb*=1.-.3*rid;float up=smoothstep(.6,.95,vON.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.08,.24,.06)*(.7+fbm3(vO*.6)),up*smoothstep(.4,.65,fbm3(vO*.2))*.7);rgh=.85;'];
function detFrag(k) { return '{float H=0.,rgh=.8,sss=0.;float lod=1.-smoothstep(200.,520.,length(vViewPosition));if(uDet>.5&&lod>.002){vec3 d0=diffuseColor.rgb;' + DETF[k] + 'diffuseColor.rgb=mix(d0,diffuseColor.rgb,lod);H*=lod;rgh=mix(.8,rgh,lod);sss*=lod;}detH=H;detR=rgh;detS=sss;}'; }
function patch(m, sw, wag, det, trans) {
  const nm = m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.isMeshPhongMaterial;
  const uu = {}; if (sw) { uu.uH = { value: sw[0] }; uu.uA = { value: sw[1] }; uu.uDr = { value: 0 }; } if (wag) { uu.uL = { value: 1 }; uu.uW = { value: .05 }; uu.uPh = { value: 0 }; uu.uDir = { value: 1 }; }
  m.userData.u = uu; m.userData.a0 = sw ? sw[1] : 0;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uu);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform float uT,uSw;' + (sw ? 'uniform float uH,uA,uDr;' : '') + (wag ? 'uniform float uL,uW,uPh,uDir;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + (sw ? SW : '') + (wag ? WG : ''))
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;' + (det ? 'vO=position;vON=normal;' : ''));
    if (det) s.vertexShader = s.vertexShader.replace('varying vec3 vW;', 'varying vec3 vW,vO,vON;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW' + (det ? ',vO,vON' : '') + ';uniform float uT,uCi,uTop,uSc,uDet,uSat;uniform vec3 uCc;\n' + CAUS + (det ? NOISE + 'float detH,detR,detS;' : ''))
      .replace('#include <tonemapping_fragment>', (nm ? CF : CB) + '{float lq=dot(gl_FragColor.rgb,vec3(.3,.59,.11));gl_FragColor.rgb=mix(vec3(lq),gl_FragColor.rgb,uSat);}\n#include <tonemapping_fragment>');
    if (det && nm) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + detFrag(det))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(detR,.2,1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec3 sp=-vViewPosition;vec3 sx=dFdx(sp),sy=dFdy(sp);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float fd=dot(sx,r1);vec2 dh=clamp(vec2(dFdx(detH),dFdy(detH)),vec2(-.35),vec2(.35));normal=normalize(abs(fd)*normal-sign(fd)*(dh.x*r1+dh.y*r2)*(1.-smoothstep(30.,240.,length(vViewPosition)))*' + (det === 2 ? '.75' : '.45') + ');}')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float fr=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.);totalEmissiveRadiance+=diffuseColor.rgb*detS*(.02+.2*fr);}');
    if (A.hdShader) A.hdShader(s, nm, trans, det);
  };
  m.onBeforeCompile.aqPatched = true;
  m.customProgramCacheKey = () => 'aq' + (sw ? 1 : 0) + (wag ? 1 : 0) + (nm ? 1 : 0) + 'd' + (det || 0);
  return m;
}
A.PERF = [
  { id: 'ultra', label: 'Ultra', q: 1, rayN: 32, rs: .75, det: 1, sh: 1, sm: 2048 },
  { id: 'high', label: 'High', q: 1, rayN: 22, rs: .5, det: 1, sh: 1, sm: 1536 },
  { id: 'medium', label: 'Medium', q: .85, rayN: 14, rs: .5, det: 1, sh: 2, sm: 1024 },
  { id: 'low', label: 'Low', q: .7, rayN: 10, rs: .4, det: 1, sh: 4, sm: 1024 },
  { id: 'potato', label: 'Potato', q: .55, rayN: 0, rs: .35, det: 0, sh: 0, sm: 512 }];
A.patch = patch; A.U = U; A.detOn = (() => { try { return localStorage.getItem('aq.nodetail') !== '1'; } catch (e) { return true; } })();
(function () { const ce = console.error; console.error = function () { try { const m = [].join.call(arguments, ' '); if (A.detOn && /shader|program/i.test(m) && /detH|vON|cell\(|fbm3|n3\(|h3\(/.test(m)) { localStorage.setItem('aq.nodetail', '1'); setTimeout(() => location.reload(), 300); } } catch (e) { } return ce.apply(console, arguments); }; })();
A.detKind = (it, key) => !A.detOn ? 0 : ({ rocks: 1, props: 1, corals: 2, plants: 3, wood: 4 })[it.cat] || 0;

/* ---------- volumetric light rays: raymarched box, masked by the tank footprint ---------- */
const RAYF = 'varying vec3 vWp;uniform vec3 uMin,uMax,uSun,uC,uWc;uniform float uT,uI,uSc,uSo,uHz,uG,uK,uFp,uCy,uRr,uN;uniform vec2 uAB;'
+ 'float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}'
+ 'float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+vec2(1.,1.)),f.x),f.y);}'
+ 'float pat(vec2 q){float a=nz(q*uSc+vec2(uT*.04,0.))*.5+nz(q*uSc*2.7-vec2(0.,uT*.06))*.3+nz(q*uSc*6.1+vec2(uT*.09))*.2;return pow(smoothstep(.22,.85,a),uSo);}'
+ 'float mask(vec3 p){float s=sqrt(max(.05,1.-pow((p.y-uCy)/uRr,2.)));vec2 q=p.xz/(uAB*s);float m;'
+ 'if(uFp<.5){m=max(abs(q.x),abs(q.y));}else if(uFp<1.5){m=length(q);}else{vec2 r=p.xz/(uAB.x*s*.866);m=max(max(abs(dot(r,vec2(.866,.5))),abs(r.y)),abs(dot(r,vec2(-.866,.5))));}'
+ 'return (1.-smoothstep(.78,1.,m))*smoothstep(0.,.1,p.y/(uMax.y));}'
+ 'void main(){vec3 ro=cameraPosition,rd=normalize(vWp-ro),inv=1./rd,t0=(uMin-ro)*inv,t1=(uMax-ro)*inv,tm=min(t0,t1),tM=max(t0,t1);'
+ 'float tn=max(max(tm.x,tm.y),max(tm.z,0.)),tf=min(min(tM.x,tM.y),tM.z);if(tf<=tn)discard;'
+ 'float dt=(tf-tn)/uN,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));'
+ 'float cs=dot(uSun,-rd),g=uG,hg=(1.-g*g)/pow(max(1.+g*g-2.*g*cs,.02),1.5)*.0796,ph=.35+hg*5.;vec3 acc=vec3(0.);'
+ 'for(int i=0;i<40;i++){if(float(i)>=uN)break;vec3 p=ro+rd*(tn+(float(i)+j)*dt);float e=mask(p);'
+ 'float s=max((uMax.y-p.y)/max(-uSun.y,.05),0.);vec2 q=p.xz+uSun.xz*s;acc+=(uC*pat(q)+uWc*.12)*exp(-s*uK)*e;}'
+ 'float L=tf-tn;vec3 c=acc*(60.*(1.-exp(-L/60.))/uN)*uHz*uI*ph*.035;float m=max(c.r,max(c.g,c.b));if(m>.001)c*=.32*(1.-exp(-(m*m/(m+.06)*1.45)/.32))/m;gl_FragColor=vec4(c,1.);}';

/* ---------- little helpers ---------- */
function canvasTex(w, h, draw, repeat) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T3.RepeatWrapping; return t; }
const dot = (stops) => canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(s => g.addColorStop(s[0], s[1])); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
function toGeo(raw) {
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(raw.p, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(raw.c.map(v => Math.pow(Math.max(0, v), 2.2)), 3));
  g.setIndex(raw.i); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
A.toGeo = toGeo;
/** wall strips of the tank at heights up to `top`. returns BufferGeometry (positions, normals) */
function shellGeo(tank, top, shrink = 0) {
  const ys = tank.rows().filter(y => y < top - 1e-3); ys.push(top); const ol = tank.outline(tank.fp === 'ellipse' ? 96 : 8), P = [], I = [];
  const strips = tank.fp === 'ellipse' ? [ol.concat([ol[0]])] : ol.map((p, i) => [p, ol[(i + 1) % ol.length]]);
  for (const st of strips) { const base = P.length / 3;
    for (const y of ys) { const s = Math.max(.02, tank.s(y)) - shrink / Math.max(tank.A, 1); for (const q of st) P.push(q[0] * s, y, q[1] * s); }
    const nc = st.length; for (let r = 0; r < ys.length - 1; r++) for (let c = 0; c < nc - 1; c++) { const a = base + r * nc + c, b = a + 1, d = a + nc, e = d + 1; I.push(a, d, b, b, d, e); } }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function fillGeo(tank, y, s = 1) { const sh = new T3.Shape(); tank.outline(tank.fp === 'ellipse' ? 96 : 8).forEach((p, i) => i ? sh.lineTo(p[0] * s, -p[1] * s) : sh.moveTo(p[0] * s, -p[1] * s)); const g = new T3.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; }
const STANDC = { walnut: '#4a3322', black: '#15171a', white: '#e6e6e2', oak: '#c9a272', metal: '#2a2d31', open: '#1c1d20', pedestal: '#9a9488' };
A.STANDC = STANDC;

class Scene {
  constructor(canvas) {
    const rd = this.rd = new T3.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    rd.setPixelRatio(Math.min(devicePixelRatio, 2)); rd.outputEncoding = T3.sRGBEncoding; rd.toneMapping = T3.ACESFilmicToneMapping; rd.shadowMap.enabled = true; rd.shadowMap.type = T3.PCFSoftShadowMap;
    this.raySc = new T3.Scene(); this.rayRT = new T3.WebGLRenderTarget(4, 4, { minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, format: T3.RGBAFormat, depthBuffer: false, stencilBuffer: false });
    this.compSc = new T3.Scene(); this.compCam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.compMat = new T3.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T3.AdditiveBlending, uniforms: { tM: { value: this.rayRT.texture }, uTx: { value: new T3.Vector2(1 / 640, 1 / 360) } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vU;uniform sampler2D tM;uniform vec2 uTx;void main(){vec2 o=uTx*.9;vec3 c=texture2D(tM,vU).rgb*.36+(texture2D(tM,vU+vec2(o.x,o.y)).rgb+texture2D(tM,vU+vec2(-o.x,o.y)).rgb+texture2D(tM,vU+vec2(o.x,-o.y)).rgb+texture2D(tM,vU+vec2(-o.x,-o.y)).rgb)*.16;gl_FragColor=vec4(c,1.);}' });
    this.compSc.add(new T3.Mesh(new T3.PlaneGeometry(2, 2), this.compMat)); this.compSc.children[0].frustumCulled = false; rd.autoClear = true; rd.shadowMap.autoUpdate = false; this.shF = 0; this.shDirty = true; this.perf = A.PERF[1]; this.perfIdx = 1; this.rayScale = .5;
    const sc = this.sc = new T3.Scene(); sc.fog = new T3.Fog(0x0a5a66, 10, 400); sc.background = new C(0x0a5a66);
    this.cam = new T3.PerspectiveCamera(40, 1, 1, 4000);
    const ctl = this.ctl = new T3.OrbitControls(this.cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = .07; ctl.maxPolarAngle = Math.PI * .56; this.polarNormal = Math.PI * .56; ctl.minDistance = 8; ctl.maxDistance = 900;
    this.hemi = new T3.HemisphereLight(0xffffff, 0x112222, .6); this.key = new T3.DirectionalLight(0xffffff, 2); this.fill = new T3.DirectionalLight(0x7fb8ff, .35);
    this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -.0006; this.fill.position.set(-1, .4, 1);
    sc.add(this.hemi, this.key, this.key.target, this.fill);
    this.tankG = new T3.Group(); this.envG = new T3.Group(); this.decorG = new T3.Group(); this.fishG = new T3.Group(); sc.add(this.envG, this.tankG, this.decorG, this.fishG);
    this.decor = []; this.tank = null; this.S = null; this.vp = { l: 0, r: 0 }; this.day = 1; this.emitters = []; this.sel = null; this.mode = 'free'; this.clock = 0;
    this.bubTex = dot([[0, 'rgba(255,255,255,.05)'], [.7, 'rgba(255,255,255,.12)'], [.88, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]); this.snowTex = dot([[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]);
    this.bubs = this.makeBubbles(1600); this.snow = this.points(900, .8, .5, this.snowTex); this.pel = this.points(300, 1.3, 1, this.snowTex, 0xc8a050);
    this.bst = Array.from({ length: 1600 }, () => ({ x: 0, y: -999, z: 0, v: 0, w: 0, s: 1 })); this.bptr = 0; this.snp = Array.from({ length: 900 }, () => ({ x: 0, y: 0, z: 0, v: rr(.2, 1) }));
    this.selBox = new T3.BoxHelper(new T3.Object3D(), 0xffe27a); this.selBox.visible = false; sc.add(this.selBox);
    this.pickables = [];
  }
  makeBubbles(n) {
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array(n * 3).fill(-9999), 3)); g.setAttribute('aS', new T3.BufferAttribute(new Float32Array(n), 1));
    const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uPx: { value: 600 } }, vertexShader: 'attribute float aS;uniform float uPx;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(aS*uPx/max(1.,-mv.z),0.,180.);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'void main(){vec2 u=gl_PointCoord*2.-1.;float r=length(u);if(r>1.)discard;float rim=smoothstep(.62,.95,r)*(1.-smoothstep(.95,1.,r));float hl=smoothstep(.3,.0,length(u-vec2(-.38,-.4)));float hl2=smoothstep(.16,.0,length(u-vec2(.42,.45)))*.5;float body=.07*(1.-r*r);vec3 c=mix(vec3(.75,.92,1.),vec3(1.),hl);float a=clamp(rim*.8+body+hl*.95+hl2,0.,1.);gl_FragColor=vec4(c,a);}' });
    const p = new T3.Points(g, m); p.frustumCulled = false; p.renderOrder = 6; this.sc.add(p); return p;
  }
  /** pop of bubbles where a small fish was eaten */
  burst(x, y, z, size) {
    const n = clamp(Math.round(12 + size * 1.3), 12, 46), k = clamp(.5 + size / 30, .5, 2);
    for (let i = 0; i < n; i++) { let b = null; for (let j = 0; j < this.bst.length; j++) { const q = this.bst[(this.bptr + j) % this.bst.length]; if (q.y < -900) { b = q; this.bptr = (this.bptr + j + 1) % this.bst.length; break; } } if (!b) return;
      const a = rr(0, TAU), e = rr(-1, 1), c = Math.sqrt(1 - e * e), sp = rr(10, 38) * k; b.x = x + c * Math.cos(a) * size * .2; b.y = y + e * size * .2; b.z = z + c * Math.sin(a) * size * .2; b.vx = c * Math.cos(a) * sp; b.vy = e * sp * .7 + 8; b.vz = c * Math.sin(a) * sp; b.burst = true; b.life = rr(.5, 1.1); b.v = 0; b.w = rr(0, TAU); b.s = rr(.5, 1.5) * (.7 + k * .5); }
  }
  points(n, size, op, map, color = 0xffffff) {
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array(n * 3).fill(-9999), 3));
    const p = new T3.Points(g, new T3.PointsMaterial({ size, map, color, transparent: true, opacity: op, depthWrite: false, blending: T3.AdditiveBlending })); p.frustumCulled = false; this.sc.add(p); return p;
  }
  resize(w, h) { this.rd.setSize(w, h, false); this.W = w; this.H = h; this.applyView(); }
  applyView() { const w = this.W, h = this.H, cam = this.cam; cam.aspect = (w - this.vp.l - this.vp.r) / h; cam.fov = this.S ? this.S.fov : 40; cam.updateProjectionMatrix();
    cam.aspect = w / h; cam.setViewOffset(w, h, -(this.vp.l - this.vp.r) / 2, 0, w, h); cam.updateProjectionMatrix(); }
  /** keep the tank centred in the part of the screen that is not covered by panels */
  setViewport(l, r) { this.vp = { l, r }; this.applyView(); }
  /* ------------------------------------------------------------- tank */
  setPerf(i) { i = clamp(i | 0, 0, A.PERF.length - 1); if (this.perf === A.PERF[i]) return; this.perf = A.PERF[i]; this.perfIdx = i; this.look(); }
  huge() { const t = this.tank; return !!t && (t.w > 1500 || t.d > 800 || t.h > 600); }
  setTank(tank, S) { this.tank = tank; this.S = S; if (this.huge()) { if (!S._sv) S._sv = { stand: S.stand, standH: S.standH }; S.stand = 'none'; S.standH = 0; } else if (S._sv) { S.stand = S._sv.stand; S.standH = S._sv.standH; S._sv = null; } this.buildTank(); this.buildEnv(); this.look(); if (A.Fx) A.Fx.build(this); }
  clearG(g) { for (const c of g.children.slice()) { g.remove(c); c.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { for (const m of [].concat(o.material)) { if (m.map && !(m.map.userData && m.map.userData.keep)) m.map.dispose(); m.dispose(); } } }); } }
  buildTank() {
    const t = this.tank, S = this.S, G = this.tankG, h = t.h, wy = t.waterY; this.clearG(G);
    const sub = A.SUBS[S.substrate] || A.SUBS.gravel;
    // ---- substrate
    const step = Math.max(2.4, Math.max(t.w, t.d) / 220), nx = Math.ceil(t.w / step), nz = Math.ceil(t.d / step), P = [], UV = [], I = [], o = { d: 0, nx: 0, nz: 0 };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { let x = -t.A + i / nx * t.w, z = -t.B + j / nz * t.d, y = t.groundY(x, z); const w = t.rawWall(x, z, y, o); if (w.d > -.2) { x -= o.nx * (w.d + .2); z -= o.nz * (w.d + .2); y = t.groundY(x, z); } P.push(x, y, z); UV.push(x / 30, z / 30); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; I.push(a, c, b, b, c, d); }
    const fg = new T3.BufferGeometry(); fg.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); fg.setAttribute('uv', new T3.Float32BufferAttribute(UV, 2)); fg.setIndex(I); fg.computeVertexNormals();
    const mkTex = sub => canvasTex(512, 512, (x, W, H) => A.drawSub(x, W, H, sub, 5200), 1);
    const tex = mkTex(sub), wsub = t.bank && S.wallSub && S.wallSub !== 'same' && A.SUBS[S.wallSub], tex2 = wsub ? mkTex(wsub) : null;
    // skirt: closes the gap between the sand surface and the glass bottom
    { const SP = [], SU = [], SI = [], ol = t.outline(t.fp === 'ellipse' ? 120 : 8), pts = [];
      for (let i = 0; i < ol.length; i++) { const a = ol[i], b = ol[(i + 1) % ol.length], n = t.fp === 'ellipse' ? 1 : Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
      pts.forEach((q, i) => { const s0 = t.s(0.2), x = q[0] * s0 * .998, z = q[1] * s0 * .998, w = t.rawWall(x, z, 4, o); let gx = x, gz = z; if (w.d > -.15) { gx -= o.nx * (w.d + .15); gz -= o.nz * (w.d + .15); } const gy = t.groundY(gx, gz); SP.push(gx, gy, gz, gx, 0, gz); SU.push(i * step / 30, gy / 30, i * step / 30, 0); });
      for (let i = 0; i < pts.length; i++) { const a = i * 2, b = ((i + 1) % pts.length) * 2; SI.push(a, a + 1, b, b, a + 1, b + 1); }
      this.skirtGeo = new T3.BufferGeometry(); this.skirtGeo.setAttribute('position', new T3.Float32BufferAttribute(SP, 3)); this.skirtGeo.setAttribute('uv', new T3.Float32BufferAttribute(SU, 2)); this.skirtGeo.setIndex(SI); this.skirtGeo.computeVertexNormals(); }
    const fm = patch(new T3.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 3, roughness: .96, color: SKIN(S.subColor) })); if (t.bank) { fm.bumpMap = null; const ob = fm.onBeforeCompile; fm.onBeforeCompile = (sh, r) => { ob.call(fm, sh, r); if (tex2) sh.uniforms.map2 = { value: tex2 };
      sh.vertexShader = 'varying vec3 vTWP;varying vec3 vTWN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTWP=(modelMatrix*vec4(transformed,1.)).xyz;vTWN=normalize(mat3(modelMatrix)*objectNormal);');
      sh.fragmentShader = 'varying vec3 vTWP;varying vec3 vTWN;\n' + (tex2 ? 'uniform sampler2D map2;\n' : '') + sh.fragmentShader.replace('#include <map_fragment>', 'vec3 tbw=pow(abs(normalize(vTWN)),vec3(3.));tbw/=(tbw.x+tbw.y+tbw.z);vec4 tcol=texture2D(map,vTWP.zy/34.)*tbw.x+texture2D(map,vTWP.xz/30.)*tbw.y+texture2D(map,vTWP.xy/34.)*tbw.z;float tst=.82+.18*sin(vTWP.y*.11+sin(vTWP.x*.013)*3.+sin(vTWP.z*.017)*2.)*tbw.y*0.+.09*sin(vTWP.y*.07+vTWP.x*.004+sin(vTWP.z*.011+vTWP.x*.023)*2.2)*(1.-tbw.y);'+(tex2?'vec4 tc2=texture2D(map2,vTWP.zy/38.)*tbw.x+texture2D(map2,vTWP.xz/34.)*tbw.y+texture2D(map2,vTWP.xy/38.)*tbw.z;float wm=smoothstep(.12,.5,1.-tbw.y+(sin(vTWP.x*.021+vTWP.z*.017)*.5+.5)*.12);tcol=mix(tcol,tc2,wm);':'')+'diffuseColor*=tcol*tst;'); }; }
    const floor = new T3.Mesh(fg, fm); floor.receiveShadow = true; G.add(floor); this.floor = floor; const sk = new T3.Mesh(this.skirtGeo, fm.clone()); sk.material.side = T3.DoubleSide; sk.material.color = fm.color.clone().multiplyScalar(.8); patch(sk.material); G.add(sk);
    // ---- water body (tinted walls), backdrop, surface
    const col = new C(S.waterColor), deep = col.clone().multiplyScalar(.28), hi = col.clone().lerp(new C(1, 1, 1), .25);
    const bd = { black: ['#000000', '#000000'], blue: ['#1c7ac0', '#04223f'], teal: ['#1aa8a0', '#032b2c'], smoke: ['#17241f', '#070c0b'], custom: [S.backA, S.backB] }[S.back];
    const top = bd ? new C(bd[0]) : hi, bot = bd ? new C(bd[1]) : deep;
    this.backMat = new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.BackSide, fog: false, uniforms: { uTop: { value: top }, uBot: { value: bot }, uH: { value: h }, uDay: { value: 1 }, uOp: { value: .95 } },
      vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 vP;uniform vec3 uTop,uBot;uniform float uH,uDay,uOp;void main(){float t=clamp(vP.y/uH,0.,1.);vec3 c=mix(uBot,uTop,t*t*.9+.1*t)*(.25+.75*uDay);gl_FragColor=vec4(c,uOp);}' });
    const back = new T3.Mesh(shellGeo(t, wy, .3), this.backMat); back.renderOrder = -5; G.add(back);
    if (['reef', 'kelp', 'rocks', 'sun'].includes(S.back) && t.fp === 'rect') G.add(this.paintedBack(S.back));
    this.waterMat = new T3.MeshBasicMaterial({ color: col, transparent: true, opacity: clamp(.04 + S.tint * .3, 0, .5), depthWrite: false, side: T3.FrontSide, fog: false }); const wb = new T3.Mesh(shellGeo(t, wy, .1), this.waterMat); wb.renderOrder = 4; G.add(wb);
    const sc2 = Math.max(.05, t.s(wy)), sg = fillGeo(t, wy, sc2);
    this.surfMat = new T3.ShaderMaterial({ transparent: true, side: T3.DoubleSide, depthWrite: false, uniforms: { uT: U.uT, uC: { value: col.clone().lerp(new C(1, 1, 1), .3) }, uW: { value: S.waves }, uDay: { value: 1 } },
      vertexShader: 'varying vec2 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'varying vec2 vP;uniform float uT,uW,uDay;uniform vec3 uC;float hh(vec2 p){float t=uT*.55;vec2 q=p+vec2(sin(p.y*.31+t*.4),cos(p.x*.27-t*.35))*1.6*uW;float s=sin(dot(q,vec2(.83,.55))*1.0+t)+.62*sin(dot(q,vec2(-.51,.86))*1.63+t*1.31)+.38*sin(dot(q,vec2(.2,-.98))*2.71-t*1.7)+.24*sin(dot(q,vec2(-.97,-.24))*4.13+t*2.3)+.14*sin(dot(q,vec2(.71,-.7))*6.7-t*2.9);return s*(.4+.6*uW);}void main(){vec2 p=vP*.045;float e=.06;float h0=hh(p);vec2 g=vec2(hh(p+vec2(e,0.))-h0,hh(p+vec2(0.,e))-h0)/e;float sl=length(g)*.35;vec3 n=normalize(vec3(-g.x*.25,1.,-g.y*.25));float gl=pow(clamp(n.y*.5+.5,0.,1.),14.);float gl2=pow(clamp(sl*.8,0.,1.),2.);vec3 col=mix(uC,vec3(.85,.95,1.),clamp(gl2*.8+.12*(h0*.2+.5),0.,1.));gl_FragColor=vec4(col*(.35+.65*uDay),clamp(.16+.34*gl2+.1*gl,0.,.6));}' });
    const surf = new T3.Mesh(sg, this.surfMat); surf.renderOrder = 3; G.add(surf);
    // ---- glass with fresnel edge
    this.glassMat = new T3.ShaderMaterial({ transparent: true, side: T3.DoubleSide, depthWrite: false, fog: false, uniforms: { uC: { value: SKIN(S.glassTint) }, uA: { value: S.glassOpacity } },
      vertexShader: 'varying vec3 vN,vW;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'varying vec3 vN,vW;uniform vec3 uC;uniform float uA;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(cameraPosition-vW))),3.);gl_FragColor=vec4(uC+f*.45,uA+f*.28);}' });
    const glass = new T3.Mesh(shellGeo(t, h), this.glassMat); glass.renderOrder = 5; glass.visible = !this.immersive() || !!(t.bank && t.bank.partial); G.add(glass);
    // ---- frame, lid, stand
    this.buildFrame(G); this.buildStand(G);
    U.uTop.value = wy; this.floorMesh = floor;
  }
  paintedBack(kind) {
    const t = this.tank, tex = canvasTex(1024, 512, (x, W, H) => {
      const g = x.createLinearGradient(0, 0, 0, H); if (kind === 'sun') { g.addColorStop(0, '#9be8f0'); g.addColorStop(.5, '#2a9ac0'); g.addColorStop(1, '#063a5c'); } else if (kind === 'rocks') { g.addColorStop(0, '#5a5a58'); g.addColorStop(1, '#2a2a2a'); } else { g.addColorStop(0, '#2a8fc0'); g.addColorStop(1, '#042a48'); }
      x.fillStyle = g; x.fillRect(0, 0, W, H); const r = (a, b) => a + Math.random() * (b - a);
      if (kind === 'sun') { for (let i = 0; i < 14; i++) { const gx = r(0, W); const rg = x.createLinearGradient(gx, 0, gx + r(-120, 120), H); rg.addColorStop(0, 'rgba(255,255,230,.35)'); rg.addColorStop(1, 'rgba(255,255,230,0)'); x.fillStyle = rg; x.beginPath(); x.moveTo(gx - 16, 0); x.lineTo(gx + 16, 0); x.lineTo(gx + r(-160, 160) + 60, H); x.lineTo(gx + r(-160, 160) - 60, H); x.fill(); } }
      if (kind === 'kelp') { for (let i = 0; i < 46; i++) { const bx = r(0, W), hgt = r(.4, 1) * H; x.strokeStyle = `rgba(${r(40, 90) | 0},${r(80, 130) | 0},30,${r(.5, .9)})`; x.lineWidth = r(4, 12); x.beginPath(); x.moveTo(bx, H); for (let k = 1; k <= 8; k++) x.lineTo(bx + Math.sin(k + i) * 22, H - hgt * k / 8); x.stroke(); } }
      if (kind === 'reef') { for (let i = 0; i < 60; i++) { const bx = r(0, W), by = r(.5, 1) * H, rad = r(18, 60); x.fillStyle = `hsla(${r(300, 380) % 360},60%,${r(25, 55)}%,.8)`; x.beginPath(); x.ellipse(bx, by, rad, rad * r(.6, 1.4), 0, 0, TAU); x.fill(); } }
      if (kind === 'rocks') { for (let i = 0; i < 160; i++) { const bx = r(0, W), by = r(0, H), rad = r(20, 70), l = r(20, 60); x.fillStyle = `hsl(30,6%,${l}%)`; x.beginPath(); x.ellipse(bx, by, rad, rad * .7, r(0, 3), 0, TAU); x.fill(); } }
    });
    const m = new T3.Mesh(new T3.PlaneGeometry(t.w - .6, t.h - .6), new T3.MeshBasicMaterial({ map: tex, fog: false })); m.position.set(0, t.h / 2, -t.B + .35); m.renderOrder = 1; return m;
  }
  buildFrame(G) {
    const t = this.tank, S = this.S, h = t.h; if (S.frame === 'none' || t.curved) { if (t.curved && S.frame !== 'none') this.rim(G, h, .35); return; }
    const mat = new T3.MeshStandardMaterial({ color: SKIN(S.frameColor), roughness: .45, metalness: S.frame === 'full' ? .5 : .1 }); mat.fog = false;
    const band = (y, hh, ww) => {
      if (t.fp === 'ellipse') { const m = new T3.Mesh(new T3.TorusGeometry(t.A + ww / 2, Math.max(ww, hh) / 2, 8, 72), mat); m.rotation.x = Math.PI / 2; m.scale.set(1, t.B / t.A, 1); m.position.y = y; G.add(m); return; }
      const ol = t.outline(); for (let i = 0; i < ol.length; i++) { const a = ol[i], b = ol[(i + 1) % ol.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]) + ww, m = new T3.Mesh(new T3.BoxGeometry(len, hh, ww), mat); m.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2); m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); const nx = (a[0] + b[0]) / 2, nz = (a[1] + b[1]) / 2, nl = Math.hypot(nx, nz) || 1; m.position.x += nx / nl * ww / 2; m.position.z += nz / nl * ww / 2; G.add(m); }
    };
    if (S.frame === 'thin') { band(h, .5, .5); band(0, .5, .5); }
    if (S.frame === 'trim') { band(h - 1.3, 2.6, 1.2); band(.6, 1.2, .8); }
    if (S.frame === 'full') { band(h - 1.5, 3, 1.4); band(1.5, 3, 1.4); if (t.fp !== 'ellipse') for (const p of t.outline()) { const m = new T3.Mesh(new T3.BoxGeometry(1.6, h, 1.6), mat); m.position.set(p[0] * (1 + .8 / Math.hypot(p[0], p[1])), h / 2, p[1] * (1 + .8 / Math.hypot(p[0], p[1]))); G.add(m); } }
    if (this.S.lid) {
      const lm = new T3.MeshStandardMaterial({ color: 0x1a1c20, roughness: .5 }); lm.fog = false; const lid = new T3.Mesh(t.fp === 'ellipse' ? new T3.CylinderGeometry(t.A + 1, t.A + 1, 2.4, 64) : new T3.BoxGeometry(t.w + 2.4, 2.4, t.d + 2.4), lm); if (t.fp === 'ellipse') lid.scale.z = t.B / t.A; lid.position.y = h + 1.2; G.add(lid);
      const em = new T3.MeshBasicMaterial({ color: SKIN(S.lidLight), fog: false }); const st = new T3.Mesh(new T3.BoxGeometry(t.w * .8, .3, 2.2), em); st.position.set(0, h - .1, 0); G.add(st); this.lidStrip = st;
    }
  }
  rim(G, h, w) { const t = this.tank, m = new T3.MeshStandardMaterial({ color: SKIN(this.S.frameColor), roughness: .4 }); m.fog = false; const s = t.s(h), tor = new T3.Mesh(new T3.TorusGeometry(t.A * s, w, 8, 72), m); tor.rotation.x = Math.PI / 2; tor.scale.set(1, t.B / t.A, 1); tor.position.y = h; G.add(tor); }
  buildStand(G) {
    const t = this.tank, S = this.S, sh = S.standH, kind = S.stand; if (kind === 'none') return; const c = SKIN(S.standColor), mk = (cc, r = .6, m = 0) => { const x = new T3.MeshStandardMaterial({ color: cc, roughness: r, metalness: m }); x.fog = false; return x; };
    const rect = t.fp === 'rect', R = Math.max(t.A, t.B) + 3, fr = t.floorRadius(), ex = 3, mat = mk(c, kind === 'white' ? .35 : .55);
    const add = (geo, m, x, y, z) => { const o = new T3.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
    if (kind === 'pedestal') { add(new T3.CylinderGeometry(Math.max(t.A, t.B) * .75, Math.max(t.A, t.B) * .9, sh, 48), mk(c, .9), 0, -sh / 2, 0); add(new T3.CylinderGeometry(Math.max(t.A, t.B) + 3, Math.max(t.A, t.B) + 3, 2.4, 48), mk(c.clone().multiplyScalar(.85), .9), 0, -1.2, 0); return; }
    const W = rect ? t.w + ex * 2 : R * 2, D = rect ? t.d + ex * 2 : R * 2;
    if (kind === 'open' || kind === 'metal') {
      const lm = mk(c, .35, .8), lw = 3; for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new T3.BoxGeometry(lw, sh, lw), lm, sx * (W / 2 - lw), -sh / 2, sz * (D / 2 - lw));
      add(new T3.BoxGeometry(W, 2.2, D), lm, 0, -1.1, 0); if (kind === 'metal') { add(new T3.BoxGeometry(W - 6, 1.2, D - 6), lm, 0, -sh * .45, 0); add(new T3.BoxGeometry(W - 6, 1.2, D - 6), lm, 0, -sh + 1, 0); } return;
    }
    if (rect) { add(new T3.BoxGeometry(W, sh, D), mat, 0, -sh / 2, 0); const dm = mk(c.clone().multiplyScalar(1.12), .5), n = t.w > 90 ? 3 : 2, dw = (W - 6) / n;
      for (let i = 0; i < n; i++) { add(new T3.BoxGeometry(dw - 1, sh - 8, .6), dm, -W / 2 + 3 + dw * (i + .5), -sh / 2, D / 2 + .1); add(new T3.BoxGeometry(2.6, .5, .7), mk(0xc8c8c8, .3, .9), -W / 2 + 3 + dw * (i + (i % 2 ? .12 : .88)), -sh * .35, D / 2 + .5); }
      add(new T3.BoxGeometry(W + 1, 1.6, D + 1), mk(c.clone().multiplyScalar(.8), .45), 0, -.8, 0); }
    else { const cyl = add(new T3.CylinderGeometry(R, R, sh, t.fp === 'hex' ? 6 : 64), mat, 0, -sh / 2, 0); if (t.fp === 'hex') cyl.rotation.y = Math.PI / 6; if (t.fp === 'ellipse') cyl.scale.z = 1; }
  }
  /* ------------------------------------------------------------- environment */
  buildEnv() {
    const t = this.tank, S = this.S, G = this.envG; this.clearG(G); const E = A.ENVS[S.env] || A.ENVS.st_ocean, custom = S.env === 'custom'; const sky = custom ? [S.envTop, S.envMid, S.envBot] : E.sky;
    const sun = E.sun || [0, 0, 0]; this.domeMat = new T3.ShaderMaterial({ side: T3.BackSide, depthWrite: false, fog: false, uniforms: { c0: { value: new C(sky[0]) }, c1: { value: new C(sky[1]) }, c2: { value: new C(sky[2]) }, uDay: { value: 1 }, sc: { value: new C(sun[0] || 0) }, sh: { value: sun[1] || 0 }, ss: { value: sun[2] || 0 } },
      vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 vD;uniform vec3 c0,c1,c2,sc;uniform float uDay,sh,ss;void main(){float y=vD.y;vec3 c=y>0.?mix(c1,c0,pow(y,.6)):mix(c1,c2,pow(-y,.5));if(ss>0.){vec3 sd=normalize(vec3(.5,sh,-.8));c+=sc*pow(max(dot(vD,sd),0.),mix(400.,20.,ss*5.))*1.5;}gl_FragColor=vec4(c*(.12+.88*uDay),1.);}' });
    const span = Math.max(t.w, t.d, t.h), big = Math.max(1, span / 500); const floorY = S.stand === 'none' ? -.05 : -S.standH, bnd = !!S.boundary && S.room === 'none' && !this.immersive(); this.stage = null;
    if (bnd) { const hx = Math.max(t.A * 2.4, 300), hz = Math.max(t.B * 2.6 + 100, 300), hy = Math.max(t.h + S.standH + 220, 380), box = new T3.Mesh(new T3.BoxGeometry(hx * 2, hy, hz * 2), this.domeMat); box.position.y = floorY + hy / 2; G.add(box); this.stage = { hx, hz, y0: floorY, y1: floorY + hy }; }
    else { const dome = new T3.Mesh(new T3.SphereGeometry(1800, 32, 16), this.domeMat); dome.scale.setScalar(big); G.add(dome); }
    const fl = new T3.MeshStandardMaterial({ color: new C(custom ? S.envFloor : E.floor), roughness: .85 }); fl.fog = false; this.envFloorMat = fl; const f = new T3.Mesh(this.stage ? new T3.PlaneGeometry(this.stage.hx * 2, this.stage.hz * 2) : new T3.CircleGeometry(1500, 48), fl); f.rotation.x = -Math.PI / 2; f.position.y = -S.standH - (S.stand === 'none' ? 0 : 0); if (S.stand === 'none') f.position.y = -.05; f.receiveShadow = true; G.add(f);
    f.visible = true; this.ctl.maxDistance = 900; this.dayMats = [];
    if (A.buildRoom(S.room, this, G, t, S)) { f.visible = false; }
    if (!this.stage) f.scale.setScalar(big); this.ctl.maxDistance = this.immersive() ? Math.max(400, Math.min(t.A, t.B) * 2.2) : Math.max(this.ctl.maxDistance, span * 3); this.cam.far = Math.max(8000, span * 8 * 1.0); this.cam.updateProjectionMatrix();
    this.splitLayers();
  }
  /* ------------------------------------------------------------- look: lights, fog, rays, particles ------------------------------------------------------------- */
  look() {
    const t = this.tank, S = this.S; if (!t) return; const wc = new C(S.waterColor), wy = t.waterY;
    // time of day
    const el = Math.sin((S.tod - 6) / 12 * Math.PI), day = clamp(el * 1.4 + .12, 0, 1); this.day = day; this.dawn = clamp(1 - Math.abs(el) * 2.2, 0, 1);
    this.rd.toneMappingExposure = S.exposure; U.uCi.value = S.caustics * Math.pow(day, 1.5); U.uSw.value = S.current; U.uSc.value = .085 * 120 / Math.max(80, t.w);
    const warm = new C(S.keyColor).lerp(new C(1, .55, .3), this.dawn * .65).lerp(new C(.4, .5, .9), (1 - day) * .8); this.key.color.copy(warm); this.key.intensity = 1.4 * S.keyI * (.08 + .92 * day);
    this.hemi.color.set(0xcfeeff).lerp(wc, .25); this.hemi.groundColor.set(0x6a8a80).lerp(new C(S.subColor || '#fff'), .35).multiplyScalar(.55); this.dayAmt = day; this.hemi.intensity = .2 + .34 * day; U.uSat.value = S.sat == null ? 1.3 : S.sat; this.fill.intensity = .12 + .22 * day; this.fill.color.set(day > .3 ? 0x7fb8ff : 0x4060b0);
    const fogc = wc.clone().lerp(new C(.55, .85, 1), .22).multiplyScalar(.22 + .78 * day); this.sc.fog.color.copy(fogc); this.sc.background.copy(fogc); const imm = this.immersive(); this.sc.fog.near = imm ? 25 : 10; this.sc.fog.far = imm ? clamp(800 / Math.max(.3, S.murk), 220, 1100) : 400;
    if (this.domeMat) this.domeMat.uniforms.uDay.value = day; if (this.backMat) this.backMat.uniforms.uDay.value = day; if (this.surfMat) this.surfMat.uniforms.uDay.value = day;
    if (this.surfMat) { this.surfMat.uniforms.uW.value = S.waves; this.surfMat.uniforms.uC.value.copy(wc).lerp(new C(1, 1, 1), .3); } if (this.waterMat) this.waterMat.color.copy(wc);
    if (this.backMat && imm) { this.backMat.uniforms.uTop.value.copy(fogc).multiplyScalar(1.1); this.backMat.uniforms.uBot.value.copy(fogc).multiplyScalar(.9); this.backMat.uniforms.uOp.value = 1; } else if (this.backMat && S.back === 'water') { this.backMat.uniforms.uTop.value.copy(wc).lerp(new C(1, 1, 1), .25); this.backMat.uniforms.uBot.value.copy(wc).multiplyScalar(.28); }
    if (this.glassMat) { this.glassMat.uniforms.uA.value = S.glassOpacity; this.glassMat.uniforms.uC.value.set(S.glassTint); }
    for (const d of this.dayMats || []) { const k = .22 + .78 * day; if (d.m) d.m.color.setScalar(k); if (d.hills) d.hills.color.setScalar(k); if (d.sea) d.sea.uniforms.uDay.value = day; }
    if (this.lidStrip) this.lidStrip.material.color.set(S.lidLight);
    // rays
    const a = clamp(S.rayAngle, 0, 60) * Math.PI / 180, z = (S.rayDir + (S.tod - 12) * 6) * Math.PI / 180;
    if (!this.rays || this.raysFor !== t) this.buildRays();
    const u = this.rays.material.uniforms, sun = u.uSun.value.set(Math.sin(a) * Math.cos(z), -Math.cos(a), Math.sin(a) * Math.sin(z));
    u.uC.value.set(S.rayColor).multiply(warm); u.uWc.value.copy(wc); u.uI.value = S.rayI * Math.pow(day, 1.2) * 120 / Math.max(60, t.w) * 3.2 * (this.immersive() ? .35 : 1); u.uSc.value = 6 / Math.max(40, t.w) / Math.max(.2, S.raySpread); u.uSo.value = S.raySharp; u.uHz.value = S.rayHaze; u.uG.value = S.rayGlow; u.uK.value = S.rayFade * .9 / t.h;
    this.rays.visible = S.rayI > 0 && day > .02; u.uN.value = this.perf.rayN || 1; this.rayScale = this.perf.rs; U.uDet.value = this.perf.det; this.shDirty = true;
    this.key.position.copy(this.key.target.position).addScaledVector(sun, -t.h * 3 - 60); this.key.target.position.set(0, t.h * .4, 0);
    const sh = this.key.shadow.camera, e = Math.max(t.w, t.d) * .8 + 20; sh.left = -e; sh.right = e; sh.top = e; sh.bottom = -e; sh.near = 1; sh.far = t.h * 7 + 300; sh.updateProjectionMatrix(); this.key.shadow.normalBias = Math.max(.25, 2 * e / (this.perf.sm || 1024) * 1.8); this.key.shadow.bias = -.0004;
    const shOn = S.shadows && this.perf.sh > 0 && Math.max(t.w, t.d) < 700; this.key.castShadow = shOn; this.rd.shadowMap.enabled = shOn; if (this._sm !== this.perf.sm) { this._sm = this.perf.sm; this.key.shadow.mapSize.set(this._sm, this._sm); if (this.key.shadow.map) { this.key.shadow.map.dispose(); this.key.shadow.map = null; } }
    this.bubs.geometry.setDrawRange(0, 1600); this.snow.geometry.setDrawRange(0, clamp(S.specks | 0, 0, 900)); this.snow.material.color.copy(wc).lerp(new C(1, 1, 1), .6).multiplyScalar(.4 + .6 * day);
    this.ctl.autoRotate = !!S.spin; this.ctl.autoRotateSpeed = S.spinSpeed * 1.5; this.applyView(); this.rd.setPixelRatio(Math.min(devicePixelRatio, 2) * clamp(S.quality, .4, 1.5) * this.perf.q);
  }
  buildRays() {
    const t = this.tank; if (this.rays) { this.raySc.remove(this.rays); this.rays.geometry.dispose(); this.rays.material.dispose(); }
    const cy = t.prof === 'bowl' ? t.h * .55 : t.prof === 'orb' ? t.h / 2 : 0, Rr = t.prof === 'bowl' ? cy / .8 : t.prof === 'orb' ? t.h * .56 : 1e6;
    const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.BackSide, blending: T3.AdditiveBlending, fog: false, uniforms: { uN: { value: 20 }, uT: U.uT, uMin: { value: new V3(-t.A - 1, 0, -t.B - 1) }, uMax: { value: new V3(t.A + 1, t.waterY, t.B + 1) }, uSun: { value: new V3(0, -1, 0) }, uC: { value: new C() }, uWc: { value: new C() }, uI: { value: 1 }, uSc: { value: .04 }, uSo: { value: 2.5 }, uHz: { value: 1 }, uG: { value: .55 }, uK: { value: .01 }, uFp: { value: t.fp === 'rect' ? 0 : t.fp === 'ellipse' ? 1 : 2 }, uCy: { value: cy }, uRr: { value: Rr }, uAB: { value: new T3.Vector2(t.A, t.B) } },
      vertexShader: 'varying vec3 vWp;void main(){vec4 p=modelMatrix*vec4(position,1.);vWp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: RAYF });
    this.rays = new T3.Mesh(new T3.BoxGeometry(t.w + 2, t.waterY, t.d + 2).translate(0, t.waterY / 2, 0), m); this.rays.renderOrder = 0; this.rays.frustumCulled = false; this.raySc.add(this.rays); this.raysFor = t;
  }
  /* ------------------------------------------------------------- particles */
  stepParticles(dt, sim) {
    const t = this.tank, S = this.S, ba = this.bubs.geometry.attributes.position, sa = this.snow.geometry.attributes.position, pa = this.pel.geometry.attributes.position, rate = S.bubbles / 40;
    const bsA = this.bubs.geometry.attributes.aS, BS = S.bubbleSize || 2.4, BN = this.bst.length; this.bubs.material.uniforms.uPx.value = this.rd.getDrawingBufferSize(this._dbs2 || (this._dbs2 = new T3.Vector2())).y * .5 / Math.tan(this.cam.fov * Math.PI / 360);
    for (const e of this.emitters) { e.acc = (e.acc || 0) + dt * 9 * rate * (e.rate || 1); while (e.acc > 1) { e.acc -= 1; let b = null; for (let j = 0; j < BN; j++) { const q = this.bst[(this.bptr + j) % BN]; if (q.y < -900) { b = q; this.bptr = (this.bptr + j + 1) % BN; break; } } if (!b) break; const sp = (e.spread || 1) * .8; b.burst = false; b.x = e.x + rr(-sp, sp); b.z = e.z + rr(-sp, sp); b.y = e.y; b.v = rr(14, 24) * (.75 + .25 * (e.size || 1)); b.w = rr(0, TAU); b.s = rr(.55, 1.4) * (e.size || 1); } }
    for (let i = 0; i < BN; i++) { const b = this.bst[i]; if (b.y < -900) { ba.setXYZ(i, 0, -9999, 0); bsA.setX(i, 0); continue; }
      if (b.burst) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const d = Math.max(0, 1 - dt * 2.6); b.vx *= d; b.vz *= d; b.vy = b.vy * d + 5 * dt; if (b.life <= 0 || b.y > t.waterY) { b.y = -999; ba.setXYZ(i, 0, -9999, 0); bsA.setX(i, 0); continue; } }
      else { b.y += b.v * dt * (1 + b.y / 80); b.w += dt * 4; b.x += Math.sin(b.w) * .12; b.z += Math.cos(b.w * .8) * .12; if (b.y > t.waterY) { b.y = -999; ba.setXYZ(i, 0, -9999, 0); bsA.setX(i, 0); continue; } }
      ba.setXYZ(i, b.x, b.y, b.z); bsA.setX(i, b.s * BS * (b.burst ? Math.min(1, b.life * 2.5 + .3) : 1)); }
    bsA.needsUpdate = true;
    ba.needsUpdate = true;
    const n = clamp(S.specks | 0, 0, 900), cur = S.current;
    for (let i = 0; i < n; i++) { const p = this.snp[i]; if (!p.init || p.t !== t) { t.randomPoint(2, 0, 1, p); p.init = true; p.t = t; } p.x += Math.sin(this.clock * .3 + i) * .6 * dt * cur; p.y += (Math.sin(this.clock * .2 + i * 1.7) * .4 - p.v * .5) * dt; p.z += Math.cos(this.clock * .25 + i * .7) * .6 * dt * cur;
      if (t.wall(p.x, p.z, p.y).d > -1 || p.y < t.groundY(p.x, p.z) || p.y > t.waterY) t.randomPoint(2, 0, 1, p); sa.setXYZ(i, p.x, p.y, p.z); }
    sa.needsUpdate = true;
    const fd = sim ? sim.food : []; for (let i = 0; i < 300; i++) { if (i < fd.length) pa.setXYZ(i, fd[i].x, fd[i].y, fd[i].z); else pa.setXYZ(i, 0, -9999, 0); } pa.needsUpdate = true;
  }
  /* ------------------------------------------------------------- decor */
  addDecor(it, obj, info) { this.shDirty = true;
    const rec = { it, obj, h: info.h || 10, r: info.r || 6, base: info.base || 1, sway: info.sway, surface: info.surface, tall: info.tall, sink: info.sink || 0, bubbler: info.bubbler, noObstacle: info.noObstacle, mats: info.mats || [] }; obj.userData.rec = rec; obj.userData.kind = 'decor'; this.decorG.add(obj); this.decor.push(rec); this.placeDecor(rec); return rec;
  }
  removeDecor(rec) { this.shDirty = true; const i = this.decor.indexOf(rec); if (i < 0) return; this.decor.splice(i, 1); this.decorG.remove(rec.obj); rec.obj.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); if (this.sel === rec) this.select(null); }
  placeDecor(rec) { this.shDirty = true;
    const t = this.tank, it = rec.it, o = rec.obj; const p = { x: it.x, y: 0, z: it.z }; if (!it.free) t.clampPoint(p, Math.min(Math.max(1.5, (rec.r || 4) * (it.s || 1) * 1.1), Math.min(t.A, t.B) * .8), 0); it.x = p.x; it.z = p.z; const gy0 = t.groundY(it.x, it.z), room = Math.max(4, (t.waterY - gy0) * .97); rec.se = rec.surface || !(rec.h > 0) || (rec.tall && t.bank) ? (it.s || 1) : Math.min(it.s || 1, room / rec.h);
    const gy = t.groundY(it.x, it.z); o.position.set(it.x, (rec.surface ? t.waterY : gy) + (it.lift || 0) - (rec.sink || 0) * (rec.se || 1), it.z); o.rotation.set((it.tilt || 0) * Math.PI / 180, it.ry || 0, (it.roll || 0) * Math.PI / 180, 'YXZ'); o.scale.setScalar((rec.se || 1) * (rec.base || 1)); o.scale.x *= it.flip ? -1 : 1;
    if (!it.free && !t.bank) this.contain(rec);
    for (const m of rec.mats) { if (m.color && it.tint) { m.color.set(it.tint); } if (m.userData.u && m.userData.u.uA) { m.userData.u.uA.value = m.userData.a0 * (it.sway === undefined ? 1 : it.sway); m.userData.u.uDr.value = it.droop || 0; } }
  }
  /** outermost points of a decor item in its own coordinates (enough to know how far its branches and leaves reach) */
  extents(rec) {
    if (rec.ext) return rec.ext;
    const o = rec.obj, bins = new Map(), p = new V3(), M = new T3.Matrix4(), I = new T3.Matrix4();
    o.updateMatrixWorld(true); I.copy(o.matrixWorld).invert();
    const put = () => { const az = Math.round(Math.atan2(p.z, p.x) * 3.8), lv = Math.round(p.y / Math.max(1, (rec.h || 10) / 5)), r = p.x * p.x + p.z * p.z, k = az + '|' + lv, h = bins.get(k);
      if (!h || r > h.r) bins.set(k, { r, x: p.x, y: p.y, z: p.z }); const t = bins.get('top'); if (!t || p.y > t.y) bins.set('top', { r, x: p.x, y: p.y, z: p.z }); };
    o.traverse(m => {
      if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return;
      const g = (m.userData.lod && m.userData.lod.full) || m.geometry, P = g.attributes.position, step = Math.max(1, Math.floor(P.count / 6000));
      M.multiplyMatrices(I, m.matrixWorld);
      for (let i = 0; i < P.count; i += step) { p.fromBufferAttribute(P, i).applyMatrix4(M); put(); }
    });
    return rec.ext = [...bins.values()];
  }
  /** shrink and slide an item until nothing pokes through the glass or out of the water */
  contain(rec) {
    const t = this.tank, it = rec.it, o = rec.obj, E = this.extents(rec); if (!E.length) return;
    const p = new V3(), w = { d: 0, nx: 0, nz: 1 }, flip = it.flip ? -1 : 1, base = rec.base || 1, keepH = !rec.surface && !(rec.tall && t.bank);
    for (let k = 0; k < 12; k++) {
      o.updateMatrix();
      let worst = 0, xp = 0, xn = 0, zp = 0, zn = 0, top = -1e9, reach = 1;
      for (const e of E) {
        p.set(e.x, e.y, e.z).applyMatrix4(o.matrix); if (p.y > top) top = p.y;
        reach = Math.max(reach, Math.hypot(p.x - o.position.x, p.z - o.position.z));
        t.wall(p.x, p.z, clamp(p.y, 0, t.h), w); const d = w.d + .6; if (d <= 0) continue;
        worst = Math.max(worst, d); const mx = -w.nx * d, mz = -w.nz * d; xp = Math.max(xp, mx); xn = Math.min(xn, mx); zp = Math.max(zp, mz); zn = Math.min(zn, mz);
      }
      const lim = t.waterY - .5, over = keepH && top > lim + .2;
      if (worst <= .2 && !over) break;
      let shrink = 1;
      if (over) shrink = clamp((lim - o.position.y) / Math.max(1, top - o.position.y), .35, .97);
      const squeezed = (xp > .2 && xn < -.2) || (zp > .2 && zn < -.2);
      if (squeezed || (worst > .2 && k >= 4)) shrink = Math.min(shrink, clamp(1 - worst / (reach + worst), .55, .93));
      if (shrink < 1) { rec.se *= shrink; o.scale.setScalar(rec.se * base); o.scale.x *= flip; o.position.y = (rec.surface ? t.waterY : t.groundY(o.position.x, o.position.z)) + (it.lift || 0) - (rec.sink || 0) * rec.se; }
      const sx = xp + xn, sz = zp + zn;
      if (sx || sz) { o.position.x += sx; o.position.z += sz; it.x += sx; it.z += sz; o.position.y = (rec.surface ? t.waterY : t.groundY(o.position.x, o.position.z)) + (it.lift || 0) - (rec.sink || 0) * rec.se; }
    }
  }
  /** custom image texture on a decor item (plants/corals/rocks); url '' restores originals */
  setDecorTex(rec, url) {
    const o = rec.obj, it = rec.it; it.tex = url || '';
    const apply = tex => { o.traverse(c => { if (!c.isMesh) return; const g = c.geometry; if (tex && !g.attributes.uv) { g.computeBoundingBox(); const bb = g.boundingBox, sz = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, 1e-3), P = g.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = (P.getX(i) - bb.min.x) / sz * 2 + P.getZ(i) / sz; uv[i * 2 + 1] = (P.getY(i) - bb.min.y) / sz * 2; } g.setAttribute('uv', new T3.BufferAttribute(uv, 2)); }
      for (const m of [].concat(c.material)) { if (!m.userData.map0) m.userData.map0 = { m: m.map || null, c: m.color.clone() }; if (tex) { m.map = tex; m.color.set(it.tint || '#ffffff'); } else { m.map = m.userData.map0.m; m.color.copy(m.userData.map0.c); } m.needsUpdate = true; } }); };
    if (!url) { apply(null); return; }
    const img = new Image(); img.onload = () => { const tx = new T3.Texture(img); tx.wrapS = tx.wrapT = T3.RepeatWrapping; tx.encoding = T3.sRGBEncoding; tx.anisotropy = 4; tx.needsUpdate = true; apply(tx); }; img.src = url;
  }
  setShadowFlags(o, cast = true) { o.traverse(c => { if (c.isMesh) { c.castShadow = cast; c.receiveShadow = true; } }); }
  obstacles() {
    const out = [], cap = Math.max(34, Math.max(this.tank.w, this.tank.d) * .05); for (const d of this.decor) { const s = d.se || d.it.s || 1, hh = d.h * s, o = d.obj.position; if (hh < 6) continue;
      if (d.noObstacle || (d.item && d.item.cat === 'plants')) { if (hh > 30) out.push({ x: o.x, y: o.y + hh * .5, z: o.z, r: Math.min(d.r * s * .2, 7), soft: true, obj: d.obj }); continue; }
      const r = Math.min(Math.max(d.r, d.h * .45), cap) * s * .55; out.push({ x: o.x, y: o.y + hh * .45, z: o.z, r, obj: d.obj });
      if (hh > r * 2.4) out.push({ x: o.x, y: o.y + hh * .85, z: o.z, r: r * .65, obj: d.obj }); }
    return out;
  }
  bubblerList() { const L = this.decor.filter(d => d.bubbler).map(d => ({ x: d.obj.position.x, y: d.obj.position.y + 2, z: d.obj.position.z, rate: d.it.rate || 1, size: d.it.bsize || 1 })); for (const q of (this.S && this.S.streams) || []) L.push({ x: q.x, y: q.y, z: q.z, rate: q.rate || 1, size: q.size || 1, spread: q.spread || 1 }); return L; }
  select(rec) { this.sel = rec; this.selBox.visible = false; }
  /* ------------------------------------------------------------- camera */
  fit() {
    if (this.immersive()) { const t = this.tank, zc = (t.B - t.inset) * .5; this.ctl.target.set(0, t.waterY * .12, -t.B * .2); this.cam.position.set(0, Math.min(t.waterY * .55, t.waterY - 20), zc); this.ctl.update(); return; }
    const t = this.tank, cam = this.cam, f = cam.fov * Math.PI / 360, asp = Math.max(.4, (this.W - this.vp.l - this.vp.r) / this.H), hh = Math.tan(f);
    const dist = Math.max((t.h * .62) / hh, (Math.max(t.A, t.B * .8) * 1.12) / (hh * asp)) + t.B + 18; this.ctl.target.set(0, t.h * .42, 0); cam.position.set(0, t.h * .55 + 6, dist); this.ctl.update();
  }
  update(dt, sim) {
    this.clock += dt; if (A.Fx && this.fxMats && this.fxMats.length) A.Fx.tick(this, this.S ? this.dayAmt : 1); U.uT.value = this.clock * (this.S ? Math.max(.05, this.S.current) : 1);
    if (this.S && this.S.todAuto) { this.S.tod = (this.S.tod + dt * this.S.todSpeed * .08) % 24; this.todDirty = (this.todDirty || 0) + dt; if (this.todDirty > .25) { this.todDirty = 0; this.look(); if (this.onTod) this.onTod(); } }
    this.stepParticles(dt, sim);
    if (this.tank) { const t = this.tank, d = this.cam.position.distanceTo(this.ctl.target), near = Math.max(1, d - Math.max(t.A, t.B) * .9); this.sc.fog.near = near; this.sc.fog.far = near + (t.w + t.d) * 1.3 / Math.max(.3, this.S.murk); }
    if (this.followFn) this.followFn(dt);
    this.ctl.maxPolarAngle = this.immersive() || this.followFn ? Math.PI * .97 : this.polarNormal; this.ctl.update(); this.limitCam(); const rd = this.rd, P = this.perf, on = this.rays && this.rays.visible && P.rayN > 0;
    this.shF++; if (this.shDirty || (P.sh && this.shF % (innerWidth < 900 ? Math.max(3, P.sh) : P.sh) === 0)) { rd.shadowMap.needsUpdate = true; this.shDirty = false; }
    this.drawScene(rd);
    if (on) {
      const db = rd.getDrawingBufferSize(this._dbs || (this._dbs = new T3.Vector2())), w = Math.max(2, Math.round(db.x * this.rayScale)), h = Math.max(2, Math.round(db.y * this.rayScale)); if (this.rayRT.width !== w || this.rayRT.height !== h) this.rayRT.setSize(w, h); this.compMat.uniforms.uTx.value.set(1 / w, 1 / h);
      const ac = rd.autoClear; rd.setRenderTarget(this.rayRT); rd.setClearColor(0x000000, 1); rd.autoClear = true; rd.render(this.raySc, this.cam); rd.setRenderTarget(null); rd.autoClear = false; rd.render(this.compSc, this.compCam); rd.autoClear = ac;
    }
  }
  /* ------------------------------------------------------------- the picture, with an optional soft background */
  /** the room is layer 1, everything in and under the tank stays on layer 0; lamps light both */
  splitLayers() {
    this.envG.traverse(o => { if (!o.userData.sharp && (o.isMesh || o.isPoints || o.isSprite || o.isLine)) o.layers.set(1); });
    this.sc.traverse(o => { if (o.isLight) o.layers.enableAll(); });
  }
  drawScene(rd) {
    const S = this.S, cam = this.cam, blur = S ? clamp(S.bgBlur || 0, 0, 1) : 0, dim = S ? clamp(S.bgDim || 0, 0, .9) : 0;
    if (!S || (blur < .01 && dim < .01) || this.immersive()) { cam.layers.enableAll(); rd.render(this.sc, cam); return; }
    const P = this.bgP || (this.bgP = this.makeBg()), db = rd.getDrawingBufferSize(P.size), k = blur < .01 ? 1 : blur < .3 ? .5 : blur < .65 ? .33 : .25;
    const w = Math.max(4, Math.round(db.x * k)), h = Math.max(4, Math.round(db.y * k)); if (P.a.width !== w || P.a.height !== h) { P.a.setSize(w, h); P.b.setSize(w, h); }
    const sm = rd.shadowMap.needsUpdate, ac = rd.autoClear, bg = this.sc.background;
    /* 1: the room on its own, into a small picture */
    rd.shadowMap.needsUpdate = false; cam.layers.set(1); rd.setRenderTarget(P.a); rd.autoClear = true; rd.render(this.sc, cam);
    if (blur >= .01) {
      const passes = 1 + Math.round(blur * 2), spread = (.6 + blur * 3.2) * (h / 700) / Math.max(k, .25);
      P.quad.material = P.blur;
      for (let i = 0; i < passes; i++) {
        const r = spread * (1 + i * .9);
        P.blur.uniforms.t.value = P.a.texture; P.blur.uniforms.d.value.set(r / w, 0); rd.setRenderTarget(P.b); rd.render(P.scene, P.cam);
        P.blur.uniforms.t.value = P.b.texture; P.blur.uniforms.d.value.set(0, r / h); rd.setRenderTarget(P.a); rd.render(P.scene, P.cam);
      }
    }
    P.quad.material = P.out; P.out.uniforms.t.value = P.a.texture; P.out.uniforms.k.value = 1 - dim; rd.setRenderTarget(null); rd.render(P.scene, P.cam);
    /* 2: the tank, sharp, on top of it */
    rd.shadowMap.needsUpdate = sm; cam.layers.set(0); this.sc.background = null; rd.autoClear = false; rd.clearDepth(); rd.render(this.sc, cam);
    this.sc.background = bg; rd.autoClear = ac; cam.layers.enableAll();
  }
  makeBg() {
    const rt = () => new T3.WebGLRenderTarget(4, 4, { type: T3.HalfFloatType, minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, depthBuffer: true, stencilBuffer: false });
    const vs = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const blur = new T3.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, d: { value: new T3.Vector2() } }, vertexShader: vs,
      fragmentShader: 'varying vec2 vU;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,vU).rgb*.227;c+=(texture2D(t,vU+d*1.385).rgb+texture2D(t,vU-d*1.385).rgb)*.316;c+=(texture2D(t,vU+d*3.231).rgb+texture2D(t,vU-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}' });
    const out = new T3.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: vs,
      fragmentShader: 'varying vec2 vU;uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(texture2D(t,vU).rgb*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const scene = new T3.Scene(), quad = new T3.Mesh(new T3.PlaneGeometry(2, 2), blur); quad.frustumCulled = false; scene.add(quad);
    return { a: rt(), b: rt(), blur, out, quad, scene, cam: new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), size: new T3.Vector2() };
  }
  /** open habitats (no frame/stand/room) with the walled-stage option: camera lives inside the water volume */
  immersive() { const S = this.S; return !!(this.tank && this.tank.bank); }
  /** keep the camera inside the stage box and/or the tank, depending on the settings */
  limitCam() {
    const S = this.S, t = this.tank, c = this.cam.position; if (!S || !t) return; let moved = false;
    if (this.immersive()) { const m = S.camLimit, hi = m === 'insideAbove' ? t.waterY + t.h * .5 : t.waterY - 3, g = this.ctl.target; const q = { x: c.x, y: 0, z: c.z }; if (m !== 'free') t.clampPoint(q, 6, 0); const y = m === 'free' ? Math.max(c.y, t.groundY(q.x, q.z) + 3) : clamp(c.y, t.groundY(q.x, q.z) + 3, hi); const dx = q.x - c.x, dy = y - c.y, dz = q.z - c.z; if (dx || dy || dz) { c.set(q.x, y, q.z); g.x += dx; g.y += dy; g.z += dz; } const w = { x: g.x, y: 0, z: g.z }; t.clampPoint(w, 4, 0); g.set(w.x, clamp(g.y, t.groundY(w.x, w.z) + 2, t.waterY - 2), w.z); return; }
    if (this.stage && S.boundary) { const g = this.stage, x = clamp(c.x, -g.hx + 8, g.hx - 8), z = clamp(c.z, -g.hz + 8, g.hz - 8), y = clamp(c.y, g.y0 + 4, g.y1 - 8); if (x !== c.x || y !== c.y || z !== c.z) { c.set(x, y, z); moved = true; } }
    const m = S.camLimit; if ((m === 'inside' || m === 'insideAbove') && S.cam !== 'fpv') { const q = { x: c.x, y: t.h * .5, z: c.z }; t.clampPoint(q, 4, 0); const gy = t.groundY(q.x, q.z) + 3, hi = m === 'inside' ? t.waterY - 2 : t.waterY + t.h * .7, y = clamp(c.y, gy, hi); if (q.x !== c.x || q.z !== c.z || y !== c.y) { c.set(q.x, y, q.z); moved = true; } }
    if (moved) this.cam.lookAt(this.ctl.target);
  }
  /** screen position -> decor/fish record */
  pick(ev, canvas) {
    const r = canvas.getBoundingClientRect(), v = new T3.Vector2((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), rc = new T3.Raycaster(); rc.setFromCamera(v, this.cam);
    const hit = rc.intersectObjects([this.decorG, this.fishG], true); for (const h of hit) { let o = h.object; while (o && !o.userData.kind) o = o.parent; if (o) return o.userData; } return null;
  }
  /** ray to the sand: returns {x,z} or null */
  floorPoint(ev, canvas) {
    const r = canvas.getBoundingClientRect(), v = new T3.Vector2((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), rc = new T3.Raycaster(); rc.setFromCamera(v, this.cam);
    const h = rc.intersectObject(this.floorMesh); return h.length ? { x: h[0].point.x, z: h[0].point.z, y: h[0].point.y } : null;
  }
}
A.Scene = Scene;
A.canvasTex = canvasTex; A.dotTex = dot;
})();
