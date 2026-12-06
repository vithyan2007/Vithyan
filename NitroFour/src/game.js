'use strict';
const $=id=>document.getElementById(id);
const routes=['Midnight Docks','Red Mesa Run'];
const chatter=[
 ['I packed a tow rope. Want me to come back?','Sleeves slow you down. I tested it.','Old Charger, new view in your mirror.'],
 ['Excuse me. The suit has a reservation up front.','I ironed this shirt for the podium.','Top down. Tie straight. Places gained.'],
 ['Yellow hoodie, yellow car. You still missed me?','That was sport mode. The hoodie has one too.','You can borrow the shades. The M4 stays with me.'],
 ['Checked my watch. Had time to pass you.','I said nothing. The Hellcat had a few words.','Black shirt, black car. Surprise.']
];
const keys=new Set(),sounds=new RaceAudio();
let engine,visual,path,raw,driver=0,map=0,mode='garage',ready=false;
let last=0,acc=0,previous=new Float32Array(64),current=new Float32Array(64),lastPass=0;
let radioUntil=0,radioQueue=[],lineNumber=[0,0,0,0],lastCount='',orderKey='',generation=0;
let minimap=[],traces=[],paused=false,personalBest='';
const stepTime=1/120;
function storeGet(k){try{return localStorage.getItem('n4.'+k);}catch{return null;}}
function storeSet(k,v){try{localStorage.setItem('n4.'+k,v);}catch{}}
function fmt(t){
 const cs=Math.floor(Math.max(0,t)*100+.0001);
 return String(Math.floor(cs/6000)).padStart(2,'0')+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0');
}
function meshState(a,b,f){
 return vehicles.map((_,i)=>{
  const k=i*16,v=j=>lerp(a[k+j],b[k+j],f);
  return {d:v(0),x:v(1),speed:v(2),steer:v(4),charge:v(5),boost:v(6),yaw:v(7),roll:v(8),pitch:v(9),wheel:v(10),hit:v(11),finish:b[k+12],braking:i===driver&&(pressed('ArrowDown','KeyS')||pressed('Space'))};
 });
}
function pressed(...codes){return codes.some(k=>keys.has(k));}
function selectDriver(i){
 driver=i;document.querySelectorAll('.driver').forEach((b,n)=>{b.classList.toggle('chosen',i===n);b.setAttribute('aria-pressed',String(i===n));});storeSet('driver',i);
}
function selectMap(i){map=i;document.querySelectorAll('.route').forEach((b,n)=>{b.classList.toggle('chosen',i===n);b.setAttribute('aria-pressed',String(i===n));});storeSet('map',i);}
function setupGarage(){
 document.querySelector('.crew-art').style.backgroundImage='url('+assets.crew+')';
 for(const [i,v] of vehicles.entries()){
  let b=document.createElement('button');b.className='driver';b.title=v.name+' · '+v.model+' · '+v.tag;
  b.innerHTML='<img class="car-photo" alt=""><span class="driver-line"><img alt=""><span><strong>'+v.name+'</strong><small>'+v.model+'</small></span></span>';
  const images=b.querySelectorAll('img');images[0].src=assets['card'+i];images[1].src=assets['face'+i];
  b.onclick=()=>selectDriver(i);$('drivers').append(b);
 }
 document.querySelectorAll('.route').forEach(b=>b.onclick=()=>selectMap(Number(b.dataset.map)));
 selectDriver(clamp(Number(storeGet('driver'))||0,0,3)|0);selectMap(Number(storeGet('map'))===1?1:0);
 sounds.enabled=storeGet('sound')!=='off';
 const soundButton=document.querySelector('.sound');
 function soundLabel(){soundButton.textContent=sounds.enabled?'Sound on':'Sound off';soundButton.setAttribute('aria-pressed',String(sounds.enabled));}
 soundLabel();soundButton.onclick=()=>{sounds.enabled=!sounds.enabled;storeSet('sound',sounds.enabled?'on':'off');soundLabel();if(sounds.enabled)sounds.arm();else sounds.quiet();};
 document.querySelector('.full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{}};
 $('start').onclick=startRace;$('pause').onclick=pause;$('restart').onclick=startRace;$('exit').onclick=garage;
}
function courseTrace(p){
 const out=[];for(let s=0;s<p.length;s+=16){const a=p.at(s);out.push([a.x,-a.z]);}let e=p.at(p.length);out.push([e.x,-e.z]);
 const dx=out.at(-1)[0]-out[0][0],dy=out.at(-1)[1]-out[0][1],len=Math.hypot(dx,dy);
 const points=out.map(([x,y])=>[(dx*x+dy*y)/len,(-dy*x+dx*y)/len]);
 const xs=points.map(v=>v[0]),ys=points.map(v=>v[1]),loX=Math.min(...xs),hiX=Math.max(...xs),loY=Math.min(...ys),hiY=Math.max(...ys);
 return points.map(([x,y])=>[(x-loX)/(hiX-loX||1),(y-loY)/(hiY-loY||1)]);
}
function paintTrace(canvas,pts,states=[]){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 ctx.clearRect(0,0,w,h);let pad=states.length?12:7;
 const at=([x,y])=>[pad+x*(w-2*pad),pad+(y*.60+(1-x)*.34)*(h-2*pad)];
 ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();pts.forEach((p,i)=>{const [x,y]=at(p);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});
 ctx.strokeStyle=states.length?'#10171cb8':'#0007';ctx.lineWidth=states.length?7:4;ctx.stroke();ctx.strokeStyle=states.length?'#e3ededbc':canvas.id==='trace1'?'#e7ab6e':'#8bc2d1';ctx.lineWidth=states.length?2.5:1.8;ctx.stroke();
 states.forEach((c,i)=>{if(i===driver)return;const p=at(pts[clamp(Math.round(c.d/path.length*(pts.length-1)),0,pts.length-1)]);ctx.beginPath();ctx.arc(...p,3,0,7);ctx.fillStyle='#e6dbcc';ctx.fill();});
 if(states.length){const p=at(pts[clamp(Math.round(states[driver].d/path.length*(pts.length-1)),0,pts.length-1)]);ctx.beginPath();ctx.arc(...p,5,0,7);ctx.fillStyle='#ff7149';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke();}
}
async function startRace(){
 if(!ready)return;
 sounds.arm();keys.clear();paused=false;mode='loading';$('overlay').hidden=true;$('start').disabled=true;$('start').textContent='Preparing grid…';
 const id=++generation;
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 if(id!==generation)return;
 try{
  engine.reset(driver,map);path=new Course(engine);visual.setTrack(path,map);
  raw=new Float32Array(engine.memory.buffer,engine.cars_ptr(),64);current.set(raw);previous.set(raw);
  minimap=traces[map];lineNumber=[0,0,0,0];lastPass=0;lastCount='';orderKey='';radioQueue=[];radioUntil=0;acc=0;
  $('tracklabel').textContent=routes[map];$('radio').classList.remove('show');$('count').classList.remove('go');$('garage').hidden=true;$('hud').hidden=false;
  document.body.classList.add('play');mode='racing';last=performance.now();requestAnimationFrame(now=>frame(now,id));
 }catch(e){garage();report(e);}
}
function garage(){
 ++generation;mode='garage';keys.clear();sounds.quiet();$('overlay').hidden=true;$('hud').hidden=true;$('garage').hidden=false;document.body.classList.remove('play');$('start').disabled=!ready;$('start').innerHTML='Start race <b>↗</b>';$('radio').classList.remove('show');
}
function pause(){
 if(mode!=='racing')return;++generation;mode='paused';paused=true;keys.clear();sounds.quiet();
 $('modal-kicker').textContent=routes[map];$('modal-title').textContent='Race paused';
 $('modal-content').innerHTML='<p>WASD or arrow keys to drive. Hold Shift for nitro, Space for the handbrake, or V to look back. Press C to switch chase cameras.</p>';
 $('primary').textContent='Resume race →';$('primary').onclick=resume;$('restart').hidden=false;$('exit').textContent='Garage';$('overlay').hidden=false;$('primary').focus();
}
function resume(){
 if(mode!=='paused')return;paused=false;keys.clear();$('overlay').hidden=true;mode='racing';last=performance.now();sounds.arm();const id=generation;requestAnimationFrame(t=>frame(t,id));
}
function finishRace(){
 mode='result';keys.clear();sounds.quiet();
 const rank=engine.race_rank(driver),time=raw[driver*16+12],recordKey='best.'+map+'.'+driver,old=Number(storeGet(recordKey))||Infinity;
 if(time<old)storeSet(recordKey,time);
 $('modal-kicker').textContent=routes[map]+' · Finish';$('modal-title').textContent=['First place.','Second place.','Third place.','Fourth place.'][rank-1];
 const sorted=[0,1,2,3].sort((a,b)=>engine.race_rank(a)-engine.race_rank(b));
 $('modal-content').innerHTML=sorted.map((i,n)=>{const t=raw[i*16+12],remaining=Math.ceil(Math.max(0,path.length-raw[i*16]));return '<div class="result-row '+(i===driver?'you':'')+'"><span>0'+(n+1)+'</span><b>'+vehicles[i].name+'</b><b>'+(t>0?fmt(t):remaining+' m left')+'</b></div>';}).join('')+'<p>Personal best · '+fmt(Math.min(time,old))+'</p>';
 $('primary').textContent='Race again →';$('primary').onclick=startRace;$('restart').hidden=true;$('exit').textContent='Change driver or route';$('overlay').hidden=false;$('primary').focus();
}
function radio(time){
 const serial=engine.pass_serial();
 if(serial!==lastPass){lastPass=serial;const code=engine.pass_code(),speaker=code<4?driver:code-4;radioQueue.push({speaker,over:code<4?code:driver});}
 if(time>=radioUntil){
  if(radioQueue.length){
   const {speaker,over}=radioQueue.shift(),i=lineNumber[speaker]++%chatter[speaker].length;
   $('radio-face').src=assets['face'+speaker];$('speaker').textContent=vehicles[speaker].name+' passed '+vehicles[over].name;$('quip').textContent=chatter[speaker][i];$('radio').classList.add('show');radioUntil=time+2.8;
  }else $('radio').classList.remove('show');
 }
}
function updateHUD(state,t){
 const c=state[driver],pos=engine.race_rank(driver);$('pos').textContent=pos;$('timer').textContent=fmt(t);
 const km=Math.max(0,path.length-c.d);$('progress').style.width=clamp(c.d/path.length*100,0,100)+'%';
 $('remaining').textContent=(km>=1000?(km/1000).toFixed(2)+' KM':Math.ceil(km)+' M')+' TO FINISH';
 $('speed').textContent=Math.round(c.speed*3.6).toString().padStart(3,'0');$('gear').textContent=t<0?'N':gearFor(c.speed);$('fuel').style.width=c.charge*100+'%';$('impact').style.opacity=c.hit*.39;
 const sorted=[0,1,2,3].sort((a,b)=>engine.race_rank(a)-engine.race_rank(b));let key=sorted.join('');
 if(key!==orderKey){orderKey=key;$('ranklist').innerHTML=sorted.map((i,n)=>'<div class="order '+(i===driver?'you':'')+'"><i>'+(n+1)+'</i>'+vehicles[i].name+'</div>').join('');}
 const text=t<0?String(Math.ceil(-t)):t<.82?'GO':'';
 if(text!==lastCount){lastCount=text;$('count').textContent=text;$('count').classList.toggle('go',text==='GO');if(text)sounds.beep(text==='GO'?850:495);}
 paintTrace($('radar'),minimap,state);radio(t);
}
function frame(now,id){
 if(id!==generation||mode!=='racing')return;
 const dt=Math.min(.12,Math.max(0,(now-last)/1000));last=now;acc+=dt;
 const gas=+pressed('KeyW','ArrowUp'),brake=+pressed('KeyS','ArrowDown'),turn=+pressed('KeyD','ArrowRight')-Number(pressed('KeyA','ArrowLeft')),nitro=+pressed('ShiftLeft','ShiftRight'),slide=+pressed('Space');
 while(acc>=stepTime){
  previous.set(current);engine.step(stepTime,gas,brake,turn,nitro,slide);current.set(raw);acc-=stepTime;
  if(current[driver*16+12]>0)break;
 }
 const t=engine.time_now(),st=meshState(previous,current,Math.min(acc/stepTime,1));visual.draw(st,driver,map,t,dt,pressed('KeyV'));
 updateHUD(st,t);sounds.tick(driver,st[driver],gas,slide);
 if(current[driver*16+12]>0){finishRace();return;}requestAnimationFrame(n=>frame(n,id));
}
const driveKeys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','KeyW','KeyA','KeyS','KeyD','KeyV','KeyC'];
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&!e.repeat){if(mode==='racing')pause();else if(mode==='paused')resume();return;}
 if(mode!=='racing'||!driveKeys.includes(e.code))return;e.preventDefault();keys.add(e.code);if(e.code==='KeyC'&&!e.repeat)visual.camera=1-visual.camera;
});
window.addEventListener('keyup',e=>{keys.delete(e.code);});
window.addEventListener('blur',()=>{keys.clear();if(mode==='racing')pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='racing')pause();});
document.querySelectorAll('[data-key]').forEach(b=>{
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(b.dataset.key);
});
function report(e){$('error').hidden=false;$('error').textContent=e.message||String(e);console.error(e);}
async function boot(){
 setupGarage();
 try{
  const wasm=Uint8Array.from(atob(assets.wasm),c=>c.charCodeAt(0));
  engine=(await WebAssembly.instantiate(wasm,{env:{sin:Math.sin,cos:Math.cos}})).instance.exports;
  for(let i=0;i<2;i++){engine.reset(0,i);traces[i]=courseTrace(new Course(engine));paintTrace($('trace'+i),traces[i]);}
  visual=new Visuals($('world'));await visual.loadCars();ready=true;garage();
 }catch(e){$('start').textContent='Race unavailable';report(e);}
}
boot();
