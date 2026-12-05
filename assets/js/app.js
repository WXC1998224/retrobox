/* RetroBox · 游戏盒子应用外壳 */
(function () {
  'use strict';

  var view = document.getElementById('view');
  var mask = document.getElementById('mask');
  var sheet = document.getElementById('sheet');
  var player = document.getElementById('player');
  var pframe = document.getElementById('pframe');
  var ptitle = document.getElementById('ptitle');
  var psub = document.getElementById('psub');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('#tabs button'));
  var qInput = document.getElementById('q');
  var clrBtn = document.getElementById('clr');
  var toastEl = document.getElementById('toast');

  var DB = { app: {}, categories: [], games: [], external: [] };
  var favs = new Set(read('rb_fav', []));
  var recent = read('rb_recent', []);
  var q = '';
  var route = { name: 'home' };
  var prevHash = '#/home';
  var featIdx = 0;
  var featTimer = null;

  /* ---------------- 工具 ---------------- */
  function read(k, d) {
    try { var v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? d : v; }
    catch (e) { return d; }
  }
  function write(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function byId(id) {
    for (var i = 0; i < DB.games.length; i++) if (DB.games[i].id === id) return DB.games[i];
    return null;
  }
  function catName(id) {
    for (var i = 0; i < DB.categories.length; i++) if (DB.categories[i].id === id) return DB.categories[i].name;
    return '其他';
  }
  function grad(g, deg) {
    var c = g && g.cover && g.cover.length >= 2 ? g.cover : ['#2b3242', '#151a24'];
    return 'linear-gradient(' + (deg || 155) + 'deg,' + c[0] + ',' + c[1] + ')';
  }
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1600);
  }

  /* ---------------- 路由 ---------------- */
  function parseHash() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    var parts = h.split('/');
    var seg = parts[0], arg = parts[1];
    if (seg === 'cat') return { name: 'cat', cat: arg || 'all' };
    if (seg === 'fav') return { name: 'fav' };
    if (seg === 'play') return { name: 'play', id: arg };
    return { name: 'home' };
  }
  function go(hash) {
    if (location.hash === hash) { render(); } else { location.hash = hash; }
  }
  function tabOf(r) {
    if (r.name === 'fav') return 'fav';
    if (r.name === 'cat') return 'cat';
    return 'home';
  }

  function onRoute() {
    route = parseHash();
    render();
    if (route.name !== 'play') prevHash = location.hash || '#/home';
    window.scrollTo(0, 0);
  }

  /* ---------------- 渲染 ---------------- */
  function render() {
    var r = route;
    var t = tabOf(r);
    tabs.forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === t); });

    if (r.name === 'play') { showPlayer(r.id); return; }
    hidePlayer();

    if (r.name === 'fav') {
      view.innerHTML = viewFav() + footHTML();
    } else {
      view.innerHTML = viewList(r) + footHTML();
    }
    bindHero();
  }

  function filteredBase() {
    if (q) {
      var kk = q.toLowerCase();
      return DB.games.filter(function (g) {
        return (g.name + ' ' + (g.sub || '') + ' ' + (g.tags || []).join(' ') + ' ' + g.desc).toLowerCase().indexOf(kk) > -1;
      });
    }
    return DB.games;
  }

  function catChips(active) {
    return '<div class="cats">' + DB.categories.map(function (c) {
      return '<button class="chip' + (c.id === active ? ' on' : '') + '" data-cat="' + c.id + '">' +
        '<span>' + c.emoji + '</span>' + esc(c.name) + '</button>';
    }).join('') + '</div>';
  }

  function gridHTML(list) {
    if (!list.length) {
      return '<div class="empty"><div class="ico">🕹️</div><p>这里还没有游戏<br>换个关键词试试</p></div>';
    }
    return '<div class="grid">' + list.map(cardHTML).join('') + '</div>';
  }

  function cardHTML(g) {
    var fav = favs.has(g.id);
    var best = read('rb_best_' + g.id, null);
    var sub = best !== null && best !== '' ? '最高分 ' + best : ((g.tags && g.tags[0]) || catName(g.cat));
    var badge = g.isNew ? '<span class="badge">NEW</span>' : (g.hot ? '<span class="badge">HOT</span>' : '');
    return '<button class="card" data-open="' + esc(g.id) + '" aria-label="' + esc(g.name) + '">' +
      '<div class="cover" style="background:' + grad(g) + '">' +
        '<div class="glow"></div>' +
        '<div class="emoji">' + (g.emoji || '🎮') + '</div>' +
        badge +
        (fav ? '<span class="fav-dot">⭐</span>' : '') +
      '</div>' +
      '<div class="card-body"><b>' + esc(g.name) + '</b><span>' + esc(sub) + '</span></div>' +
    '</button>';
  }

  function recentRows() {
    if (!recent.length) return '';
    var gs = recent.map(byId).filter(Boolean);
    if (!gs.length) return '';
    return '<div class="sec-head"><h3>最近在玩<em>RECENT</em></h3></div>' +
      '<div class="row-list">' + gs.map(function (g) {
        return '<button class="row" data-open="' + esc(g.id) + '">' +
          '<div class="thumb" style="background:' + grad(g) + '">' + (g.emoji || '🎮') + '</div>' +
          '<div class="meta"><b>' + esc(g.name) + '</b><span>' + esc((g.tags || []).join(' · ') || '') + '</span></div>' +
          '<span class="go">继续玩</span>' +
        '</button>';
      }).join('') + '</div>';
  }

  function heroHTML() {
    var feats = DB.games.filter(function (g) { return g.hot; });
    if (!feats.length) feats = DB.games.slice(0, 3);
    if (!feats.length) return '';
    var g = feats[featIdx % feats.length];
    var total = feats.length;
    return '<section class="hero" style="--hero-grad:' + grad(g) + '">' +
      '<span class="kicker"><i></i>今日推荐 · ' + (featIdx % total + 1) + '/' + total + '</span>' +
      '<h2>' + esc(g.name) + '</h2>' +
      '<p>' + esc(g.desc) + '</p>' +
      '<div class="hero-actions">' +
        '<button class="btn" data-play="' + esc(g.id) + '">▶ 立即开玩</button>' +
        '<button class="btn ghost" id="featNext">换一个</button>' +
      '</div>' +
    '</section>';
  }

  function viewList(r) {
    var isCat = r.name === 'cat';
    var active = isCat ? (r.cat || 'all') : 'all';
    var out = '';

    if (q) {
      var res = filteredBase();
      out += '<div class="sec-head"><h3>搜索结果<em>' + res.length + ' 款</em></h3>' +
        '<button class="more" id="clearQ">清空</button></div>';
      out += gridHTML(res);
      return out;
    }

    if (!isCat) {
      out += heroHTML();
      out += '<div class="sec-head"><h3>分类<em>CATEGORY</em></h3></div>' + catChips('all');
      out += recentRows();
      out += '<div class="sec-head"><h3>全部游戏<em>' + DB.games.length + ' 款 · 可离线</em></h3></div>';
      out += gridHTML(DB.games);
    } else {
      var list = active === 'all' ? DB.games : DB.games.filter(function (g) { return g.cat === active; });
      out += catChips(active);
      out += '<div class="sec-head"><h3>' + esc(catName(active)) + '<em>' + list.length + ' 款</em></h3></div>';
      out += gridHTML(list);
    }
    return out;
  }

  function viewFav() {
    var list = Array.from(favs).map(byId).filter(Boolean);
    var head = '<div class="sec-head"><h3>我的收藏<em>' + list.length + ' 款</em></h3></div>';
    if (!list.length) {
      return head + '<div class="empty"><div class="ico">⭐</div>' +
        '<p>还没有收藏任何游戏<br>打开游戏详情，点一下星星就能收进来</p>' +
        '<button class="btn" data-cat="all" data-goto="cat">去逛逛</button></div>';
    }
    return head + '<div class="grid">' + list.map(cardHTML).join('') + '</div>';
  }

  function footHTML() {
    var a = DB.app || {};
    return '<div class="foot">' +
      '怀旧游戏盒子 ' + esc(a.en || 'RetroBox') + ' v' + esc(a.version || '1.0.0') + ' · 更新于 ' + esc(a.updated || '') +
      '<br>全部游戏在本机运行，断网也能玩 · 不收集任何数据' +
      '<br><a href="https://github.com/WXC1998224/retrobox" target="_blank" rel="noopener">View source on GitHub</a>' +
      '</div>';
  }

  function bindHero() {
    clearInterval(featTimer);
    featTimer = setInterval(function () {
      var hn = document.querySelector('.hero');
      if (!hn) { clearInterval(featTimer); return; }
      featIdx++;
      var feats = DB.games.filter(function (g) { return g.hot; });
      if (!feats.length) feats = DB.games.slice(0, 3);
      if (!feats.length) return;
      var g = feats[featIdx % feats.length];
      hn.style.setProperty('--hero-grad', grad(g));
      hn.querySelector('.kicker').innerHTML = '<i></i>今日推荐 · ' + (featIdx % feats.length + 1) + '/' + feats.length;
      hn.querySelector('h2').textContent = g.name;
      hn.querySelector('p').textContent = g.desc;
      var btn = hn.querySelector('[data-play]');
      if (btn) btn.setAttribute('data-play', g.id);
    }, 6500);
  }

  /* ---------------- 详情抽屉 ---------------- */
  function openSheet(id) {
    var g = byId(id);
    if (!g) return;
    var best = read('rb_best_' + g.id, null);
    var fav = favs.has(g.id);
    sheet.innerHTML =
      '<div class="grab"></div>' +
      '<div class="head">' +
        '<div class="thumb" style="background:' + grad(g) + '">' + (g.emoji || '🎮') + '</div>' +
        '<div><h2>' + esc(g.name) + '</h2><div class="sub">' + esc(g.sub || '') + '</div></div>' +
      '</div>' +
      '<div class="desc">' + esc(g.desc) + '</div>' +
      '<div class="tags">' + (g.tags || []).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
      '<dl style="margin:0">' +
        '<div class="kv"><dt>操作</dt><dd>' + esc(g.control || '点击 / 拖动') + '</dd></div>' +
        (best !== null && best !== '' ? '<div class="kv"><dt>最高分</dt><dd style="color:var(--gold)">' + esc(best) + '</dd></div>' : '') +
        '<div class="kv"><dt>类型</dt><dd>' + esc(catName(g.cat)) + ' · 单机 · 可离线</dd></div>' +
      '</dl>' +
      '<div class="sheet-actions">' +
        '<button class="btn" data-play="' + esc(g.id) + '">▶ 开始游戏</button>' +
        '<button class="btn icon' + (fav ? ' on' : '') + '" data-favsheet="' + esc(g.id) + '" aria-label="收藏">' + (fav ? '★' : '☆') + '</button>' +
      '</div>';
    mask.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeSheet() {
    mask.hidden = true;
    if (player.hidden) document.body.style.overflow = '';
  }

  function toggleFav(id) {
    if (favs.has(id)) { favs.delete(id); toast('已取消收藏'); }
    else { favs.add(id); toast('已收藏 ⭐'); }
    write('rb_fav', Array.from(favs));
    if (!mask.hidden) openSheet(id);
    if (route.name !== 'play') render();
  }

  /* ---------------- 播放器 ---------------- */
  function showPlayer(id) {
    var g = byId(id);
    if (!g) { go('#/home'); return; }
    if (g.external) {
      window.open(g.path, '_blank', 'noopener');
      history.back();
      return;
    }
    closeSheet();
    ptitle.textContent = g.name;
    psub.textContent = g.control || '点击 / 拖动操作';
    document.title = g.name + ' · 游戏盒子';
    if (pframe.getAttribute('src') !== g.path) pframe.src = g.path;
    player.hidden = false;
    document.body.style.overflow = 'hidden';
    pushRecent(id);
  }

  function hidePlayer() {
    if (player.hidden) return;
    player.hidden = true;
    pframe.src = 'about:blank';
    document.title = '怀旧游戏盒子 · RetroBox';
    if (mask.hidden) document.body.style.overflow = '';
  }

  function exitPlayer() {
    if (location.hash.indexOf('#/play/') === 0) {
      location.replace(location.pathname + location.search + prevHash);
    } else {
      go('#/home');
    }
  }

  function pushRecent(id) {
    recent = [id].concat(recent.filter(function (x) { return x !== id; })).slice(0, 6);
    write('rb_recent', recent);
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-open],[data-play],[data-fav],[data-favsheet],[data-cat],[data-goto],[data-tab],#featNext,#clearQ');
    if (!t) return;

    if (t.id === 'featNext') {
      var feats = DB.games.filter(function (g) { return g.hot; });
      if (!feats.length) feats = DB.games.slice(0, 3);
      featIdx = (featIdx + 1) % feats.length;
      var hn = document.querySelector('.hero');
      var g = feats[featIdx];
      if (hn && g) {
        hn.style.setProperty('--hero-grad', grad(g));
        hn.querySelector('.kicker').innerHTML = '<i></i>今日推荐 · ' + (featIdx + 1) + '/' + feats.length;
        hn.querySelector('h2').textContent = g.name;
        hn.querySelector('p').textContent = g.desc;
        hn.querySelector('[data-play]').setAttribute('data-play', g.id);
      }
      return;
    }
    if (t.id === 'clearQ') { clearSearch(); return; }

    if (t.hasAttribute('data-tab')) { go('#/' + t.getAttribute('data-tab')); return; }

    if (t.hasAttribute('data-cat') && t.hasAttribute('data-goto')) {
      go('#/cat/' + t.getAttribute('data-cat'));
      return;
    }
    if (t.hasAttribute('data-cat')) { go('#/cat/' + t.getAttribute('data-cat')); return; }

    if (t.hasAttribute('data-fav')) {
      e.stopPropagation();
      toggleFav(t.getAttribute('data-fav'));
      return;
    }
    if (t.hasAttribute('data-favsheet')) {
      e.stopPropagation();
      toggleFav(t.getAttribute('data-favsheet'));
      return;
    }
    if (t.hasAttribute('data-play')) {
      go('#/play/' + t.getAttribute('data-play'));
      return;
    }
    if (t.hasAttribute('data-open')) { openSheet(t.getAttribute('data-open')); return; }
  });

  mask.addEventListener('click', function (e) { if (e.target === mask) closeSheet(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (!mask.hidden) closeSheet();
      else if (!player.hidden) exitPlayer();
    }
  });

  document.getElementById('pback').addEventListener('click', exitPlayer);
  document.getElementById('preload').addEventListener('click', function () {
    var src = pframe.getAttribute('src');
    pframe.src = 'about:blank';
    setTimeout(function () { pframe.src = src; }, 30);
  });
  document.getElementById('pfull').addEventListener('click', function () {
    var el = player;
    if (!document.fullscreenElement) {
      (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen || function () {}).call(document);
    }
  });

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (d && d.type === 'exit') exitPlayer();
    if (d && d.type === 'best' && d.id) { /* 分数由游戏自行写入 */ }
  });

  /* 搜索 */
  qInput.addEventListener('input', function () {
    q = qInput.value.trim();
    clrBtn.hidden = !q;
    if (route.name === 'play') return;
    if (route.name === 'fav') { route = { name: 'home' }; }
    render();
  });
  qInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') qInput.blur(); });
  clrBtn.addEventListener('click', clearSearch);
  function clearSearch() {
    qInput.value = ''; q = ''; clrBtn.hidden = true;
    if (route.name === 'play') { go('#/home'); } else { render(); }
  }

  window.addEventListener('hashchange', onRoute);

  /* ---------------- 启动 ---------------- */
  function boot() {
    fetch('./assets/data/games.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (json) {
        DB = json;
        DB.games = (DB.games || []).map(function (g) {
          g.isNew = !!g.new;
          return g;
        });
        route = parseHash();
        if (route.name !== 'play') prevHash = location.hash || '#/home';
        render();
        preloadCovers();
      })
      .catch(function (err) {
        view.innerHTML = '<div class="empty"><div class="ico">😵</div><p>游戏数据读取失败：' +
          esc(err.message) + '<br>请确认通过本地服务器访问，而不是直接双击打开文件</p></div>';
      });
  }

  function preloadCovers() { /* 无图片资源，封面为 CSS 渐变 */ }

  /* PWA */
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  boot();
})();
