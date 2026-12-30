/* Surprise me: composes a tank the way an aquascaper would - wood as the focal point, rocks at its foot,
   tall plants in the back corners, low plants in front and open sand - all sized to the tank it is in. */
(function () {
const A = window.AQ, clamp = A.clamp;
const rr = (a, b) => a + Math.random() * (b - a), any = a => a[(Math.random() * a.length) | 0];
const PHONE = [['panoramic', 90, 45, 40], ['panoramic', 110, 52, 45], ['cube', 55, 52, 55], ['cylinder', 60, 68, 60], ['hex', 62, 58, 62], ['panoramic', 75, 45, 40]];
const WIDE = [['panoramic', 120, 55, 50], ['panoramic', 160, 62, 55], ['panoramic', 200, 70, 65], ['cube', 70, 65, 70], ['cylinder', 80, 90, 80], ['oval', 130, 60, 60], ['hex', 80, 70, 80]];
const KEEP = ['back', 'frame', 'frameColor', 'stand', 'standColor', 'room', 'env', 'lid', 'lidLight', 'keyColor', 'rayColor', 'keyI', 'rayI', 'raySpread', 'raySharp', 'rayGlow', 'rayHaze', 'rayFade', 'rayAngle', 'rayDir', 'caustics', 'bubbles', 'bubbleSize', 'specks', 'exposure', 'waterColor', 'murk', 'tint', 'hdBackdrop', 'hdCaustics', 'glassTint', 'glassOpacity', 'tod', 'terrain', 'feat', 'noneMode'];

A.compose = async function (o = {}) {
  const App = A.App, S = App.S, small = Math.min(innerWidth, innerHeight) < 600;
  const pickTank = o.first ? (small ? PHONE[0] : WIDE[0]) : any(small ? PHONE : WIDE);
  App.clearDecor(); App.clearFish(); if (App.schools) App.schools.clear();
  for (const k of KEEP) if (A.DEFAULTS[k] !== undefined) S[k] = A.DEFAULTS[k];
  const [shape, w, h, d] = pickTank;
  Object.assign(S, { shape, w, h, d, adaptDecor: false, substrate: any(['sand', 'sand', 'sand', 'gravel', 'white']), subColor: '#ffffff', water: 'clear', relief: .8, fx: [], worldScale: 1, rayHaze: .3, rayI: .25 });
  App.curHab = null; App.rebuildTank(true);
  const t = App.tank, sc = App.scene, round = t.fp !== 'rect', ax = t.A * (round ? .72 : .9), bz = t.B * (round ? .72 : .86);
  const depth = t.waterY - t.groundY(0, 0), f = clamp(Math.sqrt(t.w * t.d) / 62, .75, 1.7), side = Math.random() < .5 ? -1 : 1;
  const jobs = [];
  /* x,z are fractions of the half width / half depth; hh is the wanted height as a fraction of the water depth */
  const put = (id, x, z, hh, extra) => {
    const key = 'p:' + id; if (!App.lib.get(key)) return;
    jobs.push(App.addDecor(Object.assign({ key, x: clamp(x, -1, 1) * ax, z: clamp(z, -1, 1) * bz, s: 1, ry: rr(0, 6.28) }, extra), true).then(rec => {
      if (!rec || !(rec.h > 0)) return; rec.it.s = clamp(depth * hh / rec.h, .12, 6); sc.placeDecor(rec);
    }));
  };
  const some = (n, id, x, z, sx, sz, h0, h1) => { for (let i = 0; i < Math.round(n * f); i++) put(id, x + rr(-sx, sx), z + rr(-sz, sz), rr(h0, h1)); };
  const wood = any(['hd_driftwood', 'hd_driftwood', 'hd_roots']), rock = any(['hd_dragon', 'hd_seiryu', 'hd_boulder']);
  const tallB = any(['hd_rotala', 'hd_red']);
  const mid = any([['hd_crypt', 'hd_anubias'], ['hd_fern', 'hd_crypt'], ['hd_anubias', 'hd_fern']]), low = any([['hd_carpet', 'hd_hairgrass'], ['hd_clover', 'hd_carpet'], ['hd_hairgrass', 'hd_clover']]);
  // focal point: a large piece of wood off centre and forward, a smaller one answering it
  put(wood, side * .22, .02, .8, { ry: rr(-.35, .35) });
  put('hd_driftwood', -side * .5, -.3, .4, { ry: rr(-.6, .6) });
  // rocks gathered at the foot of the wood
  put(rock, side * .42, .2, .24); put(rock, side * .08, .14, .15); put(rock, side * .6, -.04, .18);
  put(rock, -side * .5, .08, .19); put(rock, -side * .3, .24, .09); put(rock, side * .3, .42, .07);
  // planting stays behind the wood: tall grass in one corner, stems in the other, one broad specimen
  some(6, 'hd_vallis', -side * .7, -.74, .22, .18, .55, .85); some(4, tallB, side * .7, -.72, .2, .16, .45, .7);
  some(2, 'hd_vallis', 0, -.84, .3, .1, .4, .6);
  some(2, 'hd_red', -side * .3, -.55, .14, .12, .32, .46);
  put('hd_sword', side * .5, -.55, .34);
  // middle ground
  some(2, mid[0], side * .64, -.2, .16, .16, .13, .19); some(2, mid[1], -side * .68, -.12, .16, .18, .12, .18);
  // low front planting in drifts, sand path left open
  some(5, low[0], -side * .66, .5, .24, .28, .05, .08); some(4, low[0], side * .72, .42, .18, .26, .045, .075);
  some(3, low[1], -side * .34, .1, .16, .14, .045, .07); some(3, 'hd_moss', side * .24, .2, .18, .1, .04, .06);
  await Promise.all(jobs);
  App.afterDecor();
  // a calm freshwater community: one larger shoal, a second small group and a couple of showpieces
  const have = id => App.lib.fishItem(id), choose = ids => any(ids.filter(have));
  const shoal = choose(['penguintetra', 'neonrainbow', 'sumatra', 'congotetra', 'baratanago', 'plush_tetra']), second = choose(['sterbai', 'guppy', 'platy', 'germanram', 'swordtail', 'blackmolly']);
  const show = choose(t.h >= 45 && t.w >= 70 ? ['angelfish', 'dwarfgourami', 'pearlgourami'] : ['dwarfgourami', 'apisto']);
  const n = clamp(f, .8, 1.5);
  S.fishScale = 1.3;
  if (shoal) App.addStock(shoal, Math.round(10 * n));
  if (second) App.addStock(second, Math.round(5 * n));
  if (show) App.addStock(show, 2);
  App.S.cam = 'free'; if (App.setCam) App.setCam('free');
  sc.fit(); App.emit('settings'); App.emit('stock'); App.dirty();
};

const V8 = A.V8;
if (V8) V8.surprise = async function () {
  if (this.busy) return; this.busy = true;
  try { await A.compose(); A.App.toast('🎲 New aquascape'); if (this.saveBtn) this.saveBtn(); } catch (e) { A.fail(e); }
  this.busy = false;
};
})();
