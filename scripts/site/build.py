"""Build the Great RL reading site into site/dist/.

Usage: python scripts/site/build.py [--out DIR] [--standalone DIR]
Needs the same build-only requirements as scripts/survey/build.py (markdown-it-py).

The top bar is 首页 · 原理 · 场景 · 路线图 · 资料库. 原理 and 场景 are the course (site/src/course.json):
chapters numbered in list order, the principle chapters first, then the scenes. The roadmap and the
library are both indexes into that one course.

Pages:
  index.html     home page, written as a fragment (no <!doctype>/<head>/<body>) because it is the
                 page a claude.ai artifact wraps in its own document skeleton
  learn-*.html   principle chapters (site/src/learn/), each ending in further reading from library.json
  scene-*.html   scene chapters (site/src/scenes/), same further reading
  map.html       roadmap: one stage per chapter; points in site/src/map-data.js name their chapter and
                 section, and the build injects each chapter's section titles and lab anchors
  library.html   everything outside the course (site/src/library.json), by chapter and by type
  rollout.html   walkthrough: one trajectory turned into one update (math in site/src/rollout-math.js)
  reader.html    the survey documents and the archived early guide from survey/web, with site fonts and
                 navigation; its figures are copied to assets/ and linked instead of embedded
  *.html         the five RL-Infra deep dives from survey/RL-Infra and the infra roadmap, wrapped with the
                 shared theme
The source files under survey/ are read, never modified.
"""
from pathlib import Path
import argparse
import html
import importlib.util
import json
import re
import shutil
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts' / 'survey'))  # survey/build.py imports its sibling assets.py
_spec = importlib.util.spec_from_file_location('survey_build', ROOT / 'scripts' / 'survey' / 'build.py')
survey = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(survey)

SRC = ROOT / 'site' / 'src'
WEB = ROOT / 'survey' / 'web'
INFRA_DIR = ROOT / 'survey' / 'RL-Infra'
DEFAULT_OUT = ROOT / 'site' / 'dist'

FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
         '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600'
         '&amp;family=Noto+Serif+SC:wght@400;600;700'
         '&amp;family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;0,8..60,700;1,8..60,400&amp;display=swap">')
THEME_INIT = ("<script>try{var t=localStorage.getItem('agenticrl-theme');"
              "if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t)}catch(e){}</script>")
# Series order follows the articles' own "上一篇 / 前三篇" references.
# The short names are the ones the roadmap uses in its source labels ("RL Infra §13").
INFRA = [
    ('llm-rl-slime.html', 'LLM 强化学习与训推一致性', 'LLM-RL'),
    ('rl-infra-slime.html', 'RL Infra 结构与流水线', 'RL Infra'),
    ('agentic-rl-slime.html', 'Agentic RL 算法与 Infra 基础', 'Agentic RL'),
    ('env-sandbox-slime.html', 'Agentic RL 环境与沙箱', '环境与沙箱'),
    ('nano-videogym.html', 'nano-videogym 设计', 'nano-videogym'),
]
# Companion reading notes outside the numbered series, published under an ASCII name.
COMPANION = ('infra-roadmap.html', ROOT / 'survey' / '2026-11-12_Agentic_RL基础设施技术路线.html',
             'Agentic RL 基础设施：技术路线与未决问题', '基础设施路线')
COMPANION_LINKS = {
    '2026-11-12_Agentic_RL基础设施技术路线.html': COMPANION[0],
    '2026-11-12_Agentic_RL基础设施技术路线.md': COMPANION[0],
    '2026-11-05_环境基础设施.md': 'reader.html#doc-env-infra',
    'RL-Infra/rl-infra-slime.html': 'rl-infra-slime.html',
    'RL-Infra/env-sandbox-slime.html': 'env-sandbox-slime.html',
}
# The deep dives link to each other through their earlier claude.ai artifact URLs.
ARTIFACT_LINKS = {
    'https://claude.ai/artifact/8ZCArhWB3FHYs2KrD8tFBi': 'llm-rl-slime.html',
    'https://claude.ai/artifact/G6VjvmvrXzTh31ByJ3ftkv': 'rl-infra-slime.html',
    'https://claude.ai/artifact/9zcgFoSjzqTEqmGBAPwQQu': 'agentic-rl-slime.html',
    'https://claude.ai/artifact/2MXUot4USZDn3ntS8Fdmns': 'env-sandbox-slime.html',
}
CARET = '<svg class="caret" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>'
MOON = '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="currentColor"/></svg>'
SUN = ('<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor"/>'
       '<path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" '
       'stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>')
SEARCH = ('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.2" fill="none" stroke="currentColor" stroke-width="1.8"/>'
          '<path d="m15.2 15.2 5.3 5.3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>')
MENU = ('<svg class="i-menu" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" '
        'stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>')
CLOSE = ('<svg class="i-close" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" '
         'stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>')


def read(path):
    return Path(path).read_text(encoding='utf-8')


def esc(text):
    return html.escape(text, quote=True)


def chapters():
    """The nine guide chapters, taken from the reader's own sidebar so the two never drift apart."""
    found = re.findall(r'<a href="#(chapter-[\w-]+)"><span>(\d+)</span>([^<]+)</a>', read(WEB / 'shell.html'))
    if len(found) != 9:
        raise ValueError(f'Expected nine chapters in shell.html, found {len(found)}')
    return found


def course():
    """Parts and chapters from site/src/course.json. A chapter whose source is not written yet is skipped
    (with a note) so a draft never breaks the build; tests require every listed chapter to exist."""
    data = json.loads(read(SRC / 'course.json'))
    parts, flat = [], []
    for part in data['parts']:
        kept = []
        for ch in part['chapters']:
            src = SRC / ch['src']
            ready = src.is_dir() if ch['kind'] == 'scene' else src.with_suffix('.html').exists()
            if not ready:
                print(f'course.json: {ch["file"]} skipped, {ch["src"]} not written yet', file=sys.stderr)
                continue
            ch = dict(ch, part=part, n=len(flat) + 1)
            kept.append(ch)
            flat.append(ch)
        parts.append(dict(part, chapters=kept))
    return parts, flat


COURSE_PARTS, COURSE = course()
COURSE_FILES = {ch['file'] for ch in COURSE}
COURSE_BY_KEY = {Path(ch['src']).name: ch for ch in COURSE}  # 'rl', 'llm-rl', …, 'dreamina', 'cua': the ch field in map-data.js
# Everything outside the course: listed per chapter and by type on library.html, and as each chapter's 延伸阅读.
LIBRARY = json.loads(read(SRC / 'library.json'))
LIBRARY_ITEMS = {item['id']: item for item in LIBRARY['items']}
LIBRARY_TYPES = {t['id']: t for t in LIBRARY['types']}
LIBRARY_PAGES = {'library.html', 'reader', 'rollout', COMPANION[0]} | {name for name, _, _ in INFRA}


def map_points():
    """(id, name, chapter key, course section) for every roadmap point, in map-data.js order."""
    return re.findall(r"\{ id: '([\w-]+)', n: '([^']+)', ch: '([\w-]+)', sec: '([\w-]*)'", read(SRC / 'map-data.js'))


def map_route():
    """Point ids of the roadmap's short list ("时间不够，先掌握这些"), in order."""
    block = re.search(r'const ROUTE = \[(.*?)\];', read(SRC / 'map-data.js'), flags=re.S).group(1)
    return re.findall(r"'([\w-]+)'", block)
# Figures inside course chapters and scene pages keep a sans face, so label widths stay what the drawings were checked with.
BOOK_FONTS = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700'
              '&amp;family=Noto+Sans+SC:wght@400;500;700&amp;display=swap">')


def nav(active):
    """Top bar: 首页 · 原理 · 场景 · 路线图 · 资料库. 原理 and 场景 list the course; everything outside the course
    (walkthrough, deep dives, companion, reader) lives in 资料库, so those pages light up 资料库."""
    def current(name):
        return ' aria-current="page"' if name == active else ''

    def link(ch):
        return (f'<a href="{ch["file"]}"{current(ch["file"])}><span>{ch["n"]}</span>{esc(ch["title"])}'
                f'<small>{esc(ch["sub"])}</small></a>')
    principle_links = []
    for part in COURSE_PARTS:
        chs = [ch for ch in part['chapters'] if ch['kind'] == 'chapter']
        if not chs:
            continue
        sep = '<span class="nav-sep nav-sep-first">' if not principle_links else '<span class="nav-sep">'
        principle_links.append(f'{sep}{esc(part["name"])} · {esc(part["sub"])}</span>')
        principle_links += [link(ch) for ch in chs]
    principles = [ch for ch in COURSE if ch['kind'] == 'chapter']
    scenes = [ch for ch in COURSE if ch['kind'] == 'scene']
    here = ' aria-current="page"'
    principle_active = here if active in {ch['file'] for ch in principles} else ''
    scene_active = here if active in {ch['file'] for ch in scenes} else ''
    library_active = here if active in LIBRARY_PAGES else ''
    first = principles[0]['file'] if principles else 'index.html'
    first_scene = scenes[0]['file'] if scenes else 'index.html'
    span = f'第 {principles[0]["n"]}–{principles[-1]["n"]} 章' if principles else ''
    scene_span = f'第 {scenes[0]["n"]}–{scenes[-1]["n"]} 章' if scenes else ''
    return (
        '<header class="site-nav" id="site-nav"><div class="site-nav-bar">'
        '<a class="nav-brand" href="index.html">Great RL</a>'
        '<nav class="site-nav-inner" id="site-nav-links" aria-label="站点导航">'
        f'<a class="nav-link" href="index.html"{current("index")}>首页</a>'
        f'<div class="nav-item"><a class="nav-link" href="{first}"{principle_active}>原理{CARET}</a>'
        f'<div class="nav-menu nav-menu-wide"><span class="nav-menu-head">{span}：从零读起，一章回答一个问题</span>{"".join(principle_links)}</div></div>'
        f'<div class="nav-item"><a class="nav-link" href="{first_scene}"{scene_active}>场景{CARET}</a>'
        f'<div class="nav-menu nav-menu-wide"><span class="nav-menu-head">{scene_span}：把原理装进真实产品</span>{"".join(link(ch) for ch in scenes)}</div></div>'
        f'<a class="nav-link" href="map.html"{current("map")}>路线图</a>'
        f'<a class="nav-link" href="library.html"{library_active}>资料库</a>'
        '</nav><div class="nav-tools">'
        f'<button class="nav-tool search-toggle" id="search-toggle" type="button" aria-haspopup="dialog" aria-label="搜索全站（快捷键 /）" title="搜索全站（/）">{SEARCH}</button>'
        f'<button class="nav-tool theme-toggle" id="theme-toggle" type="button" aria-label="切换深色模式">{MOON}{SUN}</button>'
        f'<button class="nav-tool nav-toggle" id="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav-links" aria-label="打开站点导航">{MENU}{CLOSE}</button>'
        '</div></div></header>'
    )


def styles(*names):
    css = [read(WEB / 'tokens.css')] + [read(SRC / name) for name in names]
    return '<style>' + '\n'.join(css) + '</style>'


def document(title, description, head, body):
    return ('<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
            f'<title>{esc(title)}</title>\n<meta name="description" content="{esc(description)}">\n'
            f'{head}\n</head>\n<body>\n{body}\n</body>\n</html>\n')


PART_NOTES = {
    'base': '监督学习给答案，强化学习只给评价。从策略梯度推到 PPO，再看 LLM 上为什么改用组内比较。',
    'agent': '模型被放进循环里：谁生成了哪些 token、哪些进梯度；环境由哪几样东西组成，harness 替模型做了哪些决定，SFT 怎样给 RL 打底。',
    'system': '生成和训练是两个引擎。它们怎样分 GPU、怎样同步，以及等不及最慢的轨迹时付出什么代价。',
    'feedback': '分数从哪里来、会错在哪里、会被怎样钻空子；一条长轨迹只有一个分数时，功过怎样分到每一步。',
    'scenes': '同一套零件，在没有标准答案的创作、步步要点准的电脑操作和有测试可跑的代码仓库里，会长成不同的方案；最后一章拆一份公开的大规模 RL 报告。',
    'research': '拿到一项新工作，先找它改了哪一步，再问分数的提高支持哪一种进步、新名字背后是哪个经典问题。',
}


def build_index():
    # Artifact skeleton supplies doctype, charset and viewport; the page brings everything else.
    stations = [[ch['title'], ch['sub'], ch['part']['hex'], ch['file']] for ch in COURSE]
    inter = [i for i, ch in enumerate(COURSE) if ch['kind'] == 'scene']
    legend = ''.join(f'<span><i style="background:{p["hex"]}"></i>{esc(p["name"])}</span>' for p in COURSE_PARTS if p['chapters'])
    cards = []
    for p in COURSE_PARTS:
        if not p['chapters']:
            continue
        items = ''.join(f'<li><a href="{ch["file"]}"><b>{ch["n"]}</b>{esc(ch["title"])}<span>{esc(ch["sub"])}</span></a></li>'
                        for ch in p['chapters'])
        cards.append(f'<li class="h-part" style="--lc:{p["color"]}"><h3>{esc(p["name"])}<small>{esc(p["sub"])}</small></h3>'
                     f'<p>{esc(PART_NOTES.get(p["id"], ""))}</p><ol>{items}</ol></li>')
    first = next((ch['file'] for ch in COURSE if ch['kind'] == 'chapter'), 'map.html')
    scene = next((ch['file'] for ch in COURSE if ch['kind'] == 'scene'), 'map.html')
    body = (read(SRC / 'index.html').replace('@@FIRST@@', first).replace('@@SCENE@@', scene)
            .replace('@@COUNT@@', str(len(COURSE))).replace('@@POINTS@@', str(len(map_points()))).replace('@@LEGEND@@', legend).replace('@@PARTS@@', ''.join(cards)))
    data = f'const STATIONS = {json.dumps(stations, ensure_ascii=False)};\nconst INTER = {json.dumps(inter)};\n'
    return ('<title>Great RL</title>\n'
            '<meta name="claude:viewport-fit-sides" content="cover">\n'
            '<meta name="description" content="Great RL：从零读起的 Agentic RL 课程，从策略梯度讲到环境、训练系统、奖励与信用分配，'
            '再加上 Agent Harness 与 Agentic SFT，最后把零件装进即梦、CUA、SWE Agent 三个场景，并拆解 MiMo-V2.6 的 RL 报告；附按章整理的路线图和资料库。">\n'
            '<meta name="claude:search" content="Great RL，一本从零读起的 Agentic RL 课程读本：首页是一张课程线路图，十五章从强化学习基础、LLM 上的 RL、'
            'Agent 轨迹、环境、Harness 与 SFT、训练系统与异步，讲到奖励、信用分配、研究判断，再到四个场景（即梦、CUA、SWE Agent、MiMo-V2.6）。每章有定义块、机制图、可操作的小实验、暴论和自测，章末列出延伸阅读。类似图解教科书或交互学习笔记。">\n'
            f'{FONTS}\n{BOOK_FONTS}\n{styles("site.css", "book.css", "home.css")}\n{THEME_INIT}\n'
            f'{nav("index")}\n{body}\n'
            f'<script>\n{{\n{read(SRC / "book-lib.js")}\n{data}{read(SRC / "home.js")}\n}}\n</script>\n'
            f'<script>{read(SRC / "site.js")}</script>\n')


def anchors(page):
    """Anchor id -> (title, has a hands-on lab) for a built course page. Marks are sections with an id (titled by
    their first h2) and h2/h3 headings with an id; a mark's block runs to the next mark of the same or higher level."""
    marks = []
    for m in re.finditer(r'<section\b[^>]*\bid="([\w-]+)"[^>]*>', page):
        h2 = re.compile(r'<h2\b[^>]*>(.*?)</h2>', re.S).search(page, m.end())
        if h2:
            marks.append((m.start(), 2, m.group(1), h2.group(1)))
    for m in re.finditer(r'<(h[23])\b[^>]*\bid="([\w-]+)"[^>]*>(.*?)</\1>', page, flags=re.S):
        marks.append((m.start(), int(m.group(1)[1]), m.group(2), m.group(3)))
    marks.sort()
    found = {}
    for i, (pos, level, aid, title) in enumerate(marks):
        end = next((p for p, lv, _, _ in marks[i + 1:] if lv <= level), len(page))
        block = page[pos:end]
        found.setdefault(aid, (plain(title), 'class="fig lab' in block or 'class="lab"' in block))
    return found


def course_stages(pages):
    """One roadmap stage per chapter, with the titles of the sections the roadmap points link to."""
    used = {}
    for _, _, key, sec in map_points():
        used.setdefault(key, set()).add(sec)
    stages = []
    for ch in COURSE:
        key = Path(ch['src']).name
        found = anchors(pages[ch['file']])
        secs = {s: found[s][0] for s in sorted(used.get(key, ())) if s in found}
        labs = sorted(s for s in secs if found[s][1])
        short, _, rest = ch['title'].partition('：')
        stages.append({'n': ch['n'], 'key': key, 'file': ch['file'], 'title': ch['title'], 'short': short,
                       'sub': rest or ch['sub'], 'kind': ch['kind'], 'color': ch['part']['color'], 'secs': secs, 'labs': labs})
    return stages


def build_map(pages):
    data = f'window.COURSE_STAGES = {json.dumps(course_stages(pages), ensure_ascii=False)};'
    count = len(map_points())
    text = (read(SRC / 'map.html').replace('@@POINTS@@', str(count)).replace('@@COUNT@@', str(len(COURSE)))
            .replace('@@ROUTE@@', str(len(map_route()))))
    body = (f'{nav("map")}\n{text}\n<script>{data}</script>\n'
            f'<script>{read(SRC / "map-data.js")}</script>\n<script>{read(SRC / "map.js")}</script>\n'
            f'<script>{read(SRC / "site.js")}</script>')
    head = f'<meta name="claude:viewport-fit-sides" content="cover">\n{FONTS}\n{styles("page.css", "site.css")}\n{THEME_INIT}'
    return document('Agentic RL 路线图', f'按课程的 {len(COURSE)} 章排列的 {count} 个知识点：每一项写清是什么、为什么重要、先学什么，'
                    '先链到课程里讲它的那一节，再给精读和原文。', head, body)


def build_rollout():
    body = (f'{nav("rollout")}\n{read(SRC / "rollout.html")}\n'
            f'<script>{read(SRC / "rollout-math.js")}</script>\n<script>{read(SRC / "rollout.js")}</script>\n'
            f'<script>{read(SRC / "site.js")}</script>')
    head = (f'<meta name="claude:viewport-fit-sides" content="cover">\n{FONTS}\n'
            f'{styles("page.css", "site.css", "rollout.css")}\n{THEME_INIT}')
    return document('一条轨迹怎样变成一次更新', '九步图解：从一次 agent 尝试的交互记录算到 GRPO 损失，包括 loss mask、behavior log q、'
                    '组内 advantage、训推差异 ρ 与 TIS、PPO clip；每一格都能点开看算式。', head, body)


def outline(active):
    """Left column of a course page: every part and chapter; the current one holds the page's own contents (#toc)."""
    rows = []
    for part in COURSE_PARTS:
        if not part['chapters']:
            continue
        items = []
        for ch in part['chapters']:
            if ch['file'] == active:
                items.append(f'<li><a class="ch" href="{ch["file"]}" aria-current="page"><b>{ch["n"]}</b>{esc(ch["title"])}</a>'
                             '<nav class="toc" id="toc" aria-label="本页目录"></nav></li>')
            else:
                items.append(f'<li><a class="ch" href="{ch["file"]}"><b>{ch["n"]}</b>{esc(ch["title"])}</a></li>')
        rows.append(f'<li style="--lc:{part["color"]}"><div class="pl"><i></i>{esc(part["name"])} · {esc(part["sub"])}</div>'
                    f'<ol>{"".join(items)}</ol></li>')
    return ('<aside class="side" aria-label="课程目录"><div class="sh"><span>课程目录</span><a href="map.html">路线图 →</a></div>'
            f'<ol class="outline">{"".join(rows)}</ol></aside>')


def crumb(ch):
    """原理 / 基础 · 从零到 GRPO / 第 1 章; a scene's part is the 场景 section itself, so it is not repeated."""
    part = (f'<span class="cn" style="--lc:{ch["part"]["color"]}"><i></i>{esc(ch["part"]["name"])} · {esc(ch["part"]["sub"])}</span>'
            '<span>/</span>') if ch['kind'] == 'chapter' else ''
    return (f'<div class="crumb"><a href="index.html#course">{"原理" if ch["kind"] == "chapter" else "场景"}</a><span>/</span>'
            f'{part}<span>第 {ch["n"]} 章</span></div>')


def further(ch):
    """延伸阅读 at the end of a course page, from library.json, plus this chapter's points on the roadmap."""
    rows = []
    for item_id, anchor, what in LIBRARY['chapters'].get(ch['file'], []):
        item = LIBRARY_ITEMS[item_id]
        url = item['url'] if not anchor else f'{item["url"].split("#")[0]}#{anchor}'
        kind = LIBRARY_TYPES[item['type']]['name'].replace('RL Infra ', '')
        if item.get('n'):
            kind += f' {item["n"]}'
        rows.append(f'<li><a href="{url}"><span class="ty">{esc(kind)}</span><b>{esc(item["title"])}</b>'
                    f'<small>{esc(what)}</small></a></li>')
    key = Path(ch['src']).name
    points = [(pid, name) for pid, name, k, _ in map_points() if k == key]
    chips = ''.join(f'<a href="map.html#{pid}">{esc(name)}</a>' for pid, name in points)
    return ('<aside class="further" aria-label="延伸阅读"><p class="fh">延伸阅读</p>'
            '<p class="fs">这一章讲到这里为止。源码、出处和更完整的论证在下面这些地方，按列出的顺序读；'
            f'全部资料按章排在<a href="library.html#ch-{ch["n"]}">资料库</a>里。</p>'
            f'<ul class="fl">{"".join(rows)}</ul>'
            + (f'<p class="fh2">路线图上的本章知识点 · {len(points)}</p><div class="fp">{chips}</div>' if points else '')
            + '</aside>')


def pager(ch):
    i = COURSE.index(ch)
    prev = COURSE[i - 1] if i > 0 else None
    nxt = COURSE[i + 1] if i + 1 < len(COURSE) else None

    def card(c, cls, label):
        return (f'<a class="{cls}" href="{c["file"]}" style="--lc:{c["part"]["color"]}">'
                f'<small>{label} · 第 {c["n"]} 章 · {esc(c["part"]["name"])}</small>'
                f'<b><i></i>{esc(c["title"])}</b><span>{esc(c["sub"])}</span></a>')
    cards = []
    if prev:
        cards.append(card(prev, 'pv' if nxt else 'pv solo', '上一章'))
    if nxt:
        cards.append(card(nxt, 'nx' if prev else 'nx solo', '下一章'))
    return f'<nav class="pager" aria-label="上一章与下一章">{"".join(cards)}</nav>'


def book_page(ch, header, body, scripts, description):
    head = (f'<meta name="claude:viewport-fit-sides" content="cover">\n{FONTS}\n{BOOK_FONTS}\n'
            f'{styles("site.css", "book.css")}\n{THEME_INIT}')
    page = (f'{nav(ch["file"])}\n{header}\n{body}\n'
            f'<script>\n{{\n{read(SRC / "book-lib.js")}\n{scripts}\n{read(SRC / "book.js")}\n}}\n</script>\n'
            f'<script>{read(SRC / "site.js")}</script>')
    title = f'{ch["title"]}：{ch["sub"]}' if ch['kind'] == 'chapter' else ch['title']
    return document(f'{title} · Great RL', description, head, page)


def build_chapter(ch):
    """A course chapter: site/src/<src>.html holds <header class="chead">…</header> followed by its sections."""
    source = read((SRC / ch['src']).with_suffix('.html'))
    script = (SRC / ch['src']).with_suffix('.js')
    m = re.match(r'\s*<header class="chead">(.*?)</header>(.*)$', source, flags=re.S)
    if not m:
        raise ValueError(f'{ch["src"]}.html must start with <header class="chead">')
    inner, sections = m.groups()
    color = ch['part']['color']
    header = (f'<header class="hero chead" id="top" style="--lc:{color}"><div class="hero-in">'
              f'<div class="cno" aria-hidden="true">{ch["n"]}</div>{crumb(ch)}{inner}</div></header>\n'
              '<nav class="pnav" id="pnav" aria-label="本章分节"></nav>')
    body = (f'<div class="layout">{outline(ch["file"])}\n<article id="doc" style="--lc:{color}">\n{sections}\n'
            f'{further(ch)}\n{pager(ch)}\n</article></div>\n<a class="up" href="#top">↑ 回到顶部</a>')
    lede = re.search(r'<p class="thesis">(.*?)</p>', inner, flags=re.S)
    description = plain(lede.group(1), 300) if lede else ch['sub']
    return book_page(ch, header, body, read(script) if script.exists() else '', description)


def scene_files(ch):
    base = SRC / ch['src']
    parts = sorted(base.glob('p[0-9][0-9].html'))
    js = [base / 'cfg.js', base / 'page.js'] + sorted(base.glob('page_x*.js'))
    return parts, js


def build_scene(ch):
    """A scene page (即梦, CUA, SWE, MiMo): the same sources as its standalone artifact, with the site's skin and course outline."""
    parts, js = scene_files(ch)
    text = ''.join(read(p) for p in parts)
    text = re.sub(r'^\s*</head>\s*<body>\s*', '', text)
    for marker in ('<nav class="toc" id="toc" aria-label="目录"></nav>', '<div class="hero-in">', '</article>'):
        if text.count(marker) != 1:
            raise ValueError(f'{ch["src"]}: expected one {marker}')
    text = text.replace('<nav class="toc" id="toc" aria-label="目录"></nav>', outline(ch['file']))
    text = text.replace('<div class="hero-in">', f'<div class="hero-in">{crumb(ch)}')
    text = text.replace('</article>', f'{further(ch)}\n{pager(ch)}\n</article>')
    # The standalone page links to its sister artifact; inside the site both scenes are one click apart.
    scripts = re.sub(r'sister:\s*\[[^\]]*\]', 'sister: null', '\n'.join(read(f) for f in js))
    thesis = re.search(r'<p class="thesis">(.*?)</p>', text, flags=re.S)
    return book_page(ch, '', text, scripts, plain(thesis.group(1), 300) if thesis else ch['sub'])


def build_standalone(ch):
    """The scene as its own artifact page (dreamina_agent.html, cua_agent.html): original look, own theme switch."""
    parts, js = scene_files(ch)
    kit = SRC / 'scenes' / 'standalone'
    head = read(kit / f'{Path(ch["src"]).name}_head.html')
    return (head + '<style>\n' + read(kit / 'common.css') + '</style>\n' + ''.join(read(p) for p in parts) +
            '\n<script>\n{\n' + read(kit / 'common_a.js') + ''.join(read(f) + '\n' for f in js) + '\n' +
            read(kit / 'common_b.js') + '}\n</script>\n</body>\n</html>\n')


def build_reader():
    head = f'{FONTS}\n{styles("site.css")}\n{THEME_INIT}'
    text = survey.build(head=head, sitenav=nav('reader'), print_button='', inline_assets=False)
    # Inside the site the reader is one of its parts; the offline reader keeps its own name.
    brand = '<span>Agentic RL<small>研究读本 · 2026.11</small></span>'
    if text.count(brand) != 1:
        raise ValueError('Reader shell brand changed; update build_reader')
    text = text.replace(brand, '<span>Great RL<small>早期导读与调研原文</small></span>')
    # The guide chapters are the course's predecessor: kept as an archive, with the way back to the course on every page.
    first = next((ch['file'] for ch in COURSE if ch['kind'] == 'chapter'), 'index.html')
    for old, new in (('<main id="main">',
                      '<main id="main"><p class="archive-note"><b>存档</b>这里是 2026-10 的九章交互导读和十一篇调研原文。'
                      f'导读的内容已经并入课程，建议从<a href="{first}">第 1 章</a>读起；原文是写作时的一手记录，保留当时的日期。'
                      '全部资料按章排在<a href="library.html">资料库</a>里。</p>'),
                     ('data-nav-mode="guides">交互导读</button>', 'data-nav-mode="guides">导读（存档）</button>')):
        if text.count(old) != 1:
            raise ValueError(f'Reader shell changed; update build_reader ({old})')
        text = text.replace(old, new)
    if text.count('</body>') != 1:
        raise ValueError('Reader shell must contain exactly one </body>')
    return text.replace('</body>', f'<script>{read(SRC / "site.js")}</script>\n</body>')


def series_bar(active):
    here = ' aria-current="page"'
    series = ''.join(f'<li><a href="{n}"{here if n == active else ""}><b>{i}</b>{esc(s)}</a></li>'
                     for i, (n, _, s) in enumerate(INFRA, 1))
    companion = (f'<a class="series-extra" href="{COMPANION[0]}"{here if COMPANION[0] == active else ""}>'
                 f'<b>+</b>{esc(COMPANION[3])}</a>')
    return (f'<div class="series-bar"><span class="series-label">RL Infra 精读</span><ol>{series}</ol>'
            f'<span class="series-label">配套</span>{companion}</div>')


def build_infra(name, title, short):
    source = read(INFRA_DIR / name)
    for url, local in ARTIFACT_LINKS.items():
        source = source.replace(url, local)
    split = source.index('</style>') + len('</style>')
    head, body = source[:split], source[split:]
    head = re.sub(r'<title>.*?</title>\s*', '', head, count=1, flags=re.S)
    description = html.unescape(re.search(r'<meta name="description" content="([^"]*)"', head).group(1))
    head = re.sub(r'<meta name="description"[^>]*>\s*', '', head, count=1)
    head = re.sub(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^>]*>\s*', '', head)
    head = re.sub(r'<link rel="preconnect"[^>]*>\s*', '', head)
    full_head = f'{FONTS}\n{head}\n{styles("site.css", "infra.css")}\n{THEME_INIT}'
    full_body = f'{nav(name)}\n{series_bar(name)}\n{body}\n<script>{read(SRC / "site.js")}</script>'
    return document(title, description, full_head, full_body)


def build_companion():
    """The roadmap reading notes ship as a complete document with their own sidebar and theme switch."""
    name, path, title, _ = COMPANION
    source = read(path)
    for old, new in COMPANION_LINKS.items():
        source = source.replace(f'href="{old}"', f'href="{new}"')
    # Share the site's theme preference instead of the page's own storage key.
    source = source.replace("'agentic-roadmap-theme'", "'agenticrl-theme'")
    head_end, body_start = source.index('</head>'), re.search(r'<body[^>]*>', source)
    if source.count('</body>') != 1 or not body_start:
        raise ValueError(f'{path.name}: expected one <body> and one </body>')
    extra_head = f'{FONTS}\n{styles("site.css", "roadmap.css")}\n{THEME_INIT}\n'
    source = source[:head_end] + extra_head + source[head_end:]
    body_start = re.search(r'<body[^>]*>', source)
    source = (source[:body_start.end()] + f'\n{nav(name)}\n{series_bar(name)}\n' + source[body_start.end():])
    return source.replace('</body>', f'<script>{read(SRC / "site.js")}</script>\n</body>')


def build_library():
    """资料库: what to read after each chapter (one card per chapter), then every item by type with the chapters that use it."""
    used_by = {}
    for ch in COURSE:
        for item_id, _, _ in LIBRARY['chapters'].get(ch['file'], []):
            used_by.setdefault(item_id, [])
            if ch not in used_by[item_id]:
                used_by[item_id].append(ch)

    def kind(item):
        name = LIBRARY_TYPES[item['type']]['name'].replace('RL Infra ', '').replace('（存档）', '')
        return f'{name} {item["n"]}' if item.get('n') else name

    jump = []
    for label, kind_name in (('原理', 'chapter'), ('场景', 'scene')):
        chs = [ch for ch in COURSE if ch['kind'] == kind_name]
        jump.append(f'<span>{label}</span>' + ''.join(
            f'<a href="#ch-{ch["n"]}" style="--lc:{ch["part"]["color"]}"><b>{ch["n"]}</b>{esc(ch["title"])}</a>' for ch in chs))
    cards = []
    for ch in COURSE:
        rows = []
        for item_id, anchor, what in LIBRARY['chapters'].get(ch['file'], []):
            item = LIBRARY_ITEMS[item_id]
            url = item['url'] if not anchor else f'{item["url"].split("#")[0]}#{anchor}'
            rows.append(f'<li><a href="{url}"><span class="ty">{esc(kind(item))}</span><b>{esc(item["title"])}</b>'
                        f'<small>{esc(what)}</small></a></li>')
        cards.append(f'<section class="lib-ch" id="ch-{ch["n"]}" style="--lc:{ch["part"]["color"]}">'
                     f'<h3><b>{ch["n"]}</b><a href="{ch["file"]}">{esc(ch["title"])}</a><small>{esc(ch["sub"])}</small></h3>'
                     f'<ul>{"".join(rows)}</ul></section>')
    groups = []
    for t in LIBRARY['types']:
        items = [i for i in LIBRARY['items'] if i['type'] == t['id']]
        rows = []
        for item in items:
            chips = ''.join(f'<a href="#ch-{c["n"]}" style="--lc:{c["part"]["color"]}">{c["n"]}</a>' for c in used_by.get(item['id'], []))
            extra = ''
            if item['id'] == 'guide':
                extra = '<p class="lib-sub">' + ''.join(f'<a href="reader.html#{cid}">{num} {esc(title)}</a>'
                                                        for cid, num, title in chapters()) + '</p>'
            rows.append(f'<li class="lib-row"><div class="lib-t"><a href="{item["url"]}">{esc(item["title"])}</a>'
                        f'<time>{esc(item["date"])}</time></div><div class="lib-n"><p>{esc(item["note"])}</p>{extra}</div>'
                        f'<div class="lib-c">{"<span>见第</span>" + chips + "<span>章</span>" if chips else ""}</div></li>')
        groups.append(f'<div class="lib-type" id="type-{t["id"]}"><h3>{esc(t["name"])}<small>{len(items)} 份 · {esc(t["note"])}</small></h3>'
                      f'<ul class="lib-rows">{"".join(rows)}</ul></div>')
    counts = {t['id']: sum(i['type'] == t['id'] for i in LIBRARY['items']) for t in LIBRARY['types']}
    lead = (f'课程以外的全部材料：{counts["walk"]} 篇图解、{counts["deep"]} 篇 RL Infra 精读、{counts["companion"]} 篇配套阅读、'
            f'{counts["survey"]} 篇调研原文，以及存档的早期导读。先按章找：每一章下面是读完它之后最值得接着读的部分，'
            '和那一章末尾的“延伸阅读”是同一份清单；再往下是按类型排的总表，每一份都标出它对应哪几章。')
    body = (f'{nav("library.html")}\n<header class="site-head lib-head"><h1>资料库</h1><p class="lead">{lead}</p></header>\n'
            f'<div class="lib"><nav class="lib-jump" aria-label="按章跳转">{"".join(jump)}</nav>\n'
            f'<h2 id="by-chapter">按章找</h2><p class="sub">一份资料可以出现在几章下面；“§”指资料里的小节。</p>'
            f'<div class="lib-grid">{"".join(cards)}</div>\n'
            f'<h2 id="all">全部资料</h2><p class="sub">调研原文保留写作时的日期和证据口径；新的判断写进新文，不改写旧文。</p>'
            f'{"".join(groups)}</div>\n<footer class="site-foot">Great RL 研究工作稿。资料里的论文结果与数字以原文为准。</footer>\n'
            f'<script>{read(SRC / "site.js")}</script>')
    head = (f'<meta name="claude:viewport-fit-sides" content="cover">\n{FONTS}\n'
            f'{styles("page.css", "site.css", "library.css")}\n{THEME_INIT}')
    return document('资料库 · Great RL', '课程以外的全部材料：九步图解、RL Infra 精读五篇、基础设施路线、十一篇调研原文和存档的早期导读，'
                    '按课程的章归位，每一份写明日期和对应的章。', head, body)


TEX = {'pi': 'π', 'theta': 'θ', 'rho': 'ρ', 'epsilon': 'ε', 'varepsilon': 'ε', 'gamma': 'γ', 'tau': 'τ', 'sigma': 'σ',
       'mu': 'μ', 'lambda': 'λ', 'delta': 'δ', 'Delta': 'Δ', 'alpha': 'α', 'beta': 'β', 'nabla': '∇', 'mid': '|',
       'log': 'log', 'exp': 'exp', 'min': 'min', 'max': 'max', 'E': 'E', 'sum': 'Σ', 'cdot': '·', 'le': '≤', 'ge': '≥',
       'approx': '≈', 'to': '→', 'neq': '≠', 'infty': '∞'}


def detex(source):
    text = re.sub(r'\\([a-zA-Z]+)', lambda m: TEX.get(m.group(1), ''), source)
    return re.sub(r'[{}_^\\]', '', text)


def plain(fragment, limit=None):
    """Visible text of an HTML fragment: no tags, scripts, inline SVG or display math; inline TeX read aloud."""
    fragment = re.sub(r'<(script|style|svg)\b.*?</\1>', ' ', fragment, flags=re.S)
    fragment = re.sub(r'\$\$.*?\$\$', ' ', fragment, flags=re.S)
    # Block boundaries become spaces; inline tags vanish so Chinese text is not split around <strong> or <a>.
    fragment = re.sub(r'<(?:br|/?(?:p|li|ul|ol|h\d|div|td|th|tr|table|section|article|figure|figcaption|blockquote|pre|dt|dd))\b[^>]*>',
                      ' ', fragment)
    text = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', fragment))).strip()
    text = re.sub(r'\$([^$]{1,120})\$', lambda m: detex(m.group(1)), text)
    text = re.sub(r'\s+([，。；：、）])', r'\1', text)
    return text[:limit] if limit else text


def first_paragraph(fragment, limit=160):
    para = re.search(r'<p>(.*?)</p>', fragment, flags=re.S)
    return plain(para.group(1) if para else fragment, limit)


def build_search(pages):
    """Entries for the site search: [{t: title, p: where, u: url, x: snippet, w: rank bonus}]."""
    entries = []

    def add(title, where, url, snippet='', weight=0):
        title = plain(re.sub(r'<[^>]+>', ' ', title))  # keep "§1" and a heading's sub-label apart
        if title:
            entries.append({'t': title, 'p': where, 'u': url, 'x': snippet, 'w': weight})

    # Whole pages first, so a search for a page's name finds the page itself.
    for ch in COURSE:
        where = f'原理 · 第 {ch["n"]} 章' if ch['kind'] == 'chapter' else f'场景 · 第 {ch["n"]} 章'
        add(ch['title'], where, ch['file'], ch['sub'], 4)
        text = pages[ch['file']]
        heads = list(re.finditer(r'<(h[23])\b([^>]*)>(.*?)</\1>', text, flags=re.S))
        for i, m in enumerate(heads):
            found = re.search(r'\bid="([\w-]+)"', m.group(2))
            anchor = found.group(1) if found else None
            if not anchor and m.group(1) == 'h2':
                sec = text.rfind('<section', 0, m.start())
                found = re.match(r'<section\b[^>]*\bid="([\w-]+)"', text[sec:]) if sec >= 0 else None
                anchor = found.group(1) if found else None
            if not anchor:
                continue
            following = text[m.end():heads[i + 1].start() if i + 1 < len(heads) else m.end() + 4000]
            add(m.group(3), f'{ch["title"]}', f'{ch["file"]}#{anchor}', plain(following, 160), 2 if m.group(1) == 'h2' else 1)
    add('路线图', '页面', 'map.html', f'按课程 {len(COURSE)} 章排列的 {len(map_points())} 个知识点，每一项先链到课程里讲它的那一节，再给精读和原文。', 3)
    add('资料库', '页面', 'library.html', '课程以外的全部材料：图解、RL Infra 精读、配套阅读、调研原文和存档的早期导读，按章归位。', 3)
    add('一条轨迹怎样变成一次更新', '图解', 'rollout.html', 'loss mask、behavior log q、组内 advantage、训推差异 ρ 与 TIS、PPO clip 和损失，九步算完。', 3)
    for name, title, short in INFRA:
        add(title, f'RL Infra 精读 · {short}', name, plain(re.search(r'<meta name="description" content="([^"]*)"', pages[name]).group(1)), 3)
    add(COMPANION[2], '配套阅读', COMPANION[0], '技术路线的阅读整理，附九个未决问题。', 3)

    data = read(SRC / 'map-data.js')
    for pid, name, key, summary in re.findall(r"\{ id: '([\w-]+)', n: '([^']+)', ch: '([\w-]+)',.*?\bs: '([^']*)'", data, flags=re.S):
        ch = COURSE_BY_KEY[key]
        add(name, f'路线图 · 第 {ch["n"]} 章 {ch["title"]}', f'map.html#{pid}', plain(summary, 160), 2)

    walk = read(SRC / 'rollout.html')
    for sid, body in re.findall(r'<section class="walk-step" id="([\w-]+)"[^>]*>(.*?)</section>', walk, flags=re.S):
        add(re.search(r'<h2[^>]*>(.*?)</h2>', body, flags=re.S).group(1), '图解', f'rollout.html#{sid}', first_paragraph(body), 1)

    # Reader: every heading with an id, labelled by the chapter or source document that contains it.
    reader = pages['reader.html']
    chapter_titles = {cid: f'早期导读（存档）{num} · {title}' for cid, num, title in chapters()}
    doc_titles = {f'doc-{doc_id}': f'原文 · {label}' for doc_id, label, _ in survey.DOCS}
    starts = [(m.start(), m.group(1)) for m in re.finditer(r'<(?:section|article)\b[^>]*\bid="([\w-]+)"[^>]*\bdata-page\b', reader)]
    heads = list(re.finditer(r'<h([1-3])\b[^>]*\bid="([\w-]+)"[^>]*>(.*?)</h\1>', reader, flags=re.S))
    for i, m in enumerate(heads):
        page = next((pid for pos, pid in reversed(starts) if pos < m.start()), None)
        if not page:
            continue
        where = chapter_titles.get(page) or doc_titles.get(page) or '原文总览'
        following = reader[m.end():heads[i + 1].start() if i + 1 < len(heads) else m.end() + 4000]
        url = f'reader.html#{page if m.group(1) == "1" else m.group(2)}'
        add(m.group(3), where, url, plain(following, 160), 1 if m.group(1) == '1' else 0)

    for name, _, short in INFRA:
        for sid, title, body in re.findall(r'<section class="chap" id="(s\d+)">\s*<h3>(.*?)</h3>(.*?)(?=<section class="chap"|$)',
                                           pages[name], flags=re.S):
            add(title, f'精读 · {short}', f'{name}#{sid}', first_paragraph(body))
    for sid, title, body in re.findall(r'<section id="(s\d+)"[^>]*><h2 id="h\d+">(.*?)</h2>(.*?)</section>', pages[COMPANION[0]], flags=re.S):
        add(title, COMPANION[3], f'{COMPANION[0]}#{sid}', first_paragraph(body))
    return entries


def check(pages, search=()):
    """Every internal link must land on a page and anchor that exist; roadmap counts must match its text."""
    ids = {name: set(re.findall(r'\bid="([^"]+)"', text)) for name, text in pages.items()}
    data = read(SRC / 'map-data.js')
    point_ids = re.findall(r"\{ id: '([\w-]+)', n: '", data)
    ids['map.html'] |= set(point_ids)
    problems = []
    for name, text in pages.items():
        for target, anchor in re.findall(r'href="([\w.-]+\.html)(?:#([\w-]+))?"', text):
            if target not in pages:
                problems.append(f'{name}: link to missing page {target}')
            elif anchor and anchor not in ids[target]:
                problems.append(f'{name}: {target}#{anchor} not found')
    files = {'R': 'reader.html', 'L': 'llm-rl-slime.html', 'I': 'rl-infra-slime.html',
             'A': 'agentic-rl-slime.html', 'E': 'env-sandbox-slime.html', 'V': 'nano-videogym.html',
             'C': COMPANION[0], 'W': 'rollout.html'}
    for letter, anchor in re.findall(r"\b([RLIAEVCW]) \+ '([\w-]+)'", data):
        if anchor not in ids[files[letter]]:
            problems.append(f'map-data.js: {files[letter]}#{anchor} not found')
    for pre in re.findall(r"pre: \[([^\]]*)\]", data):
        for ref in re.findall(r"'([\w-]+)'", pre):
            if ref not in point_ids:
                problems.append(f'map-data.js: unknown prerequisite {ref}')
    problems += [f'map-data.js: unknown route stop {r}' for r in map_route() if r not in point_ids]
    # The short list is drawn from the principle chapters only (map.html says so).
    kinds = {pid: COURSE_BY_KEY[key]['kind'] for pid, _, key, _ in map_points() if key in COURSE_BY_KEY}
    problems += [f'map-data.js: route stop {r} is in a scene chapter' for r in map_route() if kinds.get(r, 'chapter') != 'chapter']
    if len(point_ids) != len(set(point_ids)):
        problems.append('map-data.js: duplicate point ids')
    # Roadmap stages are the course chapters: every point names a chapter, and its section exists in that chapter.
    for pid, _, key, sec in map_points():
        ch = COURSE_BY_KEY.get(key)
        if not ch:
            problems.append(f'map-data.js: {pid} names unknown chapter {key}')
        elif sec and sec not in ids[ch['file']]:
            problems.append(f'map-data.js: {pid} links to {ch["file"]}#{sec}, not found')
    # The library covers every page outside the course, and every item is read after at least one chapter.
    listed = {item['url'].split('#')[0] for item in LIBRARY['items']}
    outside = {'rollout.html', 'reader.html', COMPANION[0]} | {name for name, _, _ in INFRA}
    problems += [f'library.json: {page} is not listed' for page in sorted(outside - listed)]
    problems += [f'library.json: 原文 {doc_id} is not listed' for doc_id, _, _ in survey.DOCS
                 if f'reader.html#doc-{doc_id}' not in {item['url'] for item in LIBRARY['items']}]
    cited = {item_id for rows in LIBRARY['chapters'].values() for item_id, _, _ in rows}
    problems += [f'library.json: {i} is not read after any chapter' for i in LIBRARY_ITEMS
                 if i not in cited and not LIBRARY_ITEMS[i].get('archived')]
    problems += [f'library.json: unknown item {i}' for i in sorted(cited - set(LIBRARY_ITEMS))]
    problems += [f'library.json: unknown chapter {f}' for f in LIBRARY['chapters'] if f not in COURSE_FILES]
    problems += [f'library.json: no further reading for {ch["file"]}' for ch in COURSE if not LIBRARY['chapters'].get(ch['file'])]
    claimed = f'{len(point_ids)} 个知识点'
    for name in ('index.html', 'map.html'):
        if claimed not in pages[name]:
            problems.append(f'{name}: does not say "{claimed}"')
    for entry in search:
        target, _, anchor = entry['u'].partition('#')
        if target not in pages or (anchor and anchor not in ids[target]):
            problems.append(f'search-index.json: {entry["u"]} not found')
    map_entries = sum(e['u'].startswith('map.html#') for e in search)
    if search and map_entries != len(point_ids):
        problems.append(f'search-index.json: {map_entries} roadmap points indexed, map-data.js has {len(point_ids)}')
    if re.search(r'@@[A-Z]+@@', ''.join(pages.values())):
        problems.append('unresolved template marker')
    if 'claude.ai/artifact/' in ''.join(pages.values()):
        problems.append('a deep dive still links to an old claude.ai artifact')
    if problems:
        raise SystemExit('Site check failed:\n  ' + '\n  '.join(problems))
    return len(point_ids)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--out', type=Path, default=DEFAULT_OUT, help='output directory (default: site/dist)')
    parser.add_argument('--standalone', type=Path, metavar='DIR',
                        help='also write the scene pages as standalone artifacts (dreamina_agent.html, cua_agent.html) to DIR')
    args = parser.parse_args()
    if args.standalone:
        args.standalone.mkdir(parents=True, exist_ok=True)
        for ch in COURSE:
            if ch['kind'] == 'scene' and ch.get('standalone'):
                (args.standalone / ch['standalone']).write_text(build_standalone(ch), encoding='utf-8', newline='\n')
                print(f'standalone {ch["standalone"]} -> {args.standalone}')
    pages = {'index.html': build_index(), 'rollout.html': build_rollout(), 'reader.html': build_reader(),
             'library.html': build_library()}
    for ch in COURSE:
        pages[ch['file']] = build_chapter(ch) if ch['kind'] == 'chapter' else build_scene(ch)
    pages['map.html'] = build_map(pages)  # its stages carry section titles read from the built course pages
    for name, title, short in INFRA:
        pages[name] = build_infra(name, title, short)
    pages[COMPANION[0]] = build_companion()
    search = build_search(pages)
    points = check(pages, search)
    figures = survey.linked_images(pages['reader.html'], WEB)
    args.out.mkdir(parents=True, exist_ok=True)
    for name, text in pages.items():
        (args.out / name).write_text(text, encoding='utf-8', newline='\n')
    (args.out / 'search-index.json').write_text(json.dumps(search, ensure_ascii=False, separators=(',', ':')),
                                                encoding='utf-8', newline='\n')
    for relative, file in figures.items():
        (args.out / relative).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(file, args.out / relative)
    total = sum(len(t.encode()) for t in pages.values()) + sum(f.stat().st_size for f in figures.values())
    print(f'{len(pages)} pages, {len(figures)} figures, {points} roadmap points, {len(search)} search entries, '
          f'{total:,} bytes -> {args.out}')


if __name__ == '__main__':
    main()
