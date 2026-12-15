from pathlib import Path
import subprocess, io
import numpy as np
from scipy import signal
from scipy.io import wavfile
import importlib.util
old=Path(__file__).resolve().with_name('render_audio.py')
spec=importlib.util.spec_from_file_location('instrument',old); inst=importlib.util.module_from_spec(spec);spec.loader.exec_module(inst)
sr=inst.SR
n=12*sr
t=np.arange(n)/sr
sin=np.sin
tau=2*np.pi

def event(center,width):
    return np.exp(-.5*((t-center)/width)**2)

def layer(buf,pan=0):
    pan=np.broadcast_to(pan,buf.shape)
    return np.stack([buf*np.sqrt(1-pan),buf*np.sqrt(1+pan)],axis=-1)

def noise(rng,a,b):
    y=signal.sosfilt(signal.butter(2,(a,b),'bandpass',fs=sr,output='sos'),rng.normal(size=n))
    return y/np.std(y)

def put(a,when,buf):
    i=int(when*sr)
    if i>=0 and i<len(a):
        m=min(len(a)-i,len(buf))
        a[i:i+m]+=buf[:m]

def meadow(r):
    broad=noise(r,105,490)*(.18+.52*event(1.2,1.05)+.26*event(7.2,1.65))
    leaves=noise(r,680,3500)*(.25*event(1.3,.96)+.115*event(4.0,.44)+.18*event(7.5,1.25)+.13*event(10.3,.58))
    mid=layer(broad*.76,-.35+.54*sin(tau*(t*.145-.14)))+layer(leaves,.54*np.tanh((t-1.4)*1.6))
    for i,at in enumerate([.75,1.31,1.65,2.18,6.32,6.9,7.12,7.47,8.07,9.91]):
        q=noise(r,900,4200)*event(at,r.uniform(.065,.24))
        mid+=layer(.08*q,r.uniform(-.65,.65))
    return mid

def coast(r):
    # Long, low, overlapped swells with the foam smeared into the distance.
    swell=.31+.63*event(2.32,1.65)+.60*event(8.16,1.78)
    floor=noise(r,33,154)
    rolling=noise(r,75,480)
    far=noise(r,300,960)*(.15*event(2.47,1.2)+.15*event(8.42,1.41))
    air=noise(r,180,500)*.07
    return layer((.42*floor+.47*rolling)*swell)+layer(far+air,.22*sin(tau*t*.09))+layer(noise(r,70,370)*swell*.11,-.62)

def pond(r):
    mid=layer(noise(r,140,740)*.095)+layer(noise(r,700,1750)*.026,.32)
    at=[(.68,440,-.38),(1.03,690,-.19),(2.14,370,.30),(3.26,545,.22),(5.96,580,.55),(7.61,410,-.48),(7.92,725,-.37),(10.45,470,.18)]
    for i,(sec,f,pan) in enumerate(at):
        q=np.arange(int(.35*sr))/sr
        pitch=f*q+(105+i*9)*q*q
        ring=(sin(tau*pitch)+.19*sin(tau*(pitch*2.35)))*np.exp(-q/(.047+.008*(i%3)))*(-np.expm1(-q/.006))
        put(mid,sec,layer(ring*(.52+.11*(i%3)),pan))
        put(mid,sec+.105,layer(ring*.095,-pan*.6))
    for sec,pan in [(1.05,.28),(3.48,-.51),(8.15,.18),(10.8,-.3)]:
        mid+=layer(noise(r,480,1470)*event(sec,.29)*.12,pan)
    return mid

def wheat(r):
    mid=layer(noise(r,240,1120)*.12,-.21)+layer(noise(r,1320,3900)*.045,.27)
    for i,sec in enumerate([.83,2.55,4.3,7.12,9.4,10.9]):
        pan=[-.62,.48,-.18,.38,-.53,.25][i]
        sweep=noise(r,590,2500)*event(sec,.24)*.34
        mid+=layer(sweep,pan)
        for j in range(9):
            before=r.uniform(-.30,.29)
            center=sec+before
            # Small close-miked rustles mixed into each broad motion.
            rub=noise(r,1800,6300)*event(center,r.uniform(.014,.051))*r.uniform(.085,.22)
            mid+=layer(rub,np.clip(pan+r.uniform(-.3,.3),-.86,.86))
    return mid

def surf(r):
    mid=layer(noise(r,85,670)*.14)+layer(noise(r,950,2100)*.08,.3)
    for i,at in enumerate([.96,3.63,6.86,9.75]):
        front=event(at-.13,.29)
        back=event(at+.44,.47)
        pan=.58*np.tanh((t-at)*2.7)*(-1 if i%2 else 1)
        body=noise(r,110,700)*(.50*front+.20*back)
        foam=noise(r,730,3350)*(.40*event(at+.16,.19)+.21*back)
        spark=noise(r,2100,5700)*(.13*event(at+.29,.38)+.072*event(at+.77,.33))
        mid+=layer(body+foam+spark,pan)
    return mid

def snow(r):
    # Unlit air with wide spaces and two muted runner passes. No bells.
    air=noise(r,40,270)*(.081+.34*event(1.33,1.02)+.28*event(7.9,.88))
    soft=noise(r,192,540)*(.018+.067*event(1.65,1.1)+.052*event(8.0,.81))
    mid=layer(air+soft,-.19+.34*sin(tau*t*.067))
    for i,at in enumerate([2.46,8.96]):
        runner=noise(r,350,1060)*event(at,.24)*.13
        steam=noise(r,890,1450)*event(at+.17,.25)*.044
        mid+=layer(runner+steam,(-1)**i*.54)
    return mid

entries=[
 ('meadow',meadow,-25.3,[(4.30,69,.51),(5.26,72,.46),(7.02,76,.42),(10.05,74,.34)],.16),
 ('coast',coast,-23.7,[(4.70,45,.50),(8.95,50,.42)],.36),
 ('pond',pond,-28.5,[(4.05,76,.42),(4.80,81,.40),(8.51,74,.33),(9.13,77,.31)],.105),
 ('wheat',wheat,-25.8,[(4.96,48,.43),(5.02,55,.35),(5.07,64,.29),(9.79,45,.38),(9.81,52,.29),(9.85,60,.27)],.105),
 ('surf',surf,-22.4,[(4.67,60,.43),(4.98,64,.45),(5.28,67,.42),(7.77,62,.39),(8.09,65,.36),(8.38,69,.35)],.18),
 ('snow',snow,-30.0,[(5.72,77,.37),(10.0,74,.29)],.35),
]

def piano(hits,r,room,key):
    out=np.zeros((n,2))
    for i,(at,note,weight) in enumerate(hits):
        y=inst.felt(note,weight,r)
        q=np.arange(len(y))/sr
        if key in ('pond','wheat','surf'):y*=np.exp(-q/1.12)
        hz={'meadow':2400,'coast':1050,'pond':3700,'wheat':1650,'surf':2800,'snow':2000}[key]
        y=signal.sosfilt(signal.butter(1,hz,fs=sr,output='sos'),y)
        put(out,at,layer(y,r.uniform(-.19,.19)))
    wet=np.zeros_like(out)
    for delay,g in [(0.056,.29),(.091,.19),(.17,.14),(.238,.105),(.349,.080),(.514,.051)]:
        n0=int(delay*sr)
        wet[n0:]+=out[:-n0,::-1]*g
    return out+room*wet

def rms(m):
    return np.sqrt(np.mean(m*m))
def db(x):
    return 20*np.log10(max(x,1e-10))
def mp3(path, samples, rate='128k'):
    b=io.BytesIO()
    wavfile.write(b,sr,np.int16(np.clip(samples,-1,1)*32767))
    subprocess.run(['ffmpeg','-v','error','-y','-f','wav','-i','-','-c:a','libmp3lame','-b:a',rate,str(path)],input=b.getvalue(),check=True)
def edge(lead,trail):
    return np.minimum(1,t/lead)*np.minimum(1,(12-t)/trail)
def summary(m):
    f,d=signal.welch(m[:3*sr].mean(1),sr,nperseg=2048)
    bins=[np.sum(d[(f>=a)&(f<b)]) for a,b in [(30,200),(200,650),(650,1600),(1600,5000)]]
    return ' '.join(f'{100*x/sum(bins):.0f}%' for x in bins)

def run():
    res=[]
    dst=Path(__file__).resolve().parent
    for i,(key,func,target,hits,room) in enumerate(entries):
        r=np.random.default_rng(620713+i*7919)
        bed=func(r)
        # Normalize using a characteristic active window rather than boosting every quiet gap.
        bed*=10**(target/20)/max(1e-10,rms(bed))
        music=piano(hits,r,room,key)
        music*=.52 if key in ('coast','snow') else .67
        mixed=.33*np.tanh((bed+music)/.33)*edge(.22,.64)[:,None]
        print(f'{i*13:2}s {key:6} RMS {db(rms(mixed)):.1f} dB; peak {db(np.max(np.abs(mixed))):.1f} dB; first 3s spectral bands {summary(bed)}')
        wavfile.write(dst/(key+'-draft.wav'),sr,np.int16(np.clip(mixed,-1,1)*32767))
        res+=[mixed,np.zeros((sr,2))]
    mp3(dst/'片刻岛-六岛声音对比-试听02.mp3',np.concatenate(res[:-1]))
