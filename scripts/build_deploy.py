#!/usr/bin/env python3
"""Create a text-only Vercel deployment bundle from the canonical source."""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "apps" / "web"
API = ROOT / "apps" / "api"
DEPLOY = ROOT / "deploy"
DEPLOY.mkdir(parents=True, exist_ok=True)
# Keep dependencies and the lockfile when rebuilding from inside deploy/.
for child in DEPLOY.iterdir():
    if child.name in {"node_modules", "package-lock.json"}:
        continue
    if child.is_dir():
        shutil.rmtree(child)
    else:
        child.unlink()
(DEPLOY / "api").mkdir(parents=True)
(DEPLOY / "apps" / "api").mkdir(parents=True)
(DEPLOY / "apps" / "web").mkdir(parents=True)

for name in ("index.html", "manifest.webmanifest", "icon.svg", "sw.js", "privacy.html", "terms.html"):
    shutil.copy2(WEB / name, DEPLOY / name)
    shutil.copy2(WEB / name, DEPLOY / "apps" / "web" / name)
shutil.copy2(API / "server.js", DEPLOY / "apps" / "api" / "server.js")
shutil.copytree(API / "test", DEPLOY / "apps" / "api" / "test")

(DEPLOY / "api" / "[...path].js").write_text(
    "import { createApp } from '../apps/api/server.js';\n\nexport default createApp();\n",
    encoding="utf-8",
)
(DEPLOY / "package.json").write_text(
    """{
  "name": "swara-kesadaran",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=20" },
  "scripts": {
    "start": "node apps/api/server.js",
    "test": "node --test apps/api/test/*.test.js"
  },
  "dependencies": {
    "@supabase/supabase-js": "^2.49.0",
    "cors": "^2.8.5",
    "dotenv": "^16.4.7",
    "express": "^4.21.2"
  }
}
""",
    encoding="utf-8",
)
(DEPLOY / "vercel.json").write_text(
    """{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "Referrer-Policy", "value": "no-referrer" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" }
      ]
    }
  ]
}
""",
    encoding="utf-8",
)
(DEPLOY / ".vercelignore").write_text(
    ".vercel/**\nnode_modules/**\n.env\n.env.*\n*.log\n",
    encoding="utf-8",
)
print(f"Built text-only deployment bundle at {DEPLOY}")
