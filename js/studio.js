/* Surprise me: composes a tank the way an aquascaper would - wood as the focal point, rocks at its foot,
   tall plants in the back corners, low plants in front and open sand - all sized to the tank it is in. */
(function () {
const A = window.AQ, clamp = A.clamp;
const rr = (a, b) => a + Math.random() * (b - a), any = a => a[(Math.random() * a.length) | 0];
/* tank sizes by class: [shape, width, height, depth] */
const SIZES = {
  nano: [['nano', 45, 30, 30], ['cube', 40, 40, 40], ['bowl', 45, 40, 45], ['orb', 50, 50, 50], ['cylinder', 40, 55, 40], ['hex', 45, 50, 45]],
  mid: [['panoramic', 90, 45, 40], ['panoramic', 120, 55, 50], ['cube', 60, 60, 60], ['tallCube', 50, 85, 50], ['hexTall', 50, 90, 50], ['cylinder', 60, 80, 60], ['oval', 100, 60, 50], ['wideCube', 100, 45, 100]],
  big: [['panoramic', 160, 65, 60], ['panoramic', 200, 70, 70], ['oval', 160, 70, 70], ['cylinder', 110, 110, 110], ['wideCube', 150, 60, 150], ['panoramic', 180, 90, 65]],
  huge: [['large', 240, 100, 100], ['large', 300, 110, 100], ['oval', 240, 100, 110], ['panoramic', 260, 85, 75]]
};
const CLS = ['nano', 'mid', 'big', 'huge'];
const classOf = t => { const L = t.litres(); return L < 75 ? 'nano' : L < 380 ? 'mid' : L < 1500 ? 'big' : 'huge'; };
/* what lives together: each group is [species to pick from, how many in a nano / mid / big / huge tank] */
const THEMES = {
  community: { name: 'Planted community', fits: 'nano mid big', subs: ['aquasoil', 'oiso', 'sand', 'white', 'tadasuna', 'fuji', 'gravel'], styles: [0, 2, 3], scale: 1.3,
    g: [[['penguintetra', 'neonrainbow', 'sumatra', 'congotetra', 'baratanago', 'plush_tetra'], [6, 10, 18, 26]], [['sterbai', 'guppy', 'platy', 'germanram', 'swordtail', 'blackmolly'], [3, 5, 8, 12]], [['angelfish', 'dwarfgourami', 'pearlgourami', 'apisto'], [1, 2, 3, 4]], [['shrimp_redbee'], [4, 6, 8, 10]]] },
  nanoschool: { name: 'Tiny schoolers', fits: 'nano mid', subs: ['aquasoil', 'white', 'sand', 'black'], styles: [0, 1, 2], scale: 1.4,
    g: [[['neontetra', 'cardinal', 'glowlight', 'akahire', 'espei', 'cherrybarb', 'medaka'], [9, 18, 30, 40]], [['pandacory', 'otocinclus', 'guppy', 'miyuki', 'youkihi'], [3, 5, 8, 10]], [['apisto', 'germanram', 'dwarfgourami'], [1, 1, 2, 2]], [['shrimp_redbee'], [5, 8, 0, 0]]] },
  discus: { name: 'Discus showcase', fits: 'mid big huge', subs: ['sand', 'white', 'tadasuna'], styles: [0, 3], water: 'tea', scale: 1.15,
    g: [[['discus_turq', 'discus_blue', 'discus_red'], [2, 4, 6, 8]], [['discus_red', 'discus_turq', 'discus_blue'], [0, 2, 3, 4]], [['cardinal', 'ramynose', 'neontetra'], [6, 12, 20, 30]], [['sterbai', 'clownloach'], [0, 4, 6, 8]]] },
  goldfish: { name: 'Fancy goldfish', fits: 'nano mid big', subs: ['gravel', 'white', 'pebbles', 'fuji'], styles: [1], scale: 1,
    g: [[['oranda', 'ranchu', 'ryukin', 'azumanishiki'], [2, 3, 5, 7]], [['wakin', 'comet', 'shubunkin'], [1, 3, 5, 8]], [['ryukin', 'oranda', 'ranchu'], [0, 2, 3, 4]]] },
  koi: { name: 'Koi pool', fits: 'big huge', subs: ['pebbles', 'slate', 'gravel'], styles: ['pond'], scale: 1,
    g: [[['koi_kohaku'], [0, 3, 4, 5]], [['koi_showa'], [0, 2, 3, 4]], [['koi_ogon', 'nishikigoi'], [0, 2, 3, 4]], [['medaka', 'motsugo'], [0, 6, 12, 16]]] },
  monster: { name: 'Big predators', fits: 'big huge', subs: ['sand', 'black', 'slate'], styles: [0], water: 'tea', scale: 1,
    g: [[['asianarowana', 'silverarowana'], [0, 1, 2, 2]], [['gar', 'oscar', 'blackbass'], [0, 3, 4, 6]], [['clownloach', 'garra'], [0, 5, 8, 12]]] },
  stream: { name: 'Mountain stream', fits: 'mid big huge', subs: ['gravel', 'pebbles', 'slate', 'tadasuna'], styles: [1], scale: 1,
    g: [[['oikawa_male', 'kawamutsu', 'ayu'], [4, 8, 14, 20]], [['iwana', 'yamame', 'amago'], [1, 2, 4, 6]], [['yoshinobori', 'shimadojou', 'motsugo'], [3, 5, 8, 10]], [['shrimp_tenaga'], [0, 2, 3, 4]]] },
  reef: { name: 'Coral reef', fits: 'nano mid big huge', subs: ['coral', 'white', 'sand'], styles: ['reef'], water: 'reef', marine: true, scale: 1.2,
    g: [[['kakurekumanomi'], [2, 3, 4, 6]], [['debasuzume', 'rurisuzume', 'royalgramma', 'akanehanagoi'], [4, 9, 16, 24]], [['nanyouhagi', 'kiirohagi', 'tatejima'], [0, 2, 4, 6]], [['hatatate', 'honsomewake', 'mandarin', 'fueyakko'], [1, 3, 4, 6]], [['squid_kouika'], [0, 0, 1, 1]]] },
  sea: { name: 'Open sea', fits: 'big huge', subs: ['sand', 'white', 'slate'], styles: ['sea'], water: 'deep', marine: true, scale: 1,
    g: [[['maiwashi', 'kibinago', 'urumeiwashi'], [0, 14, 24, 36]], [['aji', 'saba', 'shimaaji', 'isaki'], [0, 6, 9, 12]], [['madai', 'kurodai', 'buri', 'kanpachi'], [0, 2, 3, 5]]] },
  shrimpery: { name: 'Shrimp garden', fits: 'nano mid', subs: ['aquasoil', 'black', 'sand', 'oiso'], styles: [0, 2, 3], scale: 1.5,
    g: [[['shrimp_redbee'], [14, 22, 0, 0]], [['shrimp_tenaga'], [1, 2, 0, 0]], [['neontetra', 'akahire', 'espei', 'otocinclus'], [5, 8, 0, 0]]] },
  squid: { name: 'Squid waters', fits: 'big huge', subs: ['sand', 'black', 'slate'], styles: ['reef', 'sea'], water: 'deep', marine: true, scale: 1,
    g: [[['squid_aori'], [0, 0, 3, 5]], [['squid_kouika'], [0, 0, 1, 2]], [['maiwashi', 'kibinago', 'nenbutsu'], [0, 0, 14, 22]]] }
};
const last = {};
const fresh = (k, list) => { const l = list.filter(v => v !== last[k]); return (last[k] = any(l.length ? l : list)); };
/* draws from a bag, so every entry comes up once before any repeats */
const bags = {};
const deal = (k, list) => { let b = bags[k]; if (!b || !b.length) b = bags[k] = list.filter(v => v !== last[k]).sort(() => Math.random() - .5); return (last[k] = b.pop()); };
const themeFor = (cls, marine) => fresh('theme', Object.keys(THEMES).filter(k => THEMES[k].fits.includes(cls) && (marine === undefined || !!THEMES[k].marine === marine)));
const KEEP = ['back', 'frame', 'frameColor', 'stand', 'standColor', 'room', 'env', 'lid', 'lidLight', 'keyColor', 'rayColor', 'keyI', 'rayI', 'raySpread', 'raySharp', 'rayGlow', 'rayHaze', 'rayFade', 'rayAngle', 'rayDir', 'caustics', 'bubbles', 'bubbleSize', 'specks', 'exposure', 'waterColor', 'murk', 'tint', 'hdBackdrop', 'hdCaustics', 'glassTint', 'glassOpacity', 'tod', 'terrain', 'feat', 'noneMode'];

function stockFish(App, S, key, cls) {
  const th = THEMES[key], i = CLS.indexOf(cls), used = new Set();
  S.fishScale = th.scale || 1;
  for (const [ids, n] of th.g) {
    if (!n[i]) continue;
    const l = ids.filter(id => App.lib.fishItem(id) && !used.has(id)); if (!l.length) continue;
    const id = fresh('g' + ids[0], l); used.add(id); App.addStock(id, n[i]);
  }
}

A.compose = async function (o = {}) {
  const App = A.App, S = App.S, small = Math.min(innerWidth, innerHeight) < 600;
  /* o.keep: 'fish' = new decor around the same fish, 'decor' = new fish in the same scape, nothing = a whole new tank */
  const keep = o.keep || '';
  const marine = App._theme && THEMES[App._theme] ? !!THEMES[App._theme].marine : false;
  if (keep !== 'fish') { App.clearFish(); if (App.schools) App.schools.clear(); }
  if (keep === 'decor') { const c = classOf(App.tank); App._theme = themeFor(c, marine); stockFish(App, S, App._theme, c); App.emit('stock'); App.dirty(); return; }
  App.clearDecor();
  let cls = 'mid', theme = App._theme || 'community', look = '';
  if (o.first) {
    theme = 'community';
    for (const k of KEEP) if (A.DEFAULTS[k] !== undefined) S[k] = A.DEFAULTS[k];
    const [shape, w, h, d] = small ? SIZES.mid[0] : SIZES.mid[1];
    Object.assign(S, { shape, w, h, d, adaptDecor: false, substrate: any(THEMES.community.subs), subColor: '#ffffff', water: 'clear', relief: .8, fx: [], worldScale: 1, rayHaze: .3, rayI: .25 });
    App.curHab = null; App.rebuildTank(true);
  } else if (!keep) {
    /* a new size class every time (huge tanks come up less often, especially on a small screen) */
    cls = fresh('cls', small ? ['nano', 'nano', 'mid', 'mid', 'big', 'big', 'huge'] : ['nano', 'mid', 'mid', 'big', 'big', 'huge', 'huge']);
    theme = themeFor(cls);
    const th = THEMES[theme], [shape, w, h, d] = fresh('size', SIZES[cls]);
    for (const k of KEEP) if (A.DEFAULTS[k] !== undefined) S[k] = A.DEFAULTS[k];
    const water = th.water || 'clear', wv = A.WATER[water];
    const room = deal('room', Object.keys(A.ROOMS || { living: 1 }));
    const lights = [['Daylight', '#fff0d6'], ['Cool white', '#e4f1ff'], ['Golden hour', '#ffd7a0']]; if (th.marine) lights.push(['Actinic blue', '#9cc2ff']);
    const lname = fresh('light', lights.map(l => l[0])), key = lights.find(l => l[0] === lname)[1];
    const frame = any(['thin', 'thin', 'none', 'full']), round = /cylinder|bowl|orb|oval|hex/.test(shape);
    Object.assign(S, { shape, w, h, d, adaptDecor: false, substrate: any(th.subs), subColor: '#ffffff', water, relief: .8, fx: [], worldScale: 1, rayHaze: .3, rayI: .25,
      room, keyColor: key, frame: round && frame === 'full' ? 'thin' : frame, stand: any(['walnut', 'black', 'white', 'oak']) });
    if (S.frame === 'full') S.frameColor = '#0b0d10';
    if (wv) { S.waterColor = wv.color; S.murk = wv.murk; S.tint = wv.tint; }
    App.curHab = null; App.rebuildTank(true);
    look = th.name + ' · ' + w + ' cm ' + (A.SHAPES[shape] ? A.SHAPES[shape].label.toLowerCase() : 'tank') + ' · ' + ((A.ROOMS && A.ROOMS[room]) || room);
  } else cls = classOf(App.tank);
  App._theme = theme;
  const t = App.tank, sc = App.scene, round = t.fp !== 'rect', ax = t.A * (round ? .72 : .9), bz = t.B * (round ? .72 : .86);
  const depth = t.waterY - t.groundY(0, 0), f = clamp(Math.sqrt(t.w * t.d) / 62, .55, 1.8), side = Math.random() < .5 ? -1 : 1;
  const jobs = [];
  /* x,z are fractions of the half width / half depth; hh is the wanted height as a fraction of the water depth */
  const put = (id, x, z, hh, extra) => {
    const key = 'p:' + id; if (!App.lib.get(key)) return;
    jobs.push(App.addDecor(Object.assign({ key, x: clamp(x, -1, 1) * ax, z: clamp(z, -1, 1) * bz, s: 1, ry: rr(0, 6.28) }, extra), true).then(rec => {
      if (!rec || !(rec.h > 0)) return; /* sized by height, but a wide piece must not fill a small tank */
      rec.it.s = clamp(Math.min(depth * hh / rec.h, Math.min(t.w, t.d * 1.6) * (.1 + hh * .28) / (rec.r || 6)), .12, 6); sc.placeDecor(rec);
    }));
  };
  const some = (n, id, x, z, sx, sz, h0, h1) => { for (let i = 0; i < Math.round(n * f); i++) put(id, x + rr(-sx, sx), z + rr(-sz, sz), rr(h0, h1)); };
  const wood = any(['hd_driftwood', 'hd_driftwood', 'hd_roots']), rock = any(['hd_dragon', 'hd_seiryu', 'hd_boulder']);
  const tallB = any(['hd_rotala', 'hd_red']);
  const mid = any([['hd_crypt', 'hd_anubias'], ['hd_fern', 'hd_crypt'], ['hd_anubias', 'hd_fern']]), low = any([['hd_carpet', 'hd_hairgrass'], ['hd_clover', 'hd_carpet'], ['hd_hairgrass', 'hd_clover']]);
  /* several ways of laying out a scape, so asking again really changes it */
  const styles = THEMES[theme].styles; let style = any(styles); if (style === App._style && styles.length > 1) style = any(styles.filter(x => x !== App._style)); App._style = style;
  if (style === 'reef') {
    const rk = 'hd_boulder';
    put(rk, side * .28, -.2, .46, { ry: rr(-.6, .6) }); put(rk, side * .52, -.02, .24); put(rk, side * .05, .02, .16); put(rk, -side * .5, -.25, .34); put(rk, -side * .66, .05, .17);
    some(3, 'staghorn', side * .5, -.62, .3, .16, .3, .48); some(3, 'branch', -side * .55, -.58, .3, .18, .28, .46); some(2, 'fan', side * .1, -.78, .5, .1, .3, .45);
    some(2, 'table', -side * .2, -.45, .25, .12, .2, .3); some(3, 'brain', side * .35, .28, .35, .18, .09, .15); some(4, 'mushroom', -side * .45, .34, .35, .2, .06, .1);
    some(3, 'zoa', side * .55, .45, .3, .2, .05, .09); some(3, 'anemone', -side * .2, .12, .4, .2, .1, .16); some(3, 'duster', side * .6, .1, .2, .2, .1, .16); some(2, 'star', 0, .62, .6, .14, .03, .05);
  } else if (style === 'pond') {
    put('hd_boulder', side * .7, -.4, .34); put('hd_boulder', -side * .74, -.5, .26); put('hd_seiryu', side * .55, -.6, .3); put('hd_boulder', -side * .55, -.3, .14);
    some(8, 'hd_vallis', 0, -.8, .9, .14, .45, .8); some(4, 'hd_hairgrass', side * .7, .45, .25, .25, .05, .09); some(4, 'hd_hairgrass', -side * .7, .45, .25, .25, .05, .09);
  } else if (style === 'sea') {
    put('hd_boulder', side * .6, -.45, .42); put('hd_boulder', side * .78, -.2, .24); put('hd_boulder', -side * .7, -.55, .3); put('hd_boulder', -side * .5, -.4, .14);
    some(5, 'seagrass', -side * .5, .3, .35, .3, .08, .16); some(5, 'seagrass', side * .55, .35, .35, .3, .07, .14); some(3, 'fan', side * .65, -.7, .25, .12, .2, .32);
  } else if (style === 0) {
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
  } else if (style === 1) {
    // stone garden: a tall main stone with companions, carpet and grass, no wood
    const st = any(['hd_seiryu', 'hd_dragon']);
    put(st, side * .25, -.05, .62, { ry: rr(-.4, .4) }); put(st, side * .45, .05, .36); put(st, side * .06, .06, .26); put(st, -side * .5, -.1, .34); put(st, -side * .64, .05, .18);
    put(st, side * .7, .22, .13); put(st, -side * .28, .25, .09); put(st, side * .12, .38, .06);
    some(6, 'hd_hairgrass', 0, -.7, .85, .2, .14, .26); some(3, 'hd_vallis', -side * .75, -.78, .15, .1, .5, .7);
    some(6, 'hd_carpet', -side * .45, .42, .4, .26, .04, .07); some(6, 'hd_carpet', side * .55, .4, .3, .26, .04, .07); some(3, 'hd_clover', side * .3, -.3, .3, .16, .05, .09);
  } else if (style === 2) {
    // valley: planted banks on both sides with an open path running to the back
    for (const k of [-1, 1]) {
      put(any(['hd_driftwood', 'hd_roots']), k * .55, -.18, rr(.45, .62), { ry: rr(-.5, .5) }); put(rock, k * .4, .12, .2); put(rock, k * .66, .2, .26); put(rock, k * .24, .34, .08);
      some(3, k < 0 ? 'hd_vallis' : tallB, k * .72, -.72, .18, .18, .55, .82); some(2, mid[k < 0 ? 0 : 1], k * .7, .02, .16, .18, .13, .2);
      some(4, low[k < 0 ? 0 : 1], k * .6, .48, .24, .22, .045, .075); some(2, 'hd_red', k * .45, -.6, .12, .1, .3, .44);
    }
    some(3, 'hd_moss', 0, -.62, .14, .1, .04, .07);
  } else {
    // jungle: one central piece of roots wrapped in dense planting
    put('hd_roots', 0, -.15, .75, { ry: rr(0, 6.28) }); put(wood, side * .35, .05, .4);
    put(rock, -side * .3, .18, .18); put(rock, side * .16, .24, .12); put(rock, -side * .62, .3, .1);
    some(5, 'hd_vallis', -.55, -.76, .3, .14, .6, .85); some(5, tallB, .55, -.74, .3, .14, .5, .75); put('hd_sword', -side * .5, -.36, .42); put('hd_sword', side * .62, -.42, .36);
    some(3, 'hd_red', side * .25, -.55, .24, .14, .3, .46); some(4, mid[0], -side * .55, 0, .26, .18, .13, .2); some(4, mid[1], side * .55, .02, .26, .18, .12, .18);
    some(5, low[1], 0, .48, .8, .2, .045, .07);
  }
  await Promise.all(jobs);
  App.afterDecor();
  if (!keep) stockFish(App, S, theme, cls);
  App.S.cam = 'free'; if (App.setCam) App.setCam('free');
  sc.fit(); App.emit('settings'); App.emit('stock'); App.dirty();
  return look;
};

const V8 = A.V8;
if (V8) V8.surprise = async function () {
  if (this.busy) return; this.busy = true;
  try { const what = await A.compose(); A.App.toast('🎲 ' + (what || 'New aquascape')); if (this.saveBtn) this.saveBtn(); } catch (e) { A.fail(e); }
  this.busy = false;
};
})();
