"""Create static local site contexts from the Overture Maps release.
Run via uv run --no-project --python 3.13 --with shapely scripts/city_data.py.
The distributed, clipped data lives under public/context and is ODbL 1.0.
"""
from concurrent.futures import ThreadPoolExecutor
import math,json,subprocess,sys
from pathlib import Path
from collections import Counter
from shapely import geometry as geo,affinity
from shapely.validation import make_valid

RELEASE='2026-11-18.0'
SITES={
 'miami':(-80.19185,25.77800),
 'new-york':(-74.00250,40.7538),
 'atlanta':(-84.3968,33.7568),
 'los-angeles':(-118.2663,34.0437),
 'seattle':(-122.3322,47.5967)
}
source=Path('.source')
source.mkdir(exist_ok=True)
out=Path('public/context')
out.mkdir(exist_ok=True)
radius=1260
def download(pair):
 key,kind=pair
 lon,lat=SITES[key];dx=1320/(111320*math.cos(math.radians(lat)));dy=1320/110860
 rect=f'{lon-dx},{lat-dy},{lon+dx},{lat+dy}'
 path=source/f'{key}-{kind}.geojson'
 if path.exists() and path.stat().st_size>20 and Path(str(path)+'.state').exists():return
 with (source/f'{key}-{kind}.log').open('w') as log:
  print('request',key,kind,flush=True)
  try:
   subprocess.run(['uvx','--python','3.13','overturemaps','download','--release',RELEASE,'--bbox='+rect,'-f','geojson','--type='+kind,'-o',str(path)],check=True,stdout=log,stderr=log,timeout=260)
   print('received',key,kind,path.stat().st_size,flush=True)
  except Exception as e:print('Issue',key,kind,e,flush=True)

def flatten(g):
 if g is None or g.is_empty:return
 if g.geom_type=='Polygon' or g.geom_type=='LineString': yield g
 elif hasattr(g,'geoms'):
  for part in g.geoms:yield from flatten(part)

def compact(coords,close=False):
 pts=list(coords)
 if close and pts[0]==pts[-1]:pts.pop()
 return [round(v,1) for pt in pts for v in pt[:2]]
def build(key):
 lon,lat=SITES[key]
 data={'release':RELEASE,'center':[lon,lat],'radius':radius,'buildings':[],'roads':[],'water':[],'green':[]}
 stats=Counter()
 window=geo.box(-radius,-radius,radius,radius)
 for kind in ['building','segment','water','land_use']:
  path=source/f'{key}-{kind}.geojson'
  if not path.exists() or not Path(str(path)+'.state').exists():
   print('Missing',path,flush=True);continue
  for feature in json.loads(path.read_text())['features']:
   p=feature.get('properties',{})
   if p.get('is_underground') or p.get('is_bridge') or not feature['geometry']: continue
   roadclass=p.get('class','')
   if kind=='segment' and (p.get('subtype')!='road' or roadclass not in ['motorway','trunk','primary','secondary','tertiary','residential','living_street','unclassified','service']):continue
   if kind=='land_use' and not (roadclass in ['park','garden','recreation_ground','grass','golf_course','forest','nature_reserve','village_green','common','cemetery'] or p.get('subtype') in ['green','recreation','park']):continue
   if kind=='water' and p.get('subtype') in ['swimming_pool','fountain']:continue
   for tag in p.get('sources') or []:stats[tag.get('dataset')]+=1
   geom=geo.shape(feature['geometry'])
   scale=111320*math.cos(math.radians(lat))
   g=affinity.affine_transform(geom,[scale,0,0,-110860,-lon*scale,lat*110860])
   if not g.is_valid:g=make_valid(g)
   g=g.intersection(window)
   for part in flatten(g):
    if kind=='segment':
     if part.geom_type!='LineString' or part.length<2:continue
     width={'motorway':14,'trunk':12,'primary':11,'secondary':9,'tertiary':8,'living_street':5,'service':4}.get(roadclass,6)
     data['roads'].append([width,compact(part.simplify(.8).coords)])
    else:
     if part.geom_type!='Polygon' or part.area<(25 if kind=='building' else 200):continue
     poly=part.simplify(.65 if kind=='building' else 2)
     points=compact(poly.exterior.coords,True)
     if len(points)<6:continue
     if kind=='building':
      height=p.get('height') or (p.get('num_floors') or 0)*3.4
      data['buildings'].append([round(max(0,min(550,height)),1),points])
     else:
      rings=[points]+[compact(h.coords,True) for h in poly.interiors if geo.Polygon(h).area>120]
      data['water' if kind=='water' else 'green'].append(rings)
 (out/f'{key}.json').write_text(json.dumps(data,separators=(',',':')))
 print(key,{k:len(v) for k,v in data.items() if isinstance(v,list)},'height records',sum(h>0 for h,_ in data['buildings']),stats,flush=True)

if __name__=='__main__':
 if '--use-cache' not in sys.argv:
  with ThreadPoolExecutor(max_workers=2) as pool:
   list(pool.map(download,[(city,kind) for kind in ['building','segment','water','land_use'] for city in SITES]))
 for key in SITES:build(key)

