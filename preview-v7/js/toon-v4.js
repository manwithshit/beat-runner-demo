(function (global) {
"use strict";
var T = global.THREE;
function spring(command, now) {
if (!command) return {x:0, v:0, steer:0};
var t = Math.max(0, (now - command.at) / 1000), duration = .038;
var s = command.side, x, v;
if (t <= duration) {
var u = t / duration, u2 = u*u, delta = s-command.x;
x = command.x + delta*u2*(3-2*u) + duration*command.v*u*(1-u)*(1-u);
v = delta*6*u*(1-u)/duration + command.v*(1-4*u+3*u2);
} else {
t -= duration;
var decay = 48*.62, frequency = 48*Math.sqrt(1-.62*.62);
var wave = Math.sin(frequency*t), envelope = s*Math.exp(-decay*t);
x = envelope*(Math.cos(frequency*t) + decay/frequency*wave);
v = -envelope*48*48/frequency*wave;
}
return {x:x, v:v, steer:Math.abs(x)<=1 ? x : Math.sign(x)*(1+.08*Math.tanh((Math.abs(x)-1)/.08))};
}
function color(hex) { return new T.Color(hex).convertSRGBToLinear(); }
function merge(parts) {
var positions=[], colors=[], indices=[], first=0;
parts.forEach(function (part) {
var geometry=part[0], tone=part[1], pos=geometry.attributes.position;
for(var i=0;i<pos.count;i++) {
positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
colors.push(tone.r,tone.g,tone.b);
}
var index=geometry.index;
for(var j=0;j<(index ? index.count : pos.count);j++) indices.push(first+(index ? index.getX(j) : j));
first+=pos.count;
});
var geometry=new T.BufferGeometry();
geometry.setIndex(indices);
geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
geometry.computeVertexNormals();
return geometry;
}
function basic() { return new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}); }
function box(x,y,z,w,h,d) { return new T.BoxGeometry(w,h,d).translate(x,y,z); }
var cyan=color("#00F0FF"), pink=color("#FF2EA6"), white=color("#F2FFFF");
var ramp;
function toon(mesh, deformation) {
if(!ramp) {
var pixels = new Uint8Array(32 * 3);
for (var ri = 0; ri < 32; ri++) {
var t = ri / 31;
var s1 = Math.max(0, Math.min(1, (t - 0.30) / 0.12));
s1 = s1 * s1 * (3 - 2 * s1);
var s2 = Math.max(0, Math.min(1, (t - 0.62) / 0.12));
s2 = s2 * s2 * (3 - 2 * s2);
var r = 162 + (210 - 162) * s1 + (255 - 210) * s2;
var g = 162 + (210 - 162) * s1 + (255 - 210) * s2;
var b = 180 + (220 - 180) * s1 + (255 - 220) * s2;
pixels[ri * 3] = Math.round(r);
pixels[ri * 3 + 1] = Math.round(g);
pixels[ri * 3 + 2] = Math.round(b);
}
ramp = new T.DataTexture(pixels, 32, 1, T.RGBFormat);
ramp.minFilter = ramp.magFilter = T.LinearFilter;
ramp.unpackAlignment = 1;
ramp.needsUpdate = true;
}
var old=mesh.material;
if (old.map) {
old.map.minFilter = T.LinearMipmapLinearFilter;
old.map.magFilter = T.LinearFilter;
old.map.generateMipmaps = true;
old.map.anisotropy = Math.max(old.map.anisotropy || 1, 8);
old.map.needsUpdate = true;
}
var mat=new T.MeshToonMaterial({map:old.map, color:old.color, gradientMap:ramp, skinning:!!mesh.isSkinnedMesh,
transparent:old.transparent, opacity:old.opacity, alphaTest:old.alphaTest, side:old.side,
vertexColors:old.vertexColors, morphTargets:!!old.morphTargets, morphNormals:!!old.morphNormals});
mat.onBeforeCompile=function(shader) {
var anchor="gl_FragColor = vec4( outgoingLight, diffuseColor.a );";
if(!shader.fragmentShader.includes(anchor)) throw new Error("Unsupported Toon shader");
shader.fragmentShader=shader.fragmentShader.replace(anchor,
"outgoingLight += vec3(.08,.14,.18)*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);\n"+anchor);
if(deformation) deformation(shader);
};
mat.customProgramCacheKey=function(){return deformation ? "toon-v4-stride" : "toon-v4";};
mesh.material=mat; old.dispose();
}
function animateLeft(mesh) {
var geometry=mesh.geometry, pos=geometry.attributes.position, weights=[];
var smooth=T.MathUtils.smoothstep;
var original=pos.clone(), normals=geometry.attributes.normal;
var unique=new Map(), vertex=[], adjacent=[];
for(var i=0;i<pos.count;i++){
var x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i), a=Math.abs(z);
var key=[x,y,z].map(function(n){return Math.round(n*1e5);}).join("/");
if(!unique.has(key)){
unique.set(key,weights.length);
weights.push([smooth(a,.11,.19)*smooth(y,-.22,-.13)*(1-smooth(y,.015,.08)),
smooth(a,.14,.27)*smooth(y,.015,.12)*(1-smooth(y,.31,.43)),
(1-smooth(y,-.28,-.19))*smooth(a,.008,.05)]);
adjacent.push(new Set());
}
vertex.push(unique.get(key));
}
var index=geometry.index;
for(i=0;i<(index ? index.count : pos.count);i+=3){
for(var edge=0;edge<3;edge++){
var a0=i+edge, b0=i+(edge+1)%3;
var a1=vertex[index ? index.getX(a0) : a0], b1=vertex[index ? index.getX(b0) : b0];
adjacent[a1].add(b1); adjacent[b1].add(a1);
}
}
for(var pass=0;pass<3;pass++) weights=weights.map(function(w,id){
return w.map(function(v,k){
if(v===0 || v===1) return v;
var sum=0;adjacent[id].forEach(function(n){sum+=weights[n][k];});
return .5*(v+sum/Math.max(1,adjacent[id].size));
});
});
var attrib=new Uint8Array(pos.count*4);
for(i=0;i<pos.count;i++){
var w=weights[vertex[i]], side=original.getZ(i)<0 ? -1 : 1;
var angle=side*Math.PI/3*w[0], c=Math.cos(angle), s=Math.sin(angle);
var dy=original.getY(i)+.02, dz=original.getZ(i)-side*.10;
pos.setXYZ(i,original.getX(i),-.02+c*dy-s*dz,side*.10+s*dy+c*dz);
var ny=normals.getY(i),nz=normals.getZ(i);
normals.setXYZ(i,normals.getX(i),c*ny-s*nz,s*ny+c*nz);
for(var k=0;k<3;k++) attrib[i*4+k]=Math.round(w[k]*255/Math.max(1,w[0]+w[1]+w[2]));
attrib[i*4+3]=side>0 ? 255 : 0;
}
geometry.setAttribute("strideWeight",new T.Uint8BufferAttribute(attrib,4,true));
geometry.computeBoundingBox(); geometry.computeBoundingSphere();
var phase={value:0}, lag={value:0}, slip={value:0}, amplitude={value:0};
toon(mesh,function(shader){
shader.uniforms.strideAmp=amplitude;shader.uniforms.armSlip=slip;shader.uniforms.stridePhase=phase; shader.uniforms.hairLag=lag;
shader.vertexShader="attribute vec4 strideWeight; uniform float stridePhase, hairLag, armSlip, strideAmp;\n"+
"vec3 rz(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}\n"+
"vec3 rx(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}" +
"vec3 stride(vec3 p,float point){float side=2.*strideWeight.w-1.;float wave=side*sin(stridePhase);"+
"vec3 arm=point*vec3(0.,-.02,side*.10),leg=point*vec3(0.,-.21,side*.07),hair=point*vec3(0.,.28,side*.15);"+
"return p+strideAmp*(strideWeight.x*(rz(p-arm,(.157+1.1*armSlip)*wave)+arm-p)+strideWeight.z*(rx(rz(p-leg,-.21*wave),-side*.38*max(0.,wave))+leg-p)"+
"+strideWeight.y*(rz(p-hair,.122*side*sin(stridePhase-hairLag))+hair-p+vec3(0.,point*.009*sin(2.*stridePhase-hairLag),0.)));}\n"+
shader.vertexShader.replace("#include <beginnormal_vertex>","#include <beginnormal_vertex>\nobjectNormal=normalize(stride(objectNormal,0.));")
.replace("#include <begin_vertex>","#include <begin_vertex>\ntransformed=stride(transformed,1.);");
});
return function(cycle,bpm,stumble,blend){slip.value=stumble||0;phase.value=cycle;lag.value=.065*bpm*Math.PI/60*blend;amplitude.value=blend;};
}
function suit(mesh) {
var canvas=document.createElement("canvas"); canvas.width=canvas.height=256;
var ctx=canvas.getContext("2d"); ctx.drawImage(mesh.material.map.image,0,0,256,256);
var mask=document.createElement("canvas"); mask.width=mask.height=256;
var pen=mask.getContext("2d"), geo=mesh.geometry, p=geo.attributes.position, uv=geo.attributes.uv, idx=geo.index;
geo.computeBoundingBox();
var floor=geo.boundingBox.min.y,height=geo.boundingBox.max.y-floor;
for(var i=0;i<idx.count;i+=3){
var ids=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];
var h=((p.getY(ids[0])+p.getY(ids[1])+p.getY(ids[2]))/3-floor)/height;
pen.fillStyle=h>.70 ? "#ff0000" : h<.17 ? "#0000ff" : "#00ff00";
pen.beginPath(); ids.forEach(function(id,k){pen[k?"lineTo":"moveTo"](uv.getX(id)*256,uv.getY(id)*256);});pen.closePath();pen.fill();
}
var img=ctx.getImageData(0,0,256,256), m=pen.getImageData(0,0,256,256).data;
var palette=[[22,231,220],[233,255,65],[255,55,140]];
for(i=0;i<img.data.length;i+=4){
var rgb=img.data, r=rgb[i],g=rgb[i+1],b=rgb[i+2];
var region=m[i]>m[i+1] && m[i]>m[i+2] ? 0 : m[i+1]>m[i+2] ? 1 : 2;
if(!m[i+3] || (r>g*1.07 && g>b*1.04 && r-b<105 && r>145) || Math.max(r,g,b)<32) continue;
var light=.23+.79*(.27*r+.56*g+.17*b)/255;
for(var ch=0;ch<3;ch++) rgb[i+ch]=palette[region][ch]*light;
}
ctx.putImageData(img,0,0);
var tex=new T.CanvasTexture(canvas);tex.flipY=false;tex.encoding=T.sRGBEncoding;
var old=mesh.material.map; mesh.material.map=tex;old.dispose();
}
function visor(model) {
var head=model.getObjectByName("Head"), scale=head.getWorldScale(new T.Vector3());
var cap=new T.CylinderGeometry(.17,.183,.052,14).scale(1,1,1.13);
var parts=[[cap,color("#20365F")],[box(0,-.013,.105,.33,.022,.18),cyan],
[box(0,-.056,.083,.332,.055,.145),color("#241841")],[box(0,-.05,.156,.265,.029,.018),pink]];
var accessory=new T.Mesh(merge(parts),basic());
accessory.quaternion.copy(head.getWorldQuaternion(new T.Quaternion())).invert();
accessory.scale.set(1/scale.x,1/scale.y,1/scale.z);
accessory.position.copy(new T.Vector3(0,.175,0).applyQuaternion(accessory.quaternion)).multiply(accessory.scale);
accessory.name="Rival visor";head.add(accessory);return accessory;
}
function boost() {
var amber = color("#FF9F1C"), warmGold = color("#FFD452"), pearl = color("#FFFDF7"), goldTrim = color("#E59A18");
var parts = [
[new T.CylinderGeometry(0.18, 0.18, 0.44, 16), amber],
[new T.SphereGeometry(0.18, 14, 10).translate(0, 0.21, 0), amber],
[new T.SphereGeometry(0.18, 14, 10).translate(0, -0.21, 0), amber],
[new T.CylinderGeometry(0.195, 0.195, 0.22, 16), pearl],
[new T.CylinderGeometry(0.11, 0.12, 0.10, 14).translate(0, 0.37, 0), warmGold],
[new T.BoxGeometry(0.08, 0.14, 0.04).rotateZ(0.32).translate(0.01, 0.03, 0.19), goldTrim],
[new T.BoxGeometry(0.08, 0.14, 0.04).rotateZ(0.32).translate(-0.01, -0.04, 0.19), goldTrim]
];
[-1, 1].forEach(function (side) {
parts.push([new T.BoxGeometry(0.24, 0.13, 0.055).rotateZ(side * 0.34).translate(side * 0.28, 0.06, 0), pearl]);
parts.push([new T.BoxGeometry(0.20, 0.10, 0.05).rotateZ(side * 0.14).translate(side * 0.26, -0.04, 0), pearl]);
parts.push([new T.BoxGeometry(0.26, 0.032, 0.06).rotateZ(side * 0.34).translate(side * 0.28, 0.125, 0), warmGold]);
});
var geometry = merge(parts), ids = [];
parts.forEach(function (part, k) {
var wingId = k >= 7 ? 1 : 0;
for (var i = 0; i < part[0].attributes.position.count; i++) ids.push(wingId);
});
geometry.setAttribute("tokenPart", new T.Float32BufferAttribute(ids, 1));
var mat = basic(), time = { value: 0 };
mat.onBeforeCompile = function (shader) {
shader.uniforms.tokenTime = time;
shader.vertexShader = "attribute float tokenPart; uniform float tokenTime;\n" + shader.vertexShader.replace("#include <begin_vertex>",
"#include <begin_vertex>\nfloat flap = tokenPart > .5 ? sin(tokenTime * 7.5) * .14 : 0.; transformed.z += abs(transformed.x) * flap;");
};
var mesh = new T.Mesh(geometry, mat); mesh.userData.time = time; return mesh;
}
function star(action,points,r,hex){
var verts=[],cols=[],angles=[],main=color(hex),rim=color("#FFF9E6"),shade=main.clone().multiplyScalar(.76);
for(var i=0;i<10;i++){
var angle=Math.PI/2+i*Math.PI/5,radius=i%2?r*.54:r;
angles.push([Math.cos(angle)*radius,Math.sin(angle)*radius]);
}
function pt(p,k,z){return [p[0]*k,p[1]*k,z];}
function tri(a,b,c,tone){[a,b,c].forEach(function(v){verts.push(v[0],v[1],v[2]);cols.push(tone.r,tone.g,tone.b);});}
angles.forEach(function(a,i){
var b=angles[(i+1)%10],face=i%2?shade:main;
tri(pt(a,1,.045),pt(b,1,.045),pt(a,1,-.045),rim);
tri(pt(b,1,.045),pt(b,1,-.045),pt(a,1,-.045),rim);
[-1,1].forEach(function(sign){
var outerA=pt(a,1,sign*.045),outerB=pt(b,1,sign*.045),rimA=pt(a,.86,sign*.092),rimB=pt(b,.86,sign*.092);
tri(outerA,outerB,rimA,rim);tri(rimA,outerB,rimB,rim);
var tipA=pt(a,.12,sign*.165),tipB=pt(b,.12,sign*.165);
tri(rimA,rimB,tipA,face);tri(tipA,rimB,tipB,face);tri(tipA,tipB,[0,0,sign*.175],color("#FFFDF2"));
});
});
var geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(verts,3));
geo.setAttribute("color",new T.Float32BufferAttribute(cols,3));geo.computeVertexNormals();return geo;
}
global.ToonV4={spring:spring,merge:merge,color:color,basic:basic,box:box,toon:toon,animateLeft:animateLeft,suit:suit,visor:visor,boost:boost,star:star};
})(window);
(function(V,T){
"use strict";
V.pipeSpan=function(note){
var entry=note.time;
var duration=note.time+note.duration-entry;
var count=Math.min(8,Math.max(6,Math.ceil(duration*9/1.8)));
return {entry:entry,duration:duration,count:count,depth:duration*9/count};
};
V.tunnel=function(scene){
var points=[[-.789,.015],[-.789,.76],[-.68,1.08],[-.42,1.24],[.42,1.24],[.68,1.08],[.789,.76],[.789,.015]];
var rib=[], shellPositions=[], shellUvs=[], rails=[];
var unit=V.color("#ffffff"), accent=V.color("#58c4ff"), alternate=V.color("#b8ebff"), frameOuter=V.color("#e8f4ff");
var segCount=points.length-1;
for(var i=1;i<points.length;i++){
var a=points[i-1],b=points[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy), angle=Math.atan2(dy,dx);
var x=(a[0]+b[0])/2-.009*dy/len,y=(a[1]+b[1])/2+.009*dx/len;
rib.push([new T.BoxGeometry(len+.012,.042,.072).rotateZ(angle).translate(x,y,0),frameOuter]);
rib.push([new T.BoxGeometry(len,.016,.094).rotateZ(angle).translate(x,y,0),unit]);
shellPositions.push(a[0],a[1],0,b[0],b[1],0,b[0],b[1],-1,a[0],a[1],0,b[0],b[1],-1,a[0],a[1],-1);
var u0=(i-1)/segCount, u1=i/segCount;
shellUvs.push(u0,0,u1,0,u1,1,u0,0,u1,1,u0,1);
}
[-1,1].forEach(function(s){
rails.push([V.box(s*.78,.032,-.5,.068,.022,1),unit]);
rails.push([V.box(s*.74,.018,-.5,.036,.014,1),accent]);
});
var shellGeo=new T.BufferGeometry();
shellGeo.setAttribute("position",new T.Float32BufferAttribute(shellPositions,3));
shellGeo.setAttribute("uv",new T.Float32BufferAttribute(shellUvs,2));
var glassCanvas=document.createElement("canvas");
glassCanvas.width=256;glassCanvas.height=128;
var gg=glassCanvas.getContext("2d");
var gGrad=gg.createLinearGradient(0,0,256,0);
gGrad.addColorStop(0,"rgba(38,154,255,.78)");
gGrad.addColorStop(0.5,"rgba(92,196,255,.52)");
gGrad.addColorStop(1,"rgba(38,154,255,.78)");
gg.fillStyle=gGrad;gg.fillRect(0,0,256,128);
gg.strokeStyle="rgba(255,253,242,.95)";
gg.lineWidth=11;gg.lineCap="round";gg.lineJoin="round";
[42,128,214].forEach(function(cx){
gg.beginPath();
gg.moveTo(cx-19,92);gg.lineTo(cx,36);gg.lineTo(cx+19,92);
gg.stroke();
});
var glassTex=new T.CanvasTexture(glassCanvas);
glassTex.encoding=T.sRGBEncoding;
function batch(geo,mat,n,name) {
var obj=new T.InstancedMesh(geo,mat,n);obj.name=name;obj.count=0;obj.visible=false;obj.frustumCulled=false;
obj.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(obj);return obj;
}
function fade(shader){
shader.vertexShader="varying float pipeDepth;\n"+shader.vertexShader.replace("#include <project_vertex>","#include <project_vertex>\npipeDepth=-mvPosition.z;");
shader.fragmentShader="varying float pipeDepth;\n"+shader.fragmentShader.replace("#include <alphatest_fragment>",
"#include <alphatest_fragment>\nfloat proximity=smoothstep(.10,.35,pipeDepth);if(proximity<fract(dot(floor(gl_FragCoord.xy),vec2(.75488,.56984))))discard;");
}
var bands=V.basic();
bands.onBeforeCompile=function(shader){fade(shader);shader.vertexShader=shader.vertexShader.replace("#include <color_vertex>",
"vColor=mix(instanceColor,vec3(1.),color.r*.65);");};
var glass=new T.MeshBasicMaterial({map:glassTex,color:0xffffff,transparent:true,opacity:.78,side:T.DoubleSide,depthWrite:false});
glass.onBeforeCompile=fade;
var tracks=V.basic();tracks.onBeforeCompile=fade;
var ribs=batch(V.merge(rib),bands,18,"Pipe ribs"), covers=batch(shellGeo,glass,16,"Pipe shell"), ground=batch(V.merge(rails),tracks,16,"Pipe rails");
var shards=batch(new T.TetrahedronGeometry(.11),new T.MeshBasicMaterial(),32,"Pipe shards");
[[ribs,18],[shards,32]].forEach(function(pair){
pair[0].instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*pair[1]),3);
pair[0].instanceColor.setUsage(T.DynamicDrawUsage);
});
var slots=Array.from({length:32},function(){return {end:-1};}), cursor=0, transform=new T.Object3D(), run=-1;
var metrics={height:1.24,halfWidth:.80,broken:[],shards:0,ribs:0};
function place(obj,x,y,z,depth,tone,thickness){
transform.position.set(x,y,z);transform.rotation.set(0,0,0);transform.scale.set(1,1,depth*(thickness||1));transform.updateMatrix();
if(tone) obj.setColorAt(obj.count,tone);
obj.setMatrixAt(obj.count++,transform.matrix);
}
var lemon = V.color("#FFD43B"), laser = V.color("#FF6B57"), mint = V.color("#2CD69B"), violet = V.color("#7C83FF");
function burst(z,count,now,bar,lowBar){
for(var j=0;j<count;j++){
var s=j%2?1:-1,life=.28+Math.random()*.14;
slots[cursor]={x:s*(.32+Math.random()*.85),y:lowBar ? .54 : bar ? 1.56 : 1.24,z:z,
vx:s*(2+Math.random()*1.5),vy:1.6+Math.random()*1.1,vz:-1+Math.random()*2.4,
spin:5+Math.random()*6,start:now,end:now+life,tone:j%3===0 ? unit : bar || (j%3===1 ? accent : alternate)};
cursor=(cursor+1)%32;
}
}
function clear(){
slots.forEach(function(slot){slot.end=-1;});
[ribs,covers,ground,shards].forEach(function(o){o.count=0;o.visible=false;});
metrics.broken=[];metrics.ribs=0;metrics.shards=0;
}
function update(G,low){
var now=(G.dead && G.deathReview) ? G.deathReview.visualTime : G.songTime, inside=false;
if(run!==G.runSeq || G.screen!=="game"){slots.forEach(function(slot){slot.end=-1;});run=G.runSeq;}
[ribs,covers,ground,shards].forEach(function(o){o.count=0;});
metrics.broken=[];
if(G.screen==="game" && !G.countdown) G.notes.forEach(function(note){
if (note.accident && !note.accident.cleared && note.accident.kind === "bar_hit" && !note.accident.emitted) {
note.accident.emitted = true;
var barTone = note.action === "jump" ? lemon : note.action === "rampLeft" ? mint : note.action === "rampRight" ? violet : laser;
burst(1.75, low ? 5 : 10, note.accident.time, barTone, note.action !== "slide");
}
if(note.type!=="hold" || note.action!=="slide")return;
var span=V.pipeSpan(note),entry=span.entry,mouth=RunnerRace.contact(entry,now,G.race.v),length=span.duration*G.race.v;
if(note.time-now>2.85 || mouth-length>6.5)return;
var n=span.count,depth=length/n,crash=note.accident,age=crash?now-crash.time:0;
if(crash && crash.cleared)return;
if(crash && !crash.emitted){
crash.emitted=true;
burst(2+9*(crash.time-entry)-crash.segment*depth,low?6:crash.kind==="pipe_mid"?12:14,crash.time);
}
if(crash) metrics.broken=[crash.segment,Math.min(n,crash.segment+1)];
if(crash && age>=.1)return;
var contact=note.time+(G.owner && G.owner.note===note ? G.owner.offset : (Platform.state.settings.offset||0)/1000);
inside=inside || (!crash && !note.hit && !note.missed && now>contact-.29 && now<contact+note.duration);
for(var j=n;j>=0;j--){
if(crash && (j===crash.segment || j===crash.segment+1 || age>.10*j/n))continue;
var z=mouth-j*depth;
place(ribs,0,0,z,1,(j+Math.floor(now*G.level.bpm/60))%3?accent:alternate,j===0?1.3:inside?.94:1);
if(j===n)continue;
if(!low) place(covers,0,0,z,depth);
place(ground,0,0,z,depth);
}
});
slots.forEach(function(s){
if(s.end<=now || s.start>now)return;
var t=now-s.start;transform.position.set(s.x+s.vx*t,s.y+s.vy*t-6*t*t,s.z+s.vz*t);
transform.rotation.set(t*s.spin,t*s.spin*.7,t*s.spin*.5);
var k=Math.min(1,(s.end-now)/.08);
transform.scale.set(.7*k,1.35*k,.58*k);transform.updateMatrix();shards.setColorAt(shards.count,s.tone);
shards.setMatrixAt(shards.count++,transform.matrix);
});
[ribs,covers,ground,shards].forEach(function(o){o.visible=o.count>0;if(o.visible){o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;}});
metrics.ribs=ribs.count;metrics.shards=shards.count;return inside;
}
return {update:update,clear:clear,ribs:ribs,metrics:metrics};
};
})(window.ToonV4,window.THREE);
