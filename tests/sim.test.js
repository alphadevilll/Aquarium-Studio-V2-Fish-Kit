// Headless stress test of the fish brain across every tank shape.  node tests/sim.test.js
global.window = global; require('../js/data.js'); require('../js/tank.js'); require('../js/sim.js');
const A = window.AQ; let fails = 0; const per = {}; const bad = (m) => { fails++; const k = m.split(' ')[0], kk = m.split(' ')[1]; per[k] = per[k] || {}; per[k][kk] = (per[k][kk] || 0) + 1; if (process.env.V && fails < 40) console.log('  FAIL', m); };
const SPEC = [['guppy', 8, 'school'], ['tuna', 6, 'school'], ['clownfish', 3, 'school'], ['angelfish', 2, 'solo'], ['reefShark', 1, 'solo'], ['stingray', 1, 'solo'], ['koi', 3, 'school'], ['jellyfish', 2, 'solo'], ['reefCrab', 2, 'solo'], ['turboSnail', 1, 'solo'], ['duck', 1, 'solo'], ['giantClam', 1, 'solo'], ['dolphin', 1, 'solo'], ['morayEel', 1, 'solo']];
for (const shape of Object.keys(A.SHAPES)) {
  const T = new A.Tank(shape, 0, 0, 0, { relief: 1, level: .94 }), sim = new A.Sim(T), cap = A.capLen(1e9, T);
  const f = Math.max(.15, Math.min(1, T.litres() / 330)), os = Math.min(1, Math.sqrt(f) * 1.1); sim.obstacles.push({ x: T.A * .3, y: 8 * os, z: 0, r: 9 * os }, { x: -T.A * .35, y: 6 * os, z: T.B * .2, r: 7 * os });
  let gid = 0; for (const [id, n, soc] of SPEC) { const pf = A.fishProfile(id), len = Math.min(pf.len, cap), g = soc === 'school' ? id + '#' + (gid++) : null; for (let i = 0; i < Math.max(1, Math.round(n * f)); i++) sim.add({ key: id, prof: pf, len, group: g, social: soc }); }
  const dt = 1 / 60, N = 60 * 150, pos0 = new Map(), maxYaw = {}, stat = { wall: 0, frames: 0, spin: 0 }, win = new Map(); let fed = 0;
  sim.agents.forEach(a => { win.set(a, { x: a.x, y: a.y, z: a.z, yaw: 0, n: 0, path: 0 }); });
  for (let i = 0; i < N; i++) {
    if (i === 60 * 30) sim.drop(0, 0, 30);
    if (i === 60 * 100) sim.params.night = true; if (i === 60 * 125) sim.params.night = false;
    const before = sim.agents.map(a => a.yaw); sim.step(dt);
    sim.agents.forEach((a, k) => {
      const w = win.get(a), pf = a.prof;
      if (![a.x, a.y, a.z, a.yaw, a.pitch, a.roll, a.speed].every(Number.isFinite)) return bad(`${shape} ${a.key} NaN at ${i}`);
      const wd = T.wall(a.x, a.z, a.y).d; stat.frames++; if (wd > -1) stat.wall++;
      if (wd > 1.5) bad(`${shape} ${a.key} outside glass by ${wd.toFixed(1)} at ${i}`);
      const g = T.groundY(a.x, a.z); if (a.y < g - .6 || a.y > T.waterY + .8) bad(`${shape} ${a.key} y=${a.y.toFixed(1)} outside [${g.toFixed(1)},${T.waterY.toFixed(1)}] at ${i}`);
      let dy = a.yaw - before[k]; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      if (Math.abs(dy) > .08) bad(`${shape} ${a.key} yaw jump ${dy.toFixed(2)} at ${i}`);
      w.yaw += dy; w.path += a.speed * dt; if (Math.abs(a.roll) > .5 || Math.abs(a.pitch) > .9) bad(`${shape} ${a.key} roll/pitch ${a.roll.toFixed(2)} ${a.pitch.toFixed(2)}`);
      if (a.speed > pf.cruise * a.len * 5 + 1) bad(`${shape} ${a.key} speed ${a.speed.toFixed(1)}`);
      if (++w.n === 60 * 12) { // 12 s window: spinning in place?
        const disp = Math.hypot(a.x - w.x, a.y - w.y, a.z - w.z), swims = a.kind === 'swimmer' && !sim.params.night && i < 60 * 95;
        const rad = w.path / Math.max(.01, Math.abs(w.yaw)); if (swims && Math.abs(w.yaw) > 2 * Math.PI && rad < .6 * a.len) { stat.spin++; bad(`${shape} ${a.key} spinning: turned ${(w.yaw / Math.PI).toFixed(1)}pi, circle radius ${rad.toFixed(1)}cm vs len ${a.len}`); }
        if (swims && !a.prof.predator && disp < .8 * a.len && a.state === 'swim') bad(`${shape} ${a.key} stuck: moved ${disp.toFixed(1)}cm in 12s (len ${a.len}) t=${(i/60).toFixed(0)} spd=${a.speed.toFixed(1)} st=${a.state} pin=${(a.pin||0).toFixed(1)} yaw=${a.yaw.toFixed(2)} pos=${[a.x,a.y,a.z].map(v=>v.toFixed(0))} wall=${T.wall(a.x,a.z,a.y).d.toFixed(1)}`);
        w.x = a.x; w.y = a.y; w.z = a.z; w.yaw = 0; w.n = 0; w.path = 0;
      }
    });
  }
  const eaten = 30 - sim.food.filter(f => f.alive).length;
  const sp = {}; sim.agents.forEach(a => { (sp[a.kind] = sp[a.kind] || []).push(a.ratio); });
  console.log(shape.padEnd(10), 'wall-contact', (100 * stat.wall / stat.frames).toFixed(1) + '%', 'food eaten', eaten + '/30', 'agents', sim.agents.length, Object.entries(sp).map(([k, v]) => k + ' r=' + (v.reduce((s, x) => s + x, 0) / v.length).toFixed(2)).join(' '));
}
console.log(JSON.stringify(per));
console.log(fails ? `\n${fails} FAILURES` : '\nALL SIM CHECKS PASSED'); process.exit(fails ? 1 : 0);
