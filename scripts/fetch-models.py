"""Download attributed GLB assets from GitHub. Standard-library only; no runtime CDN."""
import base64
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen

ASSETS = [
    {"id": "concept-car", "repo": "KhronosGroup/glTF-Sample-Assets", "path": "Models/CarConcept/glTF-Binary/CarConcept.glb", "output": "public/models/concept-car.glb"},
    {"id": "human", "repo": "KhronosGroup/glTF-Sample-Assets", "path": "Models/CesiumMan/glTF-Binary/CesiumMan.glb", "output": "public/models/human.glb"},
]

def get_json(url):
    request = Request(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "India-Open-Roads-asset-import"})
    with urlopen(request, timeout=120) as response:
        return json.load(response)

manifest_path = Path("public/models/manifest.json")
pinned = {item["id"]: item for item in json.loads(manifest_path.read_text())} if manifest_path.exists() else {}
manifest = []
for asset in ASSETS:
    reference = pinned.get(asset["id"])
    sha = reference["blob"] if reference else get_json(f"https://api.github.com/repos/{asset['repo']}/contents/{asset['path']}")["sha"]
    blob = get_json(f"https://api.github.com/repos/{asset['repo']}/git/blobs/{sha}")
    data = base64.b64decode(blob["content"])
    assert data[:4] == b"glTF", "Expected binary glTF"
    if reference:
        assert hashlib.sha256(data).hexdigest() == reference["sha256"], "Source checksum mismatch"
    destination = Path(asset["output"])
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(data)
    manifest.append({**asset, "blob": sha, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()})
    print(f"{asset['id']}: {len(data) / 1048576:.2f} MiB")
Path("public/models/manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
