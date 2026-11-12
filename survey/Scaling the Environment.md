---
title: "Scaling the Environment"
source: "https://zhuanlan.zhihu.com/p/1929697628448351324"
author:
  - "[[Thinkwee​]]"
published:
created: 2026-10-29
description: "本文同步更新在公众号：thinkwee的随笔 Scaling 环境在上一篇博文中，我们提到在 RL for LLM 时代，scaling 环境的重要性。类似前 LLM 时代，我们 scale 数据的数量和质量，在 RL 时代，我们 scale 环境的难度。我…"
tags:
  - "clippings"
---
[收录于 · thinkwee的随笔](https://www.zhihu.com/column/c_1929701506241794161)

haotian 等 36 人赞同了该文章

本文同步更新在公众号：thinkwee的随笔

**[Scaling](https://zhida.zhihu.com/search?content_id=260545833&content_type=Article&match_order=1&q=Scaling&zhida_source=entity) 环境**

![动图封面](https://pic2.zhimg.com/v2-d2742c1cd949fa00d9c0058fa23be09f_b.jpg)

- 在上一篇博文中，我们提到在 [RL for LLM](https://zhida.zhihu.com/search?content_id=260545833&content_type=Article&match_order=1&q=RL+for+LLM&zhida_source=entity) 时代，scaling 环境的重要性。
- 类似前 LLM 时代，我们 scale 数据的数量和质量，在 RL 时代，我们 scale 环境的难度。
- 我们可以从三个维度来衡量环境的难度：
- **生成难度** ：生成一个环境并在环境中收集新的问题 / 目标 / 任务时的难度
	- **解决难度** ：在环境中，智能体解决问题需要多高的智能水平
	- **验证难度** ：智能体完成任务之后，验证这个智能体的交付结果是否正确的难度
- 这些难度决定了环境是否容易构建，以及构建出来的环境是否足以训练强大的智能体。
- 一个严谨的术语上的区别是，验证往往指给定 ground truth， [verifier model](https://zhida.zhihu.com/search?content_id=260545833&content_type=Article&match_order=1&q=verifier+model&zhida_source=entity) 会判断 prediction 是否和 ground truth 一致；而 reward model 通常会在没有 ground truth 的情况下直接判断 prediction 的好坏。前者强调判断一致，后者强调得到 ground truth。本文为了方便讨论，不严格区分两者，毕竟如果难以得到 ground truth 的话，自然也就难以验证。而对于难以验证的问题，在 general reward model 的讨论下，也对应着难以建模 reward model。
- 每个维度都可以分为简单和困难，这种二分类主要是强调相对难度，即生成比解决困难，或者验证比生成容易。这种划分方式可以帮助我们梳理 scaling 环境时的目标和方向。在这种划分方式下，我们可以得到环境矩阵，其包含八个子空间。
- 值得注意的是，我们忽略了验证比解决困难的两个子空间，
- 因为大部分适用于 RL 的问题都存在 generator-discriminator/verificator gap，即判断策略好不好比得到一个最优策略容易。
	- 如果得到策略容易（比如提出一个数学猜想，或者对未来做一些预测），但是很难验证（需要高智力水平或者长时间来验证），那么在这个领域，需要解决的问题是完成验证，而不是提出猜想 / 策略。
	- 从这个视角来看，完成验证反而成为了需要学习的策略，而 “得到策略” 更像是生成问题
	- 因此这类子空间，如果要用 AI 的方式解决，则可以归为其他子空间，但在本文中，我们依然将其画出来，并标为灰色，代表其客观存在。

---

## 第一层，生成、解决、验证均简单

![](https://picx.zhimg.com/v2-5cc68aba71d56407ab8ac8baaeadd6ed_1440w.jpg)

- 这类任务无论从哪个角度都很简单，一般而言人类早已形成成熟的，鲁棒的模板或者规则，例如单位换算、拼写纠错、加减法等等
- 这类任务的策略可以用规则编写而成，无需使用复杂的 AI 系统学习
- 有趣的是虽然这是最简单的环境设置，但是大语言模型不一定是最好的策略，或者说，无需在该设置下成为最好的策略。例如加减法，进行无数次加减法，我们没有理论保障语言模型不出错，但计算器永远不会出错，又或者进行上亿位数字的加减法，语言模型的 context 无法装下，但是一个简单的大整数算法就能处理
- 这难道说明语言模型不行吗？当然不是，而是对于不同类型的问题，我们需要不同设计的智能。语言模型也可以简单的通过 function call 调用计算器或者写代码来解决这些问题。当简单的问题挑战了高级智能的 [鲁棒性](https://zhida.zhihu.com/search?content_id=260545833&content_type=Article&match_order=1&q=%E9%B2%81%E6%A3%92%E6%80%A7&zhida_source=entity) 时，高级智能可以通过归纳、推理，使用低级智能来解决这类问题。

---

## 第二层：解决或者生成很困难

![](https://pic3.zhimg.com/v2-4b40e36b6057d0b8ee8f0b26efebb868_1440w.jpg)

![](https://pic2.zhimg.com/v2-448b3ae6c5a37dd635319a459638c2a5_1440w.jpg)

- 这一层对应着当前 LLM 大部分的 RL 研究，两个代表性方向就是 [RLHF](https://zhida.zhihu.com/search?content_id=260545833&content_type=Article&match_order=1&q=RLHF&zhida_source=entity) 和 [RLVR](https://zhida.zhihu.com/search?content_id=260545833&content_type=Article&match_order=1&q=RLVR&zhida_source=entity)
- RLHF 对应着生成新的问题（收集数据）很困难的情况。对于产品级别的 LLM，我们需要从实际的用户使用日志中收集真实世界的 query，而不是在简单的数据集上完成偏好学习。因此构建有挑战的任务 / 目标非常困难。RLHF 一开始的挑战似乎在于很难验证，但一系列工作表明如果有了高质量的人类偏好数据，reward model 是足以学习到准确的人类偏好。好的数据包含两部分，好的提问，好的模型的回答（不仅仅是好的回答，而且是训练得到的更好的 [policy model](https://zhida.zhihu.com/search?content_id=260545833&content_type=Article&match_order=1&q=policy+model&zhida_source=entity) 的 rollouts），这一切依赖于将 on-policy RL 部署到产品级 LLM 里，通过 [数据飞轮](https://zhida.zhihu.com/search?content_id=260545833&content_type=Article&match_order=1&q=%E6%95%B0%E6%8D%AE%E9%A3%9E%E8%BD%AE&zhida_source=entity) 实现。
	- RLVR 对应着解决问题很困难的情况。在 LLM post-training 普遍使用 RLHF 两年之后，才出现 RLVR 范式。在 RLVR 应用于数学领域之前，数学题的资源并不缺乏，数学题结果也非常容易验证，但是在基座模型能力不够强的情况下，搜索的空间没有经过优化，我们难以在 RL 早期探索出得到正向反馈的策略。类似猴子敲键盘，虽然理论上可以敲出莎士比亚著作，但不知敲到猴年马月。但如果从一个好的基座开始 RL，就如同让一个文学博士敲键盘，敲出著作的概率要大大增加。现在人们意识到了 [pre-train](https://zhida.zhihu.com/search?content_id=260545833&content_type=Article&match_order=1&q=pre-train&zhida_source=entity) 一个优秀底座对于 RLVR 的重要性，很多 [mid-training](https://zhida.zhihu.com/search?content_id=260545833&content_type=Article&match_order=1&q=mid-training&zhida_source=entity) 的工作也开始兴起。

---

## 第三层：仅仅验证容易 / 仅仅生成容易

![](https://pic3.zhimg.com/v2-f92bb57ae5c32acca6c35ab8d6915764_1440w.jpg)

![](https://pic4.zhimg.com/v2-90739bb0590ade9b0cf23d4caecaaccd_1440w.jpg)

- 这一层对应着我们接下来探索的方向。虽然很难，但我相信随着人们投入的增加，这两类环境会被逐渐构筑起来，训练更高水平的智能
- 仅仅验证容易：生成和解决都很困难。一个典型的例子是，最顶尖难度的数学题。拥有标准答案的数学题永远容易验证，而当前世界上绝大部分高难度数学题也能被 LLM 解决，如果我们想要进一步提升智能，就需要更高难度的数学题。从何处收集？这是一个难题，需要人类最聪明的头脑不断的产生更难的（且人类已经解出）的难题，然后训练模型完成。这个过程显然不可持续也无法 scale up。人类最后的数学防线每年都可以更新，但会越来越单薄，而且人类可解的前提限制了这一类智能的上限。如果是 AI 出题、AI 解题，则违背了 [Generator-Verifier Gap](https://zhida.zhihu.com/search?content_id=260545833&content_type=Article&match_order=1&q=Generator-Verifier+Gap&zhida_source=entity) 。因此这类环境构建的难度在于资源（人类的智力资源）
	- 仅仅生成容易：验证和解决都很困难。这类任务主要的难点在于验证，即一些主观的 / 需要语义判断的 / 验证标准不统一的 / 需要高额时间成本或者人力成本验证的任务，例如艺术 / 文学创作、政策制定、教育和健康。在这些领域我们有海量的问题需要解决，但是很难判断 AI 能否解决这些问题。这个子空间一个重要的特征就是人的参与。AI 会作为人类文明的一部分，参与并影响人类的社会活动，从人类社会获得反馈。这是更加难以探索的一个方向，将人与 AI 作为一个整体的系统去优化。

---

## 最后一层：专家级别 / 超出人类级别

![](https://pic4.zhimg.com/v2-657048387662b79fda4751f2940a5a8f_1440w.jpg)

这个子空间无论从哪个维度来看，都很难。我们没法借助一个维度比另一个维度更加简单的特点来取巧去训练智能。我暂时无法给出这个子空间的例子，但其必然存在。也许到了这个层次，AI 会发展 AI， 监管 AI，利用 AI。
