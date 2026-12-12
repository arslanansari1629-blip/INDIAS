"""Build bounded OSM street districts from pinned GitHub snapshots (Python stdlib).
No API keys, production network dependencies or third-party Python packages.
Usage: python3 scripts/build-city-data.py [--city 'Surat']
Other archive cities use the median node as a reproducible approximate centre.
"""
import argparse, base64, gzip, hashlib, json, math, struct, time
from pathlib import Path
from urllib.request import Request,urlopen
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public/cities';OUT.mkdir(exist_ok=True)
CACHE=ROOT/'.cache/cities';CACHE.mkdir(parents=True,exist_ok=True)
LOCK_PATH=OUT/'sources.json'
lock=json.loads(LOCK_PATH.read_text()) if LOCK_PATH.exists() else {}

def blob(repo,sha):
    target=CACHE/sha
    if not target.exists():
        for attempt in range(3):
            try:
                req=Request(f'https://api.github.com/repos/{repo}/git/blobs/{sha}',headers={'User-Agent':'India-Open-Roads-OSM-Data'})
                with urlopen(req,timeout=150) as response: data=base64.b64decode(json.load(response)['content'])
                assert hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==sha
                target.write_bytes(data);break
            except Exception:
                if attempt==2:raise
                time.sleep(2)
    data=target.read_bytes()
    assert hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==sha, 'Cached source blob changed'
    key=repo+':'+sha;checksum=hashlib.sha256(data).hexdigest()
    if key in lock:assert lock[key]['sha256']==checksum
    lock[key]={'repo':repo,'blob':sha,'sha256':checksum,'bytes':len(data),'url':f'https://api.github.com/repos/{repo}/git/blobs/{sha}'}
    LOCK_PATH.write_text(json.dumps(lock,indent=2)+'\n')
    return data

def varint(data,p):
    value=shift=0
    while True:
        b=data[p];p+=1;value|=(b&127)<<shift
        if b<128:return value,p
        shift+=7
        if shift>70:raise ValueError('Invalid protobuf')
def fields(data):
    p=0
    while p<len(data):
        tag,p=varint(data,p);wire=tag&7
        if wire==0:v,p=varint(data,p)
        elif wire==2:n,p=varint(data,p);v=data[p:p+n];p+=n
        elif wire==5:v=struct.unpack_from('<f',data,p)[0];p+=4
        elif wire==1:v=struct.unpack_from('<d',data,p)[0];p+=8
        else:raise ValueError('Unsupported protobuf wire')
        yield tag>>3,v

def decode(data):
    nodes={};ways=[];date='unknown'
    for key,value in fields(data):
        if key==3:date=value.decode()
        elif key==5:
            node=dict(fields(value));nodes[node[1]]=[node[3],node[2]]
        elif key==6:
            ids=[]
            for k,v in fields(value):
                if k!=1:continue
                if isinstance(v,int):ids.append(v)
                else:
                    p=0
                    while p<len(v):n,p=varint(v,p);ids.append(n)
            ways.append(ids)
    return nodes,ways,date

def clip_segment(a,b,bounds):
    # Liang–Barsky clipping: retain actual intersections rather than dropping boundary roads.
    xmin,ymin,xmax,ymax=bounds;dx=b[0]-a[0];dy=b[1]-a[1];lo,hi=0.,1.
    for p,q in [(-dx,a[0]-xmin),(dx,xmax-a[0]),(-dy,a[1]-ymin),(dy,ymax-a[1])]:
        if p==0:
            if q<0:return
        else:
            r=q/p
            if p<0:lo=max(lo,r)
            else:hi=min(hi,r)
            if lo>hi:return
    return [[round(a[0]+lo*dx,7),round(a[1]+lo*dy,7)],[round(a[0]+hi*dx,7),round(a[1]+hi*dy,7)]]

def bounds_for(lon,lat,size=1800):
    dy=size/2/111319.49;dx=dy/math.cos(math.radians(lat));return [lon-dx,lat-dy,lon+dx,lat+dy]

repo='anvaka/index-large-cities'
processed=blob(repo,'8be73ca51b6cf2343005c34ade52dda6e1eb0c06')
rows=[json.loads(l) for l in processed.decode().splitlines() if l.strip()]
india=sorted([r for r in rows if r['key'].endswith(', India')],key=lambda r:r['key'])
# Pinned tree is captured on first preparation and reused for reproducible rebuilds.
treefile=OUT/'archive-index.json'
if treefile.exists():index=json.loads(treefile.read_text())
else:
    with urlopen(Request(f'https://api.github.com/repos/{repo}/git/trees/dc0a2bd51ad7ec6a913023748cb4ab3f2b6a088d?recursive=1',headers={'User-Agent':'India-Open-Roads-OSM-Data'}),timeout=60) as response:tree=json.load(response)
    files={a['path']:a for a in tree['tree']};index=[]
    for r in india:
        a=files.get(f"data/{r['areaId']}.pbf")
        if a:index.append({'name':r['key'][:-7],'sourceName':r['name'],'areaId':r['areaId'],'blob':a['sha'],'bytes':a['size']})
    treefile.write_text(json.dumps(index,indent=2)+'\n')
centres={
 'Jaipur':(75.8267,26.9239),'Mumbai':(72.833,18.934),
 'Varanasi':(83.007,25.309),'Bangalore':(77.60,12.975),
 'Lucknow':(80.947,26.854),'Chennai':(80.27,13.08),
 'Kolkata':(88.35,22.568),'Hyderabad':(78.486,17.385),
 'Ahmedabad':(72.58,23.026),
}
parser=argparse.ArgumentParser();parser.add_argument('--city');args=parser.parse_args()
selected=[r for r in index if r['name'] in centres] if not args.city else [r for r in index if r['name'].lower()==args.city.lower()]
if args.city and not selected:raise SystemExit('City not in this archive. Import separately sourced GeoJSON instead.')
manifest_path=OUT/'manifest.json';manifest=json.loads(manifest_path.read_text()) if manifest_path.exists() else []

def save(name,features,bounds,date,sources,coverage):
    ident=name.lower().replace(' ','-');ident={'bangalore':'bengaluru'}.get(ident,ident)
    collection={'type':'FeatureCollection','name':name,'license':'ODbL-1.0','attribution':'© OpenStreetMap contributors','features':features}
    vertex_count=0
    def count_vertices(value):
        if value and isinstance(value[0],(int,float)):return 1
        return sum(count_vertices(v)for v in value)
    vertex_count=sum(count_vertices(f['geometry']['coordinates'])for f in features)
    if not features or len(features)>3000 or vertex_count>40000:raise ValueError(f'{name}: district exceeds feature/vertex limits; choose a smaller extent')
    data=json.dumps(collection,separators=(',',':'),ensure_ascii=False).encode();(OUT/(ident+'.geojson')).write_bytes(data)
    roads=sum(f['geometry']['type']=='LineString'for f in features);buildings=sum(bool(f['properties'].get('building'))for f in features)
    entry={'id':ident,'name':'Bengaluru'if name=='Bangalore'else name,'url':f'/cities/{ident}.geojson','bounds':bounds,'snapshot':date,'roads':roads,'buildings':buildings,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'license':'ODbL-1.0','attribution':'© OpenStreetMap contributors','coverage':coverage,'sources':sources}
    manifest[:]=[m for m in manifest if m['id']!=ident];manifest.append(entry);manifest_path.write_text(json.dumps(sorted(manifest,key=lambda m:m['name']),indent=2)+'\n');print(name,roads,'roads',buildings,'buildings',len(data),'bytes',date,flush=True)

for row in selected:
    print('Downloading',row['name'],row['bytes'],flush=True)
    nodes,ways,date=decode(blob(repo,row['blob']))
    if row['name'] in centres:lon,lat=centres[row['name']]
    else:
        coords=list(nodes.values());lon=sorted(c[0]for c in coords)[len(coords)//2];lat=sorted(c[1]for c in coords)[len(coords)//2]
    bounds=bounds_for(lon,lat);features=[]
    for i,way in enumerate(ways):
        chain=[]
        def flush():
            if len(chain)>1:features.append({'type':'Feature','id':f'archive-way-{i}-part-{len(features)}','properties':{'kind':'road','width':6,'name':'Archived OSM road (class/name unavailable)'},'geometry':{'type':'LineString','coordinates':chain[:]}})
            chain.clear()
        for a,b in zip(way,way[1:]):
            if a not in nodes or b not in nodes:flush();continue
            segment=clip_segment(nodes[a],nodes[b],bounds)
            if not segment or segment[0]==segment[1]:flush();continue
            if chain and chain[-1]!=segment[0]:flush()
            if not chain:chain.append(segment[0])
            chain.append(segment[1])
        flush()
    if len(features)>2800:raise ValueError('Too many streets: reduce district bounds')
    save(row['name'],features,bounds,date,[lock[repo+':'+row['blob']]],'Bounded 1.8 km district; archived road geometry only. No building footprints or road classes in this source. All widths are visual estimates.')

if not args.city or args.city.lower() in ('delhi','new delhi'):
    delhi_repo='argaurshar/delhi-map';sha='fb4a3583a677648003d685b3423ed4a01caf8ea2'
    print('Downloading Delhi footprint/road snapshot',flush=True)
    raw=json.loads(gzip.decompress(blob(delhi_repo,sha)));bounds=bounds_for(77.2197,28.6328,1400);features=[]
    # Retain complete polygons strictly inside window. No false clipping of courtyards.
    def coords(value):
        if isinstance(value[0],(float,int)):yield value
        else:
            for child in value:yield from coords(child)
    for f in raw['features']:
        p=f.get('properties',{});g=f.get('geometry',{});typ=g.get('type','')
        if not g.get('coordinates'):continue
        pts=list(coords(g['coordinates']));inside=lambda c:bounds[0]<=c[0]<=bounds[2]and bounds[1]<=c[1]<=bounds[3]
        kind=p.get('kind',p.get('layer',p.get('type')))
        if typ in ('LineString','MultiLineString') and (p.get('highway') or kind=='road'):
            for line in ([g['coordinates']]if typ=='LineString'else g['coordinates']):
                chain=[]
                def flush_delhi():
                    if len(chain)>1:features.append({'type':'Feature','id':str(p.get('id',f.get('id','')))+f'-{len(features)}','properties':{'highway':p.get('road_type')or p.get('highway','residential'),'name':p.get('name','OSM road')},'geometry':{'type':'LineString','coordinates':chain[:]}})
                    chain.clear()
                for a,b in zip(line,line[1:]):
                    segment=clip_segment(a,b,bounds)
                    if not segment or segment[0]==segment[1]:flush_delhi();continue
                    if chain and chain[-1]!=segment[0]:flush_delhi()
                    if not chain:chain.append(segment[0])
                    chain.append(segment[1])
                flush_delhi()
        elif typ in ('Polygon','MultiPolygon')and all(inside(c)for c in pts)and (p.get('building')or kind in ('building','water')):
            props={k:v for k,v in p.get('tags',p).items()if k in ('name','height','building','building:levels','natural','water','highway')};props['kind']=kind or 'building'
            # Derived source uses height_m/levels; preserve provenance rather than silently treating estimates as measured.
            if p.get('levels'):props['building:levels']=p['levels']
            if p.get('height_m')and p.get('height_method')=='OSM height tag (unverified)':props['height']=p['height_m']
            if kind=='building':props['building']=p.get('building','yes')
            features.append({'type':'Feature','id':p.get('id',f.get('id')),'properties':props,'geometry':g})
    if len(features)>3000:raise ValueError('Delhi district too dense; reduce bounds')
    save('Delhi',features,bounds,'2026-10-15T20:21:00Z',[lock[delhi_repo+':'+sha]],'Bounded Connaught Place district. OSM road centerlines and building footprints; approximate/unrecorded heights. Not detailed scanned architecture.')
manifest_path.write_text(json.dumps(sorted(manifest,key=lambda m:m['name']),indent=2)+'\n')
LOCK_PATH.write_text(json.dumps(lock,indent=2)+'\n')
