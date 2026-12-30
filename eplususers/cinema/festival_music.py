"""Original instrumental score for the 42 s festival and rivers sequence.

Run python3 festival_music.py music.wav to generate the stereo instrumental.
To also mix the timed Foley and narration, add --mix fx.wav outro.wav combined.wav.
Only the optional mix reads external audio. All instruments, drum hits, record
noise, turntable gestures and reverberation are synthesized here.

Requires NumPy and SciPy. FFmpeg writes 24-bit PCM and verifies loudness.
"""
import argparse
import functools
import os
import re
import subprocess
from pathlib import Path

os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import numpy as np
from scipy import ndimage, signal

SR = 48000
B = 60 / 128
N = 42 * SR
TIME = np.arange(N) / SR
TAU = 2 * np.pi
RNG = np.random.default_rng(170319)
sin = np.sin
exp = np.exp


def db(level):
    return 10 ** (np.asarray(level) / 20)


def fade(t, lo, hi):
    x = np.clip((t - lo) / (hi - lo), 0, 1)
    return x * x * (3 - 2 * x)


def clock(seconds):
    return np.arange(round(seconds * SR)) / SR


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def filt(x, f, kind='bandpass'):
    return signal.sosfilt(signal.butter(2, f, fs=SR, btype=kind, output='sos'), x, axis=0)


def noise(t, lo, hi):
    return filt(RNG.standard_normal(len(t)), (lo, hi))


def envelope(t, attack, release):
    return fade(t, 0, attack) * fade(t, t[-1], t[-1] - release)


def unit(x):
    return x / (1e-9 + np.max(np.abs(x)))


def audio():
    return np.zeros((N, 2), np.float32)


def put(bus, beat, x, level=0, pan=0):
    start = round(beat * B * SR)
    size = min(len(x), N - start)
    if size < 1:
        return
    width = np.sqrt([1 - pan, 1 + pan]) * db(level)
    y = x[:size]
    bus[start:start+size] += (y if y.ndim == 2 else y[:, None]) * width


def bonk(size=1):
    t = clock(.48)
    f = 48.5 * size
    phase = TAU * (f*t + 2.13*(1-exp(-t/.022)) + .83*(1-exp(-t/.0033)))
    skin = sin(phase) + .26*sin(phase*1.99+.2)*exp(-t/.042)
    click = .62*noise(t, 2700, 9000)*exp(-t/.0031)
    tail = exp(-t/.179) * fade(t, .438, .215)
    return unit(np.tanh((skin*tail + click)*1.67) * envelope(t, .00075, .042))


def snare(kind):
    t = clock(.33)
    tuning = [178, 212, 228][kind]
    shell = sin(TAU*(tuning*t + .94*(1-exp(-t/.010)))) * exp(-t/.057)
    wire = noise(t, 1200, 13800) * exp(-t/[.067, .055, .044][kind])
    ring = sin(TAU*(tuning*1.61)*t+.19)*exp(-t/.04)
    return unit(np.tanh(1.67*(shell*.7 + wire*.91 + ring*.34)) * envelope(t, .0004, .04))


def clap():
    t = clock(.31)
    rattle = np.zeros_like(t)
    for tap, vol in [(0, .7), (.009, .91), (.018, .83), (.028, 1.15)]:
        rattle += vol * exp(-np.maximum(0, t-tap)/.0056) * (t >= tap)
    rattle += .48*exp(-t/.111)
    return unit(noise(t, 890, 6900) * rattle * envelope(t, .0008, .08))


def hat(duration, pitch):
    t = clock(duration)
    # Inharmonic FM pairs give an alloy attack above the air of the open hat.
    metal = sum(sin(TAU*a*pitch*t + 2.3*sin(TAU*b*pitch*t))
                for a, b in [(5517, 3091), (6323, 714), (8027, 1131), (9622, 2213)])
    x = noise(t, 6200, 15800) + .15*filt(metal, (5700, 15120))
    return unit(x * exp(-3.9*t/duration) * envelope(t, .00072, .17*duration))


def knock(f):
    t = clock(.14)
    p = TAU*(t*f+.56*(1-exp(-t/.0035)))
    return unit((sin(p) + .44*sin(2.47*p) + noise(t, 1000, 6700)*exp(-t/.01))
                * exp(-t/.026) * envelope(t, .0009, .02))


def drums(bus, duck):
    kicks = [bonk(), bonk(1.17)]
    snares = [snare(k) for k in range(3)]
    slap = clap()

    def kick(beat, level=0, small=False):
        put(bus, beat, kicks[small], level)
        t = clock(.29)
        i = round(beat*B*SR)
        duck[i:i+len(t)] = np.minimum(duck[i:i+len(t)], .18+.82*fade(t, .022, .247))

    def hit(beat, kind=0, level=-3):
        put(bus, beat, snares[kind], level)
        put(bus, beat+.011, slap, level-1.9, .12)
        put(bus, beat+.029, slap, level-5.5, -.27)

    # A swung break in the confectionery, with little wooden backbeats.
    for beat in [0, 4, 5.77, 7.29, 8, 8.79, 10, 10.56, 12, 13.55, 14.28,
                 16, 17.54, 18, 19.28, 20, 21, 22]:
        kick(beat, -4.3 if beat < 8 else (-2 if beat % 1 else -.7))
    for beat in [5, 7, 9, 11, 13, 15, 17, 19]:
        hit(beat+.017, 0, -5.5 if beat < 8 else -3.6)
    for beat in [6.31, 8.55, 9.82, 11.51, 12.26, 13.77, 14.56, 16.28, 17.75, 18.53]:
        put(bus, beat, knock(368 if beat % 1 < .5 else 587), -16, .45*sin(beat))
    for j in range(64):
        if j in [11, 12, 13, 14, 25, 26, 27, 45, 46, 47]:
            continue
        beat = 4 + j*.25 + (j % 2)*.037
        length = .23 if j % 8 == 6 else .071
        level = [-17, -25, -15, -22][j % 4] + RNG.uniform(-1.8, 1.9)
        put(bus, beat, hat(length, RNG.uniform(.934, 1.07)), level, .42*sin(j*1.57))
    for at, span, count in [(6.75, 1, 6), (10.25, .75, 6), (15.25, .75, 9), (19, 1, 8)]:
        for j in range(count):
            put(bus, at+span*j/count, hat(.043, .75+.5*j/count), -23+8*j/count, .55-j/count)
    for j in range(22):
        p = 20+j/4 if j < 8 else 22+(j-8)/8
        put(bus, p, snares[1 if j < 14 else 2], -18+j*.59, .29*sin(j*2))

    # Main stage. The sub clears before each kick, and hats lift the offbeats.
    for k in range(16):
        beat = 24+k
        kick(beat)
        if k % 2:
            hit(beat+.004, 1, -4.1)
        put(bus, beat+.5, hat(.29 if k%4 != 3 else .17, 1), -13.1, .2)
        put(bus, beat+.26, hat(.067, .92), -20, -.55)
        put(bus, beat+.77, hat(.06, 1.09), -22.3, .52)
        if k % 4 == 2:
            put(bus, beat+.751, knock(684), -13.2, -.36)
        if k % 4 == 3:
            put(bus, beat+.692, snares[2], -15.1, .45)
    # A 4:3 change in pulse for the final two breakbeat bars and the short fill.
    for k in [0, 1.75, 2.5, 4, 4.75, 6.5, 8, 9.5]:
        kick(40+.75*k, -1 if k % 4 == 0 else -2.6, True)
    for k in [1, 3, 5, 7, 9]:
        hit(40+.75*k, 2)
    for k in [1.75, 2.25, 3.5, 5.25, 5.75, 6.25, 7.5, 8.75, 9.25, 9.75]:
        put(bus, 40+.75*k, snares[0], -13.9, .43*sin(k*2))
    for k in range(40):
        put(bus, 40+.1875*k, hat(.135 if k%4==2 else .051, .95+.12*sin(k)),
            [-16, -20, -14, -20][k%4], .52*sin(k*1.57))


# The electric piano uses a struck tine, a beating pickup and a short key click.
@functools.lru_cache(maxsize=160)
def tine(note, span, intensity):
    t = clock(span*B+.39)
    p = TAU*hz(note)*t
    strike = (.39+.81*intensity)*exp(-t/.205)
    tone = sin(p + strike*sin(2.01*p) + .14*sin(3.99*p+.7))
    tone += .268*sin(2.001*p+1.16)*exp(-t/.37)
    tone += .168*sin(p*1.0038+.8)
    tine = sin(4.96*p+2*sin(.506*p))*exp(-t/.069)
    key = .31*noise(t, 860, 4970)*exp(-t/.007)
    y = (tone + .27*tine + key) * exp(-t/1.63) * envelope(t, .003, .397)
    return np.tanh(y*1.05)


def pad(notes, span):
    t = clock(span*B+.8)
    out = np.zeros((len(t), 2))
    for j, note in enumerate(notes):
        for side in range(2):
            slow = sin(TAU*(.19+j*.029)*t + j*19 + side*1.7)
            p = TAU*hz(note)*t*(1+(2*side-1)*.00185)+.296*slow+j*1.4
            out[:, side] += sin(p+.28*sin(2*p))+.34*sin(2.003*p)+.14*sin(3.01*p+.32)
    return out/np.sqrt(len(notes)) * envelope(t, .38, .94)[:, None]


def low(note, span, dest=None, edge=.22):
    t = clock(span*B+.029)
    f = hz(note)
    target = f if dest is None else hz(dest)
    slide = fade(t, span*B-.132, span*B+.002)
    sweep = 1+.65*exp(-t/.009)
    phase = TAU*np.cumsum((f+(target-f)*slide)*sweep)/SR
    body = sin(phase) + .28*sin(phase*2+.3) + edge*sin(phase*3+.36)
    growl = sin(2*phase + .56*sin(phase*2.97) + .19*sin(t*41))
    return np.tanh(body*1.55 + growl*edge*.59) * exp(-t/2.22) * envelope(t,.0037,.047)


def brass(note, span):
    t = clock(span*B+.14)
    y = np.zeros((len(t),2))
    # Shaped harmonic bank. The upper partials disappear ahead of the tail.
    for j, detune in enumerate([-.0094, -.003, 0, .0034, .0092]):
        f = hz(note)*(1+detune)
        p = TAU*f*(t+.00044*(1-exp(-t/.011)))+j*.18
        layer = np.zeros_like(t)
        for k in range(1, min(13, int(15700 / f))):
            layer += sin(k*p)*exp(-t*k*1.91)/k
        y += layer[:, None] * np.sqrt([1-(j-2)*.4,1+(j-2)*.4])
    return np.tanh(y*.36) * envelope(t,.005,.143)[:,None]


def lead(note, span, fall=0):
    t = clock(span*B+.20)
    phrase = exp(-t/.235)
    f = hz(note)*(1 + .004*sin(TAU*5.08*t)*fade(t, .085,.19) + fall*exp(-t/.028))
    p = TAU*np.cumsum(f)/SR
    voice = sin(p+(.34+.94*phrase)*sin(2.0*p+.07))
    voice += .42*sin(2*p+.21*sin(3*p+.4)) + .15*sin(3*p+1.1)
    return np.tanh(voice*.99)*exp(-t/.79)*envelope(t,.006,.204)


def instruments(keys, bass, top):
    gm = [55, 58, 62, 65, 69]
    eb = [51, 58, 62, 65, 69]
    cm = [51, 55, 58, 62, 67]
    fs = [53, 58, 63, 67, 74]
    alt = [54, 60, 63, 66, 69]
    bb = [53, 57, 60, 62, 70]
    chords = [gm, eb, cm, fs, bb, eb]
    for i, notes in enumerate(chords):
        pos = 4*i
        put(keys, pos, pad(notes, 4), -24.2 if i < 4 else -20.7)
        shapes = [(0, 3.72)] if i<2 else [(0, 1.15), (1.59, .78), (3.27, .4)]
        for offset, length in shapes:
            if i in (3,5) and offset>2:
                continue
            for j, note in enumerate(notes):
                put(keys, pos+offset+.023*j, tine(note,length,.68),
                    -20.1 if offset==0 else -23.2, (j-2)*.28)
    for pos in [15.12, 23.02]:
        for j,note in enumerate(alt):
            put(keys, pos+.015*j, tine(note,.59,.71), -23.5, (2-j)*.28)
    for pos, note, span, dest in [(0,31,2.9,None),(3.51,34,.45,None),(4,27,1.52,None),
            (5.77,39,.49,None),(6.53,27,.98,31),(8,36,1.58,None),(10,36,.41,None),
            (10.56,34,.68,31),(11.49,36,.39,None),(12,29,1.25,None),(13.54,41,.47,29),
            (14.28,29,.64,None),(15,38,.87,26),(16,38,1.35,None),(17.54,34,.36,None),
            (18,38,1.17,None),(19.29,31,.63,27),(20,27,1.95,None),(22,29,.86,None),
            (23,38,.63,50)]:
        put(bass,pos,low(note,span,dest),-7.3 if pos>=8 else -9.6)
    # The little pickup returns with a brighter answer over the main-stage bass.
    motif = [(2.72,74,.38),(3.28,69,.49),(4.21,67,1.12),
             (6.56,65,.29),(7.05,62,.56),(8.36,67,.32),(8.85,70,.63),
             (9.75,74,.38),(10.42,79,.86),(12.58,75,.37),(13.04,74,.68),
             (14.24,70,.48),(15.3,69,.31)]
    for i,(pos,note,length) in enumerate(motif):
        put(top,pos,lead(note,length,-.066 if i%3==0 else 0),-16.5,.17*sin(i))
    for i,(pos,note) in enumerate([(16.53,74),(17.19,72),(17.87,69),(18.39,67),
                 (19.21,65),(19.78,69),(20.5,70),(21.25,74),(22,79),(22.48,81),(23,78)]):
        put(top,pos,brass(note,.30 if i>7 else .43),-16.2+i*.28)
    for bar,(notes, root) in enumerate([(gm,31),(eb,27),(gm,31),(cm,36)]):
        pos=24+4*bar
        for i in range(4):
            at = pos+i
            pitch = root+12 if i==3 and bar%2 else root
            put(bass,at+.195,low(pitch,.76,edge=.29),-6.4)
            if i%2==0:
                put(bass,at+.809,low(root+12,.165),-14.7)
        put(keys,pos,pad(notes,3.72),-25.4)
        for at,dur in [(.48,.33),(1.56,.39),(2.25,.24),(3.45,.31)]:
            for j,note in enumerate(notes[1:]):
                put(keys,pos+at+j*.006,brass(note,dur),-20.8,(j-1.5)*.2)
    for i,(at,note,dur) in enumerate([
            (24.02,74,.81),(25.22,81,.27),(25.75,77,.51),(26.51,74,.67),
            (27.52,70,.35),(28.02,69,.59),(29.26,70,.33),(29.79,74,.4),
            (30.56,79,1.03),(32.02,74,.64),(33.24,81,.22),(33.75,82,.55),
            (34.51,77,.38),(35.27,74,.39),(36.02,75,.94),(37.29,74,.36),
            (37.81,70,.4),(38.57,67,.53),(39.37,62,.31)]):
        put(top,at,brass(note,dur),-10.4,.08*sin(i))
        put(top,at+.008,lead(note-12,dur,.037),-13.7)
    for at,note,span,dest in [(40,31,1.66,43),(41.94,31,.8,None),(42.79,36,.23,34),
                (43,34,.53,None),(43.69,34,1.17,29),(45,29,.57,None),(46,27,1.44,39)]:
        put(bass,at,low(note,span,dest,.41),-6.3)
        put(keys,at,brass(note+12,span),-14,.11)
    for pos,note in [(40.56,77),(40.96,75),(41.5,70),(43,74),(44.16,69),(45.05,65),(46,62)]:
        put(top,pos,lead(note,.61,.077),-11.8)
    # Open voicings now leave the central speech band mostly empty. The reply
    # notes sit in the spaces between narration lines.
    progression=[(48,27,eb),(54,31,gm),(58,36,cm),(62,29,fs),(67,31,gm),
                 (71,27,eb),(76,36,cm),(80,29,fs),(84.5,34,bb)]
    for i,(at,note,notes) in enumerate(progression):
        duration = (progression[i+1][0] if i+1<len(progression) else 89.5)-at
        put(keys,at,pad(notes,duration),-26)
        for j,pitch in enumerate(notes):
            put(keys,at+.091*j,tine(pitch,duration-.56,.19),-30.2,(j-2)*.34)
        put(bass,at,low(note,duration-.2,edge=.08),-23)
    for i,(at,note) in enumerate([(48.1,74),(54.75,69),(55.63,70),(56.49,74),
                    (64.33,72),(65.09,67),(70.34,65),(75.06,67),
                    (75.93,70),(76.64,74),(84.68,72),(85.5,69),(86.38,65)]):
        put(top,at,tine(note,1.3,.31),-25.7,.37*sin(i*2.1))


def turntable(bus):
    # A virtual stylus traverses a self-synthesized resonant groove. Varying the
    # sign of velocity reverses the sound. The short cuts mimic a crossfader.
    t = clock(.53)
    buzz = signal.sawtooth(TAU*(132*t + .16*sin(TAU*2.8*t)), .24)
    x = buzz+.16*RNG.standard_normal(len(t))
    groove = sum(filt(x, limits) for limits in [(460, 810), (1160, 1650), (2360, 3130)])
    groove = np.tanh(1.36*groove)
    for at, length, passes, gain in [(3.2,.76,2,-14.8),(7.4,.49,1,-15.4),
                                     (15.52,.43,1,-16.7),(39.42,.56,2,-14.3),
                                     (46.85,.98,1,-15.3)]:
        u = clock(length*B)
        q = u/(length*B)
        move = TAU*passes*(q+.039*sin(TAU*q))
        offset = .177+.116*sin(move-.86)
        cut = fade(np.abs(np.cos(move-.86)),.13,.42)
        y = np.interp(offset, t, groove) * cut * envelope(u,.012,.021)
        put(bus,at,unit(filt(y,(260,5670))),gain,-.12)
    u = clock(9.6)
    surface = .012*noise(u,180,5200)
    for _ in range(166):
        j = RNG.integers(0,len(u)-560)
        surface[j:j+480] += RNG.uniform(.012,.068)*RNG.standard_normal(480)*exp(-u[:480]*742)
    put(bus,0, surface*envelope(u,.015,3.4),-6.4)


def air(bus):
    for pos, duration, level in [(0,1.38,-16.7), (8,1,-15.9), (24,2.68,-10.4),
                                  (32,1.3,-13.8),(40,1.56,-13), (46,2.1,-15.8)]:
        t=clock(duration)
        for p in [-.81,.81]:
            splash = noise(t,3350,14900)*exp(-4.9*t/duration)
            put(bus,pos,unit(splash*envelope(t,.003,.12)),level,p)
    for at, span, level in [(6,1.93,-16.3), (16,7.72,-11.6), (36,3.88,-14.9), (44,2,-17.4)]:
        t = clock(span*B)
        u = t/t[-1]
        # Crossfade successively higher bands, accelerating into the downbeat.
        curve = u**1.74
        for p in [-.64,.64]:
            rush = (noise(t,350,2260)*(1-curve) + noise(t,2700,11300)*curve)*u**1.12
            sweep = sin(TAU*np.cumsum(117 * 2**(3*curve))/SR + .33*sin(TAU*277*t))
            put(bus,at,unit((rush+.14*sweep*curve)*envelope(t,.26,.05)),level,p)


def room(signal_in):
    out = np.zeros_like(signal_in)
    t = clock(1.62)
    for k in range(2):
        # Early scattering into a dark stereo plate.
        tail = noise(t,310,7350)*envelope(t,.037,.24)*exp(-t*4.9)
        tail *= .206/np.linalg.norm(tail)
        tail[round((.042+.007*k)*SR)] += .08
        out[:,k]=signal.oaconvolve(signal_in[:,k],tail.astype('f'))[:len(out)]
    return out


def score():
    rhythm,keys,bass,top,fx=[audio() for _ in range(5)]
    duck=np.ones(N,dtype='f')
    drums(rhythm,duck)
    instruments(keys,bass,top)
    turntable(fx)
    air(fx)
    # Alternating dotted eighth echoes, muted toward the cut.
    for i in range(1,4):
        n=round(.75*i*B*SR)
        echo=filt(top[:-n,::-1],(360,4200))
        keys[n:] += echo*(.26**i)
    verb=room(top*.82+keys*.66+rhythm*.41)
    # Pull down before the first downbeat. The impact starts clean at 11.25.
    gate=1-.97*fade(TIME,10.99,11.117)*fade(TIME,11.25,11.241)
    bass *= duck[:,None]
    chords=(keys+top+verb)*(duck*.41+.59)[:,None]
    x=(rhythm+fx+bass+chords)*gate[:,None]
    x=filt(x,29,'highpass')
    x=1.12*np.tanh(x*.86)
    x*=fade(TIME,41.99,40.024)[:,None]
    return x


def ffpcm(x, *args):
    return subprocess.run(['ffmpeg','-nostdin','-hide_banner','-y','-f','f32le',
                           '-ar',str(SR),'-ac','2','-i','pipe:0',*args],
                          input=x.astype('<f4').tobytes(), stderr=subprocess.PIPE,
                          check=True).stderr.decode()


def measure(x):
    summary = ffpcm(x,'-af','ebur128=peak=true','-f','null','-').split('Summary:')[-1]
    return tuple(float(re.search(label+r':\s+(-?[0-9.]+)',summary)[1]) for label in ('I','Peak'))


def master(x, target):
    peak=np.zeros(len(x))
    for channel in x.T:
        interp=signal.resample_poly(channel,4,1,window=('kaiser',9))
        peak=np.maximum(peak,np.max(np.abs(interp.reshape(-1,4)),axis=1))
    peak=ndimage.maximum_filter1d(peak,1201,origin=264)
    # Dual-channel linked, smooth 5 ms look-ahead.
    scale=db(target-measure(x)[0])
    for _ in range(3):
        cut=np.minimum(1,db(-1.8)/(peak*scale+1e-12))
        cut=ndimage.uniform_filter1d(ndimage.uniform_filter1d(cut,239),239)
        y=x*(scale*cut[:,None])
        loudness, truepeak=measure(y)
        if abs(loudness-target)<.14 and truepeak <= -1.5:
            print('Master',loudness,'LUFS',truepeak,'dBTP',flush=True)
            return y
        scale*=db(target-loudness)
    raise ValueError('Unverified loudness or true peak')


def read(file, length):
    data=subprocess.check_output(['ffmpeg','-v','error','-i',str(file),'-ac','2','-ar',
                                  str(SR),'-f','f32le','-'])
    y=np.frombuffer(data,'<f4').reshape(-1,2)
    if len(y)!=round(length*SR):
        raise ValueError(f'{file} must be {length} seconds')
    return y


def combine(music, effects, narration):
    # The paired downbeats and the short foil transients should remain audible
    # around the score. The river scene has its own natural dialogue dynamics.
    front=read(effects,22.5)
    outro=read(narration,19.5)
    t=TIME[:len(front)]
    m=music.copy()
    fx_level=np.interp(t,[0,3.6,5.6,9.25,10.69,11.25,18.74,21.55,22.5],
                         [-2,-2.4,-2.3,-2,-5,-6,-6.2,-5.1,-4.8])
    music_level=np.interp(TIME,[0,3.65,5.6,9.3,10.82,11.25,21.95,22.5,23,41.2],
                             [-3,-3,-2.7,-2,-1.5,-.6,-.5,-2,-3,-3])
    m*=db(music_level)[:,None]
    m[:len(t)]+=front*db(fx_level)[:,None]
    m[len(t):]+=outro
    return master(m,-15)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('music',type=Path)
    p.add_argument('--mix',nargs=3,type=Path,metavar=('EFFECTS','NARRATION','OUTPUT'))
    args=p.parse_args()
    music=master(score(),-15.8)
    ffpcm(music,'-c:a','pcm_s24le',str(args.music))
    if args.mix:
        effects,narration,output=args.mix
        fx=combine(music,effects,narration)
        ffpcm(fx,'-c:a','pcm_s24le',str(output))


if __name__=='__main__':
    main()
