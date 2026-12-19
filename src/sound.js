// Times are positions in the original recordings. Beat numbers match the links
// in the atlas. The map can change speed without changing the pitch of a song.
function passage(song,options={}){
  const track=F.music[song];
  return {song,...track,beat:1,loop:track.start,fade:3.2,...options};
}
const themes=Object.keys(F.music).filter(key=>F.music[key].file.startsWith('LoopTheme/'))
  .map(key=>passage(key,{theme:true,fade:5}));
const sceneMusic={
  bawang:[passage('beijia')],
  yongjia:[passage('beijia',{start:190,carry:true})],
  zuti:[
    passage('han',{end:100}),
    passage('cello',{beat:10,end:36,lufs:-24}) // 建康另派统帅
  ],
  huanwen:[
    passage('spring'),
    passage('cello',{beat:11,start:32,loop:32,end:80,lufs:-23.5}) // 五百人留下守城
  ],
  feishui:[passage('steppe')],
  houqin:[passage('guangfu',{loop:20,lufs:-10.5})],
  guanzhong:[passage('han',{start:105,loop:39})],
  guabu:[
    passage('han',{start:38,loop:38,end:102}),
    passage('cello',{beat:4,start:119,loop:98,end:182,lufs:-19}), // 滑台溃退
    passage('cello',{beat:12,start:312,loop:312,lufs:-26}) // 魏军北撤，六州残破
  ],
  // Matching phrases 59.975 s apart. Repeat only while 六镇兵反 is in progress.
  luoyang:[passage('chile',{loop:42.3,end:106.575,fade:4.3})],
  yubi:[
    passage('chile',{start:111.5,loop:60.575,fade:4.3,carry:true}),
    passage('chile',{beat:10,start:179.5,fade:3}) // 高欢和歌
  ],
  jinyang:[passage('xian')],
  xuanwu:[passage('xian',{start:178,carry:true})]
};
function sceneScore(scene,beat){
  return sceneMusic[scene.key].findLast(part=>part.beat<=beat+1);
}
function bridgeScore(scene,next,seconds){
  const last=sceneMusic[scene.key].at(-1),first=sceneMusic[next.key][0];
  if(first.carry)return first;
  // A fleeting return to the main timeline should not insert a third song.
  return seconds<5?last:null;
}

// A local Blob keeps musical seeking reliable on
// simple servers without byte ranges. The offline edition needs no requests.
async function recording(part,signal){
  if(!document.body.hasAttribute('data-offline')){
    const response=await fetch('assets/music/'+part.file+'.m4a',{signal});
    if(!response.ok)throw new Error(part.title+' · HTTP '+response.status);
    return response.blob();
  }
  if(document.readyState==='loading'){
    await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
    signal.throwIfAborted();
  }
  const encoded=document.getElementById('music-'+part.song).textContent;
  let bytes;
  if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(encoded);
  else{
    const raw=atob(encoded);
    bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  }
  return new Blob([bytes],{type:'audio/mp4'});
}
class Soundtrack {
  constructor(changed){
    this.changed=changed;
    this.enabled=true;
    this.playing=false;
    this.theme=themes[0];
    this.cue=this.theme;
    this.revision=0;
    this.clips=new Map();
  }
  clip(part){
    if(!this.clips.has(part.song)){
      const request=new AbortController();
      this.clips.set(part.song,{request,ready:recording(part,request.signal)});
    }
    return this.clips.get(part.song).ready;
  }
  // Keep only the current cue, its next change and the bookmarked theme.
  releaseExcept(...songs){
    for(const [key,clip] of this.clips)if(!songs.includes(key)){
      clip.request.abort();
      this.clips.delete(key);
    }
  }
  prepare(part){
    if(!part||this.localFiles||document.body.hasAttribute('data-offline')||this.clips.has(part.song))return;
    const ready=this.clip(part);
    ready.catch(error=>{
      if(this.clips.get(part.song)?.ready!==ready)return;
      // Retry on actual demand without interrupting the current recording.
      this.clips.delete(part.song);
      console.warn('未能提前载入配乐',part.title,error);
    });
  }
  deck(){
    const audio=new Audio();
    audio.ontimeupdate=audio.onended=()=>this.advance(audio);
    if(this.localFiles){audio.volume=0;return {audio}}
    const gain=this.ac.createGain();
    this.ac.createMediaElementSource(audio).connect(gain).connect(this.meter);
    gain.gain.value=0;
    return {audio,gain:gain.gain};
  }
  select(scene,beat,bridge){
    const cue=scene?sceneScore(scene,beat):bridge||this.theme;
    const quiet=!!bridge;
    if(this.cue===cue&&this.quiet===quiet)return;
    this.upcoming=scene&&sceneMusic[scene.key].find(part=>part.beat>beat+1);
    this.cue=cue;this.quiet=quiet;
    if(this.held?.part!==cue)this.held=null;
    if(this.playing&&this.enabled)this.play();
  }
  // The listener's preference is independent of the timeline's play state.
  setPlaying(playing){
    if(this.playing===playing)return;
    this.playing=playing;
    if(this.enabled)this.sync();
  }
  setEnabled(enabled){
    if(this.enabled===enabled)return;
    this.enabled=enabled;
    this.sync();
  }
  sync(){
    if(!this.playing||!this.enabled){this.stop();return}
    try{
      if(!this.ac){
        this.localFiles=location.protocol==='file:'&&!document.body.hasAttribute('data-offline');
        this.ac=new AudioContext();
        if(!this.localFiles){
          this.meter=this.ac.createAnalyser();
          this.meter.fftSize=1024;
          this.meter.maxDecibels=-20;
          this.meter.connect(this.ac.destination);
        }
        this.decks=[this.deck(),this.deck()];
      }
      this.ac.resume().catch(error=>{if(this.playing&&this.enabled)this.fail(error)});
      this.changed(null);
      this.play();
    }catch(error){this.fail(error)}
  }
  stop(){
    // Invalidate both pending loads and a play() promise already in flight.
    this.revision++;this.loading=false;
    if(this.live){
      const {part,audio}=this.live;
      this.held={part,at:audio.currentTime};
      if(part.theme)this.bookmark=audio.currentTime;
    }
    if(this.enabled)this.releaseExcept(this.held?.part.song,this.bookmark!=null?this.theme.song:null);
    else this.releaseExcept();
    for(const deck of this.decks||[])this.retire(deck,0);
    this.live=null;
    if(this.ac)this.ac.suspend();
    this.changed(null);
  }
  fail(error){
    this.enabled=false;
    this.stop();
    console.error('配乐播放失败',error);
    notify('当前浏览器无法播放配乐');
  }
  fade(deck,value,seconds){
    // Opening the source tree via file:// cannot route sibling media files
    // through a Web Audio graph. Use the element's own volume in that case.
    if(this.localFiles){
      cancelAnimationFrame(deck.fader);
      const start=performance.now(),volume=deck.audio.volume;
      const ramp=now=>{
        const f=clamp((now-start)/(1000*seconds),0,1);
        deck.audio.volume=Math.min(1,Math.hypot(volume*Math.cos(f*Math.PI/2),value*Math.sin(f*Math.PI/2)));
        if(f<1)deck.fader=requestAnimationFrame(ramp);
      };
      if(seconds)ramp(start);
      else deck.audio.volume=value;
      return;
    }
    const gain=deck.gain,t=this.ac.currentTime,initial=gain.value;
    gain.cancelScheduledValues(t);
    if(!seconds){gain.setValueAtTime(value,t);return}
    gain.setValueAtTime(initial,t);
    // Equal power, sampled as short ramps so a new seek can interrupt a fade.
    for(let i=1;i<=16;i++){
      const angle=i*Math.PI/32;
      gain.linearRampToValueAtTime(Math.hypot(initial*Math.cos(angle),value*Math.sin(angle)),t+seconds*i/16);
    }
  }
  retire(deck,seconds){
    clearTimeout(deck.release);
    this.fade(deck,0,seconds);
    const release=()=>{
      deck.audio.pause();
      if(deck.url)URL.revokeObjectURL(deck.url);
      deck.url=null;
      deck.audio.removeAttribute('src');deck.audio.load();
    };
    if(seconds)deck.release=setTimeout(release,seconds*1000+30);
    else release();
  }
  async play(loopAt){
    const rev=++this.revision,part=this.cue,old=this.live;
    this.releaseExcept(part.song,this.theme.song,this.upcoming?.song);
    const level=10**((-24-part.lufs)/20)*(this.quiet ? .62 : 1);
    const position=old?.audio.currentTime;
    const linked=part.carry&&old?.part.song===part.song&&old.part.beat===1;
    const atCoda=part===sceneMusic.yubi[1]&&old?.part.song==='chile'&&position>=176&&position<185;
    if(loopAt==null&&old&&(old.part===part||linked||atCoda)){
      if(this.loading)this.retire(this.decks.find(deck=>deck!==old),.1);
      this.loading=false;
      old.part=part;
      this.fade(old,level,2.6);
      return;
    }
    this.loading=true;
    try{
      const blob=this.localFiles?null:await this.clip(part);
      if(rev!==this.revision)return;
      const next=this.decks.find(deck=>deck!==old);
      clearTimeout(next.release);
      const {audio}=next;
      audio.pause();
      if(next.url)URL.revokeObjectURL(next.url);
      this.fade(next,0,0);
      next.url=blob?URL.createObjectURL(blob):null;
      audio.src=next.url||'assets/music/'+part.file+'.m4a';
      const same=this.held?.part===part;
      const start=part.theme&&this.bookmark!=null&&this.bookmark<part.end-part.fade?this.bookmark:part.start;
      audio.currentTime=loopAt??(same?this.held.at:start);
      await audio.play();
      if(rev!==this.revision)return;
      if(old?.part.theme&&!part.theme)this.bookmark=old.audio.currentTime;
      if(part.theme)this.bookmark=null;
      this.held=null;
      next.part=part;next.prepared=false;this.live=next;this.loading=false;
      this.fade(next,level,old ? part.fade : same ? .16 : 1.1);
      if(old)this.retire(old,part.fade);
      this.changed(part.title);
      this.prepare(this.upcoming);
    }catch(error){
      if(rev===this.revision)this.fail(error);
    }
  }
  advance(audio){
    if(!this.playing||!this.enabled||this.loading||this.live?.audio!==audio)return;
    const part=this.cue,overrun=audio.currentTime-(part.end-part.fade);
    if(part.theme&&overrun>=-20&&!this.live.prepared){
      this.live.prepared=true;
      this.prepare(themes[(themes.indexOf(part)+1)%themes.length]);
    }
    if(overrun<0&&!audio.ended)return;
    if(part.theme){
      this.theme=themes[(themes.indexOf(part)+1)%themes.length];
      this.cue=this.theme;
      this.play();
    }else{
      // timeupdate is quantized. Compensate for it at the musical join.
      this.play(part.loop+Math.max(0,overrun));
    }
  }
}
