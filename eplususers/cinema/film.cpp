#include "sky.h"
#include "wave.h"
#include "hurricane.h"
#include "desert.h"
#include <fstream>
#include <cstdio>
#include <chrono>
using namespace std;
using namespace sky;
using Bytes=vector<unsigned char>;
struct Vec {
 float x,y,z;
 Vec operator-(Vec b)const{return {x-b.x,y-b.y,z-b.z};}
 Vec operator+(Vec b)const{return {x+b.x,y+b.y,z+b.z};}
 Vec operator*(float m)const{return {x*m,y*m,z*m};}
 Vec cross(Vec b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 Vec unit()const{return (*this)*(1.f/sqrtf(max(1e-18f,x*x+y*y+z*z)));}
};
struct Tri{unsigned a,b,c;};
struct Glyph{
 vector<Vec> v;
 vector<Tri> f;
 void load(ifstream& src){
  unsigned a,b;src.read((char*)&a,4);src.read((char*)&b,4);
  if(!src||a>500000||b>1000000)throw runtime_error("mesh");
  v.resize(a);f.resize(b);
  src.read((char*)v.data(),a*12);src.read((char*)f.data(),b*12);
  if(!src)throw runtime_error("incomplete mesh");
 }
};
constexpr C hues[]={{116,174,255},{145,229,114},{110,232,223},{225,222,255},{247,198,102},{89,222,254}};
float frac(float a){return a-floorf(a);}
bool binary(float x,float y){
 if(x<0||x>.154f)return false;
 int col=int(x*32),row=int(y*17);
 float u=frac(x*32),v=frac(y*17);
 if(v>.7f||u>.8f)return false;
 if((col+row)%2==0)return sq((u-.4f)*2.6f)+sq((v-.36f)*2.85f)>.42f;
 return (u>.34f&&u<.5f)||v>.59f||(v<.2f&&u>.17f&&u<.52f);
}
C paint(int id,float x,float y){
 const C black={3,6,19};
 if(id==2){
   float d=1e4f,second=1e4f;int ix=floorf(x*15),iy=floorf(y*15);
   float col=0,light=0;
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
     int a=ix+i,b=iy+j; unsigned key=(a+311)*1377+(b+33);
     float u=x*15-a-rng(key),v=y*15-b-rng(key+16);
     float r=.54f*fabs(u)+.88f*fabs(v)+fabsf(.55f*u-.67f*v);
     if(r<d){second=d;d=r;col=rng(key+27);light=.48f+.66f*rng(key+77)+.42f*(u+v);}
     else second=min(second,r);
   }
   C p[]={ {12,24,81},{97,211,83},{15,82,120},{104,196,211},{88,83,163},{171,200,45},{19,173,123},{12,39,124} };
   return p[int(col*8)]*light+C{120,183,204}*sat(1-(second-d)*18);
 }
 if(id==3){
  float s=frac((x+.276f*y)*16);
  float cut=frac(y*21+x*.8f);
  bool on=(s<.255f && cut>.14f && (s>.04f||cut<.47f));
  return on?C{223,227,242}:(black+C{24,26,37}*sat(sq(s)*.91f));
 }
 if(id==4){
  float u=.447f+x;
  if(u<.19f)return binary(u-.024f,y+.5f)?C{255,244,212}:C{11,10,12};
  int i=int(floorf(154*y));
  return mix({5,7,11},{49,119,130},.39f+.37f*sinf(i*3.f))*(frac((x+y*.57f)*51)<.38f?.19f:1.f);
 }
 if(!id&&fabsf(y)<.064f&&x<.01f){
   float d=hypotf(x+.443f,y),dx=frac(x*6)-.5f;
   float f=expf(-d*d*460.f);
   return C{16,18,157}+C{18,62,136}*(.71f+.28f*cosf(atan2f(y,dx*.16f)*36))+C{198,224,255}*(f*1.5f+.0016f/(y*y*27.f+.28f*dx*dx+.0017f));
 }
 float u=(x+(.05f*id))*39, v=y*35;
 float p=frac(u),q=frac(v);
 int i=int(floorf(u)),j=int(floorf(v));
 float rnd=rng((i+99)*512+j);
 float pin=(p<.087f||q<.082f) ? .53f : (p<.5f&&q>.73f&&rnd>.52f?.35f:0.f);
 if(id==0&&x<.067f) return mix({32,19,99},{245,172,54},pin+.54f*rnd)+C{130,86,179}*(.43f+.37f*cosf(119*x));
 C a=id==5?C{58,209,255}:C{65,138,255};
 C grid=black+a*(pin+.20f*rnd)+C{9,29,93}*(.48f+.46f*cosf(x*38));
 if(frac(u*.232f)<.025f||frac(v*.275f)<.026f)grid=grid+C{108,216,51}*(.45f+.4f*rnd);
 if(p>.55f&&q>.6f&&rnd>.84f)grid=grid+C{76,190,245};
 return grid;
}
constexpr int N=1536;
struct Texture{
 vector<C> pix;
 int id;
 void prepare(int n){
  id=n;pix.resize(N*N);
  #pragma omp parallel for
  for(int y=0;y<N;y++)for(int x=0;x<N;x++){
    C sum={0,0,0};
    for(int j=0;j<2;j++)for(int i=0;i<2;i++) sum=sum+paint(n,((x+i*.5f)/N-.5f)*1.04f,((y+j*.5f)/N-.5f)*1.04f);
    pix[y*N+x]=sum*.25f;
  }
 }
 C sample(float x,float y)const{
   float a=clamp((x/1.04f+.5f)*N,0.f,N-1.001f),b=clamp((y/1.04f+.5f)*N,0.f,N-1.001f);
   int i=int(a),j=int(b);
   auto p=pix.data()+j*N+i;
   return mix(mix(*p,p[1],a-i),mix(p[N],p[N+1],a-i),b-j);
 }
};
struct Scene{
 Glyph geo[6];
 Texture tex[6];
 int w,h,bw,bh;
 Bytes front,a,b;
 vector<float> z;
 vector<C> bloom;
 Scene(int W,int H,int B,const char *src):w(W),h(H),bw(B),bh(B*9/16),front(w*h*3),a(bw*bh*3),b(a.size()),z(w*h),bloom(bw*bh){
  ifstream m(src,ios::binary);
  if(string(src)!="weather")for(int i=0;i<6;i++){geo[i].load(m);tex[i].prepare(i);}
 }
 void weather(float t){
  auto layer=[&](int id,unsigned char *p){
    const float q=sat((t-id*3.f+.15f)/3.30f);
    switch(id) {
      case 0:sky::render(p,bw,bh,t<3 ? t*.63f : (t-18.f)*.63f);break;
      case 1:sky::render(p,bw,bh,2.67f+2.95f*q);break;
      case 2:hurricane::render(p,bw,bh,q);break;
      case 3:ocean::render(p,bw,bh,q);break;
      case 4:desert::render(p,bw,bh,q);break;
      default:sky::render(p,bw,bh,11.67f+3.33f*q);
    }
  };
  int scene=int(t/3);
  float v=smooth(2.70f,3.f,t-3*scene);
  layer(scene,a.data());
  if(v>0){
   layer((scene+1)%6,b.data());
   #pragma omp parallel for
   for(int i=0;i<bw*bh*3;i++)a[i]=a[i]*(1-v)+b[i]*v;
  }
 }
 void letter(int id,float t){
   const auto& g=geo[id];
   float d=t*.34906585f, rot=.358f*sinf(d*2+.7f)+.12f*sinf(d*3-.7f);
   float cy=cosf(rot),sy=sinf(rot), tilt=.12f*cosf(d*2+.48f),ct=cosf(tilt),st=sinf(tilt);
   float turn=.14f*sinf(d*3+id*.62f),cs=cosf(turn),sn=sinf(turn);
   float lift=.046f*sinf(d*3+id*.75f);
   float x0[]={0,-1.77f,-.86f,-.035f,.868f,1.805f};
   float s=id==0?1.85f:1;
   float zoom=h*(.246f+.013f*sinf(d*4));
   auto project=[&](Vec v){
    float x=s*(v.x*cs+v.z*sn)+x0[id], y=s*v.y+(id==0?.58f:-.994f)+lift,
        z=s*(v.z*cs-v.x*sn);
    float X=x*cy+z*sy,Z=z*cy-x*sy,Y=y*ct-Z*st;
    Z=Z*ct+y*st;
    float m=zoom/(1-Z*.095f);
    return Vec{w*.5f+X*m,h*.50f-Y*m,Z+3};
   };
   vector<Vec> vs;vs.reserve(g.v.size());for(auto v:g.v)vs.push_back(project(v));
   float pulse=.53f+.11f*cosf(d*5+id);
   // The film uses one fixed shuffle; the web player chooses a new one each time.
   constexpr int deck[]={2,4,0,5,1,3};
   int scene=clamp(int(t/3.f),0,5);
   bool selected=id==deck[scene];
   float fade=selected?smooth(.0f,.23f,t-3*scene)*smooth(3.f,2.72f,t-3*scene):0;
   for(auto tri:g.f){
     Vec P=vs[tri.a],Q=vs[tri.b],R=vs[tri.c];
     auto A=g.v[tri.a],B=g.v[tri.b],D=g.v[tri.c];
     Vec n=(B-A).cross(D-A).unit();
     Vec e=Q-P,f=R-P;
     float det=e.x*f.y-e.y*f.x;
     if(det>=-1e-6f)continue;
     float inv=1/det;
     int lo=max(int(min({P.x,Q.x,R.x})),0), hi=min(int(max({P.x,Q.x,R.x}))+1,w-1);
     int top=max(int(min({P.y,Q.y,R.y})),0), bottom=min(int(max({P.y,Q.y,R.y}))+1,h-1);
     float fac=clamp(.08f+.7f*(.38f*n.x+.68f*n.y+.63f*n.z),0.f,1.f);
     bool face=n.z>.999f;
     float ridge=.48f+.48f*abs(n.x*sy+n.y*.7f+n.z*.4f);
     C edge=mix(C{7,14,37},hues[id],.12f+fac*.33f);
     if(n.z>.01f)edge=hues[id]*(pulse+ridge*.38f)+C{137,144,152}*(fac*.81f);
     for(int j=top;j<=bottom;j++)for(int i=lo;i<=hi;i++){
       float x=i+.5f-P.x,y=j+.5f-P.y;
       float u=(x*f.y-y*f.x)*inv, v=(y*e.x-x*e.y)*inv;
       if(u<-.000002f||v<-.000002f||u+v>1.000002f)continue;
       int k=j*w+i;
       float Z=P.z+e.z*u+f.z*v;
       if(z[k]>=Z)continue;
       z[k]=Z;
       float s0=(1-u-v)/(1-.095f*(P.z-3)),s1=u/(1-.095f*(Q.z-3)),s2=v/(1-.095f*(R.z-3));
       auto uv=(A*s0+B*s1+D*s2)*(1.f/(s0+s1+s2));
       C c=edge;
       if(face){
         c=tex[id].sample(uv.x,uv.y);
         if(fade>0){
           float U=sat(uv.x*1.04f+.5f), V=sat(.5f-uv.y*.98f);
           C skyColor=read(&a[3*(int(V*(bh-1))*bw+int(U*(bw-1)))]);
           c=mix(c,skyColor*.95f+C{9,14,21},fade*.9f);
         }
         float glint=sat(1.f-fabsf(uv.x*.78f+.24f*uv.y-.86f*sinf(d*3-id*.34f))*5.f);
         c=c*(.92f+.23f*uv.y+.17f*glint)+C{63,85,104}*(glint*glint*.86f);
       }else if(n.z<=.01f){
         float line=sat(1-fabsf(uv.z-.013f)*130)+.45f*sat(1-fabsf(uv.z+.056f)*220);
         c=edge*(.78f+.16f*cosf(uv.z*411))+hues[id]*(line*.67f);
       }
       write(front.data()+k*3,c);
     }
   }
 }
 void composite(){
   int r=w/bw;
   // Build a downsampled opacity buffer for the cast shadow and LED diffusion.
   #pragma omp parallel for
   for(int y=0;y<bh;y++)for(int x=0;x<bw;x++){
     int k=(y*w+x)*r;
     auto p=front.data()+k*3;
     float l=z[k]>0?1.f:0.f;
     bloom[y*bw+x]={l,l*max(0.f,(p[0]+p[1]+p[2]-270.f)*.003f),0};
   }
   vector<C> tmp(bloom.size());
   for(int pass=0;pass<3;pass++){
    int radius=max(1,bw/162);
    float s=1.f/(radius*2+1);
    #pragma omp parallel for
    for(int y=0;y<bh;y++){
      C sum={0,0,0};int i=y*bw;
      for(int x=-radius;x<bw;x++){
        if(x+radius<bw)sum=sum+bloom[i+x+radius];
        if(x>radius)sum=sum+bloom[i+x-radius-1]*(-1.f);
        if(x>=0)tmp[i+x]=sum*s;
      }
    }
    #pragma omp parallel for
    for(int x=0;x<bw;x++){
      C sum={0,0,0};
      for(int y=-radius;y<bh;y++){
        if(y+radius<bh)sum=sum+tmp[(y+radius)*bw+x];
        if(y>radius)sum=sum+tmp[(y-radius-1)*bw+x]*(-1.f);
        if(y>=0)bloom[y*bw+x]=sum*s;
      }
    }
   }
   float inv=1.f/r;
   #pragma omp parallel for
   for(int y=0;y<h;y++){
    float j=y*inv;int yy=min(int(j),bh-2);
    for(int x=0;x<w;x++){
     float i=x*inv;int xx=min(int(i),bw-2);
     int k=y*w+x,l=yy*bw+xx;
     auto p=front.data()+k*3;
     C light=bloom[l];
     C c;
     if(z[k]>0)c=read(p);
     else{
       auto q=a.data()+l*3;
       c=mix(mix(read(q),read(q+3),i-xx),mix(read(q+3*bw),read(q+3*bw+3),i-xx),j-yy);
       float shade=bloom[max(yy-8,0)*bw+xx].r;
       c=c*(1-.58f*shade);
     }
     write(p,c+C{50,99,149}*light.g);
    }
   }
 }
 void frame(float t){
   static ifstream plate("weather.rgb",ios::binary);
   if(plate&&bw==1280){
     plate.seekg(long(roundf(t*16))*a.size());
     plate.read((char*)a.data(),a.size());
   }else weather(t);
   fill(z.begin(),z.end(),0.f);
   for(int i=0;i<6;i++)letter(i,t);
   composite();
 }
};
int main(int argc,char**argv){
 if(argc<7){fprintf(stderr,"film mark.bin width backgroundWidth fps startFrame frameCount [stride] [backgroundOnly]\n");return 2;}
 int w=atoi(argv[2]),B=atoi(argv[3]),fps=atoi(argv[4]),first=atoi(argv[5]),n=atoi(argv[6]),step=argc>7?atoi(argv[7]):1;
 if(w%B||w%16||B%16||B>w||fps<1)return 2;
 Scene s(w,w*9/16,B,argv[1]);
 auto start=chrono::steady_clock::now();
 for(int i=0;i<n;i++){
  float t=(first+i*step)/float(fps);
  if(argc>8){s.weather(t);fwrite(s.a.data(),1,s.a.size(),stdout);}
  else{s.frame(t);fwrite(s.front.data(),1,s.front.size(),stdout);}
  if(i%8==0||n<12)fprintf(stderr,"%d / %d at %.2fs (%.2fs elapsed)\n",i+1,n,t,chrono::duration<float>(chrono::steady_clock::now()-start).count());
 }
}
