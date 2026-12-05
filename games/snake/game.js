/* 贪吃蛇 */
(function () {
  'use strict';
  var N = 17;                 // 17x17 格
  var cv = document.getElementById('cv');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var over = document.getElementById('over');
  var ovIco = document.getElementById('ovIco');
  var ovTitle = document.getElementById('ovTitle');
  var ovText = document.getElementById('ovText');
  var ovScore = document.getElementById('ovScore');
  var ovNew = document.getElementById('ovNew');
  var ovBtn = document.getElementById('ovBtn');

  var ctx, cell = 20, dpr = 1;
  var snake, dir, pending, food, score, alive, running, stepMs, acc, last, raf;
  var best = TG.getBest() || 0;
  var paused = false;
  bestEl.textContent = best;

  function layout() {
    var r = TG.fitCanvas(cv, 1);
    ctx = r.ctx;
    cell = r.w / N;
    dpr = r.dpr;
    draw();
  }

  function reset() {
    var mid = Math.floor(N / 2);
    snake = [{ x: mid, y: mid }, { x: mid - 1, y: mid }, { x: mid - 2, y: mid }];
    dir = { x: 1, y: 0 };
    pending = null;
    score = 0;
    stepMs = 135;
    acc = 0;
    alive = true;
    running = false;
    paused = false;
    scoreEl.textContent = '0';
    placeFood();
    draw();
  }

  function placeFood() {
    var free = [];
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        var hit = false;
        for (var i = 0; i < snake.length; i++) {
          if (snake[i].x === x && snake[i].y === y) { hit = true; break; }
        }
        if (!hit) free.push({ x: x, y: y });
      }
    }
    food = free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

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

  function draw() {
    if (!ctx) return;
    var w = cell * N;
    ctx.clearRect(0, 0, w + 2, w + 2);

    // 棋盘底
    ctx.fillStyle = '#0c1219';
    roundRect(ctx, 0, 0, w, w, 10);
    ctx.fill();

    // 细网格
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (var i = 1; i < N; i++) {
      ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, w); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(w, i * cell); ctx.stroke();
    }

    // 食物
    if (food) {
      var fx = food.x * cell + cell / 2, fy = food.y * cell + cell / 2;
      var t = (Math.sin(Date.now() / 260) + 1) / 2;
      var rad = cell * (0.26 + t * 0.06);
      var grd = ctx.createRadialGradient(fx, fy, 1, fx, fy, cell * 0.85);
      grd.addColorStop(0, 'rgba(255,120,90,0.55)');
      grd.addColorStop(1, 'rgba(255,120,90,0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(fx, fy, cell * 0.85, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff6b5b';
      ctx.beginPath(); ctx.arc(fx, fy, rad, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(fx - rad * 0.3, fy - rad * 0.35, rad * 0.26, 0, Math.PI * 2); ctx.fill();
    }

    // 蛇身
    for (var s = snake.length - 1; s >= 0; s--) {
      var seg = snake[s];
      var k = 1 - s / Math.max(snake.length, 8);
      var pad = cell * (0.09 + (1 - k) * 0.02);
      ctx.fillStyle = s === 0 ? '#8ef0b3' : 'rgba(64, 205, 128,' + (0.42 + k * 0.5) + ')';
      roundRect(ctx, seg.x * cell + pad, seg.y * cell + pad, cell - pad * 2, cell - pad * 2, cell * 0.3);
      ctx.fill();
    }

    // 蛇眼
    if (snake.length) {
      var head = snake[0];
      var cx = head.x * cell + cell / 2, cy = head.y * cell + cell / 2;
      var ox = dir.x * cell * 0.16, oy = dir.y * cell * 0.16;
      var px = dir.x !== 0 ? 0 : cell * 0.19;
      var py = dir.y !== 0 ? 0 : cell * 0.19;
      ctx.fillStyle = '#0b2418';
      ctx.beginPath(); ctx.arc(cx + ox + px, cy + oy + py, cell * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + ox - px, cy + oy - py, cell * 0.1, 0, Math.PI * 2); ctx.fill();
    }
  }

  function step() {
    if (pending) { dir = pending; pending = null; }
    var head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N) return die();
    for (var i = 0; i < snake.length - 1; i++) {
      if (snake[i].x === head.x && snake[i].y === head.y) return die();
    }

    snake.unshift(head);
    if (food && head.x === food.x && head.y === food.y) {
      score += 10;
      scoreEl.textContent = score;
      stepMs = Math.max(68, stepMs - 3.2);
      placeFood();
      TG.vibrate(10);
    } else {
      snake.pop();
    }
    draw();
  }

  function die() {
    alive = false;
    running = false;
    TG.vibrate([40, 40, 60]);
    var res = TG.submitBest(score, 'high');
    best = res.best;
    bestEl.textContent = best;
    ovIco.textContent = '💀';
    ovTitle.textContent = '撞上了';
    ovText.textContent = '再来一局，这次注意别咬到自己';
    ovScore.hidden = false;
    ovScore.textContent = score;
    ovNew.hidden = !res.isNew;
    ovBtn.textContent = '再来一局';
    over.hidden = false;
    draw();
  }

  function start() {
    reset();
    over.hidden = true;
    running = true;
    last = performance.now();
    acc = 0;
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!running) { last = now; return; }
    var dt = now - last;
    last = now;
    acc += dt;
    if (acc >= stepMs) {
      acc = 0;
      step();
    }
    draw();
  }

  /* 输入 */
  function turn(d) {
    if (!alive) return;
    if (!running && over.hidden === false) return;
    var map = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
    var nd = map[d];
    if (!nd) return;
    if (nd.x === -dir.x && nd.y === -dir.y) return;   // 不能直接反向
    if (nd.x === dir.x && nd.y === dir.y) return;
    pending = nd;
  }

  document.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase();
    if (['arrowup', 'w', 'arrowdown', 's', 'arrowleft', 'a', 'arrowright', 'd'].indexOf(k) > -1) {
      e.preventDefault();
      if (k === 'arrowup' || k === 'w') turn('up');
      else if (k === 'arrowdown' || k === 's') turn('down');
      else if (k === 'arrowleft' || k === 'a') turn('left');
      else turn('right');
      if (!running && alive && !over.hidden) start();
    }
    if (k === ' ' && !running) { if (!over.hidden || !alive) start(); }
  });

  TG.swipe(document.querySelector('.g-stage'), function (d) { turn(d); });

  Array.prototype.forEach.call(document.querySelectorAll('[data-dir]'), function (b) {
    b.addEventListener('click', function () { turn(b.getAttribute('data-dir')); });
  });

  ovBtn.addEventListener('click', function () {
    if (paused) {
      paused = false;
      over.hidden = true;
      running = true;
      last = performance.now();
      acc = 0;
      return;
    }
    start();
  });

  function pause() {
    if (!running) return;
    running = false;
    paused = true;
    ovIco.textContent = '⏸';
    ovTitle.textContent = '已暂停';
    ovText.textContent = '回来接着玩，蛇不会偷偷往前爬';
    ovScore.hidden = true;
    ovNew.hidden = true;
    ovBtn.textContent = '继续';
    over.hidden = false;
  }

  TG.onHide(pause);
  window.addEventListener('resize', function () { layout(); });

  reset();
  layout();
  ovIco.textContent = '🐍';
  ovTitle.textContent = '贪吃蛇';
  ovText.textContent = '吃光点变长，别撞墙、别咬到自己';
  ovBtn.textContent = '开始游戏';
})();
