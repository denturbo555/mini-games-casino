(function () {
  'use strict';

  var GAMES = {
    stack: {
      id: 'stack',
      title: 'STACK: Золотое Казино',
      path: 'games/Stack/index.html',
      bankKey: 'stack_casino_chips_v1',
      bestKey: 'stack_offline_best_score_v1',
      vipKey: 'stack_casino_vip_v1',
      defaultBank: 200,
      bankEl: document.getElementById('bankStack'),
      bestEl: document.getElementById('bestStack'),
      statusEl: document.getElementById('statusStack'),
      tabEl: document.getElementById('tabStack')
    },
    trassa: {
      id: 'trassa',
      title: 'Трасса Z: Ставка на Выживание',
      path: 'games/Трасса Z Шутер/index.html',
      bankKey: 'trassa_z_bank_chips_v3',
      bestKey: 'trassa_z_best_score_v1',
      vipKey: 'trassa_z_vip_v1',
      defaultBank: 200,
      bankEl: document.getElementById('bankTrassa'),
      bestEl: document.getElementById('bestTrassa'),
      statusEl: document.getElementById('statusTrassa'),
      tabEl: document.getElementById('tabTrassa')
    },
    flappy: {
      id: 'flappy',
      title: 'Flappy Casino 3D',
      path: 'games/Flappy Bird/index.html',
      bankKey: 'flappy_casino_bank_v3',
      bestKey: 'flappy_bird_ru_best_v1',
      vipKey: 'flappy_casino_vip_v1',
      defaultBank: 200,
      bankEl: document.getElementById('bankFlappy'),
      bestEl: document.getElementById('bestFlappy'),
      statusEl: document.getElementById('statusFlappy'),
      tabEl: document.getElementById('tabFlappy')
    },
    snake: {
      id: 'snake',
      title: 'Змейка: Казино и Риск',
      path: 'games/Змейка/index.html',
      bankKey: 'snake_casino_chips_v3',
      bestKey: 'snake_offline_best_v1',
      vipKey: 'snake_casino_vip_v1',
      defaultBank: 200,
      bankEl: document.getElementById('bankSnake'),
      bestEl: document.getElementById('bestSnake'),
      statusEl: document.getElementById('statusSnake'),
      tabEl: document.getElementById('tabSnake')
    },
    subway: {
      id: 'subway',
      title: 'Subway Cash: Казино-Рейс',
      path: 'games/Subway Cash/index.html',
      bankKey: 'subway_casino_bank_v1',
      bestKey: 'subway_cash_best',
      vipKey: 'subway_casino_vip_v1',
      defaultBank: 200,
      bestSuffix: ' ₽',
      bankEl: document.getElementById('bankSubway'),
      bestEl: document.getElementById('bestSubway'),
      statusEl: document.getElementById('statusSubway'),
      tabEl: document.getElementById('tabSubway')
    }
  };

  var TARGET_BANK = 1000;

  var brandHomeBtn = document.getElementById('brandHomeBtn');
  var tabHome = document.getElementById('tabHome');
  var allTabs = document.querySelectorAll('.tab-btn');
  var totalChipsValue = document.getElementById('totalChipsValue');

  var hubView = document.getElementById('hubView');
  var stageView = document.getElementById('stageView');
  var stageControls = document.getElementById('stageControls');
  var gameFrame = document.getElementById('gameFrame');
  var reloadGameBtn = document.getElementById('reloadGameBtn');
  var fullscreenBtn = document.getElementById('fullscreenBtn');
  var openNewTabLink = document.getElementById('openNewTabLink');

  var resetAllBtn = document.getElementById('resetAllBtn');
  var resetModal = document.getElementById('resetModal');
  var confirmResetBtn = document.getElementById('confirmResetBtn');
  var cancelResetBtn = document.getElementById('cancelResetBtn');

  var activeGameId = 'home';

  function readInt(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      var num = parseInt(raw, 10);
      return isNaN(num) || num < 0 ? fallback : num;
    } catch (_) {
      return fallback;
    }
  }

  function readBool(key) {
    try {
      return window.localStorage.getItem(key) === '1';
    } catch (_) {
      return false;
    }
  }

  function writeVal(key, val) {
    try {
      window.localStorage.setItem(key, String(val));
    } catch (_) {
      // Ignore file:// storage restrictions
    }
  }

  function refreshStats() {
    var total = 0;
    var keys = Object.keys(GAMES);
    for (var i = 0; i < keys.length; i++) {
      var g = GAMES[keys[i]];
      var bank = readInt(g.bankKey, g.defaultBank);
      var best = readInt(g.bestKey, 0);
      var isVip = readBool(g.vipKey) || bank >= TARGET_BANK;

      total += bank;
      g.bankEl.textContent = bank + ' / ' + TARGET_BANK + ' 🪙';
      g.bestEl.textContent = String(best) + (g.bestSuffix || '');

      g.statusEl.classList.remove('is-bankrupt', 'is-vip');
      if (bank < 10) {
        g.statusEl.textContent = '💀 Банкрот';
        g.statusEl.classList.add('is-bankrupt');
      } else if (isVip) {
        g.statusEl.textContent = '🏆 Покорено';
        g.statusEl.classList.add('is-vip');
      } else {
        g.statusEl.textContent = 'В игре';
      }
    }
    totalChipsValue.textContent = String(total);
  }

  function focusGameFrame() {
    window.setTimeout(function () {
      try {
        gameFrame.focus();
        if (gameFrame.contentWindow) {
          gameFrame.contentWindow.focus();
        }
      } catch (_) {
        // Ignore cross-origin restrictions under file://
      }
    }, 80);
  }

  function selectView(targetId) {
    activeGameId = targetId;

    for (var i = 0; i < allTabs.length; i++) {
      allTabs[i].classList.toggle('active', allTabs[i].dataset.game === targetId);
    }

    if (targetId === 'home' || !GAMES[targetId]) {
      activeGameId = 'home';
      tabHome.classList.add('active');
      gameFrame.src = 'about:blank';
      stageView.classList.add('hidden');
      stageControls.classList.add('hidden');
      hubView.classList.remove('hidden');
      document.title = 'Мини-игры • Казино Аркада';
      refreshStats();
      return;
    }

    var game = GAMES[targetId];
    hubView.classList.add('hidden');
    stageView.classList.remove('hidden');
    stageControls.classList.remove('hidden');

    var encodedPath = encodeURI(game.path);
    gameFrame.src = encodedPath;
    openNewTabLink.href = encodedPath;
    document.title = game.title + ' — Мини-игры';
    focusGameFrame();
  }

  // Event listeners
  brandHomeBtn.addEventListener('click', function () {
    selectView('home');
  });
  brandHomeBtn.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectView('home');
    }
  });

  for (var t = 0; t < allTabs.length; t++) {
    allTabs[t].addEventListener('click', function () {
      selectView(this.dataset.game || 'home');
    });
  }

  var launchButtons = document.querySelectorAll('.play-btn');
  for (var b = 0; b < launchButtons.length; b++) {
    launchButtons[b].addEventListener('click', function (e) {
      e.stopPropagation();
      selectView(this.dataset.launch);
    });
  }

  var gameCards = document.querySelectorAll('.game-card');
  for (var c = 0; c < gameCards.length; c++) {
    gameCards[c].addEventListener('click', function (e) {
      if (e.target.closest('button, a')) return;
      selectView(this.dataset.launch);
    });
  }

  reloadGameBtn.addEventListener('click', function () {
    if (activeGameId === 'home' || !GAMES[activeGameId]) return;
    gameFrame.src = encodeURI(GAMES[activeGameId].path);
    focusGameFrame();
  });

  fullscreenBtn.addEventListener('click', function () {
    var target = stageView;
    try {
      if (!document.fullscreenElement) {
        if (target.requestFullscreen) target.requestFullscreen();
      } else if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    } catch (_) {
      // Ignore fullscreen denial
    }
  });

  gameFrame.addEventListener('load', function () {
    if (activeGameId !== 'home') {
      focusGameFrame();
    }
  });

  resetAllBtn.addEventListener('click', function () {
    resetModal.classList.remove('hidden');
  });

  cancelResetBtn.addEventListener('click', function () {
    resetModal.classList.add('hidden');
  });

  resetModal.addEventListener('click', function (e) {
    if (e.target === resetModal) {
      resetModal.classList.add('hidden');
    }
  });

  confirmResetBtn.addEventListener('click', function () {
    var keys = Object.keys(GAMES);
    for (var i = 0; i < keys.length; i++) {
      var g = GAMES[keys[i]];
      writeVal(g.bankKey, g.defaultBank);
      writeVal(g.vipKey, '0');
    }
    resetModal.classList.add('hidden');
    refreshStats();
  });

  window.addEventListener('focus', refreshStats);
  window.addEventListener('storage', refreshStats);

  // Periodic stat sync while idle on hub
  window.setInterval(function () {
    if (activeGameId === 'home') {
      refreshStats();
    }
  }, 1500);

  refreshStats();
})();
