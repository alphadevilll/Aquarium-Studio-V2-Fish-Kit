// Headless stress test of the fish brain + tank shapes.  Run: node tools/test-core.js
global.window = global; require('../js/core.js'); const AQ = window.AQ;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const IDS = ['angelfish','guppy','tuna','koi','goby','reefShark','barracuda','jellyfish','octopus','seaTurtle','reefCrab','duck','giantClam','stingray','morayEel','clownfish','cardinalfish','blueTang','frog','dolphin','turboSnail'];
for (const shape of Object.keys(AQ.SHAPES)) {
  const fp = AQ.footprint(shape, 120, 60);
  ok(fp.inside(fp.cx, fp.cz), shape + ' centre inside');
  for (let i = 0; i < 200; i++) { const q = fp.rand(3); ok(fp.inside(q.x, q.z, 2.9), shape + ' rand inside'); }
  const p = { x: 500, z: -400 }; fp.clamp(p, 2); ok(fp.inside(p.x, p.z, 1.9), shape + ' clamp far point -> inside');
  AQ.terrain.d = 60;
  const W = AQ.worldDefaults(); W.fp = fp; W.waterY = 55; W.obstacles = [{ x: 0, y: 10, z: 0, r: 12 }, { x: 20, y: 8, z: 10, r: 9 }];
  for (const id of IDS) for (let n = 0; n < (AQ.fishProfile(id).schooling ? 8 : 2); n++) { const f = AQ.newFish(AQ.fishProfile(id), W); AQ.assignGroup(f, W); W.fish.push(f); }
  const stat = {}; let worst = '', maxTurn = 0, nan = 0, outside = 0, reversals = 0, steps = 0;
  const last = new Map(W.fish.map(f => [f, f.yaw]));
  W.foods.push({ x: 0, y: 30, z: 0 });
  for (let t = 0; t < 90; t += 1 / 60) {
    W.time = t; if (Math.abs(t - 45) < .01) W.foods.push({ x: 10, y: 40, z: 5 }, { x: -10, y: 35, z: 0 });
    for (const f of W.fish) {
      const y0 = f.yaw; AQ.stepFish(f, W, 1 / 60); steps++;
      if (![f.pos.x, f.pos.y, f.pos.z, f.yaw, f.pitch, f.roll, f.speed].every(Number.isFinite)) nan++;
      if (!fp.inside(f.pos.x, f.pos.z, 0)) outside++;
      const dy = Math.abs(AQ.U.wrap(f.yaw - y0)) * 60; if ((f.mode === 'swim' || f.mode === 'floor') && dy / f.sp.turn > maxTurn) { maxTurn = dy / f.sp.turn; worst = f.sp.id + ' ' + f.state; }
      const s = stat[f.sp.id] || (stat[f.sp.id] = { v: 0, n: 0, y: 0, mn: 1e9, mx: 0 }); s.v += f.speed; s.n++; s.y += f.pos.y; s.mn = Math.min(s.mn, f.pos.y); s.mx = Math.max(s.mx, f.pos.y);
    }
    W.foods = W.foods.filter(x => !x.dead);
  }
  ok(nan === 0, shape + ' NaN positions: ' + nan); ok(outside === 0, shape + ' fish outside footprint: ' + outside);
  ok(maxTurn < 2.6, shape + ' turn rate exceeded (x' + maxTurn.toFixed(2) + ') worst: ' + worst);
  if (shape === 'rect' || shape === 'round') {
    console.log('--', shape, 'mean speed cm/s and y-range by species');
    for (const id of IDS) { const s = stat[id]; console.log('  ', id.padEnd(14), (s.v / s.n).toFixed(1).padStart(6), 'cm/s  y', s.mn.toFixed(1), '..', s.mx.toFixed(1)); }
    const moving = IDS.filter(id => AQ.fishProfile(id).kind !== 'sessile').every(id => stat[id].v / stat[id].n > .3); ok(moving, shape + ' every non-sessile species moves');
    console.log('  foods left after feeding:', W.foods.length);
  }
}
console.log(fails ? fails + ' FAILURES' : 'ALL CORE TESTS PASSED');
process.exit(fails ? 1 : 0);
