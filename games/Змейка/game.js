(function () {
  'use strict';

  var GRID_SIZE = 20;
  var LOGICAL_SIZE = 600;
  var CELL_SIZE = LOGICAL_SIZE / GRID_SIZE;
  var MAX_INPUT_QUEUE = 3;

  var MIN_ITEMS_CASHOUT = 10;
  var STARTING_BANK = 200;
  var TARGET_BANK = 1000;
  var HUNGER_LIMIT = 16.0;
  var BASE_MULTIPLIER = 0.40;
  var HOUSE_EXIT_RAKE = 0.10;
  var FEVER_MULTIPLIER = 1.5;
  var MINE_RELOCATE_SEC = 9.0;
  var TRAP_RELOCATE_SEC = 12.0;
  var MAX_TRAPS = 2;
  var FEVER_DURATION = 8.0;
  var TURBO_DURATION = 7.0;

  var STORAGE_BEST_KEY = 'snake_offline_best_v1';
  var STORAGE_MUTE_KEY = 'snake_offline_muted_v1';
  var STORAGE_SETTINGS_KEY = 'snake_offline_settings_v1';
  var STORAGE_CHIPS_KEY = 'snake_casino_chips_v3';
  var STORAGE_VIP_KEY = 'snake_casino_vip_v1';

  var SPEED_CONFIG = {
    slow: { label: 'Медленно', tickSec: 0.165 },
    normal: { label: 'Нормально', tickSec: 0.115 },
    fast: { label: 'Быстро', tickSec: 0.078 }
  };

  var WALL_CONFIG = {
    classic: {
      label: 'Классика',
      hint: 'Классика: столкновение со стеной завершает игру.'
    },
    portal: {
      label: 'Портал',
      hint: 'Портал: змейка свободно проходит сквозь стены.'
    }
  };

  var DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };

  // DOM Elements
  var canvas = document.getElementById('gameCanvas');
  var ctx = canvas.getContext('2d');
  var boardFrame = document.getElementById('boardFrame');

  var chipsEl = document.getElementById('chipsValue');
  var betEl = document.getElementById('betValue');
  var potBoxEl = document.getElementById('potBox');
  var potEl = document.getElementById('potValue');
  var multEl = document.getElementById('multValue');
  var scoreEl = document.getElementById('scoreValue');
  var bestScoreEl = document.getElementById('bestScoreValue');
  var modeBadgeEl = document.getElementById('modeBadge');

  var cashOutBtn = document.getElementById('cashOutBtn');
  var soundBtn = document.getElementById('soundBtn');
  var soundIcon = document.getElementById('soundIcon');
  var pauseBtn = document.getElementById('pauseBtn');
  var restartHudBtn = document.getElementById('restartHudBtn');

  var feverPill = document.getElementById('feverPill');
  var shieldPill = document.getElementById('shieldPill');
  var turboPill = document.getElementById('turboPill');
  var hungerPill = document.getElementById('hungerPill');
  var eventToast = document.getElementById('eventToast');

  var slotPopup = document.getElementById('slotPopup');
  var slotReelEls = [
    document.getElementById('slotReel0'),
    document.getElementById('slotReel1'),
    document.getElementById('slotReel2')
  ];
  var slotResultText = document.getElementById('slotResultText');

  var startOverlay = document.getElementById('startOverlay');
  var pauseOverlay = document.getElementById('pauseOverlay');
  var cashoutOverlay = document.getElementById('cashoutOverlay');
  var gameOverOverlay = document.getElementById('gameOverOverlay');
  var victoryOverlay = document.getElementById('victoryOverlay');

  var startBankValue = document.getElementById('startBankValue');
  var bankruptStartBanner = document.getElementById('bankruptStartBanner');
  var wallHintStart = document.getElementById('wallHintStart');
  var pauseMetaEl = document.getElementById('pauseMeta');

  var cashoutBadgeEl = document.getElementById('cashoutBadge');
  var cashoutSubtitleEl = document.getElementById('cashoutSubtitle');
  var riskPotValueEl = document.getElementById('riskPotValue');
  var riskRakeBreakdownEl = document.getElementById('riskRakeBreakdown');
  var riskChipIconEl = document.getElementById('riskChipIcon');
  var riskStatusTextEl = document.getElementById('riskStatusText');
  var riskChoiceGroupEl = document.getElementById('riskChoiceGroup');
  var riskRedBtn = document.getElementById('riskRedBtn');
  var riskBlackBtn = document.getElementById('riskBlackBtn');
  var collectPotBtn = document.getElementById('collectPotBtn');
  var riskPlayAgainBtn = document.getElementById('riskPlayAgainBtn');
  var riskMenuBtn = document.getElementById('riskMenuBtn');

  var gameOverTitleEl = document.getElementById('gameOverTitle');
  var gameOverReasonEl = document.getElementById('gameOverReason');
  var newRecordBadgeEl = document.getElementById('newRecordBadge');
  var finalScoreEl = document.getElementById('finalScore');
  var finalBurnedEl = document.getElementById('finalBurned');
  var finalBestScoreEl = document.getElementById('finalBestScore');
  var gameOverBankValue = document.getElementById('gameOverBankValue');
  var bankruptOverBanner = document.getElementById('bankruptOverBanner');

  var victoryBankValue = document.getElementById('victoryBankValue');
  var victoryStatsText = document.getElementById('victoryStatsText');
  var victoryVipBtn = document.getElementById('victoryVipBtn');
  var victoryResetBtn = document.getElementById('victoryResetBtn');

  var startBtn = document.getElementById('startBtn');
  var resumeBtn = document.getElementById('resumeBtn');
  var pauseRestartBtn = document.getElementById('pauseRestartBtn');
  var pauseMenuBtn = document.getElementById('pauseMenuBtn');
  var gameOverRestartBtn = document.getElementById('gameOverRestartBtn');
  var gameOverMenuBtn = document.getElementById('gameOverMenuBtn');

  var dpadEl = document.getElementById('dpad');
  var dpadToggleBtn = document.getElementById('dpadToggleBtn');

  // Safe localStorage helpers
  function readStorage(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw !== null ? raw : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (_) {
      // Ignore storage errors
    }
  }

  // Web Audio API Casino & Arcade Synthesizer
  var audio = (function () {
    var audioCtx = null;
    var muted = readStorage(STORAGE_MUTE_KEY, '0') === '1';

    function ensureContext() {
      if (muted) return null;
      try {
        if (!audioCtx) {
          var AudioCtor = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtor) return null;
          audioCtx = new AudioCtor();
        }
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(function () {});
        }
        return audioCtx;
      } catch (_) {
        return null;
      }
    }

    function playTone(freqStart, freqEnd, duration, type, volume, delay) {
      var ac = ensureContext();
      if (!ac) return;
      try {
        var now = ac.currentTime + (delay || 0);
        var osc = ac.createOscillator();
        var gain = ac.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freqStart, now);
        if (freqEnd && freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(volume, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (_) {
        // Ignore audio scheduling errors
      }
    }

    return {
      isMuted: function () {
        return muted;
      },
      toggleMute: function () {
        muted = !muted;
        writeStorage(STORAGE_MUTE_KEY, muted ? '1' : '0');
        if (!muted) {
          ensureContext();
          playTone(540, 660, 0.07, 'sine', 0.08, 0);
        }
        return muted;
      },
      playEat: function () {
        playTone(540, 820, 0.08, 'triangle', 0.12, 0);
        playTone(880, 1040, 0.06, 'sine', 0.08, 0.04);
      },
      playBonus: function () {
        playTone(784, 820, 0.08, 'triangle', 0.12, 0);
        playTone(988, 1020, 0.08, 'triangle', 0.12, 0.06);
        playTone(1318, 1380, 0.15, 'sine', 0.14, 0.12);
      },
      playChipClink: function () {
        playTone(1650, 1980, 0.055, 'sine', 0.08, 0);
        playTone(2320, 2600, 0.065, 'sine', 0.07, 0.045);
      },
      playSlotTick: function () {
        playTone(680, 420, 0.032, 'square', 0.05, 0);
      },
      playJackpot: function () {
        playTone(523.25, 523.25, 0.09, 'triangle', 0.13, 0);
        playTone(659.25, 659.25, 0.09, 'triangle', 0.13, 0.075);
        playTone(783.99, 783.99, 0.09, 'triangle', 0.13, 0.15);
        playTone(1046.5, 1174.6, 0.24, 'sine', 0.15, 0.225);
      },
      playPenalty: function () {
        playTone(185, 110, 0.18, 'sawtooth', 0.12, 0);
        playTone(135, 82, 0.22, 'sawtooth', 0.11, 0.12);
      },
      playShieldBreak: function () {
        playTone(920, 340, 0.2, 'triangle', 0.13, 0);
        playTone(520, 780, 0.12, 'sine', 0.09, 0.08);
      },
      playGameOver: function () {
        playTone(300, 110, 0.24, 'sawtooth', 0.12, 0);
        playTone(190, 70, 0.34, 'triangle', 0.12, 0.1);
      },
      playVictory: function () {
        playTone(523.25, 523.25, 0.11, 'triangle', 0.12, 0);
        playTone(659.25, 659.25, 0.11, 'triangle', 0.12, 0.1);
        playTone(783.99, 783.99, 0.11, 'triangle', 0.12, 0.2);
        playTone(1046.5, 1046.5, 0.28, 'sine', 0.14, 0.3);
      },
      playUi: function () {
        playTone(440, 500, 0.045, 'sine', 0.05, 0);
      }
    };
  })();

  // Load saved settings & chips
  function loadSavedSettings() {
    var def = { speed: 'normal', wall: 'classic', bet: '25' };
    try {
      var raw = readStorage(STORAGE_SETTINGS_KEY, '');
      if (!raw) return def;
      var parsed = JSON.parse(raw);
      if (parsed && SPEED_CONFIG[parsed.speed]) def.speed = parsed.speed;
      if (parsed && WALL_CONFIG[parsed.wall]) def.wall = parsed.wall;
      if (parsed && (parsed.bet === '10' || parsed.bet === '25' || parsed.bet === '50' || parsed.bet === '100' || parsed.bet === 'allin')) {
        def.bet = parsed.bet;
      }
    } catch (_) {
      // Fallback
    }
    return def;
  }

  function loadSavedChips() {
    var raw = readStorage(STORAGE_CHIPS_KEY, String(STARTING_BANK));
    var parsed = parseInt(raw, 10);
    if (isNaN(parsed) || parsed < 0) return STARTING_BANK;
    return parsed;
  }

  var initialSettings = loadSavedSettings();

  // Game & Casino State
  var state = 'start'; // 'start' | 'playing' | 'paused' | 'cashout' | 'gameover' | 'victory'
  var speedMode = initialSettings.speed;
  var wallMode = initialSettings.wall;
  var betPreset = initialSettings.bet;

  var chips = loadSavedChips();
  var vipMode = readStorage(STORAGE_VIP_KEY, '0') === '1';
  var activeBet = 0;
  var multiplier = BASE_MULTIPLIER;
  var directPotChips = 0;
  var itemsEaten = 0;

  var score = 0;
  var bestScore = Math.max(0, parseInt(readStorage(STORAGE_BEST_KEY, '0'), 10) || 0);
  var isNewRecord = false;

  var snake = [];
  var prevSnake = [];
  var dir = { x: 1, y: 0 };
  var inputQueue = [];
  var visualAngle = 0;

  var apple = null;
  var cherries = null;
  var donut = null;
  var traps = [];
  var mines = [];

  var applesSinceDonut = 0;
  var applesSinceCherries = 0;
  var donutIdleTimer = 0;
  var cherriesIdleTimer = 0;
  var trapIdleTimer = 0;
  var trapRelocateTimer = TRAP_RELOCATE_SEC;
  var mineRelocateTimer = MINE_RELOCATE_SEC;

  // Buffs & Penalties
  var feverTimer = 0;
  var turboTimer = 0;
  var hungerTimer = HUNGER_LIMIT;
  var shieldActive = false;

  // Mini-Slot & Risk Game
  var slotAnim = null;
  var toastTimer = 0;
  var riskPot = 0;
  var riskSpinning = false;
  var riskResolved = false;

  // 2D FX
  var particles = [];
  var rings = [];
  var popups = [];
  var tickAccumulator = 0;
  var elapsedTime = 0;
  var tongueTimer = 1.6;
  var shakeTime = 0;
  var shakeIntensity = 0;
  var dpadVisible = true;

  // HiDPI 2D Canvas setup
  function setupCanvasDPI() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_SIZE * dpr;
    canvas.height = LOGICAL_SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Helpers
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpColor(rgbA, rgbB, t) {
    var r = Math.round(lerp(rgbA[0], rgbB[0], t));
    var g = Math.round(lerp(rgbA[1], rgbB[1], t));
    var b = Math.round(lerp(rgbA[2], rgbB[2], t));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function lerpAngle(current, target, t) {
    var diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
    return current + diff * t;
  }

  function buildOccupiedMap() {
    var occ = {};
    for (var i = 0; i < snake.length; i++) {
      occ[snake[i].x + ',' + snake[i].y] = true;
    }
    if (apple) occ[apple.x + ',' + apple.y] = true;
    if (cherries) occ[cherries.x + ',' + cherries.y] = true;
    if (donut) occ[donut.x + ',' + donut.y] = true;
    for (var t = 0; t < traps.length; t++) {
      occ[traps[t].x + ',' + traps[t].y] = true;
    }
    for (var m = 0; m < mines.length; m++) {
      occ[mines[m].x + ',' + mines[m].y] = true;
    }
    return occ;
  }

  function getFreeCell() {
    var occ = buildOccupiedMap();
    var free = [];
    for (var y = 0; y < GRID_SIZE; y++) {
      for (var x = 0; x < GRID_SIZE; x++) {
        if (!occ[x + ',' + y]) free.push({ x: x, y: y });
      }
    }
    if (free.length === 0) return null;
    return free[Math.floor(Math.random() * free.length)];
  }

  function getSafeHazardCell(extraExcluded) {
    var occ = buildOccupiedMap();
    if (extraExcluded) {
      for (var e = 0; e < extraExcluded.length; e++) {
        occ[extraExcluded[e].x + ',' + extraExcluded[e].y] = true;
      }
    }

    var hx = snake[0].x;
    var hy = snake[0].y;
    for (var k = 1; k <= 5; k++) {
      var fx = (hx + dir.x * k + GRID_SIZE) % GRID_SIZE;
      var fy = (hy + dir.y * k + GRID_SIZE) % GRID_SIZE;
      occ[fx + ',' + fy] = true;
    }

    var free = [];
    for (var y = 0; y < GRID_SIZE; y++) {
      for (var x = 0; x < GRID_SIZE; x++) {
        if (occ[x + ',' + y]) continue;
        var manhattan = Math.abs(x - hx) + Math.abs(y - hy);
        if (manhattan <= 3) continue;
        free.push({ x: x, y: y });
      }
    }
    if (free.length === 0) return null;
    return free[Math.floor(Math.random() * free.length)];
  }

  function spawnApple() {
    var cell = getFreeCell();
    if (!cell) {
      apple = null;
      return false;
    }
    apple = { x: cell.x, y: cell.y };
    return true;
  }

  function spawnCherries() {
    var cell = getFreeCell();
    if (!cell) return false;
    cherries = { x: cell.x, y: cell.y, duration: 9.0, remaining: 9.0 };
    applesSinceCherries = 0;
    cherriesIdleTimer = 0;
    return true;
  }

  function spawnDonut() {
    var cell = getFreeCell();
    if (!cell) return false;
    donut = { x: cell.x, y: cell.y, duration: 8.5, remaining: 8.5 };
    applesSinceDonut = 0;
    donutIdleTimer = 0;
    return true;
  }

  function populateTraps() {
    var desired = Math.min(MAX_TRAPS, 1 + (itemsEaten >= 4 ? 1 : 0));
    traps = [];
    for (var i = 0; i < desired; i++) {
      var cell = getSafeHazardCell(traps);
      if (!cell) break;
      traps.push({ x: cell.x, y: cell.y });
    }
    trapIdleTimer = 0;
    trapRelocateTimer = TRAP_RELOCATE_SEC;
  }

  function addSingleTrap() {
    if (traps.length >= MAX_TRAPS) return false;
    var cell = getSafeHazardCell(traps);
    if (!cell) return false;
    traps.push({ x: cell.x, y: cell.y });
    trapIdleTimer = 0;
    return true;
  }

  function populateMines(withParticles) {
    var desiredCount = Math.min(10, 5 + Math.floor(itemsEaten / 5));
    mines = [];
    for (var i = 0; i < desiredCount; i++) {
      var cell = getSafeHazardCell(mines);
      if (!cell) break;
      mines.push({ x: cell.x, y: cell.y });
      if (withParticles) {
        spawnParticles(cell.x, cell.y, ['#ef4444', '#94a3b8'], 6, 65);
      }
    }
    mineRelocateTimer = MINE_RELOCATE_SEC;
  }

  function spawnParticles(gridX, gridY, colors, count, speedMax) {
    var cx = (gridX + 0.5) * CELL_SIZE;
    var cy = (gridY + 0.5) * CELL_SIZE;
    for (var i = 0; i < count; i++) {
      var angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      var speed = 40 + Math.random() * (speedMax || 110);
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2.2 + Math.random() * 2.6,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65
      });
    }
  }

  function spawnRing(gridX, gridY, color, maxRadius) {
    rings.push({
      x: (gridX + 0.5) * CELL_SIZE,
      y: (gridY + 0.5) * CELL_SIZE,
      radius: CELL_SIZE * 0.3,
      maxRadius: maxRadius || CELL_SIZE * 1.6,
      color: color,
      life: 0.38,
      maxLife: 0.38
    });
  }

  function spawnPopup(gridX, gridY, text, color) {
    popups.push({
      x: (gridX + 0.5) * CELL_SIZE,
      y: (gridY + 0.2) * CELL_SIZE,
      text: text,
      color: color || '#ffffff',
      life: 0.85,
      maxLife: 0.85
    });
  }

  function showEventToast(message, kind) {
    eventToast.textContent = message;
    eventToast.classList.remove('hidden', 'event-toast--penalty', 'event-toast--good');
    eventToast.classList.add(kind === 'penalty' ? 'event-toast--penalty' : 'event-toast--good');
    toastTimer = 2.8;
  }

  function triggerShake(intensity, duration) {
    shakeIntensity = intensity;
    shakeTime = duration;
  }

  // Casino Math & Mini-Slot
  function resolveBetAmount() {
    if (chips < 10) return 0;
    if (betPreset === 'allin') return chips;
    var val = parseInt(betPreset, 10) || 25;
    return Math.min(chips, val);
  }

  function getCurrentPot() {
    if (activeBet <= 0) return 0;
    return Math.max(0, Math.round(activeBet * multiplier) + directPotChips);
  }

  function getNetCashOutPayout() {
    return Math.floor(getCurrentPot() * (1 - HOUSE_EXIT_RAKE));
  }

  function getEffectiveTickSec() {
    var base = SPEED_CONFIG[speedMode].tickSec;
    var growthReduction = Math.min(0.52, itemsEaten * 0.018);
    var tickSec = base * (1 - growthReduction);
    if (turboTimer > 0) {
      tickSec = tickSec / 1.55;
    }
    return tickSec;
  }

  var SLOT_OUTCOMES = [
    {
      icon: '💀',
      isBad: true,
      label: 'Взятка дилеру: -35% Пота',
      apply: function () {
        directPotChips = Math.floor(directPotChips * 0.65);
        multiplier = Math.max(0.25, +(multiplier * 0.65).toFixed(2));
        audio.playPenalty();
        triggerShake(7, 0.22);
        updateCasinoHUD(false);
        showEventToast('💀 Слот: взятка дилеру −35% пота!', 'penalty');
      }
    },
    {
      icon: '💣',
      isBad: true,
      label: 'Подвох: +2 мины на поле!',
      apply: function () {
        for (var i = 0; i < 2; i++) {
          var cell = getSafeHazardCell(mines);
          if (cell) {
            mines.push({ x: cell.x, y: cell.y });
            spawnParticles(cell.x, cell.y, ['#ef4444', '#f97316'], 10, 90);
          }
        }
        audio.playPenalty();
        triggerShake(6, 0.18);
        showEventToast('💣 Слот: дилер подбросил +2 шипастые мины!', 'penalty');
      }
    },
    {
      icon: '✂️',
      isBad: false,
      label: 'Укоротить хвост (-3)',
      apply: function () {
        var removable = Math.min(3, Math.max(0, snake.length - 3));
        for (var i = 0; i < removable; i++) {
          snake.pop();
        }
        prevSnake = snake.map(function (s) {
          return { x: s.x, y: s.y };
        });
        showEventToast('✂️ Слот: хвост укорочен на ' + removable + '!', 'good');
      }
    },
    {
      icon: '🛡️',
      isBad: false,
      label: 'Щит от 1 удара',
      apply: function () {
        shieldActive = true;
        showEventToast('🛡️ Слот: активирован Щит от мины!', 'good');
      }
    },
    {
      icon: '💥',
      isBad: false,
      label: 'Очистить все мины',
      apply: function () {
        for (var i = 0; i < mines.length; i++) {
          spawnParticles(mines[i].x, mines[i].y, ['#fbbf24', '#38bdf8', '#f8fafc'], 12, 110);
          spawnRing(mines[i].x, mines[i].y, '#38bdf8', CELL_SIZE * 1.5);
        }
        mines = [];
        mineRelocateTimer = MINE_RELOCATE_SEC;
        showEventToast('💥 Слот: все мины обезврежены!', 'good');
      }
    },
    {
      icon: '🪙',
      isBad: false,
      label: '+45 Фишек в банк!',
      apply: function () {
        chips += 45;
        writeStorage(STORAGE_CHIPS_KEY, chips);
        updateCasinoHUD(false);
        showEventToast('🪙 Слот: +45 фишек в банк!', 'good');
      }
    }
  ];

  function startMiniSlot() {
    var outcome = SLOT_OUTCOMES[Math.floor(Math.random() * SLOT_OUTCOMES.length)];
    slotAnim = { elapsed: 0, tickAcc: 0, outcome: outcome, applied: false };
    slotPopup.classList.remove('hidden');
    for (var i = 0; i < 3; i++) {
      slotReelEls[i].classList.remove('locked');
      slotReelEls[i].textContent = '🎰';
    }
    slotResultText.textContent = 'Крутим барабаны...';
  }

  function updateMiniSlot(dt) {
    if (!slotAnim) return;
    slotAnim.elapsed += dt;
    slotAnim.tickAcc += dt;

    var lockTimes = [0.5, 0.85, 1.2];
    if (slotAnim.tickAcc >= 0.085 && slotAnim.elapsed < 1.25) {
      slotAnim.tickAcc = 0;
      audio.playSlotTick();
      for (var i = 0; i < 3; i++) {
        if (slotAnim.elapsed < lockTimes[i]) {
          var randIcon = SLOT_OUTCOMES[Math.floor(Math.random() * SLOT_OUTCOMES.length)].icon;
          slotReelEls[i].textContent = randIcon;
        }
      }
    }

    for (var j = 0; j < 3; j++) {
      if (slotAnim.elapsed >= lockTimes[j] && !slotReelEls[j].classList.contains('locked')) {
        slotReelEls[j].classList.add('locked');
        slotReelEls[j].textContent = slotAnim.outcome.icon;
        audio.playChipClink();
      }
    }

    if (slotAnim.elapsed >= 1.25 && !slotAnim.applied) {
      slotAnim.applied = true;
      slotResultText.textContent = slotAnim.outcome.label;
      if (!slotAnim.outcome.isBad) {
        audio.playJackpot();
      }
      slotAnim.outcome.apply();
    }

    if (slotAnim.elapsed >= 3.2) {
      slotPopup.classList.add('hidden');
      slotAnim = null;
    }
  }

  function applyDealerTrapPenalty(gx, gy) {
    var choice = Math.floor(Math.random() * 4);
    audio.playPenalty();
    triggerShake(8, 0.25);
    spawnParticles(gx, gy, ['#dc2626', '#991b1b', '#fca5a5'], 20, 120);
    spawnRing(gx, gy, '#ef4444', CELL_SIZE * 1.8);

    if (choice === 0) {
      directPotChips = Math.floor(directPotChips * 0.55);
      multiplier = Math.max(0.25, +(multiplier * 0.55).toFixed(2));
      spawnPopup(gx, gy, '-45% ПОТА', '#f87171');
      showEventToast('💀 Гнилой куш: потеряно 45% пота!', 'penalty');
    } else if (choice === 1) {
      var tail = snake[snake.length - 1];
      for (var i = 0; i < 4; i++) {
        snake.push({ x: tail.x, y: tail.y });
      }
      spawnPopup(gx, gy, '+4 ХВОСТА', '#f87171');
      showEventToast('💀 Ловушка дилера: +4 сегмента хвоста!', 'penalty');
    } else if (choice === 2) {
      multiplier = Math.min(multiplier, 0.4);
      spawnPopup(gx, gy, 'СБРОС ×0.40', '#f87171');
      showEventToast('💀 Ловушка дилера: множитель сброшен до ×0.40!', 'penalty');
    } else {
      turboTimer = TURBO_DURATION;
      spawnPopup(gx, gy, 'ТУРБО ×1.55', '#fb923c');
      showEventToast('⚡ Ловушка дилера: турбо-ускорение ×1.55 на 7с!', 'penalty');
    }
    updateCasinoHUD(false);
  }

  // World Reset & UI Synchronization
  function resetWorld() {
    var midY = Math.floor(GRID_SIZE / 2);
    var startX = Math.floor(GRID_SIZE / 2);
    snake = [
      { x: startX, y: midY },
      { x: startX - 1, y: midY },
      { x: startX - 2, y: midY },
      { x: startX - 3, y: midY }
    ];
    prevSnake = snake.map(function (s) {
      return { x: s.x, y: s.y };
    });
    dir = { x: 1, y: 0 };
    inputQueue = [];
    visualAngle = 0;

    score = 0;
    isNewRecord = false;
    itemsEaten = 0;
    multiplier = BASE_MULTIPLIER;
    directPotChips = 0;

    applesSinceDonut = 0;
    applesSinceCherries = 0;
    donutIdleTimer = 0;
    cherriesIdleTimer = 0;
    trapIdleTimer = 2.0;
    trapRelocateTimer = TRAP_RELOCATE_SEC;
    mineRelocateTimer = MINE_RELOCATE_SEC;

    feverTimer = 0;
    turboTimer = 0;
    hungerTimer = HUNGER_LIMIT;
    shieldActive = false;
    slotAnim = null;
    slotPopup.classList.add('hidden');
    toastTimer = 0;
    eventToast.classList.add('hidden');

    apple = null;
    cherries = null;
    donut = null;
    traps = [];
    mines = [];

    particles = [];
    rings = [];
    popups = [];
    tickAccumulator = 0;
    shakeTime = 0;

    spawnApple();
    populateMines(false);
    populateTraps();
    updateScoreUI(false);
    updateCasinoHUD(false);
  }

  function updateSoundUI() {
    var muted = audio.isMuted();
    soundIcon.textContent = muted ? '🔇' : '🔊';
    soundBtn.setAttribute('aria-label', muted ? 'Звук выключен' : 'Звук включён');
  }

  function updateCasinoHUD(bumpPot) {
    chipsEl.textContent = String(chips);
    startBankValue.textContent = String(chips);
    gameOverBankValue.textContent = String(chips);

    var isBankrupt = chips < 10;
    bankruptStartBanner.classList.toggle('hidden', !isBankrupt);
    bankruptOverBanner.classList.toggle('hidden', !isBankrupt);

    var plannedBet = state === 'playing' || state === 'paused' ? activeBet : resolveBetAmount();
    betEl.textContent = String(plannedBet);

    var currentPot = state === 'playing' || state === 'paused' ? getCurrentPot() : 0;
    var netPayout = state === 'playing' || state === 'paused' ? getNetCashOutPayout() : 0;
    potEl.textContent = String(currentPot);
    multEl.textContent = '×' + multiplier.toFixed(2);

    var canCashOut = state === 'playing' && itemsEaten >= MIN_ITEMS_CASHOUT;
    cashOutBtn.disabled = !canCashOut;
    potBoxEl.classList.toggle('ready', canCashOut);
    cashOutBtn.classList.toggle('pulse-ready', canCashOut);

    if (state === 'playing' || state === 'paused') {
      if (itemsEaten >= MIN_ITEMS_CASHOUT) {
        cashOutBtn.textContent = 'Забрать +' + netPayout + ' (-10%) [V]';
      } else {
        cashOutBtn.textContent = 'Куш (' + itemsEaten + '/' + MIN_ITEMS_CASHOUT + ')';
      }
    } else {
      cashOutBtn.textContent = 'Куш (0/' + MIN_ITEMS_CASHOUT + ')';
    }

    if (bumpPot) {
      potEl.classList.remove('bump');
      void potEl.offsetWidth;
      potEl.classList.add('bump');
    }

    var betGroups = document.querySelectorAll('.segmented[data-setting="bet"]');
    for (var i = 0; i < betGroups.length; i++) {
      var btns = betGroups[i].querySelectorAll('.seg-btn');
      for (var j = 0; j < btns.length; j++) {
        var val = btns[j].dataset.value;
        var num = val === 'allin' ? 10 : parseInt(val, 10);
        btns[j].disabled = isBankrupt || chips < num;
        btns[j].classList.toggle('active', val === betPreset);
      }
    }

    startBtn.disabled = false;
    gameOverRestartBtn.disabled = false;
    startBtn.textContent = isBankrupt ? 'Новая сессия (сброс банка 200)' : 'Сделать ставку (' + resolveBetAmount() + ')';
    gameOverRestartBtn.textContent = isBankrupt ? 'Новая сессия (сброс 200 🪙)' : 'Заново (' + resolveBetAmount() + ' 🪙)';
  }

  function updateStatusPillsUI() {
    if (state !== 'playing' && state !== 'paused') {
      feverPill.classList.add('hidden');
      shieldPill.classList.add('hidden');
      turboPill.classList.add('hidden');
      hungerPill.classList.add('hidden');
      return;
    }
    feverPill.classList.toggle('hidden', feverTimer <= 0);
    if (feverTimer > 0) {
      feverPill.textContent = '🔥 Лихорадка ×1.5: ' + feverTimer.toFixed(1) + 'с';
    }
    shieldPill.classList.toggle('hidden', !shieldActive);
    turboPill.classList.toggle('hidden', turboTimer <= 0);
    if (turboTimer > 0) {
      turboPill.textContent = '⚡ Турбо ×1.55: ' + turboTimer.toFixed(1) + 'с';
    }
    hungerPill.classList.toggle('hidden', hungerTimer > 7.0);
    if (hungerTimer <= 7.0) {
      hungerPill.textContent = '⏳ Голод: ' + Math.max(0, hungerTimer).toFixed(1) + 'с';
    }
  }

  function updateSettingsUI() {
    var speedGroups = document.querySelectorAll('.segmented[data-setting="speed"]');
    for (var i = 0; i < speedGroups.length; i++) {
      var btns = speedGroups[i].querySelectorAll('.seg-btn');
      for (var j = 0; j < btns.length; j++) {
        btns[j].classList.toggle('active', btns[j].dataset.value === speedMode);
      }
    }

    var wallGroups = document.querySelectorAll('.segmented[data-setting="wall"]');
    for (var k = 0; k < wallGroups.length; k++) {
      var wBtns = wallGroups[k].querySelectorAll('.seg-btn');
      for (var m = 0; m < wBtns.length; m++) {
        wBtns[m].classList.toggle('active', wBtns[m].dataset.value === wallMode);
      }
    }

    wallHintStart.textContent = WALL_CONFIG[wallMode].hint;
    modeBadgeEl.textContent = SPEED_CONFIG[speedMode].label + ' · ' + WALL_CONFIG[wallMode].label;
    pauseMetaEl.textContent = 'Скорость: ' + SPEED_CONFIG[speedMode].label + ' · Стены: ' + WALL_CONFIG[wallMode].label;
    boardFrame.classList.toggle('portal-mode', wallMode === 'portal');

    writeStorage(
      STORAGE_SETTINGS_KEY,
      JSON.stringify({ speed: speedMode, wall: wallMode, bet: betPreset })
    );
    updateCasinoHUD(false);
  }

  function updateScoreUI(animateBump) {
    scoreEl.textContent = String(score);
    bestScoreEl.textContent = String(bestScore);
    if (animateBump) {
      scoreEl.classList.remove('bump');
      void scoreEl.offsetWidth;
      scoreEl.classList.add('bump');
    }
  }

  function updateOverlays() {
    startOverlay.classList.toggle('hidden', state !== 'start');
    pauseOverlay.classList.toggle('hidden', state !== 'paused');
    cashoutOverlay.classList.toggle('hidden', state !== 'cashout');
    gameOverOverlay.classList.toggle('hidden', state !== 'gameover');
    victoryOverlay.classList.toggle('hidden', state !== 'victory');

    var canPause = state === 'playing' || state === 'paused';
    pauseBtn.disabled = !canPause;
    pauseBtn.textContent = state === 'paused' ? 'Продолжить' : 'Пауза';
    updateStatusPillsUI();
    updateCasinoHUD(false);
  }

  // Game & Risk State Transitions
  function resetCasinoSession() {
    chips = STARTING_BANK;
    vipMode = false;
    betPreset = '25';
    writeStorage(STORAGE_CHIPS_KEY, chips);
    writeStorage(STORAGE_VIP_KEY, '0');
    writeStorage(STORAGE_SETTINGS_KEY, JSON.stringify({ speed: speedMode, wall: wallMode, bet: betPreset }));
    audio.playChipClink();
    resetWorld();
    state = 'start';
    updateOverlays();
  }

  function checkVictoryState() {
    if (chips >= TARGET_BANK && !vipMode) {
      state = 'victory';
      victoryBankValue.textContent = chips + ' 🪙';
      victoryStatsText.textContent = 'Рекорд очков: ' + bestScore;
      audio.playVictory();
      updateOverlays();
      return true;
    }
    return false;
  }

  function startGame() {
    if (chips < 10) {
      resetCasinoSession();
      return;
    }
    var bet = resolveBetAmount();
    if (bet < 10) {
      audio.playPenalty();
      updateCasinoHUD(false);
      return;
    }

    chips -= bet;
    writeStorage(STORAGE_CHIPS_KEY, chips);
    activeBet = bet;

    resetWorld();
    state = 'playing';
    audio.playChipClink();
    updateOverlays();
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      updateOverlays();
      audio.playUi();
    } else if (state === 'paused') {
      state = 'playing';
      updateOverlays();
      audio.playUi();
    }
  }

  function goToMenu() {
    activeBet = 0;
    resetWorld();
    state = 'start';
    updateOverlays();
    audio.playUi();
  }

  function triggerCashOut() {
    if (state !== 'playing' || itemsEaten < MIN_ITEMS_CASHOUT) return;
    var grossPot = getCurrentPot();
    var netPayout = getNetCashOutPayout();
    var rakeAmount = grossPot - netPayout;
    riskPot = netPayout;
    riskSpinning = false;
    riskResolved = false;
    state = 'cashout';

    if (score > bestScore) {
      bestScore = score;
      writeStorage(STORAGE_BEST_KEY, bestScore);
    }

    cashoutBadgeEl.textContent = 'Куш зафиксирован!';
    cashoutSubtitleEl.textContent = 'Комиссия зала 10% удержана. Заберите чистый куш или рискните на удвоение!';
    riskPotValueEl.textContent = riskPot + ' 🪙';
    riskRakeBreakdownEl.textContent = 'Пот: ' + grossPot + ' 🪙 · Комиссия зала 10%: −' + rakeAmount + ' 🪙';
    riskChipIconEl.textContent = '🎲';
    riskChipIconEl.classList.remove('spinning');
    riskStatusTextEl.textContent = 'Шанс удвоения 42.5% (15% сектор 🟢 ЗЕРО)';
    riskChoiceGroupEl.classList.remove('hidden');
    riskRedBtn.disabled = false;
    riskBlackBtn.disabled = false;
    collectPotBtn.disabled = false;
    collectPotBtn.classList.remove('hidden');
    collectPotBtn.textContent = 'Забрать ' + riskPot + ' 🪙';
    riskPlayAgainBtn.classList.add('hidden');
    riskMenuBtn.classList.add('hidden');

    audio.playChipClink();
    updateOverlays();
  }

  function playRiskRound(choice) {
    if (state !== 'cashout' || riskSpinning || riskResolved || riskPot <= 0) return;
    riskSpinning = true;
    riskRedBtn.disabled = true;
    riskBlackBtn.disabled = true;
    collectPotBtn.disabled = true;

    riskChipIconEl.classList.add('spinning');
    riskStatusTextEl.textContent = 'Дилер крутит рулетку...';

    var tickCount = 0;
    var wheelIcons = ['🔴', '⚫', '🟢'];
    var spinTimer = setInterval(function () {
      tickCount++;
      audio.playSlotTick();
      riskChipIconEl.textContent = wheelIcons[tickCount % wheelIcons.length];
    }, 95);

    setTimeout(function () {
      clearInterval(spinTimer);
      riskSpinning = false;
      riskChipIconEl.classList.remove('spinning');
      if (state !== 'cashout') return;

      var roll = Math.random();
      var outcome;
      if (roll < 0.425) {
        outcome = choice;
      } else if (roll < 0.85) {
        outcome = choice === 'red' ? 'black' : 'red';
      } else {
        outcome = 'zero';
      }

      if (outcome === 'zero') {
        riskChipIconEl.textContent = '🟢';
        riskPot = 0;
        riskResolved = true;
        audio.playPenalty();
        cashoutBadgeEl.textContent = 'ЗЕРО (0 — Зелёное)!';
        riskPotValueEl.textContent = '0 🪙';
        riskStatusTextEl.textContent = 'Выпало 🟢 ЗЕРО (0)! Казино забирает весь куш!';
        riskChoiceGroupEl.classList.add('hidden');
        collectPotBtn.classList.add('hidden');
        riskPlayAgainBtn.classList.remove('hidden');
        riskMenuBtn.classList.remove('hidden');
        updateCasinoHUD(false);
        return;
      }

      riskChipIconEl.textContent = outcome === 'red' ? '🔴' : '⚫';
      var outcomeLabel = outcome === 'red' ? 'Красное' : 'Чёрное';

      if (outcome === choice) {
        riskPot = riskPot * 2;
        audio.playJackpot();
        cashoutBadgeEl.textContent = 'УДВОЕНИЕ ×2!';
        riskPotValueEl.textContent = riskPot + ' 🪙';
        riskStatusTextEl.textContent = 'Выпало ' + outcomeLabel + '! Куш удвоен!';
        collectPotBtn.textContent = 'Забрать ' + riskPot + ' 🪙';
        riskRedBtn.disabled = false;
        riskBlackBtn.disabled = false;
        collectPotBtn.disabled = false;
      } else {
        riskPot = 0;
        riskResolved = true;
        audio.playPenalty();
        cashoutBadgeEl.textContent = 'Проигрыш на риске';
        riskPotValueEl.textContent = '0 🪙';
        riskStatusTextEl.textContent = 'Выпало ' + outcomeLabel + '. Весь куш сгорел!';
        riskChoiceGroupEl.classList.add('hidden');
        collectPotBtn.classList.add('hidden');
        riskPlayAgainBtn.classList.remove('hidden');
        riskMenuBtn.classList.remove('hidden');
        updateCasinoHUD(false);
      }
    }, 760);
  }

  function collectRiskPot() {
    if (state !== 'cashout' || riskSpinning || riskResolved) return;
    chips += riskPot;
    writeStorage(STORAGE_CHIPS_KEY, chips);
    riskResolved = true;

    audio.playJackpot();
    if (checkVictoryState()) return;
    cashoutBadgeEl.textContent = 'Выплата получена!';
    riskStatusTextEl.textContent = 'Зачислено +' + riskPot + ' 🪙 в банк (баланс: ' + chips + ' 🪙)';
    riskChoiceGroupEl.classList.add('hidden');
    collectPotBtn.classList.add('hidden');
    riskPlayAgainBtn.classList.remove('hidden');
    riskMenuBtn.classList.remove('hidden');
    updateCasinoHUD(false);
  }

  function endGame(reason, isVictory) {
    var lostPot = isVictory ? 0 : getCurrentPot();
    if (isVictory) {
      chips += getCurrentPot();
      writeStorage(STORAGE_CHIPS_KEY, chips);
    }

    state = 'gameover';
    if (score > bestScore) {
      bestScore = score;
      isNewRecord = true;
      writeStorage(STORAGE_BEST_KEY, bestScore);
    }
    updateScoreUI(false);

    if (isVictory && checkVictoryState()) {
      return;
    }

    var isBankrupt = !isVictory && chips < 10;
    gameOverTitleEl.textContent = isVictory
      ? 'Абсолютная победа!'
      : (isBankrupt ? 'БАНКРОТСТВО' : 'Игра окончена');
    gameOverReasonEl.textContent = isBankrupt
      ? reason + ' — фишки закончились, вы проиграли казино!'
      : reason;
    finalScoreEl.textContent = String(score);
    finalBurnedEl.textContent = isVictory ? '+' + getCurrentPot() : String(lostPot);
    finalBestScoreEl.textContent = String(bestScore);
    newRecordBadgeEl.classList.toggle('hidden', !isNewRecord);

    if (isVictory) {
      audio.playVictory();
      spawnParticles(snake[0].x, snake[0].y, ['#34d399', '#fbbf24', '#38bdf8', '#f8fafc'], 32, 160);
    } else {
      audio.playGameOver();
      triggerShake(9, 0.3);
      spawnParticles(snake[0].x, snake[0].y, ['#ef4444', '#f97316', '#34d399'], 24, 140);
    }

    updateOverlays();
  }

  // Input Queue / Buffer (3 rapid turns per tick)
  function enqueueDirection(dirKey) {
    if (state !== 'playing') return;
    var next = DIRS[dirKey];
    if (!next) return;

    var lastPlanned = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : dir;
    if (next.x === lastPlanned.x && next.y === lastPlanned.y) return;
    if (next.x === -lastPlanned.x && next.y === -lastPlanned.y) return;

    if (inputQueue.length < MAX_INPUT_QUEUE) {
      inputQueue.push(next);
    }
  }

  // Core Logic Step
  function stepTick() {
    if (inputQueue.length > 0) {
      dir = inputQueue.shift();
    }

    var nx = snake[0].x + dir.x;
    var ny = snake[0].y + dir.y;

    if (wallMode === 'classic') {
      if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) {
        tickAccumulator = getEffectiveTickSec();
        endGame('Столкновение со стеной', false);
        return;
      }
    } else {
      nx = (nx + GRID_SIZE) % GRID_SIZE;
      ny = (ny + GRID_SIZE) % GRID_SIZE;
    }

    for (var m = 0; m < mines.length; m++) {
      if (mines[m].x === nx && mines[m].y === ny) {
        if (shieldActive) {
          shieldActive = false;
          mines.splice(m, 1);
          audio.playShieldBreak();
          triggerShake(5, 0.16);
          spawnParticles(nx, ny, ['#38bdf8', '#34d399', '#f8fafc'], 20, 120);
          spawnRing(nx, ny, '#38bdf8', CELL_SIZE * 1.8);
          spawnPopup(nx, ny, 'ЩИТ СПАС!', '#7dd3fc');
          showEventToast('🛡️ Щит поглотил взрыв мины!', 'good');
          break;
        } else {
          tickAccumulator = getEffectiveTickSec();
          endGame('Столкновение с шипастой миной', false);
          return;
        }
      }
    }

    var eatingApple = apple && nx === apple.x && ny === apple.y;
    var eatingCherries = cherries && nx === cherries.x && ny === cherries.y;
    var eatingDonut = donut && nx === donut.x && ny === donut.y;
    var hitTrapIndex = -1;
    for (var t = 0; t < traps.length; t++) {
      if (traps[t].x === nx && traps[t].y === ny) {
        hitTrapIndex = t;
        break;
      }
    }
    var growing = eatingApple || eatingCherries || eatingDonut;

    var checkLimit = growing ? snake.length : snake.length - 1;
    for (var i = 0; i < checkLimit; i++) {
      if (snake[i].x === nx && snake[i].y === ny) {
        tickAccumulator = getEffectiveTickSec();
        endGame('Столкновение с собой', false);
        return;
      }
    }

    prevSnake = snake.map(function (s) {
      return { x: s.x, y: s.y };
    });

    snake.unshift({ x: nx, y: ny });
    if (!growing) {
      snake.pop();
    } else {
      hungerTimer = HUNGER_LIMIT;
    }

    var feverMult = feverTimer > 0 ? FEVER_MULTIPLIER : 1;

    if (eatingApple) {
      var pts = Math.round(1 * feverMult);
      var chipsAdd = Math.round(4 * feverMult);
      var multAdd = 0.07 * feverMult;

      score += pts;
      itemsEaten += 1;
      applesSinceDonut += 1;
      applesSinceCherries += 1;
      directPotChips += chipsAdd;
      multiplier = +(multiplier + multAdd).toFixed(2);

      if (score > bestScore) {
        bestScore = score;
        isNewRecord = true;
        writeStorage(STORAGE_BEST_KEY, bestScore);
      }
      updateScoreUI(true);
      updateCasinoHUD(true);
      audio.playEat();
      spawnParticles(nx, ny, ['#ef4444', '#fb7185', '#fde047'], 14, 105);
      spawnRing(nx, ny, '#fb7185', CELL_SIZE * 1.4);
      spawnPopup(nx, ny, '+' + chipsAdd + ' 🪙', feverMult > 1 ? '#f472b6' : '#fda4af');

      var spawned = spawnApple();
      if (!spawned && !cherries && !donut) {
        endGame('Вы заполнили всё поле!', true);
        return;
      }

      if (!cherries && applesSinceCherries >= 4) {
        spawnCherries();
      } else if (!donut && applesSinceDonut >= 6) {
        spawnDonut();
      }
    }

    if (eatingCherries) {
      var cPts = Math.round(3 * feverMult);
      var cChips = Math.round(12 * feverMult);
      var cMult = 0.15 * feverMult;
      score += cPts;
      itemsEaten += 1;
      directPotChips += cChips;
      multiplier = +(multiplier + cMult).toFixed(2);
      feverTimer = FEVER_DURATION;
      cherries = null;
      cherriesIdleTimer = 0;

      if (score > bestScore) {
        bestScore = score;
        isNewRecord = true;
        writeStorage(STORAGE_BEST_KEY, bestScore);
      }
      updateScoreUI(true);
      updateCasinoHUD(true);
      audio.playJackpot();
      spawnParticles(nx, ny, ['#ec4899', '#f472b6', '#fde047', '#ffffff'], 24, 130);
      spawnRing(nx, ny, '#f472b6', CELL_SIZE * 1.9);
      spawnPopup(nx, ny, 'ЛИХОРАДКА ×1.5!', '#f472b6');
      showEventToast('🍒 Лихорадка ×1.5 на 8 секунд!', 'good');
    }

    if (eatingDonut) {
      var dPts = Math.round(5 * feverMult);
      var dChips = Math.round(25 * feverMult);
      var dMult = 0.3 * feverMult;
      score += dPts;
      itemsEaten += 1;
      directPotChips += dChips;
      multiplier = +(multiplier + dMult).toFixed(2);
      donut = null;
      donutIdleTimer = 0;

      if (score > bestScore) {
        bestScore = score;
        isNewRecord = true;
        writeStorage(STORAGE_BEST_KEY, bestScore);
      }
      updateScoreUI(true);
      updateCasinoHUD(true);
      audio.playBonus();
      spawnParticles(nx, ny, ['#fbbf24', '#fde047', '#f59e0b', '#ffffff'], 26, 140);
      spawnRing(nx, ny, '#fbbf24', CELL_SIZE * 2.0);
      spawnPopup(nx, ny, '+' + dChips + ' 🪙 🎰', '#fde047');
      startMiniSlot();
    }

    if (hitTrapIndex !== -1) {
      traps.splice(hitTrapIndex, 1);
      trapIdleTimer = 0;
      applyDealerTrapPenalty(nx, ny);
    }
  }

  // Update Simulation & Timers
  function update(dt) {
    elapsedTime += dt;

    tongueTimer -= dt;
    if (tongueTimer <= -0.34) {
      tongueTimer = 2.0 + Math.random() * 1.6;
    }

    var targetAngle = Math.atan2(dir.y, dir.x);
    visualAngle = lerpAngle(visualAngle, targetAngle, Math.min(1, dt * 24));

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
    }

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) {
        eventToast.classList.add('hidden');
      }
    }

    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (var r = rings.length - 1; r >= 0; r--) {
      var ring = rings[r];
      ring.life -= dt;
      var prog = 1 - Math.max(0, ring.life) / ring.maxLife;
      ring.radius = lerp(CELL_SIZE * 0.3, ring.maxRadius, prog);
      if (ring.life <= 0) rings.splice(r, 1);
    }

    for (var u = popups.length - 1; u >= 0; u--) {
      var pop = popups[u];
      pop.y -= 30 * dt;
      pop.life -= dt;
      if (pop.life <= 0) popups.splice(u, 1);
    }

    if (state !== 'playing') return;

    updateMiniSlot(dt);

    if (feverTimer > 0) feverTimer = Math.max(0, feverTimer - dt);
    if (turboTimer > 0) turboTimer = Math.max(0, turboTimer - dt);
    hungerTimer = Math.max(0, hungerTimer - dt);
    updateStatusPillsUI();
    if (hungerTimer <= 0) {
      endGame('Время на добычу еды истекло — ставка сгорела!', false);
      return;
    }

    if (cherries) {
      cherries.remaining -= dt;
      if (cherries.remaining <= 0) {
        spawnParticles(cherries.x, cherries.y, ['#ec4899', '#94a3b8'], 10, 75);
        cherries = null;
        cherriesIdleTimer = 0;
      }
    } else {
      cherriesIdleTimer += dt;
      if (cherriesIdleTimer >= 16) spawnCherries();
    }

    if (donut) {
      donut.remaining -= dt;
      if (donut.remaining <= 0) {
        spawnParticles(donut.x, donut.y, ['#fbbf24', '#94a3b8'], 10, 75);
        donut = null;
        donutIdleTimer = 0;
      }
    } else {
      donutIdleTimer += dt;
      if (donutIdleTimer >= 22) spawnDonut();
    }

    trapRelocateTimer -= dt;
    if (trapRelocateTimer <= 0) {
      populateTraps();
    } else if (traps.length < MAX_TRAPS) {
      trapIdleTimer += dt;
      if (trapIdleTimer >= 6.5) addSingleTrap();
    }

    mineRelocateTimer -= dt;
    if (mineRelocateTimer <= 0) {
      populateMines(true);
    }

    var tickSec = getEffectiveTickSec();
    tickAccumulator += dt;
    var steps = 0;
    while (tickAccumulator >= tickSec && state === 'playing' && steps < 4) {
      tickAccumulator -= tickSec;
      stepTick();
      tickSec = getEffectiveTickSec();
      steps++;
    }
  }

  // =========================================================================
  // Crisp 2D Canvas Rendering
  // =========================================================================
  function drawBackground() {
    ctx.fillStyle = '#080d1a';
    ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

    var vig = ctx.createRadialGradient(
      LOGICAL_SIZE * 0.5,
      LOGICAL_SIZE * 0.5,
      LOGICAL_SIZE * 0.15,
      LOGICAL_SIZE * 0.5,
      LOGICAL_SIZE * 0.5,
      LOGICAL_SIZE * 0.78
    );
    vig.addColorStop(0, feverTimer > 0 ? 'rgba(236, 72, 153, 0.06)' : 'rgba(16, 185, 129, 0.04)');
    vig.addColorStop(1, 'rgba(2, 6, 23, 0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

    for (var y = 0; y < GRID_SIZE; y++) {
      for (var x = 0; x < GRID_SIZE; x++) {
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
          ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
        }
      }
    }

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var i = 1; i < GRID_SIZE; i++) {
      var pos = i * CELL_SIZE + 0.5;
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, LOGICAL_SIZE);
      ctx.moveTo(0, pos);
      ctx.lineTo(LOGICAL_SIZE, pos);
    }
    ctx.stroke();

    if (wallMode === 'portal') {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -elapsedTime * 26;
      ctx.strokeRect(2, 2, LOGICAL_SIZE - 4, LOGICAL_SIZE - 4);
      ctx.restore();
    } else {
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, LOGICAL_SIZE - 2, LOGICAL_SIZE - 2);
    }
  }

  function drawApple() {
    if (!apple) return;
    var cx = (apple.x + 0.5) * CELL_SIZE;
    var cy = (apple.y + 0.5) * CELL_SIZE;
    var pulse = 1 + Math.sin(elapsedTime * 5.2) * 0.06;
    var r = CELL_SIZE * 0.37 * pulse;

    var glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 2.1);
    glow.addColorStop(0, 'rgba(239, 68, 68, 0.48)');
    glow.addColorStop(0.55, 'rgba(239, 68, 68, 0.14)');
    glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
    ctx.fill();

    var bodyGrad = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.32, r * 0.12, cx, cy, r);
    bodyGrad.addColorStop(0, '#fda4af');
    bodyGrad.addColorStop(0.35, '#ef4444');
    bodyGrad.addColorStop(1, '#991b1b');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(cx, cy + 1, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.44)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.32, cy - r * 0.26, r * 0.24, r * 0.13, -0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.72);
    ctx.quadraticCurveTo(cx + 2, cy - r * 1.15, cx + 4, cy - r * 1.2);
    ctx.stroke();

    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(cx + 5.5, cy - r * 0.96, 4.5, 2.4, -0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCountdownRing(cx, cy, frac, urgent, normalColor) {
    var ringR = CELL_SIZE * 0.47;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = urgent ? '#fb7185' : normalColor;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, frac));
    ctx.stroke();
  }

  function drawCherries() {
    if (!cherries) return;
    var cx = (cherries.x + 0.5) * CELL_SIZE;
    var cy = (cherries.y + 0.5) * CELL_SIZE;
    var urgent = cherries.remaining < 2.5;
    var pulse = 1 + Math.sin(elapsedTime * (urgent ? 13 : 5.5)) * 0.06;

    var aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, CELL_SIZE * 0.95);
    aura.addColorStop(0, 'rgba(236, 72, 153, 0.42)');
    aura.addColorStop(1, 'rgba(236, 72, 153, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, CELL_SIZE * 0.95, 0, Math.PI * 2);
    ctx.fill();

    drawCountdownRing(cx, cy, cherries.remaining / cherries.duration, urgent, '#f472b6');

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    // Stems
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4.5, 2);
    ctx.quadraticCurveTo(-2, -6, 1.5, -10);
    ctx.moveTo(5, 3);
    ctx.quadraticCurveTo(4, -5, 1.5, -10);
    ctx.stroke();

    // Twin cherries
    var offsets = [
      { x: -4.8, y: 4.0 },
      { x: 5.0, y: 5.0 }
    ];
    for (var i = 0; i < offsets.length; i++) {
      var o = offsets[i];
      var cg = ctx.createRadialGradient(o.x - 1.5, o.y - 1.5, 1, o.x, o.y, 5.8);
      cg.addColorStop(0, '#fbcfe8');
      cg.addColorStop(0.4, '#ec4899');
      cg.addColorStop(1, '#9d174d');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(o.x, o.y, 5.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDonut() {
    if (!donut) return;
    var cx = (donut.x + 0.5) * CELL_SIZE;
    var cy = (donut.y + 0.5) * CELL_SIZE;
    var urgent = donut.remaining < 2.5;
    var pulse = 1 + Math.sin(elapsedTime * (urgent ? 13 : 6)) * 0.08;

    var aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, CELL_SIZE * 0.98);
    aura.addColorStop(0, 'rgba(251, 191, 36, 0.48)');
    aura.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, CELL_SIZE * 0.98, 0, Math.PI * 2);
    ctx.fill();

    drawCountdownRing(cx, cy, donut.remaining / donut.duration, urgent, '#fbbf24');

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.rotate(elapsedTime * 0.8);

    // Golden donut base + pink icing
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 0, CELL_SIZE * 0.34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, CELL_SIZE * 0.28, 0, Math.PI * 2);
    ctx.fill();

    // Hole
    ctx.fillStyle = '#080d1a';
    ctx.beginPath();
    ctx.arc(0, 0, CELL_SIZE * 0.11, 0, Math.PI * 2);
    ctx.fill();

    // Sprinkles
    var spCols = ['#ef4444', '#38bdf8', '#ec4899', '#22c55e'];
    for (var s = 0; s < 6; s++) {
      var ang = (Math.PI * 2 * s) / 6;
      ctx.fillStyle = spCols[s % spCols.length];
      ctx.fillRect(Math.cos(ang) * 6.5 - 1.2, Math.sin(ang) * 6.5 - 1.2, 2.5, 2.5);
    }
    ctx.restore();
  }

  function drawMines() {
    var warnBlink = mineRelocateTimer < 1.8 && Math.sin(elapsedTime * 18) > 0;
    for (var i = 0; i < mines.length; i++) {
      var m = mines[i];
      var cx = (m.x + 0.5) * CELL_SIZE;
      var cy = (m.y + 0.5) * CELL_SIZE;

      // Danger tile ring
      ctx.strokeStyle = warnBlink ? 'rgba(251, 113, 133, 0.95)' : 'rgba(239, 68, 68, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, CELL_SIZE * 0.42, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsedTime * 1.1 + i);

      // Spikes
      ctx.fillStyle = '#ef4444';
      for (var k = 0; k < 8; k++) {
        ctx.save();
        ctx.rotate((Math.PI * 2 * k) / 8);
        ctx.beginPath();
        ctx.moveTo(-2.3, -CELL_SIZE * 0.2);
        ctx.lineTo(0, -CELL_SIZE * 0.4);
        ctx.lineTo(2.3, -CELL_SIZE * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Metallic core
      var mg = ctx.createRadialGradient(-2, -2, 1, 0, 0, CELL_SIZE * 0.24);
      mg.addColorStop(0, '#64748b');
      mg.addColorStop(1, '#1e293b');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(0, 0, CELL_SIZE * 0.23, 0, Math.PI * 2);
      ctx.fill();

      // Blinking center dot
      ctx.fillStyle = Math.sin(elapsedTime * 7 + i) > 0 ? '#f87171' : '#991b1b';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawTraps() {
    for (var i = 0; i < traps.length; i++) {
      var tr = traps[i];
      var cx = (tr.x + 0.5) * CELL_SIZE;
      var cy = (tr.y + 0.5) * CELL_SIZE;
      var pulse = 1 + Math.sin(elapsedTime * 6.5 + i) * 0.08;

      var aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, CELL_SIZE * 0.85);
      aura.addColorStop(0, 'rgba(220, 38, 38, 0.45)');
      aura.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, CELL_SIZE * 0.85, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);

      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(0, 0, CELL_SIZE * 0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, CELL_SIZE * 0.29, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#fee2e2';
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('☠', 0, 1);

      ctx.restore();
    }
  }

  function computeInterpolatedSnake() {
    var tickSec = getEffectiveTickSec();
    var t = state === 'playing' ? Math.min(1, tickAccumulator / tickSec) : 1;

    var points = [];
    for (var i = 0; i < snake.length; i++) {
      var curr = snake[i];
      var prev = prevSnake[Math.min(i, prevSnake.length - 1)] || curr;

      var dx = curr.x - prev.x;
      var dy = curr.y - prev.y;

      if (dx > 1) dx = -1;
      else if (dx < -1) dx = 1;
      if (dy > 1) dy = -1;
      else if (dy < -1) dy = 1;

      var gx = prev.x + dx * t + 0.5;
      var gy = prev.y + dy * t + 0.5;

      gx = ((gx % GRID_SIZE) + GRID_SIZE) % GRID_SIZE;
      gy = ((gy % GRID_SIZE) + GRID_SIZE) % GRID_SIZE;

      points.push({ gx: gx, gy: gy, x: gx * CELL_SIZE, y: gy * CELL_SIZE });
    }
    return points;
  }

  function drawTaperedSegment(p0, r0, c0, p1, r1, c1) {
    var dx = p1.x - p0.x;
    var dy = p1.y - p0.y;
    var dist = Math.hypot(dx, dy);
    if (dist < 0.001) return;

    var nx = -dy / dist;
    var ny = dx / dist;

    var grad = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
    grad.addColorStop(0, c0);
    grad.addColorStop(1, c1);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(p0.x + nx * r0, p0.y + ny * r0);
    ctx.lineTo(p1.x + nx * r1, p1.y + ny * r1);
    ctx.lineTo(p1.x - nx * r1, p1.y - ny * r1);
    ctx.lineTo(p0.x - nx * r0, p0.y - ny * r0);
    ctx.closePath();
    ctx.fill();
  }

  function drawSnake() {
    if (snake.length === 0) return;

    var pts = computeInterpolatedSnake();
    var count = pts.length;
    var headRGB = feverTimer > 0 ? [244, 114, 182] : [52, 211, 153];
    var midRGB = feverTimer > 0 ? [219, 39, 119] : [22, 163, 74];
    var tailRGB = feverTimer > 0 ? [157, 23, 77] : [13, 148, 136];

    function segmentRadius(index) {
      var ratio = 1 - index / Math.max(1, count - 1);
      return CELL_SIZE * (0.19 + 0.22 * Math.pow(ratio, 0.65));
    }

    function segmentColor(index) {
      var ratio = 1 - index / Math.max(1, count - 1);
      if (ratio >= 0.5) {
        return lerpColor(midRGB, headRGB, (ratio - 0.5) * 2);
      }
      return lerpColor(tailRGB, midRGB, ratio * 2);
    }

    for (var i = count - 1; i >= 0; i--) {
      var p = pts[i];
      var r = segmentRadius(i);
      var col = segmentColor(i);

      if (i > 0) {
        var nextP = pts[i - 1];
        var gdx = Math.abs(nextP.gx - p.gx);
        var gdy = Math.abs(nextP.gy - p.gy);
        if (gdx <= 1.6 && gdy <= 1.6) {
          drawTaperedSegment(p, r, col, nextP, segmentRadius(i - 1), segmentColor(i - 1));
        }
      }

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();

      if (i > 0 && i < count - 1 && i % 2 === 0) {
        ctx.fillStyle = 'rgba(209, 250, 229, 0.16)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Head
    var head = pts[0];
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(visualAngle);

    if (shieldActive) {
      ctx.strokeStyle = 'rgba(56, 189, 248, ' + (0.6 + 0.3 * Math.sin(elapsedTime * 7)) + ')';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, CELL_SIZE * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (tongueTimer <= 0 && state !== 'gameover') {
      var flickFrac = Math.sin((Math.abs(tongueTimer) / 0.34) * Math.PI);
      var tLen = CELL_SIZE * 0.42 * flickFrac;
      var wiggle = Math.sin(elapsedTime * 55) * 1.4;
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(CELL_SIZE * 0.35, 0);
      ctx.lineTo(CELL_SIZE * 0.35 + tLen, wiggle);
      ctx.moveTo(CELL_SIZE * 0.35 + tLen * 0.72, wiggle * 0.7);
      ctx.lineTo(CELL_SIZE * 0.35 + tLen + 2.5, wiggle - 3.2);
      ctx.moveTo(CELL_SIZE * 0.35 + tLen * 0.72, wiggle * 0.7);
      ctx.lineTo(CELL_SIZE * 0.35 + tLen + 2.5, wiggle + 3.2);
      ctx.stroke();
    }

    var hGrad = ctx.createLinearGradient(-CELL_SIZE * 0.4, -CELL_SIZE * 0.4, CELL_SIZE * 0.48, CELL_SIZE * 0.4);
    if (feverTimer > 0) {
      hGrad.addColorStop(0, '#fbcfe8');
      hGrad.addColorStop(0.5, '#ec4899');
      hGrad.addColorStop(1, '#9d174d');
    } else {
      hGrad.addColorStop(0, '#6ee7b7');
      hGrad.addColorStop(0.5, '#22c55e');
      hGrad.addColorStop(1, '#15803d');
    }
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.ellipse(2, 0, CELL_SIZE * 0.47, CELL_SIZE * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    var eyeX = 4.5;
    var eyeY = 6.4;
    for (var s = -1; s <= 1; s += 2) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(eyeX, eyeY * s, 3.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(eyeX + 1.2, eyeY * s, 2.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(eyeX + 0.5, eyeY * s - 0.8, 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawEffects() {
    for (var r = 0; r < rings.length; r++) {
      var ring = rings[r];
      var alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.75;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var pAlpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = pAlpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.6, p.radius * pAlpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (var u = 0; u < popups.length; u++) {
      var pop = popups[u];
      var uAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = uAlpha;
      ctx.font = '800 15px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
      ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      var mag = shakeIntensity * (shakeTime / 0.28);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    drawBackground();
    drawMines();
    drawTraps();
    drawApple();
    drawCherries();
    drawDonut();
    drawSnake();
    drawEffects();
    ctx.restore();
  }

  // Main Animation Loop
  var lastTime = performance.now();
  function frame(now) {
    var rawDt = (now - lastTime) / 1000;
    lastTime = now;
    var dt = Math.min(Math.max(rawDt, 0), 0.1);

    update(dt);
    render();
    window.requestAnimationFrame(frame);
  }

  // Event Listeners
  document.addEventListener('click', function (e) {
    var segBtn = e.target.closest('.seg-btn');
    if (!segBtn || segBtn.disabled) return;

    var group = segBtn.closest('.segmented');
    if (!group) return;

    var setting = group.dataset.setting;
    var val = segBtn.dataset.value;

    if (setting === 'speed' && SPEED_CONFIG[val]) {
      speedMode = val;
      updateSettingsUI();
      audio.playUi();
    } else if (setting === 'wall' && WALL_CONFIG[val]) {
      wallMode = val;
      updateSettingsUI();
      audio.playUi();
    } else if (setting === 'bet') {
      betPreset = val;
      updateSettingsUI();
      audio.playChipClink();
    }
  });

  victoryVipBtn.addEventListener('click', function () {
    vipMode = true;
    writeStorage(STORAGE_VIP_KEY, '1');
    goToMenu();
  });
  victoryResetBtn.addEventListener('click', resetCasinoSession);

  startBtn.addEventListener('click', startGame);
  resumeBtn.addEventListener('click', togglePause);
  pauseBtn.addEventListener('click', togglePause);
  pauseRestartBtn.addEventListener('click', startGame);
  restartHudBtn.addEventListener('click', function () {
    if (chips < 10) goToMenu();
    else startGame();
  });
  gameOverRestartBtn.addEventListener('click', startGame);
  pauseMenuBtn.addEventListener('click', goToMenu);
  gameOverMenuBtn.addEventListener('click', goToMenu);

  cashOutBtn.addEventListener('click', triggerCashOut);
  riskRedBtn.addEventListener('click', function () { playRiskRound('red'); });
  riskBlackBtn.addEventListener('click', function () { playRiskRound('black'); });
  collectPotBtn.addEventListener('click', collectRiskPot);
  riskPlayAgainBtn.addEventListener('click', function () {
    if (chips < 10) goToMenu();
    else startGame();
  });
  riskMenuBtn.addEventListener('click', goToMenu);

  soundBtn.addEventListener('click', function () {
    audio.toggleMute();
    updateSoundUI();
  });

  dpadToggleBtn.addEventListener('click', function () {
    dpadVisible = !dpadVisible;
    dpadEl.classList.toggle('hidden', !dpadVisible);
    dpadToggleBtn.textContent = dpadVisible ? 'Скрыть кнопки' : 'Показать кнопки';
    dpadToggleBtn.setAttribute('aria-expanded', dpadVisible ? 'true' : 'false');
  });

  function handleDpadInput(btn) {
    var dirKey = btn.dataset.dir;
    if (!dirKey) return;
    btn.classList.add('pressed');
    setTimeout(function () {
      btn.classList.remove('pressed');
    }, 120);
    enqueueDirection(dirKey);
  }

  dpadEl.addEventListener('pointerdown', function (e) {
    var btn = e.target.closest('.dpad-btn');
    if (!btn) return;
    e.preventDefault();
    handleDpadInput(btn);
  });

  document.addEventListener('keydown', function (e) {
    var code = e.code;

    if (code === 'ArrowUp' || code === 'KeyW') {
      e.preventDefault();
      enqueueDirection('up');
      return;
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      e.preventDefault();
      enqueueDirection('down');
      return;
    }
    if (code === 'ArrowLeft' || code === 'KeyA') {
      e.preventDefault();
      enqueueDirection('left');
      return;
    }
    if (code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      enqueueDirection('right');
      return;
    }

    if (code === 'KeyV') {
      if (state === 'playing' && itemsEaten >= MIN_ITEMS_CASHOUT) {
        e.preventDefault();
        triggerCashOut();
      }
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (state === 'playing' || state === 'paused') {
        e.preventDefault();
        togglePause();
      }
      return;
    }

    if (code === 'Space') {
      e.preventDefault();
      if (state === 'playing' || state === 'paused') {
        togglePause();
      } else if (state === 'start' || state === 'gameover') {
        startGame();
      }
      return;
    }

    if (code === 'Enter') {
      if (state === 'start' || state === 'gameover') {
        e.preventDefault();
        startGame();
      } else if (state === 'paused') {
        e.preventDefault();
        togglePause();
      }
      return;
    }

    if (code === 'KeyM') {
      audio.toggleMute();
      updateSoundUI();
      return;
    }

    if (code === 'KeyR' && (state === 'playing' || state === 'paused' || state === 'gameover')) {
      if (chips >= 10) startGame();
      else goToMenu();
    }
  });

  // Touch / Pointer Swipe support
  var swipeStartX = null;
  var swipeStartY = null;
  var SWIPE_THRESHOLD = 24;

  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
  });

  canvas.addEventListener('pointermove', function (e) {
    if (swipeStartX === null || swipeStartY === null) return;
    var dx = e.clientX - swipeStartX;
    var dy = e.clientY - swipeStartY;
    if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      enqueueDirection(dx > 0 ? 'right' : 'left');
    } else {
      enqueueDirection(dy > 0 ? 'down' : 'up');
    }
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
  });

  function clearSwipe() {
    swipeStartX = null;
    swipeStartY = null;
  }

  canvas.addEventListener('pointerup', clearSwipe);
  canvas.addEventListener('pointercancel', clearSwipe);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'playing') {
      state = 'paused';
      updateOverlays();
    }
  });

  window.addEventListener('resize', setupCanvasDPI);

  // Initialize
  setupCanvasDPI();
  updateSoundUI();
  updateSettingsUI();
  resetWorld();
  updateOverlays();
  window.requestAnimationFrame(frame);
})();
