(function (global) {
  "use strict";

  // 所有可收集物都只出现在玩家自己的赛道上。
  // left/right 不是换道，而是在本赛道内靠左/靠右一点；offset 供 2D/3D 渲染使用。
  var ACTION_LANE = { left: 1, right: 1, jump: 1, slide: 1 };
  var ACTION_OFFSET = { left: -0.42, right: 0.42, jump: 0, slide: 0 };
  var LANE_SEQ = ["left", "right", "jump", "slide"];

  // 所有 note 位置都用“拍”表示，再按关卡 BPM 换算成秒。
  // A=二分音符，B=四分音符，C=八分音符，D=密集八分。
  var PATTERNS = {
    A: [0, 2],
    B: [0, 1, 2, 3],
    C: [0, 0.5, 1.5, 2, 2.5, 3.5],
    D: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]
  };

  var activeSections = [];

  function patternFor(tier, bar) {
    if (bar < 2) return null;
    if (tier <= 1) return bar < 9 ? "A" : "B";
    if (tier === 2) {
      if (bar < 7) return "A";
      if (bar < 14) return "B";
      return "C";
    }
    if (tier === 3) {
      if (bar < 6) return "B";
      if (bar < 16) return "C";
      return "D";
    }
    if (bar < 6) return "B";
    if (bar < 14) return "C";
    return "D";
  }

  function buildSections(totalBars, beat, duration) {
    var defs = [
      { id: "intro", name: "INTRO", from: 0, to: 2, color: "#3fa9ff" },
      { id: "verse", name: "VERSE", from: 2, to: 8, color: "#6f8ba8" },
      { id: "build", name: "BUILD", from: 8, to: 12, color: "#ffc93c" },
      { id: "chorus", name: "CHORUS", from: 12, to: 18, color: "#ff8a1f" },
      { id: "final", name: "FINAL", from: 18, to: totalBars + 2, color: "#ef4b4b" }
    ];
    return defs.map(function (item) {
      return {
        id: item.id,
        name: item.name,
        color: item.color,
        start: item.from * 4 * beat,
        end: Math.min(duration, item.to * 4 * beat)
      };
    });
  }

  function generateSequence(level) {
    var beat = 60 / level.bpm;
    var sequence = level.sequence;
    var notes = sequence.map(function (event, index) {
      return {
        id: index + 1, beatPos: event[0], bar: Math.floor(event[0] / 4) + 1,
        beat: event[0] % 4, time: event[0] * beat + (level.beatOffset || 0), type: event[1],
        action: event[2] || null, lane: 1, offset: ACTION_OFFSET[event[2]] || 0,
        duration: (event[3] || 0) * beat
      };
    });
    activeSections = [{ id: level.key, name: level.difficulty, color: level.accent, start: 0, end: level.duration }];
    return {
      level: level, bpm: level.bpm, beat: beat, bar: beat * 4,
      bars: Math.round(level.duration / (beat * 4)), duration: level.duration,
      sections: activeSections, notes: notes
    };
  }

  function generateLevel(level) {
    if (level.sequence) return generateSequence(level);
    var bpm = level.bpm;
    var beat = 60 / bpm;
    var duration = level.duration || 45;
    var totalBeats = Math.floor((duration - 0.45) / beat);
    var totalBars = Math.ceil(totalBeats / 4);
    var notes = [];
    var laneIdx = 0;
    var last = {};
    var tier = level.tier || 1;

    // 先占住障碍/加速的拍点，避免普通音符和它们抢同一时刻。
    var reserved = [];
    var obstacleBeat = 2;
    for (var ob = 6; ob < totalBars; ob += 2) {
      var obstacleTime = (ob * 4 + obstacleBeat) * beat;
      if (obstacleTime > duration - 0.55) continue;
      reserved.push({
        beatPos: ob * 4 + obstacleBeat,
        type: "obstacle",
        action: ((ob / 2) % 2 === 0) ? "slide" : "jump"
      });
    }
    [3, 9, 15, 21, 27, 33].forEach(function (bar) {
      var boostPos = bar * 4 + 3.5;
      if (bar < totalBars && boostPos * beat <= duration - 0.55) {
        reserved.push({ beatPos: boostPos, type: "boost", action: "jump" });
      }
    });

    // 长按技巧段：长按 ↑ 飞行 / 长按 ↓ 钻地。低难度先各来一次，高难度追加。
    var holdDefs = [];
    var holdSlots = [
      { bar: 5, action: "jump" },
      { bar: 13, action: "slide" }
    ];
    if (tier >= 2) holdSlots.push({ bar: 21, action: "jump" });
    if (tier >= 3) holdSlots.push({ bar: 29, action: "slide" });
    var holdWindows = [];
    holdSlots.forEach(function (slot) {
      var startBeat = slot.bar * 4;
      var endBeat = startBeat + 3;
      var startTime = startBeat * beat;
      var endTime = endBeat * beat;
      if (slot.bar >= totalBars || endTime > duration - 0.55) return;
      holdDefs.push({
        startBeat: startBeat,
        endBeat: endBeat,
        action: slot.action,
        duration: endTime - startTime
      });
      holdWindows.push({ from: startTime, to: endTime });
    });

    function tooCloseToReserved(time, action) {
      var lane = ACTION_LANE[action];
      for (var i = 0; i < reserved.length; i += 1) {
        var item = reserved[i];
        var itemTime = item.beatPos * beat;
        var itemLane = 1;
        if (lane === itemLane && Math.abs(time - itemTime) < 0.30) return true;
      }
      for (var h = 0; h < holdWindows.length; h += 1) {
        if (time > holdWindows[h].from - 0.30 && time < holdWindows[h].to + 0.30) return true;
      }
      return false;
    }

    function addGem(beatPos) {
      var time = beatPos * beat;
      if (time < 1.5 || time > duration - 0.55) return;
      var action = LANE_SEQ[laneIdx % LANE_SEQ.length];
      laneIdx += 1;
      if (last[action] !== undefined && Math.abs(time - last[action]) < 0.12) return;
      if (tooCloseToReserved(time, action)) return;
      last[action] = time;
      notes.push({
        beatPos: beatPos,
        time: time,
        action: action,
        lane: ACTION_LANE[action],
        offset: ACTION_OFFSET[action] || 0,
        type: "gem"
      });
    }

    for (var bar = 0; bar < totalBars; bar += 1) {
      var pattern = patternFor(tier, bar);
      if (!pattern) continue;
      var offsets = PATTERNS[pattern];
      for (var i = 0; i < offsets.length; i += 1) {
        addGem(bar * 4 + offsets[i]);
      }
    }

    reserved.forEach(function (item) {
      notes.push({
        beatPos: item.beatPos,
        time: item.beatPos * beat,
        action: item.action,
        lane: 1,
        offset: 0,
        type: item.type
      });
    });

    holdDefs.forEach(function (hold) {
      notes.push({
        beatPos: hold.startBeat,
        time: hold.startBeat * beat,
        action: hold.action,
        lane: 1,
        offset: 0,
        type: "hold",
        duration: hold.duration
      });
    });

    notes.sort(function (a, b) { return a.time - b.time; });

    // 障碍/加速/长按段前后 0.30 秒内，同车道的普通音符会叠画，直接去掉。
    var specialTimes = notes
      .filter(function (note) { return note.type !== "gem" && note.type !== "hold"; })
      .map(function (note) { return note.time; });
    var holdRanges = notes
      .filter(function (note) { return note.type === "hold"; })
      .map(function (note) { return { from: note.time - 0.30, to: note.time + note.duration + 0.30 }; });
    notes = notes.filter(function (note) {
      if (note.type !== "gem" || note.lane !== 1) return true;
      for (var k = 0; k < specialTimes.length; k += 1) {
        if (Math.abs(note.time - specialTimes[k]) < 0.30) return false;
      }
      for (var h = 0; h < holdRanges.length; h += 1) {
        if (note.time > holdRanges[h].from && note.time < holdRanges[h].to) return false;
      }
      return true;
    });

    // 同一动作太近也会造成“连按同一个键”的歧义。
    var filtered = [];
    var lastActionTime = {};
    notes.forEach(function (note) {
      if (lastActionTime[note.action] !== undefined &&
          Math.abs(note.time - lastActionTime[note.action]) < 0.11) {
        return;
      }
      lastActionTime[note.action] = note.type === "hold" ? note.time + note.duration : note.time;
      filtered.push(note);
    });
    notes = filtered;

    notes.forEach(function (note, index) {
      if (note.type === "gem" && note.lane === 1 && note.offset === 0) {
        note.type = "pickup";
        note.action = null;
      }
      note.id = index + 1;
      note.bar = Math.floor(note.beatPos / 4) + 1;
      note.beat = note.beatPos % 4;
    });

    var sections = buildSections(totalBars, beat, duration);
    activeSections = sections;

    return {
      level: level,
      bpm: bpm,
      beat: beat,
      bar: beat * 4,
      bars: totalBars,
      duration: duration,
      sections: sections,
      notes: notes
    };
  }

  function generate() {
    var level = (global.LEVELS && global.LEVELS[0]) || {
      id: 1, key: "level1", title: "Back In The 80s", bpm: 120, duration: 45, tier: 1
    };
    return generateLevel(level);
  }

  function getSection(time) {
    for (var i = 0; i < activeSections.length; i += 1) {
      if (time >= activeSections[i].start && time < activeSections[i].end) {
        return activeSections[i];
      }
    }
    return activeSections.length ? activeSections[activeSections.length - 1] : null;
  }

  global.Chart = {
    BPM: 128,
    BEAT: 60 / 128,
    BAR: (60 / 128) * 4,
    BARS: 32,
    DURATION: 60,
    generate: generate,
    generateLevel: generateLevel,
    getSection: getSection
  };
})(window);
