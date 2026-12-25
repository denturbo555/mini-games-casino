(function () {
  "use strict";

  // =========================================================================
  // Константы и настройки
  // =========================================================================
  const STORAGE_BEST_KEY = "stack_offline_best_score_v1";
  const STORAGE_MUTE_KEY = "stack_offline_muted_v1";
  const STORAGE_BANK_KEY = "stack_casino_chips_v1";
  const STORAGE_BET_KEY = "stack_casino_bet_v1";
  const STORAGE_VIP_KEY = "stack_casino_vip_v1";

  const STARTING_BALANCE = 200;
  const TARGET_BANK = 1000;
  const MIN_BET = 10;
  const MIN_CASHOUT_FLOOR = 6;
  const START_MULTIPLIER = 0.40;
  const CASHOUT_RAKE = 0.10;
  const TURN_TIME_LIMIT = 6.5;

  const BASE_SIZE = 1.0;
  const BLOCK_HEIGHT = 0.21;
  const PEDESTAL_HEIGHT = 3.6;
  const TRAVEL_RANGE = 1.36;
  const PERFECT_TOLERANCE = 0.020; // Строгий допуск идеального попадания
  const WIDEN_STREAK = 5;
  const WIDEN_AMOUNT = 0.065;
  const MIN_SLICE_SIZE = 0.008;

  const ISO_X = Math.cos(Math.PI / 6); // ~0.8660254
  const ISO_Y = 0.5;
  const GRAVITY = 8.8;
  const HUE_STEP = 7.5;

  const STATE = {
    START: "START",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    CASHOUT: "CASHOUT",
    VICTORY: "VICTORY",
    GAMEOVER: "GAMEOVER"
  };

  // Пентатоническая гамма (Гц) для нарастающей мелодии при идеальных попаданиях
  const CHIME_NOTES = [
    523.25, // C5
    587.33, // D5
    659.25, // E5
    783.99, // G5
    880.00, // A5
    1046.50, // C6
    1174.66, // D6
    1318.51, // E6
    1567.98, // G6
    1760.00, // A6
    2093.00  // C7
  ];

  const SLOT_REWARDS = [
    { id: "chips_20", icon: "🪙", title: "+20 ФИШЕК В КУШ!", isTrap: false },
    { id: "chips_35", icon: "🪙", title: "+35 ФИШЕК В КУШ!", isTrap: false },
    { id: "mult", icon: "💎", title: "МНОЖИТЕЛЬ ×1.25!", isTrap: false },
    { id: "shield", icon: "🛡️", title: "ЩИТ ОТ 1 ПРОМАХА!", isTrap: false },
    { id: "widen", icon: "📐", title: "РАСШИРЕНИЕ ПЛИТЫ!", isTrap: false },
    { id: "trap_tax", icon: "💀", title: "НАЛОГ ДИЛЕРА: -35% ПОТА!", isTrap: true },
    { id: "trap_speed", icon: "⚡", title: "ЛОВУШКА: УСКОРЕНИЕ +35%!", isTrap: true }
  ];
  const SLOT_ICONS = ["🪙", "💎", "🛡️", "📐", "💀", "⚡"];

  // =========================================================================
  // DOM-элементы
  // =========================================================================
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const bankValue = document.getElementById("bankValue");
  const bestScoreValue = document.getElementById("bestScoreValue");
  const shieldPill = document.getElementById("shieldPill");
  const cursePill = document.getElementById("cursePill");
  const turnTimerPill = document.getElementById("turnTimerPill");

  const scoreDisplay = document.getElementById("scoreDisplay");
  const potBar = document.getElementById("potBar");
  const potMultValue = document.getElementById("potMultValue");
  const potAmountValue = document.getElementById("potAmountValue");
  const cashOutBtn = document.getElementById("cashOutBtn");

  const slotBanner = document.getElementById("slotBanner");
  const reelEls = [
    document.getElementById("reel0"),
    document.getElementById("reel1"),
    document.getElementById("reel2")
  ];
  const slotResultText = document.getElementById("slotResultText");
  const floorAlert = document.getElementById("floorAlert");
  const comboBadge = document.getElementById("comboBadge");

  const soundBtn = document.getElementById("soundBtn");
  const soundIconOn = document.getElementById("soundIconOn");
  const soundIconOff = document.getElementById("soundIconOff");
  const pauseBtn = document.getElementById("pauseBtn");
  const pauseIcon = document.getElementById("pauseIcon");
  const playIcon = document.getElementById("playIcon");

  const startOverlay = document.getElementById("startOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const cashOutOverlay = document.getElementById("cashOutOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const victoryOverlay = document.getElementById("victoryOverlay");

  const startBankValue = document.getElementById("startBankValue");
  const startBestValue = document.getElementById("startBestValue");
  const bankruptStartBanner = document.getElementById("bankruptStartBanner");
  const startBtn = document.getElementById("startBtn");

  const pauseScoreValue = document.getElementById("pauseScoreValue");
  const pausePotValue = document.getElementById("pausePotValue");
  const resumeBtn = document.getElementById("resumeBtn");
  const pauseRestartBtn = document.getElementById("pauseRestartBtn");

  const cashOutTag = document.getElementById("cashOutTag");
  const cashOutTitle = document.getElementById("cashOutTitle");
  const cashOutPotValue = document.getElementById("cashOutPotValue");
  const cashOutRakeNote = document.getElementById("cashOutRakeNote");
  const riskCard = document.getElementById("riskCard");
  const riskCardFront = document.getElementById("riskCardFront");
  const riskCardSuit = document.getElementById("riskCardSuit");
  const riskCardLabel = document.getElementById("riskCardLabel");
  const riskStatusText = document.getElementById("riskStatusText");
  const riskChoiceRow = document.getElementById("riskChoiceRow");
  const riskRedBtn = document.getElementById("riskRedBtn");
  const riskBlackBtn = document.getElementById("riskBlackBtn");
  const collectSafeBtn = document.getElementById("collectSafeBtn");
  const cashOutNextWrap = document.getElementById("cashOutNextWrap");
  const cashOutBankValue = document.getElementById("cashOutBankValue");
  const bankruptCashOutBanner = document.getElementById("bankruptCashOutBanner");
  const cashOutPlayAgainBtn = document.getElementById("cashOutPlayAgainBtn");

  const gameOverTitle = document.getElementById("gameOverTitle");
  const finalScoreValue = document.getElementById("finalScoreValue");
  const finalBestValue = document.getElementById("finalBestValue");
  const finalBankValue = document.getElementById("finalBankValue");
  const newRecordBadge = document.getElementById("newRecordBadge");
  const lostBetNote = document.getElementById("lostBetNote");
  const extraStats = document.getElementById("extraStats");
  const bankruptOverBanner = document.getElementById("bankruptOverBanner");
  const restartBtn = document.getElementById("restartBtn");

  const victoryBankValue = document.getElementById("victoryBankValue");
  const victoryStats = document.getElementById("victoryStats");
  const victoryVipBtn = document.getElementById("victoryVipBtn");
  const victoryResetBtn = document.getElementById("victoryResetBtn");

  const allBetChips = document.querySelectorAll(".bet-chip");

  // =========================================================================
  // Работа с localStorage
  // =========================================================================
  function loadNumber(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      const parsed = parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function loadString(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw !== null ? raw : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function saveValue(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (_err) {
      // Игнорируем ограничения приватного режима или file://
    }
  }

  function loadMutedKey(key) {
    try {
      return window.localStorage.getItem(key) === "1";
    } catch (_err) {
      return false;
    }
  }

  function loadMuted() {
    return loadMutedKey(STORAGE_MUTE_KEY);
  }

  // =========================================================================
  // Звуковой движок на базе Web Audio API (100% офлайн)
  // =========================================================================
  const sound = {
    ctx: null,
    muted: loadMuted(),

    ensureContext: function () {
      if (this.muted) return null;
      try {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return null;
          this.ctx = new AudioCtx();
        }
        if (this.ctx.state === "suspended") {
          this.ctx.resume();
        }
        return this.ctx;
      } catch (_err) {
        return null;
      }
    },

    playPerfect: function (combo, widened) {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const idx = Math.min(Math.max(combo - 1, 0), CHIME_NOTES.length - 1);
      const freq = CHIME_NOTES[idx];

      this._tone(ac, freq, "sine", now, 0.26, 0.15);
      this._tone(ac, freq * 1.5, "triangle", now + 0.01, 0.18, 0.06);

      if (widened) {
        this._tone(ac, freq * 2, "sine", now + 0.06, 0.34, 0.13);
      }
    },

    playSlice: function () {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      try {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(92, now + 0.11);

        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.13);
      } catch (_err) {
        // Игнорируем возможные сбои аудио
      }
    },

    playChipClink: function () {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      this._tone(ac, 1880, "sine", now, 0.09, 0.09);
      this._tone(ac, 2790, "sine", now + 0.025, 0.11, 0.07);
    },

    playSlotTick: function () {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      this._tone(ac, 860, "triangle", now, 0.045, 0.07);
    },

    playJackpot: function () {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      this._tone(ac, 523.25, "sine", now, 0.18, 0.13);
      this._tone(ac, 659.25, "sine", now + 0.07, 0.18, 0.13);
      this._tone(ac, 783.99, "sine", now + 0.14, 0.22, 0.13);
      this._tone(ac, 1046.5, "triangle", now + 0.21, 0.42, 0.16);
    },

    playPenalty: function () {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      try {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.linearRampToValueAtTime(98, now + 0.22);

        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.25);
      } catch (_err) {
        // Игнорируем возможные сбои аудио
      }
    },

    playShieldSave: function () {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      this._tone(ac, 440, "sine", now, 0.16, 0.14);
      this._tone(ac, 659.25, "sine", now + 0.06, 0.2, 0.14);
      this._tone(ac, 987.77, "triangle", now + 0.12, 0.3, 0.13);
    },

    playStart: function () {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      this._tone(ac, 392.0, "sine", now, 0.14, 0.1);
      this._tone(ac, 523.25, "sine", now + 0.05, 0.2, 0.11);
    },

    playGameOver: function () {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      this._tone(ac, 329.63, "triangle", now, 0.26, 0.14);
      this._tone(ac, 246.94, "triangle", now + 0.12, 0.36, 0.14);
      this._tone(ac, 196.0, "sine", now + 0.24, 0.45, 0.12);
    },

    _tone: function (ac, freq, type, startTime, duration, volume) {
      try {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(startTime);
        osc.stop(startTime + duration + 0.02);
      } catch (_err) {
        // Игнорируем возможные сбои узлов Web Audio
      }
    }
  };

  // =========================================================================
  // Состояние игры и казино
  // =========================================================================
  const savedBet = loadString(STORAGE_BET_KEY, "25");

  const game = {
    state: STATE.START,
    score: 0,
    bestScore: loadNumber(STORAGE_BEST_KEY, 0),
    combo: 0,
    maxCombo: 0,
    isNewRecord: false,

    // Казино-экономика
    bank: loadNumber(STORAGE_BANK_KEY, STARTING_BALANCE),
    vipMode: loadMutedKey(STORAGE_VIP_KEY),
    betChoice: savedBet, // "10" | "25" | "50" | "100" | "allin"
    roundBet: 25,
    multiplier: START_MULTIPLIER,
    bonusChips: 0,
    shieldCount: 0,
    speedPenaltyFloors: 0,
    speedPenaltyMult: 1.0,
    penaltyCounter: 0,
    turnTimer: TURN_TIME_LIMIT,
    gameOverReason: "",

    // Риск-игра
    cashOutPot: 0,
    cashOutSettled: false,
    riskFlipping: false,
    roundEndedTimestamp: 0,

    baseHue: 195,
    bgHueCurrent: 195,
    bgHueTarget: 195,

    stack: [],
    active: null,
    debris: [],
    pulses: [],
    flashes: [],
    motes: [],

    cameraY: 0,
    targetCamY: 0,
    cameraZoom: 1,
    targetZoom: 1,

    viewW: 800,
    viewH: 600,
    dpr: 1,
    baseUnitScale: 160,

    lastTime: 0,
    comboTimer: null,
    scoreBumpTimer: null,
    slotTimer: null,
    slotHideTimer: null,
    riskFlipTimer: null
  };

  // =========================================================================
  // Вспомогательные функции казино
  // =========================================================================
  function getEffectiveBet() {
    if (game.bank <= 0) return 0;
    if (game.betChoice === "allin") return game.bank;
    const numeric = parseInt(game.betChoice, 10) || 25;
    if (numeric <= game.bank) return numeric;
    return game.bank;
  }

  function normalizeBetSelection() {
    if (game.bank <= 0) return;
    if (game.betChoice === "allin") return;
    const numeric = parseInt(game.betChoice, 10) || 25;
    if (numeric > game.bank) {
      if (game.bank >= 50) game.betChoice = "50";
      else if (game.bank >= 25) game.betChoice = "25";
      else if (game.bank >= 10) game.betChoice = "10";
      else game.betChoice = "allin";
      saveValue(STORAGE_BET_KEY, game.betChoice);
    }
  }

  function getCurrentPot() {
    return Math.max(0, Math.round(game.roundBet * game.multiplier) + game.bonusChips);
  }

  function isGoldFloor(index) {
    return index >= 5 && index % 5 === 0;
  }

  function isCursedFloor(index) {
    return index >= 4 && !isGoldFloor(index) && Math.random() < 0.25;
  }

  function getFloorType(index) {
    if (isGoldFloor(index)) return "gold";
    if (isCursedFloor(index)) return "cursed";
    return "normal";
  }

  function resetSessionToStart() {
    sound.ensureContext();
    game.bank = STARTING_BALANCE;
    game.vipMode = false;
    saveValue(STORAGE_BANK_KEY, game.bank);
    saveValue(STORAGE_VIP_KEY, "0");
    game.betChoice = "25";
    saveValue(STORAGE_BET_KEY, "25");
    normalizeBetSelection();
    sound.playChipClink();
    game.state = STATE.START;
    setupInitialTower();
    updateUI();
  }

  function checkVictoryCondition() {
    if (game.bank >= TARGET_BANK && !game.vipMode) {
      game.state = STATE.VICTORY;
      victoryBankValue.textContent = String(game.bank);
      victoryStats.textContent = "Лучшая башня: " + game.bestScore + " этажей";
      sound.playJackpot();
      updateUI();
      return true;
    }
    return false;
  }

  // =========================================================================
  // Инициализация холста и фоновых частиц
  // =========================================================================
  function initMotes() {
    game.motes = [];
    for (let i = 0; i < 24; i++) {
      game.motes.push({
        x: Math.random(),
        y: Math.random(),
        radius: 1.2 + Math.random() * 2.4,
        alpha: 0.06 + Math.random() * 0.14,
        speedY: 0.012 + Math.random() * 0.022,
        driftPhase: Math.random() * Math.PI * 2
      });
    }
  }

  function handleResize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(rect.width || window.innerWidth, 320);
    const h = Math.max(rect.height || window.innerHeight, 320);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    game.viewW = w;
    game.viewH = h;
    game.dpr = dpr;
    game.baseUnitScale = Math.min(w * 0.255, h * 0.27);

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  // =========================================================================
  // Цвета и проекция изометрии
  // =========================================================================
  function wrapHue(hue) {
    return ((hue % 360) + 360) % 360;
  }

  function getBlockHue(index, type) {
    if (type === "gold") return 44;
    if (type === "cursed") return 352;
    return wrapHue(game.baseHue + index * HUE_STEP);
  }

  function hsl(h, s, l, a) {
    const hue = wrapHue(h).toFixed(1);
    if (a !== undefined) {
      return "hsla(" + hue + ", " + s + "%, " + l + "%, " + a + ")";
    }
    return "hsl(" + hue + ", " + s + "%, " + l + "%)";
  }

  function lerpAngle(current, target, t) {
    const diff = ((target - current + 540) % 360) - 180;
    return current + diff * t;
  }

  function getAnchorY() {
    return game.state === STATE.GAMEOVER || game.state === STATE.CASHOUT ? 0.43 : 0.6;
  }

  function project(wx, wy, wz) {
    const scale = game.baseUnitScale * game.cameraZoom;
    const anchorY = getAnchorY();
    return {
      x: game.viewW * 0.5 + (wx - wz) * ISO_X * scale,
      y: game.viewH * anchorY + ((wx + wz) * ISO_Y - (wy - game.cameraY)) * scale
    };
  }

  // =========================================================================
  // Построение башни и спавн этажей
  // =========================================================================
  function clearTimers() {
    if (game.slotTimer) {
      clearInterval(game.slotTimer);
      game.slotTimer = null;
    }
    if (game.slotHideTimer) {
      clearTimeout(game.slotHideTimer);
      game.slotHideTimer = null;
    }
    if (game.riskFlipTimer) {
      clearTimeout(game.riskFlipTimer);
      game.riskFlipTimer = null;
    }
    slotBanner.classList.add("hidden");
  }

  function setupInitialTower() {
    clearTimers();
    game.baseHue = Math.floor(Math.random() * 360);
    game.bgHueCurrent = game.baseHue;
    game.bgHueTarget = game.baseHue;

    game.stack = [
      {
        x: -BASE_SIZE * 0.5,
        z: -BASE_SIZE * 0.5,
        w: BASE_SIZE,
        d: BASE_SIZE,
        y: 0,
        h: BLOCK_HEIGHT,
        hue: getBlockHue(0, "normal"),
        type: "normal"
      }
    ];
    game.active = null;
    game.debris = [];
    game.pulses = [];
    game.flashes = [];

    game.score = 0;
    game.combo = 0;
    game.maxCombo = 0;
    game.isNewRecord = false;
    game.multiplier = START_MULTIPLIER;
    game.bonusChips = 0;
    game.shieldCount = 0;
    game.speedPenaltyFloors = 0;
    game.speedPenaltyMult = 1.0;
    game.penaltyCounter = 0;
    game.turnTimer = TURN_TIME_LIMIT;
    game.gameOverReason = "";
    game.cashOutPot = 0;
    game.cashOutSettled = false;
    game.riskFlipping = false;

    game.cameraY = 0;
    game.targetCamY = 0;
    game.cameraZoom = 1;
    game.targetZoom = 1;
  }

  function spawnActiveBlock() {
    const index = game.stack.length;
    const prev = game.stack[index - 1];
    const axis = index % 2 === 1 ? "x" : "z";
    const dir = index % 4 === 1 || index % 4 === 2 ? 1 : -1;
    const type = getFloorType(index);

    // Повышенная сложность: быстрее старт (2.12), круче ускорение (+0.045/этаж), нервный ход с 5 этажа
    const baseSpeed = 2.12 + Math.min(index * 0.045, 2.45);
    const speedMult = game.speedPenaltyFloors > 0 ? game.speedPenaltyMult : 1.0;
    const nervous = index >= 5;

    let spawnW = prev.w;
    let spawnD = prev.d;
    let startX = prev.x;
    let startZ = prev.z;
    let isNarrowChallenge = false;

    // Частые узкие блоки-вызовы (-18% ширины) на обычных этажах с 6 этажа
    if (type === "normal" && index >= 6 && (index % 5 === 2 || index % 7 === 4)) {
      if (axis === "x" && spawnW > 0.24) {
        const nextW = Math.max(0.18, spawnW * 0.82);
        startX += (spawnW - nextW) * 0.5;
        spawnW = nextW;
        isNarrowChallenge = true;
      } else if (axis === "z" && spawnD > 0.24) {
        const nextD = Math.max(0.18, spawnD * 0.82);
        startZ += (spawnD - nextD) * 0.5;
        spawnD = nextD;
        isNarrowChallenge = true;
      }
    }

    const startOffset = dir * TRAVEL_RANGE;
    const x = axis === "x" ? startX + startOffset : startX;
    const z = axis === "z" ? startZ + startOffset : startZ;

    game.active = {
      index: index,
      axis: axis,
      dir: -dir,
      baseSpeed: baseSpeed,
      speedMult: speedMult,
      nervous: nervous,
      surgePhase: Math.random() * Math.PI * 2,
      offset: startOffset,
      anchorX: startX,
      anchorZ: startZ,
      x: x,
      z: z,
      w: spawnW,
      d: spawnD,
      y: index * BLOCK_HEIGHT,
      h: BLOCK_HEIGHT,
      hue: getBlockHue(index, type),
      type: type
    };

    if (game.speedPenaltyFloors > 0) {
      game.speedPenaltyFloors -= 1;
      if (game.speedPenaltyFloors === 0) {
        game.speedPenaltyMult = 1.0;
      }
    }

    if (type === "normal") {
      game.bgHueTarget = game.active.hue;
    } else if (type === "gold") {
      game.bgHueTarget = 42;
    } else if (type === "cursed") {
      game.bgHueTarget = 350;
    }

    if (isNarrowChallenge) {
      showBadge("⚡ УЗКИЙ БЛОК-ВЫЗОВ (-18%)!", "penalty");
    } else if (index === 5) {
      showBadge("⚡ НЕРВНЫЙ ХОД АКТИВЕН!", "widen");
    }

    game.targetCamY = (index - 1) * BLOCK_HEIGHT;
    game.turnTimer = TURN_TIME_LIMIT;
    updatePotHUD();
  }

  function startNewGame() {
    if (game.bank < MIN_BET) {
      resetSessionToStart();
      return;
    }
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
    normalizeBetSelection();
    const bet = getEffectiveBet();
    if (bet <= 0) {
      updateUI();
      return;
    }

    sound.ensureContext();
    setupInitialTower();

    game.roundBet = bet;
    game.bank = Math.max(0, game.bank - bet);
    saveValue(STORAGE_BANK_KEY, game.bank);

    game.state = STATE.PLAYING;
    spawnActiveBlock();
    sound.playChipClink();
    sound.playStart();
    updateUI();
  }

  // =========================================================================
  // Визуальные эффекты, слот, щит, бонусы и штрафы
  // =========================================================================
  function addDebris(x, y, z, w, d, h, hue, axis, sign, spawnIndex) {
    const vx = axis === "x" ? sign * (0.55 + Math.random() * 0.35) : 0;
    const vz = axis === "z" ? sign * (0.55 + Math.random() * 0.35) : 0;
    const rotSpeed =
      axis === "x"
        ? -sign * (2.6 + Math.random() * 1.4)
        : sign * (2.6 + Math.random() * 1.4);

    game.debris.push({
      cx: x + w * 0.5,
      cy: y + h * 0.5,
      cz: z + d * 0.5,
      hx: w * 0.5,
      hy: h * 0.5,
      hz: d * 0.5,
      vx: vx,
      vy: 0.25,
      vz: vz,
      axis: axis,
      sign: sign,
      angle: 0,
      rotSpeed: rotSpeed,
      hue: hue,
      alpha: 1,
      spawnIndex: spawnIndex
    });
  }

  function addPulse(block, variant) {
    game.pulses.push({
      x: block.x,
      z: block.z,
      w: block.w,
      d: block.d,
      y: block.y + block.h,
      progress: 0,
      duration: variant === "gold" ? 0.65 : 0.48,
      variant: variant || "white"
    });

    if (variant === "gold" || variant === "shield") {
      game.pulses.push({
        x: block.x,
        z: block.z,
        w: block.w,
        d: block.d,
        y: block.y + block.h,
        progress: -0.14,
        duration: 0.62,
        variant: "white"
      });
    }

    game.flashes.push({
      x: block.x,
      z: block.z,
      w: block.w,
      d: block.d,
      y: block.y + block.h,
      progress: 0,
      duration: 0.32
    });
  }

  function showBadge(text, styleClass) {
    if (game.comboTimer) {
      clearTimeout(game.comboTimer);
    }
    comboBadge.textContent = text;
    comboBadge.classList.remove("hidden", "widen", "penalty", "shield");
    if (styleClass) {
      comboBadge.classList.add(styleClass);
    }
    game.comboTimer = setTimeout(function () {
      comboBadge.classList.add("hidden");
    }, 1250);
  }

  function triggerScoreBump() {
    scoreDisplay.classList.add("bump");
    if (game.scoreBumpTimer) {
      clearTimeout(game.scoreBumpTimer);
    }
    game.scoreBumpTimer = setTimeout(function () {
      scoreDisplay.classList.remove("bump");
    }, 130);
  }

  function widenBlock(block, amount) {
    const oldW = block.w;
    const oldD = block.d;
    if (block.w >= BASE_SIZE && block.d >= BASE_SIZE) return false;

    block.w = Math.min(BASE_SIZE, block.w + amount);
    block.d = Math.min(BASE_SIZE, block.d + amount);
    block.x -= (block.w - oldW) * 0.5;
    block.z -= (block.d - oldD) * 0.5;

    block.x = Math.max(-BASE_SIZE * 0.5, Math.min(BASE_SIZE * 0.5 - block.w, block.x));
    block.z = Math.max(-BASE_SIZE * 0.5, Math.min(BASE_SIZE * 0.5 - block.d, block.z));
    return true;
  }

  function triggerMiniSlot() {
    if (game.slotTimer) clearInterval(game.slotTimer);
    if (game.slotHideTimer) clearTimeout(game.slotHideTimer);

    const reward = SLOT_REWARDS[Math.floor(Math.random() * SLOT_REWARDS.length)];
    slotBanner.classList.remove("hidden");
    slotResultText.textContent = "Крутим барабаны...";

    let ticks = 0;
    const totalTicks = 10;

    game.slotTimer = setInterval(function () {
      ticks += 1;
      for (let i = 0; i < 3; i++) {
        if (ticks < totalTicks - (2 - i) * 2) {
          reelEls[i].textContent = SLOT_ICONS[(ticks + i * 2) % SLOT_ICONS.length];
        } else {
          reelEls[i].textContent = reward.icon;
        }
      }
      sound.playSlotTick();

      if (ticks >= totalTicks) {
        clearInterval(game.slotTimer);
        game.slotTimer = null;
        for (let i = 0; i < 3; i++) {
          reelEls[i].textContent = reward.icon;
        }
        applySlotReward(reward);
      }
    }, 85);
  }

  function applySlotReward(reward) {
    slotResultText.textContent = reward.title;

    if (reward.id === "chips_20") {
      game.bonusChips += 20;
      sound.playChipClink();
    } else if (reward.id === "chips_35") {
      game.bonusChips += 35;
      sound.playChipClink();
    } else if (reward.id === "mult") {
      game.multiplier = +(game.multiplier * 1.25).toFixed(2);
      sound.playJackpot();
    } else if (reward.id === "shield") {
      game.shieldCount += 1;
      sound.playShieldSave();
    } else if (reward.id === "widen") {
      const top = game.stack[game.stack.length - 1];
      if (top) {
        widenBlock(top, 0.11);
        addPulse(top, "gold");
        if (game.active) {
          game.active.w = top.w;
          game.active.d = top.d;
          game.active.anchorX = top.x;
          game.active.anchorZ = top.z;
          if (game.active.axis === "x") {
            game.active.z = top.z;
          } else {
            game.active.x = top.x;
          }
        }
      }
      sound.playJackpot();
    } else if (reward.id === "trap_tax") {
      game.multiplier = Math.max(0.10, +(game.multiplier * 0.65).toFixed(2));
      game.bonusChips = Math.floor(game.bonusChips * 0.65);
      sound.playPenalty();
    } else if (reward.id === "trap_speed") {
      game.speedPenaltyFloors = 3;
      game.speedPenaltyMult = 1.35;
      sound.playPenalty();
    }

    updatePotHUD();
    game.slotHideTimer = setTimeout(function () {
      slotBanner.classList.add("hidden");
    }, 1850);
  }

  function applyCursedPenalty(placedBlock, axis) {
    const pick = game.penaltyCounter % 3;
    game.penaltyCounter += 1;
    sound.playPenalty();

    if (pick === 0) {
      game.multiplier = Math.max(0.10, +(game.multiplier * 0.60).toFixed(2));
      game.bonusChips = Math.floor(game.bonusChips * 0.60);
      showBadge("☠️ ПРОКЛЯТИЕ: -40% ПОТА!", "penalty");
    } else if (pick === 1) {
      game.speedPenaltyFloors = 4;
      game.speedPenaltyMult = 1.45;
      showBadge("⚡ ПРОКЛЯТИЕ: УСКОРЕНИЕ ×1.45 (4 ЭТАЖА)!", "penalty");
    } else {
      const isX = axis === "x";
      const curSize = isX ? placedBlock.w : placedBlock.d;
      const trimmed = Math.max(0.12, curSize * 0.80);
      const cutDelta = curSize - trimmed;
      if (cutDelta > 0.004) {
        if (isX) {
          placedBlock.w = trimmed;
          placedBlock.x += cutDelta * 0.5;
          addDebris(
            placedBlock.x + placedBlock.w,
            placedBlock.y,
            placedBlock.z,
            cutDelta,
            placedBlock.d,
            placedBlock.h,
            352,
            "x",
            1,
            game.stack.length - 1
          );
        } else {
          placedBlock.d = trimmed;
          placedBlock.z += cutDelta * 0.5;
          addDebris(
            placedBlock.x,
            placedBlock.y,
            placedBlock.z + placedBlock.d,
            placedBlock.w,
            cutDelta,
            placedBlock.h,
            352,
            "z",
            1,
            game.stack.length - 1
          );
        }
      }
      showBadge("✂️ ПРОКЛЯТИЕ: -20% ШИРИНЫ БЛОКА!", "penalty");
    }
  }

  function applyPerfectMultiplierBoost(_combo) {
    game.multiplier = +(game.multiplier + 0.16).toFixed(2);
  }

  // =========================================================================
  // Логика сброса блока
  // =========================================================================
  function placeActiveBlock() {
    if (game.state !== STATE.PLAYING || !game.active) return;

    const curr = game.active;
    const prev = game.stack[game.stack.length - 1];
    const isX = curr.axis === "x";

    const currStart = isX ? curr.x : curr.z;
    const prevStart = isX ? prev.x : prev.z;
    const currSize = isX ? curr.w : curr.d;
    const prevSize = isX ? prev.w : prev.d;

    // Сравниваем центры (важно, если активный блок был сужен вызовом)
    const currCenter = currStart + currSize * 0.5;
    const prevCenter = prevStart + prevSize * 0.5;
    const deltaCenter = currCenter - prevCenter;

    // 1) Идеальное совпадение (допуск стал жёстче)
    if (Math.abs(deltaCenter) <= PERFECT_TOLERANCE) {
      curr.x = prev.x + (prev.w - curr.w) * 0.5;
      curr.z = prev.z + (prev.d - curr.d) * 0.5;
      game.combo += 1;
      if (game.combo > game.maxCombo) {
        game.maxCombo = game.combo;
      }

      applyPerfectMultiplierBoost(game.combo);

      let widened = false;
      if (game.combo >= WIDEN_STREAK) {
        widened = widenBlock(curr, WIDEN_AMOUNT);
      }

      if (curr.type === "cursed") {
        game.multiplier = +(game.multiplier + 0.10).toFixed(2);
      }

      game.stack.push({
        x: curr.x,
        z: curr.z,
        w: curr.w,
        d: curr.d,
        y: curr.y,
        h: curr.h,
        hue: curr.hue,
        type: curr.type
      });

      addPulse(curr, widened || curr.type === "gold" ? "gold" : "white");
      sound.playPerfect(game.combo, widened || game.multiplier >= 2.5);

      if (curr.type === "cursed") {
        showBadge("✨ ПРОКЛЯТИЕ СНЯТО! +0.10×", "widen");
      } else if (game.multiplier >= 2.5 && game.combo >= 5) {
        showBadge("🏆 JACKPOT ×" + game.multiplier.toFixed(2) + "!", "widen");
      } else if (widened) {
        showBadge("РАСШИРЕНИЕ! ×" + game.combo, "widen");
      } else if (game.combo > 1) {
        showBadge("КОМБО ×" + game.combo + " (×" + game.multiplier.toFixed(2) + ")", "");
      } else {
        showBadge("ИДЕАЛЬНО! ×" + game.multiplier.toFixed(2), "");
      }

      advanceScore();
      if (curr.type === "gold") {
        triggerMiniSlot();
      }
      spawnActiveBlock();
      return;
    }

    // 2) Проверка перекрытия
    const currEnd = currStart + currSize;
    const prevEnd = prevStart + prevSize;
    const overlapStart = Math.max(currStart, prevStart);
    const overlapEnd = Math.min(currEnd, prevEnd);
    const overlapSize = overlapEnd - overlapStart;

    // 3) Полный промах — проверка Щита или Крах
    if (overlapSize <= MIN_SLICE_SIZE) {
      if (game.shieldCount > 0) {
        game.shieldCount -= 1;
        curr.x = prev.x + (prev.w - curr.w) * 0.5;
        curr.z = prev.z + (prev.d - curr.d) * 0.5;

        game.stack.push({
          x: curr.x,
          z: curr.z,
          w: curr.w,
          d: curr.d,
          y: curr.y,
          h: curr.h,
          hue: curr.hue,
          type: curr.type
        });

        addPulse(curr, "shield");
        sound.playShieldSave();
        showBadge("🛡️ ЩИТ СПАС ОТ ПРОМАХА!", "shield");

        advanceScore();
        if (curr.type === "gold") {
          triggerMiniSlot();
        }
        spawnActiveBlock();
        return;
      }

      const missSign = deltaCenter >= 0 ? 1 : -1;
      addDebris(
        curr.x,
        curr.y,
        curr.z,
        curr.w,
        curr.d,
        curr.h,
        curr.hue,
        curr.axis,
        missSign,
        curr.index
      );
      game.active = null;
      triggerGameOver();
      return;
    }

    // 4) Частичное перекрытие — обрезка лишнего края
    game.combo = 0;

    const keptX = isX ? overlapStart : curr.x;
    const keptZ = isX ? curr.z : overlapStart;
    const keptW = isX ? overlapSize : curr.w;
    const keptD = isX ? curr.d : overlapSize;

    const placedBlock = {
      x: keptX,
      z: keptZ,
      w: keptW,
      d: keptD,
      y: curr.y,
      h: curr.h,
      hue: curr.hue,
      type: curr.type
    };
    game.stack.push(placedBlock);

    const cutSize = currSize - overlapSize;
    const overhangRatio = cutSize / currSize;
    const cutSign = deltaCenter > 0 ? 1 : -1;
    const cutStart = deltaCenter > 0 ? overlapEnd : currStart;

    const cutX = isX ? cutStart : curr.x;
    const cutZ = isX ? curr.z : cutStart;
    const cutW = isX ? cutSize : curr.w;
    const cutD = isX ? curr.d : cutSize;

    addDebris(
      cutX,
      curr.y,
      cutZ,
      cutW,
      cutD,
      curr.h,
      curr.hue,
      curr.axis,
      cutSign,
      curr.index
    );

    // Штрафы: проклятый этаж или грубый срез >35%
    if (curr.type === "cursed") {
      applyCursedPenalty(placedBlock, curr.axis);
    } else if (overhangRatio > 0.35) {
      game.multiplier = Math.max(0.10, +(game.multiplier * 0.75 - 0.12).toFixed(2));
      game.bonusChips = Math.floor(game.bonusChips * 0.75);
      sound.playPenalty();
      showBadge("💸 ГРУБЫЙ СРЕЗ: -25% ПОТА И ШТРАФ ×!", "penalty");
    } else {
      game.multiplier = +(game.multiplier + 0.07).toFixed(2);
      sound.playSlice();
    }

    advanceScore();
    if (curr.type === "gold") {
      triggerMiniSlot();
    }
    spawnActiveBlock();
  }

  function advanceScore() {
    game.score += 1;
    if (game.score > game.bestScore) {
      game.bestScore = game.score;
      game.isNewRecord = true;
      saveValue(STORAGE_BEST_KEY, game.bestScore);
    }
    scoreDisplay.textContent = String(game.score);
    bestScoreValue.textContent = String(game.bestScore);
    triggerScoreBump();
  }

  function frameWholeTower() {
    const towerTopY = game.stack.length * BLOCK_HEIGHT;
    const towerSpan = towerTopY + 0.9;
    const availableH = game.viewH * 0.48;
    const idealZoom = availableH / (towerSpan * game.baseUnitScale);
    game.targetZoom = Math.min(1.0, Math.max(0.16, idealZoom));

    const towerMidY = (towerTopY - 0.35) * 0.5;
    const anchorOffset = game.viewH * (getAnchorY() - 0.38);
    game.targetCamY =
      towerMidY - anchorOffset / (game.baseUnitScale * game.targetZoom);
  }

  function triggerGameOver(reason) {
    clearTimers();
    game.state = STATE.GAMEOVER;
    game.gameOverReason = reason || "";
    game.roundEndedTimestamp = performance.now();
    sound.playGameOver();
    comboBadge.classList.add("hidden");
    floorAlert.classList.add("hidden");
    turnTimerPill.classList.add("hidden");
    normalizeBetSelection();
    frameWholeTower();
    updateUI();
  }

  // =========================================================================
  // Cash Out и Риск-игра «Красное / Чёрное ×2»
  // =========================================================================
  function openCashOut() {
    if (game.state !== STATE.PLAYING || game.score < MIN_CASHOUT_FLOOR) return;
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
    clearTimers();

    const rawPot = getCurrentPot();
    const netPayout = Math.round(rawPot * (1 - CASHOUT_RAKE));
    const rake = rawPot - netPayout;

    game.state = STATE.CASHOUT;
    game.active = null;
    game.cashOutPot = netPayout;
    game.cashOutSettled = false;
    game.riskFlipping = false;
    game.roundEndedTimestamp = performance.now();

    sound.playChipClink();
    comboBadge.classList.add("hidden");
    floorAlert.classList.add("hidden");

    // Сброс карты риск-игры
    riskCard.classList.remove("flipped");
    riskCardFront.classList.remove("red", "black", "green");
    cashOutTag.textContent = "ВЫХОД С КУШЕМ";
    cashOutTitle.textContent = "ЧИСТАЯ ВЫПЛАТА";
    cashOutRakeNote.textContent =
      "Пот: " + rawPot + " − комиссия зала 10% (" + rake + ")";
    riskStatusText.textContent =
      "Шанс ×2 (42.5%), но остерегайтесь зелёного Зеро (15%)! Или заберите фишки сейчас.";
    riskChoiceRow.classList.remove("hidden");
    collectSafeBtn.classList.remove("hidden");
    cashOutNextWrap.classList.add("hidden");
    riskRedBtn.disabled = false;
    riskBlackBtn.disabled = false;

    frameWholeTower();
    updateUI();
  }

  function collectCashOutSafely() {
    if (game.state !== STATE.CASHOUT || game.cashOutSettled || game.riskFlipping) return;

    game.bank += game.cashOutPot;
    saveValue(STORAGE_BANK_KEY, game.bank);
    game.cashOutSettled = true;
    game.roundEndedTimestamp = performance.now();
    sound.playJackpot();

    cashOutTag.textContent = "ФИШКИ В БАНКЕ";
    cashOutTitle.textContent = "УСПЕШНЫЙ ЗАБОР!";
    riskStatusText.textContent =
      "Вы забрали +" + game.cashOutPot + " фишек. Готовы к следующему раунду?";
    riskChoiceRow.classList.add("hidden");
    collectSafeBtn.classList.add("hidden");
    cashOutNextWrap.classList.remove("hidden");

    normalizeBetSelection();
    if (!checkVictoryCondition()) {
      updateUI();
    }
  }

  function playRiskCard(chosenColor) {
    if (game.state !== STATE.CASHOUT || game.cashOutSettled || game.riskFlipping) return;

    game.riskFlipping = true;
    riskRedBtn.disabled = true;
    riskBlackBtn.disabled = true;
    collectSafeBtn.disabled = true;

    // Если карта была перевёрнута на прошлом шаге, сначала вернём рубашкой вверх
    riskCard.classList.remove("flipped");
    sound.playChipClink();

    // Шанс выигрыша 42.5% Красное / 42.5% Чёрное / 15% Зелёное Зеро (0)
    const roll = Math.random();
    let outcome = "lose";
    let resultColor = "black";
    let suitChar = "♠";
    let cardText = "ЧЁРНОЕ";

    if (roll < 0.425) {
      resultColor = "red";
      suitChar = "♥";
      cardText = "КРАСНОЕ";
      outcome = chosenColor === "red" ? "win" : "lose";
    } else if (roll < 0.85) {
      resultColor = "black";
      suitChar = "♠";
      cardText = "ЧЁРНОЕ";
      outcome = chosenColor === "black" ? "win" : "lose";
    } else {
      outcome = "zero";
      resultColor = "green";
      suitChar = "0";
      cardText = "ЗЕРО";
    }

    setTimeout(function () {
      riskCardFront.classList.remove("red", "black", "green");
      riskCardFront.classList.add(resultColor);
      riskCardSuit.textContent = suitChar;
      riskCardLabel.textContent = cardText;
      riskCard.classList.add("flipped");
    }, 60);

    game.riskFlipTimer = setTimeout(function () {
      game.riskFlipping = false;
      collectSafeBtn.disabled = false;

      if (outcome === "win") {
        game.cashOutPot *= 2;
        sound.playJackpot();
        cashOutTag.textContent = "УДВОЕНИЕ ×2!";
        cashOutTitle.textContent = "ПОБЕДА В РИСК-ИГРЕ!";
        cashOutPotValue.textContent = String(game.cashOutPot);
        riskStatusText.textContent =
          "Карта сыграла! Заберите " + game.cashOutPot + " фишек или рискните ещё раз!";
        riskRedBtn.disabled = false;
        riskBlackBtn.disabled = false;
        collectSafeBtn.textContent = "Забрать " + game.cashOutPot + " фишек";
      } else {
        game.cashOutPot = 0;
        game.cashOutSettled = true;
        game.roundEndedTimestamp = performance.now();
        sound.playPenalty();
        cashOutTag.textContent = outcome === "zero" ? "ЗЕЛЁНОЕ ЗЕРО (0)" : "НЕ ПОВЕЗЛО";
        cashOutTitle.textContent = outcome === "zero" ? "ЗЕРО (0) — БАНК СГОРЕЛ!" : "КУШ СГОРЕЛ!";
        cashOutPotValue.textContent = "0";
        riskStatusText.textContent =
          outcome === "zero"
            ? "Выпало зелёное Зеро (0) — банк сгорел! Ставка ушла казино."
            : "Выпало " + cardText + ". Весь куш этого раунда ушёл дилеру.";
        riskChoiceRow.classList.add("hidden");
        collectSafeBtn.classList.add("hidden");
        cashOutNextWrap.classList.remove("hidden");
        normalizeBetSelection();
        updateUI();
      }
    }, 640);
  }

  // =========================================================================
  // Пауза и звук
  // =========================================================================
  function togglePause() {
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
    if (game.state === STATE.PLAYING) {
      game.state = STATE.PAUSED;
      pauseScoreValue.textContent = String(game.score);
      pausePotValue.textContent = String(getCurrentPot());
      updateUI();
    } else if (game.state === STATE.PAUSED) {
      game.state = STATE.PLAYING;
      game.lastTime = performance.now();
      updateUI();
    }
  }

  function toggleMute() {
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
    sound.muted = !sound.muted;
    saveValue(STORAGE_MUTE_KEY, sound.muted ? "1" : "0");
    if (!sound.muted) {
      sound.ensureContext();
    }
    updateSoundUI();
  }

  // =========================================================================
  // Обновление UI и кнопок ставок
  // =========================================================================
  function updateSoundUI() {
    soundIconOn.classList.toggle("hidden", sound.muted);
    soundIconOff.classList.toggle("hidden", !sound.muted);
    soundBtn.classList.toggle("muted", sound.muted);
    soundBtn.setAttribute(
      "aria-label",
      sound.muted ? "Включить звук" : "Выключить звук"
    );
  }

  function updatePotHUD() {
    const pot = getCurrentPot();
    const netPayout = Math.round(pot * (1 - CASHOUT_RAKE));
    potMultValue.textContent = "×" + game.multiplier.toFixed(2);
    potMultValue.classList.toggle("jackpot", game.multiplier >= 2.5);
    potAmountValue.textContent = String(pot);

    if (game.score >= MIN_CASHOUT_FLOOR) {
      cashOutBtn.disabled = false;
      cashOutBtn.textContent = "Забрать " + netPayout + " (-10%)";
    } else {
      cashOutBtn.disabled = true;
      cashOutBtn.textContent = "С " + MIN_CASHOUT_FLOOR + " этажа";
    }

    shieldPill.classList.toggle("hidden", game.shieldCount <= 0);
    shieldPill.textContent = "🛡️ ×" + game.shieldCount;

    cursePill.classList.toggle("hidden", game.speedPenaltyFloors <= 0);
    cursePill.textContent =
      "⚡ ×" + game.speedPenaltyMult.toFixed(2) + " (" + game.speedPenaltyFloors + ")";

    const showCurseAlert =
      game.state === STATE.PLAYING &&
      game.active &&
      game.active.type === "cursed";
    floorAlert.classList.toggle("hidden", !showCurseAlert);
  }

  function updateBetPickersUI() {
    const effective = getEffectiveBet();
    const isBankrupt = game.bank < MIN_BET;

    for (let i = 0; i < allBetChips.length; i++) {
      const btn = allBetChips[i];
      const val = btn.getAttribute("data-bet");
      btn.classList.toggle("active", val === game.betChoice);

      if (val === "allin") {
        btn.disabled = isBankrupt;
      } else {
        const num = parseInt(val, 10);
        btn.disabled = isBankrupt || num > game.bank;
      }
    }

    bankruptStartBanner.classList.toggle("hidden", !isBankrupt);
    bankruptOverBanner.classList.toggle("hidden", !isBankrupt);
    bankruptCashOutBanner.classList.toggle("hidden", !isBankrupt);

    startBtn.disabled = false;
    startBtn.textContent = isBankrupt
      ? "Новая сессия (сброс банка 200)"
      : "Играть (ставка " + effective + ")";

    restartBtn.disabled = false;
    restartBtn.textContent = isBankrupt
      ? "Новая сессия (сброс банка 200)"
      : "Играть снова (ставка " + effective + ")";

    cashOutPlayAgainBtn.disabled = false;
    cashOutPlayAgainBtn.textContent = isBankrupt
      ? "Новая сессия (сброс банка 200)"
      : "Играть снова (ставка " + effective + ")";
  }

  function updateUI() {
    bankValue.textContent = String(game.bank);
    startBankValue.textContent = String(game.bank);
    cashOutBankValue.textContent = String(game.bank);
    bestScoreValue.textContent = String(game.bestScore);
    startBestValue.textContent = String(game.bestScore);

    const isStart = game.state === STATE.START;
    const isPlaying = game.state === STATE.PLAYING;
    const isPaused = game.state === STATE.PAUSED;
    const isCashOut = game.state === STATE.CASHOUT;
    const isVictory = game.state === STATE.VICTORY;
    const isGameOver = game.state === STATE.GAMEOVER;

    startOverlay.classList.toggle("hidden", !isStart);
    pauseOverlay.classList.toggle("hidden", !isPaused);
    cashOutOverlay.classList.toggle("hidden", !isCashOut);
    victoryOverlay.classList.toggle("hidden", !isVictory);
    gameOverOverlay.classList.toggle("hidden", !isGameOver);

    scoreDisplay.classList.toggle("hidden", !(isPlaying || isPaused));
    potBar.classList.toggle("hidden", !(isPlaying || isPaused));
    pauseBtn.classList.toggle("hidden", !(isPlaying || isPaused));

    pauseIcon.classList.toggle("hidden", isPaused);
    playIcon.classList.toggle("hidden", !isPaused);

    if (isPlaying || isPaused) {
      scoreDisplay.textContent = String(game.score);
      updatePotHUD();
    } else {
      shieldPill.classList.add("hidden");
      cursePill.classList.add("hidden");
      turnTimerPill.classList.add("hidden");
      floorAlert.classList.add("hidden");
    }

    if (isCashOut) {
      cashOutPotValue.textContent = String(game.cashOutPot);
      collectSafeBtn.textContent = "Забрать " + game.cashOutPot + " фишек";
    }

    if (isGameOver) {
      const isBankrupt = game.bank < MIN_BET;
      gameOverTitle.textContent = isBankrupt ? "БАНКРОТСТВО" : "КРАХ БАШНИ";
      finalScoreValue.textContent = String(game.score);
      finalBestValue.textContent = String(game.bestScore);
      finalBankValue.textContent = String(game.bank);
      newRecordBadge.classList.toggle("hidden", !game.isNewRecord);
      lostBetNote.textContent =
        (game.gameOverReason ? game.gameOverReason + " • " : "") +
        "Ставка сгорела: -" + game.roundBet + " фишек";
      extraStats.textContent =
        "Макс. комбо: " + game.maxCombo + " • Пик множителя: ×" + game.multiplier.toFixed(2);
    }

    updateBetPickersUI();
    updateSoundUI();
  }

  // =========================================================================
  // Обновление физики и анимаций (frame-rate independent dt)
  // =========================================================================
  function update(dt) {
    for (let i = 0; i < game.motes.length; i++) {
      const m = game.motes[i];
      m.y -= m.speedY * dt;
      m.driftPhase += dt * 0.7;
      if (m.y < -0.04) {
        m.y = 1.04;
        m.x = Math.random();
      }
    }

    const hueLerp = 1 - Math.exp(-3.2 * dt);
    game.bgHueCurrent = lerpAngle(game.bgHueCurrent, game.bgHueTarget, hueLerp);

    if (game.state === STATE.PAUSED) {
      return;
    }

    const isFramed = game.state === STATE.GAMEOVER || game.state === STATE.CASHOUT;
    const camLerp = 1 - Math.exp(-(isFramed ? 4.2 : 6.5) * dt);
    game.cameraY += (game.targetCamY - game.cameraY) * camLerp;
    game.cameraZoom += (game.targetZoom - game.cameraZoom) * camLerp;

    // Движение активного блока (+ нервный ход после 8 этажа)
    if (game.state === STATE.PLAYING && game.active) {
      const a = game.active;
      let speed = a.baseSpeed * a.speedMult;

      if (a.nervous) {
        a.surgePhase += dt * 4.6;
        speed *= 1 + 0.28 * Math.sin(a.surgePhase);
      }

      a.offset += a.dir * speed * dt;

      if (a.offset >= TRAVEL_RANGE) {
        a.offset = TRAVEL_RANGE;
        a.dir = -1;
      } else if (a.offset <= -TRAVEL_RANGE) {
        a.offset = -TRAVEL_RANGE;
        a.dir = 1;
      }

      if (a.axis === "x") {
        a.x = a.anchorX + a.offset;
      } else {
        a.z = a.anchorZ + a.offset;
      }

      // Таймер хода дилера со 2-го этажа
      if (game.score >= 1) {
        game.turnTimer = Math.max(0, game.turnTimer - dt);
        turnTimerPill.classList.remove("hidden");
        turnTimerPill.textContent = "⏱ " + game.turnTimer.toFixed(1) + "с";
        turnTimerPill.classList.toggle("urgent", game.turnTimer <= 2.2);
        if (game.turnTimer <= 0) {
          game.active = null;
          triggerGameOver("Время вышло! Дилер забрал ставку");
          return;
        }
      } else {
        turnTimerPill.classList.add("hidden");
      }
    }

    // Падение отрезанных фрагментов
    for (let i = game.debris.length - 1; i >= 0; i--) {
      const d = game.debris[i];
      d.vy -= GRAVITY * dt;
      d.cx += d.vx * dt;
      d.cy += d.vy * dt;
      d.cz += d.vz * dt;
      d.angle += d.rotSpeed * dt;

      if (d.cy < game.cameraY - 3.5) {
        d.alpha -= dt * 2.2;
      }
      if (d.alpha <= 0 || d.cy < game.cameraY - 6.0) {
        game.debris.splice(i, 1);
      }
    }

    // Обновление волн
    for (let i = game.pulses.length - 1; i >= 0; i--) {
      const p = game.pulses[i];
      p.progress += dt / p.duration;
      if (p.progress >= 1) {
        game.pulses.splice(i, 1);
      }
    }

    // Обновление вспышек
    for (let i = game.flashes.length - 1; i >= 0; i--) {
      const f = game.flashes[i];
      f.progress += dt / f.duration;
      if (f.progress >= 1) {
        game.flashes.splice(i, 1);
      }
    }
  }

  // =========================================================================
  // Отрисовка 2.5D изометрии на Canvas
  // =========================================================================
  function drawBackground() {
    const h = game.bgHueCurrent;
    const grad = ctx.createLinearGradient(0, 0, 0, game.viewH);
    grad.addColorStop(0, hsl(h + 18, 42, 12));
    grad.addColorStop(0.55, hsl(h, 46, 20));
    grad.addColorStop(1, hsl(h - 14, 52, 29));

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, game.viewW, game.viewH);

    for (let i = 0; i < game.motes.length; i++) {
      const m = game.motes[i];
      const mx = (m.x + Math.sin(m.driftPhase) * 0.015) * game.viewW;
      const my = m.y * game.viewH;
      ctx.fillStyle = "rgba(255, 255, 255, " + m.alpha + ")";
      ctx.beginPath();
      ctx.arc(mx, my, m.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function fillQuad(p0, p1, p2, p3, fillStyle, strokeStyle) {
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  function drawIsoBlock(x, y, z, w, h, d, hue, isPedestal, type, isActive) {
    const t0 = project(x, y + h, z);
    const t1 = project(x + w, y + h, z);
    const t2 = project(x + w, y + h, z + d);
    const t3 = project(x, y + h, z + d);

    const b1 = project(x + w, y, z);
    const b2 = project(x + w, y, z + d);
    const b3 = project(x, y, z + d);

    if (isPedestal) {
      const leftGrad = ctx.createLinearGradient(t3.x, t3.y, b2.x, b2.y);
      leftGrad.addColorStop(0, hsl(hue, 66, 50));
      leftGrad.addColorStop(0.75, hsl(hue, 50, 26));
      leftGrad.addColorStop(1, hsl(hue, 48, 18, 0.2));

      const rightGrad = ctx.createLinearGradient(t1.x, t1.y, b2.x, b2.y);
      rightGrad.addColorStop(0, hsl(hue, 66, 38));
      rightGrad.addColorStop(0.75, hsl(hue, 50, 20));
      rightGrad.addColorStop(1, hsl(hue, 48, 15, 0.2));

      fillQuad(t3, t2, b2, b3, leftGrad);
      fillQuad(t1, t2, b2, b1, rightGrad);
      fillQuad(t0, t1, t2, t3, hsl(hue, 70, 62));
      return;
    }

    let topColor = hsl(hue, 72, 64);
    let leftColor = hsl(hue, 68, 52);
    let rightColor = hsl(hue, 68, 39);
    let topRim = "rgba(255, 255, 255, 0.12)";

    if (type === "gold") {
      topColor = hsl(45, 94, 68);
      leftColor = hsl(42, 90, 52);
      rightColor = hsl(38, 88, 38);
      topRim = "rgba(255, 250, 200, 0.65)";
    } else if (type === "cursed") {
      topColor = hsl(352, 82, 56);
      leftColor = hsl(352, 78, 42);
      rightColor = hsl(352, 76, 30);
      topRim = "rgba(255, 160, 160, 0.55)";
    }

    fillQuad(t3, t2, b2, b3, leftColor, leftColor);
    fillQuad(t1, t2, b2, b1, rightColor, rightColor);
    fillQuad(t0, t1, t2, t3, topColor, topRim);

    // Если активен щит, подсвечиваем верхний контур движущегося блока голубым
    if (isActive && game.shieldCount > 0) {
      ctx.beginPath();
      ctx.moveTo(t0.x, t0.y);
      ctx.lineTo(t1.x, t1.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.lineTo(t3.x, t3.y);
      ctx.closePath();
      ctx.strokeStyle = "rgba(125, 211, 252, 0.72)";
      ctx.lineWidth = Math.max(1.5, 2.2 * game.cameraZoom);
      ctx.stroke();
    }
  }

  function drawDebrisPiece(piece) {
    const cosA = Math.cos(piece.angle);
    const sinA = Math.sin(piece.angle);
    const hx = piece.hx;
    const hy = piece.hy;
    const hz = piece.hz;

    const localVerts = [
      [-hx, -hy, -hz],
      [hx, -hy, -hz],
      [hx, hy, -hz],
      [-hx, hy, -hz],
      [-hx, -hy, hz],
      [hx, -hy, hz],
      [hx, hy, hz],
      [-hx, hy, hz]
    ];

    function rotateVec(vx, vy, vz) {
      if (piece.axis === "x") {
        return [vx * cosA - vy * sinA, vx * sinA + vy * cosA, vz];
      }
      return [vx, vy * cosA - vz * sinA, vy * sinA + vz * cosA];
    }

    const screenVerts = new Array(8);
    for (let i = 0; i < 8; i++) {
      const lv = localVerts[i];
      const rv = rotateVec(lv[0], lv[1], lv[2]);
      screenVerts[i] = project(
        piece.cx + rv[0],
        piece.cy + rv[1],
        piece.cz + rv[2]
      );
    }

    const faces = [
      { idx: [3, 2, 6, 7], n: [0, 1, 0] },
      { idx: [0, 4, 5, 1], n: [0, -1, 0] },
      { idx: [1, 2, 6, 5], n: [1, 0, 0] },
      { idx: [0, 3, 7, 4], n: [-1, 0, 0] },
      { idx: [4, 7, 6, 5], n: [0, 0, 1] },
      { idx: [0, 1, 2, 3], n: [0, 0, -1] }
    ];

    for (let i = 0; i < faces.length; i++) {
      const f = faces[i];
      const rn = rotateVec(f.n[0], f.n[1], f.n[2]);
      const facing = rn[0] + rn[1] + rn[2];
      if (facing <= 0.001) continue;

      const lightness = Math.max(
        26,
        Math.min(68, 49 + rn[1] * 16 + rn[2] * 5 - rn[0] * 10)
      );

      fillQuad(
        screenVerts[f.idx[0]],
        screenVerts[f.idx[1]],
        screenVerts[f.idx[2]],
        screenVerts[f.idx[3]],
        hsl(piece.hue, 72, lightness, piece.alpha)
      );
    }
  }

  function drawPulsesAndFlashes() {
    for (let i = 0; i < game.flashes.length; i++) {
      const f = game.flashes[i];
      const alpha = (1 - f.progress) * 0.45;
      const p0 = project(f.x, f.y, f.z);
      const p1 = project(f.x + f.w, f.y, f.z);
      const p2 = project(f.x + f.w, f.y, f.z + f.d);
      const p3 = project(f.x, f.y, f.z + f.d);
      fillQuad(p0, p1, p2, p3, "rgba(255, 255, 255, " + alpha + ")");
    }

    for (let i = 0; i < game.pulses.length; i++) {
      const p = game.pulses[i];
      if (p.progress < 0) continue;

      const eased = 1 - Math.pow(1 - p.progress, 2.2);
      const expand = eased * 0.25;
      const alpha = (1 - p.progress) * 0.88;

      const q0 = project(p.x - expand, p.y, p.z - expand);
      const q1 = project(p.x + p.w + expand, p.y, p.z - expand);
      const q2 = project(p.x + p.w + expand, p.y, p.z + p.d + expand);
      const q3 = project(p.x - expand, p.y, p.z + p.d + expand);

      ctx.beginPath();
      ctx.moveTo(q0.x, q0.y);
      ctx.lineTo(q1.x, q1.y);
      ctx.lineTo(q2.x, q2.y);
      ctx.lineTo(q3.x, q3.y);
      ctx.closePath();

      if (p.variant === "gold") {
        ctx.strokeStyle = "rgba(255, 234, 130, " + alpha + ")";
      } else if (p.variant === "shield") {
        ctx.strokeStyle = "rgba(125, 211, 252, " + alpha + ")";
      } else {
        ctx.strokeStyle = "rgba(255, 255, 255, " + alpha + ")";
      }
      ctx.lineWidth = Math.max(1.5, (1 - p.progress) * 3.6 * game.cameraZoom);
      ctx.stroke();
    }
  }

  function render() {
    ctx.save();
    ctx.scale(game.dpr, game.dpr);

    drawBackground();

    const topBlock = game.stack[game.stack.length - 1];
    const towerTopY = topBlock ? topBlock.y + topBlock.h : BLOCK_HEIGHT;

    const backDebris = [];
    const frontDebris = [];
    for (let i = 0; i < game.debris.length; i++) {
      const d = game.debris[i];
      if (d.sign < 0 && d.cy < towerTopY) {
        backDebris.push(d);
      } else {
        frontDebris.push(d);
      }
    }

    for (let i = 0; i < backDebris.length; i++) {
      drawDebrisPiece(backDebris[i]);
    }

    if (game.stack.length > 0) {
      const base = game.stack[0];
      drawIsoBlock(
        base.x,
        -PEDESTAL_HEIGHT,
        base.z,
        base.w,
        PEDESTAL_HEIGHT,
        base.d,
        base.hue,
        true,
        "normal",
        false
      );
    }

    for (let i = 0; i < game.stack.length; i++) {
      const b = game.stack[i];
      const screenTop = project(b.x, b.y + b.h, b.z);
      if (screenTop.y > game.viewH + 220) continue;

      drawIsoBlock(b.x, b.y, b.z, b.w, b.h, b.d, b.hue, false, b.type, false);
    }

    drawPulsesAndFlashes();

    if (game.active) {
      const a = game.active;
      drawIsoBlock(a.x, a.y, a.z, a.w, a.h, a.d, a.hue, false, a.type, true);
    }

    for (let i = 0; i < frontDebris.length; i++) {
      drawDebrisPiece(frontDebris[i]);
    }

    ctx.restore();
  }

  // =========================================================================
  // Игровой цикл
  // =========================================================================
  function loop(timestamp) {
    if (!game.lastTime) {
      game.lastTime = timestamp;
    }
    const rawDt = (timestamp - game.lastTime) / 1000;
    game.lastTime = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    update(dt);
    render();
    window.requestAnimationFrame(loop);
  }

  // =========================================================================
  // Обработка ввода
  // =========================================================================
  function handlePrimaryAction() {
    if (game.state === STATE.START) {
      startNewGame();
    } else if (game.state === STATE.PLAYING) {
      placeActiveBlock();
    } else if (game.state === STATE.GAMEOVER) {
      if (performance.now() - game.roundEndedTimestamp > 380) {
        startNewGame();
      }
    } else if (game.state === STATE.CASHOUT && game.cashOutSettled) {
      if (performance.now() - game.roundEndedTimestamp > 380) {
        startNewGame();
      }
    }
  }

  canvas.addEventListener("pointerdown", function (event) {
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    handlePrimaryAction();
  });

  window.addEventListener("keydown", function (event) {
    if (event.repeat) return;

    const code = event.code;
    const key = event.key ? event.key.toLowerCase() : "";

    if (code === "Space" || code === "Enter" || code === "ArrowDown") {
      event.preventDefault();
      handlePrimaryAction();
      return;
    }

    if (code === "KeyC" || key === "с") {
      if (game.state === STATE.PLAYING && game.score >= MIN_CASHOUT_FLOOR) {
        event.preventDefault();
        openCashOut();
      }
      return;
    }

    if (code === "KeyP" || code === "Escape" || key === "з") {
      if (game.state === STATE.PLAYING || game.state === STATE.PAUSED) {
        event.preventDefault();
        togglePause();
      }
      return;
    }

    if (code === "KeyM" || key === "ь") {
      event.preventDefault();
      toggleMute();
      return;
    }

    if ((code === "KeyR" || key === "к") && game.state === STATE.PAUSED) {
      event.preventDefault();
      if (game.bank > 0) {
        startNewGame();
      }
    }
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && game.state === STATE.PLAYING) {
      togglePause();
    }
  });

  for (let i = 0; i < allBetChips.length; i++) {
    allBetChips[i].addEventListener("click", function () {
      const val = this.getAttribute("data-bet");
      if (!val) return;
      sound.ensureContext();
      game.betChoice = val;
      saveValue(STORAGE_BET_KEY, val);
      sound.playChipClink();
      updateBetPickersUI();
    });
  }

  startBtn.addEventListener("click", startNewGame);
  restartBtn.addEventListener("click", startNewGame);
  cashOutPlayAgainBtn.addEventListener("click", startNewGame);

  victoryVipBtn.addEventListener("click", function () {
    game.vipMode = true;
    saveValue(STORAGE_VIP_KEY, "1");
    game.state = STATE.START;
    updateUI();
  });

  victoryResetBtn.addEventListener("click", resetSessionToStart);

  cashOutBtn.addEventListener("click", openCashOut);
  collectSafeBtn.addEventListener("click", collectCashOutSafely);
  riskRedBtn.addEventListener("click", function () {
    playRiskCard("red");
  });
  riskBlackBtn.addEventListener("click", function () {
    playRiskCard("black");
  });

  resumeBtn.addEventListener("click", function () {
    if (game.state === STATE.PAUSED) {
      togglePause();
    }
  });

  pauseRestartBtn.addEventListener("click", function () {
    if (game.bank > 0) {
      startNewGame();
    } else {
      triggerGameOver();
    }
  });

  pauseBtn.addEventListener("click", togglePause);
  soundBtn.addEventListener("click", toggleMute);
  window.addEventListener("resize", handleResize);

  // =========================================================================
  // Запуск
  // =========================================================================
  initMotes();
  handleResize();
  normalizeBetSelection();
  setupInitialTower();
  updateUI();
  window.requestAnimationFrame(loop);
})();
