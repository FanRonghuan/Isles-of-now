import argparse, io, subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile

sr=32000
n=sr*48
t=np.arange(n)/sr
rng=np.random.default_rng(479365)
def band(lo,hi):
    raw=rng.normal(size=n)
    filt=signal.butter(2,(lo,hi),'bandpass',fs=sr,output='sos')
    y=signal.sosfilt(filt,np.r_[raw[-sr:],raw])[sr:]
    return y/np.std(y)
def cyc(center,width):
    d=((t-center+24)%48)-24
    return np.exp(-.5*(d/width)**2)
def stereo(y,pan=0):
    return np.stack([y*np.sqrt(1-pan),y*np.sqrt(1+pan)],axis=-1)
# Soft room tone, low swirls of pouring, and just two quiet ceramic taps.
phase=t/48*2*np.pi
pour=sum(cyc(at,w)*g for at,w,g in [(1.2,.63,1),(13.1,1.18,.72),(26.8,.94,.85),(40.9,.90,.77)])
bed=stereo(band(85,490)*(.014+.003*np.sin(phase*5))+.005*band(520,1300))
bed+=stereo((band(220,1100)*.024+band(1280,3100)*.0034)*pour,.31*np.sin(phase*3+.4))
def place(target,x,start):
    target[(np.arange(len(x))+round(start*sr))%n]+=x
for at,pan in [(10.8,-.26),(36.4,.3)]:
    q=np.arange(round(.41*sr))/sr
    tone=(np.sin(2*np.pi*674*q)+.38*np.sin(2*np.pi*1430*q)+.13*np.sin(2*np.pi*2032*q))*np.exp(-q/.073)*(-np.expm1(-q/.008))
    place(bed,stereo(tone*.018,pan),at)
def felt(note,vol):
    q=np.arange(round(3.65*sr))/sr
    f=440*2**((note-69)/12)
    wave=np.zeros_like(q)
    for j,power in enumerate((1.,.42,.23,.105,.064,.027,.017),1):
        hz=f*j*np.sqrt(1+.00023*j*j)
        wave+=power*(.7*np.sin(2*np.pi*hz*q)+.3*np.sin(2*np.pi*hz*1.0018*q+.22))*np.exp(-q*(1.03+.32*j))
    return wave*(-np.expm1(-q/.017))*np.clip((3.65-q)/.53,0,1)*vol
keys=np.zeros_like(bed)
for at,note,vel,pan in [(1.08,57,.039,-.18),(1.36,64,.035,.08),(2.04,67,.03,.16),(5.18,62,.037,-.12),
                        (6.04,69,.035,.14),(8.38,71,.033,.18),(11.63,55,.041,-.23),(12.18,62,.035,.07),
                        (15.35,65,.033,-.1),(18.98,60,.040,-.17),(19.33,67,.031,.12),(20.07,72,.026,.17),
                        (24.0,57,.04,-.22),(24.7,64,.035,.12),(27.92,67,.035,.19),(30.85,62,.039,-.18),
                        (31.2,69,.032,.11),(34.36,65,.031,.16),(37.45,55,.039,-.15),(38.18,62,.030,.13),
                        (41.64,67,.036,.19),(44.0,64,.036,-.23),(46.09,69,.031,.13)]:
    place(keys,stereo(felt(note,vel),pan),at)
keys=signal.sosfilt(signal.butter(1,2500,'lowpass',fs=sr,output='sos'),np.vstack((keys[-sr:],keys)),axis=0)[sr:]
mix=bed+keys+.18*np.roll(keys[:,::-1],int(.058*sr),axis=0)+.12*np.roll(keys[:,::-1],int(.15*sr),axis=0)
mix=.25*np.tanh(1.82*mix/.25)
ap=argparse.ArgumentParser();ap.add_argument('out');a=ap.parse_args()
b=io.BytesIO();wavfile.write(b,sr,(mix*32767).astype(np.int16))
subprocess.run(['ffmpeg','-v','error','-y','-f','wav','-i','-','-metadata','title=片刻岛 · 咖啡漩涡','-codec:a','libmp3lame','-b:a','96k',a.out],input=b.getvalue(),check=True)
print('48s stereo; peak',float(np.max(np.abs(mix))))
