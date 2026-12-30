// Wind-driven salt spray, a foreground cloud bank and the high-level scud.
// Store integrated source radiance and optical depth, not a colored backdrop.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>
#include <cstdint>
using namespace std;
constexpr int W=640,H=360,N=128, MASK=N-1;
static float noise[N*N*N], volume[N*N*N];
inline float sat(float x){return clamp(x,0.f,1.f);}
inline float sq(float x){return x*x;}
inline float mix(float a,float b,float k){return a+(b-a)*k;}
inline float smooth(float x){x=sat(x);return x*x*(3.f-2.f*x);}
inline float sample(const float* grid,float x,float y,float z) {
  int a=floorf(x), b=floorf(y), d=floorf(z);
  x=smooth(x-a);y=smooth(y-b);z=smooth(z-d);
  int a1=(a+1)&MASK, b1=((b+1)&MASK)*N;
  a &= MASK; b=(b&MASK)*N;
  auto slice=[&](int k){
    const float* s=grid+(k&MASK)*N*N;
    return mix(mix(s[b+a],s[b+a1],x),mix(s[b1+a],s[b1+a1],x),y);
  };
  return mix(slice(d),slice(d+1),z);
}
void init(){
  uint32_t seed=6448;
  for(auto& n:noise){seed=1664525u*seed+1013904223u;n=seed/2147483648.f-1;}
  #pragma omp parallel for
  for(int i=0;i<N*N*N;i++){
    float x=i%N,y=(i/N)%N,z=i/(N*N),r=0;
    // Seamless periodic, band-limited density texture.
    for(int j=0;j<6;j++){
      float scale=1.f/(32>>j),amp=powf(.57f,j);
      int n=4<<j;
      float u=x*scale,v=y*scale,w=z*scale;
      int a=(int)u,b=(int)v,c=(int)w;
      u=smooth(u-a);v=smooth(v-b);w=smooth(w-c);
      auto s=[&](int k,int l,int m){return noise[k%n+N*(l%n)+N*N*(m%n)+0];};
      auto f=[&](int k){return mix(mix(s(a,b,k),s(a+1,b,k),u),mix(s(a,b+1,k),s(a+1,b+1,k),u),v);};
      r+=amp*mix(f(c),f(c+1),w);
    }
    volume[i]=r;
  }
}
void render(unsigned char* dst, float t) {
  float dive=smooth((t-2.86f)/1.6f)*smooth((6.27f-t)/1.06f);
  float front=smooth((t-2.7f)/1.58f)*smooth((6.28f-t)/1.1f);
  float wet=.38f+.67f*smooth((t-1.f)/3.f);
  float curtain=1.f-smooth((t-.38f)/1.63f);
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){
    float u=(x-W*.5f)/H,v=(y-H*.5f)/H;
    float top=smooth((.11f-v)*3.92f);
    float band=expf(-sq((v-.25f+.055f*sinf(4*u+t*.76f))*9.f));
    float high=top*(.3f+.6f*wet);
    // Opposed shear currents high up, spray carried with the near wind below.
    float tau=0,light=0;
    for(int k=0;k<11;k++){
      float d=(k+.5f)/11.f;
      float X=u*(85+70*d)+.72f*d*24, Y=v*(140+d*80), Z=53*d+31+t*3.6f;
      float shift=t*(d<.51f?12.f+6.f*d:-10.f-3.f*d)+dive*(17*d-6);
      float a=X-shift+7.f*sinf(.062f*Y+t*.77f+d),b=Y+5.f*cosf(.051f*X+t*.52f)+d*20;
      float r=sample(volume,a,b,Z);
      float detail=sample(volume,2.9f*a+11*r+t*5,2.53f*b+7*r-t*5,1.62f*Z);
      float n=r+.26f*detail;
      float bank=front*(.68f+.77f*sat(n+.36f))+.14f*curtain;
      float dust=band*sat(n+.33f)*(.19f+curtain*.86f);
      float low=high*sat(n-.12f)*.12f;
      float mass=bank+low+dust;
      if(mass<.001f)continue;
      float sun=sample(volume,a-4.f,b-7.2f,Z+2.2f);
      float atten=expf(-(.35f*bank+.39f*dust+.52f*low));
      float radiance=.13f+.7f*sat(.56f+.54f*(n-sun)-.24f*sun-.22f*v-.27f*u)+.07f*d;
      light+=(1-atten)*expf(-tau)*radiance;
      tau+=.35f*bank+.39f*dust+.52f*low;
    }
    float alpha=1-expf(-tau);
    *dst++=255*sat(alpha); *dst++=255*sat(light/max(.001f,alpha));
  }
}
int main(int argc,char**argv){
 if(argc!=2)return 1;
 init();
 FILE* out=fopen(argv[1],"wb");if(!out)return 2;
 constexpr int size=W*H*2;
 vector<unsigned char> frame(size*12);
 for(int k=0;k<456;k+=12){
   #pragma omp parallel for schedule(dynamic)
   for(int i=0;i<12;i++)render(frame.data()+size*i,(i+k)/24.f);
   if(fwrite(frame.data(),size,12,out)!=12)return 3;
 }
 return fclose(out);
}
