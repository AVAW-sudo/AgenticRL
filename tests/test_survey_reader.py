"""Contract checks for the portable reader; no browser or Markdown package needed."""
from collections import Counter
import base64
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import shutil
import subprocess

import pytest

ROOT = Path(__file__).resolve().parents[1]
READER = ROOT / 'survey' / 'AgenticRL_交互阅读.html'


class Reader(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.ids = []
        self.anchors = []
        self.assets = []
        self.images = []
        self.manifest = ''
        self.scripts = []
        self.script_type = None
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            self.ids.append(attrs['id'])
        if tag == 'a' and attrs.get('href', '').startswith('#'):
            self.anchors.append(attrs['href'][1:])
        if tag in ('script', 'img', 'iframe', 'source', 'video', 'audio') and attrs.get('src'):
            if tag == 'img' and attrs['src'].startswith('data:image/'):
                self.images.append(attrs)
            else:
                self.assets.append(attrs['src'])
        if tag == 'link' and attrs.get('rel') == 'stylesheet':
            self.assets.append(attrs.get('href'))
        if tag == 'script':
            self.script_type = 'manifest' if attrs.get('id') == 'source-manifest' else 'js'
            if self.script_type == 'js':
                self.scripts.append('')

    def handle_data(self, data):
        if self.script_type == 'manifest':
            self.manifest += data
        elif self.script_type == 'js':
            self.scripts[-1] += data

    def handle_endtag(self, tag):
        if tag == 'script':
            self.script_type = None


def test_reader_is_portable_and_navigation_targets_exist():
    reader = Reader(READER.read_text())
    assert not reader.assets, 'Reader must not load external or sibling assets'
    for picture in reader.images:
        assert picture.get('alt'), 'Source figures need a useful textual description'
        path = (ROOT / 'survey/web' / picture['data-source-file']).resolve()
        assert path.is_relative_to((ROOT / 'survey/web/assets').resolve())
        assert base64.b64decode(picture['src'].split(',', 1)[1], validate=True) == path.read_bytes()
    assert not [key for key, count in Counter(reader.ids).items() if count > 1]
    assert not set(reader.anchors).difference(reader.ids)


def test_reader_embeds_current_versions_of_all_eleven_sources():
    reader = Reader(READER.read_text())
    manifest = json.loads(reader.manifest)
    assert len(manifest) == 11
    assert {'environments', 'env-infra', 'env-evidence'} <= {doc['id'] for doc in manifest}
    for doc in manifest:
        path = ROOT / 'survey' / doc['filename']
        assert sha256(path.read_bytes()).hexdigest() == doc['sha256'], path
        assert f'doc-{doc["id"]}' in reader.ids


def test_reader_javascript_and_teaching_invariants(tmp_path):
    node = shutil.which('node')
    if not node:
        pytest.skip('Node is only needed for the local HTML teaching models')
    reader = Reader(READER.read_text())
    for i, script in enumerate(reader.scripts):
        path = tmp_path / f'inline-{i}.js'
        path.write_text(script)
        subprocess.run([node, '--check', str(path)], check=True, capture_output=True)
    subprocess.run([node, str(ROOT / 'tests' / 'survey_models.cjs')], check=True, capture_output=True)
    for script in ('survey_staleness.cjs', 'survey_feedback.cjs', 'survey_environment.cjs'):
        subprocess.run([node, str(ROOT / 'tests' / script)], check=True, capture_output=True)
