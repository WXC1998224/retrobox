/* 俄罗斯方块 */
(function () {
  'use strict';
  var COLS = 10, ROWS = 20;
  var cv = document.getElementById('cv');
  var nextCv = document.getElementById('next');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var lvEl = document.getElementById('lv');
  var linesEl = document.getElementById('lines');
  var over = document.getElementById('over');
  var ovIco = document.getElementById('ovIco');
  var ovTitle = document.getElementById('ovTitle');
  var ovText = document.getElementById('ovText');
  var ovScore = document.getElementById('ovScore');
  var ovNew = document.getElementById('ovNew');
  var ovBtn = document.getElementById('ovBtn');

  var SHAPES = {
    I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    J: [[1, 0, 0, 0], [1, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    L: [[0, 0, 1, 0], [1, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    O: [[1, 1, 0, 0], [1, 1, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    S: [[0, 1, 1, 0], [1, 1, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    T: [[0, 1, 0, 0], [1, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    Z: [[1, 1, 0, 0], [0, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]]
  };
  var COLORS = {
    I: '#33c9dc', J: '#5c7cfa', L: '#f59f00', O: '#f5d36b',
    S: '#37b24d', T: '#ae3ec9', Z: '#ff4d6d'
  };
  var KEYS = Object.keys(SHAPES);

  var ctx, nctx, cell = 18, dpr = 1;
  var board = [], cur = null, nextType = null;
  var score = 0, lines = 0, level = 1;
  var dropAcc = 0, last = 0, raf = null;
  var running = false, overFlag = false, paused = false, dead = false;
  var flash = null;
  var best = Number(TG.getBest() || 0);
  bestEl.textContent = best;

  function emptyBoard() {
    var b = [];
    for (var r = 0; r < ROWS; r++) {
      var row = [];
      for (var c = 0; c < COLS; c++) row.push(null);
      b.push(row);
    }
    return b;
  }

  function layout() {
    var stage = document.querySelector('.g-stage');
    var availH = stage.clientHeight - 14;
    var availW = stage.clientWidth - 14;
    cell = Math.max(9, Math.floor(Math.min(availH / ROWS, availW / (COLS + 5.2))));
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.style.width = cell * COLS + 'px';
    cv.style.height = cell * ROWS + 'px';
    cv.width = Math.round(cell * COLS * dpr);
    cv.height = Math.round(cell * ROWS * dpr);
    ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var ns = Math.round(cell * 4);
    nextCv.style.width = ns + 'px';
    nextCv.style.height = ns + 'px';
    nextCv.width = Math.round(ns * dpr);
    nextCv.height = Math.round(ns * dpr);
    nctx = nextCv.getContext('2d');
    nctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ncell = ns / 4;
    draw();
    drawNext();
  }
  var ncell = 18;

  function roundRect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function block(g, px, py, s, color, ghost) {
    if (ghost) {
      g.strokeStyle = color;
      g.globalAlpha = 0.4;
      g.lineWidth = 1.5;
      roundRect(g, px + 1.5, py + 1.5, s - 3, s - 3, s * 0.2);
      g.stroke();
      g.globalAlpha = 1;
      return;
    }
    g.fillStyle = color;
    roundRect(g, px + 0.5, py + 0.5, s - 1, s - 1, s * 0.22);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.26)';
    roundRect(g, px + 1.5, py + 1.5, s - 3, (s - 3) * 0.34, s * 0.16);
    g.fill();
  }

  function draw() {
    if (!ctx) return;
    var w = cell * COLS, h = cell * ROWS;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0a1018';
    ctx.fillRect(0, 0, w, h);

    // 网格
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    for (var c = 1; c < COLS; c++) {
      ctx.beginPath(); ctx.moveTo(c * cell, 0); ctx.lineTo(c * cell, h); ctx.stroke();
    }
    for (var r = 1; r < ROWS; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * cell); ctx.lineTo(w, r * cell); ctx.stroke();
    }

    // 已落方块
    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        var v = board[y][x];
        if (v) block(ctx, x * cell, y * cell, cell, v);
      }
    }

    // 消行闪光
    if (flash) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      flash.forEach(function (ry) { ctx.fillRect(0, ry * cell, w, cell); });
    }

    if (cur) {
      // 幽灵落点
      var gy = ghostY();
      cur.m.forEach(function (row, yy) {
        row.forEach(function (v, xx) {
          if (!v) return;
          var py = (gy + yy) * cell, px = (cur.x + xx) * cell;
          if (gy + yy >= 0) block(ctx, px, py, cell, COLORS[cur.type], true);
        });
      });
      // 当前方块
      cur.m.forEach(function (row, yy) {
        row.forEach(function (v, xx) {
          if (!v) return;
          var py = (cur.y + yy) * cell, px = (cur.x + xx) * cell;
          if (cur.y + yy >= 0) block(ctx, px, py, cell, COLORS[cur.type]);
        });
      });
    }
  }

  function drawNext() {
    if (!nctx) return;
    nctx.clearRect(0, 0, ncell * 4, ncell * 4);
    if (!nextType) return;
    var m = SHAPES[nextType];
    var minX = 9, maxX = -1, minY = 9, maxY = -1;
    m.forEach(function (row, y) {
      row.forEach(function (v, x) {
        if (!v) return;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      });
    });
    var bw = maxX - minX + 1, bh = maxY - minY + 1;
    var ox = (4 - bw) / 2 - minX, oy = (4 - bh) / 2 - minY;
    m.forEach(function (row, y) {
      row.forEach(function (v, x) {
        if (!v) return;
        block(nctx, (x + ox) * ncell, (y + oy) * ncell, ncell, COLORS[nextType]);
      });
    });
  }

  function spawn() {
    var t = nextType || KEYS[Math.floor(Math.random() * KEYS.length)];
    nextType = KEYS[Math.floor(Math.random() * KEYS.length)];
    cur = { type: t, m: SHAPES[t].map(function (r) { return r.slice(); }), x: 3, y: 0 };
    drawNext();
    if (collide(cur.m, cur.x, cur.y)) {
      endGame();
      return false;
    }
    return true;
  }

  function collide(m, px, py) {
    for (var y = 0; y < 4; y++) {
      for (var x = 0; x < 4; x++) {
        if (!m[y][x]) continue;
        var bx = px + x, by = py + y;
        if (bx < 0 || bx >= COLS || by >= ROWS) return true;
        if (by >= 0 && board[by][bx]) return true;
      }
    }
    return false;
  }

  function ghostY() {
    var gy = cur.y;
    while (!collide(cur.m, cur.x, gy + 1)) gy++;
    return gy;
  }

  function rot(m) {
    var r = [];
    for (var y = 0; y < 4; y++) {
      var row = [];
      for (var x = 0; x < 4; x++) row.push(m[3 - x][y]);
      r.push(row);
    }
    return r;
  }

  function rotate() {
    if (!cur) return;
    var m = rot(cur.m);
    var kicks = [0, -1, 1, -2, 2];
    for (var i = 0; i < kicks.length; i++) {
      if (!collide(m, cur.x + kicks[i], cur.y)) {
        cur.m = m;
        cur.x += kicks[i];
        TG.vibrate(8);
        draw();
        return;
      }
    }
  }

  function moveX(d) {
    if (!cur) return;
    if (!collide(cur.m, cur.x + d, cur.y)) { cur.x += d; draw(); }
  }

  function softDrop() {
    if (!cur) return;
    if (!collide(cur.m, cur.x, cur.y + 1)) {
      cur.y++;
      score += 1;
      scoreEl.textContent = score;
    } else {
      lock();
    }
    draw();
  }

  function hardDrop() {
    if (!cur) return;
    var gy = ghostY();
    score += (gy - cur.y) * 2;
    cur.y = gy;
    scoreEl.textContent = score;
    lock();
    draw();
  }

  function lock() {
    cur.m.forEach(function (row, y) {
      row.forEach(function (v, x) {
        if (!v) return;
        var by = cur.y + y, bx = cur.x + x;
        if (by >= 0) board[by][bx] = COLORS[cur.type];
      });
    });
    clearLines();
    if (running) spawn();
    draw();
  }

  function clearLines() {
    var full = [];
    for (var y = ROWS - 1; y >= 0; y--) {
      var ok = true;
      for (var x = 0; x < COLS; x++) if (!board[y][x]) { ok = false; break; }
      if (ok) full.push(y);
    }
    if (!full.length) return;
    var add = [0, 100, 300, 500, 800][full.length] || 800;
    score += add * level;
    scoreEl.textContent = score;
    lines += full.length;
    linesEl.textContent = lines;
    level = Math.floor(lines / 10) + 1;
    lvEl.textContent = level;
    full.sort(function (a, b) { return a - b; });
    full.forEach(function (y) { board.splice(y, 1); board.unshift(new Array(COLS).fill(null)); });
    TG.vibrate(full.length >= 3 ? [20, 30, 40] : 15);
    draw();
  }

  function dropMs() {
    return Math.max(90, 780 - (level - 1) * 62);
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!running) { last = now; return; }
    var dt = now - last;
    last = now;
    dropAcc += dt;
    if (dropAcc >= dropMs()) {
      dropAcc = 0;
      if (cur && !collide(cur.m, cur.x, cur.y + 1)) {
        cur.y++;
        draw();
      } else if (cur) {
        lock();
      }
    }
  }

  function reset() {
    board = emptyBoard();
    score = 0; lines = 0; level = 1;
    scoreEl.textContent = '0';
    linesEl.textContent = '0';
    lvEl.textContent = '1';
    dead = false; overFlag = false; paused = false;
    nextType = null;
    cur = null;
    spawn();
    draw();
  }

  function start() {
    reset();
    over.hidden = true;
    running = true;
    dropAcc = 0;
    last = performance.now();
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function endGame() {
    running = false;
    dead = true;
    var res = TG.submitBest(score, 'high');
    best = res.best;
    bestEl.textContent = best;
    ovIco.textContent = '🧱';
    ovTitle.textContent = '堆到顶了';
    ovText.textContent = '消行得分 ' + score + '，再来一局？';
    ovScore.hidden = false;
    ovScore.textContent = score;
    ovNew.hidden = !res.isNew;
    ovBtn.textContent = '再来一局';
    over.hidden = false;
    TG.vibrate([40, 50, 40]);
  }

  function pause() {
    if (!running) return;
    running = false;
    paused = true;
    ovIco.textContent = '⏸';
    ovTitle.textContent = '已暂停';
    ovText.textContent = '当前 ' + score + ' 分，第 ' + level + ' 关';
    ovScore.hidden = true;
    ovNew.hidden = true;
    ovBtn.textContent = '继续';
    over.hidden = false;
  }

  function act(a) {
    if (!running) return;
    if (a === 'left') moveX(-1);
    else if (a === 'right') moveX(1);
    else if (a === 'rotate') rotate();
    else if (a === 'soft') softDrop();
  }

  document.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === ' ') { e.preventDefault(); if (running) hardDrop(); else if (over.hidden === false || dead) start(); return; }
    if (!running) {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(k) > -1) { e.preventDefault(); start(); }
      return;
    }
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); moveX(-1); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); moveX(1); }
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); rotate(); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); softDrop(); }
  });

  TG.swipe(document.querySelector('.g-stage'), function (d) {
    if (d === 'left') moveX(-1);
    else if (d === 'right') moveX(1);
    else if (d === 'up') rotate();
    else if (d === 'down') softDrop();
  });
  cv.addEventListener('click', function () { if (running) rotate(); });

  Array.prototype.forEach.call(document.querySelectorAll('[data-act]'), function (b) {
    b.addEventListener('click', function () { act(b.getAttribute('data-act')); });
  });

  ovBtn.addEventListener('click', function () {
    if (paused) {
      paused = false;
      over.hidden = true;
      running = true;
      last = performance.now();
      dropAcc = 0;
      return;
    }
    start();
  });

  TG.onHide(pause);
  window.addEventListener('resize', function () { layout(); });

  board = emptyBoard();
  cur = { type: 'T', m: SHAPES.T, x: 3, y: 0 };
  layout();
  board = emptyBoard();
  cur = null;
  draw();
  ovIco.textContent = '🧱';
  ovTitle.textContent = '俄罗斯方块';
  ovText.textContent = '← → 移动，↑ 旋转，↓ 加速，空格直落';
  ovBtn.textContent = '开始游戏';
})();
