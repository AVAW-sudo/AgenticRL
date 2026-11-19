"""Local figures must remain byte-exact and portable in the offline reader."""
import base64
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


def load_assets():
    spec = spec_from_file_location('survey_assets', ROOT / 'scripts/survey/assets.py')
    module = module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_local_figure_bytes_are_embedded_without_rewriting(tmp_path):
    figures = tmp_path / 'assets'
    figures.mkdir()
    original = b'\x89PNG\r\n\x1a\nexample-figure-bytes'
    (figures / 'figure.png').write_bytes(original)
    result = load_assets().inline_images('<img src="assets/figure.png" alt="Source figure">', tmp_path)
    uri = result.split('src="')[1].split('"')[0]
    assert uri.startswith('data:image/png;base64,')
    assert base64.b64decode(uri.split(',', 1)[1], validate=True) == original
    assert 'alt="Source figure"' in result
    assert 'data-source-file="assets/figure.png"' in result


def test_missing_or_escaping_figure_is_not_silently_shipped(tmp_path):
    (tmp_path / 'assets').mkdir()
    (tmp_path / 'outside.png').write_bytes(b'outside')
    for name in ['assets/missing.png', 'assets/../outside.png']:
        with pytest.raises(ValueError):
            load_assets().inline_images(f'<img src="{name}" alt="Figure">', tmp_path)


def test_non_image_file_cannot_be_embedded_as_a_figure(tmp_path):
    (tmp_path / 'assets').mkdir()
    (tmp_path / 'assets/script.js').write_text('alert(1)')
    with pytest.raises(ValueError):
        load_assets().inline_images('<img src="assets/script.js">', tmp_path)


def test_hosted_site_links_figures_but_still_validates_them(tmp_path):
    figures = tmp_path / 'assets'
    figures.mkdir()
    (figures / 'figure.svg').write_text('<svg/>')
    page = '<img src="assets/figure.svg" alt="Figure">'
    assert load_assets().linked_images(page, tmp_path) == {'assets/figure.svg': (figures / 'figure.svg').resolve()}
    for name in ['assets/missing.png', 'assets/../outside.png']:
        with pytest.raises(ValueError):
            load_assets().linked_images(f'<img src="{name}">', tmp_path)
