// Perspective water with a multi-scale moving normal field, fresnel and crest foam.
// Generate a reusable cyclic projection. The cinematic renderer adds the sky and light.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <algorithm>
using namespace std;
constexpr int W=1280,H=292,P=144;
constexpr float pi=3.14159265;
float sat(float a){return clamp(a,0.f,1.f);}
float grain[512*512];
float noise(float x,float y){
 int u=floorf(x),v=floorf(y);x-=u;y-=v;
 x=x*x*(3-2*x);y=y*y*(3-2*y);
 int i=u&511,j=(u+1)&511,a=(v&511)*512,b=((v+1)&511)*512;
 return (1-y)*(grain[a+i]*(1-x)+grain[a+j]*x)+y*(grain[b+i]*(1-x)+grain[b+j]*x);
}
float surface(float x,float z,float t,float f,float s){
 float r=0;
 float a=.54f;
 for(int i=0;i<5;i++){
   float u=x+.45f*s,v=z+f*.53f;
   float amp=noise(u*.85f+.33f*f,v*.92f-.22f*s);
   float n=noise(u+amp*1.4f,v+amp*2.3f);
   float m=1-fabsf(n*2-1); r+=a*(.68f*n+.32f*m*m);
   float w=x*1.96f-z*.61f+4; z=z*1.86f+x*.65f+81;x=w;
   a*=.49f;
   float p=f*f-s*s; s=2*s*f; f=p;
 }
 return r+.115f*sinf(x*.043f+z*.076f+2*t)+.083f*cosf(.101f*z-3*t+.018f*x);
}
int main(int argc,char**argv){
 if(argc<2)return 2;
 vector<unsigned char> raw(W*H*P);
 unsigned state=3617;
 for(auto& n:grain){state=1664525*state+1013904223u;n=state*(1.f/4294967296.f);}
 #pragma omp parallel for schedule(dynamic,1)
 for(int k=0;k<P;k++){
  float angle=2*pi*k/P, f=cosf(angle), s=sinf(angle);
  auto dst=raw.data()+k*W*H;
  vector<float> last(W,.5f);
  for(int y=0;y<H;y++){
    float q=(y+.5f)/H;
    float z=27.f/(q+.06f),scale=z*.00048f;
    float prev=.5f;
    for(int x=0;x<W;x++){
      float X=(x-W/2)*scale;
      float v=surface(X,z,angle,f,s);
      float ny=(v-last[x])*min(11.f,1.f+10*q*q), nx=(v-prev)*12.f;
      float slope=ny-.36f*nx;
      float gloss=1.f/(1.f+60.f*(slope-.23f)*(slope-.23f)+13*nx*nx);
      float white=sat((v-.72f)*9.f)*sat((.015f-slope)*2.1f);
      float l=.225f+(v-.5f)*.58f-.32f*slope+.87f*gloss+.65f*white;
      float damp=sat(q*11.f);
      dst[y*W+x]=255*sat(l*damp+.35f*(1-damp));
      last[x]=v;prev=v;
    }
  }
 }
 FILE* out=fopen(argv[1],"wb");if(!out)return 3;
 fwrite(raw.data(),1,raw.size(),out);return fclose(out);
}
