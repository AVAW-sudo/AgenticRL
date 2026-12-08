"""Build the Agentic RL reading site into site/dist/.

Usage: python scripts/site/build.py [--out DIR]
Needs the same build-only requirements as scripts/survey/build.py (markdown-it-py).

Pages:
  index.html   home page, written as a fragment (no <!doctype>/<head>/<body>) because it is the
               page a claude.ai artifact wraps in its own document skeleton
  map.html     roadmap (data in site/src/map-data.js)
  rollout.html walkthrough: one trajectory turned into one update (math in site/src/rollout-math.js)
  reader.html  the interactive reader from survey/web, with site fonts and navigation; its figures are
               copied to assets/ and linked instead of embedded, so the page loads about 1 MB lighter
  *.html       the five RL-Infra deep dives from survey/RL-Infra, wrapped with the shared theme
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
# Figures inside course chapters and scene pages keep a sans face, so label widths stay what the drawings were checked with.
BOOK_FONTS = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700'
              '&amp;family=Noto+Sans+SC:wght@400;500;700&amp;display=swap">')


def nav(active):
    def current(name):
        return ' aria-current="page"' if name == active else ''
    course_links = []
    for part in COURSE_PARTS:
        if not part['chapters'] or part['id'] == 'scenes':
            continue
        sep = '<span class="nav-sep nav-sep-first">' if not course_links else '<span class="nav-sep">'
        course_links.append(f'{sep}{esc(part["name"])} · {esc(part["sub"])}</span>')
        course_links += [f'<a href="{ch["file"]}"{current(ch["file"])}><span>{ch["n"]}</span>{esc(ch["title"])}'
                         f'<small>{esc(ch["sub"])}</small></a>' for ch in part['chapters']]
    scene_links = ''.join(f'<a href="{ch["file"]}"{current(ch["file"])}><span>{ch["n"]}</span>{esc(ch["title"])}'
                          f'<small>{esc(ch["sub"])}</small></a>' for ch in COURSE if ch['kind'] == 'scene')
    chapter_links = ''.join(f'<a href="reader.html#{cid}"><span>{num}</span>{esc(title)}</a>' for cid, num, title in chapters())
    infra_links = ''.join(f'<a href="{name}"{current(name)}><span>{i}</span>{esc(title)}</a>'
                          for i, (name, title, _) in enumerate(INFRA, 1))
    infra_links += ('<span class="nav-sep">配套阅读 · 11 月 12 日</span>'
                    f'<a href="{COMPANION[0]}"{current(COMPANION[0])}><span>+</span>{esc(COMPANION[3])}：技术路线与未决问题</a>')
    doc_links = [f'<a href="rollout.html"{current("rollout")}><span>⌁</span>九步图解：一条轨迹怎样变成一次更新</a>',
                 '<span class="nav-sep">交互导读 · 九章（2026-10）</span>', chapter_links,
                 '<span class="nav-sep">环境专题 · 11 月 5 日</span>']
    for i, (doc_id, label, _) in enumerate(survey.DOCS):
        if i == 3:
            doc_links.append('<span class="nav-sep">原有调研 · 10 月 30 日</span>')
        doc_links.append(f'<a href="reader.html#doc-{doc_id}"><span>{i + 1:02d}</span>{esc(label)}</a>')
    doc_links.append('<a href="reader.html#library"><span>↗</span>原文与来源总览</a>')
    here = ' aria-current="page"'
    infra_active = here if active in {name for name, _, _ in INFRA} | {COMPANION[0]} else ''
    course_active = here if active in COURSE_FILES and not active.startswith('scene-') else ''
    scene_active = here if active.startswith('scene-') else ''
    docs_active = here if active in ('reader', 'rollout') else ''
    first = next((ch['file'] for ch in COURSE if ch['kind'] == 'chapter'), 'index.html')
    first_scene = next((ch['file'] for ch in COURSE if ch['kind'] == 'scene'), 'index.html')
    return (
        '<header class="site-nav" id="site-nav"><div class="site-nav-bar">'
        '<a class="nav-brand" href="index.html">Great RL</a>'
        '<nav class="site-nav-inner" id="site-nav-links" aria-label="站点导航">'
        f'<a class="nav-link" href="index.html"{current("index")}>首页</a>'
        f'<div class="nav-item"><a class="nav-link" href="{first}"{course_active}>课程{CARET}</a>'
        f'<div class="nav-menu nav-menu-wide"><span class="nav-menu-head">从零读起，一章回答一个问题</span>{"".join(course_links)}</div></div>'
        f'<div class="nav-item"><a class="nav-link" href="{first_scene}"{scene_active}>场景{CARET}</a>'
        f'<div class="nav-menu nav-menu-wide"><span class="nav-menu-head">把前面的零件装进真实产品</span>{scene_links}</div></div>'
        f'<a class="nav-link" href="map.html"{current("map")}>路线图</a>'
        f'<div class="nav-item"><a class="nav-link" href="{INFRA[0][0]}"{infra_active}>深读{CARET}</a>'
        f'<div class="nav-menu"><span class="nav-menu-head">RL Infra 精读：五篇连读，结合 slime 源码</span>{infra_links}</div></div>'
        f'<div class="nav-item"><a class="nav-link" href="reader.html#chapter-start"{docs_active}>资料{CARET}</a>'
        f'<div class="nav-menu"><span class="nav-menu-head">图解、早期导读与调研原文</span>{"".join(doc_links)}</div></div>'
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
    'agent': '模型被放进循环里：谁生成了哪些 token、哪些进梯度；环境由哪几样东西组成，怎样回到起点。',
    'system': '生成和训练是两个引擎。它们怎样分 GPU、怎样同步，以及等不及最慢的轨迹时付出什么代价。',
    'feedback': '分数从哪里来、会错在哪里、会被怎样钻空子；一条长轨迹只有一个分数时，功过怎样分到每一步。',
    'scenes': '同一套零件，在没有标准答案的创作和步步要点准的电脑操作里，会长成两种完全不同的方案。',
    'research': '近期工作各自改了哪一步，新名字背后是哪些经典问题，以及我们押注什么、怎样用首实验验证。',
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
            .replace('@@COUNT@@', str(len(COURSE))).replace('@@LEGEND@@', legend).replace('@@PARTS@@', ''.join(cards)))
    data = f'const STATIONS = {json.dumps(stations, ensure_ascii=False)};\nconst INTER = {json.dumps(inter)};\n'
    return ('<title>Great RL</title>\n'
            '<meta name="claude:viewport-fit-sides" content="cover">\n'
            '<meta name="description" content="Great RL：从零读起的 Agentic RL 课程，从策略梯度讲到环境、训练系统、奖励与信用分配，'
            '再把零件装进即梦和 CUA 两个场景；附路线图、RL Infra 精读与调研原文。">\n'
            '<meta name="claude:search" content="Great RL，一本从零读起的 Agentic RL 课程读本：首页是一张课程线路图，十一章从强化学习基础、LLM 上的 RL、'
            'Agent 轨迹与环境、训练系统与异步，讲到奖励、信用分配和两个产品场景。每章有定义块、机制图、可操作的小实验、暴论和自测。类似图解教科书或交互学习笔记。">\n'
            f'{FONTS}\n{BOOK_FONTS}\n{styles("site.css", "book.css", "home.css")}\n{THEME_INIT}\n'
            f'{nav("index")}\n{body}\n'
            f'<script>\n{{\n{read(SRC / "book-lib.js")}\n{data}{read(SRC / "home.js")}\n}}\n</script>\n'
            f'<script>{read(SRC / "site.js")}</script>\n')


def build_map():
    body = (f'{nav("map")}\n{read(SRC / "map.html")}\n'
            f'<script>{read(SRC / "map-data.js")}</script>\n<script>{read(SRC / "map.js")}</script>\n'
            f'<script>{read(SRC / "site.js")}</script>')
    head = f'<meta name="claude:viewport-fit-sides" content="cover">\n{FONTS}\n{styles("page.css", "site.css")}\n{THEME_INIT}'
    return document('Agentic RL 路线图', '按学习顺序分成 8 个阶段、48 个知识点的 Agentic RL 路线图，每一项链接到导读、精读或原文。', head, body)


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
    kind = '场景' if ch['kind'] == 'scene' else '章'
    return (f'<div class="crumb"><a href="index.html#course">课程</a><span>/</span>'
            f'<span class="cn" style="--lc:{ch["part"]["color"]}"><i></i>{esc(ch["part"]["name"])} · {esc(ch["part"]["sub"])}</span>'
            f'<span>/</span><span>第 {ch["n"]} {kind}</span></div>')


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
            f'{pager(ch)}\n</article></div>\n<a class="up" href="#top">↑ 回到顶部</a>')
    lede = re.search(r'<p class="thesis">(.*?)</p>', inner, flags=re.S)
    description = plain(lede.group(1), 300) if lede else ch['sub']
    return book_page(ch, header, body, read(script) if script.exists() else '', description)


def scene_files(ch):
    base = SRC / ch['src']
    parts = sorted(base.glob('p[0-9][0-9].html'))
    js = [base / 'cfg.js', base / 'page.js'] + sorted(base.glob('page_x*.js'))
    return parts, js


def build_scene(ch):
    """A scene page (即梦, CUA): the same sources as its standalone artifact, with the site's skin and course outline."""
    parts, js = scene_files(ch)
    text = ''.join(read(p) for p in parts)
    text = re.sub(r'^\s*</head>\s*<body>\s*', '', text)
    for marker in ('<nav class="toc" id="toc" aria-label="目录"></nav>', '<div class="hero-in">', '</article>'):
        if text.count(marker) != 1:
            raise ValueError(f'{ch["src"]}: expected one {marker}')
    text = text.replace('<nav class="toc" id="toc" aria-label="目录"></nav>', outline(ch['file']))
    text = text.replace('<div class="hero-in">', f'<div class="hero-in">{crumb(ch)}')
    text = text.replace('</article>', f'{pager(ch)}\n</article>')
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
    text = text.replace(brand, '<span>Great RL<small>交互导读 · 2026.11</small></span>')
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
        where = f'课程 · 第 {ch["n"]} 章' if ch['kind'] == 'chapter' else f'场景 · 第 {ch["n"]} 章'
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
    add('路线图', '页面', 'map.html', '8 个阶段、48 个知识点的阅读路线，每一项链接到导读、精读或原文。', 3)
    add('一条轨迹怎样变成一次更新', '图解', 'rollout.html', 'loss mask、behavior log q、组内 advantage、训推差异 ρ 与 TIS、PPO clip 和损失，九步算完。', 3)
    for name, title, short in INFRA:
        add(title, f'RL Infra 精读 · {short}', name, plain(re.search(r'<meta name="description" content="([^"]*)"', pages[name]).group(1)), 3)
    add(COMPANION[2], '配套阅读', COMPANION[0], '技术路线的阅读整理，附九个未决问题。', 3)

    data = read(SRC / 'map-data.js')
    stages = dict(re.findall(r"\{ id: (\d+), title: '([^']+)'", data))
    for pid, name, stage, summary in re.findall(r"\{ id: '([\w-]+)', n: '([^']+)', stage: (\d+),.*?\bs: '([^']*)'", data, flags=re.S):
        add(name, f'路线图 · {stage} {stages.get(stage, "")}'.strip(), f'map.html#{pid}', plain(summary, 160), 2)

    walk = read(SRC / 'rollout.html')
    for sid, body in re.findall(r'<section class="walk-step" id="([\w-]+)"[^>]*>(.*?)</section>', walk, flags=re.S):
        add(re.search(r'<h2[^>]*>(.*?)</h2>', body, flags=re.S).group(1), '图解', f'rollout.html#{sid}', first_paragraph(body), 1)

    # Reader: every heading with an id, labelled by the chapter or source document that contains it.
    reader = pages['reader.html']
    chapter_titles = {cid: f'导读 {num} · {title}' for cid, num, title in chapters()}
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
    route = re.search(r'const ROUTE = \[(.*?)\];', data, flags=re.S).group(1)
    problems += [f'map-data.js: unknown route stop {r}' for r in re.findall(r"'([\w-]+)'", route) if r not in point_ids]
    if len(point_ids) != len(set(point_ids)):
        problems.append('map-data.js: duplicate point ids')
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
    pages = {'index.html': build_index(), 'map.html': build_map(), 'rollout.html': build_rollout(),
             'reader.html': build_reader()}
    for ch in COURSE:
        pages[ch['file']] = build_chapter(ch) if ch['kind'] == 'chapter' else build_scene(ch)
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
