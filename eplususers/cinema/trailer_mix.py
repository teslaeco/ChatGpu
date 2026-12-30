"""Build the 24 s +USERS stereo master from effects and a timed mono narration.

Usage: python3 trailer_mix.py WORK [--fetch]
WORK/sfx.wav comes from trailer_sound.py. Provide WORK/voice.wav with the
narration at its final timecodes. See TRAILER-CREDITS.md for the field recordings.
Dependencies: Python 3, NumPy, SciPy, FFmpeg with ebur128.
"""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import re
import subprocess
from urllib.request import urlopen

import numpy as np
from scipy import signal, ndimage


SR = 48000
DURATION = 24
N = SR * DURATION
TIME = np.arange(N) / SR
BLANKET = ('https://raw.githubusercontent.com/rafaelmardojai/blanket/'
           '88127f234de8471d5593dc482e2f2fddf1981045/data/resources/sounds/')
WEATHER = ('https://raw.githubusercontent.com/t-affeldt/regional_weather/'
           'e1616762104d1fae38c9974d95d64592cb5d5561/sounds/')
FILES = {
    'wind':         'cfdc81be69cd5f434ebfeb708bdf094725f3052d76691f550ff0e10eee3e32d2',
    'fireplace':    'a6395379a32c2dc30dd870c4571ded4a5311435aacfe354b3a82a9b3ab98620b',
    'storm':        '7e2a9bee62273b1deb169b6f7a308b70ead6ae450d3f6c75b854a44e4bef7b5a',
    'waves':        '20e1aec7c7542f71645275871650881ea33bc92bd9816b243ea920bb1daa51a0',
    'stream':       'ce372c5db561168636647dd7d4aac39ef1785ae5d415ad0e589186ce1b7c5796',
    'weather_rain_heavy': 'dcc15aedd123ce3240ceecaf58b347594b464e0a2788b7921e65a549f4fe77cd',
    'weather_hail': '1a05bd0d8e329badd20f47c3ebd1739ff63cf571c739f561c3242a9dbf81c1a7',
    'weather_wind': '9993eac8378fbc59f13c10aa231e917b71da5f8630e3c9cb4aa6ce074c6a98f3',
}


def prepare(folder, fetch):
    for key, digest in FILES.items():
        path = folder / (key + '.ogg')
        if fetch and not path.exists():
            folder.mkdir(exist_ok=True)
            base = WEATHER if key.startswith('weather_') else BLANKET
            with urlopen(base + path.name, timeout=40) as response:
                data = response.read(8 * 1024 * 1024)
            if sha256(data).hexdigest() != digest:
                raise ValueError(f'Unexpected audio download: {path.name}')
            path.write_bytes(data)
        if sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f'Unexpected recording: {path}')


def decode(path, channels, length=DURATION, seek=0, rate=1):
    args = ['ffmpeg', '-nostdin', '-v', 'error', '-ss', str(seek), '-i', str(path)]
    if rate != 1:
        args += ['-af', f'asetrate={round(44100 * rate)}']
    args += ['-ar', str(SR), '-ac', str(channels), '-t', str(length+.08), '-f', 'f32le', '-']
    samples = np.frombuffer(subprocess.check_output(args), '<f4').reshape(-1, channels)
    if len(samples) < round(length * SR):
        raise ValueError(f'Insufficient samples in {path}')
    return samples[:round(length * SR)].astype(float)


def gain(db):
    return 10 ** (db / 20)


def smooth(t):
    u = np.clip(t, 0, 1)
    return u * u * (3 - 2*u)


def filt(samples, edge, kind):
    sos = signal.butter(2, edge, btype=kind, fs=SR, output='sos')
    return signal.sosfiltfilt(sos, samples, axis=0)


def effects(work):
    # Retain the letter impacts and sub-bass of the original, leaving headroom for
    # the close recordings. No music or tonal bed. The vacuum cut stays silent.
    bed = decode(work / 'sfx.wav', 2)
    faders = [(0,-3), (4,-5), (6.2,-4), (6.5,-7), (7.7,-7), (8.4,-5),
              (11,-5), (12.3,-6), (13.2,-5), (17.2,-4), (17.8,-2),
              (19,-2), (19.55,-5), (20.35,-2), (24,-2)]
    bed *= gain(np.interp(TIME, *zip(*faders)))[:, None]

    def cue(key, at, seek, duration, level, rise, fall, rate=1, pan=0):
        src = decode(work / 'field' / (key + '.ogg'), 2, duration, seek, rate)
        t = np.arange(len(src))/SR
        env = smooth(t/rise) * smooth((duration-t)/fall)
        azimuth = np.asarray(pan)
        if azimuth.ndim:
            azimuth = np.interp(t, np.linspace(0, duration, len(pan)), pan)
        # An equal-power balance sweep keeps the original stereo image intact.
        stereo = np.sqrt(1 + azimuth[..., None] * np.array([-1, 1]))
        start = round(at*SR)
        bed[start:start+len(src)] += src * stereo * (env*gain(level))[:, None]

    # Surf approaching, paired clouds and a pocket of rain over the viewer.
    cue('waves', 0, 91.9, 4.9, -3, .31, 2.25, .78, -.19)
    cue('wind', 0, .3, 6.35, 3, 1.1, .58, .86, [-.65,-.3,.22,.1])
    cue('weather_wind', 1.45, 50.15, 4.88, -9, 1.48, .34, .72, [.8,.28,-.45,0])
    cue('weather_rain_heavy', 3.25, .08, 3.52, 6, .72, .46)
    cue('weather_hail', 4.25, 13.5, 1.89, -10, .39, .17, 1.14, [.66,-.64])

    # First thunder transient at source 20.85 s meets the arc at 6.61 s.
    cue('storm', 6.27, 20.51, 4.08, 4, .26, 1.55)
    cue('fireplace', 6.88, 4.79, 4.25, 17, .55, 1.05, .83, [-.13,-.65,-.27])
    cue('fireplace', 7.14, 16.4, 4.72, 16, .61, .72, 1.08, [.12,.69,.46])

    # The rolling front starts left and breaks across the word. Near-field
    # bubbles survive a fraction longer than the surf under the submerged type.
    cue('waves', 9.62, 85.75, 3.59, 4, .8, .75, .69, [-.74,-.37,.2,.78])
    cue('waves', 10.78, 92.1, 2.56, 1, .47, .77, .84, [-.23,.67])
    cue('stream', 11.78, 97, 2.51, 15, .58, .76, .85, [.42,-.42])

    # Lift through the moving column. Two wind perspectives turn in opposite
    # directions at increasing speed, then clear for the space transition.
    t = np.linspace(0, 5.3, 300)
    orbit = .7*np.sin(2*np.pi*(.48*t+.132*t*t))
    cue('weather_wind', 12.75, 49.6, 5.3, -3, 1.26, .64, .63, orbit)
    cue('wind', 12.75, .74, 5.3, 3, 1.35, .39, 1.12, -orbit)
    cue('weather_rain_heavy', 13.35, .4, 4.25, 4, .72, .52, 1.21, .12)
    cue('storm', 17.43, 4.76, 1.66, 1, .31, .45, .65)
    bed = filt(bed, 34, 'highpass')
    # Centre the deep pressure wave for mono and small-speaker playback.
    side = filt((bed[:, 0] - bed[:, 1]) / 2, 132, 'lowpass')
    return bed - side[:, None] * [1, -1]


def narrate(bed, voice):
    # Broadband duck plus a deeper dynamic notch around speech. The offline
    # look-ahead catches leading consonants and holds across short syllable gaps.
    rms = np.sqrt(np.mean(voice.reshape(-1, 480)**2, axis=1))
    key = smooth((20*np.log10(rms+1e-8) + 50)/23)
    key = ndimage.maximum_filter1d(key, size=24, origin=5)
    key = ndimage.gaussian_filter1d(key, 4.5)
    duck = np.interp(TIME, .005 + np.arange(len(key))/100, key)[:, None]
    presence = filt(bed, (350, 5200), 'bandpass')
    bed = bed + presence * (gain(-5*duck) - 1)
    # Leave the narration in the centre, with low-mid warmth and a light
    # intelligibility lift. Its own recording already includes compression.
    voice = filt(voice, 66, 'highpass')
    voice += .11 * filt(voice, (1600, 3700), 'bandpass')
    return bed * gain(-6.8*duck) + voice * gain(-1.3)


def ffpcm(samples, *args):
    return subprocess.run(['ffmpeg','-nostdin','-hide_banner','-y','-f','f32le',
                           '-ar',str(SR),'-ac','2','-i','pipe:0',*args],
                          input=samples.astype('<f4').tobytes(),
                          stderr=subprocess.PIPE, check=True).stderr.decode()


def measure(samples):
    report = ffpcm(samples, '-af', 'ebur128=peak=true', '-f', 'null', '-').split('Summary:')[-1]
    return tuple(float(re.search(key + r':\s+(-?[0-9.]+)', report)[1]) for key in ('I', 'Peak'))


def master(samples):
    # Fourfold true-peak detector. Both channels use the same 6 ms look-ahead
    # gain so the stereo image does not wander during the flash or launch.
    peak = np.zeros(N)
    for channel in samples.T:
        up = signal.resample_poly(channel, 4, 1, window=('kaiser', 9))
        peak = np.maximum(peak, np.max(abs(up).reshape(-1,4), axis=1))
    peak = ndimage.maximum_filter1d(peak, 1441, origin=360)
    window = signal.windows.hann(577)
    level, ceiling = -15 - measure(samples)[0], -1.54
    for _ in range(4):
        attenuation = np.minimum(0, gain(ceiling-level)/(peak+1e-12)-1)
        envelope = signal.fftconvolve(attenuation, window/window.sum(), mode='same') + 1
        mix = samples*envelope[:, None]*gain(level)
        loudness, tp = measure(mix)
        print(f'Master {loudness} LUFS, {tp} dBTP')
        if abs(loudness+15) < .05 and tp <= -1.5:
            return mix
        level += -15-loudness
        ceiling -= max(tp+1.5, 0)
    raise ValueError('Check levels before delivery')


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('work', type=Path)
    parser.add_argument('--fetch', action='store_true', help='Download missing licensed field effects')
    args = parser.parse_args()
    work = args.work
    prepare(work / 'field', args.fetch)
    samples = narrate(effects(work), decode(work / 'voice.wav', 1))
    samples *= (smooth(TIME/.032)*smooth((DURATION-TIME)/.075))[:, None]
    mix = master(samples)
    ffpcm(mix, '-c:a', 'pcm_s24le', str(work / 'mix.wav'))


if __name__ == '__main__':
    main()
