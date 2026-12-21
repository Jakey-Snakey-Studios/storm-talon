// Copies the web game into www/ for the iPhone and iPad build. Run: npm run sync
// Everything the game loads goes in (index.html, models/, tex/, env/, fx/, lib/, sfx/, music/, voice/, icons).
// Left out: the app folder itself, the game's sources (src/), build tools, notes, and the studio developer tools,
// which are replaced by an empty file so the App Store build has no hidden test menu.
// Each top-level item is copied on its own: newer Node refuses to copy a folder into a folder inside itself.
import {cpSync,rmSync,mkdirSync,writeFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
const SRC=process.argv[2]||'..';
const SKIP=new Set(['beta','app','src','tools','store','.tmpview','.claude','.git','.github','.gitignore','.nojekyll','node_modules','codemagic.yaml','jss-dev.js','sw.js']);
const keep=n=>!SKIP.has(n)&&!n.endsWith('.md');
rmSync('www',{recursive:true,force:true});mkdirSync('www');
for(const n of readdirSync(SRC))if(keep(n))cpSync(join(SRC,n),join('www',n),{recursive:true,filter:s=>keep(s.replace(/\\/g,'/').split('/').pop())});
writeFileSync('www/jss-dev.js','/* developer tools are left out of the App Store build */\n');
const size=d=>readdirSync(d).reduce((a,f)=>{const p=join(d,f),s=statSync(p);return a+(s.isDirectory()?size(p):s.size)},0);
console.log('Copied',SRC,'to www:',(size('www')/1048576).toFixed(1),'MB');
