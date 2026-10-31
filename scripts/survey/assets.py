"""Embed reviewed local figure files in the portable survey HTML."""
import base64
import html
from pathlib import Path
import re

MIME = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
        '.webp': 'image/webp', '.svg': 'image/svg+xml'}


def inline_images(text, web_root):
    asset_root = (Path(web_root) / 'assets').resolve()

    def embed(match):
        relative = html.unescape(match.group(2))
        file = (Path(web_root) / relative).resolve()
        try:
            file.relative_to(asset_root)
        except ValueError as error:
            raise ValueError(f'Figure must be inside assets/: {relative}') from error
        if not file.is_file() or file.suffix.lower() not in MIME:
            raise ValueError(f'Missing or unsupported figure: {relative}')
        encoded = base64.b64encode(file.read_bytes()).decode('ascii')
        uri = f'data:{MIME[file.suffix.lower()]};base64,{encoded}'
        return (match.group(1) + 'src="' + uri + '" data-source-file="' +
                html.escape(relative, quote=True) + '"' + match.group(3))

    return re.sub(r'(<img\b[^>]*?)\bsrc=["\'](assets/[^"\']+)["\']([^>]*>)', embed, text)
