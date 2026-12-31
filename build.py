"""Build the guide into dist/index.html.

Everything in src/ is inlined into one self-contained page, so it opens from disk
or from any static host. Run:  python build.py
"""
import os
import re
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lessons_page

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "src")
DIST = os.path.join(ROOT, "dist")
CHAPTERS = [f"c{n:02d}.html" for n in range(1, 12)] + ["f00.html", "f01.html", "f02.html", "f03.html"]
SCRIPTS = ["perf.js", "mips.js", "arith.js", "mipsrun.js", "datapath.js", "lesson9data.js", "lesson9.js", "sim.js", "tools.js", "app.js"]

# the lessons page (lessons/final) wears the same colours as src/style.css
THEMES = {
    "light": {"bg": "#F7F5EF", "card": "#FEFDF9", "ink": "#2F3A36", "ink2": "#5C6964", "sage": "#5B8F7D", "deep": "#37705F", "tint": "#E2F0EA", "mist": "#EFECE3", "line": "#E3E0D5", "line2": "#D0CDC0", "amber": "#8A5A12", "amberT": "#F8EFD2", "amberL": "#E3B45C", "clay": "#A6493F", "clayT": "#F6E1DE", "on": "#FFFFFF", "wire": "#8DA399", "str": "#5E5FA3"},
    "dark": {"bg": "#171C1A", "card": "#1F2623", "ink": "#E9EDE8", "ink2": "#9FADA6", "sage": "#7FB9A6", "deep": "#86CDB6", "tint": "#1F3A31", "mist": "#28302C", "line": "#2E3833", "line2": "#41504A", "amber": "#E5C06A", "amberT": "#382F14", "amberL": "#B9963F", "clay": "#F0968C", "clayT": "#3A2220", "on": "#10201A", "wire": "#74857D", "str": "#A9A9E6"},
    "black": {"bg": "#161616", "card": "#1E1E1E", "ink": "#E8E8E4", "ink2": "#A0A09A", "sage": "#86BDAA", "deep": "#8FD0BA", "tint": "#1F3A31", "mist": "#272727", "line": "#2E2E2E", "line2": "#414141", "amber": "#E5C06A", "amberT": "#352C14", "amberL": "#B9963F", "clay": "#F0968C", "clayT": "#38211E", "on": "#10201A", "wire": "#7A7A75", "str": "#A9A9E6"},
}


def read(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        return f.read()


def build():
    html = read("shell.html")
    html = html.replace("/*CSS*/", read("style.css"))
    html = html.replace("<!--HOME-->", read("home.html"))
    html = html.replace("<!--CHAPTERS-->", "\n".join(read(n) for n in CHAPTERS))
    html = html.replace("<!--LESSONS-->", read("lessons.html") + read("sim.html"))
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
    os.makedirs(os.path.join(DIST, "videos"), exist_ok=True)
    for name in sorted(os.listdir(os.path.join(ROOT, "videos"))):
        src, dst = os.path.join(ROOT, "videos", name), os.path.join(DIST, "videos", name)
        if not os.path.exists(dst) or os.path.getsize(dst) != os.path.getsize(src) or os.path.getmtime(dst) < os.path.getmtime(src):
            shutil.copy2(src, dst)
    lessons_page.make(
        os.path.join(ROOT, "lessons", "final", "page.html"), os.path.join(DIST, "lessons", "final", "index.html"),
        THEMES, "cse3313-theme", "../../#lessons", "Guide", "Back to the CSE 3313 guide", re.search(r'<link rel="icon" href="([^"]+)"', html).group(1), "Final lessons | CSE 3313 guide",
    )


if __name__ == "__main__":
    build()
