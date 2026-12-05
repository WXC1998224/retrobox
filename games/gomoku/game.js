/* 五子棋（人机对战） */
(function () {
  'use strict';
  var N = 15;
  var cv = document.getElementById('cv');
  var turnEl = document.getElementById('turn');
  var over = document.getElementById('over');
  var ovIco = document.getElementById('ovIco');
  var ovTitle = document.getElementById('ovTitle');
  var ovText = document.getElementById('ovText');
  var ovScore = document.getElementById('ovScore');
  var ovNew = document.getElementById('ovNew');
  var ovBtn = document.getElementById('ovBtn');
  var undoBtn = document.getElementById('undo');
  var restartBtn = document.getElementById('restart');

  var ctx, size = 340, pad = 16, cell = 22, dpr = 1;
  var board = [], history = [], overFlag = false, thinking = false, winLine = null;

  var YOU = 1, AI = 2;

  function emptyBoard() {
    var b = [];
    for (var y = 0; y < N; y++) {
      var row = [];
      for (var x = 0; x < N; x++) row.push(0);
      b.push(row);
    }
    return b;
  }

  function inB(x, y) { return x >= 0 && x < N && y >= 0 && y < N; }

  function layout() {
    var r = TG.fitCanvas(cv, 1);
    ctx = r.ctx;
    size = r.w;
    dpr = r.dpr;
    pad = size * 0.045;
    cell = (size - pad * 2) / (N - 1);
    draw();
  }

  function px(x) { return pad + x * cell; }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);

    // 棋盘
    var g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#2b2119');
    g.addColorStop(0.5, '#241c15');
    g.addColorStop(1, '#1b1510');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    // 网格
    ctx.strokeStyle = 'rgba(255, 220, 170, 0.22)';
    ctx.lineWidth = 1;
    for (var i = 0; i < N; i++) {
      ctx.beginPath();
      ctx.moveTo(px(0), px(i));
      ctx.lineTo(px(N - 1), px(i));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px(i), px(0));
      ctx.lineTo(px(i), px(N - 1));
      ctx.stroke();
    }

    // 星位
    [[3, 3], [3, 11], [11, 3], [11, 11], [7, 7]].forEach(function (p) {
      ctx.fillStyle = 'rgba(255, 220, 170, 0.5)';
      ctx.beginPath();
      ctx.arc(px(p[0]), px(p[1]), Math.max(2, cell * 0.09), 0, Math.PI * 2);
      ctx.fill();
    });

    // 棋子
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        if (!board[y][x]) continue;
        stone(x, y, board[y][x], false);
      }
    }

    // 最后一手标记
    if (history.length && !overFlag) {
      var last = history[history.length - 1];
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px(last.x), px(last.y), cell * 0.42, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 胜利连线
    if (winLine) {
      ctx.strokeStyle = 'rgba(255, 77, 109, 0.85)';
      ctx.lineWidth = Math.max(2, cell * 0.12);
      ctx.beginPath();
      ctx.moveTo(px(winLine[0].x), px(winLine[0].y));
      ctx.lineTo(px(winLine[1].x), px(winLine[1].y));
      ctx.stroke();
    }
  }

  function stone(x, y, who, ghost) {
    var cx = px(x), cy = px(y), r = cell * 0.42;
    var grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.15, cx, cy, r);
    if (who === YOU) {
      grad.addColorStop(0, '#5c6570');
      grad.addColorStop(0.5, '#20262d');
      grad.addColorStop(1, '#0b0e12');
    } else {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.7, '#e6eaf0');
      grad.addColorStop(1, '#b9c1cc');
    }
    if (ghost) ctx.globalAlpha = 0.35;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = who === YOU ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function five(x, y, who) {
    var dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (var d = 0; d < 4; d++) {
      var dx = dirs[d][0], dy = dirs[d][1];
      var cnt = 1, a = null, b = null;
      var i = 1;
      while (inB(x + dx * i, y + dy * i) && board[y + dy * i][x + dx * i] === who) { cnt++; i++; }
      a = { x: x + dx * (i - 1), y: y + dy * (i - 1) };
      i = 1;
      while (inB(x - dx * i, y - dy * i) && board[y - dy * i][x - dx * i] === who) { cnt++; i++; }
      b = { x: x - dx * (i - 1), y: y - dy * (i - 1) };
      if (cnt >= 5) return [a, b];
    }
    return null;
  }

  function countLine(x, y, dx, dy, who) {
    var cnt = 1, open = 0;
    var i = 1;
    while (inB(x + dx * i, y + dy * i) && board[y + dy * i][x + dx * i] === who) { cnt++; i++; }
    if (inB(x + dx * i, y + dy * i) && board[y + dy * i][x + dx * i] === 0) open++;
    i = 1;
    while (inB(x - dx * i, y - dy * i) && board[y - dy * i][x - dx * i] === who) { cnt++; i++; }
    if (inB(x - dx * i, y - dy * i) && board[y - dy * i][x - dx * i] === 0) open++;
    return { cnt: cnt, open: open };
  }

  function lineScore(x, y, who) {
    var dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    var total = 0;
    for (var d = 0; d < 4; d++) {
      var r = countLine(x, y, dirs[d][0], dirs[d][1], who);
      var c = r.cnt, o = r.open;
      if (c >= 5) total += 10000000;
      else if (c === 4) total += o === 2 ? 1000000 : (o === 1 ? 12000 : 0);
      else if (c === 3) total += o === 2 ? 42000 : (o === 1 ? 620 : 0);
      else if (c === 2) total += o === 2 ? 860 : (o === 1 ? 70 : 0);
      else total += o === 2 ? 12 : 3;
    }
    return total;
  }

  function candidates() {
    var seen = {};
    var out = [];
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        if (!board[y][x]) continue;
        for (var dy = -2; dy <= 2; dy++) {
          for (var dx = -2; dx <= 2; dx++) {
            var nx = x + dx, ny = y + dy;
            if (!inB(nx, ny) || board[ny][nx]) continue;
            var k = nx + ',' + ny;
            if (seen[k]) continue;
            seen[k] = 1;
            out.push({ x: nx, y: ny });
          }
        }
      }
    }
    return out;
  }

  function aiMove() {
    var list = candidates();
    if (!list.length) return { x: 7, y: 7 };
    var best = null, bestScore = -1;
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var sAi = lineScore(p.x, p.y, AI);
      var sYou = lineScore(p.x, p.y, YOU);
      var score = sAi + sYou * 0.86 + Math.random() * 12;
      // 靠近中心略微加分，避免开局乱走
      score += (7 - Math.abs(p.x - 7) - Math.abs(p.y - 7)) * 0.8;
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  function place(x, y, who) {
    board[y][x] = who;
    history.push({ x: x, y: y, who: who });
  }

  function endGame(winner) {
    overFlag = true;
    thinking = false;
    var isWin = winner === YOU;
    var lines = history.length;
    ovIco.textContent = isWin ? '🏆' : '🙂';
    ovTitle.textContent = isWin ? '你赢了' : '电脑赢了';
    ovText.textContent = isWin ? '一共走了 ' + lines + ' 手，连成五子' : '这局被堵死了，换个开局试试';
    ovScore.hidden = true;
    ovNew.hidden = true;
    ovBtn.textContent = '再来一局';
    turnEl.textContent = isWin ? '你赢了' : '电脑赢了';
    over.hidden = false;
    TG.vibrate(isWin ? [30, 40, 60] : 30);
  }

  function playerTurn(x, y) {
    if (overFlag || thinking) return;
    if (!inB(x, y) || board[y][x]) return;
    place(x, y, YOU);
    TG.vibrate(8);
    var w = five(x, y, YOU);
    draw();
    if (w) { winLine = w; draw(); endGame(YOU); return; }

    thinking = true;
    turnEl.textContent = '思考中';
    setTimeout(function () {
      if (overFlag) { thinking = false; return; }
      var m = aiMove();
      if (!m) { thinking = false; return; }
      place(m.x, m.y, AI);
      draw();
      var w2 = five(m.x, m.y, AI);
      if (w2) { winLine = w2; draw(); endGame(AI); return; }
      thinking = false;
      turnEl.textContent = '轮到你';
    }, 220);
  }

  function coord(e) {
    var rect = cv.getBoundingClientRect();
    var cx = (e.changedTouches ? e.changedTouches[0].clientX : e.clientX) - rect.left;
    var cy = (e.changedTouches ? e.changedTouches[0].clientY : e.clientY) - rect.top;
    var sx = cx * (size / rect.width);
    var sy = cy * (size / rect.height);
    var x = Math.round((sx - pad) / cell);
    var y = Math.round((sy - pad) / cell);
    return { x: x, y: y, dx: Math.abs(sx - px(x)), dy: Math.abs(sy - px(y)) };
  }

  cv.addEventListener('click', function (e) {
    var p = coord(e);
    if (p.dx > cell * 0.55 || p.dy > cell * 0.55) return;
    playerTurn(p.x, p.y);
  });
  cv.addEventListener('touchend', function (e) {
    e.preventDefault();
    var p = coord(e);
    if (p.dx > cell * 0.6 || p.dy > cell * 0.6) return;
    playerTurn(p.x, p.y);
  }, { passive: false });

  function restart() {
    board = emptyBoard();
    history = [];
    overFlag = false;
    thinking = false;
    winLine = null;
    turnEl.textContent = '你先行';
    over.hidden = true;
    draw();
  }

  undoBtn.addEventListener('click', function () {
    if (overFlag || thinking || history.length < 2) return;
    var last = history.pop();
    board[last.y][last.x] = 0;
    var prev = history.pop();
    board[prev.y][prev.x] = 0;
    winLine = null;
    turnEl.textContent = '轮到你';
    draw();
  });

  restartBtn.addEventListener('click', restart);
  ovBtn.addEventListener('click', restart);
  window.addEventListener('resize', function () { layout(); });

  board = emptyBoard();
  layout();
  draw();
})();
