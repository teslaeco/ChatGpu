"""Synthesize the +USERS trailer's 24-second stereo effects track.

Usage: python3 trailer_sound.py output.wav
Requires NumPy and SciPy. All sources are generated here; no input recordings.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d

SR = 48_000
DURATION = 24
N = DURATION * SR
TAU = 2 * np.pi
rng = np.random.default_rng(0x5573657273)
pick = rng.uniform
mix = np.zeros((2, N))
send = np.zeros(N)


def time(length):
    return np.arange(round(SR * length)) / SR


def unit(x):
    return x / (np.mean(x*x)**.5 + 1e-12)


def band(n, lo, hi):
    # Pre-roll makes even short low-frequency events start at full bandwidth.
    pre = int(min(.2, 2/lo)*SR)
    sos = signal.butter(2, [lo, hi], 'bandpass', output='sos', fs=SR)
    return unit(signal.sosfilt(sos, rng.normal(size=n + pre))[pre:])


def gust(t, rate):
    return np.interp(t*rate, np.arange(int(t[-1]*rate)+2),
                     rng.normal(size=int(t[-1]*rate)+2))


def fade(x):
    f = np.clip(x, 0, 1)
    return f*f*(3-2*f)


def shape(t, rise, fall):
    return fade(t/rise) * fade((t[-1]-t)/fall)


def decay(t, length, rise=.0009):
    return shape(t, rise, min(.018, t[-1]*.2))*np.exp(-t/length)


def place(at, x, level, pan=0, room=.15):
    """Equal-power pan and interaural delay; wet send bypasses the pan."""
    start = round(at*SR)
    n = min(len(x), N-start)
    if n <= 0:
        return
    y = level*x[:n]
    if room:
        send[start:start+n] += y*room
    if np.isscalar(pan):
        delay = int(abs(pan)*25)
        a = (1+pan)*np.pi/4
        for c, d, g in [(0, delay if pan>0 else 0, np.cos(a)),
                        (1, delay if pan<0 else 0, np.sin(a))]:
            m = min(n, N-start-d)
            if m>0:
                mix[c, start+d:start+d+m] += g*y[:m]
    else:
        p = np.clip(pan[:n], -.99, .99)
        a = (1+p)*np.pi/4
        mix[0, start:start+n] += np.cos(a)*y
        mix[1, start:start+n] += np.sin(a)*y


def wash(at, length, rise, fall, level, lo, hi, pan=0, spread=.65, rate=4, room=.1):
    t = time(length)
    env = shape(t, rise, fall) * np.clip(1+.22*gust(t, rate)+.13*gust(t, 7*rate), .15, 2)
    for side in (-1, 1):
        texture = band(len(t), lo, hi)
        place(at, texture*env, level*.71, np.clip(pan+side*spread, -.96, .96), room)


def formant(at, length, level, f0, f1, width, pan, env=None):
    """Blowing air through a moving aperture, using quadrature-filtered noise."""
    t = time(length)
    fc = np.exp(np.interp(t, [0, length], np.log([f0, f1]))) * (1+.05*gust(t, 7))
    angle = TAU*np.cumsum(fc)/SR
    a, b = [band(len(t), 4, width) for _ in range(2)]
    if env is None:
        env = shape(t, .65*length, .38*length)
    place(at, (a*np.sin(angle)+b*np.cos(angle))*env, level, pan, .35)


def fly(at, length, level, direction, start=580, end=135):
    t = time(length)
    arc = np.tanh((t/length-.51)*5)
    env = shape(t, .19*length, .24*length) * (1-.87*arc*arc)
    formant(at, length, level, start, end, 90, direction*arc, env)
    place(at, band(len(t), 750, 4400)*env, level*.27, direction*arc, .32)


def pulse(at, level, start, end, length, pan=0, room=.33):
    # Resonant pressure transient, with short exponential pitch fall.
    t = time(length*5)
    dt = length*.28
    phase = TAU*(t*end + (start-end)*dt*(1-np.exp(-t/dt)))
    body = np.sin(phase) + .22*np.sin(phase*2.013 + .4)
    place(at, np.tanh(1.3*body)*decay(t, length, .0025), level, pan, room)


def burst(at, level, length, lo, hi, pan=0, room=.3, rise=.001):
    t = time(length*5)
    y = band(len(t), lo, hi) * decay(t, length, rise)
    place(at, y, level, pan, room)


def water(at, length, level, amount, start_pan, end_pan):
    """Individual air cavities have short rising resonances as they collapse."""
    for _ in range(amount):
        p = pick(0, 1)
        f = np.exp(pick(np.log(330), np.log(2950)))
        life = pick(.006, .026)*(750/f)**.38
        t = time(life*4.6)
        speed = pick(.055, .29)
        phase = TAU*f*t*(1+speed*t/(life*2))
        y = np.sin(phase) + .32*np.sin(1.994*phase)
        amp = level*pick(.1, 1.0)*(1000/f)**.54
        pan = np.clip(start_pan+p*(end_pan-start_pan)+pick(-.3,.3), -.93, .93)
        place(at+length*p, y*decay(t, life, .0016), amp, pan, .1)


def short_sparks(at, length, level, count):
    for _ in range(count):
        f = pick(500, 6600)
        life = pick(.0008, .004)
        t = time(life*6)
        pop = .5*rng.normal(size=len(t)) + np.sin(TAU*f*t*np.exp(-t/life*.18))
        amp = level*pick(.05, 1)**2*(1900/f)**.32
        place(at+length*pick(0, 1), pop*decay(t, life, .00012), amp, pick(-.92,.92), .11)


def metal(at, level, pan, scale=1):
    # Inharmonic bending modes and a very short dry contact.
    t = time(.28)
    out = np.zeros(len(t))
    for hz, gain in [(886,.8), (1577,.65), (2981,.43), (4166,.28), (6386,.13)]:
        f = hz * scale * pick(.955, 1.044)
        out += np.sin(TAU*f*t) * gain * decay(t, pick(.022,.068)*(1200/f)**.4)
    place(at, out, level, pan, .55)
    burst(at, level*.89, .009, 480, 4400, pan, .35)


def ocean_and_clouds():
    wash(0, 6.36, .52, 2.3, .065, 58, 228)
    wash(0, 5.53, .95, 2.1, .036, 330, 1350)
    for at, pan in ((.08,-.45), (1.7,.36), (2.65,.14)):
        wash(at, 2.35, .91, 1.46, .034, 590, 3150, pan, .49)
        wash(at+.33, 1.83, .67, 1.3, .019, 3050, 10900, pan, .51, 13)
        water(at+.7, 1.16, .021, 100, pan-.21, pan+.22)
    fly(1.28, 2.62, .062, 1, 260, 80)
    fly(2.57, 1.33, .087, -1)
    wash(3.17, 3.22, .8, .65, .116, 47, 181)
    formant(3.8, 1.67, .051, 440, 136, 59, -.24)
    for s in [-1,1]:
        formant(4.45, 1.98, .063, 88, 480, 38, .59*s)
    wash(4.2, 2.17, 1.94, .085, .164, 95, 1140)
    wash(5.1, 1.25, 1.12, .08, .094, 1190, 7800)
    short_sparks(4.41, 1.33, .029, 44)
    for at in (4.8,5.43,5.88):
        burst(at, .062, .082, 100, 660, pick(-.7,.7), .6)
    pulse(6.34, .42, 129, 57, .089)
    burst(6.345, .29, .05, 400, 2320, .05)


def lightning_and_flames():
    for offset, level, pan in ((0,1,0),(.045,.51,-.46),(.129,.57,.47),(.233,.45,-.21),
                               (.38,.26,.73),(.52,.23,-.61),(.77,.18,.27),(.9,.13,-.41)):
        at = 6.55 + offset
        burst(at, .83*level, .017, 1190, 9700, pan, .71, .00016)
        burst(at, .59*level, .045, 330, 1680, pan, .62)
        pulse(at, .83*level, 360, 75, .035, pan)
        short_sparks(at, .082, .23*level, 22)
    pulse(6.594, .88, 119, 37, .43, 0, .74)
    burst(6.61, .71, .57, 36, 179, 0, .84, .016)
    for lag in (.17,.39,.78,1.15):
        burst(6.58+lag,.26*np.exp(-lag), .46, 70, 343, pick(-.69,.69), .75, .063)
    # A large billowing flame with noisy, changing turbulence and dry sparks.
    for frequency, hi, level in [(45,125,.15),(127,460,.129),(436,1150,.069),
                                 (1253,3000,.034),(3620,8350,.021)]:
        wash(6.87, 5.01, .72, 1.23, level, frequency, hi, 0,.5,11)
    for _ in range(32):
        burst(pick(7.17,11.22),pick(.04,.145),pick(.05,.17),65,359,pick(-.72,.72),.22,.032)
    short_sparks(7.07, 4.34, .243, 390)
    for at, p in [(7.48,-.58),(7.94,.62),(8.42,.41),(8.74,-.22),(9.68,-.19),(10.48,.26)]:
        burst(at,.083,.015, 400, 4300,p)
        short_sparks(at,.14,.165,19)


def breaker():
    wash(9.49, 3.23, 1.4, .55, .23, 39, 174)
    wash(9.84, 2.91, 1.15, .51, .127, 132, 851)
    wash(10.06, 2.67, .87, .69, .094, 986, 3810)
    fly(10.01, 2.42, .131, 1)
    for i, at in enumerate([10.72,11.03,11.28,11.60,11.94,12.24]):
        p = -.69+.27*i
        burst(at, .3, .103, 64, 461, p,.54,.004)
        pulse(at+.009,.58,203,39,.135,p*.47)
        burst(at, .165, .105, 412, 2471, p,.39)
        burst(at+.034, .109, .121, 1389, 8873, p,.31,.014)
        water(at+.025, .38, .076, 154, p, p+.12)
        metal(at+.045, .095, p, pick(.66,1.33))
    # Steam, then a pocket of quiet with just a few nearby beads.
    wash(10.86, 1.86, .66, .64, .054, 3500, 11_000, 0,.76,9)
    wash(12.22, 1.51, .29, .87, .025, 533, 2600, 0, .79)
    water(12.46, .84, .053, 39, -.55, .75)
    for at, p in [(12.72,-.47),(12.94,.47),(13.13,.08)]:
        water(at,.044,.098,6,p,p)


def spout():
    t = time(5.09)
    phase = TAU*(.48*t+.132*t*t)
    movement = np.sin(phase)
    env = shape(t,.91,.64)*(.63+.42*t/5.09)
    place(12.98, band(len(t),47,281)*env, .24, movement*.48,.27)
    for s in (-1,1):
        formant(12.98,5.09,.127,140,627,52,.91*s*movement,env*(1+.45*s*np.cos(phase)))
        mist = band(len(t),802,5190)*env*(.53+.39*s*np.sin(phase))
        place(12.98,mist,.125,.84*s*np.cos(phase),.18)
    wash(13.03,4.91,.87,.54,.151,71,429)
    wash(13.27,4.25,.72,1,.066,260,2050)
    water(13.21,1.96,.079,184,.48,-.47)
    for i, at in enumerate((13.44,14.29,15.1,15.84,16.42,16.93,17.32)):
        direction = 1 if i%2==0 else -1
        duration = .94-.099*i
        fly(at-.53*duration, duration,.168+.013*i,direction,860,209)
        metal(at, pick(.073,.151),direction*.29,pick(.44,1.19))
        metal(at+.061,pick(.04,.068),direction*.57,pick(.54,1.31))
    wash(16.33,1.43,1.26,.11,.153,62,649)
    formant(16.46,1.32,.102,329,1725,93,0,shape(time(1.32),1.18,.085))


def launch_and_titles():
    pulse(17.8,.96,226,49,.31)
    burst(17.802,.63,.084,177,980)
    burst(17.83,.235,.131,1366,6440,0,.49)
    wash(17.81,1.38,.14,.16,.35,39,205)
    wash(17.87,1.32,.12,.09,.201,253,1520)
    wash(17.91,1.28,.85,.075,.105,1550,8600)
    t=time(1.25)
    for s in (-1,1):
        formant(17.9,1.25,.158,176,1876,79,s*.71,shape(t,.95,.072))
    # Empty space separates the ascent from the next impact.
    pulse(19.55,.985,169,33,.51,0,.85)
    burst(19.556,.58,.392,31,144,0,.83,.008)
    burst(19.56,.404,.112,184,1310,-.07,.84,.003)
    burst(19.553,.315,.067,2150,8800,.13,.8,.0006)
    for s in (-1,1):
        fly(19.51,.83,.177,s,1540,117)
        formant(19.73,2.28,.069,698,188,63,.52*s)
        wash(19.68,3.79,.18,2.7,.048,95,669,0,.61)
    # Hard mechanical catches, brief arc contacts and a low final seal.
    for i, at in enumerate((20.35,20.55,20.73,20.99,21.13,21.31,21.43,21.56,21.75)):
        p = (-.64+.159*i) if i<8 else 0
        size = 1 if i<8 else 1.45
        fly(at-.148,.179,.056,-1 if i%2 else 1,251,997)
        metal(at,.097*size,p,pick(.61,1.27))
        pulse(at,.354*size,305,83,.064,p*.6)
        burst(at,.133,.025,290,1810,p,.5)
        short_sparks(at,.052,.121,13)
        # A spark walks across the contacts as the bevels light up.
        formant(at-.014,.102,.076,520,4700,271,p,decay(time(.102),.039,.019))
    pulse(21.758,.594,105,39,.269)
    burst(21.76,.172,.213,92,486,0,.81,.04)
    wash(21.71,2.21,.31,1.68,.019,1247,5721,0,.86)


def finish():
    # Different reflections for the two channels, sharing mono low-end energy.
    t=time(2.4)
    for c in range(2):
        ir = (band(len(t),138,4470)*np.exp(-t/.24) +
              band(len(t),51,683)*np.exp(-t/.41))*fade((t-.029)/.013)
        ir *= .47/np.linalg.norm(ir)
        for lag, g in ((.027,.15),(.063,.21),(.094,.14),(.171,.087)):
            ir[int((lag+pick(-.008,.008))*SR)] += g
        mix[c] += signal.oaconvolve(send,ir)[:N]
    pos = time(DURATION)
    mix[:] *= (1-fade((pos-19.068)/.082)*fade((19.544-pos)/.049))
    mix[:] = signal.sosfilt(signal.butter(3,31,fs=SR,btype='highpass',output='sos'),mix)
    side = (mix[0]-mix[1])*.5
    side = signal.sosfilt(signal.butter(2,125,fs=SR,output='sos'),side)
    mix[0] -= side
    mix[1] += side
    # Mild saturation and a linked feed-forward peak limiter with 4 ms of lookahead.
    mix[:] = np.tanh(mix*.392)
    peak = maximum_filter1d(abs(mix).max(axis=0),size=481)
    target = np.minimum(1,.725/(peak+1e-10))
    smoothing = signal.windows.hann(383)
    gain = signal.fftconvolve(target-1,smoothing/smoothing.sum(),mode='same')+1
    mix[:] *= gain*shape(pos,.06,.55)
    return mix.T


def main():
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    args=parser.parse_args()
    ocean_and_clouds()
    lightning_and_flames()
    breaker()
    spout()
    launch_and_titles()
    audio=finish()
    assert np.isfinite(audio).all() and audio.shape==(N,2)
    assert np.max(abs(audio))<.89
    # Triangular dither for 16-bit PCM delivery.
    pcm=np.rint(audio*32767+rng.uniform(-.5,.5,audio.shape)+rng.uniform(-.5,.5,audio.shape))
    wavfile.write(args.output,SR,pcm.astype('<i2'))


if __name__=='__main__':
    main()
