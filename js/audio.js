(function (global) {
"use strict";
var BPM = 128;
var STEP = (60 / BPM) / 4;
var LOOKAHEAD = 0.12;
var AC = global.AudioContext || global.webkitAudioContext;
var ctx = null;
var master = null;
var compressor = null;
var bgmBus = null;
var sfxBus = null;
var timer = null;
var playing = false;
var paused = false;
var muted = false;
var step = 0;
var nextStepTime = 0;
var transportStartCtx = 0;
var transportStartPerf = 0;
var pausedSongTime = 0;
var useCtxClock = false;
var visualMode = false;
var songStarted = false;
var trackBuffer = null;
var trackSource = null;
var trackKey = null;
var trackDuration = 0;
var trackRequest = 0;
var lastVoiceAt = -10;
var ctxStateChain = Promise.resolve();
var ctxWantSuspended = false;
var transportSeq = 0;
var BASS = [0, 0, 3, 0, 5, 0, 7, 0, 0, 0, 3, 0, 5, 0, 7, 5];
var ARP = [0, 3, 7, 12, 7, 3, 0, 3, 7, 10, 12, 15, 12, 10, 7, 3];
var PENT = [0, 2, 4, 7, 9, 12, 14, 16];
function now() {
return global.performance && global.performance.now ? global.performance.now() / 1000 : Date.now() / 1000;
}
function bgmGainValue() {
return trackBuffer ? 0.44 : 0.16;
}
function ensureCtx() {
if (ctx) return ctx;
if (!AC) return null;
try {
ctx = new AC();
master = ctx.createGain();
master.gain.value = muted ? 0 : 1;
master.connect(ctx.destination);
if (typeof ctx.createDynamicsCompressor === "function") {
compressor = ctx.createDynamicsCompressor();
compressor.threshold.value = -14;
compressor.knee.value = 18;
compressor.ratio.value = 4;
compressor.attack.value = 0.003;
compressor.release.value = 0.12;
compressor.connect(master);
} else {
compressor = master;
}
bgmBus = ctx.createGain();
bgmBus.gain.value = bgmGainValue();
bgmBus.connect(compressor);
sfxBus = ctx.createGain();
sfxBus.gain.value = 0.92;
sfxBus.connect(compressor);
} catch (err) {
ctx = null;
master = compressor = bgmBus = sfxBus = null;
}
return ctx;
}
function readyForEffect() {
return !!ctx && !!sfxBus && !muted && ctx.state === "running";
}
function startScheduler() {
if (timer) global.clearInterval(timer);
timer = global.setInterval(schedule, 25);
schedule();
}
function stopScheduler() {
if (timer) {
global.clearInterval(timer);
timer = null;
}
}
function tone(freq, endFreq, duration, type, volume, at, bus) {
if (!ctx || !sfxBus || muted) return;
var dest = bus || sfxBus;
var t = typeof at === "number" ? at : ctx.currentTime;
var osc = ctx.createOscillator();
var gain = ctx.createGain();
osc.type = type || "sine";
osc.frequency.setValueAtTime(Math.max(20, freq), t);
if (endFreq && endFreq !== freq) {
osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
}
gain.gain.setValueAtTime(0.0001, t);
gain.gain.linearRampToValueAtTime(volume, t + Math.min(0.006, duration * 0.25));
gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
osc.connect(gain);
gain.connect(dest);
osc.start(t);
osc.stop(t + duration + 0.02);
}
var noiseBuffer;
function noise(type, frequency, duration, volume, endFrequency, at, q) {
if (!readyForEffect()) return;
if (!noiseBuffer) {
noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.5), ctx.sampleRate);
var samples = noiseBuffer.getChannelData(0);
for (var i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
}
var t = typeof at === "number" ? at : ctx.currentTime;
var source = ctx.createBufferSource();
var filter = ctx.createBiquadFilter();
var gain = ctx.createGain();
source.buffer = noiseBuffer;
filter.type = type || "bandpass";
if (q) filter.Q.value = q;
filter.frequency.setValueAtTime(Math.max(40, frequency), t);
if (endFrequency) {
filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), t + duration);
}
gain.gain.setValueAtTime(0.0001, t);
gain.gain.linearRampToValueAtTime(volume, t + Math.min(0.008, duration * 0.2));
gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
source.connect(filter);
filter.connect(gain);
gain.connect(sfxBus);
source.start(t, 0, Math.min(duration, 0.48));
}
function scheduleStep(index, at) {
var s = index % 64;
var barStep = s % 16;
if (barStep % 4 === 0) tone(126, 42, 0.18, "sine", 0.32, at, bgmBus);
if (barStep === 4 || barStep === 12) tone(190, 95, 0.09, "triangle", 0.10, at, bgmBus);
if (barStep % 2 === 0) tone(6200, 5200, 0.025, "triangle", 0.018, at, bgmBus);
if (barStep === 14) tone(7000, 6000, 0.018, "triangle", 0.012, at, bgmBus);
if (barStep % 2 === 0) {
var bassSemi = BASS[barStep];
tone(110 * Math.pow(2, bassSemi / 12), 110 * Math.pow(2, bassSemi / 12), 0.13, "sawtooth", 0.035, at, bgmBus);
}
if (barStep % 2 === 0) {
var arpSemi = ARP[barStep];
tone(220 * Math.pow(2, arpSemi / 12), 220 * Math.pow(2, arpSemi / 12), 0.07, "square", 0.022, at, bgmBus);
}
}
function schedule() {
if (!playing || !ctx || ctx.state !== "running") return;
while (nextStepTime < ctx.currentTime + LOOKAHEAD) {
scheduleStep(step, nextStepTime);
step = (step + 1) % 64;
nextStepTime += STEP;
}
}
function base64ToArrayBuffer(base64) {
var binary = global.atob(base64);
var len = binary.length;
var bytes = new Uint8Array(len);
for (var i = 0; i < len; i += 1) bytes[i] = binary.charCodeAt(i);
return bytes.buffer;
}
function stopTrackSource() {
if (!trackSource) return;
try { trackSource.stop(); } catch (err) {}
try { trackSource.disconnect(); } catch (err2) {}
trackSource = null;
}
function startTrackSource(offset, at) {
if (!ctx || !bgmBus || !trackBuffer) return false;
stopTrackSource();
var source = ctx.createBufferSource();
source.buffer = trackBuffer;
source.connect(bgmBus);
bgmBus.gain.setTargetAtTime(bgmGainValue(), ctx.currentTime, 0.01);
try {
source.start(at, Math.max(0, Math.min(trackDuration - 0.01, offset)));
} catch (err) {
return false;
}
trackSource = source;
return true;
}
var decodedTracks = Object.create(null);
var loadingTracks = Object.create(null);
var decodedSfx = Object.create(null);
var loadingSfx = Object.create(null);
var segue = null;
function decodeRaw(c, b64) {
return new Promise(function (resolve) {
try {
c.decodeAudioData(base64ToArrayBuffer(b64), resolve, function () { resolve(null); });
} catch (error) {
resolve(null);
}
});
}
function preload(key) {
if (decodedTracks[key]) return Promise.resolve(decodedTracks[key]);
if (loadingTracks[key]) return loadingTracks[key];
var c = ensureCtx();
var data = global.MUSIC_TRACKS && global.MUSIC_TRACKS[key];
if (!c || !data) return Promise.resolve(null);
loadingTracks[key] = decodeRaw(c, data).then(function (buffer) {
delete loadingTracks[key];
if (buffer) decodedTracks[key] = buffer;
return buffer;
});
return loadingTracks[key];
}
function preloadSfx() {
var c = ensureCtx();
var bank = global.SFX_CLIPS;
if (!c || !bank) return Promise.resolve([]);
var keys = Object.keys(bank);
return Promise.all(keys.map(function (key) {
if (decodedSfx[key]) return Promise.resolve(decodedSfx[key]);
if (loadingSfx[key]) return loadingSfx[key];
loadingSfx[key] = decodeRaw(c, bank[key]).then(function (buffer) {
delete loadingSfx[key];
if (buffer) decodedSfx[key] = buffer;
return buffer;
});
return loadingSfx[key];
}));
}
function playClip(key, volume, priority) {
if (!readyForEffect()) return false;
var buf = decodedSfx[key];
if (!buf) return false;
var t = ctx.currentTime;
if (!priority && t - lastVoiceAt < 1.15) return false;
lastVoiceAt = t;
var source = ctx.createBufferSource();
var gain = ctx.createGain();
source.buffer = buf;
gain.gain.setValueAtTime(volume || 0.72, t);
source.connect(gain);
gain.connect(sfxBus);
try {
source.start(t);
return true;
} catch (err) {
return false;
}
}
function cancelSegue() {
if (!segue) return;
[segue.bridge, segue.next].forEach(function (source) {
try { source.stop(); } catch (ignored) {}
source.disconnect();
});
segue = null;
}
function queueSegue(current, next) {
if (segue || !trackSource || !decodedTracks[next.audioKey] || !playing) return;
var finish = transportStartCtx + current.duration;
var begin = finish + .83;
var beat = 60 / next.bpm;
var bridge = ctx.createBufferSource();
bridge.buffer = trackBuffer;
bridge.connect(bgmBus);
var bridgeOffset = current.duration - 4 * 60 / current.bpm + current.beatOffset;
bridge.start(finish, bridgeOffset, .83);
trackSource.stop(finish);
for (var n = 2; n > 0; n--) {
tone(n === 2 ? 660 : 880, 1100, .09, "triangle", .13, begin - beat * n);
}
var nextSource = ctx.createBufferSource();
nextSource.buffer = decodedTracks[next.audioKey];
nextSource.connect(bgmBus);
nextSource.start(begin, next.beatOffset);
segue = { next: nextSource, bridge: bridge, begin: begin - next.beatOffset, key: next.audioKey };
}
function takeSegue() {
if (!segue) return false;
trackSource.disconnect();
segue.bridge.disconnect();
trackSource = segue.next;
trackBuffer = trackSource.buffer;
trackKey = segue.key;
trackDuration = trackBuffer.duration;
transportStartCtx = segue.begin;
transportStartPerf = now() - (ctx.currentTime - segue.begin);
segue = null;
return true;
}
var Audio = {
BPM: BPM,
supported: !!AC,
setBpm: function (bpm) { STEP = 15 / bpm; },
init: function () {
ensureCtx();
preloadSfx();
return Audio;
},
warmUp: async function () {
var c = ensureCtx();
if (!c) return false;
try {
if (c.state === "suspended") await c.resume();
} catch (err) {
}
preloadSfx();
return c.state === "running";
},
preload: preload,
preloadSfx: preloadSfx,
queueSegue: queueSegue,
takeSegue: takeSegue,
freezeTransition: function (hidden) {
if (ctx) (hidden ? ctx.suspend() : ctx.resume()).catch(function () {});
},
loadTrack: function (key) {
var id = ++trackRequest;
preloadSfx();
return preload(key).then(function (buffer) {
if (id !== trackRequest) return false;
cancelSegue();
stopTrackSource();
trackBuffer = buffer;
trackKey = buffer ? key : null;
trackDuration = buffer ? buffer.duration : 0;
return !!buffer;
});
},
hasTrack: function () {
return !!trackBuffer;
},
playCountdownTick: function (n) {
if (!readyForEffect()) return;
var t = ctx.currentTime;
tone(132, 48, 0.11, "sine", 0.22, t);
tone(n === 1 ? 1046 : 698, n === 1 ? 1318 : 880, 0.075, "triangle", 0.08, t);
playClip("count" + n, 0.76, true);
},
playCountdownGo: function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
[523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
tone(f, f * 1.01, 0.26, i < 2 ? "triangle" : "sine", 0.055, t + i * 0.015);
});
noise("bandpass", 900, 0.22, 0.07, 3200, t, 1.4);
playClip("go", 0.80, true);
},
playSprint: function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
noise("bandpass", 420, 0.36, 0.13, 3000, t, 1.6);
tone(110, 52, 0.20, "sine", 0.18, t);
tone(523.25, 1046.5, 0.24, "triangle", 0.06, t + 0.03);
playClip("sprint", 0.82, true);
},
playBoost: function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
[523.25, 659.25, 783.99, 987.77, 1174.66].forEach(function (f, i) {
tone(f, f * 1.005, 0.16, i % 2 ? "sine" : "triangle", 0.068, t + i * 0.032);
});
noise("highpass", 4200, 0.12, 0.035, 7000, t + 0.04);
},
playPassLine: function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
[587.33, 739.99, 880, 1108.73].forEach(function (f, i) {
tone(f, f, 0.26, "triangle", 0.062, t + i * 0.045);
});
playClip("pass", 0.72, false);
},
playMilestone: function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
[659.25, 880, 1174.66, 1567.98].forEach(function (f, i) {
tone(f, f * 1.01, 0.13, "sine", 0.062, t + i * 0.042);
});
playClip("combo", 0.74, false);
},
playStageClear: function (isFinal) {
if (!readyForEffect()) return;
var t = ctx.currentTime;
if (isFinal) {
var playedAll = playClip("allclear", 0.88, true);
if (!playedAll) {
[523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
tone(f, f, 0.28, "triangle", 0.08, t + i * 0.08);
});
}
} else {
[523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
tone(f, f, 0.22, "sine", 0.055, t + i * 0.035);
});
playClip("clear", 0.84, true);
}
},
startSong: async function (immediate) {
var seq = ++transportSeq;
ctxWantSuspended = false;
var c = ensureCtx();
var lead = immediate ? 0.015 : 0.08;
paused = false;
visualMode = false;
if (!c) {
useCtxClock = false;
visualMode = true;
playing = true;
songStarted = true;
transportStartPerf = now() + lead;
return false;
}
if (!immediate) {
try { await ctxStateChain; } catch (err) {}
if (seq !== transportSeq) return false;
try {
if (c.state !== "running" && c.state !== "closed") await c.resume();
} catch (err) {}
if (seq !== transportSeq) return false;
}
if (c.state !== "running") {
useCtxClock = false;
visualMode = true;
playing = true;
songStarted = true;
transportStartPerf = now() + lead;
return false;
}
useCtxClock = true;
visualMode = false;
transportStartCtx = c.currentTime + lead;
transportStartPerf = now() + lead;
step = 0;
nextStepTime = transportStartCtx;
playing = true;
songStarted = true;
if (bgmBus) bgmBus.gain.setTargetAtTime(bgmGainValue(), c.currentTime, 0.01);
if (trackBuffer) {
stopScheduler();
if (!startTrackSource(0, transportStartCtx)) startScheduler();
} else {
startScheduler();
}
return true;
},
pauseSong: async function (keepSfx) {
if (!playing && !paused) return;
var seq = ++transportSeq;
cancelSegue();
pausedSongTime = Audio.getSongTime();
paused = true;
playing = false;
stopScheduler();
stopTrackSource();
if (keepSfx) {
ctxWantSuspended = false;
} else if (ctx) {
ctxWantSuspended = true;
var targetCtx = ctx;
ctxStateChain = ctxStateChain.then(function () {
if (!ctxWantSuspended || seq !== transportSeq || targetCtx !== ctx) return;
if (targetCtx.state === "running") {
return targetCtx.suspend().catch(function () {});
}
});
await ctxStateChain;
}
},
resumeSong: async function () {
if (!paused) return;
var seq = ++transportSeq;
ctxWantSuspended = false;
if (ctx) {
var targetCtx = ctx;
ctxStateChain = ctxStateChain.then(function () {
if (ctxWantSuspended || seq !== transportSeq || targetCtx !== ctx) return;
if (targetCtx.state !== "running" && targetCtx.state !== "closed") {
return targetCtx.resume().catch(function () {});
}
});
await ctxStateChain;
if (seq !== transportSeq || !paused) return;
if (targetCtx.state === "running") {
useCtxClock = true;
visualMode = false;
var resumeAt = targetCtx.currentTime + 0.05;
transportStartCtx = resumeAt - pausedSongTime;
if (trackBuffer) {
stopScheduler();
startTrackSource(pausedSongTime, resumeAt);
} else {
step = Math.floor(pausedSongTime / STEP) % 64;
nextStepTime = resumeAt;
startScheduler();
}
} else {
useCtxClock = false;
visualMode = true;
transportStartPerf = now() - pausedSongTime;
}
} else {
useCtxClock = false;
visualMode = true;
transportStartPerf = now() - pausedSongTime;
}
paused = false;
playing = true;
},
stopSong: function () {
transportSeq += 1;
ctxWantSuspended = false;
cancelSegue();
playing = false;
paused = false;
songStarted = false;
stopScheduler();
stopTrackSource();
},
getSongTime: function () {
if (!songStarted) return 0;
if (paused) return pausedSongTime;
if (useCtxClock && ctx) return Math.max(0, ctx.currentTime - transportStartCtx);
return Math.max(0, now() - transportStartPerf);
},
getInputSongTime: function (event) {
var perf = global.performance;
var received = perf && perf.now ? perf.now() : Date.now();
var songTime = Audio.getSongTime();
if (!songStarted || paused || !event) return songTime;
var stamp = Number(event.timeStamp);
if (perf && perf.now && stamp > 1e12) {
stamp -= perf.timeOrigin || (Date.now() - received);
}
var delay = received - stamp;
if (!(stamp > 0) || delay < 0 || delay > 250) return songTime;
return Math.max(0, songTime - delay / 1000);
},
setMuted: function (value) {
muted = !!value;
if (master && ctx) {
master.gain.cancelScheduledValues(ctx.currentTime);
if (muted) master.gain.setValueAtTime(0, ctx.currentTime);
else master.gain.setTargetAtTime(1, ctx.currentTime, 0.012);
}
},
isMuted: function () {
return muted;
},
playSwipe: function (action) {
if (!readyForEffect()) return;
var cfg = {
left: [1650, 2350, 0.045, 0.048],
right: [1950, 2750, 0.045, 0.048],
jump: [1300, 3400, 0.065, 0.062],
slide: [2100, 620, 0.072, 0.062],
rampLeft: [1100, 3900, 0.095, 0.072],
rampRight: [1200, 4100, 0.095, 0.072]
}[action] || [1800, 2400, 0.045, 0.045];
noise("bandpass", cfg[0], cfg[2], cfg[3], cfg[1], undefined, 2.0);
if (action === "jump") tone(310, 640, 0.065, "sine", 0.045);
else if (action === "slide") tone(360, 145, 0.075, "triangle", 0.05);
else if (action === "rampLeft" || action === "rampRight") {
var f0 = action === "rampLeft" ? 392 : 440;
tone(f0, f0 * 2.1, 0.11, "triangle", 0.058);
}
},
playRampLaunch: function (action) {
if (!readyForEffect()) return;
var t = ctx.currentTime;
var root = action === "rampLeft" ? 587.33 : 659.25;
noise("bandpass", 1500, 0.16, 0.085, 4800, t, 1.8);
tone(root, root * 1.5, 0.14, "triangle", 0.075, t);
tone(root * 1.5, root * 2.0, 0.16, "sine", 0.065, t + 0.035);
},
playHoldStart: function (action) {
if (!readyForEffect()) return;
var t = ctx.currentTime;
if (action === "jump") {
tone(2200, 3400, 0.028, "triangle", 0.09, t);
tone(1180, 1480, 0.095, "sine", 0.075, t + 0.012);
noise("highpass", 3600, 0.045, 0.055, 6200, t);
} else {
noise("bandpass", 1700, 0.14, 0.095, 520, t, 2.6);
tone(235, 138, 0.14, "triangle", 0.09, t);
}
},
playCameraRush: function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
noise("bandpass", 320, 0.34, 0.12, 2200, t, 1.5);
tone(98, 56, 0.24, "sine", 0.14, t);
},
playPipeShatter: function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
noise("highpass", 2900, 0.16, 0.19, 6400, t, 1.2);
tone(160, 58, 0.11, "triangle", 0.14, t);
for (var i = 0; i < 6; i++) {
var f = 1550 + 380 * i + Math.random() * 420;
tone(f, f * 0.88, 0.12 + i * 0.01, "sine", 0.048, t + i * 0.016);
}
},
playFlyDrop: function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
noise("bandpass", 2300, 0.28, 0.13, 360, t, 1.8);
tone(620, 155, 0.26, "triangle", 0.085, t);
},
playLandThud: function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
noise("lowpass", 620, 0.11, 0.18, 180, t);
tone(118, 38, 0.15, "sine", 0.24, t);
},
playBarCrash: function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
noise("lowpass", 920, 0.13, 0.17, 220, t);
tone(175, 48, 0.15, "triangle", 0.22, t);
tone(640, 380, 0.16, "triangle", 0.068, t + 0.01);
tone(980, 610, 0.19, "sine", 0.045, t + 0.025);
},
playHit: function (grade, combo) {
if (!readyForEffect()) return;
var t = ctx.currentTime;
var stepSemi = PENT[(combo || 0) % PENT.length];
var base = 523.25 * Math.pow(2, stepSemi / 12);
if (grade === "perfect") {
tone(base * 2, base * 2.02, 0.018, "triangle", 0.095, t);
tone(base, base * 1.004, 0.105, "sine", 0.115, t);
tone(base * 1.5, base * 1.505, 0.085, "sine", 0.055, t + 0.008);
if (combo >= 10) tone(base * 2, base * 2.5, 0.075, "sine", 0.036, t + 0.01);
if (combo >= 30) noise("highpass", 5800, 0.04, 0.028, 9000, t);
} else if (grade === "great") {
tone(base * 0.9, base * 0.91, 0.09, "triangle", 0.085, t);
tone(base * 1.35, base * 1.35, 0.06, "sine", 0.04, t);
} else if (grade === "good") {
tone(440, 520, 0.072, "triangle", 0.062, t);
} else {
tone(170, 75, 0.12, "triangle", 0.075, t);
}
},
playMiss: function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
tone(255, 138, 0.10, "triangle", 0.078, t);
noise("lowpass", 420, 0.06, 0.05, 160, t);
},
playCoin: function () {
if (!ctx || !sfxBus || muted) return;
var play = function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
tone(1318.5, 1318.5, 0.075, "sine", 0.085, t);
tone(2637, 2637, 0.05, "triangle", 0.035, t);
tone(1975.5, 1975.5, 0.16, "sine", 0.095, t + 0.062);
tone(3951, 3951, 0.10, "sine", 0.032, t + 0.062);
};
if (ctx.state === "suspended") ctx.resume().then(play).catch(function () {});
else play();
},
playDeath: function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
tone(260, 52, 0.46, "sawtooth", 0.095, t);
tone(390, 76, 0.44, "triangle", 0.075, t);
noise("lowpass", 750, 0.28, 0.10, 140, t);
},
playRevive: function () {
if (!ctx || !sfxBus || muted) return;
var fire = function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
[329.63, 440, 659.25, 987.77].forEach(function (f, i) {
tone(f, f * 1.02, 0.24, "sine", 0.075, t + i * 0.038);
});
playClip("revive", 0.80, true);
};
if (ctx.state === "suspended") ctx.resume().then(fire).catch(function () {});
else fire();
},
playClick: function () {
if (!ctx || !sfxBus || muted) return;
var tap = function () {
if (!readyForEffect()) return;
var t = ctx.currentTime;
tone(820, 520, 0.028, "sine", 0.055, t);
tone(2200, 1600, 0.012, "triangle", 0.025, t);
};
if (ctx.state === "suspended") ctx.resume().then(tap).catch(function () {});
else tap();
},
getStatus: function () {
return {
supported: Audio.supported,
visual: visualMode,
state: ctx ? ctx.state : "not-started",
currentTime: ctx ? ctx.currentTime : 0,
sampleRate: ctx ? ctx.sampleRate : 0,
baseLatency: ctx && typeof ctx.baseLatency === "number" ? ctx.baseLatency : null,
track: trackKey,
cached: Object.keys(decodedTracks),
sfxReady: Object.keys(decodedSfx),
trackReady: !!trackBuffer,
trackDuration: trackDuration
};
}
};
global.GameAudio = Audio;
})(window);
