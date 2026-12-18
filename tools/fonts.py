"""Subset the two OFL fonts for the self-contained edition.
Optional only. Run with a directory containing brush.ttf and song.ttf.
"""
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root=Path(__file__).resolve().parents[1]
sources=[*(root/'data').glob('*.txt'),*(root/'src').glob('*')]
text=''.join(p.read_text() for p in sources if p.is_file())+'零一二三四五六七八九十百千甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥晋唐舆图山河纪事晋魏汉吴蜀宋秦晋元正月壹贰叁肆伍陆柒捌玖拾'
chars=set(ord(c) for c in text if ord(c)>=0x3000)
for name in ('brush','song'):
    font=TTFont(Path(sys.argv[1])/(name+'.ttf'))
    sub=subset.Subsetter()
    sub.populate(unicodes=chars)
    sub.subset(font)
    if 'fvar' in font:instantiateVariableFont(font,{'wght':600},inplace=True)
    # Name the two local subsets explicitly.
    family='JinTang '+name.title()
    for r in font['name'].names:
        if r.nameID in (1,3,4,6,16):
            value=family.replace(' ','') if r.nameID==6 else family
            r.string=value.encode(r.getEncoding())
    font.flavor='woff2'
    fn=root/'assets'/(name+'.woff2')
    font.save(fn)
    print(fn.name,len(font.getBestCmap()),fn.stat().st_size)
