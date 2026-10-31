# 读本使用的论文与官方原图

核验、下载与实际看图日期：2026-10-31（America/Los_Angeles）。这次只补充插图及其出处，没有重新执行整份调研。两张图共 **713,659 bytes**（约 697 KiB）；文件下载后未裁剪、重画、压缩或改字。下列中文说明是本读本的解释，不是原作者图注，也不表示原作者认可本读本的判断。

## ReAct：外部反馈怎样进入下一次决策

- 本地文件：[react-2210.03629v3-fig1.svg](react-2210.03629v3-fig1.svg)，585,810 bytes；原始 SVG，`viewBox="0 0 641.9181 524.8044"`。
- 论文：*ReAct: Synergizing Reasoning and Acting in Language Models*，arXiv:2210.03629 **v3，2023-03-10**；首次发布 2022-10-06。版本及作者以[版本页](https://arxiv.org/abs/2210.03629v3)为准。
- 作者：Shunyu Yao、Jeffrey Zhao、Dian Yu、Nan Du、Izhak Shafran、Karthik Narasimhan、Yuan Cao。
- 图号：**Figure 1**，包含 HotpotQA 的四种 prompting 方法，以及 ALFWorld 的 Act-only / ReAct 示例。该图来自 [arXiv 官方 HTML 的 Figure 1](https://arxiv.org/html/2210.03629v3#S1.F1)，不是项目首页的另一张概念图。
- 下载原 URL：<https://arxiv.org/html/2210.03629v3/teaser-new.svg>。
- 使用许可：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。该版本的 arXiv HTML 明示此许可，版本页的 “view license” 亦指向它；不是从代码许可证推定论文许可。图注保留作者、标题、版本、图号、来源与许可，注明“原图未改动”。
- SHA-256：`d4277ad3b71e43c8580114953ce0f378d1585bf4c4cd3b52a48d7f930e67e7d4`。

**读图。** 先看右上角：模型发出 Search 动作后，Obs 是工具返回的信息；下一段 Thought 再依据它决定搜索什么。这给读者一个具体的 agent 执行循环。左下角则展示一种失败：已经收到 “Nothing happens”，仍然重复原动作。图中 Thought 和 Act 由模型生成，Obs 由环境提供，二者不能混成模型独自写出的一段文本。[原图及 §2](https://arxiv.org/html/2210.03629v3#S2)

**不能证明什么。** 这是若干执行轨迹的示例图，不是 RL 参数更新图，也不能凭成功和失败示例推断平均效果，更不能把可读的 Thought 当作模型内部决策的忠实因果解释。论文主要 prompting 设置使用冻结模型；本图不表示每次获得 Observation 都在训练模型。[§2](https://arxiv.org/html/2210.03629v3#S2)

**实际看图与展示建议。** 已用独立 Chrome 临时页面渲染原始 SVG，再用 `view_image` 检查：完整图和文字可正常显示，SVG 没有外部资源引用。Quick Look 生成的方形缩略图会截掉右侧，不能拿它替代原图。正文可缩略展示，但需要提供“放大原图”；390 px 屏幕上不应强求读者直接读完整张缩略图。推荐放在 core 的执行循环解释后。临时预览文件不属于交付资产。

## AReaL：轨迹送去训练，新权重再送回采样

- 本地文件：[areal-2505.24298-fig2.png](areal-2505.24298-fig2.png)，127,849 bytes，**1397 × 512 px**。
- 作品：AReaL 官方仓库的 `assets/figures/arch.png`。它对应论文 *AReaL: A Large-Scale Asynchronous Reinforcement Learning System for Language Reasoning*，arXiv:2505.24298 **v1，2025-05-30，Figure 2** 的架构图；已逐图目视核对布局、组件和箭头。仓库文件分辨率更高，与 arXiv HTML 的 `overview.png` 不是同一字节文件。图号及机制说明参见[论文 Figure 2 与 §4.1](https://arxiv.org/html/2505.24298v1#S4.F2)。这里展示早期论文架构，不声称这是当前 AReaL 全部服务结构。
- 作者：Wei Fu、Jiaxuan Gao、Xujie Shen、Chen Zhu、Zhiyu Mei、Chuyi He、Shusheng Xu、Guo Wei、Jun Mei、Jiashu Wang、Tongkai Yang、Binhang Yuan、Yi Wu。官方仓库版权声明：**Copyright 2025-2026 AReaL Team**。
- 仓库快照：`d25f2929b2a1e962e9d366717fbf872ab46a4997`；[固定版本图文件](https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/assets/figures/arch.png)。
- 下载原 URL：<https://raw.githubusercontent.com/areal-project/AReaL/d25f2929b2a1e962e9d366717fbf872ab46a4997/assets/figures/arch.png>。
- 使用许可：**Apache-2.0，依据官方仓库这份文件的发布许可**。[同一快照 README](https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/README.md)声明项目采用 Apache-2.0；[同一快照 LICENSE](https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/LICENSE)随图原样保存在 [AReaL-LICENSE.txt](AReaL-LICENSE.txt)。已检查该快照的完整 Git tree：`assets/` 与 `assets/figures/` 没有另外的 LICENSE / NOTICE / 版权覆盖文件，仓库根目录没有 NOTICE；[LEGAL.md](https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/LEGAL.md)指向的[法律说明](https://github.com/areal-project/community/blob/main/LEGAL.md)只规定中英文代码注释的优先级，没有图像排除条款。
- **许可来源不能混用：** arXiv v1 论文页面标为 CC BY-NC-ND 4.0；本次下载和复用的是官方仓库中按项目 Apache-2.0 发布的图文件，不能据此把论文全文重新标成 Apache-2.0。分发图文件时保留随附的 Apache 许可证副本与版权声明。[Apache-2.0 正文](https://www.apache.org/licenses/LICENSE-2.0)
- SHA-256（PNG）：`841f7f006a15e3584748cf2f97aaf8a3ef4c6d34336fb86a8e6997689cc3ebcf`。
- SHA-256（原样许可副本）：`741b336b77e0681e75c7fd308564c562479a22facfd5a6c4e370f40d95d2f95c`。

**读图。** 从左到右沿蓝线看：Rollout Worker 负责生成回答，Controller 收集轨迹和奖励，经 Buffer 凑成训练批次；Trainer Worker 更新模型。再沿紫线回看：新参数要送回生成端。两条路径并行推进时，轨迹产生所用的参数与训练时的参数可能已经不同，这正是读者需要理解的 staleness 来源。红线还表示该版本能中断生成来装载新参数；因此一条长回答内部也可能跨过参数版本。[论文 §4.1–4.2](https://arxiv.org/html/2505.24298v1#S4.SS1)

**不能证明什么。** 架构图只解释职责和数据流，不能证明吞吐提升多少，也不能证明异步训练必然提高最终成功率。这里的 Buffer 也不能被读成“样本可以无限反复重放”：论文该版本说明其中数据只使用一次。图中没有画出完整的 staleness 控制和损失函数，不能仅靠箭头推断怎样消除 off-policy 偏差。[论文 §4.1–§5](https://arxiv.org/html/2505.24298v1#S4.SS1)

**实际看图与展示建议。** 已用 `view_image` 检查官方仓库 PNG，并另行查看论文 Figure 2 以核对对应关系。图中文字、箭头、图例清楚，建议以白底展示，点击可看原尺寸。适合接在 systems 的异步采样 / staleness 可视化之后，让简化教学图与真实系统结构相互对照。

## 给页面集成者的约定

1. 原图按比例显示，不裁剪、不重画；可在图外添加中文导读和图注。两张原图均未修改。
2. 最终离线 HTML 若将图片变成 data URI，应保留每张图的出处和许可。AReaL 的完整许可证也应随最终产物交付；单文件产物可以在可展开的许可区内保留原文。
3. 推荐图注短版：
   - “ReAct，Yao、Zhao、Yu 等，arXiv:2210.03629v3（2023-03-10），Figure 1。CC BY 4.0；原图未改动。”
   - “AReaL 官方仓库架构图，对应 Fu、Gao、Shen 等，arXiv:2505.24298v1（2025-05-30），Figure 2。Copyright 2025-2026 AReaL Team；仓库图文件按 Apache-2.0 发布；原图未改动。”

本账本仅描述上述两个文件及其许可依据，不把图片作者的许可扩展到本读本其他内容。
