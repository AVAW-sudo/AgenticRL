---
name: lark-agenticrl
description: 维护 AgenticRL 项目的飞书文档：首页（项目描述 / OnePage 介绍 / TimeLine / 周报）、AgenticRL OnePage（proposal）、Survey OnePage（相关工作）、Experiment OnePage（实验记录）、Coding / Writing OnePage、Fable-HandOff、“AgenticRL: tmp”下的 rethinking 文档，以及把集群实验结果、Fable 等审查模型的反馈整理进飞书。当用户提到 AgenticRL 的飞书、OnePage、Experiment、周报、“把结果更新到飞书”“整理 Fable 的结论到飞书”、或给出 bcn8e71drq1u.feishu.cn 下 AgenticRL 相关链接时使用。也用于用 lark-cli 读写这些页面和画板。
---

# AgenticRL 的飞书文档

AgenticRL 的研究记录以飞书为准。这个 skill 从 AutoCredit 的 `lark-autocredit` 搬过来：写法和改页面的流程是用户在 AutoCredit 上一条条确认过的，照用；页面结构见 [references/page-structures.md](references/page-structures.md)，可以按 AgenticRL 的需要改。用户对这些页面的要求是：**读起来有逻辑、有因果，只写研究需要的信息**。通用的研究写作原则见 `wj-report` skill（`/Users/wangjing/code/WJ-Skills/skills/research/wj-report`，Why → What → How → Evidence → Takeaway），写之前先读。

研究方向还没定。用户确认方向以前，页面上只放结构和灰字的写法提示（2026-10-29 建页时写的），不替用户写研究内容；填正式内容时把对应的灰字提示删掉。

## 页面地图

wiki 空间 `7670536978357554148`。链接格式 `https://bcn8e71drq1u.feishu.cn/wiki/<token>`。

|页面|wiki token|写什么|
|---|---|---|
|AgenticRL（首页）|`LXB5wuyX5i3A0HkWnkGcyUTTn8d`|项目描述、OnePage 介绍、预期 TimeLine、周报 LOGS|
|AgenticRL OnePage|`EPNNw6SxxiyOmZklhckcNUpNnkb`|proposal：MetaData、总述块、问题定义、现有方法归纳、核心难点、整体方案、架构、数据 / 训练 / 测试方案|
|AgenticRL Survey OnePage|`BTfEwJRfZijUk5knFkucWSz4nef`|相关工作：总结表 + 按路线分节|
|AgenticRL Experiment OnePage|`A3fXw9rJGiSeQ1kRXkxcceMmnQc`|实验记录：每个里程碑、每个实验的 Metadata / Setting / 结果 + 分析 / TODO|
|AgenticRL Coding / Writing OnePage|`XbLGw8fh9iSv76kWyHHclmHFnkg` / `HjBbwK0Iui7pc4kxcOzcNZGonFd`|代码设计 / 论文写作|
|AgenticRL: Fable-HandOff|`PDgXwJbaLiatp8k42lQcIq99n3d`|和 Fable 的对接 prompt 记录|
|AgenticRL: tmp（顶层）|`CYc6w6y7JiGAPikMuzFcwXSLnOh`|用户手写的 rethinking 文档放在它下面|
|背景阅读（顶层“Great RL Infra”下）|`O89kwdeZciitu4kQ48VccvvXnbf`（Agentic RL 算法及 Infra 全解读）、`Le5NwXkQHiBEMNkYXcnc8GdTnee`（RL 算法及 Infra 全解读）|用户之前写的综述，只读|

## 写法：语言平实直白，叙述有因果

这是用户最看重的两点，其他规则都是补充。

**语言平实直白。** 用完整的句子，像跟同事解释一样说清楚。不用箭头 → 和压缩短语（如“信号不稀”），不要 AI 味的包装词，也不要为了短而省掉主语和连接词。列表用编号，每层三四条，子项写短句。

**叙述有因果。** 每一条都写出前因后果：为什么做 → 怎么做 → 结果 → 为什么是这个结果 → 所以怎么办。只把数字和结论摆在一起（“外观闪变上线 88%；数量守恒 11%，还没修。M1 用 v1。”），用户会认为“没有原因、没有逻辑、没有结果”。原因是推测的，就写“推测”；没查清的，就写“原因还没查清”。

**段落的形状：先一句结论，再一条一件事。**（10-29 用户指定的写法）每段先用一句加粗的话把结论说成人话，下面用编号列表，一条只讲一件事：事实和数字一条，“但是”一条，“所以”一条。不要把四五个事实用冒号、分号串进一句；不要先下判断、后给事实；不要用比喻（“被全局奖励拖住了”）和压缩说法（“只能算信号”“诊断性 pilot”“go / no-go”“金标准”），改成直接说清楚（“还不能说明局部 credit 更好”“11.03 要确定 14B 每轮能不能在 60 分钟以内，不能就换 5B”）。表格单元格也写完整的句子，不用分号串短语。

**加粗和颜色：让大量内容看得清。**（照 1028 汇报页的做法）只给关键判断和关键数字加粗；好的结果用绿色加粗 `rgb(46,161,33)`，问题和差的数字用红色加粗 `rgb(216,57,49)`，写法是 `<b><span text-color="…">文字</span></b>`。表格里只给要比较的那几个数上色（比如“不处理 51%”红、“motion anchor 96%”绿）。不要整段上色，也不要同时加粗名词、方法和指标。

**形式跟着内容的关系走，不要偷懒用大段文字。**（10-29 用户批评 OnePage“很多偷懒的做法”）比较几个方法或方案时用表格（方法 | 怎么做 | 还缺什么）；几条路线一步步演进时，画一张 mermaid 流程图（`<whiteboard type="mermaid">`，节点写“路线 + 代表工作 + 解决了什么”，连线写“留下的问题”），画完导出预览看一遍；难点、循环这类多维信息用表格（难点 | 例子 | 不处理会怎样 | 我们的做法）。现有方法要按研究问题往下推：每条路线解决了前一条留下的什么问题、怎么做、又留下什么，最后一张归纳表落到我们要补的那一块；不要写成“代表工作：A、B、C。局限：……”的名单。

**每个概念、每个对照组第一次出现都要讲清楚，句子要让没参与讨论的人也读得懂。**用户否掉过的句子：“共同演化是否必要，取决于固定检查库时‘训练分和独立评审的差距’会不会随训练拉大。只用 VideoAlign 的长程训练（A 组）可以先回答这一点。”问题是没说差距是什么、为什么拉大就说明需要共同演化、A 组是什么。改成：先说怎么判断（看训练分和独立评审的分数会不会越拉越开），再说为什么（检查库固定时，模型学会绕过检查，训练分继续涨、真实质量不涨），最后给已有的证据（M1 只用 VideoAlign 训到第 50 轮，样本的 VideoAlign 有 80% 比真实视频高）。

**现在的标准写法（2026-10-29 用户在 AutoCredit 上确认“这个风格还可以”），写之前先看这两个例子：**

- **相关工作、方法对比：OnePage“现有方法归纳”的“细粒度 credit”一节**（writing-examples 第 9 节）。一段话交代这类方法想解决什么；一张表（拆到哪里 | 代表工作 | 依据从哪来 | 问题），问题那一列的关键短语标红；一句加粗的结论；三四条编号，每条一个理由；最后一条加粗写“所以下一个问题是……”，接到下一节。
- **实验结果：Experiment“M1-final 第一批”的结果 + 分析**（writing-examples 第 10 节）。一句加粗的结论；一张表，要比较的数字标红标绿；编号列表一条一件事，原因放在加粗的小标题后面，引用别的实验用子项链接；第二个结论再起一句加粗；最后用“但……所以……”收住，结论加粗。

更早认可的两个例子（检查库 v2 的因果写法、首页周报的“因为……所以……”）仍然有效；它们的全文、否掉的原句和改法都在 [references/writing-examples.md](references/writing-examples.md)。

补充规则：

1. **只写研究需要的信息：问题、设置、结果、结论、下一步。** 不写过程：代码审查、和官方实现对拍、冒烟、debug、我们自己的 bug 导致的失败重跑、集群端口和断连修复、“飞书写好了”。用户原话是“debug 没有什么可骄傲的”。要删就大刀阔斧地删。
2. **立场是用户的。** 首页和 OnePage 写的是用户的方向。审查模型（Fable 等）的观点写在 rethinking 文档里，并注明来源，不要把审查者的结论写成项目定位。曾经把 Fable 的“不要 claim 新的 RL 算法”写进首页“明确排除”，和用户的想法相反。
3. **用户手打的文字原样保留。** 转给另一个模型时原样贴，单独放一个 markdown，typo 也不改。在用户的问题文档里补回答时，不改原问题，回答插在问题后面或“第一性原理”一节里。
4. **数字要有出处，放在它支撑的那句话里。** 实验数字来自 handoff 分支的报告（`git show origin/<分支>:handoff/<文件>`）；论文信息来自 arXiv 摘要页，没核实的标出来。
5. **英文里本来就这么叫的词，直接用英文。** recipe、checkpoint、probe / probe set、pre-check、motion collapse、reward hacking、trust region、reward field、deconfounding、stutter、loss、batch 这类词不要硬翻成中文。用户否掉过的：“旧配方”“探针”“运动塌缩”“画面投机”“信任域”“修法预检”，原话是“配方这个词好难听呀，你要用英文就用英文，别强行用中文”“像运动塌缩这种也应该用英文”“修法预检四个字也很难听，pre-checking 就是 pre-checking”。整句仍然用中文写，只是术语保留英文；中英文之间加空格，紧挨中文标点时不加。物体运动、帧间差这类普通的中文描述照常用中文；中文能说顺的就用中文（比如“修法”改成“解决办法”）。
6. **英文术语第一次出现时，在括号里讲清楚它是什么、怎么做。** 例如“probe set（固定的 64 条“首帧 + 文本”，每次评测都用同一批 prompt 和同一个 seed 生成，不同 checkpoint 可以逐条比较）”。每个页面各自算第一次；句子本身已经讲清楚的（如“trust region 挡住一步走太远的样本”）不用再加括号；第一次出现在链接文字里时，说明加在第一处正文里。同一个词在不同语境意思不同的（比如可解释性里的 probe 是“在中间层特征上训练一个小分类器”），每种意思第一次出现时都要说明。

> references/writing-examples.md 里的例子都来自 AutoCredit，看的是写法，不是内容。

## 改页面的流程

1. **先读现状。** `lark-cli docs +fetch --as user --doc <链接> --doc-format markdown` 看内容，`--detail with-ids` 拿块 id。
2. **确认用户有没有手动改过。** 和上一次自己写入后的快照比一下（快照存在 scratchpad 或 `docs/feishu_<日期>/`）；用户改过的地方不能覆盖，要合并。
3. **小改用 `str_replace`，整节重写用区间 `block_replace`。** 生成 XML 用 [scripts/fx.py](scripts/fx.py)，批量短语替换用 [scripts/feishu_sr.py](scripts/feishu_sr.py)。命令和坑见 [references/lark-cli-recipes.md](references/lark-cli-recipes.md)。长中文内容用 conda 环境的 Python 3.11 生成（系统自带的 python 3.9 遇到长中文行会报编码错误）；正文里的尖括号写成 `&lt;` `&gt;`，否则会被当成标签吞掉。
4. **读回核对。** 再 fetch 一次，检查：标题结构对不对；画板数量对不对；新写的正文和表格里有没有加粗和红绿标记（`--detail with-ids` 里数一下 `rgb(216,57,49)` 和 `rgb(46,161,33)`）；有没有残留的过程词（审查、对拍、冒烟、代码问题、已修）和箭头；`str_replace` 会替换所有匹配，就算一处都没匹配上也返回 ok，所以要按计数核对。
5. **回复用户时**，列出改了哪些页面的哪些节，附链接；推测的内容单独说明。

## 新结果回来时要改哪里

一个实验有了结果，按下面的顺序更新，各处说法要一致：

1. Experiment OnePage 里这个实验的小节：标题标签（`[Doing]` 改 `[Done]` 或 `[Error/Bad]`）、Metadata 的 log 链接、结果 + 分析（按因果写）、TODO；
2. Experiment 里这个里程碑的总述块：对应问题的“现状”，以及“实验阶段及结论”；
3. OnePage：MetaData 的“当前阶段”、总述块的“实验效果”、探索实验表的“结论”列、训练方案的“结果汇总”表；
4. 首页：周报加一行或补当前这一行（进度、遗留卡点、TODO，都写原因）；
5. Survey：只有当结果改变了对某个方法的判断时才改。

## 新加实验和实验之间的引用

1. **新加一个关键实验（会出工单、占卡、结论会影响后面的决定），先在 Experiment 里开一节再跑。** 标题标签 `[Doing]`，结果 + 分析里写清：为什么做、为什么现在做、结果怎么读、结果出来以后怎么用。
2. **结果 + 分析里引用另一个关键实验时，用子项，不在主句里插链接。** 主句照常写完整的因果推理；下面加一个子项，以链接到的那一节开头，冒号后写那一节得出的结论（直达链接见 lark-cli-recipes 的“链接到某一节”）。引用的不是关键实验时，不单独开节，结论直接写在提到它的地方。
3. **TODO 里的候选实验** 写清它回答什么问题、什么条件下才跑；真要跑时再开一节。

整理审查模型的反馈：按用户的问题逐条回答，每条标依据类型（已有证据 / 要做实验 / 建议），保留用户原问题，写法同上。

## 画板

- 新画板最简单的是 mermaid：`<whiteboard type="mermaid">…</whiteboard>`，画完导出预览看一遍。
- 现有画板跨文档复制时，`<whiteboard src=token>` 不生效。要用 [scripts/board_copy.py](scripts/board_copy.py)：先导出 raw，把内嵌 SVG 的 image 节点转回 svg 节点，按 id 改文字，放宽文本框，再整板写入新的空白画板。细节见 lark-cli-recipes 的“画板”一节。
- 复杂的架构图、流程图可以用 `design-lark-chart` skill 生成。
