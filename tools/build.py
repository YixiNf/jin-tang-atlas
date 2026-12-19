"""Build the web page and the self-contained offline edition with Python 3."""
from collections import Counter
from pathlib import Path
import base64
import json
import re
import sys

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'data'
SRC=ROOT/'src'
FIRST,LAST=280,628

def rows(filename):
    for ln in (DATA/filename).read_text(encoding='utf-8').splitlines():
        ln=ln.split('# ',1)[0].strip()
        if ln:yield ln

def calendar():
    leaps,alternates={},{}
    for line in rows('intercalation.txt'):
        if line.startswith('@'):
            year,name,extra,shift=line[1:].split()
            alternates.setdefault(int(year),[]).append([name,int(extra),int(shift)])
        else:
            for token in line.split():
                year,month=map(int,token.split('.'))
                if year in leaps or not 1<=month<=12:raise ValueError(token)
                leaps[year]=month
    # A negative month denotes the intercalary month following its namesake.
    months=[]
    for y in range(FIRST,LAST+1):
        for m in range(1,13):
            months.append((y,m))
            if leaps.get(y)==m:months.append((y,-m))
    return months,alternates

MONTHS,ALTERNATES=calendar()
SLOTS={slot:i for i,slot in enumerate(MONTHS)}

def date(value):
    raw=str(value)
    year,_,month=raw.partition('.')
    if not month:
        return SLOTS.get((int(year),-12),SLOTS[int(year),12])
    m=int(month.rstrip('r'))*(-1 if month.endswith('r') else 1)
    return SLOTS[int(year),m]

def transfers(cells,precision=None):
    groups={}
    state=dict.fromkeys(cells,'')
    original=state.copy()
    changes={}
    year=0
    for line in rows('transfers.txt'):
        token,*values=line.split()
        if token[0] in '%@':
            groups[token]=values
            for code in values:
                if code not in state:raise ValueError(code)
                if token[0]=='%':
                    if original[code]:raise ValueError('duplicate: '+code)
                    original[code]=token[1:]
            continue
        if date(token)<year:raise ValueError('date order '+line)
        year=date(token)
        target,*areas=values
        for key in areas:
            if key.startswith('*'):
                parts=[k for k,v in state.items() if v==key[1:]]
            else:
                parts=groups.get(key,[key])
            if not parts:raise ValueError('missing territory '+line)
            for k in parts:
                if k not in state:raise ValueError('unknown territory '+k)
                state[k]='' if target=='留白' else target
                if precision is not None:precision.setdefault(year,{})[k]='.' not in token
        changes[year]=state.copy()
    return original,changes

def geography():
    return json.loads((DATA/'geography.json').read_text())

def summary():
    _,changes=transfers(geography()['cells'])
    for y,st in changes.items():
        if MONTHS[y][0] in (280,317,383,439,589,618,628):
            print(*MONTHS[y],' '.join(k+str(v) for k,v in Counter(st.values()).most_common()))
    print(' '.join(sorted({v for st in changes.values() for v in st.values()})))

def timed(tokens):
    result=[]
    for token in tokens:
        raw,label=re.fullmatch(r'(\d{3}(?:\.\d\dr?)?)(.+)',token).groups()
        result.append([date(raw if '.' in raw else raw+'.01'),'' if label=='-' else label])
    return result

def courts(sites):
    result={}
    for row in rows('courts.txt'):
        a,b=row.split('|')
        name,colour,pic,*seats=a.split()
        locations=timed(seats)
        for t,place in locations:
            if place and place not in sites:raise ValueError(place)
        rulers=timed(b.split())
        for i,(start,label) in enumerate(rulers):
            if i and start<=rulers[i-1][0]:raise ValueError(row)
            if label and not re.fullmatch(r'[^/]+(?:/[^/]+(?:/[^/][祖宗])?)?',label):
                raise ValueError(f'{name} 的姓名、通称或庙号有误：{label}')
        result[name]=['#'+colour,int(pic),locations,rulers]
    return result

def reigns(rulers):
    result={}
    for row in rows('reigns.txt'):
        key,*items=row.split()
        if key not in rulers or key in result:raise ValueError(key)
        entries=[]
        for start,raw in timed(items):
            title,_,base=raw.partition('/')
            if entries and entries[-1][0]>=start:raise ValueError(row)
            first=int(base) if base else MONTHS[start][0]
            if first>MONTHS[start][0] or title=='~':raise ValueError(row)
            entries.append([start,title,first])
        result[key]=entries
    return result

def episodes(sites):
    entries=[]
    for line in rows('events.txt'):
        raw,loc,source,rest=line.split(maxsplit=3)
        when,day=re.fullmatch(r'(\d{3}(?:\.\d\dr?)?)(.*)',raw).groups()
        title,story=rest.split('|')
        if loc not in sites:raise ValueError('event site: '+loc)
        entries.append(dict(time=date(when),coarse='.' not in when,day=day,site=loc,src=source,title=title,body=story))
    return sorted(entries,key=lambda e:e['time'])

def portraits(events):
    by_title={e['title']:i for i,e in enumerate(events)}
    result=[]
    names,files=set(),set()
    for line in rows('portraits.txt'):
        identity,title,theme,story=line.split('|')
        key,labels,role,x,y,source=identity.split()
        people=labels.split('/')
        if not re.fullmatch('[a-z]+(?:-[a-z]+)*',key) or key in files or names.intersection(people):
            raise ValueError('人物名或立绘文件名有误：'+identity)
        if title not in by_title or not 0<=int(x)<=100 or not 0<=int(y)<=100:
            raise ValueError('立绘定位有误：'+line)
        names.update(people)
        files.add(key)
        e=by_title[title]
        result.append(dict(key=key,names=people,role=role,event=e,theme=theme,story=story,
                           src=events[e]['src'] if source=='-' else source,focus=[int(x),int(y)]))
    return result

def music():
    tracks={}
    for line in rows('music.txt'):
        key,file,title,lufs,start,end=line.split('|')
        if not re.fullmatch('[a-z]+',key) or key in tracks or not 0<=float(start)<float(end):
            raise ValueError('配乐条目有误：'+line)
        if not (ROOT/'assets/music'/(file+'.m4a')).is_file():
            raise ValueError('没有找到配乐：'+file)
        tracks[key]=dict(file=file,title=title,lufs=float(lufs),start=float(start),end=float(end))
    return tracks

def compile_data():
    geo=geography()
    uncertain={}
    original,changes=transfers(geo['cells'],uncertain)
    rulers=courts(geo['sites'])
    for start,end,power,*rest in geo['other']:
        if power not in rulers:raise ValueError('No background style for '+power)
    prev={}
    delta=[]
    for when,st in changes.items():
        patch={k:v for k,v in st.items() if prev.get(k)!=v}
        for v in patch.values():
            if v and v not in rulers:raise ValueError('No court: '+v)
        # Regional estimates are separate from attested months.
        rough=[k for k in patch if uncertain[when].get(k)]
        if patch:delta.append([when,patch,rough])
        prev=st
    divisions={}
    for line in rows('divisions.txt'):
        key,*parts=line.split()
        if len(parts)!=5 or key in divisions:raise ValueError(line)
        divisions[key]=[original[key],*parts]
    if divisions.keys()!=original.keys():raise ValueError('incomplete district index')
    events=episodes(geo['sites'])
    geo.update(courts=rulers,events=events,portraits=portraits(events),changes=delta,units=divisions,
               months=MONTHS,alternates=ALTERNATES,reigns=reigns(rulers),music=music())
    return geo

def encode_json(o):
    return json.dumps(o,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')

def webp(name):
    data=(ROOT/'assets'/(name+'.webp')).read_bytes()
    return 'data:image/webp;base64,'+base64.b64encode(data).decode()

def assemble():
    chart=compile_data()
    dest=ROOT/'index.html'
    scripts=['history','chapters','sound','cartography','sketches','interface']
    code='\n'.join((SRC/(f+'.js')).read_text() for f in scripts)
    page=(SRC/'page.html').read_text()
    page=page.replace('/* atlas-style */',(SRC/'style.css').read_text())
    # A single image per person serves both the thumbnail and the full painting.
    paintings=[]
    for p in chart['portraits']:
        x,y=p.pop('focus')
        url=webp('portraits/'+p['key'])
        paintings.append(f'.painting-{p["key"]}{{background-image:url("{url}");--focus:{x}% {y}%}}')
    page=page.replace('/* portrait sheets */','\n'.join(paintings))
    page=page.replace('/* atlas-script */',"'use strict';\nconst F="+encode_json(chart)+';\n'+code)
    for img in ('portraits','scrolls','terrain'):
        page=page.replace('@@'+img+'@@',webp(img))
    licenses=[]
    for font in ('brush','song'):
        uri='data:font/woff2;base64,'+base64.b64encode((ROOT/'assets'/(font+'.woff2')).read_bytes()).decode()
        page=page.replace('@@'+font+'@@',uri)
        licenses.append((ROOT/'assets'/(font+'-OFL.txt')).read_text())
    page=page.replace('<!-- font licenses -->','<!--\n'+'\n'.join(licenses).replace('--','- -')+'\n-->')
    if '@@' in page:raise ValueError('unresolved asset')
    # Keep the web page independent of recording size. The downloadable page
    # has the same script but carries its own copy of each recording.
    head,tail=page.split('<!-- atlas-music -->')
    dest.write_text(head+tail,encoding='utf-8')
    offline=ROOT/'jin-tang-atlas-offline.html'
    with offline.open('wb') as output:
        output.write(head.replace('<body>','<body data-offline>').encode())
        for key,track in chart['music'].items():
            path=ROOT/'assets/music'/(track['file']+'.m4a')
            output.write(f'<script type="audio/mp4" id="music-{key}">'.encode())
            output.write(base64.b64encode(path.read_bytes()))
            output.write(b'</script>\n')
        output.write(tail.encode())
    print(dest.name,dest.stat().st_size,'bytes,',len(chart['events']),'entries,',len(chart['changes']),'dated territorial updates')
    print(offline.name,offline.stat().st_size,'bytes,',len(chart['music']),'recordings')

if __name__=='__main__':
    if '--summary' in sys.argv:summary()
    else:assemble()
