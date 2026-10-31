"""Build the offline survey reader from eight Markdown sources and local modules.

Usage: python scripts/survey/build.py [--check]
Install build-only requirements from scripts/survey/requirements.txt first.
The generated HTML has no network-dependent assets or runtime dependencies.
"""
from pathlib import Path
import argparse
import hashlib
import html
import json
import re

from markdown_it import MarkdownIt
from assets import inline_images

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / 'survey' / 'web'
OUTPUT = ROOT / 'survey' / 'AgenticRL_交互阅读.html'
DOCS = [
    ('essence', '本质与演进', '2026-10-30_本质与演进.md'),
    ('landscape', '八个核心问题', '2026-10-29_技术版图.md'),
    ('multimodal', '多模态难点与进展', '2026-10-29_多模态难点与进展.md'),
    ('frameworks', '训练框架对比', '2026-10-29_训练框架对比.md'),
    ('projects', '开源项目代码调研', '2026-10-30_开源项目代码调研.md'),
    ('trends', '近期工作与趋势', '2026-10-30_近期工作与趋势.md'),
    ('directions', '候选研究方向', '2026-10-29_候选研究方向.md'),
    ('taste', 'TASTE · 研究取舍', 'TASTE.md'),
]
MODULES = ['core', 'systems', 'vision', 'research']
MATH = {
    'h_t': 'h<sub>t</sub>', 'a_t': 'a<sub>t</sub>', r'\pi': 'π',
    'H': 'H', 'e': 'e', r'Q^\pi': 'Q<sup>π</sup>',
    r'\Phi(h)': 'Φ(h)', r'\gamma': 'γ', 'q(h,a)': 'q(h, a)',
    r'F_t=\gamma\Phi(h_{t+1})-\Phi(h_t)':
        'F<sub>t</sub> = γ Φ(h<sub>t+1</sub>) − Φ(h<sub>t</sub>)',
    r'q_\phi^{\pi,H,e}(h_t,a_t)\approx P(Y=1\mid h_t,a_t,\pi,H,e).':
        'q<sub>φ</sub><sup>π,H,e</sup>(h<sub>t</sub>, a<sub>t</sub>) ≈ '
        'P(Y = 1 | h<sub>t</sub>, a<sub>t</sub>, π, H, e).',
}


def math_html(match, display=False):
    tex = match.group(1).strip()
    if tex not in MATH:
        raise ValueError(f'Unmapped formula: {tex}; add an accessible offline representation')
    tag = 'div' if display else 'span'
    return f'<{tag} class="math" role="math" aria-label="{html.escape(tex, quote=True)}">{MATH[tex]}</{tag}>'


def render_document(doc_id, label, filename):
    source = (ROOT / 'survey' / filename).read_text()
    text = re.sub(r'\\\[(.*?)\\\]', lambda m: math_html(m, True), source, flags=re.S)
    text = re.sub(r'\\\((.*?)\\\)', math_html, text)
    md = MarkdownIt('commonmark', {'html': True}).enable('table')
    tokens = md.parse(text)
    headings = []
    for i, token in enumerate(tokens):
        if token.type == 'heading_open':
            heading_id = f'doc-{doc_id}-h{len(headings)}'
            token.attrSet('id', heading_id)
            headings.append((token.tag, tokens[i + 1].content, heading_id))
        for child in token.children or []:
            if child.type != 'link_open':
                continue
            href = child.attrGet('href') or ''
            path = href.split('#')[0]
            target = next((d[0] for d in DOCS if path == d[2]), None)
            if target:
                child.attrSet('href', f'#doc-{target}')
            elif href == 'README.md':
                child.attrSet('href', '#library')
            elif href.startswith(('https://', 'http://')):
                child.attrSet('target', '_blank')
                child.attrSet('rel', 'noopener noreferrer')
            elif href and not href.startswith('#'):
                child.attrSet('href', 'https://github.com/AVAW-sudo/AgenticRL/blob/main/survey/' + href)
                child.attrSet('target', '_blank')
                child.attrSet('rel', 'noopener noreferrer')
    body = md.renderer.render(tokens, md.options, {})
    # Mermaid's one original diagram is represented by the interactive loop, with source retained.
    body = re.sub(r'<pre><code class="language-mermaid">(.*?)</code></pre>',
                  r'<div class="source-diagram"><p>这幅执行与学习图的关系见 <a href="#core-cycle-figure">图解版本</a>；也可在 <a href="#chapter-start">首页</a> 逐步体验一次执行。</p><details><summary>查看原图定义</summary><pre><code>\1</code></pre></details></div>', body, flags=re.S)
    body = body.replace('<table>', '<div class="table-scroll"><table>').replace('</table>', '</table></div>')
    toc = ''.join(f'<a href="#{hid}">{html.escape(title)}</a>' for level, title, hid in headings if level == 'h2')
    digest = hashlib.sha256(source.encode()).hexdigest()
    article = (f'<article class="chapter original" id="doc-{doc_id}" data-page hidden data-source-sha256="{digest}">'
               f'<div class="kicker">原文资料 / {html.escape(label)}</div>'
               f'<p class="source-note">完整收录 {html.escape(filename)}；保留原文日期、证据层级和来源。网页图解为说明性演示。</p>'
               f'<details class="document-toc"><summary>本文目录</summary><nav aria-label="{html.escape(label)}目录">{toc}</nav></details>'
               f'<div class="prose original-body">{body}</div></article>')
    return article, {'id': doc_id, 'label': label, 'filename': filename, 'sha256': digest}


def build():
    rendered = [render_document(*d) for d in DOCS]
    css = '\n'.join((WEB / (name + '.css')).read_text() for name in ['base', *MODULES] if (WEB / (name + '.css')).exists())
    modules = '\n'.join((WEB / (name + '.html')).read_text() for name in MODULES)
    scripts = '\n'.join((WEB / (name + '.js')).read_text() for name in MODULES)
    data = json.dumps([x[1] for x in rendered], ensure_ascii=False).replace('<', r'\u003c')
    template = (WEB / 'shell.html').read_text()
    replacements = {'@@CSS@@': css, '@@MODULES@@': modules,
                    '@@DOCUMENTS@@': '\n'.join(x[0] for x in rendered),
                    '@@DATA@@': data, '@@SCRIPTS@@': scripts,
                    '@@APP@@': (WEB / 'app.js').read_text(),
                    '@@AREAL_LICENSE@@': html.escape((WEB / 'assets/AReaL-LICENSE.txt').read_text())}
    for key, value in replacements.items():
        template = template.replace(key, value)
    if re.search(r'@@[A-Z]+@@', template):
        raise ValueError('Unresolved template marker')
    return inline_images(template, WEB)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='fail if the committed HTML is stale')
    args = parser.parse_args()
    content = build()
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_text() != content:
            raise SystemExit('HTML is stale. Run python scripts/survey/build.py')
        print('HTML matches all eight documents and local modules.')
    else:
        OUTPUT.write_text(content)
        print(f'{OUTPUT.relative_to(ROOT)} ({len(content.encode()):,} bytes)')


if __name__ == '__main__':
    main()
