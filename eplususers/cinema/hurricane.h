#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <memory>

namespace hurricane {
namespace detail {
inline float sat(float x) { return std::max(0.f, std::min(x, 1.f)); }
inline float mix(float a, float b, float t) { return a + t * (b-a); }
inline float smooth(float x) { return x*x*(3.f-2.f*x); }
inline float ramp(float a, float b, float x) { return smooth(sat((x-a)/(b-a))); }

// A deterministic tile of independent samples. Interpolation takes place in
// cloud coordinates so small structures travel along with the eyewall.
struct Weather {
    float grid[256][256];
    Weather() {
        std::uint32_t state = 8367217;
        for (auto& row : grid) for (float& v : row) {
            state ^= state << 13;
            state ^= state >> 17;
            state ^= state << 5;
            v = (state >> 8) / 8388608.f - 1.f;
        }
    }
    float operator()(float x, float y) const {
        const int i = int(std::floor(x)), j = int(std::floor(y));
        const float u = smooth(x-i), v = smooth(y-j);
        const int a = i&255, b = (i+1)&255;
        return mix(mix(grid[j&255][a], grid[j&255][b], u),
                   mix(grid[(j+1)&255][a], grid[(j+1)&255][b], u), v);
    }
};

struct Column { float top, mist, sea; };

inline Column density(const Weather& n, float x, float y) {
    const float r = std::sqrt(x*x + y*y + 1.e-8f);
    // Faster tangential flow near the centre. Spiral coordinates describe
    // moisture advection, the less sheared second frame describes convection.
    const float wind = .5f*(.12f + 1.24f/(1.f+4.3f*r));
    const float spiral = -4.25f*std::log(1.f+5.8f*r);
    const float phi = wind+spiral;
    const float c = std::cos(phi), s = std::sin(phi);
    const float u = x*c-y*s, v = y*c+x*s;
    const float phase = std::atan2(v,u);
    const float a = wind+.085f*spiral;
    const float ca = std::cos(a), sa = std::sin(a);
    const float p = x*ca-y*sa, q = y*ca+x*sa;
    const float cloud = n(5*u+34, 5*v+43);
    const float shear = n(11*u+40, 11*v+31);
    const float envelope = 3*phase + .66f*cloud+.29f*shear;
    const float bands = .41f*std::cos(envelope) + .18f*std::sin(2.07f*r+5*phase)
                      + .08f*std::sin(12*phase+2*cloud);
    const float wx = p + .017f*n(16*p,16*q+4) + .004f*n(72*p,72*q);
    const float wy = q + .016f*n(15*p+57,15*q) + .004f*n(71*p+88,71*q);
    const float cells = .46f*n(25*wx+12,25*wy+6) + .33f*n(41*wx+36*wy,41*wy-36*wx+57)
                      + .20f*n(111*wx+63,111*wy+22) + .12f*n(168*p-133*q,168*q+133*p)
                      + .11f*n(358*p,358*q);
    const float strands = .32f*cloud + .28f*shear + .17f*n(19*u-9*v,19*v+9*u)
                        + .10f*n(41*u,41*v+55) + .06f*n(88*u,88*v);
    const float core = 1.f-ramp(.07f,.34f,r);
    const float rise = .085f - .37f*r + core*.93f + (bands+strands)*(1.f-core*.78f);
    const float mass = rise + cells*.68f;
    const float wall = ramp(.035f,.065f,r+.002f*shear+.008f*cells);
    const float cap = std::sqrt(sat((mass+.13f)*.87f));
    const float top = wall * cap * (.57f+.36f*cap+.37f*cells+.12f*core);
    const float wisps = .56f*n(6*p,6*q)+.39f*n(17*p,17*q)+.26f*n(54*p,54*q)+.2f*cells;
    const float mist = wall * (ramp(-.41f,.08f,rise+.49f*cells)+1.18f*ramp(.26f,.84f,wisps));
    const float sea = .6f*n(4*x+44,4*y+10)+.25f*n(36*x,36*y)+.15f*n(367*x,367*y);
    return {top,mist,sea};
}

// Precompute the convective profile at mid-exposure. The subsequent transport
// rotates columns with the local angular velocity, not the lighting. Relief
// and cast shadows are recomputed under a fixed sun at each time step.
struct Atmosphere {
    static constexpr int scale = 1080, ox = 800, oy = 920, W = 2512, H = 1840;
    std::unique_ptr<Column[]> columns{new Column[std::size_t(W)*H]};
    Atmosphere() {
        const Weather noise;
        #pragma omp parallel for schedule(static)
        for(int j=0;j<H;++j) {
            for(int i=0;i<W;++i) {
                const float x=(i-ox)/float(scale), y=(j-oy)/float(scale);
                const float curve=1.f+.036f*(x*x+y*y);
                columns[j*W+i] = density(noise,x*curve,y*curve);
            }
        }
    }
    inline Column at(float x, float y, float t) const {
        const float r=std::sqrt(x*x+y*y);
        const float angle=(t-.5f)*(.12f+1.24f/(1.f+4.3f*r));
        // |angle| <= 0.68 rad over the whole shot.
        const float aa=angle*angle;
        const float s=angle*(1.f+aa*(-1.f/6.f + aa/120.f));
        const float c=1.f+aa*(-.5f+aa*(1.f/24.f-aa/720.f));
        float u=ox+scale*(x*c-y*s), v=oy+scale*(y*c+x*s);
        u=std::max(0.f,std::min(float(W-2),u));
        v=std::max(0.f,std::min(float(H-2),v));
        const int i=int(u), j=int(v);
        const float a=u-i, b=v-j;
        const Column* k=columns.get()+j*W+i;
        const auto blend = [&](float Column::*attr) {
            return mix(mix(k[0].*attr,k[1].*attr,a),mix(k[W].*attr,k[W+1].*attr,a),b);
        };
        return {blend(&Column::top),blend(&Column::mist),blend(&Column::sea)};
    }
};
} // namespace detail

// Overhead view in RGB8. t goes from 0 to 1 over a three-second time lapse.
inline void render(unsigned char* rgb, int width, int height, float t) {
    using namespace detail;
    if (!rgb || width<=0 || height<=0) return;
    static const Atmosphere atmosphere;
    t=sat(t);
    const float unit = 1.f/height;
    const int pad = 1+int(.055f*height);
    const int stride = width + pad;
    std::unique_ptr<Column[]> field(new Column[std::size_t(stride)*(height+pad)]);
    #pragma omp parallel for schedule(static)
    for (int j=-pad;j<height;j++) {
        const float y = (j+.5f-height*.48f)*unit;
        for (int i=-pad;i<width;i++) {
            const float x = (i+.5f-width*.23f)*unit;
            field[(j+pad)*stride+i+pad] = atmosphere.at(x,y,t);
        }
    }
    const auto step = [&](float d) { return std::max(1,int(d*height+.5f)); };
    const int d1 = step(.001f), d2 = step(.003f), d3 = step(.008f);
    const int d4 = step(.016f), d5 = step(.028f), d6 = step(.046f);
    #pragma omp parallel for schedule(static)
    for (int j=0;j<height;j++) {
        unsigned char* out=rgb+3*std::size_t(j)*width;
        for (int i=0;i<width;i++) {
            const Column* here = &field[(j+pad)*stride+i+pad];
            const float h = here->top;
            auto towardSun = [&](int d) { return here[-d - (d*2/3)*stride].top; };
            // Horizon tracing against neighbouring columns gives the thick
            // eyewall a shadow on the ocean, and smaller cloudlets relief.
            const float a = h-towardSun(d1), b = h-towardSun(d2), c = h-towardSun(d3);
            const float d = h-towardSun(d4), e = h-towardSun(d5), f = h-towardSun(d6);
            const float shade = .19f*sat(-b*5.f) + .22f*sat(-c*3.f-.22f)
                              + .22f*sat(-d*3.f-.56f) + .21f*sat(-e*3.f-1.14f)
                              + .16f*sat(-f*3.f-1.94f);
            const float lit = sat(.635f + .15f*h + .93f*a + .55f*b + .25f*c - .82f*shade);
            const float upper = ramp(.01f,.74f,h);
            const float alpha = sat(ramp(0.f,.43f,h)*.90f + .24f*here->mist);
            const float light = sat(.90f*lit+.10f*upper);
            const float x = (i+.5f)*unit, y=(j+.5f)*unit;
            const float glow = sat(1.f-.77f*x-.46f*y);
            const float water = (1.f-.66f*shade) * (.63f+.39f*glow+.12f*here->sea);
            const float glint = glow*glow*glow*water;
            const float haze = ramp(.95f,1.95f,x+.24f*y);
            float red   = mix(12.f*water+48.f*glint, 61.f+205.f*light,alpha);
            float green = mix(81.f*water+74.f*glint,107.f+161.f*light,alpha);
            float blue  = mix(145.f*water+89.f*glint,159.f+116.f*light,alpha);
            *out++ = (unsigned char)mix(std::min(red,255.f),64.f,.32f*haze);
            *out++ = (unsigned char)mix(std::min(green,255.f),151.f,.32f*haze);
            *out++ = (unsigned char)mix(std::min(blue,255.f),220.f,.32f*haze);
        }
    }
}
} // namespace hurricane
