# Storm Talon radio: 3 Chatterbox takes a line on the GPU, Whisper picks the take closest to the script
import json, sys, os, re, time, subprocess, numpy as np, torch, torchaudio as ta
def gpu_t(): return int(subprocess.run(['nvidia-smi', '--query-gpu=temperature.gpu', '--format=csv,noheader,nounits'], capture_output=True, text=True).stdout.split()[0])
gpu_t.hot = False
def cool():  # laptop RTX heats fast: rest above 78 C until it is back under 70 C, and breathe a moment between takes
    t = gpu_t(); gpu_t.hot = t >= 72
    if t >= 74:
        print('cooling', gpu_t(), flush=True)
        while gpu_t() > 66: time.sleep(3)
    time.sleep(1.5)
import chatterbox.models.t3.t3 as T3M, chatterbox.models.s3gen.flow_matching as FMM
from tqdm import tqdm as _tq
def slow_tqdm(it, *a, **k):  # half duty cycle: rest after every step so the laptop RTX stays cool
    for j, x in enumerate(it):
        yield x
        if DEV == 'cpu': continue
        torch.cuda.synchronize(); time.sleep(0.035)
        if j % 10 == 9 and gpu_t() >= 76:  # pause mid-take until the card is back under 66 C
            while gpu_t() > 66: time.sleep(2)
def slow_fm(it, *a, **k):  # the vocoder's flow steps are the heavy burst: rest and check the card on every step
    for x in it:
        if DEV == 'cpu': yield x; continue
        while gpu_t() >= 72: time.sleep(2)
        yield x; torch.cuda.synchronize(); time.sleep(0.2)
T3M.tqdm = slow_tqdm; FMM.tqdm = slow_fm
from chatterbox.tts import ChatterboxTTS
from faster_whisper import WhisperModel
REPO = 'C:/Users/jayda/Downloads/Claude/repos/storm-talon'
DEV = os.environ.get('DEV', 'cuda')
if DEV == 'cpu': torch.set_num_threads(4)
m = ChatterboxTTS.from_pretrained(device=DEV)
W = WhisperModel('base.en', device='cpu', compute_type='int8', cpu_threads=2)
CFG = {'gen': (0.55, 0.45, .7), 'sgt': (0.7, 0.4, .75), 'hive': (0.35, 0.5, .65)}  # exaggeration, cfg weight, temperature
NEW = {'hive': ['They think they can beat you. Show them what they are up against.']}
def norm(t): return re.sub(r'[^a-z0-9 ]', '', t.lower().replace('-', ' ')).split()
def score(w, line):
    a = w.squeeze(0).numpy(); a16 = np.interp(np.arange(0, len(a), m.sr / 16000), np.arange(len(a)), a).astype(np.float32)
    hyp = ' '.join(s.text for s in W.transcribe(a16)[0]); r, h = norm(line), norm(hyp)
    miss = len(set(r) - set(h)) / max(1, len(set(r))); extra = len(set(h) - set(r)) / max(1, len(set(r)))
    dur = len(a) / m.sr; long = max(0, dur - max(2.5, len(r) * .5))  # rambling or trailing noise
    return miss + .5 * extra + .15 * long, hyp
for n in sys.argv[1:] or ['gen', 'sgt', 'hive']:
    lines = list(json.load(open(f'{REPO}/src/voice_{n}.json', encoding='utf-8'))['i'].keys()) ; lines += [l for l in NEW.get(n, []) if l not in lines]
    os.makedirs(f'raw_{n}', exist_ok=True); log = []
    for i, line in enumerate(lines):
        out = f'raw_{n}/{i:03d}.wav'
        if os.path.exists(out): continue
        ex, cfg, tp = CFG[n]; best = None; t = time.time()
        for k in range(3):
            (DEV == 'cuda' and cool()); w = m.generate(line, audio_prompt_path=f'ref_{n}.wav', exaggeration=ex, cfg_weight=cfg, temperature=tp)
            sc, hyp = score(w, line)
            if best is None or sc < best[0]: best = (sc, w, hyp)
            if sc <= .1: break
        ta.save(out, best[1], m.sr); log.append({'i': i, 'line': line, 'heard': best[2], 'score': round(best[0], 2)})
        print(n, i, round(time.time() - t, 1), round(best[0], 2), line, flush=True)
    json.dump(log, open(f'log_{n}.json', 'w'), indent=1)
    json.dump(lines, open(f'lines_{n}.json', 'w'), ensure_ascii=False)
print('ALLDONE', flush=True)
