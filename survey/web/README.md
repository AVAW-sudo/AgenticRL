# 交互读本的维护

交付文件为 [`../AgenticRL_交互阅读.html`](../AgenticRL_交互阅读.html)。九章导读、十一篇原文及所需样式、脚本和图解全部内置；可直接双击或拖进浏览器。外部论文、GitHub 链接需要联网，核心阅读与交互不需要网络。没有模型调用、训练、后台服务、用户跟踪或外部字体。

## 从来源重建

在仓库根目录执行，使用个人已有 Python 环境或新的虚拟环境：

```bash
python -m pip install -r scripts/survey/requirements.txt
python scripts/survey/build.py
python scripts/survey/build.py --check
```

`build.py` 只读取显式列出的十一份 Markdown，不扫描用户的其他笔记。它渲染引用、表格和目录，给章节分配独立锚点，将正文互链改为文件内部导航，并记录原文 SHA256。现有少量公式用离线 HTML 数学排版；出现新公式时，构建会要求补充对应表达，避免默默损坏公式。每幅原文 Mermaid 在资料页保留定义，并链接到对应的具体图解；新增未映射的图会使构建报错，避免误跳到不相关的旧图。

- `shell.html`、`base.css`、`app.js`：页面外壳、路由、全文检索、资料目录和打印当前章节。
- `core.*`：执行与学习、框架阅读入口、经典范式和多维进度。
- `environment.*`：环境设计与基础设施两章；任务构造与验收图、二元奖励组的反馈差异、恢复范围、持续任务供给与 worker 分配。
- `systems.*`：串行加速、固定任务调度、策略概率与 mask、staleness 的版本差与过滤。
- `vision.*`：隐藏状态、局部比较、advantage 与 baseline、验证器与例内任务真值。
- `research.*`：近期工作时间线与四个研究方向的分支过程。
- `assets/`：ReAct 与 AReaL 的官方图，逐图来源、版本、许可和读图说明见 [SOURCES.md](assets/SOURCES.md)。构建时按原始字节内嵌进 HTML，复制单个交付文件即可离线看图。

各模块注册 `window.SurveyModules` 中的初始化函数，纯教学计算放在 `window.SurveyMath`。不通过 fetch 加载数据，不依赖 CDN。修改源文件后重新生成交付 HTML，不直接改生成文件。

## 证据与演示

基础调研沿用 2026-10-29 / 30 快照，环境专题采用 2026-11-05 的三篇新稿；阅读范围保留在各篇原文中。交互中的时间、概率和简化状态都是明确标注的教学设定；除非另行采集实验，不能改成“实测”。原文正文和图解有不同作用，不能只维护图解而让原文落后。

## 验收

```bash
make test
python scripts/survey/build.py --check
node tests/survey_models.cjs
node tests/survey_environment.cjs
```

仓库测试检查单文件资源完整性、内链、ID、十一份原文指纹、JS 语法与教学计算关键不变量。Node 不存在时只跳过 JS 一项，不影响其他 Python 测试；它不是阅读文件的依赖。

如需 DOM 整合测试，可把测试依赖安装在忽略目录内：

```bash
npm install --prefix runs/survey-check jsdom@26.1.0 --ignore-scripts --no-audit --no-fund
NODE_PATH="$PWD/runs/survey-check/node_modules" node tests/survey_dom.cjs
NODE_PATH="$PWD/runs/survey-check/node_modules" node tests/survey_environment_dom.cjs
```

这个检查会以本地文件 URL 加载生成内容，验证导航、搜索、控件与状态变化；它不渲染布局，不能替代浏览器视觉验收。

浏览器还需检查：桌面与 390px 视口、章节和原文导航、搜索定位、模型更新开关、调度时间窗、隐藏状态操作、检查器误判、研究流程的继续与停止分支。文字、图中标签和控制项不能重叠或靠缩小到难以辨认来适应屏幕。键盘应能触达所有控件，动态结果有文字说明。

机制演示使用原生 HTML / CSS / SVG；两张官方图保留原文件并提供放大、横向滚动和出处。浏览器打印保留当前章节。本文没有把 Markdown 原文中的论文结果重新复现。

环境专题还需验收：两章与三篇原文的直接导航、四幅原图定义对应的图解跳转；奖励组概率的边界与重置；恢复前后各层状态的差异；固定 worker 总数下完成比例与吞吐的变化。调度例子使用持续补充的任务队列，不与旧的四任务时间线混用。桌面、390px 窄屏和离线文件均需检查，DOM 测试不能代替排版验收。

## 文字维护

2026-11-05 将环境专题接入九章导读与十一份原文。旧 credit 候选仍完整保留，但导读明确它适用于任务、评分和恢复可靠之后；TASTE 与候选方向原文页首有带日期的更新说明，原 Markdown 不被改写。侧栏仍使用“交互导读 / 完整原文”两套目录，原文目录按环境专题和原有调研分组。

2026-10-31 按细读反馈重写了七章导读及交互动态文案：先讲具体过程，再解释首次出现的概念，最后说明证据与限制。新增或展开的本质分析使用 `blockquote.takeaway.editorial`，并标明是作者判断；它不是论文原话。原有八篇 Markdown、演示数据和研究流程保持原含义。以后修改文案时也要读 JavaScript 中生成的提示，不能只审 HTML 静态正文。

同日的后续反馈要求专业术语更醒目。本版用术语开头的标题与定义块建立阅读入口，用关键句强调因果关系，作者判断另置引用块；保留 baseline 等英语术语。侧栏可直接进入八篇原文。新增 staleness 与 advantage 演示使用独立的教学设定：前者不把版本差当成概率比，后者固定 continuation policy 后才改变当前动作分布。验收还要检查这两个控件的数值、空集合、重置，以及官方图的离线显示和放大。

侧栏把“交互导读 / 完整原文”分成两套可切换目录，一次只显示一套；跳转章节、原文或搜索结果时自动跟随。切换目录不改变正在读的正文，移动菜单打开时聚焦当前目录按钮。这样保留八篇原文的逐篇入口，同时避免把七章导读与八篇全文混成十五章。
