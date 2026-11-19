"""Local figure files for the survey HTML: embedded in the portable reader, or linked by the hosted site."""
import base64
import html
from pathlib import Path
import re

MIME = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
        '.webp': 'image/webp', '.svg': 'image/svg+xml'}
IMG = re.compile(r'(<img\b[^>]*?)\bsrc=["\'](assets/[^"\']+)["\']([^>]*>)')


def figure_file(relative, web_root):
    """The reviewed figure behind an assets/ path; anything outside assets/ or not an image is refused."""
    asset_root = (Path(web_root) / 'assets').resolve()
    file = (Path(web_root) / relative).resolve()
    try:
        file.relative_to(asset_root)
    except ValueError as error:
        raise ValueError(f'Figure must be inside assets/: {relative}') from error
    if not file.is_file() or file.suffix.lower() not in MIME:
        raise ValueError(f'Missing or unsupported figure: {relative}')
    return file


def inline_images(text, web_root):
    def embed(match):
        relative = html.unescape(match.group(2))
        file = figure_file(relative, web_root)
        encoded = base64.b64encode(file.read_bytes()).decode('ascii')
        uri = f'data:{MIME[file.suffix.lower()]};base64,{encoded}'
        return (match.group(1) + 'src="' + uri + '" data-source-file="' +
                html.escape(relative, quote=True) + '"' + match.group(3))

    return IMG.sub(embed, text)


def linked_images(text, web_root):
    """Validate every figure the page links to and return {relative path: file}; the text is left unchanged."""
    found = {}
    for match in IMG.finditer(text):
        relative = html.unescape(match.group(2))
        found[relative] = figure_file(relative, web_root)
    return found
