(function (global) {
"use strict";
var CATALOG = [
{ id: "top_common", slot: "top", tier: "common", tierLabel: "普通", name: "雾白棒球夹克", price: 60, thumb: "assets/varsity.webp", desc: "雾白配浅蓝插肩袖 · 经典街头版型" },
{ id: "top_mid", slot: "top", tier: "mid", tierLabel: "中等", name: "电光机能短夹克", price: 160, thumb: "assets/shop/top_mid.webp", desc: "青粉霓虹导光条 · 高立领机能剪裁" },
{ id: "top_legend", slot: "top", tier: "legend", tierLabel: "高阶", name: "虹彩星翼机甲外套", price: 320, thumb: "assets/shop/top_legend.webp", desc: "立体晶翼肩甲 · 动态全息彩虹炫光" },
{ id: "pants_common", slot: "pants", tier: "common", tierLabel: "普通", name: "街头工装轮滑裤", price: 60, thumb: "assets/shop/pants_common.webp", desc: "立体侧袋撞色束脚 · 轻便耐滑" },
{ id: "pants_mid", slot: "pants", tier: "mid", tierLabel: "中等", name: "赛博光纹护膝裤", price: 160, thumb: "assets/shop/pants_mid.webp", desc: "机能护膝扣带 · 侧边青粉荧光条" },
{ id: "pants_legend", slot: "pants", tier: "legend", tierLabel: "高阶", name: "极光翼纹机能战裤", price: 320, thumb: "assets/shop/pants_legend.webp", desc: "立体棱镜翼鳍 · 动态彩虹能量环" },
{ id: "skates_common", slot: "skates", tier: "common", tierLabel: "普通", name: "经典撞色直排轮", price: 60, thumb: "assets/shop/skates_common.webp", desc: "蓝橙撞色高帮 · 稳健四轮直排" },
{ id: "skates_mid", slot: "skates", tier: "mid", tierLabel: "中等", name: "霓虹光刃速滑靴", price: 160, thumb: "assets/shop/skates_mid.webp", desc: "流线黑青刀架 · 霓虹发光滚轮" },
{ id: "skates_legend", slot: "skates", tier: "legend", tierLabel: "高阶", name: "虹光幻翼传说战靴", price: 320, thumb: "assets/shop/skates_legend.webp", desc: "双侧晶翼战靴 · 滑行彩虹星尘拖尾" }
];
var BY_ID = {};
CATALOG.forEach(function (item) { BY_ID[item.id] = item; });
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
var meta = BY_ID[id] || { tier: "common" };
var geo = new THREE.BufferGeometry();
var packedPos = decode(entry.position, Int16Array);
var pos = Float32Array.from(packedPos, function (v) { return v / 30000; });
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
var isLegend = meta.tier === "legend";
var isMid = meta.tier === "mid";
var mat = new THREE.MeshStandardMaterial({
skinning: true,
color: 0xffffff,
roughness: isLegend ? 0.28 : isMid ? 0.48 : 0.78,
metalness: isLegend ? 0.32 : isMid ? 0.16 : 0.04,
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
if (isMid || isLegend) {
mat.onBeforeCompile = function (shader) {
shader.uniforms.uWbTime = sharedTime;
shader.vertexShader = "varying vec3 vWbPos;\n" + shader.vertexShader.replace(
"#include <begin_vertex>",
"#include <begin_vertex>\nvWbPos = position;"
);
var anchor = "gl_FragColor = vec4( outgoingLight, diffuseColor.a );";
if (isLegend) {
var legendGlsl = [
"vec3 wbN = normalize(normal);",
"vec3 wbV = normalize(vViewPosition);",
"float wbFres = pow(1.0 - clamp(abs(dot(wbN, wbV)), 0.0, 1.0), 2.1);",
"float wbPhase = uWbTime * 3.1 + vWbPos.y * 10.5 + vWbPos.z * 7.5 + vWbPos.x * 5.0;",
"vec3 wbRain = 0.54 + 0.46 * cos(wbPhase + vec3(0.0, 2.094, 4.188));",
"float wbPulse = 0.72 + 0.28 * sin(uWbTime * 5.0 + vWbPos.y * 14.0);",
"float wbSheen = smoothstep(0.68, 0.98, sin(wbPhase * 1.4)) * 0.26;",
"outgoingLight = mix(outgoingLight, outgoingLight * (0.85 + 0.35 * wbRain) + wbRain * 0.18, 0.42);",
"outgoingLight += wbRain * (wbFres * 0.95 * wbPulse + wbSheen);",
anchor
].join("\n");
shader.fragmentShader = "uniform float uWbTime;\nvarying vec3 vWbPos;\n" +
shader.fragmentShader.replace(anchor, legendGlsl);
} else {
var midGlsl = [
"vec3 wbN = normalize(normal);",
"vec3 wbV = normalize(vViewPosition);",
"float wbFres = pow(1.0 - clamp(abs(dot(wbN, wbV)), 0.0, 1.0), 2.6);",
"vec3 wbNeon = mix(vec3(0.0, 0.92, 1.0), vec3(1.0, 0.22, 0.68), 0.5 + 0.5 * sin(uWbTime * 2.2 + vWbPos.y * 6.0));",
"outgoingLight += wbNeon * wbFres * 0.42;",
anchor
].join("\n");
shader.fragmentShader = "uniform float uWbTime;\nvarying vec3 vWbPos;\n" +
shader.fragmentShader.replace(anchor, midGlsl);
}
};
mat.customProgramCacheKey = function () { return isLegend ? "wb-legend-v1" : "wb-mid-v1"; };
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
var current = { top: "", pants: "", skates: "" };
var maskCache = {};
function applyMasks() {
var activeIds = [current.top, current.pants, current.skates].filter(function (id) { return !!(id && meshes[id] && masks[id]); });
if (!activeIds.length) {
body.geometry = restGeo;
return;
}
var cacheKey = activeIds.join("|");
if (!maskCache[cacheKey]) {
var keep = [];
for (var t = 0; t < triCount; t++) {
var byteIdx = t >> 3;
var bit = 1 << (t & 7);
var hidden = false;
for (var a = 0; a < activeIds.length; a++) {
var m = masks[activeIds[a]];
if (m && (m[byteIdx] & bit)) { hidden = true; break; }
}
if (hidden) continue;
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
top: (loadout && loadout.top && meshes[loadout.top]) ? loadout.top : "",
pants: (loadout && loadout.pants && meshes[loadout.pants]) ? loadout.pants : "",
skates: (loadout && loadout.skates && meshes[loadout.skates]) ? loadout.skates : ""
};
current = next;
Object.keys(meshes).forEach(function (id) {
meshes[id].visible = (id === next.top || id === next.pants || id === next.skates);
});
applyMasks();
if (varsity) {
jacketInfo = varsity.status();
jacketInfo.visible = !!(meshes.top_common && meshes.top_common.visible);
}
}
function hasRainbowSkates() {
return current.skates === "skates_legend";
}
function hasLegendary() {
return current.top === "top_legend" || current.pants === "pants_legend" || current.skates === "skates_legend";
}
return {
setLoadout: setLoadout,
getLoadout: function () { return { top: current.top, pants: current.pants, skates: current.skates }; },
update: function (t) { sharedTime.value = t; },
hasRainbowSkates: hasRainbowSkates,
hasLegendary: hasLegendary,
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
global.WARDROBE_CATALOG = CATALOG;
global.WARDROBE_BY_ID = BY_ID;
global.WardrobeSystem = { create: create };
})(window);
