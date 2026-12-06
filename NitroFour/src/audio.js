'use strict';
class RaceAudio {
 constructor(){this.enabled=true;this.ctx=null;}
 async arm(){
  if(!this.enabled)return;
  try{
   if(!this.ctx){
    const a=this.ctx=new AudioContext(),master=this.master=a.createGain();master.gain.value=0;master.connect(a.destination);
    const filter=this.filter=a.createBiquadFilter();filter.type='lowpass';filter.frequency.value=550;filter.Q.value=.7;filter.connect(master);
    this.voices=['sawtooth','triangle','sawtooth'].map((type,i)=>{
     const osc=a.createOscillator(),g=a.createGain();g.gain.value=[.15,.15,.055][i];osc.type=type;osc.connect(g);g.connect(filter);osc.start();return osc;
    });
    const buf=a.createBuffer(1,a.sampleRate*2,a.sampleRate),values=buf.getChannelData(0);
    for(let i=0;i<values.length;i++)values[i]=Math.random()*2-1;
    const source=a.createBufferSource();source.buffer=buf;source.loop=true;source.start();
    const noiseFilter=a.createBiquadFilter();noiseFilter.type='bandpass';noiseFilter.frequency.value=1600;noiseFilter.Q.value=.55;
    this.road=a.createGain();this.road.gain.value=0;source.connect(noiseFilter);noiseFilter.connect(this.road);this.road.connect(master);
   }
   if(this.ctx.state==='suspended')await this.ctx.resume();
  }catch{/* Driving remains available when device audio is unavailable. */}
 }
 tick(id,c,gas,slide){
  if(!this.ctx)return;const now=this.ctx.currentTime;
  const gear=gearFor(c.speed),mph=c.speed*3.6,ratio=clamp((mph-[0,0,38,73,110,150,190,232][gear])/[1,48,47,48,55,55,55,65][gear],0,1);
  const rpm=1050+ratio*4750+(gas?520:0),hz=rpm/60*(id===2?1.50:1.0);
  this.voices.forEach((osc,i)=>osc.frequency.setTargetAtTime(hz*[1,2.007,.501][i],now,.052));
  this.filter.frequency.setTargetAtTime(220+ratio*900+(gas?330:0)+c.boost*850,now,.06);
  this.road.gain.setTargetAtTime(.025*c.speed/65+c.boost*.12+Math.abs(c.steer)*slide*.14+c.hit*.10,now,.045);
  this.master.gain.setTargetAtTime(this.enabled?.26:0,now,.065);
 }
 quiet(){if(this.ctx)this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.04);}
 beep(pitch){
  if(!this.ctx||!this.enabled)return;const a=this.ctx,t=a.currentTime,o=a.createOscillator(),g=a.createGain();
  o.type='sine';o.frequency.value=pitch;g.gain.setValueAtTime(.075,t);g.gain.exponentialRampToValueAtTime(.001,t+.14);o.connect(g);g.connect(a.destination);o.start();o.stop(t+.15);
 }
}
function gearFor(speed){const k=speed*3.6;return k<44?1:k<80?2:k<117?3:k<157?4:k<197?5:k<239?6:7;}
