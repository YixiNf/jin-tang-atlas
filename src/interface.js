const icon=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const swatch=name=>'<i class="swatch" style="--swatch:'+ink(name)+'"></i>';
const artRow=i=>(i*100/3)+'%';
const face=g=>'<i class="face" style="--x:'+((g.portrait%3)*50)+'%;--y:'+(g.portrait>2?100:0)+'%"></i>';
function citation(code,short=false){
  const [text,url]=source(code);
  return '<a href="'+url+'" target="_blank" rel="noopener noreferrer" title="'+text+'">'+(short?'出处':text)+icon('external')+'</a>';
}
const panel=$('#panel'),content=$('#panel-content');
const state={
  t:START,clock:START,playing:false,speed:1,hold:0,adaptive:true,autoScene:false,
  at:atlasAt(START),event:0,scene:null,beat:0,progress:0,intro:0,returnView:null,
  layers:{...layerDefaults}
};
const soundtrack=new Soundtrack(),chart=new Chart();
let toastHandle,prevFrame,timeFrame,speedOpen=false,geoKey='',cardKey='',rulerKey='',legendKey='',lastTick=-1;
function notify(message){
  const toast=$('#toast');
  toast.textContent=message;toast.hidden=false;
  clearTimeout(toastHandle);toastHandle=setTimeout(()=>toast.hidden=true,2700);
}
function activeEvent(){
  return state.scene?state.scene.beats[state.beat]:F.events[state.event];
}
// Each place has a local lifetime. Keep simultaneous events, retire
// superseded events, and shorten busy windows rather than stacking old ones.
for(const e of F.events){
  const near=F.events.filter(x=>x.time>=e.time-5&&x.time<=e.time+8).length;
  const life=Math.max(2,Math.round(13/near));
  const next=F.events.find(x=>x.time>e.time&&dist(F.sites[x.site],F.sites[e.site])<48);
  e.until=Math.min(e.time+life,next?.time??Infinity);
}
function visibleEvents(){
  if(state.scene)return [activeEvent()];
  const events=F.events.filter(e=>e.time<=state.t&&e.until>state.t);
  return events.sort((a,b)=>Number(b.id===state.event)-Number(a.id===state.event)||b.time-a.time).slice(0,narrow()?2:5);
}
const epochColors=['#a33a29','#99652f','#497267','#476e75','#963d32'];
const speeds=[.25,.5,1,2,4];
function updateCard(){
  const t=state.t,ei=eraAt(t),e=activeEvent(),s=state.scene,g=state.at.primary;
  $('#year').textContent=yearOf(t);$('#month').textContent=asMonth(t);
  const reigns=g.map(p=>reignName(p.id,t)).filter(Boolean);
  const line=reigns.length===g.length&&reigns.length<=2?reigns.join(' · '):'';
  $('#reign').textContent=line;
  $('#cal').title=when(t)+' · 查看各朝纪年或跳转年月';
  $('#era-name').textContent=s?'局势 · '+s.ordinal:eras[ei][1];
  $('#era-name').style.setProperty('--epoch',s?'#92351f':epochColors[ei]);
  const portraits=g.map(p=>[p.id,p.person,p.rank,reignName(p.id,t),powerName(p.id,t)]).join();
  if(rulerKey!==portraits){
    rulerKey=portraits;
    const holder=$('#rulers');
    holder.className=g.length>=3?'multi triple':g.length===2?'multi':'';
    holder.title=g.map(p=>[powerName(p.id,t),p.rank,p.person,reignName(p.id,t)].filter(Boolean).join(' · ')).join('\n')+'\n查看各政权';
    holder.innerHTML=g.map(p=>'<span style="--swatch:'+dark(p.color,.82)+'" class="monarch">'+face(p)+p.person+
      (g.length>1?'<small>'+powerName(p.id,t)+'</small>':'')+'</span>').join('');
  }
  const related=!s&&sceneDefs.find(v=>e.time>=v.start&&e.time<=v.end&&t<=v.end);
  const eventKey=(s?s.key+state.beat:'c'+e.id)+'-'+ei+'-'+(e.time===t)+'-'+(related?.key||'');
  if(cardKey!==eventKey){
    cardKey=eventKey;
    const lead=s?siteName(e.site,e.time,true):e.coarse?'年内记事':e.time===t?'本月大事':'此前大事';
    const date=e.coarse?yearOf(e.time)+'年 · 月份未详':dateOf(e);
    $('#event-info').innerHTML='<div class="event-byline"><span>'+lead+'<time>'+date+'</time></span>'+citation(e.src,true)+'</div>'+
      '<h2>'+e.title+'</h2><p>'+e.body+'</p>'+
      (related?'<button class="related" data-scene="'+related.key+'">'+icon('flag')+'进入局势 · '+related.title+icon('right')+'</button>':'');
    $('#art').style.setProperty('--row',artRow(s?s.art:eras[ei][3]));
    const n=s?state.beat:e.id,total=s?s.beats.length:F.events.length;
    $('#earlier').disabled=n===0;$('#later').disabled=n===total-1;
    $('#earlier').setAttribute('aria-label',s?'上个节点':'上一件大事');
    $('#later').setAttribute('aria-label',s?'下个节点':'下一件大事');
    $('#event-count').textContent=(n+1)+' / '+total;
    $('#locate span').textContent=siteName(e.site,e.time,true);
    $('#locate').title='定位到'+siteName(e.site,e.time,true);
    $('#card').scrollTop=0;
  }
}
function updateLegend(){
  const groups=state.at.active,primary=state.at.primary;
  let visible=groups.filter(g=>g.size>14000||primary.includes(g));
  visible.sort((a,b)=>Number(primary.includes(b))-Number(primary.includes(a))||b.size-a.size);
  const limit=innerWidth<1050?4:innerWidth<1450?6:8;
  const key=visible.slice(0,limit).map(p=>powerName(p.id,state.t)).join()+'/'+groups.length+state.layers.territory;
  if(key===legendKey)return;
  legendKey=key;
  const used=visible.slice(0,limit);
  $('#key').innerHTML=state.layers.territory?used.map(g=>'<button data-power="'+g.id+'" title="查看'+powerName(g.id,state.t)+'">'+swatch(g.id)+powerName(g.id,state.t)+'</button>').join('')+
    '<button data-panel="powers" title="各政权详情">'+(groups.length>used.length?'另 '+(groups.length-used.length)+' 方':'诸政权')+icon('right')+'</button>':'';
}
function setWorld(at){
  state.at=at;
  const signature=at.active.map(g=>g.id+g.ids.join()).join(';')+Array.from(at.districts,([key,d])=>key+d.ids.join()).join(';')+
    at.fringe.map(p=>p[0]+p[2]).join();
  const changed=signature!==geoKey;geoKey=signature;
  updateCard();updateLegend();
  if(!state.scene){
    const also=parallelMonths(state.t);
    $('#read-date').innerHTML=icon('date')+'<span>'+when(state.t)+(also.length?'<small>'+also.join(' · ')+'</small>':'')+'</span>';
    const input=$('#year-track');input.value=state.t;
    input.setAttribute('aria-valuetext',when(state.t));
    $('#ruler').setAttribute('aria-valuenow',state.t);$('#ruler').setAttribute('aria-valuetext',when(state.t));
    $$('#epochs button').forEach((b,i)=>b.classList.toggle('current',i===eraAt(state.t)));
  }
  drawTime();
  chart.request(changed);
  soundtrack.select(state.scene?state.scene.art+4*(sceneDefs.indexOf(state.scene)+1):eras[eraAt(state.t)][3]);
}
function changeMonth(t,eventIndex=null){
  t=Math.round(clamp(t,START,END));
  const id=eventIndex??atOrBefore(F.events,t);
  state.t=t;state.event=id;
  setWorld(atlasAt(t));
}
function seek(t,id=null,halt=true){
  if(halt)pause();
  if(state.scene)leaveScene(false);
  state.clock=clamp(Math.round(t),START,END);
  state.hold=0;
  chart.unhover();chart.site='';chart.spot='';
  changeMonth(state.clock,id);updateButtons();
}
function selectEvent(i,focus=false){
  const e=F.events[clamp(i,0,F.events.length-1)];
  dismiss();seek(e.time,e.id);
  if(focus)chart.focusSite(e.site,false);
  if(narrow()&&$('#card').classList.contains('folded'))foldCard();
}
function stepEvent(direction){
  if(state.scene){jumpToBeat(state.beat+direction);return}
  selectEvent(state.event+direction);
}
function stepMonth(n){
  if(state.scene){jumpToBeat(state.beat+Math.sign(n));return}
  seek(state.t+n);
}
function stepYear(direction){
  if(state.scene){stepMonth(direction);return}
  const target=yearOf(state.t)+direction;
  if(target<280||target>628){seek(direction<0?START:END);return}
  seek(moment(target,actualMonth(state.t))??moment(target,monthOf(state.t)));
}
function foldCard(){
  const folded=$('#card').classList.toggle('folded');
  const label=folded?'展开大事卡':'收起大事卡';
  $('#fold').title=label;$('#fold').setAttribute('aria-label',label);
  if(state.scene)chart.focusBeat();
  else if(chart.preset!==null)chart.seekView(chart.preset,true);
  else chart.request();
}
function drawTime(){
  if(state.scene)return;
  const {c,w,h}=fitCanvas($('#chronicle'));
  if(!w||!h)return;
  const ticks=w<460?[280,350,420,490,560,628]:w<850?[280,320,360,400,440,480,520,560,600,628]:
    [280,300,320,340,360,380,400,420,440,460,480,500,520,540,560,580,600,628];
  const toX=t=>clamp((t-START)/(END-START),0,1)*w;
  const p=toX(state.t),baseline=h<35?10:13;
  line(c,[[0,baseline],[w,baseline]],'#c4b18b',2.4);
  line(c,[[0,baseline],[p,baseline]],'#9c3321',2.6);
  for(const e of F.events){
    const x=toX(e.time);
    line(c,[[x,baseline-5],[x,baseline-2]],e.time>state.t?'#b39970ad':'#a24530',.86);
  }
  for(const s of sceneDefs){
    const x=toX(Math.max(START,s.start));
    c.save();c.translate(x,baseline);c.rotate(Math.PI/4);
    c.fillStyle='#ad803a';c.fillRect(-3.4,-3.4,6.8,6.8);c.restore();
  }
  font(c,'song',w<550?11:13);
  ticks.forEach(y=>{
    const x=y===628?w:toX(moment(y));
    line(c,[[x,baseline+2],[x,baseline+6]],'#8c7251');
    lettering(c,String(y),clamp(x,11,w-12),h-8,'#5d4731','',0);
  });
  const cx=clamp(p,6,w-6);
  dot(c,cx,baseline,6.1,'#fff9e9','#8d281b',1.75);
  dot(c,cx,baseline,3.3,'#9b3221');
  drawMonths();
}
function interval(w){
  return clamp(w/52,16.5,37);
}
function drawMonths(clock=state.clock){
  if(state.scene)return;
  const {c,w,h}=fitCanvas($('#months'));
  if(!w||!h)return;
  const center=w/2,dx=interval(w);
  const start=Math.max(START,Math.floor(clock-center/dx)-1),end=Math.min(END,Math.ceil(clock+center/dx)+1);
  const labelY=h-9,labels=[];
  const monthX=t=>center+(t-clock)*dx;
  const xs=monthX(start),xe=monthX(end);
  if(start===START&&xs>20||end===END&&xe<w-20){
    font(c,'song',12);
    const first=start===START&&xs>20;
    if(first?xs>85:w-xe>85)lettering(c,first?'西晋平吴 · 起':'贞观二年 · 终',first?xs*.45:xe+(w-xe)*.56,h/2,'#846945','',0);
  }
  font(c,'song',12);
  for(let t=start;t<=end;t++){
    const m=monthOf(t),x=monthX(t),extra=leapMonth(t),major=m===1&&!extra;
    const labeled=major||extra||((m-1)%3===0&&!leapMonth(t+1)&&!leapMonth(t-1));
    const y2=major?15:labeled?12:8;
    line(c,[[x,2],[x,y2]],major?'#906b42':'#b9a481',major?1.5:1);
    if(labeled){
      const text=major?String(yearOf(t))+'年':extra&&dx<25?'闰':asMonth(t);
      labels.push({x,text,priority:major?3:extra?2:1,color:extra?'#993525':major?'#563a28':'#826c50'});
      if(extra)dot(c,x,10,2.35,'#a83928');
    }
  }
  const occupied=[];
  for(const {x,text,color} of labels.sort((a,b)=>b.priority-a.priority)){
    const half=c.measureText(text).width/2+3;
    if(x<half||x>w-half||occupied.some(([mid,radius])=>Math.abs(x-mid)<half+radius))continue;
    lettering(c,text,x,labelY,color,'',0);
    occupied.push([x,half]);
  }
  for(const e of F.events){
    if(e.time<start||e.time>end)continue;
    const x=monthX(e.time);
    dot(c,x,4,2.4,'#a74227','#fff6dc',.85);
  }
  const gradient=c.createLinearGradient(0,0,w,0);
  gradient.addColorStop(0,'transparent');gradient.addColorStop(.035,'#000');gradient.addColorStop(.965,'#000');gradient.addColorStop(1,'transparent');
  c.globalCompositeOperation='destination-in';c.fillStyle=gradient;c.fillRect(0,0,w,h);c.globalCompositeOperation='source-over';
  line(c,[[center,0],[center,h-18]],'#9c3026cf',1.5);
  c.beginPath();c.moveTo(center-5,0);c.lineTo(center+5,0);c.lineTo(center,7);c.closePath();c.fillStyle='#992a1e';c.fill();
}
function monthGestures(){
  const el=$('#ruler');
  let drag;
  el.onpointerdown=e=>{
    if(e.button!==0)return;
    el.setPointerCapture(e.pointerId);
    pause();drag={x:e.clientX,t:state.t,moved:false};
  };
  el.onpointermove=e=>{
    if(!drag)return;
    const distance=e.clientX-drag.x;
    if(!drag.moved&&Math.abs(distance)<4)return;
    drag.moved=true;
    const t=drag.t-Math.round(distance/interval(el.clientWidth));
    if(t!==state.t)seek(t,null,false);
  };
  el.onpointerup=e=>{
    if(!drag)return;
    if(!drag.moved){
      const rel=e.clientX-el.getBoundingClientRect().left-el.clientWidth/2;
      stepMonth(Math.round(rel/interval(el.clientWidth)));
    }
    drag=null;
  };
  el.onpointercancel=()=>drag=null;
  el.addEventListener('wheel',e=>{
    e.preventDefault();
    const now=performance.now();
    if(now-lastTick<70)return;
    const amount=Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:e.deltaX;
    if(Math.abs(amount)>1){stepMonth(Math.sign(amount));lastTick=now}
  },{passive:false});
}
function updateButtons(){
  const s=state.scene,i=s?state.beat:state.t;
  const p=$('#play');
  p.innerHTML=icon(state.playing?'pause':'play');
  const act=state.playing?'暂停':!s&&i===END?'从头播放':'播放';
  p.setAttribute('aria-label',act);p.title=act+' · 空格';
  $('#prev').disabled=i===(s?0:START);$('#next').disabled=i===(s?s.beats.length-1:END);
  for(const id of ['prev','next']){
    const el=$('#'+id),word=(id==='prev'?'上':'下')+(s?'个节点':'个月');
    el.title=word+(id==='prev'?' ←':' →');el.setAttribute('aria-label',word);
  }
  $('#adaptive').setAttribute('aria-pressed',state.adaptive);
  $('#adaptive span').textContent=state.adaptive?'随事减速':'匀速播放';
  $('#adaptive').title=state.adaptive?'大事发生时留出阅读时间，点击改为匀速':'每秒推进十二个月，点击让大事停留更久';
  $('#adaptive').hidden=!!s;
}
function pause(){
  state.playing=false;prevFrame=0;
  if(timeFrame)cancelAnimationFrame(timeFrame);
  timeFrame=0;
  if(!state.scene&&state.clock!==state.t){state.clock=state.t;drawMonths()}
  updateButtons();
}
function play(){
  if(!state.scene&&state.t>=END)seek(START,null,false);
  if(!state.scene&&!state.hold&&activeEvent().time===state.t&&state.adaptive&&state.clock===state.t)state.hold=2.2;
  if(state.playing)return;
  state.playing=true;prevFrame=performance.now();
  updateButtons();timeFrame=requestAnimationFrame(tick);
}
function tick(ms){
  if(!state.playing)return;
  timeFrame=0;
  let dt=clamp((ms-prevFrame)/1000,0,.18)*state.speed;prevFrame=ms;
  if(state.scene){
    if(!state.intro){
      const beat=activeEvent();
      state.progress+=dt/(4.2+beat.body.length/17);
      if(state.progress>=1){
        if(state.beat===state.scene.beats.length-1){
          const auto=state.autoEntered;
          leaveScene(true);
          if(auto&&state.t<END){state.hold=0;play()}
        }else showBeat(state.beat+1);
      }else if(state.layers.routes)chart.request();
    }
  }else{
    if(state.hold>0){
      const used=Math.min(dt,state.hold);
      state.hold-=used;dt-=used;
    }
    if(dt>0)advance(dt);
  }
  if(state.playing&&!timeFrame)timeFrame=requestAnimationFrame(tick);
}
function readEvent(idx){
  const event=F.events[idx];
  state.clock=event.time;
  state.hold=2.8+Math.min(4.8,event.body.length/16);
  changeMonth(event.time,idx);
  updateButtons();
  if(event.time===END&&idx===F.events.length-1)pause();
}
function advance(dt){
  const current=state.t;
  if(state.adaptive&&F.events[state.event+1]?.time===current){
    readEvent(state.event+1);return;
  }
  const target=Math.min(state.clock+dt*12,END);
  for(let t=current+1;t<=Math.floor(target);t++){
    if(state.autoScene){
      const scene=sceneDefs.find(s=>s.start===t);
      if(scene){enterScene(scene,true);return}
    }
    const idx=atOrBefore(F.events,t),event=F.events[idx];
    if(event.time===t&&state.adaptive){
      let first=idx;
      while(first>0&&F.events[first-1].time===t)first--;
      readEvent(first);
      return;
    }
  }
  state.clock=target;
  if(Math.floor(target)!==state.t){
    changeMonth(Math.floor(target));updateButtons();
  }else drawMonths();
  if(target>=END)pause();
}
function showBeat(i,animate=true){
  const s=state.scene;
  state.beat=clamp(i,0,s.beats.length-1);
  state.progress=0;
  const beat=s.beats[state.beat];
  state.t=beat.time;state.clock=beat.time;
  setWorld(chapterAt(s,state.beat));
  chart.unhover();chart.focusBeat(animate);
  const label=(b,i)=>'<button class="'+(i<=state.beat?'done ':'')+(i===state.beat?'here':'')+'" data-beat="'+i+
    '" title="'+dateOf(b)+' · '+b.title+'" aria-label="'+dateOf(b)+' '+b.title+'"><i></i><span>'+siteName(b.site,b.time,true)+'</span><b>'+dateOf(b)+'</b></button>';
  $('#beat-track').innerHTML=s.beats.map(label).join('');
  $('#step-name').textContent=s.title;
  updateButtons();
}
function skipIntro(){
  clearTimeout(state.intro);state.intro=0;
  $('#intro').hidden=true;
}
function enterScene(scene,auto=false,animated=true){
  dismiss();pause();skipIntro();
  if(!state.scene)state.returnView={...chart.view,preset:chart.preset};
  state.scene=scene;state.autoEntered=auto;
  $('#overview').hidden=true;$('#detail').hidden=true;$('#steps').hidden=false;
  $('#views').hidden=true;
  $('#card').classList.remove('folded');
  $('#fold').title='收起大事卡';$('#fold').setAttribute('aria-label','收起大事卡');
  if(animated&&!reduced.matches){
    $('#intro').hidden=false;
    $('.scene-banner').style.setProperty('--row',artRow(scene.art));
    $('#scene-text').innerHTML='<small>局势 · '+scene.ordinal+'</small><h2>'+scene.title+'</h2><p>'+scene.subtitle+'</p>';
    state.intro=setTimeout(skipIntro,2150);
  }
  showBeat(0,animated);
  if(animated)play();
}
function leaveScene(finish){
  pause();skipIntro();
  const s=state.scene,r=state.returnView;
  const t=clamp(finish?s.end:state.t,START,END);
  state.scene=null;state.returnView=null;state.progress=0;
  $('#steps').hidden=true;$('#overview').hidden=false;$('#detail').hidden=false;$('#views').hidden=false;
  chart.site='';chart.spot='';
  state.clock=t;state.hold=0;changeMonth(t);
  chart.offset();
  if(r.preset!=null)chart.seekView(r.preset,true);
  else chart.moveTo(r,true);
  updateButtons();
  if(finish&&!state.autoEntered)notify('《'+s.title+'》已结束，回到 '+when(t));
}
function jumpToBeat(i){
  dismiss();skipIntro();pause();showBeat(i);
}
function openPanel(key,title,html){
  pause();skipIntro();hideSpeed();chart.unhover();
  $('#panel-title').textContent=title;
  panel.setAttribute('aria-labelledby','panel-title');
  panel.dataset.view=key;
  content.innerHTML=html;
  if(!panel.open)panel.showModal();
  content.scrollTop=0;
}
function dismiss(){
  if(panel.open)panel.close();
}
function listRow(data,date,name,meta='',live=false,prefix=''){
  return '<button class="list-row'+(live?' live':'')+'" '+data+'>'+prefix+(date?'<span class="date">'+date+'</span>':'')+
    '<span class="name">'+name+(meta?'<small>'+meta+'</small>':'')+'</span>'+icon('right')+'</button>';
}
function toggle(key,name,hint,val){
  return '<label class="setting"><span class="label">'+name+'<small>'+hint+'</small></span><input type="checkbox" role="switch" data-setting="'+key+'" '+(val?'checked':'')+'></label>';
}
function openScenes(){
  const head=toggle('auto','播放到战役时自动进入','跟随通史放大到战场，演完后回到原视角。',state.autoScene);
  const sceneText=sceneDefs.map(s=>'<button class="scene-item" style="--row:'+artRow(s.art)+'" data-scene="'+s.key+'">'+
    '<span>其'+s.ordinal+' · '+yearOf(s.start)+(yearOf(s.start)===yearOf(s.end)?'':' — '+yearOf(s.end))+' 年</span>'+
    '<strong>'+s.title+'</strong><small>'+s.subtitle+'</small></button>').join('');
  openPanel('scenes','局势',head+'<div class="scene-grid">'+sceneText+'</div>');
}
function openBeats(){
  const s=state.scene;
  openPanel('beats',s.title,s.beats.map((b,i)=>listRow('data-beat="'+i+'"',dateOf(b),b.title,siteName(b.site,b.time,true),i===state.beat)).join('')+
    '<h3>行军路线</h3>'+s.marches.map(r=>'<h4>'+swatch(r.owner)+' '+r.name+'</h4><p>'+dateOf(s.beats[r.from])+' — '+dateOf(s.beats[r.to])+
      '<br>'+r.places.map(k=>siteName(k,s.beats[r.from].time,true)).join(' → ')+'</p>').join('')+
    '<p class="note-long">旗帜区分行军方向与部队，路线按军事行动的主要方向示意。兵数按本篇所引史籍记载。</p>'+
    '<div class="source-line">'+[...new Set(s.beats.map(e=>e.src))].map(n=>citation(n)).join('')+'</div>');
}
function openIndex(term=''){
  if(typeof term!=='string')term='';
  openPanel('index','大事年表','<div class="search-area">'+icon('search')+'<input id="lookup" type="search" placeholder="查事件、年份、地名或君主" aria-label="查事件、年份、地名或君主"></div><div class="lookup-list"></div>');
  const field=$('#lookup'),list=$('.lookup-list');
  const aliases=k=>[k,...siteLabels[k].map(x=>x[1]).filter(x=>x!=='-')];
  const build=()=>{
    let q=field.value.trim().replace(/[\s·]/g,'').toLowerCase();
    const events=F.events.filter(e=>!q||[dateOf(e),monthKey(e.time),e.title,e.body,...aliases(e.site)].some(text=>text.toLowerCase().includes(q)));
    const cities=q?Object.keys(F.sites).filter(k=>aliases(k).some(text=>text.includes(q))).slice(0,10):[];
    const regions=q?[...state.at.districts].filter(([,d])=>d.name.includes(q)).slice(0,10):[];
    const persons=q?Object.entries(F.courts).flatMap(([power,p])=>p[3].filter(([,name])=>name.includes(q)).map(([t,n])=>[power,t,n])).slice(0,9):[];
    let html='';
    if(cities.length||regions.length)html+='<div class="results-label">定位到 '+when(state.t)+'</div>'+
      cities.map(k=>listRow('data-city="'+k+'"','',siteName(k,state.t,true),[...new Set(aliases(k))].join(' · '),false,icon('pin'))).join('')+
      regions.map(([,d])=>listRow('data-region="'+d.ids[0]+'"','',d.name,powerName(d.owner,state.t)+' · '+d.kind,false,swatch(d.owner))).join('');
    if(persons.length){
      const results=[];
      for(const [p,t,n] of persons){
        const whenUsed=changes.find(c=>c.time>=Math.max(START,t)&&Object.values(c.owners).includes(p));
        const enter=Object.values(atlasAt(Math.max(t,START)).owners).includes(p)?Math.max(START,t):whenUsed?.time;
        if(enter==null||!court(p,enter).person.startsWith(n.split('/')[0]))continue;
        results.push(listRow('data-moment="'+enter+'"',yearOf(enter)+'年',n.replace('/',' · '),powerName(p,enter),false,swatch(p)));
      }
      if(results.length)html+='<div class="results-label">人物</div>'+results.join('');
    }
    if(events.length)html+='<div class="results-label">'+events.length+' 件大事</div>'+events.map(e=>listRow('data-event="'+e.id+'"',dateOf(e),e.title,
      siteName(e.site,e.time,true)+(e.coarse?' · 月份未详':''),e.id===state.event)).join('');
    list.innerHTML=html;
    content.scrollTop=0;
  };
  field.value=term;field.oninput=build;build();
  if(!term&&state.event>2)content.scrollTop=Math.max(0,(list.querySelector('.live')?.offsetTop??0)-145);
  if(!narrow())field.focus({preventScroll:true});
}
function openLayers(){
  const opts=[
    ['territory','政权设色','同一政权共用底色，近色表示部分归附关系。'],
    ['divisions','州郡分界','细线划分州、郡与可辨的地理分区。'],
    ['districtNames','州郡名称','放大后可见更多，点选地块查沿革。'],
    ['powers','政权名称','在疆域上直接标出政权与地方势力。'],
    ['cities','古城与都邑','星标表示主要治所，点标表示其他城镇。'],
    ['neighbors','周边政权','显示塞北、青藏高原、半岛等地的概略范围。'],
    ['rivers','江河水系','保留长江、黄河、淮河等水系。'],
    ['bubbles','事件气泡','不同地点的事件可同时出现。'],
    ['routes','行军与军旗','进入局势后显示路线、将领与时间。']
  ];
  openPanel('layers','图层',opts.map(([k,n,h])=>toggle(k,n,h,state.layers[k])).join(''));
}
function updateReignTable(){
  const time=moment(Number($('#goto-year').value),Number($('#goto-month').value));
  const table=$('#reign-table');
  if(!Number.isFinite(time)||time<START||time>END){table.replaceChildren();return}
  const {primary,active}=atlasAt(time),alt=otherCalendars.get(time)||{};
  const powers=[...new Set([...primary,...active])].filter(p=>reignName(p.id,time));
  const rows=powers.map(g=>{
    const month=alt[g.id]?.month||asMonth(time);
    return '<div>'+swatch(g.id)+'<b>'+powerName(g.id,time)+'</b><span>'+reignName(g.id,time)+
      '<em class="'+(alt[g.id]?'different':'')+'">'+month+'</em></span></div>';
  });
  const note=time===START?'<small>平吴时仍用咸宁，四月改元。史书通称这一年为太康元年。</small>':'';
  table.innerHTML=rows.join('')+note;
}
function openDate(){
  const t=clamp(state.t,START,END);
  const choices=(y,m)=>F.months.filter(([year],i)=>y===year&&i>=START&&i<=END).map(([,month])=>
    '<option value="'+month+'" '+(month===m?'selected':'')+'>'+nameOfMonth(month)+'</option>').join('');
  const options=choices(yearOf(t),actualMonth(t));
  openPanel('date','跳转年月','<p>公元 280 年三月 至 628 年四月</p>'+
    '<form id="goto-date"><div class="date-input"><input type="number" inputmode="numeric" aria-label="年份" id="goto-year" value="'+yearOf(t)+'" required min="280" max="628">年<select id="goto-month" aria-label="月份">'+options+'</select><button type="submit" class="action">前往</button></div></form>'+
    '<small>按晋、南朝、隋唐的月序排列，闰月单列。</small><div id="reign-table" aria-live="polite"></div><h3>常用时点</h3>'+
    [[280,3,'西晋平吴'],[304,10,'汉、成兴起'],[383,10,'秦取寿阳'],[383,11,'淝水逆转'],[439,9,'北魏统一北方'],[505,1,'汉中降魏'],[529,-6,'北魏重返洛阳'],[589,1,'隋平陈'],[618,5,'唐朝建立'],[628,4,'朔方归唐']].map(([y,m,n])=>listRow('data-moment="'+moment(y,m)+'"',when(moment(y,m)),n)).join(''));
  updateReignTable();
  $('#goto-date').onsubmit=e=>{
    e.preventDefault();
    const t=moment(+$('#goto-year').value,+$('#goto-month').value);
    if(!Number.isFinite(t)||t<START||t>END){$('#goto-year').setCustomValidity('请在 280 年三月至 628 年四月之间选择');$('#goto-year').reportValidity();return}
    dismiss();seek(t);
  };
  $('#goto-date').oninput=e=>{
    const y=Number($('#goto-year').value);
    $('#goto-year').setCustomValidity('');
    if(e.target.id==='goto-year'&&Number.isInteger(y)&&y>=280&&y<=628){
      const m=+$('#goto-month').value;
      $('#goto-month').innerHTML=choices(y,moment(y,m)!=null?m:Math.abs(m));
    }
    updateReignTable();
  };
}
function openPowers(power=''){
  const at=state.at,t=state.t;
  let list=[...at.active];
  if(state.layers.neighbors){
    const others=[...new Set(at.fringe.map(v=>v[2]))].filter(n=>!at.groups.has(n));
    list.push(...others.map(n=>court(n,t)));
  }
  const rows=list.map(g=>{
    const person=[g.rank,g.person,reignName(g.id,t)].filter(Boolean).join(' ');
    const brief=g.seat?'治所 · '+siteName(g.seat,t,true):g.ids?'查看辖境':'周边政权';
    return listRow('data-court="'+g.id+'"','',swatch(g.id)+' '+powerName(g.id,t),
      [person,brief].filter(Boolean).join('　'),g.id===power,g.person?face(g):'');
  });
  openPanel('powers',when(t)+' · 诸政权',rows.join(''));
  if(power)content.scrollTop=Math.max(0,($('.list-row.live')?.offsetTop||0)-90);
}
function locatePower(id){
  dismiss();const g=state.at.groups.get(id)||court(id,state.t);
  if(g.seat){chart.focusSite(g.seat);return}
  const p=g.ids?F.cells[g.ids[0]]:state.at.fringe.find(d=>d[2]===id)?.slice(3);
  if(p){
    chart.setPreset(null);chart.offset();chart.moveTo(chart.fit(p[0],p[1],1250,985));
  }
}
function openRegion(k,site=''){
  const at=state.at,owner=at.owners[k],d=at.areas[k];
  if(!d||!owner)return;
  chart.spot=k;chart.request();
  const district=at.districts.get(d.key),g=at.groups.get(owner);
  const locations=Object.keys(F.sites).filter(p=>F.sites[p][3]===k&&F.sites[p][2]>0&&siteName(p,state.t));
  const focus=site||locations[0]||'';
  const name=focus?siteName(focus,state.t,true):d.zone;
  const records=histories[k].filter(e=>e.power||e.time>START);
  const here=records.length?atOrBefore(records,state.t):-1;
  const r=records[here];
  const isLocal=r?.power===owner;
  const label='该地政权沿革';
  const header='<div class="subhead"><span class="tag" style="--swatch:'+ink(owner)+'">'+powerName(owner,state.t)+'</span>'+d.kind+
    '<span class="era">'+when(state.t)+'</span></div>';
  const town=locations.length?'<h4>附近城镇</h4><div class="shortcuts">'+locations.map(p=>'<button data-city="'+p+'">'+siteName(p,state.t)+'</button>').join('')+'</div>':'';
  const current=g.person?'<p>'+[g.rank,g.person,reignName(g.id,state.t)].filter(Boolean).join(' · ')+(g.seat?'　治所 '+siteName(g.seat,state.t,true):'')+'</p>':'';
  const scope=district.ids.length>1?'<small>同属'+d.name+'的其他地方可能有不同沿革。</small>':'';
  const recordRows=records.map((e,i)=>listRow('data-history="'+i+'" data-zone="'+k+'"',when(e.time,e.coarse),
      e.power?powerName(e.power,e.time):'暂不设色',e.coarse?'该年内，月份未详':'',isLocal&&here===i,swatch(e.power))).join('');
  const previous=state.scene&&!isLocal?'<p>当前为局势中的中间节点，下表以通史月度结果为准。</p>':'';
  openPanel('regions',d.name+(name!==d.name?' · '+name:''),header+current+
    '<p class="note-long">'+divisionNote(k,owner,state.t,d)+'</p><div class="source-line">'+citation(d.src)+'</div>'+
    town+'<h3>'+label+'</h3>'+scope+previous+'<div class="region-list">'+recordRows+'</div>');
}
function goRegion(k,t){
  dismiss();seek(t);chart.spot=k;chart.request();
  const [x,y]=F.cells[k],p=chart.coord(x,y);
  if(!chart.visible(...p)||p[0]<chart.margins.left||p[1]>chart.h-chart.margins.bottom){
    chart.setPreset(null);chart.moveTo({x,y,z:chart.view.z});
  }
  notify(when(t)+' · '+(state.at.areas[k]?.name||F.units[k][1])+' · '+(powerName(state.at.owners[k],t)||'暂不设色'));
}
function openGuide(){
  openPanel('about','图说与史料',
    '<h3>从平吴到平朔方</h3><p>图起于 280 年三月，王濬至建业。晋武帝在四月改元太康。唐建国于 618 年，十年后梁师都覆亡，故止于贞观二年四月。局势「楼船下江东」另回溯到平吴当年的正月。</p>'+
    '<h3>怎样读时间</h3><p>上方长轴纵览通史，金菱形标出局势，短线标出大事。下方刻度每格一个月，可拖动、点击或滚动。点年月能精确跳转。默认每秒十二个月，遇到大事放慢。空格播放或暂停，左右键走一个月，按住 Shift 走一年。</p>'+
    '<p class="note-long">月份采用晋、南朝和隋唐的月序，另列闰月。南北置闰不同的年份，在年月旁对照北方历法的月名，月初相差一两日的情况不换算。年表保留史籍记月，干支日与历表不合时略去日名。能核对到干支日的事件另标日期。只有年份的事在年末汇示，标“月份未详”。同月内的先后在局势节点展开，通史显示月内结果。年内君主频繁更立时，优先列当时的主要执政者。</p>'+
    '<h3>怎样读地图</h3><p>主色表现实际控制，粗边为政权分界，细线为州郡或地理分区。星标表示主要治所，圆点表示城镇。点地块查该地沿革。侨置、遥领的名号与实际辖地分开处理。未设色的地区不代表无人居住。</p>'+
    '<h3 id="palette">政权设色</h3><div class="palette">'+['西晋 东晋 刘宋 南齐 梁 陈','前秦 后秦 前燕 后赵','北魏 东魏 北齐','西魏 北周 西梁','隋 唐'].map(names=>'<div>'+names.split(' ').map(k=>'<span>'+swatch(k)+k+'</span>').join('')+'</div>').join('')+'</div>'+
    '<p class="note-long">两晋、南朝多用暖红。东魏承接北魏的蓝，西魏和北周用紫。政权并立时优先拉开相邻色块的差别，前秦用青碧，后秦用紫红。色彩用于辨认政权，未按各朝服色复原。</p>'+
    '<div class="shortcuts"><button data-moment="'+moment(389,5)+'">389 年 · 前秦与后秦</button><button data-moment="'+moment(535,1)+'">535 年 · 魏分东西</button></div>'+
    '<p class="note-long">西晋以太康二年十九州图为开场近照。南北朝州郡变动频繁，图中按主要治所与山河概括辖境。标“代表州”“代表郡”的区域有合并，标“地域”的地方只示地理范围。隋大业改郡、唐贞观分道后换用相应层次。唐初十道表示地理与巡察范围。</p>'+
    '<p class="note-long">行军线连接主要方向与节点，沿线不等于占领。部队人数沿用史书口径。军旗与冠服剪影用来辨识阵营和时代。</p>'+
    '<h3>核对史料</h3><p>通史与局势逐条链接所据史籍。州郡沿革参照地理志、中国历史地图集与复旦大学历史地名资料，河道依历史流向简化。打开原文需要联网。</p>'+
    '<div class="source-line">'+['历表','南北历','年号','地图三','地图四','南北图','晋上','晋下','晋注','宋志','湘州','魏志','隋志','隋中','隋下','唐志','江州','郢州','河道','81','105','177','192'].map(k=>citation(k)).join('')+'</div>'+
    '<h3>底图与制作</h3><p>地形、岸线及水系基于 <a href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noopener">Natural Earth</a>，校绘古河道与岸线。周边政权部分轮廓取自 James Bennett 等的 <a href="https://github.com/Seshat-Global-History-Databank/cliopatria" target="_blank" rel="noopener">Cliopatria</a>，经裁剪、投影、时段调整和简化，按<a href="https://creativecommons.org/licenses/by/4.0/deed.zh-hans" target="_blank" rel="noopener">署名 4.0 国际许可</a>使用。</p>'+
    '<p class="note-long">标题与部分题字使用马善政楷书，正文使用思源宋体系的 Noto Serif SC。字库均按开放字体许可进行节选。人物、画卷为生成插画，器乐配乐在本机合成。</p>');
}
const panels={scenes:openScenes,index:openIndex,layers:openLayers,powers:openPowers,about:openGuide};
function hideSpeed(){
  speedOpen=false;$('#speed-list').hidden=true;$('#speed').setAttribute('aria-expanded','false');
}
function chooseSpeed(speed){
  state.speed=speed;$('#speed').textContent=speed+'×';
  $$('#speed-list button').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.speed)===speed));
  hideSpeed();
}
function clicked(e){
  const b=e.target.closest('button');
  if(!b)return;
  const d=b.dataset;
  if(d.panel)panels[d.panel]();
  if(d.scene)enterScene(sceneDefs.find(s=>s.key===d.scene));
  if(d.beat!=null)jumpToBeat(+d.beat);
  if(d.event!=null)selectEvent(+d.event,true);
  if(d.view!=null)chart.seekView(+d.view);
  if(d.power)openPowers(d.power);
  if(d.court)locatePower(d.court);
  if(d.city){dismiss();chart.focusSite(d.city);notify(siteName(d.city,state.t,true)+' · '+when(state.t))}
  if(d.region){
    dismiss();const [x,y]=F.cells[d.region];chart.setPreset(null);
    chart.moveTo(chart.fit(x,y,1100,780));openRegion(d.region);
  }
  if(d.history!=null){
    const entries=histories[d.zone].filter(e=>e.power||e.time>START);
    goRegion(d.zone,entries[+d.history].time);
  }
  if(d.moment!=null){
    const example=panel.open&&panel.dataset.view==='about';
    dismiss();seek(+d.moment);
    if(example)chart.seekView(0);
  }
  if(d.speed)chooseSpeed(Number(d.speed));
}
function bind(){
  $('#year-track').min=START;$('#year-track').max=END;
  $('#ruler').setAttribute('aria-valuemin',START);$('#ruler').setAttribute('aria-valuemax',END);
  $('#views').innerHTML=views.map(([label],i)=>'<button data-view="'+i+'">'+label+'</button>').join('');
  $('#epochs').innerHTML=eras.map(([t,title],i)=>{
    const end=eras[i+1]?.[0]??END;
    const min=0;
    return '<button style="--epoch:'+epochColors[i]+';flex-grow:'+Math.max(min,end-t)+'" data-moment="'+t+'" title="从'+when(t)+'开始">'+title+'</button>';
  }).join('');
  $('#speed-list').innerHTML=speeds.map(s=>'<button data-speed="'+s+'">'+s+'×</button>').join('');
  chooseSpeed(1);
  $('#play').onclick=()=>state.playing?pause():play();
  $('#prev').onclick=()=>stepMonth(-1);$('#next').onclick=()=>stepMonth(1);
  $('#earlier').onclick=()=>stepEvent(-1);$('#later').onclick=()=>stepEvent(1);
  $('#locate').onclick=()=>{pause();chart.focusSite(activeEvent().site)};
  $('#event-count').onclick=()=>state.scene?openBeats():openIndex();
  $('#fold').onclick=foldCard;
  $('#in').onclick=()=>chart.zoom(1.46);$('#out').onclick=()=>chart.zoom(1/1.46);
  $('#reset').onclick=()=>chart.reset();
  $('#speed').onclick=()=>{
    speedOpen=!speedOpen;
    $('#speed-list').hidden=!speedOpen;$('#speed').setAttribute('aria-expanded',speedOpen);
  };
  $('#adaptive').onclick=()=>{
    state.adaptive=!state.adaptive;
    state.hold=0;updateButtons();
    notify(state.adaptive?'播放到大事时自动放慢':'匀速播放 · 1 倍时每秒十二个月');
  };
  $('#year-track').oninput=e=>seek(Number(e.target.value));
  monthGestures();
  $('#close').onclick=dismiss;
  $('#exit').onclick=()=>leaveScene(false);
  $('#step-list').onclick=openBeats;
  $('#skip').onclick=skipIntro;
  $$('.open-date').forEach(b=>b.onclick=openDate);
  $('#audio').onclick=async()=>{
    try{
      const on=await soundtrack.toggle(),b=$('#audio');
      b.innerHTML=icon(on?'music':'soundoff');
      b.title=on?'关闭配乐':'开启配乐';b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',on);
      notify(on?'配乐已开启 · 随时代与局势切换':'配乐已关闭');
    }catch{notify('当前浏览器无法播放配乐')}
  };
  if(!document.fullscreenEnabled)$('#full').hidden=true;
  $('#full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{notify('浏览器未允许全屏')}
  };
  document.addEventListener('fullscreenchange',()=>{
    const b=$('#full');
    b.title=document.fullscreenElement?'退出全屏':'全屏';
    b.setAttribute('aria-label',b.title);b.innerHTML=icon(document.fullscreenElement?'contract':'expand');
  });
  panel.addEventListener('click',e=>{
    if(e.target!==panel)return;
    const {left,top,right,bottom}=panel.getBoundingClientRect();
    if(e.clientX<left||e.clientY<top||e.clientX>right||e.clientY>bottom)dismiss();
  });
  panel.onclose=()=>{
    if(!panel.open){chart.unhover();chart.request()}
  };
  content.onchange=e=>{
    const key=e.target.dataset.setting;
    if(!key)return;
    if(key==='auto'){state.autoScene=e.target.checked;return}
    state.layers[key]=e.target.checked;
    if(key==='districtNames'&&state.layers[key]){
      state.layers.divisions=true;$('[data-setting="divisions"]').checked=true;
    }
    updateLegend();chart.request(true);
  };
  document.addEventListener('click',clicked);
  document.addEventListener('pointerdown',e=>{
    if(speedOpen&&!e.target.closest('#speed,#speed-list'))hideSpeed();
  });
  document.addEventListener('keydown',e=>{
    if(panel.open||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key==='Escape'){
      if(speedOpen)hideSpeed();else if(state.intro)skipIntro();
      else if(state.scene)leaveScene(false);else{chart.spot='';chart.site='';chart.request()}
    }
    if(e.key===' '){
      if(e.target.matches('button:focus-visible')&&e.target.id!=='play'&&e.target!==document.body)return;
      e.preventDefault();if(!e.repeat)state.playing?pause():play();
    }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();const direction=e.key==='ArrowRight'?1:-1;
      if(e.shiftKey)stepYear(direction);else stepMonth(direction);
    }else if(e.key==='Home'||e.key==='End'){
      e.preventDefault();
      if(state.scene)jumpToBeat(e.key==='Home'?0:state.scene.beats.length-1);
      else seek(e.key==='Home'?START:END);
    }
  });
  window.addEventListener('resize',()=>requestAnimationFrame(()=>{drawTime();legendKey='';updateLegend()}));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
}
function showLinkedPalette(){
  if(location.hash!=='#palette')return;
  openGuide();
  $('#palette').scrollIntoView({block:'start'});
}
function start(){
  bind();updateButtons();
  const params=new URLSearchParams(location.search);
  const year=Number(params.get('year')),month=Number(params.get('month'))||1;
  const scene=sceneDefs.find(d=>d.key===params.get('scene'));
  const m=clamp(Math.floor(Math.abs(month)),1,12);
  const slot=params.get('leap')==='1'||month<0?moment(year,-m):null;
  const time=Number.isInteger(year)&&year>=280&&year<=628?clamp(slot??moment(year,m),START,END):START;
  state.clock=time;changeMonth(time);chart.init();
  if(scene){
    enterScene(scene,false,false);
    const beat=Number(params.get('beat'))||1;
    if(beat>1)showBeat(beat-1,false);
  }else if(params.has('view')){
    const index=views.findIndex(([name])=>name===params.get('view'));
    if(index>=0)chart.seekView(index,false);
  }
  updateButtons();
  showLinkedPalette();
  window.addEventListener('hashchange',showLinkedPalette);
  document.fonts.ready.then(()=>{chart.request(true);drawTime()});
}
start();
