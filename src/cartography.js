const layerDefaults={territory:true,divisions:true,districtNames:true,powers:true,cities:true,neighbors:true,rivers:true,bubbles:true,routes:true};
const views=[
 ['山河',90,43,2950,2040],['全境',50,255,3550,3060],['中原',360,-208,972,611],
 ['关陇',-219,-208,920,715],['江淮',666,70,743,498],['巴蜀',-461,290,985,806],
 ['河西',-846,-701,1410,827],['辽东',1063,-891,1120,820]
];
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
// Leave room around the active front, including when locating a city or camp.
const sceneFocusScale=.85;
const narrow=()=>innerWidth<=760&&innerHeight>480;
const squared=x=>x*x;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const dot=(c,x,y,r,fill,outline,w=1)=>{
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill()}
  if(outline){c.lineWidth=w;c.strokeStyle=outline;c.stroke()}
};
function wash(c,color,alpha,path){
  c.fillStyle=color;c.globalAlpha=alpha;c.fill(path);c.globalAlpha=1;
}
function line(c,points,style,w=1,dash=[]){
  c.beginPath();c.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
  c.lineWidth=w;c.strokeStyle=style;c.setLineDash(dash);c.stroke();c.setLineDash([]);
}
function trace(c,path,color,width,dash=[]){
  c.lineWidth=width;c.strokeStyle=color;c.setLineDash(dash);c.stroke(path);c.setLineDash([]);
}
function font(ctx,font,size,bold=false){
  ctx.font=(bold?'bold ':'')+size+'px '+(font==='brush'?'Brush, Kaiti SC, KaiTi, Song, serif':'Georgia, Song, Songti SC, STSong, serif');
  ctx.textBaseline='middle';ctx.textAlign='center';ctx.lineJoin='round';
}
function lettering(c,s,x,y,color,halo,width,spacing=0){
  if(spacing)c.letterSpacing=spacing+'px';
  c.strokeStyle=halo;c.lineWidth=width;
  if(width)c.strokeText(s,x,y);
  c.fillStyle=color;c.fillText(s,x,y);
  if(spacing)c.letterSpacing='0px';
}
function fitCanvas(el){
  const w=el.clientWidth,h=el.clientHeight,d=Math.min(devicePixelRatio||1,2.5);
  if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){
    el.width=Math.round(w*d);el.height=Math.round(h*d);
  }
  const c=el.getContext('2d');
  c.setTransform(d,0,0,d,0,0);
  c.clearRect(0,0,w,h);c.lineJoin='round';c.lineCap='round';
  return {w,h,c,d};
}
const boxAt=(x,y,w,h)=>[x-w/2,y-h/2,x+w/2,y+h/2];
function overlaps(a,b,gap=0){
  return a[0]<b[2]+gap&&a[2]>b[0]-gap&&a[1]<b[3]+gap&&a[3]>b[1]-gap;
}
function withRect(el,ref,gap=0){
  const p=el.getBoundingClientRect();
  return [p.left-ref.left-gap,p.top-ref.top-gap,p.right-ref.left+gap,p.bottom-ref.top+gap];
}
function pathFraction(points,t){
  let sizes=[],len=0;
  for(let i=1;i<points.length;i++){
    const d=dist(points[i],points[i-1]);
    len+=d;sizes.push(d);
  }
  let rest=clamp(t,0,1)*len;
  for(let i=0;i<sizes.length;i++){
    if(rest<=sizes[i]||i===sizes.length-1){
      const a=points[i],b=points[i+1],f=rest/(sizes[i]||1);
      return {loc:[mix(a[0],b[0],f),mix(a[1],b[1],f)],i,angle:Math.atan2(b[1]-a[1],b[0]-a[0])};
    }
    rest-=sizes[i];
  }
  return {loc:points[0],i:0,angle:0};
}
const outlinePaths=new Map(),pointPaths={},cellBounds={};
const measurePath=document.createElement('canvas').getContext('2d');
for(const [k,[,,,d]] of Object.entries(F.cells)){
  pointPaths[k]=new Path2D(d);
  const xy=d.match(/-?\d+,-?\d+/g).map(s=>s.split(',').map(Number));
  const xx=xy.map(p=>p[0]),yy=xy.map(p=>p[1]);
  cellBounds[k]=[Math.min(...xx),Math.min(...yy),Math.max(...xx),Math.max(...yy)];
}
const frontiers=F.edges.map(([a,b,s])=>[a,b,new Path2D(s)]);
const waterways=F.rivers.map(d=>new Path2D(d));
const outer=new Map(F.other.map(p=>[p,new Path2D(p[6])]));
function union(ids){
  const key=ids.join('/');
  if(!outlinePaths.has(key)){
    const p=new Path2D();
    for(const id of ids)p.addPath(pointPaths[id]);
    if(outlinePaths.size>480)outlinePaths.delete(outlinePaths.keys().next().value);
    outlinePaths.set(key,p);
  }
  return outlinePaths.get(key);
}
function regionAt(x,y){
  for(const [k,[l,t,r,b]] of Object.entries(cellBounds)){
    if(x>=l&&x<=r&&y>=t&&y<=b&&measurePath.isPointInPath(pointPaths[k],x,y))return k;
  }
  return '';
}
class Chart {
  constructor(){
    this.canvas=$('#map-canvas');
    this.surface=$('#land');
    this.bg=$('#relief');
    this.markers=$('#markers');
    this.host=$('#map');
    this.view={x:0,y:0,z:1};
    this.preset=0;
    this.pointers=new Map();
    this.pins=[];
    this.hover='';
    this.spot='';
    this.site='';
    this.anim=null;
    this.boxes=[];
    this.dirty=true;
    this.tilesChanged=true;
    this.frame=0;
    this.interactions();
    this.bg.addEventListener('load',()=>this.request(true));
    document.fonts.ready.then(()=>this.request(true));
  }
  init(){
    this.resize(true);
    new ResizeObserver(()=>this.resize(false)).observe(this.host);
    new ResizeObserver(()=>{
      if(narrow()&&this.preset!=null&&!state.scene){
        const target=$('#card').offsetHeight+16;
        if(Math.abs(target-this.margins.bottom)>4){this.seekView(this.preset,true);return}
      }
      this.request();
    }).observe($('#card'));
    this.seekView(0,false);
  }
  resize(force){
    const w=this.host.clientWidth,h=this.host.clientHeight;
    if(!force&&w===this.w&&h===this.h)return;
    this.w=w;this.h=h;
    this.offset();
    if(state.at.posts&&this.site&&!this.spot)this.focusSite(this.site,true,false);
    else if(state.scene)this.focusBeat(false);
    else if(this.preset!=null)this.seekView(this.preset,false);
    else this.moveTo(this.view,false);
  }
  offset(){
    const card=$('#card'),sketch=$('#field-sketch');
    const compact=narrow();
    this.margins={
      top:Math.max(compact?52:55,sketch.offsetTop+sketch.offsetHeight+8),
      bottom:compact?card.offsetHeight+16:20,
      left:compact?12:Math.min(this.w*.35,card.offsetWidth+parseInt(getComputedStyle(card).left)+16),
      right:compact?16:Math.max(28,Math.min(85,this.w*.045))
    };
    const {left,right,top,bottom}=this.margins;
    this.mx=(this.w+left-right)/2;
    this.my=(this.h+top-bottom)/2;
    this.innerW=Math.max(180,this.w-left-right);
    this.innerH=Math.max(110,this.h-top-bottom);
    this.minZ=Math.max(this.w/7940,this.h/5150);
  }
  coord(x,y,v=this.view){return [this.mx+(x-v.x)*v.z,this.my+(y-v.y)*v.z]}
  world(x,y){return [this.view.x+(x-this.mx)/this.view.z,this.view.y+(y-this.my)/this.view.z]}
  screen(k){return this.coord(...sitePoint(k,state.t))}
  contain(v){
    const z=clamp(v.z,this.minZ,12);
    return {z,x:clamp(v.x,-4000+this.mx/z,4000-(this.w-this.mx)/z),
      y:clamp(v.y,-2600+this.my/z,2600-(this.h-this.my)/z)};
  }
  moveTo(target,animated=true,ms=660){
    this.anim=null;
    const to=this.contain(target);
    if(animated&&!reduced.matches){
      this.anim={from:{...this.view},to,start:performance.now(),ms};
    }else this.view=to;
    this.request(true);
  }
  fit(x,y,w,h){
    return {x,y,z:Math.min(this.innerW/w,this.innerH/h)};
  }
  seekView(i,animate=true){
    this.offset();this.setPreset(i);
    const [,x,y,w,h]=views[i];
    let goal=this.fit(x,y,w,h);
    if(i===0){
      goal.z=narrow()?Math.max(this.innerW/2060,Math.min(this.innerW/1780,this.innerH/1380)):
        Math.min((this.innerW+this.margins.left*.5)/2730,(this.h-8)/1980);
      goal.x=narrow()?252:40;
      goal.y=narrow()?0:12;
    }
    this.moveTo(goal,animate);
    this.site='';this.spot='';this.unhover();
  }
  setPreset(i){
    this.preset=i;
    $$('#views button').forEach((b,j)=>{b.classList.toggle('active',i===j);b.setAttribute('aria-pressed',i===j)});
  }
  focusSite(site,zoom=true,animate=true){
    this.offset();
    this.setPreset(null);
    this.site=site;this.spot='';
    const [x,y]=sitePoint(site,state.t);
    const local=state.at.posts&&state.layers.territory;
    const fit=local?Math.min(this.innerW/360,this.innerH/250):Math.min(this.innerW/640,this.innerH/447);
    const z=zoom?Math.max(this.view.z,state.scene?fit*sceneFocusScale:fit):this.view.z;
    this.moveTo({x,y:y-18/z,z},animate);
  }
  focusBeat(animate=true){
    this.offset();this.setPreset(null);this.site='';this.spot='';
    const s=state.scene,i=state.beat,focus=s.beats[i];
    const target=sitePoint(focus.site,focus.time);
    const list=[target];
    for(const r of s.marches)if(i>=r.from&&i<=r.to)list.push(...r.points);
    if(state.at.posts&&state.layers.territory){
      for(const {site} of Object.values(state.at.posts))list.push(sitePoint(site,focus.time));
    }
    if(list.length===1&&i)list.push(sitePoint(s.beats[i-1].site,s.beats[i-1].time));
    const xs=list.map(p=>p[0]),ys=list.map(p=>p[1]);
    const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
    const extent=s.extent?.(i)??345;
    const goal=this.fit((xmin+xmax)/2,(ymin+ymax)/2,
       Math.max(extent,(xmax-xmin)*1.27+62),Math.max(extent*.66,(ymax-ymin)*1.32+68));
    goal.z*=sceneFocusScale;
    goal.y-=14/goal.z;
    this.moveTo(goal,animate,1020);
  }
  reset(){
    this.spot='';this.site='';
    if(state.scene)this.focusBeat();
    else this.seekView(0);
  }
  zoom(f,x=this.mx,y=this.my){
    const [wx,wy]=this.world(x,y),z=clamp(this.view.z*f,this.minZ,12);
    this.setPreset(null);
    this.moveTo({x:wx-(x-this.mx)/z,y:wy-(y-this.my)/z,z},false);
  }
  zoneFor(x,y){
    const nearby=this.pins.find(p=>x>=p.hit[0]&&x<=p.hit[2]&&y>=p.hit[1]&&y<=p.hit[3]);
    let key=nearby?.cell;
    if(!key||!state.at.owners[key])key=regionAt(...this.world(x,y));
    return {key:state.at.owners[key]?key:'',site:nearby?.key||''};
  }
  unhover(){
    if(this.hover){this.hover='';this.request()}
    $('#area-tip').hidden=true;
  }
  onHover(x,y){
    const {key,site}=this.zoneFor(x,y);
    if(!key){this.unhover();this.canvas.style.cursor='';return}
    this.canvas.style.cursor='pointer';
    const tip=$('#area-tip');
    if(this.hover!==key||this.nearSite!==site){
      this.hover=key;this.nearSite=site;
      const a=state.at.areas[key];
      const post=state.layers.territory&&state.at.posts?.[key];
      tip.innerHTML=swatch(state.at.owners[key])+powerName(state.at.owners[key],state.t)+' · '+a.name+
        (site?'<small>'+siteName(site,state.t,true)+'</small>':'')+
        (post?colorSwatch(post.color)+post.side+post.name:'');
      this.request();
    }
    tip.hidden=false;
    tip.style.left=clamp(x+14,4,this.w-tip.offsetWidth-6)+'px';
    tip.style.top=(y+tip.offsetHeight+28>=this.h?y-tip.offsetHeight-10:y+17)+'px';
  }
  interactions(){
    const draw=this.canvas;
    const local=e=>{const r=draw.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
    draw.addEventListener('wheel',e=>{
      e.preventDefault();this.unhover();
      this.zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-145,145)*(e.ctrlKey?.012:.0026)),...local(e));
    },{passive:false});
    draw.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      const p=local(e);draw.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId,p);this.origin=p;this.drag=this.pointers.size>1;
      this.anim=null;this.unhover();draw.style.cursor='';draw.classList.add('grab');
    });
    draw.addEventListener('pointermove',e=>{
      const p=local(e),old=this.pointers.get(e.pointerId);
      if(!old){
        if(e.pointerType==='mouse')this.onHover(...p);
        return;
      }
      if(!this.drag&&dist(p,this.origin)<5)return;
      this.drag=true;
      const other=[...this.pointers].find(([id])=>id!==e.pointerId)?.[1];
      this.pointers.set(e.pointerId,p);this.setPreset(null);
      const v=this.view;
      if(other){
        const f=dist(p,other)/Math.max(4,dist(old,other));
        this.zoom(f,...other);
      }else this.moveTo({x:v.x-(p[0]-old[0])/v.z,y:v.y-(p[1]-old[1])/v.z,z:v.z},false);
    });
    const end=e=>{
      if(!this.pointers.delete(e.pointerId))return;
      draw.classList.remove('grab');
      if(this.drag||e.type!=='pointerup'||this.pointers.size)return;
      const [x,y]=local(e);
      const {key,site}=this.zoneFor(x,y);
      if(key){
        this.spot=key;this.site=site;openRegion(key,site);
      }else if(site)openIndex(site);
      else{this.spot='';this.site=''}
      this.request();
    };
    for(const event of ['pointerup','pointercancel','lostpointercapture'])draw.addEventListener(event,end);
    draw.addEventListener('pointerleave',()=>this.unhover());
    draw.addEventListener('dblclick',e=>{if(!$('#panel').open)this.zoom(1.7,...local(e))});
    draw.addEventListener('keydown',e=>{
      let x=0,y=0;
      if(e.key==='+'||e.key==='=')this.zoom(1.35);
      if(e.key==='-')this.zoom(1/1.35);
      if(e.key==='ArrowDown')y=45;
      if(e.key==='ArrowUp')y=-45;
      if(x||y)this.moveTo({...this.view,x:this.view.x+x/this.view.z,y:this.view.y+y/this.view.z},false);
    });
  }
  request(tiles=false){
    if(tiles)this.tilesChanged=true;
    if(!this.frame)this.frame=requestAnimationFrame(t=>this.render(t));
  }
  render(t){
    this.frame=0;
    if(this.anim){
      const {from,to,start,ms}=this.anim,k=clamp((t-start)/ms,0,1);
      const f=smooth(k);
      this.view=this.contain({x:mix(from.x,to.x,f),y:mix(from.y,to.y,f),z:Math.exp(mix(Math.log(from.z),Math.log(to.z),f))});
      this.tilesChanged=true;
      if(k>=1)this.anim=null;else this.request();
    }
    const label=fitCanvas(this.canvas);
    this.ctx=label.c;
    const z=this.view.z;
    if(this.tilesChanged){this.redraw();this.tilesChanged=false}
    this.drawArea();
    this.prepareLayout();
    this.pins=[];
    this.drawBubbles();
    const labels=state.scene&&state.layers.routes?this.drawMarches():null;
    this.cities(true);
    if(labels)this.marchLabels(labels);
    this.kingdoms();
    this.cities(false);
    this.districts();
    this.geonyms();
    this.scale(z);
  }
  toMap(c){
    const [ox,oy]=this.coord(0,0);
    c.translate(ox,oy);c.scale(this.view.z,this.view.z);
  }
  redraw(){
    const {c}=fitCanvas(this.surface),z=this.view.z;
    c.save();this.toMap(c);
    if(this.bg.naturalWidth){
      c.imageSmoothingEnabled=true;c.imageSmoothingQuality=z<.45?'high':'medium';
      c.drawImage(this.bg,-4000,-2600,8000,5200);
    }
    const {at,layers}=state,posts=layers.territory&&at.posts;
    if(layers.territory&&layers.neighbors){
      for(const p of at.fringe){
        const path=outer.get(p);
        wash(c,ink(p[2]),.43,path);
        trace(c,path,'#fff2d6bf',2.2/z);
        trace(c,path,ink(p[2])+'cc',1.2/z);
      }
    }
    if(layers.territory){
      for(const group of at.active){
        const backdrop=posts&&group.id==='西晋';
        const path=union(backdrop?group.ids.filter(k=>!posts[k]):group.ids);
        if(group.id==='隋'&&group.ids.includes('海西')){
          for(const k of ['海西','河源'])wash(c,'#fff6d5',.25,pointPaths[k]);
        }
        c.globalCompositeOperation='multiply';
        wash(c,group.color,backdrop?.11:.23,path);
        c.globalCompositeOperation='source-over';
        wash(c,group.color,backdrop?.2:group.id==='南中诸部'?.35:.42,path);
      }
      if(posts)for(const [k,post] of Object.entries(posts)){
        c.globalCompositeOperation='multiply';
        wash(c,post.color,.24,pointPaths[k]);
        c.globalCompositeOperation='source-over';
        wash(c,post.color,.56,pointPaths[k]);
      }
    }
    if(layers.rivers){
      const width=clamp(Math.sqrt(z)*1.89,.95,3.6);
      waterways.forEach((p,i)=>{
        if(i===2&&z<.33)return;
        const w=width*[1.55,.88,.47][i];
        if(!i)trace(c,p,'#efd9bca8',(w+.8)/z);
        trace(c,p,['#337380f0','#43797ec2','#50797988'][i],w/z);
      });
    }
    const front=new Path2D(),inner=new Path2D(),borderColors=new Map();
    const camps=posts?new Path2D():null;
    for(const [a,b,path] of frontiers){
      const one=at.owners[a],two=at.owners[b];
      if(one!==two&&(one||two)){
        if(layers.territory){
          front.addPath(path);
          const key=one&&two?'shared':one||two;
          if(!borderColors.has(key))borderColors.set(key,new Path2D());
          borderColors.get(key).addPath(path);
        }else if(layers.divisions)inner.addPath(path);
      }else if(posts&&posts[a]?.side!==posts[b]?.side)camps.addPath(path);
      else if(one&&layers.divisions&&at.areas[a]?.key!==at.areas[b]?.key)inner.addPath(path);
    }
    if(layers.divisions){
      const weight=clamp(.9+.2*z,.9,1.65);
      trace(c,inner,'#5b38287a',(weight+1.17)/z);
      trace(c,inner,'#f8e8b9e6',weight/z);
    }
    if(camps){
      trace(c,camps,'#fff0ce',2.55/z);
      trace(c,camps,'#67432ee0',1.25/z,[4/z,3/z]);
    }
    if(layers.territory){
      const w=clamp(1.08+z*.46,1.22,2.2);
      trace(c,front,'#4a291a86',(w+2.15)/z);
      trace(c,front,'#fff1c7',(w+1.44)/z);
      for(const [p,path] of borderColors)trace(c,path,p==='shared'?'#583829':ink(p),w/z);
    }
    c.restore();
  }
  drawArea(){
    const key=this.hover||this.spot;
    if(!key||!state.at.areas[key])return;
    const c=this.ctx,z=this.view.z,district=state.at.districts.get(state.at.areas[key].key);
    const posts=state.layers.territory&&state.at.posts;
    let ids=[key];
    if(state.layers.divisions&&!posts?.[key])ids=posts?district.ids.filter(k=>!posts[k]):district.ids;
    c.save();this.toMap(c);
    wash(c,'#fff6c3',.23,union(ids));
    const boundary=new Path2D();
    for(const [a,b,edge] of frontiers)if(ids.includes(a)!==ids.includes(b))boundary.addPath(edge);
    trace(c,boundary,'#593516aa',3.4/z);trace(c,boundary,'#fff6c8',1.9/z);
    c.restore();
  }
  prepareLayout(){
    const ref=this.host.getBoundingClientRect();
    this.boxes=['#card','#views','#field-sketch','#factions','#compass','#zoom','#key','#scale'].map($).filter(el=>el.offsetWidth).map(e=>withRect(e,ref,4));
    this.locked=this.boxes.slice();
  }
  fits(box,gap=2,blocks=this.boxes){
    return box[0]>3&&box[2]<this.w-3&&box[1]>3&&box[3]<this.h-3&&!blocks.some(b=>overlaps(b,box,gap));
  }
  visible(x,y,buffer=0){
    return x>=-buffer&&x<=this.w+buffer&&y>=-buffer&&y<=this.h+buffer;
  }
  place(x,y,w,h,dirs,gap=2,clip=this.boxes){
    for(const [dx,dy] of dirs){
      const box=boxAt(x+dx,y+dy,w,h);
      if(this.fits(box,gap,clip)){
        this.boxes.push(box);
        return box;
      }
    }
    return null;
  }
  drawBubbles(){
    const c=this.ctx,scene=state.scene,ev=visibleEvents();
    const live=new Set();
    const protectedPins=[...this.capitals().keys(),...ev.map(e=>e.site)]
      .map(k=>boxAt(...this.screen(k),20,20));
    if(scene&&state.layers.routes)this.boxes.push(...protectedPins);
    if(!state.layers.bubbles||scene)this.markers.replaceChildren();
    for(const e of ev){
      const [x,y]=this.screen(e.site);
      if(!this.visible(x,y))continue;
      const selected=e===activeEvent(),cell=F.sites[e.site][3],power=state.at.owners[cell];
      const post=state.layers.territory&&state.at.posts?.[cell];
      const paint=post?post.color:power?ink(power):'#993a23';
      const blocked=this.locked.some(b=>overlaps(boxAt(x,y,5,5),b));
      if(blocked)continue;
      if(state.layers.bubbles&&!scene){
        const key='e'+e.id;
        let node=this.markers.querySelector('[data-pin="'+key+'"]');
        if(!node){
          node=document.createElement('button');
          node.className='event-tag';node.dataset.pin=key;
          node.innerHTML='<small>'+siteName(e.site,e.time,true)+'<i></i>'+dateOf(e)+icon('right')+'</small><span>'+e.title+'</span>';
          node.title=e.body;
          node.onclick=()=>selectEvent(e.id,true);
          this.markers.appendChild(node);
        }
        node.style.setProperty('--tint',paint);
        const w=node.offsetWidth,h=node.offsetHeight;
        const margin=narrow()?15:26,dx=w/2+margin,dy=h/2+margin;
        const dirs=[[dx,-dy],[dx,dy],[-dx,-dy],[-dx,dy],[0,-dy-10],[0,dy+10],[dx,0],[-dx,0],[dx+12,-dy-54],[-dx-12,-dy-54]];
        const box=this.place(x,y,w,h,dirs,6,this.boxes.concat(protectedPins));
        if(box){
          node.style.left=Math.round(box[0])+'px';node.style.top=Math.round(box[1])+'px';
          node.classList.toggle('past',!selected);
          live.add(key);
          const point=[clamp(x,box[0]+12,box[2]-12),clamp(y,box[1]+5,box[3]-5)];
          line(c,[[x,y],point],'#fff1c9',3.2);line(c,[[x,y],point],paint,1.6);
        }
      }
      if(state.layers.bubbles||scene){
        dot(c,x,y,selected?10:7,'#fff3cd9a',paint,2.3);
        dot(c,x,y,selected?8:5.5,null,'#fff5d7',1.4);
        dot(c,x,y,4.3,paint,'#fff1cc',1.6);
      }
    }
    for(const child of [...this.markers.children])if(!live.has(child.dataset.pin))child.remove();
    if(this.site){
      const [x,y]=this.screen(this.site);
      dot(c,x,y,12,'#fff0c238','#6e3824',1.6);
      dot(c,x,y,10,null,'#fff6d6',1.6);
    }
  }
  capitals(){
    const seats=new Map();
    for(const g of state.at.active){
      if(g.seat&&!seats.has(g.seat))seats.set(g.seat,g);
    }
    if(state.layers.neighbors)for(const p of state.at.fringe){
      const g=court(p[2],state.t);
      if(g.seat&&!seats.has(g.seat))seats.set(g.seat,g);
    }
    return seats;
  }
  cities(priority){
    const c=this.ctx,z=this.view.z,at=state.at;
    const seats=this.capitals(),event=activeEvent();
    const palace=event.site==='玄武门'&&dist(this.screen('玄武门'),this.screen('长安'))<22;
    const special=new Set([this.site,...visibleEvents().map(e=>e.site)].filter(Boolean));
    const posts=state.layers.territory&&at.posts;
    if(posts&&state.layers.cities)for(const post of Object.values(posts))special.add(post.site);
    const keys=priority?[...new Set([...special,...seats.keys()])]:Object.keys(F.sites).filter(k=>!special.has(k)&&!seats.has(k));
    if(!priority&&!state.layers.cities)return;
    const minDetail=narrow()?.26:.34;
    const level=z<minDetail?1:z<.68?2:3;
    if(!priority)keys.sort((a,b)=>F.sites[a][2]-F.sites[b][2]);
    for(const key of keys){
      const meta=F.sites[key],cell=meta[3];
      if(!priority&&(meta[2]>level||!meta[2]))continue;
      if(!state.layers.cities&&!special.has(key))continue;
      if(cell==='-'&&!state.layers.neighbors&&!special.has(key))continue;
      if(palace&&key==='长安')continue;
      const name=palace&&key==='玄武门'?'长安 · 玄武门':siteName(key,state.t,special.has(key));if(!name)continue;
      const [x,y]=this.screen(key);
      if(!this.visible(x,y,5))continue;
      const seat=seats.get(key),main=seat&&(seat.ids?.length>4||at.primary.includes(seat));
      const active=key===event.site&&visibleEvents().length;
      let fs=(seat?(main?18:15):special.has(key)?15:meta[2]===1?14:13)+(z>1?1:0);
      if(narrow()||this.w<970)fs-=2;
      const post=posts?.[cell]?.site===key?posts[cell]:null;
      const isFlag=!!seat,mark=isFlag?(main?8:6.3):post?5:meta[2]===1?3.3:2.6;
      const pin=boxAt(x,y,mark*2+3,mark*2+3);
      if(!priority&&this.boxes.some(b=>overlaps(b,pin,1.8)))continue;
      font(c,'song',fs,!!seat||!!post);
      const tag=post&&state.layers.powers?post.side:'';
      const w=Math.ceil(Math.max(c.measureText(name).width,tag.length*(fs-2)))+3,h=tag?fs*2+3:fs+2;
      const pad=active?14:priority&&state.scene&&state.layers.routes?12:mark+3;
      const dx=w/2+pad,dy=h/2+pad;
      const dirs=[[dx,0],[-dx,0],[0,dy],[0,-dy],[dx*.91,-dy*.96],[-dx*.91,dy*.96],[dx*.91,dy*.96],[-dx*.91,-dy*.96]];
      if(active)dirs.unshift([-dx,0],[0,dy]);
      const label=this.place(x,y,w,h,dirs,priority?1:2);
      if(!label&&!priority)continue;
      if(isFlag){
        const color=post?.color||seat.color;
        dot(c,x,y,mark,color,'#fff4d1',1.55);
        c.fillStyle='#fff2b8';c.beginPath();
        for(let i=0;i<10;i++){
          const a=i*Math.PI/5-Math.PI/2,r=mark*(i%2?.36:.8);
          c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);
        }
        c.closePath();c.fill();
      }else if(!active||!state.layers.bubbles){
        dot(c,x,y,mark,post?.color||'#442f1e','#fff6de',1.6);
      }
      if(label){
        const cx=label[0]+w/2;
        lettering(c,name,cx,label[1]+fs/2+1.45,isFlag?'#432016':'#3c2c1c','#fff5dfe6',isFlag?3.3:2.9);
        if(tag){
          font(c,'song',fs-2,true);
          lettering(c,tag,cx,label[1]+fs*1.5+2,dark(post.color,.72),'#fff4d8',3);
        }
      }
      this.boxes.push(pin);
      this.pins.push({key,cell,hit:boxAt(x,y,Math.max(17,mark*2+4),Math.max(17,mark*2+4))});
      if(label)this.pins.push({key,cell,hit:label});
    }
  }
  centers(ids){
    const parts=ids.map(k=>F.cells[k]);
    const area=parts.reduce((n,p)=>n+p[2],0);
    const center=[0,1].map(axis=>parts.reduce((n,p)=>n+p[axis]*p[2],0)/area);
    const choices=parts.map(([x,y,size])=>{
      const [dx,dy]=this.coord(x,y);
      return {x,y,size,penalty:dist([x,y],center)-Math.sqrt(size)*.32+(this.visible(dx,dy)?0:2000)};
    }).sort((a,b)=>a.penalty-b.penalty);
    if(ids.includes(regionAt(...center)))choices.unshift({x:center[0],y:center[1]});
    return choices;
  }
  tag(str,x,y,fs,kind,area,color,spacing=0,territory=null){
    const c=this.ctx,brush=kind==='realm';
    font(c,brush?'brush':'song',fs);
    const w=c.measureText(str).width+spacing*str.length,h=fs*1.1;
    const reach=Math.min(Math.sqrt(area)*this.view.z*.25,fs*1.5);
    const dirs=[[0,0],[0,-reach],[0,reach],[reach,0],[-reach,0],[-reach,-reach],[reach,reach],[reach,-reach],[-reach,reach]];
    const options=territory?dirs.filter(([dx,dy])=>measurePath.isPointInPath(territory,...this.world(x+dx,y+dy))):dirs;
    const label=this.place(x,y,w+3,h,options,brush?3:1.6);
    if(!label)return false;
    const a=(label[0]+label[2])/2,b=(label[1]+label[3])/2;
    lettering(c,str,a,b,color,brush?'#fff2d8d9':'#fff5d5c9',brush?Math.max(2.4,fs*.098):2.25,spacing);
    return true;
  }
  kingdoms(){
    if(!state.layers.powers)return;
    const z=this.view.z;
    const done=new Set();
    for(const g of state.at.active){
      const km=Math.sqrt(g.size)*z;
      if(km<41&&g.ids.length<3)continue;
      const name=powerName(g.id,state.t);
      let fs=clamp(km*.092,18,49);
      if(z>.68)fs=clamp(fs*.82,17,35);
      if(narrow())fs=clamp(fs*.86,15,32);
      if(name.length>3)fs=Math.min(fs,24);
      const large=km>206;
      const space=large&&name.length<4?fs*.4:large&&name.length<5?fs*.14:fs*.045;
      let choices=this.centers(g.ids);
      if(!state.scene&&z<.7&&g.ids.length>94)choices.unshift({x:35,y:45});
      for(const {x,y} of choices){
        const [a,b]=this.coord(x,y);
        if(!this.visible(a,b))continue;
        if(this.tag(name,a,b,fs,'realm',g.size,dark(g.color),space,union(g.ids))){
          done.add(g.id);break;
        }
      }
    }
    if(state.layers.neighbors)for(const p of state.at.fringe){
      const id=p[2];if(done.has(id))continue;
      const [x,y]=this.coord(p[3],p[4]);
      const a=clamp(x,56,this.w-56),b=clamp(y,42,this.h-34);
      if(!this.visible(x,y)&&!measurePath.isPointInPath(outer.get(p),...this.world(a,b)))continue;
      const fs=clamp(Math.sqrt(p[5])*z*.09,16,27);
      if(this.tag(id,a,b,fs,'realm',p[5],dark(ink(id)),2,outer.get(p)))done.add(id);
    }
  }
  districts(){
    if(!state.layers.divisions||!state.layers.districtNames)return;
    const z=this.view.z,small=narrow();
    const items=[...state.at.districts.values()];
    if(z<.205)return;
    for(const d of items){
      const area=d.ids.reduce((n,k)=>n+F.cells[k][2],0);
      if(Math.sqrt(area)*z<(small?74:60)||d.name===d.owner)continue;
      if(d.kind==='地域'&&(z<.38||this.pins.some(p=>d.ids.includes(p.cell)&&siteName(p.key,state.t)===d.name)))continue;
      const size=clamp((small?10:12)+z*2,12,16);
      for(const {x,y} of this.centers(d.ids)){
        const [u,v]=this.coord(x,y);
        if(this.visible(u,v)&&this.tag(d.name,u,v,size,'district',area,'#51331ee8',1.15,union(d.ids)))break;
      }
    }
  }
  geonyms(){
    const data=[
      ['东 海',1488,391,'sea'],['黄 海',1251,-121,'sea'],['渤 海',879,-653,'sea'],['南 海',618,1482,'sea'],
      ['秦 岭',-83,-13],['阴 山',35,-944],['南 岭',389,831],['大 漠',-830,-1226],['青 藏 高 原',-1476,154],
      ['祁 连 山',-947,-568],['天 山',-2392,-1416],['塔 里 木 盆 地',-2320,-826],
      ['长 江',517,281,'river'],['黄 河',463,-373,'river'],['渭 水',-128,-171,'river'],['淮 水',666,-1,'river'],['汉 水',236,184,'river']
    ];
    for(const [name,a,b,kind] of data){
      if(kind==='river'&&(!state.layers.rivers||this.view.z<.53))continue;
      const [x,y]=this.coord(a,b);
      if(!this.visible(x,y))continue;
      const c=this.ctx,s=kind==='river'?13:kind==='sea'?21:15;
      font(c,'song',s);
      const box=boxAt(x,y,c.measureText(name).width+16,s+6);
      if(!this.fits(box,3))continue;
      this.boxes.push(box);
      lettering(c,name,x,y,kind?'#214f5ac9':'#60462cc4',kind?'#e7efdfa3':'#fff5d8a0',1.7,2);
    }
  }
  scale(z){
    const km=[1000,500,300,200,100,50,30,20,10,5,2,1].find(v=>v*z<=(narrow()?74:105))||1;
    const el=$('#scale');
    el.style.width=km*z+'px';
    if(this.scaleKm!==km){el.innerHTML='<span>'+km+' 公里</span>';this.scaleKm=km}
  }
  drawMarches(){
    const c=this.ctx,s=state.scene,i=state.beat;
    const flags=[],labels=[];
    for(const r of s.marches){
      if(i<r.from)continue;
      const done=i>=r.to;
      const fraction=clamp((i-r.from+state.progress)/(r.to-r.from),0,1);
      const pts=r.points.map(p=>this.coord(...p));
      const end=pathFraction(pts,fraction);
      const track=[...pts.slice(0,end.i+1),end.loc];
      const tone=dark(r.color,r.side?.86:.76);
      const archived=r.side&&i>r.to;
      c.save();
      if(!done){
        line(c,pts,'#fff1d7c9',3.2);
        line(c,pts,r.side?r.color+'e6':tone+'a8',r.side?2.15:1.7,[5,5]);
      }
      c.globalAlpha=archived?.4:done?.79:1;
      if(fraction>.005){
        line(c,track,'#fff6ce',done?4.2:5.2);
        line(c,track,tone,done?2.1:3.1);
      }
      const len=pts.slice(1).reduce((m,p,k)=>m+dist(p,pts[k]),0);
      const n=clamp(Math.round(len/132),1,10);
      for(let a=1;a<=n;a++){
        const at=a/(n+1);
        if(len<24||(!done&&Math.abs(at-fraction)*len<22))continue;
        const {loc,angle}=pathFraction(pts,at);
        if(!this.visible(...loc,18))continue;
        c.save();
        c.translate(...loc);c.rotate(angle);
        line(c,[[-5,-4],[1,0],[-5,4]],'#fff3d5',5);
        line(c,[[-5,-4],[1,0],[-5,4]],tone,2.3);
        c.restore();
      }
      dot(c,...pts[0],3.6,tone,'#fff7d8',1.6);
      if(done)dot(c,...end.loc,4.5,'#fff4cc',tone,2);
      c.restore();
      // 洛阳附近多次交战，旧路线保留箭头，历次将领与年月可查「全部节点」。
      if(archived)continue;
      if(!done&&this.visible(...end.loc,42))flags.push({r,loc:end.loc});
      const labelPt=pathFraction(pts,done?.5:Math.max(.21,fraction*.6));
      const from=s.beats[r.from],to=s.beats[r.to];
      const whenText=yearOf(from.time)!==yearOf(to.time)?yearOf(from.time)+'–'+yearOf(to.time)+'年':
        when(from.time)+(from.time===to.time?'':'至'+asMonth(to.time));
      labels.push({r,tone,done,x:labelPt.loc[0],y:labelPt.loc[1],whenText,points:pts});
    }
    for(const {r,loc} of flags){
      const [x,y]=loc,sz=narrow()?.8:1;
      const offsets=[[0,-29*sz],[0,-46*sz],[-26*sz,-21*sz],[26*sz,-21*sz],[0,30*sz]];
      const locBox=this.place(x,y,34*sz,43*sz,offsets,1);
      if(!locBox)continue;
      const fx=locBox[0]+17*sz,fy=locBox[3];
      if(dist([fx,fy],loc)>11){
        line(c,[[fx,fy-9*sz],[x,y]],'#fff4d9',3);
        line(c,[[fx,fy-9*sz],[x,y]],dark(r.color),1.6);
      }
      this.standard(fx,fy,r,sz);
      dot(c,x,y,3.1,dark(r.color),'#fff2c4',1.7);
    }
    return labels;
  }
  marchLabels(labels){
    const c=this.ctx;
    // Keep all tracks and arrows. Reserve small screens for active and recent forces.
    let pastLabels=0;
    for(const {r,tone,done,x,y,whenText,points} of labels.sort((a,b)=>a.done-b.done||b.r.to-a.r.to)){
      if(done&&narrow()&&pastLabels>=2)continue;
      const text=r.name,fs=narrow()?11:13;
      font(c,'song',fs);
      const w=Math.max(c.measureText(text).width+7,c.measureText(whenText).width+2,64),h=fs*2+2;
      const offsets=[[0,-24],[0,24],[-w*.43,-33],[w*.43,33],[w*.43,-35],[-w*.43,34],[0,-54],[0,54]];
      let box=this.place(x,y,w,h,offsets,3);
      for(const p of points)if(!box&&this.visible(...p))box=this.place(...p,w,h,offsets.slice(0,4),3);
      if(!box)continue;
      if(done)pastLabels++;
      const u=box[0]+w/2,v=box[1]+h/2;
      c.save();c.globalAlpha=done?.91:1;
      lettering(c,text,u,v-fs*.51,tone,'#fff7dd',3.5);
      font(c,'song',fs-1);
      lettering(c,whenText,u,v+fs*.63,'#543a22','#fff4d3',3);
      c.restore();
    }
  }
  standard(x,y,r,s){
    const c=this.ctx;
    // All standards are drawn in screen coordinates. Only the route chevrons rotate.
    c.save();c.translate(x,y);c.scale(s,s);
    const fill=r.color,edge=dark(fill,.54);
    c.shadowColor='#28160980';c.shadowBlur=3;c.shadowOffsetY=2;
    line(c,[[0,-2],[0,-40]],'#5c3416',3.4);
    line(c,[[-.35,-2],[-.35,-40]],'#e9bf73',1.4);
    const cloth=new Path2D('M-14 -34H14L13 -10 0 -5 -13 -10Z');
    const silk=c.createLinearGradient(-14,0,14,0);
    silk.addColorStop(0,edge);silk.addColorStop(.19,fill);
    silk.addColorStop(.49,dark(fill,.88));silk.addColorStop(.75,fill);silk.addColorStop(1,edge);
    c.fillStyle=silk;c.fill(cloth);c.shadowBlur=0;c.shadowOffsetY=0;
    trace(c,cloth,'#562f14',2.6);trace(c,cloth,'#ffe8aa',1.35);
    line(c,[[-11.5,-32],[-11,-12],[0,-8],[11,-12],[11.5,-32]],'#efcc7c',.9);
    for(const sign of [-1,1]){
      line(c,[[sign*13,-33],[sign*15,-27],[sign*16,-21],[sign*16,-16]],'#9a5620',1.75);
      line(c,[[sign*15,-26],[sign*16,-19]],'#f1cd78',.85);
      dot(c,sign*15,-29,1.4,'#ffdf88','#7b421b',.65);
    }
    line(c,[[-16,-35],[16,-35]],'#643816',3.8);line(c,[[-16,-35],[16,-35]],'#ffd78d',1.85);
    for(const n of [-17,-10,-6,6,10,17])dot(c,n,-35,1.65,'#fff1ae','#682f12',.85);
    const finial=new Path2D('M0 -45L3.1 -40L0 -36L-3.1 -40Z');
    c.fillStyle='#ffd168';c.fill(finial);trace(c,finial,'#6f421a',1);
    line(c,[[0,-43],[0,-39]],'#fff8be',1);
    font(c,'brush',19);
    lettering(c,r.sign,0,-21,'#ffe7a0',edge,1.2);
    c.restore();
  }
}
function dark(color,factor=.61){
  return '#'+[1,3,5].map(offset=>Math.round(parseInt(color.slice(offset,offset+2),16)*factor).toString(16).padStart(2,'0')).join('');
}
