#include "../src/race.cpp"
#include <cassert>
#include <cstdio>
int main(){
 using namespace race;
 for(int id=0;id<4;id++){
  race_start(id);assert(cars[0].id==id&&level==0&&phase==1);
  for(int i=0;i<200;i++)race_tick(0);
  assert(phase==2);
  for(int i=0;i<180;i++)race_tick(GAS);
  assert(cars[0].speed>65&&cars[0].z>80);
  for(int i=1;i<4;i++)cars[i].z+=1500;
  float before=cars[0].speed;for(int i=0;i<30;i++)race_tick(BRAKE);
  assert(cars[0].speed<before-20);
  cars[0].x=0;cars[0].speed=60;before=nitro;race_tick(GAS|BOOST);assert(nitro<before);
  before=cars[0].x;for(int i=0;i<15;i++)race_tick(GAS|RIGHT|DRIFT);assert(cars[0].x>before&&drift>.5f);
  race_pause(1);before=timer;race_tick(GAS);assert(timer==before);race_pause(0);
  cars[0].x=1.8f;cars[0].speed=80;for(int i=0;i<60;i++)race_tick(GAS);assert(cars[0].speed<60);
 }
 race_start(0);for(int stage=0;stage<5;stage++){
  assert(level==stage);for(int i=0;i<200;i++)race_tick(0);
  // Finish the circuit in first place to verify progression boundaries.
  cars[0].z=LENGTH-.1f;cars[0].speed=80;for(int i=1;i<4;i++)cars[i].z=100;
  race_tick(GAS);assert(phase==3&&finished==1);race_next();
 }
 assert(phase==4&&level==4);
 race_start(0);phase=2;cars[0].z=LENGTH-.1f;cars[0].speed=80;
 for(int i=1;i<4;i++)cars[i].z=LENGTH+100;
 race_tick(GAS);assert(finished==4);race_next();assert(level==0&&phase==1);
 race_start(0);phase=2;cars[0].speed=70;cars[1].z=2;cars[1].x=0;race_tick(GAS);assert(hit>0&&cars[0].speed<50);
 std::puts("PASS: 4 cars, acceleration, braking, steering, drift, nitro, off-road, pause, collision, retry, exactly 5 races.");
}
