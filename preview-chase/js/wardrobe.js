(function (global) {
"use strict";
var THEMES = [
{
id: "street",
name: "晴空街头",
shortName: "街头",
icon: "assets/icons/theme-street.svg",
tier: "classic",
tierLabel: "经典",
unitPrice: 60,
bundlePrice: 200,
accentHex: "#2b8dff",
accentInt: 0x38a8ff,
bgTint: "#eaf4ff",
trailPalette: [0x38b6ff, 0xffe45c, 0x52f2b8],
items: {
head: "head_street",
top: "top_common",
pants: "pants_common",
skates: "skates_common"
}
},
{
id: "dino",
name: "暴龙崽崽",
shortName: "恐龙",
icon: "assets/icons/theme-dino.svg",
tier: "pet",
tierLabel: "萌宠",
unitPrice: 120,
bundlePrice: 380,
accentHex: "#1ec968",
accentInt: 0x2ce678,
bgTint: "#e7fbef",
trailPalette: [0x32eb78, 0xffe047, 0x6dffb3],
items: {
head: "head_dino",
top: "top_dino",
pants: "pants_dino",
skates: "skates_dino"
}
},
{
id: "panda",
name: "滚滚熊猫",
shortName: "熊猫",
icon: "assets/icons/theme-panda.svg",
tier: "pet",
tierLabel: "萌宠",
unitPrice: 120,
bundlePrice: 380,
accentHex: "#24b56d",
accentInt: 0x4ae08c,
bgTint: "#eef8f2",
trailPalette: [0x59e88c, 0xffffff, 0xa8f573],
items: {
head: "head_panda",
top: "top_panda",
pants: "pants_panda",
skates: "skates_panda"
}
},
{
id: "capybara",
name: "橘子卡皮",
shortName: "卡皮巴拉",
icon: "assets/icons/theme-capybara.svg",
tier: "pet",
tierLabel: "萌宠",
unitPrice: 120,
bundlePrice: 380,
accentHex: "#ff8424",
accentInt: 0xff9838,
bgTint: "#fff3e5",
trailPalette: [0xff9633, 0xffd24d, 0x7ae667],
items: {
head: "head_capybara",
top: "top_capybara",
pants: "pants_capybara",
skates: "skates_capybara"
}
},
{
id: "bunny",
name: "草莓甜兔",
shortName: "草莓兔",
icon: "assets/icons/theme-bunny.svg",
tier: "pet",
tierLabel: "萌宠",
unitPrice: 120,
bundlePrice: 380,
accentHex: "#ff4f8b",
accentInt: 0xff6ea2,
bgTint: "#ffecf3",
trailPalette: [0xff6aa2, 0xffb3cf, 0xffe46b],
items: {
head: "head_bunny",
top: "top_bunny",
pants: "pants_bunny",
skates: "skates_bunny"
}
},
{
id: "shark",
name: "深海鲨鲨",
shortName: "小鲨鱼",
icon: "assets/icons/theme-shark.svg",
tier: "pet",
tierLabel: "萌宠",
unitPrice: 120,
bundlePrice: 380,
accentHex: "#0f9bff",
accentInt: 0x24b6ff,
bgTint: "#e7f6ff",
trailPalette: [0x24b4ff, 0x66f0ff, 0xd8faff],
items: {
head: "head_shark",
top: "top_shark",
pants: "pants_shark",
skates: "skates_shark"
}
},
{
id: "unicorn",
name: "星糖独角",
shortName: "独角兽",
icon: "assets/icons/theme-unicorn.svg",
tier: "shine",
tierLabel: "闪耀",
unitPrice: 240,
bundlePrice: 780,
accentHex: "#a855f7",
accentInt: 0xc874ff,
bgTint: "#f5ecff",
trailPalette: [0xff62d8, 0xffe65c, 0x56f5c8, 0x66c2ff, 0xc37cff],
items: {
head: "head_unicorn",
top: "top_unicorn",
pants: "pants_unicorn",
skates: "skates_unicorn"
}
}
];
var THEME_BY_ID = {};
THEMES.forEach(function (t) { THEME_BY_ID[t.id] = t; });
var CATALOG = [
{ id: "head_street", slot: "head", theme: "street", tier: "classic", tierLabel: "经典", name: "晴空星标帽", price: 60, thumb: "assets/shop/head_street.webp", desc: "蓝白撞色星标鸭舌帽 · 轻快街头范" },
{ id: "head_dino", slot: "head", theme: "dino", tier: "pet", tierLabel: "萌宠", name: "暴龙崽头套", price: 120, thumb: "assets/shop/head_dino.webp", desc: "柠檬黄背刺 · 萌趣恐龙大嘴" },
{ id: "head_panda", slot: "head", theme: "panda", tier: "pet", tierLabel: "萌宠", name: "滚滚熊猫套", price: 120, thumb: "assets/shop/head_panda.webp", desc: "奶白黑圆耳 · 软乎乎大熊猫" },
{ id: "head_capybara", slot: "head", theme: "capybara", tier: "pet", tierLabel: "萌宠", name: "顶橘卡皮套", price: 120, thumb: "assets/shop/head_capybara.webp", desc: "头顶圆滚滚大橘子 · 情绪稳定" },
{ id: "head_bunny", slot: "head", theme: "bunny", tier: "pet", tierLabel: "萌宠", name: "草莓垂耳兔", price: 120, thumb: "assets/shop/head_bunny.webp", desc: "粉白大垂耳 · 顶着立体红草莓" },
{ id: "head_shark", slot: "head", theme: "shark", tier: "pet", tierLabel: "萌宠", name: "蓝鲨鱼头套", price: 120, thumb: "assets/shop/head_shark.webp", desc: "立体高背鳍 · 锯齿小鲨鱼" },
{ id: "head_unicorn", slot: "head", theme: "unicorn", tier: "shine", tierLabel: "闪耀", name: "星糖独角套", price: 240, thumb: "assets/shop/head_unicorn.webp", desc: "立体金螺旋角 · 马卡龙珠光绒" },
{ id: "top_common", slot: "top", theme: "street", tier: "classic", tierLabel: "经典", name: "雾白棒球夹克", price: 60, thumb: "assets/varsity.webp", desc: "雾白浅蓝插肩袖 · 经典街头版型" },
{ id: "top_dino", slot: "top", theme: "dino", tier: "pet", tierLabel: "萌宠", name: "暴龙萌趣卫衣", price: 120, thumb: "assets/shop/top_dino.webp", desc: "翠绿奶黄撞色 · 立体小爪贴布" },
{ id: "top_panda", slot: "top", theme: "panda", tier: "pet", tierLabel: "萌宠", name: "熊猫拼色卫衣", price: 120, thumb: "assets/shop/top_panda.webp", desc: "奶白炭黑拼袖 · 胸口熊猫徽章" },
{ id: "top_capybara", slot: "top", theme: "capybara", tier: "pet", tierLabel: "萌宠", name: "焦糖毛绒卫衣", price: 120, thumb: "assets/shop/top_capybara.webp", desc: "焦糖暖棕短款 · 蓬松潮玩质感" },
{ id: "top_bunny", slot: "top", theme: "bunny", tier: "pet", tierLabel: "萌宠", name: "奶油草莓开衫", price: 120, thumb: "assets/shop/top_bunny.webp", desc: "奶白草莓粉编织 · 立体红草莓扣" },
{ id: "top_shark", slot: "top", theme: "shark", tier: "pet", tierLabel: "萌宠", name: "浪花冲浪卫衣", price: 120, thumb: "assets/shop/top_shark.webp", desc: "电光海蓝卫衣 · 清爽白浪花纹" },
{ id: "top_unicorn", slot: "top", theme: "unicorn", tier: "shine", tierLabel: "闪耀", name: "云翼糖果夹克", price: 240, thumb: "assets/shop/top_unicorn.webp", desc: "背后立体云朵翼 · 虹彩珠光涂层" },
{ id: "pants_common", slot: "pants", theme: "street", tier: "classic", tierLabel: "经典", name: "街头工装短裤", price: 60, thumb: "assets/shop/pants_common.webp", desc: "立体侧袋撞色 · 轻便百搭" },
{ id: "pants_dino", slot: "pants", theme: "dino", tier: "pet", tierLabel: "萌宠", name: "恐龙尾巴短裤", price: 120, thumb: "assets/shop/pants_dino.webp", desc: "蓬蓬翠绿短裤 · 俏皮恐龙小尾巴" },
{ id: "pants_panda", slot: "pants", theme: "panda", tier: "pet", tierLabel: "萌宠", name: "蓬蓬熊猫短裤", price: 120, thumb: "assets/shop/pants_panda.webp", desc: "软萌奶白灯笼裤 · 炭黑运动腰头" },
{ id: "pants_capybara", slot: "pants", theme: "capybara", tier: "pet", tierLabel: "萌宠", name: "橘子背带短裤", price: 120, thumb: "assets/shop/pants_capybara.webp", desc: "亮眼橘子橙短裤 · 金色圆纽扣" },
{ id: "pants_bunny", slot: "pants", theme: "bunny", tier: "pet", tierLabel: "萌宠", name: "草莓百褶裙裤", price: 120, thumb: "assets/shop/pants_bunny.webp", desc: "亮粉蓬松百褶 · 活力网球裙裤" },
{ id: "pants_shark", slot: "pants", theme: "shark", tier: "pet", tierLabel: "萌宠", name: "海浪条纹短裤", price: 120, thumb: "assets/shop/pants_shark.webp", desc: "海蓝青白横纹 · 冲浪沙滩风" },
{ id: "pants_unicorn", slot: "pants", theme: "unicorn", tier: "shine", tierLabel: "闪耀", name: "星光马卡龙裤", price: 240, thumb: "assets/shop/pants_unicorn.webp", desc: "粉紫渐变星星裤 · 流光星糖纹" },
{ id: "skates_common", slot: "skates", theme: "street", tier: "classic", tierLabel: "经典", name: "蓝橙直排轮", price: 60, thumb: "assets/shop/skates_common.webp", desc: "蓝橙撞色高帮 · 稳健四轮直排" },
{ id: "skates_dino", slot: "skates", theme: "dino", tier: "pet", tierLabel: "萌宠", name: "恐龙爪爪轮滑", price: 120, thumb: "assets/shop/skates_dino.webp", desc: "圆润小恐龙爪 · 柠檬黄发光轮" },
{ id: "skates_panda", slot: "skates", theme: "panda", tier: "pet", tierLabel: "萌宠", name: "竹叶熊猫轮滑", price: 120, thumb: "assets/shop/skates_panda.webp", desc: "鞋头萌趣熊猫脸 · 竹叶绿直排轮" },
{ id: "skates_capybara", slot: "skates", theme: "capybara", tier: "pet", tierLabel: "萌宠", name: "果冻橘子轮滑", price: 120, thumb: "assets/shop/skates_capybara.webp", desc: "元气橘白高帮 · 透亮橘子果冻轮" },
{ id: "skates_bunny", slot: "skates", theme: "bunny", tier: "pet", tierLabel: "萌宠", name: "甜心草莓轮滑", price: 120, thumb: "assets/shop/skates_bunny.webp", desc: "粉白草莓徽章 · 甜粉高光滚轮" },
{ id: "skates_shark", slot: "skates", theme: "shark", tier: "pet", tierLabel: "萌宠", name: "冰蓝果冻轮滑", price: 120, thumb: "assets/shop/skates_shark.webp", desc: "晶莹海蓝果冻靴 · 水花拖尾特效" },
{ id: "skates_unicorn", slot: "skates", theme: "unicorn", tier: "shine", tierLabel: "闪耀", name: "彩虹飞翼轮滑", price: 240, thumb: "assets/shop/skates_unicorn.webp", desc: "双侧立体天使翼 · 彩虹星尘拖尾" }
];
var BY_ID = {};
CATALOG.forEach(function (item) { BY_ID[item.id] = item; });
var SLOTS = ["head", "top", "pants", "skates"];
function decode(base64, ArrayType) {
var source = atob(base64);
var bytes = new Uint8Array(source.length);
for (var i = 0; i < source.length; i++) bytes[i] = source.charCodeAt(i);
return new ArrayType(bytes.buffer);
}
function create(model, renderer) {
var THREE = global.THREE;
var body = null;
model.traverse(function (node) { if (!body && node.isSkinnedMesh) body = node; });
if (!body || !body.geometry || !body.geometry.index) return null;
var restGeo = body.geometry;
var triCount = restGeo.index.count / 3;
var sharedTime = { value: 0 };
var maxAniso = renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy
? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
var meshes = {};
var masks = {};
var jacketInfo = { visible: false, skinned: false, sharesSkeleton: false, vertices: 0, triangles: 0, source: null };
var varsity = global.VarsityJacket ? global.VarsityJacket.create(model) : null;
if (varsity) {
var jMesh = body.parent.getObjectByName("FogWhiteVarsityJacket");
if (jMesh) {
meshes.top_common = jMesh;
if (global.JacketFit && global.JacketFit.covered) {
masks.top_common = decode(global.JacketFit.covered, Uint8Array);
}
}
}
var pack = global.WardrobeFit;
if (pack && pack.items && pack.baseIndexCount === restGeo.index.count) {
var loader = new THREE.TextureLoader();
Object.keys(pack.items).forEach(function (id) {
var entry = pack.items[id];
var meta = BY_ID[id] || { tier: "classic" };
var geo = new THREE.BufferGeometry();
var posScale = pack.posScale || 30000;
var packedPos = decode(entry.position, Int16Array);
var pos = Float32Array.from(packedPos, function (v) { return v / posScale; });
geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
if (entry.uv) {
var packedUv = decode(entry.uv, Uint16Array);
var uv = Float32Array.from(packedUv, function (v) { return v / 65535; });
geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}
geo.setAttribute("skinIndex", new THREE.BufferAttribute(decode(entry.joints, Uint8Array), 4));
geo.setAttribute("skinWeight", new THREE.BufferAttribute(decode(entry.weights, Uint8Array), 4, true));
geo.setIndex(new THREE.BufferAttribute(decode(entry.index, Uint16Array), 1));
geo.computeVertexNormals();
var isShine = meta.tier === "shine";
var isPet = meta.tier === "pet";
var mat = new THREE.MeshStandardMaterial({
skinning: true,
color: 0xffffff,
roughness: isShine ? 0.36 : isPet ? 0.58 : 0.72,
metalness: isShine ? 0.14 : isPet ? 0.06 : 0.04,
side: THREE.DoubleSide
});
if (entry.texture) {
var tex = loader.load(entry.texture);
tex.flipY = false;
tex.encoding = THREE.sRGBEncoding;
tex.anisotropy = maxAniso;
tex.minFilter = THREE.LinearMipmapLinearFilter;
tex.magFilter = THREE.LinearFilter;
mat.map = tex;
}
if (isShine || isPet) {
mat.onBeforeCompile = function (shader) {
shader.uniforms.uWbTime = sharedTime;
shader.vertexShader = "varying vec3 vWbPos;\n" + shader.vertexShader.replace(
"#include <begin_vertex>",
"#include <begin_vertex>\nvWbPos = position;"
);
var anchor = "gl_FragColor = vec4( outgoingLight, diffuseColor.a );";
if (isShine) {
var shineGlsl = [
"vec3 wbN = normalize(normal);",
"vec3 wbV = normalize(vViewPosition);",
"float wbFres = pow(1.0 - clamp(abs(dot(wbN, wbV)), 0.0, 1.0), 2.4);",
"float wbPulse = 0.78 + 0.22 * sin(uWbTime * 2.2 + vWbPos.y * 6.5);",
"vec3 wbPearl = mix(vec3(0.95, 0.91, 1.0), vec3(1.0, 0.95, 0.84), 0.5 + 0.5 * sin(uWbTime * 1.6 + vWbPos.y * 5.0));",
"outgoingLight += wbPearl * wbFres * 0.36 * wbPulse;",
anchor
].join("\n");
shader.fragmentShader = "uniform float uWbTime;\nvarying vec3 vWbPos;\n" +
shader.fragmentShader.replace(anchor, shineGlsl);
} else {
var petGlsl = [
"vec3 wbN = normalize(normal);",
"vec3 wbV = normalize(vViewPosition);",
"float wbFres = pow(1.0 - clamp(abs(dot(wbN, wbV)), 0.0, 1.0), 2.8);",
"outgoingLight += vec3(1.0, 0.98, 0.94) * wbFres * 0.20;",
anchor
].join("\n");
shader.fragmentShader = "uniform float uWbTime;\nvarying vec3 vWbPos;\n" +
shader.fragmentShader.replace(anchor, petGlsl);
}
};
mat.customProgramCacheKey = function () { return isShine ? "wb-shine-v2" : "wb-pet-v2"; };
}
var skMesh = new THREE.SkinnedMesh(geo, mat);
skMesh.name = "Wardrobe_" + id;
skMesh.userData.wearable = true;
skMesh.position.copy(body.position);
skMesh.quaternion.copy(body.quaternion);
skMesh.scale.copy(body.scale);
skMesh.bindMode = body.bindMode;
skMesh.bind(body.skeleton, body.bindMatrix);
skMesh.frustumCulled = false;
skMesh.visible = false;
body.parent.add(skMesh);
meshes[id] = skMesh;
if (entry.covered) masks[id] = decode(entry.covered, Uint8Array);
});
}
var neckPlug = null;
try {
var nGeo = new THREE.CylinderGeometry(0.050, 0.036, 0.145, 16, 1, false);
nGeo.translate(0.012, 0.698, 0);
var nCount = nGeo.attributes.position.count;
var nJoints = new Uint8Array(nCount * 4);
var nWeights = new Uint8Array(nCount * 4);
for (var ni = 0; ni < nCount; ni++) {
nJoints[ni * 4] = 24;
nWeights[ni * 4] = 255;
}
nGeo.setAttribute("skinIndex", new THREE.BufferAttribute(nJoints, 4));
nGeo.setAttribute("skinWeight", new THREE.BufferAttribute(nWeights, 4, true));
var nMat = new THREE.MeshStandardMaterial({
skinning: true,
color: 0xf4ccba,
roughness: 0.74,
metalness: 0.0
});
neckPlug = new THREE.SkinnedMesh(nGeo, nMat);
neckPlug.name = "Wardrobe_NeckCore";
neckPlug.userData.wearable = true;
neckPlug.position.copy(body.position);
neckPlug.quaternion.copy(body.quaternion);
neckPlug.scale.copy(body.scale);
neckPlug.bindMode = body.bindMode;
neckPlug.bind(body.skeleton, body.bindMatrix);
neckPlug.frustumCulled = false;
neckPlug.visible = false;
body.parent.add(neckPlug);
} catch (_) {}
var current = { head: "", top: "", pants: "", skates: "" };
var maskCache = {};
var maskByteLen = (triCount + 7) >> 3;
function applyMasks() {
var activeIds = SLOTS.map(function (s) { return current[s]; }).filter(function (id) {
return !!(id && meshes[id] && masks[id]);
});
if (!activeIds.length) {
body.geometry = restGeo;
return;
}
var combined = new Uint8Array(maskByteLen);
var anyMasked = false;
for (var a = 0; a < activeIds.length; a++) {
var m = masks[activeIds[a]];
if (!m) continue;
var len = Math.min(maskByteLen, m.length);
for (var b = 0; b < len; b++) {
if (m[b]) { combined[b] |= m[b]; anyMasked = true; }
}
}
if (!anyMasked) {
body.geometry = restGeo;
return;
}
var keyParts = new Array(maskByteLen);
for (var k = 0; k < maskByteLen; k++) keyParts[k] = String.fromCharCode(combined[k]);
var cacheKey = keyParts.join("");
if (!maskCache[cacheKey]) {
var keep = [];
for (var t = 0; t < triCount; t++) {
if (combined[t >> 3] & (1 << (t & 7))) continue;
keep.push(restGeo.index.getX(t * 3), restGeo.index.getX(t * 3 + 1), restGeo.index.getX(t * 3 + 2));
}
var sub = new THREE.BufferGeometry();
Object.keys(restGeo.attributes).forEach(function (name) { sub.setAttribute(name, restGeo.attributes[name]); });
sub.setIndex(keep);
sub.boundingSphere = restGeo.boundingSphere;
maskCache[cacheKey] = sub;
}
body.geometry = maskCache[cacheKey];
}
function setLoadout(loadout) {
var next = {
head: (loadout && loadout.head && meshes[loadout.head]) ? loadout.head : "",
top: (loadout && loadout.top && meshes[loadout.top]) ? loadout.top : "",
pants: (loadout && loadout.pants && meshes[loadout.pants]) ? loadout.pants : "",
skates: (loadout && loadout.skates && meshes[loadout.skates]) ? loadout.skates : ""
};
current = next;
Object.keys(meshes).forEach(function (id) {
meshes[id].visible = (id === next.head || id === next.top || id === next.pants || id === next.skates);
});
if (neckPlug) {
neckPlug.visible = !!(next.head && next.head !== "head_street" && next.head !== "head_unicorn");
}
applyMasks();
if (varsity) {
jacketInfo = varsity.status();
jacketInfo.visible = !!(meshes.top_common && meshes.top_common.visible);
}
}
function hasShine() {
return SLOTS.some(function (s) {
var id = current[s];
return !!(id && BY_ID[id] && BY_ID[id].tier === "shine");
});
}
function hasRainbowSkates() {
return current.skates === "skates_unicorn";
}
function getActiveTheme() {
var counts = {};
var bestId = "";
var bestCount = 0;
SLOTS.forEach(function (s) {
var id = current[s];
var item = id && BY_ID[id];
if (!item || !item.theme) return;
counts[item.theme] = (counts[item.theme] || 0) + 1;
if (counts[item.theme] > bestCount) {
bestCount = counts[item.theme];
bestId = item.theme;
}
});
return bestId ? (THEME_BY_ID[bestId] || null) : null;
}
function getTrailPalette() {
if (current.skates && BY_ID[current.skates]) {
var st = THEME_BY_ID[BY_ID[current.skates].theme];
if (st && st.trailPalette) return st.trailPalette;
}
var th = getActiveTheme();
return th && th.trailPalette ? th.trailPalette : null;
}
return {
setLoadout: setLoadout,
getLoadout: function () {
return { head: current.head, top: current.top, pants: current.pants, skates: current.skates };
},
update: function (t) { sharedTime.value = t; },
hasShine: hasShine,
hasRainbowSkates: hasRainbowSkates,
hasLegendary: hasShine,
getActiveTheme: getActiveTheme,
getTrailPalette: getTrailPalette,
loadedIds: function () { return Object.keys(meshes); },
jacketStatus: function () {
if (varsity) {
var st = varsity.status();
st.visible = !!(meshes.top_common && meshes.top_common.visible);
return st;
}
return jacketInfo;
}
};
}
global.WARDROBE_THEMES = THEMES;
global.WARDROBE_THEME_BY_ID = THEME_BY_ID;
global.WARDROBE_CATALOG = CATALOG;
global.WARDROBE_BY_ID = BY_ID;
global.WARDROBE_SLOTS = SLOTS;
global.WardrobeSystem = { create: create };
})(window);
