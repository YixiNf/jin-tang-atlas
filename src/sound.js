// Original pentatonic phrases, rendered locally, only after a gesture.
class Soundtrack {
  constructor(){
    this.enabled=false;
    this.key=0;
    this.melodies=[
      [5,7,8,7,5,3,4,2,3,5,7,6,5,3,2,0],
      [7,8,10,7,6,5,6,3,5,3,5,6,7,5,3,2],
      [2,5,5,7,5,4,2,0,3,4,5,7,8,7,5,2],
      [5,6,8,9,10,8,7,5,6,5,3,2,4,2,1,0]
    ];
  }
  async toggle(){
    if(!this.ac) {
      const c=this.ac=new AudioContext();
      this.output=c.createGain();
      this.output.gain.value=0;
      this.output.connect(c.destination);
      const delay=c.createDelay(),tail=c.createGain(),low=c.createBiquadFilter();
      delay.delayTime.value=.39;tail.gain.value=.22;low.frequency.value=1750;
      delay.connect(low);low.connect(tail);tail.connect(delay);tail.connect(this.output);
      this.echo=delay;
    }
    const c=this.ac;
    if(c.state!=='running')await c.resume();
    this.enabled=!this.enabled;
    clearTimeout(this.stopHandle);
    this.output.gain.setTargetAtTime(this.enabled?.32:0,c.currentTime,.22);
    if(this.enabled){
      this.begin();
      this.timer=setInterval(()=>this.plan(),150);
    }else{
      clearInterval(this.timer);
      this.stopHandle=setTimeout(()=>{if(!this.enabled)c.suspend()},1600);
    }
    return this.enabled;
  }
  select(key){
    if(key===this.key)return;
    this.key=key;
    if(this.enabled)this.begin();
  }
  begin(){
    const c=this.ac,t=c.currentTime;
    if(this.lane){
      const old=this.lane;
      old.gain.setTargetAtTime(0,t,.5);
      setTimeout(()=>old.disconnect(),4200);
    }
    const lane=this.lane=c.createGain();
    lane.gain.value=0;lane.gain.setTargetAtTime(1,t,.42);
    lane.connect(this.output);lane.connect(this.echo);
    this.step=0;this.time=t+.04;
    this.plan();
  }
  tone(t,hz,vol,duration,attack=.006,slide=0){
    const c=this.ac,osc=c.createOscillator(),env=c.createGain();
    osc.frequency.value=hz;
    if(slide){
      osc.frequency.setValueAtTime(hz+slide,t);
      osc.frequency.exponentialRampToValueAtTime(hz,t+attack+.19);
    }
    osc.connect(env);env.connect(this.lane);
    env.gain.setValueAtTime(.00001,t);
    env.gain.linearRampToValueAtTime(vol,t+attack);
    env.gain.exponentialRampToValueAtTime(.00001,t+duration);
    osc.start(t);osc.stop(t+duration+.01);
  }
  pluck(t,base,degree,vol,length=3.8){
    const pitch=[0,2,4,7,9][(degree%5+5)%5]+12*Math.floor(degree/5);
    const hz=base*2**(pitch/12);
    this.tone(t,hz,vol,length,.009,hz*.013);
    this.tone(t+.012,hz*1.002,vol*.18,length*.9,.008);
    this.tone(t,hz*2.003,vol*.36,length*.55,.003);
    this.tone(t,hz*3.007,vol*.17,length*.3,.005);
    this.tone(t,hz*4,vol*.045,.28);
  }
  plan(){
    const key=this.key,art=key%4,phrase=this.melodies[art],war=art===2;
    const root=[146.83,130.81,123.47,164.81][art]*2**((Math.floor(key/4)%3)*2/12);
    const period=war?.345:art===1?.52:.44;
    while(this.time<this.ac.currentTime+.85){
      const n=this.step++,pos=n%16,bar=Math.floor(n/16),t=this.time;
      this.time+=period;
      if(t<this.ac.currentTime-.05)continue;
      const ground=[0,-2,-1,-3,0,-2,1,0][bar%8];
      if(pos===0||pos===8)this.pluck(t,root,ground-5+(pos===8?3:0),.18,6.2);
      if([0,3,5,8,10,14].includes(pos)){
        const index=[0,3,5,8,10,14].indexOf(pos);
        const note=phrase[(bar*4+index+(Math.floor(bar/4)%3)*3)%16];
        if(bar%4!==3||pos<10)this.pluck(t,root,note,(pos%8?.073:.115),4.5);
      }
      if(pos===1||pos===6||pos===12)this.pluck(t,root,ground+3,.049);
      if(bar%2&&pos===0){
        const freq=root*2**([7,12,14,9][(bar>>1)%4]/12);
        this.tone(t,freq,.055,period*14,1.1,-3);
        this.tone(t,freq*2.002,.008,period*13,.85);
      }
      if(war&&[0,6,8,11].includes(pos))this.tone(t,53,pos%8?.072:.16,.6,.002,70);
    }
  }
}
