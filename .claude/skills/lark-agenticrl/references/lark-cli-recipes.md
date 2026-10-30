# lark-cli 用法和坑

lark-cli 在 `/opt/homebrew/bin/lark-cli`，一律用 `--as user`。XML 语法的完整说明：`lark-cli skills read lark-doc/references/lark-doc-xml.md`。

## 查页面

```bash
# wiki 节点 → 文档信息（obj_token、父节点）
lark-cli api GET /open-apis/wiki/v2/spaces/get_node --params '{"token":"<wiki token>"}' --as user
# 列子页面
lark-cli api GET /open-apis/wiki/v2/spaces/7670536978357554148/nodes \
  --params '{"parent_node_token":"<wiki token>","page_size":50}' --as user
# 读内容：markdown 适合看，with-ids 的 XML 适合改
lark-cli docs +fetch --as user --doc "https://bcn8e71drq1u.feishu.cn/wiki/<token>" --doc-format markdown
lark-cli docs +fetch --as user --doc "https://bcn8e71drq1u.feishu.cn/wiki/<token>" --detail with-ids
```

`--doc` 直接给 wiki 链接就行。输出是 JSON，正文在 `data.document.content`。

## 改页面

```bash
lark-cli docs +update --as user --doc <链接或 docx id> --command <命令> ... --content @file.xml
```

|场景|命令|注意|
|---|---|---|
|改一句话|`str_replace --pattern "原文" --content "新文"`|**替换全文所有匹配**；没匹配上也返回 ok，要 fetch 回来按计数核对。pattern 要选全文唯一的一段|
|替换一个块（表格、标题、段落）|`block_replace --block-id <id>`|表格整张替换最稳|
|替换连续的一段|`block_replace --start-block-id A --end-block-id B`|A、B 要是同一层的兄弟块；顶层的 h1、p、table、callout，以及顶层列表里的 li 都可以当端点|
|替换一个列表|先 `block_insert_after --block-id <前面的标题>` 插新列表，再 `block_delete --block-id li1,li2,…`|`ol` 本身没有 id，要删的是顶层 `li` 的 id（逗号分隔），子 li 会跟着删|
|追加到文末|`append`||
|页面几乎是空的|对唯一的空段落 `block_replace`，或 `append`|不要用 `overwrite`，它会丢评论和资源块|

- 内容长的话写进文件，用 `--content @file.xml`。大块写入可能超过 2 分钟，Bash 的 timeout 要给到 600000。
- 每次写入以后块 id 会变，下一步要重新 fetch 拿 id。
- `str_replace` 改不了 cite、画板这类资源块。

## XML 片段

- **跨页链接：** `<cite type="doc" doc-id="<wiki token>" file-type="wiki"></cite>`
- **callout：** `<callout emoji="💡" background-color="light-blue" border-color="blue">…</callout>`。里面只能放 p、ul、ol，不能放表格、画板、代码块。
- **表格：** `<table><colgroup><col width="145"/>…</colgroup><thead>…</thead><tbody>…</tbody></table>`。单元格里可以放 p、ol、ul、pre；Metadata 表左列用 `background-color="rgba(245,246,247,0.9)"`。
- **两栏：** `<grid><column width-ratio="0.5">…</column><column width-ratio="0.5">…</column></grid>`
- **代码块：** `<pre lang="Bash"><code>…</code></pre>`，内容要做 HTML 转义。
- **Experiment 标题：**

  ```xml
  <h3 seq="auto"><span text-color="rgb(46,161,33)">[Done] </span><span text-color="rgb(222,120,2)">稳定性测试:</span><span text-color="rgb(100,37,208)"> </span><u><span text-color="rgb(100,37,208)">10.25～10.26</span></u></h3>
  ```

- **生成 XML：** 用 `scripts/fx.py` 里的 p、h、ul、ol、table、callout、grid、cite、code。嵌套列表写成 `(标题, [子项…])` 元组。写入前用 `xml.dom.minidom.parseString("<r>"+s+"</r>")` 检查一下格式。

## 链接到某一节

- **格式：** `https://bcn8e71drq1u.feishu.cn/wiki/<页面 token>#<标题块 id>`。块 id 从 `--detail with-ids` 的 XML 里取，不要猜。
- **写进正文：** 用 `str_replace`，content 里直接写 `<a href="…">文字</a>`，会渲染成链接。pattern 选全文唯一的一句话。
- **核对：** markdown 读回时链接显示成 `[文字](地址)`，所以原文的计数会变成 0。
- **顺序：** 标题块被 `block_replace` 以后 id 会变，指向它的链接就失效了。所以先把各节的结构定下来（插入或重写），最后再统一加链接；以后重写某一节时，要把指向它的链接一起改掉。

## 画板

- **导出：** `lark-cli whiteboard +export --as user --whiteboard-token <t> --output-type preview --output x.jpg`。扩展名必须是 .jpg。`--output-type raw` 导出节点 JSON。
- **预览没生成：** 导出的文件只有约 43 KB 时，是“加载中”的占位图。重新写一次画板再导出就好了。
- **写入：** `lark-cli whiteboard +update --as user --whiteboard-token <t> --input_format raw|mermaid|svg --source @file --overwrite`
- **跨文档复制**（`<whiteboard src=…>` 跨文档无效，会返回 partial_success，画板也没建出来）：
  1. 在目标位置插入 `<whiteboard type="blank"></whiteboard>`，返回结果里的 `new_blocks` 有新画板的 token；
  2. 导出源画板的 raw；
  3. 把 `type: "image"`、且 `image.token` 以 `<svg` 开头的节点改成 `{"type": "svg", "svg": {"svg_code": <原 token>}}`，否则写入时报 `field validation failed`；
  4. 按节点 id 改 `text.text`。文字长度尽量和原来差不多，文本框宽度是固定的，变长会换行、和别的内容叠在一起；
  5. 重新导入后文字会比原来稍宽。对会换行的 `text_shape` 把宽度放大 15～20%，居中对齐的同时把 x 左移一半增量；
  6. `--input_format raw --overwrite` 写入，导出预览，逐张看一遍。

  `scripts/board_copy.py` 把第 2～6 步串起来了。

## zsh 的坑

- `echo ======` 会报错：`=` 开头的词会被当成命令路径展开。分隔线改用 `echo '----'`。
- `grep --include=*.py` 要写成 `--include='*.py'`。
- 在 for 循环里拆 `"a b"`：`set -- ${=p}`。
