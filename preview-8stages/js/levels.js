(function (global) {
"use strict";
function left(beat) { return [beat, "gem", "left"]; }
function right(beat) { return [beat, "gem", "right"]; }
function jump(beat) { return [beat, "obstacle", "jump"]; }
function slide(beat) { return [beat, "obstacle", "slide"]; }
function rampL(beat) { return [beat, "obstacle", "rampLeft"]; }
function rampR(beat) { return [beat, "obstacle", "rampRight"]; }
function zip(beat, beats) { return [beat, "hold", "jump", beats]; }
function tunnel(beat, beats) { return [beat, "hold", "slide", beats]; }
function pickup(beat) { return [beat, "pickup"]; }
function boost(beat) { return [beat, "boost"]; }
global.OFFICIAL_START = 1;
global.OFFICIAL_COUNT = 8;
global.LEVELS = [
{
id: 0, officialStage: 0, key: "level1", audioKey: "level1", label: "热身关", title: "晴空起跑",
artist: "原创音轨", songTitle: "晴空脉冲 · Original",
bpm: 142, duration: 11 * 4 * 60 / 142, beatOffset: 0,
passScore: 3000, clearBonus: 0, tutorial: true, tier: 1,
difficulty: "热身试滑", accent: "#3fa9ff",
sequence: [
pickup(3), left(5), left(7), right(9), right(11), jump(14), slide(18),
zip(22, 2), tunnel(27, 2), right(31), rampL(33), rampR(36), boost(39), pickup(42)
]
},
{
id: 1, officialStage: 1, key: "level2", audioKey: "level2", label: "第 1 关", title: "疾速追光",
artist: "原创音轨", songTitle: "霓虹电波 · Original",
bpm: 164, duration: 28 * 4 * 60 / 164, beatOffset: 0,
passScore: 28500, clearBonus: 4000, tutorial: false, tier: 2,
difficulty: "正式第 1 关", accent: "#ff8a1f",
sequence: [
pickup(4), left(8), right(9), left(10), right(11), slide(13),
jump(16), left(18), right(20), slide(22), right(24), left(26), jump(28), pickup(30),
left(32), right(34), left(36), right(38),
zip(40, 3), pickup(45), tunnel(48, 3),
right(54), left(56), right(58), pickup(60), boost(62),
right(64), left(65), right(66), left(67), rampL(69),
left(72), right(72.5), left(73), right(73.5), slide(76), pickup(78),
right(80), left(82), rampR(84), right(86), left(88), slide(90), pickup(92), rampL(94),
left(96), right(96.5), left(97), right(97.5),
left(98), right(98.5), left(99), right(99.5), slide(102),
right(104), left(105), rampR(107), pickup(110)
]
},
{
id: 2, officialStage: 2, key: "level3", audioKey: "level3", label: "第 2 关", title: "破晓回旋",
artist: "原创音轨", songTitle: "破晓疾驰 · Original",
bpm: 174, duration: 32 * 4 * 60 / 174, beatOffset: 0,
passScore: 43000, clearBonus: 4000, tutorial: false, tier: 3,
difficulty: "正式第 2 关", accent: "#7388f0",
sequence: [
pickup(4), jump(8), left(10), right(12), slide(14), right(16), left(18),
rampL(20), right(22), left(24), right(25.5), left(27), slide(29), pickup(31),
left(32), right(33.5), rampR(36), right(38),
zip(40, 2), right(45.5), left(46), right(46.5), left(47.5),
left(48), right(49.5), slide(52), right(54),
tunnel(56, 2), right(61.5), left(62), right(62.5), pickup(63),
right(64), left(65.5), rampL(68), left(70),
zip(72, 2), left(77.5), right(78), left(78.5), right(79.5),
right(80), left(81.5), slide(84), left(86),
tunnel(88, 2), left(93.5), right(94), left(94.5), boost(95),
left(96), right(96.5), left(98), jump(100), left(102), right(103),
right(104), left(104.5), right(106), slide(108), right(110),
zip(112, 2), right(118), left(120), rampR(122), right(124), pickup(126)
]
},
{
id: 3, officialStage: 3, key: "level4", audioKey: "level4", label: "第 3 关", title: "终极冲线",
artist: "原创音轨", songTitle: "终极超频 · Original",
bpm: 180, duration: 36 * 4 * 60 / 180, beatOffset: 0,
passScore: 73000, clearBonus: 4000, tutorial: false, tier: 4,
difficulty: "正式第 3 关", accent: "#e55e6d",
sequence: [
pickup(4), jump(8), left(10), slide(12), right(14),
rampL(16), left(18), slide(20), right(22),
zip(24, 2), left(29.5), right(30), left(30.5), pickup(31),
left(32), right(32.5), left(33), rampR(35),
right(37), left(38), right(39), slide(41), left(43), right(44.5), left(46),
right(48), left(48.5), right(49), rampL(51),
left(53), right(54), left(55), slide(57), right(59), left(60.5), right(62), boost(63),
zip(64, 2), left(69.5), right(70), tunnel(72, 1.5),
right(77), left(77.5), right(78),
zip(80, 2), right(85.5), left(86), tunnel(88, 2),
left(93.5), right(94), left(94.5), right(95),
left(96), right(98), pickup(100), rampR(102),
left(104), right(105), left(106), right(107), slide(109), boost(111),
left(112), right(112.5), left(113), right(113.5),
left(114), right(114.5), left(115), right(115.5), slide(118),
right(120), left(121), right(122), left(123), rampL(125), pickup(127),
right(128), left(128.5), right(129), left(129.5),
right(130), left(130.5), right(131), left(131.5),
right(133), left(134), right(135), zip(137, 4), pickup(143)
]
}
];
var makers = { L: left, R: right, J: jump, S: slide, A: rampL, B: rampR,
Z: function (b) { return zip(b, 2); }, T: function (b) { return tunnel(b, 2); },
P: pickup, X: boost };
var grooves = [
"L.R.L.R.L.R.L.R.", "R.L.R.L.R.L.R.L.", "L.R.P.L.R.L.R.P.", "P.R.L.R.L.P.R.L."
];
var combos = [
"J.......S.......", "A.......B.......", "B.......A.......", "S.......J.......",
"Z.......L.R.L.R.", "T.......R.L.R.L.", "A...L.R.B.......", "S...R.L.J......."
];
var bursts = [
"LRLRLRLRL.R.L.R.", "RLRLRLRLR.L.R.L.", "LRLRLRLRLRLRL.R.",
"RLRLRLRLRLRLR.L.", "LRLRLRLRL...J...", "RLRLRLRLR...S...",
"X.LRLRLRLRLRL.R.", "X.RLRLRLRLRLR.L."
];
function assemble(stage, bars) {
var seed = 9137 * stage;
function choose(pool) {
seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
return pool[Math.floor(seed / 4294967296 * pool.length)];
}
var notes = [pickup(2)];
var count = bars / 2 - 1;
var fastCount = [3, 5, 7, 10, 12][stage - 4];
for (var i = 0; i < count; i += 1) {
var fast = Math.floor((i + 1) * fastCount / count) > Math.floor(i * fastCount / count);
var phrase = choose(fast ? bursts : grooves);
if (!fast && i % 3 !== 1) phrase = choose(combos);
if (i === 0) phrase = combos[stage % 2 + 1];
if (i === 3) phrase = combos[4];
if (i === 6) phrase = combos[5];
if (i === count - 1) phrase = bursts[6 + stage % 2];
for (var tick = 0; tick < 16; tick += 1) {
var make = makers[phrase.charAt(tick)];
if (make) notes.push(make(8 + 8 * i + tick / 2));
}
}
var guarded = notes.filter(function (n) { return n[1] === "hold" || n[1] === "obstacle"; });
return notes.filter(function (n) {
return guarded.every(function (g) {
return g === n || n[0] <= g[0] - 2 || n[0] >= g[0] + (g[3] || 0) + 2;
});
});
}
[
["落日橘海", 186, 36, "#fa7742"], ["霓虹雨夜", 192, 38, "#23bcdf"],
["赛博紫电", 198, 40, "#ab66ff"], ["极光午夜", 204, 42, "#48dcb5"],
["星际破晓", 212, 44, "#f994ae"]
].forEach(function (spec, i) {
var stage = i + 4, key = "level" + (stage + 1), label = "第 " + stage + " 关";
global.LEVELS.push({
id: stage, officialStage: stage, key: key, audioKey: key, label: label, title: spec[0],
artist: "原创音轨", songTitle: spec[0] + " · Original",
bpm: spec[1], duration: spec[2] * 240 / spec[1], beatOffset: 0,
noteValueScale: 0.44, passScore: 74000 + i * 6000, clearBonus: 4000, tutorial: false, tier: stage + 1,
difficulty: "正式" + label, accent: spec[3], sequence: assemble(stage, spec[2])
});
});
})(window);
