// +users • storm surge. Analytic surf, refracted light, spray and wavelets.
// t is the time in the breaking cycle [0,1]. RGB8 scanlines, origin top left.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace ocean {
namespace foam {
inline float clamp(float s) { return std::min(1.f,std::max(0.f,s)); }
inline float smooth(float s) { return s*s*(3-2*s); }
inline float ramp(float a,float b,float x) { return smooth(clamp((x-a)/(b-a))); }
inline float square(float x) {return x*x;}
inline float bell(float x) {return 1.f/square(square(1.f+.27f*x*x));}
inline float mix(float a,float b,float s) {return a+(b-a)*s;}
struct RGB {
    float r,g,b;
    RGB operator+(RGB c) const {return {r+c.r,g+c.g,b+c.b};}
    RGB operator*(float f) const {return {r*f,g*f,b*f};}
    void write(unsigned char *p) const {
        *p++=(unsigned char)(clamp(r)*255+.5f);
        *p++=(unsigned char)(clamp(g)*255+.5f);
        *p=(unsigned char)(clamp(b)*255+.5f);
    }
};
inline RGB mix(RGB a,RGB b,float f){return a*(1-f)+b*f;}
inline float random(uint32_t &z){
    z^=z<<13; z^=z>>17; z^=z<<5; return (z>>8)*(1.f/16777216.f);
}
// A periodic noise lattice with analytically smooth interpolation.
// Advect fixed noise coordinates with the swells, no independent frame seeds.
struct Wind {
    float table[257][257];
    float fractal[1025][1025];
    Wind(){
        uint32_t z=6792034;
        for (int j=0;j<=256;j++) for(int i=0;i<=256;i++)
            table[j][i]=(j==256?table[0][i]:(i==256?table[j][0]:random(z)*2-1));

        for(int i=0;i<1024;i++)for(int j=0;j<1024;j++){
            float x=j*(1.f/16),y=i*(1.f/16);
            // Crossfade the outer two lattice cells to avoid tile boundaries.
            float r=fbm(x,y);
            if(j>=992) r=mix(r,fbm(x-64,y),ramp(62,64,x));
            if(i>=992) {
                float low=fbm(x,y-64);
                if(j>=992) low=mix(low,fbm(x-64,y-64),ramp(62,64,x));
                r=mix(r,low,ramp(62,64,y));
            }
            fractal[i][j]=r;
        }
        for (int j=0;j<1025;j++) fractal[1024][j]=fractal[0][j&1023];
        for (int i=0;i<1024;i++) fractal[i][1024]=fractal[i][0];
    }
    float n(float x,float y) const {
        int ix=(int)std::floor(x),iy=(int)std::floor(y);
        float u=smooth(x-ix),v=smooth(y-iy);
        const auto &a=table[iy&255],&b=table[(iy&255)+1];
        int i=ix&255;
        return mix(mix(a[i],a[i+1],u),mix(b[i],b[i+1],u),v);
    }
    float f(float x,float y) const {
        x*=16; y*=16;
        const int ix=(int)std::floor(x),iy=(int)std::floor(y);
        const float u=x-ix,v=y-iy;
        const int i=ix&1023;
        const auto &a=fractal[iy&1023],&b=fractal[(iy&1023)+1];
        return mix(mix(a[i],a[i+1],u),mix(b[i],b[i+1],u),v);
    }
    float fbm(float x,float y) const {
        float a=n(x,y);
        float u=1.64f*x-1.27f*y, v=1.27f*x+1.64f*y;
        a+=.52f*n(u,v);
        x=1.66f*u-1.25f*v;y=1.25f*u+1.66f*v;
        return a+.27f*n(x,y)+.15f*n(1.66f*x-1.25f*y,1.25f*x+1.66f*y);
    }
};
struct Slice {
    float left,top,high,base,impact;
};
inline Slice section(const Wind &w,float x,float t){
    const float left=.08f+.27f*t;
    const float dx=x-left;
    const float peak=.225f-.14f*t;
    const float slope=(dx-.108f)/.59f;
    float top=peak+(.65f-peak)*(1.f-std::exp(-(dx<.108f?.55f:2.55f)*slope*slope))+.015f*std::sin(22*x-2*t)+.009f*w.f(17*x-t*.8f,3.78f+t);
    float high=.011f*w.f(x*88-2*t,2*t-10)+.0035f*w.f(529*x-12*t,6*t);
    return {left,top,high,.79f+.025f*t-.18f*ramp(0,.78f,dx),bell(dx*4.7f)};
}
inline RGB air(const Wind &w,float x,float y,float t) {
    float radius=square(x-.84f)*3.16f+square(y-.42f);
    float light=std::exp(-3.6f*radius);
    float g=w.f(4*x-1.2f*t,7*y)+.23f*w.f(14*x-2*t,17*y);
    float h=w.f(8*x-.8f*t+.36f*g,13*y+.62f*g)+.09f*w.f(x*55-4*t,y*76);
    float c=ramp(-.85f,.64f,g+h*.75f-y+.25f);
    RGB storm=mix({.037f,.088f,.16f},{.33f,.49f,.55f},.31f+.56f*c+.18f*h);
    return mix(storm,{.998f,.889f,.735f},light*(.69f+.29f*c))+
            RGB{1,.93f,.85f}*(.16f*std::exp(-20*radius));
}
inline RGB wall(const Wind &w,float x,float y,float t,const Slice &s) {
    float dx=x-s.left,h=y-s.top;
    float u=std::sqrt(std::max(.001f,h));
    float d=clamp(h/std::max(.08f,s.base-s.top));
    float flow=x-.255f*u+.27f*h-.015f*t;
    float warp=w.f(8*flow-.6f*t,4*y+t);
    float a=flow+.004f*w.f(59*flow,18*h+t)+.007f*warp;
    float streak=w.f(104*a-.54f*t,9*u+3*t);
    float sparkle=w.n(870*a-2*t,137*u+19*t);
    float fine=w.f(406*a-.84f*t,33*u+8*t);
    float creases=w.f(89*x-1.5f*t,133*u+11*t);
    float ripples=w.f(300*x-5*t,493*u+27*t);
    float dh=(h-.414f)*2.9f;
    float barrel=(.94f-23.2f*square(.18f-dx)-dh*dh)*.242f;
    float v=std::min(h-.065f-ramp(.25f,.55f,dx)*.016f,dx<.18f?barrel:.33f);
    v+=.012f*warp+.009f*streak+.006f*fine+.003f*sparkle;
    float light=bell((dx-.29f)*3.25f)*ramp(.97f,.12f,d);
    float caustic=.185f*warp+.11f*streak+.074f*fine+.04f*sparkle+.043f*creases;
    float scatter=clamp(light*(.93f+caustic));
    RGB sea=mix({.006f,.074f,.131f},{.024f,.58f,.57f},scatter);
    sea=sea+RGB{.62f,.84f,.67f}*(.46f*clamp(scatter-.46f));
    float reflected=clamp(.19f+.29f*streak+.22f*fine+.18f*creases+.095f*ripples);
    sea=sea+RGB{.27f,.55f,.68f}*(.37f*reflected+.36f*reflected*reflected*reflected);
    sea=sea*(.39f+.61f*ramp(-.014f,.15f,v+.01f*creases));
    float thread=clamp(.12f+.84f*streak+.46f*fine+.21f*sparkle+.12f*creases);
    sea=mix(sea,{.73f,.92f,.95f},.73f*thread*ramp(.18f,.018f,h));
    // Water rushing down the underside of the plunging lip.
    if (v<.026f) {
        float pull=std::sqrt(std::max(.003f,h+.05f))-.44f*t;
        float line=x-.018f*h-.005f*t+.004f*warp+.001f*creases+.0006f*ripples;
        float spray=w.f(86*line,30*pull)+.43f*w.f(310*line,110*pull);
        float height=s.top-y+s.high;
        float sun=ramp(.12f,.02f,-height+.027f*spray);
        float foam=clamp(.53f+.23f*spray+.12f*streak+.11f*fine+.09f*ripples+.22f*sun-.32f*ramp(-.075f,.02f,v));
        RGB breaker=mix({.048f,.25f,.31f},{.92f,.975f,.98f},foam);
        sea=mix(sea,breaker,ramp(.018f,-.016f,v+.012f*spray));
    }
    return sea;
}
// Pinhole projection of the water plane. Sample incident and reflected
// skylight on choppy, counter-propagating swells.
inline RGB surface(const Wind &w,float x,float y,float t) {
    float depth=1.f/std::max(.046f,y-.575f);
    float X=(x-.42f)*depth, Z=depth+.75f*t;
    float m=w.f(3.3f*X,4*Z);
    float p=w.f(9*X+.65f*m-1.5f*t,11*Z+m);
    float q=w.f(21*X+.46f*p,27*Z-.34f*m-4*t);
    float rip=w.f(45*X+.6f*q,62*Z+.56f*p+6*t);
    float n=.6f*m+.47f*p+.42f*q+.31f*rip;
    float fresnel=ramp(-.51f,.78f,n+.18f*depth-.7f);
    float glitter=ramp(.37f,.63f,n+.15f*rip+.11f*p);
    float sun=bell((x-.81f)*4.1f);
    RGB sky=mix({.086f,.255f,.336f},{.86f,.8f,.65f},sun);
    RGB water=mix({.008f,.063f,.102f},sky,.76f*fresnel);
    water=water+RGB{.76f,.84f,.88f}*(glitter*(.15f+.54f*sun));
    float lace=ramp(.62f,1.f,p+.56f*q+.49f*rip+.29f*m);
    return mix(water,{.81f,.92f,.94f},.76f*lace);
}
inline RGB pixel(const Wind &w,float x,float y,float t,const Slice &s) {
    float drift=x+.12f*t;
    float gust=w.f(drift*16,y*23-t*1.12f);
    float small=w.n(drift*176,y*243+6*t);
    float grain=w.n(drift*689,y*850+22*t);
    float crest=s.top+s.high+.021f*gust+.005f*small+.0018f*grain;
    float foot=s.base+.018f*gust+.01f*small;
    RGB c;
    if(y<crest){
        c=air(w,x,y,t);
        float spray=w.f(drift*58,y*90+4*t+gust);
        float mist=crest-y+.021f*spray+.008f*small+.004f*grain;
        c=mix(c,{.87f,.96f,.99f},.81f*ramp(.125f,.0f,mist)*(.28f+.72f*ramp(.71f,.41f,s.top)));
    } else {
        float coast=ramp(.47f,.65f,s.top);
        if(y<foot) c=wall(w,x,y,t,s);
        else c=surface(w,x,y,t);
        c=mix(c,{.698f,.775f,.79f},.66f*coast*bell((y-.63f)*8));
    }
    float dx=x-s.left;
    float width=.087f+.15f*s.impact+.09f*ramp(.11f,-.15f,dx);
    float centre=s.base-.02f*s.impact+.024f*gust+.007f*small;
    float dist=(y-centre)/width;
    if(std::abs(dist)<1.7f){
        float u=x*14-3*t,v=y*22-2*t;
        float a=w.f(u,v);
        float b=w.f(3*u+.6f*a,3*v+1.5f*a);
        float f=w.f(11*u+1.86f*b,11*v+.99f*a);
        float lace=w.f(32*u+1.55f*f,32*v+1.72f*b);
        float billow=a*.44f+b*.27f+f*.21f+lace*.14f;
        float white=clamp(.66f+.43f*billow+.14f*small+.066f*grain-.18f*dist);
        RGB foam=mix({.061f,.212f,.301f},{1,.99f,.95f},white);
        float edge=std::abs(dist)-billow*.39f-.09f*f-.165f*lace;
        c=mix(c,foam,ramp(1.1f,.18f,edge)*(.57f+.43f*s.impact));
    }
    return c*(1.f-.36f*square(x-.57f)-.29f*square(y-.49f));
}

// Wind takes crests off the surface. Each spray particle starts at a
// deterministic launch time and follows its own ballistic arc.
inline void droplets(unsigned char *rgb,int width,int height,float t,const Wind &wind) {
    uint32_t seed=89327;
    const float scale=height*(1.f/1080);
    for (int i=0;i<18000;i++) {
        float x=random(seed);
        float period=.095f+.36f*random(seed);
        float life=random(seed)+(1+t)/period;
        float age=life-std::floor(life);
        float force=random(seed);
        float start=t-age*period;
        const auto s=section(wind,x,start);
        bool spindrift=i<8800;
        float y=spindrift?s.top+s.high:s.base-.08f*s.impact;
        float energy=spindrift?ramp(.65f,.22f,s.top):s.impact;
        float travel=random(seed)-.78f;
        x+=age*period*travel*(spindrift?.47f:1.25f);
        y+=period*age*(age*1.94f-(.39f+force*1.49f))*energy;
        float alpha=energy*(.42f+.52f*random(seed))*(1.f-age)*ramp(0,.11f,age);
        float radius=(.4f+2.8f*square(square(random(seed))))*scale+.35f;
        if (alpha<.04f) continue;
        float X=x*width,Y=y*height;
        auto minY=std::max(0,(int)(Y-radius));
        auto maxY=std::min(height,(int)(Y+radius+1));
        auto minX=std::max(0,(int)(X-radius));
        auto maxX=std::min(width,(int)(X+radius+1));
        float invR2=1.f/(radius*radius);
        for(int j=minY;j<maxY;j++) for(int k=minX;k<maxX;k++) {
            float m=alpha*clamp(1-(square(j-Y)+square(k-X))*invR2);
            auto p=rgb+3*(j*width+k);
            p[0]+=m*(241-p[0]); p[1]+=m*(252-p[1]); p[2]+=m*(255-p[2]);
        }
    }
}
} // namespace foam
inline void render(unsigned char* rgb,int width,int height,float t) {
    using namespace foam;
    if (width<=0 || height<=0) return;
    static const Wind wind;
    // Separate scattering and fine specular detail. The coarse layer samples
    // a two-pixel footprint for the broad swells and cloud volumes.
    const int step=width>1200?2:1;
    int cols=(width-1)/step+2,rows=(height-1)/step+2;
    std::vector<Slice> slices(cols);
    std::vector<RGB> layer(cols*rows);
    for(int i=0;i<cols;i++) slices[i]=section(wind,(step*i+.5f)/width,t);
    #pragma omp parallel for schedule(dynamic,8)
    for(int j=0;j<rows;j++) for(int i=0;i<cols;i++)
        layer[i+j*cols]=pixel(wind,(step*i+.5f)/width,(step*j+.5f)/height,t,slices[i]);
    #pragma omp parallel for schedule(dynamic,16)
    for (int j=0;j<height;j++) {
        float y=(j+.5f)/height;
        int row=step==1?j:j/2;
        float dy=j*.5f-row;
        for(int i=0;i<width;i++){
            int col=step==1?i:i/2;
            const auto a=&layer[row*cols+col];
            RGB c=a[0];
            if(step==2) {
                float dx=i*.5f-col;
                c=mix(mix(a[0],a[1],dx),mix(a[cols],a[cols+1],dx),dy);
            }
            float x=(i+.5f)/width;
            float noise=wind.n(1324*x+76*t,981*y-37*t);
            float strength=ramp(slices[col].top-.12f,slices[col].top,y);
            float shimmer=.022f*noise*(.11f+strength);
            if(y>.56f)
                shimmer+=.11f*strength*noise*std::abs(a[0].g-a[cols].g);
            c=c+RGB{.88f,.98f,1.f}*shimmer;
            c.write(rgb+3*(i+width*j));
        }
    }
    droplets(rgb,width,height,t,wind);
}
} // namespace ocean
