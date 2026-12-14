# reference voices for Chatterbox, rendered with Kokoro (Apache 2.0): one steady in-character read each
import soundfile as sf, sys
from kokoro_onnx import Kokoro
K = Kokoro('C:/Users/jayda/Downloads/Claude/tools/kokoro/kokoro-v1.0.onnx', 'C:/Users/jayda/Downloads/Claude/tools/kokoro/voices-v1.0.bin')
R = {'gen': ('am_michael', .92, "This is General Halloran, Earth Defence Command. The line holds because you hold it. Every pilot in the air tonight is all we have left. Stay on mission, keep your heads, and bring those jets home."),
     'sgt': ('am_eric', 1.0, "Overwatch here. Contacts bearing north, twelve miles and closing fast. Weapons free, weapons free. Watch your six, there are fighters climbing behind you. Good kill, good kill. Push forward."),
     'hive': ('af_nicole', .9, "We have watched your little world for a very long time. You fight, you bleed, you call it courage. It changes nothing. Every ship you build, we take. Every city you defend, we keep.")}
for n, (v, sp, t) in R.items():
    a, sr = K.create(t, voice=v, speed=sp, lang='en-us'); sf.write(f'ref_{n}.wav', a, sr); print(n, v, round(len(a) / sr, 1), 's')
