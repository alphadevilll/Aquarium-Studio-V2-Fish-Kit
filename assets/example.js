// The code of example.html: the gallery page, using ./squid-kit.js and ./shrimp-kit.js. three.js is loaded by the importmap in example.html. See README.md.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
var PARTS = (document.documentElement.dataset.parts || "squid shrimp").split(/\s+/);
var { SQUID_LIST, SQUID_MOTIONS, createSquid, loadSquids } = PARTS.includes("squid") ? await import("./squid-kit.js") : { SQUID_LIST: [], SQUID_MOTIONS: [] };
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
var { SHRIMP_LIST, SHRIMP_MOTIONS, createShrimp } = PARTS.includes("shrimp") ? await import("./shrimp-kit.js") : { SHRIMP_LIST: [], SHRIMP_MOTIONS: [] };
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
var __defProp = Object.defineProperty;
var __esmMin = (fn, res, err) => () => {
	if (err) throw err[0];
	try {
		return fn && (res = fn(fn = 0)), res;
	} catch (e) {
		throw err = [e], e;
	}
};
var __exportAll = (all, no_symbols) => {
	let target = {};
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!no_symbols) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return target;
};
var passed_default = [
	"aji",
	"seabass",
	"mebaru",
	"kasago",
	"saba",
	"tachiuo",
	"kamasu",
	"sawara",
	"buri",
	"hiramasa",
	"magochi",
	"kihada",
	"kurodai",
	"madai",
	"isaki",
	"katakuchi",
	"onagagure",
	"isaki_young",
	"kuchibuto",
	"shibudai",
	"shiira",
	"bora",
	"tatsunootoshigo",
	"hirame",
	"kinmedai",
	"sanma",
	"shimaaji",
	"nodoguro",
	"mahaze",
	"kijihata",
	"gamingchinanago",
	"nishikianago",
	"chinanago",
	"plush_turq",
	"plush_tetra",
	"plush_blue",
	"itoyori",
	"ikanago",
	"shirozake",
	"sayori",
	"nenbutsu",
	"kyusen",
	"maiwashi",
	"royalgramma",
	"debasuzume",
	"amago",
	"koi_showa",
	"kamatsuka",
	"shimadojou",
	"oyanirami",
	"koi_kohaku",
	"nijimasu",
	"oikawa_male",
	"oikawa_male2",
	"oikawa_female",
	"ayu",
	"medaka",
	"motsugo",
	"ginbuna",
	"yamame",
	"blackbass",
	"oscar",
	"cardinal",
	"neontetra",
	"ramynose",
	"pandacory",
	"urumeiwashi",
	"kibinago",
	"gonzui",
	"kagokakidai",
	"umazurahagi",
	"kuromutsu",
	"ishigakidai",
	"ishidai",
	"torafugu",
	"suzumedai",
	"nishin",
	"kusafugu",
	"amadai",
	"suketoudara",
	"houbou",
	"kobudai",
	"kuromaguro",
	"shirogisu",
	"kawahagi",
	"kanpachi",
	"katsuo",
	"mahata",
	"shishamo",
	"hatahata",
	"konoshiro",
	"makogarei",
	"hokke",
	"azumanishiki",
	"shubunkin",
	"herabuna",
	"oranda",
	"bluegill",
	"magoi",
	"kamuruchi",
	"kawamutsu",
	"youkihi",
	"koi_ogon",
	"penguintetra",
	"abeny",
	"electricyellow",
	"germanram",
	"clownloach",
	"sterbai",
	"sumatra",
	"espei",
	"zebradanio",
	"dwarfgourami",
	"piranha",
	"maanago",
	"ainame",
	"hatchet",
	"pearlgourami",
	"madara",
	"asianarowana",
	"guppy",
	"neonrainbow",
	"managatsuo",
	"budai",
	"akahata",
	"kue",
	"aigo",
	"shiroguchi",
	"matoudai",
	"akanehanagoi",
	"honsomewake",
	"somewake",
	"napoleon",
	"hatatate",
	"rurisuzume",
	"nanyouhagi",
	"utsubo",
	"tsubameuo",
	"harisenbon",
	"fueyakko",
	"gar",
	"kakurekumanomi",
	"tatejima",
	"kiirohagi",
	"miyuki",
	"ranchu",
	"ryukin",
	"nishikigoi",
	"dojou",
	"comet",
	"garra",
	"donko",
	"wakasagi",
	"iwana",
	"yoshinobori",
	"wakin",
	"discus_turq",
	"discus_blue",
	"discus_red",
	"apisto",
	"swordtail",
	"silverarowana",
	"otocinclus",
	"cherrybarb",
	"akahire",
	"blackmolly",
	"glowlight",
	"platy",
	"congotetra",
	"ugui",
	"angelfish",
	"baratanago",
	"mandarin",
	"yaritanago",
	"unagi",
	"mongara",
	"togecho",
	"minokasago",
	"chibidai",
	"glasscat"
];
var FISH = [];
var MOTIONS = [];
var fishStats = () => null;
async function loadFish() {}
function createFish() {
	throw new Error("no fish in this kit");
}
var fishSourceV2 = (b) => b;
var photoFishInfo = () => null;
var SquidStage = class {
	url;
	ids;
	scene = new THREE.Scene();
	actor = null;
	floor;
	floorMat;
	surface;
	center = new THREE.Vector3();
	move = new THREE.Vector3();
	loading = null;
	constructor(renderer, url, ids) {
		this.url = url;
		this.ids = ids;
		const s = this.scene;
		const pmrem = new THREE.PMREMGenerator(renderer);
		s.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
		s.environmentIntensity = .6;
		pmrem.dispose();
		s.add(new THREE.HemisphereLight(14085375, 6974040, .9));
		const sun = new THREE.DirectionalLight(16774368, 2);
		sun.position.set(1.5, 4, 1);
		s.add(sun);
		const rim = new THREE.DirectionalLight(12573951, .6);
		rim.position.set(-1, 1.5, -3);
		s.add(rim);
		const c = document.createElement("canvas");
		c.width = c.height = 256;
		const g = c.getContext("2d");
		const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
		grad.addColorStop(0, "rgba(255,255,255,1)");
		grad.addColorStop(.55, "rgba(255,255,255,0.85)");
		grad.addColorStop(1, "rgba(255,255,255,0)");
		g.fillStyle = grad;
		g.fillRect(0, 0, 256, 256);
		const tex = new THREE.CanvasTexture(c);
		tex.colorSpace = THREE.SRGBColorSpace;
		this.floorMat = new THREE.MeshBasicMaterial({
			map: tex,
			transparent: true,
			alphaTest: .02
		});
		this.floor = new THREE.Mesh(new THREE.CircleGeometry(1, 64), this.floorMat);
		this.floor.rotation.x = -Math.PI / 2;
		this.floor.renderOrder = -1;
		s.add(this.floor);
		this.surface = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({
			color: 2912136,
			roughness: .15,
			transparent: true,
			opacity: .6,
			side: THREE.DoubleSide,
			depthWrite: false
		}));
		this.surface.rotation.x = -Math.PI / 2;
		s.add(this.surface);
	}
	load() {
		return this.loading ??= loadSquids(this.url, this.ids);
	}
	get loaded() {
		return this.actor !== null;
	}
	async spawn(id, motion, detail) {
		await this.load();
		this.actor?.dispose();
		const a = createSquid(id, { detail });
		a.setMotion(motion);
		this.scene.add(a.object);
		this.actor = a;
		for (let i = 0; i < 30; i++) a.update(1 / 60);
		this.place();
		return a;
	}
	setMotion(m) {
		this.actor?.setMotion(m);
		this.place();
	}
	place() {
		const a = this.actor;
		if (!a) return;
		const where = SQUID_MOTIONS.find((m) => m.id === a.motion)?.place ?? "water";
		this.floor.visible = where === "floor" || where === "land";
		this.floorMat.color.set(where === "land" ? 10131600 : 11970180);
		this.floor.position.y = a.floorY;
		this.floor.scale.setScalar(a.mantleLength * 3);
		this.surface.scale.setScalar(a.mantleLength * 4);
	}
	get inAir() {
		return this.actor?.inAir ?? false;
	}
	update(dt, real, camera, target) {
		const a = this.actor;
		if (!a) return;
		a.update(dt);
		this.surface.visible = a.showSurface;
		this.surface.position.y = a.surfaceY;
		this.focus(a);
		this.move.copy(this.center).sub(target).multiplyScalar(1 - Math.exp(-4 * real));
		target.add(this.move);
		camera.position.add(this.move);
	}
	focus(a) {
		a.getCenter(this.center);
		if (a.brain.egiShown && !a.brain.holding) this.center.lerp(a.egi.obj.position, .4);
	}
	snap(camera, target) {
		if (!this.actor) return;
		this.focus(this.actor);
		camera.position.add(this.move.copy(this.center).sub(target));
		target.copy(this.center);
	}
};
new THREE.BufferGeometry();
function rng(seed) {
	let s = seed >>> 0 || 1;
	return () => {
		s ^= s << 13;
		s ^= s >>> 17;
		s ^= s << 5;
		return (s >>> 0) % 1e9 / 1e9;
	};
}
var NOISE_GLSL = `
float shHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float shNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(shHash(i + vec3(0, 0, 0)), shHash(i + vec3(1, 0, 0)), f.x), mix(shHash(i + vec3(0, 1, 0)), shHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(shHash(i + vec3(0, 0, 1)), shHash(i + vec3(1, 0, 1)), f.x), mix(shHash(i + vec3(0, 1, 1)), shHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
vec3 shBump(vec3 nrm, float h, float scale) {
  vec3 dpdx = dFdx(-vViewPosition);
  vec3 dpdy = dFdy(-vViewPosition);
  float dhx = dFdx(h) * scale;
  float dhy = dFdy(h) * scale;
  vec3 r1 = cross(dpdy, nrm);
  vec3 r2 = cross(nrm, dpdx);
  float det = dot(dpdx, r1);
  vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
  return normalize(abs(det) * nrm - grad);
}
`;
function buildSoil(r) {
	const g = new THREE.Group();
	const rand = rng(11);
	const shapes = [];
	for (let k = 0; k < 6; k++) {
		const geo = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute("normal").deleteAttribute("uv"));
		const p = geo.getAttribute("position");
		const v = new THREE.Vector3();
		const a = [
			rand() * 6,
			rand() * 6,
			rand() * 6
		];
		for (let i = 0; i < p.count; i++) {
			v.fromBufferAttribute(p, i);
			const n = 1 + .18 * Math.sin(v.x * 3.1 + a[0]) * Math.sin(v.y * 2.7 + a[1]) + .1 * Math.sin(v.z * 4.3 + a[2]) + .05 * Math.sin(v.x * 11 + a[1]) * Math.sin(v.z * 13 + a[0]) + .035 * Math.sin(v.y * 17 + a[2]);
			v.multiplyScalar(n);
			v.y *= .72;
			p.setXYZ(i, v.x, v.y, v.z);
		}
		geo.computeVertexNormals();
		shapes.push(geo);
	}
	const mat = new THREE.MeshStandardMaterial({
		color: 16777215,
		roughness: .9
	});
	mat.onBeforeCompile = (sh) => {
		sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
varying vec3 vSoilP;`).replace("#include <begin_vertex>", `#include <begin_vertex>
#ifdef USE_INSTANCING
vSoilP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
vSoilP = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`);
		sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vSoilP;
${NOISE_GLSL}`).replace("#include <color_fragment>", `#include <color_fragment>
float sp = shNoise(vSoilP * 9000.0);
diffuseColor.rgb *= 0.75 + 0.5 * shNoise(vSoilP * 2500.0) + 1.8 * smoothstep(0.88, 0.97, sp);`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
normal = shBump(normal, shNoise(vSoilP * 3000.0) * 0.6 + shNoise(vSoilP * 9000.0) * 0.4, 0.00006);`);
	};
	const base = new THREE.Mesh(new THREE.CircleGeometry(r * 1.15, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(.002, .0018, .0015) }));
	base.position.y = -8e-4;
	base.receiveShadow = true;
	g.add(base);
	const per = 7e3;
	const m4 = new THREE.Matrix4();
	const q = new THREE.Quaternion();
	const e = new THREE.Euler();
	const col = new THREE.Color();
	for (const geo of shapes) {
		const inst = new THREE.InstancedMesh(geo, mat, per);
		for (let i = 0; i < per; i++) {
			const a = rand() * Math.PI * 2;
			const d = Math.sqrt(rand()) * r;
			const s = 38e-5 + rand() * 4e-4;
			e.set(rand() * .6, rand() * 6.3, rand() * .6);
			q.setFromEuler(e);
			m4.compose(new THREE.Vector3(Math.cos(a) * d, -s * .35 + rand() * 4e-4, Math.sin(a) * d), q, new THREE.Vector3(s, s, s * (.8 + rand() * .4)));
			inst.setMatrixAt(i, m4);
			const l = .008 + rand() * .016;
			col.setRGB(l * 1.15, l * .95, l * .75);
			inst.setColorAt(i, col);
		}
		inst.castShadow = false;
		inst.receiveShadow = true;
		g.add(inst);
	}
	return g;
}
var GROUND = {
	redbee: 6e-4,
	tenaga: 8e-4
};
var RANGE = {
	redbee: .035,
	tenaga: .08
};
var ShrimpStage = class {
	url;
	scene = new THREE.Scene();
	actor = null;
	soil = new Map();
	key;
	center = new THREE.Vector3();
	move = new THREE.Vector3();
	token = 0;
	constructor(renderer, url) {
		this.url = url;
		const s = this.scene;
		const pmrem = new THREE.PMREMGenerator(renderer);
		s.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
		s.environmentIntensity = .35;
		pmrem.dispose();
		const key = new THREE.SpotLight(new THREE.Color().setRGB(1, .97, .92), 3.2, 0, .5, .9, 0);
		key.castShadow = true;
		key.shadow.mapSize.set(2048, 2048);
		key.shadow.bias = -5e-5;
		key.shadow.normalBias = 4e-5;
		this.key = key;
		const fill = new THREE.DirectionalLight(new THREE.Color().setRGB(.55, .7, 1), .35);
		fill.position.set(.3, .15, .5);
		s.add(key, key.target, fill, new THREE.HemisphereLight(new THREE.Color().setRGB(.6, .7, .9), new THREE.Color().setRGB(.06, .05, .04), .35));
	}
	get loaded() {
		return this.actor !== null;
	}
	async spawn(id, motion, detail) {
		const token = ++this.token;
		const a = await createShrimp(id, {
			folder: this.url,
			range: RANGE[id],
			floorY: GROUND[id]
		});
		if (token !== this.token) {
			a.dispose();
			return null;
		}
		this.actor?.dispose();
		a.setMotion(motion);
		a.setDetail(detail);
		this.scene.add(a.object);
		this.actor = a;
		for (const [k, o] of this.soil) o.visible = k === id;
		if (!this.soil.has(id)) {
			const soil = buildSoil(id === "tenaga" ? .2 : .075);
			this.soil.set(id, soil);
			this.scene.add(soil);
		}
		const k = a.length / .026;
		this.key.position.set(-.08 * k, .32 * k, -.06 * k);
		this.key.shadow.camera.near = .2 * k;
		this.key.shadow.camera.far = .5 * k;
		this.key.shadow.camera.updateProjectionMatrix();
		for (let i = 0; i < 30; i++) a.update(1 / 60);
		return a;
	}
	setMotion(m) {
		this.actor?.setMotion(m);
	}
	setDetail(d) {
		this.actor?.setDetail(d);
	}
	update(dt, real, camera, target) {
		const a = this.actor;
		if (!a) return;
		a.update(dt);
		a.getCenter(this.center);
		this.move.copy(this.center).sub(target).multiplyScalar(1 - Math.exp(-2.5 * real));
		target.add(this.move);
		camera.position.add(this.move);
	}
	snap(camera, target) {
		if (!this.actor) return;
		this.actor.getCenter(this.center);
		camera.position.add(this.move.copy(this.center).sub(target));
		target.copy(this.center);
	}
};
var shrimpLength = (id) => SHRIMP_LIST.find((s) => s.id === id).lengthMm / 1e3;
var ObjectStage = class {};
var OBJECT_TONE = {
	mapping: 0,
	exposure: 1
};
var TANKS = {
	my: {
		ja: "自分の水槽",
		en: "My tank builder"
	},
	squidTetra: {
		ja: "イカ・カージナルテトラの水槽",
		en: "Squid and cardinal tetra tanks"
	},
	river: {
		ja: "日本淡水魚の水槽",
		en: "Japanese freshwater fish tank"
	}
};
var OBJECT_LIST = [
	{
		id: "r0",
		group: "rock",
		ja: "黒い大岩",
		en: "Large basalt",
		tank: TANKS.my
	},
	{
		id: "r1",
		group: "rock",
		ja: "平たい岩",
		en: "Flat slab",
		tank: TANKS.my
	},
	{
		id: "r2",
		group: "rock",
		ja: "丸い岩",
		en: "Round boulder",
		tank: TANKS.my
	},
	{
		id: "r3",
		group: "rock",
		ja: "角ばった岩",
		en: "Angular block",
		tank: TANKS.my
	},
	...[
		1,
		2,
		3,
		4,
		5
	].map((n) => ({
		id: `k${n}`,
		group: "rock",
		ja: `風山石 ${n}`,
		en: `Fuzan stone ${n}`,
		tank: TANKS.my
	})),
	{
		id: "w1",
		group: "wood",
		ja: "枝流木",
		en: "Branch driftwood",
		tank: TANKS.my
	},
	{
		id: "w2",
		group: "wood",
		ja: "太い流木（Y 字）",
		en: "Thick driftwood, Y",
		tank: TANKS.my
	},
	{
		id: "w3",
		group: "wood",
		ja: "太い流木（S 字）",
		en: "Thick driftwood, S",
		tank: TANKS.my
	},
	{
		id: "sword",
		group: "plant",
		ja: "アマゾンソード",
		en: "Amazon sword",
		tank: TANKS.my
	},
	{
		id: "swordUp",
		group: "plant",
		ja: "アマゾンソード（立つ）",
		en: "Amazon sword, upright",
		tank: TANKS.my
	},
	{
		id: "vallis",
		group: "plant",
		ja: "バリスネリア",
		en: "Vallisneria",
		tank: TANKS.my
	},
	{
		id: "rotala",
		group: "plant",
		ja: "ロタラ",
		en: "Rotala",
		tank: TANKS.my
	},
	{
		id: "ludwigia",
		group: "plant",
		ja: "ルドウィジア・ルビン",
		en: "Ludwigia rubin",
		tank: TANKS.my
	},
	{
		id: "hygro",
		group: "plant",
		ja: "ハイグロフィラ",
		en: "Hygrophila",
		tank: TANKS.my
	},
	{
		id: "crypt",
		group: "plant",
		ja: "クリプトコリネ",
		en: "Cryptocoryne",
		tank: TANKS.my
	},
	{
		id: "anubias",
		group: "plant",
		ja: "アヌビアス・ナナ",
		en: "Anubias nana",
		tank: TANKS.my
	},
	{
		id: "fern",
		group: "plant",
		ja: "ミクロソリウム",
		en: "Java fern",
		tank: TANKS.my
	},
	{
		id: "moss",
		group: "plant",
		ja: "ウィローモス",
		en: "Java moss",
		tank: TANKS.my
	},
	{
		id: "hair",
		group: "plant",
		ja: "ショートヘアーグラス",
		en: "Dwarf hairgrass",
		tank: TANKS.my
	},
	{
		id: "hc",
		group: "plant",
		ja: "キューバパールグラス",
		en: "Dwarf baby tears",
		tank: TANKS.my
	},
	{
		id: "montecarlo",
		group: "plant",
		ja: "ニューラージパールグラス",
		en: "Monte Carlo",
		tank: TANKS.my
	},
	{
		id: "coral_sand",
		group: "sand",
		ja: "サンゴ砂",
		en: "Coral sand",
		tank: TANKS.squidTetra
	},
	{
		id: "river_sand",
		group: "sand",
		ja: "川砂",
		en: "River sand",
		tank: TANKS.river
	}
];
var SITE_NAME = {
	ja: "なちゃっと水族館",
	en: "Nachat's Aquarium"
};
var LANG_KEY = "nachat.lang";
var OLD_LANG_KEY = "gachi-fishing.lang";
function read(k) {
	try {
		return localStorage.getItem(k);
	} catch {
		return null;
	}
}
var lang$1 = (() => {
	const s = read(LANG_KEY) ?? read(OLD_LANG_KEY);
	if (s === "ja" || s === "en") return s;
	return (navigator.language || "ja").toLowerCase().startsWith("ja") ? "ja" : "en";
})();
document.documentElement.lang = lang$1;
var listeners = [];
var getLang = () => lang$1;
function setLang(l) {
	lang$1 = l;
	document.documentElement.lang = l;
	try {
		localStorage.setItem(LANG_KEY, l);
	} catch {}
	for (const f of listeners) f(l);
}
function onLang(f) {
	listeners.push(f);
	f(lang$1);
}
var CSS = `
.site-home, .site-lang {
  position: fixed; top: 14px; z-index: 50;
  font: 500 13px/1 system-ui, 'Hiragino Sans', 'Yu Gothic UI', sans-serif;
  transition: opacity 0.8s;
}
.site-home {
  left: 14px; display: inline-flex; align-items: center; gap: 6px;
  padding: 8px 12px 8px 10px; border-radius: 999px;
  color: #dfe6ff; text-decoration: none; letter-spacing: 0.04em;
  background: rgba(6, 10, 26, 0.55); border: 1px solid rgba(170, 190, 255, 0.22);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
}
.site-home:hover { background: rgba(20, 28, 60, 0.75); border-color: rgba(190, 205, 255, 0.5); }
.site-home svg { width: 14px; height: 14px; flex: none; }
.site-lang {
  right: 14px; display: inline-flex; padding: 3px; border-radius: 999px;
  background: rgba(6, 10, 26, 0.55); border: 1px solid rgba(170, 190, 255, 0.22);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
}
.site-lang button {
  font: inherit; font-size: 12.5px; padding: 6px 12px; border: 0; border-radius: 999px;
  background: none; color: #9fadd8; cursor: pointer; letter-spacing: 0.03em;
}
.site-lang button:hover { color: #fff; }
.site-lang button[aria-pressed='true'] { background: rgba(140, 160, 255, 0.28); color: #fff; }
/* 消えている間は押せない（水槽の下のボタンと同じ。スマホで見えないボタンを押してしまわないように。タップ・マウスを動かせば出てくる） */
.site-chrome-hide { opacity: 0; pointer-events: none; }
.site-chrome-gone { display: none !important; }
`;
var styled = false;
function style() {
	if (styled) return;
	styled = true;
	const s = document.createElement("style");
	s.textContent = CSS;
	document.head.appendChild(s);
}
function mountHome(opts = {}) {
	style();
	const a = document.createElement("a");
	a.className = "site-home";
	a.id = "home";
	a.href = opts.href ?? "./";
	const label = document.createElement("span");
	a.innerHTML = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>`;
	a.append(label);
	document.body.append(a);
	onLang((l) => {
		label.textContent = SITE_NAME[l];
		a.title = l === "ja" ? "トップページへ" : "Back to the top page";
	});
	return a;
}
function mountLangSwitch() {
	style();
	const box = document.createElement("div");
	box.className = "site-lang";
	box.id = "langSwitch";
	box.setAttribute("role", "group");
	box.setAttribute("aria-label", "Language / 言語");
	const btns = [["ja", "日本語"], ["en", "English"]].map(([l, text]) => {
		const b = document.createElement("button");
		b.type = "button";
		b.textContent = text;
		b.lang = l;
		b.onclick = () => setLang(l);
		box.append(b);
		return [l, b];
	});
	document.body.append(box);
	onLang((l) => btns.forEach(([k, b]) => b.setAttribute("aria-pressed", String(k === l))));
	return box;
}
var SIMILAR_ORDER = [
	"seabass",
	"mahata",
	"kue",
	"akahata",
	"kijihata",
	"nodoguro",
	"kuromutsu",
	"amadai",
	"mebaru",
	"kasago",
	"kinki",
	"houbou",
	"magochi",
	"hatahata",
	"ainame",
	"hokke",
	"madai",
	"kurodai",
	"kinmedai",
	"itoyori",
	"shibudai",
	"isaki",
	"isaki_young",
	"shiroguchi",
	"nenbutsu",
	"onagagure",
	"kuchibuto",
	"ishidai",
	"ishigakidai",
	"kagokakidai",
	"aigo",
	"suzumedai",
	"kyusen",
	"kobudai",
	"budai",
	"aji",
	"shimaaji",
	"kanpachi",
	"buri",
	"hiramasa",
	"shiira",
	"managatsuo",
	"saba",
	"sawara",
	"katsuo",
	"kihada",
	"kuromaguro",
	"kamasu",
	"tachiuo",
	"sanma",
	"sayori",
	"tobiuo",
	"ikanago",
	"maiwashi",
	"urumeiwashi",
	"katakuchi",
	"kibinago",
	"konoshiro",
	"nishin",
	"shirozake",
	"shishamo",
	"madara",
	"suketoudara",
	"bora",
	"mahaze",
	"shirogisu",
	"gonzui",
	"maanago",
	"hirame",
	"makogarei",
	"akaei",
	"matoudai",
	"torafugu",
	"kusafugu",
	"kawahagi",
	"umazurahagi",
	"tatsunootoshigo",
	"taiyaki",
	"chinanago",
	"nishikianago",
	"gamingchinanago",
	"utsubo",
	"kakurekumanomi",
	"debasuzume",
	"rurisuzume",
	"hatatate",
	"mandarin",
	"royalgramma",
	"akanehanagoi",
	"minokasago",
	"honsomewake",
	"napoleon",
	"tatejima",
	"somewake",
	"togecho",
	"fueyakko",
	"tsunodashi",
	"tsubameuo",
	"kiirohagi",
	"nanyouhagi",
	"mongara",
	"harisenbon",
	"hakofugu",
	"wakin",
	"comet",
	"shubunkin",
	"ryukin",
	"oranda",
	"azumanishiki",
	"ranchu",
	"demekin",
	"magoi",
	"nishikigoi",
	"koi_kohaku",
	"koi_showa",
	"koi_ogon",
	"ginbuna",
	"herabuna",
	"yaritanago",
	"baratanago",
	"oikawa_male",
	"oikawa_male2",
	"oikawa_female",
	"kawamutsu",
	"ugui",
	"motsugo",
	"kamatsuka",
	"garra",
	"medaka",
	"youkihi",
	"miyuki",
	"amago",
	"yamame",
	"iwana",
	"nijimasu",
	"itou",
	"ayu",
	"wakasagi",
	"dojou",
	"shimadojou",
	"namazu",
	"yoshinobori",
	"donko",
	"blackbass",
	"bluegill",
	"oyanirami",
	"kamuruchi",
	"gar",
	"unagi",
	"cardinal",
	"neontetra",
	"glowlight",
	"ramynose",
	"penguintetra",
	"congotetra",
	"hatchet",
	"piranha",
	"cherrybarb",
	"sumatra",
	"zebradanio",
	"akahire",
	"espei",
	"neonrainbow",
	"guppy",
	"platy",
	"swordtail",
	"blackmolly",
	"dwarfgourami",
	"pearlgourami",
	"betta",
	"discus_blue",
	"discus_red",
	"discus_turq",
	"discus_pigeon",
	"angelfish",
	"germanram",
	"apisto",
	"electricyellow",
	"oscar",
	"pandacory",
	"sterbai",
	"otocinclus",
	"bristlenose",
	"clownloach",
	"abeny",
	"asianarowana",
	"silverarowana",
	"polypterus"
];
var RANK = new Map(SIMILAR_ORDER.map((id, i) => [id, i]));
var similarRank = (id) => RANK.get(id) ?? SIMILAR_ORDER.length;
var pect_motions_exports = __exportAll({
	LAB_MOTIONS: () => LAB_MOTIONS,
	labAfter: () => labAfter,
	labBefore: () => labBefore,
	labMode: () => labMode,
	labOff: () => labOff,
	setLab: () => setLab
});
var LAB_MOTIONS, labMode, setLab, labOff, labBefore, labAfter;
var init_pect_motions = __esmMin((() => {
	LAB_MOTIONS = [];
	labMode = () => null;
	setLab = () => {};
	labOff = () => {};
	labBefore = () => {};
	labAfter = () => {};
}));
var ITEMS = (document.documentElement.dataset.items ?? "").split(/\s+/).filter(Boolean);
var inItems = (x) => !ITEMS.length || ITEMS.includes(x.id);
var SQUID_LIST$1 = SQUID_LIST.filter(inItems);
var SHRIMP_LIST$1 = SHRIMP_LIST.filter(inItems);
var OBJECTS = OBJECT_LIST.filter(inItems);
var FISH_TABS = [
	"sea",
	"reef",
	"fresh",
	"tropical",
	"plush"
];
var isFishTab = (t) => FISH_TABS.includes(t);
var modeOf = (t) => isFishTab(t) ? "fish" : t;
var with3d = (ids) => ids.flatMap((id) => [id, id + "3d"]);
var TAB_FISH = {
	reef: new Set([
		"gamingchinanago",
		"nishikianago",
		"chinanago",
		"hakofugu",
		"utsubo",
		"tsubameuo",
		"mandarin",
		"harisenbon",
		"minokasago",
		"tsunodashi",
		"akanehanagoi",
		"royalgramma",
		"honsomewake",
		"somewake",
		"napoleon",
		"mongara",
		"hatatate",
		"debasuzume",
		"fueyakko",
		"togecho",
		"rurisuzume",
		"tatejima",
		"kiirohagi",
		"nanyouhagi",
		"kakurekumanomi"
	]),
	tropical: new Set([
		"glasscat",
		"hatchet",
		"apisto",
		"pearlgourami",
		"polypterus",
		"asianarowana",
		"bristlenose",
		"swordtail",
		"congotetra",
		"silverarowana",
		"angelfish",
		"betta",
		"guppy",
		"neonrainbow",
		"discus_pigeon",
		"otocinclus",
		"cherrybarb",
		"akahire",
		"penguintetra",
		"abeny",
		"electricyellow",
		"germanram",
		"oscar",
		"clownloach",
		"sterbai",
		"sumatra",
		"zebradanio",
		"espei",
		"dwarfgourami",
		"blackmolly",
		"glowlight",
		"piranha",
		"cardinal",
		"discus_blue",
		"discus_red",
		"discus_turq",
		...with3d([
			"neontetra",
			"ramynose",
			"platy",
			"pandacory"
		])
	]),
	fresh: new Set([
		"azumanishiki",
		"shubunkin",
		"miyuki",
		"gar",
		"garra",
		"baratanago",
		"herabuna",
		"oranda",
		"bluegill",
		"itou",
		"magoi",
		"unagi",
		"comet",
		"demekin",
		"ranchu",
		"ryukin",
		"kamuruchi",
		"shimadojou",
		"kamatsuka",
		"donko",
		"kawamutsu",
		"ugui",
		"amago",
		"youkihi",
		"koi_ogon",
		"koi_showa",
		"wakasagi",
		"oyanirami",
		"iwana",
		"koi_kohaku",
		"nijimasu",
		"oikawa_male",
		"oikawa_male2",
		"oikawa_female",
		...with3d([
			"ayu",
			"nishikigoi",
			"medaka",
			"motsugo",
			"yaritanago",
			"yoshinobori",
			"ginbuna",
			"wakin",
			"yamame",
			"blackbass",
			"namazu",
			"dojou"
		])
	]),
	plush: new Set([
		"plush_tetra",
		"plush_turq",
		"plush_blue"
	])
};
var tabOfFish = (id) => [
	"reef",
	"fresh",
	"tropical",
	"plush"
].find((t) => TAB_FISH[t].has(id)) ?? "sea";
var PAGE = 20;
var VIEW_KEY = "fish-gallery.view";
var SQUID_VIEW_KEY = "fish-gallery.squid-view";
var SHRIMP_VIEW_KEY = "fish-gallery.shrimp-view";
var OBJ_VIEW_KEY = "fish-gallery.object-view";
var PICK_KEY = "fish-gallery.pick";
var store = {
	get(k) {
		try {
			return localStorage.getItem(k);
		} catch {
			return null;
		}
	},
	set(k, v) {
		try {
			localStorage.setItem(k, v);
		} catch {}
	}
};
var lang = getLang();
var EN = {
	tabSea: "Saltwater",
	tabReef: "Reef",
	tabFresh: "Freshwater",
	tabTropical: "Tropical",
	tabPlush: "Plush",
	tabOther: "Others",
	tabObjects: "Objects",
	slow: "Slow-mo",
	resetView: "Reset view",
	loading: "Loading…",
	hMotion: "Motion",
	hDetail: "Mesh",
	detailHigh: "Detailed",
	detailLow: "Light (for distance)",
	license: "<b>CC0 1.0 (public domain)</b><br />Models, textures and motion code are all free to modify, redistribute and use commercially. No permission or credit needed.<br /><span class=\"caution\">* Biological accuracy is not guaranteed. These are 3D models in the style of each species, not exact replicas.</span><br /><small>three.js is a separate library and is not covered by CC0 (MIT License, © three.js authors; it is not included in the kits, which use your own copy).</small>"
};
var OBJ_GROUPS = {
	rock: {
		ja: "石",
		en: "Stones"
	},
	wood: {
		ja: "流木",
		en: "Driftwood"
	},
	plant: {
		ja: "水草",
		en: "Plants"
	},
	sand: {
		ja: "砂",
		en: "Sand"
	}
};
var JA = {};
document.querySelectorAll("[data-i18n]").forEach((el) => JA[el.dataset.i18n] = el.innerHTML);
var TAB_TEXT = {
	sea: {
		ja: {
			title: "海水魚のモデル",
			list: "海水魚"
		},
		en: {
			title: "Saltwater Fish Models",
			list: "Saltwater fish"
		}
	},
	reef: {
		ja: {
			title: "熱帯海水魚のモデル",
			list: "熱帯海水魚"
		},
		en: {
			title: "Tropical Marine Fish Models",
			list: "Tropical marine fish"
		}
	},
	fresh: {
		ja: {
			title: "淡水魚のモデル",
			list: "淡水魚"
		},
		en: {
			title: "Freshwater Fish Models",
			list: "Freshwater fish"
		}
	},
	tropical: {
		ja: {
			title: "熱帯淡水魚のモデル",
			list: "熱帯淡水魚"
		},
		en: {
			title: "Tropical Freshwater Fish Models",
			list: "Tropical freshwater fish"
		}
	},
	plush: {
		ja: {
			title: "ぬいぐるみのモデル",
			list: "ぬいぐるみ"
		},
		en: {
			title: "Plush Fish Models",
			list: "Plush fish"
		}
	},
	other: {
		ja: {
			title: "イカ・エビのモデル",
			list: "イカ・エビ"
		},
		en: {
			title: "Squid & Shrimp Models",
			list: "Squid & shrimp"
		}
	},
	objects: {
		ja: {
			title: "石・流木・水草・砂のモデル",
			list: ""
		},
		en: {
			title: "Stone, Driftwood, Plant & Sand Models",
			list: ""
		}
	}
};
var $ = (id) => document.getElementById(id);
var base = "/";
var kitTabs = {
	fish: [
		"sea",
		"reef",
		"fresh",
		"tropical",
		"plush"
	],
	other: ["other"],
	objects: ["objects"]
}[document.documentElement.dataset.kit ?? ""];
var checkPage = document.documentElement.dataset.check === "1";
var publicPage = false;
if (checkPage) {
	JA.license = "<b>このページは開発中で未公開です。</b>";
	EN.license = "<b>This page is under development and not public.</b>";
	document.querySelectorAll("[data-i18n=\"license\"]").forEach((el) => el.innerHTML = JA.license);
}
var local = !!kitTabs;
var SITE = "https://cda-social.github.io/fish/";
var inKit = (f) => (!kitTabs || kitTabs.includes(tabOfFish(f.id))) && inItems(f) && (!publicPage || passed.has(f.id));
var passed = new Set(passed_default);
async function savePassed(add, remove) {
	try {
		const r = await fetch("__passed", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				add,
				remove
			})
		});
		if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
		passed.clear();
		for (const id of await r.json()) passed.add(id);
		return true;
	} catch (e) {
		console.warn("合格の印を書けませんでした", e);
		return false;
	}
}
var fishOfTab = (t) => {
	const list = FISH.filter((f) => tabOfFish(f.id) === t && inKit(f)).sort((a, b) => similarRank(a.id) - similarRank(b.id));
	return checkPage ? [...list.filter((f) => passed.has(f.id)), ...list.filter((f) => !passed.has(f.id))] : list;
};
var TABS = (kitTabs ?? [
	"sea",
	"reef",
	"fresh",
	"tropical",
	"plush",
	"other",
	"objects"
]).filter((t) => !isFishTab(t) || fishOfTab(t).length > 0);
if (local) document.body.classList.add("local");
else {
	mountHome();
	mountLangSwitch();
}
document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("hidden", !TABS.includes(b.dataset.tab)));
for (const row of [[
	"sea",
	"reef",
	"fresh",
	"tropical"
], [
	"plush",
	"other",
	"objects"
]]) {
	const shown = row.filter((t) => TABS.includes(t));
	for (const t of shown) document.querySelector(`#tabs button[data-tab="${t}"]`).style.gridColumn = `span ${12 / shown.length}`;
}
if (TABS.length < 2) $("tabs").classList.add("hidden");
var stage = $("stage");
var renderer = new THREE.WebGLRenderer({
	antialias: true,
	alpha: true
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.prepend(renderer.domElement);
var scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(14085375, 5660778, 1.1));
var sun = new THREE.DirectionalLight(16773596, 1.9);
sun.position.set(-1.5, 3, 4);
scene.add(sun);
var rim = new THREE.DirectionalLight(12573951, .7);
rim.position.set(1, 1.5, -3);
scene.add(rim);
var camera = new THREE.PerspectiveCamera(35, 1, .01, 50);
var controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.addEventListener("end", saveView);
var holder = new THREE.Group();
holder.rotation.y = -Math.PI / 2;
scene.add(holder);
var floorTex = (() => {
	const c = document.createElement("canvas");
	c.width = c.height = 128;
	const g = c.getContext("2d");
	const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
	grad.addColorStop(0, "rgba(150,140,125,0.85)");
	grad.addColorStop(.6, "rgba(120,112,100,0.5)");
	grad.addColorStop(1, "rgba(120,112,100,0)");
	g.fillStyle = grad;
	g.fillRect(0, 0, 128, 128);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
})();
var floor = new THREE.Mesh(new THREE.CircleGeometry(1.1, 48), new THREE.MeshBasicMaterial({
	map: floorTex,
	transparent: true,
	depthWrite: false
}));
floor.rotation.x = -Math.PI / 2;
floor.visible = false;
scene.add(floor);
var lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
var fishLine = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({
	color: 15265524,
	transparent: true,
	opacity: .55
}));
fishLine.frustumCulled = false;
fishLine.visible = false;
scene.add(fishLine);
var squidStage = new SquidStage(renderer, local ? (f) => f : (f) => `${base}${f}`, SQUID_LIST$1.map((x) => x.id));
var shrimpStage = new ShrimpStage(renderer, local ? (f) => f : (f) => `${base}${f}`);
var objectStage = new ObjectStage(renderer, local ? (f) => f : (f) => `${base}${f}`, (id) => OBJECTS.some((o) => o.id === id), !local);
var picked = (() => {
	try {
		return JSON.parse(store.get(PICK_KEY) ?? "{}");
	} catch {
		return {};
	}
})();
var tabName = (t) => t === "fish" ? "sea" : t === "squid" ? "other" : t === "native" ? "fresh" : t;
var hashTab = tabName(location.hash.slice(1));
var tab = TABS.includes(hashTab) ? hashTab : TABS.includes(tabName(picked.tab)) ? tabName(picked.tab) : TABS[0];
var FIRST_FISH = {
	sea: "seabass",
	reef: "kakurekumanomi",
	fresh: "oikawa_male",
	tropical: "cardinal",
	plush: "plush_tetra"
};
var fishPick = Object.fromEntries(FISH_TABS.map((t) => {
	const was = [
		picked.fishPicks?.[t],
		t === "sea" ? picked.fish : void 0,
		picked.freshFish
	].find((id) => id && fishOfTab(t).some((f) => f.id === id));
	const list = fishOfTab(t);
	return [t, was ?? (list.some((f) => f.id === FIRST_FISH[t]) ? FIRST_FISH[t] : list[0]?.id ?? FIRST_FISH[t])];
}));
var fishId = fishPick[isFishTab(tab) ? tab : "sea"];
var pageOf = (t, id) => Math.max(0, Math.floor(fishOfTab(t).findIndex((f) => f.id === id) / PAGE));
var fishPage = Object.fromEntries(FISH_TABS.map((t) => [t, pageOf(t, fishPick[t])]));
var motion = MOTIONS.some((m) => m.id === picked.motion) ? picked.motion : "swim";
var isShrimp = (id) => SHRIMP_LIST$1.some((s) => s.id === id);
var isSquid = (id) => SQUID_LIST$1.some((s) => s.id === id);
var otherId = isShrimp(picked.other ?? "") || isSquid(picked.other) ? picked.other : isSquid(picked.squid) ? picked.squid : [...SQUID_LIST$1, ...SHRIMP_LIST$1][0]?.id ?? "aori";
var squidId = isSquid(otherId) ? otherId : isSquid(picked.squid) ? picked.squid : SQUID_LIST$1[0]?.id ?? "aori";
var shrimpNow = () => isShrimp(otherId);
var squidMotion = SQUID_MOTIONS.some((m) => m.id === picked.squidMotion) ? picked.squidMotion : "hover";
var shrimpMotion = SHRIMP_MOTIONS.some((m) => m.id === picked.shrimpMotion) ? picked.shrimpMotion : "auto";
var objId = OBJECTS.some((o) => o.id === picked.obj) ? picked.obj : OBJECTS[0]?.id ?? "k1";
var detail = "high";
var slow = false;
var actor = null;
var keepPick = () => {
	if (isFishTab(tab)) fishPick[tab] = fishId;
	store.set(PICK_KEY, JSON.stringify({
		fish: fishPick.sea,
		fishPicks: fishPick,
		motion,
		tab,
		squid: squidId,
		other: otherId,
		squidMotion,
		shrimpMotion,
		obj: objId
	}));
};
var squidMotionOk = (m, id) => {
	const info = SQUID_MOTIONS.find((x) => x.id === m);
	return !!info && (!info.only || info.only === id);
};
if (!squidMotionOk(squidMotion, squidId)) squidMotion = "hover";
var squidMl = () => SQUID_LIST$1.find((s) => s.id === squidId).mantleCm / 100;
var otherSize = () => isShrimp(otherId) ? shrimpLength(otherId) : squidMl() * 2;
var otherStage = () => shrimpNow() ? shrimpStage : squidStage;
var SQUID_VIEW_DIR = new THREE.Vector3(1.922, 2.661, 2.453).normalize();
var SHRIMP_VIEW_DIR = new THREE.Vector3(.05, .029, .07).normalize();
var OBJ_VIEW_DIR = new THREE.Vector3(.35, .5, 1).normalize();
var objSize = () => {
	const c = objectStage.current;
	return c ? Math.max(c.size.x, c.size.y, c.size.z) : .4;
};
function fitDistance(len) {
	const half = THREE.MathUtils.degToRad(camera.fov / 2);
	return len * Math.max(.8 / (Math.tan(half) * camera.aspect), .62 / Math.tan(half));
}
function defaultView() {
	if (tab === "objects") {
		controls.target.copy(objectStage.current?.center ?? new THREE.Vector3());
		camera.position.copy(controls.target).addScaledVector(OBJ_VIEW_DIR, fitDistance(objSize()) * .9);
	} else if (modeOf(tab) === "fish") {
		const d = fitDistance(1);
		controls.target.set(0, 0, 0);
		camera.position.set(0, d * .22, d);
	} else if (shrimpNow()) {
		shrimpStage.snap(camera, controls.target);
		camera.position.copy(controls.target).addScaledVector(SHRIMP_VIEW_DIR, fitDistance(otherSize() * 1.1));
	} else {
		const d = fitDistance(squidMl() * 2) * .79;
		squidStage.snap(camera, controls.target);
		camera.position.copy(controls.target).addScaledVector(SQUID_VIEW_DIR, d);
	}
	controls.update();
}
function saveView() {
	if (tab === "objects") {
		if (objectStage.current) store.set(OBJ_VIEW_KEY, JSON.stringify({ o: camera.position.clone().sub(controls.target).divideScalar(objSize()).toArray() }));
		return;
	}
	if (modeOf(tab) === "fish") store.set(VIEW_KEY, JSON.stringify({
		p: camera.position.toArray(),
		t: controls.target.toArray()
	}));
	else if (shrimpNow()) store.set(SHRIMP_VIEW_KEY, JSON.stringify({ o: camera.position.clone().sub(controls.target).divideScalar(otherSize()).toArray() }));
	else store.set(SQUID_VIEW_KEY, JSON.stringify({ o: camera.position.clone().sub(controls.target).divideScalar(squidMl()).toArray() }));
}
function restoreView() {
	try {
		if (tab === "objects") {
			const v = JSON.parse(store.get(OBJ_VIEW_KEY) ?? "null");
			if (!v) return false;
			controls.target.copy(objectStage.current?.center ?? new THREE.Vector3());
			camera.position.copy(controls.target).add(new THREE.Vector3().fromArray(v.o).multiplyScalar(objSize()));
		} else if (modeOf(tab) === "fish") {
			const v = JSON.parse(store.get(VIEW_KEY) ?? "null");
			if (!v) return false;
			camera.position.fromArray(v.p);
			controls.target.fromArray(v.t);
		} else {
			const shrimp = shrimpNow();
			const v = JSON.parse(store.get(shrimp ? SHRIMP_VIEW_KEY : SQUID_VIEW_KEY) ?? "null");
			if (!v) return false;
			otherStage().snap(camera, controls.target);
			camera.position.copy(controls.target).add(new THREE.Vector3().fromArray(v.o).multiplyScalar(shrimp ? otherSize() : squidMl()));
		}
		controls.update();
		return true;
	} catch {
		return false;
	}
}
function applyView() {
	const s = tab === "objects" ? objSize() : modeOf(tab) === "fish" ? 1 : otherSize();
	controls.minDistance = .4 * s;
	controls.maxDistance = 8 * s;
	if (!restoreView()) defaultView();
}
function resize() {
	const w = stage.clientWidth;
	const h = stage.clientHeight;
	renderer.setSize(w, h, false);
	camera.aspect = w / Math.max(h, 1);
	camera.updateProjectionMatrix();
}
resize();
new ResizeObserver(resize).observe(stage);
var nameOf = (f) => lang === "ja" ? f.ja : f.en;
var otherName = (f) => lang === "ja" ? f.en : f.ja;
var search = $("fishSearch");
var fold = (s) => s.normalize("NFKC").toLowerCase().replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)).normalize("NFD").replace(/[\u3099\u309a\s・()（）]/g, "");
var READING = {
	azumanishiki: "あずまにしき きんぎょ 金魚",
	shubunkin: "しゅぶんきん きんぎょ 金魚",
	ryukin: "りゅうきん きんぎょ 金魚",
	demekin: "でめきん きんぎょ 金魚",
	wakin: "わきん きんぎょ",
	comet: "きんぎょ 金魚",
	oranda: "きんぎょ 金魚",
	ranchu: "きんぎょ 金魚",
	ayu: "あゆ",
	magoi: "まごい こい",
	nishikigoi: "にしきごい こい",
	koi_kohaku: "にしきごい こい こうはく",
	koi_showa: "にしきごい こい しょうわさんしょく",
	koi_ogon: "にしきごい こい おうごん",
	youkihi: "ようきひ",
	onagagure: "おながぐれ めじな",
	kuchibuto: "くちぶとぐれ めじな",
	isaki_young: "ようぎょ",
	taiyaki: "たいやき",
	redbee: "えび"
};
function searchHits(q) {
	const k = fold(q);
	const fish = FISH_TABS.filter((t) => TABS.includes(t)).flatMap((t) => fishOfTab(t).map((f) => ({
		id: f.id,
		ja: f.ja,
		en: f.en,
		tab: t
	})));
	const other = TABS.includes("other") ? [...SQUID_LIST$1, ...SHRIMP_LIST$1].map((x) => ({
		id: x.id,
		ja: x.ja,
		en: x.en,
		tab: "other"
	})) : [];
	return [...fish, ...other].filter((x) => fold(`${x.ja}${x.en}${x.id}${READING[x.id] ?? ""}`).includes(k));
}
function pickHit(h) {
	if (h.tab === tab) {
		if (isFishTab(tab)) pickFish(h.id);
		else pickOther(h.id);
		return;
	}
	if (h.tab === "other") {
		const id = h.id;
		otherId = id;
		if (isSquid(id)) {
			squidId = id;
			if (!squidMotionOk(squidMotion, id)) squidMotion = "hover";
		}
	} else if (isFishTab(h.tab)) {
		fishPick[h.tab] = h.id;
		fishPage[h.tab] = pageOf(h.tab, h.id);
	}
	setTab(h.tab);
}
search.addEventListener("input", () => buildLists());
search.addEventListener("keydown", (e) => {
	if (e.key === "Escape" && search.value) {
		search.value = "";
		buildLists();
	}
});
function buildLists() {
	const fl = $("fishList");
	fl.innerHTML = "";
	const ml = $("motionList");
	ml.innerHTML = "";
	const item = (parent, key, html, onclick) => {
		const b = document.createElement("button");
		b.dataset.key = key;
		b.innerHTML = html;
		b.onclick = onclick;
		parent.append(b);
	};
	const pager = $("pager");
	pager.innerHTML = "";
	const fishEntry = (f, onPick, where = "") => {
		const isFish = FISH.some((x) => x.id === f.id);
		const html = `${nameOf(f)}<small>${otherName(f)}${where ? `・${where}` : ""}</small>`;
		if (!checkPage || !isFish) {
			item(fl, f.id, html, onPick);
			return;
		}
		const box = document.createElement("div");
		box.className = "fish-item" + (passed.has(f.id) ? " passed" : "");
		item(box, f.id, html, onPick);
		const cb = document.createElement("input");
		cb.type = "checkbox";
		cb.className = "pass";
		cb.checked = passed.has(f.id);
		cb.disabled = true;
		cb.title = lang === "ja" ? "合格（変えられるのは手元の開発サーバーだけ）" : "Passed (editable only on the local dev server)";
		cb.setAttribute("aria-label", `${nameOf(f)} ${lang === "ja" ? "合格" : "passed"}`);
		cb.onchange = async () => {
			cb.disabled = true;
			if (!await savePassed(cb.checked ? [f.id] : [], cb.checked ? [] : [f.id])) alert(lang === "ja" ? "合格の印を書けませんでした（このパソコンの開発サーバーで開いてください）。" : "Could not save the mark (open this page on the local dev server).");
			buildLists();
			showListTitle();
		};
		fl.append(box);
		box.append(cb);
	};
	const q = search.value.trim();
	const searching = !!q && (isFishTab(tab) || tab === "other");
	if (searching) {
		const hits = searchHits(q);
		for (const h of hits) fishEntry(h, () => pickHit(h), h.tab === tab ? "" : TAB_TEXT[h.tab][lang].list);
		const count = document.createElement("span");
		count.className = "count found";
		count.textContent = hits.length ? lang === "ja" ? `${hits.length} 種見つかりました` : `${hits.length} found` : lang === "ja" ? "見つかりません" : "No matches";
		pager.append(count);
	}
	if (isFishTab(tab)) {
		const all = fishOfTab(tab);
		const pages = Math.ceil(all.length / PAGE);
		const pg = fishPage[tab] = Math.min(fishPage[tab], Math.max(0, pages - 1));
		if (!searching) for (const f of all.slice(pg * PAGE, (pg + 1) * PAGE)) fishEntry(f, () => pickFish(f.id));
		showListTitle();
		if (pages > 1 && !searching) {
			const nav = (label, to, key, aria) => {
				const b = document.createElement("button");
				b.textContent = label;
				b.dataset.page = key;
				if (aria) b.setAttribute("aria-label", aria);
				b.disabled = to < 0 || to >= pages;
				b.classList.toggle("on", key === String(pg));
				b.onclick = () => showPage(to);
				pager.append(b);
			};
			nav("‹", pg - 1, "prev", lang === "ja" ? "前の 20 匹" : "Previous 20");
			for (let i = 0; i < pages; i++) nav(String(i + 1), i, String(i));
			nav("›", pg + 1, "next", lang === "ja" ? "次の 20 匹" : "Next 20");
			const count = document.createElement("span");
			count.className = "count";
			const a = pg * PAGE + 1;
			const z = Math.min(all.length, (pg + 1) * PAGE);
			count.textContent = lang === "ja" ? `${all.length} 種中 ${a}〜${z}` : `${a}–${z} of ${all.length}`;
			pager.append(count);
		}
		for (const m of MOTIONS) item(ml, m.id, nameOf(m), () => pickMotion(m.id));
		if (lab) {
			const h = document.createElement("h2");
			h.textContent = lang === "ja" ? "胸びれの実験室の動き" : "Pectoral lab motions";
			h.style.gridColumn = "1 / -1";
			ml.append(h);
			for (const m of lab.LAB_MOTIONS) item(ml, "lab-" + m.id, nameOf(m), () => pickLab(m.id));
		}
	} else if (tab === "other") {
		if (!searching) for (const s of [...SQUID_LIST$1, ...SHRIMP_LIST$1]) item(fl, s.id, `${nameOf(s)}<small>${otherName(s)}</small>`, () => pickOther(s.id));
		if (shrimpNow()) for (const m of SHRIMP_MOTIONS) item(ml, m.id, nameOf(m), () => pickShrimpMotion(m.id));
		else for (const m of SQUID_MOTIONS) if (squidMotionOk(m.id, squidId)) item(ml, m.id, nameOf(m), () => pickSquidMotion(m.id));
	}
	const ol = $("objList");
	ol.innerHTML = "";
	if (tab === "objects") for (const g of Object.keys(OBJ_GROUPS).filter((x) => OBJECTS.some((o) => o.group === x))) {
		const h = document.createElement("h2");
		h.textContent = OBJ_GROUPS[g][lang];
		const grid = document.createElement("div");
		grid.className = "grid";
		ol.append(h, grid);
		for (const o of OBJECTS) if (o.group === g) item(grid, o.id, `${nameOf(o)}<small>${otherName(o)}</small>`, () => pickObject(o.id));
	}
	markOn();
}
function showListTitle() {
	const tt = TAB_TEXT[tab][lang];
	if (!checkPage || !isFishTab(tab)) {
		$("hList").textContent = tt.list;
		return;
	}
	const all = fishOfTab(tab);
	const n = all.filter((f) => passed.has(f.id)).length;
	$("hList").textContent = `${tt.list}（${lang === "ja" ? `合格 ${n} / ${all.length}` : `${n} / ${all.length} passed`}）`;
}
function markOn() {
	const one = modeOf(tab) === "fish" ? fishId : otherId;
	const lm = lab?.labMode();
	const mo = modeOf(tab) === "fish" ? lm ? "lab-" + lm : motion : shrimpNow() ? shrimpMotion : squidMotion;
	document.querySelectorAll("#fishList button").forEach((b) => b.classList.toggle("on", b.dataset.key === one));
	document.querySelectorAll("#motionList button").forEach((b) => b.classList.toggle("on", b.dataset.key === mo));
	document.querySelectorAll("#objList button").forEach((b) => b.classList.toggle("on", b.dataset.key === objId));
	document.querySelectorAll("#detailList button").forEach((b) => b.classList.toggle("on", b.dataset.detail === detail));
	document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
	$("slow").classList.toggle("on", slow);
}
function showPage(p) {
	if (!isFishTab(tab)) return;
	fishPage[tab] = p;
	buildLists();
	preloadPage();
}
async function preloadPage() {
	if (!isFishTab(tab)) return;
	const t = tab;
	for (const f of fishOfTab(t).slice(fishPage[t] * PAGE, (fishPage[t] + 1) * PAGE)) await ensure(f.id);
}
var NO_MODEL = { other: {
	ja: "イカ",
	en: "squid"
} };
var NO_MODEL_EXTRA = { other: {
	ja: "エビの形は骨つきの glb ですが、動きはキットのコードで作ります（アニメーションはありません）。",
	en: "The shrimp shapes are skinned glb files, but the kit’s code makes the motion (no animation clips)."
} };
function showModelNote() {
	const n = tab === "other" && !SQUID_LIST$1.length ? void 0 : NO_MODEL[tab];
	const extra = tab === "other" && !SHRIMP_LIST$1.length ? void 0 : NO_MODEL_EXTRA[tab];
	$("modelNote").innerHTML = !n && !extra || checkPage ? "" : lang === "ja" ? `${n ? `<b>${n.ja}には、glb・FBX のモデルがありません。</b>` : ""}${extra?.ja ?? ""}<br />three.js ならキットのコードでそのまま動きます。ほかのエンジンやプロジェクトでは、AI エージェントにコードを移植してもらってください。` : `${n ? `<b>There are no glb / FBX models for ${n.en}.</b> ` : ""}${extra?.en ?? ""}<br />With three.js, the kit’s code runs as-is. For other engines and projects, have an AI agent port the code.`;
}
function showInfo() {
	const tt = TAB_TEXT[tab][lang];
	$("pageTitle").textContent = tt.title;
	showListTitle();
	document.title = local ? tt.title : `${tt.title}｜${SITE_NAME[lang]}`;
	document.body.dataset.tab = tab;
	document.body.dataset.mode = modeOf(tab);
	showModelNote();
	if (tab === "objects") {
		const o = OBJECTS.find((x) => x.id === objId);
		$("nowName").innerHTML = `${nameOf(o)}<small>${o.tank[lang]}</small>`;
		const c = objectStage.current?.id === objId ? objectStage.current : null;
		const cm = (v) => (v * 100).toFixed(0);
		$("objStats").textContent = c ? lang === "ja" ? `${c.triangles.toLocaleString()} 三角形・glb（画像入り）${o.group === "sand" ? "・並べて敷く板" : ""}・${o.group === "sand" ? "大きさ" : "砂の上の大きさ"} ${cm(c.size.x)} × ${cm(c.size.y)} × ${cm(c.size.z)} cm` : `${c.triangles.toLocaleString()} tris · glb (textures inside)${o.group === "sand" ? " · tile" : ""} · ${cm(c.size.x)} × ${cm(c.size.y)} × ${cm(c.size.z)} cm${o.group === "sand" ? "" : " above the sand"}` : "";
		return;
	}
	if (tab === "other" && isShrimp(otherId)) {
		const s = SHRIMP_LIST$1.find((x) => x.id === otherId);
		$("nowName").textContent = nameOf(s);
		const a = shrimpStage.actor?.id === otherId ? shrimpStage.actor : null;
		$("stats").textContent = a ? lang === "ja" ? `${detail === "high" ? "細かい形" : "軽い形"} ${a.triangles.toLocaleString()} 三角形・全長 ${s.lengthMm} mm・骨つきの glb に画像 2 枚を貼る` : `${detail === "high" ? "Detailed" : "Light"} ${a.triangles.toLocaleString()} tris · ${s.lengthMm} mm long · skinned glb with 2 images` : "";
		return;
	}
	if (tab === "other") {
		const s = SQUID_LIST$1.find((x) => x.id === squidId);
		$("nowName").textContent = nameOf(s);
		const a = squidStage.actor;
		$("stats").textContent = a ? lang === "ja" ? `${detail === "high" ? "細かい形" : "軽い形"} ${a.triangles.toLocaleString()} 三角形・画像 3 枚（背中・お腹・横）から毎フレーム形を作る` : `${detail === "high" ? "Detailed" : "Light"} ${a.triangles.toLocaleString()} tris · built every frame from 3 images (back, belly, side)` : "";
		return;
	}
	const f = FISH.find((x) => x.id === fishId);
	$("nowName").textContent = nameOf(f);
	const s = fishStats(fishId);
	$("stats").textContent = s ? lang === "ja" ? `細かい形 ${s.hiTris.toLocaleString()} 三角形・軽い形 ${s.loTris.toLocaleString()} 三角形・テクスチャ ${s.texture}` : `Detailed ${s.hiTris.toLocaleString()} tris · light ${s.loTris.toLocaleString()} tris · texture ${s.texture}` : "";
}
function showLoading(on) {
	$("loading").classList.toggle("hidden", !on);
}
function loadFailed() {
	showLoading(true);
	$("loading").textContent = lang === "ja" ? "読み込めませんでした。ページを読み直してください" : "Could not load. Please reload the page.";
}
var loads = new Map();
var ensure = (id) => {
	let p = loads.get(id);
	if (!p) loads.set(id, p = loadFish(local ? "fish/" : fishSourceV2(`${base}fish/`), [id]));
	return p;
};
var MIRROR_FLAT = new Set(["makogarei"]);
var spawnToken = 0;
var retired = [];
async function spawn() {
	const token = ++spawnToken;
	const id = fishId;
	if (!fishStats(id)) showLoading(true);
	await ensure(id);
	if (token !== spawnToken || modeOf(tab) !== "fish") return;
	showLoading(false);
	if (actor) {
		actor.object.removeFromParent();
		retired.push(actor);
	}
	actor = null;
	try {
		actor = createFish(id);
	} catch {
		loadFailed();
		return;
	}
	actor.setMotion(motion);
	actor.setDetail(detail);
	const mirror = MIRROR_FLAT.has(id) && !!photoFishInfo(id)?.swim?.blindSide;
	holder.rotation.y = mirror ? Math.PI / 2 : -Math.PI / 2;
	holder.scale.setScalar(1 / actor.length);
	if (mirror) holder.scale.x *= -1;
	holder.add(actor.object);
	for (let i = 0; i < 30; i++) actor.update(1 / 60);
	showInfo();
}
async function spawnOther(first = false) {
	const token = ++spawnToken;
	const id = otherId;
	if (isShrimp(id)) {
		showLoading(true);
		let a;
		try {
			a = await shrimpStage.spawn(id, shrimpMotion, detail);
		} catch {
			if (token === spawnToken) loadFailed();
			return;
		}
		if (!a || token !== spawnToken || tab !== "other") return;
		showLoading(false);
	} else {
		if (!squidStage.loaded) showLoading(true);
		try {
			await squidStage.load();
		} catch {
			if (token === spawnToken) loadFailed();
			return;
		}
		if (token !== spawnToken || tab !== "other") return;
		showLoading(false);
		await squidStage.spawn(id, squidMotion, detail);
	}
	if (first) applyView();
	else otherStage().snap(camera, controls.target);
	showInfo();
}
var otherShown = () => (shrimpNow() ? shrimpStage.actor : squidStage.actor)?.id === otherId;
async function spawnObject() {
	const token = ++spawnToken;
	if (objectStage.current?.id !== objId) showLoading(true);
	try {
		if (!await objectStage.show(objId)) return;
	} catch {
		if (token === spawnToken) loadFailed();
		return;
	}
	if (token !== spawnToken || tab !== "objects") return;
	showLoading(false);
	applyView();
	showInfo();
}
function pickObject(id) {
	if (id === objId && objectStage.current?.id === id) return;
	saveView();
	objId = id;
	keepPick();
	markOn();
	showInfo();
	spawnObject();
}
function pickFish(id) {
	if (id === fishId && actor) return;
	fishId = id;
	if (isFishTab(tab) && tabOfFish(id) === tab && pageOf(tab, id) !== fishPage[tab]) {
		fishPage[tab] = pageOf(tab, id);
		buildLists();
	}
	keepPick();
	spawn();
	markOn();
	showInfo();
}
function pickMotion(id) {
	lab?.labOff(actor);
	motion = id;
	keepPick();
	actor?.setMotion(id);
	markOn();
	showInfo();
}
function pickLab(id) {
	if (!lab) return;
	motion = "swim";
	actor?.setMotion("swim");
	lab.setLab(id);
	markOn();
	showInfo();
}
var lab = null;
if (checkPage || false) Promise.resolve().then(() => (init_pect_motions(), pect_motions_exports)).then((m) => {
	lab = m;
	buildLists();
	markOn();
});
function pickOther(id) {
	if (id === otherId && otherShown()) return;
	saveView();
	otherId = id;
	if (isSquid(id)) {
		squidId = id;
		if (!squidMotionOk(squidMotion, id)) squidMotion = "hover";
	}
	keepPick();
	buildLists();
	spawnOther(true);
	showInfo();
}
function pickShrimpMotion(id) {
	shrimpMotion = id;
	keepPick();
	shrimpStage.setMotion(id);
	markOn();
	showInfo();
}
function pickSquidMotion(id) {
	squidMotion = id;
	keepPick();
	squidStage.setMotion(id);
	markOn();
	showInfo();
}
function setTab(t) {
	if (!TABS.includes(t)) return;
	if (t !== tab) saveView();
	const from = tab;
	tab = t;
	const fishChanged = isFishTab(t) && fishId !== fishPick[t];
	if (isFishTab(t)) fishId = fishPick[t];
	keepPick();
	history.replaceState(null, "", t === "sea" ? location.pathname + location.search : `#${t}`);
	buildLists();
	showInfo();
	fishLine.visible = false;
	stage.classList.remove("air");
	if (t === "objects") {
		if (objectStage.current?.id === objId) applyView();
		else spawnObject();
		return;
	}
	if (isFishTab(t)) {
		if (!isFishTab(from)) applyView();
		if (!actor || fishChanged) spawn();
		preloadPage();
	} else if (!otherShown()) spawnOther(true);
	else applyView();
}
document.querySelectorAll("#tabs button").forEach((b) => b.onclick = () => setTab(b.dataset.tab));
document.querySelectorAll("#detailList button").forEach((b) => {
	b.onclick = () => {
		detail = b.dataset.detail;
		if (modeOf(tab) === "fish") actor?.setDetail(detail);
		else if (shrimpNow()) shrimpStage.setDetail(detail);
		else spawnOther();
		markOn();
		showInfo();
	};
});
$("slow").onclick = () => {
	slow = !slow;
	markOn();
};
$("resetView").onclick = () => {
	defaultView();
	saveView();
};
function applyLang(l) {
	lang = l;
	document.querySelectorAll("[data-i18n]").forEach((el) => {
		const k = el.dataset.i18n;
		el.innerHTML = (lang === "en" ? EN[k] : JA[k]) ?? el.innerHTML;
	});
	if (local) $("title").querySelectorAll("a").forEach((a) => a.href = SITE);
	search.placeholder = lang === "ja" ? "名前で探す（すべてのタブから）" : "Search by name (all tabs)";
	search.setAttribute("aria-label", search.placeholder);
	buildLists();
	showInfo();
}
var mouth = new THREE.Vector3();
var lineDir = new THREE.Vector3();
var clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
	const real = Math.min(clock.getDelta(), .05);
	frame(real, real * (slow ? .25 : 1));
});
function frame(real, dt) {
	renderer.toneMapping = tab === "other" && shrimpNow() ? THREE.NeutralToneMapping : THREE.NoToneMapping;
	renderer.toneMappingExposure = 1;
	if (tab === "objects") {
		renderer.toneMapping = OBJECT_TONE.mapping;
		renderer.toneMappingExposure = OBJECT_TONE.exposure;
		objectStage.update(dt);
		controls.update();
		renderer.render(objectStage.scene, camera);
		return;
	}
	if (tab === "other" && shrimpNow()) {
		shrimpStage.update(dt, real, camera, controls.target);
		stage.classList.remove("air");
		controls.update();
		renderer.render(shrimpStage.scene, camera);
		return;
	}
	if (tab === "other") {
		squidStage.update(dt, real, camera, controls.target);
		stage.classList.toggle("air", squidStage.inAir);
		controls.update();
		renderer.render(squidStage.scene, camera);
		return;
	}
	if (actor) {
		lab?.labBefore(actor, dt);
		actor.update(dt);
		lab?.labAfter(actor);
		const m = MOTIONS.find((x) => x.id === motion);
		fishLine.visible = m.onLine;
		if (m.onLine) {
			holder.updateMatrixWorld();
			holder.localToWorld(actor.getMouth(mouth));
			lineDir.set(motion === "air" ? 0 : -.55, 1, motion === "air" ? 0 : .25).normalize();
			const pos = lineGeo.attributes.position;
			pos.setXYZ(0, mouth.x, mouth.y, mouth.z);
			pos.setXYZ(1, mouth.x + lineDir.x * 4, mouth.y + lineDir.y * 4, mouth.z + lineDir.z * 4);
			pos.needsUpdate = true;
		}
		floor.visible = motion === "landed";
		floor.position.y = actor.floorY / actor.length - .002;
	}
	controls.update();
	renderer.render(scene, camera);
	if (retired.length && actor?.object.parent) for (const a of retired.splice(0)) a.dispose();
}
onLang(applyLang);
if (modeOf(tab) === "fish") {
	applyView();
	spawn().then(preloadPage);
} else if (tab === "other") spawnOther(true);
else spawnObject();
