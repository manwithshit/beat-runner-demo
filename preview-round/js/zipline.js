(function (V,T) {
"use strict";
var navy=V.color("#1D284B"),cyan=V.color("#39F7FF"),pink=V.color("#FF2EA6"),lemon=V.color("#FFE600"),white=V.color("#FFF5BC");
function merged(parts,name) {
var mesh=new T.Mesh(V.merge(parts),V.basic());
mesh.name=name; return mesh;
}
function drum(x,y,z,r,length,tone) {
return [new T.CylinderGeometry(r,r,length,12).rotateZ(Math.PI/2).translate(x,y,z),tone];
}
function frame(exit) {
var parts=[[V.box(0,2.90,0,1.62,.13,.14),navy],[V.box(0,2.82,0,.5,.14,.16),exit?pink:cyan]];
[-1,1].forEach(function(side) {
parts.push([new T.CylinderGeometry(.07,.07,2.9,8).translate(side*.75,1.45,0),navy],
[V.box(side*.705,1.43,.045,.025,2.78,.025),cyan]);
});
return merged(parts,"Zip portal");
}
function cable(tone,r) {return new T.Mesh(new T.BoxGeometry(r,r,1),new T.MeshBasicMaterial({color:tone}));}
var grip=V.zipGrip={halfWidth:.24,forward:.30,barY:2.18,slope:.20};
V.zipline=function(labelTexture) {
var group=new T.Group(),a=frame(false),b=frame(true),rope=cable(cyan,.024),trace=cable(pink,.036);
var shadow=cable(navy,.12);shadow.scale.y=.01;shadow.material.transparent=true;shadow.material.opacity=.16;
var dashes=new T.InstancedMesh(new T.BoxGeometry(.032,.030,.34),new T.MeshBasicMaterial({color:0xc6ffff}),18),dash=new T.Object3D();
dashes.frustumCulled=false;
var hanger=2.75-grip.barY-.018;
var handle=merged([drum(0,hanger,-.074,.065,.092,navy),drum(0,hanger,.074,.065,.092,navy),
[V.box(0,hanger-.037,0,.112,.10,.22),lemon],
[V.box(0,hanger/2,0,.034,hanger,.046),navy],drum(0,0,0,.033,2*grip.halfWidth+.12,pink),
drum(-grip.halfWidth,0,0,.039,.12,white),drum(grip.halfWidth,0,0,.039,.12,white)],"Zip trolley");
var flash=[];
for(var j=0;j<8;j++) flash.push([new T.OctahedronGeometry(.018+(j%3)*.006).scale(1,1,2).translate(Math.sin(j*5)*.15,.22+Math.sin(j)*.1,.16+j*.092),j%3?lemon:white]);
flash.push([V.box(-.045,.24,.60,.018,.018,1.2),cyan],[V.box(.045,.25,.60,.018,.018,1.2),pink]);
var sparks=merged(flash,"Trolley sparks");sparks.position.y=hanger-.262;handle.add(sparks);
var label=new T.Sprite(new T.SpriteMaterial({map:labelTexture,transparent:true,depthWrite:false}));
label.scale.set(.88,.22,1);label.position.set(0,3.14,0);
group.add(a,b,rope,trace,dashes,shadow,handle,label);
function line(mesh,start,end,span) {
var fraction=end-start;mesh.visible=fraction>.001;
mesh.position.set(0,2.75-.2*(start+end)/2,-span*(start+end)/2);
mesh.rotation.x=-Math.atan2(.20,span);mesh.scale.z=fraction*Math.hypot(span,.20);
}
return {group:group,update:function(note,now,span,origin) {
var u=note.started?Math.max(0,Math.min(1,(now-note.time)/note.duration)):0;
if(note.accident && note.started) u=Math.min(1,u+Math.max(0,now-note.accident.time)*.32);
b.position.set(0,-.20,-span);
a.visible=origin<4.7;b.visible=origin-span<4.7;
line(rope,u,1,span);line(trace,0,u,span);
dashes.count=0;
for(var i=0;i<18;i++){var f=(i+(now*2)%1)/18;if(f<u)continue;
dash.position.set(0,2.75-.2*f+.002,-span*f);dash.updateMatrix();dashes.setMatrixAt(dashes.count++,dash.matrix);}
dashes.instanceMatrix.needsUpdate=true;
b.scale.y=1+(u>.82?.015*Math.sin((u-.82)/.18*Math.PI*4):0);
handle.rotation.z=note.started?0:.026*Math.sin(now*6);
shadow.scale.z=span;shadow.position.set(0,.016,-span/2);
handle.position.set(0,grip.barY-grip.slope*u,-span*u);
sparks.visible=note.started;sparks.scale.x=1+.28*Math.sin(now*54);
label.visible=!note.started && origin<2.4;
}};
};
})(window.ToonV4,window.THREE);
