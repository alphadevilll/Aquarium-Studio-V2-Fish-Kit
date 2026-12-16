/* Aquarium Studio - water features: waterfalls, underwater waterfalls (brine falls) and whirlpools. Pure scene decoration driven by S.fx = [{t:'fall'|'under'|'whirl', x, z, a, s}] */
(function () {
const A = window.AQ = window.AQ || {}, T3 = window.THREE, clamp = A.clamp;
const VS = 'varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
const HASH = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}';
const FALL = 'varying vec2 vUv;varying vec3 vW;uniform float uT,uUnder,uDay;uniform vec3 uC;' + HASH
  + 'void main(){float x=vUv.x,y=vUv.y;float edge=smoothstep(0.,.12,x)*smoothstep(1.,.88,x);float sp=mix(1.6,.5,uUnder);'
  + 'float s=n(vec2(x*26.,y*3.+uT*sp*3.))*.55+n(vec2(x*60.+3.,y*8.+uT*sp*5.5))*.3+n(vec2(x*130.,y*18.+uT*sp*9.))*.15;'
  + 'float a=smoothstep(.28,.75,s)*edge;a*=mix(smoothstep(0.,.06,y),1.,0.)*smoothstep(1.,.97,y);'
  + 'float foam=smoothstep(.12,0.,y)*(.5+.5*n(vec2(x*40.,uT*4.)));vec3 c=mix(vec3(.82,.93,1.),uC,uUnder*.55)*(.55+.45*uDay);'
  + 'gl_FragColor=vec4(c,clamp(a*mix(.8,.42,uUnder)+foam*.7*edge,0.,1.));}';
const WHIRL = 'varying vec2 vUv;varying vec3 vW;uniform float uT,uDay;uniform vec3 uC,uCen;' + HASH
  + 'void main(){vec2 d=vW.xz-uCen.xz;float ang=atan(d.y,d.x),r=length(d);float sp=ang/6.2832*5.+vUv.y*7.-uT*.9;'
  + 'float s=n(vec2(fract(sp)*9.,vUv.y*4.))*.6+n(vec2(sp*21.,vUv.y*11.-uT*2.))*.4;float a=smoothstep(.35,.8,s)*smoothstep(0.,.12,vUv.y)*smoothstep(1.,.8,vUv.y)*.65;'
  + 'gl_FragColor=vec4(mix(vec3(.55,.8,.9),uC,.4)*(.5+.5*uDay)+.25,a);}';
const MIST = 'varying vec2 vUv;uniform float uT;' + HASH + 'void main(){vec2 p=vUv-.5;float r=length(p)*2.;float a=smoothstep(1.,.2,r)*(.5+.5*n(p*6.+uT*.4))*.4;gl_FragColor=vec4(vec3(.9,.96,1.),a);}';
A.Fx = {
  clear(sc) { if (sc.fxG) { sc.sc.remove(sc.fxG); sc.fxG.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); sc.fxG = null; } sc.fxMats = []; },
  build(sc) {
    this.clear(sc); const S = sc.S, t = sc.tank; if (!S || !t || !S.fx || !S.fx.length) return; const g = sc.fxG = new T3.Group(); sc.sc.add(g);
    for (const f of S.fx) {
      const gy = t.groundY(f.x, f.z), wy = t.waterY, sz = f.s || 1;
      if (f.t === 'fall' || f.t === 'under') {
        const under = f.t === 'under', W = f.r ? f.r * .55 : Math.min(t.A, t.B) * .1 * sz + 14, top = under ? Math.min(wy * .8, gy + wy * .55) : (f.hb ? f.hb - 4 : wy + 95), bot = under ? gy + 1 : wy - 2;
        const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, uniforms: { uT: { value: 0 }, uUnder: { value: under ? 1 : 0 }, uDay: { value: 1 }, uC: { value: new T3.Color(S.waterColor || '#1288a0') } }, vertexShader: VS, fragmentShader: FALL });
        const mesh = new T3.Mesh(new T3.PlaneGeometry(W, Math.max(10, top - bot), 1, 1), m); mesh.position.set(f.x, (top + bot) / 2, f.z); mesh.rotation.y = f.a || 0; mesh.renderOrder = 6; g.add(mesh); sc.fxMats.push(m);
        const mm = new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 } }, vertexShader: VS, fragmentShader: MIST }); sc.fxMats.push(mm);
        for (let i = 0; i < 3; i++) { const q = new T3.Mesh(new T3.PlaneGeometry(W * (1.6 + i * .5), W * (1.2 + i * .4)), mm); q.position.set(f.x + Math.sin((f.a || 0)) * 3, bot + 3 + i * 3, f.z + Math.cos((f.a || 0)) * 3); q.rotation.x = -Math.PI / 2; q.renderOrder = 7; g.add(q); }
      } else if (f.t === 'whirl') {
        const R = Math.min(t.A, t.B) * .12 * sz + 18, top = wy - 1, h = Math.max(20, top - gy);
        const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, uniforms: { uT: { value: 0 }, uDay: { value: 1 }, uC: { value: new T3.Color(S.waterColor || '#1288a0') }, uCen: { value: new T3.Vector3(f.x, 0, f.z) } }, vertexShader: VS, fragmentShader: WHIRL });
        const geo = new T3.CylinderGeometry(R, R * .12, h, 56, 8, true), mesh = new T3.Mesh(geo, m); mesh.position.set(f.x, gy + h / 2, f.z); mesh.renderOrder = 6; g.add(mesh); sc.fxMats.push(m);
      }
    }
  },
  tick(sc, day) { if (!sc.fxMats) return; for (const m of sc.fxMats) { m.uniforms.uT.value = sc.clock; if (m.uniforms.uDay) m.uniforms.uDay.value = day === undefined ? 1 : day; } },
  /** pick a sensible spot for a new feature */
  spot(tank, type) {
    const t = tank, A_ = t.A - t.inset, B_ = t.B - t.inset;
    if (type === 'whirl') { for (let i = 0; i < 40; i++) { const x = (Math.random() * 2 - 1) * A_ * .7, z = (Math.random() * 2 - 1) * B_ * .7; if (t.groundY(x, z) < t.waterY * .4) return { x, z, a: 0, s: 1 }; } return { x: 0, z: 0, a: 0, s: 1 }; }
    for (let i = 0; i < 80; i++) { const side = (Math.random() * 4) | 0, u = Math.random() * .8 + .1, x0 = side < 2 ? (side ? 1 : -1) : (u * 2 - 1), z0 = side < 2 ? (u * 2 - 1) : (side === 2 ? 1 : -1), dx = -x0 * (side < 2 ? 1 : 0), dz = -z0 * (side < 2 ? 0 : 1), a = Math.atan2(-dx, -dz);
      for (let e = 0; e < 1; e += .02) { const x = x0 * t.A * (side < 2 ? 1 - e * .5 : 1), z = z0 * t.B * (side < 2 ? 1 : 1 - e * .5), gy = t.groundY(x, z); if (gy < t.waterY + (type === 'fall' ? 30 : -t.waterY * .45)) { if (Math.abs(x) > t.A - t.inset || Math.abs(z) > t.B - t.inset) break;
        if (type === 'fall') { const r = clamp(Math.min(t.A, t.B) * .2, 90, 520), hb = t.waterY * 1.7 + 60, px = x + dx * 4, pz = z + dz * 4; return { x: px, z: pz, a: Math.atan2(dx, dz), s: 1, r, hb, cx: px - dx * r * .9, cz: pz - dz * r * .9 }; }
        return { x: x + dx * 4, z: z + dz * 4, a: Math.atan2(dx, dz), s: 1 }; } } }
    return { x: 0, z: -t.B * .5, a: 0, s: 1 };
  },
};
})();
