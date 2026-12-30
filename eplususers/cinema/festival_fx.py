"""Chocolate and festival short | 22.5 seconds of stereo effects, no music.

Run python3 festival_fx.py WORK --fetch to make WORK/fx.wav. Subsequent renders
work offline. Requires NumPy, SciPy, FFmpeg. All foley and pyrotechnic effects
are synthesized below. Two recorded audience layers, both CC0 1.0:

"Crowd Cheering" by SoundBiterSFX, https://freesound.org/s/730908/
https://github.com/laolaomove-okok/yiri-star/blob/4b5906926eaf65f6cf4db12fe4ea7559f78d9162/README.md
"Applause about 25-50 people #1" by Joseph Sardin, BigSoundBank
https://bigsoundbank.com/applause-about-25-50-people-1-s0812.html
https://github.com/tilakp/SoundDeck/blob/c151a6df22f5c60ca27f210bbe8dd385cd0ec027/README.md
"""
import argparse
from hashlib import sha256
from pathlib import Path
import re
import subprocess
from urllib.request import urlopen

import numpy as np
from scipy import signal, ndimage


SR = 48000
N = SR * 45 // 2
TAU = np.pi * 2
rng = np.random.default_rng(27540)
pick = rng.uniform
mix = np.zeros((2, N))
close = np.zeros(N)
arena = np.zeros(N)
recordings = {
    'swell.mp3': (
        'laolaomove-okok/yiri-star/4b5906926eaf65f6cf4db12fe4ea7559f78d9162/media/sfx/',
        '4363f13161f0d351f1451b780ba603991c416163b990fc6dc22510cbe0fd934a'),
    'Applause.wav': (
        'tilakp/SoundDeck/c151a6df22f5c60ca27f210bbe8dd385cd0ec027/sounds/',
        '1d91d198ad94efc5b8a06fd7a4e0cf61074f970a82eb579d7a2242c3ae11bbf5'),
}


def seconds(length):
    return np.arange(round(length*SR))/SR


def rms(x):
    return np.mean(x*x)**.5


def smooth(u):
    t = np.clip(u, 0, 1)
    return t*t*(3-2*t)


def envelope(t, rise, tail):
    return smooth(t/rise)*smooth((t[-1]-t)/tail)


def fall(t, life, rise=.0004):
    return np.exp(-t/life)*envelope(t, rise, life*.48)


def vary(t, rate):
    x = np.arange(int(rate*t[-1])+2)
    return np.interp(t*rate, x, rng.normal(size=len(x)))


def band(x, lo, hi):
    f = signal.butter(2, [lo, hi], fs=SR, btype='bandpass', output='sos')
    return signal.sosfilt(f, x)


def noise(t, lo, hi):
    # Cut from a longer noise bed to avoid filter startup transients on the
    # many tiny crackles. Independent cuts in each layer keep the stereo wide.
    key = lo, hi
    if key not in bank or len(bank[key]) <= len(t):
        x = band(rng.normal(size=len(t)+SR), lo, hi)[SR//4:]
        bank[key] = x/rms(x)
    p = rng.integers(0, len(bank[key])-len(t))
    return bank[key][p:p+len(t)]


bank = {}


def place(at, x, level, pan=0, wet=.16):
    start = round(at*SR)
    n = min(len(x), N-start)
    if n <= 0:
        return
    y = x[:n]*level
    if wet:
        bus = close if at < 9.17 else arena
        bus[start:start+n] += y*wet
    p = pan if np.isscalar(pan) else pan[:n]
    for channel, side in enumerate([-1, 1]):
        delay = int(24*max(0, -p*side)) if np.isscalar(p) else 0
        width = min(n, N-start-delay)
        if width > 0:
            mix[channel,start+delay:start+delay+width] += (y*np.sqrt(.5+.5*side*p))[:width]


def pearl(at, freq, life, level, pan):
    # Air cavities rising through syrup shrink as they vent. The smallest
    # ones vanish within milliseconds, the largest have a soft second gulp.
    t = seconds(5*life)
    phase = TAU*freq*(t + pick(.07,.22)*t*t/life)
    y = np.sin(phase) + .29*np.sin(2.24*phase)
    place(at, y*fall(t,life,life*.17), level, pan, .11)


def squish(at, length, level, pan):
    t = seconds(length)
    blob = noise(t, 115, 770)*.18 + noise(t, 680, 3100)*.09
    place(at, blob*envelope(t, .036*length, .84*length), level, pan, .13)
    for _ in range(19):
        f = np.exp(pick(np.log(260), np.log(2700)))
        pearl(at + length*pick(.01,.93)**1.17, f, pick(.004,.016)*(540/f)**.52,
              level*pick(.26,.84), pan+pick(-.13,.13))


def pour():
    # A close pass of the spout, followed by a thick ribbon folding over
    # itself. The stream wanders, pinches off and leaves two heavy drips.
    t = seconds(1.2)
    place(0, noise(t, 110, 520)*envelope(t,.56,.72), .049, np.linspace(-.71,.05,len(t)))
    t = seconds(3.29)
    flow = envelope(t, .29, .54)*np.clip(.95+.11*vary(t,6)+.08*vary(t,23), .1, 1.45)
    pan = -.38*np.cos(t*2.2)
    for side in [-1, 1]:
        fluid = (.016*noise(t,84,360) + .011*noise(t,310,1070)
                 + .005*noise(t,900,3300) + .002*noise(t,3300,7600))
        place(.38, fluid*flow, .81, pan+side*.32, .17)
    for _ in range(395):
        dt = pick(.02,3.17)
        idx = int(dt*SR)
        f = np.exp(pick(np.log(165),np.log(3100)))
        pearl(.38+dt, f, pick(.006,.029)*(330/f)**.64,
              pick(.026,.122)*flow[idx], pan[idx]+pick(-.21,.21))
    for at, power, spot in [(.45,1,-.3), (.92,.68,-.04), (1.54,.81,.29),
                            (2.22,.83,-.17), (2.88,.7,-.29), (3.3,1,.05), (3.53,.71,.15)]:
        squish(at, .23, power*.14, spot)
        pearl(at, pick(106,175), .037, power*.21, spot)


def foil():
    # Several handfuls of thin foil. Corners buckle in quick, uneven clusters
    # and release a succession of much smaller creases out towards the edge.
    for at, span, pan in [(3.74,.58,-.48),(4.04,.65,.32),(4.54,.49,-.18),
                            (4.96,.62,.49),(5.34,.26,-.37)]:
        t = seconds(span)
        env = envelope(t,.08,.22)*np.clip(1+.16*vary(t,54),.2,1.7)
        place(at, env*(.023*noise(t,350,2100)+.012*noise(t,2500,10400)), 1, pan)
        for _ in range(int(36*span)):
            center = pick(0,span-.045)
            strength = pick(.015,.11)*env[int(center*SR)]
            for j in range(rng.integers(2,9)):
                lag = pick(0,.038)
                life = pick(.00055,.0048)
                u = seconds(5*life)
                pop = noise(u,1400,10800) + .68*noise(u,6200,15600)
                pop += .61*np.sin(TAU*pick(1500,6200)*u)
                place(at+center+lag,pop*fall(u,life,.00008),strength/(1+.4*j),pan+pick(-.22,.22),.06)


def pralines(start, end, count):
    for i, at in enumerate(np.linspace(start,end,count)):
        pan = np.linspace(-.75,.75,count)[i]
        weight = pick(.82,1.15)
        t = seconds(.14)
        # A hard brittle shell fractures first. The heavy centre compresses
        # against a soft surface a few milliseconds later.
        body = noise(t,290,830)*.34 + np.sin(TAU*(146*t+2.3*(1-np.exp(-t*121))))
        place(at+.008, body*fall(t,.012,.0012), .086*weight, pan*.62, .16)
        for offset, intensity in [(0,1),(pick(.002,.005),.69),(pick(.008,.019),.38)]:
            v = seconds(.045)
            shell = noise(v,760,2920) + .73*noise(v,3300,8800)
            place(at+offset, shell*fall(v,pick(.002,.008),.00015), .079*weight*intensity, pan)
        squish(at+.008,.154,.12*weight,pan)
        pearl(at+.042,pick(191,325),.017,.082,pan)


def people(work, fetch):
    sounds = {}
    for name, (source, digest) in recordings.items():
        path = work / name
        if fetch and not path.exists():
            with urlopen('https://raw.githubusercontent.com/'+source+name, timeout=25) as res:
                data = res.read(800000)
            if sha256(data).hexdigest() != digest:
                raise ValueError('Unexpected file: '+name)
            path.write_bytes(data)
        if sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError('Unexpected recording: '+name)
        args = ['ffmpeg','-v','error','-i',str(path),'-ar',str(SR),'-ac','2','-f','f32le','-']
        x = np.frombuffer(subprocess.check_output(args),'<f4').reshape(-1,2).T
        sounds[name] = x/rms(x)

    # Two non-overlapping crowd perspectives. Leave a short breath just
    # before the first burst, then bring the front rows forward.
    t = seconds(13.35)
    y = sounds['swell.mp3'][:,:len(t)]
    env = np.interp(t, [0,1.77,2.02,2.1,2.41,4,5.5,6.1,9,9.9,12,12.56,13.35],
                    [.018,.051,.018,.012,.079,.049,.044,.066,.047,.068,.052,.054,0])
    mix[:,N-len(t):] += y*env*envelope(t,.45,.57)
    t = seconds(5.87)
    mix[:,round(16.61*SR):round(16.61*SR)+len(t)] += sounds['swell.mp3'][:,17*SR:17*SR+len(t)]*.032*envelope(t,2.6,.83)
    claps = sounds['Applause.wav'][0]
    for at, offset, length, pan in [(11.5,.24,3.38,-.61),(14.76,0,4.37,.69),(18.85,.87,3.36,-.39)]:
        t = seconds(length)
        x = claps[round(offset*SR):round(offset*SR)+len(t)]
        place(at,x*envelope(t,.47,.71),.042,pan,.18)


def spin():
    t = seconds(2.027)
    u = t/t[-1]
    motion = TAU*(.64*t+.73*t*t)
    for side in [-1,1]:
        pan = side*.89*np.sin(motion)
        drift = 110+1180*u**3*(1+.2*np.cos(motion))
        phase = TAU*np.cumsum(drift)/SR
        air = noise(t,40,184)*.61+noise(t,400,4100)*.37
        air += noise(t,20,135)*np.sin(phase)
        env = envelope(t,.86,.075)*(u+.18)*(.67+.34*np.cos(motion)*side)
        place(9.17,air*env,.126,pan,.23)


def rocket(at, lead, pan):
    t = seconds(lead)
    u = t/t[-1]
    speed = pick(1700,2700)*(1-.39*u+.033*vary(t,25))
    phase = TAU*np.cumsum(speed)/SR
    exhaust = noise(t,120,760)+noise(t,1550,9300)*.49
    hiss = (.77+noise(t,9,55)*.3)*np.sin(phase)
    place(at-lead,exhaust*fall(t,lead*.28,.008),.099,pan*.4,.28)
    place(at-lead,hiss*envelope(t,lead*.35,.12),.043,np.linspace(pan*.4,pan,len(t)),.22)


def burst(at, level, pan, scale):
    t = seconds(.95*scale)
    # Each shell has a dry pressure front and a slower rolling reflection
    # below it. Crackles scatter ballistically beyond the initial image.
    for lo, hi, life, weight, offset in [(48,149,.192,.39,.009),(148,660,.092,.28,.002),
                                          (580,3100,.036,.28,0),(2200,14500,.015,.23,.001)]:
        place(at+offset,noise(t,lo,hi)*fall(t,life*scale,.00043),level*weight,pan,.44)
    pulse = np.sin(TAU*(45*t+2.41*(1-np.exp(-52*t))))
    place(at,pulse*fall(t,.165*scale,.0019),level*.47,pan*.39,.29)
    for side in (-1,1):
        spray = noise(t,1350,9500)*envelope(t,.15,.76*scale)
        place(at+.023, spray,.039*level,np.clip(pan+.36*side,-.94,.94),.26)
    for _ in range(int(122*scale)):
        lag = pick(.064,.85)*scale
        spot = np.clip(pan+pick(-1,1)*np.sqrt(lag),-.97,.97)
        life = pick(.002,.012)
        u = seconds(life*5)
        pop = noise(u,1750,11700)+.73*noise(u,430,2250)
        place(at+lag,pop*fall(u,life,.00009),level*.127*pick(.08,1)**2,spot,.35)


def fireworks():
    for i, (at,power,pan) in enumerate([(11.25,1,0),(11.43,.42,-.62),(11.63,.47,.63),
                  (12.68,.35,-.45),(13.49,.59,.55),(13.74,.36,-.13),
                  (14.26,.31,-.7),(15,1,.15),(15.17,.45,-.43),(15.41,.35,.77),
                  (16.62,.53,-.51),(17.31,.46,.61),(17.83,.33,.11),
                  (18.75,1,-.24),(18.98,.54,.53),(19.49,.38,-.74),(19.62,.34,.38),
                  (20.24,.49,.58),(20.55,.46,-.64),(20.77,.34,-.11),(21.56,1.05,0)]):
        if power>.45 and i:
            rocket(at,pick(.48,.97),pan)
        scale = .67 if at>21.5 else pick(.76,1.23)
        burst(at,power,pan,scale)


def spaces():
    for bus, rt, delay, level in [(close,.25,.005,.4),(arena,2.85,.041,.78)]:
        t = seconds(rt)
        for c in range(2):
            ir = (noise(t,169,5300)*np.exp(-9*t/rt)+noise(t,77,920)*np.exp(-6*t/rt))
            ir *= smooth((t-delay)/(delay*.6))
            ir *= level/np.linalg.norm(ir)
            for lag in [1.1,1.5,2.37,3.32]:
                ir[int((lag+pick(-.055,.055))*delay*SR)] += level*.68/lag
            mix[c] += signal.oaconvolve(ir,bus)[:N]


def meter(x):
    args = ['ffmpeg','-hide_banner','-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0',
            '-af','ebur128=peak=true','-f','null','-']
    raw = subprocess.run(args,input=x.T.astype('<f4').tobytes(),stderr=subprocess.PIPE,check=True)
    report = raw.stderr.decode().split('Summary:')[-1]
    return [float(re.search(k+r':\s+(-?[0-9.]+)', report)[1]) for k in ('I','Peak')]


def finish(path):
    x = band(mix,34,17000)
    bass = signal.sosfilt(signal.butter(2,125,fs=SR,output='sos'),(x[0]-x[1])*.5)
    x[0] -= bass
    x[1] += bass
    t = seconds(22.5)
    x *= np.interp(t,[0,3.5,3.74,5.48,5.63,9.36,10,11,11.25,22.5],
                   [1.77,1.77,1.18,1.18,1.35,1.35,1.1,1.05,.87,.87])
    x *= envelope(t,.11,.47)
    x = np.tanh(x*1.76)
    peak = ndimage.maximum_filter1d(np.max(abs(x),axis=0),size=1201,origin=300)
    window = signal.windows.hann(541)
    level, ceiling = -16-meter(x)[0], -1.93
    for _ in range(4):
        reduction = np.minimum(0,10**((ceiling-level)/20)/(peak+1e-10)-1)
        out = x*(1+signal.fftconvolve(reduction,window/window.sum(),mode='same'))*10**(level/20)
        loudness,tp = meter(out)
        if abs(loudness+16)<.13 and tp<=-1.7:
            break
        level += -16-loudness
        ceiling -= max(tp+1.95,0)
    if tp>-1.6 or not np.isfinite(out).all():
        raise ValueError('Check output before delivery.')
    print(f'{loudness} LUFS, {tp} dBTP')
    args = ['ffmpeg','-v','error','-y','-f','f32le','-ac','2','-ar',str(SR),'-i','pipe:0',
            '-c:a','pcm_s24le',str(path)]
    subprocess.run(args,input=out.T.astype('<f4').tobytes(),check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work',type=Path)
    parser.add_argument('--fetch',action='store_true')
    args = parser.parse_args()
    args.work.mkdir(parents=True,exist_ok=True)
    pour()
    foil()
    pralines(5.625,7.15,12)
    pralines(7.5,9.2,7)
    people(args.work,args.fetch)
    spin()
    fireworks()
    spaces()
    finish(args.work/'fx.wav')
