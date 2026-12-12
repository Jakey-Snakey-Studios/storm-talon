import json, sys, os, re, subprocess, time
import numpy as np, torch, torchaudio as ta
torch.set_num_threads(2)
from chatterbox.tts import ChatterboxTTS
m = ChatterboxTTS.from_pretrained(device='cpu')
CFG = {'gen': (0.7, 0.4), 'sgt': (0.85, 0.35), 'hive': (0.3, 0.5)}
who = sys.argv[1:] or ['gen', 'sgt', 'hive']
for n in who:
    lines = list(json.load(open(f'/home/claude/storm-talon/src/voice_{n}.json'))['i'].keys())
    os.makedirs(f'raw_{n}', exist_ok=True)
    for i, line in enumerate(lines):
        out = f'raw_{n}/{i:03d}.wav'
        if os.path.exists(out): continue
        ex, cfg = CFG[n]
        t = time.time(); w = m.generate(line, audio_prompt_path=f'ref_{n}.wav', exaggeration=ex, cfg_weight=cfg, temperature=0.75)
        ta.save(out, w, m.sr); print(n, i, round(time.time() - t, 1), line, flush=True)
print('ALLDONE', flush=True)
