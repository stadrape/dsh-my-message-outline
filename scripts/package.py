"""Build dist/<name>-<version>.zip and its SHA-256 file. Run: python scripts/package.py"""
import hashlib
import json
import re
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / "package.json").read_text(encoding="utf-8"))
name, version = manifest["name"], manifest["version"]

files = ["package.json", "README.md", "README.en.md", "CHANGELOG.md", "LICENSE"]
# The archive carries the pictures its READMEs show.
files += sorted({
    picture
    for readme in ("README.md", "README.en.md")
    for picture in re.findall(r"\]\((assets/[^)]+)\)", (root / readme).read_text(encoding="utf-8"))
})
for pattern in manifest["files"]:
    matches = sorted(path.relative_to(root).as_posix() for path in root.glob(pattern))
    if not matches:
        raise SystemExit(f"package.json lists {pattern}, but no file matches it")
    files += matches

dist = root / "dist"
dist.mkdir(exist_ok=True)
archive = dist / f"{name}-{version}.zip"
with zipfile.ZipFile(archive, "w") as bundle:
    for path in files:
        # A fixed date keeps the archive identical when the files have not changed.
        entry = zipfile.ZipInfo(f"{name}/{path}", (1980, 1, 1, 0, 0, 0))
        entry.compress_type = zipfile.ZIP_DEFLATED
        bundle.writestr(entry, (root / path).read_bytes())

digest = hashlib.sha256(archive.read_bytes()).hexdigest()
(dist / f"{archive.name}.sha256").write_bytes(f"{digest}  {archive.name}\n".encode())
print(f"{archive.relative_to(root).as_posix()}: {len(files)} files, {archive.stat().st_size} bytes")
print(f"sha256 {digest}")
