"""Generate the six v2 focus loops; specify the local CC0 winter field recording with --snow."""
import argparse
from pathlib import Path
import subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile
import soundscape_design as design

sr=design.sr
root=Path(__file__).resolve().parents[1]

def ring(chunks, overlap_seconds):
    """Circular crossfade: the last take overlaps the first instead of fading to silence."""
    k=round(sr*overlap_seconds)
    size=sum(len(x)-k for x in chunks)
    aligned=np.zeros((size,2))
    up=np.sin(np.linspace(0,np.pi/2,k))[:,None]
    off=0
    for x in chunks:
        y=x.copy()
        y[:k]*=up;y[-k:]*=up[::-1]
        aligned[(np.arange(len(y))+off)%size]+=y
        off+=len(y)-k
    return aligned

def record(file, offset):
    pcm=subprocess.check_output(['ffmpeg','-v','error','-i',str(file),'-t','61','-ar',str(sr),'-ac','2','-f','f32le','-'])
    bed=np.frombuffer(pcm,dtype='<f4').reshape(-1,2)
    if len(bed)<sr*56:raise ValueError('The field source must contain at least 56 seconds.')
    bed=signal.sosfilt(signal.butter(2,(65,4800),'bandpass',fs=sr,output='sos'),bed,axis=0)
    raw=ring([bed[offset*sr:(offset+32)*sr],bed[5*sr:24*sr]],1.23)
    raw*=.039/design.rms(raw)
    raw=.205*np.tanh(raw/.205)
    n=len(raw)
    rng=np.random.default_rng(732193)
    piano=np.zeros_like(raw)
    hits=[(2.1,64,.49),(5.3,71,.41),(11.4,57,.42),(13.2,69,.46),(18.1,62,.38),(20.5,67,.43),(25.5,64,.44),(27.4,71,.39),(34.1,62,.39),(37.5,69,.35),(43.85,59,.42),(46.7,66,.37)]
    for j,(when,pitch,vel) in enumerate(hits):
        y=design.inst.felt(pitch,vel,rng)
        y=signal.sosfilt(signal.butter(1,2250,fs=sr,output='sos'),y)
        pan=.11 if j%2 else -.12
        inds=(np.arange(len(y))+round(when*sr))%n
        piano[inds]+=y[:,None]*np.sqrt([1-pan,1+pan])
    room=.21*np.roll(piano[:,::-1],round(.09*sr),axis=0)+.11*np.roll(piano[:,::-1],round(.27*sr),axis=0)
    return raw,.84*(piano+room)

def programme(entry,i):
    key,ambient,level,hits,room=entry
    acc_bed=[];acc_piano=[]
    for take in range(4):
        r=np.random.default_rng(620713+7919*i+take*75931)
        bed=ambient(r)
        bed*=10**(level/20)/design.rms(bed)
        # Match the approved first gestures; subsequent phrases move through different notes.
        earlier={'meadow':2.7,'coast':2.35,'pond':2.43,'wheat':2.37,'surf':2.95}[key]
        transpose={'meadow':[0,2,-5,0],'coast':[0,5,-2,0],'pond':[0,-2,-5,2],'wheat':[0,-2,5,0],'surf':[0,2,-3,0]}[key][take]
        motif=[(max(.8,a-earlier+(take%3)*.15),k+transpose,v*(.88+.07*take)) for a,k,v in hits]
        extra={'meadow':(10.15,67,.32),'coast':(10.1,52,.39),'pond':(10.0,79,.29),'wheat':(10.3,55,.34),'surf':(10.2,67,.32)}[key]
        if take in (1,3):
            motif.append((extra[0],extra[1]+transpose,extra[2]))
        piano=design.piano(motif,r,room,key)
        acc_bed.append(bed)
        acc_piano.append(piano)
    gain={'meadow':.87,'coast':1.02,'pond':.80,'wheat':.87,'surf':.88}[key]
    return ring(acc_bed,1.18),gain*ring(acc_piano,1.18)

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--snow',required=True);opts=ap.parse_args()
    dest=root/'audio'
    for i,entry in enumerate(design.entries):
        name=entry[0]
        bed,keys=record(opts.snow,24) if name=='snow' else programme(entry,i)
        assert np.max(np.abs(keys))>.01 and np.max(np.abs(bed))>.01
        piano_db=max(-41,design.db(design.rms(bed))-(10 if name=='snow' else 12))
        keys *= 10**(piano_db/20)/design.rms(keys)
        # A little room for the notes without making the environmental layer disappear.
        level=signal.sosfilt(signal.butter(1,3,fs=sr,output='sos'),np.r_[np.abs(keys[-sr:]).mean(1),np.abs(keys).mean(1)])[sr:]
        bed *= (1-.16*np.clip(level/.021,0,1))[:,None]
        both=.31*np.tanh((bed+keys)/.31)
        difference=float(np.max(np.abs(both[0]-both[-1])))
        assert difference<.09
        design.mp3(dest/(name+'.mp3'),both,'96k')
        print(f'{name}: {len(both)/sr:.2f}s; ambience {design.db(design.rms(bed)):.1f} dB; piano {design.db(design.rms(keys)):.1f} dB; peak {design.db(np.max(np.abs(both))):.1f} dBFS; seam {difference:.4f}')

if __name__=='__main__':main()
