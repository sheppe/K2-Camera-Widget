#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors
# SPDX-License-Identifier: GPL-2.0-or-later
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

# Concatenate the four modules into ONE module scope: strip every static
# import statement and the `export` keywords so the identifiers resolve
# locally. Dependency order matters: signalling -> telemetry -> client -> app.
modules = ["signalling.mjs", "telemetry.mjs", "client.mjs", "app.mjs"]
parts = []
for name in modules:
    source = (src_dir / name).read_text(encoding="utf-8")
    source = re.sub(r"^import[^;]*;\s*$", "", source, flags=re.M)
    source = re.sub(r"^export\s+", "", source, flags=re.M)
    parts.append(source.strip("\n"))
inline = '<script type="module">\n' + "\n\n".join(parts) + "\n</script>"

pattern = re.compile(r'<script type="module" src="app\.mjs"></script>')
# Callable replacement: the JS passes through VERBATIM. A plain string
# replacement would let re.subn unescape backslash sequences in the code
# (e.g. '\r\n' string literals -> raw CR/LF bytes) and corrupt it.
new_html, count = pattern.subn(lambda _match: inline, html)
if count != 1:
    sys.exit(f"expected exactly one module script tag, found {count}")

out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(new_html, encoding="utf-8")
print(f"wrote {out} ({len(new_html)} bytes, {len(modules)} modules inlined)")
PY
