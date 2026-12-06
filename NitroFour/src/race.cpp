// Nitro Four. All distances are metres, angles radians and times seconds.
// The browser calls step() at 120 Hz and interpolates the resulting poses.
extern "C" double sin(double);
extern "C" double cos(double);
extern "C" double sqrt(double);
extern "C" double exp(double);

namespace {
constexpr int drivers = 4, maxSamples = 1100;
constexpr double spacing = 4.0;
struct Sample { float x, height, z, heading, curvature; };
struct Car {
    float distance, lane, speed, lateralSpeed, steer, charge, boost, yaw;
    float roll, pitch, wheel, hit, finish, cooldown, targetLane, decision;
};
struct Tune { float top, acceleration, grip, drag; };
constexpr Tune tune[] = {{72, 12.8f, .96f, .00182f}, {67, 12.2f, .94f, .00198f},
                         {74, 13.8f, 1.10f, .00169f}, {76, 13.4f, .98f, .00175f}};
Car cars[drivers];
Sample track[maxSamples];
int chosen, course, count, passCode, passSerial;
float clockTime, length, halfWidth;
bool ahead[drivers];
float lastRadio[drivers];
float clamp(float a, float lo, float hi) { return a < lo ? lo : a > hi ? hi : a; }
float absf(float v) { return v < 0 ? -v : v; }
float mix(float a, float b, float k) { return a + (b-a)*k; }
float wave(float x) { return static_cast<float>(sin(x)); }
float heading(float s) {
    if (course == 0) return .43f*wave(s/151)+.29f*wave(s/75)-.17f*wave(s/42);
    return .60f*wave(s/183)-.36f*wave(s/93)+.18f*wave(s/52);
}
float height(float s) {
    if (course == 0) return 2.2f*wave(s/143)+1.4f*wave(s/65);
    return 8.0f*wave(s/240)+3.0f*wave(s/82)-1.6f*wave(s/49);
}
float curve(float s) {
    int i = static_cast<int>(clamp(s/spacing,0,count-1));
    return track[i].curvature;
}
bool leads(int a, int b) {
    const Car &x = cars[a], &y = cars[b];
    if (x.finish > 0) return y.finish <= 0 || x.finish < y.finish || (x.finish == y.finish && a < b);
    if (y.finish > 0) return false;
    return x.distance > y.distance || (x.distance == y.distance && a < b);
}
void chooseLane(int id) {
    Car &c = cars[id];
    float best = -1e8f;
    for (int n=0;n<4;n++) {
        float lane = (n-1.5f)*3.6f;
        float score = -absf(lane-c.lane)*.65f - absf(lane-curve(c.distance+30)*170)*.14f;
        score += .35f*wave(clockTime*.4f+n+id);
        for (int j=0;j<drivers;j++) {
            if (j==id) continue;
            float gap = cars[j].distance-c.distance;
            if (gap > -7 && gap < 38 && absf(cars[j].lane-lane)<2.8f)
                score -= 30.0f/(1+absf(gap)*.045f);
        }
        if (score>best) { best=score; c.targetLane=lane; }
    }
}
}
extern "C" {
void reset(int driver, int map) {
    chosen = driver & 3; course = map & 1; length = course ? 3160 : 2640;
    halfWidth = course ? 7.6f : 8.2f;
    clockTime = -3.0f; passCode = -1; passSerial = 0;
    count = static_cast<int>((length+400)/spacing)+1;
    float x=0,z=0;
    for (int i=0;i<count;i++) {
        float d=i*spacing, h=heading(d);
        track[i] = {x,height(d),z,h,(heading(d+1)-heading(d-1))*.5f};
        float middle=heading(d+spacing*.5f);
        x += wave(middle)*spacing; z -= static_cast<float>(cos(middle))*spacing;
    }
    int slot=0;
    for (int i=0;i<drivers;i++) {
        int grid=i==chosen ? 3 : slot++;
        Car c={};
        c.distance = 23-grid*7.0f; c.lane=(grid%2 ? 1 : -1)*2.65f;
        c.charge=1; c.finish=-1; c.targetLane=c.lane; c.decision=.3f+i*.2f;
        cars[i]=c; lastRadio[i]=-10;
    }
    for (int i=0;i<drivers;i++) ahead[i]=leads(chosen,i);
}
void step(float dt,float throttle,float brake,float turn,float nitro,float handbrake) {
    dt=clamp(dt,0,.03f);
    float previous=clockTime;
    clockTime+=dt;
    if(clockTime<=0) return;
    if(previous<0) dt=clockTime;
    for (int i=0;i<drivers;i++) {
        Car &c=cars[i];
        float gas=throttle, stop=brake, steer=turn, boost=nitro, slide=handbrake;
        const Tune &t=tune[i];
        bool human=i==chosen;
        if(!human) {
            c.decision-=dt;
            if(c.decision<=0) { chooseLane(i); c.decision=.55f+.15f*i; }
            float bend=absf(curve(c.distance+34));
            float opponentPace = clamp((cars[chosen].distance-c.distance)*.025f,-4,3);
            float target=(course?59:56)+i*.75f +opponentPace -bend*650+2*wave(clockTime*.22f+i);
            gas=clamp((target-c.speed)*.55f,0,1); stop=clamp((c.speed-target)*.1f,0,.55f);
            steer=clamp((c.targetLane-c.lane)*.13f-c.lateralSpeed*.09f+
                        curve(c.distance)*c.speed*c.speed*.023f,-.85f,.85f);
            boost=0; slide=0;
        }
        if(c.finish>0) {gas=0;stop=.7f;steer=-c.lateralSpeed*.12f;boost=0;slide=0;}
        float grip=t.grip*(slide>.5f?.60f:1);
        c.steer=mix(c.steer,steer,clamp(dt*(human?7:5),0,1));
        bool offroad=absf(c.lane)>halfWidth-1.05f;
        bool drafting=false;
        for(int j=0;j<drivers;j++) {
            float gap=cars[j].distance-c.distance;
            if(j!=i && gap>4.3f && gap<24 && absf(cars[j].lane-c.lane)<2) drafting=true;
        }
        bool firing=boost>.5f && c.charge>.007f && c.speed>6 && !offroad && gas>.1f;
        c.boost=mix(c.boost,firing?1:0,clamp(dt*10,0,1));
        c.charge=clamp(c.charge+dt*(firing?-.21f:boost>.5f?0:drafting?.092f:.032f),0,1);
        float acceleration=gas*t.acceleration/(1+c.speed*.010f) + 12*c.boost
            - stop*24 - c.speed*c.speed*t.drag - (gas<.05f?1.15f:.35f)
            - (offroad ? 5+c.speed*.11f : 0) - slide*c.speed*.085f;
        float old=c.speed;
        c.speed=clamp(c.speed+acceleration*dt,0,t.top+17*c.boost);
        float steeringPower=clamp(c.speed*.95f,0,30)*grip;
        float lateral=c.steer*steeringPower-curve(c.distance)*c.speed*c.speed*.63f;
        c.lateralSpeed+=dt*(lateral-c.lateralSpeed*(slide>.5f?1.7f:2.65f));
        c.lane+=c.lateralSpeed*dt;
        float edge=halfWidth+(course?3.6f:.16f);
        if(absf(c.lane)>edge) {
            c.lane=clamp(c.lane,-edge,edge);
            if(absf(c.lateralSpeed)>1.3f) {c.hit=.8f;c.speed*=.96f;}
            c.lateralSpeed*=-.20f;
        }
        c.yaw=mix(c.yaw,clamp(c.lateralSpeed/(c.speed+8)+c.steer*.10f*slide,-.30f,.30f),dt*7);
        c.roll=mix(c.roll,c.steer*c.speed*.00092f,dt*5);
        c.pitch=mix(c.pitch,(c.speed-old)/(dt+.00001f)*.0016f,dt*4);
        c.wheel+=c.speed*dt/.35f; c.hit=clamp(c.hit-dt*2,0,1); c.cooldown-=dt;
        float start=c.distance; c.distance+=c.speed*dt;
        if(start<length && c.distance>=length && c.finish<0)
            c.finish=clockTime-dt+(length-start)/(c.speed+.00001f);
    }
    for(int i=0;i<drivers;i++) for(int j=i+1;j<drivers;j++) {
        Car &a=cars[i], &b=cars[j];
        float dz=a.distance-b.distance, dx=a.lane-b.lane;
        if(absf(dz)>=4.6f || absf(dx)>=1.94f || a.finish>0 || b.finish>0) continue;
        float shift=(1.94f-absf(dx))*.22f;
        float sign= dx==0 ? (i<j?-1:1) : (dx>0?1:-1);
        a.lane+=sign*shift; b.lane-=sign*shift;
        if(a.cooldown>0 || b.cooldown>0) continue;
        Car &rear=dz>0?b:a, &front=dz>0?a:b;
        float relative=clamp(rear.speed-front.speed,0,25);
        rear.speed=clamp(rear.speed-1.1f-relative*.55f,0,100);
        front.speed+=relative*.17f;
        a.hit=b.hit=.85f;a.cooldown=b.cooldown=.65f;
    }
    for(int i=0;i<drivers;i++) {
        if(i==chosen) continue;
        float gap=cars[chosen].distance-cars[i].distance;
        if(cars[chosen].finish>0 || cars[i].finish>0) continue;
        if((!ahead[i] && gap>1.2f) || (ahead[i] && gap< -1.2f)) {
            ahead[i]=gap>0;
            if(clockTime-lastRadio[i]>3) {
                passCode=i+(ahead[i]?0:4); ++passSerial; lastRadio[i]=clockTime;
            }
        }
    }
}
float time_now(){return clockTime;}
int race_rank(int i){int r=1;for(int j=0;j<drivers;j++)if(j!=i&&leads(j,i))++r;return r;}
int track_ptr(){return (int)(__UINTPTR_TYPE__)track;}
int cars_ptr(){return (int)(__UINTPTR_TYPE__)cars;}
int track_count(){return count;}
float finish_distance(){return length;}
int pass_serial(){return passSerial;}
int pass_code(){return passCode;}
}
