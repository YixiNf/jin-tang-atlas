"""Build offline Lambert relief, shoreline and historical outline references.
The normal website build uses the checked-in results and needs no GIS stack.
"""
import json, gzip, zipfile, sys
from pathlib import Path
from io import BytesIO
import numpy as np
from pyproj import Proj
import shapefile
import shapely as sh
from shapely import ops
import rasterio as rio
from rasterio import features, warp
from scipy import ndimage as nd
from PIL import Image

root = Path(__file__).resolve().parents[1]
src = Path(sys.argv[1]).resolve()
crs = '+proj=lcc +lat_1=25 +lat_2=43 +lat_0=33 +lon_0=110 +R=6371000 +units=km'
proj = Proj(crs)
W,H = 8000, 5200
world = sh.box(-W/2,-H/2,W/2,H/2)
# Clip in lon/lat before reprojection to avoid wrapping around the globe.
geo = sh.box(44, 0, 176, 67)

def dump(name, obj):
    out = root/'data'/name
    txt = json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode()
    out.write_bytes(gzip.compress(txt,compresslevel=9,mtime=0))

def features_in(archive):
    with shapefile.Reader(str(src/(archive+'.zip'))) as reader:
        for f in reader.iterShapeRecords(bbox=geo.bounds):
            g = sh.geometry.shape(f.shape.__geo_interface__)
            if not g.is_valid:g=sh.make_valid(g)
            if geo.intersects(g):yield g.intersection(geo), f.record

def flat(g):
    return ops.transform(proj, g).intersection(world)

def lines(g):
    if g.geom_type in ('LineString','LinearRing'):
        if g.length > 7:yield [[round(x,1),-round(y,1)] for x,y in g.coords]
    if hasattr(g,'geoms'):
        for part in g.geoms:yield from lines(part)

def eastern_land():
    land = sh.union_all([flat(g) for g,r in features_in('land-full')])
    # Before the medieval growth of the east coast and the lower Yellow
    # River delta. These are small-scale guides, not a surveyed shoreline.
    trim = sh.Polygon([(119.18,35.04),(119.28,34.67),(119.36,34.23),(119.56,33.96),(119.76,33.46),(120.13,32.91),(120.59,32.48),(121.8,32.09),(123.8,32.42),(123.8,34.65),(119.7,34.88)])
    delta = sh.Polygon([(118.30,38.23),(118.52,37.80),(118.67,37.52),(118.98,37.29),(119.9,37.37),(119.9,38.38)])
    land=land.difference(flat(trim.union(delta)))
    lakes=[]
    for g,r in features_in('lakes'):
        if 'Reservoir' in r.featurecla or r.scalerank>7 or r.name in ('Hongze Hu','Weishan Hu','Gaoyou Hu'):continue
        part=flat(g)
        if part.area>45:lakes.append(part)
    coast=land.difference(sh.union_all(lakes)).buffer(0)
    coast=sh.union_all([p for p in sh.get_parts(coast) if p.area>3]).simplify(.76)
    return coast

def water():
    data=[[],[],[]]
    for g,r in features_in('rivers'):
        name=r.name
        if r.scalerank>8 and name not in ('Fen','Luo','Yi','Ru','Si','Ying','Qin','Wei'):continue
        if name=='Huang' and g.bounds[0]>110:
            g=g.intersection(sh.box(100,28,113.75,41))
        idx=0 if name in ('Huang','Yangtze','Chang Jiang','Jinsha') else 1 if name in ('Wei','Huai','Han','Liao','Xiang','Gan','Jialing','Fen','Min','Xi','Hong') or r.scalerank<5 else 2
        if not g.is_empty:data[idx].extend(lines(flat(g).simplify(1.12)))
    # Wang Jing's eastern course, independent lower Huai and the Si River.
    for rank,points in [
        (0,[(113.72,34.93),(114.1,34.96),(114.43,35.17),(114.66,35.26),(114.96,35.29),(115.18,35.54),(115.22,35.76),(115.56,35.99),(115.77,36.11),(116.11,36.22),(116.39,36.36),(116.68,36.63),(116.91,36.75),(117.37,36.84),(117.58,37.04),(117.86,37.15),(118.17,37.11),(118.47,37.22),(118.8,37.28)]),
        (1,[(116.48,32.60),(116.69,32.7),(116.81,32.62),(117.02,32.66),(117.20,32.93),(117.38,32.95),(117.70,32.86),(118.06,33.04),(118.31,33.12),(118.52,33.01),(118.73,33.22),(118.93,33.5),(119.12,33.60),(119.26,33.76),(119.42,33.99),(119.56,34.05)]),
        (1,[(117.51,35.67),(116.99,35.54),(116.58,35.4),(116.71,35.09),(116.96,34.95),(117.11,34.65),(117.17,34.24),(117.93,33.9),(118.27,33.95),(118.66,33.68),(119.1,33.59)]),
        (0,[(119.57,32.19),(119.9,32.23),(120.2,31.96),(120.53,31.92),(120.89,31.77),(121.57,31.5)]),
        (2,[(112.97,34.32),(112.51,34.62),(112.91,34.81),(113.15,34.85)]),
        (2,[(116.92,32.13),(116.99,32.24),(116.84,32.46),(116.75,32.62)])]:
        data[rank].extend(lines(flat(sh.LineString(points))))
    return data

def relief(land):
    size=(3250,5000)
    grid=rio.transform.from_origin(-W/2,H/2,1.6,1.6)
    mask=features.rasterize([(land,1)],out_shape=size,transform=grid).astype(bool)
    with rio.open(src/'SR_HR.tif') as source:
        h=np.empty(size,np.float32)
        warp.reproject(rio.band(source,1),h,dst_transform=grid,dst_crs=crs,
                       resampling=warp.Resampling.bilinear,num_threads=4)
    rng=np.random.default_rng(280)
    def grain(f):
        coarse=rng.standard_normal((int(np.ceil(size[0]/f)),int(np.ceil(size[1]/f))),dtype=np.float32)
        return nd.zoom(coarse,f,order=1)[:size[0],:size[1]] if f>1 else coarse
    ink=h-206
    sea=nd.distance_transform_edt(~mask).astype('float32')
    inland=nd.distance_transform_edt(mask).astype('float32')
    tone=grain(1)*4.6+grain(4)*2.3+grain(17)*2.1+grain(81)*2.4
    hills=nd.gaussian_filter(np.abs(ink),3.8)
    ground=ink*.87-hills*.54+tone-21*np.exp(-inland/3.5)
    surf=19*np.exp(-sea/54)+8*np.exp(-sea/10)+.62*tone+3.8*grain(115)-28*np.exp(-(sea-1))
    for d in [4,9,16,25]:surf-=np.maximum(0,1-np.abs(sea-d)/1.55)*(21-d*.53)
    def channel(a,b,c):return np.clip(np.where(mask,a+ground*c,b+surf),0,255).astype('uint8')
    image=Image.fromarray(np.dstack([channel(238,143,1.09),channel(228,178,1),channel(203,173,.96)]))
    image.save(root/'assets'/'terrain.webp',method=5,quality=87)
    image.thumbnail((1450,943),Image.Resampling.LANCZOS)
    image.save(root/'data'/'surface.webp',method=5,quality=78)

def atlas(land):
    # Preserve only the reference regions relevant to this canvas. The
    # chronology and administrative partitions are authored independently.
    keep={'Western Jin','Eastern Wu','Goguryeo','Baekje','Silla','Kaya confederacy','Tamna','Mahan confederacy','Jinhan','Tuyuhun','Cheng Han','Former Zhao','Former Liang','Former Yan','Later Zhao','Former Qin','Western Qin','Northern Wei','Western Yan','Later Liang','Later Yan','Later Qin','Northern Liang','Southern Liang','Southern Yan','Rouran Khaganate','Western Liang','Northern Yan','Xia','Liu Song Dynasty','Southern Qi','Liang Dynasty','Eastern Wei','Western Wei','Early Lý Dynasty','Northern Qi','Göktürk Khaganate','Chen Dynasty','Northern Zhou','Later Western Liang','Eastern Göktürks','Sui Dynasty','Western Göktürks','Tibetan Empire','Tang Dynasty','Gao Kaidao','Chámpa','Protectorate of the Western Regions','Asuka Japan'}
    shapes={}
    with zipfile.ZipFile(src/'clio.zip') as z:
        for line in z.open('cliopatria.geojson'):
            if b'"Feature"' not in line[:36]:continue
            p=json.loads(line.split(b'"properties": ')[1].split(b', "geometry"')[0])
            name=p['Name']
            if name not in keep or p['FromYear']>630 or p['ToYear']<280:continue
            g=sh.geometry.shape(json.loads(line.strip().rstrip(b','))['geometry'])
            if not g.is_valid:g=sh.make_valid(g)
            if g.is_empty:continue
            g=flat(g.intersection(geo)).buffer(0).simplify(2)
            shapes.setdefault(name,[]).append([p['FromYear'],p['ToYear'],sh.to_wkb(sh.set_precision(g,1),hex=True)])
    dump('base.gz',{'land':sh.to_wkb(sh.set_precision(land.simplify(1.4),.5),hex=True),'references':shapes,'rivers':water()})
    print('Saved',sum(map(len,shapes.values())),'dated references',flush=True)

if __name__=='__main__':
    land=eastern_land()
    print('Land area',round(land.area),flush=True)
    atlas(land)
    relief(land)
