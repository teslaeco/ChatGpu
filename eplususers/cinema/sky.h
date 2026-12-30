#pragma once
#include <cmath>
#include <vector>
#include <algorithm>
#include <random>

namespace sky {
using namespace std;
struct C {
 float r,g,b;
 C operator+(C e)const{return {r+e.r,g+e.g,b+e.b};}
 C operator*(float f)const{return {r*f,g*f,b*f};}
};
inline float sat(float x){return clamp(x,0.f,1.f);}
inline float sq(float x){return x*x;}
inline float smooth(float a,float b,float x){float f=sat((x-a)/(b-a));return f*f*(3-2*f);}
inline C mix(C a,C b,float t){return a*(1-t)+b*t;}
inline C read(unsigned char *p){return {float(p[0]),float(p[1]),float(p[2])};}
inline void write(unsigned char *p,C c){p[0]=clamp(c.r,0.f,255.f);p[1]=clamp(c.g,0.f,255.f);p[2]=clamp(c.b,0.f,255.f);}
inline unsigned hashcode(unsigned x){x^=x>>16;x*=0x7feb352d;x^=x>>15;x*=0x846ca68b;x^=x>>16;return x;}
inline float rng(unsigned x){return hashcode(x)*(1.f/4294967296.f);}
inline float noise(float u,float v){
 static const auto field=[](){vector<float> a(1024*1024);for(int i=0;i<(int)a.size();i++)a[i]=rng(i);return a;}();
 int a=int(floorf(u)),b=int(floorf(v));
 u-=a;v-=b;u=u*u*(3-2*u);v=v*v*(3-2*v);
 int j=(b&1023)<<10,k=((b+1)&1023)<<10;
 int i=a&1023,l=(a+1)&1023;
 return (field[j+i]*(1-u)+field[j+l]*u)*(1-v)+(field[k+i]*(1-u)+field[k+l]*u)*v;
}
inline float fb(float x,float y,int n,float phase){
 float a=.50f,f=0;
 for(int i=0;i<n;i++){
   f+=noise(x+phase,y)*a;
   float v=1.7f*x+1.19f*y+22.9f;
   y=1.7f*y-1.19f*x+2.2f;
   x=v;a*=.507f;
 }
 return f;
}
struct Frame{
 unsigned char *img;
 int w,h;
 void spark(float x,float y,float r,C c,int style){
   float inv=1.f/r;
   for(int j=max(0,int(y-r));j<min(h,int(y+r+1));j++)
    for(int i=max(0,int(x-r));i<min(w,int(x+r+1));i++){
     float u=(i-x)*inv,v=(j-y)*inv,d=u*u+v*v;
     if(d>1)continue;
     float s=sq(1-d);
     if(style==0)s*=.46f/(1+d*12)+1.4f*expf(-d*190)+.15f*expf(-sq(u*v)*40000.f);
     auto p=img+(j*w+i)*3; write(p,read(p)+c*s);
    }
 }
 void bolt(float x,float y,float endx,float endy,int depth,unsigned seed,float energy,int branches){
   float a=0.5f*(x+endx)+(rng(seed)-.5f)*(endy-y)*.57f;
   float b=0.5f*(y+endy)+(rng(seed+1)-.5f)*fabsf(endx-x)*.37f;
   if(depth>0){
     bolt(x,y,a,b,depth-1,seed*3+2,energy,branches);
     bolt(a,b,endx,endy,depth-1,seed*3+3,energy*.992f,branches);
     if(branches>0&&depth>3&&rng(seed+5)>.58f)bolt(a,b,a+(rng(seed+9)-.5f)*(endy-y)*1.85f,b+(endy-y)*.57f,depth-1,seed*7,energy*.42f,branches-1);
     return;
   }
   float m=max(1.f,ceilf(hypotf(endx-x,endy-y)));
   for(int i=0;i<m;i++){
     float X=x+(endx-x)*i/m,Y=y+(endy-y)*i/m;
     float q=h/1080.f;
     spark(X,Y,26*q,C{1.0,2.5,6}*(energy/q),1);
     spark(X,Y,7*q,C{13,20,44}*(energy/q),1);
     spark(X,Y,2*q,C{225,241,253}*(energy/q),1);
   }
 }
};
inline void render(unsigned char* pixels,int w,int h,float t){
 // A shared volume of clouds changes from daylight to thunderheads and stars.
 float storm=smooth(1.6f,3.3f,t)*(1-smooth(7.f,10.f,t));
 float night=smooth(9.f,11.6f,t)*(1-smooth(13.9f,15.f,t));
 float phase=sinf(t*.41887902f), dx=.29f*phase, dy=.17f*cosf(t*.41887902f);
 float light1=expf(-sq((t-3.50f)*6.1f)), light2=expf(-sq((t-4.83f)*5.9f));
 #pragma omp parallel for schedule(static)
 for(int y=0;y<h;y++){
  float v=float(y)/h;
  for(int x=0;x<w;x++){
   float u=float(x)/w;
   float X=(u-.5f)*1.7778f,Y=v-.5f;
   float q=fb(X*2.5f+4+dx,Y*3.5f+13+dy,4,phase*.11f);
   float f=fb(X*3.1f+10+q+.7f*dx,Y*5.1f+5+q+.45f*dy,8,phase*.23f);
   float cloud=smooth(.29f,.77f,f*.81f+q*.19f+v*.24f-.098f);
   float sun=sq(X+.527f+dx*.28f)+sq(Y+.157f-dy*.19f);
   C day=mix({15,73,155},{122,206,245},sqrtf(v));
   day=mix(day,{255,202,156},smooth(.45f,.94f,v)*.95f);
   day=mix(day,mix({116,145,189},{255,249,237},smooth(.29f,.67f,f+.1f*q)),cloud);
   day=day+C{285,188,111}*(.025f/(.012f+sun)+smooth(.0016f,.0013f,sun));
   float flash=light1*expf(-sq(4*(u-.175f)))+light2*expf(-sq(4*(u-.832f)));
   C dark=mix({3,8,22},{75,101,158},smooth(.21f,.72f,1-f)*(.45f+q));
   dark=dark+C{32,47,74}*sq(v)+C{114,136,191}*(flash*(1-f*1.02f)*1.6f);
   float band=expf(-sq((Y+.52f*X+q*.41f-.26f)*5.f));
   C stars=C{2,5,18}+C{4,18,39}*(q+v*v)+mix({61,130,213},{169,101,173},sat(.51f+X))*(.07f+band*1.5f)*smooth(.15f,.77f,q)*smooth(.2f,.695f,1-f)+C{163,193,195}*(band*.72f*smooth(.49f,.84f,f));
   C color=mix(mix(day,dark,storm),stars,night);
   float edge=1.f-.36f*(X*X+Y*Y);
   write(pixels+3*(y*w+x),color*edge);
  }
 }
 Frame out{pixels,w,h};
 if(night>.01f)for(int i=0;i<4300;i++){
   float x=rng(i+2333)*w;
   float y=(.5f-.52f*(x-w*.5f)/h+.19f*(rng(i+983)+rng(i+1153)+rng(i+7002)-1.5f))*h;
   if(i<3000)y=rng(i+1393)*h;
   float mag=rng(i+5982), blink=.65f+.35f*cosf(t*(2+mag)+i);
   float radius=(1.15f+2*mag+16*powf(mag,97.f))*(h/1080.f);
   out.spark(x+phase*w*.012f,y,radius,mix({156,205,255},{255,219,163},rng(i+5753))*(blink*night*mag),0);
 }
 if(light1>.018f)out.bolt(.103f*w,-.02f*h,.246f*w,1.02f*h,9,3100,light1*1.25f,2);
 if(light2>.018f)out.bolt(.923f*w,-.01f*h,.772f*w,1.01f*h,9,853,light2*1.2f,2);
 if(storm>.1f)for(int i=1;i<2400;i++){
   float r=rng(i*29),s=fmodf(rng(i*46)+t*(.79f+1.35f*r),1.07f);
   float x=(rng(i*7)-.12f*s+.075f)*w,y=(s-.03f)*h;
   for(int k=0;k<h*(.005f+.025f*r*r);k++){
    int a=int(x-k*.23f),b=int(y+k);
    if(a<0||a>=w||b<0||b>=h)continue;
    auto p=pixels+3*(b*w+a);write(p,read(p)+C{26,38,56}*(storm*r*.68f));
   }
 }
}
}
