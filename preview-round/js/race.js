(function (global) {
"use strict";
function rider(seed, speed, start) {
return { s: start, seed: seed >>> 0, speed: speed, lastMiss: -100, missAt: -100, slip: 0 };
}
function create(seed, level) {
var schedule = level
? level.sequence.filter(function (n) { return n[1] === "gem" || n[1] === "pickup"; })
.map(function (n) { return n[0] * 60 / level.bpm + level.beatOffset; })
: [];
return {
schedule: schedule,
expected: 0,
tick: 0,
v: 9,
s: 0,
stars: 0,
combo: 0,
slowUntil: 0,
surgeUntil: 0,
boostUntil: 0,
rank: 3,
flashUntil: 0,
rivals: [
rider((seed ^ 0x859ab1) >>> 0, 8.76, 1.15),
rider((seed ^ 0x51cf34) >>> 0, 8.84, 1.75)
]
};
}
function advance(r, time, bpm, offset) {
var end = Math.floor(time * 120 + 1e-7);
while (r.tick < end) {
var t = ++r.tick / 120;
var beat = Math.floor((t - offset) * bpm / 60);
var leadS = Math.max(r.rivals[0].s, r.rivals[1].s);
var behind = Math.max(0, leadS - r.s);
var stumbling = t < r.slowUntil;
var baseTarget = 9 * (1 + 0.34 * (1 - Math.exp(-r.stars / 14)));
var comboBonus = r.combo >= 5 ? Math.min(0.85, (r.combo - 4) * 0.05) : 0;
var surgeBonus = t < r.boostUntil ? 1.55 : t < r.surgeUntil ? 0.85 : 0;
var catchUp = (!stumbling && behind > 1.2 && (r.combo >= 2 || r.stars > 0))
? Math.min(2.15, (behind - 1.2) * 0.42)
: 0;
var target = stumbling ? 7.45 : Math.min(13.8, baseTarget + comboBonus + surgeBonus + catchUp);
var prev = r.v;
var accel = target > r.v ? 0.022 : 0.018;
r.v += Math.max(-accel, Math.min(accel, target - r.v));
r.s += (r.v + prev) / 240;
while (r.expected < r.schedule.length && r.schedule[r.expected] <= t) r.expected++;
var cruise = 2.15 * (1 - Math.exp(-r.expected / 18));
var rank = 1;
r.rivals.forEach(function (n) {
if (beat > 0 && beat % 4 === 0 && n.beat !== beat) {
n.beat = beat;
n.seed = (Math.imul(1664525, n.seed) + 1013904223) >>> 0;
if (beat - n.lastMiss >= 12 && n.seed / 4294967296 < 0.09) {
n.lastMiss = beat;
n.missAt = t;
}
}
var age = t - n.missAt;
n.slip = age < 0.65 ? 1 : Math.max(0, 1 - (age - 0.65));
var ahead = n.s - r.s;
var throttle = ahead > 4.2 ? Math.max(0.86, 1 - (ahead - 4.2) * 0.028) : 1;
n.s += (n.speed + cruise) * throttle * (1 - 0.28 * n.slip) / 120;
if (n.s > r.s) rank++;
});
if (rank > r.rank) r.flashUntil = t + 0.4;
r.rank = rank;
}
}
global.RunnerRace = {
create: create,
advance: advance,
contact: function (T, t, v) { return 2 - (T - t) * v; }
};
})(window);
