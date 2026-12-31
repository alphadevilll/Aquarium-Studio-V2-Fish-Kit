/* Aquarium Studio 4 - data tables: species rules, tank shapes, presets, habitat recipes. Pure data + tiny helpers. */
(function () {
const A = window.AQ = window.AQ || {};
A.clamp = (x, a, b) => Math.min(b, Math.max(a, x));
A.lerp = (a, b, t) => a + (b - a) * t;
A.pretty = id => String(id).replace(/_\d+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([a-zA-Z])(\d)/g, '$1 $2').replace(/^./, c => c.toUpperCase());

/* ---------- fish: real-world body length in cm, cruise speed in body-lengths/second ---------- */
// kind: swimmer | jelly | crawler | surface | sessile      zone: [lo,hi] fraction of water column
const FR = [
  [/shark/, { len: 90, cruise: .9, turn: 1.1, predator: 1, zone: [.3, .8], tags: ['predator', 'reef', 'big'] }],
  [/barracuda/, { len: 100, cruise: 1.2, turn: 1.4, predator: 1, zone: [.35, .85], tags: ['predator', 'reef', 'big'] }],
  [/dolphin/, { len: 200, cruise: 1.3, turn: 1.1, zone: [.35, .9], tags: ['ocean', 'big'] }],
  [/jelly/, { kind: 'jelly', len: 16, cruise: .3, zone: [.2, .9], tags: ['jelly', 'reef', 'ocean', 'fantasy'] }],
  [/octopus/, { kind: 'crawler', len: 40, cruise: .5, turn: 2, tags: ['crawler', 'reef', 'ruins'] }],
  [/mantisShrimp/i, { kind: 'crawler', len: 12, cruise: .6, tags: ['crawler', 'reef'] }],
  [/crab|lobster/i, { kind: 'crawler', len: 6, cruise: .8, tags: ['crawler', 'reef', 'lagoon'] }],
  [/shrimp/i, { kind: 'crawler', len: 5, cruise: .7, tags: ['crawler', 'reef'] }],
  [/snail|slug/i, { kind: 'crawler', len: 6, cruise: .15, tags: ['crawler', 'reef', 'garden'] }],
  [/urchin/i, { kind: 'crawler', len: 8, cruise: .1, tags: ['crawler', 'reef'] }],
  [/aphid/i, { kind: 'crawler', len: 1, cruise: .5, tags: ['crawler', 'garden'] }],
  [/mantis/i, { kind: 'crawler', len: 6, cruise: .4, tags: ['crawler', 'garden'] }],
  [/clam/i, { kind: 'sessile', len: 30, tags: ['crawler', 'reef'] }],
  [/turtle/i, { len: 60, cruise: .55, turn: 1, zone: [.25, .85], tags: ['big', 'reef', 'lagoon'] }],
  [/stingray|manta/i, { len: 70, cruise: .6, turn: 1.1, zone: [.03, .25], flat: 1, tags: ['reef', 'big'] }],
  [/moray|eel/i, { len: 90, cruise: .45, turn: 1.6, predator: 1, zone: [.02, .3], tags: ['predator', 'ruins', 'reef'] }],
  [/coelacanth/i, { len: 120, cruise: .4, turn: 1, predator: 1, zone: [.1, .5], tags: ['predator', 'big', 'ocean'] }],
  [/grouper/i, { len: 55, cruise: .5, turn: 1.2, predator: 1, zone: [.1, .5], tags: ['predator', 'reef', 'ruins'] }],
  [/duck|gull/i, { kind: 'surface', len: 40, cruise: .5, tags: ['lagoon'] }],
  [/penguin/i, { len: 65, cruise: 1.2, turn: 1.8, zone: [.2, .8], tags: ['arctic'] }],
  [/crocodile|alligator|gator|caiman/i, { kind: 'amph', len: 200, cruise: .4, turn: .9, predator: 1, zone: [.05, .4], tags: ['predator', 'lagoon', 'big'] }],
  [/frog|beelzebufo/i, { kind: 'crawler', len: 9, cruise: .5, tags: ['crawler', 'lagoon', 'garden'] }],
  [/clownfish/i, { len: 9, cruise: 1.2, school: [2, 3], zone: [.2, .6], tags: ['reef'] }],
  [/gramma/i, { len: 7, cruise: 1.2, school: [3, 6], zone: [.2, .65], tags: ['reef', 'ruins'] }],
  [/cardinal/i, { len: 8, cruise: 1, school: [5, 9], zone: [.15, .55], tags: ['reef', 'ruins', 'garden'] }],
  [/firefish/i, { len: 8, cruise: 1.3, school: [3, 6], zone: [.3, .8], tags: ['reef'] }],
  [/yellowTang/i, { len: 18, cruise: 1.1, school: [3, 6], zone: [.2, .8], tags: ['reef'] }],
  [/blueTang/i, { len: 25, cruise: 1.1, school: [3, 5], zone: [.2, .8], tags: ['reef', 'garden'] }],
  [/foxface|rabbitfish/i, { len: 20, cruise: .9, school: [1, 2], zone: [.15, .7], tags: ['reef'] }],
  [/angelfish/i, { len: 15, cruise: .8, school: [1, 3], zone: [.25, .8], tags: ['reef', 'garden', 'lagoon', 'ruins'] }],
  [/wrasse/i, { len: 10, cruise: 1.5, school: [1, 2], zone: [.1, .7], tags: ['reef'] }],
  [/guppy/i, { len: 4.5, cruise: 1.5, school: [5, 10], zone: [.2, .85], tags: ['garden', 'lagoon'] }],
  [/koi/i, { len: 35, cruise: .6, school: [2, 4], zone: [.12, .6], tags: ['pond'] }],
  [/tuna/i, { len: 60, cruise: 1.5, turn: 1.4, school: [4, 8], zone: [.25, .88], tags: ['ocean', 'big'] }],
  [/goby/i, { kind: 'crawler', len: 8, cruise: .7, tags: ['crawler', 'garden', 'pond', 'reef'] }],
  [/reefFish/i, { len: 12, cruise: 1, school: [2, 4], zone: [.2, .8], tags: ['reef'] }],
];
A.fishProfile = function (id) {
  let o = {};
  for (const [re, v] of FR) if (re.test(id)) { o = v; break; }
  const len = o.len || 15, kind = o.kind || 'swimmer', c = o.cruise || 1;
  return {
    id, kind, len, cruise: c, turn: o.turn || A.clamp(3.2 - Math.log10(len + 1) * 1.1, 1, 3.2), predator: !!o.predator,
    school: o.school || (len <= 12 && kind === 'swimmer' ? [3, 6] : [1, 1]), zone: o.zone || [.15, .85], flat: !!o.flat,
    maxPitch: o.flat ? .35 : (o.predator ? .5 : .7), tags: o.tags || ['reef', 'garden'],
    note: ({ jelly: 'drifts and pulses', crawler: 'walks on the floor', surface: 'floats on the surface', sessile: 'stays put' })[kind] || (o.predator ? 'predator, patrols' : (o.school ? 'schools' : 'swims')),
  };
};

/** longest a fish may be in this tank (cm): keeps big species believable instead of absurd */
A.capLen = (len, T) => Math.min(len, .19 * Math.min(T.w, T.d * 1.4, T.h * 1.6));

/* ---------- pack models: which category, size as a fraction of the tank ---------- */
const WOOD = /log|root|snag|dead|trunk|scorchedTree/i, CORAL = /anemone|xenia|polyp|coral|mushroom|bladder|fungus/i;
A.modelCat = function (folder, id) {
  if (folder === 'fish') return 'fish';
  if (folder === 'props') return 'props';
  if (folder === 'plants') { if (WOOD.test(id)) return 'wood'; if (CORAL.test(id)) return 'corals'; if (/ramada|planter|basket|pot$|swing/i.test(id)) return 'props'; return 'plants'; }
  return 'props';
};
const PR = [
  [/seagrass|grass|reed|sugarCane|horsetail|bamboo|taro|marram|meadow|corn|cowParsley/i, { h: .34, sway: 1 }],
  [/algae|kelp|frond/i, { h: .5, sway: 1.1 }], [/lily/i, { h: .05, sway: .15, surface: 1 }],
  [/fern|moss|leafLitter|pile|weed|thistle|daisy|dandelion|celandine|iceplant|tumble|buddleia|ti|williams/i, { h: .24, sway: .6 }],
  [/tree|palm|pine|redwood|maple|magnolia|ginkgo|cottonwood|rowan|espino|mesquite|sapling|coppice|banana|nopal|araucaria/i, { h: .65, sway: .3 }],
  [/bush|shrub|sage|creosote|thorn|columnar|mahute/i, { h: .34, sway: .45 }],
  [/anemone|xenia|polyp|coral|mushroom|bladder|fungus/i, { h: .18, sway: .6 }],
  [/log$/i, { h: .28, sway: 0 }], [/root|snag|dead|trunk/i, { h: .5, sway: 0 }],
];
A.plantProfile = id => { for (const [re, v] of PR) if (re.test(id)) return v; return { h: .3, sway: .5 }; };
const PP = [
  [/castle|gatehouse|saloon|shack|tent|mine|fountain|windmill|pool|jet|halfTrack|dragonSkeleton|ramada|crashBarrier|airport/i, { f: .85 }],
  [/skull|chest|orb|cart|table|rack|sign|board|churn|stair|ladder|trough|forge|stand/i, { f: .45 }],
  [/ball|apple|basketball/i, { f: .16 }], [/vent|bubbleColumn/i, { f: .4, emit: 1 }],
  [/fence|railing|string|light|run$|bunting|vine|guirnalda|festoon|papel|clothes|windsock|beacon/i, { f: .7 }],
];
A.propProfile = id => { for (const [re, v] of PP) if (re.test(id)) return v; return { f: .38 }; };

/* ---------- tank shapes (cm) ---------- */
A.SHAPES = {
  panoramic: { label: 'Panoramic display', fp: 'rect', prof: 'straight', dims: [120, 55, 50] },
  nano: { label: 'Nano tank', fp: 'rect', prof: 'straight', dims: [45, 30, 30] },
  cube: { label: 'Cube', fp: 'rect', prof: 'straight', dims: [60, 60, 60] },
  tallCube: { label: 'Tall cube', fp: 'rect', prof: 'straight', dims: [50, 85, 50] },
  wideCube: { label: 'Wide shallow cube', fp: 'rect', prof: 'straight', dims: [100, 45, 100] },
  large: { label: 'Large oceanarium', fp: 'rect', prof: 'straight', dims: [240, 100, 100] },
  cylinder: { label: 'Cylinder', fp: 'ellipse', prof: 'straight', dims: [60, 80, 60], lockD: 1 },
  oval: { label: 'Oval cylinder', fp: 'ellipse', prof: 'straight', dims: [100, 60, 50] },
  hex: { label: 'Hexagon', fp: 'hex', prof: 'straight', dims: [60, 55, 60], lockD: 1 },
  hexTall: { label: 'Tall hexagon', fp: 'hex', prof: 'straight', dims: [50, 90, 50], lockD: 1 },
  bowl: { label: 'Glass bowl', fp: 'ellipse', prof: 'bowl', dims: [45, 40, 45], lockD: 1 },
  orb: { label: 'Orb', fp: 'ellipse', prof: 'orb', dims: [50, 50, 50], lockD: 1, lockH: 1 },
};
A.SUBS = {
  mud: { label: 'River mud', b: [86, 68, 52], c: [[104, 84, 64], [64, 50, 40], [120, 98, 76], [48, 40, 34]], r: [1.5, 5] },
  clay: { label: 'Red clay', b: [150, 94, 64], c: [[170, 108, 74], [124, 76, 52], [188, 128, 92], [96, 60, 44]], r: [2, 6] },
  slate: { label: 'Slate / bedrock', b: [84, 88, 92], c: [[104, 108, 112], [62, 66, 70], [130, 132, 134], [44, 46, 50]], r: [3, 9] },
  peat: { label: 'Peat / leaf litter', b: [58, 44, 30], c: [[84, 62, 40], [40, 30, 22], [104, 80, 50], [70, 76, 40]], r: [2, 6] },
  gravel: { label: 'Natural gravel', b: [188, 168, 138], c: [[200, 180, 150], [130, 112, 90], [225, 210, 185], [96, 86, 74], [165, 140, 110]], r: [2, 6] },
  sand: { label: 'Fine sand', b: [173, 160, 129], c: [[179, 167, 136], [163, 149, 117], [185, 176, 148]], r: [1, 2.2] },
  white: { label: 'White sand', b: [184, 182, 176], c: [[190, 188, 184], [176, 173, 165], [195, 193, 190]], r: [1, 2] },
  black: { label: 'Black sand', b: [34, 34, 38], c: [[52, 52, 58], [24, 24, 28], [70, 70, 78], [16, 16, 20]], r: [1, 2.4] },
  soil: { label: 'Planted soil', b: [52, 40, 32], c: [[70, 54, 42], [40, 32, 26], [88, 70, 54], [30, 26, 22]], r: [1.5, 4] },
  coral: { label: 'Crushed coral', b: [176, 176, 168], c: [[187, 187, 180], [163, 162, 152], [195, 191, 184], [148, 145, 134]], r: [1.5, 4.5] },
  pebbles: { label: 'River pebbles', b: [120, 116, 108], c: [[150, 144, 134], [96, 92, 86], [176, 168, 150], [70, 70, 68], [130, 112, 96]], r: [5, 11] },
  lava: { label: 'Volcanic grit', b: [74, 44, 38], c: [[100, 60, 48], [50, 34, 30], [130, 80, 60], [28, 24, 24]], r: [2, 6] },
  aquasoil: { label: 'Aqua soil (brown)', b: [54, 36, 24], c: [[86, 58, 38], [62, 42, 28], [108, 76, 50], [42, 28, 20]], r: [3, 5], lit: .2 },
  fuji: { label: 'Fuji sand (black)', b: [30, 29, 30], c: [[58, 55, 54], [26, 25, 27], [84, 78, 74], [14, 14, 16], [96, 72, 58]], r: [1.6, 3.4], lit: .16 },
  oiso: { label: 'Oiso sand', b: [126, 120, 106], c: [[190, 180, 158], [86, 84, 80], [150, 118, 88], [222, 214, 196], [52, 52, 52], [132, 140, 128]], r: [1.8, 3.6], lit: .14 },
  tadasuna: { label: 'Tada river sand', b: [150, 112, 74], c: [[188, 142, 96], [122, 86, 56], [214, 180, 136], [164, 104, 66], [96, 82, 68]], r: [1.6, 3.8], lit: .14 },
};
/** grains of one floor type painted into a canvas (the tank floor and the picker pictures use the same routine) */
A.drawSub = function (x, W, H, sub, n) {
  const rr = (a, b) => a + Math.random() * (b - a); x.fillStyle = `rgb(${sub.b})`; x.fillRect(0, 0, W, H);
  for (let i = 0; i < n; i++) { const c = sub.c[(Math.random() * sub.c.length) | 0], r = rr(sub.r[0], sub.r[1]) * .9 + .6, px = Math.random() * W, py = Math.random() * H;
    x.fillStyle = `rgb(${c[0] + rr(-10, 10) | 0},${c[1] + rr(-10, 10) | 0},${c[2] + rr(-10, 10) | 0})`; x.beginPath(); x.ellipse(px, py, r, r * rr(.7, 1), Math.random() * 3, 0, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = .7; x.stroke();
    if (sub.lit) { x.fillStyle = `rgba(255,244,225,${sub.lit * rr(.4, 1.4)})`; x.beginPath(); x.ellipse(px - r * .25, py - r * .3, r * .45, r * .3, -.6, 0, Math.PI * 2); x.fill(); } }
};
const subPics = {};
A.subThumb = function (key) {
  if (subPics[key]) return subPics[key];
  const c = document.createElement('canvas'); c.width = c.height = 112; const x = c.getContext('2d'), s = A.SUBS[key]; A.drawSub(x, 112, 112, s, s.r[1] > 7 ? 130 : s.r[0] < 1.3 ? 520 : 330);
  const g = x.createRadialGradient(44, 40, 10, 56, 56, 84); g.addColorStop(0, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(0,0,0,.34)'); x.fillStyle = g; x.fillRect(0, 0, 112, 112);
  return subPics[key] = c.toDataURL('image/jpeg', .86);
};
A.WATER = {
  clear: { label: 'Crystal clear', color: '#1288a0', murk: .75, haze: 1, tint: .16 },
  tropical: { label: 'Tropical turquoise', color: '#18a8b8', murk: .9, haze: 1.1, tint: .2 },
  reef: { label: 'Reef blue', color: '#1488d0', murk: .95, haze: 1.2, tint: .22 },
  deep: { label: 'Deep ocean', color: '#0a40a0', murk: 1.1, haze: 1, tint: .26 },
  tea: { label: 'Blackwater tea', color: '#4a2a10', murk: 1.9, haze: .7, tint: .3 },
  algae: { label: 'Green algae bloom', color: '#2b6a1c', murk: 2.1, haze: .8, tint: .3 },
  murky: { label: 'Murky river', color: '#5a5030', murk: 2.6, haze: .6, tint: .34 },
  arctic: { label: 'Arctic ice blue', color: '#4aa0c0', murk: .7, haze: 1.3, tint: .14 },
};
A.STANDS = { walnut: 'Walnut cabinet', black: 'Black cabinet', white: 'White cabinet', oak: 'Pale oak cabinet', metal: 'Metal frame', open: 'Open legs', pedestal: 'Stone pedestal', none: 'No stand' };
A.FRAMES = { none: 'Frameless glass', thin: 'Thin silicone edge', trim: 'Plastic top trim', full: 'Full metal frame' };
A.BACKS = { water: 'Open water (default)', black: 'Black', blue: 'Blue gradient', teal: 'Teal gradient', reef: 'Painted reef', kelp: 'Painted kelp forest', rocks: 'Rock wall', sun: 'Sunlit water', custom: 'My photo' };
// sky: [top, mid, bottom]  floor colour  sun glow
A.ENVS = {
  st_ocean: { label: 'Ocean-blue studio', g: 'Studio', sky: ['#1f6fa8', '#0f3f6b', '#07223f'], floor: '#0b2c4a' },
  st_midnight: { label: 'Midnight navy', g: 'Studio', sky: ['#0c1d33', '#061224', '#020914'], floor: '#07101c' },
  st_deep: { label: 'Deep-sea blue', g: 'Studio', sky: ['#08507f', '#052e55', '#02122b'], floor: '#041c36' },
  st_lagoon: { label: 'Lagoon teal', g: 'Studio', sky: ['#17a39a', '#0d6670', '#06303a'], floor: '#0a4047' },
  st_sunset: { label: 'Warm sunset', g: 'Studio', sky: ['#4a3a6a', '#d1805f', '#7a4350'], floor: '#4a2c3c', sun: ['#ffb27a', .5, .1] },
  st_lavender: { label: 'Soft lavender', g: 'Studio', sky: ['#6e62a8', '#a58ac4', '#5b4a85'], floor: '#4d4073' },
  st_black: { label: 'Black gallery', g: 'Studio', sky: ['#0a0e14', '#05070b', '#020304'], floor: '#0a0d12' },
  st_white: { label: 'Bright white studio', g: 'Studio', sky: ['#f4f8fa', '#e6eef2', '#d4dfe5'], floor: '#dbe4e9' },
  beach: { label: 'Tropical beach (dusk)', g: 'Outdoor', sky: ['#2c6a9a', '#f2b27a', '#e8d8b0'], floor: '#d8c490', sun: ['#fff0c0', .6, .15] },
  forest: { label: 'Forest clearing', g: 'Outdoor', sky: ['#6fa0b8', '#b8d4b0', '#2f5a2a'], floor: '#2f4a24' },
  arctic: { label: 'Arctic ice', g: 'Outdoor', sky: ['#1a3a5a', '#7ab4d4', '#dcecf6'], floor: '#e6f0f6' },
  volcano: { label: 'Volcanic twilight', g: 'Outdoor', sky: ['#1a0e14', '#8a2c1a', '#3a1410'], floor: '#241210', sun: ['#ff8a40', .4, .08] },
  grotto: { label: 'Moonlit grotto', g: 'Fantasy', sky: ['#06061a', '#24306a', '#0a1030'], floor: '#0a1030' },
  city: { label: 'Rooftop city night', g: 'Fantasy', sky: ['#07080f', '#2a2050', '#0f0c1c'], floor: '#14121e' },
  custom: { label: 'Custom colours', g: 'Custom', sky: ['#1f6fa8', '#0f3f6b', '#07223f'], floor: '#0b2c4a' },
  photo: { label: 'My photo (360°)', g: 'Custom', sky: ['#1f6fa8', '#0f3f6b', '#07223f'], floor: '#0b2c4a' },
};

/* ---------- habitat recipes. p:... = procedural item, m:id = pack model. [item, count, zone] zone: back|mid|front|focal|any ---------- */
A.HABITATS = {
  planted: { label: 'Planted river', sub: 'gravel', water: 'clear', tank: null,
    decor: [['p:driftwood', 1, 'focal'], ['p:boulder', 2, 'mid'], ['p:hair', 5, 'front'], ['p:lawn', 2, 'front'], ['p:vallis', 4, 'back'], ['p:sword', 3, 'mid'], ['p:cabomba', 4, 'back'], ['p:anubias', 2, 'mid'], ['p:javafern', 2, 'mid'], ['p:ludwigia', 2, 'back'], ['p:bubbler', 1, 'back']],
    fish: [['guppy', 9], ['cardinalfish', 6], ['angelfish', 2], ['goby', 2], ['skunkCleanerShrimp', 3]] },
  iwagumi: { label: 'Iwagumi stone garden', sub: 'white', water: 'clear',
    decor: [['p:seiryu', 3, 'focal'], ['p:seiryu', 3, 'mid'], ['p:lawn', 6, 'front'], ['p:pebbles', 3, 'front'], ['p:rotala', 2, 'back'], ['p:javamoss', 2, 'mid']],
    fish: [['cardinalfish', 10], ['cleanerWrasse', 2], ['skunkCleanerShrimp', 4]] },
  jungle: { label: 'Jungle riverbed', sub: 'soil', water: 'tea',
    decor: [['p:roots', 2, 'focal'], ['p:mopani', 1, 'mid'], ['p:cobble', 4, 'front'], ['p:crypt', 5, 'mid'], ['p:wisteria', 3, 'back'], ['p:hornwort', 3, 'back'], ['p:lotus', 2, 'back'], ['p:lilypad', 3, 'surface']],
    fish: [['guppy', 12], ['angelfish', 3], ['goby', 3], ['reefCrab', 2]] },
  reef: { label: 'Coral reef', sub: 'coral', water: 'reef',
    decor: [['p:cave', 1, 'focal'], ['p:arch', 1, 'mid'], ['p:boulder', 2, 'mid'], ['p:branch', 5, 'mid'], ['p:table', 2, 'back'], ['p:brain', 3, 'front'], ['p:mushroom', 4, 'front'], ['p:fan', 2, 'back'], ['p:duster', 4, 'front'], ['p:zoa', 3, 'front'], ['p:anemone', 3, 'mid'], ['p:barrel', 2, 'back'], ['p:star', 2, 'front']],
    fish: [['clownfish', 3], ['blueTang', 4], ['yellowTang', 5], ['royalGramma', 5], ['firefish', 4], ['angelfish', 2], ['cleanerShrimp', 2], ['reefCrab', 1], ['seaUrchin', 2]] },
  reefled: { label: 'Reef showcase (blue LEDs)', sub: 'white', water: 'deep',
    set: { back: 'black', frame: 'full', frameColor: '#050505', stand: 'black', standColor: '#0a0a0a', lid: true, lidLight: '#6aa8ff', keyColor: '#6fa0ff', rayColor: '#5a8cff', keyI: .95, exposure: .9, env: 'st_ocean', room: 'gallery', tint: .12, glassTint: '#cfe4ff' },
    decor: [['p:table', 3, 'back'], ['p:staghorn', 5, 'back'], ['p:branch', 6, 'mid'], ['p:pillar', 3, 'mid'], ['p:bushy', 4, 'mid'], ['p:fan', 3, 'back'], ['p:brain', 4, 'front'], ['p:mushroom', 6, 'front'], ['p:zoa', 6, 'front'], ['p:duster', 5, 'front'], ['p:star', 3, 'front'], ['p:bubble', 3, 'mid'], ['p:anemone', 3, 'mid'], ['p:carpet', 2, 'front'], ['p:arch', 1, 'mid'], ['p:boulder', 2, 'mid']],
    fish: [['clownfish', 3], ['blueTang', 3], ['yellowTang', 4], ['royalGramma', 5], ['firefish', 4], ['cleanerShrimp', 2], ['reefCrab', 1]] },
  kelp: { label: 'Kelp forest', sub: 'soil', water: 'tropical', tank: [300, 150, 120],
    decor: [['p:boulder', 5, 'mid'], ['p:slate', 3, 'focal'], ['p:kelp', 18, 'any'], ['p:sealettuce', 4, 'front'], ['p:redalgae', 4, 'mid'], ['p:anemone', 3, 'front'], ['p:whip', 3, 'back']],
    fish: [['tuna', 10], ['reefGrouper', 2], ['seaTurtle', 1], ['stingray', 1], ['yellowTang', 6]] },
  cichlid: { label: 'Rock cave (cichlid)', sub: 'sand', water: 'tropical',
    decor: [['p:cave', 1, 'focal'], ['p:dragon', 3, 'mid'], ['p:terrace', 1, 'back'], ['p:lava', 3, 'mid'], ['p:pebbles', 3, 'front'], ['p:vallis', 3, 'back'], ['p:pipe', 1, 'front']],
    fish: [['rabbitfish', 2], ['foxfaceRabbitfish', 2], ['blueTang', 3], ['grouper', 1]] },
  koi: { label: 'Koi pond', sub: 'pebbles', water: 'tropical', tank: [170, 70, 75],
    decor: [['p:boulder', 4, 'mid'], ['p:cobble', 5, 'front'], ['p:archwood', 1, 'focal'], ['p:vallis', 6, 'back'], ['p:lilypad', 5, 'surface'], ['p:lotus', 2, 'back'], ['p:eelgrass', 4, 'mid']],
    fish: [['koi', 6], ['goby', 3]] },
  ruins: { label: 'Sunken ruins', sub: 'sand', water: 'deep', tank: [200, 90, 90],
    decor: [['p:column', 3, 'focal'], ['p:amphora', 3, 'mid'], ['p:conch', 3, 'front'], ['p:boulder', 3, 'back'], ['p:seagrass', 4, 'front'], ['p:fan', 3, 'back'], ['p:caulerpa', 3, 'mid'], ['p:whip', 3, 'back']],
    fish: [['morayEel', 1], ['reefGrouper', 2], ['royalGramma', 6], ['seaTurtle', 1], ['octopus', 1]] },
  blackwater: { label: 'Blackwater wood', sub: 'black', water: 'tea',
    decor: [['p:manzanita', 2, 'focal'], ['p:roots', 2, 'mid'], ['p:hollowlog', 1, 'front'], ['p:twigs', 3, 'front'], ['p:javafern', 3, 'mid'], ['p:marimo', 4, 'front'], ['p:stump', 1, 'back']],
    fish: [['cardinalfish', 10], ['firefish', 6], ['cleanerShrimp', 3]] },
  ocean: { label: 'Open ocean', sub: 'sand', water: 'deep', tank: [300, 130, 130],
    decor: [['p:boulder', 4, 'back'], ['p:seagrass', 6, 'front'], ['p:pillar', 3, 'mid']],
    fish: [['tuna', 12], ['dolphin', 1], ['reefShark', 2], ['stingray', 2], ['moonJellyfish', 6], ['seaTurtle', 2]] },
};

/* ---------- defaults for every setting ---------- */
A.DEFAULTS = {
  adaptDecor: false, perfMode: 'auto', shape: 'panoramic', w: 120, h: 55, d: 50, waterLevel: .94, glassOpacity: .07, glassTint: '#9fe8e8', frame: 'thin', frameColor: '#0f1418', lid: false, lidLight: '#fff4e0',
  stand: 'walnut', standColor: '#4a3322', standH: 70, substrate: 'gravel', wallSub: 'same', bgBlur: .2, bgDim: 0, moss: false, hitch: false, noneMode: 'open', timeScale: 1, roomSkirtOn: false, roomSkirt: '#b9b2a6', roomWallOn: false, roomWall: '#d8cfc0', roomFloorOn: false, roomFloor: '#7a5a3a', roomCeilOn: false, roomCeil: '#eeeae0', roomLamp: 0, roomLampColor: '#fff2d8', roomLampPos: 'ceiling', terrain: 'natural', bankW: 1, bankH: 1, sideN: true, sideS: true, sideE: true, sideW: true, feat: 'none', fx: [], trunks: true, trunkDen: 1, wallRough: 1, worldScale: 1, subColor: '#ffffff', relief: 1,
  back: 'water', backA: '#0b3d4a', backB: '#021016',
  water: 'clear', waterColor: '#1288a0', murk: 1, tint: .16,
  exposure: .8, keyI: .8, sat: 1.3, streams: [], rig: { mode: 'chase', dist: 3.5, spin: 1.5, auto: false, every: 30, randAngle: false }, bubbleSize: 1.1, predation: true, respawnEaten: true, boundary: true, camLimit: 'free', keyColor: '#fff0d6', rayI: .2, raySpread: .65, raySharp: 1.5, rayGlow: 0, rayHaze: .1, rayFade: 1.35, rayAngle: 29, rayDir: 30, rayColor: '#cff7e4',
  caustics: 0, current: 1, waves: 1, bubbles: 100, specks: 0, tod: 13.5, todAuto: false, todSpeed: .1, nightRest: true,
  env: 'st_ocean', envTop: '#1f6fa8', envMid: '#0f3f6b', envBot: '#07223f', envFloor: '#0b2c4a', room: 'living',
  fishScale: 1, fishSpeed: .7, school: 2.5, activity: 1.3, feed: 10,
  fishKitMotion: 'auto', fishKitPectAuto: false,
  fov: 40, spin: false, spinSpeed: .5, cam: 'free', shadows: true, quality: 1,
};

/* ---- wetland, mangrove and river habitats (researched layouts: marginal fringe at the banks, trunks with buttress roots standing in the water, knees/breathing roots clustered around them, plant beds in drifts) ---- */
Object.assign(A.HABITATS, {
  cypress: { label: 'Cypress swamp (bayou)', sub: 'peat', water: 'tea', tank: [260, 100, 110],
    decor: [['p:cyptrunk', 3, 'mid'], ['p:cypknees', 6, 'mid'], ['p:bogwood', 2, 'focal'], ['p:swampgrass', 6, 'front'], ['p:reeds', 4, 'back'], ['p:hornwort', 3, 'back'], ['p:wisteria', 3, 'mid'], ['p:lilypad', 4, 'surface'], ['p:frogbit', 2, 'surface'], ['p:javamoss', 2, 'mid']],
    fish: [['guppy', 10], ['angelfish', 2], ['goby', 3], ['cardinalfish', 5]] },
  mangrove: { label: 'Mangrove lagoon', sub: 'mud', water: 'tropical', tank: [260, 100, 110],
    decor: [['p:mangrove', 4, 'back'], ['p:pneumato', 5, 'mid'], ['p:mangleaf', 4, 'mid'], ['p:seagrass', 6, 'front'], ['p:eelgrass', 4, 'front'], ['p:roots', 2, 'focal'], ['p:boulder', 2, 'mid'], ['p:sealettuce', 2, 'front'], ['p:conch', 2, 'front']],
    fish: [['rabbitfish', 4], ['cardinalfish', 8], ['goby', 3], ['guppy', 8], ['stingray', 1], ['reefCrab', 2]] },
  igapo: { label: 'Flooded Amazon forest', sub: 'soil', water: 'tea', tank: [260, 100, 110],
    decor: [['p:trunk', 3, 'mid'], ['p:roots', 3, 'focal'], ['p:mopani', 2, 'mid'], ['p:crypt', 5, 'front'], ['p:sword', 3, 'mid'], ['p:javafern', 3, 'mid'], ['p:hair', 3, 'front'], ['p:ludwigia', 2, 'back']],
    fish: [['angelfish', 5], ['guppy', 12], ['cardinalfish', 8], ['goby', 2]] },
  seagrass: { label: 'Seagrass meadow', sub: 'sand', water: 'tropical', tank: [300, 90, 130],
    decor: [['p:seagrass', 16, 'front'], ['p:eelgrass', 10, 'mid'], ['p:boulder', 2, 'back'], ['p:conch', 3, 'front'], ['p:sealettuce', 3, 'mid'], ['p:caulerpa', 3, 'front']],
    fish: [['seaTurtle', 1], ['rabbitfish', 5], ['goby', 3], ['stingray', 1], ['cardinalfish', 8]] },
  stream: { label: 'Mountain stream', sub: 'pebbles', water: 'clear', tank: [240, 80, 100],
    decor: [['p:cobble', 9, 'front'], ['p:boulder', 5, 'mid'], ['p:seiryu', 2, 'focal'], ['p:javamoss', 4, 'mid'], ['p:lawn', 3, 'front'], ['p:anubias', 3, 'mid'], ['p:hair', 4, 'front'], ['p:bogwood', 1, 'back'], ['p:trunk', 1, 'back']],
    fish: [['goby', 6], ['cardinalfish', 8], ['guppy', 8]] },
  tidepool: { label: 'Tidal rock pool', sub: 'coral', water: 'tropical', tank: [200, 70, 100],
    decor: [['p:boulder', 6, 'mid'], ['p:seiryu', 3, 'focal'], ['p:anemone', 3, 'mid'], ['p:star', 2, 'front'], ['p:zoa', 4, 'front'], ['p:sealettuce', 4, 'front'], ['p:redalgae', 4, 'mid'], ['p:pebbles', 3, 'front']],
    fish: [['goby', 4], ['cleanerShrimp', 3], ['reefCrab', 4], ['seaUrchin', 4], ['clownfish', 2], ['octopus', 1]] },
  bayou: { label: 'Muddy river with sunken trees', sub: 'mud', water: 'murky', tank: [260, 100, 110],
    decor: [['p:trunk', 3, 'mid'], ['p:driftwood', 3, 'focal'], ['p:bogwood', 3, 'mid'], ['p:cobble', 4, 'front'], ['p:reeds', 5, 'back'], ['p:lotus', 2, 'back'], ['p:lilypad', 3, 'surface']],
    fish: [['koi', 4], ['goby', 3], ['guppy', 6]] },
});
Object.assign(A.HABITATS, {
  gorge: { label: 'Gorge river (cliffs, falls, whirlpool)', sub: 'pebbles', water: 'clear', tank: [260, 100, 110], set: { feat: 'gorge' }, fxAuto: [['fall', 2], ['whirl', 1]],
    decor: [['p:cobble', 8, 'front'], ['p:boulder', 4, 'mid'], ['p:seiryu', 2, 'focal'], ['p:javamoss', 4, 'mid'], ['p:hair', 3, 'front'], ['p:bogwood', 1, 'back'], ['p:trunk', 1, 'back']],
    fish: [['goby', 6], ['cardinalfish', 8], ['guppy', 6]] },
  canyon: { label: 'Canyon lake (spine ridge, brine fall)', sub: 'sand', water: 'tropical', tank: [260, 100, 110], set: { feat: 'canyon' }, fxAuto: [['fall', 1], ['under', 1]],
    decor: [['p:boulder', 6, 'mid'], ['p:seiryu', 3, 'focal'], ['p:seagrass', 6, 'front'], ['p:eelgrass', 4, 'mid'], ['p:cobble', 4, 'front'], ['p:conch', 2, 'front']],
    fish: [['rabbitfish', 4], ['cardinalfish', 8], ['goby', 3], ['stingray', 1]] },
  falls: { label: 'Waterfall basin (mesas, three falls)', sub: 'pebbles', water: 'clear', tank: [260, 100, 110], set: { feat: 'mesas' }, fxAuto: [['fall', 3], ['whirl', 1], ['under', 1]],
    decor: [['p:cobble', 7, 'front'], ['p:boulder', 5, 'mid'], ['p:javamoss', 4, 'mid'], ['p:lawn', 3, 'front'], ['p:reeds', 3, 'back'], ['p:anubias', 3, 'mid']],
    fish: [['koi', 4], ['goby', 4], ['guppy', 8]] },
  whirlpool: { label: 'Whirlpool bay', sub: 'sand', water: 'deep', tank: [240, 100, 110], fxAuto: [['whirl', 2]],
    decor: [['p:boulder', 5, 'mid'], ['p:seagrass', 6, 'front'], ['p:kelp', 4, 'back'], ['p:cobble', 4, 'front']],
    fish: [['tuna', 6], ['yellowTang', 4], ['seaTurtle', 1]] },
});

})();
