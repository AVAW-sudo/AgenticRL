"""Checks for the hosted reading site (site/) and the shared design tokens.

The build needs markdown-it-py (scripts/survey/requirements.txt); without it the build test is skipped.
The build itself fails on broken internal links, unknown roadmap prerequisites and stale counts.
"""
from pathlib import Path
import json
import re
import shutil
import subprocess
import sys

import pytest

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'site' / 'src'


def read(path):
    return Path(path).read_text(encoding='utf-8')


COURSE = [entry for part in json.loads(read(SRC / 'course.json'))['parts'] for entry in part['chapters']]
PAGES = {'index.html', 'map.html', 'library.html', 'rollout.html', 'reader.html', 'llm-rl-slime.html', 'rl-infra-slime.html',
         'agentic-rl-slime.html', 'env-sandbox-slime.html', 'nano-videogym.html', 'infra-roadmap.html'}
PAGES |= {entry['file'] for entry in COURSE}


def test_site_builds_pages_the_artifact_host_can_serve(tmp_path):
    pytest.importorskip('markdown_it')
    subprocess.run([sys.executable, str(ROOT / 'scripts' / 'site' / 'build.py'), '--out', str(tmp_path)],
                   check=True, capture_output=True)
    pages = {p.name: read(p) for p in tmp_path.glob('*.html')}
    assert set(pages) == PAGES
    search = json.loads(read(tmp_path / 'search-index.json'))
    assert len(search) > 300 and all({'t', 'p', 'u', 'x'} <= set(entry) for entry in search)
    assert {entry['u'].partition('#')[0] for entry in search} <= PAGES - {'index.html'}
    figures = re.findall(r'<img\b[^>]*\bsrc="(assets/[^"]+)"', pages['reader.html'])
    assert figures and 'data:image/' not in pages['reader.html'], 'the hosted reader links its figures'
    for relative in figures:
        assert (tmp_path / relative).read_bytes() == (ROOT / 'survey' / 'web' / relative).read_bytes(), relative
    index = pages['index.html']
    assert not index.lstrip().lower().startswith('<!doctype'), 'the main page is wrapped by the host skeleton'
    assert '<title>' in index[:8192] and '<body' not in index
    node = shutil.which('node')
    for name, text in pages.items():
        if name != 'index.html':
            assert text.startswith('<!doctype html>'), name
        assert 'id="theme-toggle"' in text and 'class="site-nav"' in text, name
        assert 'id="print-page"' not in text, f'{name}: the hosted page cannot open the print dialog'
        for src in re.findall(r'<script[^>]*\bsrc="([^"]+)"', text):
            assert src.startswith('https://cdnjs.cloudflare.com/ajax/libs/'), (name, src)
        for href in re.findall(r'<link rel="stylesheet" href="([^"]+)"', text):
            assert href.startswith('https://fonts.googleapis.com/'), (name, href)
        if node and (name in ('index.html', 'map.html', 'rollout.html') or name.startswith(('learn-', 'scene-'))):
            for i, script in enumerate(re.findall(r'<script>(.*?)</script>', text, flags=re.S)):
                path = tmp_path / f'{name}-{i}.js'
                path.write_text(script, encoding='utf-8')
                subprocess.run([node, '--check', str(path)], check=True, capture_output=True)


def test_every_course_entry_is_written():
    """build.py skips a missing chapter with a warning; the test does not."""
    assert len({entry['file'] for entry in COURSE}) == len(COURSE)
    for entry in COURSE:
        if entry['kind'] == 'chapter':
            text = read(SRC / (entry['src'] + '.html'))
            assert text.lstrip().startswith('<header class="chead">'), entry['src']
        else:
            assert (SRC / entry['src']).is_dir(), entry['src']


def test_every_css_variable_in_use_is_defined():
    css = [ROOT / 'survey' / 'web' / f'{n}.css' for n in ('tokens', 'base', 'core', 'environment', 'systems', 'vision', 'research')]
    css += sorted(SRC.rglob('*.css'))
    sources = [read(p) for p in css]
    sources += [read(p) for p in (ROOT / 'survey' / 'web').glob('*.html')]
    sources += [read(p) for p in SRC.rglob('*.js')]
    sources += [read(p) for p in (SRC / 'learn').glob('*.html')]
    infra = [read(p) for p in (ROOT / 'survey' / 'RL-Infra').glob('*.html')]
    infra.append(read(ROOT / 'scripts' / 'site' / 'build.py'))  # inline style="--lc:..." on course pages
    defined = {m for text in sources + infra for m in re.findall(r'(--[\w-]+)\s*:', text)}
    used = {m for text in sources for m in re.findall(r'var\((--[\w-]+)\s*[,)]', text)}
    assert not used - defined, f'undefined CSS variables: {sorted(used - defined)}'


def test_dark_themes_redefine_the_same_tokens():
    text = read(ROOT / 'survey' / 'web' / 'tokens.css')
    light = re.search(r'^:root\{(.*?)\n\}', text, flags=re.S | re.M).group(1)
    media = re.search(r':root:not\(\[data-theme="light"\]\)\{(.*?)\}', text, flags=re.S).group(1)
    explicit = re.search(r':root\[data-theme="dark"\]\{(.*?)\}', text, flags=re.S).group(1)
    names = [set(re.findall(r'(--[\w-]+)\s*:', block)) for block in (light, media, explicit)]
    assert names[1] == names[2], 'the media-query and explicit dark themes must match'
    assert names[1] <= names[0], 'every dark token needs a light value first'
    assert names[0] - names[1] <= {'--serif', '--mono'}, f'tokens without a dark value: {names[0] - names[1]}'


def test_walkthrough_math_matches_the_worked_examples():
    node = shutil.which('node')
    if not node:
        pytest.skip('node is not installed')
    subprocess.run([node, str(ROOT / 'tests' / 'site_rollout.cjs')], check=True, capture_output=True)
