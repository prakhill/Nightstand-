#!/usr/bin/env python3
"""Bundle the Learn course (read-only source) into assets/www/learn/ for offline use inside Nightstand.

Usage:
  python3 tools/learn.py "/path/to/learn_site"

Imports build.py's own course(), lesson(), and render() without writing __pycache__ or anything
into the source directory. Safe to re-run whenever lessons change.
"""
import json
import re
import shutil
import sys
from pathlib import Path

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "www" / "learn"

# Single documented replacement in charts.js so <ln-chart> follows Nightstand's active paper theme
# (stored on the #learn shadow host's data-paper attribute) before falling back to data-theme / OS.
CHARTS_THEME_OLD = (
    'theme(){const t=document.documentElement.dataset.theme,'
    'd=t?t=="dark":matchMedia("(prefers-color-scheme:dark)").matches;'
    'this.toggleAttribute("dk",d)}'
)
CHARTS_THEME_NEW = (
    'theme(){const p=this.getRootNode?.()?.host?.dataset?.paper||document.documentElement.dataset.paper,'
    't=document.documentElement.dataset.theme,'
    'd=p?p=="night"||p=="black":t?t=="dark":matchMedia("(prefers-color-scheme:dark)").matches;'
    'this.toggleAttribute("dk",d)}'
)


def main(argv):
    if len(argv) != 2:
        raise SystemExit("Usage: python3 tools/learn.py /path/to/learn_site")
    src = Path(argv[1]).expanduser().resolve()
    if not (src / "build.py").is_file():
        raise SystemExit(f"Missing build.py in {src}")

    sys.path.insert(0, str(src))
    import build  # noqa: E402  (sys.dont_write_bytecode is True)

    charts_src = (src / "web" / "charts.js").read_text(encoding="utf-8")
    k_start = charts_src.index("const K={")
    k_end = charts_src.index("const CSS=")
    chart_kinds = set(re.findall(r"^([a-zA-Z0-9_]+):\[\[", charts_src[k_start:k_end], re.M))
    if charts_src.count(CHARTS_THEME_OLD) != 1:
        raise SystemExit("Expected theme() method not found exactly once in web/charts.js")
    charts_out = charts_src.replace(CHARTS_THEME_OLD, CHARTS_THEME_NEW, 1)

    parts = build.course()
    seen = set()
    used_kinds = set()
    meta_parts = []
    part_payloads = []
    total_charts = 0
    total_pics = 0

    for pi, (part_name, ids) in enumerate(parts):
        fname = f"p{pi:02d}.json"
        entries = []
        html_map = {}
        for lid in ids:
            if lid in seen:
                raise SystemExit(f"Duplicate lesson id: {lid}")
            seen.add(lid)
            title, idea, body = build.lesson(lid)
            if not title.strip() or not idea.strip() or not body.strip():
                raise SystemExit(f"Empty lesson field in {lid}")
            html = build.render(body)
            if not html.strip():
                raise SystemExit(f"Rendered HTML empty for {lid}")
            mins = max(5, round(len(re.sub(r"[@~|=]", " ", body).split()) / 90) + body.count("\n@"))
            for m in re.finditer(r"@@\s*([^|\s]+)", body):
                used_kinds.add(m.group(1))
                total_charts += 1
            total_pics += len(re.findall(r"^@\s", body, re.M))
            entries.append([lid, title, idea, mins])
            html_map[lid] = html
        meta_parts.append({"p": part_name, "f": fname, "l": entries})
        part_payloads.append((fname, html_map))

    missing = sorted(used_kinds - chart_kinds)
    if missing:
        raise SystemExit(f"Chart kinds missing from charts.js: {', '.join(missing)}")

    OUT.mkdir(parents=True, exist_ok=True)
    for stale in OUT.glob("p*.json"):
        stale.unlink()
    fonts_out = OUT / "fonts"
    fonts_out.mkdir(exist_ok=True)

    (OUT / "course.json").write_text(
        json.dumps({"parts": meta_parts}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    for fname, html_map in part_payloads:
        (OUT / fname).write_text(
            json.dumps(html_map, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
    (OUT / "charts.js").write_text(charts_out, encoding="utf-8")
    for f in ("sans.woff2", "serif.woff2", "OFL.txt"):
        shutil.copyfile(src / "web" / "fonts" / f, fonts_out / f)

    print(
        f"OK: {len(seen)} lessons in {len(parts)} parts, "
        f"{total_charts} charts ({len(used_kinds)}/{len(chart_kinds)} kinds used, 0 missing), "
        f"{total_pics} payoff pictures -> {OUT}"
    )


if __name__ == "__main__":
    main(sys.argv)
