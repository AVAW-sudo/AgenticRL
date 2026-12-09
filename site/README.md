# 阅读站：Great RL

一门十五章的课程（十一章原理 + 即梦、CUA、SWE Agent、MiMo-V2.6 四个场景），加上 RL Infra 精读五篇、一页图解、一篇配套阅读和十一篇调研原文，放进同一个站点。视觉参照用户喜欢的 [nano-ai.tech/map](https://nano-ai.tech/map/)：白底、全站衬线、顶部居中导航、细边框圆角卡片，黄色只标“当前位置”和要点，方向色只区分类别。

## 站点结构

顶栏是 **首页 · 原理▾ · 场景▾ · 路线图 · 资料库**。全站只有一条主线：课程。另外两项都是它的索引，不是并列的内容。

|顶栏|是什么|怎样对应课程|
|---|---|---|
|原理|第 1–11 章：前十章各讲一个零件（第 5 章 Agent Harness、第 6 章 Agentic SFT 接在环境之后），第 11 章讲怎样读一项新工作|就是课程本身|
|场景|第 12–15 章：即梦、CUA、SWE Agent 把零件装进真实产品；MiMo-V2.6 逐条拆一份公开的技术报告，重点是数据工程|就是课程本身，章号接着原理往下数|
|路线图|知识点卡片，一章一站|每个知识点标明在哪一章哪一节，“先读这里”跳到那一节，“深入读”再给精读和原文|
|资料库|课程以外的全部材料：图解、精读、配套阅读、调研原文、早期导读（存档）|每章末尾的“延伸阅读”和资料库“按章找”出自同一份 `library.json`，下面再按类型列一遍|

章号按 `course.json` 的列表顺序编：原理各部分在前，场景在后，所以两个菜单里的章号各自连续。早期的九章交互导读（`reader.html#chapter-start`）标为存档：页面和里面的动手示例都还在，但站内其它地方只链课程；课程里少数仍值得看的示例链接写明“早期导读（存档）”。

## 页面

|页面|来源|
|---|---|
|`index.html` 首页|`site/src/index.html`、`home.js`（示意轨迹的高亮动画）、`home.css`；课程线路图由 `course.json` 生成|
|`learn-*.html` 原理章节|`site/src/learn/<名字>.html`（正文）和同名 `.js`（本章的动手实验），套 `book.css`、`book-lib.js`、`book.js`，见下文“课程”；末尾的“延伸阅读”由构建从 `library.json` 生成|
|`scene-dreamina.html`、`scene-cua.html`、`scene-swe.html`、`scene-mimo.html` 场景章节|`site/src/scenes/<名字>/`：`p00.html`…（按序拼接的正文）、`cfg.js`（站点条、分组、姊妹页）、`page.js` 与 `page_x*.js`（交互）；即梦、CUA 与单独发布的两个 artifact 同源，SWE、MiMo 目前只有站点版；“延伸阅读”同上|
|`map.html` 路线图|`site/src/map.html`、`map-data.js`（知识点数据，每项写 `ch` 章和 `sec` 小节锚点）、`map.js`（阶段条、先掌握这些、按方向看、详情抽屉）；构建把每章的章号、标题、颜色、小节标题和带动手实验的小节写进 `window.COURSE_STAGES`，“可操作”标记和小节号都由它算出|
|`library.html` 资料库|`site/src/library.json`（`types` 类型、`items` 每份材料的地址、日期和一句说明、`chapters` 每章读完接着读哪几份、读哪一节、为什么）、`library.css`|
|`rollout.html` 图解|`site/src/rollout.html`（九步正文）、`rollout-math.js`（advantage、ρ、TIS、clip、损失的纯计算，Node 测试也读它）、`rollout.js`（共用状态、表格、逐格说明）、`rollout.css`|
|`reader.html` 调研原文与早期导读（存档）|`survey/web/`，由 `scripts/survey/build.py` 的 `build()` 生成，加上站点字体和导航、页首的存档说明，去掉打印按钮；两张原文图片不再内嵌，复制到 `assets/` 后链接（页面从 2 MB 降到约 1 MB）|
|`search-index.json` 搜索索引|`build_search()` 从生成的页面里取：课程每一节（标“原理 · 第 n 章”或“场景 · 第 n 章”）、路线图知识点（标所在章）、图解九步、导读与原文的每个带 id 的标题、精读与配套阅读的每一节，外加每个页面本身|
|`llm-rl-slime.html` 等五篇精读|`survey/RL-Infra/` 原文件，外面包一层文档结构，加站点导航、系列条和覆盖样式 `infra.css`；原文件不改|
|`infra-roadmap.html` 配套阅读|`survey/2026-11-12_Agentic_RL基础设施技术路线.html`，保留它自己的侧栏和交互，加站点导航、系列条和覆盖样式 `roadmap.css`；改写指向 `.md` 和 `RL-Infra/` 的相对链接，主题偏好与站点共用|

共用的颜色、字体和形状在 `survey/web/tokens.css`，离线读本和站点都从这里取。形状变量与主题无关：外层面板 `--r-panel`（12px），面板里的小块 `--r-box`（8px），提示条左侧细线 `--rail`（3px）；新组件沿用它们，不再各写一套圆角。`site.css` 是导航（含窄屏菜单和搜索框）、首页、路线图、抽屉和系列条；`site.js` 管深浅色、窄屏菜单和搜索；`page.css` 只给首页、路线图和图解用。

## 课程

`site/src/course.json` 是课程清单：分几个 part，每章一项（`kind` 为 `chapter` 或 `scene`，`file` 是发布名，`src` 是源文件），章号就是列表顺序。顶栏的“原理 / 场景”菜单（按 `kind` 分）、章节面包屑和左栏大纲、上一章 / 下一章、首页线路图、路线图的阶段条和搜索索引都从它生成。新加一章还要在 `library.json` 的 `chapters` 里给它至少一条延伸阅读，构建会检查。源文件还没写的章节，构建时跳过并提示；`tests/test_site.py` 要求清单里每一章都已写好。

加一章：在 `course.json` 对应 part 里加一项，写 `learn/<名字>.html`。文件必须以 `<header class="chead">…</header>` 开头（标题 `h1`、一句 `p.thesis`、`div.goals` 里的学习目标和先修），后面是若干 `<section class="part" id="…">`，每节一个 `h2`，建议以 `p.lede` 的具体场景开头。`book.css` 里可用的组件：

- 提示：`blockquote.take`（暴论，红）、`blockquote.take.why`（本质，蓝），`p` 写结论、`cite` 写理由和边界；`div.def`（术语第一次出现时的定义）、`div.note`。
- 图：`figure.fig`（静态图），`figure.fig.lab`（动手实验：`.fig-h` 标题、`.fig-s` 说明、`.rg` 滑块、`.ctrl` 里的 `button.sg[aria-pressed]` 切换、`.out` 读数、`figcaption` 以“看什么”开头）；宽 SVG 放进 `.sx.w560` / `.w640` / `.w720`，窄屏横向滚动。条形图 `.bars`（行 `.r`、分组标题 `.bh`），勾选清单 `.chk`。
- 表与收尾：`.tw table.stack`（窄屏每行折成卡片）、`p.src` 出处、`div.recap` 小结、`div.quiz details` 自测。延伸阅读不在正文里手写：构建从 `library.json` 生成 `aside.further`，放在上一章 / 下一章之前，并附上本章在路线图里的知识点。

同名 `.js` 在 `book-lib.js` 之后运行，可以直接用 `$`、`$$`、`el`、`tx`（SVG 元素与文字）、`sgn`、`num`、`pct`、`rngFrom(seed)`（可复现的随机数）、`clear`、`pressGroup`；每个实验包在自己的 IIFE 里，开头判断元素是否存在。图注和正文里引用的数字，先在 Node 里用同一份公式算一遍再写。

场景页里即梦、CUA 另有单独发布的 artifact 版本（SWE、MiMo 没有，`course.json` 里也没有 `standalone` 字段），保留原样式和自带的深浅色切换：`python scripts/site/build.py --standalone <目录>` 会额外写出 `dreamina_agent.html`、`cua_agent.html`（`course.json` 里的 `standalone` 字段指定文件名，外壳在 `scenes/standalone/`）。站点里两个场景互相链接，独立版通过 `cfg.js` 的 `sister` 链到对方的 artifact 地址。

## 构建与发布

```bash
make env                                # dev 依赖已包含 markdown-it-py
make site                               # 先重建离线读本，再输出站点到 site/dist/（.gitignore 里的 dist/）
```

构建会检查：

- 站内每个链接、搜索索引里的每个条目指向的页面和锚点都存在，精读之间不再链接旧的 claude.ai 地址。
- 路线图：每个知识点的章在 `course.json` 里，小节锚点在那一章里；前置和“先掌握这些”都指向已有知识点，“先掌握这些”只取原理章；首页和路线图写的知识点数和数据一致（数字由构建填入）。
- 资料库：课程以外的每个页面、每篇调研原文都在 `library.json` 里；除存档外，每份材料至少挂在一章后面；每章都有延伸阅读。

站点以 claude.ai 链接发布：`index.html` 是主页面（按 artifact 的约定写成片段，不带 `<!doctype>`、`<head>`、`<body>`，由托管方包上），其余页面、`assets/` 下的两张图和 `search-index.json` 作为附带文件一起发布，页面之间用相对链接跳转。搜索索引在第一次打开搜索时才用相对路径加载（约 190 KB），不拖慢首屏。托管环境不能打开打印对话框，所以站点版读本没有“打印本章”；离线读本 `survey/AgenticRL_交互阅读.html` 仍保留。

## 改内容时

- 课程章节：改 `site/src/learn/`，一章的结构和组件见上文“课程”。章与章之间的链接写发布名（如 `learn-agent.html#ag-mask`），构建会检查锚点。
- 导读或原文：改 `survey/web/` 或 `survey/*.md`，先跑 `python scripts/survey/build.py` 更新离线读本，再构建站点。新增一篇原文，在 `library.json` 的 `items` 里加一项（`reader.html#doc-<id>`），再挂到相关的章。导读是存档，不再扩写。
- 路线图：改 `site/src/map-data.js`，知识点按章分组写，每项的 `ch` 是 `course.json` 里 `src` 的文件名（`rl`、`env`、`cua`…），`sec` 是课程里讲它的那一节的 id（课程没有单独一节讲的留空，抽屉里会改为提示直接读出处）。摘要只整理本站已有内容，不新增研究判断；数字要能在对应原文里找到。知识点数、章数和“先掌握这些”的条数都由构建填入。
- 资料库：改 `site/src/library.json`。`chapters` 里一条是 `[材料 id, 锚点, 读什么]`，锚点留空就是整份；同一份材料可以挂在几章后面，资料库的总表会自动列出“见第几章”。
- 精读：原样替换 `survey/RL-Infra/` 下的文件即可。新增一篇时在 `scripts/site/build.py` 的 `INFRA` 里加一行，在 `library.json` 里加一项并挂到相关的章；如果它链接到别的 claude.ai 地址，补进 `ARTIFACT_LINKS`。`INFRA` 里的短名与路线图出处标签（如“RL Infra §13”）保持一致。
- 搜索：顶栏放大镜，或在页面任意处按 `/`、Ctrl/⌘+K；↑↓ 选择，Enter 打开，Esc 关闭。条目来自页面结构，新增章节或小节只要标题带 id（精读是 `<section class="chap" id="sN">`），重新构建就会收录。
- 窄屏（≤860px）：顶栏只留站名、搜索、深浅色和菜单按钮；菜单展开成全屏一列，原理、场景两个下拉直接铺开。
- 配套阅读：`COMPANION` 指定源文件与发布名，`COMPANION_LINKS` 列出要改写的相对链接；源文件里出现新的本地链接时，构建的链接检查会报出来。
- 图解：公式改 `rollout-math.js`，`tests/site_rollout.cjs` 用 LLM-RL 精读 §7、§12 的算例核对；示意 token 和偏差在 `rollout.js` 的 `COLS`。改了数值，正文里引用的数（−0.38、±0.866 等）和首页示意轨迹要一起核对。路线图用 `W + '<步骤 id>'` 链到某一步。
- 颜色：只改 `tokens.css` 里的变量，浅色、跟随系统的深色、手动深色三处一起改；`tests/test_site.py` 会检查三处的变量名一致、所有用到的变量都有定义。

## 验收

`make test` 里的 `tests/test_site.py` 会构建一次站点（缺 markdown-it-py 时跳过），并用 Node 跑图解的算例。图解、搜索和菜单另有 jsdom 测试：`make site` 后运行 `NODE_PATH=<装了 jsdom 的 node_modules> node tests/site_rollout_dom.cjs` 和 `tests/site_nav_dom.cjs`。无头 Chrome 的 `--screenshot --virtual-time-budget` 在加载网页字体的页面上，遇到锚点滚动会截出空白页，这是截图方式的问题；验收截图应按真实时间等待（例如通过 DevTools 协议导航后再截图）。浏览器不允许从 `file://` 读取搜索索引，看搜索要用本地 HTTP 服务（`python -m http.server -d site/dist`）；`index.html` 是片段，本地直接打开没有字符集和视口声明，要套一层带 `<meta charset>`、`<meta name="viewport">` 的外壳再看。浏览器里还要看：课程每一章的动手实验（拖滑块、点切换，读数与图注一致，控制台无报错）、桌面与 390px 宽度、浅色与深色、导航下拉、路线图抽屉的打开 / 关闭 / 前后切换、从 `map.html#<知识点 id>` 直达、图解的步骤高亮与表格横向滚动、读本目录与搜索、精读的目录高亮和公式。
