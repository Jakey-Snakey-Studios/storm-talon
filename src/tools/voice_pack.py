# trims, checks (Whisper) and packs Chatterbox renders into voice/<who>.mp3 + src/voice_<who>.json (same format as before)
import json, os, sys, subprocess, re, numpy as np
from faster_whisper import WhisperModel
SR = 24000
FX = {'gen': 'highpass=f=180,lowpass=f=5200,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,volume=1.6',
      'sgt': 'highpass=f=200,lowpass=f=5000,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,volume=1.6',
      'hive': None}
def rd(f):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, dtype=np.float32).copy()
def fx(a, n):
    src = 'vx_in.raw'; a.astype(np.float32).tofile(src)
    if n == 'hive':  # a soft low double and a little room: otherworldly, but a voice, not a machine
        flt = '[0:a]asplit[a][b];[b]asetrate=%d,aresample=%d,volume=0.28[lo];[a][lo]amix=inputs=2:normalize=0,aecho=0.8:0.55:45|95:0.22|0.12,lowpass=f=7500,acompressor=threshold=-20dB:ratio=2.5,volume=1.5' % (int(SR * .84), SR)
        cmd = ['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', src, '-filter_complex', flt, '-f', 'f32le', '-']
    else:
        cmd = ['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', src, '-af', FX[n], '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(cmd, capture_output=True).stdout, dtype=np.float32).copy()
def trim(a):
    w = int(SR * .01); e = np.sqrt(np.convolve(a * a, np.ones(w) / w, 'same')); th = max(e.max() * .03, 1e-4); idx = np.where(e > th)[0]
    if not len(idx): return a
    s0 = max(0, idx[0] - int(SR * .03)); s1 = min(len(a), idx[-1] + int(SR * .12)); b = a[s0:s1]
    f = int(SR * .02); b[-f:] *= np.linspace(1, 0, f); return b
def norm(t): return re.sub(r'[^a-z0-9 ]', '', t.lower().replace('-', ' ')).split()
W = WhisperModel('base.en', device='cpu', compute_type='int8', cpu_threads=2)
bad = []
for n in sys.argv[1:]:
    J = json.load(open(f'C:/Users/jayda/Downloads/Claude/repos/storm-talon/src/voice_{n}.json', encoding='utf-8')); lines = json.load(open(f'lines_{n}.json', encoding='utf-8'))
    parts, idx, t = [], {}, 0.0; gap = np.zeros(int(SR * .2), np.float32)
    for i, line in enumerate(lines):
        a = trim(rd(f'raw_{n}/{i:03d}.wav'))
        segs, _ = W.transcribe(np.ascontiguousarray(np.interp(np.arange(0, len(a), SR / 16000), np.arange(len(a)), a).astype(np.float32)))
        hyp = ' '.join(s.text for s in segs); r, h = norm(line), norm(hyp)
        miss = len(set(r) - set(h)) / max(1, len(set(r)))
        if miss > .34 or len(a) / SR > max(6, len(r) * .75): bad.append((n, i, line, hyp, round(len(a) / SR, 1)))
        b = fx(a, n); pk = np.abs(b).max() or 1; b = b / pk * .89
        idx[line] = [[round(t, 3), round(len(b) / SR, 3)]]; parts += [b, gap]; t += (len(b) + len(gap)) / SR
    pcm = np.concatenate(parts); pcm.tofile('vx_all.raw')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'vx_all.raw', '-b:a', '48k', '-map_metadata', '-1', f'C:/Users/jayda/Downloads/Claude/repos/storm-talon/voice/{n}.mp3'], check=True)
    J['i'] = idx; json.dump(J, open(f'C:/Users/jayda/Downloads/Claude/repos/storm-talon/src/voice_{n}.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print(n, len(lines), 'lines', round(t, 1), 's', flush=True)
print('BAD', json.dumps(bad, indent=1))
print('BAD', bad)
