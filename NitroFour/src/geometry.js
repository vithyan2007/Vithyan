'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)), lerp=(a,b,t)=>a+(b-a)*t;
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const scale=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>scale(a,1/(Math.hypot(...a)||1));
const white=[1,1,1], black=[.035,.037,.042];
function multiply(a,b){
 const out=new Float32Array(16);
 for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)out[j*4+i]+=a[k*4+i]*b[j*4+k];
 return out;
}
function transform(x=0,y=0,z=0,h=0,p=0,r=0){
 const a=Math.cos(h),b=Math.sin(h),c=Math.cos(p),d=Math.sin(p),e=Math.cos(r),f=Math.sin(r);
 return new Float32Array([a*e-b*d*f,c*f,-b*e-a*d*f,0,-a*f-b*d*e,c*e,b*f-a*d*e,0,b*c,-d,a*c,0,x,y,z,1]);
}
function viewMatrix(eye,target,aspect,fov){
 const f=unit(sub(target,eye)),r=unit(cross(f,[0,1,0])),u=cross(r,f);
 const v=[r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(r,eye),-dot(u,eye),dot(f,eye),1];
 const q=1/Math.tan(fov/2),near=.16,far=900;
 return {vp:multiply([q/aspect,0,0,0,0,q,0,0,0,0,(far+near)/(near-far),-1,0,0,2*near*far/(near-far),0],v),f,r,u,q};
}
function randomSeed(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
class Geometry {
 constructor(){this.data=[];}
 tri(a,b,c,color=white,kind=0,uv=[[0,0],[1,0],[1,1]],normal=null){
  const n=normal||unit(cross(sub(b,a),sub(c,a)));
  for(const [i,p] of [a,b,c].entries())this.data.push(...p,...n,...color,...uv[i],kind);
 }
 quad(a,b,c,d,col=white,k=0,uv=[[0,0],[1,0],[1,1],[0,1]],n=null){
  this.tri(a,b,c,col,k,[uv[0],uv[1],uv[2]],n);this.tri(a,c,d,col,k,[uv[0],uv[2],uv[3]],n);
 }
 box(x,y,z,w,h,l,col,k=0){
  const a=x-w/2,b=x+w/2,c=z-l/2,d=z+l/2,t=y+h;
  this.quad([a,y,d],[b,y,d],[b,t,d],[a,t,d],col,k,undefined,[0,0,1]);
  this.quad([b,y,c],[a,y,c],[a,t,c],[b,t,c],col,k,undefined,[0,0,-1]);
  this.quad([a,y,c],[a,y,d],[a,t,d],[a,t,c],col,k,undefined,[-1,0,0]);
  this.quad([b,y,d],[b,y,c],[b,t,c],[b,t,d],col,k,undefined,[1,0,0]);
  this.quad([a,t,d],[b,t,d],[b,t,c],[a,t,c],col,k,undefined,[0,1,0]);
  this.quad([a,y,c],[b,y,c],[b,y,d],[a,y,d],col,k,undefined,[0,-1,0]);
 }
 tube(a,b,rad,rad2,col,k=0,sides=8){
  const axis=unit(sub(b,a)),v=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),w=cross(axis,v);
  let prev;
  for(let i=0;i<=sides;i++){
   const t=i*2*Math.PI/sides,dir=add(scale(v,Math.cos(t)),scale(w,Math.sin(t)));
   const p=[add(a,scale(dir,rad)),add(b,scale(dir,rad2))];
   if(prev){this.quad(prev[0],p[0],p[1],prev[1],col,k,undefined,unit(sub(add(prev[0],p[0]),scale(a,2))));this.tri(b,prev[1],p[1],col,k,undefined,axis);this.tri(a,p[0],prev[0],col,k,undefined,scale(axis,-1));}
   prev=p;
  }
 }
}
function interpolate(points,t){
 let i=1;while(i<points.length-1 && t>points[i][0])i++;
 let a=points[i-1],b=points[i];
 return lerp(a[1],b[1],clamp((t-a[0])/(b[0]-a[0]),0,1));
}
const vehicles=[
 {name:'Vithyan',model:'1969 Dodge Charger R/T',short:'Charger R/T',tag:'Supercharged V8',accent:'#e65a39',len:5.28,w:1.95,h:1.39,wheels:[.187,.743],wr:.342,
  deck:[[0,.58],[.08,.655],[.35,.68],[.68,.70],[.91,.68],[1,.64]],roof:[[0,.58],[.33,.68],[.43,.94],[.47,.995],[.60,1],[.67,.96],[.82,.72],[.9,.68],[1,.64]]},
 {name:'Rahul',model:'1958 Chevrolet Impala',short:'Impala Convertible',tag:'Chrome & whitewalls',accent:'#ee4e46',len:5.31,w:2.00,h:1.43,wheels:[.166,.751],wr:.337,
  deck:[[0,.61],[.05,.68],[.36,.70],[.55,.66],[.72,.71],[.93,.70],[1,.66]],roof:[[0,.61],[.36,.7],[.55,.66],[.72,.71],[1,.66]]},
 {name:'Hisny',model:'BMW M4 Competition G82',short:'M4 Competition',tag:'Twin-turbo inline-six',accent:'#f2bc32',len:4.8,w:1.89,h:1.4,wheels:[.187,.804],wr:.355,
  deck:[[0,.42],[.06,.56],[.31,.65],[.48,.67],[.80,.68],[.96,.69],[1,.695]],roof:[[0,.42],[.07,.56],[.32,.66],[.405,.86],[.47,.975],[.54,1],[.65,.982],[.73,.92],[.86,.71],[.96,.69],[1,.695]]},
 {name:'Zayaan',model:'Dodge Challenger SRT Hellcat',short:'Challenger Hellcat',tag:'Widebody V8',accent:'#adbdc6',len:5.03,w:2.00,h:1.44,wheels:[.186,.798],wr:.354,
  deck:[[0,.53],[.06,.61],[.34,.67],[.7,.70],[.87,.68],[1,.65]],roof:[[0,.53],[.07,.62],[.31,.67],[.43,.93],[.49,.99],[.65,1],[.72,.97],[.85,.74],[.93,.66],[1,.65]]}
];
function buildVehicle(id){
 const v=vehicles[id],g=new Geometry(),wheels=[],L=v.len,W=v.w,H=v.h,R=v.wr,body=20,metal=[.69,.72,.76],trim=21;
 const paint=[[.045,.048,.052],[.68,.026,.014],[.93,.58,.024],[.035,.04,.041]][id];
 let sections=[];
 const stations=new Set([0,.008,.02,.04,.06,.085,.94,.97,.99,1,...v.deck.map(x=>x[0]),...v.roof.map(x=>x[0])]);
 for(let j=0;j<=85;j++)stations.add(j/85);
 for(const t of [...stations].sort((a,b)=>a-b)){
  const z=(t-.5)*L,deck=interpolate(v.deck,t)*H,roof=Math.max(deck,interpolate(v.roof,t)*H);
  let wheelArch=0;for(const axle of v.wheels){let dz=(t-axle)*L;if(Math.abs(dz)<R*1.10)wheelArch=Math.max(wheelArch,R+Math.sqrt(Math.max(0,(R*1.10)**2-dz**2)));}
  const bottom=Math.max(wheelArch,.185+Math.max(0,.105-t, t-.91)*1.75);
  const width=W*.5*interpolate([[0,.84],[.022,.934],[.07,.989],[.2,1],[.49,.963],[.77,1],[.96,.978],[1,.90]],t);
  const shoulder=Math.max(deck,bottom+.04),roofWidth=width*(1-.30*clamp((roof-deck)/(.32*H),0,1));
  sections.push([[-width*.90,bottom,z],[-width,bottom+.048,z],[-width,shoulder-.09,z],[-width*.964,shoulder,z],
    [-roofWidth*.96,roof-.015,z],[-roofWidth*.80,roof+.009,z],[0,roof+.023,z],
    [roofWidth*.80,roof+.009,z],[roofWidth*.96,roof-.015,z],[width*.964,shoulder,z],[width,shoulder-.09,z],[width,bottom+.048,z],[width*.90,bottom,z]]);
 }
 for(let i=1;i<sections.length;i++)for(let j=0;j<sections[i].length-1;j++){
  if(id===1 && j>=3 && j<=8 && sections[i][0][2]>-.10*L && sections[i][0][2]<.259*L)continue;
  let a=sections[i-1][j],b=sections[i-1][j+1],c=sections[i][j+1],d=sections[i][j];
  g.quad(a,d,c,b,white,body);
 }
 for(const end of [0,sections.length-1]){
  const s=sections[end],normal=[0,0,end?1:-1],center=[0,(s[0][1]+s[6][1])*.5,s[0][2]];
  for(let i=0;i<s.length;i++)g.tri(s[i],s[(i+1)%s.length],center,white,body,undefined,normal);
 }
 g.box(0,.19,0,W*.85,.12,L*.83,black,trim);
 // Separate road wheels rotate about their hubs. Sidewall/rim pixels come from the same car.
 for(const [ax,axle] of v.wheels.entries())for(const side of [-1,1]){
  const wheel=new Geometry(),depth=.21,x=side*(W*.5-.065),z=(axle-.5)*L;
  const sideUV=(a,r)=>[axle+Math.cos(a)*r/L,1-(R+Math.sin(a)*r)/H];
  const steps=48;
  for(let j=0;j<steps;j++){
   let a=j*Math.PI*2/steps,b=(j+1)*Math.PI*2/steps;
   const point=(t,offset,rad)=>[side*offset,Math.sin(t)*rad,Math.cos(t)*rad];
   wheel.quad(point(a,-depth,R*.95),point(b,-depth,R*.95),point(b,-.018,R),point(a,-.018,R),[.044,.047,.051],trim);
   wheel.quad(point(a,-.018,R),point(b,-.018,R),point(b,.004,R*.96),point(a,.004,R*.96),[.059,.061,.061],trim);
   wheel.tri([side*.008,0,0],point(a,.005,R*.965),point(b,.005,R*.965),white,22,[sideUV(a,0),sideUV(a,R*.965),sideUV(b,R*.965)],[side,0,0]);
  } wheels.push({geo:wheel,x,z,front:ax===0});
 }
 for(const s of [-1,1]){
  g.tube([s*W*.43,H*.66,-L*.12],[s*W*.53,H*.69,-L*.13],.018,.025,metal,trim);
  g.box(s*W*.535,H*.67,-L*.13,.13,.077,.15,id===1?metal:paint,trim);
  // Recess each exhaust outlet into the lower valance.
  const pipes=id===2?[-.055,.055]:[0],radius=id===2?.043:.049;
  for(const dx of pipes){
   const x=s*W*(id===2?.29:.315)+dx,y=id===1?.355:.315;
   g.tube([x,y,L*.473],[x,y,L*.499],radius,radius,[.28,.29,.29],trim,20);
   g.tube([x,y,L*.499],[x,y,L*.4997],radius*.79,radius*.77,[.016,.018,.018],trim,20);
  }
 }
 if(id===0){
  g.box(0,H*.65,-L*.293,.40,.12,.54,[.32,.34,.36],trim);
  g.tube([0,H*.81,-L*.338],[0,H*.81,-L*.24],.165,.16,metal,trim,20);
  g.box(0,H*.845,-L*.31,.37,.09,.32,[.42,.44,.47],trim);
  for(const x of [-.14,0,.14]){
   g.tube([x,H*.918,-L*.315],[x,H*.918,-L*.36],.074,.073,metal,trim,18);
   g.tube([x,H*.918,-L*.36],[x,H*.918,-L*.364],.056,.054,[.55,.085,.046],trim,18);
  }
 }
 if(id===1){
  const leather=[.55,.037,.027];
  g.box(0,.32,.15,W*.76,.21,L*.37,[.18,.027,.024],trim);
  for(const s of [-1,1]){
   g.box(s*.43,.46,-.12,.60,.13,.53,leather,trim);
   const cx=s*.43;
   for(let j=0;j<13;j++){
    const u=(j-6)/6, xx=cx+u*.264, hh=.325-.036*u*u;
    const upper=[xx,.55+hh,.070+.027*u*u],lower=[xx,.52,-.015+.022*u*u];
    g.tube(lower,upper,.030,.027,j%3===0?[.57,.076,.045]:[.49,.043,.034],trim,10);
   }
   g.tube([cx-.27,.54,.032],[cx-.27,.848,.091],.036,.035,[.41,.038,.028],trim,12);
   g.tube([cx+.27,.54,.032],[cx+.27,.848,.091],.036,.035,[.41,.038,.028],trim,12);
   g.box(s*.91,.66,.28,.11,.25,1.43,leather,trim);
   const a=[s*.88,H*.69,-L*.16],b=[s*.80,H,-L*.091];
   g.tube(a,b,.025,.024,metal,trim);
  }
  g.box(0,.55,.91,1.54,.31,.33,leather,trim);g.box(0,.44,.65,1.48,.14,.42,leather,trim);
  g.tube([-.81,H,-L*.091],[.81,H,-L*.091],.026,.026,metal,trim);
  g.quad([-.88,H*.69,-L*.16],[.88,H*.69,-L*.16],[.80,H,-L*.091],[-.80,H,-L*.091],[.30,.44,.48],24);
  // Rahul's suit, head, and front/back reference portraits occupy the driver's seat.
  g.tube([-.43,.58,.03],[-.43,.955,.055],.21,.18,[.52,.46,.45],trim,12);
  g.box(-.43,.96,.035,.17,.17,.16,[.48,.29,.20],trim);
  const hx=-.43,hy=1.17,hz=.025;
  for(let row=0;row<10;row++)for(let j=0;j<20;j++){
   const point=(r,c)=>{let lat=-Math.PI/2+Math.PI*r/10,az=2*Math.PI*c/20;return [hx+.135*Math.cos(lat)*Math.sin(az),hy+.169*Math.sin(lat),hz+.123*Math.cos(lat)*Math.cos(az)];};
   let a=point(row,j),b=point(row,j+1),c=point(row+1,j+1),d=point(row+1,j);
   const front=(a[2]+b[2])*.5<hz,uv=p=>[clamp(.50+(p[0]-hx)*(front?-2.6:2.6),.05,.95),clamp(.46-(p[1]-hy)*2.55,.03,.94)];
   g.quad(a,b,c,d,white,front?25:26,[uv(a),uv(b),uv(c),uv(d)]);
  }
  for(const s of [-1,1])g.tube([-.43+s*.155,.91,.03],[-.43+s*.14,.83,-.27],.065,.05,[.53,.48,.46],trim);
 }
 if(id===3){g.box(0,H*.665,L*.466,W*.90,.045,.20,[.055,.057,.06],trim);}
 return {body:g,wheels};
}
