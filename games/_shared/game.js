/* 游戏公共运行时：返回、最高分、画布自适应、震动 */
(function () {
  'use strict';

  var TG = window.TG = {};

  TG.id = (function () {
    var p = location.pathname.replace(/\/index\.html$/, '').split('/');
    return p[p.length - 1] || 'game';
  })();

  TG.inFrame = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();

  /* 返回盒子主页：iframe 内通知父窗口，独立打开则跳首页 */
  TG.exit = function () {
    if (TG.inFrame) {
      try { window.parent.postMessage({ type: 'exit' }, '*'); } catch (e) {}
    } else if (history.length > 1) {
      history.back();
    } else {
      location.href = '../../index.html';
    }
  };

  /* 最高分：mode = 'high'(默认, 越大越好) | 'low'(越小越好) */
  TG.getBest = function () {
    try {
      var v = JSON.parse(localStorage.getItem('rb_best_' + TG.id));
      return v === null || v === undefined ? null : v;
    } catch (e) { return null; }
  };

  TG.submitBest = function (val, mode) {
    var best = TG.getBest();
    var isNew = false;
    if (best === null || best === '' || isNaN(Number(best))) {
      isNew = true;
    } else if (mode === 'low') {
      isNew = Number(val) < Number(best);
    } else {
      isNew = Number(val) > Number(best);
    }
    if (isNew) {
      try { localStorage.setItem('rb_best_' + TG.id, JSON.stringify(val)); } catch (e) {}
      return { best: val, isNew: true };
    }
    return { best: best, isNew: false };
  };

  /* 画布按容器尺寸等比适配，返回逻辑坐标尺寸，自动处理高分屏 */
  TG.fitCanvas = function (canvas, ratio) {
    var stage = canvas.parentElement;
    var cs = getComputedStyle(stage);
    var padL = parseFloat(cs.paddingLeft) || 0;
    var padR = parseFloat(cs.paddingRight) || 0;
    var padT = parseFloat(cs.paddingTop) || 0;
    var padB = parseFloat(cs.paddingBottom) || 0;
    var rect = stage.getBoundingClientRect();
    var availW = Math.max(80, rect.width - padL - padR);
    var availH = Math.max(80, rect.height - padT - padB);
    var w = availW, h = availH;
    if (ratio) {
      ratio = ratio || 1;
      if (availW / availH > ratio) { h = availH; w = h * ratio; }
      else { w = availW; h = w / ratio; }
    }
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: w, h: h, ctx: ctx, dpr: dpr };
  };

  TG.vibrate = function (ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms || 12); } catch (e) {}
  };

  /* 页面隐藏时回调（用于暂停） */
  TG.onHide = function (fn) {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) fn();
    });
    window.addEventListener('blur', fn);
  };

  /* 阻止移动端下拉刷新与双击缩放 */
  document.addEventListener('touchmove', function (e) {
    if (e.touches.length > 1) e.preventDefault();
  }, { passive: false });

  /* 统一绑定返回按钮 */
  window.addEventListener('DOMContentLoaded', function () {
    var b = document.querySelector('.g-back');
    if (b) b.addEventListener('click', TG.exit);
  });

  /* 键盘滑动识别：返回 {dir, ok} */
  TG.swipe = function (el, fn) {
    var sx = 0, sy = 0, tracking = false;
    el.addEventListener('touchstart', function (e) {
      var t = e.changedTouches[0];
      sx = t.clientX; sy = t.clientY; tracking = true;
    }, { passive: true });
    el.addEventListener('touchend', function (e) {
      if (!tracking) return;
      tracking = false;
      var t = e.changedTouches[0];
      var dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
      fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    }, { passive: true });
  };
})();
