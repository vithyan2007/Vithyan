// Nightshift: deterministic 60 Hz racing simulation. Browser code only renders it.
#include <cmath>
#include <algorithm>
#include <array>
#ifdef __EMSCRIPTEN__
#include <emscripten/emscripten.h>
#define API EMSCRIPTEN_KEEPALIVE
#else
#define API
#endif
namespace race {
constexpr float DT=1.f/60, SEG=8, LENGTH=4800;
constexpr int N=600;
enum Input { LEFT=1, RIGHT=2, GAS=4, BRAKE=8, DRIFT=16, BOOST=32 };
struct Car {float z=0,x=0,speed=0;int id=0;float bump=0;};
struct Tune {float speed,accel,handling;};
// Fictional game balancing; these are not specifications of real vehicles.
constexpr Tune tunes[4]={{89,27,1.84f},{86,25,1.72f},{87,26,1.80f},{88,28,1.94f}};
std::array<float,N> curves{};
std::array<Car,4> cars{};
std::array<float,128> data{};
int selected=0,level=0,phase=0,position=1,previous=0,finished=0;
bool paused=false;
float timer=0,countdown=3.2f,nitro=100,steer=0,drift=0,hit=0,finishTime=0,best=0;
float cap(float v,float a,float b){return std::max(a,std::min(b,v));}
float curve(float z){int n=int(std::max(0.f,z)/SEG)%N;return curves[n];}
float wrapDelta(float a,float b){float d=a-b;while(d>LENGTH/2)d-=LENGTH;while(d<-LENGTH/2)d+=LENGTH;return d;}
void makeTrack(){
 for(int i=0;i<N;i++){
  float a=0;
  if(i>55&&i<560){
   float t=float(i-55)/505;
   a=std::sin(t*3.14159265f*6+level*.35f)*std::sin(t*3.14159265f);
   a*=.70f+level*.11f;
  }
  curves[i]=a;
 }
}
void reset(){
 makeTrack();timer=0;countdown=3.2f;phase=1;paused=false;nitro=100;steer=drift=hit=0;finished=0;previous=0;finishTime=0;
 cars[0]={0,0,0,selected,0};int j=1;
 for(int id=0;id<4;id++)if(id!=selected){cars[j]={float(12+j*16),j%2?.48f:-.48f,0,id,0};j++;}
}
void tick(int input){
 if(paused||phase==0||phase>=3)return;
 if(phase==1){countdown-=DT;if(countdown<=0)phase=2;return;}
 timer+=DT;hit=std::max(0.f,hit-DT);Car&p=cars[0];const auto&t=tunes[p.id];float k=curve(p.z),ratio=p.speed/t.speed;
 float axis=((input&RIGHT)?1.f:0.f)-((input&LEFT)?1.f:0.f);
 bool sliding=(input&DRIFT)&&std::abs(axis)>.1f&&p.speed>30;
 float target=axis*(sliding?1.30f:1.f);steer+=(target-steer)*std::min(1.f,DT*8);
 drift+=(float(sliding)-drift)*std::min(1.f,DT*8);
 bool boost=(input&BOOST)&&nitro>1&&p.speed>12&&std::abs(p.x)<1.15f;
 if(boost)nitro=std::max(0.f,nitro-DT*27);else nitro=std::min(100.f,nitro+DT*(sliding?14.f:5.5f));
 float vmax=t.speed+(boost?23:0),accel=(input&GAS)?t.accel: -7.f;
 if(boost)accel+=20;
 if(input&BRAKE)accel=-52;
 if(sliding)accel-=7;
 if(p.speed>vmax)accel=std::min(accel,-22.f);
 if(std::abs(p.x)>1.12f){accel-=42;if(p.speed>45)accel-=30;}
 p.speed=cap(p.speed+accel*DT,0,vmax+8);
 p.x+=steer*t.handling*DT*cap(ratio,.05f,1.1f)-k*ratio*ratio*DT*.81f;
 p.x=cap(p.x,-1.85f,1.85f);p.z+=p.speed*DT;
 // AI rivals stay on the road, negotiate turns and react to nearby traffic.
 for(int i=1;i<4;i++){
  Car&b=cars[i];float bend=curve(b.z),goal=tunes[b.id].speed*(.82f+level*.018f)-std::abs(bend)*10;
  goal+=2*std::sin(timer*.7f+i);b.speed+=cap(goal-b.speed,-18*DT,20*DT);b.z+=b.speed*DT;
  float lane=std::sin(b.z/290+i*2)*.48f-bend*.10f;
  if(std::abs(b.z-p.z)<24&&std::abs(b.x-p.x)<.28f)lane=p.x>.0f?-.60f:.60f;
  b.x+=(lane-b.x)*DT*1.8f;b.bump=std::max(0.f,b.bump-DT);
  if(std::abs(wrapDelta(b.z,p.z))<6&&std::abs(b.x-p.x)<.27f&&b.bump<=0){
   p.speed*=.62f;b.speed*=.90f;p.x+=(p.x>b.x?.18f:-.18f);hit=.3f;b.bump=.8f;
  }
 }
 position=1;for(int i=1;i<4;i++)if(cars[i].z>p.z)position++;
 if(p.z>=LENGTH){phase=3;finishTime=timer;finished=position;best=best==0?timer:std::min(best,timer);}
 previous=input;
}
}
extern "C" {
API void race_start(int id){race::selected=std::max(0,std::min(3,id));race::level=0;race::reset();}
API void race_tick(int input){race::tick(input);}
API void race_pause(int value){race::paused=value!=0;}
API void race_menu(){race::phase=0;}
API void race_next(){if(race::phase!=3)return;if(race::finished<=2){if(race::level==4){race::phase=4;return;}race::level++;}race::reset();}
API void race_retry(){race::reset();}
API float* race_track(){return race::curves.data();}
API float* race_state(){
 using namespace race;data.fill(0);data[0]=phase;data[1]=level;data[2]=timer;data[3]=countdown;data[4]=nitro;data[5]=position;data[6]=steer;data[7]=drift;data[8]=hit;data[9]=paused;data[10]=finished;data[11]=finishTime;data[12]=best;data[13]=LENGTH;
 for(int i=0;i<4;i++){int o=16+i*8;data[o]=cars[i].z;data[o+1]=cars[i].x;data[o+2]=cars[i].speed;data[o+3]=cars[i].id;data[o+4]=cars[i].bump;}return data.data();
}
}
