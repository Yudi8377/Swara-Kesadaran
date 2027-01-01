#!/usr/bin/env python3
"""Build the self-contained web preview from maintainable source files."""
from pathlib import Path
from collections import Counter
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
audio_catalog = json.loads((content / "audio_catalog.json").read_text(encoding="utf-8"))
affirmation_seed = json.loads((content / "affirmations.json").read_text(encoding="utf-8"))
assert len(audio_catalog) >= 10
assert len({item["id"] for item in audio_catalog}) == len(audio_catalog)
for category in ("relaksasi", "fokus", "istirahat"):
    assert sum(category in item.get("categories", []) for item in audio_catalog) >= 10, category
assert len(affirmation_seed) >= 300
assert len({item["id"] for item in affirmation_seed}) == len(affirmation_seed)
assert len({item["text"] for item in affirmation_seed}) == len(affirmation_seed)
category_counts = Counter(item["category"] for item in affirmation_seed)
required_categories = {
    "Kesehatan", "Pemulihan", "Keuangan", "Usaha", "Relasi", "Spiritual",
    "Rumah", "Pembelajaran", "Keberanian", "Cinta diri", "Digital", "Kontribusi",
}
assert required_categories <= set(category_counts)
assert all(category_counts[category] >= 25 for category in required_categories), category_counts
original_ids = {"health", "recovery", "finance", "business", "relations", "spiritual", "home", "growth", "courage", "self", "digital", "contribution"}
assert original_ids <= {item["id"] for item in affirmation_seed}
assert len(audio_catalog) >= 10
assert all(item.get("contentType") == "original_synthesized_ambient" for item in audio_catalog)
script = script.replace("/* AUDIO_CATALOG */ []", json.dumps(audio_catalog, ensure_ascii=False, separators=(",", ":")))
script = script.replace("/* AFFIRMATION_SEED */ []", json.dumps(affirmation_seed, ensure_ascii=False, separators=(",", ":")))
assert "/* AUDIO_CATALOG */" not in script and "/* AFFIRMATION_SEED */" not in script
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
