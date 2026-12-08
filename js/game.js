(function (global) {
"use strict";
var $ = function (selector, root) {
return (root || document).querySelector(selector);
};
var $$ = function (selector, root) {
return Array.prototype.slice.call((root || document).querySelectorAll(selector));
};
var stage1 = global.Stage1;
var stage2 = stage1 && stage1.version === 2;
var gestures = stage2 && stage1.gesture;
var dual = gestures && stage1.dual;
var toon = dual && stage1.toonV4;
var fingers = Object.create(null);
var shopSlot = "set";
var shopDraft = { head: "", top: "", pants: "", skates: "" };
var shopBusy = false;
var shopView = "front";
var shopPointers = Object.create(null);
var shopPinchDist = 0;
var shopPinchPair = "";
var rankReqSeq = 0;
var resultRankReqSeq = 0;
function isTutorialIndex(index) {
return (Number(index) || 0) < (global.OFFICIAL_START || 1);
}
function stageLabel(level) {
if (!level) return "热身关";
if (level.label) return level.label;
return level.tutorial ? "热身关" : ("第 " + (level.officialStage || level.id || 1) + " 关");
}
var RANK_AVATARS = [
"assets/rank-animal-1.webp",
"assets/rank-animal-2.webp",
"assets/rank-animal-3.webp",
"assets/rank-animal-4.webp",
"assets/rank-animal-5.webp"
];
function rankAvatarFor(key) {
var s = String(key || "me");
var h = 2166136261;
for (var i = 0; i < s.length; i += 1) {
h ^= s.charCodeAt(i);
h = Math.imul(h, 16777619);
}
return RANK_AVATARS[(h >>> 0) % RANK_AVATARS.length];
}
var canvas = $("#gameCanvas");
var ctx = canvas ? canvas.getContext("2d") : null;
var canvas3d = $("#gameCanvas3d");
var padButtons = $$(".pad");
var tutorialCard = $("#tutorialCard");
var tutorialTitle = $("#tutorialTitle");
var tutorialHint = $("#tutorialHint");
var tutorialHold = $("#tutorialHold");
var tutorialRegions = $("#tutorialRegions");
var LESSONS = {
center: ["中区 · 自动拾取", "沿中间滑过绿星即可拾取"],
left: ["左区 · 青星", "青星靠近时，按一下 ←"],
right: ["右区 · 品红星", "品红星靠近时，按一下 →"],
jump: ["低栏 · 起跳", "↑ 亮起时，点按 ↑"],
slide: ["高栏 · 下滑", "↓ 亮起时，点按 ↓"],
fly: ["蓝色光环 · 长按 ↑", "↑ 亮起就按住，进度满了再松手"],
drill: ["橙色通道 · 长按 ↓", "↓ 亮起就按住，进度满了再松手"],
boost: ["加速包 · 自动拾取", "滑过星核，体验冲刺"]
};
if (gestures) LESSONS = {
center: ["绿星自动拾取", "沿中间滑过绿星"],
left: ["← 左滑 · 接青星", "星星到感应线时划一下"],
right: ["→ 右滑 · 接品红星", "星星到感应线时划一下"],
jump: ["↑ 上滑 · 跳低栏", "短划后松手"],
slide: ["↓ 下滑 · 过高栏", "短划后松手"],
fly: ["↑ 上滑别松手", "按住穿过空中光环"],
drill: ["↓ 下滑别松手", "伏低滑过整段管道"],
boost: ["加速星核", "滑过即可拾取"]
};
if (toon) {
LESSONS.left = ["← 左滑 · 接青星", "左尖对齐感应线时划一下"];
LESSONS.right = ["→ 右滑 · 接品红星", "右尖对齐感应线时划一下"];
LESSONS.boost = ["飞翼能量瓶", "滑过加速垫即可极速冲刺"];
}
var PERFECT = 0.065;
var GREAT = 0.145;
var OBSTACLE_EARLY = .320;
var RAMP_EARLY = .480;
var HOLD_EARLY = .350;
var VERTICAL_LATE = .250;
function lateWindow(note) {
return note.judgeWindow || (note.type === "gem" ? .24 : VERTICAL_LATE);
}
var APPROACH = 2.7;
function isRamp(action) {
return action === "rampLeft" || action === "rampRight";
}
var ACTION_META = {
left: { glyph: "←", label: "左", color: "#3fa9ff" },
right: { glyph: "→", label: "右", color: "#ff8a1f" },
jump: { glyph: "↑", label: "跳", color: "#ffc93c" },
slide: { glyph: "↓", label: "滑", color: "#e8eef7" },
rampLeft: { glyph: "↖", label: "左上", color: "#00F5B8" },
rampRight: { glyph: "↗", label: "右上", color: "#B366FF" }
};
if (toon) {
ACTION_META.left.color = "#00EAFF";
ACTION_META.right.color = "#FF2E93";
ACTION_META.jump.color = "#FFE600";
}
var KEY_ACTION_MAP = {
ArrowLeft: "left", a: "left", A: "left",
ArrowRight: "right", d: "right", D: "right",
ArrowUp: "jump", w: "jump", W: "jump", " ": "jump",
ArrowDown: "slide", s: "slide", S: "slide",
q: "rampLeft", Q: "rampLeft",
e: "rampRight", E: "rampRight"
};
var OUTFITS = [
{ id: "default", name: "默认 · 夜场蓝", short: "夜场蓝", desc: "晴空霓虹 · 初始穿搭", price: 0, a: "#3fa9ff", b: "#ff8a1f" },
{ id: "sunset", name: "落日霓虹", short: "电光橙", desc: "落日橙 + 信号红，跑起来更暖", price: 300, a: "#ffb84d", b: "#ef4b4b" },
{ id: "chrome", name: "极光银", short: "铬银", desc: "极光青 + 银白，高亮冰色", price: 800, a: "#e8eef7", b: "#6f8ba8" }
];
var COMBO_TIERS = [
{ min: 0, mult: 1.0, name: "WARM UP" },
{ min: 10, mult: 1.2, name: "IN THE GROOVE" },
{ min: 30, mult: 1.5, name: "ON FIRE" },
{ min: 60, mult: 1.8, name: "OVERDRIVE" },
{ min: 100, mult: 2.2, name: "GODLIKE" }
];
var SPRINT_THRESHOLDS = [3, 7];
var SPRINT_DURATION = 2.7;
var STUMBLE_DURATION = 0.82;
var BASE_PERFECT = 850;
var BASE_GREAT = 600;
var BASE_GOOD = 350;
var OBSTACLE_BONUS = 170;
var ITEM_BONUS = 680;
var PICKUP_BONUS = 240;
var LEVEL_CLEAR_BONUS = 4000;
var HOLD_BONUS = 600;
var HOLD_RELEASE_GRACE = 0.12;
var W = 0;
var H = 0;
var DPR = 1;
var toastTimer = null;
var judgeTimer = null;
var milestoneTimer = null;
var G = {
screen: "lobby",
starting: false,
finishing: false,
running: false,
dead: false,
paused: false,
autoPaused: false,
chart: null,
notes: [],
songTime: 0,
idleTime: 0,
lastFrame: 0,
countdown: 0,
runSeq: 0,
score: 0,
combo: 0,
maxCombo: 0,
lives: 3,
maxLives: 3,
perfect: 0,
great: 0,
good: 0,
miss: 0,
coinsEarned: 0,
revived: false,
invincibleUntil: 0,
scoreMultiplier: 1,
lean: 0,
stumble: null,
actionAnim: null,
effects: [],
particles: [],
shake: 0,
lastScore: 0,
submitted: false,
win: false,
levelIndex: 0,
level: null,
judgeScore: 0,
obstacleScore: 0,
itemScore: 0,
clearScore: 0,
totalScore: 0,
sprintActive: false,
sprintUntil: 0,
sprintDuration: SPRINT_DURATION,
sprintThreshold: 0,
nextSprint: SPRINT_THRESHOLDS[0],
comboTierIndex: 0,
sprintPortraitTimer: null,
held: { jump: false, slide: false },
holdInput: { jump: null, slide: null },
activeHold: null,
holdFailure: null,
tutorialFeedback: null,
raceLead: 0,
rush: null,
rushCooldownUntil: 0,
rushCount: 0
};
var swipe = null;
function clearUnclaimedInputs() {
G.held.jump = false;
G.held.slide = false;
G.holdInput.jump = null;
G.holdInput.slide = null;
swipe = null;
fingers = Object.create(null);
}
function ownerMatches(source, id) {
return G.owner && G.owner.source === source && G.owner.ownerId === id && G.owner.runId === G.runSeq;
}
function interruptHold() {
if (!G.owner || !G.running || G.dead) {
clearUnclaimedInputs();
return;
}
G.owner.stage = "interrupted";
clearUnclaimedInputs();
G.resumeHold = true;
G.motionPausedAt = performance.now();
GameAudio.pauseSong();
showTutorialFeedback(G.owner.note.action, "沿原方向滑住", "继续滑行");
}
function upcomingManualAction() {
if (!G.running || G.paused || G.dead || G.activeHold || G.owner) return null;
var offset = (Platform.state.settings.offset || 0) / 1000;
var now = GameAudio.getSongTime();
for (var i = 0; i < G.notes.length; i += 1) {
var n = G.notes[i];
if (!n.action || n.hit || n.missed || n.started) continue;
var tl = n.time + offset - now;
if (tl < -lateWindow(n)) continue;
if (tl <= OBSTACLE_EARLY + 0.45) return n.action;
return null;
}
return null;
}
function bindGestures() {
var surface = $("#screen-game");
var threshold = dual ? 12 : 26;
var options = { passive: false };
function active() { return G.running && !G.paused && !G.dead; }
function move(finger, event, finalizing) {
var point = fingers[finger.identifier];
if (!point || !active()) return;
var x = finger.clientX, y = finger.clientY;
var dx = x - point.x, dy = y - point.y;
var adx = Math.abs(dx), ady = Math.abs(dy);
var dist = Math.hypot(dx, dy);
var nextAct = upcomingManualAction();
var wantRamp = nextAct && isRamp(nextAct) ? nextAct : null;
var wantSlide = nextAct === "slide";
var wantHoriz = nextAct === "left" || nextAct === "right";
var action;
if (!point.action) {
if (wantHoriz) {
if (adx >= threshold && adx >= ady * 1.15) {
action = dx < 0 ? "left" : "right";
} else if (ady >= threshold && ady >= adx * 1.2) {
action = dy < 0 ? "jump" : "slide";
}
} else if (wantRamp) {
if (dy <= -8 && adx >= 8 && dist >= 14) {
action = dx < 0 ? "rampLeft" : "rampRight";
} else if (!finalizing && dist < 34 && (dy <= -6 || adx >= 6)) {
return;
} else if (adx >= threshold && adx >= ady * 1.2) {
action = dx < 0 ? "left" : "right";
} else if (ady >= threshold && ady >= adx * 1.2) {
action = dy < 0 ? "jump" : "slide";
}
} else if (wantSlide) {
if (dy >= 10 && dy >= adx * 0.45) {
action = "slide";
} else if (adx >= threshold && adx >= ady * 1.2) {
action = dx < 0 ? "left" : "right";
} else if (ady >= threshold && ady >= adx * 1.2) {
action = dy < 0 ? "jump" : "slide";
}
} else {
if (dy <= -12 && adx >= 12 && dist >= 18 && adx < ady * 1.45 && ady < adx * 1.45) {
action = dx < 0 ? "rampLeft" : "rampRight";
} else if (adx >= threshold && adx >= ady * 1.2) {
action = dx < 0 ? "left" : "right";
} else if (ady >= threshold && ady >= adx * 1.2) {
action = dy < 0 ? "jump" : "slide";
}
}
} else if (!point.hitNote && wantRamp && (point.action === "jump" || point.action === "left" || point.action === "right") && dy <= -12 && adx >= 12) {
if (point.action === "jump") {
G.held.jump = false;
if (G.holdInput.jump && G.holdInput.jump.source === "touch" && G.holdInput.jump.id === point.id) G.holdInput.jump = null;
}
action = dx < 0 ? "rampLeft" : "rampRight";
} else if (!point.hitNote && wantSlide && (point.action === "left" || point.action === "right") && dy >= 18 && dy >= adx * 0.45) {
action = "slide";
} else if (dual && swipe === point && point.action === "left") {
point.extreme = Math.min(point.extreme, x);
if (x - point.extreme >= 16) action = "right";
} else if (dual && swipe === point && point.action === "right") {
point.extreme = Math.max(point.extreme, x);
if (point.extreme - x >= 16) action = "left";
}
if (!action || (G.owner && G.owner.stage !== "interrupted" && !ownerMatches("touch", point.id))) return;
if (swipe && swipe !== point) {
release(swipe.action, event, "touch", swipe.id);
delete fingers[swipe.id];
}
GameAudio.playSwipe(action);
swipe = point;
point.action = action;
point.extreme = x;
point.hitNote = !!press(action, event, "touch", point.id);
}
surface.addEventListener("touchstart", function (event) {
if (!active() || (!dual && event.touches.length !== 1)) return;
if (event.cancelable) event.preventDefault();
Array.prototype.forEach.call(event.changedTouches, function (finger) {
fingers[finger.identifier] = { id: finger.identifier, x: finger.clientX, y: finger.clientY, action: null, hitNote: false };
});
}, options);
surface.addEventListener("touchmove", function (event) {
if (!active()) return;
if (event.cancelable) event.preventDefault();
Array.prototype.forEach.call(event.changedTouches, function (finger) { move(finger, event, false); });
}, options);
function finish(event) {
Array.prototype.forEach.call(event.changedTouches, function (finger) {
var point = fingers[finger.identifier];
if (!point) return;
if (event.cancelable) event.preventDefault();
if (dual && (!point.action || !point.hitNote) && event.type === "touchend") move(finger, event, true);
if (event.type === "touchcancel" && ownerMatches("touch", point.id)) { interruptHold(); return; }
if (swipe === point) {
if (toon && G.paused) {
if (point.action === "jump" || point.action === "slide") {
G.held[point.action] = false;
if (G.holdInput[point.action] && G.holdInput[point.action].source === "touch" && G.holdInput[point.action].id === point.id) {
G.holdInput[point.action] = null;
}
}
} else release(point.action, event, "touch", point.id);
swipe = null;
}
delete fingers[finger.identifier];
});
}
surface.addEventListener("touchend", finish, options);
surface.addEventListener("touchcancel", finish, options);
global.addEventListener("blur", interruptHold);
}
function init() {
if (!ctx) {
document.body.innerHTML = '<div style="padding:40px;color:#fff;font-family:sans-serif">当前环境不支持 Canvas 2D，无法运行游戏。</div>';
return;
}
resize();
if (global.Game3D && canvas3d) {
var ok3d = Game3D.init(canvas3d);
if (!ok3d && global.console) console.warn("3D 初始化失败，使用 Canvas 2D");
}
global.addEventListener("resize", resize);
GameAudio.init();
Platform.ready.then(function () {
bindUI();
if (gestures) {
bindGestures();
var app = $("#app");
function measure() {
Platform.refreshWindowInsets(app).then(function(){
if (toon) G.hudTop=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--native-hud-top")) || 96;
});
}
measure();
global.addEventListener("resize", measure);
global.addEventListener("orientationchange", measure);
document.addEventListener("visibilitychange", function () { if (!document.hidden) measure(); });
}
applyState();
updateEnvBadge();
updateAudioBadge();
global.addEventListener("beatrunner:render3dchange", function () {
updateRenderBadge();
if (G.screen === "shop") renderShop();
});
renderShop();
showScreen("lobby");
requestAnimationFrame(loop);
});
}
function bindUI() {
$("#screen-lobby").addEventListener("click",function(event){
var button=event.target.closest("[data-action]");
if(!button)return;
var action=button.dataset.action;
if(action==="start")startRun(Platform.nextLevel());
else if(action==="mute")toggleMute();
else showScreen(action);
});
$("#replayBtn").addEventListener("click", function () {
if (G.win || !isTutorialIndex(G.levelIndex)) return;
GameAudio.playClick();
startRun(G.levelIndex, false, G.singleStage);
});
$("#nextLevelBtn").addEventListener("click", async function () {
GameAudio.playClick();
if (G.saveError && Platform.hasPendingSave && Platform.hasPendingSave()) {
var retried = await Platform.retryPendingSave();
if (!retried || !retried.saved) {
if (G.isTutorialRun) {
Platform.state.tutorialCleared = true;
Platform.state.levelCleared[0] = true;
Platform.state.unlockedThrough = Math.max(Platform.state.unlockedThrough || 0, global.OFFICIAL_START || 1);
G.saveError = false;
toast("本地存档暂不可用，先带你进入正式第 1 关");
} else {
toast("本关进度尚未保存成功，请先点击下方重试保存");
return;
}
} else {
G.saveError = false;
var note = $("#resultSubmitNote");
if (note) { delete note.dataset.error; note.classList.add("hidden"); }
}
}
var target = Number(this.dataset.targetLevel);
if (!isNaN(target) && target >= 0 && target < LEVELS.length) startRun(target);
else if (G.win && G.levelIndex < LEVELS.length - 1) startRun(G.levelIndex + 1);
else startRun(global.OFFICIAL_START || 1);
});
var stage3RetryBtn = $("#stage3RetryBtn");
if (stage3RetryBtn) stage3RetryBtn.addEventListener("click", handleStage3Retry);
var followGuideConfirmBtn = $("#followGuideConfirmBtn");
if (followGuideConfirmBtn) followGuideConfirmBtn.addEventListener("click", confirmFollowGuideRetry);
var followGuideCancelBtn = $("#followGuideCancelBtn");
if (followGuideCancelBtn) followGuideCancelBtn.addEventListener("click", closeFollowGuideModal);
$("#levelsBtn").addEventListener("click", function () { showScreen("levels"); });
$("#resultRankBtn").addEventListener("click", function () { showScreen("rank"); });
$("#resultLobbyBtn").addEventListener("click", function () { showScreen("lobby"); });
$("#quitBtn").addEventListener("click", stage1 ? pauseRun : quitRun);
$("#resumeBtn").addEventListener("click", resumeRun);
async function leavePaused(restart) {
if (!G.paused || G.dead) return;
$("#pauseModal").classList.add("hidden");
GameAudio.stopSong();
endSprint();
cleanupCountdown();
G.running = G.paused = G.autoPaused = false;
G.goUntil = G.introAt = G.finishAt = null;
G.runSeq++;
if (restart) {
var officialStart = global.OFFICIAL_START || 1;
if (G.levelIndex > officialStart && Platform.resetRoundForFreshStart) {
await Platform.resetRoundForFreshStart();
startRun(officialStart, false, false);
} else {
startRun(G.levelIndex, false, G.singleStage);
}
} else {
showScreen("lobby");
}
}
$("#pauseRestartBtn").addEventListener("click", function () { leavePaused(true); });
$("#pauseLobbyBtn").addEventListener("click", function () { leavePaused(false); });
$("#pauseMuteBtn").addEventListener("click", toggleMute);
if (stage1) {
var qualityButton = $("#qualityBtn");
function syncQuality() {
var mode = stage1.lowQuality ? "low" : "standard";
qualityButton.dataset.mode = mode;
qualityButton.setAttribute("aria-label", stage1.lowQuality ? "当前省电画质，点击切回标准" : "当前标准画质，点击切到省电");
}
$("#qualityRow").classList.remove("hidden");
qualityButton.addEventListener("click", function () {
Game3D.setLowQuality(!stage1.lowQuality);
syncQuality();
});
syncQuality();
$("#quitBtn").textContent = "Ⅱ";
$("#quitBtn").setAttribute("aria-label", "暂停");
}
$("#shareBtn").addEventListener("click", handleShare);
$("#levelList").addEventListener("click", function (event) {
var card = event.target.closest ? event.target.closest("[data-level]") : null;
if (!card) return;
var index = Number(card.getAttribute("data-level"));
if (isNaN(index)) return;
GameAudio.playClick();
startRun(index, false, true);
});
$$("[data-back]").forEach(function (button) {
button.addEventListener("click", function () {
showScreen(button.getAttribute("data-back") || "lobby");
});
});
padButtons.forEach(function (button) {
var action = button.getAttribute("data-action");
function padDown(event) {
if (event.pointerType === "mouse" && event.button !== 0) return;
event.preventDefault();
if (stage2 && !G.running) return;
press(action, event);
button.classList.add("pressed");
}
function padUp(event) {
release(action, event);
button.classList.remove("pressed");
}
button.addEventListener("pointerdown", padDown);
button.addEventListener("pointerup", padUp);
button.addEventListener("pointercancel", padUp);
button.addEventListener("pointerleave", padUp);
button.addEventListener("contextmenu", function (event) { event.preventDefault(); });
});
document.addEventListener("keydown", onKeyDown);
document.addEventListener("keyup", onKeyUp);
var shopThemesEl = $("#shopThemes");
if (shopThemesEl) shopThemesEl.addEventListener("click", onShopThemeClick);
$("#shopCategories").addEventListener("click", function (event) {
var button = event.target.closest("[data-slot]");
if (!button) return;
shopSlot = button.dataset.slot;
GameAudio.playClick();
if (global.Game3D && Game3D.setShopFocusSlot) Game3D.setShopFocusSlot(shopSlot);
renderShop();
});
$("#shopGrid").addEventListener("click", onShopItemClick);
var viewBar = $("#shopViewBar");
if (viewBar) {
viewBar.addEventListener("click", function (event) {
var btn = event.target.closest ? event.target.closest("[data-view]") : null;
if (!btn) return;
shopView = btn.dataset.view || "front";
if (global.Game3D && Game3D.setShopView) Game3D.setShopView(shopView, false);
GameAudio.playClick();
syncShopViewButtons();
});
}
$("#shopResetBtn").addEventListener("click", onShopReset);
$("#shopSaveBtn").addEventListener("click", onShopSave);
var stageArea = $("#shopStageArea");
if (stageArea) {
function activeShopPointers() {
return Object.keys(shopPointers).map(function (k) { return shopPointers[k]; });
}
function pointerPairDist(a, b) {
var dx = a.x - b.x;
var dy = a.y - b.y;
return Math.sqrt(dx * dx + dy * dy);
}
stageArea.addEventListener("pointerdown", function (event) {
if (G.screen !== "shop") return;
shopPointers[event.pointerId] = {
id: event.pointerId,
x: event.clientX,
y: event.clientY,
t: performance.now(),
vx: 0,
vy: 0
};
var list = activeShopPointers();
if (list.length >= 2) {
shopPinchPair = [list[0].id, list[1].id].sort().join(",");
shopPinchDist = pointerPairDist(list[0], list[1]);
}
if (stageArea.setPointerCapture) {
try { stageArea.setPointerCapture(event.pointerId); } catch (e) {}
}
});
stageArea.addEventListener("pointermove", function (event) {
var p = shopPointers[event.pointerId];
if (!p) return;
var now = performance.now();
var dx = event.clientX - p.x;
var dy = event.clientY - p.y;
var dt = Math.max(0.008, (now - p.t) / 1000);
p.x = event.clientX;
p.y = event.clientY;
p.t = now;
var list = activeShopPointers();
if (list.length >= 2) {
var pairKey = [list[0].id, list[1].id].sort().join(",");
var dist = pointerPairDist(list[0], list[1]);
if (pairKey === shopPinchPair && shopPinchDist > 4 && dist > 4) {
var deltaZoom = (shopPinchDist - dist) * 0.011;
if (global.Game3D && Game3D.addShopZoom) Game3D.addShopZoom(deltaZoom);
}
shopPinchPair = pairKey;
shopPinchDist = dist;
p.vx = 0;
p.vy = 0;
return;
}
var deltaYaw = dx * 0.0135;
var deltaPitch = dy * 0.0095;
p.vx = deltaYaw / dt;
p.vy = deltaPitch / dt;
if (global.Game3D && Game3D.addShopOrbit) Game3D.addShopOrbit(deltaYaw, deltaPitch, 0, 0);
else if (global.Game3D && Game3D.addShopYaw) Game3D.addShopYaw(deltaYaw, 0);
});
function endShopPointer(event) {
var p = shopPointers[event.pointerId];
if (!p) return;
var vx = p.vx * 0.42;
var vy = p.vy * 0.30;
delete shopPointers[event.pointerId];
var remain = activeShopPointers();
if (remain.length >= 2) {
shopPinchPair = [remain[0].id, remain[1].id].sort().join(",");
shopPinchDist = pointerPairDist(remain[0], remain[1]);
} else {
shopPinchPair = "";
shopPinchDist = 0;
}
if (remain.length === 0) {
if (global.Game3D && Game3D.addShopOrbit) Game3D.addShopOrbit(0, 0, vx, vy);
else if (global.Game3D && Game3D.addShopYaw) Game3D.addShopYaw(0, vx);
}
}
stageArea.addEventListener("pointerup", endShopPointer);
stageArea.addEventListener("pointercancel", endShopPointer);
stageArea.addEventListener("lostpointercapture", endShopPointer);
stageArea.addEventListener("wheel", function (event) {
if (G.screen !== "shop") return;
event.preventDefault();
if (global.Game3D && Game3D.addShopZoom) Game3D.addShopZoom(event.deltaY * 0.0032);
}, { passive: false });
}
var tutReplayBtn = $("#tutorialReplayBtn");
if (tutReplayBtn) {
tutReplayBtn.addEventListener("click", function () {
GameAudio.playClick();
startRun(0);
});
}
var submitNoteEl = $("#resultSubmitNote");
if (submitNoteEl) {
submitNoteEl.addEventListener("click", async function () {
if (Platform.hasPendingSave && Platform.hasPendingSave()) {
submitNoteEl.textContent = "正在重试保存…";
var retried = await Platform.retryPendingSave();
if (retried && retried.saved) {
G.saveError = false;
G.totalScore = retried.total || Platform.getTotalScore();
G.roundTotal = typeof retried.roundTotal === "number" ? retried.roundTotal : Platform.getCurrentRoundTotal();
G.roundScores = retried.roundScores || Platform.getCurrentRoundScores();
delete submitNoteEl.dataset.error;
submitNoteEl.classList.add("hidden");
toast("成绩已保存");
if (G.win && !G.isTutorialRun) autoSubmitScore();
} else if (retried && retried.stale) {
G.saveError = false;
G.totalScore = Platform.getTotalScore();
delete submitNoteEl.dataset.error;
submitNoteEl.classList.add("hidden");
toast("另一页面已更新更高进度，已同步最新存档");
} else {
submitNoteEl.dataset.error = "true";
submitNoteEl.textContent = "仍未保存成功，请稍后点此重试";
}
return;
}
if (Platform.hasPendingConfirm && Platform.hasPendingConfirm()) {
submitNoteEl.textContent = "正在重试保存确认状态…";
var confirmedSave = await Platform.retryPendingConfirm();
if (confirmedSave && confirmedSave.saved) {
G.submitted = true;
delete submitNoteEl.dataset.error;
submitNoteEl.classList.add("hidden");
toast("榜单确认状态已保存");
} else {
submitNoteEl.dataset.error = "true";
submitNoteEl.textContent = "本地确认状态仍未保存，请稍后点此重试";
}
return;
}
if (Platform.state && Platform.state.pendingSubmitScore > 0 && !G.submitted) {
submitNoteEl.textContent = "正在重试同步榜单…";
await autoSubmitScore();
}
});
}
$("#muteBtn").addEventListener("click", toggleMute);
$("#offsetRange").addEventListener("input", function () {
$("#offsetValue").textContent = $("#offsetRange").value + "ms";
});
$("#offsetRange").addEventListener("change", function () {
var val = Number($("#offsetRange").value) || 0;
if (Platform.setSetting) Platform.setSetting("offset", val);
else { Platform.state.settings.offset = val; Platform.save(); }
toast("判定偏移已保存：" + val + "ms");
});
$("#resetBtn").addEventListener("click", resetProgress);
$("#render3dBtn").addEventListener("click", toggleRender3d);
function chooseRevival(action) {
return async function () {
if (!G.dead || G.revived || G.revivePending) return;
G.revivePending = true;
var buttons = $$("#deathModal button");
buttons.forEach(function (button) { button.disabled = true; });
try { await action(); }
finally {
G.revivePending = false;
buttons.forEach(function (button) { button.disabled = false; });
}
};
}
var reviveShareBtn = $("#reviveShareBtn");
if (reviveShareBtn) reviveShareBtn.addEventListener("click", chooseRevival(reviveByShare));
$("#reviveCoinBtn").addEventListener("click", chooseRevival(reviveByCoin));
$("#endRunBtn").addEventListener("click", endRunFromDeath);
var deathHomeBtn = $("#deathHomeBtn");
if (deathHomeBtn) deathHomeBtn.addEventListener("click", returnToLobbyFromDeath);
var resultHomeBtn = $("#resultHomeBtn");
if (resultHomeBtn) resultHomeBtn.addEventListener("click", function () { showScreen("lobby"); });
document.addEventListener("visibilitychange", function () {
if (!document.hidden) checkFollowGuideReturn();
if (dual && G.finishAt != null) {
if (document.hidden && !G.finishHiddenAt) {
G.finishHiddenAt = performance.now();
GameAudio.freezeTransition(true);
} else if (!document.hidden && G.finishHiddenAt) {
G.finishAt += performance.now() - G.finishHiddenAt;
G.finishHiddenAt = null;
GameAudio.freezeTransition(false);
}
} else if (document.hidden && G.running && !G.dead && !G.paused) {
interruptHold();
G.autoPaused = true;
if (toon) G.motionPausedAt = performance.now();
G.paused = true;
GameAudio.pauseSong();
} else if (!document.hidden && G.autoPaused) {
G.autoPaused = false;
G.paused = false;
resumeTransport();
}
});
global.addEventListener("focus", checkFollowGuideReturn);
}
function applyState() {
GameAudio.setMuted(!!Platform.state.settings.muted);
$("#offsetRange").value = Platform.state.settings.offset;
$("#offsetValue").textContent = Platform.state.settings.offset + "ms";
updateLobby();
syncSettings();
if (global.Game3D) Game3D.setOutfit(Platform.state.equipped);
syncJacket();
}
function onKeyDown(event) {
var tag = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : "";
if (tag === "input" || tag === "textarea") return;
var action = KEY_ACTION_MAP[event.key];
if (action) {
event.preventDefault();
if (event.repeat) return;
press(action, event);
} else if (event.key === "Escape" && G.screen === "game") {
if (stage1) pauseRun();
else quitRun();
}
}
function onKeyUp(event) {
var action = KEY_ACTION_MAP[event.key];
if (!action) return;
event.preventDefault();
release(action, event);
}
function sleep(ms) {
return new Promise(function (resolve) { global.setTimeout(resolve, ms); });
}
function restartCountdownPop(el) {
if (!el) return;
el.classList.remove("pop");
void el.offsetWidth;
el.classList.add("pop");
}
function cleanupCountdown() {
G.countdown = 0;
var app = $("#app");
if (app) app.classList.remove("intro");
var overlay = $("#countdown");
if (overlay) overlay.classList.add("hidden");
var number = $("#countdownNumber");
if (number) {
number.classList.remove("go");
number.textContent = "3";
}
}
async function runCountdown(seq) {
var overlay = $("#countdown");
var number = $("#countdownNumber");
var skin = $("#countdownSkin");
var app = $("#app");
if (!overlay || !number) return;
G.countdown = 3.2;
if (app) app.classList.add("intro");
overlay.classList.remove("hidden");
var outfit = getOutfit();
var level = G.level || LEVELS[0];
var kicker = $("#countdownKicker");
var bpm = $("#countdownBpm");
if (kicker) kicker.textContent = level.tutorial
? "WARM UP · 热身关"
: ("STAGE 0" + (level.officialStage || 1) + " · " + level.difficulty);
if (skin) skin.textContent = level.title + " · " + level.artist;
if (bpm) bpm.textContent = level.bpm + " BPM";
if (outfit && outfit.short) {
}
for (var n = 3; n >= 1; n -= 1) {
if (seq !== G.runSeq) {
cleanupCountdown();
return;
}
number.classList.remove("go");
number.textContent = String(n);
restartCountdownPop(number);
GameAudio.playCountdownTick(n);
await sleep(820);
}
if (seq !== G.runSeq) {
cleanupCountdown();
return;
}
number.textContent = "GO!";
number.classList.add("go");
restartCountdownPop(number);
GameAudio.playCountdownGo();
if (global.Game3D && Game3D.burst) Game3D.burst();
await sleep(480);
cleanupCountdown();
}
async function startRun(levelIndex, continuous, singleStage) {
if (G.starting) return;
var index = typeof levelIndex === "number" ? levelIndex : (G.levelIndex || 0);
if (!Platform.isLevelUnlocked(index)) return;
if (index === (global.OFFICIAL_START || 1) && Platform.state && Platform.state.roundCompleted && Platform.beginNewRound) {
G.starting = true;
var prevRoundId = Platform.state.roundId || 1;
var startedNewRound = await Platform.beginNewRound();
if (!startedNewRound) {
G.starting = false;
updateLobby();
showScreen("lobby");
var syncedOther = (Platform.state.roundId || 1) !== prevRoundId || !Platform.state.roundCompleted;
toast(syncedOther ? "存档已在其他页面更新，已同步最新进度" : "本机存档暂不可写，请稍后再试");
return;
}
}
G.race=RunnerRace.create((Math.random()*4294967296)>>>0,LEVELS[index]);
G.owner = null;
G.zip = null;
G.starting = true;
G.lastIncident = null;
G.deathReview = null;
G.timingLock = null;
G.allPerfect = false;
G.continuous = !!continuous;
G.singleStage = !!singleStage;
G.autoSegue = false;
G.quickMotion = null;
G.pose = null;
G.lateral = G.vertical = G.drop = null;
G.bodyLean = G.bodyTarget = 0;
G.bodyAt = performance.now();
G.motionPausedAt = 0;
G.resumeHold = false;
fingers = Object.create(null);
if (stage2) {
G.finishAt = null;
G.introAt = null;
G.introElapsed = 0;
$("#finishSignal").classList.add("hidden");
setStage2Input(false);
$("#app").dataset.phase = "loading";
}
var seq = G.runSeq + 1;
G.runSeq = seq;
var randPart = (global.crypto && typeof global.crypto.randomUUID === "function")
? global.crypto.randomUUID()
: (Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10) + "-" + Math.random().toString(36).slice(2, 6));
G.runId = "run:" + randPart + ":" + seq + ":" + index;
hideDeathReview();
hideTimingCue();
hideDeathModal();
endSprint();
G.levelIndex = index;
G.level = LEVELS[index];
G.chart = Chart.generateLevel(G.level);
G.notes = G.chart.notes.map(function (note) {
return {
id: note.id,
bar: note.bar,
beat: note.beat,
time: note.time,
action: note.action,
lane: note.lane,
offset: note.offset || 0,
type: note.type,
duration: note.duration || 0,
started: false,
startedAt: 0,
hit: false,
missed: false,
grade: null
};
});
var manual = G.notes.filter(function (note) { return !!note.action; });
manual.forEach(function (note, i) {
if (note.type !== "gem") return;
var gap = Math.min(i ? note.time - manual[i - 1].time : Infinity,
i + 1 < manual.length ? manual[i + 1].time - note.time : Infinity);
note.judgeWindow = gap <= G.chart.beat * .51 ? Math.min(.24, gap / 2 + .000001) : .24;
});
G.songTime = 0;
G.score = 0;
G.passedLine = false;
clearUnclaimedInputs();
if (gestures) {
$("#passGauge").classList.remove("passed");
$("#passBurst").hidden = true;
global.clearTimeout(G.passBurstTimer);
}
G.judgeScore = 0;
G.obstacleScore = 0;
G.itemScore = 0;
G.clearScore = 0;
G.totalScore = 0;
G.combo = 0;
G.maxCombo = 0;
G.comboTierIndex = 0;
G.nextSprint = SPRINT_THRESHOLDS[0];
G.sprintActive = false;
G.sprintUntil = 0;
G.sprintThreshold = 0;
G.lives = 3;
G.maxLives = 3;
G.perfect = 0;
G.great = 0;
G.good = 0;
G.miss = 0;
G.coinsEarned = 0;
G.revived = false;
G.invincibleUntil = 0;
G.scoreMultiplier = 1;
G.boostUntil = 0;
G.scoringBoost = null;
G.scoringSprintEnd = 0;
G.lean = 0;
G.stumble = null;
G.actionAnim = null;
G.held.jump = false;
G.held.slide = false;
G.activeHold = null;
G.holdFailure = null;
G.tutorialFeedback = null;
G.raceLead = 0;
G.rush = null;
G.rushCooldownUntil = 0;
G.rushCount = 0;
syncRushOverlay(0);
G.effects = [];
G.particles = [];
G.shake = 0;
G.dead = false;
G.paused = false;
G.autoPaused = false;
G.running = false;
G.lastScore = null;
G.submitted = false;
G.win = false;
G.newBest = false;
G.justAllCleared = false;
if (!continuous) showScreen("game");
updateHUD();
updateLives();
hideSprintHud();
GameAudio.setMuted(!!Platform.state.settings.muted);
if (global.Game3D) {
Game3D.setOutfit(Platform.state.equipped);
syncJacket();
if (Game3D.setSprint) Game3D.setSprint(false);
if (Game3D.setBoost) Game3D.setBoost(false);
}
if (continuous) {
GameAudio.setBpm(G.level.bpm);
if (!GameAudio.takeSegue()) {
await GameAudio.loadTrack(G.level.audioKey);
await GameAudio.startSong(true);
}
G.running = true;
G.starting = false;
setStage2Input(true);
$("#app").dataset.phase = "play";
return;
}
await GameAudio.warmUp();
if (seq !== G.runSeq) {
G.starting = false;
return;
}
var trackOk = false;
try {
GameAudio.setBpm(G.level.bpm);
trackOk = await GameAudio.loadTrack(G.level.audioKey || G.level.key);
} catch (err) {
trackOk = false;
}
if (seq !== G.runSeq) {
G.starting = false;
return;
}
if (dual && !index) await GameAudio.preload(LEVELS[1].audioKey);
if (!trackOk) toast("配乐未加载，先用电子节拍开跑");
updateAudioBadge();
if (stage2) {
G.introAt = -1;
$("#app").classList.add("intro");
$("#countdown").classList.remove("hidden");
return;
}
await runCountdown(seq);
if (seq !== G.runSeq) {
G.starting = false;
return;
}
try {
await GameAudio.startSong();
} catch (err) {
}
if (seq !== G.runSeq) {
G.starting = false;
return;
}
G.lastFrame = global.performance && global.performance.now ? global.performance.now() : Date.now();
G.running = true;
G.starting = false;
updateAudioBadge();
}
function setStage2Input(enabled) {
padButtons.forEach(function (button) { button.disabled = !enabled; });
$("#quitBtn").disabled = !enabled;
}
function updateStage2Intro(now) {
if (G.introAt === null || G.introAt === undefined) return;
if (G.introAt < 0) G.introAt = now;
G.introElapsed = (now - G.introAt) / 1000;
var app = $("#app");
var number = $("#countdownNumber");
if (G.introElapsed >= 2) {
G.introAt = null;
app.classList.remove("intro");
app.dataset.phase = "go";
number.textContent = "GO";
number.classList.add("go");
restartCountdownPop(number);
G.goUntil = now + 420;
G.running = true;
G.starting = false;
setStage2Input(true);
GameAudio.startSong(true);
GameAudio.playCountdownGo();
if (global.Game3D) Game3D.burst();
return;
}
var digit = String(3 - Math.floor(G.introElapsed*1.5));
if (app.dataset.phase === digit) return;
app.dataset.phase = digit;
number.textContent = digit;
number.classList.remove("go");
restartCountdownPop(number);
GameAudio.playCountdownTick(Number(digit));
}
function crossFinish(now) {
if (G.lives <= 0) {
finishRun(false);
return;
}
G.running = false;
G.finishAt = now;
setStage2Input(false);
$("#app").dataset.phase = "finish";
clearUnclaimedInputs();
var celebrateAllClear = !isTutorialIndex(G.levelIndex) && G.levelIndex === LEVELS.length - 1;
$("#finishSignal span").textContent = isTutorialIndex(G.levelIndex)
? "热身完成"
: (celebrateAllClear ? "本轮冲线" : (stageLabel(G.level) + "通过"));
$("#finishSignal").classList.remove("segue");
$("#finishSignal").classList.remove("hidden");
endSprint();
if (G.lives > 0) GameAudio.playStageClear(celebrateAllClear);
if (global.Game3D) Game3D.burst();
}
function loop(now) {
requestAnimationFrame(loop);
var dt = Math.min(0.05, (now - (G.lastFrame || now)) / 1000);
G.lastFrame = now;
G.idleTime += dt;
if (stage2) {
updateStage2Intro(now);
if (G.goUntil && now >= G.goUntil) {
cleanupCountdown();
G.goUntil = 0;
$("#app").dataset.phase = "play";
}
if (G.finishAt != null && !G.finishHiddenAt && (dual
? GameAudio.getSongTime() >= G.chart.duration + .83
: now - G.finishAt >= 830)) {
G.finishAt = null;
$("#finishSignal").classList.add("hidden");
finishRun(true);
}
}
if (G.running && !G.paused && !G.dead) {
G.songTime = Math.max(0, GameAudio.getSongTime());
updateGame(G.songTime, dt);
} else if (G.deathReview) {
updateDeathReview(now, dt);
}
updateBeatCue();
updateTimingCue(now);
updateTutorial();
render(now / 1000);
}
var HOLD_RELEASE_PERFECT = 0.08;
var HOLD_RELEASE_GOOD = 0.12;
function holdCueBands(duration) {
var dur = Math.max(HOLD_RELEASE_GOOD, duration || 0.5);
var goodW = Math.min(100, (HOLD_RELEASE_GOOD / dur) * 100);
var sweetW = Math.min(goodW, (HOLD_RELEASE_PERFECT / dur) * 100);
return {
goodLeft: 100 - goodW, goodWidth: goodW,
sweetLeft: 100 - sweetW, sweetWidth: sweetW
};
}
function hideTimingCue() {
G.timingState = "";
var box = $("#timingCue");
if (!box) return;
box.hidden = true;
box.classList.remove("in-sweet", "in-good", "locked");
box.removeAttribute("data-grade");
}
function lockTimingCue(note, grade, timeLeft) {
var lead = 0.95;
var span = lead + VERTICAL_LATE;
var earlyWin = note.type === "hold" ? HOLD_EARLY : isRamp(note.action) ? RAMP_EARLY : OBSTACLE_EARLY;
var isHoldDone = note.type === "hold" && note.hit;
var bands = holdCueBands(note.duration);
var pos = isHoldDone
? Math.max(0, Math.min(100, (1 - Math.max(0, timeLeft || 0) / Math.max(0.05, note.duration)) * 100))
: Math.max(0, Math.min(100, ((lead - timeLeft) / span) * 100));
var glyphs = {
obstacle_jump: "↑", obstacle_slide: "↓",
obstacle_rampLeft: "↖", obstacle_rampRight: "↗",
hold_jump: "↑", hold_slide: "↓"
};
G.timingLock = {
until: performance.now() + 240,
mode: isHoldDone ? "hold" : "approach",
label: glyphs[note.type + "_" + note.action] || "●",
grade: grade,
pos: pos,
goodLeft: isHoldDone ? bands.goodLeft : ((lead - earlyWin) / span) * 100,
goodWidth: isHoldDone ? bands.goodWidth : ((earlyWin + VERTICAL_LATE) / span) * 100,
sweetLeft: isHoldDone ? bands.sweetLeft : ((lead - GREAT) / span) * 100,
sweetWidth: isHoldDone ? bands.sweetWidth : ((2 * GREAT) / span) * 100,
centerLeft: (lead / span) * 100
};
}
function updateTimingCue(now) {
var box = $("#timingCue");
if (!box) return;
if (!gestures || G.screen !== "game" || !G.running || G.paused || G.dead) {
hideTimingCue();
return;
}
G.timingState = "";
var offset = (Platform.state.settings.offset || 0) / 1000;
var actEl = $("#tcAction"), stateEl = $("#tcState");
var goodEl = $("#tcGood"), sweetEl = $("#tcSweet"), centerEl = $("#tcCenter");
var fillEl = $("#tcFill"), cursorEl = $("#tcCursor");
function setRail(gB, gH, sB, sH, cB, fH, curB) {
goodEl.style.bottom = gB.toFixed(1) + "%";
goodEl.style.height = gH.toFixed(1) + "%";
sweetEl.style.bottom = sB.toFixed(1) + "%";
sweetEl.style.height = sH.toFixed(1) + "%";
if (cB != null) centerEl.style.bottom = cB.toFixed(1) + "%";
if (fH != null) fillEl.style.height = fH.toFixed(1) + "%";
cursorEl.style.bottom = curB.toFixed(1) + "%";
}
var interrupted = (G.owner && G.owner.stage === "interrupted") || G.resumeHold;
if (interrupted) {
var ih = (G.owner && G.owner.note) || G.activeHold;
if (ih) {
var iBands = holdCueBands(ih.duration);
var iEnd = ih.time + ih.duration + (G.owner ? G.owner.offset : offset);
var ip = Math.max(0, Math.min(1, 1 - (iEnd - G.songTime) / Math.max(0.05, ih.duration)));
box.hidden = false;
box.dataset.mode = "hold";
box.removeAttribute("data-grade");
box.classList.remove("locked", "in-sweet", "in-good");
G.timingState = "";
actEl.textContent = ih.action === "jump" ? "↑" : "↓";
stateEl.textContent = "续按";
setRail(iBands.goodLeft, iBands.goodWidth, iBands.sweetLeft, iBands.sweetWidth, null, ip * 100, ip * 100);
return;
}
}
if (G.owner && G.owner.stage === "pregrab" && G.owner.note) {
var ph = G.owner.note;
var pBands = holdCueBands(ph.duration);
box.hidden = false;
box.dataset.mode = "hold";
box.removeAttribute("data-grade");
box.classList.remove("locked", "in-good");
box.classList.add("in-sweet");
G.timingState = "sweet";
actEl.textContent = ph.action === "jump" ? "↑" : "↓";
stateEl.textContent = "按住";
setRail(pBands.goodLeft, pBands.goodWidth, pBands.sweetLeft, pBands.sweetWidth, null, 0, 0);
return;
}
if (G.activeHold) {
var h = G.activeHold;
var holdEnd = h.time + h.duration + (G.owner ? G.owner.offset : offset);
var remain = holdEnd - G.songTime;
var p = Math.max(0, Math.min(1, 1 - remain / Math.max(0.05, h.duration)));
var bands = holdCueBands(h.duration);
var inSweet = remain <= HOLD_RELEASE_PERFECT + .000001;
var inGood = !inSweet && remain <= HOLD_RELEASE_GOOD + .000001;
box.hidden = false;
box.dataset.mode = "hold";
box.removeAttribute("data-grade");
box.classList.remove("locked");
box.classList.toggle("in-sweet", inSweet);
box.classList.toggle("in-good", inGood);
G.timingState = inSweet ? "sweet" : inGood ? "good" : "";
actEl.textContent = h.action === "jump" ? "↑" : "↓";
stateEl.textContent = inSweet ? "松手" : inGood ? "可松" : remain <= 0.30 ? "将到" : "按住";
setRail(bands.goodLeft, bands.goodWidth, bands.sweetLeft, bands.sweetWidth, null, p * 100, p * 100);
return;
}
var lead = 0.95;
var span = lead + VERTICAL_LATE;
var upcoming = null;
for (var i = 0; i < G.notes.length; i += 1) {
var n = G.notes[i];
if ((n.type !== "obstacle" && n.type !== "hold") || n.hit || n.missed || n.started) continue;
var tl = n.time + offset - G.songTime;
if (tl < -VERTICAL_LATE) continue;
if (tl <= lead) upcoming = { note: n, timeLeft: tl };
break;
}
if (G.timingLock && now < G.timingLock.until && (!upcoming || upcoming.timeLeft > 0.62)) {
var lk = G.timingLock;
box.hidden = false;
box.dataset.mode = lk.mode;
box.dataset.grade = lk.grade;
box.classList.add("locked");
box.classList.remove("in-good");
var lockSweet = lk.grade === "perfect" || lk.grade === "great";
box.classList.toggle("in-sweet", lockSweet);
G.timingState = lockSweet ? "sweet" : "good";
actEl.textContent = lk.label;
stateEl.textContent = lk.grade === "perfect" ? "完美" : lk.grade === "great" ? "极佳" : "通过";
setRail(lk.goodLeft, lk.goodWidth, lk.sweetLeft, lk.sweetWidth,
lk.mode === "hold" ? null : lk.centerLeft, lk.mode === "hold" ? lk.pos : null, lk.pos);
return;
}
if (!upcoming) {
hideTimingCue();
return;
}
var note = upcoming.note, timeLeft = upcoming.timeLeft;
var earlyWin = note.type === "hold" ? HOLD_EARLY : isRamp(note.action) ? RAMP_EARLY : OBSTACLE_EARLY;
var goodBottom = ((lead - earlyWin) / span) * 100;
var goodHeight = ((earlyWin + VERTICAL_LATE) / span) * 100;
var sweetBottom = ((lead - GREAT) / span) * 100;
var sweetHeight = ((2 * GREAT) / span) * 100;
var centerBottom = (lead / span) * 100;
var cursorPct = Math.max(0, Math.min(100, ((lead - timeLeft) / span) * 100));
var sweet = Math.abs(timeLeft) <= GREAT;
var inEarlyGood = !sweet && timeLeft <= earlyWin && timeLeft >= -VERTICAL_LATE;
var actionGlyphs = {
obstacle_jump: "↑", obstacle_slide: "↓",
obstacle_rampLeft: "↖", obstacle_rampRight: "↗",
hold_jump: "↑", hold_slide: "↓"
};
box.hidden = false;
box.dataset.mode = "approach";
box.removeAttribute("data-grade");
box.classList.remove("locked");
box.classList.toggle("in-sweet", sweet);
box.classList.toggle("in-good", inEarlyGood);
G.timingState = sweet ? "sweet" : inEarlyGood ? "good" : "";
actEl.textContent = actionGlyphs[note.type + "_" + note.action] || "●";
stateEl.textContent = sweet ? "最佳" : (timeLeft <= earlyWin && timeLeft > GREAT) ? "可划" : timeLeft < -GREAT ? "快划" : "准备";
setRail(goodBottom, goodHeight, sweetBottom, sweetHeight, centerBottom, null, cursorPct);
}
function deathReviewCaption() {
var inc = G.lastIncident;
if (!inc) return "生命耗尽";
var map = {
bar_hit: inc.action === "jump" ? "撞到低栏 · 需要上滑起跳"
: inc.action === "rampLeft" ? "撞到左坡 · 从下往左上划弧"
: inc.action === "rampRight" ? "撞到右坡 · 从下往右上划弧"
: "撞到高栏 · 需要下滑钻过",
pipe_entry: "撞到管口 · 下滑并按住",
pipe_mid: "管道松手太早 · 需按住通过",
fly_entry: "错过滑索 · 上滑并按住",
fly_mid: "滑索松手太早 · 坠落"
};
return map[inc.kind] || "失误出局";
}
function hideDeathReview() {
var el = $("#deathReview");
if (!el) return;
el.classList.add("hidden");
el.style.setProperty("--dim", "0");
var tag = $("#deathReviewTag");
if (tag) tag.hidden = true;
}
function updateDeathReview(now, dt) {
var rev = G.deathReview;
if (!rev || rev.modalShown) return;
if (document.hidden) return;
var el = $("#deathReview");
var tag = $("#deathReviewTag");
var step = Math.min(Math.max(0, dt || 0), 0.05);
rev.elapsed += step * 1000;
var elapsed = rev.elapsed;
if (elapsed < rev.slowDur) {
rev.visualTime += step * 0.28;
if (dual) sampleMotion(now);
if (el) el.style.setProperty("--dim", "0.16");
} else if (elapsed < rev.totalDur) {
rev.frozen = true;
var u = Math.max(0, Math.min(1, (elapsed - rev.slowDur) / Math.max(1, rev.totalDur - rev.slowDur)));
var eased = u * u * (3 - 2 * u);
if (el) el.style.setProperty("--dim", (0.16 + 0.48 * eased).toFixed(3));
} else {
rev.frozen = true;
rev.modalShown = true;
if (tag) tag.hidden = true;
if (rev.canRevive) {
if (el) el.style.setProperty("--dim", "0.42");
showDeathModal();
} else {
if (el) el.style.setProperty("--dim", "0.64");
finishRun(false);
}
}
}
function updateBeatCue() {
var cue = null;
var state = null;
if (G.running && !G.dead && !G.paused) {
if (G.activeHold) {
cue = G.activeHold.action;
state = "holding";
} else {
var offset = (Platform.state.settings.offset || 0) / 1000;
for (var i = 0; i < G.notes.length; i += 1) {
var note = G.notes[i];
if (!note.action || note.type === "boost" || note.hit || note.missed) continue;
var until = note.time + offset - G.songTime;
if (until < -lateWindow(note)) continue;
if (until <= 0.58) {
cue = note.action;
state = until > GREAT ? "approach" : "beat";
}
break;
}
}
}
padButtons.forEach(function (pad) {
var next = pad.getAttribute("data-action") === cue ? state : null;
if (next === pad.getAttribute("data-beat")) return;
if (next) pad.setAttribute("data-beat", next);
else pad.removeAttribute("data-beat");
});
}
function lessonFor(note) {
if (note.type === "pickup") return "center";
if (note.type === "boost") return "boost";
if (note.type === "hold") return note.action === "jump" ? "fly" : "drill";
return note.action;
}
function showTutorialFeedback(zone, title, hint) {
G.tutorialFeedback = { zone: zone, title: title, hint: hint, until: G.songTime + 0.86 };
}
function updateTutorial() {
if (!tutorialCard || !tutorialRegions) return;
var active=G.running && !G.paused && !G.dead && G.level && G.level.tutorial;
var zone = null;
var title = "";
var hint = "";
var progress = null;
var result = false;
var coachAction = "";
if(active && (!G.activeHold || G.resumeHold)){
var offset=(Platform.state.settings.offset || 0)/1000;
var note=G.activeHold || G.notes.find(function(n){return n.action && !n.hit && !n.missed && n.time+offset+lateWindow(n)>=G.songTime;});
if(note && note.time+offset-G.songTime<=1.2){
zone=lessonFor(note);coachAction=note.action;
var previous=G.notes.filter(function(n){return n.time<note.time && lessonFor(n)===zone;});
var repeats=previous.length;
if(repeats && previous[repeats-1].missed)repeats=0;
var labels={left:"向左滑",right:"向右滑",jump:"向上滑",slide:"向下滑",fly:"上滑按住",drill:"下滑按住",rampLeft:"左上划弧",rampRight:"右上划弧"};
var arrows={left:"←",right:"→",jump:"↑",slide:"↓",rampLeft:"↖",rampRight:"↗"};
if(repeats<2 || G.resumeHold)title=G.resumeHold?"沿原方向滑住":repeats?arrows[note.action]:labels[zone];
tutorialCard.dataset.repeat=String(repeats);
tutorialCard.style.setProperty("--beat",120/G.level.bpm+"s");
tutorialCard.style.setProperty("--dx",(note.action==="left"||note.action==="rampLeft")?"-24px":(note.action==="right"||note.action==="rampRight")?"24px":"0px");
tutorialCard.style.setProperty("--dy",(note.action==="jump"||isRamp(note.action))?"-20px":note.action==="slide"?"20px":"0px");
if(G.activeHold)progress=Math.max(0,Math.min(1,(G.songTime-note.time-offset)/note.duration));
}
if(!G.activeHold && G.tutorialFeedback && G.tutorialFeedback.until-G.songTime>.62){title="✓";result=true;}
}
tutorialCard.hidden = !title;
if (tutorialTitle.textContent !== title) tutorialTitle.textContent = title;
if (tutorialHint.textContent !== hint) tutorialHint.textContent = hint;
var accent = zone === "drill" ? "slide" : (zone === "fly" ? "jump" : zone);
if (tutorialCard.getAttribute("data-lesson") !== (accent || "")) tutorialCard.setAttribute("data-lesson", accent || "");
if (stage2) {
var align = coachAction || accent || "";
if (tutorialCard.dataset.align !== align) tutorialCard.dataset.align = align;
}
tutorialHold.hidden = progress === null;
if (progress !== null) tutorialHold.value = progress;
var region = zone === "boost" ? "center" : (zone === "left" || zone === "right" || zone === "center" ? zone : "");
G.tutorialZone = region;
if (tutorialRegions.getAttribute("data-active") !== region) tutorialRegions.setAttribute("data-active", region);
if (result && !tutorialRegions.hasAttribute("data-result")) tutorialRegions.setAttribute("data-result", "");
else if (!result && tutorialRegions.hasAttribute("data-result")) tutorialRegions.removeAttribute("data-result");
}
function updateGame(time, dt) {
if (!G.chart || G.resumeHold) return;
if (G.race) G.race.combo = G.combo;
RunnerRace.advance(G.race,time,G.level.bpm,G.level.beatOffset);
if (G.owner && G.owner.stage === "pregrab" && time >= G.owner.contact) {
startHold(G.owner.note, G.owner.grade, time);
}
if (G.autoSegue && time >= G.chart.duration - .65 && G.lives > 0) {
GameAudio.queueSegue(G.level, LEVELS[1]);
}
if (time >= G.chart.duration) {
if (stage2) crossFinish(global.performance.now());
else finishRun(true);
return;
}
if (G.sprintActive && time >= G.sprintUntil) endSprint();
if (G.stumble && time >= G.stumble.end) G.stumble = null;
if (G.sprintActive && G.sprintThreshold > 0) {
G.raceLead = Math.min(0.80, G.raceLead + dt * 0.23);
}
for (var i = 0; i < G.notes.length; i += 1) {
var note = G.notes[i];
if (note.type === "boost" || note.type === "pickup") {
if (!note.hit && time >= note.time) {
if (note.type === "boost") collectBoost(note);
else collectPickup(note);
}
continue;
}
if (note.type === "hold") {
if (note.hit || note.missed) continue;
var holdOffset = toon ? (Platform.state.settings.offset || 0) / 1000 : 0;
if (note.started) {
var holdEnd = note.time + note.duration + (G.owner ? G.owner.offset : 0);
if (time >= holdEnd) {
completeHold(note);
} else if (!G.resumeHold && !G.held[note.action] && (toon || (time - note.startedAt > HOLD_RELEASE_GRACE && time < holdEnd - 0.08))) {
failHold(note);
}
} else {
var holdEarly = note.time + holdOffset - time;
var hi = G.holdInput[note.action];
var holdAlive = !!(hi && !hi.hitNote &&
(hi.source !== "touch" || (swipe && swipe.id === hi.id && swipe.action === note.action && !swipe.hitNote && fingers[hi.id] === swipe)));
if (!G.owner && G.held[note.action] && holdAlive &&
holdEarly <= HOLD_EARLY && holdEarly >= -VERTICAL_LATE) {
var blockedEarlier = false;
for (var bi = 0; bi < i; bi += 1) {
var prev = G.notes[bi];
if (prev.action && !prev.hit && !prev.missed && !prev.started && prev.time + holdOffset + lateWindow(prev) >= time) {
blockedEarlier = true;
break;
}
}
if (!blockedEarlier) {
var catchGrade = Math.abs(holdEarly) <= PERFECT ? "perfect" : Math.abs(holdEarly) <= GREAT ? "great" : "good";
G.owner = {
runId: G.runSeq, noteId: note.id, note: note,
source: hi.source,
ownerId: hi.id,
offset: holdOffset, contact: note.time + holdOffset,
grade: catchGrade, stage: "pregrab"
};
hi.hitNote = true;
if (hi.source === "touch" && swipe && swipe.id === hi.id) swipe.hitNote = true;
if (holdEarly <= PERFECT) startHold(note, catchGrade, time);
}
} else if (time > note.time + VERTICAL_LATE + holdOffset) {
failHold(note);
}
}
if (G.dead) break;
continue;
}
if (!note.hit && !note.missed && isRamp(note.action)) {
var rOff = toon ? (Platform.state.settings.offset || 0) / 1000 : 0;
var rLeft = note.time + rOff - time;
var activeRamp = toon ? G.vertical : G.quickMotion;
var rampAir = (G.pose && G.pose.air > 0.12) || (activeRamp && isRamp(activeRamp.type));
var recentVault = !!(G.lastRampVault && G.lastRampVault.runSeq === G.runSeq &&
G.lastRampVault.action === note.action && Math.abs(note.time + rOff - G.lastRampVault.time) <= 0.72);
var activeClear = !!(activeRamp && activeRamp.type === note.action && !activeRamp.rampNote && rampAir &&
rLeft <= 0.16 && rLeft >= -lateWindow(note));
if (activeClear || (recentVault && rLeft <= 0.12)) {
G.lastRampVault = null;
var rGrade = Math.abs(rLeft) <= PERFECT ? "perfect" : Math.abs(rLeft) <= GREAT ? "great" : "good";
lockTimingCue(note, rGrade, rLeft);
hitNote(note, rGrade);
}
}
if (!note.hit && !note.missed && time > note.time + lateWindow(note) + (toon ? (Platform.state.settings.offset || 0) / 1000 : 0)) {
missNote(note);
}
if (G.dead) break;
}
if (G.boostUntil && time > G.boostUntil) {
G.boostUntil = 0;
if (global.Game3D && Game3D.setBoost) Game3D.setBoost(false);
}
syncRushOverlay(time);
if (dual) sampleMotion(performance.now());
else G.lean += (0 - G.lean) * Math.min(1, dt * 10);
G.shake = Math.max(0, G.shake - dt * 3.2);
if (G.actionAnim) {
G.actionAnim.t -= dt;
if (G.actionAnim.t <= 0) G.actionAnim = null;
}
updateEffects(dt);
updateHUD();
}
function sampleMotion(now) {
var songT = (G.dead && G.deathReview) ? G.deathReview.visualTime : (G.songTime || 0);
var m = toon ? G.vertical : G.quickMotion;
var p = G.pose || (G.pose = { x: 0, air: 0, low: 0, land: 0, bank: 0, surge: 0, rampX: 0, pitch: 0 });
p.x = p.air = p.low = p.land = p.bank = p.surge = p.rampX = p.pitch = 0;
if (m) {
var age = Math.max(0, now - m.at);
var rise = Math.min(1, age / m.peak);
var plateauEnd = m.plateauEnd || m.peak;
var fall = Math.max(0, Math.min(1, (age - plateauEnd) / (m.end - plateauEnd)));
var tail = 1 - fall * fall * (3 - 2 * fall);
var steerRise = m.x === 0 ? .10 + .90 * rise : rise;
p.x = (m.x + (m.side - m.x) * steerRise) * tail;
var lift = .11 + .89 * Math.sin(rise * Math.PI / 2);
if (isRamp(m.type)) {
var rDir = m.type === "rampLeft" ? -1 : 1;
if (m.rampNote && global.RunnerRace) {
var rv = (G.race && G.race.v) || 9;
var rampZ = RunnerRace.contact(m.rampNote.time, songT, rv);
var lipZ = RunnerRace.contact(m.rampNote.time, m.climbEnd, rv);
var lipSurge = Math.max(-0.55, Math.min(0.45, (lipZ - 0.48) - 2.0));
if (songT < m.climbStart) {
var pre = Math.max(0, Math.min(1, (songT - m.hitSongT) / Math.max(0.02, m.climbStart - m.hitSongT)));
var sp = pre * pre * (3 - 2 * pre);
p.rampX = rDir * 0.34 * sp;
p.air = 0.04 * sp;
p.bank = rDir * 0.42 * sp;
p.pitch = 0.06 * sp;
p.surge = 0;
} else if (songT <= m.climbEnd) {
var c = Math.max(0, Math.min(1, (songT - m.climbStart) / Math.max(0.02, m.climbEnd - m.climbStart)));
var curve = Math.sin(c * Math.PI / 2);
var startOff = Math.max(-0.10, Math.min(0.48, 2.0 - RunnerRace.contact(m.rampNote.time, m.climbStart, rv)));
var deckOff = startOff + (-0.48 - startOff) * c;
p.rampX = rDir * (0.34 + 0.28 * curve);
p.air = 0.04 + 0.94 * (1 - Math.cos(c * Math.PI / 2));
p.bank = rDir * (0.42 + 0.58 * curve);
p.pitch = 0.06 + 0.30 * curve;
p.surge = Math.max(-0.55, Math.min(0.45, (rampZ + deckOff) - 2.0));
} else {
var f = Math.max(0, Math.min(1, (songT - m.climbEnd) / Math.max(0.05, m.flightEnd - m.climbEnd)));
var easeOut = 1 - f * f * (3 - 2 * f);
p.rampX = rDir * 0.62 * Math.pow(1 - f, 1.35);
p.air = 0.98 * (1 - f * f) + 0.52 * Math.sin(f * Math.PI);
p.surge = lipSurge * (1 - f) - 0.72 * Math.sin(Math.pow(f, 0.75) * Math.PI);
p.bank = rDir * easeOut * (1 - 0.35 * f);
p.pitch = 0.36 * (1 - 2.1 * f) * (1 - f);
p.land = 0.78 * Math.sin(Math.PI * f) * f * f;
}
} else if (age <= m.peak) {
var fc = age / m.peak;
var fCurve = Math.sin(fc * Math.PI / 2);
p.rampX = rDir * 0.62 * fCurve;
p.air = 0.96 * (1 - Math.cos(fc * Math.PI / 2));
p.bank = rDir * fCurve;
p.pitch = 0.34 * fCurve;
p.surge = -0.24 * fCurve;
} else {
var ff = Math.max(0, Math.min(1, (age - m.peak) / Math.max(1, m.end - m.peak)));
var fEase = 1 - ff * ff * (3 - 2 * ff);
p.rampX = rDir * 0.62 * Math.pow(1 - ff, 1.35);
p.air = 0.96 * (1 - ff * ff) + 0.56 * Math.sin(ff * Math.PI);
p.surge = -(0.24 * (1 - ff) + 0.72 * Math.sin(Math.pow(ff, 0.75) * Math.PI));
p.bank = rDir * fEase * (1 - 0.35 * ff);
p.pitch = 0.34 * (1 - 2.1 * ff) * (1 - ff);
p.land = 0.78 * Math.sin(Math.PI * ff) * ff * ff;
}
} else if (m.type === "jump") {
p.air = .65 * lift * tail;
p.land = .65 * Math.sin(Math.PI * fall) * fall;
}
if (m.type === "slide") p.low = lift * tail;
if (m.type === "release") {
var recover = Math.max(0, 1 - age / m.end);
p.air = m.air * recover;
p.low = m.low * recover;
}
if (m.rampNote ? songT >= m.flightEnd : age >= m.end) { if (toon) G.vertical = null; else G.quickMotion = null; }
}
var preSlide = G.holdInput.slide;
var holdingPreSlide = !!(G.held.slide && preSlide && !preSlide.hitNote &&
(preSlide.source !== "touch" || (swipe && swipe.id === preSlide.id && swipe.action === "slide")));
if ((G.owner && G.owner.stage === "pregrab" && G.owner.note && G.owner.note.action === "slide") || holdingPreSlide) {
p.low = Math.max(p.low, 0.92);
}
if (G.activeHold) {
if (G.activeHold.action === "slide") p.low = Math.max(p.low, 1);
else if(G.zip){
if(!Game3D.isEnabled())G.zip.height=(2.47-.2*Math.max(0,Math.min(1,(songT-G.activeHold.time)/G.activeHold.duration))-1.764)*Math.min(1,Math.max(0,(songT-G.zip.t)/.20));
p.air=G.zip.height||0;
}
}
if(G.zip && G.zip.stage==="release" && !G.activeHold){
var departure=Math.max(0,Math.min(1,(songT-G.zip.t)/.48));
if(departure<1) p.air=Math.max(p.air,(G.zip.height||0)*(1-departure*departure)+.23*Math.sin(Math.PI*departure));
else if(G.zip.landed || !global.Game3D || !Game3D.isEnabled()) G.zip=null;
}
if (toon) {
if (m && m.takeover && age < 35) {
var u = age / 35, blend = u*u*(3-2*u);
p.air = m.takeover.air*(1-blend) + .035*m.takeover.velocity*u*(1-u)*(1-u) + p.air*blend;
p.low = m.takeover.low*(1-blend) + p.low*blend;
}
var lateral = ToonV4.spring(G.lateral, now);
p.x = lateral.steer;
p.sampledAt = now;
var elapsed = Math.max(0, now - (G.bodyAt || now));
if (elapsed > 0) {
var lag = (p.x-G.bodyTarget)*18/elapsed;
G.bodyLean = p.x-lag+(G.bodyLean-G.bodyTarget+lag)*Math.exp(-elapsed/18);
}
G.bodyTarget=p.x;
G.bodyAt = now;
if (G.drop) {
var d = G.drop, t = Math.max(0,songT - d.time);
if (t < .52) p.air = Math.max(p.air, d.height + d.velocity*t - .5*d.gravity*t*t);
else {
if (!d.landed) {
d.landed = true;
GameAudio.playLandThud();
G.shake = Math.max(.86, G.shake);
if (global.Game3D && Game3D.isEnabled()) Game3D.landImpact();
}
p.land = Math.max(p.land, Math.max(0,1-(t-.52)/.38));
if (t >= .90) G.drop = null;
}
}
}
G.lean = p.x;
}
function recoverHold(note) {
if (!dual) return;
sampleMotion(performance.now());
G.quickMotion = { type: "release", at: performance.now(), peak: 1, end: 90,
x: 0, side: 0, air: G.pose.air, low: G.pose.low };
if (toon) G.vertical = G.quickMotion;
}
function press(action, event, source, id) {
source = source || "keyboard";
id = id == null ? event.code || event.key || action : id;
if (G.owner && G.owner.stage === "interrupted" && !G.paused && !document.hidden && G.running && !G.dead) {
if (G.owner.note.action !== action) return;
G.owner.source = source;
G.owner.ownerId = id;
G.owner.stage = G.activeHold ? "ride" : "pregrab";
G.held[action] = true;
G.holdInput[action] = { source: source, id: id, hitNote: true };
G.resumeHold = false;
resumeTransport();
return;
}
if (G.owner) return;
if (!G.running || G.paused || G.dead || !ACTION_META[action]) return;
var protectedScore = !toon && G.stumble && G.songTime - G.stumble.start < .32;
if (dual) {
var now = performance.now();
sampleMotion(now);
var ramp = isRamp(action);
if (ramp) G.lastRampVault = { action: action, time: G.songTime, runSeq: G.runSeq };
var side = action === "left" || action === "rampLeft" ? -1 : action === "right" || action === "rampRight" ? 1 : 0;
G.quickMotion = { type: action, at: now, x: G.lean, side: side,
peak: ramp ? 185 : action === "jump" ? 78 : action === "slide" ? 58 : 35,
end: ramp ? 580 : action === "jump" ? 295 : action === "slide" ? 265 : 100 };
if (toon) {
if (side && !ramp) {
var prior = ToonV4.spring(G.lateral, now);
G.lateral = {at:now, side:side, x:prior.x, v:prior.v};
}
if (!side || ramp) {
if (G.drop) {
G.quickMotion.takeover = {air:G.pose.air,low:G.pose.low,
velocity:G.drop.landed ? 0 : G.drop.velocity-G.drop.gravity*Math.max(0,G.songTime-G.drop.time)};
G.drop=null;
}
G.vertical = G.quickMotion;
}
}
G.actionAnim = null;
if (!side) {
G.held[action] = true;
G.holdInput[action] = { source: source, id: id, hitNote: false };
}
sampleMotion(now);
if (protectedScore) return false;
} else if (protectedScore) return false;
else if (action === "left") G.lean = -1;
else if (action === "right") G.lean = 1;
else {
if (!isRamp(action)) {
G.held[action] = true;
G.holdInput[action] = { source: source, id: id, hitNote: false };
}
var duration = action === "jump" || isRamp(action) ? 0.43 : 0.40;
G.actionAnim = { type: action, t: duration, duration: duration };
}
var offset = (Platform.state.settings.offset || 0) / 1000;
if (toon && G.resumeHold) {
if (G.activeHold && G.activeHold.action===action) {
G.resumeHold=false;
GameAudio.resumeSong();
}
return false;
}
var time = GameAudio.getInputSongTime(event);
var vertical = action === "jump" || action === "slide" || isRamp(action);
var best = null, bestDiff = Infinity;
for (var i = 0; i < G.notes.length; i += 1) {
var candidate = G.notes[i];
if (!candidate.action) continue;
if (vertical) {
if (candidate.hit || candidate.started || candidate.missed) continue;
if (candidate.action !== action) {
if (!isRamp(action) && candidate.time + offset + lateWindow(candidate) >= time) break;
continue;
}
}
var diff = Math.abs(candidate.time + offset - time);
if (diff < bestDiff) { best = candidate; bestDiff = diff; }
}
if (!best || best.action !== action || best.hit || best.missed || best.started) return false;
var early = best.time + offset - time;
var windowSec = lateWindow(best);
if (vertical && early > 0) windowSec = best.type === "hold" ? HOLD_EARLY : isRamp(best.action) ? RAMP_EARLY : OBSTACLE_EARLY;
if (bestDiff > windowSec + .000001) return false;
var grade = bestDiff <= PERFECT ? "perfect" : bestDiff <= GREAT ? "great" : "good";
if (G.holdInput[action] && G.holdInput[action].source === source && G.holdInput[action].id === id) {
G.holdInput[action].hitNote = true;
}
if (best.type === "obstacle") lockTimingCue(best, grade, early);
if (best.type === "hold") {
G.owner = {runId:G.runSeq, noteId:best.id, note:best, source:source, ownerId:id,
offset:offset, contact:best.time+offset, grade:grade, stage:"pregrab"};
if (early <= PERFECT) startHold(best, grade, time);
} else hitNote(best, grade);
return true;
}
function release(action, event, source, id) {
source = source || "keyboard";
id = id == null ? event.code || event.key || action : id;
if (G.owner) {
if (!ownerMatches(source, id) || G.owner.stage === "interrupted") return;
if (G.owner.stage === "pregrab") G.owner = null;
}
if (action !== "jump" && action !== "slide") return;
var hi = G.holdInput[action];
if (hi && (hi.source !== source || hi.id !== id)) {
if (!G.owner) return;
} else {
G.holdInput[action] = null;
G.held[action] = false;
}
var hold = G.activeHold;
if (!hold || hold.action !== action || hold.missed || hold.hit) return;
if (toon && G.paused) return;
var holdEnd = hold.time + hold.duration + (G.owner ? G.owner.offset : 0);
var remaining = holdEnd - GameAudio.getInputSongTime(event);
if (remaining > HOLD_RELEASE_GOOD + .000001) failHold(hold);
else if (dual) {
if (remaining > HOLD_RELEASE_PERFECT + .000001 && hold.grade !== "good") {
var adjustment = hold.startPoints - hold.goodStartPoints;
G.judgeScore -= adjustment;
G.score -= adjustment;
if (hold.grade === "perfect") G.coinsEarned -= 1;
hold.grade = "good";
}
completeHold(hold, Math.max(0, remaining));
}
}
function showJudge(grade, detail) {
var layer = $("#judgeLayer");
var text = $("#judgeText");
var combo = $("#comboValue");
if (!layer || !text) return;
text.className = "judge-text " + grade;
text.textContent = grade === "perfect" ? "PERFECT" : grade === "great" ? "GREAT" : grade === "good" ? "GOOD" : "MISS";
if (detail) {
var label = document.createElement("small");
label.textContent = " · " + detail;
text.appendChild(label);
}
layer.classList.add("show");
text.classList.remove("pop");
void text.offsetWidth;
text.classList.add("pop");
if (judgeTimer) global.clearTimeout(judgeTimer);
var hold = grade === "perfect" ? 450 : grade === "great" ? 380 : grade === "good" ? 320 : 500;
judgeTimer = global.setTimeout(function () {
layer.classList.remove("show");
}, hold);
if (!toon && combo && grade !== "miss") {
combo.classList.remove("pop");
void combo.offsetWidth;
combo.classList.add("pop");
}
}
function comboInfoFor(combo) {
var index = 0;
for (var i = COMBO_TIERS.length - 1; i >= 0; i -= 1) {
if (combo >= COMBO_TIERS[i].min) {
index = i;
break;
}
}
var tier = COMBO_TIERS[index];
var next = COMBO_TIERS[index + 1];
var progress = next ? (combo - tier.min) / (next.min - tier.min) : 1;
return {
index: index,
mult: tier.mult,
name: tier.name,
progress: Math.max(0, Math.min(1, progress))
};
}
function currentMultiplier(chartTime) {
var sprintBonus = Math.round(chartTime * 1000) < G.scoringSprintEnd ? 0.5 : 0;
return comboInfoFor(G.combo).mult + sprintBonus;
}
function nextSprintThreshold(combo) {
for (var i = 0; i < SPRINT_THRESHOLDS.length; i += 1) {
if (SPRINT_THRESHOLDS[i] > combo) return SPRINT_THRESHOLDS[i];
}
return Infinity;
}
function applyCombo(count, chartTime) {
if (!count) return;
G.combo += count;
G.maxCombo = Math.max(G.maxCombo, G.combo);
var info = comboInfoFor(G.combo);
if (info.index > G.comboTierIndex) {
G.comboTierIndex = info.index;
var hud = $("#comboHud");
if (hud) {
hud.classList.remove("big");
void hud.offsetWidth;
hud.classList.add("big");
}
if (info.index >= 2) showMilestone("COMBO " + G.combo);
}
if (G.combo >= G.nextSprint && G.nextSprint !== Infinity) {
var threshold = G.nextSprint;
G.nextSprint = nextSprintThreshold(G.combo);
G.scoringSprintEnd = Math.round((chartTime + SPRINT_DURATION) * 1000);
}
}
function resetCombo() {
G.scoringSprintEnd = 0;
G.combo = 0;
G.comboTierIndex = 0;
G.nextSprint = SPRINT_THRESHOLDS[0];
endSprint();
}
function triggerRushCutin(kind, tag, sub) {
if (!G.running || G.paused || G.dead || G.activeHold || G.stumble) return;
if (kind !== "boost" && G.songTime < G.rushCooldownUntil) return;
var duration = kind === "boost" ? 0.92 : 0.86;
G.rushCount = (G.rushCount || 0) + 1;
G.rush = {
start: G.songTime,
duration: duration,
side: G.rushCount % 2 ? 1 : -1,
kind: kind,
tag: tag || "DRIVE RUSH",
sub: sub || "极速前冲",
fx: false
};
G.rushCooldownUntil = G.songTime + 12;
if (GameAudio.playCameraRush) GameAudio.playCameraRush();
syncRushOverlay(G.songTime);
}
function syncRushOverlay(time) {
var el = $("#rushCutin");
if (!el) return;
var r = G.rush;
var active = !!(r && G.screen === "game" && G.running && !G.dead && !G.activeHold && !G.stumble &&
time >= r.start && time < r.start + r.duration);
if (r && (!G.running || G.dead || time >= r.start + r.duration)) G.rush = null;
if (active) {
var tagEl = $("#rushTag");
var subEl = $("#rushSub");
if (tagEl && tagEl.textContent !== r.tag) tagEl.textContent = r.tag;
if (subEl && subEl.textContent !== r.sub) subEl.textContent = r.sub;
el.classList.toggle("right", r.side < 0);
el.classList.add("show");
el.setAttribute("aria-hidden", "false");
} else if (el.classList.contains("show")) {
el.classList.remove("show", "right");
el.setAttribute("aria-hidden", "true");
}
}
function startSprint(threshold, labelText) {
if (!G.running || G.dead) return;
var hud = $("#sprintHud");
var fx = $("#sprintFx");
var label = $("#sprintLabel");
var seq = G.runSeq;
G.sprintActive = true;
G.sprintThreshold = threshold;
G.sprintDuration = SPRINT_DURATION;
G.sprintUntil = G.songTime + SPRINT_DURATION;
if (hud) {
hud.classList.add("show");
hud.classList.remove("dash");
hud.setAttribute("aria-hidden", "false");
}
if (fx) fx.classList.add("show");
if (label) label.textContent = labelText || ("COMBO " + threshold);
if (G.sprintPortraitTimer) global.clearTimeout(G.sprintPortraitTimer);
G.sprintPortraitTimer = global.setTimeout(function () {
if (G.sprintActive && G.sprintThreshold === threshold && G.runSeq === seq && hud) {
hud.classList.add("dash");
}
}, 420);
GameAudio.playSprint();
if (global.Game3D && Game3D.setSprint) Game3D.setSprint(true);
showMilestone(labelText || (threshold + " COMBO · 冲刺"));
if (!stage2) toast((labelText || ("COMBO " + threshold)) + " · 冲刺得分 ×" +
(comboInfoFor(G.combo).mult + 0.5).toFixed(1), 1600);
}
function startBoostSprint(note) {
if (!G.running || G.dead) return;
var offset = (Platform.state.settings.offset || 0) / 1000;
var safeCut = G.notes.every(function (other) {
if (!other.action) return true;
var contact = other.time + offset;
var earliest = other.type === "hold" ? HOLD_EARLY : other.type === "gem" ? .24 : OBSTACLE_EARLY;
var recovery = other.type === "hold" && other.action === "jump" ? .48 : lateWindow(other);
return contact + (other.duration || 0) + recovery < G.songTime ||
contact - earliest >= G.songTime + .92 + .7;
});
if (safeCut && G.chart.duration - G.songTime >= 1.62) triggerRushCutin("boost", "TURBO", "飞翼极速冲刺");
if (G.sprintActive) {
G.sprintUntil = Math.max(G.sprintUntil, G.songTime + 2.6);
return;
}
startSprint(0, "极速冲刺");
G.sprintDuration = 2.6;
G.sprintUntil = G.songTime + 2.6;
}
function hideSprintHud() {
var hud = $("#sprintHud");
var fx = $("#sprintFx");
if (hud) {
hud.classList.remove("show", "dash");
hud.setAttribute("aria-hidden", "true");
}
if (fx) fx.classList.remove("show");
syncRushOverlay(-1);
}
function endSprint() {
if (G.sprintPortraitTimer) {
global.clearTimeout(G.sprintPortraitTimer);
G.sprintPortraitTimer = null;
}
if (!G.sprintActive) {
hideSprintHud();
return;
}
G.sprintActive = false;
G.sprintUntil = 0;
G.sprintThreshold = 0;
hideSprintHud();
if (global.Game3D && Game3D.setSprint) Game3D.setSprint(false);
}
function collectPickup(note) {
G.race.stars++;note.collectedAt=G.songTime;
note.hit = true;
var points = Math.round(PICKUP_BONUS * (G.revived ? 0.8 : 1));
G.itemScore += points;
G.score += points;
GameAudio.playHit("good", G.combo);
if (global.Game3D && Game3D.isEnabled()) Game3D.pulse(toon ? 0xffe44d : 0x67efb6, note.lane, 0, true);
showTutorialFeedback("center", "中区星星 +" + formatScore(points), "自动拾取成功");
}
function collectBoost(note) {
note.hit = true;
G.scoringBoost = note;
G.boostUntil = note.time + 4;
G.raceLead = Math.min(0.80, G.raceLead + 0.02);
var points = Math.round(ITEM_BONUS * currentMultiplier(note.time) * (G.revived ? 0.8 : 1));
G.itemScore += points;
G.score += points;
GameAudio.playBoost();
if (!stage2) toast("加速包 +" + formatScore(points) + " · 得分 ×1.5 · 冲刺 2.6 秒");
if (global.Game3D && Game3D.setBoost) Game3D.setBoost(true);
if (G.race) {
G.race.stars += 1.2;
G.race.boostUntil = Math.max(G.race.boostUntil || 0, G.songTime + 2.6);
}
G.scoringSprintEnd = Math.max(G.scoringSprintEnd, Math.round((note.time + 2.6) * 1000));
startBoostSprint(note);
updateHUD();
}
function showMilestone(n) {
var el = $("#milestone");
if (!el) return;
el.textContent = typeof n === "string" ? n : n + " COMBO!";
el.classList.remove("show");
void el.offsetWidth;
el.classList.add("show");
if (milestoneTimer) global.clearTimeout(milestoneTimer);
milestoneTimer = global.setTimeout(function () {
el.classList.remove("show");
}, 1000);
if (GameAudio.playMilestone) GameAudio.playMilestone();
}
function judgmentBase(note, grade) {
var base = grade === "perfect" ? BASE_PERFECT : grade === "great" ? BASE_GREAT : BASE_GOOD;
if (!G.scoringBoost) return base;
var elapsedMs = Math.round((note.time - G.scoringBoost.time) * 1000);
return elapsedMs >= 0 && elapsedMs < 4000 ? Math.round(base * 1.5) : base;
}
function hitNote(note, grade) {
if (isRamp(note.action)) G.lastRampVault = null;
if(note.type==="gem"){G.race.stars++;note.collectedAt=G.songTime;}
if(note.type==="obstacle"){note.clearedAt=G.songTime;}
note.hit = true;
note.grade = grade;
applyCombo(1, note.time);
var base = judgmentBase(note, grade);
var multiplier = currentMultiplier(note.time);
var scoreMultiplier = G.revived ? 0.8 : 1;
var points = Math.round(base * multiplier * scoreMultiplier);
G.judgeScore += points;
G.score += points;
G.coinsEarned += grade === "perfect" ? 2 : 1;
if (grade === "perfect") G.perfect += 1;
else if (grade === "great") G.great += 1;
else G.good += 1;
if (note.type === "obstacle") {
var bonus = Math.round(OBSTACLE_BONUS * multiplier * scoreMultiplier);
G.obstacleScore += bonus;
G.score += bonus;
G.shake = Math.max(G.shake, 0.28);
applyCombo(2, note.time);
G.raceLead = Math.min(0.80, G.raceLead + 0.012);
if (G.race) {
G.race.stars += isRamp(note.action) ? 1.0 : 0.6;
G.race.surgeUntil = Math.max(G.race.surgeUntil || 0, G.songTime + (isRamp(note.action) ? 1.05 : 0.75));
}
} else {
G.raceLead = Math.min(0.80, G.raceLead + (grade === "perfect" ? 0.008 : grade === "great" ? 0.006 : 0.004));
}
GameAudio.playHit(grade, G.combo);
if (isRamp(note.action)) {
if (dual) {
var rm = toon ? G.vertical : G.quickMotion;
if (rm && isRamp(rm.type)) {
var rv = (G.race && G.race.v) || 9;
var halfT = 0.68 / rv;
var entryT = note.time - halfT;
var lipT = note.time + halfT;
var hitT = G.songTime;
rm.rampNote = note;
rm.hitSongT = hitT;
rm.climbStart = hitT <= entryT ? entryT : hitT;
rm.climbEnd = hitT <= entryT ? lipT : Math.max(lipT, hitT + Math.min(0.085, 0.72 / rv));
rm.flightEnd = rm.climbEnd + 0.42;
sampleMotion(performance.now());
}
}
if (GameAudio.playRampLaunch) GameAudio.playRampLaunch(note.action);
if (global.Game3D && Game3D.isEnabled() && Game3D.rampLaunch) Game3D.rampLaunch(note.action);
}
spawnHitEffect(note, grade);
if (global.Game3D && Game3D.isEnabled()) {
var pulseColor = toon ? (note.type === "gem" ? 0xffe042 : parseInt(ACTION_META[note.action].color.slice(1),16)) : grade === "perfect" ? 0x3fa9ff : grade === "great" ? 0xffc93c : 0x7f95ad;
Game3D.pulse(pulseColor, note.lane, note.offset || 0);
showJudge(grade);
}
if (toon && (!global.Game3D || !Game3D.isEnabled())) showJudge(grade);
if (note.action === "left" || note.action === "right") {
var zone = note.action === "left" ? "左区" : "右区";
showTutorialFeedback(note.action, zone + "命中 +" + formatScore(points), "划动时机精准");
}
if (grade === "perfect") Platform.vibrate(6);
updateHUD();
}
function startHold(note, grade, pressTime) {
G.owner.stage = "ride";
if (note.action === "jump") {
var initH = G.pose && Number.isFinite(G.pose.air) ? Math.max(0, G.pose.air) : 0;
G.zip = { stage: "grab", t: G.songTime, note: note, height: initH };
}
note.started = true;
note.startedAt = pressTime;
note.grade = grade;
G.activeHold = note;
var base = judgmentBase(note, grade);
var multiplier = currentMultiplier(note.time);
var points = Math.round(base * multiplier * (G.revived ? 0.8 : 1));
note.startPoints = points;
note.goodStartPoints = Math.round(judgmentBase(note, "good") * multiplier * (G.revived ? 0.8 : 1));
G.judgeScore += points;
G.score += points;
G.coinsEarned += grade === "perfect" ? 2 : 1;
applyCombo(1, note.time);
G.raceLead = Math.min(0.80, G.raceLead + 0.006);
GameAudio.playHit(grade, G.combo);
if (GameAudio.playHoldStart) GameAudio.playHoldStart(note.action);
if (global.Game3D && Game3D.isEnabled()) {
Game3D.pulse(grade === "perfect" ? 0x5fe3ff : 0xffc93c, note.lane, note.offset || 0);
showJudge(grade);
}
updateHUD();
}
function completeHold(note, remaining) {
if (note.hit || note.missed) return;
if (G.zip && G.zip.note === note) { G.zip.stage="release"; G.zip.t=GameAudio.getSongTime(); }
G.owner = null;
recoverHold(note);
note.hit = true;
lockTimingCue(note, note.grade, remaining || 0);
G.activeHold = null;
if (note.grade === "perfect") G.perfect += 1;
else if (note.grade === "great") G.great += 1;
else G.good += 1;
var endTime = note.time + note.duration;
applyCombo(2, endTime);
var bonus = Math.round(HOLD_BONUS * currentMultiplier(endTime) * (G.revived ? 0.8 : 1));
G.judgeScore += bonus;
G.score += bonus;
G.coinsEarned += 3;
G.raceLead = Math.min(0.80, G.raceLead + 0.02);
if (G.race) {
G.race.stars += 1.0;
G.race.surgeUntil = Math.max(G.race.surgeUntil || 0, G.songTime + 0.95);
}
GameAudio.playBoost();
showJudge(note.grade);
showTutorialFeedback(note.action, (note.action === "jump" ? "滑索到站" : "钻管道完成") + " +" + formatScore(bonus), "可以松手了");
showMilestone("长按完成 +" + formatScore(bonus));
updateHUD();
}
var incidents = {
pipe_entry: ["撞到管口", .58], pipe_mid: ["顶碎管道", .50],
fly_entry: ["错过滑索", .35], fly_mid: ["坠落", .90],
bar_hit: ["撞栏", .82], gem_miss: ["", 0]
};
function accident(note, kind) {
if (G.dead || note.hit || note.missed) return;
var now = GameAudio.getSongTime(), config = incidents[kind];
var event = {kind:kind, time:now, note:note, live:!!note.started, action:note.action};
if (kind.indexOf("pipe_")===0) {
var span=ToonV4.pipeSpan(note);
event.segment=Math.max(0,Math.min(span.count-1,Math.floor((now-span.entry)*9/span.depth)));
}
if (G.owner && G.owner.note === note) G.owner = null;
if (G.zip && G.zip.note === note) { G.zip.stage="drop"; G.zip.t=now; }
G.race.slowUntil=Math.max(G.race.slowUntil,now+1.05);
note.accident = event;
G.lastIncident = event;
note.missed = true;
if (note.type === "hold") {
G.holdFailure = event;
if (G.activeHold === note) {
sampleMotion(performance.now());
if (kind === "fly_mid") {
var h = (G.zip && Number.isFinite(G.zip.height)) ? Math.max(0, G.zip.height)
: (G.pose && Number.isFinite(G.pose.air) ? Math.max(0, G.pose.air) : 0);
var v = .05;
G.drop = {time:now, height:h, velocity:v, gravity:2*(h+v*.52)/(.52*.52), landed:false};
G.vertical = null;
} else recoverHold(note);
G.activeHold = null;
}
}
if (config[1]) {
G.stumble = {start:now, end:now+config[1], note:note};
G.shake = Math.max(.56,G.shake);
G.boostUntil = 0;
G.scoringBoost = null;
if (global.Game3D && Game3D.isEnabled()) {
Game3D.setBoost(false);
Game3D.pulse(0xff4378,note.lane,0,true);
}
Platform.vibrate(18);
var firstExample = G.level.tutorial && G.notes.find(function (candidate) {
return candidate.type === "obstacle";
}) === note;
if (!firstExample && now >= G.invincibleUntil) {
G.lives--;
G.invincibleUntil = now + .60;
}
}
G.miss++;
G.raceLead = Math.max(-.45,G.raceLead-.06);
resetCombo();
var impact = {pipe_entry:"playPipeShatter", pipe_mid:"playPipeShatter",
fly_entry:"playFlyDrop", fly_mid:"playFlyDrop", bar_hit:"playBarCrash", gem_miss:"playMiss"};
GameAudio[impact[kind]]();
showJudge("miss", kind === "bar_hit" && isRamp(note.action) ? "撞坡" : config[0]);
updateHUD();
if (G.lives <= 0) triggerDeath();
}
function failHold(note) {
if (toon) return accident(note, (note.action === "slide" ? "pipe_" : "fly_") + (note.started ? "mid" : "entry"));
if (note.missed || note.hit) return;
note.missed = true;
var wasActive = G.activeHold === note;
G.holdFailure = { action: note.action, note: note, time: G.songTime, live: wasActive };
if (wasActive) {
recoverHold(note);
G.activeHold = null;
G.actionAnim = null;
G.shake = Math.max(G.shake, 0.46);
Platform.vibrate(18);
}
G.miss += 1;
G.raceLead = Math.max(-0.45, G.raceLead - 0.06);
resetCombo();
GameAudio.playMiss();
showJudge("miss");
updateHUD();
}
function missNote(note) {
if (toon) return accident(note, note.type === "obstacle" ? "bar_hit" : "gem_miss");
if (G.dead) return;
note.missed = true;
resetCombo();
G.miss += 1;
G.raceLead = Math.max(-0.45, G.raceLead - (note.type === "obstacle" ? 0.10 : 0.045));
if (note.type === "obstacle" && G.songTime >= G.invincibleUntil) {
G.lives -= 1;
G.stumble = { start: G.songTime, end: G.songTime + STUMBLE_DURATION, note: note };
G.shake = 1;
G.actionAnim = null;
G.lean = 0;
G.boostUntil = 0;
G.scoringBoost = null;
GameAudio.playMiss();
Platform.vibrate(24);
if (global.Game3D && Game3D.isEnabled()) {
Game3D.setBoost(false);
Game3D.pulse(0xffa057, note.lane, 0, true);
showJudge("miss");
}
if (!stage2) toast("撞栏 · 失去一颗心", 1100);
if (G.lives <= 0) {
updateHUD();
triggerDeath();
return;
}
} else {
GameAudio.playMiss();
}
updateHUD();
}
function triggerDeath() {
if (G.dead) return;
G.dead = true;
G.running = false;
G.paused = true;
G.activeHold = null;
G.owner=null;G.resumeHold=false;
clearUnclaimedInputs();
G.timingLock = null;
hideTimingCue();
endSprint();
GameAudio.pauseSong(true);
GameAudio.playDeath();
var canRevive = !!G.levelIndex && !G.revived;
G.deathReview = {
elapsed: 0,
crashSongTime: G.songTime,
visualTime: G.songTime,
slowDur: 450,
totalDur: 900,
frozen: false,
modalShown: false,
canRevive: canRevive
};
var revEl = $("#deathReview"), tagEl = $("#deathReviewTag");
if (revEl) {
revEl.style.setProperty("--dim", "0.16");
revEl.classList.remove("hidden");
}
if (tagEl) {
tagEl.textContent = deathReviewCaption();
tagEl.hidden = false;
}
}
async function reviveByShare() {
if (G.revived || !G.dead) return;
if (!Platform.shareCard) {
toast("当前环境暂不支持分享复活，可用 50 金币复活");
return;
}
var res = await Platform.shareCard();
if (res && res.ok) {
if (res.mode === "preview") toast("浏览器试玩：模拟分享成功");
await doRevive();
return;
}
if (res && res.error === "CLIENT_VERSION_TOO_OLD") {
toast("小红书 9.53+ 支持分享复活，可用 50 金币复活");
} else if (res && Number(res.errCode) === 15503) {
toast("今日分享次数已达上限，可用 50 金币复活");
} else {
toast("暂无法拉起分享，可用 50 金币复活");
}
}
async function reviveByCoin() {
if (G.revived || !G.dead) return;
var paid = await Platform.spendCoins(50);
if (!paid) {
toast("金币不够，先跑完一局赚金币");
return;
}
GameAudio.playCoin();
await doRevive();
}
async function doRevive() {
G.revived = true;
G.lives = 1;
clearUnclaimedInputs();
G.owner = null;
G.resumeHold = false;
G.deathReview = null;
G.stumble = null;
G.drop = null;
G.zip = null;
G.holdFailure = null;
G.lastIncident = null;
G.vertical = null;
G.quickMotion = null;
if (G.pose) { G.pose.air = 0; G.pose.low = 0; G.pose.land = 0; }
if (G.notes) {
G.notes.forEach(function (n) {
if (n.accident) n.accident.cleared = true;
});
}
if (global.Game3D && Game3D.clearIncident) Game3D.clearIncident();
G.judgeScore = Math.round(G.judgeScore * .8);
G.itemScore = Math.round(G.itemScore * .8);
G.obstacleScore = Math.round(G.obstacleScore * .8);
G.score = G.judgeScore + G.itemScore + G.obstacleScore;
resetCombo();
G.scoreMultiplier = 0.8;
hideDeathReview();
hideDeathModal();
updateHUD();
updateLives();
GameAudio.playRevive();
await GameAudio.resumeSong();
G.songTime = Math.max(0, GameAudio.getSongTime());
G.invincibleUntil = G.songTime + 2.5;
G.dead = false;
G.paused = false;
G.running = true;
toast("复活成功，2.5 秒无敌，本局得分 ×0.8");
}
function endRunFromDeath() {
hideDeathModal();
finishRun(false);
}
async function returnToLobbyFromDeath() {
var failedLevel = G.levelIndex;
hideDeathModal();
hideDeathReview();
G.runSeq += 1;
G.running = false;
G.dead = false;
G.paused = false;
G.deathReview = null;
G.activeHold = null;
G.owner = null;
G.resumeHold = false;
clearUnclaimedInputs();
endSprint();
hideTimingCue();
GameAudio.stopSong();
if (!isTutorialIndex(failedLevel) && Platform.abortRoundOnDeath) {
await Platform.abortRoundOnDeath(failedLevel);
}
showScreen("lobby");
}
async function finishRun(win) {
if (G.finishing) return;
G.finishing = true;
G.starting = false;
G.runSeq += 1;
cleanupCountdown();
G.running = false;
G.dead = false;
G.paused = false;
G.deathReview = null;
G.timingLock = null;
hideTimingCue();
G.win = !!win;
G.activeHold = null;
G.owner = null;
G.resumeHold = false;
clearUnclaimedInputs();
endSprint();
if (gestures) {
G.reachedFinish = !!win;
win = !!win && G.lives > 0;
G.win = win;
}
var isTutRun = isTutorialIndex(G.levelIndex);
var bonusBase = typeof G.level.clearBonus === "number" ? G.level.clearBonus : LEVEL_CLEAR_BONUS;
G.clearScore = win ? Math.round(bonusBase * (G.revived ? .8 : 1)) : 0;
if (isTutRun) {
G.judgeScore = 0;
G.obstacleScore = 0;
G.itemScore = 0;
G.clearScore = 0;
G.score = 0;
} else {
G.score = G.judgeScore + G.obstacleScore + G.itemScore + G.clearScore;
}
var coins = Math.min(90, Math.max(0, Math.round(G.coinsEarned || 0)));
if (win) coins = Math.max(30, coins);
G.coinsEarned = coins;
G.lastScore = G.score;
G.submitted = false;
G.allPerfect = !!win && !G.revived && G.miss === 0 && G.perfect > 0 &&
G.notes.every(function (note) {
return !note.action || (note.hit && note.grade === "perfect" && !note.missed);
});
var wasAllCleared = Platform.allCleared ? Platform.allCleared() : false;
var settlementId = G.runId || ("run:" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10) + ":" + G.runSeq + ":" + G.levelIndex);
var recorded = Platform.recordLevelResult(G.levelIndex, G.score, !!win, coins, G.allPerfect, settlementId);
if (win && G.autoSegue) {
hideDeathReview();
G.finishing = false;
return startRun(1, true);
}
GameAudio.stopSong();
var levelResult = await recorded;
if (levelResult && levelResult.firstClearBonus) G.coinsEarned += levelResult.firstClearBonus;
G.isTutorialRun = !!(levelResult && levelResult.isTutorial);
G.saveError = !!(levelResult && levelResult.saveError);
G.roundScores = (levelResult && levelResult.roundScores) ? levelResult.roundScores : [0, 0, 0];
G.roundTotal = (levelResult && typeof levelResult.roundTotal === "number") ? levelResult.roundTotal : 0;
G.totalScore = (levelResult && typeof levelResult.total === "number") ? levelResult.total : 0;
G.isRoundBest = !!(levelResult && levelResult.isRoundBest);
G.roundCompleted = !!(levelResult && levelResult.roundCompleted);
G.roundEndedByFail = !!(levelResult && levelResult.roundEndedByFail);
G.roundStage3RetryUsed = !!(levelResult && levelResult.roundStage3RetryUsed);
G.canRetryStage3 = !!(levelResult && levelResult.canRetryStage3);
G.wasStage3Retry = !!(levelResult && levelResult.wasStage3Retry);
G.prevStage3Score = (levelResult && typeof levelResult.prevStage3Score === "number") ? levelResult.prevStage3Score : 0;
G.newBest = !!(levelResult && !levelResult.isTutorial && !levelResult.saveError && !levelResult.rejected && (levelResult.isRoundBest || levelResult.isLevelBest));
G.justAllCleared = !!win && !wasAllCleared && !!(levelResult && levelResult.allCleared);
renderResult(win);
showScreen("result");
hideDeathReview();
if (G.saveError) {
var saveNote = $("#resultSubmitNote");
if (saveNote) {
saveNote.dataset.error = "true";
saveNote.textContent = "本关进度暂未保存到本地（存储异常），点此重试保存";
saveNote.classList.remove("hidden");
}
} else if (win && !G.isTutorialRun && !(levelResult && levelResult.rejected)) {
autoSubmitScore();
}
G.finishing = false;
}
function pauseRun() {
if (!G.running || G.paused || G.dead) return;
interruptHold();
G.paused = true;
if (toon) G.motionPausedAt = performance.now();
GameAudio.pauseSong();
var restartBtn = $("#pauseRestartBtn");
if (restartBtn) {
var officialStart = global.OFFICIAL_START || 1;
restartBtn.textContent = isTutorialIndex(G.levelIndex)
? "重开热身"
: (G.levelIndex > officialStart ? "从第1关重开" : "重开本轮");
}
$("#pauseModal").classList.remove("hidden");
$("#resumeBtn").focus();
}
function resumeRun() {
if (!G.paused || G.autoPaused || G.dead) return;
$("#pauseModal").classList.add("hidden");
G.paused = false;
resumeTransport();
$("#quitBtn").focus();
}
function resumeTransport() {
if (toon && G.motionPausedAt) {
var pauseMs=performance.now()-G.motionPausedAt;
[G.lateral,G.vertical].forEach(function(m){if(m)m.at+=pauseMs;});
G.bodyAt=performance.now();G.motionPausedAt=0;
}
if (G.owner && G.owner.stage === "interrupted") return;
if (toon && G.activeHold && !swipe && !G.held[G.activeHold.action]) {
G.resumeHold = true;
showTutorialFeedback(G.activeHold.action,"继续长按","沿原方向划动并按住");
} else GameAudio.resumeSong();
}
function quitRun() {
if (G.starting) {
G.runSeq += 1;
G.starting = false;
cleanupCountdown();
GameAudio.stopSong();
endSprint();
showScreen("lobby");
return;
}
if (G.revivePending) return;
if (G.dead) {
endRunFromDeath();
return;
}
if (!G.running) {
showScreen("levels");
return;
}
if (global.confirm("结束本局？")) finishRun(false);
}
function handleShare() {
var raceRank = G.race ? G.race.rank : 1;
var rScores = Platform.getCurrentRoundScores ? Platform.getCurrentRoundScores() : [0, 0, 0];
var rCleared = Platform.getCurrentRoundCleared ? Platform.getCurrentRoundCleared() : [false, false, false];
RunPoster.open({
stage: G.level.officialStage || 0,
stageLabel: stageLabel(G.level),
title: G.level.title,
score: G.score,
win: G.win,
allPerfect: G.allPerfect,
scores: [0, 1, 2].map(function (idx) { return rCleared[idx] ? rScores[idx] : null; }),
roundTotal: G.roundTotal || (Platform.getCurrentRoundTotal ? Platform.getCurrentRoundTotal() : 0),
combo: G.maxCombo,
grade: "#" + raceRank,
outfit: outfitLabel(),
counts: [G.perfect, G.great, G.good, G.miss]
});
}
async function autoSubmitScore() {
if (G.submitted) return;
if (!Platform.clearedCount || Platform.clearedCount() <= 0) return;
var total = Math.round(G.totalScore || Platform.getTotalScore() || 0);
if (!total) return;
var seq = G.runSeq;
try {
var res = await Platform.submitScore(total);
if (G.runSeq !== seq) return;
var hasUnconfirmed = !!(Platform.hasPendingConfirm && Platform.hasPendingConfirm());
var synced = !hasUnconfirmed && !!(res && ((res.online && res.saved !== false) || res.mocked || (res.local && res.saved !== false)));
G.submitted = synced;
var note = $("#resultSubmitNote");
if (G.screen === "result") {
if (note) {
if (hasUnconfirmed || (res && res.online && res.saved === false)) {
note.dataset.error = "true";
note.textContent = (res && res.errorMessage) || "成绩已上传榜单，但本地确认状态保存失败，点此重试本地保存";
note.classList.remove("hidden");
} else if (Platform.isMiniTool() && !(res && res.online)) {
note.dataset.error = "true";
note.textContent = (res && res.errorMessage) || "当前客户端暂不支持线上榜单同步，成绩已保存本机";
note.classList.remove("hidden");
} else if (res && res.saved === false && res.errorMessage) {
note.dataset.error = "true";
note.textContent = res.errorMessage;
note.classList.remove("hidden");
} else {
delete note.dataset.error;
note.classList.add("hidden");
}
}
refreshResultRankCard(seq, G.win, G.resultTargetIndex, total);
}
if (G.screen === "rank") refreshRank();
} catch (err) {
G.submitted = false;
var failNote = $("#resultSubmitNote");
if (failNote && G.screen === "result" && G.totalScore === total) {
failNote.dataset.error = "true";
failNote.textContent = (err && err.message) ? err.message : "成绩同步失败，可在下次过关时重试";
failNote.classList.remove("hidden");
}
console.warn("auto submit failed", err);
}
}
function handlePlatformError(err, fallback) {
var code = Number(err && err.code);
if (code === 15503) toast("今日分享次数已达上限，明天再来");
else if (code === 15502) toast("当前环境暂不支持分享面板");
else if (code === 1005) toast("榜单暂时打不开，稍后再试");
else toast(fallback || "暂时无法完成，请稍后再试");
}
function toggleMute() {
var nextMuted = !Platform.state.settings.muted;
Platform.state.settings.muted = nextMuted;
GameAudio.setMuted(nextMuted);
if (Platform.setSetting) Platform.setSetting("muted", nextMuted);
else Platform.save();
syncSettings();
if (!stage2 || G.screen !== "lobby") toast(nextMuted ? "已静音" : "音频已开启");
}
function toggleRender3d() {
if (!(global.Game3D && Game3D.isAvailable())) {
toast("当前环境不支持 WebGL，继续用 2D 画面");
return;
}
var next3d = Platform.state.settings.render3d === false;
Platform.state.settings.render3d = next3d;
if (Platform.setSetting) Platform.setSetting("render3d", next3d);
else Platform.save();
syncSettings();
toast(next3d ? "已开启 3D 画面" : "已切回 2D 画面");
}
function resetProgress() {
if (!global.confirm("重置本地金币、最佳成绩和已购外观？")) return;
Platform.reset().then(function () {
applyState();
renderShop();
toast("本地进度已重置");
});
}
function syncShopViewButtons() {
$$("#shopViewBar button").forEach(function (btn) {
btn.setAttribute("aria-pressed", String(btn.dataset.view === shopView));
});
}
function showScreen(name) {
var enteringShop = name === "shop" && G.screen !== "shop";
var leavingShop = G.screen === "shop" && name !== "shop";
if (enteringShop) {
var saved = (Platform.state && Platform.state.wardrobe) || {};
shopDraft = {
head: saved.head || "",
top: saved.top || "",
pants: saved.pants || "",
skates: saved.skates || ""
};
shopSlot = "set";
shopView = "front";
shopPointers = Object.create(null);
shopPinchDist = 0;
shopPinchPair = "";
syncShopViewButtons();
if (global.Game3D && Game3D.setShopView) Game3D.setShopView("front", true);
else if (global.Game3D && Game3D.setShopYaw) Game3D.setShopYaw(0);
} else if (leavingShop) {
shopPointers = Object.create(null);
shopPinchDist = 0;
shopPinchPair = "";
}
G.screen = name;
if (name === "lobby" || name === "shop") {
G.lean = 0;
G.bodyLean = 0;
G.stumble = null;
G.pose = null;
G.finishAt = null;
if (name === "lobby") G.raceLead = 0;
}
if (enteringShop || leavingShop) syncJacket();
if (stage2) {
$("#app").dataset.screen = name;
if (name !== "game") $("#app").dataset.phase = name;
}
$$(".screen").forEach(function (screen) {
screen.classList.add("hidden");
screen.classList.remove("active");
});
var target = $("#screen-" + name);
if (target) {
target.classList.remove("hidden");
target.classList.add("active");
}
$("#hud").classList.toggle("hidden", name !== "game");
var judgeLayer = $("#judgeLayer");
if (judgeLayer && name !== "game") judgeLayer.classList.remove("show");
if (name !== "game") { hideTimingCue(); hideDeathReview(); }
if (name !== "result") closeFollowGuideModal();
if (global.Game3D) {
var use3d = Platform.state.settings.render3d !== false;
Game3D.setEnabled(use3d);
}
updateRenderBadge();
if (name === "lobby") updateLobby();
if (name === "levels") renderLevelList();
if (name === "shop") renderShop();
if (name === "rank") {
refreshRank();
}
if (name === "settings") syncSettings();
}
function updateLobby() {
var total = Platform.getTotalScore ? Platform.getTotalScore() : (Platform.state.best || 0);
var tutCleared = Platform.isTutorialCleared ? Platform.isTutorialCleared() : !!Platform.state.levelCleared[0];
var midRound = Platform.isMidRound ? Platform.isMidRound() : false;
var retryPending = !!(Platform.state && Platform.state.roundStage3RetryPending);
var next = Platform.nextLevel();
var allCleared = Platform.allCleared ? Platform.allCleared() : false;
var officialCount = global.OFFICIAL_COUNT || 3;
var officialStart = global.OFFICIAL_START || 1;
var nextOfficial = Math.max(1, next - officialStart + 1);
var roundTotal = Platform.getCurrentRoundTotal ? Platform.getCurrentRoundTotal() : 0;
if (!tutCleared) {
$("#startBtn").textContent = "热身开滑";
} else if (retryPending) {
var prevTwo = ((Platform.state.roundScores && Platform.state.roundScores[0]) || 0) +
((Platform.state.roundScores && Platform.state.roundScores[1]) || 0);
$("#startBtn").textContent = "继续重冲第 3 关（前两关 " + formatScore(prevTwo) + " 分）";
} else if (midRound) {
$("#startBtn").textContent = "继续第 " + nextOfficial + " 关（本轮 " + formatScore(roundTotal) + " 分）";
} else if (total > 0 || allCleared) {
$("#startBtn").textContent = "再来一轮（从第 1 关）";
} else {
$("#startBtn").textContent = "开始冲榜（第 1 关）";
}
$("#lobbyBest").textContent = formatScore(total);
$("#lobbyCoins").textContent = formatScore(Platform.state.coins);
var clearedEl = $("#lobbyCleared");
if (clearedEl) {
if (!tutCleared) clearedEl.textContent = "热身关";
else if (midRound) clearedEl.textContent = "第 " + nextOfficial + "/" + officialCount + " 关";
else clearedEl.textContent = allCleared ? ("正式 " + officialCount + "/" + officialCount + " 关") : ("第 1/" + officialCount + " 关");
}
}
function renderLevelList() {
var list = $("#levelList");
if (!list) return;
var total = Platform.getTotalScore ? Platform.getTotalScore() : 0;
var levelsTotal = $("#levelsTotal");
if (levelsTotal) levelsTotal.textContent = formatScore(total);
var note = $("#levelsNote");
if (note) {
note.textContent = Platform.allCleared() ? "正式 3 关已解锁，每轮从第 1 关连跑冲榜。" : "完成热身关后开启正式 3 关连跑冲榜。";
}
list.innerHTML = LEVELS.map(function (level, index) {
var cleared = Platform.state.levelCleared[index];
var unlocked = Platform.isLevelUnlocked(index);
var status = unlocked ? "可挑战" : "待解锁";
if (cleared) status = Platform.state.levelPerfect[index] ? "全完美" : "已通关";
var badge = level.tutorial ? "热身" : ("0" + (level.officialStage || index));
var bestNote = (!level.tutorial && cleared) ? '<small>' + formatScore(Platform.getLevelBest(index)) + ' 分</small>' : "";
return '<button class="level-card" type="button" data-level="' + index + '"' + (unlocked ? "" : " disabled") + '>' +
'<span class="level-no">' + badge + '</span>' +
'<span class="level-info"><b>' + escapeHtml(level.title) + '</b><small>' +
escapeHtml(level.songTitle || level.difficulty) + ' · ' + level.bpm + ' BPM</small></span>' +
'<span class="level-status">' + status + bestNote + '</span></button>';
}).join("");
}
function updateEnvBadge() {
if (!Platform.isMiniTool()) {
$("#envBadge").textContent = "浏览器试玩 · 平台能力为模拟";
updateRenderBadge();
return;
}
var missing = Platform.missingCapabilities ? Platform.missingCapabilities() : [];
$("#envBadge").textContent = missing.length
? "小工具环境 · " + missing.length + " 项能力降级"
: "小工具环境 · 平台能力已接入";
updateRenderBadge();
}
function updateAudioBadge() {
var status = GameAudio.getStatus();
var text;
if (!status.supported) text = "音频：不可用 · 视觉节拍";
else if (status.visual) text = "音频：视觉节拍（自动恢复中）";
else if (status.trackReady) text = status.state === "running" ? "音频：本地测试配乐播放中" : "音频：本地测试配乐已就绪";
else if (status.state === "running") text = "音频：WebAudio 运行中";
else text = "音频：WebAudio 待启动";
$("#audioBadge").textContent = text;
$("#audioStatus").textContent = text;
}
function updatePassGauge() {
var gauge = $("#passGauge");
if (gauge) gauge.classList.add("hidden");
var burst = $("#passBurst");
if (burst) burst.hidden = true;
}
function updateHUD() {
if(G.race){
var distances=[G.race.s,G.race.rivals[0].s,G.race.rivals[1].s],mid=(Math.max.apply(null,distances)+Math.min.apply(null,distances))/2;
var rail=$("#raceRail");Array.prototype.forEach.call(rail.children,function(icon,i){
icon.style.left=(50+40*Math.tanh((distances[i]-mid)/5))+"%";
});
$("#app").classList.toggle("overtaken",G.race.flashUntil>G.songTime);
}
if (gestures && G.level) updatePassGauge();
$("#scoreValue").textContent = formatScore(G.score);
var digits = $("#comboValue");
if (toon) {
var box = $("#comboHud");
box.dataset.tier = G.combo >= 30 ? "hot" : G.combo >= 10 ? "gold" : "ice";
box.classList.toggle("active", G.combo >= 2);
if (G.combo >= 2 && digits.textContent !== String(G.combo)) {
if (digits.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
digits.getAnimations().forEach(function(a){a.cancel();});
digits.animate([{transform:"scale(1)"},{transform:"scale(1.10)"},{transform:"scale(.98)"},{transform:"scale(1)"}],150);
}
digits.textContent = String(G.combo);
} else if (G.combo < 2 && digits.textContent !== "") {
digits.textContent = "";
}
} else digits.textContent = String(G.combo);
$("#hudCoins").textContent = formatScore(Platform.state.coins);
var hudLevel = $("#hudLevel");
if (hudLevel) {
if (isTutorialIndex(G.levelIndex)) {
hudLevel.textContent = dual ? ("热身关 · " + G.level.bpm + " BPM") : "热身关";
} else {
var oStage = G.level.officialStage || G.levelIndex;
var oCount = global.OFFICIAL_COUNT || 3;
hudLevel.textContent = dual
? ("0" + oStage + " · " + G.level.bpm + " BPM")
: ("0" + oStage + "/0" + oCount);
}
}
var info = comboInfoFor(G.combo);
var mult = currentMultiplier(G.songTime);
var multEl = $("#comboMult");
var tierEl = $("#comboTier");
var fillEl = $("#comboFill");
if (multEl) multEl.textContent = "×" + mult.toFixed(1);
if (tierEl) tierEl.textContent = info.name;
if (fillEl) fillEl.style.width = (info.progress * 100).toFixed(1) + "%";
var comboHud = $("#comboHud");
if (comboHud) {
for (var t = 1; t <= COMBO_TIERS.length - 1; t += 1) {
comboHud.classList.toggle("tier-" + t, info.index === t);
}
comboHud.classList.toggle("sprint", !!G.sprintActive);
}
if (G.sprintActive) {
var fill = $("#sprintFill");
if (fill) {
var remain = Math.max(0, G.sprintUntil - G.songTime);
fill.style.width = ((remain / (G.sprintDuration || SPRINT_DURATION)) * 100).toFixed(1) + "%";
}
}
var progress = G.chart ? Math.min(100, (G.songTime / G.chart.duration) * 100) : 0;
$("#progressFill").style.width = progress.toFixed(2) + "%";
updateLives();
}
function updateLives() {
var row = $("#livesRow");
if (!row) return;
var key = G.lives + "/" + G.maxLives;
if (row.dataset.livesKey === key) return;
row.dataset.livesKey = key;
var html = "";
for (var i = 0; i < G.maxLives; i += 1) {
var src = i < G.lives ? "assets/icons/ui-heart-full.svg" : "assets/icons/ui-heart-empty.svg";
html += '<img class="life-ico" src="' + src + '" alt="" width="16" height="16">';
}
row.innerHTML = html;
row.setAttribute("aria-label", "生命 " + key);
}
function showDeathModal() {
var canRevive = !G.revived;
var canShare = canRevive && Platform.canShareCard && Platform.canShareCard();
var shareBtn = $("#reviveShareBtn");
var coinBtn = $("#reviveCoinBtn");
$("#deathDesc").textContent = canRevive
? "不复活将结束本轮，复活可从当前进度继续。"
: "本局已经复活过一次了，不复活将结束本轮结算。";
if (shareBtn) {
shareBtn.classList.toggle("hidden", !canShare);
shareBtn.textContent = "分享小工具，免费复活 1 次";
}
if (coinBtn) {
coinBtn.classList.toggle("hidden", !canRevive);
coinBtn.classList.toggle("primary", canRevive && !canShare);
coinBtn.textContent = "50 金币复活（当前 " + formatScore(Platform.state.coins) + "）";
}
$("#endRunBtn").textContent = "结束本轮结算";
$("#deathFine").textContent = canRevive
? "每局限 1 次 · 复活后 2.5 秒无敌 · 本局得分 ×0.8"
: "每局只能复活 1 次";
$("#deathModal").classList.remove("hidden");
}
function hideDeathModal() {
$("#deathModal").classList.add("hidden");
}
var followGuideState = {
open: false,
startedAt: 0,
unlocked: false,
timerId: 0,
busy: false
};
function getStage3RetryMode() {
if (!Platform.canRetryStage3 || !Platform.canRetryStage3()) return null;
if (Platform.ENABLE_FOLLOW_GUIDE && Platform.state && !Platform.state.followGuideUsed) {
return "follow";
}
if (Platform.canShareCard && Platform.canShareCard()) {
return "share";
}
return "coins";
}
function updateFollowGuideButton(remainSec) {
var btn = $("#followGuideConfirmBtn");
if (!btn) return;
if (followGuideState.unlocked) {
btn.disabled = false;
btn.textContent = "我已关注，立刻重冲第 3 关 →";
} else {
btn.disabled = true;
btn.textContent = "请先点击右上角「···」关注（" + remainSec + "s）";
}
}
function clearFollowGuideTimer() {
if (followGuideState.timerId) {
global.clearInterval(followGuideState.timerId);
followGuideState.timerId = 0;
}
}
function openFollowGuideModal() {
var modal = $("#followGuideModal");
if (!modal) return;
clearFollowGuideTimer();
followGuideState.open = true;
followGuideState.startedAt = Date.now();
followGuideState.unlocked = false;
followGuideState.busy = false;
updateFollowGuideButton(3);
modal.classList.remove("hidden");
followGuideState.timerId = global.setInterval(function () {
if (!followGuideState.open) {
clearFollowGuideTimer();
return;
}
var elapsed = Date.now() - followGuideState.startedAt;
var remain = Math.max(0, Math.ceil((3000 - elapsed) / 1000));
if (remain <= 0) {
followGuideState.unlocked = true;
clearFollowGuideTimer();
updateFollowGuideButton(0);
} else {
updateFollowGuideButton(remain);
}
}, 250);
}
function closeFollowGuideModal() {
clearFollowGuideTimer();
followGuideState.open = false;
followGuideState.busy = false;
var modal = $("#followGuideModal");
if (modal) modal.classList.add("hidden");
}
function checkFollowGuideReturn() {
if (!followGuideState.open || followGuideState.unlocked) return;
var elapsed = Date.now() - followGuideState.startedAt;
if (elapsed >= 2000) {
followGuideState.unlocked = true;
clearFollowGuideTimer();
updateFollowGuideButton(0);
}
}
async function confirmFollowGuideRetry() {
if (!followGuideState.open || !followGuideState.unlocked || followGuideState.busy) return;
followGuideState.busy = true;
var btn = $("#followGuideConfirmBtn");
if (btn) btn.disabled = true;
try {
var res = await Platform.consumeStage3Retry("follow");
closeFollowGuideModal();
if (!res || !res.ok) {
toast("本轮重冲机会已使用，可开启新一轮冲榜");
renderResult(G.win);
return;
}
toast("已解锁第 3 关重冲，保留前两关高分！");
startRun(LEVELS.length - 1, false, false);
} finally {
followGuideState.busy = false;
if (btn) btn.disabled = false;
}
}
var stage3RetryBusy = false;
async function handleStage3Retry() {
if (stage3RetryBusy || G.screen !== "result") return;
var mode = getStage3RetryMode();
if (!mode) {
toast("本轮重冲机会已使用");
return;
}
GameAudio.playClick();
if (mode === "follow") {
openFollowGuideModal();
return;
}
stage3RetryBusy = true;
var retryBtn = $("#stage3RetryBtn");
if (retryBtn) retryBtn.disabled = true;
try {
if (mode === "share") {
var sr = await Platform.shareCard();
if (!sr || !sr.ok) {
toast(sr && Number(sr.errCode) === 15503
? "今日分享次数已达上限，改用金币或开启新一轮"
: "暂无法拉起分享，请稍后再试");
return;
}
var shareRes = await Platform.consumeStage3Retry("share");
if (!shareRes || !shareRes.ok) {
toast("本轮重冲机会已使用");
renderResult(G.win);
return;
}
toast(sr.mode === "preview" ? "浏览器试玩：模拟分享成功，重冲第 3 关！" : "分享成功！保留前两关高分，重冲第 3 关！");
startRun(LEVELS.length - 1, false, false);
return;
}
var coinRes = await Platform.consumeStage3Retry("coins");
if (!coinRes || !coinRes.ok) {
if (coinRes && coinRes.reason === "insufficient_coins") {
toast("金币不足（需要 " + (Platform.STAGE3_RETRY_COIN_COST || 80) + " 金币）");
} else {
toast("本轮重冲机会已使用");
renderResult(G.win);
}
return;
}
GameAudio.playCoin();
toast("已消耗 " + (Platform.STAGE3_RETRY_COIN_COST || 80) + " 金币，重冲第 3 关！");
startRun(LEVELS.length - 1, false, false);
} finally {
stage3RetryBusy = false;
if (retryBtn) retryBtn.disabled = false;
}
}
function runFeedback(level) {
var reason = "中途失误未完赛";
if (G.lives <= 0) {
var incident = G.lastIncident;
var actions = {
bar_hit: incident && incident.action === "jump" ? "低栏要上滑"
: incident && incident.action === "rampLeft" ? "左坡要往左上划"
: incident && incident.action === "rampRight" ? "右坡要往右上划"
: "高栏要下滑",
pipe_entry: "进管道要下滑按住", pipe_mid: "通过管道再松手",
fly_entry: "抓滑索要上滑按住", fly_mid: "滑索到站再松手"
};
reason = incident ? "第 " + incident.note.bar + " 小节 · " + actions[incident.kind] : "生命耗尽";
}
if (G.levelIndex === 1) {
var bars = [25, 19];
for (var i = 0; i < bars.length; i++) {
var bar = bars[i];
var stars = G.notes.filter(function (note) { return note.bar === bar && note.type === "gem"; });
if (stars.length && stars.every(function (note) { return note.hit || note.missed; })) {
var hits = stars.filter(function (note) { return note.hit; }).length;
return reason + " · " + (i ? "首段" : "末段") + "快星 " + hits + "/" + stars.length;
}
}
}
return reason;
}
var STAGE_POTENTIAL = [25000, 82000, 106000, 157000];
var CHASE_FALLBACK_NAMES = [
"橘子汽水", "夜猫滑行者", "星尘快闪", "奶油吐司", "薄荷糖滑手",
"晚风追光", "柠檬茶不加糖", "海盐气泡水", "风车少年", "像素节拍",
"可乐加冰", "闪电直排轮", "草莓布丁", "电音小熊", "白日梦想家",
"城市漫游者", "月亮邮差", "落日飞车", "云端滑板客", "小鱼干大王"
];
function maskNickname(name) {
var clean = String(name || "").replace(/\s+/g, "").trim();
if (!clean) return "跑*手";
var chars = Array.from(clean);
if (chars.length <= 2) return chars[0] + "*";
return chars[0] + "*" + chars[chars.length - 1];
}
function distinctRankAvatar(key, avoidSrc) {
var picked = rankAvatarFor(key);
if (!avoidSrc || picked !== avoidSrc) return picked;
var idx = RANK_AVATARS.indexOf(picked);
return RANK_AVATARS[(idx + 1) % RANK_AVATARS.length];
}
function chaseSeedFor(score) {
var bucket = Math.floor(Math.max(0, Number(score) || 0) / 2500);
var h = (bucket * 2654435761) >>> 0;
return (h ^ (h >>> 13)) >>> 0;
}
function makeFallbackRival(role, myScore, cutoff100, avoidAvatar) {
var seed = chaseSeedFor(myScore);
var nameIdx = role === "ahead"
? (seed % CHASE_FALLBACK_NAMES.length)
: ((seed + 7) % CHASE_FALLBACK_NAMES.length);
if (role === "behind" && nameIdx === (seed % CHASE_FALLBACK_NAMES.length)) {
nameIdx = (nameIdx + 3) % CHASE_FALLBACK_NAMES.length;
}
var rawName = CHASE_FALLBACK_NAMES[nameIdx];
var av = distinctRankAvatar("fb:" + role + ":" + rawName + ":" + seed, avoidAvatar);
if (role === "ahead") {
if (myScore <= 0) {
return {
rank: null,
rankLabel: "▲",
name: maskNickname(rawName),
avatar: av,
score: 52000,
gap: 52000,
progress: 14,
isFallback: true
};
}
var pct = 0.042 + ((seed % 37) * 0.001);
var gap = Math.max(1800, Math.round((myScore * pct) / 10) * 10);
var targetScore = myScore + gap;
if (typeof cutoff100 === "number" && cutoff100 > myScore && targetScore > cutoff100) {
targetScore = cutoff100;
gap = Math.max(10, targetScore - myScore);
}
var prog = Math.max(24, Math.min(94, Math.round((myScore / Math.max(1, targetScore)) * 100)));
return {
rank: null,
rankLabel: "▲",
name: maskNickname(rawName),
avatar: av,
score: targetScore,
gap: gap,
progress: prog,
isFallback: true
};
}
if (myScore <= 1200) return null;
var bPct = 0.018 + (((seed >>> 3) % 28) * 0.001);
var lead = Math.max(900, Math.round((myScore * bPct) / 10) * 10);
if (lead >= myScore - 500) lead = Math.max(200, Math.round((myScore * 0.25) / 10) * 10);
var bScore = Math.max(500, myScore - lead);
return {
rank: null,
rankLabel: "▼",
name: maskNickname(rawName),
avatar: av,
score: bScore,
lead: Math.max(0, myScore - bScore),
isFallback: true
};
}
function buildResultChaseData(board, myScore) {
var entries = (board && Array.isArray(board.entries)) ? board.entries : [];
var my = (board && board.myRank) ? board.myRank : { status: "NO_SCORE", rank: null, score: myScore };
var isGlobal = !!(board && (board.source === "online" || board.source === "mock"));
var exactRank = (isGlobal && my.status === "EXACT" && my.rank && my.rank >= 1) ? my.rank : null;
var isChamp = exactRank === 1;
var ahead = null;
var behind = null;
if (exactRank && entries.length) {
if (exactRank > 1) {
var realAhead = entries.find(function (e) { return e.rank === exactRank - 1 && !e.isMe; }) || null;
if (realAhead) {
var aScore = Math.max(myScore, Number(realAhead.score) || 0);
var aGap = Math.max(0, aScore - myScore);
ahead = {
rank: realAhead.rank,
rankLabel: "#" + realAhead.rank,
name: maskNickname(realAhead.nickname || ("第" + realAhead.rank + "名")),
avatar: rankAvatarFor((realAhead.nickname || "rival") + "#" + realAhead.rank),
score: aScore,
gap: aGap,
progress: aScore > 0 ? Math.max(24, Math.min(96, Math.round((myScore / aScore) * 100))) : 50,
isFallback: false
};
}
}
var realBehind = entries.find(function (e) { return e.rank === exactRank + 1 && !e.isMe; }) || null;
if (realBehind) {
var bScore = Math.min(myScore, Math.max(0, Number(realBehind.score) || 0));
behind = {
rank: realBehind.rank,
rankLabel: "#" + realBehind.rank,
name: maskNickname(realBehind.nickname || ("第" + realBehind.rank + "名")),
avatar: distinctRankAvatar((realBehind.nickname || "chaser") + "#" + realBehind.rank, ahead && ahead.avatar),
score: bScore,
lead: Math.max(0, myScore - bScore),
isFallback: false
};
}
}
if (!isChamp && !ahead) {
ahead = makeFallbackRival("ahead", myScore, isGlobal ? board.cutoff100 : null, null);
}
if (!behind && myScore > 0) {
behind = makeFallbackRival("behind", myScore, null, ahead && ahead.avatar);
}
return {
isGlobal: isGlobal,
exactRank: exactRank,
isChamp: isChamp,
ahead: ahead,
behind: behind
};
}
function renderChaseLadder(ladderEl, chase, myScore, roundTotalNow) {
if (!ladderEl) return;
var rows = [];
if (chase.ahead) {
var a = chase.ahead;
var gapTag = a.gap > 0 ? ("差 " + formatScore(a.gap) + " ↑") : "已追平 ↑";
rows.push(
'<div class="chase-row is-ahead" data-source="' + (a.isFallback ? "fallback" : "real") + '">' +
'<span class="chase-pos">' + escapeHtml(a.rankLabel) + '</span>' +
'<img class="chase-av" src="' + escapeHtml(a.avatar) + '" alt="" width="28" height="28">' +
'<div class="chase-info">' +
'<div class="chase-top"><span class="chase-name">' + escapeHtml(a.name) + '</span></div>' +
'<div class="chase-bar-wrap">' +
'<span class="chase-sub">' + formatScore(a.score) + '</span>' +
'<div class="chase-bar"><div class="chase-bar-fill" style="width:' + a.progress + '%"></div></div>' +
'</div>' +
'</div>' +
'<span class="chase-delta up">' + gapTag + '</span>' +
'</div>'
);
}
var myPosLabel = chase.exactRank ? ("#" + chase.exactRank) : "●";
var myChip = chase.isChamp ? "榜首" : "当前";
var mySub = (roundTotalNow > 0 && roundTotalNow < myScore)
? ("本轮 " + formatScore(roundTotalNow) + " · 最高 " + formatScore(myScore))
: ("单轮最高 " + formatScore(myScore));
rows.push(
'<div class="chase-row is-me">' +
'<span class="chase-pos">' + escapeHtml(myPosLabel) + '</span>' +
'<img class="chase-av" src="assets/avatar-me.webp" alt="" width="28" height="28">' +
'<div class="chase-info">' +
'<div class="chase-top"><span class="chase-name">我</span><span class="chase-me-chip">' + myChip + '</span></div>' +
'<span class="chase-sub">' + mySub + '</span>' +
'</div>' +
'<span class="chase-delta me">' + formatScore(myScore) + '</span>' +
'</div>'
);
if (chase.behind) {
var b = chase.behind;
var behindHint = chase.isChamp ? "随时可能反超" : "正在逼近";
var leadTag = chase.isChamp ? ("仅差 " + formatScore(b.lead) + " 分") : ("仅领先 " + formatScore(b.lead));
rows.push(
'<div class="chase-row is-behind" data-source="' + (b.isFallback ? "fallback" : "real") + '">' +
'<span class="chase-pos">' + escapeHtml(b.rankLabel) + '</span>' +
'<img class="chase-av" src="' + escapeHtml(b.avatar) + '" alt="" width="28" height="28">' +
'<div class="chase-info">' +
'<div class="chase-top"><span class="chase-name">' + escapeHtml(b.name) + '</span></div>' +
'<span class="chase-sub">' + formatScore(b.score) + ' · ' + behindHint + '</span>' +
'</div>' +
'<span class="chase-delta warn">' + leadTag + '</span>' +
'</div>'
);
}
ladderEl.innerHTML = rows.join("");
}
function applyResultRankCard(board, win, targetIndex, total) {
var tierBox = $("#resultTierBox");
var badge = $("#resultTierBadge"), nextEl = $("#resultTierNext"),
ladderEl = $("#resultChaseLadder"),
rankLine = $("#resultRankLine"), chaseLine = $("#resultChaseLine");
if (!badge || !rankLine) return;
var entries = (board && Array.isArray(board.entries)) ? board.entries : [];
var my = (board && board.myRank) ? board.myRank : { status: "NO_SCORE", rank: null, score: total };
var isGlobal = !!(board && (board.source === "online" || board.source === "mock"));
var myScore = Math.max(total, my.score || 0);
var roundTotalNow = typeof G.roundTotal === "number" ? G.roundTotal : (Platform.getCurrentRoundTotal ? Platform.getCurrentRoundTotal() : 0);
var chase = buildResultChaseData(board, myScore);
if (tierBox) {
tierBox.classList.toggle("is-champ", !!chase.isChamp);
tierBox.classList.toggle("is-sprint", !chase.exactRank);
}
if (chase.exactRank) {
badge.textContent = "总分榜 第 " + chase.exactRank + " 名";
} else if (isGlobal && my.status === "OVER_LIMIT") {
badge.textContent = "总分榜 500+ 名";
} else {
badge.textContent = "冲刺前 100 名";
}
if (nextEl) {
if (chase.ahead && chase.ahead.gap > 0) {
nextEl.textContent = "距前一名差 " + formatScore(chase.ahead.gap) + " 分";
} else {
nextEl.textContent = "总分 " + formatScore(myScore);
}
}
renderChaseLadder(ladderEl, chase, myScore, roundTotalNow);
var focusIdx = targetIndex >= 0 ? targetIndex : G.levelIndex;
var focusLvl = LEVELS[focusIdx] || LEVELS[1] || LEVELS[0];
var officialStart = global.OFFICIAL_START || 1;
var finalStageNow = !isTutorialIndex(G.levelIndex) && G.levelIndex === LEVELS.length - 1;
var isLoopBack = !isTutorialIndex(G.levelIndex) && (!win || (finalStageNow && focusIdx === officialStart));
var roundMaxPotential = (STAGE_POTENTIAL[1] || 82000) + (STAGE_POTENTIAL[2] || 106000) + (STAGE_POTENTIAL[3] || 157000);
var projectedTotal;
if (isLoopBack) {
projectedTotal = Math.max(myScore, roundMaxPotential);
} else if (win && !isTutorialIndex(G.levelIndex)) {
var remaining = 0;
for (var ri = focusIdx; ri < LEVELS.length; ri += 1) remaining += (STAGE_POTENTIAL[ri] || 80000);
projectedTotal = Math.max(myScore, roundTotalNow + remaining);
} else {
projectedTotal = Math.max(myScore, roundTotalNow + (STAGE_POTENTIAL[focusIdx] || 80000));
}
var focusStageNum = focusLvl.officialStage || 1;
var canRescueS3 = finalStageNow && !!G.canRetryStage3;
if (chase.isChamp && chase.behind) {
rankLine.innerHTML = "身后 " + escapeHtml(chase.behind.name) + " 仅落后 <em>" + formatScore(chase.behind.lead) +
" 分</em>，" + (isLoopBack ? "再来一轮拉开安全距离" : ("继续打第 " + focusStageNum + " 关把总分优势拉大"));
} else if (!win && !isTutorialIndex(G.levelIndex)) {
if (canRescueS3) {
rankLine.innerHTML = "前两关已攒 <strong>" + formatScore(roundTotalNow) + " 分</strong>，可重冲 1 次第 3 关挽回总分，或再来一轮冲榜";
} else {
rankLine.innerHTML = "本轮已结束（定格 <strong>" + formatScore(roundTotalNow) + " 分</strong>），从第 1 关再来一轮重新连跑 3 关冲榜";
}
} else if (finalStageNow && win) {
if (canRescueS3 && chase.ahead) {
rankLine.innerHTML = "距 <strong>" + escapeHtml(chase.ahead.name) + "</strong> 只差 <strong>" + formatScore(chase.ahead.gap) +
" 分</strong> · 可重冲 1 次第 3 关（取最高分），或再来一轮刷高分";
} else if (canRescueS3) {
rankLine.innerHTML = "第 3 关没发挥好？本轮有 <strong>1 次重冲第 3 关</strong>机会（取最高分），或再来一轮刷新纪录";
} else {
rankLine.innerHTML = "3 关全通 · 单轮最高 <strong>" + formatScore(myScore) + " 分</strong>，从第 1 关再来一轮刷新纪录";
}
} else if (win && !isTutorialIndex(G.levelIndex)) {
var projRank = (isGlobal && entries.length)
? (1 + entries.filter(function (e) { return !e.isMe && e.score > projectedTotal; }).length)
: 0;
if (my.status === "EXACT" && my.rank && projRank > 0 && projRank < my.rank && projRank <= 100) {
var climb = my.rank - projRank;
rankLine.innerHTML = "继续挑战第 " + focusStageNum + " 关把分叠加进来，预计连超 <strong>" + climb +
" 人</strong> → 直冲第 <strong>" + projRank + "</strong> 名";
} else if ((my.status === "OVER_LIMIT" || !my.rank) && projRank > 0 && projRank <= 100 && (board.cutoff100 == null || projectedTotal > board.cutoff100)) {
rankLine.innerHTML = "继续挑战第 " + focusStageNum + " 关累加总分，预计直接冲进前 100 → 第 <strong>" + projRank + "</strong> 名";
} else if (chase.ahead) {
rankLine.innerHTML = "继续挑战第 " + focusStageNum + " 关把分叠加进来，立刻反超 <strong>" + escapeHtml(chase.ahead.name) + "</strong>" +
(chase.behind ? " 并甩开追兵" : "");
} else {
rankLine.innerHTML = "本轮累计 <strong>" + formatScore(roundTotalNow) + " 分</strong> · 继续挑战第 " + focusStageNum + " 关累加冲榜";
}
} else {
rankLine.innerHTML = "单轮最高 <strong>" + formatScore(myScore) + " 分</strong> · 从第 1 关再来一轮刷新纪录";
}
if (chaseLine) {
chaseLine.textContent = "";
chaseLine.hidden = true;
}
}
function renderRoundStrip(win, isTutorial, oStage, roundScores, roundTotal) {
var strip = $("#resultRoundStrip");
if (!strip) return;
if (isTutorial) {
strip.classList.add("hidden");
strip.innerHTML = "";
return;
}
var clearedFlags = Platform.getCurrentRoundCleared ? Platform.getCurrentRoundCleared() : [false, false, false];
var finalStage = oStage >= 3;
var headLeft = win
? (finalStage ? "本轮 3 关总分" : "3 关累加冲总分榜")
: (G.wasStage3Retry && clearedFlags[2] ? "保留原第 3 关成绩" : "本轮已结束");
var headRight = win
? (finalStage ? ("总分 " + formatScore(roundTotal)) : ("本轮累计 " + formatScore(roundTotal)))
: ("本轮定格 " + formatScore(roundTotal));
var pills = [];
for (var s = 0; s < 3; s += 1) {
if (s > 0) pills.push('<span class="round-plus">+</span>');
var num = s + 1;
var cls = "round-pill";
var top = "关" + num;
var val = "待解锁";
if (clearedFlags[s]) {
cls += " is-done";
top = "✓ 关" + num;
val = formatScore(roundScores[s] || 0);
} else if (!win && num === oStage) {
cls += " is-fail";
top = "✕ 关" + num;
val = "未完赛";
} else if (win && num === oStage + 1) {
cls += " is-next";
top = "→ 关" + num;
val = num === 3 ? "终极加分" : "继续加分";
} else {
cls += " is-lock";
val = win ? "待解锁" : "—";
}
pills.push('<div class="' + cls + '"><b>' + top + '</b><span>' + val + '</span></div>');
}
strip.classList.remove("hidden");
strip.classList.toggle("is-fail", !win && !clearedFlags[2]);
strip.innerHTML =
'<div class="round-strip-head"><span>' + escapeHtml(headLeft) + '</span><span class="round-strip-total">' + escapeHtml(headRight) + '</span></div>' +
'<div class="round-strip-pills">' + pills.join("") + '</div>';
}
async function refreshResultRankCard(seq, win, targetIndex, total) {
if (!Platform.getRankBoard) return;
var reqId = ++resultRankReqSeq;
try {
var board = await Platform.getRankBoard("all");
if (G.runSeq !== seq || reqId !== resultRankReqSeq || G.screen !== "result") return;
applyResultRankCard(board, win, targetIndex, total);
} catch (err) {
}
}
function renderResult(win) {
var level = G.level || LEVELS[G.levelIndex] || LEVELS[0];
var isTutorial = isTutorialIndex(G.levelIndex);
var officialStart = global.OFFICIAL_START || 1;
var officialCount = global.OFFICIAL_COUNT || 3;
var total = G.totalScore || (Platform.getTotalScore ? Platform.getTotalScore() : 0);
var roundScores = G.roundScores || (Platform.getCurrentRoundScores ? Platform.getCurrentRoundScores() : [0, 0, 0]);
var roundTotal = typeof G.roundTotal === "number" ? G.roundTotal : (Platform.getCurrentRoundTotal ? Platform.getCurrentRoundTotal() : 0);
var finalStage = !isTutorial && G.levelIndex === LEVELS.length - 1;
var oStage = level.officialStage || 0;
var heading;
if (isTutorial) {
heading = win ? "热身完成" : "热身未完成";
} else if (win) {
heading = finalStage ? (G.wasStage3Retry ? "第 3 关重冲完成" : "本轮 3 关通关") : ("第 " + oStage + " 关通关");
} else {
heading = "第 " + oStage + " 关未完赛";
}
$("#resultTitle").textContent = heading + (win && !isTutorial && G.allPerfect ? " · 全完美" : "");
var scoreLabel = $("#resultScoreLabel");
if (scoreLabel) {
if (isTutorial) scoreLabel.textContent = "热身关不计入总分";
else if (!win) scoreLabel.textContent = "本关未完赛得分";
else if (oStage === 1) scoreLabel.textContent = "本轮累计总分（第 1 关）";
else scoreLabel.textContent = "第 " + oStage + " 关本关得分";
}
$("#resultScore").textContent = formatScore(G.score);
renderRoundStrip(win, isTutorial, oStage, roundScores, roundTotal);
$("#resultSong").textContent = level.title;
$("#resultGrade").parentElement.classList.toggle("hidden", !win || isTutorial);
var gap = $("#resultGap");
gap.classList.toggle("hidden", win);
if (!win) gap.textContent = runFeedback(level);
var detail = $("#courseScores");
detail.hidden = !win;
if (win) {
if (isTutorial) {
detail.textContent = "热身关不计入总分 · 接下来进入正式 3 关冲榜";
} else if (finalStage) {
detail.textContent = "本轮总分 " + formatScore(roundTotal) + "（关1 " + formatScore(roundScores[0]) +
" + 关2 " + formatScore(roundScores[1]) + " + 关3 " + formatScore(roundScores[2]) + "）";
} else {
detail.textContent = "本关得分 · 本轮已累计 " + formatScore(roundTotal) + " 分（第 " + oStage + "/" + officialCount + " 关）";
}
}
var detailsEl = $("#resultDetails");
if (detailsEl) detailsEl.open = false;
$("#resultJudge").textContent = formatScore(G.judgeScore);
$("#resultObstacle").textContent = formatScore(G.obstacleScore);
$("#resultItem").textContent = formatScore(G.itemScore);
$("#resultClear").textContent = formatScore(G.clearScore);
$("#resultPerfect").textContent = String(G.perfect);
$("#resultGreat").textContent = String(G.great);
$("#resultGood").textContent = String(G.good);
$("#resultMiss").textContent = String(G.miss);
$("#resultCoins").textContent = formatScore(G.coinsEarned);
$("#resultTotalCoins").textContent = formatScore(Platform.state.coins);
if (isTutorial) {
$("#resultTotal").textContent = "正式 3 关单轮总分计入全网总分榜";
} else if (finalStage && win) {
$("#resultTotal").textContent = "历史最高单轮总分 " + formatScore(total) + " · 本轮已完赛";
} else if (!win) {
$("#resultTotal").textContent = "历史最高单轮总分 " + formatScore(total) + " · 本轮已结束";
} else {
$("#resultTotal").textContent = "历史最高单轮总分 " + formatScore(total) + " · 本轮进度 " + oStage + "/" + officialCount;
}
var raceRank = G.race ? G.race.rank : 3;
var hasNextOfficial = win && !isTutorial && !finalStage;
var tutorialTarget = Platform.isMidRound && Platform.isMidRound() ? Platform.nextLevel() : officialStart;
var targetIndex;
if (isTutorial) {
targetIndex = win ? tutorialTarget : -1;
} else if (hasNextOfficial) {
targetIndex = G.levelIndex + 1;
} else {
targetIndex = officialStart;
}
G.resultTargetIndex = targetIndex;
var tierBox = $("#resultTierBox");
if (tierBox) tierBox.classList.toggle("hidden", isTutorial);
if (!isTutorial) {
applyResultRankCard({ source: "local", entries: [], myRank: { status: "NO_SCORE", rank: null, score: total } }, win, targetIndex, total);
refreshResultRankCard(G.runSeq, win, targetIndex, total);
}
var showPrimaryNext = targetIndex >= 0;
var nextBtn = $("#nextLevelBtn");
var stage3RetryBtn = $("#stage3RetryBtn");
var replayBtn = $("#replayBtn");
var shareBtn = $("#shareBtn");
var rankBtn = $("#resultRankBtn");
var homeBtn = $("#resultHomeBtn");
var levelsBtn = $("#levelsBtn");
var subRow = $("#resultSubRow");
var topActions = $("#resultTopActions");
var lobbyBtn = $("#resultLobbyBtn");
nextBtn.classList.toggle("hidden", !showPrimaryNext);
if (showPrimaryNext) {
nextBtn.dataset.targetLevel = String(targetIndex);
if (isTutorial) {
var tutStage = Math.max(1, targetIndex - officialStart + 1);
nextBtn.textContent = (tutStage > 1 ? ("继续正式第 " + tutStage + " 关 →") : "开始正式第 1 关 →");
} else if (hasNextOfficial) {
nextBtn.textContent = oStage === 1
? "挑战第 2 关 · 继续加分 →"
: ("冲刺第 " + (oStage + 1) + " 关 · 终极加分 →");
} else {
nextBtn.textContent = "再来一轮（从第 1 关） →";
}
} else {
delete nextBtn.dataset.targetLevel;
}
var retryMode = (!isTutorial && finalStage && G.canRetryStage3) ? getStage3RetryMode() : null;
if (stage3RetryBtn) {
stage3RetryBtn.classList.toggle("hidden", !retryMode);
if (retryMode === "follow") {
stage3RetryBtn.textContent = "关注作者 · 免费重冲第 3 关（首轮福利）";
} else if (retryMode === "share") {
stage3RetryBtn.textContent = "分享好友 · 重冲第 3 关（每轮限 1 次）";
} else if (retryMode === "coins") {
var cost = Platform.STAGE3_RETRY_COIN_COST || 80;
stage3RetryBtn.textContent = cost + " 金币 · 重冲第 3 关（当前 " + formatScore(Platform.state.coins) + "）";
}
}
if (win && !isTutorial && topActions && shareBtn.parentNode !== topActions) {
shareBtn.className = "result-top-link top-share";
shareBtn.textContent = "分享";
topActions.insertBefore(shareBtn, lobbyBtn);
}
levelsBtn.classList.add("hidden");
if (isTutorial && !win) {
replayBtn.className = "primary";
replayBtn.textContent = "再试一次";
replayBtn.classList.remove("hidden");
shareBtn.classList.add("hidden");
rankBtn.classList.remove("hidden");
rankBtn.textContent = "总分榜 ›";
if (homeBtn) homeBtn.classList.remove("hidden");
if (lobbyBtn) lobbyBtn.classList.add("hidden");
if (subRow) subRow.classList.remove("single-btn");
} else {
replayBtn.classList.add("hidden");
shareBtn.classList.toggle("hidden", !win || isTutorial);
rankBtn.classList.remove("hidden");
rankBtn.textContent = finalStage && win ? "查看总分榜" : "总分榜 ›";
if (homeBtn) homeBtn.classList.remove("hidden");
if (lobbyBtn) lobbyBtn.classList.add("hidden");
if (subRow) subRow.classList.remove("single-btn");
}
var submitNote = $("#resultSubmitNote");
delete submitNote.dataset.error;
submitNote.textContent = "";
submitNote.classList.add("hidden");
var bestCombo = G.maxCombo;
$("#raceSummary").textContent="连击 "+bestCombo+"　完美 "+$("#resultPerfect").textContent+"　竞速第 "+raceRank+" 名";
var comboStat = $("#resStatCombo");
var rankStat = $("#resStatRank");
if (comboStat) comboStat.textContent = String(bestCombo);
if (rankStat) rankStat.textContent = "第 " + raceRank + " 名";
var gradeEl = $("#resultGrade");
if (gradeEl) {
gradeEl.textContent = "第 " + raceRank + " 名";
gradeEl.className = "result-medal rank-" + Math.max(1, Math.min(3, raceRank));
}
var bestEl = $("#resultNewBest");
if (bestEl) bestEl.classList.toggle("hidden", !G.newBest);
var rankRun=G.runSeq;
var scoreEl=$("#resultScore"),finalScore=Number(scoreEl.textContent.replace(/,/g,"")),begin=performance.now();
function countScore(now){if(G.runSeq!==rankRun)return;var f=Math.min(1,(now-begin)/420);
scoreEl.textContent=formatScore(Math.round(finalScore*(1-Math.pow(1-f,3))));if(f<1)requestAnimationFrame(countScore);}
if(finalScore>0)requestAnimationFrame(countScore);
$("#resultOutfit").textContent = outfitLabel();
}
function activeWardrobe() {
if (G.screen === "shop") return shopDraft;
var w = (Platform.state && Platform.state.wardrobe) || {};
return {
head: w.head || "",
top: w.top || (Platform.state && Platform.state.jacketEquipped ? "top_common" : ""),
pants: w.pants || "",
skates: w.skates || ""
};
}
function jacketVisible() {
return activeWardrobe().top === "top_common";
}
function syncJacket() {
var loadout = activeWardrobe();
if (global.Game3D && Game3D.setWardrobe) Game3D.setWardrobe(loadout);
else if (global.Game3D && Game3D.setJacket) Game3D.setJacket(loadout.top === "top_common");
}
function wardrobeOwned(id) {
if (!id) return true;
var list = (Platform.state && Platform.state.ownedItems) || [];
if (list.indexOf(id) >= 0) return true;
return id === "top_common" && !!(Platform.state && Platform.state.jacketOwned);
}
function detectFullTheme(draft) {
var themes = global.WARDROBE_THEMES || [];
for (var i = 0; i < themes.length; i += 1) {
var t = themes[i];
if (draft.head === t.items.head && draft.top === t.items.top &&
draft.pants === t.items.pants && draft.skates === t.items.skates) {
return t;
}
}
return null;
}
function shopDraftSummary() {
if (Platform.quoteWardrobe) return Platform.quoteWardrobe(shopDraft);
var saved = (Platform.state && Platform.state.wardrobe) || { head: "", top: "", pants: "", skates: "" };
return { changed: false, unowned: [], rawCost: 0, cost: 0, bundleDiscount: 0, fullTheme: null, count: 0, hasShine: false, draft: saved };
}
function outfitLabel() {
var w = (Platform.state && Platform.state.wardrobe) || {};
var full = detectFullTheme(w);
if (full) return full.name + "套装";
var byId = global.WARDROBE_BY_ID || {};
var names = [w.head, w.top, w.pants, w.skates].map(function (id) {
return id && byId[id] ? byId[id].name : "";
}).filter(Boolean);
return names.length ? names.join(" · ") : getOutfit().name;
}
function renderShop() {
var coins = (Platform.state && Platform.state.coins) || 0;
$("#shopCoins").textContent = formatScore(coins) + " 金币";
var catalog = global.WARDROBE_CATALOG || [];
var themes = global.WARDROBE_THEMES || [];
var themeById = global.WARDROBE_THEME_BY_ID || {};
var saved = (Platform.state && Platform.state.wardrobe) || { head: "", top: "", pants: "", skates: "" };
var sum = shopDraftSummary();
var byId = global.WARDROBE_BY_ID || {};
$$("#shopCategories button").forEach(function (button) {
var slot = button.dataset.slot;
button.setAttribute("aria-selected", String(slot === shopSlot));
button.classList.toggle("has-gear", slot === "set" ? !!sum.fullTheme : !!shopDraft[slot]);
});
if (shopSlot === "set") {
$("#shopGrid").innerHTML = themes.map(function (t) {
var setLoadout = t.items || { head: "", top: "", pants: "", skates: "" };
var setQuote = Platform.quoteWardrobe ? Platform.quoteWardrobe(setLoadout) : { cost: t.bundlePrice || 0, bundleDiscount: 0, unowned: [] };
var ownedCount = 0;
var slotOrder = ["head", "top", "pants", "skates"];
for (var si = 0; si < slotOrder.length; si += 1) {
if (wardrobeOwned(setLoadout[slotOrder[si]])) ownedCount += 1;
}
var allOwned = ownedCount === 4;
var selected = !!(sum.fullTheme && sum.fullTheme.id === t.id);
var savedFull = saved.head === setLoadout.head && saved.top === setLoadout.top &&
saved.pants === setLoadout.pants && saved.skates === setLoadout.skates;
var statusText;
if (selected) {
statusText = allOwned
? (savedFull ? "穿着中" : "试穿 · 已集齐")
: ("试穿 · " + setQuote.cost + "币");
} else if (allOwned) {
statusText = "已集齐 · 一键穿";
} else if (ownedCount > 0) {
statusText = "补齐 · " + setQuote.cost + "币";
} else {
statusText = setQuote.bundleDiscount > 0
? (setQuote.cost + "币 省" + setQuote.bundleDiscount)
: ("整套 " + setQuote.cost + "币");
}
var mosaicCells = slotOrder.map(function (sKey) {
var piece = byId[setLoadout[sKey]];
return piece && piece.thumb
? '<img class="mosaic-cell" src="' + piece.thumb + '" alt="" width="28" height="28">'
: '<span class="mosaic-cell"></span>';
}).join("");
var emblemHtml = t.icon
? '<span class="shop-set-emblem"><img src="' + t.icon + '" alt="" width="16" height="16"></span>'
: "";
var style = "--card-tint:" + (t.bgTint || "#f4f7fc") + ";--card-accent:" + (t.accentHex || "#2b8dff");
var cls = "shop-item shop-set-card tier-" + t.tier + (allOwned ? " is-owned" : "") + (selected ? " is-selected" : "");
return '<button type="button" class="' + cls + '" data-theme="' + t.id + '" style="' + style + '" aria-pressed="' + String(selected) + '">' +
'<span class="shop-tier">' + escapeHtml(t.tierLabel) + '</span>' +
'<span class="shop-thumb shop-set-mosaic">' + mosaicCells + emblemHtml + '</span>' +
'<span class="shop-name">' + escapeHtml(t.name) + '</span>' +
'<span class="shop-state">' + escapeHtml(statusText) + '</span>' +
'</button>';
}).join("");
} else {
var items = catalog.filter(function (it) { return it.slot === shopSlot; });
$("#shopGrid").innerHTML = items.map(function (item) {
var owned = wardrobeOwned(item.id);
var selected = shopDraft[item.slot] === item.id;
var savedHere = saved[item.slot] === item.id;
var statusText = selected
? (owned ? (savedHere ? "穿着中" : "试穿中") : ("试穿 · " + item.price + "币"))
: (owned ? "已拥有" : (item.price + " 币"));
var th = themeById[item.theme] || {};
var style = "--card-tint:" + (th.bgTint || "#f4f7fc") + ";--card-accent:" + (th.accentHex || "#2b8dff");
var cls = "shop-item tier-" + item.tier + (owned ? " is-owned" : "") + (selected ? " is-selected" : "");
return '<button type="button" class="' + cls + '" data-item="' + item.id + '" style="' + style + '" aria-pressed="' + String(selected) + '">' +
'<span class="shop-tier">' + escapeHtml(item.tierLabel) + '</span>' +
'<span class="shop-thumb"><img src="' + item.thumb + '" alt="' + escapeHtml(item.name) + '" width="62" height="62"></span>' +
'<span class="shop-name">' + escapeHtml(item.name) + '</span>' +
'<span class="shop-state">' + escapeHtml(statusText) + '</span>' +
'</button>';
}).join("");
}
var is3dLive = !!(global.Game3D && Game3D.isAvailable && Game3D.isAvailable() && Platform.state && Platform.state.settings && Platform.state.settings.render3d !== false);
var tag = $("#shopPreviewTag");
if (tag) {
if (!is3dLive) {
tag.hidden = false;
tag.style.setProperty("--tag-accent", "#334155");
tag.textContent = "2D模式 · 开3D享完整试穿";
} else if (sum.fullTheme) {
tag.hidden = false;
tag.style.setProperty("--tag-accent", sum.fullTheme.accentHex || "#1e293b");
var tagIco = sum.fullTheme.icon ? '<img class="tag-ico" src="' + sum.fullTheme.icon + '" alt="" width="15" height="15">' : "";
var tagLabel = sum.fullTheme.name + (sum.bundleDiscount > 0 ? (" · 套装省" + sum.bundleDiscount) : " 套装");
tag.innerHTML = tagIco + '<span>' + escapeHtml(tagLabel) + '</span>';
} else if (sum.count > 0) {
tag.hidden = false;
tag.style.setProperty("--tag-accent", sum.hasShine ? "#7c4dff" : "#1e293b");
tag.textContent = sum.hasShine ? ("星糖闪耀 · " + sum.count + "件") : ("已搭 " + sum.count + " 件");
} else {
tag.hidden = true;
}
}
var resetBtn = $("#shopResetBtn");
if (resetBtn) {
resetBtn.disabled = shopBusy || (!sum.changed && sum.count === 0);
resetBtn.textContent = sum.changed ? "还原穿搭" : "全部卸下";
}
var saveBtn = $("#shopSaveBtn");
if (saveBtn) {
saveBtn.classList.toggle("is-shine", sum.hasShine && (sum.changed || sum.unowned.length > 0));
if (shopBusy) {
saveBtn.disabled = true;
saveBtn.textContent = "保存中...";
} else if (!sum.changed) {
saveBtn.disabled = true;
saveBtn.textContent = "已保存当前穿搭";
} else if (sum.unowned.length > 0) {
var affordable = coins >= sum.cost;
saveBtn.disabled = !affordable;
var saveHint = sum.bundleDiscount > 0 ? (" · 省" + sum.bundleDiscount) : "";
saveBtn.textContent = affordable
? ("购买并保存 (" + formatScore(sum.cost) + " 币" + saveHint + ")")
: ("金币不足 (需 " + formatScore(sum.cost) + " 币)");
} else {
saveBtn.disabled = false;
saveBtn.textContent = "确认保存穿搭";
}
}
}
function onShopThemeClick(event) {
if (shopBusy) return;
var btn = event.target.closest ? event.target.closest("[data-theme]") : null;
if (!btn) return;
var theme = (global.WARDROBE_THEME_BY_ID || {})[btn.getAttribute("data-theme")];
if (!theme || !theme.items) return;
shopDraft = {
head: theme.items.head || "",
top: theme.items.top || "",
pants: theme.items.pants || "",
skates: theme.items.skates || ""
};
shopView = "front";
syncShopViewButtons();
GameAudio.playClick();
syncJacket();
if (global.Game3D && Game3D.setShopView) Game3D.setShopView("front", false);
else if (global.Game3D && Game3D.setShopFocusSlot) Game3D.setShopFocusSlot("full");
if (global.Game3D && Game3D.triggerShopCelebrate) Game3D.triggerShopCelebrate();
renderShop();
}
function onShopItemClick(event) {
if (shopBusy) return;
var themeBtn = event.target.closest ? event.target.closest("[data-theme]") : null;
if (themeBtn) {
onShopThemeClick(event);
return;
}
var btn = event.target.closest ? event.target.closest("[data-item]") : null;
if (!btn) return;
var id = btn.getAttribute("data-item");
var item = (global.WARDROBE_BY_ID || {})[id];
if (!item) return;
var equipping = shopDraft[item.slot] !== id;
shopDraft[item.slot] = equipping ? id : "";
GameAudio.playClick();
syncJacket();
if (equipping && global.Game3D && Game3D.triggerShopCelebrate) Game3D.triggerShopCelebrate();
renderShop();
}
function onShopReset() {
if (shopBusy) return;
var sum = shopDraftSummary();
if (sum.changed) {
var saved = (Platform.state && Platform.state.wardrobe) || {};
shopDraft = {
head: saved.head || "",
top: saved.top || "",
pants: saved.pants || "",
skates: saved.skates || ""
};
toast("已还原上次保存的穿搭");
} else {
shopDraft = { head: "", top: "", pants: "", skates: "" };
toast("已预览默认穿搭，点保存生效");
}
GameAudio.playClick();
syncJacket();
renderShop();
}
async function onShopSave() {
if (shopBusy) return;
var sum = shopDraftSummary();
if (!sum.changed) return;
shopBusy = true;
renderShop();
try {
var savedOk = await Platform.saveWardrobe(shopDraft);
if (!savedOk) {
toast("金币不足或存档暂不可用，请重试");
return;
}
if (sum.unowned.length > 0) GameAudio.playCoin();
else GameAudio.playClick();
if (global.Game3D && Game3D.triggerShopCelebrate) Game3D.triggerShopCelebrate();
updateLobby();
toast(sum.unowned.length > 0 ? "已购买并保存穿搭，赛道同步生效" : "穿搭已保存，回到赛道即可使用");
} catch (error) {
toast(error && error.message ? error.message : "保存失败，请重试");
} finally {
shopBusy = false;
syncJacket();
if (G.screen === "shop") renderShop();
}
}
async function refreshRank() {
var seq = ++rankReqSeq;
var list = $("#rankList");
var sub = $("#rankSub");
var sticky = $("#rankMy");
var officialCount = global.OFFICIAL_COUNT || 3;
if (sub) {
sub.textContent = "全网前 100 名 · 正式 " + officialCount + " 关单轮最高总分";
}
var board = Platform.getRankBoard ? await Platform.getRankBoard("all") : {
period: "all", source: "local", entries: await Platform.getRankList("all"),
myRank: await Platform.getMyRank("all"), cutoff100: null
};
if (seq !== rankReqSeq) return;
var entries = board.entries || [];
var my = board.myRank || { status: "NO_SCORE", rank: null, score: 0 };
var myScore = Math.max(0, my.score || Platform.getTotalScore());
var myAvatar = rankAvatarFor("me:" + (Platform.state.equipped || "runner"));
if (sub) {
if (board.source === "error") {
sub.textContent = board.errorMessage || "榜单暂时无法加载";
} else if (board.source === "local") {
sub.textContent = "本机记录 · 正式 " + officialCount + " 关单轮最高总分（上传小工具后自动展示全网前 100 名）";
} else {
sub.textContent = "全网前 100 名 · 正式 " + officialCount + " 关单轮最高总分";
}
}
if (board.source === "error") {
list.innerHTML = '<p class="hint">' + escapeHtml(board.errorMessage || "榜单暂不可用，请稍后重试") + '</p>';
} else if (!entries.length) {
list.innerHTML = '<p class="hint">通过正式第 1 关即可入榜，向全网前 100 名发起冲击！</p>';
} else {
list.innerHTML = entries.map(function (entry) {
var topClass = entry.rank <= 3 ? " top-" + entry.rank : "";
var rowCls = "rank-row" + (entry.isMe ? " is-me" : "");
var nick = entry.nickname || ("轮滑玩家" + entry.rank);
var avSrc = entry.isMe ? myAvatar : rankAvatarFor(nick + "#" + entry.rank);
var label = escapeHtml(nick);
if (board.source === "local" && entry.ts) {
var d = new Date(entry.ts + 8 * 3600 * 1000);
label = escapeHtml(nick) + " · " + (d.getUTCMonth() + 1) + "月" + d.getUTCDate() + "日";
}
return '<div class="' + rowCls + '">' +
'<span class="rank-no' + topClass + '">' + entry.rank + '</span>' +
'<img class="rank-avatar" src="' + avSrc + '" alt="" width="36" height="36">' +
'<span class="rank-name-wrap"><span class="rank-name">' + label + '</span>' +
(entry.isMe ? '<span class="rank-me-tag">我</span>' : '') + '</span>' +
'<span class="rank-score">' + formatScore(entry.score) + '</span></div>';
}).join("");
}
if (sticky) {
var topLine = "";
var subLine = "";
var scoreText = myScore > 0 ? formatScore(myScore) : "--";
if (my.status === "EXACT" && my.rank && my.rank <= 100) {
topLine = "我的排名 · 第 " + my.rank + " 名";
if (my.rank === 1) {
subLine = "当前榜首！继续刷高正式 3 关单轮总分稳固第 1";
} else {
var above = entries.find(function (e) { return e.rank === my.rank - 1; });
subLine = above
? ("距上一名（第 " + above.rank + " 名）仅差 <strong>" + formatScore(Math.max(1, above.score - myScore)) + "</strong> 分")
: "已进入前 100 名，继续冲刺更高名次";
}
} else if (my.status === "EXACT" && my.rank && my.rank > 100) {
var diffRank = my.rank - 100;
var diffSc = board.cutoff100 != null ? Math.max(1, board.cutoff100 - myScore) : 0;
topLine = "第 " + my.rank + " 名 · 差一点还要再努力";
subLine = "还差 <strong>" + diffRank + " 名</strong> 就能上榜" +
(diffSc ? ("（距第 100 名差 " + formatScore(diffSc) + " 分）") : "");
} else if (my.status === "OVER_LIMIT") {
var gap100 = board.cutoff100 != null ? Math.max(1, board.cutoff100 - myScore) : 0;
topLine = "500+ 名 · 差一点还要再努力";
subLine = gap100
? ("距第 100 名上榜线差 <strong>" + formatScore(gap100) + "</strong> 分，继续闯关冲榜")
: "继续闯关累计轮次总分，向全网前 100 名发起冲击";
} else if (my.status === "UNAVAILABLE") {
topLine = "个人名次暂不可用";
subLine = escapeHtml(my.errorMessage || "总榜已加载，请稍后刷新查看个人排名");
} else {
topLine = "暂未上榜 · 差一点还要再努力";
subLine = "已通关 " + Platform.clearedCount() + "/" + officialCount + " 关 · 通过正式第 1 关即可入榜";
}
sticky.innerHTML =
'<img class="rank-avatar" src="' + myAvatar + '" alt="我" width="36" height="36">' +
'<div class="rank-sticky-main"><div class="rank-sticky-top">' + topLine + '</div>' +
'<div class="rank-sticky-sub">' + subLine + '</div></div>' +
'<span class="rank-sticky-score">' + scoreText + '</span>';
}
}
function syncSettings() {
var muted = !!Platform.state.settings.muted;
var lobbyMute = $("#lobbyMuteBtn");
lobbyMute.setAttribute("aria-pressed", String(!!Platform.state.settings.muted));
lobbyMute.setAttribute("aria-label", Platform.state.settings.muted ? "取消静音" : "静音");
$("#pauseMuteBtn").textContent = Platform.state.settings.muted ? "取消静音" : "静音";
var muteButton = $("#muteBtn");
muteButton.textContent = muted ? "已静音" : "开启";
muteButton.setAttribute("aria-pressed", String(!muted));
muteButton.setAttribute("aria-label", muted ? "音频已静音，点击开启" : "音频已开启，点击静音");
muteButton.classList.toggle("off", muted);
$("#offsetRange").value = Platform.state.settings.offset;
$("#offsetValue").textContent = Platform.state.settings.offset + "ms";
var renderButton = $("#render3dBtn");
var available = !!(global.Game3D && Game3D.isAvailable());
var renderOn = available && Platform.state.settings.render3d !== false;
renderButton.textContent = available ? (renderOn ? "开启" : "关闭") : "不支持";
renderButton.classList.toggle("off", !renderOn);
renderButton.disabled = !available;
updateRenderBadge();
updateAudioBadge();
}
function updateRenderBadge() {
var badge = $("#renderBadge");
if (!badge) return;
if (!global.Game3D) badge.textContent = "3D：渲染脚本未加载";
else if (!Game3D.isAvailable()) badge.textContent = "3D：WebGL 不可用，已用 2D";
else if (Platform.state.settings.render3d === false) badge.textContent = "2D 画面 · 可切 3D";
else badge.textContent = "3D 赛道 · Three.js";
}
function updateEffects(dt) {
for (var i = G.effects.length - 1; i >= 0; i -= 1) {
G.effects[i].t -= dt;
if (G.effects[i].t <= 0) G.effects.splice(i, 1);
}
for (var j = G.particles.length - 1; j >= 0; j -= 1) {
var particle = G.particles[j];
particle.x += particle.vx * dt;
particle.y += particle.vy * dt;
particle.vy += 120 * dt;
particle.life -= dt;
if (particle.life <= 0) G.particles.splice(j, 1);
}
}
function spawnHitEffect(note, grade) {
var metrics = roadMetrics();
var x = laneX(note.lane, 0, metrics) + (note.offset || 0) * (metrics.bottomHalf * 0.66 / 1.35);
var y = metrics.bottomY - 12;
var color = toon ? ACTION_META[note.action].color : grade === "perfect" ? "#3fa9ff" : grade === "great" ? "#ffc93c" : "#9fb0c4";
var label = grade === "perfect" ? "PERFECT" : grade === "great" ? "GREAT" : "GOOD";
G.effects.push({ x: x, y: y, t: 0.45, duration: 0.45, color: color, label: label });
for (var i = 0; i < 8; i += 1) {
var angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.3;
G.particles.push({
x: x,
y: y,
vx: Math.cos(angle) * (50 + Math.random() * 50),
vy: Math.sin(angle) * (40 + Math.random() * 40) - 40,
life: 0.35 + Math.random() * 0.25,
color: color
});
}
}
function getOutfit() {
for (var i = 0; i < OUTFITS.length; i += 1) {
if (OUTFITS[i].id === Platform.state.equipped) return OUTFITS[i];
}
return OUTFITS[0];
}
function resize() {
var rect = canvas.getBoundingClientRect();
if (!rect.width || !rect.height) return;
DPR = Math.min(global.devicePixelRatio || 1, 1.5);
W = rect.width;
H = rect.height;
hasRaceFrame = false;
canvas.width = Math.round(W * DPR);
canvas.height = Math.round(H * DPR);
ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
if (global.Game3D) Game3D.resize();
}
function roadMetrics() {
return {
topY: toon ? Math.max(.32*H, (G.hudTop || 96)+110) : H * 0.14,
bottomY: H * 0.78,
topHalf: W * 0.075,
bottomHalf: W * 0.46
};
}
function roadY(t, m) {
return m.bottomY - (m.bottomY - m.topY) * t;
}
function laneX(lane, t, m) {
return W / 2 + (lane - 1) * (m.bottomHalf - (m.bottomHalf - m.topHalf) * t) * 0.66;
}
var hasRaceFrame = false;
function render() {
if (!W || !H) return;
if (global.Game3D && Game3D.isEnabled() && G.chart &&
(G.screen === "game" || G.screen === "result")) {
Game3D.render(G, 0.033);
return;
}
if (global.Game3D && Game3D.isEnabled() && (["lobby","shop","settings","rank","levels"].indexOf(G.screen)>=0)) {
Game3D.render(G, 0.033);
return;
}
var deathSlow = !!(G.screen === "game" && G.dead && G.deathReview && !G.deathReview.frozen);
var frozen = (G.screen === "game" && ((G.dead && !deathSlow) || (G.finishing && !G.win))) ||
(G.screen === "result" && !G.win);
if (frozen && hasRaceFrame) return;
hasRaceFrame = !!G.chart && (G.screen === "game" || frozen);
var visualTime = hasRaceFrame ? ((G.dead && G.deathReview) ? G.deathReview.visualTime : G.songTime) : G.idleTime;
ctx.clearRect(0, 0, W, H);
ctx.save();
if (G.shake > 0) {
ctx.translate((Math.random() - 0.5) * 10 * G.shake, (Math.random() - 0.5) * 8 * G.shake);
}
drawBackground(visualTime);
drawRoad(visualTime);
drawSectionLabel(visualTime);
if (hasRaceFrame) {
drawNpcStars(visualTime);
if (!toon) drawCombo();
drawNotes(visualTime);
drawNPCs(visualTime);
drawPlayer(visualTime);
drawEffects();
drawReady(visualTime);
} else if (G.screen !== "levels") {
drawIdlePlayer(visualTime);
}
ctx.restore();
}
function drawBackground(time) {
var sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
var dusk = ArcadeLights.mixFor(G, performance.now());
var palette = [[26,117,255,35,26,104], [74,200,255,168,62,155], [232,248,255,255,188,138]];
palette.forEach(function (rgb, i) {
var channels = rgb.slice(0, 3).map(function (day, k) {
return Math.round(day + (rgb[k+3] - day)*dusk);
});
sky.addColorStop([0,.55,1][i], "rgb("+channels.join(",")+")");
});
ctx.fillStyle = sky;
ctx.fillRect(0, 0, W, H);
ctx.save();
ctx.globalAlpha = 0.2;
ctx.fillStyle = "#ffffff";
ctx.beginPath();
ctx.arc(W * 0.8, H * 0.12, W * 0.1, 0, Math.PI * 2);
ctx.fill();
ctx.restore();
for (var b = 0; b < 14; b += 1) {
var bw = W * (0.06 + ((b * 17) % 7) / 60);
var bh = H * (0.06 + ((b * 23) % 9) / 70);
var bx = (b * W * 0.082) % (W - bw);
var by = H * 0.38 - bh;
ctx.fillStyle = b % 2 === 0 ? "rgba(64,102,148,0.62)" : "rgba(82,120,164,0.56)";
ctx.fillRect(bx, by, bw, bh);
ctx.fillStyle = "rgba(220,246,255,0.55)";
for (var wy = by + 6; wy < H * 0.37; wy += 9) {
for (var wx = bx + 4; wx < bx + bw - 3; wx += 8) {
if ((wx + wy) % 3 === 0) ctx.fillRect(wx, wy, 3, 2);
}
}
}
for (var t = 0; t < 8; t += 1) {
var tx = t % 2 === 0 ? W * (0.03 + (t % 3) * 0.02) : W * (0.87 + (t % 3) * 0.015);
var ty = H * (0.27 + (t % 4) * 0.025);
ctx.fillStyle = t % 2 === 0 ? "rgba(255,183,213,0.5)" : "rgba(255,159,198,0.45)";
ctx.beginPath();
ctx.arc(tx, ty, W * 0.045, 0, Math.PI * 2);
ctx.arc(tx + W * 0.035, ty + H * 0.012, W * 0.038, 0, Math.PI * 2);
ctx.fill();
}
for (var i = 0; i < 46; i += 1) {
var x = (i * 89.3 + Math.sin(time * 0.5 + i) * 14) % W;
var y = (i * 53.7 + time * 8 + Math.sin(time * 0.8 + i) * 8) % (H * 0.5);
var alpha = 0.18 + ((i * 13) % 20) / 100;
var pulse = 0.7 + 0.3 * Math.sin(time * 1.6 + i);
ctx.fillStyle = "rgba(255, 196, 222, " + (alpha * pulse).toFixed(3) + ")";
ctx.fillRect(x, y, 2, 2);
}
}
function drawRoad(time) {
var m = roadMetrics();
var pulse = ArcadeLights.pulseFor(G.level || LEVELS[0], time);
var section = G.chart ? Chart.getSection(time) : null;
var accent = section ? section.color : "#3fa9ff";
ctx.beginPath();
ctx.moveTo(W / 2 - m.topHalf, m.topY);
ctx.lineTo(W / 2 + m.topHalf, m.topY);
ctx.lineTo(W / 2 + m.bottomHalf, m.bottomY);
ctx.lineTo(W / 2 - m.bottomHalf, m.bottomY);
ctx.closePath();
ctx.fillStyle = "rgba(105, 134, 166, 0.96)";
ctx.fill();
ctx.save();
ctx.beginPath();
ctx.moveTo(W / 2 - m.topHalf, m.topY);
ctx.lineTo(W / 2 + m.topHalf, m.topY);
ctx.lineTo(W / 2 + m.bottomHalf, m.bottomY);
ctx.lineTo(W / 2 - m.bottomHalf, m.bottomY);
ctx.closePath();
ctx.clip();
var offset = (time * 0.34) % 1;
for (var i = 0; i < 12; i += 1) {
var t = (i / 12 + offset) % 1;
var y = roadY(t, m);
var half = (m.bottomHalf - (m.bottomHalf - m.topHalf) * t) * 1.5;
ctx.strokeStyle = "rgba(255, 255, 255, " + (0.08 + (1 - t) * 0.22).toFixed(3) + ")";
ctx.lineWidth = 1;
ctx.beginPath();
ctx.moveTo(W / 2 - half, y);
ctx.lineTo(W / 2 + half, y);
ctx.stroke();
}
for (var k = -1.5; k <= 1.5; k += 1) {
if (k === 0) continue;
var xTop = W / 2 + k * m.topHalf * 0.66;
var xBottom = W / 2 + k * m.bottomHalf * 0.66;
ctx.strokeStyle = k === -1.5 || k === 1.5
? "rgba(" + (k < 0 ? "95,227,255," : "255,110,199,") + (.62+.35*pulse) + ")"
: "rgba(255, 255, 255, 0.38)";
ctx.lineWidth = k === -1.5 || k === 1.5 ? 2 : 1;
ctx.beginPath();
ctx.moveTo(xTop, m.topY);
ctx.lineTo(xBottom, m.bottomY);
ctx.stroke();
}
ctx.restore();
ctx.strokeStyle = accent;
ctx.globalAlpha = 0.25 + pulse * 0.18;
ctx.lineWidth = 2;
ctx.beginPath();
ctx.moveTo(W / 2 - m.topHalf, m.topY);
ctx.lineTo(W / 2 - m.bottomHalf, m.bottomY);
ctx.moveTo(W / 2 + m.topHalf, m.topY);
ctx.lineTo(W / 2 + m.bottomHalf, m.bottomY);
ctx.stroke();
ctx.globalAlpha = 1;
var hitHalf = m.bottomHalf * 0.99;
ctx.strokeStyle = "rgba(255, 138, 31, " + (0.18 + pulse * 0.18).toFixed(3) + ")";
ctx.lineWidth = 2;
ctx.beginPath();
ctx.moveTo(W / 2 - hitHalf, m.bottomY);
ctx.lineTo(W / 2 + hitHalf, m.bottomY);
ctx.stroke();
}
var NPC_STAR_SEEDS = [];
for (var ns = 0; ns < 16; ns += 1) {
var nsSide = ns % 2 === 0 ? -1 : 1;
var nsRank = Math.floor(ns / 2);
NPC_STAR_SEEDS.push({
side: nsSide,
phase: (nsRank / 8 + 0.04) % 1,
jitter: ((ns * 37) % 11) / 11 - 0.5,
size: 0.5 + ((ns * 29) % 9) / 18,
color: nsSide < 0 ? "#3fa9ff" : "#ff8a1f"
});
}
function drawNpcStars(time) {
var m = roadMetrics();
var drift = 0.16;
for (var i = 0; i < NPC_STAR_SEEDS.length; i += 1) {
var star = NPC_STAR_SEEDS[i];
var t = 1 - (star.phase + time * drift) % 1;
var contactY = npcTrackY(m, star.side < 0 ? 0.26 : 0.38, G.raceLead);
if (roadY(t, m) >= contactY - 12) continue;
var depth = 1 - t;
var half = m.bottomHalf - (m.bottomHalf - m.topHalf) * t;
var x = W / 2 + star.side * half * (0.74 + star.jitter * 0.1);
var y = roadY(t, m);
var r = (1.3 + star.size * 2.8) * (0.45 + depth * 0.6);
var twinkle = 0.55 + 0.45 * Math.sin(time * 3.2 + i * 1.7);
var alpha = (0.18 + depth * 0.34) * twinkle;
ctx.save();
ctx.globalAlpha = alpha * 0.24;
ctx.fillStyle = star.color;
ctx.beginPath();
ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
ctx.fill();
ctx.globalAlpha = alpha;
ctx.translate(x, y);
starPath(0, 0, r, i % 3 === 0 ? 5 : 4, 0);
ctx.fillStyle = star.color;
ctx.fill();
ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
ctx.beginPath();
ctx.arc(0, 0, Math.max(0.6, r * 0.3), 0, Math.PI * 2);
ctx.fill();
ctx.restore();
}
}
function drawSectionLabel(time) {
if (!G.chart) return;
var section = Chart.getSection(time);
if (!section) return;
ctx.save();
ctx.globalAlpha = 0.38;
ctx.fillStyle = section.color;
ctx.font = "700 9px -apple-system, BlinkMacSystemFont, sans-serif";
ctx.textAlign = "left";
ctx.textBaseline = "middle";
ctx.fillText(section.name, 18, H * 0.44);
ctx.restore();
}
function drawCombo() {
if (G.combo < 5) return;
ctx.save();
ctx.globalAlpha = 0.13;
ctx.fillStyle = "#f7f2ff";
ctx.font = "900 72px -apple-system, BlinkMacSystemFont, sans-serif";
ctx.textAlign = "center";
ctx.textBaseline = "middle";
ctx.fillText(String(G.combo), W / 2, H * 0.36);
ctx.restore();
}
function drawNotes(time) {
var m = roadMetrics();
var visible = [];
for (var i = 0; i < G.notes.length; i += 1) {
var note = G.notes[i];
var collided = G.stumble && G.stumble.note === note;
var activeAcc = note.accident && !note.accident.cleared ? note.accident : null;
if (toon && activeAcc && note.type==="hold") {
var age=time-activeAcc.time;
if (note.action==="slide" ? age>.42 : activeAcc.kind==="fly_mid" ? time>note.time+note.duration : age>.12) continue;
} else if (note.hit || (note.missed && !collided)) continue;
var t = collided && (!toon || note.type!=="hold") ? 0 : (note.time - time) / APPROACH;
var tEnd = note.type === "hold" ? (note.time + note.duration - time) / APPROACH : t;
if (note.type === "hold") {
if (tEnd < -0.08 || t > 1.04) continue;
} else if (t < -0.08 || t > 1.04) {
continue;
}
visible.push({ note: note, t: t, tEnd: tEnd });
}
visible.sort(function (a, b) { return b.t - a.t; });
for (var j = 0; j < visible.length; j += 1) {
var item = visible[j];
var note = item.note;
if (note.type === "hold") {
drawHold(note, item.t, item.tEnd, m, time);
continue;
}
var t = Math.max(0, Math.min(1, item.t));
var half = m.bottomHalf - (m.bottomHalf - m.topHalf) * t;
var x = laneX(note.lane, t, m) + (note.offset || 0) * (half * 0.66 / 1.35);
var y = roadY(t, m);
var scale = 0.35 + (1 - t) * 0.85;
var alpha = item.t < 0 ? 0.45 : 1;
if (note.type === "boost") {
drawBoost(x, y, scale, alpha);
} else if (note.type === "pickup") {
drawGem(x, y, scale, "pickup", alpha);
} else if (note.type === "obstacle") {
ctx.save();
var obsAcc = note.accident && !note.accident.cleared ? note.accident : null;
if (toon && obsAcc) {
var kick=Math.min(1,(time-obsAcc.time)/.42);
var chips=stage1.lowQuality ? 5 : 10;
for (var k=0; k<chips; k++) {
var angle=k*2.39996;
ctx.fillStyle=k%3===0 ? "#FFFFFF" : note.action==="jump" ? "#FFE600" : note.action==="rampLeft" ? "#00F5B8" : note.action==="rampRight" ? "#B366FF" : "#FF2E63";
ctx.globalAlpha=Math.max(0,1-kick);
ctx.fillRect(x+Math.cos(angle)*kick*84,y-16+Math.sin(angle)*kick*54+18*kick*kick,4,7);
}
ctx.globalAlpha=1;
ctx.translate(x,y-35*Math.sin(Math.PI*kick));ctx.rotate(-kick*1.6);x=y=0;
}
drawObstacle(x, y, scale, note.action, alpha);
ctx.restore();
} else {
drawGem(x, y, scale, note.action, alpha);
}
}
}
function drawHold(note, tStart, tEnd, m, time) {
var now = time != null ? time : G.songTime;
var event = note.accident && !note.accident.cleared ? note.accident : null;
var isFly = note.action === "jump";
if (isFly) {
var u=note.started?Math.max(0,Math.min(1,(now-note.time)/note.duration)):0;
if(event && note.started)u=Math.min(1,u+.32*Math.max(0,now-event.time));
function cablePoint(progress){
var d=Math.max(-.2,Math.min(1.04,tStart+(tEnd-tStart)*progress)),scale=.22+.78*(1-d);
return {x:laneX(1,d,m),y:roadY(d,m)-(112-9*progress)*scale,s:scale};
}
var a=cablePoint(0),b=cablePoint(1),grip=cablePoint(u);
ctx.save();ctx.lineWidth=4;ctx.strokeStyle="#54ecff";ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
ctx.strokeStyle="#ff369e";ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(grip.x,grip.y);ctx.stroke();
ctx.translate(grip.x,grip.y);ctx.scale(grip.s,grip.s);ctx.fillStyle="#ffe600";ctx.fillRect(-6,-5,12,11);
ctx.fillStyle="#172b43";ctx.fillRect(-2,5,4,14);ctx.fillStyle="#ff399f";ctx.fillRect(-16,18,32,5);ctx.restore();return;
}
if (toon && !isFly) {
var span=ToonV4.pipeSpan(note),age=event ? now-event.time : 0;
ctx.save();
for(var rib=span.count;rib>=0;rib--) {
var distance=(span.entry+rib*span.duration/span.count-now)/APPROACH;
if(distance<-.12 || distance>1.04)continue;
if(event && (rib===event.segment || rib===event.segment+1 || age>.1*rib/span.count))continue;
var floor=roadY(distance,m),half=(m.bottomHalf-(m.bottomHalf-m.topHalf)*distance)*.66;
half*=.74;
var center=laneX(1,distance,m),height=half*1.55;
ctx.beginPath();ctx.moveTo(center-half,floor);ctx.lineTo(center-half,floor-height*.68);
ctx.lineTo(center-half*.8,floor-height);ctx.lineTo(center+half*.8,floor-height);
ctx.lineTo(center+half,floor-height*.68);ctx.lineTo(center+half,floor);
ctx.strokeStyle=rib%2?"#FF2EA6":"#00F0FF";ctx.lineWidth=Math.max(3,half*.045);ctx.stroke();
ctx.strokeStyle="white";ctx.lineWidth=1;ctx.stroke();
}
if(event) for(var chip=0;chip<14;chip++){
var side=chip%2?1:-1;
var x=W*.5+side*(36+chip*2+age*(90+chip*7)),y=m.bottomY-78-age*(110+chip*7)+300*age*age;
ctx.fillStyle=chip%3?"#00F0FF":"#FF2EA6";ctx.save();ctx.translate(x,y);ctx.rotate(chip+age*9);
ctx.fillRect(-2,-5,4,10*Math.min(1,Math.max(0,(.42-age)/.08)));ctx.restore();
}
ctx.restore();return;
}
var color = toon && event ? "#FF305E" : isFly ? "#5fe3ff" : "#ffc93c";
var s0 = Math.max(0, Math.min(1.04, tStart));
var s1 = Math.max(0, Math.min(1.04, tEnd));
var k;
var tt;
ctx.save();
for (k = 0; k < 7; k += 1) {
tt = s1 + (s0 - s1) * (k / 6);
if (tt < 0 || tt > 1.04) continue;
var trailHalf = m.bottomHalf - (m.bottomHalf - m.topHalf) * tt;
var trailX = laneX(1, tt, m);
var trailY = roadY(tt, m) - (isFly ? 20 : 0);
var trailR = (5 + (1 - tt) * 9) * (isFly ? 1 : 0.9);
ctx.globalAlpha = 0.32 + (1 - tt) * 0.4;
ctx.fillStyle = color;
ctx.beginPath();
ctx.arc(trailX, trailY, trailR, 0, Math.PI * 2);
ctx.fill();
ctx.globalAlpha = 0.5;
ctx.strokeStyle = "rgba(255,255,255,0.8)";
ctx.lineWidth = 1.5;
ctx.beginPath();
ctx.arc(trailX, trailY, trailR + 2, 0, Math.PI * 2);
ctx.stroke();
}
if (tStart > -0.08 && tStart < 1.04) {
var t = Math.max(0, Math.min(1, tStart));
var half = m.bottomHalf - (m.bottomHalf - m.topHalf) * t;
var x = laneX(1, t, m);
var y = roadY(t, m) - (isFly ? 20 : 0);
var scale = 0.35 + (1 - t) * 0.85;
ctx.globalAlpha = tStart < 0 ? 0.5 : 1;
ctx.translate(x, y);
ctx.scale(scale, scale);
ctx.beginPath();
ctx.arc(0, 0, 31, 0, Math.PI * 2);
ctx.fillStyle = isFly ? "rgba(95,227,255,0.18)" : "rgba(255,201,60,0.18)";
ctx.fill();
ctx.strokeStyle = color;
ctx.lineWidth = 3;
ctx.stroke();
ctx.fillStyle = color;
ctx.font = "900 30px -apple-system, BlinkMacSystemFont, sans-serif";
ctx.textAlign = "center";
ctx.textBaseline = "middle";
ctx.fillText(isFly ? "↑" : "↓", 0, -2);
ctx.fillStyle = "rgba(8,20,34,0.78)";
roundedRect(-25, 18, 50, 15, 7);
ctx.fill();
ctx.fillStyle = "#ffffff";
ctx.font = "700 9px -apple-system, BlinkMacSystemFont, sans-serif";
ctx.fillText("长按", 0, 25);
}
ctx.restore();
}
function drawGem(x, y, scale, action, alpha) {
var meta = action === "pickup" ? { color: toon ? "#00FF7F" : "#57edac" } : ACTION_META[action];
ctx.save();
ctx.globalAlpha = alpha;
ctx.translate(x, y);
ctx.scale(scale, scale);
if (action === "slide") {
drawMoonShape(0, 0, 21, meta.color);
} else {
drawStarShape(0, 0, action === "pickup" || action === "jump" ? 24 : 21, 5, meta.color, action);
}
ctx.restore();
}
function starPath(cx, cy, outer, points, rotation, action) {
points=5;
var inner=outer*.46;
ctx.beginPath();
for (var i = 0; i < points * 2; i += 1) {
var r = i % 2 === 0 ? outer : inner;
var angle = (rotation || 0) - Math.PI / 2 + i * Math.PI / points;
var px = cx + Math.cos(angle) * r;
var py = cy + Math.sin(angle) * r;
if (i === 0) ctx.moveTo(px, py);
else ctx.lineTo(px, py);
}
ctx.closePath();
}
function drawStarShape(cx, cy, outer, points, color, action) {
var i;
ctx.save();
for (i = 5; i >= 1; i -= 1) {
ctx.beginPath();
ctx.arc(cx, cy, outer + i * 3.4, 0, Math.PI * 2);
ctx.fillStyle = color;
ctx.globalAlpha = 0.035 * i;
ctx.fill();
}
ctx.globalAlpha = 1;
ctx.shadowBlur = 18;
ctx.shadowColor = color;
starPath(cx, cy, outer, points, 0, action);
ctx.fillStyle = color;
ctx.fill();
ctx.lineWidth = 3;
ctx.shadowBlur = 0;
ctx.strokeStyle = "rgba(5, 9, 15, 0.92)";
ctx.stroke();
starPath(cx, cy, outer * 0.46, points, 0, action);
ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
ctx.fill();
ctx.restore();
}
function drawMoonShape(cx, cy, r, color) {
var i;
ctx.save();
for (i = 5; i >= 1; i -= 1) {
ctx.beginPath();
ctx.arc(cx, cy, r + i * 3.4, 0, Math.PI * 2);
ctx.fillStyle = color;
ctx.globalAlpha = 0.018 * i;
ctx.fill();
}
ctx.globalAlpha = 1;
ctx.shadowBlur = 14;
ctx.shadowColor = color;
ctx.beginPath();
ctx.arc(cx, cy, r, Math.PI * 0.5, Math.PI * 1.5, false);
ctx.arc(cx + r * 0.42, cy, r * 0.88, Math.PI * 1.5, Math.PI * 0.5, true);
ctx.closePath();
ctx.fillStyle = color;
ctx.fill();
ctx.lineWidth = 3;
ctx.shadowBlur = 0;
ctx.strokeStyle = "rgba(5, 9, 15, 0.92)";
ctx.stroke();
ctx.beginPath();
ctx.arc(cx - r * 0.32, cy - r * 0.52, r * 0.12, 0, Math.PI * 2);
ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
ctx.fill();
ctx.restore();
}
function drawObstacle(x, y, scale, action, alpha) {
var isJump = action === "jump";
ctx.save();
ctx.globalAlpha = alpha;
ctx.translate(x, y);
ctx.scale(scale, scale);
if (isRamp(action)) {
var dir = action === "rampLeft" ? -1 : 1;
var rCol = dir < 0 ? "#00F5B8" : "#B366FF";
ctx.beginPath();
ctx.moveTo(-dir * 26, 15);
ctx.quadraticCurveTo(dir * 10, 14, dir * 28, -26);
ctx.lineTo(dir * 32, -26);
ctx.lineTo(dir * 32, 15);
ctx.closePath();
ctx.fillStyle = "#1D284B";
ctx.fill();
ctx.lineWidth = 4.5;
ctx.strokeStyle = rCol;
ctx.beginPath();
ctx.moveTo(-dir * 26, 14);
ctx.quadraticCurveTo(dir * 10, 12, dir * 28, -26);
ctx.stroke();
ctx.lineWidth = 1.6;
ctx.strokeStyle = "#FFFFFF";
ctx.stroke();
ctx.fillStyle = rCol;
ctx.fillRect(-26, 15, 56, 2.5);
ctx.fillStyle = "#1D284B";
roundedRect(-20, -45, 40, 16, 4);
ctx.fill();
ctx.fillStyle = rCol;
ctx.font = "900 11px system-ui,sans-serif";
ctx.textAlign = "center";
ctx.fillText(dir < 0 ? "飞 ↖" : "飞 ↗", 0, -33);
ctx.restore();
return;
}
var beam = isJump ? -10 : -30, width = isJump ? 48 : 56;
var color = isJump ? "#FFE600" : "#FF2E63";
ctx.fillStyle = "#1D284B";
ctx.fillRect(-width/2, beam-3, 5, 17-beam);
ctx.fillRect(width/2-5, beam-3, 5, 17-beam);
ctx.fillStyle = color;
roundedRect(-width/2,beam,width,9,3);
ctx.fill();
ctx.fillRect(-width/2,15,width,2);
ctx.fillStyle = "#FFFFFF";
ctx.fillRect(-width/2+3,beam+3,width-6,2);
ctx.fillStyle = "#1D284B";
roundedRect(-17,beam-21,34,15,4);
ctx.fill();
ctx.fillStyle = color;
ctx.font = "900 11px system-ui,sans-serif";
ctx.textAlign = "center";
ctx.fillText(isJump ? "跳 ↑" : "滑 ↓", 0, beam-10);
ctx.restore();
}
function drawBoost(x, y, scale, alpha) {
ctx.save();
ctx.globalAlpha = alpha;
ctx.translate(x, y);
ctx.scale(scale, scale);
if (toon) {
ctx.lineWidth = 3;
["#00EAFF","#FF2E93"].forEach(function(h,i){
var phase=G.songTime*(i ? -2.4 : 1.8);
ctx.beginPath();ctx.ellipse(0,0,(i?15:21)*(.15+.85*Math.abs(Math.cos(phase))),i?15:21,0,0,Math.PI*2);
ctx.strokeStyle=h;ctx.stroke();
});
ctx.strokeStyle="#FFE600";
[-4,4].forEach(function(y){ctx.beginPath();ctx.moveTo(-8,y+4);ctx.lineTo(0,y-2);ctx.lineTo(8,y+4);ctx.stroke();});
ctx.restore();return;
}
ctx.fillStyle = "#ffc93c";
ctx.beginPath();
for (var i = 0; i < 10; i += 1) {
var r = i % 2 === 0 ? 17 : 7;
var a = -Math.PI / 2 + i * Math.PI / 5;
var px = Math.cos(a) * r;
var py = Math.sin(a) * r;
if (i === 0) ctx.moveTo(px, py);
else ctx.lineTo(px, py);
}
ctx.closePath();
ctx.fill();
ctx.lineWidth = 2;
ctx.strokeStyle = "#171a1f";
ctx.stroke();
ctx.fillStyle = "#f2f6fb";
ctx.font = "700 9px -apple-system, BlinkMacSystemFont, sans-serif";
ctx.textAlign = "center";
ctx.textBaseline = "middle";
ctx.fillText("加速", 0, 26);
ctx.restore();
}
function drawCanvasJacket(front) {
ctx.save();
ctx.shadowBlur = 0;
ctx.lineCap = "round";
ctx.strokeStyle = "#a9cee5";
ctx.lineWidth = 9;
ctx.beginPath();
ctx.moveTo(-11, -43);
ctx.lineTo(-23, -29);
ctx.moveTo(11, -43);
ctx.lineTo(23, -29);
ctx.stroke();
ctx.fillStyle = "#f4f0e5";
roundedRect(-14, -50, 28, 38, 9);
ctx.fill();
ctx.fillStyle = "#284264";
roundedRect(-13, -17, 26, 5, 2);
ctx.fill();
roundedRect(-8, -50, 16, 4, 2);
ctx.fill();
if (front) {
ctx.fillStyle = "#5b7085";
[-40, -33, -26].forEach(function (y) { ctx.fillRect(0, y, 2, 2); });
}
ctx.restore();
}
function drawPlayer(time) {
var m = roadMetrics();
var outfit = getOutfit();
var lean = G.lean;
var rampShift = (G.pose && G.pose.rampX) ? G.pose.rampX * m.bottomHalf * 0.28 : 0;
var x = W / 2 + lean * m.bottomHalf * 0.19 + rampShift;
var baseY = m.bottomY + 18 + Math.sin(time * (G.sprintActive ? 18 : 9)) * (G.sprintActive ? 3 : 1.5);
var jump = 0;
var squash = 1;
if (G.actionAnim) {
var progress = 1 - G.actionAnim.t / G.actionAnim.duration;
if (G.actionAnim.type === "jump" || isRamp(G.actionAnim.type)) {
jump = Math.sin(progress * Math.PI) * (isRamp(G.actionAnim.type) ? 58 : 46);
} else {
squash = 1 - Math.sin(progress * Math.PI) * 0.18;
}
}
if (G.activeHold) {
if (G.activeHold.action === "jump") {
jump = Math.max(jump, 46);
} else {
squash = Math.min(squash, 0.58);
}
}
ctx.save();
ctx.globalAlpha = 0.35;
ctx.fillStyle = "#000";
ctx.beginPath();
ctx.ellipse(x, baseY + 2, 27 - jump * 0.12, 8, 0, 0, Math.PI * 2);
ctx.fill();
ctx.restore();
if (G.sprintActive) {
ctx.save();
ctx.strokeStyle = "rgba(127, 227, 255, 0.72)";
ctx.lineWidth = 2;
ctx.lineCap = "round";
for (var s = -1; s <= 1; s += 2) {
ctx.beginPath();
ctx.moveTo(x + s * 34, baseY - 58);
ctx.lineTo(x + s * 50, baseY - 12);
ctx.moveTo(x + s * 26, baseY - 44);
ctx.lineTo(x + s * 38, baseY - 20);
ctx.stroke();
}
ctx.restore();
}
if (G.activeHold) {
ctx.save();
ctx.lineCap = "round";
if (G.activeHold.action === "jump") {
ctx.strokeStyle = "rgba(127, 231, 255, 0.75)";
ctx.lineWidth = 2.5;
for (var f = -1; f <= 1; f += 2) {
ctx.beginPath();
ctx.moveTo(x + f * 30, baseY - 30);
ctx.lineTo(x + f * 42, baseY - 96);
ctx.stroke();
}
} else {
ctx.strokeStyle = "rgba(255, 201, 60, 0.75)";
ctx.lineWidth = 2.5;
for (var d = 0; d < 3; d += 1) {
ctx.beginPath();
ctx.moveTo(x - 44 - d * 8, baseY - 8 - d * 5);
ctx.lineTo(x - 14, baseY - 8 - d * 5);
ctx.moveTo(x + 14, baseY - 8 - d * 5);
ctx.lineTo(x + 44 + d * 8, baseY - 8 - d * 5);
ctx.stroke();
}
}
ctx.restore();
}
ctx.save();
var trip = G.stumble ? Math.max(0, 1 - (time - G.stumble.start) / STUMBLE_DURATION) : 0;
if (dual && G.pose) {
jump = G.pose.air * 68;
squash = 1 - .36 * G.pose.low - .13 * G.pose.land;
}
var releaseDrop = !dual && G.holdFailure && G.holdFailure.live && G.holdFailure.action === "jump"
? Math.max(0, 1 - (time - G.holdFailure.time) / .2) : 0;
ctx.translate(x + trip * 12, baseY - Math.max(jump, releaseDrop * 46) + trip * 14);
ctx.rotate(trip * 0.32);
ctx.scale(1, squash * (1 - trip * 0.19));
if (G.invincibleUntil > G.songTime) {
ctx.save();
ctx.strokeStyle = "rgba(66, 232, 255, 0.72)";
ctx.lineWidth = 2;
ctx.setLineDash([5, 5]);
ctx.beginPath();
ctx.arc(0, -34, 39, 0, Math.PI * 2);
ctx.stroke();
ctx.restore();
}
ctx.shadowBlur = 18;
ctx.shadowColor = outfit.a;
ctx.strokeStyle = outfit.a;
ctx.lineWidth = 5;
ctx.lineCap = "round";
ctx.beginPath();
ctx.moveTo(-8, -12);
ctx.lineTo(-11, 9);
ctx.moveTo(8, -12);
ctx.lineTo(11, 9);
ctx.stroke();
ctx.fillStyle = outfit.a;
roundedRect(-18, 6, 15, 7, 4);
ctx.fill();
roundedRect(3, 6, 15, 7, 4);
ctx.fill();
var bodyGradient = ctx.createLinearGradient(0, -48, 0, -10);
bodyGradient.addColorStop(0, outfit.a);
bodyGradient.addColorStop(1, outfit.b);
ctx.fillStyle = bodyGradient;
roundedRect(-13, -50, 26, 39, 9);
ctx.fill();
ctx.fillStyle = "rgba(7, 3, 18, 0.24)";
roundedRect(-13, -22, 26, 6, 3);
ctx.fill();
ctx.strokeStyle = outfit.b;
ctx.lineWidth = 4;
ctx.beginPath();
ctx.moveTo(-11, -42);
ctx.lineTo(-24, -27);
ctx.moveTo(11, -42);
ctx.lineTo(24, -30);
ctx.stroke();
ctx.fillStyle = "#ffd9c7";
ctx.beginPath();
ctx.arc(0, -63, 15, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = outfit.b;
ctx.beginPath();
ctx.arc(0, -69, 17, Math.PI, Math.PI * 2);
ctx.fill();
ctx.fillRect(-17, -69, 34, 5);
ctx.fillStyle = "rgba(7, 3, 18, 0.84)";
roundedRect(-14, -66, 28, 10, 5);
ctx.fill();
ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
roundedRect(-10, -64, 9, 3, 1.5);
ctx.fill();
ctx.fillStyle = outfit.a;
ctx.font = "900 10px -apple-system, BlinkMacSystemFont, sans-serif";
ctx.textAlign = "center";
ctx.textBaseline = "middle";
if (jacketVisible()) drawCanvasJacket(G.screen !== "game");
else ctx.fillText("♪", 0, -32);
ctx.restore();
}
function drawIdlePlayer(time) {
var m = roadMetrics();
var outfit = getOutfit();
var bob = Math.sin(time * 2.2) * 3;
var x = W / 2;
var baseY = (G.screen === "shop" ? H * .57 : m.bottomY + 18) + bob;
ctx.save();
ctx.globalAlpha = 0.3;
ctx.fillStyle = "#000";
ctx.beginPath();
ctx.ellipse(x, baseY + 2, 26, 8, 0, 0, Math.PI * 2);
ctx.fill();
ctx.restore();
ctx.save();
ctx.translate(x, baseY);
ctx.shadowBlur = 20;
ctx.shadowColor = outfit.a;
ctx.strokeStyle = outfit.a;
ctx.lineWidth = 5;
ctx.lineCap = "round";
ctx.beginPath();
ctx.moveTo(-8, -12);
ctx.lineTo(-11, 9);
ctx.moveTo(8, -12);
ctx.lineTo(11, 9);
ctx.stroke();
ctx.fillStyle = outfit.a;
roundedRect(-18, 6, 15, 7, 4);
ctx.fill();
roundedRect(3, 6, 15, 7, 4);
ctx.fill();
var bodyGradient = ctx.createLinearGradient(0, -48, 0, -10);
bodyGradient.addColorStop(0, outfit.a);
bodyGradient.addColorStop(1, outfit.b);
ctx.fillStyle = bodyGradient;
roundedRect(-13, -50, 26, 39, 9);
ctx.fill();
ctx.fillStyle = "#ffd9c7";
ctx.beginPath();
ctx.arc(0, -63, 15, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = outfit.b;
ctx.beginPath();
ctx.arc(0, -69, 17, Math.PI, Math.PI * 2);
ctx.fill();
ctx.fillRect(-17, -69, 34, 5);
ctx.fillStyle = "rgba(7, 3, 18, 0.84)";
roundedRect(-14, -66, 28, 10, 5);
ctx.fill();
ctx.fillStyle = outfit.a;
ctx.font = "900 10px -apple-system, BlinkMacSystemFont, sans-serif";
ctx.textAlign = "center";
ctx.textBaseline = "middle";
if (jacketVisible()) drawCanvasJacket(G.screen !== "game");
else ctx.fillText("♪", 0, -32);
ctx.restore();
}
function npcTrackY(m, baseLead, raceLead) {
var y = m.bottomY - (baseLead - raceLead) * 520;
return Math.max(m.topY + 40, Math.min(m.bottomY - 24, y));
}
function drawNPCs(time) {
var m = roadMetrics();
var npcs = [
{ name: "阿速", color: "#ffb84d", baseLead: 0.26, side: -1 },
{ name: "小满", color: "#3fa9ff", baseLead: 0.38, side: 1 }
];
var raceLead = G.raceLead || 0;
for (var i = 0; i < npcs.length; i += 1) {
var npc = npcs[i];
var relative = npc.baseLead - raceLead;
var y = npcTrackY(m, npc.baseLead, raceLead);
var x = W / 2 + npc.side * Math.min(m.bottomHalf * 0.74, W * 0.38);
var stride = Math.sin(time * 15 + i * 2.1);
var bob = Math.abs(Math.sin(time * 15 + i * 2.1)) * 3;
var scale = relative > 0.1 ? 0.9 : 0.8;
ctx.save();
ctx.globalAlpha = 0.68;
ctx.translate(x, y - bob);
ctx.scale(scale, scale);
ctx.shadowBlur = 12;
ctx.shadowColor = npc.color;
ctx.strokeStyle = npc.color;
ctx.lineWidth = 3;
ctx.lineCap = "round";
ctx.beginPath();
ctx.moveTo(-5, -8);
ctx.lineTo(-5 + stride * 6, 8);
ctx.moveTo(5, -8);
ctx.lineTo(5 - stride * 6, 8);
ctx.stroke();
ctx.lineWidth = 2.4;
ctx.beginPath();
ctx.moveTo(-8, -29);
ctx.lineTo(-13 - stride * 3, -18);
ctx.moveTo(8, -29);
ctx.lineTo(13 + stride * 3, -18);
ctx.stroke();
ctx.fillStyle = npc.color;
roundedRect(-9, -34, 18, 28, 7);
ctx.fill();
ctx.fillStyle = "#ffd9c7";
ctx.beginPath();
ctx.arc(0, -43, 10, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = npc.color;
ctx.beginPath();
ctx.arc(0, -47, 11, Math.PI, Math.PI * 2);
ctx.fill();
ctx.globalAlpha = 0.8;
ctx.fillStyle = npc.color;
ctx.font = "700 9px -apple-system, BlinkMacSystemFont, sans-serif";
ctx.textAlign = "center";
ctx.textBaseline = "middle";
ctx.fillText(npc.name, 0, -58);
ctx.restore();
}
}
function drawEffects() {
for (var i = 0; i < G.effects.length; i += 1) {
var effect = G.effects[i];
var progress = 1 - effect.t / effect.duration;
var alpha = Math.max(0, 1 - progress);
var radius = 12 + progress * 34;
ctx.save();
ctx.globalAlpha = alpha;
ctx.strokeStyle = effect.color;
ctx.lineWidth = 2;
ctx.beginPath();
ctx.arc(effect.x, effect.y, radius, 0, Math.PI * 2);
ctx.stroke();
ctx.fillStyle = effect.color;
ctx.font = "900 11px -apple-system, BlinkMacSystemFont, sans-serif";
ctx.textAlign = "center";
ctx.textBaseline = "middle";
if (!toon) ctx.fillText(effect.label, effect.x, effect.y - 26 - progress * 24);
ctx.restore();
}
for (var j = 0; j < G.particles.length; j += 1) {
var particle = G.particles[j];
ctx.save();
ctx.globalAlpha = Math.max(0, particle.life * 2);
ctx.fillStyle = particle.color;
ctx.beginPath();
ctx.arc(particle.x, particle.y, 2.5, 0, Math.PI * 2);
ctx.fill();
ctx.restore();
}
}
function drawReady(time) {
if (time > 2.3) return;
ctx.save();
ctx.textAlign = "center";
ctx.textBaseline = "middle";
if (time < 1.6) {
ctx.fillStyle = "rgba(66, 232, 255, 0.92)";
ctx.font = "900 34px -apple-system, BlinkMacSystemFont, sans-serif";
ctx.fillText("READY", W / 2, H * 0.42);
ctx.fillStyle = "rgba(185, 169, 216, 0.78)";
ctx.font = "600 11px -apple-system, BlinkMacSystemFont, sans-serif";
ctx.fillText("← → 跳 滑", W / 2, H * 0.42 + 34);
} else {
ctx.fillStyle = "rgba(255, 230, 109, 0.95)";
ctx.font = "900 42px -apple-system, BlinkMacSystemFont, sans-serif";
ctx.fillText("GO!", W / 2, H * 0.42);
}
ctx.restore();
}
function roundedRect(x, y, width, height, radius) {
var r = Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2);
ctx.beginPath();
ctx.moveTo(x + r, y);
ctx.lineTo(x + width - r, y);
ctx.quadraticCurveTo(x + width, y, x + width, y + r);
ctx.lineTo(x + width, y + height - r);
ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
ctx.lineTo(x + r, y + height);
ctx.quadraticCurveTo(x, y + height, x, y + height - r);
ctx.lineTo(x, y + r);
ctx.quadraticCurveTo(x, y, x + r, y);
ctx.closePath();
}
function formatScore(value) {
var n = Math.round(Number(value) || 0);
return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
function escapeHtml(value) {
return String(value == null ? "" : value)
.replace(/&/g, "&amp;")
.replace(/</g, "&lt;")
.replace(/>/g, "&gt;")
.replace(/"/g, "&quot;")
.replace(/'/g, "&#39;");
}
function toast(message, duration) {
var element = $("#toast");
element.textContent = message;
element.classList.add("show");
if (toastTimer) global.clearTimeout(toastTimer);
toastTimer = global.setTimeout(function () {
element.classList.remove("show");
}, duration || 2200);
}
init();
})(window);
