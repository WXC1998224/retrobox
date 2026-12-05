# 怀旧游戏盒子 · RetroBox

一个可以装进手机主屏的迷你游戏盒子：**8 款自己实现的经典小游戏**，纯静态、零依赖、可离线，打开就玩。

> 全部游戏均为本仓库原创实现（Canvas / DOM），不含任何第三方游戏代码、素材或安装包。

在线体验：GitHub Pages / 任意静态托管即可，见下方「部署」。

---

## 功能

- **游戏库**：贪吃蛇 / 2048 / 俄罗斯方块 / 打砖块 / 星际射击 / 扫雷 / 记忆翻牌 / 五子棋
- **分类与搜索**：按街机、益智、射击、棋牌筛选，输入即搜
- **我的收藏 / 最近在玩**：localStorage 本地保存，换设备不同步、不上传
- **全屏播放器**：游戏在 iframe 中隔离运行，支持重开、全屏、返回
- **最高分**：每款游戏独立记录并显示在卡片和详情里
- **PWA**：可添加到主屏，Service Worker 预缓存全部资源，断网可玩
- **移动优先**：单手操作、触屏方向键、震动反馈、暗色街机风格

## 本地运行

不能直接双击 `index.html`（`fetch` 读 JSON 会被浏览器拦截），起一个静态服务器：

```bash
python -m http.server 8000      # 或 npx serve .
# 打开 http://127.0.0.1:8000
```

## 目录结构

```
index.html                 应用外壳（首页 / 分类 / 收藏 / 播放器）
manifest.webmanifest       PWA 配置
sw.js                      离线缓存
assets/
  css/app.css              外壳样式（设计变量集中在 :root）
  js/app.js                路由、渲染、收藏、播放器
  data/games.json          ★ 游戏清单，加游戏只改这里
games/
  _shared/game.css         游戏页公共样式（顶栏、覆盖层、方向键）
  _shared/game.js          公共运行时（返回、最高分、画布自适应、手势）
  snake/ g2048/ tetris/ breakout/ shooter/ memory/ minesweeper/ gomoku/
                         每款一个目录：index.html + game.js
icons/                     应用图标（由 make_icons.py 生成）
```

## 加一款新游戏

1. 新建 `games/myGame/`，放 `index.html` + `game.js`，引用公共样式与运行时：

```html
<link rel="stylesheet" href="../_shared/game.css">
<script src="../_shared/game.js"></script>
<script src="game.js"></script>
```

2. 在 `assets/data/games.json` 的 `games` 数组里追加一项：

```json
{
  "id": "myGame",
  "name": "我的游戏",
  "sub": "My Game",
  "cat": "puzzle",
  "tags": ["益智", "单机"],
  "desc": "一句话介绍，会显示在详情页和首页推荐位。",
  "emoji": "🎯",
  "cover": ["#4c6ef5", "#0b1030"],
  "path": "games/myGame/index.html",
  "control": "点击 / 滑动",
  "hot": false,
  "new": true
}
```

3. 在 `sw.js` 的 `CORE` 里补上两个文件路径，离线缓存才会包含它。

**接入外部游戏**（自有版权或已获授权）：条目加 `"external": true`，`path` 写成完整 `https://` 地址，
点开时会在新标签页打开，不放进 iframe。

几点约定：

- 最高分统一存 `localStorage` 的 `rb_best_<id>`，用 `TG.submitBest(值, 'high' | 'low')` 写入会自动判断是否破纪录
- `cover` 是两个色值，自动生成卡片与详情页的渐变封面，不需要图片素材
- 返回按钮已由 `_shared/game.js` 绑定：iframe 内通知父窗口退出，独立打开则返回首页

## 部署

**GitHub Pages**：仓库 Settings → Pages → Source 选 `main` / `root`，即可通过
`https://<用户名>.github.io/<仓库名>/` 访问。所有路径均为相对路径，放在子目录也能正常工作。

**其他**：Netlify / Vercel / Cloudflare Pages / 任意对象存储，上传整个目录即可，无需构建。

**装到手机**：浏览器打开后选「添加到主屏幕」，全屏无地址栏运行。

## 说明

- 不含任何分析脚本与第三方请求，所有数据只存在本机
- 图标由 `make_icons.py`（Python + Pillow）生成，改配色后重跑即可
- 代码为原生 HTML/CSS/JS，无构建步骤、无 npm 依赖

## License

MIT
