// The shared look against the old picture: the same missions flown to the same moments, once with ?look=0 and once with the look. Saves pictures and prints ms a frame for drawing only.
// node tools/look.mjs <out dir>   Waits for a free card and an empty chair by itself (card.mjs).
// The game's own loop is stopped and every step is run by hand with a fixed seed, so both passes see the same fight.
import { chromium } from './card.mjs'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.resolve(process.argv[2] || 'shots'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.css': 'text/css' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d) }) });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }), errs = [];
const mid = l => { const s = [...l].sort((a, b) => a - b); return +s[s.length >> 1].toFixed(2) };
const SHOTS = [[0, 0, 22], [1, 1, 30], [2, 1, 26]];   /* zone, mission, seconds in */
try {
  for (const mode of ['old', 'new']) {
    const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } });
    pg.on('pageerror', e => errs.push(mode + ' ' + e.message)); pg.on('console', m => /error|warning/.test(m.type()) && !/404/.test(m.text()) && errs.push(mode + ' ' + m.text().slice(0, 400)));
    await pg.goto(`http://127.0.0.1:${srv.address().port}/index.html${mode === 'old' ? '?look=0' : ''}`);
    await pg.waitForFunction(() => window.__st && window.__dbg, null, { timeout: 90000 }); await pg.waitForTimeout(4000);
    for (const [sec, idx, t] of SHOTS) {
      await pg.evaluate(() => { if (window.__raf) { window.requestAnimationFrame = window.__raf } let s = 12345; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } });
      await pg.evaluate(async ([sec, idx]) => { __st.DBG.god = true; __st.S.name = __st.S.name || 'Test'; document.getElementById('namer')?.classList.remove('on'); await __st.launch('mission', sec, idx) }, [sec, idx]); await pg.waitForFunction(() => __st.G.on, null, { timeout: 60000 }); await pg.waitForTimeout(500);
      const got = await pg.evaluate(async t => { window.__raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = () => 0; await new Promise(r => setTimeout(r, 60));
        for (let i = 0; i < 5000 && __st.G.t < t; i++) __st.sim(1);
        const R = __st.renderer, g = R.getContext(), px = new Uint8Array(4), one = () => { __dbg.renderMain(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px) }, T = [];
        for (let i = 0; i < 12; i++) one();
        for (let n = 0; n < 12; n++) { const a = performance.now(); for (let i = 0; i < 8; i++) one(); T.push((performance.now() - a) / 8); await new Promise(r => setTimeout(r, 90)) }
        return { T, t: +__st.G.t.toFixed(1), foes: __st.ENEMIES.length, post: __dbg.post } }, t);
      await pg.evaluate(() => new Promise(r => window.__raf(() => { __dbg.renderMain(); window.__raf(r) }))); await pg.evaluate(() => document.getElementById('namer')?.classList.remove('on')); await pg.screenshot({ path: `${OUT}/z${sec}_${mode}.jpg`, type: 'jpeg', quality: 90 });
      const lum = await pg.evaluate(() => { const R = __st.renderer, g = R.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, px = new Uint8Array(4); __dbg.renderMain(); let s = 0, n = 0; for (let y = 1; y < 12; y++) for (let x = 1; x < 20; x++) { g.readPixels(w * x / 20 | 0, h * y / 12 | 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); s += px[0] + px[1] + px[2]; n++ } return Math.round(s / n / 3) }); if (lum < 15) errs.push(`${mode} zone ${sec}: PICTURE IS BLACK`);
      console.log(JSON.stringify({ mode, sec, idx, t: got.t, foes: got.foes, post: got.post, brightness: lum, ms: mid(got.T), best: +Math.min(...got.T).toFixed(2) })) }
    await pg.close() }
} catch (e) { console.log('FAILED', e.message.slice(0, 600)) }
finally { console.log('messages', JSON.stringify([...new Set(errs)].slice(0, 8))); await br.close(); srv.close() }
process.exit(0);
