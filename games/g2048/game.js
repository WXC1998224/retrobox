/* 2048 */
(function () {
  'use strict';
  var N = 4, GAP = 8;
  var boardEl = document.getElementById('board');
  var tilesEl = document.getElementById('tiles');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var over = document.getElementById('over');
  var ovIco = document.getElementById('ovIco');
  var ovTitle = document.getElementById('ovTitle');
  var ovText = document.getElementById('ovText');
  var ovScore = document.getElementById('ovScore');
  var ovNew = document.getElementById('ovNew');
  var ovBtn = document.getElementById('ovBtn');
  var restartBtn = document.getElementById('restart');

  var grid, tiles, score, best, overFlag, won, busy, seq;
  var cell = 60;

  best = Number(TG.getBest() || 0);
  bestEl.textContent = best;

  function layout() {
    var stage = boardEl.parentElement;
    var rect = stage.getBoundingClientRect();
    var side = Math.max(200, Math.min(rect.width - 20, rect.height - 20));
    boardEl.style.width = side + 'px';
    boardEl.style.height = side + 'px';
    cell = (side - GAP * (N + 1)) / N;
    boardEl.style.setProperty('--gap', GAP + 'px');
    boardEl.style.setProperty('--cell', cell + 'px');
    redrawAll();
  }

  function emptyGrid() {
    var g = [];
    for (var r = 0; r < N; r++) { g.push([null, null, null, null]); }
    return g;
  }

  function xy(r, c) {
    return { x: c * (cell + GAP), y: r * (cell + GAP) };
  }

  function setPos(t, r, c, animate) {
    var p = xy(r, c);
    t.el.style.transition = animate ? 'transform .11s ease, background .12s ease, color .12s ease' : 'none';
    t.el.style.setProperty('--x', p.x + 'px');
    t.el.style.setProperty('--y', p.y + 'px');
    t.el.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)';
  }

  function paint(t) {
    t.el.setAttribute('data-v', t.v);
    t.el.textContent = t.v;
    var len = String(t.v).length;
    t.el.style.fontSize = Math.round(cell * (len > 3 ? 0.3 : len > 2 ? 0.36 : 0.44)) + 'px';
  }

  function addTile(r, c, v, isNew) {
    var el = document.createElement('div');
    el.className = 'tile' + (isNew ? ' pop' : '');
    var t = { id: seq++, r: r, c: c, v: v, el: el };
    paint(t);
    setPos(t, r, c, false);
    tilesEl.appendChild(el);
    grid[r][c] = t;
    tiles.push(t);
    return t;
  }

  function redrawAll() {
    tiles.forEach(function (t) {
      setPos(t, t.r, t.c, false);
      paint(t);
    });
  }

  function newGame() {
    tilesEl.innerHTML = '';
    grid = emptyGrid();
    tiles = [];
    score = 0;
    overFlag = false;
    won = false;
    busy = false;
    seq = 1;
    scoreEl.textContent = '0';
    over.hidden = true;
    spawn(true);
    spawn(true);
  }

  function empties() {
    var out = [];
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (!grid[r][c]) out.push({ r: r, c: c });
    return out;
  }

  function spawn(pop) {
    var e = empties();
    if (!e.length) return;
    var p = e[Math.floor(Math.random() * e.length)];
    addTile(p.r, p.c, Math.random() < 0.9 ? 2 : 4, pop !== false);
  }

  var VEC = { left: { r: 0, c: -1 }, right: { r: 0, c: 1 }, up: { r: -1, c: 0 }, down: { r: 1, c: 0 } };

  function move(dir) {
    if (overFlag || busy) return;
    var vec = VEC[dir];
    var rows = [0, 1, 2, 3], cols = [0, 1, 2, 3];
    if (vec.r === 1) rows = rows.slice().reverse();
    if (vec.c === 1) cols = cols.slice().reverse();

    var moved = false, gained = 0, deaths = [];
    tiles.forEach(function (t) { t.merged = false; t.dead = false; });

    rows.forEach(function (r) {
      cols.forEach(function (c) {
        var t = grid[r] && grid[r][c];
        if (!t) return;
        while (true) {
          var tr = t.r + vec.r, tc = t.c + vec.c;
          if (tr < 0 || tr >= N || tc < 0 || tc >= N) break;
          var occ = grid[tr][tc];
          if (!occ) {
            grid[t.r][t.c] = null;
            t.r = tr; t.c = tc;
            grid[tr][tc] = t;
            moved = true;
            continue;
          }
          if (occ.v === t.v && !occ.merged) {
            grid[t.r][t.c] = null;
            occ.v = occ.v * 2;
            occ.merged = true;
            gained += occ.v;
            t.dead = true;
            t.to = { r: occ.r, c: occ.c };
            deaths.push(t);
            moved = true;
          }
          break;
        }
      });
    });

    if (!moved) {
      if (!canMove()) gameOver();
      return;
    }

    busy = true;
    tiles.forEach(function (t) {
      if (t.dead) {
        t.el.classList.add('dead');
        setPos(t, t.to.r, t.to.c, true);
      } else {
        setPos(t, t.r, t.c, true);
      }
    });

    if (gained) {
      score += gained;
      scoreEl.textContent = score;
    }

    setTimeout(function () {
      deaths.forEach(function (t) {
        if (t.el.parentNode) t.el.parentNode.removeChild(t.el);
        tiles = tiles.filter(function (x) { return x !== t; });
      });
      tiles.forEach(function (t) {
        if (t.merged) {
          t.merged = false;
          paint(t);
          t.el.classList.add('merge');
          setTimeout(function () { t.el.classList.remove('merge'); }, 200);
          if (t.v === 2048 && !won) {
            won = true;
            finish(true);
          }
        }
      });
      spawn(true);
      busy = false;
      if (!canMove()) gameOver();
    }, 115);
  }

  function canMove() {
    for (var r = 0; r < N; r++) {
      for (var c = 0; c < N; c++) {
        var t = grid[r][c];
        if (!t) return true;
        if (c < N - 1 && grid[r][c + 1] && grid[r][c + 1].v === t.v) return true;
        if (r < N - 1 && grid[r + 1][c] && grid[r + 1][c].v === t.v) return true;
      }
    }
    return false;
  }

  function finish(isWin) {
    var res = TG.submitBest(score, 'high');
    best = res.best;
    bestEl.textContent = best;
    ovIco.textContent = isWin ? '🎉' : '😵';
    ovTitle.textContent = isWin ? '达成 2048' : '动不了了';
    ovText.textContent = isWin ? '点继续还能往 4096 冲' : '格子塞满了，换个思路再来';
    ovScore.textContent = score;
    ovNew.hidden = !res.isNew;
    ovBtn.textContent = isWin ? '继续挑战' : '再来一局';
    over.hidden = false;
    overFlag = !isWin;
  }

  function gameOver() {
    overFlag = true;
    finish(false);
  }

  ovBtn.addEventListener('click', function () {
    if (over.hidden === false && overFlag === false) {
      over.hidden = true;   // 通关后继续
      return;
    }
    newGame();
  });

  restartBtn.addEventListener('click', newGame);

  document.addEventListener('keydown', function (e) {
    var k = e.key;
    var map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    var d = map[k] || (k.length === 1 ? map[k.toLowerCase()] : null);
    if (d) { e.preventDefault(); move(d); }
  });

  TG.swipe(document.querySelector('.g-stage'), move);
  Array.prototype.forEach.call(document.querySelectorAll('[data-dir]'), function (b) {
    b.addEventListener('click', function () { move(b.getAttribute('data-dir')); });
  });

  window.addEventListener('resize', layout);

  newGame();
  layout();
})();
