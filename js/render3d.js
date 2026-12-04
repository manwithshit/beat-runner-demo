(function (global) {
"use strict";
var THREE = global.THREE;
var LANE_X = [-1.35, 0, 1.35];
var PLAYER_Z = 2.0;
var HIT_Z = PLAYER_Z;
var SPEED = 9;
var LOOK_AHEAD = 2.85;
var canvas = null;
var renderer = null;
var scene = null;
var camera = null;
var enabled = false;
var available = false;
var ready = false;
var lastRender = 0;
var frameInterval = 1 / 30;
var player = null;
var playerModel = null;
var playerJacket = null;
var playerWardrobe = null;
var wardrobeRequested = { head: "", top: "", pants: "", skates: "" };
var jacketRequested = false;
var shopStageGroup = null;
var shopTurntable = null;
var shopHaloRing = null;
var shopYaw = 0;
var shopYawVel = 0;
var shopYawTarget = null;
var shopPitch = 0.14;
var shopPitchVel = 0;
var shopPitchTarget = null;
var shopDist = 5.05;
var shopDistTarget = null;
var shopFocusY = 0.72;
var shopFocusYTarget = null;
var shopCelebrateT = 0;
var SHOP_PITCH_MIN = -0.21;
var SHOP_PITCH_MAX = 1.31;
var SHOP_DIST_MIN = 2.15;
var SHOP_DIST_MAX = 5.85;
var rainbowSparkTimer = 0;
var playerPad = null;
var playerShadow = null;
var placeholder = null;
var npcs = [];
var notePools = { left: [], right: [], jump: [], slide: [], pickup: [] };
var npcStars = [];
var regionGuides = [];
var obstacles = [];
var pulses = [];
var pulseBatch, pulseSlots, pulseCursor=0;
var sparkPoints = null;
var sparkVel = [];
var sparkLife = [];
var sparkMaxLife = [];
var sparkBase = [];
var sparkCursor = 0;
var SPARK_COUNT = 120;
var trackLines = [];
var trackScroller = null;
var finishGate = null;
var hitRing = null;
var clockTime = 0;
var frameCount = 0;
var lastFrameAt = 0;
var loadedRunner = null;
var assets = global.TRIPO_ASSETS || {};
var stage1 = global.Stage1;
var stage2 = stage1 && stage1.version === 2;
var gestures = stage2 && stage1.gesture;
var toon = gestures && stage1.toonV4;
var tunnel, runnerBuffer;
var pipeBatch = null;
var pipeMetrics = null;
var pipeInView = false;
var pipeCameraMix = 0,zipCameraMix=0,rushCameraMix=0;
var turnAge = -1;
var npcStarBatches = [];
var starBatches = Object.create(null);
var inputZone = "";
var starTemplates = Object.create(null);
var lowQuality = !!(stage1 && stage1.lowQuality);
var nextFrameAt = 0;
var lost = false;
var shadows = [];
var shadowTexture = null;
var outfitId = "default";
var intro = { active: false, start: 0, duration: 3, p: 1 };
var fovBurst = 0;
var boostOn = false;
var sprintOn = false;
var boostPool = [];
var holdPool = [];
var glowTexture = null;
var cameraTarget = null;
var speedLines = null;
var speedSeeds = [];
var updateTrails = null;
var updateSkater = null;
var skateContacts = null;
var airHeight = 0;
var landingAge = null;
var lastSongTime = 0;
var scrolled = 0;
var pace = 1;
var worldRun = -1;
var roadMaterial = null;
var updateCity = null;
function isMini() {
return !!(global.Platform && Platform.isMiniTool && Platform.isMiniTool());
}
function base64ToArrayBuffer(base64) {
var binary = global.atob(base64);
var len = binary.length;
var bytes = new Uint8Array(len);
for (var i = 0; i < len; i += 1) bytes[i] = binary.charCodeAt(i);
return bytes.buffer;
}
function makeMaterial(color, emissive, opacity) {
return new THREE.MeshStandardMaterial({
color: color,
emissive: emissive || 0x000000,
emissiveIntensity: 1.1,
roughness: 0.46,
metalness: 0.18,
transparent: typeof opacity === "number",
opacity: typeof opacity === "number" ? opacity : 1
});
}
function addLights() {
scene.add(new THREE.AmbientLight(0xd8ecff, 0.38));
scene.add(new THREE.HemisphereLight(0xcfeaff, 0xffd7c2, 0.28));
var key = new THREE.DirectionalLight(0xffffff, 0.78);
key.position.set(5, 12, 8);
scene.add(key);
key.name = "Arcade key";
var cyan = new THREE.PointLight(0x5fe3ff, 0.45, 26, 2);
cyan.position.set(-5, 3.5, -2);
scene.add(cyan);
cyan.name = "Arcade cyan";
var pink = new THREE.PointLight(0xff6ec7, 0.4, 24, 2);
pink.position.set(5, 3.5, -6);
scene.add(pink);
pink.name = "Arcade pink";
}
function buildSky() {
var c = global.document.createElement("canvas");
c.width = 8;
c.height = 256;
var g = c.getContext("2d");
var grad = g.createLinearGradient(0, 0, 0, 256);
grad.addColorStop(0, (toon ? "#1A75FF" : "#1d6ed6"));
grad.addColorStop(0.55, (toon ? "#4AC8FF" : "#4ea8ff"));
grad.addColorStop(1, (toon ? "#E8F8FF" : "#dff3ff"));
g.fillStyle = grad;
g.fillRect(0, 0, 8, 256);
var tex = new THREE.CanvasTexture(c);
tex.encoding = THREE.sRGBEncoding;
scene.background = tex;
}
var skyMix = -1, skyStage = -1;
var day = [0x2b95ff, 0x7bd3ff, 0xedf9ff, 0xdbf3ff].map(function (v) { return new THREE.Color(v); });
var dusk = [0xff9558, 0xffc68c, 0xfff3de, 0xffe5c2].map(function (v) { return new THREE.Color(v); });
var tint = new THREE.Color(), keyLight, cyanLight, pinkLight;
var edgeLights, gateTrim, finishTrim, sideGroundMat;
var stageSkyColors = null;
function getStageSkyColors() {
if (!stageSkyColors) {
var pals = (ArcadeLights && ArcadeLights.palettes) || null;
if (pals) {
stageSkyColors = pals.map(function (p) {
return p.sky.map(function (v) { return new THREE.Color(v); });
});
} else {
stageSkyColors = [day, dusk, dusk, dusk];
}
}
return stageSkyColors;
}
function updateAtmosphere(G, now) {
var mix = ArcadeLights.mixFor(G, now);
var stageIdx = ArcadeLights.stageFor ? ArcadeLights.stageFor(G) : 0;
ArcadeLights.dusk.value = mix;
if (ArcadeLights.stage) ArcadeLights.stage.value = stageIdx;
if (PrototypeCity && PrototypeCity.setStage) PrototypeCity.setStage(stageIdx);
if (skyMix === mix && skyStage === stageIdx) return;
skyMix = mix;
skyStage = stageIdx;
var skies = getStageSkyColors();
var baseSky = skies[stageIdx] || skies[0];
var nextSky = skies[Math.min(skies.length - 1, stageIdx + 1)] || baseSky;
var segueT = (stageIdx === 0 && mix > 0 && mix < 0.34) ? Math.min(1, mix / 0.34) : 0;
var context = scene.background.image.getContext("2d");
var gradient = context.createLinearGradient(0, 0, 0, 256);
[0, 0.55, 1].forEach(function (stop, i) {
gradient.addColorStop(stop, "#" + tint.copy(baseSky[i]).lerp(nextSky[i], segueT).getHexString());
});
context.fillStyle = gradient;
context.fillRect(0, 0, 8, 256);
scene.background.needsUpdate = true;
scene.fog.color.copy(baseSky[3]).lerp(nextSky[3], segueT);
var pal = ArcadeLights.palettes && ArcadeLights.palettes[stageIdx];
if (pal) {
if (sideGroundMat) sideGroundMat.color.setHex(pal.ground);
if (edgeLights && edgeLights.setColorAt) {
edgeLights.setColorAt(0, new THREE.Color(pal.edges[0]));
edgeLights.setColorAt(1, new THREE.Color(pal.edges[1]));
if (edgeLights.instanceColor) edgeLights.instanceColor.needsUpdate = true;
}
}
keyLight = keyLight || scene.getObjectByName("Arcade key");
cyanLight = cyanLight || scene.getObjectByName("Arcade cyan");
pinkLight = pinkLight || scene.getObjectByName("Arcade pink");
if (stageIdx === 0) {
keyLight.color.setRGB(1, 0.99, 0.98);
cyanLight.intensity = 0.48;
pinkLight.intensity = 0.28;
} else if (stageIdx === 1) {
keyLight.color.setRGB(1, 0.95, 0.88);
cyanLight.intensity = 0.42;
pinkLight.intensity = 0.36;
} else if (stageIdx === 2) {
keyLight.color.setRGB(0.99, 0.92, 0.95);
cyanLight.intensity = 0.46;
pinkLight.intensity = 0.38;
} else {
keyLight.color.setRGB(0.94, 0.96, 1.0);
cyanLight.intensity = 0.54;
pinkLight.intensity = 0.26;
}
}
function buildShadowTexture() {
var c = global.document.createElement("canvas");
c.width = 64;
c.height = 64;
var g = c.getContext("2d");
var grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
grad.addColorStop(0, "rgba(0,0,0,0.62)");
grad.addColorStop(0.55, "rgba(0,0,0,0.30)");
grad.addColorStop(1, "rgba(0,0,0,0)");
g.fillStyle = grad;
g.fillRect(0, 0, 64, 64);
return new THREE.CanvasTexture(c);
}
function addShadow(x, z, size) {
var mesh = new THREE.Mesh(
new THREE.PlaneGeometry(size, size),
new THREE.MeshBasicMaterial({
map: shadowTexture,
transparent: true,
depthWrite: false,
opacity: 0.9
})
);
mesh.rotation.x = -Math.PI / 2;
mesh.position.set(x, 0.005, z);
mesh.visible = !lowQuality;
scene.add(mesh);
shadows.push(mesh);
return mesh;
}
function mirroredPair(parent, geometry, material, x, y, z, onFloor, colors) {
var pair = new THREE.InstancedMesh(geometry, material, 2);
var transform = new THREE.Object3D();
if (onFloor) transform.rotation.x = -Math.PI / 2;
for (var i = 0; i < 2; i++) {
transform.position.set(i ? x : -x, y, z);
transform.updateMatrix();
pair.setMatrixAt(i, transform.matrix);
if (colors) pair.setColorAt(i, new THREE.Color(colors[i]));
}
pair.frustumCulled = false;
parent.add(pair);
return pair;
}
function buildTrack() {
shadowTexture = buildShadowTexture();
roadMaterial = PrototypeCity.roadMaterial();
var floor = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 120), roadMaterial);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, -0.03, -35);
scene.add(floor);
sideGroundMat = new THREE.MeshBasicMaterial({ color: 0xb7dcf4 });
mirroredPair(scene, new THREE.PlaneGeometry(60, 140), sideGroundMat, 33, -.07, -35, true);
edgeLights = mirroredPair(scene, new THREE.BoxGeometry(.08, .08, 120),
new THREE.MeshBasicMaterial({ color: 0xffffff }), 3.11, .06, -35, false, [0x58ceff, 0x58ceff]);
mirroredPair(scene, new THREE.PlaneGeometry(.46, 120),
new THREE.MeshBasicMaterial({
color: 0xffffff, transparent: true, opacity: .05,
depthWrite: false, blending: THREE.AdditiveBlending
}), 2.2, .004, -35, true);
trackScroller = new THREE.Group();
scene.add(trackScroller);
var lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24 });
var lineMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.68, 0.012, 0.032), lineMat, 28);
var lineDummy = new THREE.Object3D();
for (var i = 0; i < 28; i += 1) {
lineDummy.position.set(0, 0.008, 3 - i * 2.6);
lineDummy.updateMatrix();
lineMesh.setMatrixAt(i, lineDummy.matrix);
}
lineMesh.instanceMatrix.needsUpdate = true;
lineMesh.frustumCulled = false;
trackScroller.add(lineMesh);
var zoneKeys = ["left", "center", "right"];
var zoneColors = [0x38bdf8, 0x34d399, 0xf59e0b];
zoneKeys.forEach(function (zone, index) {
var band = new THREE.Mesh(
new THREE.PlaneGeometry(stage2 ? .86 : .54, 28),
new THREE.MeshBasicMaterial({
color: zoneColors[index], transparent: true, opacity: .08, depthWrite: false
})
);
band.rotation.x = -Math.PI / 2;
band.position.set((index - 1) * (stage2 ? .94 : .59), .012, -10.5);
scene.add(band);
regionGuides.push({ zone: zone, band: band });
});
var hitRingTex = makeCanvasTexture(128, 128, function (g) {
g.clearRect(0, 0, 128, 128);
var glow = g.createRadialGradient(64, 64, 28, 64, 64, 62);
glow.addColorStop(0, "rgba(255,255,255,0)");
glow.addColorStop(0.55, "rgba(255,255,255,0.22)");
glow.addColorStop(0.78, "rgba(255,255,255,0.92)");
glow.addColorStop(0.88, "rgba(255,255,255,0.30)");
glow.addColorStop(1, "rgba(255,255,255,0)");
g.fillStyle = glow;
g.fillRect(0, 0, 128, 128);
g.beginPath();
g.arc(64, 64, 49, 0, Math.PI * 2);
g.lineWidth = 6;
g.strokeStyle = "#ffffff";
g.stroke();
g.beginPath();
g.arc(64, 64, 34, 0, Math.PI * 2);
g.lineWidth = 3;
g.strokeStyle = "rgba(255,255,255,0.72)";
g.stroke();
});
hitRing = new THREE.Mesh(
new THREE.PlaneGeometry(1.88, 1.88),
new THREE.MeshBasicMaterial({
map: hitRingTex, color: 0x9deadf, transparent: true, opacity: 0.72,
side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
})
);
hitRing.rotation.x = -Math.PI / 2;
hitRing.position.set(0, 0.022, HIT_Z);
scene.add(hitRing);
playerPad = new THREE.Mesh(
new THREE.RingGeometry(0.90, 0.96, 48),
new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
);
playerPad.rotation.x = -Math.PI / 2;
playerPad.position.set(0, 0.016, PLAYER_Z);
scene.add(playerPad);
updateCity = PrototypeCity.build(scene);
updateTrails = PrototypeCity.makeTrails(scene, PLAYER_Z);
buildSpeedLines();
}
function makeBillboardTexture(colors) {
var c = global.document.createElement("canvas");
c.width = 128;
c.height = 192;
var g = c.getContext("2d");
g.clearRect(0, 0, 128, 192);
g.fillStyle = colors[0];
g.fillRect(10, 14, 108, 10);
g.fillStyle = colors[1];
g.fillRect(10, 30, 72, 6);
g.fillRect(10, 44, 96, 6);
var bars = [28, 54, 38, 72, 46, 88, 60, 34, 78, 50];
for (var i = 0; i < bars.length; i += 1) {
g.fillStyle = i % 2 === 0 ? colors[0] : colors[1];
g.fillRect(10 + i * 11, 160 - bars[i], 7, bars[i]);
}
g.strokeStyle = colors[0];
g.lineWidth = 5;
g.beginPath();
g.arc(92, 84, 22, 0, Math.PI * 2);
g.stroke();
g.fillStyle = colors[1];
g.beginPath();
g.arc(92, 84, 10, 0, Math.PI * 2);
g.fill();
var tex = new THREE.CanvasTexture(c);
tex.encoding = THREE.sRGBEncoding;
return tex;
}
function buildBillboards() {    var sets = [
[0x5fe3ff, 0x2f7fe0],
[0xff6ec7, 0x8a2f7a],
[0xffd45e, 0xff8a1f],
[0x9b8cff, 0x3b2f8a]
];
for (var i = 0; i < 10; i += 1) {
var side = i % 2 === 0 ? -1 : 1;
var tex = makeBillboardTexture(sets[i % sets.length]);
var plane = new THREE.Mesh(
new THREE.PlaneGeometry(2.2 + (i % 3) * 0.5, 3.2 + (i % 4) * 0.4),
new THREE.MeshBasicMaterial({
map: tex,
transparent: true,
depthWrite: false,
blending: THREE.AdditiveBlending,
fog: false
})
);
plane.position.set(
side * (7.2 + (i % 3) * 1.1),
3.4 + (i % 3) * 1.3,
-18 - Math.floor(i / 2) * 6
);
plane.lookAt(0, plane.position.y, plane.position.z + 9);
scene.add(plane);
}
}
function buildSakura() {
var dummy = new THREE.Object3D();
var trunkMesh = new THREE.InstancedMesh(
new THREE.CylinderGeometry(0.1, 0.16, 2.0, 6),
new THREE.MeshBasicMaterial({ color: 0x7a4b3a }),
10
);
var blossomGeo = new THREE.SphereGeometry(0.58, 7, 6);
var blossomA = new THREE.InstancedMesh(
blossomGeo,
new THREE.MeshBasicMaterial({ color: 0xff9ec7 }),
20
);
var blossomB = new THREE.InstancedMesh(
blossomGeo,
new THREE.MeshBasicMaterial({ color: 0xff7fb5 }),
20
);
var blossomIndexA = 0;
var blossomIndexB = 0;
for (var i = 0; i < 10; i += 1) {
var side = i % 2 === 0 ? -1 : 1;
var x = side * (5.2 + (i % 3) * 0.65);
var z = -11 - i * 4.6;
dummy.position.set(x, 1.0, z);
dummy.rotation.set(0, 0, 0);
dummy.scale.set(1, 1, 1);
dummy.updateMatrix();
trunkMesh.setMatrixAt(i, dummy.matrix);
for (var j = 0; j < 4; j += 1) {
dummy.position.set(
x + (j % 2 === 0 ? -0.42 : 0.42),
2.15 + (j % 3) * 0.28,
z + (j < 2 ? -0.38 : 0.38)
);
var scale = 0.8 + ((i + j) % 3) * 0.16;
dummy.scale.set(scale, scale * 0.82, scale);
dummy.updateMatrix();
if ((i + j) % 2 === 0) {
blossomA.setMatrixAt(blossomIndexA, dummy.matrix);
blossomIndexA += 1;
} else {
blossomB.setMatrixAt(blossomIndexB, dummy.matrix);
blossomIndexB += 1;
}
}
}
trunkMesh.instanceMatrix.needsUpdate = true;
blossomA.instanceMatrix.needsUpdate = true;
blossomB.instanceMatrix.needsUpdate = true;
scene.add(trunkMesh);
scene.add(blossomA);
scene.add(blossomB);
}
function buildArenaProps() {
var dummy = new THREE.Object3D();
var i;
if (assets.neonGate && THREE.GLTFLoader) {
loadNeonGate();
} else {
buildProceduralArch(dummy);
}
var cabinetMesh = new THREE.InstancedMesh(
new THREE.BoxGeometry(0.62, 0.46, 0.46),
new THREE.MeshBasicMaterial({ color: 0x11161d }),
12
);
var coneMesh = new THREE.InstancedMesh(
new THREE.CylinderGeometry(0.12, 0.16, 0.06, 12),
new THREE.MeshBasicMaterial({ color: 0x6f8ba8 }),
12
);
var cabinetIndex = 0;
[-3.8, 3.8].forEach(function (x) {
[-12, -30].forEach(function (z) {
for (var level = 0; level < 3; level += 1) {
dummy.position.set(x, 0.3 + level * 0.52, z);
dummy.rotation.set(0, 0, 0);
dummy.scale.set(1, 1, 1);
dummy.updateMatrix();
cabinetMesh.setMatrixAt(cabinetIndex, dummy.matrix);
dummy.position.set(x - (x > 0 ? 0.24 : -0.24), 0.43 + level * 0.52, z);
dummy.rotation.set(0, 0, x > 0 ? -Math.PI / 2 : Math.PI / 2);
dummy.updateMatrix();
coneMesh.setMatrixAt(cabinetIndex, dummy.matrix);
cabinetIndex += 1;
}
});
});
cabinetMesh.instanceMatrix.needsUpdate = true;
coneMesh.instanceMatrix.needsUpdate = true;
scene.add(cabinetMesh);
scene.add(coneMesh);
var trussMesh = new THREE.InstancedMesh(
new THREE.BoxGeometry(8.6, 0.1, 0.1),
new THREE.MeshBasicMaterial({ color: 0x6f8ba8, transparent: true, opacity: 0.55 }),
2
);
var lampMesh = new THREE.InstancedMesh(
new THREE.SphereGeometry(0.09, 6, 5),
new THREE.MeshBasicMaterial({ color: 0xffc93c }),
4
);
for (i = 0; i < 2; i += 1) {
dummy.position.set(0, 4.25, -26 - i * 14);
dummy.rotation.set(0, 0, 0);
dummy.scale.set(1, 1, 1);
dummy.updateMatrix();
trussMesh.setMatrixAt(i, dummy.matrix);
dummy.position.set(-3.2, 4.1, -26 - i * 14);
dummy.updateMatrix();
lampMesh.setMatrixAt(i * 2, dummy.matrix);
dummy.position.set(3.2, 4.1, -26 - i * 14);
dummy.updateMatrix();
lampMesh.setMatrixAt(i * 2 + 1, dummy.matrix);
}
trussMesh.instanceMatrix.needsUpdate = true;
lampMesh.instanceMatrix.needsUpdate = true;
scene.add(trussMesh);
scene.add(lampMesh);
var cityMesh = new THREE.InstancedMesh(
new THREE.BoxGeometry(1, 1, 1),
new THREE.MeshBasicMaterial({ color: 0xffffff }),
28
);
var cityColors = [0x24476e, 0x2f557f, 0x1c3a5c];
var cityColor = new THREE.Color();
for (i = 0; i < 28; i += 1) {
var side = i % 2 === 0 ? -1 : 1;
var h = 4 + Math.random() * 9;
dummy.position.set(side * (7 + Math.random() * 15), h / 2, -30 - Math.random() * 24);
dummy.rotation.set(0, Math.random() * 0.25, 0);
dummy.scale.set(1.2 + Math.random() * 2.4, h, 1.2 + Math.random() * 2.4);
dummy.updateMatrix();
cityMesh.setMatrixAt(i, dummy.matrix);
cityMesh.setColorAt(i, cityColor.setHex(cityColors[i % 3]));
}
cityMesh.instanceMatrix.needsUpdate = true;
if (cityMesh.instanceColor) cityMesh.instanceColor.needsUpdate = true;
scene.add(cityMesh);
buildBillboards();
buildSakura();
var crowdPositions = [];
for (i = 0; i < 48; i += 1) {
var crowdSide = i % 2 === 0 ? -1 : 1;
crowdPositions.push(
crowdSide * (4.2 + Math.random() * 1.6),
0.45 + Math.random() * 1.2,
-8 - Math.random() * 30
);
}
var crowdGeo = new THREE.BufferGeometry();
crowdGeo.setAttribute("position", new THREE.Float32BufferAttribute(crowdPositions, 3));
var crowdLights = new THREE.Points(
crowdGeo,
new THREE.PointsMaterial({
color: 0x6f8ba8,
size: 0.07,
transparent: true,
opacity: 0.55,
depthWrite: false
})
);
scene.add(crowdLights);
}
var neonGateGroup = null;
function loadNeonGate() {
var group = new THREE.Group();
scene.add(group);
neonGateGroup = group;
try {
new THREE.GLTFLoader().parse(base64ToArrayBuffer(assets.neonGate), "", function (gltf) {
var gate = gltf.scene;
gate.rotation.y = Math.PI / 2;
gate.traverse(function (node) {
if (!node.isMesh) return;
node.frustumCulled = false;
var src = node.material;
node.material = new THREE.MeshBasicMaterial({
map: src && src.map ? src.map : null,
color: new THREE.Color(1.25, 1.25, 1.25),
side: THREE.DoubleSide,
fog: false
});
if (toon) {
if (!node.geometry.attributes.normal) node.geometry.computeVertexNormals();
ToonV4.toon(node);
node.material.emissiveMap=node.material.map;
node.material.emissive.setScalar(.34);
}
if (src && src.map) src.map.encoding = THREE.sRGBEncoding;
if (src) src.dispose();
});
var box = new THREE.Box3().setFromObject(gate);
var size = box.getSize(new THREE.Vector3());
var sy = 4.6 / size.y;
var sx = 6.0 / size.x;
gate.scale.set(sy, sy, sx);
box.setFromObject(gate);
gate.position.y = -box.min.y;
gate.position.z = -11;
group.add(gate);
if (stage2) addGateLights(group, gate.position.z + box.max.z + .035);
canvas.dataset.gate = "loaded";
}, function () {});
} catch (err) {}
}
function addGateLights(group, z) {
var trim = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, .028),
new THREE.MeshBasicMaterial({color: 0xffffff}), 5);
var bar = new THREE.Object3D();
[
[-2.68, 1.75, .046, 3.15, 0x64ddff],
[2.68, 1.75, .046, 3.15, 0x79eaff],
[0, 3.55, 5.36, .047, 0xa4f5ff],
[-1.93, 3.70, .98, .045, 0xffb56b],
[1.93, 3.70, .98, .045, 0xffb56b]
].forEach(function (edge, index) {
bar.position.set(edge[0], edge[1], z);
bar.scale.set(edge[2], edge[3], 1);
bar.updateMatrix();
trim.setMatrixAt(index, bar.matrix);
trim.setColorAt(index, new THREE.Color(edge[4]));
});
trim.instanceMatrix.needsUpdate = true;
trim.frustumCulled = false;
group.add(trim);
gateTrim = trim;
}
function prepareProp(root, brightness) {
var level = typeof brightness === "number" ? brightness : 1;
root.traverse(function (node) {
if (!node.isMesh) return;
node.frustumCulled = false;
var src = node.material;
var map = src && src.map ? src.map : null;
if (map && THREE.sRGBEncoding !== undefined) map.encoding = THREE.sRGBEncoding;
node.material = new THREE.MeshBasicMaterial({
map: map,
color: new THREE.Color(level, level, level),
side: THREE.DoubleSide,
fog: true
});
if (src) src.dispose();
});
return root;
}
function loadPropTemplate(key, rotationY, tint, onReady) {
if (!assets[key] || !THREE.GLTFLoader) return;
try {
new THREE.GLTFLoader().parse(base64ToArrayBuffer(assets[key]), "", function (gltf) {
var root = gltf.scene;
root.rotation.y = rotationY;
prepareProp(root, tint);
var box = new THREE.Box3().setFromObject(root);
var size = box.getSize(new THREE.Vector3());
var center = box.getCenter(new THREE.Vector3());
root.position.set(-center.x, -center.y, -center.z);
var wrapper = new THREE.Group();
wrapper.add(root);
wrapper.userData.size = size;
if (onReady) onReady(wrapper, size);
}, function () {});
} catch (err) {}
}
function buildProceduralArch(dummy) {
var postMesh = new THREE.InstancedMesh(
new THREE.BoxGeometry(0.26, 3.8, 0.26),
makeMaterial(0x161d27, 0x24303f),
2
);
for (var i = 0; i < 2; i += 1) {
dummy.position.set(i === 0 ? -3.45 : 3.45, 1.9, -4);
dummy.rotation.set(0, 0, 0);
dummy.scale.set(1, 1, 1);
dummy.updateMatrix();
postMesh.setMatrixAt(i, dummy.matrix);
}
postMesh.instanceMatrix.needsUpdate = true;
scene.add(postMesh);
var archTop = new THREE.Mesh(
new THREE.BoxGeometry(7.2, 0.18, 0.3),
makeMaterial(0x161d27, 0x24303f)
);
archTop.position.set(0, 3.7, -4);
scene.add(archTop);
}
function buildSpeedLines() {
var positions = [];
speedSeeds = [];
for (var i = 0; i < 64; i += 1) {
var side = i % 2 === 0 ? -1 : 1;
positions.push(
side * (2.6 + Math.random() * 5.2),
0.6 + Math.random() * 3.6,
-40 + Math.random() * 50
);
speedSeeds.push(Math.random() * 50);
}
var geo = new THREE.BufferGeometry();
geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
speedLines = new THREE.Points(
geo,
new THREE.PointsMaterial({
color: 0xffffff,
size: 0.068,
transparent: true,
opacity: 0.55,
depthWrite: false,
blending: THREE.AdditiveBlending
})
);
speedLines.frustumCulled = false;
speedLines.visible = false;
scene.add(speedLines);
}
function updateGate(G, dt) {
if (!neonGateGroup) return;
if (G.screen === "lobby" || G.screen === "shop" || G.screen === "levels") {
neonGateGroup.visible = false;
neonGateGroup.position.z = 0;
return;
}
if (G.screen !== "game" || !G.running || G.paused) return;
if (!neonGateGroup.visible) return;
if (stage2) neonGateGroup.position.z = scrolled;
else neonGateGroup.position.z += SPEED * dt;
if (neonGateGroup.position.z > 14) neonGateGroup.visible = false;
}
function updateSpeedLines(G) {
if (!speedLines) return;
var active = G.screen === "game" && !(G.countdown > 0);
var turbo = !!(boostOn || sprintOn);
speedLines.visible = !lowQuality && active && !G.stumble;
speedLines.material.color.setHex(turbo ? 0xffe48a : 0xeaf6ff);
speedLines.material.size = turbo ? 0.095 : 0.062;
speedLines.material.opacity = THREE.MathUtils.clamp((turbo ? 0.42 : 0.20) + (pace - 1) * 1.2, 0.15, 0.92);
if (!active) return;
var arr = speedLines.geometry.attributes.position.array;
var travel = scrolled * 1.9;
for (var i = 0; i < speedSeeds.length; i += 1) {
arr[i * 3 + 2] = -40 + ((speedSeeds[i] + travel) % 50);
}
speedLines.geometry.attributes.position.needsUpdate = true;
}
function updateNpcStars(G) {
var active = G.screen === "game" && G.running && !G.paused && !G.dead;
var now = G.songTime;
npcs.forEach(function (npc) { npc.nextStar = null; });
npcStars.forEach(function (star) {
var npc = npcs[star.lane];
if (!active || !npc) {
if (G.screen !== "game" || !G.running) star.group.visible = false;
return;
}
var travel = scrolled * .94 + star.seed;
var cycle = Math.floor(travel / 50);
var z = -44 + travel % 50;
var x = npc.baseX + star.offset;
var delta = z - npc.group.position.z;
if (star.cycle !== cycle) {
star.cycle = cycle;
star.collected = false;
star.lastDelta = null;
}
var passed = star.lastDelta !== null && star.lastDelta < .26 && delta >= .26;
var contact = delta >= -.38 && delta < .65;
if (!star.collected && (contact || passed) && Math.abs(npc.group.position.x - x) < .36) {
star.collected = true;
npc.pickups += 1;
npc.lastPickupAt = now;
spawnSparks(star.color, 1, x, npc.group.position.z, 5);
}
star.lastDelta = delta;
if (!star.collected && delta < 0 && delta > -4.3 &&
(!npc.nextStar || z > npc.nextStar.z)) {
npc.nextStar = { x: x, z: z };
}
star.group.visible = !star.collected && delta < 1.5;
if (!star.group.visible) return;
star.group.position.set(x, star.baseY + Math.sin(now * 2 + star.seed) * .05, z);
star.mesh.rotation.set(.18, now * 2.7 + star.seed, .11);
});
}
function makePlaceholder(color, alt) {
var group = new THREE.Group();
var body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.7, 8), makeMaterial(color, color));
body.position.y = 0.78;
group.add(body);
var head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), makeMaterial(alt || 0xffd0e8, alt || 0xff8a1f));
head.position.y = 1.28;
group.add(head);
var wheelGeo = new THREE.TorusGeometry(0.1, 0.035, 5, 10);
var wheelMat = new THREE.MeshBasicMaterial({ color: 0x3fa9ff });
[-0.15, 0.15].forEach(function (x) {
var wheel = new THREE.Mesh(wheelGeo, wheelMat);
wheel.position.set(x, 0.08, 0.08);
wheel.rotation.y = Math.PI / 2;
group.add(wheel);
});
return group;
}
function normalizeModel(obj, targetHeight) {
var box = new THREE.Box3().setFromObject(obj);
var size = new THREE.Vector3();
box.getSize(size);
if (!size.y) return obj;
var scale = targetHeight / size.y;
obj.scale.multiplyScalar(scale);
box.setFromObject(obj);
var center = new THREE.Vector3();
box.getCenter(center);
obj.position.x -= center.x;
obj.position.z -= center.z;
obj.position.y -= box.min.y;
return obj;
}
function tintClone(source, tint) {
var clone = source.clone(true);
clone.traverse(function (node) {
if (!node.isMesh) return;
if (Array.isArray(node.material)) {
node.material = node.material.map(function (m) { return m.clone(); });
} else if (node.material) {
node.material = node.material.clone();
if (node.material.color) node.material.color.lerp(new THREE.Color(tint), 0.55);
if (node.material.emissive) node.material.emissive.lerp(new THREE.Color(tint), 0.2);
}
});
return clone;
}
function applyOutfitTint() {
if (!playerModel) return;
var tint = outfitId === "sunset" ? 0xff727d : outfitId === "chrome" ? 0x77ffeb : 0xffffff;
playerModel.traverse(function (node) {
if (!node.isMesh || !node.material || node.userData.wearable) return;
var mats = Array.isArray(node.material) ? node.material : [node.material];
mats.forEach(function (mat) {
if (mat.color) mat.color.setHex(tint);
});
});
}
function setWardrobe(loadout) {
wardrobeRequested = {
head: (loadout && typeof loadout.head === "string") ? loadout.head : "",
top: (loadout && typeof loadout.top === "string") ? loadout.top : "",
pants: (loadout && typeof loadout.pants === "string") ? loadout.pants : "",
skates: (loadout && typeof loadout.skates === "string") ? loadout.skates : ""
};
jacketRequested = wardrobeRequested.top === "top_common";
if (playerWardrobe) {
playerWardrobe.setLoadout(wardrobeRequested);
return;
}
if (!playerJacket && jacketRequested && playerModel && global.VarsityJacket) {
playerJacket = global.VarsityJacket.create(playerModel);
}
if (playerJacket) playerJacket.setVisible(jacketRequested);
}
function setJacket(enabled) {
jacketRequested = !!enabled;
var nextTop = jacketRequested ? "top_common"
: (wardrobeRequested.top === "top_common" ? "" : wardrobeRequested.top);
setWardrobe({
head: wardrobeRequested.head,
top: nextTop,
pants: wardrobeRequested.pants,
skates: wardrobeRequested.skates
});
}
function clampShopPitch(p) {
return Math.max(SHOP_PITCH_MIN, Math.min(SHOP_PITCH_MAX, Number.isFinite(p) ? p : 0.14));
}
function clampShopDist(d) {
return Math.max(SHOP_DIST_MIN, Math.min(SHOP_DIST_MAX, Number.isFinite(d) ? d : 4.35));
}
function nearestEquivalentAngle(current, target) {
var twoPi = Math.PI * 2;
var diff = ((target - current + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
return current + diff;
}
function setShopYaw(rad) {
shopYaw = Number.isFinite(rad) ? rad : 0;
shopYawVel = 0;
shopYawTarget = null;
}
function addShopYaw(delta, vel) {
shopYawTarget = null;
if (Number.isFinite(delta)) shopYaw += delta;
if (Number.isFinite(vel)) shopYawVel = Math.max(-8, Math.min(8, vel));
}
function addShopOrbit(dYaw, dPitch, velYaw, velPitch) {
shopYawTarget = null;
shopPitchTarget = null;
if (Number.isFinite(dYaw)) shopYaw += dYaw;
if (Number.isFinite(dPitch)) shopPitch = clampShopPitch(shopPitch + dPitch);
if (Number.isFinite(velYaw)) shopYawVel = Math.max(-8, Math.min(8, velYaw));
if (Number.isFinite(velPitch)) shopPitchVel = Math.max(-5, Math.min(5, velPitch));
}
function addShopZoom(deltaDist) {
shopDistTarget = null;
if (Number.isFinite(deltaDist)) shopDist = clampShopDist(shopDist + deltaDist);
}
function setShopView(preset, immediate) {
var yT = 0;
var pT = 0.14;
var dT = 5.05;
var fT = 0.72;
if (preset === "back") {
yT = Math.PI;
pT = 0.15;
dT = 5.05;
fT = 0.72;
} else if (preset === "top") {
yT = 0.16;
pT = 1.18;
dT = 2.95;
fT = 1.06;
}
shopYawVel = 0;
shopPitchVel = 0;
if (immediate) {
shopYaw = yT;
shopPitch = pT;
shopDist = dT;
shopFocusY = fT;
shopYawTarget = shopPitchTarget = shopDistTarget = shopFocusYTarget = null;
} else {
shopYawTarget = nearestEquivalentAngle(shopYaw, yT);
shopPitchTarget = pT;
shopDistTarget = dT;
shopFocusYTarget = fT;
}
}
function setShopFocusSlot(slot) {
shopPitchVel = 0;
if (slot === "head") {
shopPitchTarget = 0.28;
shopDistTarget = 3.15;
shopFocusYTarget = 1.02;
} else if (slot === "top") {
shopPitchTarget = 0.15;
shopDistTarget = 4.20;
shopFocusYTarget = 0.78;
} else if (slot === "pants") {
shopPitchTarget = 0.12;
shopDistTarget = 4.10;
shopFocusYTarget = 0.56;
} else if (slot === "skates") {
shopPitchTarget = 0.08;
shopDistTarget = 2.75;
shopFocusYTarget = 0.17;
} else {
shopPitchTarget = 0.14;
shopDistTarget = 5.05;
shopFocusYTarget = 0.68;
}
}
function triggerShopCelebrate() {
shopCelebrateT = 0.50;
}
function buildShopStage() {
if (shopStageGroup || !scene) return;
shopStageGroup = new THREE.Group();
shopStageGroup.position.set(0, 0, PLAYER_Z);
shopStageGroup.visible = false;
shopStageGroup.userData.loaded = false;
shopTurntable = new THREE.Group();
shopStageGroup.add(shopTurntable);
shopHaloRing = new THREE.Mesh(
new THREE.RingGeometry(1.16, 1.29, 56),
new THREE.MeshBasicMaterial({
color: 0x5fe3ff,
transparent: true,
opacity: 0.72,
side: THREE.DoubleSide,
depthWrite: false,
blending: THREE.AdditiveBlending
})
);
shopHaloRing.rotation.x = -Math.PI / 2;
shopHaloRing.position.y = 0.006;
shopStageGroup.add(shopHaloRing);
var sKey = new THREE.DirectionalLight(0xfff6ff, 0.16);
sKey.position.set(1.8, 3.6, 3.8);
shopStageGroup.add(sKey);
var sRim = new THREE.PointLight(0x8af2ff, 0.72, 8, 1.6);
sRim.position.set(-1.9, 1.5, -1.6);
shopStageGroup.add(sRim);
var sPink = new THREE.PointLight(0xff6ed8, 0.65, 8, 1.6);
sPink.position.set(1.9, 1.1, -1.2);
shopStageGroup.add(sPink);
scene.add(shopStageGroup);
if (assets.stagePedestal && THREE.GLTFLoader) {
try {
var loader = new THREE.GLTFLoader();
loader.parse(base64ToArrayBuffer(assets.stagePedestal), "", function (gltf) {
var pedestal = gltf.scene;
var box = new THREE.Box3().setFromObject(pedestal);
var size = box.getSize(new THREE.Vector3());
var center = box.getCenter(new THREE.Vector3());
var scaleXZ = 2.38 / Math.max(0.01, Math.max(size.x, size.z));
var scaleY = 0.44 / Math.max(0.01, size.y);
pedestal.scale.set(scaleXZ, scaleY, scaleXZ);
pedestal.position.set(-center.x * scaleXZ, -box.max.y * scaleY - 0.004, -center.z * scaleXZ);
var maxAniso = renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy
? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
pedestal.traverse(function (node) {
if (!node.isMesh) return;
node.frustumCulled = false;
if (node.material && node.material.map) {
node.material.map.anisotropy = maxAniso;
node.material.map.needsUpdate = true;
}
});
shopTurntable.add(pedestal);
shopStageGroup.userData.loaded = true;
});
} catch (err) {
if (global.console) console.warn("Shop stage pedestal load failed", err);
}
}
}
function setOutfit(id) {
outfitId = id || "default";
applyOutfitTint();
}
function relaxArms(model) {
var angle = Math.PI / 3;
model.traverse(function (node) {
if (!node.isMesh || !node.geometry || !node.geometry.attributes.position) return;
if (node.geometry.userData.armsRelaxed) return;
var pos = node.geometry.attributes.position;
var v = new THREE.Vector3();
for (var i = 0; i < pos.count; i += 1) {
v.fromBufferAttribute(pos, i);
if (v.y <= -0.20 || v.y >= 0.05 || Math.abs(v.z) <= 0.12) continue;
var side = v.z > 0 ? 1 : -1;
var pivotZ = side * 0.10;
var pivotY = -0.02;
var dz = v.z - pivotZ;
var dy = v.y - pivotY;
var a = side === 1 ? angle : -angle;
var ca = Math.cos(a);
var sa = Math.sin(a);
pos.setXYZ(i, v.x, pivotY + dy * ca - dz * sa, pivotZ + dy * sa + dz * ca);
}
pos.needsUpdate = true;
node.geometry.userData.armsRelaxed = true;
node.geometry.computeBoundingSphere();
});
}
function prepareModel(model, height) {
if (!toon) relaxArms(model);
model.traverse(function (node) {
if (node.isMesh) {
node.frustumCulled = false;
if (node.material) {
node.material.side = THREE.FrontSide;
node.material.needsUpdate = true;
}
}
});
model.rotation.y = Math.PI / 2;
normalizeModel(model, height);
return model;
}
function parseModel(data, height, onDone, onFail) {
if (!data || !THREE.GLTFLoader) {
onFail();
return;
}
try {
var loader = new THREE.GLTFLoader();
loader.parse(base64ToArrayBuffer(data), "", function (gltf) {
onDone(prepareModel(gltf.scene, height));
}, onFail);
} catch (err) {
onFail();
}
}
function upgradeMap(mesh, url) {
if (!renderer || !mesh || !mesh.material) return;
var maxAniso = Math.min(8, (renderer.capabilities && renderer.capabilities.getMaxAnisotropy) ? renderer.capabilities.getMaxAnisotropy() : 4);
if (mesh.material.map) {
mesh.material.map.anisotropy = maxAniso;
mesh.material.map.needsUpdate = true;
}
if (!url || !THREE.TextureLoader) return;
new THREE.TextureLoader().load(url, function (tex) {
tex.flipY = false;
tex.encoding = THREE.sRGBEncoding;
tex.anisotropy = maxAniso;
tex.minFilter = THREE.LinearMipmapLinearFilter;
tex.magFilter = THREE.LinearFilter;
tex.needsUpdate = true;
mesh.material.map = tex;
mesh.material.needsUpdate = true;
});
}
function loadRunner() {
if (!THREE.GLTFLoader) {
makeFallbackPlayer();
return;
}
var loader = new THREE.GLTFLoader();
function loaded(gltf) {
var model = gltf.scene;
model.rotation.y = Math.PI / 2;
normalizeModel(model, 1.58);
model.traverse(function (node) {
if (!node.isSkinnedMesh) return;
node.frustumCulled = false;
node.material.side = THREE.FrontSide;
});
if (toon) model.traverse(function(mesh){if(mesh.isMesh){ToonV4.toon(mesh);upgradeMap(mesh,global.HD_TEXTURES&&global.HD_TEXTURES.skater);}});
updateSkater = PrototypeSkater.create(model);
loadedRunner = model;
playerModel = model;
player.remove(placeholder);
placeholder = null;
player.add(model);
applyOutfitTint();
if (global.WardrobeSystem) {
playerWardrobe = global.WardrobeSystem.create(model, renderer);
}
setWardrobe(wardrobeRequested);
ready = true;
canvas.setAttribute("data-skater", updateSkater ? "tripo-rigged" : "tripo-static");
buildNpcs();
}
function failed(error) {
canvas.setAttribute("data-skater", "fallback");
console.error("Tripo skater failed to load", error);
makeFallbackPlayer();
}
if (toon) {
runnerBuffer=base64ToArrayBuffer(assets.skater);
loader.parse(runnerBuffer,"",loaded,failed);
} else if (stage1) loader.parse(base64ToArrayBuffer(assets.skater), "", loaded, failed);
else loader.load("assets/tripo-skater.glb", loaded, undefined, failed);
}
function makeFallbackPlayer() {
if (!placeholder) {
placeholder = makePlaceholder(0x3fa9ff, 0xff8a1f);
player.add(placeholder);
}
ready = true;
buildNpcs();
}
function buildNpcs() {
npcs.forEach(function (npc) {
if (npc.group && npc.group.parent) npc.group.parent.remove(npc.group);
if (npc.shadow) {
scene.remove(npc.shadow);
npc.shadow.geometry.dispose();
npc.shadow.material.dispose();
var shadowIndex = shadows.indexOf(npc.shadow);
if (shadowIndex >= 0) shadows.splice(shadowIndex, 1);
}
});
npcs = [];
var configs = [
{ name: "阿速", x: -1.57, z: -4.2, baseLead: 0.43, color: 0xffb84d, asset: "npc1" },
{ name: "小满", x: 1.7, z: -6.0, baseLead: 0.54, color: 0x3fa9ff, asset: "runner" }
];
configs.forEach(function (cfg) {
var group = new THREE.Group();
var model = makePlaceholder(cfg.color, 0xffd0e8);
group.add(model);
group.name = cfg.name;
group.position.set(cfg.x, 0, PLAYER_Z + cfg.z);
group.rotation.y = Math.PI;
scene.add(group);
var shadow = addShadow(cfg.x, PLAYER_Z + cfg.z, 1.35);
npcs.push({ group: group, shadow: shadow, baseX: cfg.x, baseZ: PLAYER_Z + cfg.z, baseLead: cfg.baseLead, phase: Math.random() * 6.28, pickups: 0, nextStar: null, lastPickupAt: -10 });
if (!stage1 && cfg.asset && assets[cfg.asset]) {
parseModel(assets[cfg.asset], 1.42, function (npcModel) {
if (!group.parent) return;
while (group.children.length) group.remove(group.children[0]);
group.add(npcModel);
}, function () {});
}
});
if (toon) {
function install(npc,model) {
npc.group.remove(npc.group.children[0]);npc.group.add(model);npc.ready=true;
canvas.dataset.npcModels=String(npcs.filter(function(n){return n.ready;}).length);
}
function failed(error){console.error("NPC model failed to load",error);}
parseModel(assets.npc1,1.42,function(model){
model.traverse(function(mesh){if(mesh.isMesh){npcs[0].stride=ToonV4.animateLeft(mesh);upgradeMap(mesh,global.HD_TEXTURES&&global.HD_TEXTURES.npc1);}});
install(npcs[0],model);
},failed);
new THREE.GLTFLoader().parse(runnerBuffer,"",function(gltf){
var model=gltf.scene,npc=npcs[1];
model.rotation.y=Math.PI/2;normalizeModel(model,1.42);
model.traverse(function(mesh){
if(!mesh.isSkinnedMesh)return;
mesh.frustumCulled=false;ToonV4.suit(mesh);ToonV4.toon(mesh);
});
npc.ik=PrototypeSkater.create(model,.35);
npc.visor=ToonV4.visor(model);
install(npc,model);
},failed);
} else if (stage1) {
parseModel(assets.npc1, 1.42, function (model) {
npcs.forEach(function (npc) {
npc.group.remove(npc.group.children[0]);
npc.group.add(model.clone(true));
});
canvas.dataset.npcModels = String(npcs.length);
}, function (err) { console.error("NPC model failed to load", err); });
}
}
var NOTE_STYLE = {
pickup: { color: "#57edac" },
left: { glyph: "←", label: "左", color: "#49aaff" },
right: { glyph: "→", label: "右", color: "#ffad57" },
jump: { glyph: "↑", label: "跳", color: "#ffc93c" },
slide: { glyph: "↓", label: "滑", color: "#e8eef7" }
};
if (toon) {
NOTE_STYLE.left.color = "#38BDF8"; NOTE_STYLE.right.color = "#FF9F43";
NOTE_STYLE.jump.color = "#FFD43B"; NOTE_STYLE.pickup.color = "#34D399";
NOTE_STYLE.slide.color = "#63B8FF";
}
function makeCanvasTexture(w, h, draw) {
var canvas = global.document.createElement("canvas");
canvas.width = w;
canvas.height = h;
draw(canvas.getContext("2d"));
var tex = new THREE.CanvasTexture(canvas);
if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
return tex;
}
function roundRectPath(g, x, y, w, h, r) {
g.beginPath();
g.moveTo(x + r, y);
g.lineTo(x + w - r, y);
g.quadraticCurveTo(x + w, y, x + w, y + r);
g.lineTo(x + w, y + h - r);
g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
g.lineTo(x + r, y + h);
g.quadraticCurveTo(x, y + h, x, y + h - r);
g.lineTo(x, y + r);
g.quadraticCurveTo(x, y, x + r, y);
g.closePath();
}
function buildNoteTexture(action) {
var style = NOTE_STYLE[action];
return makeCanvasTexture(128, 128, function (g) {
var i;
var cx = 64;
var cy = 58;
for (i = 0; i < 6; i += 1) {
g.beginPath();
g.arc(cx, cy, 46 - i * 6, 0, Math.PI * 2);
g.fillStyle = style.color;
g.globalAlpha = 0.03;
g.fill();
}
g.globalAlpha = 1;
g.font = "900 66px -apple-system, BlinkMacSystemFont, sans-serif";
g.textAlign = "center";
g.textBaseline = "middle";
g.lineWidth = 13;
g.strokeStyle = "rgba(4, 8, 14, 0.96)";
g.strokeText(style.glyph, cx, cy);
g.fillStyle = style.color;
g.fillText(style.glyph, cx, cy);
g.fillStyle = "rgba(5, 9, 15, 0.86)";
roundRectPath(g, 38, 94, 52, 24, 12);
g.fill();
g.lineWidth = 2;
g.strokeStyle = style.color;
g.stroke();
g.fillStyle = "#f2f6fb";
g.font = "700 17px -apple-system, BlinkMacSystemFont, sans-serif";
g.fillText(style.label, 64, 107);
});
}
function buildNoteFaceTexture(action) {
var color = NOTE_STYLE[action].color;
return makeCanvasTexture(128, 128, function (g) {
var r;
for (r = 62; r >= 44; r -= 2) {
g.beginPath();
g.arc(64, 64, r, 0, Math.PI * 2);
g.fillStyle = r <= 46 ? "rgba(4, 9, 16, 0.94)" : "rgba(4, 9, 16, 0.13)";
g.fill();
}
g.beginPath();
g.arc(64, 64, 50, 0, Math.PI * 2);
g.lineWidth = 3;
g.strokeStyle = color;
g.stroke();
g.beginPath();
g.arc(64, 64, 56, 0, Math.PI * 2);
g.lineWidth = 1.4;
g.strokeStyle = "rgba(232, 238, 247, 0.34)";
g.stroke();
});
}
function buildGlowTexture() {
if (glowTexture) return glowTexture;
glowTexture = makeCanvasTexture(64, 64, function (g) {
var i;
for (i = 10; i >= 0; i -= 1) {
g.beginPath();
g.arc(32, 32, 4 + i * 2.8, 0, Math.PI * 2);
g.fillStyle = "rgba(255, 255, 255, 0.06)";
g.fill();
}
});
return glowTexture;
}
function buildBoostLabelTexture() {
return makeCanvasTexture(128, 48, function (g) {
g.font = "900 28px -apple-system, BlinkMacSystemFont, sans-serif";
g.textAlign = "center";
g.textBaseline = "middle";
g.lineWidth = 9;
g.strokeStyle = "rgba(4, 8, 14, 0.94)";
g.strokeText("加速", 64, 25);
g.fillStyle = "#ffc93c";
g.fillText("加速", 64, 25);
});
}
function buildStripeTexture(a, b) {
return makeCanvasTexture(64, 64, function (g) {
g.fillStyle = a;
g.fillRect(0, 0, 64, 64);
g.fillStyle = b;
g.save();
g.translate(32, 32);
g.rotate(-Math.PI / 4);
for (var i = -3; i <= 3; i += 1) g.fillRect(i * 24 - 6, -80, 12, 160);
g.restore();
});
}
function buildSignTexture(text, color) {
return makeCanvasTexture(128, 64, function (g) {
roundRectPath(g, 4, 4, 120, 56, 20);
g.fillStyle = "rgba(255, 255, 255, 0.96)";
g.fill();
g.lineWidth = 5;
g.strokeStyle = color;
g.stroke();
g.fillStyle = "#16243b";
g.font = "900 32px -apple-system, BlinkMacSystemFont, sans-serif";
g.textAlign = "center";
g.textBaseline = "middle";
g.fillText(text, 64, 34);
});
}
var warningMaterial;
function mistakeBadge() {
if (!warningMaterial) {
var texture=makeCanvasTexture(96,96,function(g) {
var fill=g.createLinearGradient(0,12,0,84);
fill.addColorStop(0,"#FFF18A");fill.addColorStop(1,"#FFAA33");
g.shadowColor="#FFC44B";g.shadowBlur=5;
g.beginPath();g.arc(48,48,38,0,Math.PI*2);g.fillStyle=fill;g.fill();
g.shadowBlur=0;g.fillStyle="#45273B";
roundRectPath(g,43,24,10,32,5);g.fill();
g.beginPath();g.arc(48,67,5,0,Math.PI*2);g.fill();
});
warningMaterial=new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false});
}
var badge=new THREE.Sprite(warningMaterial);
badge.name="Rival mistake";badge.scale.set(.35,.35,1);badge.position.y=1.68;
return badge;
}
var badgePoint=new THREE.Vector3(),badgeScale=new THREE.Vector3();
function insetMistakeBadges() {
npcs.forEach(function(npc) {
var badge=npc.warning;
if(!badge || !badge.visible)return;
camera.updateMatrixWorld();
badge.position.set(0,1.68,0);
badge.getWorldPosition(badgePoint);badge.getWorldScale(badgeScale);
badgePoint.applyMatrix4(camera.matrixWorldInverse);
if(badgePoint.z>=-camera.near){badge.visible=false;return;}
var halfWidth=-badgePoint.z/camera.projectionMatrix.elements[0];
var edge=halfWidth*(1-12/canvas.clientWidth)-badgeScale.x/2;
if(Math.abs(badgePoint.x)>halfWidth+.48){badge.visible=false;return;}
badgePoint.x=THREE.MathUtils.clamp(badgePoint.x,-edge,edge);
npc.group.worldToLocal(badgePoint.applyMatrix4(camera.matrixWorld));
badge.position.copy(badgePoint);
});
}
function buildBoostTexture() {
return makeCanvasTexture(128, 128, function (g) {
var cx = 64;
var cy = 54;
var i;
var glow = g.createRadialGradient(cx, cy, 6, cx, cy, 60);
glow.addColorStop(0, "rgba(255, 201, 60, 0.55)");
glow.addColorStop(0.55, "rgba(255, 201, 60, 0.18)");
glow.addColorStop(1, "rgba(255, 201, 60, 0)");
g.fillStyle = glow;
g.fillRect(0, 0, 128, 128);
g.beginPath();
for (i = 0; i < 10; i += 1) {
var r = i % 2 === 0 ? 40 : 17;
var a = -Math.PI / 2 + i * Math.PI / 5;
var x = cx + Math.cos(a) * r;
var y = cy + Math.sin(a) * r;
if (i === 0) g.moveTo(x, y);
else g.lineTo(x, y);
}
g.closePath();
g.fillStyle = "#ffc93c";
g.fill();
g.lineWidth = 5;
g.strokeStyle = "#171a1f";
g.stroke();
g.fillStyle = "#f2f6fb";
g.font = "900 22px -apple-system, BlinkMacSystemFont, sans-serif";
g.textAlign = "center";
g.textBaseline = "middle";
g.fillText("加速", cx, 106);
});
}
var finishFallback = null;
var finishSlot = null;
function buildFinishGate() {
var group = new THREE.Group();
var fallback = new THREE.Group();
var white = new THREE.MeshBasicMaterial({ color: 0xffffff });
var yellow = new THREE.MeshBasicMaterial({ color: 0xffd43b });
var warmGold = new THREE.MeshBasicMaterial({ color: 0xffb72b });
mirroredPair(fallback, new THREE.CylinderGeometry(0.18, 0.22, 4.4, 14), white, 3.85, 2.2, 0, false);
mirroredPair(fallback, new THREE.BoxGeometry(0.64, 0.42, 0.64), yellow, 3.85, 0.21, 0, false);
mirroredPair(fallback, new THREE.BoxGeometry(0.46, 0.46, 0.46), yellow, 3.85, 4.25, 0, false);
finishTrim = mirroredPair(fallback, new THREE.BoxGeometry(0.12, 3.8, 0.12), white.clone(), 3.85, 2.15, 0.20, false, [0xffd43b, 0xffd43b]);
var banner = new THREE.Mesh(
new THREE.PlaneGeometry(7.8, 1.12),
new THREE.MeshBasicMaterial({ map: buildFinishBannerTexture() })
);
banner.position.set(0, 4.45, 0.04);
fallback.add(banner);
var topArch = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.24, 0.34), white);
topArch.position.set(0, 5.10, 0);
fallback.add(topArch);
var starTop = new THREE.Mesh(ToonV4.star("pickup", 5, 0.62, "#FFD43B"), warmGold);
starTop.position.set(0, 5.55, 0.10);
fallback.add(starTop);
group.add(fallback);
finishFallback = fallback;
finishSlot = new THREE.Group();
group.add(finishSlot);
group.visible = false;
scene.add(group);
finishGate = group;
}
function buildFinishBannerTexture() {
return makeCanvasTexture(512, 96, function (g) {
g.fillStyle = "#ffffff";
g.fillRect(0, 0, 512, 96);
function checkerBlock(startX, width) {
for (var y = 0; y < 96; y += 24) {
for (var x = startX; x < startX + width; x += 24) {
var even = (((x - startX) / 24) + (y / 24)) % 2 === 0;
g.fillStyle = even ? "#2b3545" : "#ffffff";
g.fillRect(x, y, 24, 24);
}
}
}
checkerBlock(0, 96);
checkerBlock(416, 96);
g.fillStyle = "#ffc933";
g.fillRect(96, 8, 320, 80);
g.lineWidth = 4;
g.strokeStyle = "#ffffff";
g.strokeRect(96, 8, 320, 80);
g.fillStyle = "#ffffff";
g.font = "900 44px -apple-system, BlinkMacSystemFont, sans-serif";
g.textAlign = "center";
g.textBaseline = "middle";
g.fillText("F I N I S H", 256, 50);
});
}
function updateFinishGate(G) {
if (!finishGate) return;
if (G.screen !== "game" || !G.chart || (!G.running && G.finishAt == null)) {
finishGate.visible = false;
return;
}
var remain = G.chart.duration - (G.songTime || 0);
if (stage2 && G.finishAt != null) remain -= (performance.now() - G.finishAt) / 1000;
if (remain > 5.2) {
finishGate.visible = false;
return;
}
finishGate.visible = true;
finishGate.position.z=RunnerRace.contact(Math.max(-2,remain),0,G.race?G.race.v:SPEED);
}
function makeStarGeometry(points, outer, tone) {
var outline = [];
var vertices = [];
var colors = [];
var inner = outer * (points === 4 ? .36 : .50);
var body = new THREE.Color(tone);
var white = new THREE.Color(0xffffff);
for (var i = 0; i < points * 2; i += 1) {
var angle = Math.PI / 2 + i * Math.PI / points;
var radius = i % 2 ? inner : outer;
outline.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
}
function facet(a, b, c, brightness, gloss) {
var color = body.clone().multiplyScalar(brightness).lerp(white, gloss);
[a, b, c].forEach(function (v) {
vertices.push(v[0], v[1], v[2]);
colors.push(color.r, color.g, color.b);
});
}
outline.forEach(function (a, index) {
var b = outline[(index + 1) % outline.length];
var nearA = [a[0], a[1], outer * .20], nearB = [b[0], b[1], outer * .20];
var farA = [a[0], a[1], -outer * .27], farB = [b[0], b[1], -outer * .27];
facet([0, .015, outer * .71], nearA, nearB, index % 2 ? .66 : 1, index % 2 ? .02 : .21);
facet([0, .015, -outer * .58], farB, farA, index % 2 ? .75 : 1, .14);
facet(nearA, farA, farB, .38, .02);
facet(nearA, farB, nearB, .48, .08);
});
var geometry = new THREE.BufferGeometry();
geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
geometry.computeVertexNormals();
return geometry;
}
function buildStarCollectible(action, colorHex) {
var group = new THREE.Group();
var color = new THREE.Color(colorHex);
var centered = action === "jump" || action === "pickup";
var template = starTemplates[action];
if (!template) {
template = {
geometry: makeStarGeometry(centered ? 5 : 4, centered ? .49 : .45, color),
material: new THREE.MeshStandardMaterial({
vertexColors: true, emissive: color, emissiveIntensity: .06,
roughness: .25, metalness: .14, flatShading: true
})
};
if (toon) {
template.geometry.dispose();template.material.dispose();
template.geometry=ToonV4.star(action,5,centered?.23:.21,centered?"#FFF078":action==="left"?"#FFE44D":"#FFC42E");
template.material=ToonV4.basic();
}
starTemplates[action] = template;
}
var star = new THREE.Mesh(template.geometry, template.material);
group.add(star);
var arrow=new THREE.Shape();
arrow.moveTo(-.17,.09);arrow.lineTo(0,-.13);arrow.lineTo(.17,.09);arrow.lineTo(0,-.018);arrow.closePath();
var shade=new THREE.Mesh(new THREE.ShapeGeometry(arrow),new THREE.MeshBasicMaterial({color:colorHex,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false}));
shade.rotation.z=action==="left"?-1.57:action==="right"?1.57:0;
shade.rotation.x = -Math.PI / 2;
shade.position.y = -.84;
group.add(shade);
return { group: group, mesh: star, spin: true, shade: shade };
}
function buildMoonCollectible(colorHex) {
var group = new THREE.Group();
var fallback = new THREE.Group();
var moonTex = makeCanvasTexture(128, 128, function (g) {
g.clearRect(0, 0, 128, 128);
function drawCrescent(ox, rOuter, rInner, fillStyle) {
g.save();
var tmp = global.document.createElement("canvas");
tmp.width = 128; tmp.height = 128;
var tg = tmp.getContext("2d");
tg.beginPath();
tg.arc(62, 64, rOuter, 0, Math.PI * 2);
tg.fillStyle = fillStyle;
tg.fill();
tg.globalCompositeOperation = "destination-out";
tg.beginPath();
tg.arc(62 + ox, 54, rInner, 0, Math.PI * 2);
tg.fill();
g.drawImage(tmp, 0, 0);
g.restore();
}
drawCrescent(24, 52, 42, "#FFFDF9");
drawCrescent(25, 45, 38, "#6BC2FF");
});
var disc = new THREE.Mesh(
new THREE.PlaneGeometry(0.92, 0.92),
new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
);
fallback.add(disc);
group.add(fallback);
var slot = new THREE.Group();
group.add(slot);
return {
group: group,
mesh: fallback,
spin: false,
moonSlot: slot,
moonFallback: fallback,
moonToken: null
};
}
function buildNotes() {
var actions = ["left", "right", "jump", "slide", "pickup"];
var i;
var glowTex = buildGlowTexture();
for (var a = 0; a < actions.length; a += 1) {
var poolAction = actions[a];
for (i = 0; i < 12; i += 1) {
var item = poolAction === "slide"
? buildMoonCollectible(NOTE_STYLE[poolAction].color)
: buildStarCollectible(poolAction, NOTE_STYLE[poolAction].color);
var group = item.group;
var halo = new THREE.Sprite(new THREE.SpriteMaterial({
map: glowTex,
color: new THREE.Color(NOTE_STYLE[poolAction].color),
transparent: true,
opacity: 0.58,
depthWrite: false,
blending: THREE.AdditiveBlending
}));
halo.scale.set(1.22, 1.22, 1);
halo.position.z = -0.12;
group.add(halo);
if (stage1 && stage1.dual && item.shade) {
if (!starBatches[poolAction]) {
var batch = new THREE.InstancedMesh(item.mesh.geometry, item.mesh.material, 12);
batch.count = 0;
batch.frustumCulled = false;
scene.add(batch);
batch.userData.judgeSilhouette=true;
starBatches[poolAction] = batch;
}
item.mesh.visible = false;
}
group.visible = false;
scene.add(group);
notePools[poolAction].push({
group: group,
mesh: item.mesh,
halo: halo,
spin: item.spin,
action: poolAction,
shade: item.shade || null,
moonSlot: item.moonSlot || null,
moonFallback: item.moonFallback || null,
moonToken: null
});
}
}
var boostTex = toon ? null : buildBoostTexture();
var boostLabelTex = toon ? null : buildBoostLabelTexture();
var glowTex = buildGlowTexture();
var boostPadTex = makeCanvasTexture(128, 256, function (g) {
g.clearRect(0, 0, 128, 256);
roundRectPath(g, 10, 10, 108, 236, 22);
var grad = g.createLinearGradient(0, 246, 0, 10);
grad.addColorStop(0, "rgba(255, 168, 38, 0.92)");
grad.addColorStop(0.5, "rgba(255, 212, 74, 0.96)");
grad.addColorStop(1, "rgba(255, 148, 36, 0.92)");
g.fillStyle = grad;
g.fill();
g.lineWidth = 6;
g.strokeStyle = "#ffffff";
g.stroke();
g.strokeStyle = "#ffffff";
g.lineWidth = 13;
g.lineCap = "round";
g.lineJoin = "round";
[196, 134, 72].forEach(function (cy) {
g.beginPath();
g.moveTo(30, cy + 16);
g.lineTo(64, cy - 18);
g.lineTo(98, cy + 16);
g.stroke();
});
});
for (i = 0; i < 6; i += 1) {
var bGroup = new THREE.Group();
var halo = new THREE.Sprite(new THREE.SpriteMaterial({
map: glowTex,
color: 0xffd058,
transparent: true,
opacity: 0.44,
depthWrite: false,
blending: THREE.AdditiveBlending
}));
halo.scale.set(2.1, 2.1, 1);
halo.position.z = -0.08;
bGroup.add(halo);
var bPad = new THREE.Mesh(
new THREE.PlaneGeometry(1.18, 1.95),
new THREE.MeshBasicMaterial({ map: boostPadTex, transparent: true, opacity: 0.94, depthWrite: false, side: THREE.DoubleSide })
);
bPad.rotation.x = -Math.PI / 2;
bPad.position.set(0, -1.35, 0.08);
bGroup.add(bPad);
var bSlot = new THREE.Group();
bGroup.add(bSlot);
if (toon) {
var neonToken = ToonV4.boost();
bSlot.add(neonToken);
bGroup.visible = false;
scene.add(bGroup);
boostPool.push({ group: bGroup, slot: bSlot, token: neonToken, fallback: neonToken, halo: halo, pad: bPad, isTripo: false });
continue;
}
var boostFallback = new THREE.Sprite(new THREE.SpriteMaterial({
map: boostTex,
transparent: true,
depthWrite: false
}));
boostFallback.scale.set(0.9, 0.9, 1);
bGroup.add(boostFallback);
var boostLabel = new THREE.Sprite(new THREE.SpriteMaterial({
map: boostLabelTex,
transparent: true,
depthWrite: false
}));
boostLabel.scale.set(0.58, 0.218, 1);
boostLabel.position.y = -0.68;
bGroup.add(boostLabel);
bGroup.visible = false;
scene.add(bGroup);
boostPool.push({
group: bGroup,
slot: bSlot,
token: null,
fallback: boostFallback,
halo: halo,
pad: bPad,
label: boostLabel,
isTripo: false
});
}
function neonBar(high) {
var y = high ? 1.56 : 0.54, x = 0.72;
var mainTone = ToonV4.color(high ? "#FF7058" : "#FFD43B");
var accentTone = ToonV4.color(high ? "#FFB3A3" : "#68C943");
var postTone = ToonV4.color("#F4F8FD");
var footTone = ToonV4.color(high ? "#FF7058" : "#68C943");
var white = ToonV4.color("#FFFFFF");
var parts = [];
function piece(px, py, pz, w, h, d, color) {
parts.push([ToonV4.box(px, py, pz, w, h, d), color]);
}
[-x, x].forEach(function (side) {
parts.push([new THREE.CylinderGeometry(0.068, 0.078, y + 0.08, 12).translate(side, y * 0.5, 0), postTone]);
parts.push([new THREE.CylinderGeometry(0.085, 0.085, 0.42, 10).rotateX(Math.PI / 2).translate(side, 0.08, 0), footTone]);
parts.push([new THREE.SphereGeometry(0.086, 10, 8).translate(side, 0.08, 0.21), footTone]);
parts.push([new THREE.SphereGeometry(0.086, 10, 8).translate(side, 0.08, -0.21), footTone]);
parts.push([new THREE.SphereGeometry(0.092, 10, 8).translate(side, y, 0), accentTone]);
});
parts.push([new THREE.CylinderGeometry(high ? 0.10 : 0.115, high ? 0.10 : 0.115, x * 2, 14).rotateZ(Math.PI / 2).translate(0, y, 0), mainTone]);
[-0.46, 0.46].forEach(function (sx) {
parts.push([new THREE.CylinderGeometry(high ? 0.106 : 0.122, high ? 0.106 : 0.122, 0.24, 14).rotateZ(Math.PI / 2).translate(sx, y, 0), accentTone]);
});
piece(0, y + 0.03, 0.11, x * 1.68, 0.036, 0.022, white);
if (!high) piece(0, 0.024, 0.16, x * 2 + 0.16, 0.018, 0.065, mainTone);
var geo = ToonV4.merge(parts), normal = geo.attributes.normal, col = geo.attributes.color;
for (var k = 0; k < normal.count; k++) {
var shade = normal.getY(k) > 0.65 ? 1.12 : normal.getY(k) < -0.65 ? 0.68 : Math.abs(normal.getX(k)) > 0.6 ? 0.86 : 1;
col.setXYZ(k, Math.min(1, col.getX(k) * shade), Math.min(1, col.getY(k) * shade), Math.min(1, col.getZ(k) * shade));
}
var mesh = new THREE.Mesh(geo, ToonV4.basic());
mesh.name = high ? "Cartoon slide gate" : "Cartoon jump hurdle";
return mesh;
}
function neonRamp(dir) {
var tone = ToonV4.color(dir < 0 ? "#00F5B8" : "#B366FF");
var frame = ToonV4.color("#1D284B"), white = ToonV4.color("#FFFFFF");
var depth = 1.38, segs = 8;
var x0 = -dir * 0.48, xLip = dir * 0.76, xOuter = dir * 0.88;
var y0 = 0.02, yLip = 1.26;
var pts = [];
for (var s = 0; s <= segs; s += 1) {
var ang = (s / segs) * Math.PI * 0.5;
pts.push([x0 + (xLip - x0) * Math.sin(ang), y0 + (yLip - y0) * (1 - Math.cos(ang))]);
}
var shape = new THREE.Shape();
shape.moveTo(pts[0][0], pts[0][1]);
for (s = 1; s <= segs; s += 1) shape.lineTo(pts[s][0], pts[s][1]);
shape.lineTo(xOuter, yLip);
shape.lineTo(xOuter, y0);
shape.closePath();
var bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: false, curveSegments: 1 });
bodyGeo.translate(0, 0, -depth * 0.5);
var parts = [[bodyGeo, frame]];
for (s = 0; s < segs; s += 1) {
var ax = pts[s][0], ay = pts[s][1], bx = pts[s + 1][0], by = pts[s + 1][1];
var dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
var mx = (ax + bx) * 0.5, my = (ay + by) * 0.5;
var nx = -dir * (dy / len), ny = Math.abs(dx) / len;
var rotZ = Math.atan2(dy, dx);
parts.push([new THREE.BoxGeometry(len + 0.02, 0.048, depth + 0.02).rotateZ(rotZ).translate(mx + nx * 0.024, my + ny * 0.024, 0), tone]);
parts.push([new THREE.BoxGeometry(len + 0.02, 0.056, 0.042).rotateZ(rotZ).translate(mx + nx * 0.036, my + ny * 0.036, depth * 0.5 + 0.024), white]);
parts.push([new THREE.BoxGeometry(len + 0.02, 0.034, 0.055).rotateZ(rotZ).translate(mx + nx * 0.048, my + ny * 0.048, 0.28), white]);
parts.push([new THREE.BoxGeometry(len + 0.02, 0.034, 0.055).rotateZ(rotZ).translate(mx + nx * 0.048, my + ny * 0.048, -0.28), white]);
}
parts.push([new THREE.CylinderGeometry(0.055, 0.055, depth + 0.08, 10).rotateX(Math.PI * 0.5).translate(xLip, yLip + 0.02, 0), white]);
parts.push([ToonV4.box(dir * 0.20, 0.026, depth * 0.5 + 0.045, 1.38, 0.024, 0.075), tone]);
parts.push([ToonV4.box(xOuter + dir * 0.012, yLip * 0.52, depth * 0.5 + 0.01, 0.036, yLip * 0.88, 0.042), tone]);
var geo = ToonV4.merge(parts), normal = geo.attributes.normal, col = geo.attributes.color;
for (var k = 0; k < normal.count; k += 1) {
var shade = normal.getY(k) > .65 ? 1.16 : normal.getY(k) < -.65 ? .48 : Math.abs(normal.getX(k)) > .6 ? .82 : 1;
col.setXYZ(k, col.getX(k) * shade, col.getY(k) * shade, col.getZ(k) * shade);
}
var mesh = new THREE.Mesh(geo, ToonV4.basic());
mesh.name = dir < 0 ? "Neon ramp left" : "Neon ramp right";
return mesh;
}
var jumpModel = neonBar(false), slideModel = neonBar(true);
var rampLModel = neonRamp(-1), rampRModel = neonRamp(1);
var jumpSign = buildSignTexture("↑", "#F59E0B");
var slideSign = buildSignTexture("↓", "#FF6B57");
var rampLSign = buildSignTexture("↖", "#10B981");
var rampRSign = buildSignTexture("↗", "#6366F1");
var jumpGlowMat = new THREE.MeshBasicMaterial({
map: glowTex,
color: 0xffd43b,
transparent: true,
opacity: 0.42,
depthWrite: false,
blending: THREE.AdditiveBlending
});
var slideGlowMat = new THREE.MeshBasicMaterial({
map: glowTex,
color: 0xff7058,
transparent: true,
opacity: 0.40,
depthWrite: false,
blending: THREE.AdditiveBlending
});
var rampLGlowMat = new THREE.MeshBasicMaterial({
map: glowTex,
color: 0x34d399,
transparent: true,
opacity: 0.46,
depthWrite: false,
blending: THREE.AdditiveBlending
});
var rampRGlowMat = new THREE.MeshBasicMaterial({
map: glowTex,
color: 0x818cf8,
transparent: true,
opacity: 0.46,
depthWrite: false,
blending: THREE.AdditiveBlending
});
for (i = 0; i < 24; i += 1) {
var group = new THREE.Group();
var shadow = new THREE.Mesh(
new THREE.PlaneGeometry(1.64, .85),
new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.8 })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.012;
group.add(shadow);
var jb = jumpModel.clone(), sg = slideModel.clone();
var rl = rampLModel.clone(), rr = rampRModel.clone();
rl.visible = false;
rr.visible = false;
group.add(jb, sg, rl, rr);
var jSign = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.46), new THREE.MeshBasicMaterial({ map: jumpSign, transparent: true, depthWrite: false }));
jSign.scale.set(.35,.45,1);jSign.position.set(0,.54,.158);
group.add(jSign);
var sSign = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.44), new THREE.MeshBasicMaterial({ map: slideSign, transparent: true, depthWrite: false }));
sSign.scale.set(.35,.45,1);sSign.position.set(0,1.56,.158);
group.add(sSign);
var rlSign = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.46), new THREE.MeshBasicMaterial({ map: rampLSign, transparent: true, depthWrite: false }));
rlSign.scale.set(.48, .58, 1); rlSign.position.set(-0.28, 1.56, 0.74);
rlSign.visible = false;
group.add(rlSign);
var rrSign = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.46), new THREE.MeshBasicMaterial({ map: rampRSign, transparent: true, depthWrite: false }));
rrSign.scale.set(.48, .58, 1); rrSign.position.set(0.28, 1.56, 0.74);
rrSign.visible = false;
group.add(rrSign);
var groundGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.64, .85), jumpGlowMat);
groundGlow.rotation.x = -Math.PI / 2;
groundGlow.position.y = 0.026;
group.add(groundGlow);
var slideMoonWrap = new THREE.Group();
slideMoonWrap.position.set(0, 0.62, 0.14);
slideMoonWrap.visible = false;
var slideMoonFall = buildMoonCollectible(NOTE_STYLE.slide.color);
slideMoonFall.group.scale.setScalar(0.68);
slideMoonWrap.add(slideMoonFall.group);
var slideMoonSlot = new THREE.Group();
slideMoonWrap.add(slideMoonSlot);
group.add(slideMoonWrap);
group.visible = false;
scene.add(group);
obstacles.push({
group: group,
jump: jb,
slide: sg,
rampL: rl,
rampR: rr,
jSign: jSign,
sSign: sSign,
slideMoonWrap: slideMoonWrap,
slideMoonSlot: slideMoonSlot,
slideMoonFallback: slideMoonFall.group,
slideMoonToken: null,
rlSign: rlSign,
rrSign: rrSign,
groundGlow: groundGlow,
jumpGlowMat: jumpGlowMat,
slideGlowMat: slideGlowMat,
rampLGlowMat: rampLGlowMat,
rampRGlowMat: rampRGlowMat,
aiJump: null,
aiSlide: null,
aiRampL: null,
aiRampR: null,
rampLNeon: null,
rampRNeon: null,
jumpReady: false,
slideReady: false,
rampReady: false
});
}
loadGameplayProps();
buildHoldGates();
}
function buildHoldGates() {
var flyLabelTex = buildHoldLabelTexture("↑ 按住", "#5fe3ff");
var drillLabelTex = buildHoldLabelTexture(gestures ? "↓ 滑住 · 管道" : "长按 ↓ 滑行", "#ffc93c");
var stripeTex = buildStripeTexture("#ffc93c", "#171a1f");
var glowTex = buildGlowTexture();
var ringMat = new THREE.MeshBasicMaterial({
color: 0x18b7f0,
transparent: true,
opacity: 0.9,
depthWrite: false
});
var railMat = new THREE.MeshBasicMaterial({
color: 0x5fe3ff,
transparent: true,
opacity: 0.5,
depthWrite: false
});
var starMat = new THREE.MeshBasicMaterial({ color: 0xffc93c });
var barMat = new THREE.MeshBasicMaterial({ map: stripeTex });
for (var i = 0; i < 6; i += 1) {
var group = new THREE.Group();
var zip = ToonV4.zipline(flyLabelTex);
var fly = zip.group;
group.add(fly);
var drill = new THREE.Group();
var bars = [];
for (var b = 0; !gestures && b < 8; b += 1) {
var bar = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 0.16), barMat);
bar.position.y = 0.52;
drill.add(bar);
bars.push(bar);
}
var strip = new THREE.Mesh(
new THREE.PlaneGeometry(2.5, 1),
new THREE.MeshBasicMaterial({
map: glowTex,
color: 0xffc93c,
transparent: true,
opacity: 0.45,
depthWrite: false,
blending: THREE.AdditiveBlending
})
);
strip.rotation.x = -Math.PI / 2;
strip.position.y = 0.025;
drill.add(strip);
var drillLabel = new THREE.Sprite(new THREE.SpriteMaterial({
map: drillLabelTex,
transparent: true,
depthWrite: false
}));
drillLabel.scale.set(1.15, 0.29, 1);
drillLabel.position.set(0, 1.35, 0);
drill.add(drillLabel);
group.add(drill);
group.visible = false;
scene.add(group);
holdPool.push({
group: group,
fly: fly,
drill: drill,
zip: zip, bars: bars, strip: strip,
drillLabel: drillLabel
});
}
}
var pipeTransform = new THREE.Object3D();
function loadSlidePipe() {
new THREE.GLTFLoader().parse(base64ToArrayBuffer(assets.slidePipe), "", function (gltf) {
var source;
gltf.scene.traverse(function (mesh) { if (mesh.isMesh) source = mesh; });
if (!source) return;
var geometry = source.geometry.clone();
geometry.rotateY(Math.PI / 2);
geometry.computeBoundingBox();
var size = geometry.boundingBox.getSize(new THREE.Vector3());
var center = geometry.boundingBox.getCenter(new THREE.Vector3());
geometry.translate(-center.x, -geometry.boundingBox.min.y, -center.z);
geometry.scale(3.65 / size.x, 2.24 / size.y, 1 / size.z);
clearPipeDeck(geometry);
geometry.computeBoundingBox();
var surface = new THREE.MeshBasicMaterial({
map: source.material.map, color: new THREE.Color(1.23, 1.23, 1.23), side: THREE.DoubleSide
});
pipeBatch = new THREE.InstancedMesh(geometry, surface, 4);
pipeBatch.frustumCulled = false;
pipeBatch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
pipeBatch.visible = false;
scene.add(pipeBatch);
var probe = new THREE.Mesh(geometry, surface);
var ray = new THREE.Raycaster();
var clearance = Infinity;
var open = true;
[-.47, -.24, 0, .24, .47].forEach(function (x) {
[.20, .65, 1.15, 1.45].forEach(function (height) {
ray.set(new THREE.Vector3(x, height, .58), new THREE.Vector3(0, 0, -1));
if (ray.intersectObject(probe).length) open = false;
});
for (var z = -.48; z < .49; z += .08) {
ray.set(new THREE.Vector3(x, .04, z), new THREE.Vector3(0, 1, 0));
var hit = ray.intersectObject(probe)[0];
if (hit) clearance = Math.min(clearance, hit.point.y);
}
});
pipeMetrics = { axis: "Z", open: open, clearance: clearance, width: 3.65, segments: 4 };
canvas.dataset.pipe = "loaded";
}, function (error) { console.error("Slide pipe failed to load", error); });
}
function clearPipeDeck(geometry) {
var vertices = geometry.getAttribute("position");
var indices = geometry.getIndex();
var faces = [];
for (var i = 0; i < indices.count; i += 3) {
var a = indices.getX(i);
var b = indices.getX(i + 1);
var c = indices.getX(i + 2);
var ax = vertices.getX(a);
var bx = vertices.getX(b);
var cx = vertices.getX(c);
var minY = Math.min(vertices.getY(a), vertices.getY(b), vertices.getY(c));
if (Math.min(ax, bx, cx) < .61 && Math.max(ax, bx, cx) > -.61 && minY < 1.57) continue;
faces.push(a, b, c);
}
geometry.setIndex(faces);
}
function placeSlidePipe(note, time) {
if (!pipeBatch) return;
var segment = note.duration * SPEED / pipeBatch.count;
var mouth = PLAYER_Z + .10 + (time - note.time) * SPEED;
for (var i = 0; i < pipeBatch.count; i += 1) {
pipeTransform.scale.set(1, 1, segment);
pipeTransform.position.set(0, .008, mouth - segment * (i + .5));
pipeTransform.updateMatrix();
pipeBatch.setMatrixAt(i, pipeTransform.matrix);
}
pipeBatch.instanceMatrix.needsUpdate = true;
pipeBatch.visible = mouth - note.duration * SPEED < 6.3;
pipeInView = time > note.time - .29 && time < note.time + note.duration + .14;
}
function buildHoldLabelTexture(text, color) {
return makeCanvasTexture(256, 64, function (g) {
roundRectPath(g, 3, 3, 250, 58, 14);
g.fillStyle = "rgba(5, 14, 24, 0.82)";
g.fill();
g.lineWidth = 3;
g.strokeStyle = color;
g.stroke();
g.fillStyle = color;
g.font = "900 30px -apple-system, BlinkMacSystemFont, sans-serif";
g.textAlign = "center";
g.textBaseline = "middle";
g.fillText(text, 128, 33);
});
}
function buildNpcStars() {
var starGeo = ToonV4.star("npc",5,.21,"#ffffff");
var materials = [
new THREE.MeshStandardMaterial({ color: 0x72bfff, emissive: 0x123256, roughness: .4 }),
new THREE.MeshStandardMaterial({ color: 0xffb96b, emissive: 0x4d2509, roughness: .4 })
];
if (stage2) materials.forEach(function (material) {
var batch = new THREE.InstancedMesh(starGeo, material, 6);
batch.count = 0;
batch.frustumCulled = false;
batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
npcStarBatches.push(batch);
scene.add(batch);
});
for (var i = 0; i < 12; i += 1) {
var lane = i % 2;
var group = new THREE.Group();
var mesh = new THREE.Mesh(starGeo, materials[lane]);
group.add(mesh);
group.visible = false;
if (!stage2) scene.add(group);
npcStars.push({
group: group,
mesh: mesh,
lane: lane,
color: lane ? 0xffc07d : 0x8bcfff,
seed: Math.floor(i / 2) * 8.2 + lane * 2.7,
offset: (i % 3 - 1) * .25,
baseY: .68,
cycle: -1,
collected: false,
lastDelta: null
});
}
}
function batchNpcStars() {
npcStarBatches.forEach(function (batch) { batch.count = 0; });
npcStars.forEach(function (star) {
if (!star.group.visible) return;
var batch = npcStarBatches[star.lane];
star.group.updateMatrixWorld(true);
batch.setMatrixAt(batch.count++, star.mesh.matrixWorld);
});
npcStarBatches.forEach(function (batch) { batch.instanceMatrix.needsUpdate = true; });
}
function loadGameplayProps() {
var boostKey = assets.boostBottle ? "boostBottle" : "boostCore";
loadPropTemplate(boostKey, -Math.PI / 2, boostKey === "boostBottle" ? 1.18 : 1.35, function (wrapper, size) {
var fit = Math.max(size.x, size.y) || 1;
wrapper.scale.setScalar((boostKey === "boostBottle" ? 1.15 : 1.15) / fit);
boostPool.forEach(function (item) {
if (item.fallback) item.fallback.visible = false;
var token = wrapper.clone();
item.slot.add(token);
item.token = token;
item.isTripo = true;
});
});
var moonKey = assets.moonPickup ? "moonPickup" : "moon";
loadPropTemplate(moonKey, moonKey === "moonPickup" ? -Math.PI / 2 : Math.PI / 2, 1.16, function (wrapper, size) {
var fit = Math.max(size.x, size.y) || 1;
wrapper.scale.setScalar(0.84 / fit);
notePools.slide.forEach(function (item) {
if (!item.moonSlot) return;
var token = wrapper.clone();
item.moonSlot.add(token);
item.moonToken = token;
if (item.moonFallback) item.moonFallback.visible = false;
});
obstacles.forEach(function (item) {
if (!item.slideMoonSlot) return;
var token = wrapper.clone();
token.scale.multiplyScalar(0.76);
item.slideMoonSlot.add(token);
item.slideMoonToken = token;
if (item.slideMoonFallback) item.slideMoonFallback.visible = false;
});
});
if (assets.starPickup && THREE.GLTFLoader) {
try {
new THREE.GLTFLoader().parse(base64ToArrayBuffer(assets.starPickup), "", function (gltf) {
var root = gltf.scene;
root.rotation.y = -Math.PI / 2;
prepareProp(root, 1.16);
root.updateMatrixWorld(true);
var firstMesh = null;
root.traverse(function (node) {
if (!firstMesh && node.isMesh && node.geometry) firstMesh = node;
});
if (!firstMesh) return;
var geo = firstMesh.geometry.clone();
geo.applyMatrix4(firstMesh.matrixWorld);
geo.computeBoundingBox();
var box = geo.boundingBox;
var size = box.getSize(new THREE.Vector3());
var center = box.getCenter(new THREE.Vector3());
var fit = Math.max(size.x, size.y, size.z) || 1;
var sc = 0.56 / fit;
geo.translate(-center.x, -center.y, -center.z);
geo.scale(sc, sc, sc);
var mat = firstMesh.material;
["left", "right", "jump", "pickup"].forEach(function (act) {
if (starBatches[act]) {
if (starBatches[act].geometry) starBatches[act].geometry.dispose();
starBatches[act].geometry = geo;
starBatches[act].material = mat;
}
if (notePools[act]) {
notePools[act].forEach(function (item) {
if (item.mesh) {
item.mesh.geometry = geo;
item.mesh.material = mat;
}
});
}
});
}, function () {});
} catch (err) {}
}
if (assets.finishArch && finishSlot && THREE.GLTFLoader) {
try {
new THREE.GLTFLoader().parse(base64ToArrayBuffer(assets.finishArch), "", function (gltf) {
var arch = gltf.scene;
arch.rotation.y = -Math.PI / 2;
prepareProp(arch, 1.14);
arch.updateMatrixWorld(true);
var box = new THREE.Box3().setFromObject(arch);
var size = box.getSize(new THREE.Vector3());
var center = box.getCenter(new THREE.Vector3());
var innerLeft = -Infinity, innerRight = Infinity;
var tmpV = new THREE.Vector3();
arch.traverse(function (node) {
if (!node.isMesh || !node.geometry || !node.geometry.attributes.position) return;
var posAttr = node.geometry.attributes.position;
for (var vi = 0; vi < posAttr.count; vi += 1) {
tmpV.fromBufferAttribute(posAttr, vi).applyMatrix4(node.matrixWorld);
var ny = tmpV.y - box.min.y;
if (ny < size.y * 0.45) {
var nx = tmpV.x - center.x;
if (nx < 0 && nx > innerLeft) innerLeft = nx;
if (nx > 0 && nx < innerRight) innerRight = nx;
}
}
});
var minInner = Math.min(-innerLeft, innerRight);
var sx = (minInner > 0.05 && isFinite(minInner)) ? (3.58 / minInner) : (10.95 / (size.x || 1));
var sy = 7.45 / (size.y || 1);
var sz = sy;
arch.position.set(-center.x, -box.min.y, -center.z);
var archWrap = new THREE.Group();
archWrap.add(arch);
archWrap.scale.set(sx, sy, sz);
archWrap.position.set(0, -0.05, 0);
finishSlot.add(archWrap);
if (finishFallback) finishFallback.visible = false;
}, function () {});
} catch (err) {}
}
loadPropTemplate("jumpHurdle", Math.PI / 2, 1.55, function (wrapper, size) {
var s = 2.0 / (size.x || 1);
var neonMat = new THREE.MeshBasicMaterial({
color: 0xffc93c,
transparent: true,
opacity: 0.92,
blending: THREE.AdditiveBlending,
depthWrite: false
});
obstacles.forEach(function (item) {
var model = wrapper.clone();
model.scale.set(s, s, s);
model.position.y = (size.y * s) / 2;
model.visible = false;
item.group.add(model);
item.aiJump = model;
item.jumpReady = true;
item.jump.visible = false;
var neon = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.055, 0.055), neonMat);
neon.position.set(0, 0.56, 0.42);
neon.visible = false;
item.group.add(neon);
item.jumpNeon = neon;
});
});
loadPropTemplate("slideGate", Math.PI / 2, 1.55, function (wrapper, size) {
var sx = 2.05 / (size.x || 1);
var sy = 2.15 / (size.y || 1);
var neonMat = new THREE.MeshBasicMaterial({
color: 0xef4b4b,
transparent: true,
opacity: 0.92,
blending: THREE.AdditiveBlending,
depthWrite: false
});
obstacles.forEach(function (item) {
var model = wrapper.clone();
model.scale.set(sx, sy, sx);
model.position.y = 1.075;
model.visible = false;
item.group.add(model);
item.aiSlide = model;
item.slideReady = true;
item.slide.visible = false;
var neon = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.055, 0.07), neonMat);
neon.position.set(0, 1.5, 0.27);
neon.visible = false;
item.group.add(neon);
item.slideNeon = neon;
});
});
loadPropTemplate("sideRamp", -Math.PI / 2, 1.18, function (wrapper, size) {
var sx = 1.54 / (size.x || 1);
var sy = 1.38 / (size.y || 1);
var sz = 1.36 / (size.z || 1);
var baseY = (size.y * sy) / 2;
var mintMat = new THREE.MeshBasicMaterial({
color: 0x00f5b8,
transparent: true,
opacity: 0.92,
blending: THREE.AdditiveBlending,
depthWrite: false
});
var violetMat = new THREE.MeshBasicMaterial({
color: 0xb366ff,
transparent: true,
opacity: 0.92,
blending: THREE.AdditiveBlending,
depthWrite: false
});
function makeAccent(dir, mat) {
var acc = new THREE.Group();
var floorBar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.04, 0.085), mat);
floorBar.position.set(dir * 0.06, 0.025, 0.72);
acc.add(floorBar);
acc.visible = false;
return acc;
}
obstacles.forEach(function (item) {
var leftModel = wrapper.clone();
leftModel.scale.set(sx, sy, sz);
leftModel.position.set(-0.06, baseY, 0);
leftModel.visible = false;
item.group.add(leftModel);
item.aiRampL = leftModel;
var rightModel = wrapper.clone();
rightModel.rotation.y = Math.PI;
rightModel.scale.set(sx, sy, sz);
rightModel.position.set(0.06, baseY, 0);
rightModel.visible = false;
item.group.add(rightModel);
item.aiRampR = rightModel;
item.rampReady = true;
item.rampL.visible = false;
item.rampR.visible = false;
var lNeon = makeAccent(-1, mintMat);
var rNeon = makeAccent(1, violetMat);
item.group.add(lNeon, rNeon);
item.rampLNeon = lNeon;
item.rampRNeon = rNeon;
});
if (canvas) canvas.dataset.tripoRamp = "ready";
});
}
function buildSparks() {
var positions = new Float32Array(SPARK_COUNT * 3);
var colors = new Float32Array(SPARK_COUNT * 3);
var geo = new THREE.BufferGeometry();
geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
var sparkCanvas = global.document.createElement("canvas");
sparkCanvas.width = 32;
sparkCanvas.height = 32;
var sparkCtx = sparkCanvas.getContext("2d");
var sparkGrad = sparkCtx.createRadialGradient(16, 16, 1, 16, 16, 16);
sparkGrad.addColorStop(0, "rgba(255,255,255,1)");
sparkGrad.addColorStop(0.3, "rgba(255,255,255,0.6)");
sparkGrad.addColorStop(1, "rgba(255,255,255,0)");
sparkCtx.fillStyle = sparkGrad;
sparkCtx.fillRect(0, 0, 32, 32);
var sparkTexture = new THREE.CanvasTexture(sparkCanvas);
sparkPoints = new THREE.Points(
geo,
new THREE.PointsMaterial({
map: sparkTexture,
size: 0.13,
vertexColors: true,
transparent: true,
opacity: 0.95,
alphaTest: 0.01,
depthWrite: false,
blending: THREE.AdditiveBlending
})
);
sparkPoints.frustumCulled = false;
scene.add(sparkPoints);
for (var i = 0; i < SPARK_COUNT; i += 1) {
sparkVel.push(new THREE.Vector3());
sparkLife.push(0);
sparkMaxLife.push(1);
sparkBase.push(new THREE.Color(0xffffff));
}
}
function spawnSparks(color, lane, offset, z, count, height) {
if (lowQuality || !sparkPoints) return;
var base = new THREE.Color(color);
var pos = sparkPoints.geometry.attributes.position.array;
var col = sparkPoints.geometry.attributes.color.array;
var x = (LANE_X[lane] || 0) + (offset || 0);
for (var n = 0; n < (count || 12); n += 1) {
var index = sparkCursor % SPARK_COUNT;
sparkCursor += 1;
sparkLife[index] = 0.38 + Math.random() * 0.32;
sparkMaxLife[index] = sparkLife[index];
sparkVel[index].set(
(Math.random() - 0.5) * 2.4,
1.8 + Math.random() * 2.8,
1.4 + Math.random() * 2.6
);
sparkBase[index].copy(base);
pos[index * 3] = x + (Math.random() - 0.5) * 0.16;
pos[index * 3 + 1] = (height==null?1.05:height) + Math.random() * 0.18;
pos[index * 3 + 2] = z;
col[index * 3] = base.r;
col[index * 3 + 1] = base.g;
col[index * 3 + 2] = base.b;
}
sparkPoints.geometry.attributes.position.needsUpdate = true;
sparkPoints.geometry.attributes.color.needsUpdate = true;
}
function spawnLandingDust() {
if (lowQuality || !sparkPoints || !player) return;
var position = sparkPoints.geometry.attributes.position;
var colors = sparkPoints.geometry.attributes.color;
for (var n = 0; n < 13; n += 1) {
var index = sparkCursor++ % SPARK_COUNT;
var flank = n % 2 ? 1 : -1;
sparkLife[index] = .21 + Math.random() * .17;
sparkMaxLife[index] = sparkLife[index];
sparkVel[index].set(flank * (.38 + Math.random() * 1.15), .42 + Math.random() * .55, .7 + Math.random() * 1.7);
sparkBase[index].setHex(n % 3 ? 0xbbf7ff : 0xffd888);
position.setXYZ(index, player.position.x + flank * .16, .045, player.position.z);
colors.setXYZ(index, sparkBase[index].r, sparkBase[index].g, sparkBase[index].b);
}
position.needsUpdate = true;
colors.needsUpdate = true;
}
function updateSparks(dt) {
if (!sparkPoints) return;
var pos = sparkPoints.geometry.attributes.position.array;
var col = sparkPoints.geometry.attributes.color.array;
var changed = false;
for (var i = 0; i < SPARK_COUNT; i += 1) {
if (sparkLife[i] <= 0) continue;
changed = true;
sparkLife[i] -= dt;
if (sparkLife[i] <= 0) {
col[i * 3] = 0;
col[i * 3 + 1] = 0;
col[i * 3 + 2] = 0;
continue;
}
var vel = sparkVel[i];
vel.y -= 8.6 * dt;
pos[i * 3] += vel.x * dt;
pos[i * 3 + 1] += vel.y * dt;
pos[i * 3 + 2] += vel.z * dt;
var fade = Math.max(0, sparkLife[i] / sparkMaxLife[i]);
col[i * 3] = sparkBase[i].r * fade;
col[i * 3 + 1] = sparkBase[i].g * fade;
col[i * 3 + 2] = sparkBase[i].b * fade;
}
if (changed) {
sparkPoints.geometry.attributes.position.needsUpdate = true;
sparkPoints.geometry.attributes.color.needsUpdate = true;
}
}
function easeInOutCubic(t) {
t = Math.max(0, Math.min(1, t));
return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function smoothstep(t) {
t = Math.max(0, Math.min(1, t));
return t * t * (3 - 2 * t);
}
function easeOutCubic(t) {
t = Math.max(0, Math.min(1, t));
return 1 - Math.pow(1 - t, 3);
}
function burst() {
fovBurst = 0.42;
}
function setBoost(on) {
boostOn = !!on;
if (speedLines) speedLines.material.opacity = (boostOn || sprintOn) ? 0.95 : 0.55;
if (boostOn) fovBurst = Math.max(fovBurst, 0.32);
}
function setSprint(on) {
sprintOn = !!on;
if (speedLines) speedLines.material.opacity = (sprintOn || boostOn) ? 1 : 0.55;
if (sprintOn) fovBurst = Math.max(fovBurst, 0.30);
}
function startIntro(duration) {
if (neonGateGroup) {
neonGateGroup.visible = true;
neonGateGroup.position.z = 0;
}
intro.active = true;
intro.start = global.performance && global.performance.now ? global.performance.now() : Date.now();
intro.duration = Math.max(0.8, duration || 3);
intro.p = 0;
}
function init(canvasEl) {
if (!THREE) return false;
if (canvasEl) canvas = canvasEl;
if (!canvas) return false;
try {
var probe = global.document.createElement("canvas");
var gl = probe.getContext("webgl") || probe.getContext("experimental-webgl");
if (!gl) return false;
} catch (err) {
return false;
}
try {
renderer = new THREE.WebGLRenderer({
canvas: canvas,
antialias: !lowQuality,
alpha: true,
powerPreference: "low-power"
});
} catch (err) {
return false;
}
renderer.setClearColor(0x8ecbff, 1);
renderer.outputEncoding = THREE.sRGBEncoding;
scene = new THREE.Scene();
scene.fog = new THREE.Fog((toon ? 0xdbf2ff : 0xd6edff), 40, 105);
camera = new THREE.PerspectiveCamera(62, 1, 0.1, 110);
camera.position.set(0, 4.0, 9.6);
camera.lookAt(0, 0.55, -7.5);
cameraTarget = new THREE.Vector3(0, 0.55, -7.5);
buildSky();
addLights();
buildTrack();
buildShopStage();
if (stage1) loadNeonGate();
if (toon) {
var ringGeometry=new THREE.RingGeometry(.15,.24,20).rotateX(-Math.PI/2);
var ringMaterial=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide});
ringMaterial.onBeforeCompile=function(shader){
shader.vertexShader="attribute float ringLife; varying float ringOpacity;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nringOpacity=ringLife;");
shader.fragmentShader="varying float ringOpacity;\n"+shader.fragmentShader.replace("#include <alphatest_fragment>","diffuseColor.a*=ringOpacity;\n#include <alphatest_fragment>");
};
ringGeometry.setAttribute("ringLife",new THREE.InstancedBufferAttribute(new Float32Array(12),1));
pulseBatch=new THREE.InstancedMesh(ringGeometry,ringMaterial,12);pulseBatch.setColorAt(0,new THREE.Color(1,1,1));
pulseBatch.count=0;pulseBatch.visible=false;pulseBatch.frustumCulled=false;scene.add(pulseBatch);
pulseSlots=Array.from({length:12},function(){return {life:0,tone:new THREE.Color()};});
tunnel=ToonV4.tunnel(scene);
pipeBatch=tunnel.ribs; pipeMetrics=tunnel.metrics; canvas.dataset.pipe="procedural";
} else if (gestures) loadSlidePipe();
buildFinishGate();
buildNotes();
buildNpcStars();
buildSparks();
sparkPoints.visible = !lowQuality;
player = new THREE.Group();
player.position.set(0, 0, PLAYER_Z);
player.rotation.y = Math.PI;
scene.add(player);
playerShadow = addShadow(0, PLAYER_Z, 1.55);
playerShadow.material.opacity = 0.95;
placeholder = makePlaceholder(0x3fa9ff, 0xff8a1f);
player.add(placeholder);
canvas.addEventListener("webglcontextlost", function (event) {
event.preventDefault();
lost = true;
available = false;
enabled = false;
if (canvas) canvas.style.display = "none";
if (global.dispatchEvent && global.CustomEvent) {
global.dispatchEvent(new CustomEvent("beatrunner:render3dchange", { detail: { available: false } }));
}
if (global.console) console.warn("WebGL context lost; fallback to Canvas 2D");
});
loadRunner();
available = true;
return true;
}
function setLowQuality(value) {
lowQuality = stage1.lowQuality = value;
document.documentElement.classList.toggle("stage1-low", value);
shadows.forEach(function (shadow) { shadow.visible = !value; });
if (sparkPoints) sparkPoints.visible = !value;
if (updateTrails && value) updateTrails(player, false, false, null);
resize();
}
var detailTier = 0; // 0 = fast track (1.75x), 1 = close-up / intro / death / lobby (2.5x), 2 = shop ultra (3x)
function resize() {
if (!renderer || !canvas) return;
var rect = canvas.getBoundingClientRect();
if (!rect.width || !rect.height) return;
var cap = lowQuality ? 1 : detailTier >= 2 ? 3 : detailTier === 1 ? 2.5 : 1.75;
renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, cap));
renderer.setSize(rect.width, rect.height, false);
camera.aspect = rect.width / rect.height;
camera.updateProjectionMatrix();
}
function setEnabled(value) {
var next = !!value && available && !lost;
if (enabled === next) return;
enabled = next;
if (canvas) canvas.style.display = enabled ? "block" : "none";
if (enabled) resize();
}
function isEnabled() {
return enabled && available && !lost;
}
function isAvailable() {
return available && !lost;
}
function pulse(color, lane, offset, atPlayer) {
if (!isEnabled()) return;
if (pulseBatch) {
var slot=pulseSlots[pulseCursor++ % pulseSlots.length];
slot.life=.38;slot.x=(LANE_X[lane] || 0)+(offset || 0);slot.z=atPlayer?PLAYER_Z:HIT_Z;
slot.tone.setHex(color);spawnSparks(color,lane,offset,slot.z);return;
}
var ring = new THREE.Mesh(
new THREE.RingGeometry(0.15, 0.24, 20),
new THREE.MeshBasicMaterial({
color: color,
transparent: true,
opacity: 0.9,
side: THREE.DoubleSide
})
);
ring.rotation.x = -Math.PI / 2;
ring.position.set((LANE_X[lane] || 0) + (offset || 0), 0.08, atPlayer ? PLAYER_Z : HIT_Z);
scene.add(ring);
pulses.push({ mesh: ring, life: 0.38, max: 0.38 });
spawnSparks(color, lane, offset, atPlayer ? PLAYER_Z : HIT_Z);
}
function visualSongTime(G) {
return (G.dead && G.deathReview) ? G.deathReview.visualTime : (G.songTime || 0);
}
function clearIncident() {
zipCameraMix = pipeCameraMix = rushCameraMix = fovBurst = 0;
airHeight = 0;
landingAge = null;
if (tunnel && tunnel.clear) tunnel.clear();
}
function rampLaunch(action) {
if (!isEnabled()) return;
var dir = action === "rampLeft" ? -1 : 1;
var color = dir < 0 ? 0x00f5b8 : 0xb366ff;
spawnSparks(color, 1, dir * 0.52, PLAYER_Z - 0.35, lowQuality ? 6 : 14, 1.05);
fovBurst = Math.max(fovBurst, 0.36);
}
var prevPlayerScreen = "";
function updatePlayer(dt, G) {
if (!player) return;
var songT = visualSongTime(G);
var inRun = G.screen === "game";
var finishing = inRun && G.finishAt != null && !G.autoSegue;
var enteredShowcase = G.screen !== prevPlayerScreen && (G.screen === "lobby" || G.screen === "shop" || G.screen === "levels");
prevPlayerScreen = G.screen;
var targetX = (inRun && !finishing) ? (G.lean || 0) * 0.42 : 0;
if (!inRun && (G.screen === "shop" || enteredShowcase)) {
player.position.x = 0;
} else if (stage1 && stage1.dual && inRun && !finishing) {
player.position.x = targetX * 1.5;
} else {
player.position.x += (targetX - player.position.x) * Math.min(1, dt * 10);
}
if (inRun && !finishing && G.pose && G.pose.rampX) player.position.x += G.pose.rampX;
var baseYaw = 0;
var introSpin = 0;
var introHop = 0;
turnAge = -1;
if (stage2 && G.screen === "game" && G.introAt != null) {
if (gestures) turnAge = G.introElapsed;
baseYaw = Math.PI * (1 - smoothstep((G.introElapsed - .82) / 1.08));
} else if (G.screen === "shop") {
var shopEase = 1 - Math.exp(-9.5 * dt);
if (shopYawTarget !== null) {
shopYaw += (shopYawTarget - shopYaw) * shopEase;
if (Math.abs(shopYawTarget - shopYaw) < 0.004) { shopYaw = shopYawTarget; shopYawTarget = null; }
} else {
shopYaw += shopYawVel * dt;
shopYawVel *= Math.exp(-7.5 * dt);
if (Math.abs(shopYawVel) < 0.002) shopYawVel = 0;
}
if (shopPitchTarget !== null) {
shopPitch += (shopPitchTarget - shopPitch) * shopEase;
if (Math.abs(shopPitchTarget - shopPitch) < 0.003) { shopPitch = shopPitchTarget; shopPitchTarget = null; }
} else {
shopPitch = clampShopPitch(shopPitch + shopPitchVel * dt);
shopPitchVel *= Math.exp(-8.5 * dt);
if (Math.abs(shopPitchVel) < 0.002) shopPitchVel = 0;
}
if (shopDistTarget !== null) {
shopDist += (shopDistTarget - shopDist) * shopEase;
if (Math.abs(shopDistTarget - shopDist) < 0.005) { shopDist = shopDistTarget; shopDistTarget = null; }
}
if (shopFocusYTarget !== null) {
shopFocusY += (shopFocusYTarget - shopFocusY) * shopEase;
if (Math.abs(shopFocusYTarget - shopFocusY) < 0.004) { shopFocusY = shopFocusYTarget; shopFocusYTarget = null; }
}
if (shopCelebrateT > 0) {
shopCelebrateT = Math.max(0, shopCelebrateT - dt);
var celP = 1 - shopCelebrateT / 0.50;
introHop = Math.sin(celP * Math.PI) * 0.13;
introSpin = Math.sin(celP * Math.PI * 2) * 0.14 * (1 - celP);
}
baseYaw = Math.PI + shopYaw;
} else if (G.screen === "lobby" || G.screen === "levels") {
baseYaw = Math.PI;
} else if (intro.active) {
if (intro.p < 0.72) {
baseYaw = Math.PI;
} else if (intro.p < 0.94) {
baseYaw = Math.PI * (1 - smoothstep((intro.p - 0.72) / 0.22));
}
var spinP = Math.max(0, Math.min(1, (intro.p - 0.34) / 0.31));
introSpin = Math.sin(spinP * Math.PI) * Math.PI;
introHop = Math.sin(spinP * Math.PI) * 0.16;
}
var arc;
if(turnAge>=0){
arc=Math.min(1,turnAge/2.0);
var vx=.56*Math.PI*2*Math.cos(arc*2*Math.PI),vz=1.02*Math.PI*Math.cos(arc*Math.PI);
var tangent=Math.atan2(-vx,-vz);
baseYaw=arc<.48?Math.PI+.28*Math.sin(arc*2*Math.PI):tangent*(1-smoothstep((arc-.83)/.17));
}
if (G.screen === "result" || (G.finishAt != null && !G.autoSegue)) baseYaw = Math.PI;
var leanYaw = (inRun && !finishing) ? (G.lean || 0) * 0.08 : 0;
var targetYaw = baseYaw + introSpin + leanYaw;
if (turnAge >= 0 || G.screen === "shop" || enteredShowcase) player.rotation.y = targetYaw;
else player.rotation.y += (targetYaw - player.rotation.y) * Math.min(1, dt * 9);
var tripAge = (inRun && G.stumble) ? songT - G.stumble.start : Infinity;
var stop = (inRun && G.stumble) ? smoothstep(tripAge / .09) * (1 - smoothstep((tripAge - .28) / .48)) : 0;
var wobble = (inRun && G.stumble) ? Math.sin(tripAge * 15) * stop : 0;
player.position.z = PLAYER_Z + (inRun ? stop * (stage2 ? .58 : .45) + ((!finishing && G.pose && G.pose.surge) || 0) : 0);
if (turnAge >= 0) { player.position.x = .56 * Math.sin(arc * 2 * Math.PI); player.position.z += 1.02 * Math.sin(arc * Math.PI); }
if (!inRun || finishing) {
if (G.screen === "shop" || enteredShowcase) player.rotation.z = 0;
else player.rotation.z += (0 - player.rotation.z) * Math.min(1, dt * 12);
} else {
player.rotation.z = (toon ? -.18 * (G.bodyLean || 0) :
-(G.lean || 0) * (stage1 && stage1.dual ? .22 : updateSkater ? .035 : .10)) + wobble * .14 - ((G.pose && G.pose.bank) || 0) * .48;
player.rotation.y += stop * (0.18 + wobble * .10) * Math.min(1, dt * 8);
}
var jump = 0;
var squash = 1;
if (G.actionAnim && (G.actionAnim.type === "jump" || G.actionAnim.type === "rampLeft" || G.actionAnim.type === "rampRight")) {
var age = G.actionAnim.duration - G.actionAnim.t;
var arc = THREE.MathUtils.clamp((age - .065) / (G.actionAnim.duration - .065), 0, 1);
jump = 4 * arc * (1 - arc) * (G.actionAnim.type === "jump" ? .65 : .88);
} else if (G.actionAnim && G.actionAnim.type === "slide") {
squash = 0.62;
}
var flying = G.activeHold && G.activeHold.action === "jump";
if (flying) {
jump = 0.95 + Math.sin(songT * 8) * .055;
} else if (G.activeHold && G.activeHold.action === "slide") {
squash = 0.46;
}
var rampPitch = (inRun && !finishing && G.pose && G.pose.pitch) || 0;
var targetPitch = (inRun && !finishing) ? (flying ? -.08 : rampPitch - stop * .22) : 0;
if (G.screen === "shop" || enteredShowcase) player.rotation.x = 0;
else player.rotation.x += (targetPitch - player.rotation.x) * Math.min(1, dt * 14);
var deathSlow = !!(G.screen === "game" && G.dead && G.deathReview && !G.deathReview.frozen);
if (G.screen !== "game" || (!G.running && !deathSlow)) {
airHeight = 0;
landingAge = null;
} else if ((!G.paused && !G.dead) || deathSlow) {
var previousHeight = airHeight;
if (G.pose) airHeight = G.pose.air;
else if (flying) airHeight += (jump - airHeight) * Math.min(1, dt * 7);
else {
var dropping = G.holdFailure && G.holdFailure.live && G.holdFailure.action === "jump" &&
songT < G.holdFailure.time + .36;
airHeight = Math.max(jump, airHeight - dt * (dropping ? 7.8 : 4.4));
if (dropping) player.rotation.x -= Math.min(.21, airHeight * .26);
}
if (airHeight > .05) landingAge = null;
else if (previousHeight > .05) {
landingAge = 0;
if (!G.stumble) spawnLandingDust();
}
else if (landingAge !== null) landingAge += dt;
}
var landing = 0;
if (landingAge !== null && landingAge < .36) {
var rebound = landingAge / .36;
landing = Math.sin(Math.PI * Math.pow(rebound, .44));
}
if (G.pose) landing = G.pose.land;
if (toon && G.drop && !G.drop.landed) player.rotation.x = -.24*Math.max(0, Math.min(1,(songT-G.drop.time)/.16));
if (flying && updateSkater && G.zip) {
var n = G.activeHold, u = THREE.MathUtils.clamp((songT-n.time)/n.duration,0,1);
var zipGrip=ToonV4.zipGrip;
var barY=zipGrip.barY-zipGrip.slope*u;
var blend=smoothstep((songT-G.zip.t)/.20);
if(blend===1 && G.zip.stage==="grab"){spawnSparks(0xffdf64,1,0,PLAYER_Z,8,barY+.20);fovBurst=.42;}
G.zip.stage=blend>=1?"ride":"grab";
G.zip.gripWorld={x:0,y:barY,z:PLAYER_Z+Math.min(0,songT-n.time)*G.race.v};
G.zip.blend=blend;
airHeight=(barY-updateSkater.reach)*blend;
G.zip.height=airHeight;G.pose.air=airHeight;
player.rotation.x=-.04*blend;
player.position.x*=1-blend;
player.position.z=PLAYER_Z+zipGrip.forward*blend;
player.rotation.z*=1-blend;
player.rotation.y*=1-blend;
}
if(G.zip && G.zip.stage==="release"){
if(!G.zip.exitFx){G.zip.exitFx=true;spawnSparks(0xffeb70,1,0,PLAYER_Z,12,2.25);}
var flip=THREE.MathUtils.clamp((songT-G.zip.t)/.48,0,1);
if(G.zip.note.grade==="perfect" && flip<1)player.rotation.x=-2*Math.PI*smoothstep(flip);
if(flip>=1 && !G.zip.landed){player.rotation.x=0;G.zip.landed=true;}
}
player.position.y = airHeight + introHop;
player.scale.y += ((updateSkater ? 1 : squash) - player.scale.y) * Math.min(1, dt * 12);
if (updateSkater) skateContacts = updateSkater(dt, G, pace, airHeight, landing, stop, turnAge);
if (playerShadow) {
playerShadow.position.x = player.position.x;
playerShadow.position.z = player.position.z;
playerShadow.scale.setScalar(1 - Math.min(0.35, airHeight * 0.45));
}
var npcYaw = stage2 ? baseYaw : (G.screen === "lobby" ? Math.PI : 0);
var raceLead = (G.screen === "game") ? (G.raceLead || 0) : 0;
npcs.forEach(function (npc, i) {
var lead = (npc.baseLead || 0.3) - raceLead;
var targetZ = PLAYER_Z - lead * 15;
targetZ = Math.max(-8, Math.min(stage2 ? .05 : 4.3, targetZ));
var rival = G.race && G.race.rivals[i];
if (rival && G.screen === "game") targetZ = Math.max(-8, Math.min(5, PLAYER_Z + G.race.s - rival.s));
if (enteredShowcase) {
npc.group.position.z = targetZ;
npc.group.position.x = npc.baseX;
npc.group.rotation.y = npcYaw;
} else {
npc.group.position.z += (targetZ - npc.group.position.z) * Math.min(1, dt * 2.4);
}
var phase = npc.phase + (G.songTime || clockTime) * 8.6;
var skating = G.screen === "game" && G.running;
var bpm = (G.level && G.level.bpm) || 142;
var blend = npc.skateBlend || 0;
npc.skateBlend = blend + (Number(!!skating) - blend) * (1 - Math.exp(-12 * dt));
if (skating) npc.stridePhase = G.songTime * bpm * Math.PI / 60;
var cycle = npc.stride ? npc.stridePhase || 0 : phase * .52;
var stride = npc.skateBlend * Math.sin(cycle);
var idle = Math.sin(clockTime * 1.7 + npc.phase) * (1 - npc.skateBlend);
npc.group.position.y = stage2 ? .035 * stride * stride + .006 * (1 + idle) : Math.abs(Math.sin(phase)) * .07;
var reach = npc.baseX + .035 * stride;
var shift = reach - npc.group.position.x;
npc.group.position.x += shift * Math.min(1, dt * 10);
npc.group.rotation.y += (npcYaw - npc.group.rotation.y) * Math.min(1, dt * 5);
var pickupKick = Math.max(0, 1 - (G.songTime - npc.lastPickupAt) * 3.3);
npc.group.rotation.z = -shift * .5 + stride * .065 + idle * .008;
npc.group.position.y += pickupKick * .055;
if (stage2) {
npc.group.rotation.x = -.015 - .085 * npc.skateBlend + .06 * stride;
npc.group.rotation.z += stride * .10;
npc.group.scale.y = 1;
} else npc.group.scale.set(1, 1 + Math.sin(phase * 2) * 0.025, 1);
var slip=rival && G.running?rival.slip:0;
if(!npc.warning){
npc.warning=mistakeBadge();npc.group.add(npc.warning);
}
npc.warning.visible=slip>.5;npc.group.rotation.x-=slip*.26;
if(slip>.95 && !npc.slipping)spawnSparks(0xff942e,1,npc.group.position.x,npc.group.position.z,8,.18);
npc.slipping=slip>.95;
if (npc.stride) npc.stride(cycle, bpm, slip, npc.skateBlend);
if (npc.ik) {
npc.visor.visible=!lowQuality;
npc.group.scale.y=1;
npc.ik(dt*.94,{screen:G.screen,running:G.running,paused:G.paused,dead:G.dead,lean:shift*.12,slip:slip},pace,0,0,0,-1);
}
if (npc.shadow) {
npc.shadow.position.x = npc.group.position.x;
npc.shadow.position.z = npc.group.position.z;
npc.shadow.scale.setScalar(1 - Math.min(0.35, npc.group.position.y * 1.6));
}
});
}
function updateNotes(G) {
var noteCursor = { left: 0, right: 0, jump: 0, slide: 0, pickup: 0 };
Object.keys(starBatches).forEach(function (key) { starBatches[key].count = 0; });
var obstacleIndex = 0;
var boostIndex = 0;
var holdIndex = 0;
var now = visualSongTime(G);
if (!toon) pipeInView = false;
if (!toon && pipeBatch) pipeBatch.visible = false;
var notes = (G.screen === "game" && !(G.countdown > 0)) ? (G.notes || []) : [];
for (var i = 0; i < notes.length; i += 1) {
var note = notes[i];
var dt = note.time - now;
var tail = note.type === "hold" ? note.duration + 0.35 : 0.35;
var collided = G.stumble && G.stumble.note === note;
var failedHold = G.holdFailure && G.holdFailure.note === note && G.holdFailure.live &&
now < G.holdFailure.time + .65;
if (toon && note.accident && note.type === "hold") {
collided=false;
failedHold=!note.accident.cleared && ((note.accident.kind==="fly_entry" && now-note.accident.time < .12) ||
(note.accident.kind==="fly_mid" && now < note.time + note.duration + .25));
}
if (!toon && gestures && note.type === "hold" && note.action === "slide" &&
dt < LOOK_AHEAD && dt > -note.duration - .45) placeSlidePipe(note, now);
var sucking=note.collectedAt!=null && now>=note.collectedAt && now-note.collectedAt<.32;
var clearStart = note.clearedAt != null ? Math.max(note.clearedAt, note.time - 0.14) : note.time;
var isRampNote = note.type === "obstacle" && (note.action === "rampLeft" || note.action === "rampRight");
var clearingBar = note.type === "obstacle" && note.hit &&
(isRampNote ? dt >= -0.55 : (note.clearedAt != null ? (now < clearStart + 0.14) : dt >= -0.06));
if ((!sucking && !collided && !failedHold && !clearingBar && (note.hit || note.missed || dt < -tail)) || dt > LOOK_AHEAD) continue;
var isPickup = note.type === "pickup" || note.type === "boost";
var z=RunnerRace.contact(note.time,now,G.race.v);
if (note.type === "hold") {
var holdItem = holdPool[holdIndex];
holdIndex += 1;
if (!holdItem) continue;
var isFly = note.action === "jump";
var span=note.duration*G.race.v;
var limitZ = PLAYER_Z + 0.5;
holdItem.group.visible = true;
holdItem.group.position.set(0, 0, z);
holdItem.fly.visible = isFly;
holdItem.drill.visible = !isFly && !gestures;
if (isFly) {
holdItem.zip.update(note, now, span, z);
} else {
for (var hb = 0; hb < holdItem.bars.length; hb += 1) {
var barZ = -hb * span / (holdItem.bars.length - 1);
holdItem.bars[hb].position.z = barZ;
holdItem.bars[hb].visible = z + barZ < limitZ;
}
holdItem.strip.material.color.setHex(failedHold ? 0xff786a : 0xffc93c);
holdItem.strip.scale.set(1, span, 1);
holdItem.strip.position.z = -span / 2;
holdItem.strip.visible = z - span / 2 < limitZ;
holdItem.drillLabel.position.z = 0.6;
holdItem.drillLabel.visible = !note.started && dt > 0.05;
}
continue;
}
if (note.type === "boost") {
var boostItem = boostPool[boostIndex];
boostIndex += 1;
if (!boostItem) continue;
boostItem.group.visible = true;
var boostY = 1.42 + Math.sin(now * 3.2) * 0.08;
boostItem.group.position.set(LANE_X[note.lane], boostY, z);
var bs = dt < 0 ? 0.92 : 1.14;
boostItem.group.scale.setScalar(bs);
if (boostItem.pad) {
boostItem.pad.position.y = (0.028 - boostY) / bs;
boostItem.pad.scale.setScalar(1 / bs);
boostItem.pad.material.opacity = 0.84 + 0.14 * Math.sin(now * 6);
}
if (boostItem.token) {
if (boostItem.isTripo) {
boostItem.token.rotation.y = Math.sin(now * 2.1) * 0.34;
boostItem.token.rotation.z = Math.sin(now * 3.2) * 0.08;
boostItem.halo.visible = !lowQuality && dt < 0.72;
} else if (toon && boostItem.token.userData && boostItem.token.userData.time) {
boostItem.token.userData.time.value = now;
boostItem.token.rotation.y = Math.sin(now * 2.0) * 0.28;
boostItem.halo.visible = !lowQuality && dt < 0.72;
} else {
boostItem.token.rotation.z = now * 1.15;
boostItem.token.rotation.y = Math.sin(now * 1.6) * 0.16;
}
}
if (boostItem.halo) {
boostItem.halo.material.opacity = 0.34 + 0.14 * Math.sin(now * 5);
}
if (boostItem.fallback) boostItem.fallback.visible = !boostItem.isTripo && (!boostItem.token || boostItem.token === boostItem.fallback);
continue;
}
if (note.type === "obstacle") {
var obstacle = obstacles[obstacleIndex];
obstacleIndex += 1;
if (!obstacle) continue;
var isJump = note.action === "jump";
var isRampL = note.action === "rampLeft";
var isRampR = note.action === "rampRight";
var isSlide = !isJump && !isRampL && !isRampR;
obstacle.jump.visible = isJump && !obstacle.jumpReady;
obstacle.slide.visible = isSlide && !obstacle.slideReady;
obstacle.rampL.visible = isRampL && !obstacle.rampReady;
obstacle.rampR.visible = isRampR && !obstacle.rampReady;
if (obstacle.aiJump) obstacle.aiJump.visible = isJump;
if (obstacle.aiSlide) obstacle.aiSlide.visible = isSlide;
if (obstacle.aiRampL) obstacle.aiRampL.visible = isRampL;
if (obstacle.aiRampR) obstacle.aiRampR.visible = isRampR;
obstacle.jSign.visible = isJump && !collided;
obstacle.sSign.visible = isSlide && !collided;
obstacle.rlSign.visible = isRampL && !collided && !note.hit;
obstacle.rrSign.visible = isRampR && !collided && !note.hit;
if (obstacle.slideMoonWrap) {
var moonShow = isSlide && !collided && (!note.hit || (note.clearedAt != null && now - clearStart < 0.14));
obstacle.slideMoonWrap.visible = moonShow;
if (moonShow) {
var mClear = (note.hit && note.clearedAt != null) ? Math.max(0, Math.min(1, (now - clearStart) / 0.14)) : 0;
obstacle.slideMoonWrap.position.y = 0.62 + Math.sin(now * 3.4 + (note.id || 0)) * 0.05 + mClear * 0.42;
obstacle.slideMoonWrap.scale.setScalar(Math.max(0.01, (1 + 0.35 * Math.sin(mClear * Math.PI)) * (1 - mClear)));
if (obstacle.slideMoonToken) {
obstacle.slideMoonToken.rotation.y = Math.sin(now * 2.1 + (note.id || 0)) * 0.38;
obstacle.slideMoonToken.rotation.z = Math.sin(now * 1.4 + (note.id || 0)) * 0.08;
}
}
}
if (obstacle.jumpNeon) {
obstacle.jumpNeon.visible = isJump;
obstacle.jumpNeon.material.opacity = 0.72 + 0.22 * Math.sin(now * 7);
}
if (obstacle.slideNeon) {
obstacle.slideNeon.visible = isSlide;
obstacle.slideNeon.material.opacity = 0.72 + 0.22 * Math.sin(now * 7 + 1);
}
if (obstacle.rampLNeon) obstacle.rampLNeon.visible = isRampL;
if (obstacle.rampRNeon) obstacle.rampRNeon.visible = isRampR;
obstacle.groundGlow.material = isRampL ? obstacle.rampLGlowMat
: isRampR ? obstacle.rampRGlowMat
: isJump ? obstacle.jumpGlowMat
: obstacle.slideGlowMat;
obstacle.group.visible = true;
var crashAge = collided ? now - G.stumble.start : 0;
var kick = collided ? smoothstep(toon ? crashAge / .42 : (crashAge - .12) / .7) : 0;
var clearP = (!isRampL && !isRampR && note.hit && note.clearedAt != null) ? Math.max(0, Math.min(1, (now - clearStart) / 0.14)) : 0;
var clearEase = clearP * clearP * (3 - 2 * clearP);
obstacle.group.position.set(LANE_X[note.lane], (toon ? kick*.65 : 0) + clearEase * 0.48,
collided ? PLAYER_Z - .25 + kick * 4.3 : z);
obstacle.group.rotation.x = kick * (toon ? -2.2 : -.59);
obstacle.group.rotation.z = 0;
obstacle.group.scale.setScalar(Math.max(0.02, 1 - clearEase * 0.98));
} else {
var actionKey = note.type === "pickup" ? "pickup" : note.action;
var item = notePools[actionKey][noteCursor[actionKey]];
noteCursor[actionKey] += 1;
if (!item) continue;
item.group.visible = true;
item.group.position.set(note.offset || 0, (isPickup ? 0.88 : 1.06) + Math.sin(now * 2 + note.id) * 0.04, z);
var s = dt < 0 ? 0.82 : 1;
if(sucking){
var u=(now-note.collectedAt)/.32,eased=u*u*(3-2*u);
item.group.position.x+=(player.position.x-item.group.position.x)*eased;
item.group.position.y+=Math.sin(Math.PI*u)*.27+(player.position.y+.82-item.group.position.y)*eased;
item.group.position.z+=(PLAYER_Z-item.group.position.z)*eased;
s=(1+.33*Math.sin(u*Math.PI*1.8))*(1-eased);
}
item.group.scale.setScalar(s);
if (item.shade) {
item.shade.position.y = (.02 - item.group.position.y) / s;
item.shade.visible = !lowQuality;
}
if (item.spin) {
item.mesh.rotation.x = .26;
item.mesh.rotation.z = Math.sin(now * 2.1 + note.id) * .28;
item.mesh.rotation.y=now*2.1+note.id*.65;
} else if (item.moonToken) {
item.moonToken.rotation.y = Math.sin(now * 1.3 + note.id) * 0.38;
item.moonToken.rotation.z = Math.sin(now * 0.9 + note.id) * 0.08;
} else {
item.mesh.rotation.z = Math.sin(now * 1.1 + note.id) * 0.1;
}
var starBatch = starBatches[actionKey];
if (starBatch) {
item.group.updateMatrixWorld(true);
starBatch.setMatrixAt(starBatch.count++, item.mesh.matrixWorld);
starBatch.instanceMatrix.needsUpdate = true;
item.shade.visible = !lowQuality && dt < .55;
}
if (item.halo) {
var fade = dt < 0 ? Math.max(0, 1 + dt / 0.22) : 1;
item.halo.visible = !lowQuality && (!starBatch || dt < .65);
item.halo.material.opacity = (0.23 + 0.08 * Math.sin(now * 4 + note.id)) * fade;
}
}
}
for (var pk in notePools) {
if (!notePools.hasOwnProperty(pk)) continue;
var pool = notePools[pk];
for (var j = noteCursor[pk] || 0; j < pool.length; j += 1) {
pool[j].group.visible = false;
}
}
for (var k = obstacleIndex; k < obstacles.length; k += 1) obstacles[k].group.visible = false;
for (var b = boostIndex; b < boostPool.length; b += 1) boostPool[b].group.visible = false;
for (var hh = holdIndex; hh < holdPool.length; hh += 1) holdPool[hh].group.visible = false;
if (trackScroller) trackScroller.position.z = scrolled % 2.6;
}
function updatePulses(dt) {
if (pulseBatch) {
pulseBatch.count=0;
var alpha=pulseBatch.geometry.attributes.ringLife;
pulseSlots.forEach(function(p){
p.life=Math.max(0,p.life-dt);if (!p.life) return;
var instance=pulseBatch.count++, life=p.life/.38;
pipeTransform.position.set(p.x,.08,p.z);pipeTransform.scale.setScalar(1+4*(1-life));pipeTransform.updateMatrix();
pulseBatch.setMatrixAt(instance,pipeTransform.matrix);pulseBatch.setColorAt(instance,p.tone);alpha.setX(instance,life);
});
pulseBatch.visible=pulseBatch.count>0;
if (pulseBatch.visible) {pulseBatch.instanceMatrix.needsUpdate=true;pulseBatch.instanceColor.needsUpdate=true;alpha.needsUpdate=true;}
return;
}
for (var i = pulses.length - 1; i >= 0; i -= 1) {
var p = pulses[i];
p.life -= dt;
var progress = 1 - p.life / p.max;
p.mesh.scale.setScalar(1 + progress * 4);
p.mesh.material.opacity = Math.max(0, 1 - progress);
if (p.life <= 0) {
scene.remove(p.mesh);
p.mesh.geometry.dispose();
p.mesh.material.dispose();
pulses.splice(i, 1);
}
}
}
function updateCamera(G, nowSec, dt) {
if (!camera || !cameraTarget) return;
var shake = G.shake || 0;
var px = 0.30;
var py = 2.56;
var pz = 7.55;
var lx = 0.05;
var ly = 0.30;
var lz = -7.5;
if (stage2) {
px = .06; py = 2.85; pz = 8.10; lx = .04; ly = .48; lz = -6.6;
if (G.screen === "shop") {
var cosP = Math.cos(shopPitch);
var sinP = Math.sin(shopPitch);
var stageCenterNorm = 0.34;
var usableRatio = 0.44;
var stageEl = document.getElementById("shopStageArea");
if (stageEl && canvas) {
var sRect = stageEl.getBoundingClientRect();
var cRect = canvas.getBoundingClientRect();
if (cRect.height > 100 && sRect.height > 40) {
var hintEl = stageEl.querySelector(".shop-stage-hint");
var hRect = hintEl ? hintEl.getBoundingClientRect() : null;
var usableBottom = (hRect && hRect.height > 0) ? (hRect.top - 4) : (sRect.bottom - 32);
var usableTop = sRect.top + 4;
var usableH = Math.max(40, usableBottom - usableTop);
usableRatio = usableH / cRect.height;
var usableCenterY = usableTop + usableH * 0.5 - cRect.top;
stageCenterNorm = Math.max(0.18, Math.min(0.46, usableCenterY / cRect.height));
}
}
var tightScale = usableRatio < 0.34 ? Math.min(1.48, 0.34 / Math.max(0.18, usableRatio)) : 1.0;
var effDist = shopDist * tightScale;
var halfH = effDist * Math.tan(THREE.MathUtils.degToRad((camera.fov || 42) * 0.5));
var screenShift = halfH * (1 - 2 * stageCenterNorm);
px = 0.0;
py = Math.max(0.28, shopFocusY + effDist * sinP);
pz = PLAYER_Z + effDist * cosP;
lx = 0.0;
ly = shopFocusY - screenShift * cosP;
lz = PLAYER_Z + screenShift * sinP;
} else if (G.screen === "lobby" || G.screen === "levels") {
px = .24 + Math.sin(nowSec * .54) * .20;
py = 1.87; pz = 6.55; lx = .02; ly = .85; lz = 1.55;
} else if (G.introAt != null) {
var step = smoothstep((G.introElapsed - .87) / 1.10);
px = .65 * (1 - step) + px * step;
py = 1.85 * (1 - step) + py * step;
pz = 6.85 * (1 - step) + pz * step;
lx = player.position.x*(1-step)+.04*step;
ly = .95 * (1 - step) + ly * step;
lz = player.position.z*(1-step)+lz*step;
} else if (G.finishAt != null) {
var onward = G.autoSegue && G.lives > 0;
var finishDur = onward ? 830 : 900;
var finishP = Math.max(0, Math.min(1, (performance.now() - G.finishAt) / finishDur));
if (onward) {
var arc = Math.sin(finishP * Math.PI);
var segOrbit = 0.88 * arc;
var segRadius = (pz - PLAYER_Z) - 1.15 * arc;
px = Math.sin(segOrbit) * segRadius;
py += .25 * arc;
pz = PLAYER_Z + Math.cos(segOrbit) * segRadius;
lx = player.position.x * .3;
ly += .42 * arc;
lz = lz * (1 - arc * .72) + PLAYER_Z * (arc * .72);
} else {
var settle = smoothstep(finishP);
var fOrbit = .23 * settle;
var fRadius = (pz - PLAYER_Z) * (1 - settle) + 3.55 * settle;
px = px * (1 - settle) + Math.sin(fOrbit) * fRadius;
py = py * (1 - settle) + 1.58 * settle;
pz = PLAYER_Z + Math.cos(fOrbit) * fRadius;
lx = lx * (1 - settle) + player.position.x * .4 * settle;
ly = ly * (1 - settle) + .92 * settle;
lz = lz * (1 - settle) + (PLAYER_Z + .12) * settle;
}
} else if (G.screen === "result") {
var resOrbit = .23 + Math.sin(nowSec * .55) * .04;
var resRadius = 3.45;
px = Math.sin(resOrbit) * resRadius;
py = 1.56;
pz = PLAYER_Z + Math.cos(resOrbit) * resRadius;
lx = 0;
ly = .12;
lz = PLAYER_Z + .10;
} else {
px += player.position.x * .20;
lx += player.position.x * .16;
pz += Math.max(0, pace - 1) * .53;
if(G.activeHold && G.activeHold.action==="jump"){py+=.30;pz+=.40;ly+=.50;}
if(G.activeHold && G.activeHold.action==="slide"){py=1.32;pz=5.85;ly=.61;}
if (landingAge !== null && landingAge < .30) py -= .14 * Math.sin(Math.PI * landingAge / .30);
var camT = visualSongTime(G);
if (toon && G.drop && G.drop.landed) py-=.14*Math.sin(Math.PI*smoothstep((camT-G.drop.time-.26)/.14));
if (G.stumble) {
var impact = camT - G.stumble.start;
py -= .22 * Math.sin(Math.PI * smoothstep(impact / .78));
px += Math.sin(impact * 37) * Math.max(0, .13 - impact * .20);
}
}
} else if (G.screen === "lobby") {
px = 0.3 + Math.sin(nowSec * 0.5) * 0.15;
py = 2.6 + Math.sin(nowSec * 0.9) * 0.06;
pz = 9.4;
ly = 1.05;
lz = 1.55;
} else if (intro.active) {
if (intro.p < 0.55) {
var q = easeOutCubic(intro.p / 0.55);
px = 4.2 - q * 3.6;
py = 3.1 - q * 1.1;
pz = 14.8 - q * 7.4;
ly = 1.1;
lz = 2.0;
} else {
var q2 = smoothstep((intro.p - 0.55) / 0.45);
px = 0.6 * (1 - q2);
py = 2.0 + q2 * 2.0;
pz = 7.4 + q2 * 2.2;
ly = 1.1 - q2 * 0.55;
lz = 2.0 - q2 * 9.5;
}
} else {
var sprintJitter = sprintOn ? 0.045 : 0;
px += player.position.x * 0.29 + (Math.random() - 0.5) * (shake * 0.18 + sprintJitter);
py += (Math.random() - 0.5) * (shake * 0.12 + sprintJitter * 0.6);
if (landingAge !== null && landingAge < .26) py -= .12 * Math.sin(Math.PI * landingAge / .26);
if (G.stumble) {
var shakeAge = visualSongTime(G) - G.stumble.start;
py -= .17 * Math.sin(Math.PI * smoothstep(shakeAge / .48));
pz += .20 * (1 - smoothstep(shakeAge / .45));
}
pz += Math.max(0, pace - 1) * .65;
lx += player.position.x * 0.14;
}
if (gestures) {
var inside = pipeInView && G.running ? 1 : 0;
pipeCameraMix += (inside - pipeCameraMix) * (1 - Math.exp(-22 * dt));
py += (1.05 - py) * pipeCameraMix;
pz += (4.8 - pz) * pipeCameraMix;
ly += (.60 - ly) * pipeCameraMix;
}
var onZip = G.zip && G.screen === "game" && !G.dead && G.activeHold === G.zip.note;
zipCameraMix += (Number(!!onZip) - zipCameraMix) * (1 - Math.exp(-(onZip ? 9 : 24) * dt));
var orbit = .68 * zipCameraMix;
var radius=pz-PLAYER_Z+(3.85-(pz-PLAYER_Z))*zipCameraMix;
px=px*(1-zipCameraMix)+Math.sin(orbit)*radius;
py+=(1.45-py)*zipCameraMix;
pz=PLAYER_Z+Math.cos(orbit)*radius;
var lookAhead=(lz-PLAYER_Z)*(1-zipCameraMix);
lx=lx*(1-zipCameraMix)+Math.sin(orbit)*lookAhead;
lz=PLAYER_Z+Math.cos(orbit)*lookAhead+.11*zipCameraMix;
ly+=(1.62-ly)*zipCameraMix;
var rushActive = !!(G.rush && G.screen === "game" && G.running && !G.dead && !G.activeHold && !G.stumble && !onZip &&
G.songTime >= G.rush.start && G.songTime < G.rush.start + G.rush.duration);
var rushMix = 0, rushPush = 0, rushSide = 1;
if (rushActive) {
var rAge = G.songTime - G.rush.start;
var rDur = G.rush.duration || 0.92;
var rIn = easeOutCubic(Math.min(1, rAge / 0.16));
var rOut = rAge > rDur - 0.28 ? 1 - smoothstep((rAge - (rDur - 0.28)) / 0.28) : 1;
rushMix = rIn * rOut;
rushPush = smoothstep((rAge - 0.12) / Math.max(0.2, rDur - 0.36));
rushSide = G.rush.side || 1;
if (!G.rush.fx && !lowQuality) {
G.rush.fx = true;
spawnSparks(0x00f0ff, 1, player.position.x, PLAYER_Z - 0.2, 10, 0.9);
spawnSparks(0xff2ea6, 1, player.position.x, PLAYER_Z + 0.1, 8, 0.7);
}
}
rushCameraMix = rushMix;
if (rushMix > 0.001) {
var rOrbit = rushSide * .74 * rushMix;
var rRadius = (pz - PLAYER_Z) * (1 - rushMix) + (3.12 - 0.36 * rushPush) * rushMix;
px = px * (1 - rushMix) + (player.position.x * 0.45 + Math.sin(rOrbit) * rRadius) * rushMix;
py += (1.16 - 0.06 * rushPush - py) * rushMix;
pz = PLAYER_Z + Math.cos(rOrbit) * rRadius;
var rAhead = (lz - PLAYER_Z) * (1 - rushMix);
lx = lx * (1 - rushMix) + (player.position.x * 0.55 + Math.sin(rOrbit) * rAhead) * rushMix;
ly += (0.94 - ly) * rushMix;
lz = PLAYER_Z + Math.cos(rOrbit) * rAhead - 0.08 * rushMix;
camera.up.set(rushSide * 0.085 * rushMix, 1, 0).normalize();
} else {
camera.up.set(0, 1, 0);
}
camera.position.set(px, py, pz);
cameraTarget.set(lx, ly, lz);
camera.lookAt(cameraTarget);
}
function render(G, dt) {
if (!isEnabled()) return;
var nextTier = G.screen === "shop" ? 2
: (G.screen !== "game" || G.introAt != null || G.dead || (G.screen === "result")) ? 1 : 0;
if (detailTier !== nextTier) {
detailTier = nextTier;
resize();
}
var deathSlow = !!(G.screen === "game" && G.dead && G.deathReview && !G.deathReview.frozen);
var frozen = (G.screen === "game" && ((G.dead && !deathSlow) || (G.finishing && !G.win))) ||
(G.screen === "result" && !G.win);
var now = global.performance && global.performance.now ? global.performance.now() : Date.now();
if (stage1) {
frameInterval = stage1.dual && ((G.running && !G.paused) || deathSlow) && !frozen && !lowQuality ? 1 / 60 : 1 / 30;
if (now < nextFrameAt - 1) return;
nextFrameAt = Math.max(nextFrameAt + frameInterval * 1000, now + 1);
if (!lastRender) nextFrameAt = now + frameInterval * 1000;
} else if (now - lastRender < frameInterval * 1000) return;
dt = lastRender ? Math.min(.07, (now - lastRender) / 1000) : (dt || .033);
lastRender = now;
if (frozen) {
renderer.render(scene, camera);
return;
}
if (deathSlow) dt *= 0.28;
clockTime += dt;
if (intro.active) {
intro.p = Math.min(1, (now - intro.start) / (intro.duration * 1000));
if (intro.p >= 1) intro.active = false;
}
if (worldRun !== G.runSeq || G.screen !== "game" && G.screen !== "result") {
zipCameraMix = pipeCameraMix = rushCameraMix = fovBurst = 0;
lastSongTime = 0;
if (G.screen !== "result" && !(G.continuous && G.screen === "game")) { scrolled = 0; pace = 1; }
if (worldRun !== G.runSeq) {
if (neonGateGroup && G.screen === "game") {
neonGateGroup.visible = !G.continuous;
neonGateGroup.position.z = 0;
}
npcStars.forEach(function (star) { star.cycle = -1; });
npcs.forEach(function (npc) { npc.pickups = 0; npc.nextStar = null; npc.lastPickupAt = -10; });
}
worldRun = G.runSeq;
}
var songT = visualSongTime(G);
pace=G.race?G.race.v/9:1;
if ((G.screen === "game" || G.screen === "result") && G.race) scrolled = G.race.s;
lastSongTime=songT;
if (G.finishAt != null && stage1.dual) scrolled += dt * SPEED;
if (roadMaterial) roadMaterial.map.offset.y = scrolled / 5;
if (updateCity) updateCity(scrolled, lowQuality);
if (tunnel) pipeInView=tunnel.update(G,lowQuality);
var inShop = G.screen === "shop";
if (shopStageGroup) {
shopStageGroup.visible = inShop;
if (inShop) {
if (shopTurntable) shopTurntable.rotation.y = shopYaw;
if (shopHaloRing) {
var hasShineTier = !!(playerWardrobe && playerWardrobe.hasShine());
var activeTheme = playerWardrobe && playerWardrobe.getActiveTheme ? playerWardrobe.getActiveTheme() : null;
if (hasShineTier) shopHaloRing.material.color.setHex(0xb084ff);
else if (activeTheme && activeTheme.accentInt) shopHaloRing.material.color.setHex(activeTheme.accentInt);
else shopHaloRing.material.color.setHex(0x5fe3ff);
shopHaloRing.material.opacity = hasShineTier ? (0.68 + 0.14 * Math.sin(clockTime * 3.2)) : (activeTheme ? 0.64 : 0.54);
}
}
}
npcs.forEach(function (npc) {
npc.group.visible = !inShop;
if (npc.shadow) npc.shadow.visible = !inShop && !lowQuality;
});
if (hitRing) hitRing.visible = !inShop;
if (playerPad) playerPad.visible = !inShop;
if (trackScroller) trackScroller.visible = !inShop;
regionGuides.forEach(function (guide) { guide.band.visible = !inShop; });
updatePlayer(dt, G);
if (playerWardrobe) {
playerWardrobe.update(clockTime);
var rainbowSkates = playerWardrobe.hasRainbowSkates();
var anyShine = playerWardrobe.hasShine();
var trailPalette = playerWardrobe.getTrailPalette ? playerWardrobe.getTrailPalette() : null;
var hasThemedSkates = !!(wardrobeRequested && wardrobeRequested.skates && trailPalette);
if (!lowQuality && (rainbowSkates || anyShine || hasThemedSkates)) {
rainbowSparkTimer += dt;
var isRacing = G.screen === "game" && G.running && !G.paused && !G.dead;
var interval = isRacing
? (rainbowSkates ? 0.045 : anyShine ? 0.08 : 0.10)
: (inShop ? (anyShine ? 0.11 : 0.22) : 0.26);
if (rainbowSparkTimer >= interval) {
rainbowSparkTimer = 0;
var palette = trailPalette || [0xff62d8, 0xffe65c, 0x56f5c8, 0x66c2ff, 0xc37cff];
var col = palette[Math.floor(clockTime * 7) % palette.length];
if (isRacing) {
var sideOff = (Math.random() - 0.5) * 0.34;
spawnSparks(col, 1, player.position.x + sideOff, PLAYER_Z + 0.18, rainbowSkates ? 3 : 2, airHeight + 0.12);
} else if (inShop) {
var ang = clockTime * 2.2 + Math.random() * 1.4;
var rad = 0.65 + Math.random() * 0.35;
spawnSparks(col, 1, Math.cos(ang) * rad, PLAYER_Z + Math.sin(ang) * rad, anyShine ? 2 : 1, 0.2 + Math.random() * 0.95);
}
}
}
}
if (updateTrails && !lowQuality) updateTrails(player,G.running && !G.paused && !G.dead,Math.max(0,Math.min(1,(pace-1)/.30)),skateContacts,turnAge,!!(boostOn || sprintOn));
updateNotes(G);
if (fovBurst > 0) fovBurst = Math.max(0, fovBurst - dt);
var targetFov = inShop ? 42 : ((stage2 && (G.screen === "lobby" || G.screen === "levels") ? 50 : 53) + Math.min(8,26.67*Math.max(0,pace-1))+(G.activeHold?(G.activeHold.action==="jump"?3:6):0)+2*(fovBurst/.42)+10*rushCameraMix);
if (Math.abs(camera.fov - targetFov) > 0.02) {
camera.fov = targetFov;
camera.updateProjectionMatrix();
}
updateGate(G, dt);
updateFinishGate(G);
updateSpeedLines(G);
updateNpcStars(G);
if (stage2) batchNpcStars();
updatePulses(dt);
updateSparks(dt);
updateCamera(G, now / 1000, dt);
insetMistakeBadges();
if (stage2) {
inputZone = "";
if (G.running && G.notes) {
for (var beatIndex = 0; beatIndex < G.notes.length; beatIndex += 1) {
var next = G.notes[beatIndex];
var remaining = next.time + (Platform.state.settings.offset || 0) / 1000 - G.songTime;
if (!next.action || next.hit || next.missed || remaining < -(next.judgeWindow || .25)) continue;
if (remaining < .48) inputZone = next.action === "left" || next.action === "right" ? next.action : "center";
break;
}
}
}
regionGuides.forEach(function (guide) {
var opacity = G.tutorialZone === guide.zone && G.screen === "game" ? .26 : .07;
if (stage2) opacity = inputZone === guide.zone ? .38 : G.tutorialZone === guide.zone ? .26 : .08;
guide.band.material.opacity += (opacity - guide.band.material.opacity) * Math.min(1, dt * 10);
});
updateAtmosphere(G, now);
if (hitRing) {
var pulse = ArcadeLights.pulseFor(G.level || LEVELS[0], songT);
ArcadeLights.beat.value = pulse;
var brightness = .77 + .23*pulse + .16*skyMix;
edgeLights.material.color.setScalar(brightness);
if (gateTrim) gateTrim.material.color.setScalar(brightness);
if (finishTrim) finishTrim.material.color.setScalar(brightness);
var ts = G.timingState || "";
hitRing.material.color.setHex(ts === "sweet" ? 0x3cff9f : ts === "good" ? 0xffd45c : 0x9deadf);
hitRing.material.opacity = ts === "sweet" ? 0.68 : ts === "good" ? 0.48 : (0.18 + pulse * 0.18 + (sprintOn ? 0.1 : 0));
hitRing.scale.set(ts === "sweet" ? 1.04 : 0.92, (ts === "sweet" ? 0.52 : 0.45) + pulse * .04, 1);
}
canvas.dataset.pace = pace.toFixed(2);
canvas.dataset.npcPickups = npcs.map(function (npc) { return npc.pickups; }).join(",");
var releasedInAir = G.holdFailure && G.holdFailure.live && G.holdFailure.action === "jump" &&
songT < G.holdFailure.time + .36;
var sliding = G.running && ((G.activeHold && G.activeHold.action === "slide") ||
(G.actionAnim && G.actionAnim.type === "slide"));
canvas.dataset.motion = G.stumble ? "stumble" : airHeight > .05 ? (releasedInAir ? "drop" : "air") :
landingAge !== null && landingAge < .36 ? "land" : gestures && sliding ? (pipeInView ? "pipe" : "slide") : "skate";
renderer.render(scene, camera);
frameCount += 1;
lastFrameAt = now;
}
function getStats() {
return {
available: available,
enabled: enabled,
frames: frameCount,
lastFrameAt: lastFrameAt,
triangles: renderer && renderer.info ? renderer.info.render.triangles : 0,
calls: renderer && renderer.info ? renderer.info.render.calls : 0,
hasModel: !!loadedRunner,
hasRig: !!updateSkater,
jacket: Object.assign({requested: jacketRequested, visible: false, skinned: false,
sharesSkeleton: false, vertices: 0, triangles: 0, source: null},
playerWardrobe ? playerWardrobe.jacketStatus() : (playerJacket ? playerJacket.status() : {})),
wardrobe: playerWardrobe ? playerWardrobe.getLoadout() : wardrobeRequested,
wardrobeLoaded: playerWardrobe ? playerWardrobe.loadedIds() : [],
shopStageReady: !!(shopStageGroup && shopStageGroup.userData.loaded),
shopYaw: shopYaw,
shopPitch: shopPitch,
shopDist: shopDist,
shopFocusY: shopFocusY,
shopActiveTheme: (playerWardrobe && playerWardrobe.getActiveTheme && playerWardrobe.getActiveTheme()) ? playerWardrobe.getActiveTheme().id : "",
pixelRatio: renderer ? renderer.getPixelRatio() : 0,
gateVisible: !!(neonGateGroup && neonGateGroup.visible && neonGateGroup.children.length),
sparks: sparkLife.filter(function (life) { return life > 0; }).length,
gpuGeometries: renderer ? renderer.info.memory.geometries : 0,
gpuTextures: renderer ? renderer.info.memory.textures : 0,
cameraX: camera ? camera.position.x : 0,
cameraFov: camera ? camera.fov : 0,
playerX: player ? player.position.x : 0,
playerZ: player ? player.position.z : PLAYER_Z,
airHeight: airHeight,
hitRingHex: hitRing ? hitRing.material.color.getHex() : 0,
zoneCue: inputZone,
pipe: pipeMetrics,
pipeVisible: !!(pipeBatch && pipeBatch.visible),
turnAge: turnAge,
skates: skateContacts ? skateContacts.map(function (contact) {
return [contact.point.x, contact.point.y, contact.point.z];
}) : [],
yaw: player ? player.rotation.y : 0,
hipHeight: loadedRunner ? loadedRunner.position.y : 0,
motion: canvas && canvas.dataset.motion
};
}
global.Game3D = {
init: init,
resize: resize,
setLowQuality: setLowQuality,
setEnabled: setEnabled,
isEnabled: isEnabled,
isAvailable: isAvailable,
render: render,
pulse: pulse,
setOutfit: setOutfit,
setJacket: setJacket,
setWardrobe: setWardrobe,
setShopYaw: setShopYaw,
addShopYaw: addShopYaw,
addShopOrbit: addShopOrbit,
addShopZoom: addShopZoom,
setShopView: setShopView,
setShopFocusSlot: setShopFocusSlot,
triggerShopCelebrate: triggerShopCelebrate,
startIntro: startIntro,
burst: burst,
setBoost: setBoost,
setSprint: setSprint,
rampLaunch: rampLaunch,
landImpact: spawnLandingDust,
clearIncident: clearIncident,
getStats: getStats
};
})(window);
