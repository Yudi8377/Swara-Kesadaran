#!/usr/bin/env python3
"""Build the self-contained web preview from maintainable source files."""
from pathlib import Path
import json

WEB = Path(__file__).resolve().parent
ROOT = WEB.parent.parent
template = (WEB / "template.html").read_text(encoding="utf-8")
styles = (WEB / "styles.css").read_text(encoding="utf-8")
script = (WEB / "app.js").read_text(encoding="utf-8")
content = WEB.parent.parent / "content"
universal = json.loads((content / "universal.json").read_text(encoding="utf-8"))
drafts = json.loads((content / "drafts.json").read_text(encoding="utf-8"))
entries = universal + drafts
script = script.replace("/* LITERACY_ENTRIES */ []", json.dumps(entries, ensure_ascii=False, separators=(",", ":")))
assert "/* LITERACY_ENTRIES */" not in script
vault_path = content / "license_vault.json"
vault = json.loads(vault_path.read_text(encoding="utf-8"))
script = script.replace("/* LICENSE_VAULT */ []", json.dumps(vault["entries"], ensure_ascii=False, separators=(",", ":")))
assert "/* LICENSE_VAULT */" not in script
for required_function in ("renderFilters", "renderAffirmations", "renderLiteracy", "renderLicenseVault"):
    assert f"function {required_function}" in script, f"Missing frontend function: {required_function}"
assert "<!-- INLINE_STYLES -->" in template
assert "<!-- INLINE_APP -->" in template
assert "</script>" not in script.lower()
html = template.replace("<!-- INLINE_STYLES -->", f"<style>\n{styles}\n</style>")
html = html.replace("<!-- INLINE_APP -->", f"<script>\n{script}\n</script>")
(WEB / "index.html").write_text(html, encoding="utf-8")
(ROOT / "index.html").write_text(html, encoding="utf-8")
# The root HTML is also a repository entry point. Keep its relative PWA and
# legal-document references valid instead of leaving them only under apps/web.
for name in ("manifest.webmanifest", "icon.svg", "sw.js", "privacy.html", "terms.html"):
    (ROOT / name).write_bytes((WEB / name).read_bytes())
print(f"Built {WEB / 'index.html'} and {ROOT / 'index.html'} ({len(html.encode('utf-8'))} bytes)")
