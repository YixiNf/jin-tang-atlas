"""Assemble the complete, offline edition with Python 3, no package install."""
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
        result[name]=['#'+colour,int(pic),locations,timed(b.split())]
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
            entries.append([start,title,int(base) if base else MONTHS[start][0]])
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
    geo.update(courts=rulers,events=episodes(geo['sites']),changes=delta,units=divisions,
               months=MONTHS,alternates=ALTERNATES,reigns=reigns(rulers))
    return geo

def encode_json(o):
    return json.dumps(o,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')

def assemble():
    chart=compile_data()
    dest=ROOT/'index.html'
    scripts=['history','chapters','sound','cartography','interface']
    code='\n'.join((SRC/(f+'.js')).read_text() for f in scripts)
    page=(SRC/'page.html').read_text()
    page=page.replace('/* atlas-style */',(SRC/'style.css').read_text())
    page=page.replace('/* atlas-script */',"'use strict';\nconst F="+encode_json(chart)+';\n'+code)
    for img in ('portraits','scrolls','terrain'):
        uri='data:image/webp;base64,'+base64.b64encode((ROOT/'assets'/(img+'.webp')).read_bytes()).decode()
        page=page.replace('@@'+img+'@@',uri)
    licenses=[]
    for font in ('brush','song'):
        uri='data:font/woff2;base64,'+base64.b64encode((ROOT/'assets'/(font+'.woff2')).read_bytes()).decode()
        page=page.replace('@@'+font+'@@',uri)
        licenses.append((ROOT/'assets'/(font+'-OFL.txt')).read_text())
    page=page.replace('<!-- font licenses -->','<!--\n'+'\n'.join(licenses).replace('--','- -')+'\n-->')
    if '@@' in page:raise ValueError('unresolved asset')
    dest.write_text(page,encoding='utf-8')
    print(dest.name,dest.stat().st_size,'bytes,',len(chart['events']),'entries,',len(chart['changes']),'dated territorial updates')

if __name__=='__main__':
    if '--summary' in sys.argv:summary()
    else:assemble()
