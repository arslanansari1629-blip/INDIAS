"""Fetch pinned licensed assets. Run with Pillow installed; builds never run this script."""
import base64
import hashlib
import io
import json
from pathlib import Path
from urllib.request import Request, urlopen
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'public/realism/manifest.json'
LOCK = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else []
PINNED = {item['output']: item for item in LOCK}
records = []

def get_json(url):
    with urlopen(Request(url, headers={'User-Agent':'India-Open-Roads-licensed-assets','Accept':'application/vnd.github+json'}), timeout=120) as response:
        return json.load(response)

def download(repo, path, output, license, creator, source=None, webp=False):
    previous = PINNED.get(output)
    sha = previous['blob'] if previous else get_json(f'https://api.github.com/repos/{repo}/contents/{path}')['sha']
    blob = get_json(f'https://api.github.com/repos/{repo}/git/blobs/{sha}')
    data = base64.b64decode(blob['content'])
    original_hash = hashlib.sha256(data).hexdigest()
    if previous:
        assert original_hash == previous['sourceSha256'], 'Source checksum changed'
    if webp:
        image = Image.open(io.BytesIO(data)).convert('RGB').resize((512,512),Image.Resampling.LANCZOS)
        buffer = io.BytesIO(); image.save(buffer, 'WEBP', quality=90 if 'normal' in output else 85, method=6)
        data = buffer.getvalue()
    destination = ROOT / output
    destination.parent.mkdir(parents=True, exist_ok=True); destination.write_bytes(data)
    records.append(dict(repo=repo,path=path,output=output,blob=sha,sourceSha256=original_hash,sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),license=license,creator=creator,source=source or f'https://api.github.com/repos/{repo}/git/blobs/{sha}',transform='512px RGB WebP' if webp else 'unchanged'))
    print(output, len(data))

materials = [
 ('asphalt','asphalt','Asphalt012'),
 ('plaster','painted-plaster','PaintedPlaster003'),
 ('paving','paving-stones','PavingStones003'),
 ('grass','grass','Grass001'),
 ('brick','bricks','Bricks003'),
 ('rock','rock','Rock002'),
]
for name, category, asset in materials:
    repo=f'zuujis-cc0/ambientcg-materials-{category}'
    for slot, suffix in [('color','Color'),('normal','NormalGL'),('roughness','Roughness')]:
        download(repo, f'{asset}/1K-JPG/{asset}_1K-JPG_{suffix}.jpg', f'public/realism/{name}/{slot}.webp', 'CC0-1.0','ambientCG',f'https://ambientcg.com/view?id={asset}',True)

download('BabylonJS/Assets','meshes/HVGirl.glb','public/realism/civilian.glb','CC-BY-4.0','Babylon.js Assets contributors','https://github.com/BabylonJS/Assets/blob/master/meshes/HVGirl.glb')
download('BabylonJS/Assets','meshes/MeshBlending/coastalCliff.glb','public/realism/coastal-cliff.glb','CC-BY-4.0','Babylon.js Assets contributors','https://github.com/BabylonJS/Assets/blob/master/meshes/MeshBlending/coastalCliff.glb')
download('mrdoob/three.js','examples/textures/equirectangular/venice_sunset_1k.hdr','public/realism/venice-sunset.hdr','CC0-1.0','Greg Zaal / Poly Haven','https://polyhaven.com/a/venice_sunset')
download('zuujis-cc0/ambientcg-materials-asphalt','LICENSE','public/licenses/CC0-1.0.txt','CC0-1.0','Creative Commons')
MANIFEST.parent.mkdir(parents=True,exist_ok=True);MANIFEST.write_text(json.dumps(records,indent=2)+'\n')
