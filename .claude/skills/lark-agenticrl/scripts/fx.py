"""Build Feishu DocxXML fragments for lark-cli docs +update.

Nested lists: pass (heading, [children]) tuples to ul()/ol(). Table cells that already start with "<" are inserted
as-is (use this for lists inside cells); other cells are wrapped in <p>. Check the result before writing:
    import xml.dom.minidom as m; m.parseString("<r>" + xml + "</r>")
"""
from html import escape as esc

def p(t): return f"<p>{t}</p>"
def b(t): return f"<b>{t}</b>"
def h(n, t): return f"<h{n}>{t}</h{n}>"
def quote(*lines): return "<blockquote>" + "".join(p(x) for x in lines) + "</blockquote>"
def _list(kind, items):
    out = [f"<{kind}>"]
    for it in items:
        if isinstance(it, tuple):
            head, kids = it[0], it[1]
            sub = kids if isinstance(kids, str) else _list("ul", kids)
            out.append(f"<li>{head}{sub}</li>")
        else:
            out.append(f"<li>{it}</li>")
    return "".join(out) + f"</{kind}>"
def ul(items): return _list("ul", items)
def ol(items): return _list("ol", items)
def oln(items): return _list("ol", [(i[0], _list("ol", i[1])) if isinstance(i, tuple) else i for i in items])
def table(header, rows, widths=None):
    cg = ""
    if widths:
        cg = "<colgroup>" + "".join(f'<col width="{w}"/>' for w in widths) + "</colgroup>"
    th = "".join(f'<th background-color="light-gray"><p><b>{x}</b></p></th>' for x in header)
    body = ""
    for r in rows:
        cells = ""
        for c in r:
            inner = c if c.startswith("<") else f"<p>{c}</p>"
            cells += f'<td vertical-align="top">{inner}</td>'
        body += f"<tr>{cells}</tr>"
    return f"<table>{cg}<thead><tr>{th}</tr></thead><tbody>{body}</tbody></table>"
def callout(inner, emoji="💡", bg="light-blue", border="blue"):
    return f'<callout emoji="{emoji}" background-color="{bg}" border-color="{border}">{inner}</callout>'
def grid(left, right):
    return ('<grid><column width-ratio="0.5">' + left + '</column><column width-ratio="0.5">' + right + '</column></grid>')
def link(url, text): return f'<a href="{esc(url)}">{text}</a>'
def cite(token, title=""): return f'<cite type="doc" doc-id="{token}" file-type="wiki"></cite>'
def code(text, lang="Plain Text"): return f'<pre lang="{lang}"><code>{esc(text)}</code></pre>'
def gray(t): return f'<span text-color="gray">{t}</span>'
