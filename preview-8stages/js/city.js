(function (global) {
"use strict";
var THREE = global.THREE;
var toon = global.Stage1 && global.Stage1.toonV4;
var STAGE_PALETTES = [
{
roadBase: "#82b4e8",
roadSpec: "rgba(255,255,255,.06)",
roadEdge: "rgba(78,200,255,.52)",
laneLine: "rgba(255,255,255,.94)",
beatBar: "rgba(255,255,255,.16)",
curbDark: 0x5c89b8,
curbGlow: 0x5cd2ff,
railGlass: 0x9be2ff,
railOpacity: 0.24,
sidewalk: 0xdcebf7,
cream: 0xf4f8fc,
warm: 0xffd07a,
turf: 0x7eb8a4,
leaf: 0x9ad489,
blooms: [0xffa6cf, 0xffc2df, 0xffdceb],
glassTop: "#c4ecff",
glassMid: "#78b5e8",
glassAlt: "#b7d3ff",
glassBot: "#eef8ff",
sky: [0x2b95ff, 0x7bd3ff, 0xedf9ff, 0xdbf3ff],
ground: 0xb7dcf4,
edges: [0x58ceff, 0x58ceff]
},
{
roadBase: "#f0c997",
roadSpec: "rgba(255,250,235,.07)",
roadEdge: "rgba(255,146,72,.52)",
laneLine: "rgba(255,255,255,.94)",
beatBar: "rgba(255,248,225,.20)",
curbDark: 0xc98a55,
curbGlow: 0xff9b4a,
railGlass: 0xffcfa1,
railOpacity: 0.24,
sidewalk: 0xf9e8d2,
cream: 0xfff8ee,
warm: 0xffa652,
turf: 0xb89a6a,
leaf: 0xb6c975,
blooms: [0xff9e75, 0xffbe94, 0xffdfc2],
glassTop: "#ffe4c4",
glassMid: "#e3a978",
glassAlt: "#ffd2a8",
glassBot: "#fff4e2",
sky: [0xff9558, 0xffc68c, 0xfff3de, 0xffe5c2],
ground: 0xeacda9,
edges: [0xff9248, 0xffb84d]
},
{
roadBase: "#a39fd8",
roadSpec: "rgba(255,244,230,.06)",
roadEdge: "rgba(255,212,121,.48)",
laneLine: "rgba(255,246,222,.92)",
beatBar: "rgba(255,232,184,.18)",
curbDark: 0x6f6aa8,
curbGlow: 0xffd27a,
railGlass: 0xd5c8ff,
railOpacity: 0.24,
sidewalk: 0xe4def7,
cream: 0xf7f2ff,
warm: 0xffcf73,
turf: 0x7c7fa8,
leaf: 0x9aa4c2,
blooms: [0xdca8f5, 0xf2bfdf, 0xffd9c8],
glassTop: "#e2ccff",
glassMid: "#9484c7",
glassAlt: "#f7c7be",
glassBot: "#ffe2bd",
sky: [0x7c6ed0, 0xc39ce8, 0xffd6b8, 0xe4ccf2],
ground: 0x9b95c9,
edges: [0xffd278, 0xffd278]
},
{
roadBase: "#204382",
roadSpec: "rgba(204,228,255,.06)",
roadEdge: "rgba(255,220,115,.58)",
laneLine: "rgba(248,252,255,.96)",
beatBar: "rgba(255,224,130,.20)",
curbDark: 0x162d5c,
curbGlow: 0xffe07d,
railGlass: 0x89bfff,
railOpacity: 0.22,
sidewalk: 0x355896,
cream: 0xedf4ff,
warm: 0xffd96b,
turf: 0x24426e,
leaf: 0x3b6591,
blooms: [0xffe594, 0xfff3c4, 0xcbe4ff],
glassTop: "#4f84cc",
glassMid: "#23427a",
glassAlt: "#ffe184",
glassBot: "#1b3366",
sky: [0x0c2461, 0x1c4596, 0x3b6dc4, 0x1e448f],
ground: 0x162d5a,
edges: [0xffe07d, 0xffffff]
}
];
[
[1, "#dd9779", "#ff7546", 0xba4e54, 0xff9752, 0xffedbb, 0xe8a68b],
[3, "#364968", "#43dcff", 0x102955, 0x39528c, 0xb794c7, 0x344566],
[2, "#7154a4", "#d393ff", 0x442891, 0x9256c8, 0xf9b5f2, 0x786896],
[3, "#315867", "#79ffd4", 0x14344a, 0x30958d, 0xb8eece, 0x376879],
[0, "#8d93b3", "#ffd7a6", 0x40427e, 0xe490aa, 0xffedc8, 0xac9cb7]
].forEach(function (spec) {
var glow = parseInt(spec[2].slice(1), 16);
STAGE_PALETTES.push(Object.assign({}, STAGE_PALETTES[spec[0]], {
roadBase: spec[1], roadEdge: spec[2], curbGlow: glow, railGlass: glow,
glassMid: spec[1], glassAlt: spec[2], ground: spec[6],
sky: [spec[3], spec[4], spec[5], spec[6]], edges: [glow, spec[5]]
}));
});
function material(color) {
return new THREE.MeshBasicMaterial({ color: color });
}
function mesh(parent, geometry, surface, x, y, z) {
var object = new THREE.Mesh(geometry, surface);
object.position.set(x, y, z);
parent.add(object);
return object;
}
function texture(width, height, draw) {
var canvas = document.createElement("canvas");
canvas.width = width;
canvas.height = height;
draw(canvas.getContext("2d"));
var map = new THREE.CanvasTexture(canvas);
map.encoding = THREE.sRGBEncoding;
return map;
}
function seeded(seed) {
return function () {
seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
return seed / 4294967296;
};
}
function buildRoadTexture(pal) {
var random = seeded(41);
var map = texture(512, 256, function (g) {
g.fillStyle = pal.roadBase;
g.fillRect(0, 0, 512, 256);
for (var i = 0; i < (toon ? 220 : 1200); i += 1) {
g.fillStyle = pal.roadSpec;
g.fillRect(random() * 512, random() * 256, 1 + random() * 1.5, 4 + random() * 22);
}
var sheen = g.createLinearGradient(0, 0, 512, 0);
sheen.addColorStop(0, pal.roadEdge);
sheen.addColorStop(0.08, "rgba(255,255,255,.10)");
sheen.addColorStop(0.50, "rgba(255,255,255,.04)");
sheen.addColorStop(0.92, "rgba(255,255,255,.10)");
sheen.addColorStop(1, pal.roadEdge);
g.fillStyle = sheen;
g.fillRect(0, 0, 512, 256);
g.fillStyle = pal.beatBar;
g.fillRect(46, 0, 420, 6);
g.fillRect(46, 128, 420, 4);
g.fillStyle = pal.laneLine;
g.fillRect(28, 0, 8, 256);
g.fillRect(476, 0, 8, 256);
g.fillRect(178, 0, 6, 256);
g.fillRect(328, 0, 6, 256);
});
map.wrapT = THREE.RepeatWrapping;
map.repeat.y = 24;
map.anisotropy = 4;
return map;
}
function buildGlassTexture(pal) {
return texture(512, 128, function (g) {
g.fillStyle = pal.glassMid;
g.fillRect(0, 0, 512, 128);
for (var i = 0; i < 16; i += 1) {
var x = i * 32 + 2;
var glow = g.createLinearGradient(x, 4, x + 26, 124);
glow.addColorStop(0, i % 4 === 1 ? pal.glassAlt : pal.glassTop);
glow.addColorStop(0.55, pal.glassMid);
glow.addColorStop(1, i % 5 === 0 ? pal.glassAlt : pal.glassBot);
g.fillStyle = glow;
g.fillRect(x, 4, 28, 120);
g.fillStyle = "rgba(255,255,255,.46)";
g.fillRect(x, 8, 26, 3);
g.fillStyle = "rgba(255,255,255,.24)";
g.fillRect(x + 2, 14, 3, 46);
}
});
}
var roadTextures = null;
var activeRoadMat = null;
var stageHandle = null;
function roadMaterial() {
if (!roadTextures) {
roadTextures = STAGE_PALETTES.map(buildRoadTexture);
}
activeRoadMat = new THREE.MeshBasicMaterial({ map: roadTextures[0] });
return activeRoadMat;
}
global.ArcadeLights = {
dusk: { value: 0 },
beat: { value: 0 },
stage: { value: 0 },
palettes: STAGE_PALETTES,
stageFor: function (game) {
if (!game || (game.screen !== "game" && game.screen !== "result")) return 0;
var idx = game.levelIndex || 0;
return Math.max(0, Math.min(STAGE_PALETTES.length - 1, idx));
},
mixFor: function (game, now) {
if (game.screen !== "game" && game.screen !== "result") return 0;
var courseDusk = [0, 0.34, 0.68, 1, 0.54, 0.91, 0.78, 0.96, 0.44];
var index = game.levelIndex || 0;
if (!game.autoSegue || index !== 0 || game.finishAt == null || game.lives <= 0) {
return courseDusk[index] || 0;
}
var transition = ((game.finishHiddenAt || now) - game.finishAt) / 700;
return courseDusk[1] * Math.min(1, Math.max(0, transition));
},
pulseFor: function (course, time) {
var phase = (time - course.beatOffset) * course.bpm / 60;
return Math.pow(0.5 + 0.5 * Math.cos(phase * Math.PI * 2), 3);
}
};
function build(scene) {
var city = new THREE.Group();
scene.add(city);
var skyline = new THREE.TextureLoader().load(global.Stage1 ? global.Stage1.skyline : "assets/skyline.jpg");
skyline.encoding = THREE.sRGBEncoding;
var distant = new THREE.MeshBasicMaterial({ map: skyline, fog: false, color: 0xffffff });
mesh(city, new THREE.PlaneGeometry(130, 52), distant, 0, 20, -86);
if (toon) distant.onBeforeCompile = function (shader) {
shader.uniforms.dusk = ArcadeLights.dusk;
shader.uniforms.stageIdx = ArcadeLights.stage;
shader.fragmentShader = "uniform float dusk, stageIdx;\n" + shader.fragmentShader.replace("#include <map_fragment>",
"#include <map_fragment>\n" +
"float luma = dot(diffuseColor.rgb, vec3(.213, .715, .072));\n" +
"vec3 s0 = mix(diffuseColor.rgb * vec3(1.04, 1.07, 1.12) + vec3(.05, .08, .12), vec3(.26, .74, 1.0), .42 * smoothstep(.46, .92, vUv.y));\n" +
"vec3 s1 = mix(vec3(1.0, .82, .64) * (.52 + .78 * luma), vec3(1.0, .62, .38), smoothstep(.38, .92, vUv.y));\n" +
"vec3 s2 = mix(vec3(.88, .76, .98) * (.44 + .82 * luma), mix(vec3(1.0, .80, .68), vec3(.48, .42, .82), smoothstep(.35, .86, vUv.y)), .52);\n" +
"vec3 s3 = mix(vec3(.12, .26, .56) * (.48 + 1.18 * luma) + vec3(1.0, .86, .48) * smoothstep(.70, .95, luma) * .45, vec3(.05, .14, .38), smoothstep(.45, .92, vUv.y));\n" +
"vec3 stageCol = stageIdx < .5 ? s0 : (stageIdx < 1.5 ? s1 : (stageIdx < 2.5 ? s2 : s3));\n" +
"diffuseColor.rgb = stageCol;"
);
};
var p0 = STAGE_PALETTES[0];
var silver = material(p0.sidewalk);
var cream = material(p0.cream);
var dark = material(p0.curbDark);
var warm = material(p0.warm);
var cyan = material(p0.curbGlow);
var violet = material(0x6bb8ff);
var glassTextures = STAGE_PALETTES.map(buildGlassTexture);
var glass = new THREE.MeshBasicMaterial({ map: glassTextures[0] });
var turf = material(p0.turf);
var leaf = material(p0.leaf);
var blooms = [material(p0.blooms[0]), material(p0.blooms[1]), material(p0.blooms[2])];
var blossomGeometry = new THREE.IcosahedronGeometry(0.31, 1);
var stem = material(0x8a7570);
var railingMat = new THREE.MeshBasicMaterial({
color: p0.railGlass, transparent: true, opacity: p0.railOpacity, depthWrite: false, side: THREE.DoubleSide
});
var curbDarkMeshes = [];
var curbGlowMeshes = [];
var sidewalkMeshes = [];
var railTopMeshes = [];
[-1, 1].forEach(function (side) {
var x = side * 3.25;
curbDarkMeshes.push(mesh(city, new THREE.BoxGeometry(0.34, 0.32, 112), dark, x, -0.02, -42));
curbGlowMeshes.push(mesh(city, new THREE.BoxGeometry(0.20, 0.08, 112), cyan, x - side * 0.12, 0.14, -42));
railTopMeshes.push(mesh(city, new THREE.BoxGeometry(0.10, 0.08, 112), cream, x, 0.91, -42));
mesh(city, new THREE.BoxGeometry(0.05, 0.68, 112), railingMat, x, 0.55, -42);
sidewalkMeshes.push(mesh(city, new THREE.BoxGeometry(2.7, 0.28, 110), silver, side * 4.47, -0.19, -42));
});
var posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.83, 0.07), cream, 78);
var dummy = new THREE.Object3D();
for (var i = 0; i < 78; i += 1) {
dummy.position.set(i % 2 ? -3.25 : 3.25, 0.50, 11 - Math.floor(i / 2) * 2.5);
dummy.updateMatrix();
posts.setMatrixAt(i, dummy.matrix);
}
posts.instanceMatrix.needsUpdate = true;
city.add(posts);
var blocks = [];
var stage2 = global.Stage1 && global.Stage1.version === 2;
var boxUnit = new THREE.BoxGeometry(1, 1, 1);
var curvedWall = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true);
var curvedRoof = new THREE.CylinderGeometry(1, 1, 1, 18);
var treeUnit = new THREE.CylinderGeometry(0.044, 0.071, 1, 7);
var batches = [];
function piece(parent, geometry, surface, x, y, z, width, height, depth, detail) {
if (!stage2) {
var item = mesh(parent, geometry, surface, x, y, z);
item.scale.set(width, height, depth);
return;
}
var bucket = batches.filter(function (batch) {
return batch.geo === geometry && batch.material === surface && batch.detail === !!detail;
})[0];
if (!bucket) {
bucket = { geo: geometry, material: surface, detail: !!detail, pieces: [] };
batches.push(bucket);
}
var matrix = new THREE.Matrix4().makeScale(width, height, depth);
matrix.setPosition(x, y, z);
bucket.pieces.push({ parent: parent, matrix: matrix });
}
[-1, 1].forEach(function (side) {
for (var n = 0; n < 5; n += 1) {
var x = side * (7.1 + n * 0.33);
var z = (side < 0 ? -4 : -10) - 14 * n;
var block = new THREE.Group();
block.position.z = z;
city.add(block);
blocks.push({ group: block, z: z });
var round = (n + (side === 1 ? 1 : 0)) % 3 !== 2;
var radius = round ? 3.05 : 2.62;
var height = 2.05 + ((n + 1) % 3) * 0.36;
var floors = 1 + ((n * 2 + (side === 1 ? 2 : 1)) % 3);
for (var floor = 0; floor < floors; floor += 1) {
var y = 0.28 + floor * (height + 0.17);
piece(block, round ? curvedWall : boxUnit, glass, x, y + height / 2, 0,
round ? radius : radius * 2, height, round ? radius : 4.9);
piece(block, round ? curvedRoof : boxUnit, floor ? cream : warm, x, y + height, 0,
round ? radius + 0.17 : radius * 2 + 0.3, 0.19, round ? radius + 0.17 : 5.2);
}
var planterX = side * 4.31;
piece(block, boxUnit, turf, planterX, 0.11, 3.5, 0.94, 0.24, 2.8, true);
piece(block, boxUnit, leaf, planterX, 0.24, 3.5, 0.83, 0.02, 2.67, true);
var treeZ = side < 0 ? 4.7 : 3.1;
piece(block, treeUnit, stem, planterX, 0.87, treeZ, 1, 1.55, 1, true);
for (var bunch = 0; bunch < 7; bunch += 1) {
var angle = bunch * 2.39996;
piece(block, blossomGeometry, blooms[bunch % 3],
planterX + Math.cos(angle) * 0.44, 1.77 + (bunch % 3) * 0.16, treeZ + Math.sin(angle) * 0.43,
1.25, 1, 1.35, true);
}
}
});
var record = new THREE.Group();
record.rotation.x = Math.PI / 2;
record.position.set(-5.1, 2.97, 2.62);
blocks[0].group.add(record);
mesh(record, new THREE.CylinderGeometry(0.84, 0.84, 0.12, 32), violet, 0, 0, 0);
mesh(record, new THREE.CylinderGeometry(0.73, 0.73, 0.15, 32), dark, 0, 0.05, 0);
mesh(record, new THREE.CylinderGeometry(0.27, 0.27, 0.16, 24), warm, 0, 0.08, 0);
mesh(record, new THREE.CylinderGeometry(0.05, 0.05, 0.165, 12), dark, 0, 0.09, 0);
mesh(city, new THREE.BoxGeometry(2.1, 0.34, 78), silver, 6.5, 6.0, -43);
mesh(city, new THREE.BoxGeometry(0.08, 0.09, 78), cyan, 5.47, 6.18, -43);
for (var pillar = 0; pillar < 5; pillar += 1) {
piece(city, boxUnit, cream, 6.5, 2.9, -10 - pillar * 15, 0.44, 6, 0.65);
}
var tram = new THREE.Group();
city.add(tram);
mesh(tram, new THREE.BoxGeometry(1.45, 0.82, 4.1), cream, 0, 0.4, 0);
mesh(tram, new THREE.BoxGeometry(1.48, 0.33, 3.65), glass, 0, 0.53, 0);
mesh(tram, new THREE.BoxGeometry(1.5, 0.095, 4.08), cyan, 0, 0.22, 0);
batches.forEach(function (batch) {
batch.mesh = new THREE.InstancedMesh(batch.geo, batch.material, batch.pieces.length);
batch.mesh.frustumCulled = false;
batch.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
city.add(batch.mesh);
});
var currentStage = 0;
stageHandle = function (index) {
var clamped = Math.max(0, Math.min(STAGE_PALETTES.length - 1, index || 0));
if (clamped === currentStage) return;
currentStage = clamped;
var pal = STAGE_PALETTES[clamped];
if (activeRoadMat && roadTextures && roadTextures[clamped]) {
var prevOffset = activeRoadMat.map ? activeRoadMat.map.offset.y : 0;
activeRoadMat.map = roadTextures[clamped];
activeRoadMat.map.offset.y = prevOffset;
activeRoadMat.needsUpdate = true;
}
glass.map = glassTextures[clamped];
glass.needsUpdate = true;
silver.color.setHex(pal.sidewalk);
cream.color.setHex(pal.cream);
dark.color.setHex(pal.curbDark);
warm.color.setHex(pal.warm);
cyan.color.setHex(pal.curbGlow);
railingMat.color.setHex(pal.railGlass);
railingMat.opacity = pal.railOpacity;
turf.color.setHex(pal.turf);
leaf.color.setHex(pal.leaf);
blooms[0].color.setHex(pal.blooms[0]);
blooms[1].color.setHex(pal.blooms[1]);
blooms[2].color.setHex(pal.blooms[2]);
};
var instance = new THREE.Matrix4();
return function (distance, low) {
tram.position.set(6.5, 6.20, -10 - (distance * 0.27) % 63);
posts.position.z = distance % 2.5;
blocks.forEach(function (block) {
block.group.position.z = ((block.z + 70 + distance) % 84 + 84) % 84 - 70;
});
batches.forEach(function (batch) {
batch.mesh.visible = !(low && batch.detail);
if (!batch.mesh.visible) return;
batch.pieces.forEach(function (part, index) {
instance.copy(part.matrix);
instance.elements[14] += part.parent === city ? 0 : part.parent.position.z;
batch.mesh.setMatrixAt(index, instance);
});
batch.mesh.instanceMatrix.needsUpdate = true;
});
};
}
function makeTrails(scene, playerZ) {
var strips = [];
[-1, 1].forEach(function (side) {
var map = texture(16, 64, function (g) {
var grad = g.createLinearGradient(0, 0, 0, 64);
grad.addColorStop(0, "rgba(255,255,255,.92)");
grad.addColorStop(0.5, "rgba(255,232,165,.55)");
grad.addColorStop(1, "rgba(255,220,120,0)");
g.fillStyle = grad;
g.fillRect(4, 0, 8, 64);
});
var strip = mesh(scene, new THREE.PlaneGeometry(0.20, 1.60), new THREE.MeshBasicMaterial({
map: map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending
}), side * 0.22, 0.018, playerZ + 0.82);
strip.rotation.x = -Math.PI / 2;
strips.push(strip);
});
var tracks = strips.map(function (strip, i) {
var geo = new THREE.BufferGeometry(), positions = new Float32Array(96 * 6), indices = [];
for (var j = 0; j < 95; j++) indices.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2);
geo.setIndex(indices);
geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
var trail = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
color: i ? 0xffcf56 : 0x7dd8ff, side: THREE.DoubleSide, depthWrite: false, transparent: true, opacity: 0.85
}));
scene.add(trail);
trail.frustumCulled = false;
return { trail: trail, count: 0, last: -1 };
});
return function (player, running, speed, contacts, turnAge, turbo) {
strips.forEach(function (strip, i) {
var contact = contacts && contacts[i], t = tracks[i];
t.trail.visible = turnAge >= 0;
if (turnAge < 0) t.count = 0;
else if (contact && turnAge !== t.last) {
var a = t.trail.geometry.attributes.position, slot = Math.min(95, t.count);
if (t.count === 96) a.array.copyWithin(0, 6);
a.setXYZ(slot * 2, contact.point.x - 0.032, 0.039, contact.point.z);
a.setXYZ(slot * 2 + 1, contact.point.x + 0.032, 0.039, contact.point.z);
t.count = Math.min(96, t.count + 1);
t.last = turnAge;
t.trail.geometry.setDrawRange(0, Math.max(0, t.count - 1) * 6);
a.needsUpdate = true;
}
strip.material.color.setHex(turbo ? (i ? 0xffb830 : 0xffe47a) : (i ? 0xffd56b : 0x8ce2ff));
t.trail.material.color.setHex(turbo ? 0xffc13b : (i ? 0xffcf56 : 0x7dd8ff));
strip.position.x = contact ? contact.point.x : player.position.x + (i ? 0.21 : -0.21);
strip.position.z = (contact ? contact.point.z : playerZ) + 0.79;
var strength = contact ? contact.strength : 1;
strip.material.opacity = running && player.position.y < 0.10 ? ((turbo ? 0.68 : 0.44) + 0.34 * speed) * strength : 0;
strip.scale.y = 1 + (turbo ? 2.1 : 1.4) * speed;
strip.position.z += 0.775 * (turbo ? 2.1 : 1.4) * speed;
});
};
}
global.PrototypeCity = {
build: build,
roadMaterial: roadMaterial,
makeTrails: makeTrails,
setStage: function (index) {
if (stageHandle) stageHandle(index);
}
};
})(window);
