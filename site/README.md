# 阅读站

把交互读本、RL Infra 精读五篇和十一篇调研原文放进同一个站点，加一个首页、一个路线图和一页图解。视觉参照用户喜欢的 [nano-ai.tech/map](https://nano-ai.tech/map/)：白底、全站衬线、顶部居中导航、细边框圆角卡片，黄色只标“当前位置”和要点，方向色只区分类别。

## 页面

|页面|来源|
|---|---|
|`index.html` 首页|`site/src/index.html`、`home.js`（示意轨迹的高亮动画）|
|`map.html` 路线图|`site/src/map.html`、`map-data.js`（知识点数据）、`map.js`（阶段条、阅读顺序、按方向看、详情抽屉）|
|`rollout.html` 图解|`site/src/rollout.html`（九步正文）、`rollout-math.js`（advantage、ρ、TIS、clip、损失的纯计算，Node 测试也读它）、`rollout.js`（共用状态、表格、逐格说明）、`rollout.css`|
|`reader.html` 交互导读与调研原文|`survey/web/`，由 `scripts/survey/build.py` 的 `build()` 生成，加上站点字体和导航，去掉打印按钮；两张原文图片不再内嵌，复制到 `assets/` 后链接（页面从 2 MB 降到约 1 MB）|
|`search-index.json` 搜索索引|`build_search()` 从生成的页面里取：路线图知识点、图解九步、导读与原文的每个带 id 的标题、精读与配套阅读的每一节，外加每个页面本身|
|`llm-rl-slime.html` 等五篇精读|`survey/RL-Infra/` 原文件，外面包一层文档结构，加站点导航、系列条和覆盖样式 `infra.css`；原文件不改|
|`infra-roadmap.html` 配套阅读|`survey/2026-11-12_Agentic_RL基础设施技术路线.html`，保留它自己的侧栏和交互，加站点导航、系列条和覆盖样式 `roadmap.css`；改写指向 `.md` 和 `RL-Infra/` 的相对链接，主题偏好与站点共用|

共用的颜色、字体和形状在 `survey/web/tokens.css`，离线读本和站点都从这里取。形状变量与主题无关：外层面板 `--r-panel`（12px），面板里的小块 `--r-box`（8px），提示条左侧细线 `--rail`（3px）；新组件沿用它们，不再各写一套圆角。`site.css` 是导航（含窄屏菜单和搜索框）、首页、路线图、抽屉和系列条；`site.js` 管深浅色、窄屏菜单和搜索；`page.css` 只给首页、路线图和图解用。

## 构建与发布

```bash
make env                                # dev 依赖已包含 markdown-it-py
make site                               # 先重建离线读本，再输出站点到 site/dist/（.gitignore 里的 dist/）
```

构建会检查：站内每个链接、搜索索引里的每个条目指向的页面和锚点都存在，路线图的前置、阅读顺序都指向已有知识点，首页和路线图写的知识点数和数据一致，精读之间不再链接旧的 claude.ai 地址。

站点以 claude.ai 私有链接发布：`index.html` 是主页面（按 artifact 的约定写成片段，不带 `<!doctype>`、`<head>`、`<body>`，由托管方包上），其余页面、`assets/` 下的两张图和 `search-index.json` 作为附带文件一起发布，页面之间用相对链接跳转。搜索索引在第一次打开搜索时才用相对路径加载（约 190 KB），不拖慢首屏。托管环境不能打开打印对话框，所以站点版读本没有“打印本章”；离线读本 `survey/AgenticRL_交互阅读.html` 仍保留。

## 改内容时

- 导读或原文：改 `survey/web/` 或 `survey/*.md`，先跑 `python scripts/survey/build.py` 更新离线读本，再构建站点。
- 路线图：改 `site/src/map-data.js`。摘要只整理本站已有内容，不新增研究判断；数字要能在对应原文里找到。增删知识点后，首页和 `map.html` 里写的数量要一起改，构建会提醒。
- 精读：原样替换 `survey/RL-Infra/` 下的文件即可。新增一篇时在 `scripts/site/build.py` 的 `INFRA` 里加一行；如果它链接到别的 claude.ai 地址，补进 `ARTIFACT_LINKS`。`INFRA` 里的短名与路线图出处标签（如“RL Infra §13”）保持一致。
- 搜索：顶栏放大镜，或在页面任意处按 `/`、Ctrl/⌘+K；↑↓ 选择，Enter 打开，Esc 关闭。条目来自页面结构，新增章节或小节只要标题带 id（精读是 `<section class="chap" id="sN">`），重新构建就会收录。
- 窄屏（≤860px）：顶栏只留站名、搜索、深浅色和菜单按钮；菜单展开成全屏一列，三个下拉直接铺开。
- 配套阅读：`COMPANION` 指定源文件与发布名，`COMPANION_LINKS` 列出要改写的相对链接；源文件里出现新的本地链接时，构建的链接检查会报出来。
- 图解：公式改 `rollout-math.js`，`tests/site_rollout.cjs` 用 LLM-RL 精读 §7、§12 的算例核对；示意 token 和偏差在 `rollout.js` 的 `COLS`。改了数值，正文里引用的数（−0.38、±0.866 等）和首页示意轨迹要一起核对。路线图用 `W + '<步骤 id>'` 链到某一步。
- 颜色：只改 `tokens.css` 里的变量，浅色、跟随系统的深色、手动深色三处一起改；`tests/test_site.py` 会检查三处的变量名一致、所有用到的变量都有定义。

## 验收

`make test` 里的 `tests/test_site.py` 会构建一次站点（缺 markdown-it-py 时跳过），并用 Node 跑图解的算例。图解、搜索和菜单另有 jsdom 测试：`make site` 后运行 `NODE_PATH=<装了 jsdom 的 node_modules> node tests/site_rollout_dom.cjs` 和 `tests/site_nav_dom.cjs`。无头 Chrome 的 `--screenshot --virtual-time-budget` 在加载网页字体的页面上，遇到锚点滚动会截出空白页，这是截图方式的问题；验收截图应按真实时间等待（例如通过 DevTools 协议导航后再截图）。浏览器不允许从 `file://` 读取搜索索引，看搜索要用本地 HTTP 服务（`python -m http.server -d site/dist`）；`index.html` 是片段，本地直接打开没有字符集和视口声明，要套一层带 `<meta charset>`、`<meta name="viewport">` 的外壳再看。浏览器里还要看：桌面与 390px 宽度、浅色与深色、导航下拉、路线图抽屉的打开 / 关闭 / 前后切换、从 `map.html#<知识点 id>` 直达、图解的步骤高亮与表格横向滚动、读本目录与搜索、精读的目录高亮和公式。
