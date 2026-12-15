"""Re-render the six original, seamless ambience + felt-piano loops.
Run: python tools/render_audio.py (requires NumPy, SciPy and FFmpeg).
No source samples, network requests, or third-party recordings are used.
"""
from pathlib import Path
import subprocess
import tempfile
import numpy as np
from scipy import signal
from scipy.io.wavfile import write

SR = 32000
OUT = Path(__file__).resolve().parents[1] / "audio"
PROFILES = {
    "meadow": (4.80, .036, [(48, 55, 60, 64, 67), (45, 52, 59, 60, 64), (41, 48, 57, 60, 64), (43, 50, 57, 59, 62)]),
    "coast":  (5.15, .041, [(50, 57, 62, 65, 69), (46, 53, 60, 62, 65), (48, 55, 60, 64, 67), (45, 52, 57, 60, 64)]),
    "pond":   (4.55, .025, [(53, 60, 64, 67, 69), (50, 57, 62, 65, 69), (46, 53, 60, 62, 65), (48, 55, 60, 62, 67)]),
    "wheat":  (4.65, .032, [(48, 55, 62, 64, 67), (43, 50, 59, 62, 67), (45, 52, 60, 64, 67), (41, 48, 57, 60, 67)]),
    "surf":   (4.45, .042, [(48, 55, 62, 64, 67), (50, 57, 62, 65, 69), (41, 48, 57, 60, 64), (43, 50, 57, 59, 64)]),
    "snow":   (5.25, .023, [(47, 54, 62, 66, 69), (43, 50, 57, 59, 66), (50, 57, 61, 64, 66), (45, 52, 57, 61, 64)]),
}

def wet_noise(rng, count, low, high):
    raw = rng.standard_normal(count)
    filt = signal.butter(2, (low, high), "bandpass", fs=SR, output="sos")
    # Start the filters with the previous copy's tail, so the loop has no reset transient.
    pink = signal.sosfilt(filt, np.r_[raw[-SR:], raw])[SR:]
    return pink / max(1e-6, np.std(pink))

def disperse(dst, start, note):
    ii = (np.arange(len(note)) + int(start * SR)) % len(dst)
    dst[ii] += note

def felt(note, velocity, rng):
    f = 440 * 2**((note-69)/12)
    t = np.arange(int(4.1*SR))/SR
    wave = np.zeros_like(t)
    for harmonic, strength in enumerate((1., .46, .29, .125, .091, .043, .024, .012), 1):
        stretch = np.sqrt(1+.00021*harmonic**2)
        partial = f*harmonic*stretch
        phase = rng.uniform(0, .25)
        strings = (.59*np.sin(2*np.pi*partial*t+phase)
                   +.26*np.sin(2*np.pi*partial*1.0014*t+.36+phase)
                   +.15*np.sin(2*np.pi*partial*.9986*t-.34+phase))
        tail = .63*np.exp(-t*(.65+harmonic*.27)) + .37*np.exp(-t*(2.3+harmonic*.62))
        wave += strength*strings*tail
    attack = -np.expm1(-t/.013)
    release = 1-np.clip((t-3.1)/.98, 0, 1)
    felt_tap = .017*rng.standard_normal(len(t))*np.exp(-t/.018)
    return (wave+felt_tap)*attack*release*velocity*.062

def ambience(key, t, rng, level):
    N = len(t)
    phi = 2*np.pi*t/(N/SR)
    breeze = (.83+.12*np.sin(5*phi+.55)+.11*np.cos(9*phi-.19))
    lo,hi = {"meadow":(65,820),"coast":(58,560),"pond":(110,770),"wheat":(125,950),"surf":(75,920),"snow":(47,420)}[key]
    low = wet_noise(rng,N,lo,hi)
    high = wet_noise(rng,N,760,2300)
    side = wet_noise(rng,N,100,1100)
    if key == "coast":
        envelope = .57+.36*(.5+.5*np.sin(8*phi+.55*np.sin(2*phi)))**1.65
        mid = low*envelope + high*(envelope-.51)*.34
    elif key == "surf":
        envelope = .52+.52*(.5+.5*np.cos(10*phi+.38*np.sin(3*phi)))**1.43
        mid = low*envelope + high*(envelope-.48)*.52
    elif key == "wheat":
        sweeps = (.5+.5*np.sin(11*phi+.42*np.cos(3*phi)))**2.
        mid = .66*low*breeze + high*(.09+.34*sweeps)
    elif key == "snow":
        mid = .63*low*breeze + .054*high + .095*wet_noise(rng,N,205,540)*(.5+.5*np.sin(4*phi))
    elif key == "pond":
        mid = .72*low*breeze + high*.13
        for i in range(16):
            start = rng.uniform(0,N/SR)
            lt = np.arange(int(.24*SR))/SR
            hz = rng.uniform(320,750)
            q = np.sin(2*np.pi*(hz*lt+33*lt**2))*np.exp(-lt/.051)*(-np.expm1(-lt/.008))
            disperse(mid,start,q*rng.uniform(.12,.33))
    else:
        soft_leaves = .14+.16*(.5+.5*np.cos(13*phi+.5*np.sin(3*phi)))**2
        mid = .75*low*breeze + high*soft_leaves
    return np.stack((mid+.205*side,mid-.205*side),axis=1)*level*.58

def render(key, profile, serial):
    bar,level,chords = profile
    total = int(12*bar*SR)
    t = np.arange(total)/SR
    rng = np.random.default_rng(6203+serial*263)
    keys = np.zeros((total,2),dtype=np.float64)
    riffs = [(0,2,3),(1,3,4),(0,2,4),(1,2,3),(0,3,4),(0,1,4)]
    for i in range(12):
        chord = chords[i%4]
        # Each theme has its own harmony, timing and variation, not a pitch-shifted copy.
        shape = riffs[(i+serial*2+i//4)%len(riffs)]
        timing = ((.32,.95,2.83,3.68),(.37,1.42,2.53,3.64),(.27,1.10,2.39,3.50))[serial%3]
        hits = [(timing[0],chord[shape[0]],.54),(timing[1],chord[shape[1]],.64),(timing[2],chord[shape[2]],.52)]
        if (i+serial)%3==1: hits.append((timing[3], chord[2], .37))
        for j,(when,pitch,weight) in enumerate(hits):
            hit = felt(pitch,weight*rng.uniform(.88,1.09),rng)
            pan = np.clip((pitch-61)*.007+(.06 if j%2 else -.04),-.18,.18)
            disperse(keys,i*bar+when+rng.uniform(-.045,.045),hit[:,None]*[1-pan,1+pan])
    room = keys*.0
    for tap,decay in ((.039,.145),(.071,.092),(.117,.085),(.191,.051),(.286,.037),(.483,.021)):
        room += np.roll(keys[:,::-1],round(tap*SR),axis=0)*decay
    mix = keys + room + ambience(key,t,rng,level)
    mix = signal.sosfilt(signal.butter(1,5900,fs=SR,output="sos"),np.vstack((mix[-SR:],mix)),axis=0)[SR:]
    mix *= .047/np.sqrt(np.mean(mix**2))
    mix = .23*np.tanh(mix/.23)
    return (np.clip(mix,-1,1)*32767).astype(np.int16)

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        temp=Path(d)/"mix.wav"
        for i,(key,profile) in enumerate(PROFILES.items()):
            mix=render(key,profile,i)
            write(temp,SR,mix)
            subprocess.run(["ffmpeg","-loglevel","error","-y","-i",str(temp),"-codec:a","libmp3lame","-b:a","80k",str(OUT/(key+".mp3"))],check=True)
            print(f"{key} {len(mix)/SR:.1f}s peak {abs(mix.astype(float)).max()/32767:.3f}",flush=True)
