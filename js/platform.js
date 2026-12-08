(function (global) {
"use strict";
var KEY = "beatrunner_four_stage_v72";
var SETTINGS_KEY = KEY + "_settings";
var previousKey = "beatrunner_arcade_v5";
var legacyKey = global.Stage1 ? "beatrunner_stage" + (global.Stage1.version || 1) + (global.Stage1.gesture ? "_gesture" : "_v1") : "beatrunner_prototype_15s_v1";
var STAGE3_RETRY_COIN_COST = 80;
var SHARE_MIN_CLIENT_VERSION = 9530;
var DEFAULT_STATE = {
rev: 0,
coins: 120,
best: 0,
followGuideUsed: false,
outfits: ["default"],
equipped: "default",
jacketOwned: false,
jacketEquipped: false,
ownedItems: [],
wardrobe: { head: "", top: "", pants: "", skates: "" },
scores: [],
recentSettlements: [],
settledDigests: [],
settlementSeq: 0,
evictedBeforeSeq: 0,
tutorialCleared: false,
roundId: 1,
roundScores: [0, 0, 0],
roundCleared: [false, false, false],
roundCompleted: false,
roundEndedByFail: false,
roundStage3RetryUsed: false,
roundStage3RetryPending: false,
bestRoundTotal: 0,
bestRoundScores: [0, 0, 0],
levelBests: global.LEVELS.map(function () { return 0; }),
levelCleared: global.LEVELS.map(function () { return false; }),
unlockedThrough: 0,
levelPerfect: global.LEVELS.map(function () { return false; }),
totalBest: 0,
lastSubmit: 0,
pendingSubmitScore: 0,
onlineConfirmedScore: 0,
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
function settlementDigest(sid) {
var h1 = 0x811c9dc5;
var h2 = 0x9e3779b9;
var h3 = 0x243f6a88;
for (var k = 0; k < sid.length; k += 1) {
var ch = sid.charCodeAt(k);
h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
h2 = Math.imul(h2 ^ (ch + k + 1), 0x85ebca6b) >>> 0;
h3 = Math.imul((h3 + ch + (k * 31)) >>> 0, 0xc2b2ae35) >>> 0;
}
return h1.toString(36) + "." + h2.toString(36) + "." + h3.toString(36);
}
function normalize(raw) {
var source = raw && typeof raw === "object" ? raw : {};
var state = clone(DEFAULT_STATE);
state.rev = Math.max(0, Math.round(Number(source.rev) || 0));
if (typeof source.coins === "number") state.coins = source.coins;
if (typeof source.best === "number") state.best = source.best;
state.followGuideUsed = source.followGuideUsed === true;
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
if (Array.isArray(source.recentSettlements)) {
state.recentSettlements = source.recentSettlements
.filter(function (id, idx, arr) { return typeof id === "string" && !!id && arr.indexOf(id) === idx; })
.slice(-64);
}
if (Array.isArray(source.settledDigests)) {
state.settledDigests = source.settledDigests
.filter(function (d, idx, arr) { return typeof d === "string" && !!d && arr.indexOf(d) === idx; })
.slice(-2048);
}
state.recentSettlements.forEach(function (id) {
var dig = settlementDigest(id);
if (state.settledDigests.indexOf(dig) === -1) state.settledDigests.push(dig);
});
if (state.settledDigests.length > 2048) {
state.settledDigests = state.settledDigests.slice(-2048);
}
state.settlementSeq = Math.max(0, Math.round(Number(source.settlementSeq) || 0), state.settledDigests.length);
state.evictedBeforeSeq = Math.max(0, Math.round(Number(source.evictedBeforeSeq) || 0));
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
state.tutorialCleared = !!(source.tutorialCleared || state.levelCleared[0]);
state.levelCleared[0] = state.tutorialCleared;
state.levelBests[0] = 0;
state.unlockedThrough = Math.max(state.tutorialCleared ? 1 : 0, Math.min(state.levelCleared.length - 1, Number(source.unlockedThrough) || 0));
if (Array.isArray(source.levelPerfect)) {
state.levelPerfect = state.levelCleared.map(function (cleared, index) {
return cleared && !!source.levelPerfect[index];
});
}
var officialCount = global.OFFICIAL_COUNT || 3;
var officialStart = global.OFFICIAL_START || 1;
state.roundId = Math.max(1, Math.round(Number(source.roundId) || 1));
var hasV73RoundSchema = Array.isArray(source.roundScores) && source.roundScores.length === officialCount;
if (hasV73RoundSchema) {
var rCleared = Array.isArray(source.roundCleared) ? source.roundCleared : [];
var prefixOk = true;
for (var ri = 0; ri < officialCount; ri += 1) {
var stageOk = prefixOk && !!rCleared[ri];
if (!stageOk) prefixOk = false;
state.roundCleared[ri] = stageOk;
state.roundScores[ri] = stageOk ? Math.max(0, Math.round(Number(source.roundScores[ri]) || 0)) : 0;
}
var endedByFail = source.roundEndedByFail === true;
var stage3RetryPending = source.roundStage3RetryPending === true && state.roundCleared[0] && state.roundCleared[1];
state.roundStage3RetryPending = stage3RetryPending;
state.roundStage3RetryUsed = source.roundStage3RetryUsed === true || stage3RetryPending;
if (stage3RetryPending) {
state.roundCompleted = false;
state.roundEndedByFail = false;
} else {
state.roundCompleted = !!(source.roundCompleted && (state.roundCleared[officialCount - 1] || endedByFail));
state.roundEndedByFail = !!(state.roundCompleted && !state.roundCleared[officialCount - 1] && endedByFail);
}
var curRoundTotal = state.roundScores.reduce(function (sum, v) { return sum + v; }, 0);
state.bestRoundTotal = Math.max(0, Math.round(Number(source.bestRoundTotal) || 0), curRoundTotal);
if (Array.isArray(source.bestRoundScores) && source.bestRoundScores.length === officialCount) {
state.bestRoundScores = source.bestRoundScores.map(function (v) { return Math.max(0, Math.round(Number(v) || 0)); });
} else {
state.bestRoundScores = state.roundScores.slice();
}
if (state.bestRoundTotal <= 0) {
state.scores = [];
} else {
state.scores = state.scores.filter(function (entry) {
return !!(entry && typeof entry.score === "number" && entry.score > 0 && entry.score <= state.bestRoundTotal);
});
}
state.onlineConfirmedScore = Math.min(state.bestRoundTotal, Math.max(0, Math.round(Number(source.onlineConfirmedScore) || 0)));
state.pendingSubmitScore = Math.min(state.bestRoundTotal, Math.max(0, Math.round(Number(source.pendingSubmitScore) || 0)));
if (source.levelBests && source.levelBests.length === global.LEVELS.length && typeof source.lastSubmit === "number") {
state.lastSubmit = Math.min(state.bestRoundTotal, Math.max(0, Math.round(source.lastSubmit)));
}
} else {
var legacyScores = [];
for (var li = 0; li < officialCount; li += 1) {
var idx = officialStart + li;
legacyScores.push(state.levelCleared[idx] ? (state.levelBests[idx] || 0) : 0);
}
state.bestRoundScores = legacyScores;
state.bestRoundTotal = legacyScores.reduce(function (sum, v) { return sum + v; }, 0);
state.roundScores = [0, 0, 0];
state.roundCleared = [false, false, false];
state.roundCompleted = false;
var latestTs = Date.now();
if (Array.isArray(source.scores) && source.scores.length && source.scores[0] && typeof source.scores[0].ts === "number") {
latestTs = source.scores[0].ts;
}
state.scores = state.bestRoundTotal > 0 ? [{ nickname: "我", score: state.bestRoundTotal, ts: latestTs }] : [];
state.lastSubmit = 0;
state.onlineConfirmedScore = 0;
state.pendingSubmitScore = state.bestRoundTotal;
}
state.totalBest = state.bestRoundTotal;
if (source.settings && typeof source.settings === "object") {
state.settings.muted = !!source.settings.muted;
state.settings.offset = Number(source.settings.offset) || 0;
state.settings.render3d = source.settings.render3d !== false;
}
if (state.outfits.indexOf("default") === -1) state.outfits.unshift("default");
if (state.outfits.indexOf(state.equipped) === -1) state.equipped = "default";
state.coins = Math.max(0, Math.round(state.coins || 0));
state.best = state.totalBest;
state.settings.offset = Math.max(-200, Math.min(200, Math.round(state.settings.offset || 0)));
return state;
}
var Platform = {
state: clone(DEFAULT_STATE),
ready: null,
isMiniTool: isMiniTool,
ENABLE_FOLLOW_GUIDE: true,
STAGE3_RETRY_COIN_COST: STAGE3_RETRY_COIN_COST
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
function isPlatformFailureResponse(res) {
if (!res || typeof res !== "object") return false;
var rawCode = res.errCode !== undefined ? res.errCode : res.code;
var code = Number(rawCode) || 0;
var msg = typeof res.errMsg === "string" ? res.errMsg : "";
return code !== 0 || /fail/i.test(msg);
}
function isExplicitKeyMissingMessage(msg) {
var cleaned = String(msg || "").trim().replace(/^getStorage(?:Sync)?\s*:\s*fail\s*/i, "").trim();
if (!cleaned) return false;
return /^(?:data|key|storage\s+key)\s+(?:not\s+found|does\s+not\s+exist|not\s+exist)$/i.test(cleaned) ||
/^no\s+such\s+key$/i.test(cleaned) ||
/^(?:数据|键值|缓存)\s*(?:不存在|未找到)$/.test(cleaned);
}
function isNotFoundError(objOrErr) {
if (!objOrErr) return false;
var msg = typeof objOrErr === "string"
? objOrErr
: String((objOrErr.errMsg || objOrErr.message || "") || "");
return isExplicitKeyMissingMessage(msg);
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
if (isPlatformFailureResponse(response)) {
return isExplicitKeyMissingMessage(respMsg)
? { status: "missing", value: null }
: { status: "error", value: null };
}
var hasDataProp = Object.prototype.hasOwnProperty.call(response, "data");
if (!hasDataProp) {
return /^getStorage\s*:\s*ok$/i.test(respMsg.trim())
? { status: "missing", value: null }
: { status: "error", value: null };
}
if (response.data === null || response.data === "" || response.data === undefined) {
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
continue;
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
settings: previous.settings
};
}
}
Platform.state = normalize(current);
var settingsRes = await readSave(SETTINGS_KEY);
if (settingsRes.status === "found" && settingsRes.value && typeof settingsRes.value === "object") {
if (typeof settingsRes.value.muted === "boolean") Platform.state.settings.muted = settingsRes.value.muted;
if (typeof settingsRes.value.render3d === "boolean") Platform.state.settings.render3d = settingsRes.value.render3d;
if (typeof settingsRes.value.offset === "number" && isFinite(settingsRes.value.offset)) {
Platform.state.settings.offset = Math.max(-200, Math.min(200, Math.round(settingsRes.value.offset)));
}
}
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
async function acquireCrossTabLock(lockName, fn) {
var locks = null;
try {
locks = global.navigator && global.navigator.locks;
} catch (accessErr) {
return { acquired: false, error: accessErr };
}
if (!locks || typeof locks.request !== "function") {
return { acquired: false, error: new Error("cross_tab_lock_unavailable") };
}
var entered = false;
try {
var out = await locks.request(lockName, function () {
entered = true;
return fn();
});
return { acquired: true, value: out };
} catch (err) {
if (!entered) {
return { acquired: false, error: err };
}
throw err;
}
}
function withBestEffortLock(lockName, fn) {
var locks = null;
try {
locks = global.navigator && global.navigator.locks;
} catch (accessErr) {
return fn();
}
if (locks && typeof locks.request === "function") {
try {
return locks.request(lockName, function () { return fn(); }).catch(function (err) {
if (err && err.name === "SecurityError") return fn();
throw err;
});
} catch (err) {
return fn();
}
}
return fn();
}
function readSaveSyncLocal(key) {
try {
var raw = global.localStorage.getItem(key);
if (raw === null) return { status: "missing", value: null };
var parsed = parseStored(raw);
return parsed ? { status: "found", value: parsed } : { status: "error", value: null };
} catch (err) {
return { status: "error", value: null };
}
}
function persistSyncLocal(key, text) {
try {
global.localStorage.setItem(key, text);
return true;
} catch (err) {
return false;
}
}
function readSaveSyncMiniTool(key) {
try {
var res = miniTool().getStorageSync({ key: key });
if (isNotFoundError(res)) return { status: "missing", value: null };
if (isPlatformFailureResponse(res)) return { status: "error", value: null };
if (typeof res === "string") {
if (!res) return { status: "missing", value: null };
var parsedStr = parseStored(res);
return parsedStr ? { status: "found", value: parsedStr } : { status: "error", value: null };
}
if (res && typeof res === "object" && Object.prototype.hasOwnProperty.call(res, "data")) {
if (res.data === "" || res.data === null || res.data === undefined) return { status: "missing", value: null };
var parsedObj = parseStored(res.data);
return parsedObj ? { status: "found", value: parsedObj } : { status: "error", value: null };
}
return { status: "error", value: null };
} catch (err) {
return isNotFoundError(err) ? { status: "missing", value: null } : { status: "error", value: null };
}
}
function persistSyncMiniTool(key, text) {
try {
var res = miniTool().setStorageSync({ key: key, data: text });
if (isPlatformFailureResponse(res)) return false;
return true;
} catch (err) {
return false;
}
}
async function persistKey(key, text) {
if (has("setStorage")) {
try {
var res = await miniTool().setStorage({ key: key, data: text });
if (isPlatformFailureResponse(res)) return false;
return true;
} catch (err) {
if (isMiniTool()) return false;
}
}
if (isMiniTool()) return false;
return persistSyncLocal(key, text);
}
function persist(text) {
return persistKey(KEY, text);
}
function transactSave(mutator) {
if (!initialLoadDone || storageLoadFailed) {
return Promise.resolve({ ok: false, readError: true, value: null });
}
return enqueuePersist(async function () {
if (!initialLoadDone || storageLoadFailed) {
return { ok: false, readError: true, value: null };
}
if (!isMiniTool()) {
var syncLatest = readSaveSyncLocal(KEY);
if (syncLatest.status === "error") {
return { ok: false, readError: true, value: null };
}
var syncBase = syncLatest.status === "found"
? normalize(syncLatest.value)
: clone(Platform.state);
syncBase.settings = clone(Platform.state.settings);
var syncRes = mutator(syncBase);
if (syncRes && syncRes.abort) {
if (syncRes.syncState) Platform.state = syncBase;
return { ok: false, aborted: true, value: syncRes.value };
}
syncBase.rev = Math.max(syncBase.rev || 0, Platform.state.rev || 0) + 1;
var syncOk = persistSyncLocal(KEY, JSON.stringify(syncBase));
if (syncOk) Platform.state = syncBase;
return { ok: syncOk, state: syncBase, value: syncRes && syncRes.value !== undefined ? syncRes.value : syncRes };
}
if (has("getStorageSync") && has("setStorageSync")) {
var mtSyncLatest = readSaveSyncMiniTool(KEY);
if (mtSyncLatest.status === "error") {
return { ok: false, readError: true, value: null };
}
var mtSyncBase = mtSyncLatest.status === "found"
? normalize(mtSyncLatest.value)
: clone(Platform.state);
mtSyncBase.settings = clone(Platform.state.settings);
var mtSyncRes = mutator(mtSyncBase);
if (mtSyncRes && mtSyncRes.abort) {
if (mtSyncRes.syncState) Platform.state = mtSyncBase;
return { ok: false, aborted: true, value: mtSyncRes.value };
}
mtSyncBase.rev = Math.max(mtSyncBase.rev || 0, Platform.state.rev || 0) + 1;
var mtSyncOk = persistSyncMiniTool(KEY, JSON.stringify(mtSyncBase));
if (mtSyncOk) Platform.state = mtSyncBase;
return { ok: mtSyncOk, state: mtSyncBase, value: mtSyncRes && mtSyncRes.value !== undefined ? mtSyncRes.value : mtSyncRes };
}
async function runAsyncMiniToolTx() {
var latest = await readSave(KEY);
if (latest.status === "error") {
return { ok: false, readError: true, value: null };
}
var base = latest.status === "found"
? normalize(latest.value)
: clone(Platform.state);
base.settings = clone(Platform.state.settings);
var res = mutator(base);
if (res && res.abort) {
if (res.syncState) Platform.state = base;
return { ok: false, aborted: true, value: res.value };
}
base.rev = Math.max(base.rev || 0, Platform.state.rev || 0) + 1;
var ok = await persist(JSON.stringify(base));
if (ok) Platform.state = base;
return { ok: ok, state: base, value: res && res.value !== undefined ? res.value : res };
}
var locked = await acquireCrossTabLock("beatrunner_save_lock_v72", runAsyncMiniToolTx);
if (locked.acquired) {
return locked.value;
}
return await runAsyncMiniToolTx();
});
}
function save() {
if (!initialLoadDone || storageLoadFailed) return Promise.resolve(false);
var snapshot = clone(Platform.state);
return transactSave(function (base) {
if ((base.rev || 0) > (snapshot.rev || 0)) {
return { abort: true, syncState: true, value: false };
}
Object.keys(snapshot).forEach(function (k) { base[k] = snapshot[k]; });
return { abort: false, value: true };
}).then(function (tx) { return !!(tx && tx.ok); });
}
Platform.hasStorageLoadError = function () {
return !!storageLoadFailed;
};
Platform.retryLoad = async function () {
storageLoadFailed = false;
return await load();
};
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
"share", "vibrateShort"
];
return required.filter(function (name) { return !has(name); });
};
function parseClientBuildVersion(raw) {
if (typeof raw === "number" && isFinite(raw) && raw > 0) return Math.round(raw);
if (typeof raw === "string" && raw.trim()) {
var direct = Number(raw.trim());
if (isFinite(direct) && direct > 0) return Math.round(direct);
var parts = raw.trim().split(".");
if (parts.length >= 2) {
var maj = parseInt(parts[0], 10) || 0;
var min = parseInt(parts[1], 10) || 0;
var pat = parseInt(parts[2] || "0", 10) || 0;
return maj * 1000 + min * 10 + Math.min(9, pat);
}
}
return 0;
}
var cachedClientVersion = 0;
function getClientVersionSync() {
if (cachedClientVersion > 0) return cachedClientVersion;
var xhs = global.xhs;
var env = xhs && xhs.launchOptions && xhs.launchOptions.miniToolEnv;
var v = parseClientBuildVersion(env && env.buildVersion);
if (v > 0) cachedClientVersion = v;
return cachedClientVersion;
}
async function resolveClientVersion() {
var syncV = getClientVersionSync();
if (syncV > 0) return syncV;
if (!has("getLaunchOptions")) return 0;
try {
var opts = await miniTool().getLaunchOptions();
var v = parseClientBuildVersion(opts && opts.miniToolEnv && opts.miniToolEnv.buildVersion);
if (v > 0) cachedClientVersion = v;
return cachedClientVersion;
} catch (err) {
return 0;
}
}
Platform.canShareCard = function () {
if (!isMiniTool()) return true;
if (!has("share")) return false;
var v = getClientVersionSync();
if (v > 0 && v < SHARE_MIN_CLIENT_VERSION) return false;
return true;
};
Platform.ready = load().catch(function () {
storageLoadFailed = true;
initialLoadDone = true;
Platform.state = normalize(null);
return Platform;
});
Platform.save = save;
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
function localRankEntries() {
var list = (Platform.state.scores || []).filter(function (entry) {
return !!(entry && typeof entry.score === "number" && entry.score > 0);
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
function isValidSubmitSuccess(res) {
if (!res || typeof res !== "object" || isPlatformFailureResponse(res)) return false;
if (typeof res.score === "number" && isFinite(res.score) && res.score >= 0) return true;
if (res.ok === true || res.success === true) return true;
if (typeof res.errMsg === "string" && /:ok\b/i.test(res.errMsg)) return true;
return false;
}
Platform.submitScore = async function (score) {
var value = Math.min(1000000, Math.max(0, Math.round(Number(score) || 0)));
if (Platform.clearedCount() <= 0 || value <= 0) {
return { score: value, saved: false, online: false, skipped: true };
}
var now = Date.now();
var localTx = await transactSave(function (base) {
var changed = false;
if (value > (base.lastSubmit || 0)) {
base.lastSubmit = value;
base.scores.unshift({ nickname: "我", score: value, ts: now });
base.scores = base.scores.slice(0, 100);
changed = true;
}
if (value > (base.onlineConfirmedScore || 0)) {
base.pendingSubmitScore = Math.max(base.pendingSubmitScore || 0, value);
changed = true;
}
return changed ? { abort: false } : { abort: true };
});
var localSaved = !!(localTx && (localTx.ok || localTx.aborted));
if (global.__DEBUG_RANK_PROVIDER && typeof global.__DEBUG_RANK_PROVIDER.submitScore === "function") {
try {
var dbgRes = await global.__DEBUG_RANK_PROVIDER.submitScore(value);
if (isPlatformFailureResponse(dbgRes)) {
var dCode = Number(dbgRes.errCode !== undefined ? dbgRes.errCode : dbgRes.code) || 0;
return { score: value, saved: false, online: false, code: dCode, errorMessage: rankErrorMessage(dCode) };
}
return dbgRes;
} catch (dbgErr) {
var dc = Number(dbgErr && (dbgErr.errCode !== undefined ? dbgErr.errCode : dbgErr.code)) || 0;
return { score: value, saved: false, online: false, code: dc, errorMessage: rankErrorMessage(dc) };
}
}
if (isMiniTool()) {
if (!has("submitScore")) {
return {
score: value,
saved: false,
online: false,
unsupported: true,
code: 0,
errorMessage: "当前客户端暂不支持线上榜单同步，成绩已保存本机"
};
}
var res;
try {
res = await miniTool().submitScore({ board: 1, score: value });
} catch (err) {
var errCode = Number(err && (err.errCode !== undefined ? err.errCode : err.code)) || 0;
return { score: value, saved: false, online: false, code: errCode, errorMessage: rankErrorMessage(errCode) };
}
if (isPlatformFailureResponse(res)) {
var rCode = Number(res.errCode !== undefined ? res.errCode : res.code) || 0;
return { score: value, saved: false, online: false, code: rCode, errorMessage: rankErrorMessage(rCode) };
}
if (!isValidSubmitSuccess(res)) {
return {
score: value,
saved: false,
online: false,
code: 0,
errorMessage: "榜单同步未返回有效确认回执，请稍后重试"
};
}
var confirmed = (typeof res.score === "number" && isFinite(res.score) && res.score >= 0) ? Math.round(res.score) : value;
var confirmTx = await transactSave(function (base) {
base.onlineConfirmedScore = Math.max(base.onlineConfirmedScore || 0, value);
if ((base.pendingSubmitScore || 0) <= value) {
base.pendingSubmitScore = 0;
}
return { abort: false };
});
if (!confirmTx || !confirmTx.ok) {
pendingConfirmScore = Math.max(pendingConfirmScore, value);
return {
score: confirmed,
saved: false,
online: true,
code: 0,
errorMessage: "成绩已上传榜单，但本地确认状态保存失败，点此重试本地保存"
};
}
if (pendingConfirmScore <= value) pendingConfirmScore = 0;
return { score: confirmed, saved: true, online: true };
}
return { score: value, saved: localSaved, online: false, local: true };
};
var pendingConfirmScore = 0;
Platform.hasPendingConfirm = function () {
return pendingConfirmScore > 0;
};
Platform.retryPendingConfirm = async function () {
if (pendingConfirmScore <= 0) return { ok: true, saved: true };
var target = pendingConfirmScore;
var tx = await transactSave(function (base) {
base.onlineConfirmedScore = Math.max(base.onlineConfirmedScore || 0, target);
if ((base.pendingSubmitScore || 0) <= target) {
base.pendingSubmitScore = 0;
}
return { abort: false };
});
if (tx && tx.ok) {
if (pendingConfirmScore <= target) pendingConfirmScore = 0;
return { ok: true, saved: true };
}
return { ok: false, saved: false };
};
Platform.getRankBoard = async function () {
var p = "all";
if (global.__DEBUG_RANK_PROVIDER && typeof global.__DEBUG_RANK_PROVIDER.getRankBoard === "function") {
return global.__DEBUG_RANK_PROVIDER.getRankBoard(p, Platform.getTotalScore());
}
if (isMiniTool() && has("getRankList")) {
var listRes;
try {
listRes = await miniTool().getRankList({ board: 1, period: p });
} catch (err) {
var code = Number(err && (err.errCode !== undefined ? err.errCode : err.code)) || 0;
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
if (isPlatformFailureResponse(listRes)) {
var lCode = Number(listRes.errCode !== undefined ? listRes.errCode : listRes.code) || 0;
return {
period: p,
source: "error",
code: lCode,
errorMessage: rankErrorMessage(lCode),
entries: [],
myRank: { status: "NO_SCORE", rank: null, score: Platform.getTotalScore() },
cutoff100: null
};
}
var rawData = (listRes && Array.isArray(listRes.data)) ? listRes.data : [];
var entries = rawData.slice(0, 100).map(function (row, idx) {
var rk = Number(row && row.rank) || (idx + 1);
var sc = Math.max(0, Math.round(Number(row && row.score) || 0));
var nick = (row && typeof row.nickname === "string" && row.nickname.trim()) ? row.nickname.trim() : ("轮滑玩家" + rk);
return { rank: rk, nickname: nick, score: sc, isMe: !!(row && (row.isSelf || row.isMe)) };
});
var myRank = { status: "NO_SCORE", rank: null, score: Platform.getTotalScore() };
if (has("getMyRank")) {
try {
var myRes = await miniTool().getMyRank({ board: 1, period: p });
if (isPlatformFailureResponse(myRes)) {
var mCode = Number(myRes.errCode !== undefined ? myRes.errCode : myRes.code) || 0;
myRank = { status: "UNAVAILABLE", rank: null, score: Platform.getTotalScore(), code: mCode, errorMessage: rankErrorMessage(mCode) };
} else if (myRes && typeof myRes === "object") {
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
} catch (myErr) {
var eCode = Number(myErr && (myErr.errCode !== undefined ? myErr.errCode : myErr.code)) || 0;
myRank = { status: "UNAVAILABLE", rank: null, score: Platform.getTotalScore(), code: eCode, errorMessage: rankErrorMessage(eCode) };
}
}
return {
period: p,
source: "online",
entries: entries,
myRank: myRank,
cutoff100: entries.length >= 100 ? entries[99].score : null
};
}
var local = localRankEntries();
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
Platform.getRankList = async function () {
var board = await Platform.getRankBoard("all");
return board.entries;
};
Platform.getMyRank = async function () {
var board = await Platform.getRankBoard("all");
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
Platform.shareCard = async function () {
if (sharing) return { ok: false, error: "SHARE_BUSY" };
if (!isMiniTool()) return { ok: true, mode: "preview" };
var ver = await resolveClientVersion();
if (ver > 0 && ver < SHARE_MIN_CLIENT_VERSION) {
return { ok: false, error: "CLIENT_VERSION_TOO_OLD" };
}
if (!has("share")) {
return { ok: false, error: "API_UNAVAILABLE" };
}
sharing = true;
try {
var res = await miniTool().share({ type: "card" });
if (isPlatformFailureResponse(res)) {
var c = Number(res.errCode !== undefined ? res.errCode : res.code) || 0;
return { ok: false, error: (res && res.errMsg) || "SHARE_FAILED", errCode: c };
}
return { ok: true, mode: "xhs" };
} catch (err) {
var code = Number(err && (err.errCode !== undefined ? err.errCode : err.code)) || 0;
return { ok: false, error: (err && (err.errMsg || err.message)) || "SHARE_FAILED", errCode: code };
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
Platform.isTutorialCleared = function () {
return !!(Platform.state.tutorialCleared || Platform.state.levelCleared[0]);
};
Platform.getLevelBest = function (index) {
var i = Math.max(0, Math.min(Platform.state.levelBests.length - 1, Number(index) || 0));
return Platform.state.levelBests[i] || 0;
};
Platform.getCurrentRoundScores = function () {
return (Platform.state.roundScores || [0, 0, 0]).slice();
};
Platform.getCurrentRoundCleared = function () {
return (Platform.state.roundCleared || [false, false, false]).slice();
};
Platform.getCurrentRoundTotal = function () {
var rs = Platform.state.roundScores || [0, 0, 0];
return (rs[0] || 0) + (rs[1] || 0) + (rs[2] || 0);
};
Platform.isMidRound = function () {
return !!(Platform.state.roundCleared && Platform.state.roundCleared[0] && !Platform.state.roundCompleted);
};
Platform.canRetryStage3 = function (state) {
var st = state || Platform.state;
if (!st || !st.roundCleared) return false;
return !!(st.roundCleared[0] && st.roundCleared[1] && st.roundCompleted && !st.roundStage3RetryUsed);
};
Platform.getTotalScore = function () {
return Math.max(0, Math.round(Number(Platform.state.bestRoundTotal) || 0));
};
Platform.clearedCount = function () {
var start = global.OFFICIAL_START || 1;
var count = 0;
for (var i = start; i < Platform.state.levelCleared.length; i += 1) {
if (Platform.state.levelCleared[i]) count += 1;
}
return count;
};
Platform.allCleared = function () {
var start = global.OFFICIAL_START || 1;
if (Platform.state.levelCleared.length <= start) return false;
for (var i = start; i < Platform.state.levelCleared.length; i += 1) {
if (!Platform.state.levelCleared[i]) return false;
}
return true;
};
Platform.isLevelUnlocked = function (index) {
return Number.isInteger(index) && index >= 0 && index < global.LEVELS.length &&
(index <= Platform.state.unlockedThrough || Platform.state.levelCleared[index - 1]);
};
Platform.nextLevel = function () {
if (!Platform.isTutorialCleared()) return 0;
var start = global.OFFICIAL_START || 1;
var officialCount = global.OFFICIAL_COUNT || 3;
if (Platform.state.roundStage3RetryPending && Platform.state.roundCleared[0] && Platform.state.roundCleared[1]) {
return start + officialCount - 1;
}
if (Platform.state.roundCompleted || !Platform.state.roundCleared[0]) return start;
for (var ri = 0; ri < officialCount; ri += 1) {
if (!Platform.state.roundCleared[ri]) return start + ri;
}
return start;
};
var settledRunIds = Object.create(null);
var pendingSettlement = null;
Platform.hasPendingSave = function () {
return !!pendingSettlement;
};
Platform.expectedOfficialSlot = function (state) {
var st = state || Platform.state;
var officialCount = global.OFFICIAL_COUNT || 3;
if (st.roundStage3RetryPending && st.roundCleared && st.roundCleared[0] && st.roundCleared[1]) {
return officialCount - 1;
}
if (st.roundCompleted || !st.roundCleared || !st.roundCleared[0]) return 0;
for (var ri = 0; ri < officialCount; ri += 1) {
if (!st.roundCleared[ri]) return ri;
}
return 0;
};
Platform.beginNewRound = function () {
if (!Platform.state || !Platform.state.roundCompleted) {
return Promise.resolve(false);
}
var expectedRoundId = Platform.state.roundId || 1;
return transactSave(function (base) {
if (!base.roundCompleted || (base.roundId || 1) !== expectedRoundId) {
return { abort: true, syncState: true, value: false };
}
base.roundId = (base.roundId || 1) + 1;
base.roundScores = [0, 0, 0];
base.roundCleared = [false, false, false];
base.roundCompleted = false;
base.roundEndedByFail = false;
base.roundStage3RetryUsed = false;
base.roundStage3RetryPending = false;
return { abort: false, value: true };
}).then(function (tx) { return !!(tx && tx.ok); });
};
Platform.resetRoundForFreshStart = function () {
var expectedRoundId = (Platform.state && Platform.state.roundId) || 1;
return transactSave(function (base) {
if ((base.roundId || 1) !== expectedRoundId) {
return { abort: true, syncState: true, value: false };
}
base.roundId = (base.roundId || 1) + 1;
base.roundScores = [0, 0, 0];
base.roundCleared = [false, false, false];
base.roundCompleted = false;
base.roundEndedByFail = false;
base.roundStage3RetryUsed = false;
base.roundStage3RetryPending = false;
return { abort: false, value: true };
}).then(function (tx) { return !!(tx && tx.ok); });
};
Platform.abortRoundOnDeath = function (index) {
var officialStart = global.OFFICIAL_START || 1;
var officialCount = global.OFFICIAL_COUNT || 3;
var i = Number(index) || 0;
if (i < officialStart) return Promise.resolve(true);
var slot = i - officialStart;
return transactSave(function (base) {
var expectedSlot = Platform.expectedOfficialSlot(base);
if (slot !== expectedSlot) return { abort: true, syncState: true, value: false };
if (base.roundStage3RetryPending) {
base.roundStage3RetryPending = false;
base.roundCompleted = true;
base.roundEndedByFail = !base.roundCleared[officialCount - 1];
} else {
base.roundCompleted = true;
base.roundEndedByFail = true;
}
return { abort: false, value: true };
}).then(function (tx) { return !!(tx && tx.ok); });
};
Platform.consumeStage3Retry = function (method) {
var mode = method === "follow" ? "follow" : (method === "share" ? "share" : "coins");
var expectedRoundId = (Platform.state && Platform.state.roundId) || 1;
return transactSave(function (base) {
if ((base.roundId || 1) !== expectedRoundId) {
return { abort: true, syncState: true, value: { ok: false, reason: "round_changed" } };
}
if (!Platform.canRetryStage3(base)) {
return { abort: true, syncState: true, value: { ok: false, reason: "already_used" } };
}
if (mode === "follow") {
if (!Platform.ENABLE_FOLLOW_GUIDE || base.followGuideUsed) {
return { abort: true, syncState: true, value: { ok: false, reason: "follow_used" } };
}
base.followGuideUsed = true;
} else if (mode === "coins") {
if ((base.coins || 0) < STAGE3_RETRY_COIN_COST) {
return { abort: true, value: { ok: false, reason: "insufficient_coins" } };
}
base.coins = Math.max(0, base.coins - STAGE3_RETRY_COIN_COST);
}
base.roundStage3RetryUsed = true;
base.roundStage3RetryPending = true;
base.roundCompleted = false;
base.roundEndedByFail = false;
return { abort: false, value: { ok: true, method: mode } };
}).then(function (tx) {
if (tx && tx.aborted && tx.value) return tx.value;
if (tx && tx.ok && tx.value) return tx.value;
return { ok: false, reason: "save_failed" };
});
};
function isSettlementRecorded(state, sid) {
if (!sid) return false;
if (settledRunIds[sid]) return true;
if (state && Array.isArray(state.recentSettlements) && state.recentSettlements.indexOf(sid) >= 0) return true;
if (state && Array.isArray(state.settledDigests) && state.settledDigests.indexOf(settlementDigest(sid)) >= 0) return true;
return false;
}
function rememberSettlement(state, sid) {
if (!sid) return;
if (!Array.isArray(state.recentSettlements)) state.recentSettlements = [];
if (state.recentSettlements.indexOf(sid) === -1) {
state.recentSettlements.push(sid);
if (state.recentSettlements.length > 64) state.recentSettlements = state.recentSettlements.slice(-64);
}
if (!Array.isArray(state.settledDigests)) state.settledDigests = [];
var dig = settlementDigest(sid);
if (state.settledDigests.indexOf(dig) === -1) {
state.settlementSeq = Math.max(0, Math.round(Number(state.settlementSeq) || 0)) + 1;
state.settledDigests.push(dig);
if (state.settledDigests.length > 2048) {
state.settledDigests = state.settledDigests.slice(-2048);
state.evictedBeforeSeq = Math.max(state.evictedBeforeSeq || 0, state.settlementSeq - state.settledDigests.length);
}
}
}
function applySettlementDelta(base, req, isRetry) {
var i = req.index;
var value = req.score;
var cleared = req.cleared;
var coinGain = req.coins;
var allPerfect = req.allPerfect;
var sid = req.settlementId;
var officialStart = global.OFFICIAL_START || 1;
var officialCount = global.OFFICIAL_COUNT || 3;
var isTutorial = i < officialStart;
if (isSettlementRecorded(base, sid)) {
return {
abort: true,
syncState: true,
value: {
index: i,
isTutorial: isTutorial,
officialStage: isTutorial ? 0 : (i - officialStart + 1),
duplicate: true,
saved: true,
saveError: false,
levelBest: base.levelBests[i] || 0,
isLevelBest: false,
isRoundBest: false,
wasCleared: !!base.levelCleared[i],
newlyCleared: false,
firstClearBonus: 0,
roundScores: (base.roundScores || [0, 0, 0]).slice(),
roundTotal: (base.roundScores || [0, 0, 0]).reduce(function (a, b) { return a + (b || 0); }, 0),
total: base.bestRoundTotal || 0,
allCleared: !!(base.levelCleared[1] && base.levelCleared[2] && base.levelCleared[3]),
roundCompleted: !!base.roundCompleted
}
};
}
if (isRetry && (base.evictedBeforeSeq || 0) > 0 && (req.baseSettlementSeq || 0) < base.evictedBeforeSeq) {
return {
abort: true,
syncState: true,
value: {
index: i,
isTutorial: isTutorial,
officialStage: isTutorial ? 0 : (i - officialStart + 1),
rejected: true,
stale: true,
reason: "stale_retry",
saved: false,
saveError: false,
levelBest: base.levelBests[i] || 0,
isLevelBest: false,
isRoundBest: false,
wasCleared: !!base.levelCleared[i],
newlyCleared: false,
firstClearBonus: 0,
roundScores: (base.roundScores || [0, 0, 0]).slice(),
roundTotal: (base.roundScores || [0, 0, 0]).reduce(function (a, b) { return a + (b || 0); }, 0),
total: base.bestRoundTotal || 0,
allCleared: !!(base.levelCleared[1] && base.levelCleared[2] && base.levelCleared[3]),
roundCompleted: !!base.roundCompleted
}
};
}
if (!isRetry) {
req.baseSettlementSeq = base.settlementSeq || 0;
}
if (isTutorial) {
var wasTut = !!(base.tutorialCleared || base.levelCleared[0]);
var newlyTut = !!cleared && !wasTut;
var tutBonus = newlyTut ? 50 : 0;
if (cleared) {
base.tutorialCleared = true;
base.levelCleared[0] = true;
base.unlockedThrough = Math.max(base.unlockedThrough || 0, officialStart);
if (allPerfect) base.levelPerfect[0] = true;
}
base.coins += coinGain + tutBonus;
rememberSettlement(base, sid);
var tutRoundTotal = base.roundScores.reduce(function (a, b) { return a + (b || 0); }, 0);
return {
abort: false,
value: {
index: 0,
isTutorial: true,
officialStage: 0,
levelBest: 0,
isLevelBest: false,
isRoundBest: false,
wasCleared: wasTut,
newlyCleared: newlyTut,
firstClearBonus: tutBonus,
roundScores: base.roundScores.slice(),
roundTotal: tutRoundTotal,
total: base.bestRoundTotal || 0,
allCleared: !!(base.levelCleared[1] && base.levelCleared[2] && base.levelCleared[3]),
roundCompleted: !!base.roundCompleted
}
};
}
var slot = i - officialStart;
var expectedSlot = Platform.expectedOfficialSlot(base);
if (!isRetry) {
req.roundId = base.roundId || 1;
req.wasRoundCompleted = !!base.roundCompleted;
req.baseRev = base.rev || 0;
}
var roundChanged = !!(req.roundId && (base.roundId || 1) !== req.roundId);
var completedChanged = (typeof req.wasRoundCompleted === "boolean") && !!base.roundCompleted !== req.wasRoundCompleted;
var staleRetry = isRetry && (
slot !== expectedSlot ||
roundChanged ||
completedChanged ||
(typeof req.baseRev === "number" && (base.rev || 0) > req.baseRev && (base.roundCompleted || (base.roundCleared[slot] && !base.roundStage3RetryPending)))
);
if (slot !== expectedSlot || staleRetry) {
var curRT = base.roundScores.reduce(function (a, b) { return a + (b || 0); }, 0);
return {
abort: true,
syncState: true,
value: {
index: i,
isTutorial: false,
officialStage: slot + 1,
rejected: true,
stale: !!staleRetry,
reason: staleRetry ? "stale_retry" : "out_of_order_stage",
expectedSlot: expectedSlot,
saved: false,
saveError: false,
levelBest: base.levelBests[i] || 0,
isLevelBest: false,
isRoundBest: false,
wasCleared: !!base.levelCleared[i],
newlyCleared: false,
firstClearBonus: 0,
roundScores: base.roundScores.slice(),
roundTotal: curRT,
total: base.bestRoundTotal || 0,
allCleared: !!(base.levelCleared[1] && base.levelCleared[2] && base.levelCleared[3]),
roundCompleted: !!base.roundCompleted,
roundEndedByFail: !!base.roundEndedByFail,
roundStage3RetryUsed: !!base.roundStage3RetryUsed,
canRetryStage3: Platform.canRetryStage3(base)
}
};
}
var wasCleared = !!base.levelCleared[i];
var prevBest = base.levelBests[i] || 0;
var isLevelBest = !!cleared && value > prevBest;
var newlyCleared = !!cleared && !wasCleared;
var firstClearBonus = newlyCleared ? 50 : 0;
var isRoundBest = false;
var wasStage3Retry = !!(slot === officialCount - 1 && base.roundStage3RetryPending);
var prevStage3Score = wasStage3Retry ? (base.roundScores[slot] || 0) : 0;
if (slot === 0 && base.roundCompleted) {
base.roundId = (base.roundId || 1) + 1;
base.roundScores = [0, 0, 0];
base.roundCleared = [false, false, false];
base.roundCompleted = false;
base.roundEndedByFail = false;
base.roundStage3RetryUsed = false;
base.roundStage3RetryPending = false;
}
if (cleared) {
if (slot === 0) {
base.roundScores = [0, 0, 0];
base.roundCleared = [false, false, false];
base.roundCompleted = false;
base.roundEndedByFail = false;
base.roundStage3RetryUsed = false;
base.roundStage3RetryPending = false;
}
base.roundScores[slot] = wasStage3Retry ? Math.max(prevStage3Score, value) : value;
base.roundCleared[slot] = true;
if (slot === officialCount - 1) {
base.roundCompleted = true;
base.roundEndedByFail = false;
base.roundStage3RetryPending = false;
}
base.levelBests[i] = Math.max(prevBest, value);
base.levelCleared[i] = true;
if (allPerfect) base.levelPerfect[i] = true;
base.unlockedThrough = Math.max(base.unlockedThrough || 0, Math.min(global.LEVELS.length - 1, i + 1));
var roundTotalNow = base.roundScores.reduce(function (a, b) { return a + (b || 0); }, 0);
if (roundTotalNow > (base.bestRoundTotal || 0)) {
isRoundBest = true;
base.bestRoundTotal = roundTotalNow;
base.bestRoundScores = base.roundScores.slice();
base.pendingSubmitScore = Math.max(base.pendingSubmitScore || 0, roundTotalNow);
}
base.totalBest = base.bestRoundTotal;
base.best = base.bestRoundTotal;
} else {
base.roundStage3RetryPending = false;
base.roundCompleted = true;
base.roundEndedByFail = !base.roundCleared[officialCount - 1];
}
base.coins += coinGain + firstClearBonus;
rememberSettlement(base, sid);
var finalRoundTotal = base.roundScores.reduce(function (a, b) { return a + (b || 0); }, 0);
return {
abort: false,
value: {
index: i,
isTutorial: false,
officialStage: slot + 1,
levelBest: base.levelBests[i],
isLevelBest: isLevelBest,
isRoundBest: isRoundBest,
wasCleared: wasCleared,
newlyCleared: newlyCleared,
firstClearBonus: firstClearBonus,
roundScores: base.roundScores.slice(),
roundTotal: finalRoundTotal,
total: base.bestRoundTotal,
allCleared: !!(base.levelCleared[1] && base.levelCleared[2] && base.levelCleared[3]),
roundCompleted: !!base.roundCompleted,
roundEndedByFail: !!base.roundEndedByFail,
roundStage3RetryUsed: !!base.roundStage3RetryUsed,
canRetryStage3: Platform.canRetryStage3(base),
wasStage3Retry: wasStage3Retry,
prevStage3Score: prevStage3Score
}
};
}
Platform.retryPendingSave = async function () {
if (!pendingSettlement) return { ok: true, saved: true, total: Platform.getTotalScore() };
if (storageLoadFailed) {
await Platform.retryLoad();
if (storageLoadFailed) return { ok: false, saved: false };
}
var snap = pendingSettlement;
var tx = await transactSave(function (base) {
return applySettlementDelta(base, snap, true);
});
if (tx.aborted && tx.value) {
pendingSettlement = null;
if (tx.value.duplicate) {
return {
ok: true,
saved: true,
duplicate: true,
total: Platform.getTotalScore(),
roundTotal: Platform.getCurrentRoundTotal(),
roundScores: Platform.getCurrentRoundScores(),
roundCompleted: !!Platform.state.roundCompleted
};
}
return {
ok: false,
saved: false,
stale: !!tx.value.stale,
rejected: !!tx.value.rejected,
reason: tx.value.reason || "stale_retry",
total: Platform.getTotalScore()
};
}
if (tx.ok && tx.value) {
if (snap.settlementId) settledRunIds[snap.settlementId] = true;
pendingSettlement = null;
return {
ok: true,
saved: true,
total: tx.value.total,
roundTotal: tx.value.roundTotal,
roundScores: tx.value.roundScores,
roundCompleted: !!tx.value.roundCompleted
};
}
return { ok: false, saved: false };
};
Platform.recordLevelResult = async function (index, score, cleared, coins, allPerfect, settlementId) {
var i = Math.max(0, Math.min(Platform.state.levelBests.length - 1, Number(index) || 0));
var value = Math.max(0, Math.round(Number(score) || 0));
var coinGain = Math.max(0, Math.round(Number(coins) || 0));
var officialStart = global.OFFICIAL_START || 1;
var isTutorial = i < officialStart;
var sid = (typeof settlementId === "string" && settlementId) ? settlementId : "";
var req = {
index: i,
score: value,
cleared: !!cleared,
coins: coinGain,
allPerfect: !!allPerfect,
settlementId: sid,
baseRev: Platform.state.rev || 0,
baseSettlementSeq: (Platform.state && Platform.state.settlementSeq) || 0,
roundId: (Platform.state && Platform.state.roundId) || 1,
wasRoundCompleted: !!(Platform.state && Platform.state.roundCompleted)
};
var tx = await transactSave(function (base) {
req.baseRev = base.rev || 0;
return applySettlementDelta(base, req, false);
});
if (tx.aborted && tx.value) {
return tx.value;
}
if (tx.ok && tx.value) {
if (sid) settledRunIds[sid] = true;
pendingSettlement = null;
tx.value.saved = true;
tx.value.saveError = false;
return tx.value;
}
pendingSettlement = req;
var preview = tx.value || {
index: i,
isTutorial: isTutorial,
officialStage: isTutorial ? 0 : (i - officialStart + 1),
levelBest: Platform.state.levelBests[i] || 0,
isLevelBest: false,
isRoundBest: false,
wasCleared: !!Platform.state.levelCleared[i],
newlyCleared: false,
firstClearBonus: 0,
roundScores: Platform.getCurrentRoundScores(),
roundTotal: Platform.getCurrentRoundTotal(),
total: Platform.getTotalScore(),
allCleared: Platform.allCleared(),
roundCompleted: !!Platform.state.roundCompleted
};
preview.saved = false;
preview.saveError = true;
return preview;
};
Platform.addCoins = function (amount) {
var delta = Math.round(Number(amount || 0));
return transactSave(function (base) {
base.coins = Math.max(0, Math.round((base.coins || 0) + delta));
return { abort: false };
}).then(function (tx) { return !!(tx && tx.ok); });
};
Platform.spendCoins = function (amount) {
var value = Math.max(0, Math.round(Number(amount) || 0));
return transactSave(function (base) {
if ((base.coins || 0) < value) return { abort: true, value: false };
base.coins = Math.max(0, base.coins - value);
return { abort: false, value: true };
}).then(function (tx) { return !!(tx && tx.ok); });
};
Platform.buyOutfit = function (id, price) {
var cost = Math.max(0, Math.round(Number(price) || 0));
return transactSave(function (base) {
if (base.outfits.indexOf(id) >= 0) return { abort: true, value: true };
if ((base.coins || 0) < cost) return { abort: true, value: false };
base.coins = Math.max(0, base.coins - cost);
base.outfits.push(id);
base.equipped = id;
return { abort: false, value: true };
}).then(function (tx) { return tx.aborted ? !!tx.value : !!(tx && tx.ok); });
};
Platform.equipOutfit = function (id) {
return transactSave(function (base) {
if (base.outfits.indexOf(id) === -1) return { abort: true, value: false };
base.equipped = id;
return { abort: false, value: true };
}).then(function (tx) { return !!(tx && tx.ok); });
};
Platform.jacketPrice = 60;
var jacketRequest = null;
Platform.wearJacket = function (equipped, purchase) {
if (jacketRequest) return jacketRequest;
if (!initialLoadDone || storageLoadFailed) return Promise.resolve(false);
var wantEquipped = !!equipped;
var allowPurchase = !!purchase;
jacketRequest = transactSave(function (base) {
var charge = wantEquipped && !base.jacketOwned ? Platform.jacketPrice : 0;
if (charge && (!allowPurchase || (base.coins || 0) < charge)) return { abort: true, value: false };
base.coins = Math.max(0, base.coins - charge);
base.jacketOwned = base.jacketOwned || !!charge;
base.jacketEquipped = base.jacketOwned && wantEquipped;
if (base.jacketOwned && base.ownedItems.indexOf("top_common") === -1) base.ownedItems.push("top_common");
base.wardrobe.top = base.jacketEquipped ? "top_common" : (base.wardrobe.top === "top_common" ? "" : base.wardrobe.top);
return { abort: false, value: true };
}).then(function (tx) {
jacketRequest = null;
if (tx.aborted) return !!tx.value;
if (!tx.ok) throw new Error("换装存档失败，请重试");
return true;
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
function quoteWardrobeForState(state, draft) {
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
}
Platform.quoteWardrobe = function (draft) {
return quoteWardrobeForState(Platform.state, draft);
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
wardrobeRequest = transactSave(function (base) {
var quote = quoteWardrobeForState(base, requested);
if (!quote.changed) return { abort: true, value: true };
if (quote.cost > (base.coins || 0)) return { abort: true, value: false };
base.coins = Math.max(0, base.coins - quote.cost);
quote.unowned.forEach(function (id) {
if (base.ownedItems.indexOf(id) === -1) base.ownedItems.push(id);
});
["head", "top", "pants", "skates"].forEach(function (slot) {
var nextId = quote.draft[slot] || "";
base.wardrobe[slot] = nextId && base.ownedItems.indexOf(nextId) >= 0 ? nextId : "";
});
base.jacketOwned = base.ownedItems.indexOf("top_common") >= 0;
base.jacketEquipped = base.wardrobe.top === "top_common";
return { abort: false, value: true };
}).then(function (tx) {
wardrobeRequest = null;
if (tx.aborted) return !!tx.value;
if (!tx.ok) throw new Error("穿搭存档失败，请重试");
return true;
}, function (err) {
wardrobeRequest = null;
throw err;
});
return wardrobeRequest;
};
Platform.setSetting = function (key, value) {
if (!initialLoadDone || storageLoadFailed) return Promise.resolve(false);
var sanitized = value;
if (key === "offset") sanitized = Math.max(-200, Math.min(200, Math.round(Number(value) || 0)));
else if (key === "muted" || key === "render3d") sanitized = !!value;
Platform.state.settings[key] = sanitized;
return enqueuePersist(function () {
return withBestEffortLock("beatrunner_settings_lock_v72", async function () {
if (!initialLoadDone || storageLoadFailed) return false;
var nextSettings;
if (!isMiniTool()) {
var sLocal = readSaveSyncLocal(SETTINGS_KEY);
if (sLocal.status === "error") return false;
nextSettings = sLocal.status === "found" && sLocal.value ? clone(sLocal.value) : clone(Platform.state.settings);
nextSettings[key] = sanitized;
var syncWritten = persistSyncLocal(SETTINGS_KEY, JSON.stringify(nextSettings));
if (syncWritten) Platform.state.settings = clone(nextSettings);
return syncWritten;
}
var sRes = await readSave(SETTINGS_KEY);
if (sRes.status === "error") return false;
nextSettings = sRes.status === "found" && sRes.value ? clone(sRes.value) : clone(Platform.state.settings);
nextSettings[key] = sanitized;
var written = await persistKey(SETTINGS_KEY, JSON.stringify(nextSettings));
if (written) Platform.state.settings = clone(nextSettings);
return written;
});
});
};
Platform.reset = async function () {
storageLoadFailed = false;
initialLoadDone = true;
settledRunIds = Object.create(null);
pendingSettlement = null;
pendingConfirmScore = 0;
var fresh = normalize(null);
fresh.rev = (Platform.state.rev || 0) + 1;
Platform.state = fresh;
await persistKey(KEY, JSON.stringify(fresh));
await persistKey(SETTINGS_KEY, JSON.stringify(fresh.settings));
};
Platform.refreshWindowInsets = refreshWindowInsets;
global.Platform = Platform;
})(window);
