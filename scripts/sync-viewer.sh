#!/usr/bin/env bash
# Inline the viewer ES modules into one packaged viewer.html.
# The dev form (src/viewer/*) stays multi-file; the Plasmoid ships a single
# file because module scripts are blocked on qrc:/file:// origins in Chromium.
set -euo pipefail
cd "$(dirname "$0")/.."

SRC=src/viewer
OUT=src/plasmoid/contents/ui/viewer.html

python3 - "$SRC" "$OUT" <<'PY'
import pathlib
import re
import sys

src_dir = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])

html = (src_dir / "viewer.html").read_text(encoding="utf-8")

modules = ["signalling.mjs", "telemetry.mjs", "client.mjs", "app.mjs"]
parts = [(src_dir / name).read_text(encoding="utf-8") for name in modules]
inline = '<script type="module">\n' + "\n".join(parts) + "\n</script>"

pattern = re.compile(r'<script type="module" src="app\.mjs"></script>')
new_html, count = pattern.subn(inline, html)
if count != 1:
    sys.exit(f"expected exactly one module script tag, found {count}")

out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(new_html, encoding="utf-8")
print(f"wrote {out} ({len(new_html)} bytes, {len(modules)} modules inlined)")
PY
