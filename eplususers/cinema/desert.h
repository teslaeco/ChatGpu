// +users • a dawn flight over dunes. Pinhole projection of a moving viewpoint
// over a height field, with a separate downwind slip face on each sand ridge.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>
#include <utility>
namespace desert {
namespace dunes {
inline float sat(float f){return std::max(0.f,std::min(1.f,f));}
inline float sq(float x){return x*x;}
inline float lerp(float a,float b,float s){return a+(b-a)*s;}
inline float ramp(float a,float b,float x){float f=sat((x-a)/(b-a));return f*f*(3-2*f);}
struct Color{
    float r,g,b;
    Color operator+(Color c) const {return {r+c.r,g+c.g,b+c.b};}
    Color operator*(float m) const {return {r*m,g*m,b*m};}
    void write(unsigned char* p) const {
        p[0]=(unsigned char)(255*sat(r)+.5f);
        p[1]=(unsigned char)(255*sat(g)+.5f);
        p[2]=(unsigned char)(255*sat(b)+.5f);
    }
};
inline Color blend(Color a,Color b,float s){return a*(1-s)+b*s;}
inline float random(uint32_t &seed) {
    seed^=seed<<13; seed^=seed>>17; seed^=seed<<5;
    return (seed>>8)*(1.f/16777216);
}
struct Dust {
    float n[257][257];
    Dust() {
        uint32_t s=0xef549e85;
        for (int j=0;j<=256;j++) for(int i=0;i<=256;i++) n[j][i]=
            j==256?n[0][i]:(i==256?n[j][0]:2*random(s)-1);
    }
    float operator()(float x,float y) const {
        int p=(int)std::floor(x),q=(int)std::floor(y);
        float u=x-p,v=y-q; u=u*u*(3-2*u); v=v*v*(3-2*v);
        p&=255;q&=255;
        return lerp(lerp(n[q][p],n[q][p+1],u),lerp(n[q+1][p],n[q+1][p+1],u),v);
    }
};
struct Dune {
    float x,z,h,length,run,bend,phase;
};
struct Arc {
    float h,dz,ridge,slope;
    int id;
};
struct Row {
    float depth,z;
    std::vector<Arc> arcs;
};
// Cross sections vary along the wind direction. Store the centre, its
// derivative and the height at each depth once for all camera rays.
inline std::vector<Row> scan(float travel,int count) {
    std::vector<Dune> hills={
        {1.25f,4.45f,2.00f,4.8f,-.34f,.78f,.4f},
        {-2.38f,6.1f,1.81f,5.3f,.72f,.48f,1.2f},
        {5.94f,7.4f,1.85f,5.4f,-.43f,1.f,2.f},
        {1.22f,10.5f,1.68f,4.2f,.79f,.94f,1.6f},
        {-6.1f,10.8f,2.72f,7.1f,-.67f,.98f,3.2f},
        {8.8f,13.1f,2.56f,6.3f,.46f,.75f,2.2f},
        {-2.94f,15.2f,2.44f,5.2f,.76f,1.1f,2.3f},
    };
    uint32_t seed=21435678;
    for(float z=17;z<100;z+=6.4f)for(float x=-z;x<z+5;x+=5+random(seed)*4) {
        float shift=random(seed);
        hills.push_back({x,z+shift*4,(1.4f+random(seed)*2.6f)*(1+z*.009f),6+random(seed)*3,
            random(seed)*2.15f-1.25f,random(seed)*1.2f,random(seed)*6});
    }
    std::vector<Row> rows;
    rows.reserve(count);
    for(int j=0;j<count;j++) {
        float depth=1.04f*std::exp(4.47f*j/count),z=depth+travel;
        Row row{depth,z,{}};
        for(const auto &d:hills) {
            float a=z-d.z, f=a/d.length;
            if(std::abs(f)>=1) continue;
            float v=1-f*f;
            float p=d.phase+.90f*a;
            float h=d.h*v*v;
            float dz=-4*d.h*f*v/d.length;
            float ridge=d.x+d.run*a+d.bend*std::sin(p);
            float slope=d.run+.90f*d.bend*std::cos(p);
            row.arcs.push_back({h,dz,ridge,slope,int(&d-hills.data())});
        }
        rows.push_back(std::move(row));
    }
    return rows;
}
inline Color sky(const Dust& n,float x,float y,float t) {
    float sunX=.21f+.042f*t,sunY=.334f-.151f*t;
    float r=std::sqrt(sq((x-sunX)*1.77778f)+sq(y-sunY));
    float glow=1.f/(1.f+sq(4.1f*r));
    Color high=blend({.152f,.096f,.255f},{.226f,.279f,.443f},t);
    Color c=blend(high,{.868f,.365f,.286f},ramp(-.11f,.29f,y));
    c=blend(c,{1,.662f,.37f},ramp(.09f,.37f,y));
    float a=n(9*x-.43f*t,27*y+2*x);
    float b=n(21*x-t,105*y+a)+.47f*n(58*x-t*2,162*y+a);
    float clouds=ramp(-.39f,1.f,a+.7f*b+.2f*n(99*x-3*t,250*y+b));
    c=blend(c,{1,.56f,.366f},.29f*clouds);
    c=c+Color{.56f,.245f,.11f}*glow+Color{.39f,.24f,.25f}*(1.f/(1+sq(17*r)));
    return blend(c,{1,1,.89f},ramp(.047f,.044f,r));
}
struct Grain{
    float y,z,lux,ridge,offset,h;
    int id;
};
inline Grain sample(const Row& row,float ray,float cam,float sun) {
    float x=cam+row.depth*ray;
    float h=.0f,dx=.0f,dz=.0f,ridge=20.f,pos=20.f,peak=0;
    int id=-1;
    for(const auto &d:row.arcs) {
        float offset=x-d.ridge;
        float rate=offset<0?-.212f:.34f;
        float k=1-offset*rate/(d.h+.094f);
        if(k<=0) continue;
        float value=d.h*k*k;
        float threshold=.29f;
        if(value<=h-threshold) continue;
        float deriv=-2*k*rate*d.h/(d.h+.094f);
        float along=k*k*d.dz-deriv*(d.slope+offset*d.dz/(d.h+.094f));
        float weight=sat(.5f+.5f*(value-h)/threshold);
        dx=lerp(dx,deriv,weight);
        dz=lerp(dz,along,weight);
        if(value>h) {
            ridge=std::abs(offset);
            pos=offset;
            id=d.id;
            peak=d.h;
        }
        h=lerp(h,value,weight)+threshold*weight*(1-weight);
    }
    float lux=(.84f*dx-.48f*dz+sun)/std::sqrt(1+dx*dx+dz*dz);
    return {.362f+(3.f-h)*1.16f/row.depth,row.depth,lux,ridge,pos,peak,id};
}
inline Color sand(const Dust& n,float x,float z,float lux,float ridge,float fog,float t,float pos,float y) {
    float sunlight=ramp(-.045f,.56f,lux);
    Color ground=blend({.208f,.057f,.114f},{.822f,.226f,.053f},ramp(-.56f,.109f,lux));
    ground=blend(ground,{1,.704f,.245f},sunlight);
    float a=n(x*4,z*3);
    float b=n(x*20,z*18);
    float angle=113*x+57*z+2.63f*a+.35f*b;
    float slope=std::sin(angle);
    float ripple=(slope-.42f*slope*slope+.21f)*ramp(12.f,2.f,z)*(.026f+.054f*sunlight);
    float noise=n(198*x-2*t,287*z);
    float sparkle=ripple+.035f*a+.023f*b+.062f*noise;
    ground=ground*(1+sparkle);
    float mist=1.f/(1+sq(ridge*32));
    float wind=n(x*3.2f-1.7f*t,z*4+t);
    float spray=n(x*6-3.2f*t,z*15+2*t+wind);
    float stream=n(x*28-11.f*t,z*79+3*t+wind+spray);
    float falloff=ramp(.93f,.0f,pos)*ramp(-.16f,.07f,pos);
    float haze=falloff*sat(.47f+.22f*wind+.21f*spray+.11f*stream);
    ground=ground+Color{1.f,.69f,.34f}*(.33f*haze);
    float grit=std::max(0.f,noise*.8f+stream*.4f-.62f);
    ground=ground+Color{1.f,.75f,.36f}*(grit*sat(.62f+falloff));
    float dust=n(12*x-t,22*z+2*t);
    ground=ground+Color{.94f,.69f,.32f}*((.21f+.075f*dust)*mist);
    return blend(ground,{1,.692f,.395f},sat(fog+.12f*ramp(.59f,.32f,y)));
}
} // namespace dunes
inline void render(unsigned char* rgb,int width,int height,float t){
    using namespace dunes;
    if(width<=0 || height<=0) return;
    static const Dust noise;
    float cam=-.09f+.42f*t, travel=.85f*t;
    auto rows=scan(travel,448);
    #pragma omp parallel for schedule(static)
    for(int i=0;i<width;i++) {
        float x=(i+.5f)/width,ray=(x-.5f)*1.532f;
        int next=height-1;
        Grain prev={3,1,0,1,0,0,-1};
        auto interval=[&](Grain p) {
            while(next>=0 && next+.5f>=p.y*height) {
                float y=(next+.5f)/height;
                float a=sat((prev.y-y)/(prev.y-p.y));
                float z=lerp(prev.z,p.z,a);
                float lux=lerp(prev.lux,p.lux,a);
                float crest=lerp(prev.ridge,p.ridge,a);
                float pos=lerp(prev.offset,p.offset,a);
                float haze=1.f-1.f/(1+.010f*z+.00132f*z*z);
                Color c=sand(noise,cam+ray*z,z+travel,lux,crest,haze,t,pos,y);
                c.write(rgb+3*(next*width+i));
                --next;
            }
            prev=p;
        };
        for(const auto &r:rows) {
            Grain p=sample(r,ray,cam,.074f+.133f*t);
            // Insert vertices at exact crest crossings. A ridge has two
            // distinct normals, one for the slope and one for the slip face.
            if(p.id>=0 && prev.id==p.id && p.offset*prev.offset<0 && p.h>.6f) {
                float f=prev.offset/(prev.offset-p.offset);
                Grain crest=prev;
                crest.ridge=crest.offset=0;
                crest.z=lerp(prev.z,p.z,f);
                crest.h=lerp(prev.h,p.h,f);
                crest.y=.362f+(3.f-crest.h)*1.16f/crest.z;
                interval(crest);
                prev.lux=p.lux;
            }
            interval(p);
        }
        for(int j=0;j<=next;j++)
            sky(noise,x,(j+.5f)/height,t).write(rgb+3*(j*width+i));
        // Forward scattering around the rising sun illuminates airborne sand.
        float u=(x-.21f-.042f*t)*1.77778f;
        for(int j=next+1;j<height*.87f;j++) {
            float y=(j+.5f)/height;
            float v=y-.334f+.151f*t;
            float k=1.f/(1+sq(7.6f*u)+sq(7.6f*v));
            float slant=noise(x*9-.45f*t,y*48+4*x);
            float illumination=(.63f+.074f*slant)*k*ramp(.87f,.46f,y);
            auto p=rgb+3*(j*width+i);
            p[0]+=illumination*(255-p[0]);
            p[1]+=illumination*(227-p[1]);
            p[2]+=illumination*(122-p[2]);
        }
    }
}
} // namespace desert
