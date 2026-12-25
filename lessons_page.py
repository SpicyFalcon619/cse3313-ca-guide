"""Turn the built lessons page into a page of this site: dist/lessons/final/index.html.

The lessons in lessons/final/ are made with the study-page skill for Claude Code
(https://github.com/sneho31/study-page, MIT License, Copyright (c) 2026 sneho31).
The skill writes lessons/final/page.html, which is committed, so this build needs only Python.
Here the page gets this site's colours and themes, and a link back to the guide.
"""
import os
import re

CREDIT = """<!--
The lesson player on this page (its styles and scripts) is study-page by sneho31:
https://github.com/sneho31/study-page

MIT License, Copyright (c) 2026 sneho31

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
-->
"""

# colours the player writes out by hand, so that they can follow the theme too
FIXED = {"color:#fff": "color:var(--on)", "fill:#fff": "fill:var(--on)", "#93A28B": "var(--wire)", "#8C9A85": "var(--wire)", "#7C8876": "var(--ink2)",
         "#EEF3EB": "var(--mist)", "#DDE7D7": "var(--line)", "#E4EBDF": "var(--tint)", "#DDE8D6": "var(--tint)", "#D5E2CD": "var(--tint)",
         "#DCE6D6": "var(--on)", "#3D5839": "var(--deep)", "#5B4A7A": "var(--str)", "#FAFAF700": "transparent"}

BACK_CSS = """
.bar .wrap:first-child{justify-content:flex-start}.bar #where{margin-left:auto}
.back{flex:none;display:inline-flex;align-items:center;gap:6px;min-height:44px;color:var(--ink);font-weight:600;text-decoration:none;white-space:nowrap}
@media(max-width:560px){.back span{display:none}.back{min-width:32px}}
.back:hover{color:var(--deep)}.back svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
"""


def swap(text, old, new, count=None):
    found = text.count(old)
    if not found or (count and found != count):
        raise SystemExit(f"lessons page: expected {count or 'some'} of {old[:60]!r}, found {found}")
    return text.replace(old, new)


def make(source, out, themes, store_key, back_href, back_text, back_label, favicon, title):
    """themes: {'light': {...}, 'dark': {...}, 'black': {...}}, each with the player's colour names."""
    with open(source, encoding="utf-8") as f:
        page = f.read()
    names = set(themes["light"])
    for name, colours in themes.items():
        if set(colours) != names:
            raise SystemExit(f"lessons page: the {name} theme has other colour names than light")
    page = swap(page, '<html lang="en">', CREDIT + '<html lang="en">', 1)
    page = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", page, count=1)
    page = re.sub(r'<meta name="claude:search"[^>]*>\n', "", page, count=1)
    page = re.sub(r'(?s)<script type="application/json" id="made-from">.*?</script>\n', "", page, count=1)

    css = page[page.index("<style>"):page.index("</style>")]
    new = css
    for old, colour in FIXED.items():
        new = swap(new, old, colour)
    rules = "".join(
        (":root" if name == "light" else f':root[data-theme="{name}"]')
        + "{color-scheme:" + ("light" if name == "light" else "dark") + ";" + "".join(f"--{k}:{v};" for k, v in colours.items()) + "}\n"
        for name, colours in themes.items()
    )
    page = page.replace(css, new + "\n/* this site's colours and the link back */\n" + rules + BACK_CSS)

    theme = (
        f'<link rel="icon" href="{favicon}">\n'
        "<script>(function(){var t=null;try{t=localStorage.getItem('" + store_key + "')}catch(e){}"
        "if(t!=='light'&&t!=='dark'&&t!=='black')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';"
        "document.documentElement.setAttribute('data-theme',t)})()</script>\n"
    )
    page = swap(page, "<style>", theme + "<style>", 1)
    back = (
        "\n<script>(function(){var w=document.querySelector('.bar .wrap');if(!w)return;var a=document.createElement('a');"
        f"a.className='back';a.href='{back_href}';a.setAttribute('aria-label','{back_label}');"
        "a.innerHTML='<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M19 12H5m6-6-6 6 6 6\"/></svg><span>" + back_text + "</span>';w.prepend(a)})()</script>\n</body>"
    )
    page = swap(page, "\n</body>", back, 1)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(page)
    print(f"built {out} ({len(page):,} bytes)")
