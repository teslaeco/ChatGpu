// +USERS closing shot. Build, source data, credits and artistic choices in earth.md.
// All trajectory coordinates for the greening effect are invented for the film.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
using namespace std;

constexpr int W=1920,H=1080,N=5400,M=2700;
constexpr float pi=3.14159265f,rad=pi/180;
struct V {
    float x,y,z;
    V operator+(const V &p)const{return {x+p.x,y+p.y,z+p.z};}
    V operator-(const V &p)const{return {x-p.x,y-p.y,z-p.z};}
    V operator*(float s)const{return {x*s,y*s,z*s};}
    V operator*(const V &s)const{return {x*s.x,y*s.y,z*s.z};}
    float dot(const V &p)const{return x*p.x+y*p.y+z*p.z;}
    V norm()const{return *this*(1/sqrtf(dot(*this)));}
};
static inline float sq(float x){return x*x;}
static inline float sat(float x){return clamp(x,0.f,1.f);}
static inline float curve(float x){x=sat(x);return x*x*(3-2*x);}
static inline float smooth(float a,float b,float x){return curve((x-a)/(b-a));}
static inline float bell(float x,float y){return expf(-x*x-y*y);}
template<class T> T mix(T a,T b,float f){return a+(b-a)*f;}
static inline float randUnit(uint32_t x){
    x^=x>>16;x*=0x7feb352dU;x^=x>>15;x*=0x846ca68bU;x^=x>>16;
    return float(x>>8)/16777216.f;
}
static float grain[512*512];
static inline float at(int x,int y){return grain[((y&511)<<9)|(x&511)];}
static inline float noise(float x,float y){
    int i=floorf(x),j=floorf(y);
    float a=curve(x-i),b=curve(y-j);
    return mix(mix(at(i,j),at(i+1,j),a),mix(at(i,j+1),at(i+1,j+1),a),b);
}
static inline float fb(float x,float y){
    return noise(x,y)+.58f*noise(-1.12f*x+1.74f*y,1.74f*x+1.12f*y)+
        .34f*noise(3.96f*x+1.56f*y,-1.56f*x+3.96f*y)+.21f*noise(-8.65f*x,-8.65f*y)+
        .14f*noise(15.4f*x+7.9f*y,7.9f*x-15.4f*y)+.09f*noise(31.8f*x,-31.8f*y);
}
static vector<unsigned char> rgb(N*M*3),pixels(W*H*3);
struct alignas(16) Cell{
    V c;
    float sea,settlement,moisture,river,season;
    float cover,diffuse,shadow,cirrus;
    Cell operator+(const Cell &b)const{
        return {c+b.c,sea+b.sea,settlement+b.settlement,moisture+b.moisture,river+b.river,season+b.season,
                cover+b.cover,diffuse+b.diffuse,shadow+b.shadow,cirrus+b.cirrus};
    }
    Cell operator*(float f)const{
        return {c*f,sea*f,settlement*f,moisture*f,river*f,season*f,cover*f,diffuse*f,shadow*f,cirrus*f};
    }
};
struct Atlas {
    int n,m;
    vector<Cell> cells;
    Atlas(int w,int h):n(w),m(h),cells(w*h){}
    Cell& operator()(int x,int y){return cells[clamp(y,0,m-1)*n+clamp(x,0,n-1)];}
    Cell get(float u,float v){
        float x=clamp(n*u-.5f,0.f,n-1.001f),y=clamp(m*v-.5f,0.f,m-1.001f);
        int i=int(x),j=int(y);
        float a=x-i,b=y-j;
        auto p=cells.data()+i+j*n;
        return (p[0]*(1-a)+p[1]*a)*(1-b)+(p[n]*(1-a)+p[n+1]*a)*b;
    }
    void reduce(Atlas& src){
        #pragma omp parallel for
        for(int j=0;j<m;j++)for(int i=0;i<n;i++){
            cells[j*n+i]=(src(2*i,2*j)+src(2*i+1,2*j)+src(2*i,2*j+1)+src(2*i+1,2*j+1))*.25f;
        }
    }
};
Atlas earth(N,M),mid(N/2,M/2),farMap(N/4,M/4);
vector<V> stars(W*H);

// Atmospheric systems generated in longitude/latitude space. Sheared cloud
// bands, vortices and wisps have independent spatial frequencies.
static void weather(Cell &s,float x,float y){
    float u=x+2.2f*noise(.15f*x,.17f*y),v=y+1.1f*noise(.18f*y,.21f*x);
    for(auto p:array<V,7>{{{-25,44,14},{26,-44,18},{64,-27,10},{-41,9,8},{74,50,19},{-7,-8,11},{55,12,6}}}){
        float i=u-p.x,j=v-p.y,f=(i*i+j*j)/sq(p.z);
        if(f<5){
            float a=copysignf(4.6f/(.61f+f)*smooth(5,2,f),p.y);
            float c=cosf(a),b=sinf(a);
            u=p.x+c*i-b*j;v=p.y+b*i+c*j;
        }
    }
    float equator=bell(0,(y-4*noise(x*.06f,3.f)-3)/8),front=smooth(23,47,fabsf(y));
    float sub=bell((x-15)/41,(y-21)/11);
    float turb=fb(u*.28f,v*.30f),cell=fb(u*1.28f,v*1.18f);
    float stream=noise(u*.048f,v*.20f+.22f*turb);
    float eddy=noise(x*.14f + .3f*noise(y,9),y*.11f);
    float shape=.54f*stream+.43f*noise(u*.135f,v*.237f)+.46f*turb+.19f*cell+.15f*eddy;
    float mass=shape+.22f*front+.19f*equator+.05f*s.sea-.23f*sub;
    float threshold=.27f+.035f*noise(x*.1f,y*.1f);
    float billow=smooth(threshold,threshold+.57f,mass);
    float wisps=fb(.16f*u,.88f*v+turb*.27f+stream*.55f);
    s.cover=sat((billow*.7f+smooth(.15f,.8f,mass+.39f*cell)*.36f) * (1-.6f*sub));
    s.cirrus=.32f*smooth(.19f,.81f,stream*.68f+wisps*.67f+.27f*front+.16f*eddy-.23f*sub);
}

// Ten conceptual valley routes. The growth mask is gated by dry terrain,
// with smaller tributaries spreading through the texture from each channel.
static void valleys(Cell &s,float lon,float lat){
    bool sahara=lon>-19 && lon<61 && lat>9 && lat<34;
    bool south=lon>9 && lon<31 && lat>-33 && lat<-13;
    if(!sahara&&!south)return;
    float a=fb(lon*.42f,lat*.38f),b=fb(lon*1.27f,lat*1.04f),c=noise(lon*6,lat*6);
    float bed=50,phase=0;
    for(int i=0;i<10;i++){
        if((i==9)!=south)continue;
        static constexpr float center[]={-11,-4,2.5,9,15.5,22,28,42,50,20};
        float v=lat+(south?23:-21);
        float path=center[i]+1.7f*sinf(.32f*v+4.1f*i)+.57f*sinf(.83f*v+2.7f*i)+.25f*sinf(1.65f*v+i)+.11f*noise(v*3,i);
        float d=fabsf(lon-path+.078f*b);
        float branch=fabsf(d-2.65f+.84f*fabsf(remainderf(v+3*i,6.7f))+.4f*a)*1.75f;
        float extra=max(0.f,fabsf(v)-8.4f-.72f*noise(lon,3));
        d=min(d,branch+.31f)+extra;
        if(d<bed){bed=d;phase=.08f+.04f*(i%4)+(lat>0?.028f*(lat-13):.19f);}
    }
    float dry=smooth(22,73,s.c.x-s.c.z)*smooth(64,127,s.c.x);
    float region=sahara ? smooth(10,15,lat)*smooth(33,29,lat) : smooth(-33,-28,lat)*smooth(-14,-17,lat);
    s.moisture=region*dry*smooth(3.73f,0,bed+.72f*a+.52f*b+.31f*c);
    s.river=region*(1-s.sea)*smooth(.22f,.025f,bed);
    s.season=phase+.101f*bed+.11f*a+.085f*b+.061f*c;
}

static bool prepare(const char* texture,const char* cities){
    FILE *f=fopen(texture,"rb");
    if(!f||fread(rgb.data(),1,rgb.size(),f)!=rgb.size())return false;
    fclose(f);
    for(int i=0;i<512*512;i++)grain[i]=randUnit(i)-.5f;
    #pragma omp parallel for schedule(dynamic,24)
    for(int y=0;y<M;y++)for(int x=0;x<N;x++){
        int j=y*N+x;
        Cell &s=earth.cells[j];
        s.c={float(rgb[j*3]),float(rgb[j*3+1]),float(rgb[j*3+2])};
        s.sea=smooth(3,20,s.c.z-s.c.x)*smooth(5,26,s.c.z-s.c.y);
        float lon=(x+.5f)/15-180,lat=90-(y+.5f)/15;
        if(lon > -105 && lon<152){
            weather(s,lon,lat);
            valleys(s,lon,lat);
        }
    }
    #pragma omp parallel for
    for(int y=0;y<M;y++)for(int x=0;x<N;x++){
        Cell &s=earth(x,y);
        s.diffuse=.82f+.47f*(s.cover-earth(x-1,y-1).cover)+.27f*(s.cover-earth(x-3,y-3).cover);
        s.shadow=.38f*earth(x-2,y-2).cover+.58f*earth(x-4,y-3).cover;
    }
    f=fopen(cities,"r");
    if(!f)return false;
    int pop;
    float lon,lat;
    while(fscanf(f,"%f%f%d",&lon,&lat,&pop)==3){
        float r=clamp(.72f+sqrtf(max(1000,pop)*.000004f),.7f,8.f);
        float px=lon*15+N*.5f,py=M*.5f-lat*15;
        int margin=int(2.3f*r+2);
        for(int i=-margin;i<=margin;i++)for(int j=-margin;j<=margin;j++){
            int x=int(px)+i,y=int(py)+j;
            float z=randUnit(x+y*N);
            float d2=sq(px-x)+sq(py-y);
            float halo=expf(-d2/(r*r))*(.09f+z*z*1.2f)+.026f*expf(-d2/(r*r*4.f));
            earth(x,y).settlement+=halo*(.48f+.16f*r);
        }
    }
    fclose(f);
    mid.reduce(earth);
    farMap.reduce(mid);
    #pragma omp parallel for
    for(int y=0;y<H;y++)for(int x=0;x<W;x++){
        int i=x+y*W;
        float u=x*.004f,v=y*.004f;
        float n=fb(u,v)+.31f*fb(5*u,5*v);
        float band=bell((y-1110+x*.77f+85*n)/210,0);
        float dust=(.22f+band)*sat(.44f+n*.63f)*.6f;
        stars[i]=V{1.3f,2.1f,5.7f}+V{11,14,21}*dust+V{2,2,3}*randUnit(i);
    }
    for(int i=1;i<3350;i++){
        int x=3+int(randUnit(3*i)*(W-6)),y=3+int(randUnit(3*i+1)*(H-6));
        float q=randUnit(3*i+2),r=.48f+.53f*powf(q,12);
        V tone=mix(V{255,198,145},V{115,184,255},randUnit(36810+i));
        for(int b=-3;b<=3;b++)for(int a=-3;a<=3;a++)
            stars[x+a+(y+b)*W]=stars[x+a+(y+b)*W]+tone*((.07f+.63f*powf(q,6))*bell(a/r,b/r));
    }
    return true;
}

static inline float shoulder(float x){
    float t=max(0.f,x-201);
    return min(x,201.f)+t/(1+t/54.f);
}

void render(int frame){
    float t=frame/131.f,zoom=powf(1-t,3.35f);
    float r=447+898*zoom+16*(1-t),cx=1375-193*zoom,cy=557+187*zoom;
    float latitude=rad*(9+4*(1-t)),longitude=rad*(30-18*t),roll=rad*(13-5*t);
    float a=cosf(latitude),b=sinf(latitude),c=cosf(roll),d=sinf(roll);
    float dawn=smooth(.30f,.65f,t);
    V sun=V{-.745f,-.672f,.265f+.14f*t}.norm();
    V halfway=(sun+V{0,0,1}).norm();
    float lightAngle=.858f-.16f*t, rise=-19+29*dawn+10*t;
    float sx=cx-(r+rise)*cosf(lightAngle),sy=cy-(r+rise)*sinf(lightAngle);
    float growth=1.57f*smooth(.018f,.95f,t)-.23f;
    #pragma omp parallel for schedule(dynamic,16)
    for(int j=0;j<H;j++)for(int i=0;i<W;i++){
        int k=i+W*j;
        float u=(i+.5f-cx)/r,v=(j+.5f-cy)/r,q=u*u+v*v;
        float dx=i-sx,dy=j-sy,dr=sqrtf(dx*dx+dy*dy);
        V color=stars[k];
        if(q<1.74f){
            float edge=r*(1-sqrtf(q)),z=sqrtf(max(0.f,1-q));
            float mu=sun.dot({u,v,z});
            float daylight=smooth(-.21f,.13f,mu);
            float limb=smooth(-.35f,.72f,mu);
            V air=mix(V{3,10,36},V{22,118,255},limb);
            float out=max(-edge,0.f);
            V fog=air*(.62f*expf(-out/(r*.016f))+.17f*expf(-out/(r*.064f)));
            fog=fog+V{105,166,207}*(expf(-out/(r*.0054f))*limb);
            if(edge>-.5f){
                float east=c*u+d*v,north=-c*v+d*u;
                float lat=asinf(clamp(b*z+a*north,-1.f,1.f));
                float lon=longitude+atan2f(east,a*z-b*north);
                float x=lon*(.5f/pi)+.5f,y=.5f-lat/pi;
                x-=floorf(x);
                float scale=N/(2*pi*r*max(.025f,z*cosf(lat)));
                Cell m=scale<2.25f?earth.get(x,y):(scale<5.5f?mid.get(x,y):farMap.get(x,y));
                float light=.19f+.82f*sqrtf(sat(mu));
                V sea={5+m.c.x*.50f,27+m.c.y*.5f,64+m.c.z*.44f};
                V land=m.c*V{1.13f,1.05f,.91f}+V{1,3,4};
                float phase=smooth(m.season-.17f,m.season+.12f,growth);
                float green=phase*m.moisture;
                land=mix(land,V{.23f,.60f,.28f}*m.c.x+V{1,9,3},sat(green*1.56f));
                land=mix(land,V{15,93,108},m.river*.88f*phase);
                float gloss=sat(halfway.dot({u,v,z}));
                float spec=expf((gloss-1)*76);
                sea=sea+V{246,216,144}*(spec*(.63f+.17f*at(i,j))*(1-.8f*m.cover));
                V surface=mix(land,sea,m.sea);
                float atten=daylight*light*(1-.55f*m.shadow);
                surface=surface*atten;
                float night=smooth(.08f,-.20f,mu);
                float glow=m.settlement*(1-.94f*m.sea)*night;
                surface=surface+V{211,119,32}*glow+V{48,85,103}*sq(glow);
                float warm=expf(-sq(mu/.155f));
                V shade=mix(V{1,1,1},V{1.62f,.77f,.42f},warm);
                V cloud=V{249,252,254}*((.4f+.79f*sqrtf(sat(mu)))*m.diffuse*daylight);
                surface=mix(surface,cloud,sat(m.cover*.94f+m.cirrus));
                surface=surface*shade;
                V haze=V{9,25,51}*(daylight*(.7f+.84f*sq(1-z)));
                surface=surface+haze;
                float graze=1-sat(z);
                float sunward=bell(dx/(.44f*r),dy/(.44f*r));
                float extinction=.37f*graze*graze+.57f*powf(graze,11);
                surface=mix(surface,air,extinction*(.24f+.76f*limb));
                surface=surface+V{254,103,47}*(warm*.12f*daylight*(.35f+graze));
                surface=surface+V{76,131,171}*(limb*powf(graze,11));
                surface=surface+V{228,170,81}*(sunward*(.22f+.7f*dawn)*expf(-edge/(.055f*r)));
                color=mix(color+fog,surface,curve(edge+.5f));
            }else color=color+fog;
        }
        // Sun peeking out behind the moving limb, diffraction and a soft anamorphic flare.
        float width=1+.42f*dawn;
        float corona=expf(-dr/(55*width))+.18f*expf(-dr/(180*width));
        float spark=bell(dx/(12*width),dy/(12*width));
        float ray=0;
        if(dr<340){
            float angle=atan2f(dy,dx);
            ray=powf(fabsf(cosf(angle*6+.2f)),72)*expf(-dr/56);
        }
        color=color+V{254,157,65}*(corona*(.33f+1.78f*dawn));
        color=color+V{255,221,159}*(dawn*(7.4f*spark+ray*1.22f+1.8f*expf(-dr/30)));
        color=color+V{236,181,109}*(dawn*(.64f*bell(dx/238,dy/1.7f)+.24f*bell(dx/338,dy/5.8f)));
        float vignette=1-.13f*sq((i-960)*.001f)-.1f*sq((j-540)/540.f);
        float dithering=.94f*at(i,j);
        auto encode=[&](float value){
            return (unsigned char)clamp(shoulder(value*vignette)+.5f+dithering,0.f,255.f);
        };
        pixels[k*3]=encode(color.x);pixels[k*3+1]=encode(color.y);pixels[k*3+2]=encode(color.z);
    }
    fwrite(pixels.data(),1,pixels.size(),stdout);
    fprintf(stderr,"Frame %d\n",frame);
}

int main(int argc,char** argv){
    if(argc<3||!prepare(argv[1],argv[2])){
        fprintf(stderr,"Usage: earth earth.rgb cities.txt [frame numbers for preview]\n");
        return 1;
    }
    if(argc>3){
        for(int i=3;i<argc;i++)render(atoi(argv[i]));
    }else for(int frame=0;frame<132;frame++)render(frame);
}
