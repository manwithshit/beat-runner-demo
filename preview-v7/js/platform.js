(function (global) {
"use strict";
var KEY = "beatrunner_four_stage_v72";
var previousKey = "beatrunner_arcade_v5";
var legacyKey = global.Stage1 ? "beatrunner_stage" + (global.Stage1.version || 1) + (global.Stage1.gesture ? "_gesture" : "_v1") : "beatrunner_prototype_15s_v1";
var DEFAULT_STATE = {
coins: 120,
best: 0,
followStatus: 0,
outfits: ["default"],
equipped: "default",
jacketOwned: false,
jacketEquipped: false,
ownedItems: [],
wardrobe: { head: "", top: "", pants: "", skates: "" },
scores: [],
levelBests: global.LEVELS.map(function () { return 0; }),
levelCleared: global.LEVELS.map(function () { return false; }),
unlockedThrough: 0,
levelPerfect: global.LEVELS.map(function () { return false; }),
totalBest: 0,
lastSubmit: 0,
settings: { muted: false, offset: 0, render3d: true }
};
function clone(value) {
return JSON.parse(JSON.stringify(value));
}
function miniTool() {
return global.xhs && global.xhs.miniTool;
}
function has(name) {
var mt = miniTool();
return !!(mt && typeof mt[name] === "function");
}
var windowInfoRequest = 0;
async function refreshWindowInsets(app) {
var request = ++windowInfoRequest;
var root = document.documentElement;
if (!has("getWindowInfo")) return;
try {
var info = await miniTool().getWindowInfo();
if (request !== windowInfoRequest || !info) return;
var safe = info.safeArea || {};
var buttons = info.menuButtons || {};
var leftInset = Math.max(16, (Number(safe.left) || 0) + 8);
var safeTop = Math.max(0, Number(safe.top) || 0);
var lobbyTop = Math.max(60, safeTop + 8, (Number(info.statusBarHeight) || 0) + 8);
var hudTop = Math.max(94, safeTop + 48, (Number(info.statusBarHeight) || 0) + 48);
Object.keys(buttons).forEach(function (name) {
var rect = buttons[name];
if (!rect || !isFinite(rect.bottom)) return;
hudTop = Math.max(hudTop, rect.bottom + 8);
if (rect.left < leftInset + 96 && rect.right > leftInset) {
lobbyTop = Math.max(lobbyTop, rect.bottom + 8);
}
});
var bottom = Number(safe.bottom);
var inset = bottom > 0 ? Math.max(0, (info.windowHeight || global.innerHeight) - bottom) : 0;
var right = Number(safe.right);
var rightInset = right > 0 ? Math.max(0, (info.windowWidth || global.innerWidth) - right) : 0;
root.style.setProperty("--native-lobby-top", lobbyTop + "px");
root.style.setProperty("--native-hud-top", hudTop + "px");
root.style.setProperty("--native-left", leftInset + "px");
root.style.setProperty("--native-right", (rightInset + 16) + "px");
root.style.setProperty("--native-bottom", inset + "px");
app.dataset.insets = "native";
} catch (err) {
}
}
function isMiniTool() {
return !!miniTool();
}
var LEGACY_ITEM_MAP = {
top_mid: "top_dino",
pants_mid: "pants_dino",
skates_mid: "skates_dino",
top_legend: "top_unicorn",
pants_legend: "pants_unicorn",
skates_legend: "skates_unicorn"
};
function migrateItemId(id) {
if (typeof id !== "string" || !id) return "";
return LEGACY_ITEM_MAP[id] || id;
}
function normalize(raw) {
var source = raw && typeof raw === "object" ? raw : {};
var state = clone(DEFAULT_STATE);
if (typeof source.coins === "number") state.coins = source.coins;
if (typeof source.best === "number") state.best = source.best;
if (typeof source.followStatus === "number") state.followStatus = source.followStatus;
if (Array.isArray(source.outfits)) state.outfits = source.outfits.slice();
if (typeof source.equipped === "string") state.equipped = source.equipped;
state.jacketOwned = source.jacketOwned === true;
state.jacketEquipped = state.jacketOwned && source.jacketEquipped === true;
state.ownedItems = Array.isArray(source.ownedItems)
? source.ownedItems.map(migrateItemId).filter(function (id, idx, arr) { return !!id && arr.indexOf(id) === idx; })
: [];
if (state.jacketOwned && state.ownedItems.indexOf("top_common") === -1) state.ownedItems.push("top_common");
var srcW = source.wardrobe && typeof source.wardrobe === "object" ? source.wardrobe : {};
var mHead = migrateItemId(srcW.head);
var mTop = migrateItemId(srcW.top);
var mPants = migrateItemId(srcW.pants);
var mSkates = migrateItemId(srcW.skates);
state.wardrobe = {
head: mHead && state.ownedItems.indexOf(mHead) >= 0 ? mHead : "",
top: mTop && state.ownedItems.indexOf(mTop) >= 0 ? mTop : (state.jacketEquipped ? "top_common" : ""),
pants: mPants && state.ownedItems.indexOf(mPants) >= 0 ? mPants : "",
skates: mSkates && state.ownedItems.indexOf(mSkates) >= 0 ? mSkates : ""
};
state.jacketOwned = state.ownedItems.indexOf("top_common") >= 0;
state.jacketEquipped = state.wardrobe.top === "top_common";
if (Array.isArray(source.scores)) state.scores = source.scores.slice(-100);
if (Array.isArray(source.levelBests)) {
for (var i = 0; i < state.levelBests.length; i += 1) {
state.levelBests[i] = Math.max(0, Math.round(Number(source.levelBests[i]) || 0));
}
}
if (Array.isArray(source.levelCleared)) {
for (var j = 0; j < state.levelCleared.length; j += 1) {
state.levelCleared[j] = !!source.levelCleared[j];
}
}
state.unlockedThrough = Math.max(0, Math.min(state.levelCleared.length - 1, Number(source.unlockedThrough) || 0));
if (Array.isArray(source.levelPerfect)) {
state.levelPerfect = state.levelCleared.map(function (cleared, index) {
return cleared && !!source.levelPerfect[index];
});
}
state.totalBest = state.levelBests.reduce(function (sum, value, index) {
return sum + (state.levelCleared[index] ? value : 0);
}, 0);
if (source.levelBests && source.levelBests.length === global.LEVELS.length && typeof source.lastSubmit === "number") state.lastSubmit = Math.max(0, Math.round(source.lastSubmit));
if (source.settings && typeof source.settings === "object") {
state.settings.muted = !!source.settings.muted;
state.settings.offset = Number(source.settings.offset) || 0;
state.settings.render3d = source.settings.render3d !== false;
}
if (state.outfits.indexOf("default") === -1) state.outfits.unshift("default");
if (state.outfits.indexOf(state.equipped) === -1) state.equipped = "default";
state.coins = Math.max(0, Math.round(state.coins || 0));
state.best = Math.max(0, Math.round(state.best || 0));
state.followStatus = [ -1, 0, 1, 2 ].indexOf(state.followStatus) >= 0 ? state.followStatus : 0;
state.settings.offset = Math.max(-200, Math.min(200, Math.round(state.settings.offset || 0)));
return state;
}
var Platform = {
state: clone(DEFAULT_STATE),
ready: null,
isMiniTool: isMiniTool
};
function parseStored(data) {
if (!data) return null;
if (typeof data === "string") {
try {
return JSON.parse(data);
} catch (err) {
return null;
}
}
if (typeof data === "object") return data;
return null;
}
var storageLoadFailed = false;
var initialLoadDone = false;
function isExplicitKeyMissingMessage(msg) {
var cleaned = String(msg || "").trim().replace(/^getStorage\s*:\s*fail\s*/i, "").trim();
if (!cleaned) return false;
return /^(?:data|key|storage\s+key)\s+(?:not\s+found|does\s+not\s+exist|not\s+exist)$/i.test(cleaned) ||
/^no\s+such\s+key$/i.test(cleaned);
}
async function readSave(key) {
try {
if (isMiniTool()) {
if (!has("getStorage")) return { status: "error", value: null };
var response = await miniTool().getStorage({ key: key });
if (!response || typeof response !== "object") {
return { status: "error", value: null };
}
var respMsg = typeof response.errMsg === "string" ? response.errMsg : "";
var respCode = Number(response.errCode || response.code) || 0;
if (respCode !== 0 || /fail/i.test(respMsg)) {
return isExplicitKeyMissingMessage(respMsg)
? { status: "missing", value: null }
: { status: "error", value: null };
}
if (response.data === undefined || response.data === null || response.data === "") {
return { status: "missing", value: null };
}
var parsedMini = parseStored(response.data);
return parsedMini ? { status: "found", value: parsedMini } : { status: "error", value: null };
}
var raw = global.localStorage.getItem(key);
if (raw === null) return { status: "missing", value: null };
var parsedLocal = parseStored(raw);
return parsedLocal ? { status: "found", value: parsedLocal } : { status: "error", value: null };
} catch (error) {
var msg = String((error && (error.errMsg || error.message)) || "");
if (isMiniTool() && isExplicitKeyMissingMessage(msg)) {
return { status: "missing", value: null };
}
return { status: "error", value: null };
}
}
async function load() {
var curRes = await readSave(KEY);
var current = curRes.status === "found" ? curRes.value : null;
var previous = null;
if (curRes.status === "error") {
storageLoadFailed = true;
} else if (curRes.status === "missing") {
var fallbacks = [
{ key: "beatrunner_four_stage_v71", fourStage: true },
{ key: "beatrunner_four_stage_v7", fourStage: true },
{ key: previousKey, fourStage: false },
{ key: legacyKey, fourStage: false }
];
var foundFourStage = null;
for (var fi = 0; fi < fallbacks.length; fi += 1) {
var fb = await readSave(fallbacks[fi].key);
if (fb.status === "error") {
storageLoadFailed = true;
previous = null;
break;
}
if (fb.status === "found") {
previous = fb.value;
if (fallbacks[fi].fourStage) foundFourStage = fb.value;
break;
}
}
if (previous && !storageLoadFailed) {
var clearedIndex = foundFourStage && Array.isArray(foundFourStage.levelCleared) ? foundFourStage.levelCleared.lastIndexOf(true) + 1 : 0;
var prevUnlocked = foundFourStage ? Number(foundFourStage.unlockedThrough) || 0 : 0;
current = {
coins: previous.coins, outfits: previous.outfits, equipped: previous.equipped,
jacketOwned: previous.jacketOwned, jacketEquipped: previous.jacketEquipped,
ownedItems: previous.ownedItems, wardrobe: previous.wardrobe,
unlockedThrough: Math.max(clearedIndex, prevUnlocked),
settings: previous.settings, followStatus: previous.followStatus
};
}
}
Platform.state = normalize(current);
initialLoadDone = true;
if (previous && !storageLoadFailed) await save();
return Platform;
}
var pendingSave = Promise.resolve();
function enqueuePersist(fn) {
var result = pendingSave.then(fn);
pendingSave = result.then(function () {}, function () {});
return result;
}
function save() {
if (!initialLoadDone || storageLoadFailed) return Promise.resolve(false);
return enqueuePersist(function () {
if (!initialLoadDone || storageLoadFailed) return false;
return persist(JSON.stringify(Platform.state));
});
}
async function persist(text) {
if (has("setStorage")) {
try {
await miniTool().setStorage({ key: KEY, data: text });
return true;
} catch (err) {
if (isMiniTool()) return false;
}
}
if (isMiniTool()) return false;
try {
global.localStorage.setItem(KEY, text);
return true;
} catch (err) {
return false;
}
}
function platformError(err, fallback) {
var e = new Error((err && (err.errMsg || err.message)) || fallback || "平台能力调用失败");
e.code = err && (err.errCode || err.code);
return e;
}
function unsupported(name) {
return new Error("当前客户端暂不支持" + name + "，请升级小红书后再试");
}
Platform.has = has;
Platform.missingCapabilities = function () {
var required = [
"getStorage", "setStorage",
"getFollowStatus", "followAuthor",
"share", "vibrateShort"
];
return required.filter(function (name) { return !has(name); });
};
Platform.ready = load().catch(function () {
storageLoadFailed = true;
initialLoadDone = true;
Platform.state = normalize(null);
return Platform;
});
Platform.save = save;
Platform.getFollowStatus = async function () {
if (has("getFollowStatus")) {
try {
var res = await miniTool().getFollowStatus();
var status = res && typeof res.follow_status !== "undefined" ? Number(res.follow_status) : -1;
if (status === 0 || status === 1 || status === 2) Platform.state.followStatus = status;
return status;
} catch (err) {
return -1;
}
}
if (isMiniTool()) return -1;
return Platform.state.followStatus;
};
Platform.followAuthor = async function () {
if (has("followAuthor")) {
try {
var res = await miniTool().followAuthor();
var status = res && typeof res.follow_status !== "undefined" ? Number(res.follow_status) : -1;
if (status === 1 || status === 2) {
Platform.state.followStatus = status;
await save();
}
return status;
} catch (err) {
var code = err && (err.errCode || err.code);
if (Number(code) === 20002) return 0;
var e = platformError(err, "关注失败");
throw e;
}
}
if (isMiniTool()) throw unsupported("关注能力");
var ok = true;
if (global.confirm) {
ok = global.confirm("模拟小工具关注确认：关注作者「节拍跑者」？\n\n小工具内会拉起平台确认框，按钮和文案不能自定义。");
}
if (ok) {
Platform.state.followStatus = 1;
await save();
return 1;
}
return 0;
};
function beijingDayKey(ts) {
var d = new Date((ts || Date.now()) + 8 * 3600 * 1000);
var m = d.getUTCMonth() + 1;
var day = d.getUTCDate();
return d.getUTCFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
}
Platform.beijingDayKey = beijingDayKey;
function rankErrorMessage(code) {
if (code === 1005) return "排行榜未开通头像昵称授权，请先在发布页勾选授权";
if (code === 2002) return "全网榜单数据准备中，请稍后再试";
if (code === 2009) return "查询太频繁，请稍候再试";
return "榜单暂时无法加载，请稍后再试";
}
function localRankEntries(period) {
var today = beijingDayKey();
var list = (Platform.state.scores || []).filter(function (entry) {
if (!entry || typeof entry.score !== "number" || entry.score <= 0) return false;
if (period === "day") return beijingDayKey(entry.ts) === today;
return true;
}).slice().sort(function (a, b) {
return b.score - a.score || (b.ts || 0) - (a.ts || 0);
}).slice(0, 100);
return list.map(function (entry, index) {
return {
rank: index + 1,
nickname: entry.nickname || "我",
score: entry.score,
ts: entry.ts || Date.now(),
isMe: true
};
});
}
Platform.submitScore = async function (score) {
var value = Math.min(1000000, Math.max(0, Math.round(Number(score) || 0)));
if (Platform.clearedCount() <= 0 || value <= 0) return { score: value };
var now = Date.now();
var today = beijingDayKey(now);
var hasToday = (Platform.state.scores || []).some(function (e) {
return e && beijingDayKey(e.ts) === today && e.score >= value;
});
if (value > Platform.state.lastSubmit || !hasToday) {
Platform.state.lastSubmit = Math.max(Platform.state.lastSubmit || 0, value);
Platform.state.scores.unshift({ nickname: "我", score: value, ts: now });
Platform.state.scores = Platform.state.scores.slice(0, 100);
await save();
}
if (global.__DEBUG_RANK_PROVIDER && typeof global.__DEBUG_RANK_PROVIDER.submitScore === "function") {
return global.__DEBUG_RANK_PROVIDER.submitScore(value);
}
if (isMiniTool() && has("submitScore")) {
try {
var res = await miniTool().submitScore({ board: 1, score: value });
return { score: (res && typeof res.score === "number") ? res.score : value, online: true };
} catch (err) {
var code = Number(err && (err.errCode || err.code)) || 0;
var e = new Error(rankErrorMessage(code));
e.code = code;
throw e;
}
}
return { score: value, online: false };
};
Platform.getRankBoard = async function (period) {
var p = period === "day" ? "day" : "all";
if (global.__DEBUG_RANK_PROVIDER && typeof global.__DEBUG_RANK_PROVIDER.getRankBoard === "function") {
return global.__DEBUG_RANK_PROVIDER.getRankBoard(p, Platform.getTotalScore());
}
if (isMiniTool() && has("getRankList")) {
try {
var reqs = [miniTool().getRankList({ board: 1, period: p })];
if (has("getMyRank")) reqs.push(miniTool().getMyRank({ board: 1, period: p }));
var settled = await Promise.all(reqs);
var listRes = settled[0];
var myRes = settled[1] || null;
var rawData = (listRes && Array.isArray(listRes.data)) ? listRes.data : [];
var entries = rawData.slice(0, 100).map(function (row, idx) {
var rk = Number(row && row.rank) || (idx + 1);
var sc = Math.max(0, Math.round(Number(row && row.score) || 0));
var nick = (row && typeof row.nickname === "string" && row.nickname.trim()) ? row.nickname.trim() : ("轮滑玩家" + rk);
return { rank: rk, nickname: nick, score: sc, isMe: !!(row && (row.isSelf || row.isMe)) };
});
var myRank = { status: "NO_SCORE", rank: null, score: 0 };
if (myRes && typeof myRes === "object") {
var st = String(myRes.status || "NO_SCORE");
var rNum = Number(myRes.rank);
myRank = {
status: st,
rank: (st === "EXACT" && isFinite(rNum) && rNum > 0) ? Math.round(rNum) : null,
score: Math.max(0, Math.round(Number(myRes.score) || 0))
};
if (myRank.status === "EXACT" && myRank.rank && myRank.rank <= entries.length) {
var hit = entries.find(function (e) { return e.rank === myRank.rank; });
if (hit) hit.isMe = true;
}
}
return {
period: p,
source: "online",
entries: entries,
myRank: myRank,
cutoff100: entries.length >= 100 ? entries[99].score : null
};
} catch (err) {
var code = Number(err && (err.errCode || err.code)) || 0;
return {
period: p,
source: "error",
code: code,
errorMessage: rankErrorMessage(code),
entries: [],
myRank: { status: "NO_SCORE", rank: null, score: Platform.getTotalScore() },
cutoff100: null
};
}
}
var local = localRankEntries(p);
var topScore = local.length ? local[0].score : 0;
return {
period: p,
source: "local",
entries: local,
myRank: local.length
? { status: "EXACT", rank: 1, score: topScore }
: { status: "NO_SCORE", rank: null, score: 0 },
cutoff100: local.length >= 100 ? local[99].score : null
};
};
Platform.getRankList = async function (period) {
var board = await Platform.getRankBoard(period || "all");
return board.entries;
};
Platform.getMyRank = async function (period) {
var board = await Platform.getRankBoard(period || "all");
return board.myRank;
};
var sharing = false;
Platform.share = async function (payload) {
if (sharing) return false;
sharing = true;
try {
if (has("share")) {
var image = payload && payload.type === "image";
try {
await miniTool().share(image ? {type: "image", image_resource: payload.image_resource} : {type: "card"});
} catch (err) {
if (!image || Number(err && (err.errCode || err.code)) !== 15501) throw err;
await miniTool().share({type: "card"});
}
return true;
}
if (isMiniTool()) throw unsupported("分享能力");
if (payload && payload.type === "image" && global.navigator.canShare && global.File) {
var bytes = Uint8Array.from(atob(payload.image_resource.split(",")[1]), function(c){return c.charCodeAt(0);});
var file = new File([bytes], "节拍跑者.jpg", {type:"image/jpeg"});
if (global.navigator.canShare({files:[file]})) {
await global.navigator.share({files:[file]});
return true;
}
}
return false;
} catch (err) {
throw platformError(err, "分享失败");
} finally {
sharing = false;
}
};
Platform.vibrate = function (ms) {
if (has("vibrateShort")) {
try {
var res = miniTool().vibrateShort({ type: "medium" });
if (res && typeof res.catch === "function") res.catch(function () {});
return;
} catch (err) {
return;
}
}
if (isMiniTool()) return;
if (global.navigator && typeof global.navigator.vibrate === "function") {
global.navigator.vibrate(ms || 12);
}
};
Platform.getLevelBest = function (index) {
var i = Math.max(0, Math.min(Platform.state.levelBests.length - 1, Number(index) || 0));
return Platform.state.levelBests[i] || 0;
};
Platform.getTotalScore = function () {
var total = 0;
for (var i = 0; i < Platform.state.levelBests.length; i += 1) {
if (Platform.state.levelCleared[i]) total += Platform.state.levelBests[i] || 0;
}
return total;
};
Platform.clearedCount = function () {
return Platform.state.levelCleared.filter(function (value) { return !!value; }).length;
};
Platform.allCleared = function () {
if (!Platform.state.levelCleared.length) return false;
return Platform.state.levelCleared.every(function (value) { return !!value; });
};
Platform.isLevelUnlocked = function (index) {
return Number.isInteger(index) && index >= 0 && index < global.LEVELS.length &&
(index <= Platform.state.unlockedThrough || Platform.state.levelCleared[index - 1]);
};
Platform.nextLevel = function () {
var next = Platform.state.levelCleared.indexOf(false);
return next < 0 ? 0 : next;
};
Platform.recordLevelResult = async function (index, score, cleared, coins, allPerfect) {
var i = Math.max(0, Math.min(Platform.state.levelBests.length - 1, Number(index) || 0));
var value = Math.max(0, Math.round(Number(score) || 0));
var wasCleared = !!Platform.state.levelCleared[i];
var prevBest = Platform.state.levelBests[i] || 0;
var isLevelBest = !!cleared && value > prevBest;
var newlyCleared = !!cleared && !wasCleared;
var firstClearBonus = newlyCleared ? 50 : 0;
if (cleared) {
Platform.state.levelBests[i] = Math.max(prevBest, value);
Platform.state.levelCleared[i] = true;
if (allPerfect) Platform.state.levelPerfect[i] = true;
}
Platform.state.coins += Math.max(0, Math.round(Number(coins) || 0)) + firstClearBonus;
var total = Platform.getTotalScore();
Platform.state.totalBest = Math.max(Platform.state.totalBest || 0, total);
Platform.state.best = Math.max(Platform.state.best || 0, Platform.state.totalBest);
await save();
return {
index: i,
levelBest: Platform.state.levelBests[i],
isLevelBest: isLevelBest,
wasCleared: wasCleared,
newlyCleared: newlyCleared,
firstClearBonus: firstClearBonus,
total: total,
allCleared: Platform.allCleared()
};
};
Platform.addCoins = async function (amount) {
Platform.state.coins = Math.max(0, Math.round(Platform.state.coins + Number(amount || 0)));
await save();
};
Platform.spendCoins = function (amount) {
if (!initialLoadDone || storageLoadFailed) return Promise.resolve(false);
var value = Math.max(0, Math.round(Number(amount) || 0));
return enqueuePersist(async function () {
var state = Platform.state;
if (state.coins < value) return false;
var candidate = clone(state);
candidate.coins -= value;
var written = await persist(JSON.stringify(candidate));
if (!written) return false;
state.coins = Math.max(0, state.coins - value);
return true;
});
};
Platform.buyOutfit = function (id, price) {
if (!initialLoadDone || storageLoadFailed) return Promise.resolve(false);
var cost = Math.max(0, Math.round(Number(price) || 0));
return enqueuePersist(async function () {
var state = Platform.state;
if (state.outfits.indexOf(id) >= 0) return true;
if (state.coins < cost) return false;
var candidate = clone(state);
candidate.coins -= cost;
candidate.outfits.push(id);
candidate.equipped = id;
var written = await persist(JSON.stringify(candidate));
if (!written) return false;
state.coins = Math.max(0, state.coins - cost);
if (state.outfits.indexOf(id) === -1) state.outfits.push(id);
state.equipped = id;
return true;
});
};
Platform.equipOutfit = function (id) {
if (!initialLoadDone || storageLoadFailed) return Promise.resolve(false);
return enqueuePersist(async function () {
var state = Platform.state;
if (state.outfits.indexOf(id) === -1) return false;
var candidate = clone(state);
candidate.equipped = id;
var written = await persist(JSON.stringify(candidate));
if (!written) return false;
state.equipped = id;
return true;
});
};
Platform.jacketPrice = 60;
var jacketRequest = null;
Platform.wearJacket = function (equipped, purchase) {
if (jacketRequest) return jacketRequest;
if (!initialLoadDone || storageLoadFailed) return Promise.resolve(false);
var wantEquipped = !!equipped;
var allowPurchase = !!purchase;
jacketRequest = enqueuePersist(async function () {
var state = Platform.state;
var charge = wantEquipped && !state.jacketOwned ? Platform.jacketPrice : 0;
if (charge && (!allowPurchase || state.coins < charge)) return false;
var candidate = clone(state);
candidate.coins -= charge;
candidate.jacketOwned = candidate.jacketOwned || !!charge;
candidate.jacketEquipped = candidate.jacketOwned && wantEquipped;
if (candidate.jacketOwned && candidate.ownedItems.indexOf("top_common") === -1) candidate.ownedItems.push("top_common");
candidate.wardrobe.top = candidate.jacketEquipped ? "top_common" : (candidate.wardrobe.top === "top_common" ? "" : candidate.wardrobe.top);
var written = await persist(JSON.stringify(candidate));
if (!written) throw new Error("换装存档失败，请重试");
state.coins = Math.max(0, state.coins - charge);
state.jacketOwned = state.jacketOwned || !!charge;
state.jacketEquipped = state.jacketOwned && wantEquipped;
if (state.jacketOwned && state.ownedItems.indexOf("top_common") === -1) state.ownedItems.push("top_common");
state.wardrobe.top = state.jacketEquipped ? "top_common" : (state.wardrobe.top === "top_common" ? "" : state.wardrobe.top);
return true;
}).then(function (ok) {
jacketRequest = null;
return ok;
}, function (err) {
jacketRequest = null;
throw err;
});
return jacketRequest;
};
function isItemOwnedInState(state, id) {
if (!id) return true;
var list = (state && state.ownedItems) || [];
if (list.indexOf(id) >= 0) return true;
return id === "top_common" && !!(state && state.jacketOwned);
}
function detectThemeForLoadout(loadout) {
var themes = global.WARDROBE_THEMES || [];
for (var i = 0; i < themes.length; i += 1) {
var t = themes[i];
if (loadout.head === t.items.head && loadout.top === t.items.top &&
loadout.pants === t.items.pants && loadout.skates === t.items.skates) {
return t;
}
}
return null;
}
Platform.quoteWardrobe = function (draft) {
var state = Platform.state;
var saved = (state && state.wardrobe) || { head: "", top: "", pants: "", skates: "" };
var slots = ["head", "top", "pants", "skates"];
var byId = global.WARDROBE_BY_ID || {};
var normalized = { head: "", top: "", pants: "", skates: "" };
var changed = false;
var unowned = [];
var rawCost = 0;
var count = 0;
var hasShine = false;
slots.forEach(function (slot) {
var rawId = draft && typeof draft[slot] === "string" ? migrateItemId(draft[slot]) : "";
var item = rawId ? byId[rawId] : null;
var id = (item && item.slot === slot) ? item.id : "";
normalized[slot] = id;
if (id !== (saved[slot] || "")) changed = true;
if (id) {
count += 1;
if (item.tier === "shine") hasShine = true;
if (!isItemOwnedInState(state, id)) {
unowned.push(id);
rawCost += Math.max(0, Math.round(Number(item.price) || 0));
}
}
});
var fullTheme = detectThemeForLoadout(normalized);
var cost = rawCost;
var bundleDiscount = 0;
if (fullTheme && unowned.length > 0 && typeof fullTheme.bundlePrice === "number") {
var ownedInSet = 4 - unowned.length;
var remainingBundle = Math.max(0, fullTheme.bundlePrice - ownedInSet * fullTheme.unitPrice);
if (remainingBundle < rawCost) {
cost = remainingBundle;
bundleDiscount = rawCost - cost;
}
}
return {
draft: normalized,
changed: changed,
unowned: unowned,
rawCost: rawCost,
cost: cost,
bundleDiscount: bundleDiscount,
fullTheme: fullTheme,
count: count,
hasShine: hasShine
};
};
var wardrobeRequest = null;
Platform.saveWardrobe = function (draft) {
if (wardrobeRequest) return wardrobeRequest;
if (!initialLoadDone || storageLoadFailed) return Promise.resolve(false);
var requested = draft ? {
head: draft.head || "",
top: draft.top || "",
pants: draft.pants || "",
skates: draft.skates || ""
} : { head: "", top: "", pants: "", skates: "" };
wardrobeRequest = enqueuePersist(async function () {
var state = Platform.state;
var quote = Platform.quoteWardrobe(requested);
if (!quote.changed) return true;
if (quote.cost > state.coins) return false;
var candidate = clone(state);
candidate.coins -= quote.cost;
quote.unowned.forEach(function (id) {
if (candidate.ownedItems.indexOf(id) === -1) candidate.ownedItems.push(id);
});
["head", "top", "pants", "skates"].forEach(function (slot) {
var nextId = quote.draft[slot] || "";
candidate.wardrobe[slot] = nextId && candidate.ownedItems.indexOf(nextId) >= 0 ? nextId : "";
});
candidate.jacketOwned = candidate.ownedItems.indexOf("top_common") >= 0;
candidate.jacketEquipped = candidate.wardrobe.top === "top_common";
var written = await persist(JSON.stringify(candidate));
if (!written) throw new Error("穿搭存档失败，请重试");
state.coins = Math.max(0, state.coins - quote.cost);
quote.unowned.forEach(function (id) {
if (state.ownedItems.indexOf(id) === -1) state.ownedItems.push(id);
});
["head", "top", "pants", "skates"].forEach(function (slot) {
var nextId = quote.draft[slot] || "";
state.wardrobe[slot] = nextId && state.ownedItems.indexOf(nextId) >= 0 ? nextId : "";
});
state.jacketOwned = state.ownedItems.indexOf("top_common") >= 0;
state.jacketEquipped = state.wardrobe.top === "top_common";
return true;
}).then(function (ok) {
wardrobeRequest = null;
return ok;
}, function (err) {
wardrobeRequest = null;
throw err;
});
return wardrobeRequest;
};
Platform.setSetting = async function (key, value) {
if (!initialLoadDone) return false;
Platform.state.settings[key] = value;
return await save();
};
Platform.reset = async function () {
storageLoadFailed = false;
initialLoadDone = true;
Platform.state = normalize(null);
await save();
};
Platform.refreshWindowInsets = refreshWindowInsets;
global.Platform = Platform;
})(window);
