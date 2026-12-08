(function () {
  "use strict";
  var STORAGE_KEY = "beatrunner_four_stage_v72";
  var OFFICIAL_COUNT = 8;
  var TOTAL_LEVELS = 9;
  var ALL_ITEMS = [
    "head_street", "top_common", "pants_common", "skates_common",
    "head_dino", "top_dino", "pants_dino", "skates_dino",
    "head_panda", "top_panda", "pants_panda", "skates_panda",
    "head_capybara", "top_capybara", "pants_capybara", "skates_capybara",
    "head_bunny", "top_bunny", "pants_bunny", "skates_bunny",
    "head_shark", "top_shark", "pants_shark", "skates_shark",
    "head_unicorn", "top_unicorn", "pants_unicorn", "skates_unicorn"
  ];
  var THEME_LOADOUTS = {
    street: { head: "head_street", top: "top_common", pants: "pants_common", skates: "skates_common" },
    dino: { head: "head_dino", top: "top_dino", pants: "pants_dino", skates: "skates_dino" },
    panda: { head: "head_panda", top: "top_panda", pants: "pants_panda", skates: "skates_panda" },
    capybara: { head: "head_capybara", top: "top_capybara", pants: "pants_capybara", skates: "skates_capybara" },
    bunny: { head: "head_bunny", top: "top_bunny", pants: "pants_bunny", skates: "skates_bunny" },
    shark: { head: "head_shark", top: "top_shark", pants: "pants_shark", skates: "skates_shark" },
    unicorn: { head: "head_unicorn", top: "top_unicorn", pants: "pants_unicorn", skates: "skates_unicorn" }
  };
  var MOCK_FLAG_KEY = "beatrunner_demo_mock_rank_v2_8stages";

  function makeArr(len, fill) {
    var out = [];
    for (var i = 0; i < len; i += 1) out.push(fill);
    return out;
  }

  function readRawState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function writeRawState(patch) {
    var cur = readRawState();
    Object.keys(patch).forEach(function (k) { cur[k] = patch[k]; });
    cur.rev = (Number(cur.rev) || 0) + 1;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cur)); } catch (e) {}
    return cur;
  }

  function ensureInfiniteCoins() {
    if (window.Platform && window.Platform.state) {
      if (window.Platform.state.coins < 500000 && typeof window.Platform.addCoins === "function") {
        window.Platform.addCoins(999999 - (window.Platform.state.coins || 0));
      }
      var lc = document.getElementById("lobbyCoins");
      var sc = document.getElementById("shopCoins");
      if (lc) lc.textContent = String(window.Platform.state.coins);
      if (sc) sc.textContent = Number(window.Platform.state.coins || 0).toLocaleString("en-US") + " 金币";
      return;
    }
    var st = readRawState();
    if (typeof st.coins !== "number" || st.coins < 500000) {
      writeRawState({ coins: 999999 });
    }
  }

  // Default mock Top-100 Total Score leaderboard ON for preview-8stages (scaled to 8-stage totals <= 960k)
  var storedMockFlag = localStorage.getItem(MOCK_FLAG_KEY);
  var mockEnabled = location.search.indexOf("mockRank=0") >= 0 ? false : (storedMockFlag !== "0");
  var mockSubmitted = 0;
  var MOCK_NAMES = [
    "晴空轮滑手","街区拍点王","橘子汽水","夜猫滑行者","霓虹冲刺","风车少年","像素节拍","可乐加冰",
    "薄荷糖滑手","晚风追光","闪电直排轮","星尘快闪","草莓布丁","电音小熊","白日梦想家","城市漫游者",
    "柠檬茶不加糖","超音速阿杰","月亮邮差","落日飞车","奶油吐司","海盐气泡水","云端滑板客","小鱼干大王"
  ];

  function buildMockBoard(period, totalScore) {
    var baseMax = 958000;
    var step = 8200;
    var myScore = Math.max(Number(totalScore) || 0, mockSubmitted || 0);
    var entries = [];
    for (var i = 0; i < 100; i += 1) {
      var sc = Math.max(85000, baseMax - i * step - ((i * 73) % 420));
      var nick = MOCK_NAMES[i % MOCK_NAMES.length] + (i >= MOCK_NAMES.length ? ("#" + (i + 1)) : "");
      entries.push({ rank: i + 1, nickname: nick, score: sc, isMe: false });
    }
    var myRank = { status: "NO_SCORE", rank: null, score: myScore };
    if (myScore > 0) {
      var inserted = false;
      for (var j = 0; j < entries.length; j += 1) {
        if (myScore >= entries[j].score) {
          entries.splice(j, 0, { rank: j + 1, nickname: "我（体验版）", score: myScore, isMe: true });
          entries = entries.slice(0, 100).map(function (r, idx) { r.rank = idx + 1; return r; });
          myRank = { status: "EXACT", rank: j + 1, score: myScore };
          inserted = true;
          break;
        }
      }
      if (!inserted) {
        myRank = { status: "OVER_LIMIT", rank: null, score: myScore };
      }
    }
    return {
      period: "all",
      source: "online",
      entries: entries,
      myRank: myRank,
      cutoff100: entries[99].score
    };
  }

  function applyMockHook() {
    if (mockEnabled) {
      window.__DEBUG_RANK_PROVIDER = {
        submitScore: function (val) {
          var v = Math.max(0, Math.round(Number(val) || 0));
          mockSubmitted = Math.max(mockSubmitted, v);
          return Promise.resolve({ ok: true, saved: true, mocked: true, score: v });
        },
        getRankBoard: function (period, totalScore) {
          return Promise.resolve(buildMockBoard("all", totalScore));
        }
      };
    } else {
      delete window.__DEBUG_RANK_PROVIDER;
    }
  }
  applyMockHook();

  function equipPreset(themeId) {
    var cur = readRawState();
    var owned = Array.isArray(cur.ownedItems) ? cur.ownedItems.slice() : [];
    ALL_ITEMS.forEach(function (id) { if (owned.indexOf(id) === -1) owned.push(id); });
    var wardrobe = themeId && THEME_LOADOUTS[themeId]
      ? THEME_LOADOUTS[themeId]
      : { head: "", top: "", pants: "", skates: "" };
    writeRawState({
      coins: 999999,
      ownedItems: owned,
      wardrobe: wardrobe,
      jacketOwned: true,
      jacketEquipped: wardrobe.top === "top_common"
    });
    location.reload();
  }

  function resetToTutorial() {
    writeRawState({
      coins: 999999,
      tutorialCleared: false,
      followGuideUsed: false,
      roundId: 1,
      roundScores: makeArr(OFFICIAL_COUNT, 0),
      roundCleared: makeArr(OFFICIAL_COUNT, false),
      roundCompleted: false,
      roundEndedByFail: false,
      bestRoundTotal: 0,
      bestRoundScores: makeArr(OFFICIAL_COUNT, 0),
      levelCleared: makeArr(TOTAL_LEVELS, false),
      levelBests: makeArr(TOTAL_LEVELS, 0),
      levelPerfect: makeArr(TOTAL_LEVELS, false),
      unlockedThrough: 0,
      totalBest: 0,
      best: 0,
      scores: [],
      recentSettlements: [],
      settledDigests: [],
      settlementSeq: 0,
      evictedBeforeSeq: 0,
      lastSubmit: 0,
      pendingSubmitScore: 0,
      onlineConfirmedScore: 0
    });
    location.reload();
  }

  function jumpToOfficialStage(stageNo) {
    var s = Math.max(1, Math.min(OFFICIAL_COUNT, Number(stageNo) || 1));
    var rScores = makeArr(OFFICIAL_COUNT, 0);
    var rCleared = makeArr(OFFICIAL_COUNT, false);
    var lCleared = makeArr(TOTAL_LEVELS, false);
    var lBests = makeArr(TOTAL_LEVELS, 0);
    lCleared[0] = true;
    var presetScores = [76000, 92000, 128000, 84000, 90000, 112000, 118000, 140000];
    for (var i = 0; i < s - 1; i += 1) {
      rCleared[i] = true;
      rScores[i] = presetScores[i] || 85000;
      lCleared[i + 1] = true;
      lBests[i + 1] = rScores[i];
    }
    var sum = rScores.reduce(function (a, b) { return a + b; }, 0);
    writeRawState({
      coins: 999999,
      tutorialCleared: true,
      roundId: 1,
      roundScores: rScores,
      roundCleared: rCleared,
      roundCompleted: false,
      roundEndedByFail: false,
      bestRoundTotal: sum,
      bestRoundScores: rScores.slice(),
      levelCleared: lCleared,
      levelBests: lBests,
      levelPerfect: makeArr(TOTAL_LEVELS, false),
      unlockedThrough: s,
      totalBest: sum,
      best: sum,
      scores: [],
      recentSettlements: [],
      settledDigests: [],
      settlementSeq: 0,
      evictedBeforeSeq: 0,
      lastSubmit: 0,
      pendingSubmitScore: 0,
      onlineConfirmedScore: 0
    });
    location.reload();
  }

  function resetFollowState() {
    writeRawState({ followGuideUsed: false });
    location.reload();
  }

  function mountBar() {
    if (document.getElementById("br-demo-wrap")) return;
    var style = document.createElement("style");
    style.textContent = [
      "#br-demo-wrap{position:fixed;left:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:9999;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;user-select:none;-webkit-user-select:none;}",
      "#br-demo-toggle{display:inline-flex;align-items:center;gap:5px;background:rgba(15,23,42,.82);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:7px 12px;font-size:12px;font-weight:700;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 4px 14px rgba(0,0,0,.28);cursor:pointer;}",
      "#br-demo-panel{display:none;margin-bottom:8px;width:248px;max-height:76vh;overflow-y:auto;background:rgba(15,23,42,.92);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:14px;padding:10px;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 10px 28px rgba(0,0,0,.38);}",
      "#br-demo-wrap.open #br-demo-panel{display:block;}",
      ".br-demo-title{font-size:11px;color:#93c5fd;font-weight:700;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;}",
      ".br-demo-sub{grid-column:1/-1;font-size:10px;color:#cbd5e1;font-weight:700;margin-top:4px;opacity:.85;}",
      ".br-demo-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;}",
      ".br-demo-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:7px 6px;font-size:11px;font-weight:600;cursor:pointer;text-align:center;}",
      ".br-demo-ico{width:15px;height:15px;display:block;flex:none;}",
      ".br-demo-btn:active{transform:scale(.96);}",
      ".br-demo-btn.full{grid-column:1/-1;}",
      ".br-demo-btn.gold{background:#7c4dff;border-color:transparent;}",
      ".br-demo-btn.on{background:#10b981;border-color:transparent;}"
    ].join("");
    document.head.appendChild(style);

    function ico(path) {
      return '<img class="br-demo-ico" src="' + path + '" alt="" width="15" height="15">';
    }

    var wrap = document.createElement("div");
    wrap.id = "br-demo-wrap";
    wrap.innerHTML = [
      '<div id="br-demo-panel">',
      '  <div class="br-demo-title"><span>8 关试玩工具（全解锁+无限币）</span><span style="opacity:.7">V2</span></div>',
      '  <div class="br-demo-grid">',
      '    <button class="br-demo-btn full" data-act="resetTut">' + ico("icons/demo-flag.svg") + '<span>从 18.6s 热身关开始（重置关注）</span></button>',
      '    <button class="br-demo-btn" data-act="jump1">' + ico("icons/demo-flag.svg") + '<span>正式第 1 关</span></button>',
      '    <button class="br-demo-btn" data-act="resetFollow">' + ico("icons/demo-reset.svg") + '<span>重置关注引导</span></button>',
      '    <div class="br-demo-sub">快速试玩新增 5 首原创电音关</div>',
      '    <button class="br-demo-btn" data-act="jump4"><span>第 4 关 · 186</span></button>',
      '    <button class="br-demo-btn" data-act="jump5"><span>第 5 关 · 192</span></button>',
      '    <button class="br-demo-btn" data-act="jump6"><span>第 6 关 · 198</span></button>',
      '    <button class="br-demo-btn" data-act="jump7"><span>第 7 关 · 204</span></button>',
      '    <button class="br-demo-btn full gold" data-act="jump8"><span>第 8 关终局 · 212 BPM</span></button>',
      '    <button class="br-demo-btn full ' + (mockEnabled ? 'on' : '') + '" data-act="mock">' + ico("icons/demo-trophy.svg") + '<span>模拟 100 人总分榜：' + (mockEnabled ? '已开' : '已关') + '</span></button>',
      '    <button class="br-demo-btn gold full" data-act="unicorn">' + ico("assets/icons/theme-unicorn.svg") + '<span>满装·星糖独角兽</span></button>',
      '    <button class="br-demo-btn" data-act="dino">' + ico("assets/icons/theme-dino.svg") + '<span>暴龙崽崽</span></button>',
      '    <button class="br-demo-btn" data-act="capybara">' + ico("assets/icons/theme-capybara.svg") + '<span>卡皮巴拉</span></button>',
      '    <button class="br-demo-btn" data-act="panda">' + ico("assets/icons/theme-panda.svg") + '<span>滚滚熊猫</span></button>',
      '    <button class="br-demo-btn" data-act="bunny">' + ico("assets/icons/theme-bunny.svg") + '<span>草莓甜兔</span></button>',
      '    <button class="br-demo-btn" data-act="shark">' + ico("assets/icons/theme-shark.svg") + '<span>深海鲨鲨</span></button>',
      '    <button class="br-demo-btn" data-act="street">' + ico("assets/icons/theme-street.svg") + '<span>晴空街头</span></button>',
      '    <button class="br-demo-btn" data-act="none">' + ico("icons/demo-reset.svg") + '<span>卸下装备</span></button>',
      '    <button class="br-demo-btn" data-act="coins">' + ico("icons/demo-coin.svg") + '<span>补满金币</span></button>',
      '  </div>',
      '</div>',
      '<button id="br-demo-toggle" type="button">' + ico("icons/demo-tools.svg") + '<span>体验工具</span></button>'
    ].join("");
    document.body.appendChild(wrap);

    var toggle = document.getElementById("br-demo-toggle");
    toggle.addEventListener("click", function (e) {
      e.stopPropagation();
      wrap.classList.toggle("open");
    });

    wrap.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-act]");
      if (!btn) return;
      e.stopPropagation();
      var act = btn.getAttribute("data-act");
      if (THEME_LOADOUTS[act]) equipPreset(act);
      else if (act === "none") equipPreset("");
      else if (act === "coins") { ensureInfiniteCoins(); location.reload(); }
      else if (act === "resetTut") resetToTutorial();
      else if (act === "resetFollow") resetFollowState();
      else if (act && act.indexOf("jump") === 0) jumpToOfficialStage(Number(act.slice(4)));
      else if (act === "mock") {
        mockEnabled = !mockEnabled;
        localStorage.setItem(MOCK_FLAG_KEY, mockEnabled ? "1" : "0");
        applyMockHook();
        btn.classList.toggle("on", mockEnabled);
        btn.innerHTML = ico("icons/demo-trophy.svg") + '<span>模拟 100 人总分榜：' + (mockEnabled ? "已开" : "已关") + '</span>';
      }
    });

    setInterval(function () {
      ensureInfiniteCoins();
      var hud = document.getElementById("hud");
      var playing = !!(hud && hud.classList.contains("active"));
      wrap.style.display = playing ? "none" : "block";
      if (playing) wrap.classList.remove("open");
    }, 400);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountBar);
  } else {
    mountBar();
  }
})();
