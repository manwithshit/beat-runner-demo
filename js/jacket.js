(function (global) {
"use strict";
function decode(base64, ArrayType) {
var source = atob(base64);
var bytes = new Uint8Array(source.length);
for (var i = 0; i < source.length; i++) bytes[i] = source.charCodeAt(i);
return new ArrayType(bytes.buffer);
}
function create(model) {
var fit = global.JacketFit;
var body = null;
model.traverse(function (node) { if (!body && node.isSkinnedMesh) body = node; });
if (!body || !fit || !body.geometry.index || body.geometry.index.count !== fit.baseIndexCount) return null;
var THREE = global.THREE;
var rest = body.geometry;
var mesh = new THREE.BufferGeometry();
var packed = decode(fit.position, Int16Array);
var position = Float32Array.from(packed, function (value) { return value / 30000; });
var coordinates = decode(fit.sourceCoordinates, Uint8Array);
var surface = new Float32Array(coordinates.length);
for (var i = 0; i < coordinates.length; i++) {
var axis = i % 4;
var t = coordinates[i] / 255;
surface[i] = axis === 3 ? t : fit.sourceMin[axis] + t * (fit.sourceMax[axis] - fit.sourceMin[axis]);
}
mesh.setAttribute("position", new THREE.BufferAttribute(position, 3));
mesh.setAttribute("garmentSurface", new THREE.BufferAttribute(surface, 4));
mesh.setAttribute("skinIndex", new THREE.BufferAttribute(decode(fit.joints, Uint8Array), 4));
mesh.setAttribute("skinWeight", new THREE.BufferAttribute(decode(fit.weights, Uint8Array), 4, true));
mesh.setIndex(new THREE.BufferAttribute(decode(fit.index, Uint16Array), 1));
mesh.computeVertexNormals();
var covered = decode(fit.covered, Uint8Array);
var keep = [];
for (var t = 0; t < rest.index.count / 3; t++) {
if (covered[t >> 3] & (1 << (t & 7))) continue;
keep.push(rest.index.getX(t * 3), rest.index.getX(t * 3 + 1), rest.index.getX(t * 3 + 2));
}
var underJacket = new THREE.BufferGeometry();
Object.keys(rest.attributes).forEach(function (name) { underJacket.setAttribute(name, rest.attributes[name]); });
underJacket.setIndex(keep);
underJacket.boundingSphere = rest.boundingSphere;
var material = new THREE.MeshStandardMaterial({
skinning: true, color: 0xffffff, roughness: 0.9,
metalness: 0.01, side: THREE.DoubleSide
});
material.onBeforeCompile = function (shader) {
shader.vertexShader = "attribute vec4 garmentSurface; varying vec4 jacketSurface;\n" + shader.vertexShader;
shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>",
"#include <begin_vertex>\njacketSurface = garmentSurface;");
shader.fragmentShader = "varying vec4 jacketSurface;\n" + shader.fragmentShader;
shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", [
"#include <color_fragment>",
"float y = jacketSurface.y; float x = jacketSurface.x; float w = abs(jacketSurface.z);",
"float sleeve = smoothstep(.23,.27,jacketSurface.w);",
"vec3 ivory = vec3(.88,.82,.69), ice = vec3(.39,.67,.91), navy = vec3(.016,.029,.078);",
"vec3 fabric = mix(ivory, ice, sleeve);",
"float wrist = y - .42*(w-.40);",
"float rib = mix(1.-smoothstep(.222,.228,y), 1.-smoothstep(.155,.161,wrist), sleeve);",
"float atBand = mix(y-.15, wrist-.035, sleeve);",
"float stripes = 1.-smoothstep(.003,.005,min(abs(atBand-.022),abs(atBand-.047)));",
"float collar = smoothstep(.648,.658, y+.46*x) * (1.-smoothstep(.15,.19,w));",
"float collarStripes = 1.-smoothstep(.004,.007,min(abs(y+.46*x-.702),abs(y+.46*x-.733)));",
"fabric = mix(fabric,mix(navy,ivory,stripes),rib);",
"fabric = mix(fabric,mix(navy,ivory,collarStripes),collar);",
"if (jacketSurface.w>.92) fabric = vec3(.53,.51,.44);",
"else if (jacketSurface.w>.62) fabric = vec3(.68,.66,.59);",
"diffuseColor.rgb *= fabric;"
].join("\n"));
};
var jacket = new THREE.SkinnedMesh(mesh, material);
jacket.name = "FogWhiteVarsityJacket";
jacket.userData.wearable = true;
jacket.position.copy(body.position);
jacket.quaternion.copy(body.quaternion);
jacket.scale.copy(body.scale);
jacket.bindMode = body.bindMode;
jacket.bind(body.skeleton, body.bindMatrix);
jacket.frustumCulled = false;
jacket.visible = false;
body.parent.add(jacket);
return {
setVisible: function (on) {
jacket.visible = !!on;
body.geometry = on ? underJacket : rest;
},
status: function () {
return {visible: jacket.visible, skinned: jacket.isSkinnedMesh,
sharesSkeleton: jacket.skeleton === body.skeleton, vertices: mesh.attributes.position.count,
triangles: mesh.index.count / 3, source: "tripo-p2-fitted", sourceSha256: fit.sourceSha256};
}
};
}
global.VarsityJacket = {create: create};
})(window);
