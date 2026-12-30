// Illustrated catchments. Units are screen-space, NOT coordinates or design
// capacities. Render a shaded height field, 10 beds and riparian succession.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <vector>
using namespace std;
constexpr int W=1920,H=1080;
struct V {
 float r,g,b;
 V operator+(V n)const{return {r+n.r,g+n.g,b+n.b};}
 V operator*(float n)const{return {n*r,n*g,n*b};}
};
float sat(float u){return clamp(u,0.f,1.f);}
float ease(float u){u=sat(u);return u*u*(3.f-2.f*u);}
V mix(V a,V b,float u){return a*(1-u)+b*u;}
float square(float v){return v*v;}
float R(int x,int y){
 uint32_t a=uint32_t(x)*0x33b12551u+uint32_t(y)*0x1ad1b47du;
 a^=a>>16; a*=0x7feb352du; a^=a>>15; a*=0x846ca68bu; a^=a>>16;
 return float(a)/4294967296.f;
}
float field(float a,float b){
 int x=floorf(a),y=floorf(b);float u=ease(a-x),v=ease(b-y);
 return (1-v)*((1-u)*R(x,y)+u*R(x+1,y))+v*((1-u)*R(x,y+1)+u*R(x+1,y+1));
}
struct Sample {V sand,river,tree;float dist,water,grow,glow;};
Sample earth[W*H];
float path(int j,float y){
 float v=y-218,ang=j*17.7f;
 return (j+.5f)*192+(35*sinf(.011f*v+ang)+17*sinf(.022f*v+ang*.68f)+
  8*cosf(.039f*v+ang*7.7f)+4*sinf(.072f*v+ang*.63f))*ease(fabsf(v)/175);
}
unsigned char plate[W*H*3],rgb[W*H*3];
void build(){
 for(int y=0;y<H;y++)for(int j=0;j<10;j++){
  float center=path(j,y);
  float det=path(j,y+1)-center;
  float width=9.4f+3.6f*sin(.012*y+j)+1.7f*cos(.029*y+j*1.7f);
  float lake=expf(-square((y-391-361*R(j,134))/46.f));
  width+=22*lake;
  for(int x=max(0,int(center-194));x<min(W,int(center+194));x++){
   int n=y*W+x;
   auto& p=earth[n];
   float d=(x-center)/sqrtf(1+det*det);
   const float rough=field(.118f*x,.118f*y)-.5f;
   float shore=fabsf(d)-width-3*rough;
   if(j&&p.water>0&&shore>p.dist)continue;
   float grain=R(x,y);
   float meadow=field(x*.027f+77,y*.027f);
   float earthTone=field(x*.006f,y*.006f+21);
   float crown=field(x*.35f,y*.35f);
   float bank=sat(1-fabsf(shore)/4);
   auto s=plate+n*3;
   p.sand=V{float(s[0]),float(s[1]),float(s[2])}*(.93f+.07f*grain);
   float glint=(.19f+grain*.19f+rough*.56f+meadow*.19f);
   V surf=mix({5,67,92},{19,185,175},.2f+glint*.51f);
   surf=surf+V{47,59,42}*(bank+grain*.24f);
   V edge=mix(p.sand,V{91,70,35},.73f+rough*.3f);
   p.river=mix(mix(p.sand,edge,sat((16-shore)/14)),surf,sat(.5f-shore*.61f));
   float albedo=.56f+.24f*crown+.12f*grain+.31f*meadow+.34f*rough;
   V leaf=mix({19,64,31},{134,167,49},sat(.76f*earthTone+.31f*meadow+.22f*crown-.16f));
   p.tree=leaf*albedo;
   p.dist=shore;
   p.water=2.45f+R(j,11)*1.37f+4.11f*y/H+.061f*rough;
   p.grow=6.61f+2.06f*y/H+.043f*max(0.f,shore)+1.12f*(1-meadow)+.72f*(1-earthTone)+.42f*rough-.4f*lake;
   p.glow=1.f/(1+square(d/6.f));
  }
 }
 // Clustered domed tree crowns with directional shading and offset shadows.
 for(int k=0;k<65000;k++){
   int x=R(k,2)*(W-12)+6,y=R(k,4)*(H-12)+6;
   float r=1.2f+3.75f*R(k,3);
   if(earth[y*W+x].dist<2||field(x*.04f,y*.04f)<.27f)continue;
   for(int v=-5;v<=5;v++)for(int u=-5;u<=5;u++){
     float t=1-(u*u+v*v)/(r*r);
     if(t<0)continue;
     auto& p=earth[(y+v)*W+x+u];
     auto& shadow=earth[(min(H-1,y+v+4))*W+min(W-1,x+u+3)];
     shadow.tree=shadow.tree*.73f;
     float light=sat(.21f+.65f*sqrtf(t)-.46f*(u+v)/r);
     p.tree=mix({7,38,22},{102,155,54},light)*(.68f+.36f*R(k,67)+.29f*R(x+u,y+v));
   }
 }
}
void render(float t){
 float start=ease(t/1.76f),fade=ease((14-t)/.62f);
 float laser=1-ease((t-.8f)/1.33f),guide=ease((t-.14f)/1.35f)*(1-ease((t-2.21f)/.98f));
 V dark{4,21,34},beam{52,200,230};
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){
   auto& p=earth[y*W+x];
   const float a=t-p.water;
   V c=mix(p.sand,p.river,ease(a*2.2f));
   if(t>6.1f && p.dist>=-1) c=mix(c,p.tree,ease((t-p.grow)*1.35f)*sat(.56f+p.dist*.54f));
   if(p.dist<0 && a>0){
     const float q=R(x,y-int(32*t));
     if(q>.975f)c=c+V{100,146,161}*((q-.975f)*31.f);
   }
   float wave=1/(1+square(a*6.3f));
   c=c+beam*((wave+.4f*guide)*p.glow);
   if(laser>0)c=mix(dark,c,start)+beam*(laser/(1+square((x%192-96)/5.f)));
   float vignette=sat(.99f-.18f*square((x-960)/960.f)-.15f*square((y-540)/540.f));
   c=c*(fade*vignette*(.37f+.63f*ease(y/225.f)));
   auto b=rgb+(y*W+x)*3;
   b[0]=min(255.f,c.r);b[1]=min(255.f,c.g);b[2]=min(255.f,c.b);
 }
}
int main(int argc,char**argv){
 if(argc<2)return 1;
 auto file=fopen(argv[1],"rb");
 if(!file||fread(plate,1,sizeof(plate),file)!=sizeof(plate))return 2;
 fclose(file);build();
 for(int i=0;i<(argc>2?argc-2:336);i++){
   float t=argc>2?atof(argv[i+2]):float(i)/24;
   render(t);
   if(fwrite(rgb,1,sizeof(rgb),stdout)!=sizeof(rgb))return 3;
 }
}
