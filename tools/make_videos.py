"""Bring the ten Lecture 9 videos and their step times into the guide.

Usage: python tools/make_videos.py <folder of the video project>
Copies out/web/partN.mp4 to videos/, takes one still per video as its poster, and writes the spoken
lines with their times to src/lesson9data.js, so the page can stop after every step. Needs ffmpeg.
"""
import json
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POSTER = {1: 118, 2: 300, 3: 40, 4: 440, 5: 320, 6: 206, 7: 270, 8: 285, 9: 360, 10: 385}


def part(src, n):
    with open(os.path.join(src, "voice", f"timeline{n}.json"), encoding="utf-8") as f:
        t = json.load(f)
    scenes, steps = [], []
    for k, s in enumerate(t["scenes"]):
        scenes.append([round(s["start"], 2), s["id"], s["title"]])
        for line in s["words"]:
            steps.append([s["start"] + line["t"][0], s["start"] + line["end"], " ".join(line["w"]), k])
    out = []
    for i, (a, b, text, k) in enumerate(steps):
        nxt = steps[i + 1][0] if i + 1 < len(steps) else t["total"]
        # stop once the drawing for this line has settled, but before the next line starts
        out.append([round(max(0, a - 0.25), 2), round(max(b, min(b + 1, nxt - 0.35)), 2), text, k])
    return {"title": t["title"], "len": round(t["total"], 1), "scenes": scenes, "steps": out}


def main(src):
    videos = os.path.join(ROOT, "videos")
    os.makedirs(videos, exist_ok=True)
    data = {}
    for n in range(1, 11):
        data[n] = part(src, n)
        mp4 = os.path.join(videos, f"part{n:02d}.mp4")
        shutil.copyfile(os.path.join(src, "out", "web", f"part{n}.mp4"), mp4)
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(POSTER[n]), "-i", mp4, "-frames:v", "1", "-vf", "scale=1280:-1", "-q:v", "4", os.path.join(videos, f"part{n:02d}.jpg")], check=True)
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    with open(os.path.join(ROOT, "src", "lesson9data.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write("/* Made by tools/make_videos.py. Per video: title, length, scenes [start, id, title], steps [start, stop, spoken line, scene]. */\n")
        f.write("(function (g) { g.LESSON9 = " + body + "; if (typeof module !== 'undefined') module.exports = g.LESSON9; })(typeof window !== 'undefined' ? window : globalThis);\n")


if __name__ == "__main__":
    main(sys.argv[1])
