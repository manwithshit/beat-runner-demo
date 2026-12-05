(function (global) {
"use strict";
var $ = function (id) { return document.getElementById(id); };
var cyan = "#8efff8", pink = "#ff8ccb", white = "#fff9f7";
function draw(record) {
var canvas = document.createElement("canvas");
canvas.width = 900;
canvas.height = 1200;
var c = canvas.getContext("2d");
var sky = c.createLinearGradient(0, 0, 230, 1120);
sky.addColorStop(0, "#111d52");
sky.addColorStop(.29, "#643e90");
sky.addColorStop(.47, "#ed8f9e");
sky.addColorStop(.59, "#31335f");
sky.addColorStop(1, "#111b3d");
c.fillStyle = sky;
c.fillRect(0, 0, 900, 1200);
function line(x, y, u, v, color, width) {
c.beginPath(); c.moveTo(x, y); c.lineTo(u, v);
c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
function label(value, x, y, size, color, align, italic) {
c.font = (italic ? "italic " : "") + "900 " + size + "px 'Arial Black','PingFang SC',sans-serif";
c.textAlign = align || "left"; c.fillStyle = color; c.fillText(String(value), x, y);
}
c.fillStyle = "#ffceaa"; c.beginPath(); c.arc(666, 421, 99, 0, 2*Math.PI); c.fill();
for (var i = 0; i < 31; i++) {
var x = i * 30, height = 25 + (i * 53 % 96);
c.fillStyle = i % 2 ? "#604575" : "#794f82";
c.fillRect(x, 520-height, 23+i%9, height);
line(x+3, 522-height, x+17, 522-height, "#f1a6bc", 3);
}
for (var lane = -5; lane <= 5; lane++) line(450+lane*8, 508, 450+lane*500, 1200, lane%2 ? "#93e8f3" : "#ef8ac3", 3);
[534, 573, 641, 766, 957, 1170].forEach(function(y){ line(0,y,900,y,"#c5a5db",2); });
label("节拍跑者", 47, 135, 92, "#fa7fc2", "left", true);
label("节拍跑者", 41, 128, 92, white, "left", true);
line(49,154,852,154,cyan,4);
var stageHeader = record.stageLabel || (record.stage > 0 ? ("第 " + record.stage + " 关") : "新手引导");
label(stageHeader + "  /  " + record.title, 53, 195, 27, white);
c.save(); c.translate(450,348); c.rotate(-.08);
c.fillStyle="#251f50"; c.strokeStyle=cyan; c.lineWidth=7;
c.beginPath(); c.moveTo(-157,0); c.lineTo(-77,-113); c.lineTo(116,-113);
c.lineTo(156,0); c.lineTo(75,114); c.lineTo(-116,114); c.closePath(); c.fill(); c.stroke();
c.shadowColor=pink; c.shadowBlur=18;
label(record.win ? record.grade : "—",0,74,202,white,"center",true); c.restore();
c.fillStyle="rgba(20,23,57,.96)"; c.fillRect(40,520,820,554);
line(40,520,860,520,cyan,6);
label(record.allPerfect ? "本关得分  /  全完美" : "本关得分",75,576,30,cyan);
label(record.score.toLocaleString("en-US"),70,681,108,white,"left",true);
record.scores.forEach(function(score,index){
var x = 76 + (index % 2)*385;
var y = 734 + Math.floor(index/2)*42;
var color = index + 1 === record.stage ? cyan : white;
label("正式 " + (index + 1) + " 关",x,y,23,color);
label(score === null ? "—" : score.toLocaleString("en-US"),x+335,y,29,white,"right");
});
if (typeof record.roundTotal === "number" && record.roundTotal > 0) {
label("本轮总分", 76 + 385, 734 + 42, 23, pink);
label(record.roundTotal.toLocaleString("en-US"), 76 + 385 + 335, 734 + 42, 29, pink, "right");
}
label("最高 COMBO",75,828,27,cyan);
label(record.combo,804,833,61,white,"right",true);
line(74,856,826,856,"#4c5279",2);
["PERFECT","GREAT","GOOD","MISS"].forEach(function(key,i){
var x=76+193*i;
label(key,x,905,24,[cyan,pink,"#ffd988","#cdd6e7"][i]);
label(record.counts[i],x,970,55,white);
});
label("本局穿搭  /  "+record.outfit,76,1035,29,white);
label("来挑战我的节拍纪录！",450,1152,49,white,"center",true);
return canvas.toDataURL("image/jpeg",.88);
}
function open(record) {
var modal=$("posterModal"), image=$("posterImage"), send=$("posterSend");
var status=$("posterStatus");
image.src=draw(record);
status.textContent="";
modal.classList.remove("hidden");
$("screen-result").inert=true;
send.focus();
function close() {
modal.classList.add("hidden");
$("screen-result").inert=false;
$("shareBtn").focus();
}
$("posterClose").onclick=close;
modal.onkeydown=function(e){
if(e.key==="Escape") close();
if(e.key==="Tab"){
var buttons=Array.from(modal.querySelectorAll("button:not(:disabled)"));
if(e.shiftKey && document.activeElement===buttons[0]){e.preventDefault();buttons[buttons.length-1].focus();}
if(!e.shiftKey && document.activeElement===buttons[buttons.length-1]){e.preventDefault();buttons[0].focus();}
}
};
send.onclick=async function(){
if(send.disabled)return;
send.disabled=true;
try {
var ok=await Platform.share({type:"image",image_resource:image.src});
status.textContent=ok ? "已唤起分享" : "可保存战绩图后分享";
} catch(e) {
status.textContent=String(e.code)==="15502" ? "请全屏重试，或长按下方战绩图保存" :
String(e.code)==="15503" ? "今日分享次数已达上限，可长按保存战绩图" : "分享未完成，可长按保存战绩图";
} finally { send.disabled=false; }
};
$("posterSave").onclick=function(){
if(global.xhs && global.xhs.miniTool){status.textContent="请长按战绩图保存";return;}
var a=document.createElement("a"); a.href=image.src; a.download="节拍跑者_战绩.jpg";
document.body.appendChild(a); a.click(); a.remove();
};
}
global.RunPoster={open:open};
})(window);
