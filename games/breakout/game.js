/* 打砖块 */
(function () {
  'use strict';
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

  var ctx, W = 320, H = 480;
  var paddle, ball, bricks, lives, score, level, running, stuck, overFlag, paused, raf, last;
  var keys = { left: false, right: false };
  var best = Number(TG.getBest() || 0);
  var COLS = 7, ROWS = 5;
  var BRICK_COLORS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#51cf66', '#4dabf7'];

  bestEl.textContent = best;

  function layout() {
    var r = TG.fitCanvas(cv, 0.72);
    ctx = r.ctx;
    var oldW = W, oldH = H;
    W = r.w; H = r.h;
    if (paddle && oldW && oldH) {
      paddle.w = Math.max(60, W * 0.2);
      paddle.x = Math.min(paddle.x * (W / oldW), W - paddle.w);
      paddle.y = H - Math.max(28, H * 0.06);
      if (stuck) { ball.x = paddle.x + paddle.w / 2; ball.y = paddle.y - ball.r - 1; }
    }
    buildLevel(true);
    draw();
  }

  function buildLevel(keep) {
    bricks = [];
    var padX = Math.max(6, W * 0.03);
    var top = Math.max(18, H * 0.06);
    var gap = Math.max(3, W * 0.012);
    var bw = (W - padX * 2 - gap * (COLS - 1)) / COLS;
    var bh = Math.max(12, H * 0.038);
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        bricks.push({
          x: padX + c * (bw + gap),
          y: top + r * (bh + gap * 0.7),
          w: bw,
          h: bh,
          c: BRICK_COLORS[r % BRICK_COLORS.length],
          alive: true,
          hp: 1
        });
      }
    }
    paddle = paddle || { x: 0, y: 0, w: 70, h: 10, vx: 0 };
    paddle.w = Math.max(60, W * 0.2);
    paddle.h = Math.max(9, H * 0.022);
    paddle.y = H - Math.max(28, H * 0.06);
    if (!paddle.x) paddle.x = (W - paddle.w) / 2;
    paddle.x = Math.max(0, Math.min(paddle.x, W - paddle.w));
    resetBall();
  }

  function resetBall() {
    var speed = 260 + (level - 1) * 26;
    ball = {
      x: paddle.x + paddle.w / 2,
      y: paddle.y - 10,
      r: Math.max(5, W * 0.017),
      vx: 0,
      vy: 0,
      speed: speed
    };
    stuck = true;
  }

  function launch() {
    if (!running || !stuck) return;
    stuck = false;
    var sp = ball.speed;
    var dir = Math.random() < 0.5 ? -1 : 1;
    var ang = (32 + Math.random() * 26) * Math.PI / 180;   // 偏离竖直方向 32~58 度
    ball.vx = dir * Math.sin(ang) * sp;
    ball.vy = -Math.cos(ang) * sp;
  }

  function start() {
    score = 0;
    lives = 3;
    level = 1;
    overFlag = false;
    paused = false;
    scoreEl.textContent = '0';
    paddle = null;
    buildLevel();
    over.hidden = true;
    running = true;
    last = performance.now();
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function updateHud() {
    scoreEl.textContent = score;
  }

  function step(dt) {
    // 挡板键盘控制
    var kv = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (kv) paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x + kv * W * 1.35 * dt));

    if (stuck) {
      ball.x = paddle.x + paddle.w / 2;
      ball.y = paddle.y - ball.r - 1;
      return;
    }

    // 分步推进，避免穿透
    var steps = Math.max(1, Math.ceil((Math.abs(ball.vx) + Math.abs(ball.vy)) * dt / (ball.r * 1.2)));
    var sdt = dt / steps;
    for (var s = 0; s < steps; s++) {
      ball.x += ball.vx * sdt;
      ball.y += ball.vy * sdt;

      if (ball.x - ball.r < 0) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
      if (ball.x + ball.r > W) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); }
      if (ball.y - ball.r < 0) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); }

      // 挡板
      if (ball.vy > 0 && ball.y + ball.r >= paddle.y && ball.y - ball.r <= paddle.y + paddle.h &&
          ball.x >= paddle.x - ball.r && ball.x <= paddle.x + paddle.w + ball.r) {
        var rel = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
        rel = Math.max(-1, Math.min(1, rel));
        var ang = rel * 1.05;                      // ±60 度
        var sp = Math.hypot(ball.vx, ball.vy);
        sp = Math.min(sp * 1.012, ball.speed * 1.45);
        ball.vx = Math.sin(ang) * sp;
        ball.vy = -Math.cos(ang) * sp;
        ball.y = paddle.y - ball.r - 0.5;
        TG.vibrate(6);
      }

      // 砖块
      for (var i = 0; i < bricks.length; i++) {
        var b = bricks[i];
        if (!b.alive) continue;
        if (ball.x + ball.r > b.x && ball.x - ball.r < b.x + b.w &&
            ball.y + ball.r > b.y && ball.y - ball.r < b.y + b.h) {
          // 判断从哪一侧撞入
          var overlapL = (ball.x + ball.r) - b.x;
          var overlapR = (b.x + b.w) - (ball.x - ball.r);
          var overlapT = (ball.y + ball.r) - b.y;
          var overlapB = (b.y + b.h) - (ball.y - ball.r);
          var minO = Math.min(overlapL, overlapR, overlapT, overlapB);
          if (minO === overlapT) { ball.y = b.y - ball.r; ball.vy = -Math.abs(ball.vy); }
          else if (minO === overlapB) { ball.y = b.y + b.h + ball.r; ball.vy = Math.abs(ball.vy); }
          else if (minO === overlapL) { ball.x = b.x - ball.r; ball.vx = -Math.abs(ball.vx); }
          else { ball.x = b.x + b.w + ball.r; ball.vx = Math.abs(ball.vx); }
          b.alive = false;
          score += 10;
          updateHud();
          TG.vibrate(4);
          break;
        }
      }

      // 掉落
      if (ball.y - ball.r > H) {
        lives--;
        if (lives <= 0) { endGame(); return; }
        resetBall();
        TG.vibrate([30, 40, 30]);
        return;
      }
    }

    // 过关
    var left = bricks.filter(function (b) { return b.alive; }).length;
    if (!left) {
      level++;
      score += 100;
      updateHud();
      buildLevel();
      TG.vibrate([15, 30, 15]);
    }
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0c1420');
    g.addColorStop(1, '#080b12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 砖块
    bricks.forEach(function (b) {
      if (!b.alive) return;
      ctx.fillStyle = b.c;
      roundRect(b.x, b.y, b.w, b.h, Math.min(5, b.h / 3));
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      roundRect(b.x + 1.5, b.y + 1.5, b.w - 3, b.h * 0.32, Math.min(4, b.h / 4));
      ctx.fill();
    });

    // 挡板
    ctx.fillStyle = '#e8eefb';
    roundRect(paddle.x, paddle.y, paddle.w, paddle.h, paddle.h / 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,194,71,0.9)';
    roundRect(paddle.x + paddle.w * 0.18, paddle.y + paddle.h * 0.22, paddle.w * 0.64, paddle.h * 0.4, paddle.h * 0.2);
    ctx.fill();

    // 球
    if (ball) {
      var glow = ctx.createRadialGradient(ball.x, ball.y, 1, ball.x, ball.y, ball.r * 3.4);
      glow.addColorStop(0, 'rgba(120,210,255,0.55)');
      glow.addColorStop(1, 'rgba(120,210,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r * 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dff4ff';
      ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
    }

    // 生命 & 关卡
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('LV ' + level, 8, H - 16);
    for (var i = 0; i < lives; i++) {
      ctx.beginPath();
      ctx.arc(W - 10 - i * 13, H - 11, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,107,107,0.9)';
      ctx.fill();
    }

    if (stuck && running) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = '500 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('点击发射', W / 2, paddle.y - 40);
      ctx.textAlign = 'left';
    }
  }

  function roundRect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (running && !overFlag) step(dt);
    draw();
  }

  function endGame() {
    running = false;
    overFlag = true;
    var res = TG.submitBest(score, 'high');
    best = res.best;
    bestEl.textContent = best;
    ovIco.textContent = '💥';
    ovTitle.textContent = '球掉光了';
    ovText.textContent = '坚持到第 ' + level + ' 关';
    ovScore.hidden = false;
    ovScore.textContent = score;
    ovNew.hidden = !res.isNew;
    ovBtn.textContent = '再来一局';
    over.hidden = false;
  }

  function pause() {
    if (!running) return;
    running = false;
    paused = true;
    ovIco.textContent = '⏸';
    ovTitle.textContent = '已暂停';
    ovText.textContent = '当前 ' + score + ' 分';
    ovScore.hidden = true;
    ovNew.hidden = true;
    ovBtn.textContent = '继续';
    over.hidden = false;
  }

  // 指针控制
  function pointerX(e) {
    var rect = cv.getBoundingClientRect();
    var x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    return x * (W / rect.width);
  }
  function onMove(e) {
    if (!running) return;
    var x = pointerX(e);
    paddle.x = Math.max(0, Math.min(W - paddle.w, x - paddle.w / 2));
    if (e.cancelable) e.preventDefault();
  }
  cv.addEventListener('mousemove', onMove);
  cv.addEventListener('touchmove', onMove, { passive: false });
  cv.addEventListener('touchstart', function (e) { onMove(e); launch(); }, { passive: false });
  cv.addEventListener('mousedown', function () { launch(); });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'a') { keys.left = true; e.preventDefault(); }
    if (e.key === 'ArrowRight' || e.key === 'd') { keys.right = true; e.preventDefault(); }
    if (e.key === ' ') { e.preventDefault(); stuck ? launch() : (running ? null : start()); }
  });
  document.addEventListener('keyup', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-act]'), function (b) {
    var a = b.getAttribute('data-act');
    if (a === 'launch') { b.addEventListener('click', launch); return; }
    var on = function () {
      keys[a === 'left' ? 'left' : 'right'] = true;
      if (running) {
        var d = a === 'left' ? -1 : 1;
        paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x + d * W * 0.09));
      }
    };
    b.addEventListener('touchstart', function (e) { e.preventDefault(); on(); }, { passive: false });
    b.addEventListener('mousedown', on);
  });

  ovBtn.addEventListener('click', function () {
    if (paused) {
      paused = false;
      over.hidden = true;
      running = true;
      last = performance.now();
      return;
    }
    start();
  });

  TG.onHide(pause);
  window.addEventListener('resize', function () { layout(); });

  paddle = { x: 0, y: 0, w: 70, h: 10, vx: 0 };
  level = 1;
  lives = 3;
  score = 0;
  running = false; overFlag = false; paused = false;
  layout();
  draw();
})();
