'use strict';
class Course {
 constructor(wasm){
  this.count=wasm.track_count();this.samples=new Float32Array(wasm.memory.buffer,wasm.track_ptr(),this.count*5);
  this.length=wasm.finish_distance();
 }
 at(s){
  const v=this.samples,ix=clamp(Math.floor(s/4),0,this.count-2),i=ix*5,t=s/4-ix;
  const h=lerp(v[i+3],v[i+8],t);
  return {x:lerp(v[i],v[i+5],t),y:lerp(v[i+1],v[i+6],t),z:lerp(v[i+2],v[i+7],t),h,co:Math.cos(h),si:Math.sin(h),curve:v[i+4]};
 }
 point(s,x=0,y=0){const p=this.at(s);return [p.x+x*p.co,p.y+y,p.z+x*p.si];}
}
function buildWorld(path,map){
 const desert=map===1,width=desert?7.6:8.2,rng=randomSeed(desert?1893:1948),pieces=[];
 const metal=[.29,.33,.35], concrete=[.35,.37,.40];
 function makeSign(g,s,side,id){
  const h=desert?3.8:5.8,x=side*(width+3.5),c=path.point(s,x,h);
  g.tube(path.point(s,x),c,.12,.1,metal,0);
  const p=(dx,dy)=>path.point(s,x+dx,h+dy);
  g.quad(p(-2.7,-.5),p(2.7,-.5),p(2.7,.85),p(-2.7,.85),white,10,[[0,(id+1)/8],[1,(id+1)/8],[1,id/8],[0,id/8]]);
 }
 function gantry(g,s,id){
  let h=6.4;
  for (const side of [-1,1]){
   for(const dz of [-.5,.5])g.tube(path.point(s+dz,side*(width+.6)),path.point(s+dz,side*(width+.6),h+.9),.115,.10,metal,0);
   for(let k=0;k<6;k++)g.tube(path.point(s-.5,side*(width+.6),k*1.2),path.point(s+.5,side*(width+.6),k*1.2+1.2),.045,.045,metal,0,5);
  }
  for(const y of [h,h+.95])for(const dz of [-.5,.5])g.tube(path.point(s+dz,-width-.6,y),path.point(s+dz,width+.6,y),.10,.10,metal,0);
  for(let x=-width;x<width;x+=2)g.tube(path.point(s-.5,x,h),path.point(s-.5,x+2,h+.95),.05,.05,metal,0,5);
  const p=(x,y)=>path.point(s-.65,x,y);
  g.quad(p(-5.1,h-.65),p(5.1,h-.65),p(5.1,h+1.1),p(-5.1,h+1.1),white,10,[[0,(id+1)/8],[1,(id+1)/8],[1,id/8],[0,id/8]]);
 }
 function building(g,s,side,offset,far){
  let w=7+rng()*17,l=10+rng()*17,h=far?22+rng()**1.4*115:5+rng()**2*41;
  let p=path.point(s,side*(width+offset+w*.5));let bottom=p[1]-.6;
  const tint=.35+rng()*.5, col=[tint*(.7+rng()*.3),tint*(.74+rng()*.22),tint];
  g.box(p[0],bottom,p[2],w,h,l,col,2);
  g.box(p[0],bottom+h-.15,p[2],w+.22,.25,l+.22,[.22,.24,.27],0);
  if(h>30){
   g.box(p[0],bottom+h,p[2],w*.52,2+rng()*5,l*.62,col,2);
   if(rng()>.62)g.tube([p[0],bottom+h,p[2]],[p[0],bottom+h+9,p[2]],.11,.05,metal);
  }else if(!far&&rng()>.23){
   const hue=rng(),neon=hue<.35?[.12,.63,.83]:hue<.67?[1,.28,.13]:[.87,.20,.41];
   let edgeX=p[0]-side*(w*.5+.02);
   g.box(edgeX,bottom+3.05,p[2],.14,.20,l*.82,neon,6);
   g.box(edgeX,bottom+3.3,p[2],.22,.65,l*.78,[.14,.15,.18],0);
  }
 }
 function mesa(g,s,side,offset){
  const p=path.point(s,side*offset),rad=8+rng()*37,h=7+rng()*26,aspect=.52+rng()*.65,ring=[];
  for(let j=0;j<13;j++){let a=j*2*Math.PI/13,r=rad*(.83+rng()*.28);ring.push([Math.cos(a)*r,Math.sin(a)*r*aspect]);}
  const levels=[[0,1.4],[.28,1.10],[.37,1.04],[.76,.98],[.81,.94],[1,.86]];
  const colors=[[.58,.30,.17],[.72,.40,.23],[.62,.315,.17],[.77,.43,.26],[.66,.35,.20]];
  for(let i=0;i<5;i++)for(let j=0;j<ring.length;j++){
   const at=(k,lev)=>[p[0]+ring[k%13][0]*levels[lev][1],p[1]-2+h*levels[lev][0],p[2]+ring[k%13][1]*levels[lev][1]];
   g.quad(at(j,i),at(j,i+1),at(j+1,i+1),at(j+1,i),colors[i],5);
   if(i===4)g.tri(at(j,5),[p[0],p[1]-2+h,p[2]],at(j+1,5),colors[i],5,undefined,[0,1,0]);
  }
 }
 function cactus(g,s,x){
  let p=path.point(s,x),h=1.1+rng()*3,rad=h*.065,green=[.20+rng()*.08,.295,.17],top=add(p,[0,h,0]);
  g.tube(p,top,rad,rad*.78,green,8,9);
  g.tube(top,add(top,[0,rad*.8,0]),rad*.78,.02,green,8);
  for(const side of [-1,1]){
   let rise=h*(.4+.17*rng()),reach=side*(.21+h*.1),el=add(p,[reach,rise+.20,0]),tip=add(el,[0,.26+rng()*.67,0]);
   g.tube(add(p,[0,rise,0]),el,rad*.57,rad*.55,green,8);g.tube(el,tip,rad*.55,rad*.48,green,8);
  }
 }
 function lamp(g,s,side){
  const x=side*(width+1.2),p=path.point(s,x),a=path.point(s,x,7.4),b=path.point(s,x-side*1.3,8.25),c=path.point(s,x-side*3.5,8.25);
  g.tube(p,a,.133,.072,[.29,.33,.37],0);g.tube(a,b,.074,.062,metal,0);g.tube(b,c,.062,.057,metal,0);
  g.box(c[0],c[1]-.10,c[2],1,.19,.48,[.38,.41,.44],0);
  g.box(c[0],c[1]-.13,c[2],.85,.035,.38,side>0?[1,.65,.35]:[.58,.80,1],6);
 }
 for(let start=-64;start<path.length+230;start+=96){
  const g=new Geometry(),end=start+96;
  for(let s=start;s<end;s+=4){
   let a=path.at(s),b=path.at(s+4);
   const strip=(x1,x2,y,col,kind,y2=y)=>{
    const uv=[[x1,s],[x2,s],[x2,s+4],[x1,s+4]];
    g.quad(path.point(s,x1,y),path.point(s,x2,y2),path.point(s+4,x2,y2),path.point(s+4,x1,y),col,kind,uv,[0,1,0]);
   };
   strip(-width,width,0,white,1);
   for(const side of [-1,1]){
    strip(side*width,side*(width+(desert?4.6:4)),desert?-.014:.105,white,desert?4:3);
    strip(side*(width+(desert?4.6:4)),side*345,-.13,white,desert?4:3,desert?-.8:-.25);
    if(!desert){
     const xa=side*(width+.10),xb=side*(width+.38);
     g.quad(path.point(s,xa,.09),path.point(s+4,xa,.09),path.point(s+4,xb,.67),path.point(s,xb,.67),concrete,9,[[0,0],[4,0],[4,.6],[0,.6]]);
     strip(xb,side*(width+.64),.68,concrete,9);
     if(s%12===0)g.box(...path.point(s,side*(width+.25),.7),.075,.072,.24,side>0?[1,.45,.20]:[.9,.86,.54],6);
    }else if(Math.floor((s+128)/160)%5===2){
     let x=side*(width+1),p=path.point(s,x,.42),q=path.point(s+4,x,.42);
     g.tube(p,q,.065,.065,metal,0,6);if(s%8===0)g.tube(path.point(s,x),p,.075,.075,metal);
    }
   }
   if(!desert && s%32===0){lamp(g,s,1);lamp(g,s,-1);}
   if(desert && s%24===0){
    const side=rng()<.5?-1:1;
    cactus(g,s,side*(width+4.5+rng()*18));
    for(let j=0;j<5;j++){
     let pos=path.point(s+rng()*12,side*(width+3+rng()*43)),r=.2+rng()*.7;
     g.tube(pos,add(pos,[r*.2,r*.55,0]),r,r*.56,[.40,.35,.23],5,5);
    }
   }
   if(desert&&s%56===0){
    let a=path.point(s,width+8),b=path.point(s+56,width+8),h=7.1;
    g.tube(a,add(a,[0,h,0]),.13,.09,[.35,.24,.17]);g.box(a[0],a[1]+h-.3,a[2],1.9,.12,.14,[.29,.22,.16]);
    for(let q of [-.7,.7]){
     let p=add(a,[q,h,0]),m=add(scale(add(a,b),.5),[q,h-1.0,0]),e=add(b,[q,h,0]);
     g.tube(p,m,.023,.023,[.14,.13,.11],0,4);g.tube(m,e,.023,.023,[.14,.13,.11],0,4);
    }
   }
  }
  if(desert){for(let j=0;j<3;j++)mesa(g,start+rng()*96,j%2?1:-1,68+rng()*125);}
  else{
   for(const side of [-1,1]){
    for(let s=start+4;s<end;s+=22+rng()*10)building(g,s,side,8+rng()*5,false);
    for(let s=start;s<end;s+=28+rng()*16)building(g,s,side,47+rng()*44,true);
   }
   if(start>200 && (start+64)%480===0){let p=path.point(start,0,6.3);g.box(p[0],p[1],p[2],80,1.1,9,[.33,.35,.39],9);g.box(p[0],p[1]+1.12,p[2]-4,80,.7,.32,metal,0);}
  }
  const sector=Math.round((start+64)/96);
  if(sector%4===2)makeSign(g,start+53,1,desert?4+(sector%3):1+(sector%3));
  if(start<=36&&end>36)gantry(g,36,0);
  if(start<=path.length&&end>path.length)gantry(g,path.length,7);
  if(!desert && sector%9===5)gantry(g,start+70,2);
  pieces.push({start,end,g});
 }
 return pieces;
}
