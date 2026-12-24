"""Build the guide into dist/index.html.

Everything in src/ is inlined into one self-contained page, so it opens from disk
or from any static host. Run:  python build.py
"""
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "src")
DIST = os.path.join(ROOT, "dist")
CHAPTERS = [f"c{n:02d}.html" for n in range(1, 12)] + ["f01.html", "f02.html", "f03.html"]
SCRIPTS = ["perf.js", "mips.js", "arith.js", "mipsrun.js", "datapath.js", "tools.js", "app.js"]


def read(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        return f.read()


def build():
    html = read("shell.html")
    html = html.replace("/*CSS*/", read("style.css"))
    html = html.replace("<!--HOME-->", read("home.html"))
    html = html.replace("<!--CHAPTERS-->", "\n".join(read(n) for n in CHAPTERS))
    html = html.replace("<!--CHEAT-->", read("cheat.html"))
    html = html.replace("<!--LAB-->", read("lab.html"))
    html = html.replace("<!--COMMANDS-->", read("commands.html"))
    html = html.replace("/*JS*/", "\n".join(read(n) for n in SCRIPTS))

    markup = html.split("<script>")[0]
    ids = re.findall(r'\sid="([^"]+)"', markup)
    dupes = sorted({i for i in ids if ids.count(i) > 1})
    if dupes:
        raise SystemExit(f"duplicate element ids: {dupes}")
    for m in re.finditer(r'<section class="topic"([^>]*)>', html):
        attrs = m.group(1)
        for need in ("id=", "data-title=", "data-slides="):
            if need not in attrs:
                raise SystemExit(f"topic section missing {need}: {attrs[:80]}")
    chapters = re.findall(r'<article class="page chapter"', html)
    if len(chapters) != len(CHAPTERS):
        raise SystemExit(f"expected {len(CHAPTERS)} chapters, found {len(chapters)}")
    os.makedirs(DIST, exist_ok=True)
    out = os.path.join(DIST, "index.html")
    with open(out, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"built {out} ({len(html):,} bytes)")


if __name__ == "__main__":
    build()
