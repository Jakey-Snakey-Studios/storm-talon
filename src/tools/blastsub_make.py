import sys, numpy as np, soundfile as sf, lameenc
x, sr = sf.read(sys.argv[1], always_2d=True); m = x.mean(1)
assert sr % 48000 == 0; q = sr // 48000
m = np.convolve(m, np.ones(q*2)/(q*2), mode='same')[::q]; sr = 48000   # gentle low-pass, then decimate to 48 kHz
n = int(1.2 * sr); m = m[:n]
fade = int(.45 * sr); m[-fade:] *= np.linspace(1, 0, fade) ** 2
m[:48] *= np.linspace(0, 1, 48)
m = m / np.abs(m).max() * 0.89
pcm = (m * 32767).astype('<i2').tobytes()
enc = lameenc.Encoder(); enc.set_bit_rate(128); enc.set_in_sample_rate(sr); enc.set_channels(1); enc.set_quality(2)
open(sys.argv[2], 'wb').write(enc.encode(pcm) + enc.flush()); print('ok', len(m)/sr)
