/* Original pseudo-3D renderer. All driving, rivals and progression run in C++ WASM. */
(()=>{'use strict';
const $=id=>document.getElementById(id),canvas=$('view'),g=canvas.getContext('2d');
const W=1280,H=720,SEG=8,N=600,ROAD=8,DEPTH=.90;
const drivers=[
 {name:'Vithyan',brand:'Porsche',color:'#e8d6b5',dark:'#655b51',style:'PRECISION / REAR-ENGINE COUPE'},
 {name:'Rahul',brand:'Mercedes',color:'#a8c2ce',dark:'#344e61',style:'COMPOSURE / GRAND TOURER'},
 {name:'Zayaan',brand:'Audi',color:'#dc5c52',dark:'#572e3a',style:'CONTROL / SPORT COUPE'},
 {name:'Hisny',brand:'BMW',color:'#9a8bde',dark:'#382f65',style:'AGILITY / STREET COUPE'}
];
const races=[
 {name:'NEON HARBOR',sky:['#071322','#224664'],sun:'#c3a783',light:'#b9edee',ground:['#11252d','#142a31'],road:['#28313c','#2c3540']},
 {name:'COASTAL RUN',sky:['#142f4c','#e1aa8d'],sun:'#ffe0ad',light:'#ffd8a4',ground:['#455653','#4a5b54'],road:['#3a4149','#3c444c']},
 {name:'MIDNIGHT PASS',sky:['#060b16','#24354a'],sun:'#afc9de',light:'#a8c4e0',ground:['#111c24','#17232a'],road:['#252c35','#28313b']},
 {name:'EMBER EXPRESS',sky:['#332139','#bc6e53'],sun:'#ffcb8c',light:'#f5bb87',ground:['#423334','#483839'],road:['#363441','#3a3844']},
 {name:'DAYBREAK SPRINT',sky:['#283e53','#edc9a2'],sun:'#ffe9be',light:'#e9e2bf',ground:['#415758','#465e5d'],road:['#424c55','#45515a']}
];
let engine,st,track,chosen=0,keys=new Set(),last=0,acc=0,time=0,muted=true,audio=null,osc=null,master=null,filter=null;
let roadPoints=[],lastPhase=-1,lastHit=0,shake=0,prevZ=0,garageTime=0;
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
function poly(points,color){g.beginPath();g.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)g.lineTo(points[i][0],points[i][1]);g.closePath();g.fillStyle=color;g.fill();}
function oval(x,y,rx,ry,c){g.beginPath();g.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),0,0,Math.PI*2);g.fillStyle=c;g.fill();}
function line(points,c,w=1){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);g.stroke();}
function snapshot(){return new Float32Array(engine.HEAPF32.buffer,engine._race_state(),128).slice();}
function refreshTrack(){track=new Float32Array(engine.HEAPF32.buffer,engine._race_track(),N).slice();}
function input(){return (keys.has('KeyA')||keys.has('ArrowLeft')?1:0)|(keys.has('KeyD')||keys.has('ArrowRight')?2:0)|(keys.has('KeyW')||keys.has('ArrowUp')?4:0)|(keys.has('KeyS')||keys.has('ArrowDown')?8:0)|(keys.has('Space')?16:0)|(keys.has('ShiftLeft')||keys.has('ShiftRight')?32:0);}
function unlock(){if(muted)return;try{if(!audio){audio=new AudioContext();master=audio.createGain();master.gain.value=.0;master.connect(audio.destination);osc=audio.createOscillator();osc.type='sawtooth';filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=350;osc.connect(filter);filter.connect(master);osc.start();}audio.resume();}catch(_){muted=true;}}
function beep(f,d=.1){if(!audio||muted)return;const o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime;o.frequency.value=f;a.gain.setValueAtTime(.05,t);a.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(a);a.connect(audio.destination);o.start();o.stop(t+d);}
function soundTick(){if(!audio)return;const racing=st&&st[0]===2&&!st[9]&&!muted,vel=st?st[18]:0,gear=Math.floor(vel/18);osc.frequency.setTargetAtTime(38+(vel-gear*18)*4,audio.currentTime,.08);master.gain.setTargetAtTime(racing?.025+vel*.0003:0,audio.currentTime,.05);filter.frequency.setTargetAtTime(220+vel*9,audio.currentTime,.1);}
function choose(n){chosen=(n+4)%4;const d=drivers[chosen];$('driverName').textContent=d.name.toUpperCase();$('carBrand').textContent=d.brand.toUpperCase();$('carStyle').textContent=d.style;document.querySelectorAll('.driver').forEach((b,i)=>{b.classList.toggle('active',i===chosen);b.setAttribute('aria-pressed',i===chosen)});beep(400+chosen*70,.05);}
$('garage').innerHTML=drivers.map((d,i)=>`<button class="driver" data-id="${i}" style="--paint:${d.color}" aria-label="${d.name}, ${d.brand}"><span>0${i+1} / ${d.brand.toUpperCase()}</span><b>${d.name.toUpperCase()}</b><i></i></button>`).join('');
document.querySelectorAll('.driver').forEach(b=>b.onclick=()=>choose(+b.dataset.id));
function start(){if(!engine)return;unlock();engine._race_start(chosen);refreshTrack();st=snapshot();keys.clear();acc=0;lastPhase=-1;lastHit=0;$('selection').hidden=true;$('hud').hidden=false;$('overlay').hidden=true;document.body.classList.add('racing');canvas.focus();}
function menu(){if(!engine)return;engine._race_menu();st=snapshot();keys.clear();$('selection').hidden=false;$('hud').hidden=true;$('overlay').hidden=true;document.body.classList.remove('racing');}
function pause(){if(!engine||!$('selection').hidden||st[0]>=3)return;engine._race_pause(st[9]?0:1);st=snapshot();keys.clear();ui();}
function advance(){if(st[9]){pause();return;}if(st[0]===4){menu();return;}engine._race_next();st=snapshot();refreshTrack();lastPhase=-1;keys.clear();ui();canvas.focus();}
$('start').onclick=start;$('home').onclick=menu;$('garageButton').onclick=menu;$('pause').onclick=pause;$('next').onclick=advance;
$('retry').onclick=()=>{engine._race_retry();st=snapshot();refreshTrack();keys.clear();ui();canvas.focus();};
$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'SOUND OFF':'SOUND ON';unlock();};
$('fullscreen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.();};
window.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.repeat)return;keys.add(e.code);unlock();if(!$('selection').hidden){if(e.code==='Enter')start();else if(e.code==='ArrowLeft')choose(chosen-1);else if(e.code==='ArrowRight')choose(chosen+1);else if(/^Digit[1-4]$/.test(e.code))choose(+e.code.slice(-1)-1);}else if(e.code==='Escape')pause();else if(e.code==='Enter'&&(st[0]>=3||st[9]))advance();if(e.code==='KeyM')$('sound').click();});
window.addEventListener('keyup',e=>keys.delete(e.code));
function loseFocus(){keys.clear();if(engine&&st&&st[0]>0&&st[0]<3){engine._race_pause(1);st=snapshot();ui();}}
window.addEventListener('blur',loseFocus);document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus();last=0;acc=0;});
const formatTime=t=>`${String(Math.floor(t/60)).padStart(2,'0')}:${(t%60).toFixed(2).padStart(5,'0')}`;
function ui(){if(!st||st[0]===0)return;const phase=st[0],lev=st[1],speed=st[18];$('raceName').textContent=`0${lev+1} / ${races[lev].name}`;$('place').innerHTML=st[5]+'<small>/ 4</small>';$('timer').textContent=formatTime(st[2]);$('distance').textContent=Math.max(0,(4800-st[16])/1000).toFixed(1)+' KM TO FINISH';$('speed').textContent=String(Math.round(speed*3.6)).padStart(3,'0');$('gear').textContent='GEAR '+Math.min(6,Math.floor(speed/18)+1);$('boostBar').style.width=st[4]+'%';$('boostText').textContent=Math.round(st[4])+'%';$('progressBar').style.width=cap(st[16]/48,0,100)+'%';
 let cd=phase===1?Math.ceil(st[3]):phase===2&&st[2]<.8?'GO':'';if($('countdown').textContent!==String(cd)){if(cd)beep(cd==='GO'?850:420,.15);$('countdown').textContent=cd;}
 $('driveHint').textContent=st[9]?'':Math.abs(st[17])>1.12?'OFF ROAD — BACK ON THE TARMAC':st[7]>.3?'DRIFT / NITRO RECHARGING':phase===2&&speed<8?'HOLD W OR ↑ TO ACCELERATE':'';
 const show=st[9]||phase>=3;$('overlay').hidden=!show;if(show){const paused=!!st[9],complete=phase===4,won=st[10]<=2;$('resultTag').textContent=paused?'RACE PAUSED':complete?'ALL FIVE RACES COMPLETE':`RACE 0${lev+1} / ${races[lev].name}`;$('resultTitle').textContent=paused?'TAKE A BREATHER.':complete?'OWN THE NIGHT.':won?'NICE LINE.':'ONE MORE RUN.';$('resultBody').textContent=paused?'Your race is paused. Resume when you’re ready.':complete?`${drivers[chosen].name} and ${drivers[chosen].brand}. Five nights conquered.`:`Position ${st[10]} of 4 · ${formatTime(st[11])}. `+(won?(lev===4?'The final finish line is yours.':'You qualified. The next road is waiting.'):'Finish in the top two to advance. Brake before bends and save nitro for the straights.');$('next').textContent=paused?'RESUME →':complete?'BACK TO GARAGE →':won?(lev===4?'FINISH CAMPAIGN →':'NEXT RACE →'):'TRY AGAIN →';$('retry').hidden=paused||complete||!won;}
 lastPhase=phase;
}
// Vector car bodies: deliberately stylized silhouettes, no official logos or product claims.
function car(x,y,w,id,steering=0,boost=false,drifting=0,showcase=false){const d=drivers[id];g.save();g.translate(x,y);g.rotate(steering*(showcase?.02:.045));g.scale(w/200,w/200);
 oval(0,6,108,18,'#0009');
 if(boost){for(const n of [-61,61]){poly([[n-8,-5],[n+8,-5],[n+15,29+Math.random()*25],[n,62+Math.random()*30],[n-14,28]],'#55bfffa0');poly([[n-4,-5],[n+4,-5],[n,48+Math.random()*15]],'#c9f4ff');}}
 if(drifting>.2){g.globalAlpha=.20*drifting;for(let j=0;j<4;j++)oval((j%2?80:-80)-steering*j*22,j*12,18+j*8,10+j*3,'#d0dce8');g.globalAlpha=1;}
 // Tires, sculpted shoulders, cabin and rear bumper.
 g.fillStyle='#070b10';g.fillRect(-99,-54,22,60);g.fillRect(77,-54,22,60);
 poly([[-96,-14],[-98,-63],[-87,-87],[-68,-99],[-52,-143],[47,-143],[70,-99],[90,-86],[99,-64],[96,-14],[82,-3],[-82,-3]],d.dark);
 const paint=g.createLinearGradient(-80,-145,85,-15);paint.addColorStop(0,d.color);paint.addColorStop(.35,d.color);paint.addColorStop(.53,'#e1e9ef');paint.addColorStop(.58,d.color);paint.addColorStop(1,d.dark);
 poly([[-94,-38],[-94,-69],[-79,-89],[-57,-104],[-43,-145],[42,-145],[59,-105],[82,-89],[95,-68],[94,-38],[72,-24],[-73,-24]],paint);
 poly([[-49,-106],[-37,-136],[36,-136],[51,-106],[62,-93],[-61,-93]],'#101f30');
 poly([[-34,-132],[-25,-134],[28,-134],[41,-108],[-46,-108]],'#34546a');
 line([[-38,-139],[34,-139]],'#edf1f3b0',2);
 line([[-66,-98],[-78,-71],[-80,-52]],'#f5ffff80',2);line([[65,-98],[79,-71],[82,-51]],'#f5ffff50',2);
 // Different lighting signatures make each of the four cars readable in motion.
 g.shadowColor='#ff4b46';g.shadowBlur=12;
 if(id===0){line([[-84,-54],[-61,-61],[61,-61],[85,-54]],'#ff655a',5);}
 else if(id===1){poly([[-84,-62],[-42,-58],[-49,-48],[-83,-51]],'#ff7770');poly([[84,-62],[42,-58],[49,-48],[83,-51]],'#ff7770');}
 else if(id===2){line([[-86,-60],[-50,-60],[-39,-54],[39,-54],[50,-60],[86,-60]],'#ff605b',5);}
 else {line([[-85,-61],[-84,-50],[-48,-50]],'#ff6569',5);line([[85,-61],[84,-50],[48,-50]],'#ff6569',5);}
 g.shadowBlur=0;
 poly([[-88,-31],[-61,-25],[61,-25],[88,-31],[81,-13],[-81,-13]],'#0a131e');
 g.fillStyle='#cbd8da';g.fillRect(-19,-43,38,13);g.fillStyle='#21303b';g.font='bold 6px Arial';g.textAlign='center';g.fillText('NIGHTSHIFT',0,-34);
 g.fillStyle='#03060b';g.fillRect(-72,-20,23,8);g.fillRect(49,-20,23,8);line([[-71,-19],[-50,-19]],'#78909d',2);line([[50,-19],[71,-19]],'#78909d',2);
 if(id===0||id===3){poly([[-90,-78],[-90,-83],[90,-83],[90,-78]],'#121b27');line([[-83,-85],[83,-85]],d.color,2);}
 // Mirror details and body seam highlights.
 poly([[-61,-106],[-82,-104],[-84,-97],[-65,-96]],d.dark);poly([[61,-106],[82,-104],[84,-97],[65,-96]],d.dark);
 line([[-71,-92],[-47,-81],[46,-81],[73,-92]],d.dark,1.4);line([[-89,-36],[-65,-30],[65,-30],[90,-36]],'#c4d6df44',2);
 g.restore();}
function skyline(level,t,offset=0){const r=races[level],sky=g.createLinearGradient(0,0,0,H*.56);sky.addColorStop(0,r.sky[0]);sky.addColorStop(1,r.sky[1]);g.fillStyle=sky;g.fillRect(0,0,W,H);
 if(level!==0){const glow=g.createRadialGradient(900,H*.27,4,900,H*.27,200);glow.addColorStop(0,r.sun+'88');glow.addColorStop(1,r.sun+'00');g.fillStyle=glow;g.fillRect(680,0,440,420);oval(900,H*.27,level===2?18:42,level===2?18:42,r.sun);}
 if(level===2){g.fillStyle='#b8d0e477';for(let i=0;i<70;i++)g.fillRect((i*193)%W,(i*47)%220,1.5,1.5);}
 for(let layer=0;layer<3;layer++){const base=270+layer*15;for(let i=-2;i<32;i++){let x=i*58+offset*(layer+1)*.2%58,h=40+((i*107+3000+layer*53)%135);g.fillStyle=['#1b2b3c','#182735','#101d2b'][layer];g.fillRect(x,base-h,49,h);g.fillStyle=level===0?'#89d7e05c':'#edc08945';for(let j=0;j<8;j++)for(let k=0;k<4;k++)if((j+k+i)%3)g.fillRect(x+6+k*10,base-h+10+j*15,3,5);}}
 // Mountains behind the pass.
 if(level===2){poly([[0,320],[0,175],[120,98],[252,217],[340,142],[510,310]],'#101e2b');poly([[760,310],[960,120],[1080,201],[1190,100],[1280,190],[1280,320]],'#101e2b');}
}
function project(x,z){const scale=DEPTH/Math.max(.1,z);return {x:W/2+x*scale*W/2,y:H*.38+8*scale*H/2,w:ROAD*scale*W/2,scale};}
function road(level,z,px){const r=races[level],camZ=z-10,base=Math.floor(camZ/SEG),fraction=(camZ/SEG)-base;let x=0,dx=-track[(base%N+N)%N]*fraction*.025;roadPoints=[];
 for(let n=0;n<180;n++){const idx=base+n,a=project(x-px*ROAD,n*SEG-fraction*SEG);x+=dx;dx+=track[(idx%N+N)%N]*.025;const b=project(x-px*ROAD,(n+1)*SEG-fraction*SEG);roadPoints.push({a,b,idx,z:idx*SEG,worldX:x});}
 for(let n=179;n>=1;n--){const {a,b,idx}=roadPoints[n];if(b.y>H||a.y<0)continue;const alt=Math.floor(idx/3)%2;
 g.fillStyle=r.ground[alt?1:0];g.fillRect(0,b.y,W,Math.max(0,a.y-b.y)+1);
 poly([[a.x-a.w*1.1,a.y],[a.x+a.w*1.1,a.y],[b.x+b.w*1.1,b.y],[b.x-b.w*1.1,b.y]],alt?'#a7b6ba':'#c94e50');
 poly([[a.x-a.w,a.y],[a.x+a.w,a.y],[b.x+b.w,b.y],[b.x-b.w,b.y]],r.road[alt?1:0]);
 for(const side of [-1,1])poly([[a.x+side*a.w*.96-a.w*.009,a.y],[a.x+side*a.w*.96+a.w*.009,a.y],[b.x+side*b.w*.96+b.w*.009,b.y],[b.x+side*b.w*.96-b.w*.009,b.y]],'#c2ccd080');
 if(alt)for(const lane of [-.333,.333])poly([[a.x+a.w*(lane-.008),a.y],[a.x+a.w*(lane+.008),a.y],[b.x+b.w*(lane+.008),b.y],[b.x+b.w*(lane-.008),b.y]],'#d5dee077');
 // Start / finish grid, repeated once per circuit.
 const wrapped=(idx%N+N)%N;if(wrapped<3)for(let tile=0;tile<12;tile++)poly([[a.x-a.w+tile*a.w/6,a.y],[a.x-a.w+(tile+1)*a.w/6,a.y],[b.x-b.w+(tile+1)*b.w/6,b.y],[b.x-b.w+tile*b.w/6,b.y]],(tile+wrapped)%2?'#e0e6e3':'#17212a');
 }
 // Roadside lights and billboards are projected in the same world as the road.
 for(let n=170;n>2;n--){const p=roadPoints[n].a,idx=roadPoints[n].idx;if(p.y>H||p.w<3)continue;
 if(idx%12===0){for(const side of [-1,1]){const xx=p.x+side*p.w*1.35,h=p.scale*3100;line([[xx,p.y],[xx,p.y-h],[xx-side*p.w*.36,p.y-h]],'#526572',Math.max(1,p.w*.012));g.fillStyle=r.light;g.fillRect(xx-side*p.w*.36-p.w*.09,p.y-h,p.w*.18,Math.max(1,p.w*.018));}}
 if(idx%41===0){const side=idx%82===0?1:-1,xx=p.x+side*p.w*1.65,ww=p.w*.55,hh=ww*.5;g.fillStyle='#081222';g.fillRect(xx-ww/2,p.y-hh*1.8,ww,hh);g.fillStyle=level%2?'#e2ac76':'#c7ef76';g.fillRect(xx-ww/2,p.y-hh*1.8,ww,hh*.04);if(ww>35){g.font=`bold ${ww*.11}px Arial`;g.textAlign='center';g.fillText(idx%3?'NIGHTSHIFT':'FIND YOUR LINE',xx,p.y-hh*1.24);}line([[xx,p.y-hh*.8],[xx,p.y]],'#425469',Math.max(1,ww*.025));}
 }
}
function render(dt){time+=dt;g.clearRect(0,0,W,H);if(!st||st[0]===0){garageTime+=dt;skyline(0,garageTime,-garageTime*3);g.fillStyle='#101b2a';g.fillRect(0,350,W,370);for(let i=0;i<16;i++)line([[640+(i-8)*50,350],[640+(i-8)*240,H]],'#41516d30');for(let i=0;i<6;i++)line([[0,355+i*i*10],[W,355+i*i*10]],'#41516d30');const neon=g.createRadialGradient(920,520,20,920,520,400);neon.addColorStop(0,'#45687655');neon.addColorStop(1,'#101b2a00');g.fillStyle=neon;g.fillRect(500,240,780,480);g.save();g.globalAlpha=.08;g.translate(0,1080);g.scale(1,-.5);car(950,550,420,chosen,0,false,0,true);g.restore();car(950,550+Math.sin(garageTime*2)*1.4,420,chosen,Math.sin(garageTime*.4),false,0,true);return;}
 const level=st[1],z=st[16],px=st[17],speed=st[18],steer=st[6],boost=!!(input()&32)&&st[4]>1&&speed>12&&st[0]===2&&!st[9];
 g.save();if(st[8]>0&&!st[9])g.translate(Math.sin(time*150)*st[8]*22,Math.cos(time*130)*st[8]*10);
 skyline(level,time,-px*18-track[Math.floor(z/SEG)%N]*80);road(level,z,px);
 const opponents=[];for(let i=1;i<4;i++){const o=16+i*8;let dz=st[o]-z;if(dz< -8||dz>1300)continue;const idx=Math.floor((st[o]-(z-10))/SEG),seg=roadPoints[cap(idx,0,179)];if(!seg)continue;const p=project(seg.worldX+(st[o+1]-px)*ROAD,dz+10);opponents.push({p,id:st[o+3],dz});}
 opponents.sort((a,b)=>b.dz-a.dz);for(const {p,id,dz} of opponents){const ww=cap(p.scale*2200,3,420);car(p.x,p.y,ww,id);if(dz<180&&dz>14){g.font=`bold ${cap(ww*.12,8,14)}px Arial`;g.textAlign='center';g.fillStyle='#e5edf2';g.fillText(drivers[id].name.toUpperCase(),p.x,p.y-ww*.85);}}
 const shake=st[9]?0:Math.sin(time*70)*(Math.abs(px)>1.12?3:.25)*speed/80;
 // The rear-view player car sits close to the camera, with yaw and suspension movement.
 car(W/2+steer*20,H*.87+shake,200+(boost?7:0),chosen,steer,boost,st[7]);
 if(boost){g.strokeStyle='#b4e6ff55';g.lineWidth=2;for(let i=0;i<20;i++){const side=i%2?1:-1,a=(i*61+time*800)%650;line([[W/2+side*(230+a*.45),H*.45+a*.23],[W/2+side*(280+a*.65),H*.45+a*.35]],'#a8dfff55',1+i%2);}}
 if(level===2){for(let n=0;n<85;n++){const x=(n*193+time*250)%W,y=(n*79+time*650)%H;line([[x,y],[x-8-steer*8,y+20]],'#a4d2ef33',1);}}
 const vignette=g.createRadialGradient(W/2,H*.6,180,W/2,H*.5,740);vignette.addColorStop(0,'#0000');vignette.addColorStop(1,'#02081899');g.fillStyle=vignette;g.fillRect(0,0,W,H);
 // Minimap uses the same curve samples as the C++ simulation.
 g.save();g.translate(60,280);g.strokeStyle='#7d9ab255';g.lineWidth=3;g.beginPath();for(let i=0;i<N;i+=5){const x=Math.sin(i/N*Math.PI*2)*39*(1+track[i]*.13),y=Math.cos(i/N*Math.PI*2)*52;if(i===0)g.moveTo(x,y);else g.lineTo(x,y);}g.closePath();g.stroke();for(let i=3;i>=0;i--){let u=cap(st[16+i*8]/4800,0,1)*Math.PI*2;oval(Math.sin(u)*39,Math.cos(u)*52,i?3:5,i?3:5,i?drivers[st[19+i*8]].color:'#d9ff58');}g.restore();
 g.restore();}
function loop(ms){const dt=last?cap((ms-last)/1000,0,.1):0;last=ms;if(engine&&st&&st[0]>0){acc+=dt;let steps=Math.min(6,Math.floor(acc*60));acc-=steps/60;for(let i=0;i<steps;i++)engine._race_tick(input());st=snapshot();if(st[8]>lastHit)beep(70,.12);lastHit=st[8];ui();}else acc=0;render(dt);soundTick();requestAnimationFrame(loop);}
async function init(){choose(0);engine=await createNightshift();st=snapshot();refreshTrack();$('start').disabled=false;$('start').textContent='START YOUR ENGINE →';$('ready').textContent='READY TO RACE';requestAnimationFrame(loop);}
init().catch(e=>{$('ready').textContent='ENGINE FAILED';$('start').textContent='OPEN PLAY.HTML IN CHROME';console.error(e);});
window.Nightshift=Object.freeze({snapshot:()=>engine?Array.from(snapshot()):null});
})();
