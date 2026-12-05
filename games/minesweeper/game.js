/* 扫雷 */
(function () {
  'use strict';
  var N = 9, MINES = 10;
  var msEl = document.getElementById('ms');
  var leftEl = document.getElementById('left');
  var timeEl = document.getElementById('time');
  var modeBtn = document.getElementById('mode');
  var restartBtn = document.getElementById('restart');
  var over = document.getElementById('over');
  var ovIco = document.getElementById('ovIco');
  var ovTitle = document.getElementById('ovTitle');
  var ovText = document.getElementById('ovText');
  var ovScore = document.getElementById('ovScore');
  var ovNew = document.getElementById('ovNew');
  var ovBtn = document.getElementById('ovBtn');

  var cells = [], started = false, dead = false, won = false, flags = 0;
  var t0 = 0, tick = null, mode = 'open';

  function idx(x, y) { return y * N + x; }
  function inside(x, y) { return x >= 0 && x < N && y >= 0 && y < N; }

  function fmt(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function build() {
    msEl.innerHTML = '';
    cells = [];
    started = false; dead = false; won = false; flags = 0;
    mode = 'open';
    modeBtn.classList.remove('on');
    leftEl.textContent = MINES;
    timeEl.textContent = '0:00';
    over.hidden = true;
    clearInterval(tick); tick = null;
    t0 = 0;

    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        var b = document.createElement('button');
        b.className = 'cell';
        b.dataset.x = x;
        b.dataset.y = y;
        b.setAttribute('aria-label', '第' + (y + 1) + '行第' + (x + 1) + '列');
        msEl.appendChild(b);
        cells.push({ el: b, x: x, y: y, mine: false, open: false, flag: false, n: 0 });
      }
    }
    layout();
  }

  function layout() {
    var stage = document.querySelector('.g-stage');
    var rect = stage.getBoundingClientRect();
    var side = Math.max(220, Math.min(rect.width - 24, rect.height - 24));
    msEl.style.width = side + 'px';
    msEl.style.height = side + 'px';
    var cs = (side - 8 - 2 * (N - 1)) / N;
    cells.forEach(function (c) {
      c.el.style.fontSize = Math.round(cs * 0.52) + 'px';
    });
  }

  function startTimer() {
    t0 = Date.now();
    clearInterval(tick);
    tick = setInterval(function () {
      timeEl.textContent = fmt(Math.floor((Date.now() - t0) / 1000));
    }, 300);
  }

  function plantMines(sx, sy) {
    var spots = [];
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        if (Math.abs(x - sx) <= 1 && Math.abs(y - sy) <= 1) continue;   // 首点周围留空
        spots.push({ x: x, y: y });
      }
    }
    for (var i = spots.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = spots[i]; spots[i] = spots[j]; spots[j] = t;
    }
    spots.slice(0, MINES).forEach(function (s) {
      cells[idx(s.x, s.y)].mine = true;
    });
    cells.forEach(function (c) {
      var n = 0;
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          if (!inside(c.x + dx, c.y + dy)) continue;
          if (cells[idx(c.x + dx, c.y + dy)].mine) n++;
        }
      }
      c.n = n;
    });
  }

  function paint(c) {
    var el = c.el;
    el.className = 'cell';
    if (c.open) {
      el.classList.add('open');
      if (c.mine) {
        el.classList.add('mine');
        el.textContent = '💣';
      } else {
        el.textContent = c.n ? c.n : '';
        if (c.n) el.classList.add('n' + c.n);
      }
    } else if (c.flag) {
      el.classList.add('flag');
      el.textContent = '🚩';
    } else {
      el.textContent = '';
    }
  }

  function reveal(c) {
    if (c.open || c.flag) return;
    c.open = true;
    paint(c);
    if (c.n === 0 && !c.mine) {
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          if (!inside(c.x + dx, c.y + dy)) continue;
          var nb = cells[idx(c.x + dx, c.y + dy)];
          if (!nb.open && !nb.flag) reveal(nb);
        }
      }
    }
  }

  function tap(c) {
    if (dead || won) return;

    if (mode === 'flag' || c.flag) {
      if (c.open) return;
      c.flag = !c.flag;
      flags += c.flag ? 1 : -1;
      leftEl.textContent = Math.max(0, MINES - flags);
      paint(c);
      TG.vibrate(5);
      return;
    }

    if (!started) {
      started = true;
      plantMines(c.x, c.y);
      startTimer();
    }

    if (c.mine) {
      c.open = true;
      paint(c);
      lose(c);
      return;
    }

    reveal(c);
    checkWin();
  }

  function checkWin() {
    var opened = cells.filter(function (c) { return c.open; }).length;
    if (opened === N * N - MINES) {
      won = true;
      clearInterval(tick);
      var secs = Math.max(1, Math.round((Date.now() - t0) / 1000));
      var res = TG.submitBest(secs, 'low');
      cells.forEach(function (c) {
        if (c.mine && !c.flag) { c.flag = true; paint(c); }
      });
      leftEl.textContent = '0';
      ovIco.textContent = '🏆';
      ovTitle.textContent = '排雷成功';
      ovText.textContent = '用时 ' + fmt(secs) + '（最快纪录 ' + fmt(res.best) + '）';
      ovScore.textContent = fmt(secs);
      ovNew.hidden = !res.isNew;
      ovBtn.textContent = '再来一局';
      over.hidden = false;
      TG.vibrate([20, 40, 60]);
    }
  }

  function lose(hit) {
    dead = true;
    clearInterval(tick);
    hit.el.classList.add('boom');
    cells.forEach(function (c) {
      if (c.mine && !c.open) {
        c.el.classList.add('mine');
        c.el.textContent = '💣';
      } else if (!c.mine && c.flag) {
        c.el.classList.add('wrong');
        c.el.textContent = '✕';
      }
    });
    TG.vibrate([50, 40, 80]);
    ovIco.textContent = '💣';
    ovTitle.textContent = '踩到雷了';
    ovText.textContent = '还剩 ' + cells.filter(function (c) { return !c.open && !c.mine; }).length + ' 个安全格';
    ovScore.textContent = '—';
    ovNew.hidden = true;
    ovBtn.textContent = '再来一局';
    over.hidden = false;
  }

  /* 事件 */
  msEl.addEventListener('click', function (e) {
    var b = e.target.closest('.cell');
    if (!b) return;
    if (b._suppress) { b._suppress = false; return; }
    tap(cells[idx(+b.dataset.x, +b.dataset.y)]);
  });

  msEl.addEventListener('contextmenu', function (e) {
    var b = e.target.closest('.cell');
    if (!b) return;
    e.preventDefault();
    var c = cells[idx(+b.dataset.x, +b.dataset.y)];
    if (c.open) return;
    c.flag = !c.flag;
    flags += c.flag ? 1 : -1;
    leftEl.textContent = Math.max(0, MINES - flags);
    paint(c);
  });

  // 长按插旗
  var pressTimer = null, pressCell = null;
  msEl.addEventListener('touchstart', function (e) {
    var b = e.target.closest('.cell');
    if (!b) return;
    pressCell = b;
    pressTimer = setTimeout(function () {
      var c = cells[idx(+b.dataset.x, +b.dataset.y)];
      if (c.open) return;
      b._suppress = true;
      c.flag = !c.flag;
      flags += c.flag ? 1 : -1;
      leftEl.textContent = Math.max(0, MINES - flags);
      paint(c);
      TG.vibrate(18);
    }, 420);
  }, { passive: true });
  ['touchend', 'touchmove', 'touchcancel'].forEach(function (ev) {
    msEl.addEventListener(ev, function () {
      clearTimeout(pressTimer);
      pressTimer = null;
    }, { passive: true });
  });

  modeBtn.addEventListener('click', function () {
    mode = mode === 'open' ? 'flag' : 'open';
    modeBtn.classList.toggle('on', mode === 'flag');
    TG.vibrate(8);
  });
  restartBtn.addEventListener('click', build);
  ovBtn.addEventListener('click', build);
  window.addEventListener('resize', function () { layout(); });

  build();
  ovIco.textContent = '💣';
  ovTitle.textContent = '踩到雷了';
  ovText.textContent = '再试一次，先推理再动手';
  ovBtn.textContent = '重新开始';
})();
