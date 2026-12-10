#!/bin/bash
# joins the parts into ../index.html
cd "$(dirname "$0")"
python3 - <<'P'
p1=open('p1.html').read().replace('/*FONTS*/',open('fonts.css').read())
import os,json
vx={k:json.load(open('voice_'+k+'.json')) for k in ['hive','gen','sgt'] if os.path.exists('voice_'+k+'.json')}
js=''.join(open(f).read()+'\n' for f in ['a_core.js','b_data.js','c_world.js','d_fx.js','e0_jets.js','e_ents.js','f_game.js','g_ui.js','i_hangar.js','j_meta.js','h_loop.js'])
js=js.replace('/*VOXST*/{}',json.dumps({k:{'i':v['i']} for k,v in vx.items()},separators=(',',':'),ensure_ascii=False))
open('../index.html','w').write(p1+js+'</script>\n<script>\n'+open('jss_ctl.js').read()+'</script>\n'+open('jss_back.html').read()+'</body>\n</html>\n')
open('/tmp/st_mod.mjs','w').write(js)
P
