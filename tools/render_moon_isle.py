import sys,wave,numpy as np
sr=44100
period=48
samples=sr*period
out=np.zeros((samples,2))
rng=np.random.default_rng(875)
def note(start,midi,vol,pan,kind):
  t=np.arange(int(sr*(3.9 if kind else 3.6)))/sr
  f=440*2**((midi-69)/12)
  if kind:
    signal=np.sin(2*np.pi*f*t)*np.exp(-t/1.02)+.26*np.sin(2*np.pi*f*2.004*t)*np.exp(-t/.35)+.12*np.sin(2*np.pi*f*3.999*t)*np.exp(-t/.21)
  else:
    signal=np.sin(2*np.pi*f*t)*np.exp(-t/1.22)+.22*np.sin(2*np.pi*f*2.006*t)*np.exp(-t/.64)+.09*np.sin(2*np.pi*f*2.998*t)*np.exp(-t/.35)
    signal+=.08*np.sin(2*np.pi*f*.997*t)*np.exp(-t/1.10)
  signal*=vol*(1-np.exp(-t/(.015 if kind else .026)))*np.minimum(1,(t[-1]-t)/.31)
  i=(np.arange(len(t))+int(sr*start))%samples
  out[i,0]+=signal*np.sqrt(1-pan);out[i,1]+=signal*np.sqrt(pan)
  for delay,a in [(.081,.119),(.163,.096),(.259,.063)]:
    j=(i+int(delay*sr))%samples
    out[j,0]+=signal*a*np.sqrt(pan);out[j,1]+=signal*a*np.sqrt(1-pan)
chords=[[50,57,65],[46,53,62],[48,55,64],[45,52,60],[50,57,65],[53,60,69],[46,55,62],[45,55,64]]
phrases=[[74,77,81],[77,74,72],[76,79,74],[72,69,72],[74,77,81],[84,81,77],[79,77,74],[76,72,69]]
for j,(ch,ph) in enumerate(zip(chords,phrases)):
  for k,n in enumerate(ch):note(j*6+.19+k*.72,n,.070-.011*k,.39+.09*k,0)
  for k,n in enumerate(ph):note(j*6+.58+k*1.19+(.21 if k==2 else 0),n,.043-.005*k,.56-.07*k,1)
t=np.arange(samples)/sr
for side in range(2):
  smooth=rng.normal(size=samples)
  fft=np.fft.rfft(smooth)
  freqs=np.fft.rfftfreq(samples,1/sr)
  fft*= (freqs/(freqs+110))*1/(1+(freqs/680)**2)
  hum=np.fft.irfft(fft,n=samples)
  out[:,side]+=hum*.014*(.68+.22*np.cos(t/period*2*np.pi+side))
with wave.open(sys.argv[1],'wb') as w:
  w.setparams((2,2,sr,samples,'NONE','not compressed'));w.writeframes((32767*out).clip(-32767,32767).astype('<i2').tobytes())
