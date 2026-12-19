// The clock uses traditional month names; no inferred Gregorian dates.
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (n, a, b) => Math.max(a, Math.min(n,b));
const mix = (a,b,t) => a + (b-a)*t;
const smooth = t => t*t*(3-2*t);
const slots=new Map(F.months.map(([y,m],i)=>[y*100+m,i]));
const moment = (y,m=1) => slots.get(y*100+m);
const yearOf = t => F.months[Math.floor(t)][0];
const actualMonth = t => F.months[Math.floor(t)][1];
const monthOf = t => Math.abs(actualMonth(t));
const leapMonth = t => actualMonth(t)<0;
const START = moment(280,3), END = moment(628,4);
const monthNames = '正 二 三 四 五 六 七 八 九 十 十一 十二'.split(' ');
const nameOfMonth = m => (m<0?'闰':'')+monthNames[Math.abs(m)-1]+'月';
const asMonth = t => nameOfMonth(actualMonth(t));
// Keep the two ends of the year together. For example, Liang's first
// month of 505 coincides with Northern Wei's intercalary 12th of 504.
const otherCalendars=new Map();
for(const [t,[y,m]] of F.months.entries()){
  for(const [court,leap,offset] of F.alternates[y]||[]){
    const order=t-moment(y)+offset;
    let month=leap&&order>=leap?(order===leap?-leap:order):order+1;
    if(month===m)continue;
    const delta=month===0?-1:month>12?1:0;
    if(delta<0)month=F.alternates[y-1]?.some(([k,n])=>k===court&&n===12)?-12:12;
    if(delta>0)month=1;
    if(!otherCalendars.has(t))otherCalendars.set(t,{});
    otherCalendars.get(t)[court]={year:y+delta,month:nameOfMonth(month),prefix:delta<0?'上年':delta>0?'次年':''};
  }
}
function parallelMonths(t){
  const items=Object.entries(otherCalendars.get(t)||{});
  if(items.length===2&&items[0][1].month===items[1][1].month)return [items.map(([k])=>k).join('、')+'历'+items[0][1].prefix+items[0][1].month];
  return items.map(([k,v])=>k+'历'+v.prefix+v.month);
}
function ordinalYear(n){
  if(n===1)return '元年';
  const digits='〇一二三四五六七八九';
  return (n>=20?digits[Math.floor(n/10)]:'')+(n>=10?'十':'')+(n%10?digits[n%10]:'')+'年';
}
function reignAt(k,t) {
  const entry=F.reigns[k]?.findLast(([start])=>start<=t);
  if(!entry?.[1])return {era:'',reign:'',regnal:false};
  const [,raw,first]=entry,regnal=raw.startsWith('~');
  const era=regnal?raw.slice(1):raw;
  const year=otherCalendars.get(Math.floor(t))?.[k]?.year??yearOf(t);
  return {era,reign:era+ordinalYear(year-first+1),regnal};
}
const when = (t,coarse=false,day='') => yearOf(t)+'年'+(coarse?'':asMonth(t)+day);
const dateOf = e => when(e.time,e.coarse,e.day);
const monthKey = t => yearOf(t)+'-'+String(monthOf(t)).padStart(2,'0')+(leapMonth(t)?'r':'');
const pick = (list,t) => {
  for (let i=list.length-1;i>=0;i--) if (list[i][0]<=t) return list[i][1];
  return '';
};
const atOrBefore = (entries,t) => {
  let lo=0,hi=entries.length;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(entries[mid].time<=t)lo=mid+1;else hi=mid;
  }
  return Math.max(0,lo-1);
};
const eras=[
  [START,'西晋','太康一统',0],[moment(317,3),'东晋十六国','衣冠南渡',1],
  [moment(420,6),'南北朝','南北对峙',2],[moment(581,2),'隋','再造一统',3],
  [moment(618,5),'唐初','群雄归唐',3]
];
function eraAt(t){
  return Math.max(0,eras.findLastIndex(e=>e[0]<=t));
}
const ink = name => F.courts[name]?.[0] || '#776349';
const siteLabels={},sitePositions={};
for (const [key,site] of Object.entries(F.sites)) {
  siteLabels[key]=Object.entries(site[4]).map(([k,label])=>[+k,label]);
  sitePositions[key]=[[START,site.slice(0,2)]];
  for(const [y,m,x,z] of site[5]||[])sitePositions[key].push([moment(y,m),[x,z]]);
}
const sitePoint=(key,t)=>pick(sitePositions[key],t);
function siteName(key,t,all=false) {
  let label=pick(siteLabels[key]||[],yearOf(t)) || key;
  if(key==='长安'&&t>=moment(583,3)&&t<moment(618,5))label='大兴';
  if(key==='长安'&&yearOf(t)===583&&t<moment(583,3))label='长安';
  if(key==='洛阳'&&t>=moment(605,3)&&t<moment(621,5))label='东都';
  if(key==='洛阳'&&(t<moment(605,3)||t>=moment(621,5)))label='洛阳';
  if(key==='建康'&&yearOf(t)===313&&t<moment(313,4))label='建邺';
  if(key==='朔方'&&t>=END)label='夏州';
  if(key==='广固'&&yearOf(t)===410&&t<moment(410,2))label='广固';
  if(key==='寿春'&&t>=moment(317,3)&&t<moment(589))label='寿阳';
  return label==='-'?(all?key:''):label;
}
const authorityNames={
  建明魏廷:'魏 · 长子',蜀梁:'梁 · 蜀中',晋阳齐廷:'齐 · 晋阳',
  元颢:'元颢魏廷',后凉军:'吕光军',刘显:'刘显部',张平:'并州张氏',杜洪:'杜洪部',苻健:'苻健军',靳准:'靳准部',
  周成:'周成军',王郑:'郑',越王隋廷:'隋 · 洛阳',汉:'汉赵',夏:'胡夏',晋室余部:'晋室余部',
  瓦岗:'瓦岗军',段部:'段氏鲜卑',段齐:'段齐',石勒:'石勒部',北凉:'北凉',李渊:'李渊军',
  孙恩:'孙恩军',窦建德:'夏 · 窦建德',萧铣:'梁 · 萧铣',梁师都:'梁 · 朔方',
  萧庄:'梁 · 王琳',薛举:'西秦 · 薛氏',成汉:'成汉',高欢:'高欢军',侯景:'侯景军',
  河套诸部:'河套诸部',慕容部:'慕容鲜卑',拓跋部:'拓跋鲜卑',爨氏:'南中爨氏'
};
function powerName(k,t) {
  if(k==='北魏'&&t>=moment(534,7)&&t<moment(534,10))return '洛阳魏廷';
  if(k==='高欢'&&t>=moment(531,10)&&t<moment(532,4))return '魏 · 信都';
  if(k==='李渊'&&t>=moment(617,11)&&t<moment(618,5))return '隋 · 长安';
  if(k==='李贲'&&t>=moment(544,1))return '万春';
  if(k==='侯景'&&t>=moment(551,11))return '侯汉';
  if(k==='窦建德'&&t<moment(618,11))return '窦建德';
  if(k==='萧铣'&&t<moment(618,4))return '萧铣';
  if(k==='夏')return '夏';
  if(k==='萧詧')return '襄阳萧氏';
  return authorityNames[k]||k;
}
const SOURCES={
  '周武':['《周书》武帝纪下','周書/卷06'],
  '周韦':['《周书》韦孝宽传','周書/卷31'],
  '隋杨':['《隋书》杨素传','隋書/卷48'],
  '隋将':['《隋书》韩擒虎、贺若弼传','隋書/卷52'],
  '陈后':['《陈书》后主纪','陳書/卷6'],
  '隋冼':['《隋书》谯国夫人传','隋書/卷80'],
  '唐密':['《新唐书》李密传','新唐書/卷084'],
  '唐窦':['《新唐书》窦建德传','新唐書/卷085'],
  '梁韦':['《梁书》韦叡传','梁書/卷12'],
  '梁陈':['《梁书》陈庆之传','梁書/卷32'],
  '北欢':['《北史》齐本纪上','北史/卷006'],
  '北洋':['《北史》齐本纪中','北史/卷007'],
  '周独':['《周书》独孤信传','周書/卷16'],
  '梁侯':['《梁书》侯景传','梁書/卷56'],
  '陈武':['《陈书》高祖纪上','陳書/卷1'],
  '晋桓玄':['《晋书》桓玄传','晉書/卷099'],
  '晋夏':['《晋书》赫连勃勃载记','晉書/卷130'],
  '晋吕':['《晋书》吕光载记','晉書/卷122'],
  '宋王':['《宋书》王镇恶传','宋書/卷45'],
  '宋文':['《宋书》文帝纪','宋書/卷5'],
  '晋燕':['《晋书》慕容皝载记','晉書/卷109'],
  '晋桓':['《晋书》桓温传','晉書/卷098'],
  '晋冉':['《晋书》石季龙载记下','晉書/卷107'],
  '晋猛':['《晋书》王猛传','晉書/卷114'],
  '晋谢':['《晋书》谢安、谢玄传','晉書/卷079'],
  '晋刘牢':['《晋书》刘牢之传','晉書/卷084'],
  '晋李雄':['《晋书》李雄载记','晉書/卷121'],
  '晋刘渊':['《晋书》刘元海载记','晉書/卷101'],
  '晋王导':['《晋书》王导传','晉書/卷065'],
  '晋怀愍':['《晋书》怀帝、愍帝纪','晉書/卷005'],
  '晋石':['《晋书》石勒载记上','晉書/卷104'],
  '晋祖':['《晋书》刘琨、祖逖传','晉書/卷062'],
  '晋王濬':['《晋书》王濬传','晉書/卷042'],
  '晋惠':['《晋书》惠帝纪','晉書/卷004'],
  '晋嵇':['《晋书》嵇绍传','晉書/卷089'],
  '晋贾':['《晋书》惠贾皇后传','晉書/卷031'],
  '晋张':['《晋书》张轨传','晉書/卷086'],
  '历表':['历史历表 · 公历和农历日期对照','https://ytliu0.github.io/ChineseCalendar/index_simp.html'],
  '南北历':['南北朝朔闰异同表','https://ytliu0.github.io/ChineseCalendar/NorthSouth_calendars_simp.html'],
  '年号':['中国历史纪年表','https://ytliu0.github.io/ChineseCalendar/era_names_simp.html'],
  '晋帝':['《晋书》武帝纪','晉書/卷003'],
  '晋元明':['《晋书》元帝、明帝纪','晉書/卷006'],
  '晋载记':['《晋书》苻坚载记下','晉書/卷114'],
  '南史':['《南史》宋本纪上','南史/卷01'],
  '北史':['《北史》魏本纪第三','北史/卷003'],
  '唐帝':['《新唐书》太宗本纪','新唐書/卷002'],
  '梁元':['《梁书》元帝纪','梁書/卷05'],
  '通典':['《通典》卷一八一 · 州郡','通典/卷181'],
  '晋上':['《晋书》卷十四 · 地理志上','晉書/卷014'],
  '晋下':['《晋书》卷十五 · 地理志下','晉書/卷015'],
  '晋注':['《晋书斠注》卷八 · 永和六年闰月','晉書斠注/卷008'],
  '宋志':['《宋书》卷三十五 · 州郡志','宋書/卷35'],
  '湘州':['《宋书》卷三十七 · 州郡志','宋書/卷37'],
  '魏帝':['《魏书》卷八 · 世宗纪','魏書/卷8'],
  '梁纪':['《梁书》卷三 · 武帝纪下','梁書/卷03'],
  '魏纪':['《魏书》卷四上 · 世祖纪','魏書/卷4上'],
  '魏志':['《魏书》卷一〇六 · 地形志','魏書/卷106上'],
  '隋志':['《隋书》卷二十九 · 地理志上','隋書/卷29'],
  '隋中':['《隋书》卷三十 · 地理志中','隋書/卷30'],
  '隋下':['《隋书》卷三十一 · 地理志下','隋書/卷31'],
  '唐志':['《旧唐书》卷三十八 · 地理志','舊唐書_(維基文庫點校本)/卷38'],
  '唐会要':['《唐会要》卷九十八 · 西爨','唐會要/卷098'],
  '齐纪':['《南齐书》卷二 · 高帝纪下','南齊書/卷2'],
  '江州':['复旦大学 · 江州沿革','https://tgaz.fudan.edu.cn/tgaz/placename/hvd_30121'],
  '雍州':['《宋书》卷三十七 · 雍州','宋書/卷37'],
  '郢州':['复旦大学 · 郢州沿革','https://tgaz.fudan.edu.cn/tgaz/placename/hvd_30268'],
  '地图三':['《中国历史地图集》第三册 · 西晋','https://www.dituji.com/lsdt/zglsdtj/xijin/'],
  '地图四':['《中国历史地图集》第四册 · 东晋十六国','https://www.dituji.com/lsdt/zglsdtj/dongjin/'],
  '南北图':['《中国历史地图集》第四册 · 南北朝','https://www.dituji.com/lsdt/zglsdtj/nanbeichao/'],
  '河道':['中国科学院大学 · 黄河夺淮与淮河变迁','https://agri.ucas.edu.cn/index.php/zh/gkd1/2022-09-15-04-03-40/1222-2023-05-28-06-35-42']
};
function source(code) {
  const [title,target]=SOURCES[code]||['《资治通鉴》卷'+Number(code),'資治通鑑/卷'+String(code).padStart(3,'0')];
  return [title,target.startsWith('https://')?target:'https://zh.wikisource.org/zh-hans/'+target];
}
const changes = [], histories={};
let assignments={};
for(const [time,patch,rough] of F.changes) {
  assignments={...assignments,...patch};
  changes.push({time,owners:assignments});
  for(const [k,power] of Object.entries(patch)){
    (histories[k]??=[]).push({time,power,coarse:rough.includes(k)});
  }
}
F.events.forEach((e,i)=>e.id=i);
const primaryOrder='西晋 晋室余部 东晋 桓楚 刘宋 南齐 梁 陈 唐 隋 李渊 北魏 东魏 西魏 关中魏廷 北齐 北周 前秦 后赵 汉 前赵 前燕 后燕 后秦 夏 代 北凉 前凉 成汉 西凉 高句丽'.split(' ');
const succession='西晋 晋室余部 东晋 桓楚 刘宋 南齐 梁 陈 北魏 东魏 西魏 关中魏廷 北齐 北周 隋 唐'.split(' ');
const southern=new Set('晋室余部 东晋 桓楚 刘宋 南齐 梁 陈 萧庄 西梁 蜀梁'.split(' '));
function court(k,t,asOf=t){
  const [color,portrait,towns,kings]=F.courts[k];
  const [person,rank='',temple='']=pick(kings,asOf).split('/');
  return {id:k,color,portrait,seat:pick(towns,t),person,rank,temple,...reignAt(k,asOf)};
}
const houses={西晋:'晋',东晋:'晋',刘宋:'宋',南齐:'齐',北齐:'齐',北魏:'魏',北周:'周',前秦:'秦',后秦:'秦',前燕:'燕',后燕:'燕',南燕:'燕',后赵:'赵'};
function templeTitle(g){
  return g.temple?(houses[g.id]||g.id)+g.temple:'';
}
// Only index dates on which the ruler and the realm are visible together.
// A change of emperor can split a single era year into two results.
let chronicleIndex;
function searchCourts(q){
  if(!chronicleIndex){
    chronicleIndex=[];
    const seen=new Set();
    function add(g,time,scene='',beat=0){
      const key=[g.id,g.person,g.rank,g.temple,g.reign].join('/');
      if(seen.has(key)||!g.person&&!g.reign)return;
      seen.add(key);
      const {id}=g,power=powerName(id,time);
      const names=[g.person,g.rank,templeTitle(g),power+g.temple,power+g.person,power+g.rank];
      if(houses[id]&&g.rank.startsWith(houses[id]))names.push(id+g.rank.slice(houses[id].length));
      chronicleIndex.push({...g,time,power,names,scene,beat});
    }
    for(const [i,change] of changes.entries()){
      const end=changes[i+1]?.time??END+1;
      for(const id of new Set(Object.values(change.owners))){
        if(!id)continue;
        for(let time=Math.max(START,change.time);time<end&&time<=END;time++){
          add(court(id,time),time);
        }
      }
    }
    // Include reigns that appear between the monthly snapshots.
    for(const s of sceneDefs)for(const [i,b] of s.beats.entries()){
      const at=chapterAt(s,i);
      for(const g of at.primary)add(g,b.time,s.key,i);
    }
    chronicleIndex.sort((a,b)=>a.time-b.time);
  }
  const people=new Map(),eras=new Map();
  for(const g of chronicleIndex){
    const key=[g.person||g.id,g.rank,g.temple].join('/');
    if(g.person&&!people.has(key)&&g.names.some(s=>s.includes(q)))people.set(key,g);
    if(!g.reign)continue;
    const prefix=[g.power,g.person,templeTitle(g)].find(s=>s&&q.startsWith(s)&&q.length>s.length);
    const term=prefix?q.slice(prefix.length):q;
    if(!g.reign.startsWith(term))continue;
    const match=key+'/'+(g.era.startsWith(term)?g.era:g.reign);
    if(!eras.has(match))eras.set(match,g);
  }
  return {people:[...people.values()],eras:[...eras.values()]};
}
function positionKey(k) {
  const rank=primaryOrder.indexOf(k);
  return rank<0?99:rank;
}
const inSet=(value,names)=>names.split(' ').includes(value);
function xiangExists(y,t){
  return (t>=moment(307,8)&&y<328)||(y>=412&&y<416)||(y>=422&&y<431)||(y>=439&&y<452)||y>=454;
}
const jinLower='青州 徐州 荆州 扬州 交州 广州'.split(' ');
const southAdmin=(k,j,y,t)=>{
  if(y>=291&&inSet(k,'豫章 鄱阳 庐陵 南康 建安 晋安 武昌 安成 桂阳 寻阳'))j='江州';
  if(y>=291&&inSet(k,'魏兴 上庸'))j='梁州';
  if(t>=moment(307,8)&&inSet(k,'长沙 桂阳 零陵'))j=xiangExists(y,t)?'湘州':'荆州';
  if(y>=412&&inSet(k,'始兴 桂林')&&xiangExists(y,t)&&y<470)j='湘州';
  if(y>=317&&k==='临海')j='扬州';
  if(y>=317&&inSet(k,'安丰 合肥 寿春 庐江 历阳'))j='豫州';
  if(y>=317&&k==='山阳')j='徐州';
  if(k==='钟离'&&y>=469)j=y>=479?'北徐州':'徐州';
  if(y>=421&&inSet(k,'京口 广陵 山阳'))j='南徐州';
  if(y>=431&&inSet(k,'广陵 山阳'))j='南兖州';
  if(y>=449&&inSet(k,'襄阳 南阳 随枣'))j='雍州';
  if(y>=449&&k==='义阳')j='司州';
  if(y>=454&&inSet(k,'江夏 武昌 南平'))j='郢州';
  if(y>=454&&inSet(k,'历阳 庐江 宣城'))j='南豫州';
  if(y>=469&&inSet(k,'山阳 淮阴'))j='北兖州';
  if(y>=479&&inSet(k,'巴东 巴西 巴郡'))j='巴州';
  if(y>=505&&k==='魏兴')j='东梁州';
  if(y>=502&&inSet(k,'长沙 桂阳 零陵'))j='湘州';
  if(y>=502&&k==='义阳')j='司州';
  if(y>=505&&t<moment(526,11)&&k==='合肥')j='豫州';
  if(t>=moment(526,11)&&k==='合肥')j='南豫州';
  if(y>=502&&k==='丹阳')j='扬州';
  if(y>=502&&k==='建安')j='江州';
  if(y>=502&&k==='晋安')j='江州';
  if(y>=557&&inSet(k,'建安 晋安'))j='闽中';
  if(y>=557&&k==='会稽')j='东扬州';
  return j;
};
// A label states the scale of evidence. Representative commanderies are
// never promoted to a fictitious complete survey of a whole district.
function division(k,owner,t) {
  const [original,zone,north,kai,daye,dao]=F.units[k];
  const y=yearOf(t)-(monthOf(t)<12&&[282,286,291,303,449,454].includes(yearOf(t))?1:0);
  let name=zone,kind='地域',src=y<317?'地图三':y<420?'地图四':'南北图';
  if(owner==='西晋'||owner==='晋室余部'||owner==='平州晋军'||owner==='陇右晋军'){
    name=southAdmin(k,original,y,t);
    if(y>=282&&y<286&&name==='秦州')name='雍州';
    if(y>=282&&k==='金城')name='凉州';
    if(y>=282&&y<303&&name==='宁州')name='益州';
    if(!name)name=zone;
    else {kind='州';src=jinLower.includes(original)?'晋下':'晋上'}
  } else if(southern.has(owner)&&original){
    name=southAdmin(k,original,y,t);
    kind=y>=502?'代表州':'州域';
    src=y<420?'晋下':y<502?(jinLower.includes(original)?'宋志':'湘州'):'南北图';
    if(name==='江州'&&y<420)src='江州';
    if(k==='钟离'&&y>=469)src='通典';
    if(name==='湘州')src='湘州';
    if(name==='郢州')src='郢州';
    if(name==='雍州')src='雍州';
    if(name==='闽中')kind='地域';
  } else if(owner==='北魏'&&k==='代北'&&t>=moment(398,7)){
    name=t<moment(494,10)?'司州':'恒州';kind='州域';src='魏志';
  } else if(inSet(owner,'北魏 东魏 西魏 关中魏廷 北齐 北周 元颢 建明魏廷 晋阳齐廷')&&t>=moment(494,10)&&(north!=='-'||k==='钟离'&&y>=550)){
    name=north;kind='代表州';src=y<535?'魏志':'南北图';
    if(y>=534&&k==='洛阳')name='洛州';
    if(k==='邺魏'&&y>=534)name='司州';
    if(owner==='北周'&&k==='京兆')name='雍州';
    if(k==='钟离'&&y>=550){name='西楚州';src='隋下'}
    if(y>=554&&owner==='西魏'&&k==='仇池')name='成州';
  } else if(owner==='唐'&&t>=moment(627,2)&&dao!=='-'){
    name=dao+'道';kind='十道';src='唐志';
  } else if(inSet(owner,'隋 越王隋廷 隋末诸郡')&&t>=moment(607,4)&&daye!=='-'){
    name=daye+'郡';kind='代表郡';
    src=inSet(dao,'山南 陇右 关内 剑南')?'隋志':inSet(dao,'河南 河东 河北')?'隋中':'隋下';
    if(inSet(k,'彭城 琅琊 下邳 寿春 义阳 襄阳 江陵 夷陵 随枣 泰山'))src='隋下';
    if(inSet(k,'南阳 上洛'))src='隋中';
  } else if(owner==='隋'&&kai!=='-'){
    name=kai;kind='代表州';src='隋志';
    if(k==='京口'&&y<595)name='扬州';
    if(k==='合肥')name='庐州';
    if(k==='钟离'){name=y<582?'西楚州':'濠州';src='隋下'}
    if(k==='右北平'&&y<586)name='幽州';
    if(k==='酒泉'&&y>=602)name='肃州';
  } else if(owner==='唐'){
    name=zone;kind='地域';src='唐志';
  } else if(owner==='高句丽'||owner==='南中诸部'||owner==='爨氏'){
    src=owner==='高句丽'?'南北图':'唐会要';
  }
  if(k==='邺魏'&&y===350)src='晋注';
  if(k==='襄国'&&y>=350&&y<=352)src=y===350?'98':'99';
  if(k==='晋阳'&&y>=351&&y<=358)src='100';
  return {name,kind,zone,src,key:owner+'/'+name,original};
}
function divisionNote(k,owner,t,d) {
  const y=yearOf(t);
  if(k==='邺魏'&&y===350)return '《晋书》与《资治通鉴》都在闰月下记冉闵杀石鉴。依《晋书斠注》引历法考订，这里的闰月是闰二月。';
  if(k==='襄国'&&y>=350&&y<=352)return '后赵末年，襄国与邺城分属两方。351 年四月刘显杀石祗后仍据襄国，次年正月冉闵才攻入城中。';
  if(k==='晋阳'&&y>=351&&y<=358)return '张平在并州据守坞堡，多次接受秦、燕、晋的官号。358 年九月许多坞堡归燕，张平退往平阳。图中单列其控制的太原一带。';
  if(k==='汉中')return '南郑是汉中盆地的重镇。505 年夏侯道迁以城降魏，535 年梁军收回，552 年又归西魏。秦岭与剑阁之间的通道随之易手。';
  if(k==='广陵'&&y>=549&&y<=579)return '549 年侯景派人接管广陵，552 年守军改降北齐。573 年陈军北伐收复，到 579 年再度失守，转归北周。';
  if(k==='钟离')return '钟离在淮水南岸。南朝以这里为北徐州重镇。507 年梁军守住钟离，此时上游的寿阳仍在北魏手中。549 年正月两城均降东魏。';
  if(k==='离石')return '离石在吕梁山西，西晋属并州西河国。刘渊召集五部，立足离石，随后才向南进到平阳。';
  if(k==='虎牢')return '虎牢在黄河南岸的狭道上，西通洛阳，东接荥阳。621 年春，唐军控制关隘，东来的窦建德则攻取了荥阳。';
  if(owner==='南中诸部')return '南中首领接受唐朝官号，地方仍由诸部治理。浅朱色标示归附关系。';
  if(k==='丹阳')return '吴都建业，晋平吴后一度复名秣陵。太康三年分置建邺，313 年避晋愍帝司马邺之讳改建康。隋平陈后另在石头城置蒋州。';
  if(k==='襄阳'&&y>=379&&y<550)return '北方流民南渡后，南方曾侨置雍州。449 年刘宋把襄阳等郡正式划归雍州，有了成片辖地。这里的雍州与关中雍州分属不同政权。';
  if(k==='寿春')return '寿春又称寿阳，扼淮河与淝水交汇处。东晋在这里迎战前秦，南北朝两军又数度争夺这座城。';
  if(inSet(k,'京口 广陵')&&y>=317&&y<550)return '江淮一带有不少为安置流民而设的侨郡。431 年刘宋将江南、江北分别划入南徐州、南兖州，图中不为只有名号的侨郡另画辖境。';
  if(k==='长安'||k==='京兆')return '秦岭以北、渭水以南。隋朝在汉长安故城东南营建大兴城，唐朝沿用新城，复名长安。';
  if(k==='代北'&&y>=398)return '北魏建都平城后在此设司州，迁都洛阳后改为恒州。塞外军镇另有镇戍体系。';
  if(k==='长沙')return '湘州始置于 307 年，治临湘。东晋以来屡次并入荆州又恢复，刘宋时的废置据《宋书·州郡志》标示。';
  if(k==='豫章'||k==='鄱阳')return '291 年晋廷从荆、扬两州析置江州，初治豫章。江州既连接长江中下游，又能经赣水沟通岭南。';
  if(k==='金城'&&y<317)return '金城在凉、秦之间数次调整。图中取泰始置秦州时的隶属，太康三年罢秦州后归凉州。';
  if(k==='仇池')return '武都与仇池位于陇南山地。杨氏常受不同朝廷封号，图上按当地主要控制力量另列。';
  if(k==='江陵')return '江陵扼守长江出峡后的平原。555 年至 587 年，西梁以此为都，先后依附西魏、北周和隋。';
  if(inSet(k,'海西 河源'))return '隋西征以后短暂置郡。高原上主要围绕交通线经营，边界仅示大致方向。';
  if(d.kind==='十道')return '贞观元年依山河形势分十道，主要用于划分地理与巡察范围。道下仍有州、县。';
  if(d.kind==='地域')return '这里采用地理分区表示控制范围。城镇频繁易手、州郡设置难以确指时，保留地域名。';
  if(d.kind.startsWith('代表'))return '该名称取这一带的主要建置。图线概括相邻郡县，放大后仍是区域示意。';
  if(y<317)return '平吴后的州域以太康二年州郡图为参照，再按史籍所载的析置与撤并调整。';
  return '本图以实土为主。在同一片土地上侨置或遥领的州郡，不重复着色。';
}
const stateCache=new Map();
function atlasAt(t,patch=null,priorCourts=[]) {
  const key=Math.floor(t);
  const cacheable=!patch&&!priorCourts.length;
  if(cacheable&&stateCache.has(key))return stateCache.get(key);
  const change=changes[atOrBefore(changes,t)];
  const owners=patch?{...change.owners,...patch}:change.owners;
  const groups=new Map(),districts=new Map(),areas={};
  for(const [id,name] of Object.entries(owners)){
    if(!name)continue;
    const item=division(id,name,t);
    areas[id]=item;
    if(!groups.has(name))groups.set(name,{...court(name,t,priorCourts.includes(name)?t-1:t),ids:[],size:0});
    const group=groups.get(name);
    group.ids.push(id);group.size+=F.cells[id][2];
    if(!districts.has(item.key))districts.set(item.key,{...item,owner:name,ids:[]});
    districts.get(item.key).ids.push(id);
  }
  const active=[...groups.values()].sort((a,b)=>{
    const p=positionKey(a.id),q=positionKey(b.id);
    if(p<9||q<9)return p-q;
    return b.size-a.size;
  });
  const labels=active.filter(g=>g.person&&g.id!=='高句丽');
  const primary=labels.filter(g=>succession.includes(g.id)).sort((a,b)=>positionKey(a.id)-positionKey(b.id));
  // 元颢在睢阳城南受号，次月才克城。四月列其年号，不提前改涂梁郡。
  if(t===moment(529,4))primary.push(court('元颢',t));
  if(t>=moment(617,11)&&t<moment(618,5)&&groups.has('李渊'))primary.push(groups.get('李渊'));
  for(const id of ['元颢','建明魏廷','高欢','蜀梁','越王隋廷']){
    const rival=groups.get(id);
    if(rival?.reign&&primary.length<3)primary.push(rival);
  }
  if(!primary.length&&labels.length)primary.push(labels[0]);
  if(t>=moment(304,10)&&t<moment(420,6)&&primary.length<2){
    const candidates=t<moment(319,11)?['汉','前赵']:t<moment(350,-2)?['后赵','前赵']:t<moment(386,4)?['前秦','冉魏','前燕']:['北魏','后秦'];
    const other=candidates.map(n=>groups.get(n)).find(g=>g&&g.person);
    if(other&&!primary.includes(other))primary.push(other);
  }
  const out={owners,areas,groups,districts,active,primary:primary.filter(Boolean).slice(0,3),fringe:F.other.filter(p=>yearOf(t)>=p[0]&&yearOf(t)<=p[1])};
  if(cacheable){
    if(stateCache.size>34)stateCache.delete(stateCache.keys().next().value);
    stateCache.set(key,out);
  }
  return out;
}
