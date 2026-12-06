'use strict';
const skyVS=`#version 300 es
precision highp float;
out vec2 screen;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);screen=p*2.-1.;gl_Position=vec4(screen,.99999,1.);}`;
const noiseGL=`
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return .52*noise(p)+.26*noise(p*2.07+3.4)+.14*noise(p*4.13+7.7)+.08*noise(p*8.25+15.);}`;
const skyFS=`#version 300 es
precision highp float;
in vec2 screen;out vec4 pixel;
uniform vec3 camF,camR,camU;uniform vec2 lens;uniform float day,clock;
${noiseGL}
void main(){
 vec3 d=normalize(camF+camR*screen.x*lens.x+camU*screen.y*lens.y);
 float y=d.y,az=atan(d.x,-d.z),h=clamp(y,0.,1.);
 vec3 col=mix(vec3(.113,.144,.213),vec3(.013,.022,.060),pow(h,.48));
 vec3 sunDir=normalize(vec3(-.45,.36,-.80));float sun=max(0.,dot(d,sunDir));
 if(day>.5){
  col=mix(vec3(.86,.755,.638),vec3(.193,.468,.672),smoothstep(-.03,.65,h));
  vec2 skyP=d.xz/(max(y,0.)+.19)*2.8;
  float clouds=smoothstep(.54,.82,fbm(skyP+vec2(0,clock*.0018)))*smoothstep(.0,.23,h);
  col=mix(col,vec3(.96,.88,.79),clouds*.68);
  col+=vec3(.31,.22,.115)*pow(sun,15.)+vec3(.35,.3,.20)*smoothstep(.9985,.9997,sun);
  for(int k=0;k<4;k++){
   float n=float(k),peak=.058+.046*noise(vec2(az*9.+31.*n,n))+.085*fbm(vec2(az*(9.+n*2.)+n*15.,n*7.))-.022*n;
   vec3 tint=mix(vec3(.61,.52,.49),vec3(.56,.34,.244),n/3.);
   col=mix(col,tint+(fbm(vec2(az*82.,y*98.))-.5)*.06,1.-smoothstep(peak-.002,peak+.002,y));
  }
 }else{
  vec3 moonDir=normalize(vec3(-.43,.36,-.85));float moon=dot(d,moonDir);
  col+=vec3(.13,.16,.23)*pow(max(0.,moon),47.)+vec3(.68,.76,.82)*smoothstep(.99978,.99986,moon);
  float star=hash(floor(vec2(az,y)*810.));
  col+=smoothstep(.9982,.9999,star)*.34*smoothstep(.045,.38,y);
  col+=vec3(.068,.027,.055)*(1.-smoothstep(0.,.23,abs(y)))*noise(vec2(az*7.,3.));
 }
 pixel=vec4(col,1.);
}`;
const sceneVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;layout(location=1) in vec3 normal;layout(location=2) in vec3 color;
layout(location=3) in vec2 tex;layout(location=4) in float material;
uniform mat4 vp,model;
out vec3 world,local,wn,ln,tint;out vec2 uv;flat out int kind;
void main(){vec4 p=model*vec4(pos,1.);world=p.xyz;local=pos;wn=mat3(model)*normal;ln=normal;tint=color;uv=tex;kind=int(material+.5);gl_Position=vp*p;}`;
const sceneFS=`#version 300 es
precision highp float;
in vec3 world,local,wn,ln,tint;in vec2 uv;flat in int kind;out vec4 pixel;
uniform vec3 eye,dims;uniform float day,clock,brake,heat,finish;
uniform sampler2D sheet,signs,faceTex,backTex;
${noiseGL}
vec3 panel(vec2 p,vec2 cell){return texture(sheet,(cell+clamp(p,.0,1.)*vec2(.9921875,.984375)+vec2(.00390625,.0078125))*.5).rgb;}
float line(float x,float width){float aa=min(fwidth(x)*.75,.45);return 1.-smoothstep(width-aa,width+aa,abs(x));}
float dash(float x,float period,float length){float z=abs(mod(x+period*.5,period)-period*.5);return 1.-smoothstep(length*.5-.07,length*.5+.07,z);}
void main(){
 vec3 n=normalize(wn),nn=normalize(ln),V=normalize(eye-world),col=tint;
 float dist=length(eye-world),light=max(0.,dot(n,normalize(vec3(-.52,.79,-.36))));
 if(kind==1){
  float x=uv.x,s=uv.y,edge=mix(8.2,7.6,day);
  float grain=noise(world.xz*26.)-.5,coarse=fbm(world.xz*.38),broad=noise(world.xz*.055);
  float wear=exp(-pow((abs(mod(x+1.82,3.62)-1.81)-.82)*3.1,2.));
  col=mix(vec3(.084,.098,.124),vec3(.286,.271,.251),day)*( .82+.28*coarse+.17*broad);
  col+=grain*mix(.026,.060,day)*exp(-dist*.012);
  col-=wear*mix(.009,.021,day);
  float seam=line(x+.042*sin(s*.27),.017)*.5+line(mod(s,67.)-32.+.12*sin(x*2.),.023)*.35;
  col*=1.-seam*.45;
  float whiteLine=line(abs(x)-(edge-.43),.092);
  float lanes=max(line(abs(x)-3.62,.082),line(x,.078)*(1.-day))*dash(s,11.,4.5);
  vec3 paint=mix(vec3(.67,.70,.72),vec3(.88,.84,.70),day);
  col=mix(col,paint,max(whiteLine,lanes)*(.71+.15*coarse));
  if(day>.5){float center=max(line(x-.117,.036),line(x+.117,.036));col=mix(col,vec3(.89,.64,.22),center*.87);}
  else{
   float ds=mod(s+16.,32.)-16.,gx=abs(x)-(edge-2.4);
   float pool=exp(-ds*ds/85.-gx*gx/25.);
   vec3 lamp=mix(vec3(.28,.52,.78),vec3(.94,.46,.20),smoothstep(-1.,1.,x));
   float fleck=.27+noise(vec2(x*4.7,s*.49))*.7;
   col+=lamp*pool*(.11+.15*fleck);
   float refl=exp(-gx*gx/(1.3+.17*abs(ds)))*exp(-abs(ds)*.079);
   col+=lamp*refl*(.27+grain*.20)*(.33+1.1*broad);
   float reflection=pow(abs(x)/edge,1.7)*(.18+.82*noise(vec2(x*6.,s*.12)));
   vec3 window=mix(vec3(.08,.19,.24),vec3(.30,.15,.069),noise(vec2(s*.061,x*.35)));
   col+=window*reflection*fleck*.45;
   col+=vec3(.055,.082,.1)*pow(1.-max(n.y*V.y,0.),5.)*coarse;
  }
  float check=max(step(abs(s-36.),1.05),step(abs(s-finish),1.05));
  if(check>.5)col=mix(vec3(.08),vec3(.71,.69,.62),mod(floor(x/.54)+floor(s/.54),2.))*(.82+.12*coarse);
 }else if(kind==2){
  vec2 wall=abs(n.x)>.55?world.zy:world.xy;
  vec2 grid=wall/vec2(1.64,2.75),f=fract(grid);vec2 cell=floor(grid);
  float band=smoothstep(.12,.18,f.x)*(1.-smoothstep(.80,.88,f.x))*smoothstep(.22,.265,f.y)*(1.-smoothstep(.69,.74,f.y));
  float random=hash(cell+floor(tint.r*30.)),block=hash(vec2(floor(wall.x/18.),floor(wall.y/12.)));
  col=vec3(.065,.083,.11)*tint*(.86+.24*noise(wall*.85));
  vec3 lit=mix(vec3(.28,.58,.73),vec3(1.,.65,.35),smoothstep(.25,.86,block));
  float lights=smoothstep(.43,.74,random)*(.30+.70*block);
  float glass=1.-step(.8,abs(n.y));
  float mullion=.73+.27*smoothstep(.014,.05,abs(f.x-.48));
  float blinds=.91+.09*sin(f.y*99.+cell.x);
  float room= .66+.34*smoothstep(.12,.8,f.y);
  col+=band*lit*(.029+lights*.87)*glass*mullion*blinds*room;
  col+=vec3(.042,.058,.085)*band*(1.-lights)*smoothstep(.16,.7,f.y);
  col+=vec3(.029,.033,.042)*(1.-smoothstep(.02,.065,abs(f.y-.82)))*glass;
  float office=step(.60,hash(floor(cell/vec2(4.,2.))))*step(.71,f.x)*step(f.y,.24);
  col+=vec3(.025,.028,.033)*office*glass;
  col*=.81+.19*smoothstep(.02,.15,f.y);
 }else if(kind==3){
  vec2 cell=fract(world.xz*.75);float joint=min(min(cell.x,cell.y),min(1.-cell.x,1.-cell.y));
  col=vec3(.103,.116,.143)*(.83+.30*noise(world.xz*4.))*(.82+.18*smoothstep(0.,.035,joint));
 }else if(kind==4){
  float dune=fbm(world.xz*.05),grit=noise(world.xz*11.);
  float ripple=.5+.5*sin(world.x*4.2+world.z*.85+fbm(world.xz*.40)*7.);
  col=mix(vec3(.60,.40,.259),vec3(.87,.67,.427),dune);
  col+=(grit-.5)*.074*exp(-dist*.007)+ripple*.022;
 }else if(kind==5){
  float strata=fbm(vec2(world.x+world.z,world.y*8.)*.36);
  float erosion=fbm(vec2(world.x+world.z*.6,world.y*.4)*.74);
  col=tint*(.61+.30*light+.22*strata+.17*erosion)+vec3(.029,.018,.012)*sin(world.y*4.+noise(world.xz*.12)*5.);
 }else if(kind==6){col=tint*(1.08+.13*(1.-day));}
 else if(kind==8){col=tint*(.64+.41*light+.065*noise(world.xz*11.));}
 else if(kind==9){col=tint*mix(.40,.85,day)*(.81+.22*noise(world.xz*2.3));}
 else if(kind==10){col=texture(signs,uv).rgb*mix(.89,.98,day);}
 else if(kind==11){float r=length(uv*2.-1.);pixel=vec4(vec3(.012,.011,.015),(1.-smoothstep(.25,1.,r))*.49);return;}
 else if(kind==12){float r=length(uv*2.-1.);pixel=vec4(tint,(1.-smoothstep(.0,1.,r))*.32);return;}
 else if(kind>=20){
  vec3 base=tint;
  if(kind==20){
   float xx=local.x/dims.x+.5,yy=1.-local.y/dims.y,zz=local.z/dims.z+.5;
   vec3 side=panel(vec2(zz,yy),vec2(0,0));
   vec3 end=nn.z>.0?panel(vec2(xx,yy),vec2(0,1)):panel(vec2(1.-xx,yy),vec2(1,0));
   vec3 top=panel(vec2(.013+zz*.968,.5+(xx-.5)*.872),vec2(1,1));
   vec3 weights=pow(abs(nn),vec3(3.8));weights/=max(.0001,weights.x+weights.y+weights.z);
   base=side*weights.x+end*weights.z+top*weights.y;
   if(nn.z>.45 && base.r>base.b*1.8 && base.r>base.g*1.9) base+=vec3(.22+.3*brake,.018,.008)*base.r;
  }else if(kind==22)base=panel(uv,vec2(0,0));
  else if(kind==25)base=texture(faceTex,uv).rgb;
  else if(kind==26)base=texture(backTex,uv).rgb;
  float facing=abs(dot(n,V)),fres=pow(1.-facing,3.);
  float sheen=pow(max(0.,dot(reflect(-normalize(vec3(-.47,.82,-.33)),n),V)),38.);
  float street=.5+.5*cos((world.z+world.x*.12)*.19);
  col=base*mix(.81+.21*max(n.y,0.)+.085*street,.79+.34*light,day);
  if(kind==20||kind==21||kind==24){
   col+=fres*mix(vec3(.074,.113,.16),vec3(.117,.16,.196),day)+sheen*mix(.22,.42,day);
   if(day<.5)col+=fres*street*vec3(.077,.030,.016);
  }
  if(kind==24){pixel=vec4(col,.29+.25*fres);return;}
 }else col=tint*mix(.41+.14*light,.69+.34*light,day);
 vec3 fog=mix(vec3(.094,.118,.165),vec3(.81,.674,.53),day);
 float haze=1.-exp(-dist*mix(.0041,.0024,day));
 col=mix(col,fog,haze*.9);
 pixel=vec4(col,1.);
}`;
