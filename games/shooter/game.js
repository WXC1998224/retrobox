/* 星际射击 */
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

  var ctx, W = 360, H = 560;
  var player, bullets, foes, foeBullets, particles, stars;
  var score, lives, level, spawnMs, spawnT, fireT, targetX;
  var running, overFlag, paused, raf, last, invuln;
  var keys = { left: false, right: false };
  var best = Number(TG.getBest() || 0);
  bestEl.textContent = best;

  var TYPES = {
    grunt: { hp: 1, r: 13, score: 10, color: '#ff8787', speed: 1 },
    fast: { hp: 1, r: 10, score: 20, color: '#ffd43b', speed: 1.75 },
    gunner: { hp: 2, r: 16, score: 30, color: '#b197fc', speed: 0.72 }
  };

  function layout() {
    var r = TG.fitCanvas(cv);
    ctx = r.ctx;
    W = r.w; H = r.h;
    initStars();
    if (player) {
      player.y = H - Math.max(38, H * 0.11);
      player.x = Math.min(player.x, W - 20);
    }
    draw();
  }

  function initStars() {
    stars = [];
    for (var i = 0; i < 70; i++) {
      stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.6 + 0.4, v: 14 + Math.random() * 46 });
    }
  }

  function newGame() {
    score = 0;
    lives = 3;
    level = 1;
    bullets = [];
    foes = [];
    foeBullets = [];
    particles = [];
    spawnT = 0;
    fireT = 0;
    spawnMs = 900;
    invuln = 0;
    overFlag = false;
    paused = false;
    player = { x: W / 2, y: H - Math.max(38, H * 0.11), r: 12, hit: 0 };
    targetX = player.x;
    scoreEl.textContent = '0';
    over.hidden = true;
    running = true;
    last = performance.now();
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function boom(x, y, color, n) {
    for (var i = 0; i < (n || 10); i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 30 + Math.random() * 150;
      particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.5 + Math.random() * 0.35, max: 0.85,
        color: color, r: 1.4 + Math.random() * 2
      });
    }
  }

  function spawn() {
    var roll = Math.random();
    var type = roll < 0.55 ? 'grunt' : roll < 0.8 ? 'fast' : 'gunner';
    if (level < 2 && type === 'gunner') type = 'grunt';
    var t = TYPES[type];
    var r = t.r;
    foes.push({
      type: type,
      x: r + Math.random() * (W - r * 2),
      y: -r - 6,
      r: r,
      hp: t.hp + (level > 4 && type === 'gunner' ? 1 : 0),
      vy: (t.speed * (62 + level * 7)),
      vx: (Math.random() < 0.5 ? -1 : 1) * (type === 'fast' ? 68 : 24),
      t: 0,
      cool: 0.8 + Math.random() * 1.2,
      phase: Math.random() * 6.28,
      color: t.color,
      score: t.score
    });
  }

  function update(dt) {
    // 关卡
    level = Math.floor(score / 260) + 1;
    spawnMs = Math.max(300, 900 - level * 52);

    // 星空
    stars.forEach(function (s) {
      s.y += s.v * dt;
      if (s.y > H) { s.y = -2; s.x = Math.random() * W; }
    });

    // 玩家
    var kv = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (kv) targetX = Math.max(16, Math.min(W - 16, (targetX || player.x) + kv * W * 1.5 * dt));
    var lerp = 1 - Math.pow(0.0009, dt);
    player.x += (targetX - player.x) * lerp;
    player.x = Math.max(14, Math.min(W - 14, player.x));
    if (invuln > 0) invuln -= dt;

    // 自动开火
    fireT += dt;
    var cd = Math.max(0.085, 0.24 - level * 0.012);
    if (fireT >= cd) {
      fireT = 0;
      bullets.push({ x: player.x, y: player.y - 14, vx: 0, vy: -(H * 1.25) });
      if (score > 1200) {
        bullets.push({ x: player.x - 8, y: player.y - 8, vx: -40, vy: -(H * 1.15) });
        bullets.push({ x: player.x + 8, y: player.y - 8, vx: 40, vy: -(H * 1.15) });
      }
    }

    // 生成敌人
    spawnT += dt;
    if (spawnT >= spawnMs / 1000) { spawnT = 0; spawn(); }

    // 子弹
    bullets = bullets.filter(function (b) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      return b.y > -20;
    });

    // 敌人
    for (var i = foes.length - 1; i >= 0; i--) {
      var f = foes[i];
      f.t += dt;
      f.y += f.vy * dt;
      f.x += Math.sin(f.t * 1.6 + f.phase) * (f.type === 'fast' ? 120 : 46) * dt;
      if (f.type !== 'grunt') f.x += f.vx * dt * 0.35;
      if (f.x < f.r) { f.x = f.r; f.vx = Math.abs(f.vx); }
      if (f.x > W - f.r) { f.x = W - f.r; f.vx = -Math.abs(f.vx); }

      // 敌弹
      if (f.type === 'gunner') {
        f.cool -= dt;
        if (f.cool <= 0 && f.y > 0) {
          f.cool = Math.max(0.85, 1.9 - level * 0.08);
          var ang = Math.atan2(player.y - f.y, player.x - f.x);
          var sp = H * 0.34;
          foeBullets.push({ x: f.x, y: f.y + f.r, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: 3.4 });
        }
      }

      // 冲出屏幕
      if (f.y - f.r > H + 10) { foes.splice(i, 1); continue; }

      // 撞玩家
      if (invuln <= 0 && Math.hypot(f.x - player.x, f.y - player.y) < f.r + player.r * 0.8) {
        boom(f.x, f.y, f.color, 14);
        foes.splice(i, 1);
        hitPlayer();
        continue;
      }

      // 被子弹击中
      for (var b = bullets.length - 1; b >= 0; b--) {
        if (Math.hypot(bullets[b].x - f.x, bullets[b].y - f.y) < f.r + 3) {
          bullets.splice(b, 1);
          f.hp--;
          if (f.hp <= 0) {
            boom(f.x, f.y, f.color, 12);
            score += f.score;
            scoreEl.textContent = score;
            foes.splice(i, 1);
            TG.vibrate(8);
          } else {
            boom(f.x, f.y, '#ffffff', 4);
          }
          break;
        }
      }
    }

    // 敌弹
    for (var k = foeBullets.length - 1; k >= 0; k--) {
      var eb = foeBullets[k];
      eb.x += eb.vx * dt; eb.y += eb.vy * dt;
      if (eb.y > H + 20 || eb.x < -20 || eb.x > W + 20) { foeBullets.splice(k, 1); continue; }
      if (invuln <= 0 && Math.hypot(eb.x - player.x, eb.y - player.y) < eb.r + player.r * 0.7) {
        foeBullets.splice(k, 1);
        boom(eb.x, eb.y, '#ffd43b', 8);
        hitPlayer();
      }
    }

    // 粒子
    particles = particles.filter(function (p) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.97; p.vy *= 0.97;
      p.life -= dt;
      return p.life > 0;
    });

    if (lives <= 0) endGame();
  }

  function hitPlayer() {
    lives--;
    invuln = 1.6;
    TG.vibrate([40, 50, 40]);
    boom(player.x, player.y, '#4dabf7', 18);
  }

  function draw() {
    if (!ctx) return;
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#080c1f');
    g.addColorStop(0.55, '#0a1029');
    g.addColorStop(1, '#05070f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 星空
    stars.forEach(function (s) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.18 + s.s * 0.35) + ')';
      ctx.fillRect(s.x, s.y, s.s, s.s * 2.6);
    });

    // 子弹
    bullets.forEach(function (b) {
      ctx.fillStyle = 'rgba(120,230,255,0.9)';
      ctx.fillRect(b.x - 1.4, b.y - 8, 2.8, 11);
    });

    // 敌弹
    foeBullets.forEach(function (b) {
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,212,59,0.25)';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 2.2, 0, Math.PI * 2); ctx.fill();
    });

    // 敌人
    foes.forEach(function (f) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.beginPath();
      if (f.type === 'gunner') {
        for (var i = 0; i < 6; i++) {
          var a = Math.PI / 6 + i * Math.PI / 3;
          var px = Math.cos(a) * f.r, py = Math.sin(a) * f.r;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
      } else {
        ctx.moveTo(0, f.r);
        ctx.lineTo(-f.r, -f.r * 0.8);
        ctx.lineTo(0, -f.r * 0.35);
        ctx.lineTo(f.r, -f.r * 0.8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(0, -f.r * 0.15, f.r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 粒子
    particles.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    });

    // 玩家
    if (player && (invuln <= 0 || Math.floor(invuln * 7) % 2 === 0)) {
      var px = player.x, py = player.y;
      var glow = ctx.createRadialGradient(px, py, 2, px, py, 34);
      glow.addColorStop(0, 'rgba(77,171,247,0.42)');
      glow.addColorStop(1, 'rgba(77,171,247,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(px, py, 34, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#dcefff';
      ctx.beginPath();
      ctx.moveTo(px, py - 15);
      ctx.lineTo(px + 12, py + 10);
      ctx.lineTo(px + 4, py + 6);
      ctx.lineTo(px, py + 12);
      ctx.lineTo(px - 4, py + 6);
      ctx.lineTo(px - 12, py + 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#4dabf7';
      ctx.beginPath();
      ctx.moveTo(px, py - 6);
      ctx.lineTo(px + 5, py + 8);
      ctx.lineTo(px - 5, py + 8);
      ctx.closePath();
      ctx.fill();
    }

    // HUD
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('LV ' + level, 8, 8);
    for (var i = 0; i < Math.max(lives, 0); i++) {
      ctx.fillStyle = 'rgba(77,171,247,0.95)';
      ctx.beginPath();
      ctx.arc(W - 12 - i * 14, 13, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (running && !overFlag) update(dt);
    draw();
  }

  function endGame() {
    running = false;
    overFlag = true;
    var res = TG.submitBest(score, 'high');
    best = res.best;
    bestEl.textContent = best;
    ovIco.textContent = '💫';
    ovTitle.textContent = '战机被击落';
    ovText.textContent = '撑到第 ' + level + ' 波';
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

  function pointer(e) {
    var rect = cv.getBoundingClientRect();
    var cx = (e.touches ? e.touches[0].clientX : e.clientX);
    targetX = (cx - rect.left) * (W / rect.width);
  }
  cv.addEventListener('mousemove', pointer);
  cv.addEventListener('touchstart', function (e) { pointer(e); }, { passive: true });
  cv.addEventListener('touchmove', function (e) { pointer(e); }, { passive: true });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'a') { keys.left = true; e.preventDefault(); }
    if (e.key === 'ArrowRight' || e.key === 'd') { keys.right = true; e.preventDefault(); }
  });
  document.addEventListener('keyup', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-act]'), function (b) {
    var a = b.getAttribute('data-act');
    var set = function (v) {
      keys[a === 'left' ? 'left' : 'right'] = v;
      if (v) {
        var d = a === 'left' ? -1 : 1;
        targetX = Math.max(16, Math.min(W - 16, (targetX || W / 2) + d * W * 0.16));
      }
    };
    b.addEventListener('touchstart', function (e) { e.preventDefault(); set(true); }, { passive: false });
    b.addEventListener('touchend', function () { set(false); });
    b.addEventListener('mousedown', function () { set(true); });
    b.addEventListener('mouseup', function () { set(false); });
  });

  ovBtn.addEventListener('click', function () {
    if (paused) {
      paused = false;
      over.hidden = true;
      running = true;
      last = performance.now();
      return;
    }
    newGame();
  });

  TG.onHide(pause);
  window.addEventListener('resize', function () { layout(); });

  player = { x: 180, y: 500, r: 12, hit: 0 };
  bullets = []; foes = []; foeBullets = []; particles = [];
  score = 0; lives = 3; level = 1;
  spawnT = 0; fireT = 0; spawnMs = 900; invuln = 0;
  running = false; overFlag = false; paused = false;
  targetX = 180;
  layout();
  draw();
})();
