/* 记忆翻牌 */
(function () {
  'use strict';
  var ICONS = ['🐍', '🍉', '🚀', '🧩', '💎', '🎲', '🌵', '⚡'];
  var boardEl = document.getElementById('board');
  var movesEl = document.getElementById('moves');
  var timeEl = document.getElementById('time');
  var over = document.getElementById('over');
  var ovIco = document.getElementById('ovIco');
  var ovTitle = document.getElementById('ovTitle');
  var ovText = document.getElementById('ovText');
  var ovScore = document.getElementById('ovScore');
  var ovNew = document.getElementById('ovNew');
  var ovBtn = document.getElementById('ovBtn');
  var restart = document.getElementById('restart');

  var deck = [], first = null, lock = false, moves = 0, matched = 0;
  var started = false, t0 = 0, tick = null, playing = false;

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function fmt(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function build() {
    deck = shuffle(ICONS.concat(ICONS));
    boardEl.innerHTML = '';
    first = null; lock = false; moves = 0; matched = 0;
    started = false; playing = true;
    movesEl.textContent = '0';
    timeEl.textContent = '0:00';
    over.hidden = true;
    clearInterval(tick);
    t0 = 0;

    deck.forEach(function (ico, i) {
      var b = document.createElement('button');
      b.className = 'mc';
      b.setAttribute('aria-label', '第' + (i + 1) + '张卡片');
      b.innerHTML = '<span class="face back">?</span><span class="face front">' + ico + '</span>';
      b.dataset.v = ico;
      b.dataset.i = i;
      b.addEventListener('click', function () { pick(b); });
      boardEl.appendChild(b);
    });
  }

  function layout() {
    var stage = document.querySelector('.g-stage');
    var rect = stage.getBoundingClientRect();
    var side = Math.max(220, Math.min(rect.width - 24, rect.height - 24));
    boardEl.style.width = side + 'px';
    boardEl.style.height = side + 'px';
    var gap = Math.max(6, Math.round(side * 0.028));
    boardEl.style.setProperty('--gap', gap + 'px');
    var cs = (side - gap * 3) / 4;
    Array.prototype.forEach.call(boardEl.children, function (c) {
      c.querySelector('.front').style.fontSize = Math.round(cs * 0.46) + 'px';
      c.querySelector('.back').style.fontSize = Math.round(cs * 0.3) + 'px';
    });
  }

  function startTimer() {
    t0 = Date.now();
    clearInterval(tick);
    tick = setInterval(function () {
      timeEl.textContent = fmt(Math.floor((Date.now() - t0) / 1000));
    }, 250);
  }

  function pick(el) {
    if (!playing || lock || el.classList.contains('flip') || el.classList.contains('done')) return;
    if (!started) { started = true; startTimer(); }
    el.classList.add('flip');
    TG.vibrate(6);

    if (!first) { first = el; return; }

    moves++;
    movesEl.textContent = moves;

    if (first.dataset.v === el.dataset.v) {
      var a = first, b = el;
      first = null;
      a.classList.add('done');
      b.classList.add('done');
      matched++;
      TG.vibrate(14);
      if (matched === ICONS.length) finish();
      return;
    }

    lock = true;
    var f = first;
    first = null;
    setTimeout(function () {
      f.classList.remove('flip');
      el.classList.remove('flip');
      lock = false;
    }, 620);
  }

  function finish() {
    playing = false;
    clearInterval(tick);
    var secs = Math.max(1, Math.round((Date.now() - t0) / 1000));
    timeEl.textContent = fmt(secs);
    var res = TG.submitBest(moves, 'low');
    ovIco.textContent = '🏆';
    ovTitle.textContent = '全部配对完成';
    ovText.textContent = '用了 ' + moves + ' 步 · ' + fmt(secs) + '（最高纪录 ' + res.best + ' 步）';
    ovScore.hidden = false;
    ovScore.textContent = moves + ' 步';
    ovNew.hidden = !res.isNew;
    ovBtn.textContent = '再来一局';
    over.hidden = false;
    TG.vibrate([20, 40, 20, 40, 60]);
  }

  ovBtn.addEventListener('click', build);
  restart.addEventListener('click', build);
  window.addEventListener('resize', function () { layout(); });

  build();
  layout();
  ovIco.textContent = '🃏';
  ovTitle.textContent = '记忆翻牌';
  ovText.textContent = '翻开两张相同的图案，全部配对即通关';
  ovBtn.textContent = '开始游戏';
  over.hidden = true;
})();
