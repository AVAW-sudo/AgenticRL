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


def nav(active):
    def current(name):
        return ' aria-current="page"' if name == active else ''
    chapter_links = ''.join(f'<a href="reader.html#{cid}"><span>{num}</span>{esc(title)}</a>' for cid, num, title in chapters())
    infra_links = ''.join(f'<a href="{name}"{current(name)}><span>{i}</span>{esc(title)}</a>'
                          for i, (name, title, _) in enumerate(INFRA, 1))
    infra_links += ('<span class="nav-sep">配套阅读 · 11 月 12 日</span>'
                    f'<a href="{COMPANION[0]}"{current(COMPANION[0])}><span>+</span>{esc(COMPANION[3])}：技术路线与未决问题</a>')
    doc_links = ['<span class="nav-sep" style="border:0;margin:0;padding-top:2px">环境专题 · 11 月 5 日</span>']
    for i, (doc_id, label, _) in enumerate(survey.DOCS):
        if i == 3:
            doc_links.append('<span class="nav-sep">原有调研 · 10 月 30 日</span>')
        doc_links.append(f'<a href="reader.html#doc-{doc_id}"><span>{i + 1:02d}</span>{esc(label)}</a>')
    doc_links.append('<a href="reader.html#library"><span>↗</span>原文与来源总览</a>')
    infra_active = ' aria-current="page"' if active in {name for name, _, _ in INFRA} | {COMPANION[0]} else ''
    return (
        '<header class="site-nav" id="site-nav"><div class="site-nav-bar">'
        '<a class="nav-brand" href="index.html">Agentic RL 读本</a>'
        '<nav class="site-nav-inner" id="site-nav-links" aria-label="站点导航">'
        f'<a class="nav-link" href="index.html"{current("index")}>首页</a>'
        f'<a class="nav-link" href="map.html"{current("map")}>路线图</a>'
        f'<a class="nav-link" href="rollout.html"{current("rollout")}>图解</a>'
        f'<div class="nav-item"><a class="nav-link" href="reader.html#chapter-start"{current("reader")}>交互导读{CARET}</a>'
        f'<div class="nav-menu"><span class="nav-menu-head">九章图解，沿着问题理解机制</span>{chapter_links}</div></div>'
        f'<div class="nav-item"><a class="nav-link" href="{INFRA[0][0]}"{infra_active}>RL Infra 精读{CARET}</a>'
        f'<div class="nav-menu"><span class="nav-menu-head">五篇连读，结合 slime 源码</span>{infra_links}</div></div>'
        f'<div class="nav-item"><a class="nav-link" href="reader.html#library">调研原文{CARET}</a>'
        f'<div class="nav-menu">{"".join(doc_links)}</div></div>'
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


def build_index():
    # Artifact skeleton supplies doctype, charset and viewport; the page brings everything else.
    return ('<title>Agentic RL 研究读本</title>\n'
            '<meta name="claude:viewport-fit-sides" content="cover">\n'
            '<meta name="description" content="Agentic RL 的研究读本：路线图、九章交互导读、RL Infra 精读五篇与十一篇调研原文。">\n'
            f'{FONTS}\n{styles("page.css", "site.css")}\n{THEME_INIT}\n'
            f'{nav("index")}\n{read(SRC / "index.html")}\n'
            f'<script>{read(SRC / "site.js")}</script>\n<script>{read(SRC / "home.js")}</script>\n')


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


def build_reader():
    head = f'{FONTS}\n{styles("site.css")}\n{THEME_INIT}'
    text = survey.build(head=head, sitenav=nav('reader'), print_button='', inline_assets=False)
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
    args = parser.parse_args()
    pages = {'index.html': build_index(), 'map.html': build_map(), 'rollout.html': build_rollout(),
             'reader.html': build_reader()}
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
