(function (global) {
"use strict";
var THREE = global.THREE;
var toon = global.Stage1 && global.Stage1.toonV4;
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
function roadMaterial() {
var random = seeded(41);
var map = texture(512, 256, function (g) {
g.fillStyle = toon ? "#526791" : "#626f91";
g.fillRect(0, 0, 512, 256);
for (var i = 0; i < (toon ? 240 : 3600); i += 1) {
g.fillStyle = toon ? "rgba(202,218,255,.035)" : i % 2 ? "rgba(213,229,255,.08)" : "rgba(9,25,61,.10)";
g.fillRect(random() * 512, random() * 256, 0.5 + random(), 2 + random() * 24);
}
var sheen = g.createLinearGradient(0, 0, 512, 0);
sheen.addColorStop(0, "rgba(119,215,255,.4)");
sheen.addColorStop(.11, "rgba(102,183,253,.06)");
sheen.addColorStop(.3, "rgba(255,223,207,.09)");
sheen.addColorStop(.52, "rgba(137,152,213,.02)");
sheen.addColorStop(.84, "rgba(242,171,151,.13)");
sheen.addColorStop(1, "rgba(119,215,255,.4)");
g.fillStyle = sheen;
g.fillRect(0, 0, 512, 256);
});
map.wrapT = THREE.RepeatWrapping;
map.repeat.y = 24;
map.anisotropy = 4;
return new THREE.MeshBasicMaterial({ map: map });
}
function glassMaterial() {
var map = texture(512, 128, function (g) {
g.fillStyle = "#2e4c71";
g.fillRect(0, 0, 512, 128);
for (var i = 0; i < 16; i += 1) {
var x = i * 32 + 2;
var glow = g.createLinearGradient(x, 4, x + 26, 124);
glow.addColorStop(0, i % 4 === 1 ? "#ba9af0" : (toon ? "#B9E9FF" : "#a5def7"));
glow.addColorStop(.55, i % 4 === 1 ? "#716aa0" : (toon ? "#587BB4" : "#537eae"));
glow.addColorStop(1, i % 5 === 0 ? "#ffc895" : "#384f7b");
g.fillStyle = glow;
g.fillRect(x, 4, 28, 120);
g.fillStyle = "rgba(235,250,255,.40)";
g.fillRect(x, 8, 26, 2);
g.fillStyle = "rgba(231,246,255,.22)";
g.fillRect(x + 2, 14, 3, 50);
}
});
return new THREE.MeshBasicMaterial({ map: map });
}
global.ArcadeLights = {
dusk: {value: 0}, beat: {value: 0},
mixFor: function (game, now) {
if (game.screen !== "game" && game.screen !== "result") return 0;
var courseDusk = [0, 0.48, 0.76, 1];
var index = game.levelIndex || 0;
if (!game.autoSegue || index !== 0 || game.finishAt == null || game.lives <= 0) {
return courseDusk[index] || 0;
}
var transition = ((game.finishHiddenAt || now) - game.finishAt) / 700;
return courseDusk[1] * Math.min(1, Math.max(0, transition));
},
pulseFor: function (course, time) {
var phase = (time - course.beatOffset) * course.bpm / 60;
return Math.pow(.5 + .5 * Math.cos(phase * Math.PI * 2), 3);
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
shader.fragmentShader = "uniform float dusk;\n" + shader.fragmentShader.replace("#include <map_fragment>",
"#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.072,.54,1.), .42*smoothstep(.49,.92,vUv.y));\nvec3 evening=mix(vec3(1.,.503,.254),vec3(.392,.048,.328),smoothstep(.22,.52,vUv.y)); evening=mix(evening,vec3(.017,.010,.138),smoothstep(.52,.88,vUv.y)); float luma=dot(diffuseColor.rgb,vec3(.213,.715,.072)); vec3 cityDusk=evening*(.36+1.2*luma)+.24*diffuseColor.rgb*vec3(1.,.58,.75); cityDusk=mix(cityDusk,vec3(.48*cityDusk.r,.64*cityDusk.g,1.26*cityDusk.b+.08*luma),smoothstep(.82,1.,dusk)); diffuseColor.rgb=mix(diffuseColor.rgb,cityDusk,dusk);");
};
var staticStrips = [];
function strip(geometry, surface, x, y, z) {
if (toon) staticStrips.push([geometry.translate(x, y, z), surface.color]);
else mesh(city, geometry, surface, x, y, z);
}
var silver = material(0xb5cde0);
var cream = material(0xeaf2f7);
var dark = material(0x364f77);
var warm = material(0xffc56c);
var cyan = material(0x82ebff);
var violet = material(0xa68feb);
var glass = glassMaterial();
var turf = material(0x557f90);
var leaf = material(0xa0ba84);
var blooms = [material(toon ? 0xf69cc7 : 0xe3a0cb), material(0xf9bdcf), material(toon ? 0xffd5e4 : 0xffd5dc)];
var blossomGeometry = new THREE.IcosahedronGeometry(.31, 1);
var stem = material(0x87768a);
[-1, 1].forEach(function (side) {
var x = side * 3.25;
strip(new THREE.BoxGeometry(.34, .32, 112), dark, x, -.02, -42);
strip(new THREE.BoxGeometry(.20, .08, 112), cyan, x - side * .12, .14, -42);
strip(new THREE.BoxGeometry(.1, .08, 112), cream, x, .91, -42);
var railing = new THREE.MeshBasicMaterial({
color: 0x8bd7ff, transparent: true, opacity: .21, depthWrite: false, side: THREE.DoubleSide
});
mesh(city, new THREE.BoxGeometry(.05, .68, 112), railing, x, .55, -42);
strip(new THREE.BoxGeometry(2.7, .28, 110), silver, side * 4.47, -.19, -42);
});
var posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.075, .83, .07), cream, 78);
var dummy = new THREE.Object3D();
for (var i = 0; i < 78; i += 1) {
dummy.position.set(i % 2 ? -3.25 : 3.25, .50, 11 - Math.floor(i / 2) * 2.5);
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
var treeUnit = new THREE.CylinderGeometry(.044, .071, 1, 7);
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
bucket = {geo: geometry, material: surface, detail: !!detail, pieces: []};
batches.push(bucket);
}
var matrix = new THREE.Matrix4().makeScale(width, height, depth);
matrix.setPosition(x, y, z);
bucket.pieces.push({parent: parent, matrix: matrix});
}
[-1, 1].forEach(function (side) {
for (var n = 0; n < 5; n += 1) {
var x = side * (7.1 + n * .33);
var z = (side < 0 ? -4 : -10) - 14 * n;
var block = new THREE.Group();
block.position.z = z;
city.add(block);
blocks.push({group: block, z: z});
var round = (n + (side === 1 ? 1 : 0)) % 3 !== 2;
var radius = round ? 3.05 : 2.62;
var height = 2.05 + ((n + 1) % 3) * .36;
var floors = 1 + ((n * 2 + (side === 1 ? 2 : 1)) % 3);
for (var floor = 0; floor < floors; floor += 1) {
var y = .28 + floor * (height + .17);
piece(block, round ? curvedWall : boxUnit, glass, x, y + height / 2, 0,
round ? radius : radius * 2, height, round ? radius : 4.9);
piece(block, round ? curvedRoof : boxUnit, floor ? cream : warm, x, y + height, 0,
round ? radius + .17 : radius * 2 + .3, .19, round ? radius + .17 : 5.2);
}
var planterX = side * 4.31;
piece(block, boxUnit, turf, planterX, .11, 3.5, .94, .24, 2.8, true);
piece(block, boxUnit, leaf, planterX, .24, 3.5, .83, .02, 2.67, true);
var treeZ = side < 0 ? 4.7 : 3.1;
piece(block, treeUnit, stem, planterX, .87, treeZ, 1, 1.55, 1, true);
for (var bunch = 0; bunch < 7; bunch += 1) {
var angle = bunch * 2.39996;
piece(block, blossomGeometry, blooms[bunch % 3],
planterX + Math.cos(angle) * .44, 1.77 + (bunch % 3) * .16, treeZ + Math.sin(angle) * .43,
1.25, 1, 1.35, true);
}
}
});
var record = new THREE.Group();
record.rotation.x = Math.PI / 2;
record.position.set(-5.1, 2.97, 2.62);
blocks[0].group.add(record);
mesh(record, new THREE.CylinderGeometry(.84, .84, .12, 32), violet, 0, 0, 0);
mesh(record, new THREE.CylinderGeometry(.73, .73, .15, 32), dark, 0, .05, 0);
mesh(record, new THREE.CylinderGeometry(.27, .27, .16, 24), warm, 0, .08, 0);
mesh(record, new THREE.CylinderGeometry(.05, .05, .165, 12), dark, 0, .09, 0);
strip(new THREE.BoxGeometry(2.1, .34, 78), silver, 6.5, 6.0, -43);
strip(new THREE.BoxGeometry(.08, .09, 78), cyan, 5.47, 6.18, -43);
if (toon) {
var merged = new THREE.Mesh(ToonV4.merge(staticStrips), new THREE.MeshBasicMaterial({ vertexColors: true }));
merged.name = "Ten static guideway strips";
merged.material.onBeforeCompile = function (shader) {
shader.uniforms.arcadeBeat = ArcadeLights.beat;
shader.uniforms.arcadeDusk = ArcadeLights.dusk;
shader.vertexShader = "uniform float arcadeBeat, arcadeDusk;\n" + shader.vertexShader.replace(
"#include <color_vertex>", "#include <color_vertex>\nif (abs(abs(position.x)-3.13)<.104 && abs(position.y-.14)<.045) vColor *= 1.+.48*arcadeBeat+.16*arcadeDusk;");
};
city.add(merged);
}
for (var pillar = 0; pillar < 5; pillar += 1) {
piece(city, boxUnit, cream, 6.5, 2.9, -10 - pillar * 15, .44, 6, .65);
}
var tram = new THREE.Group();
city.add(tram);
mesh(tram, new THREE.BoxGeometry(1.45, .82, 4.1), cream, 0, .4, 0);
mesh(tram, new THREE.BoxGeometry(1.48, .33, 3.65), glass, 0, .53, 0);
mesh(tram, new THREE.BoxGeometry(1.5, .095, 4.08), cyan, 0, .22, 0);
batches.forEach(function (batch) {
batch.mesh = new THREE.InstancedMesh(batch.geo, batch.material, batch.pieces.length);
batch.mesh.frustumCulled = false;
batch.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
city.add(batch.mesh);
});
var instance = new THREE.Matrix4();
return function (distance, low) {
tram.position.set(6.5, 6.20, -10 - (distance * .27) % 63);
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
grad.addColorStop(0, "rgba(192,251,255,.86)");
grad.addColorStop(1, "rgba(59,195,255,0)");
g.fillStyle = grad;
g.fillRect(5, 0, 6, 64);
});
var strip = mesh(scene, new THREE.PlaneGeometry(.19, 1.55), new THREE.MeshBasicMaterial({
map: map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending
}), side * .22, .018, playerZ + .82);
strip.rotation.x = -Math.PI / 2;
strips.push(strip);
});
var tracks=strips.map(function(strip,i){
var geo=new THREE.BufferGeometry(),positions=new Float32Array(96*6),indices=[];
for(var j=0;j<95;j++)indices.push(j*2,j*2+1,j*2+2,j*2+1,j*2+3,j*2+2);
geo.setIndex(indices);
geo.setAttribute("position",new THREE.BufferAttribute(positions,3));
var trail=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:i?0xff36b1:0x4bffff,side:THREE.DoubleSide,depthWrite:false}));
scene.add(trail);trail.frustumCulled=false;
return {trail:trail,count:0,last:-1};
});
return function (player,running,speed,contacts,turnAge) {
strips.forEach(function (strip, i) {
var contact=contacts && contacts[i],t=tracks[i];
t.trail.visible=turnAge>=0;
if(turnAge<0)t.count=0;
else if(contact && turnAge!==t.last){
var a=t.trail.geometry.attributes.position,slot=Math.min(95,t.count);
if(t.count===96)a.array.copyWithin(0,6);
a.setXYZ(slot*2,contact.point.x-.032,.039,contact.point.z);a.setXYZ(slot*2+1,contact.point.x+.032,.039,contact.point.z);
t.count=Math.min(96,t.count+1);t.last=turnAge;
t.trail.geometry.setDrawRange(0,Math.max(0,t.count-1)*6);a.needsUpdate=true;
}
strip.material.color.setHex(i?0xff75d0:0x66ffff);
strip.position.x = contact ? contact.point.x : player.position.x + (i ? .21 : -.21);
strip.position.z = (contact ? contact.point.z : playerZ) + .79;
var strength = contact ? contact.strength : 1;
strip.material.opacity = running && player.position.y < .10 ? (.48+.37*speed) * strength : 0;
strip.scale.y=1+1.5*speed;strip.position.z+=.775*1.5*speed;
});
};
}
global.PrototypeCity = { build: build, roadMaterial: roadMaterial, makeTrails: makeTrails };
})(window);
