// ================= screens =================
let SCREEN = 'load', prevScreen = 'title';
function show(id) {
  for (const e of document.querySelectorAll('.scr')) e.classList.toggle('on', e.id === id);
  if (id !== SCREEN && SCREEN !== 'load') prevScreen = SCREEN;
  const back = id === 'title' && SCREEN !== 'load' && SCREEN !== 'title';
  SCREEN = id; sfx('click', .35, back ? .78 : 1); if (id !== 'hud' && id !== 'load') sfx('uiswoosh', .14, back ? 1.15 : 1.5);
  if (id === 'title') { refreshTop(); titleScene(); MUS.play('shiny-tech') }
  if (id === 'ops') renderOps();
  if (id === 'hangar') { renderHangar(); hangarScene(true) } else hangarScene(false);
  stagger(id);
}
// ---- menu feel ----
// each screen arrives in reading order: header first, then the choices, then the button that moves you on
const STG = { title: ['.who,.logo', '.menu .btn', '.ver'], ops: ['.hdr', '#secTabs .tab', '#mList > *', '#brief'], hangar: ['.hdr', '#hgTabs .tab', '#hgL', '#hgView .nm', '#hgR'] };
function stagger(id, only) {
  const root = $(id), sel = only || STG[id]; if (!root || !sel || S.set.rmo) return; let i = 0;
  for (const g of sel) { const els = root.querySelectorAll(g); for (const e of els) { e.classList.remove('stg'); e.style.setProperty('--i', M.min(i, 12)); e.classList.toggle('dn', e.classList.contains('hdr') || e.classList.contains('who')); void e.offsetWidth; e.classList.add('stg'); if (els.length > 1) i++ } i++ }
}
// credits never jump: they count to the new figure and the chip gives a small kick
let crShown = null, crAnim = 0;
function crTick(v) { for (const id of ['tCred', 'oCred', 'hCred']) $(id).textContent = fmt(v) }
function crSet(v) {
  if (crShown === null || S.set.rmo || crShown === v) { crShown = v; crTick(v); return }
  const a = crShown, t0 = performance.now(), id = ++crAnim; crShown = v;
  for (const c of ['tCred', 'oCred', 'hCred']) { const e = $(c); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump') }
  const f = () => { if (id !== crAnim) return; const k = M.min(1, (performance.now() - t0) / 420); crTick(M.round(a + (v - a) * ease(k))); if (k < 1) requestAnimationFrame(f) }; f();
}
// a refused press still answers: the button shakes, the credits chip flashes red, and you are told how far short you are
function deny(b, why) {
  b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); sfx('beep', .3, .62); buzz(2);
  if (why) toast(why);
  const c = $('hCred'); c.classList.add('short'); clearTimeout(deny.t); deny.t = setTimeout(() => c.classList.remove('short'), 700);
}
// every button gives a light tap under the finger and a soft tick under the mouse
document.addEventListener('pointerdown', e => { document.body.classList.remove('kb'); if (e.target.closest && e.target.closest('button')) buzz(1) }, true);
let hovB = null;
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const b = e.target.closest && e.target.closest('.btn,.tab,.mcard,.item'); if (b && b !== hovB && !b.classList.contains('dis')) sfx('click', .07, 1.9, .05); hovB = b });
// ---- keyboard and gamepad menus: arrows or stick move, Enter or A picks, Esc or B goes back ----
function navLayer() { const ov = [...document.querySelectorAll('.ov.on')].pop(); if (ov) return ov; if (SCREEN === 'hud' || SCREEN === 'load') return null; return $(SCREEN) }
function navItems(L) { return [...L.querySelectorAll('button,input,select')].filter(e => !e.disabled && e.offsetParent !== null && !(e.classList.contains('dis') && !e.closest('#hangar')) && !e.closest('.lock')) }
function navMove(dx, dy) {
  const L = navLayer(); if (!L) return false; const it = navItems(L); if (!it.length) return false; document.body.classList.add('kb');
  let cur = document.activeElement; if (!cur || !L.contains(cur) || !it.includes(cur)) { (L.querySelector('.btn.pri:not(.dis)') || it[0]).focus({ focusVisible: true }); sfx('click', .1, 1.9, .05); return true }
  if (cur.type === 'range' && dx) return false;
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bs = 1e9;
  for (const e of it) { if (e === cur) continue; const q = e.getBoundingClientRect(), ex = clamp(cx, q.left, q.right) - cx, ey = clamp(cy, q.top, q.bottom) - cy, fx = q.left + q.width / 2 - cx, fy = q.top + q.height / 2 - cy;
    const along = dx ? fx * dx : fy * dy, across = M.abs(dx ? ey : ex); if (along < 4) continue; const sc = along + across * 2.4; if (sc < bs) { bs = sc; best = e } }
  if (!best) return true; best.focus({ focusVisible: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); sfx('click', .1, 1.9, .05); return true;
}
function navBack() { const L = navLayer(); if (!L || L.id === 'namer' || L.id === 'result') return false; const b = L.querySelector('[data-close],#setDone,#pRes,.back'); if (b) { b.click(); return true } return false }
window.addEventListener('keydown', e => {
  if (G.on && !G.paused || e.target.type === 'text') return; const c = e.code;
  const d = c === 'ArrowLeft' ? [-1, 0] : c === 'ArrowRight' ? [1, 0] : c === 'ArrowUp' ? [0, -1] : c === 'ArrowDown' ? [0, 1] : null;
  if (d) { if (navMove(d[0], d[1])) e.preventDefault() }
  else if (c === 'Escape' && !G.on) { if (navBack()) e.preventDefault() }
});
const gpNav = { t: 0, dir: '', held: {} };
setInterval(() => {
  if (document.hidden || !navigator.getGamepads || /showcase/.test(location.hash)) return; let p = null; /* Showcase demo frames never react to the gallery's pad */ for (const g of navigator.getGamepads()) if (g) { p = g; break } if (!p) return;
  const b = i => !!(p.buttons[i] && p.buttons[i].pressed), ax = p.axes[0] || 0, ay = p.axes[1] || 0;
  // in flight the menus sleep, but keep track of A and B so a button still held as the pause screen opens isn't a fresh press
  if (G.on && !G.paused) { gpNav.held[0] = b(0); gpNav.held[1] = b(1); return }
  const dir = b(14) || ax < -.55 ? 'l' : b(15) || ax > .55 ? 'r' : b(12) || ay < -.55 ? 'u' : b(13) || ay > .55 ? 'd' : '', now = performance.now();
  if (dir && (dir !== gpNav.dir || now > gpNav.t)) {
    gpNav.t = now + (dir !== gpNav.dir ? 340 : 130); const L = navLayer(), a = document.activeElement;
    // a focused slider (Settings: Music, Effects, Touch Speed): left and right nudge it one step instead of leaving it
    if ((dir === 'l' || dir === 'r') && L && a && a.type === 'range' && L.contains(a)) { dir === 'l' ? a.stepDown() : a.stepUp(); a.dispatchEvent(new Event('input', { bubbles: true })); sfx('click', .1, 1.9, .05) }
    else navMove(dir === 'l' ? -1 : dir === 'r' ? 1 : 0, dir === 'u' ? -1 : dir === 'd' ? 1 : 0)
  } gpNav.dir = dir;
  const edge = i => { const v = b(i), was = gpNav.held[i]; gpNav.held[i] = v; return v && !was };
  if (edge(0)) { const L = navLayer(), a = document.activeElement; if (L && a && L.contains(a) && a.click) a.click(); else navMove(0, 1) }
  // B backs out of menus, and in a mission's pause screen it resumes (or closes Settings opened from it)
  if (edge(1) && (!G.on || G.paused)) navBack();
}, 50);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (b) { const g = b.dataset.go; if (g === 'settings') openSettings(); else if (g === 'credits') $('credits').classList.add('on'); else if (g === 'back') show(prevScreen === 'ops' ? 'ops' : 'title'); else show(g) }
  const c = e.target.closest('[data-close]'); if (c) c.closest('.ov').classList.remove('on');
});
function refreshTop() { crSet(S.cr); $('tPilot').textContent = (S.name || 'Pilot') + ' · Lv ' + S.lv; titleSubs() }
// title sublabels and status strip: where the war stands and what's next, in a few words
function titleSubs() {
  try {
    let sec = 0; for (let i = SECTORS.length - 1; i >= 0; i--) if (unlockedSec(i)) { sec = i; break }
    const pr = S.prog[sec] || 0, mi = M.min(pr, MISSIONS[sec].length - 1), done = Object.values(S.stars).reduce((a, b) => a + b, 0);
    $('tsOps').textContent = (pr >= MISSIONS[sec].length ? SECTORS[sec].name + ' Cleared' : 'Next · ' + MISSIONS[sec][mi].n);
    const j = JETS[S.jet], up = S.jets[S.jet] || {}, ups = ['a', 's', 'e', 'r'].reduce((a, k) => a + (up[k] || 0), 0);
    $('tsHg').textContent = j.name + ' · Upgrades ' + ups + ' / 20';
    $('tStat').innerHTML = `<span><b>${SECTORS[sec].name}</b></span><i>/</i><span>Stars <b>${done}/${MISSIONS.flat().length * 3}</b></span>` + (S.gauntlet ? `<i>/</i><span>Gauntlet <b>${fmt(S.gauntlet)}</b></span>` : '');
  } catch (e) { }
}
let msgT = null, hintT = null;
function msg(t, sub = '', dur = 1.6) { const e = $('msg'); e.innerHTML = t + (sub ? '<small>' + sub + '</small>' : ''); e.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(() => e.classList.remove('on'), dur * 1000) }
function hint(t) { const e = $('hint'); e.textContent = t; e.classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => e.classList.remove('on'), 2200) }
// floating score numbers over kills (Sky Force style); a small pool of DOM labels placed by projecting the world point
const POPS = { pool: [], i: 0, v: null };
function popAt(x, y, z, txt, cls) {
  const layer = $('pops'); if (!layer) return;
  if (!POPS.v) { POPS.v = new THREE.Vector3(); for (let i = 0; i < 14; i++) { const d = document.createElement('div'); layer.appendChild(d); POPS.pool.push(d) } }
  const v = POPS.v.set(x, y, z).project(camera); if (v.z > 1 || M.abs(v.x) > 1.05 || M.abs(v.y) > 1.05) return;
  const r = renderer.domElement.getBoundingClientRect(), lr = layer.getBoundingClientRect(), d = POPS.pool[POPS.i++ % POPS.pool.length];
  d.className = ''; void d.offsetWidth; d.textContent = txt; d.style.left = (r.left - lr.left + (v.x + 1) / 2 * r.width) + 'px'; d.style.top = (r.top - lr.top + (1 - v.y) / 2 * r.height) + 'px'; d.className = 'go ' + (cls || '');
}
function hitVignette() { const v = $('hitV'); v.style.transition = 'none'; v.style.opacity = .55; requestAnimationFrame(() => { v.style.transition = 'opacity .5s'; v.style.opacity = 0 }) }

// ================= operations =================
let opsSec = 0, opsSel = null;
function unlockedSec(s) { return s === 0 || (S.prog[s - 1] || 0) >= MISSIONS[s - 1].length } // the Sky Fleet sectors have six missions
let opsElite = false;
// ---- Gauntlet rival board (0.16.0, Jacob: "a highscore table for survival mode... when the user finally gets to the top, let
// them stay there for a little while then put someone over them"). The other pilots are openly rival pilots, labelled as
// such on the board, not presented as real players. Their scores never move except one: once you hold first place for a
// while (3 more runs or 20 minutes), the top ace answers with a new record above yours, and the board says so.
const RIVALS = [['Kestrel', 'Ace', 420000], ['Halcyon', 'Ace', 305000], ['Raze', 'Ace', 228000], ['Nightjar', 'Veteran', 164000], ['Cobalt', 'Veteran', 118000],
  ['Sable', 'Veteran', 82000], ['Juno', 'Pilot', 54000], ['Merrow', 'Pilot', 33000], ['Brakk', 'Pilot', 18000], ['Tamsin', 'Rookie', 8000]];
function rivState() { return S.riv || (S.riv = { n: 0, top: 0, topRuns: 0, last: '' }) }
function rivBoard() {
  const R = rivState(), rows = RIVALS.map(([n, r, sc]) => ({ n, r, sc }));
  if (R.n) { const a = rows.find(x => x.n === R.lastN) || rows[0]; a.sc = M.max(a.sc, R.n) } // the ace who came back keeps the record they set
  rows.push({ n: S.name || 'You', r: 'You', sc: S.gauntlet || 0, me: 1 });
  return rows.sort((a, b) => b.sc - a.sc || (a.me ? 1 : -1));
}
function rivRank() { return rivBoard().findIndex(r => r.me) + 1 }
// called after every Gauntlet run and when the board opens: if you've held first long enough, an ace takes it back
function rivTick(ranRun) {
  const R = rivState(); if (!S.gauntlet) return '';
  if (rivRank() !== 1) { R.top = 0; R.topRuns = 0; return '' }
  if (!R.top) { R.top = Date.now(); R.topRuns = 0; save(); return '' }
  if (ranRun) R.topRuns++;
  if (R.topRuns < 3 && Date.now() - R.top < 20 * 60e3) { save(); return '' }
  const who = RIVALS[M.floor(Math.random() * 3)][0], sc = M.round(S.gauntlet * (1.08 + Math.random() * .14) / 100) * 100;
  R.n = sc; R.lastN = who; R.top = 0; R.topRuns = 0; R.last = who + ' took first place back with ' + fmt(sc) + '. Beat it.'; save(); return R.last;
}
function rivHtml(lim = 11) {
  const b = rivBoard(), me = b.findIndex(r => r.me), R = rivState();
  return `<div class="mcard rivb" style="pointer-events:none"><h3>Rival Board</h3><div class="mu" style="font-size:12px;margin-bottom:6px">Rival pilots of the Talon wing. Climb past them.</div>` +
    (R.last ? `<div class="rivnew">${R.last}</div>` : '') +
    `<div class="rivl">${b.slice(0, lim).map((r, i) => `<span class="${r.me ? 'me' : ''}"><i>${i + 1}</i><b>${r.n}</b><em>${r.me ? 'You' : r.r}</em><u>${fmt(r.sc)}</u></span>`).join('')}</div>` +
    (me > 0 ? `<div class="mu" style="font-size:12px;margin-top:6px">${fmt(b[me - 1].sc - b[me].sc + 1)} to pass ${b[me - 1].n}</div>` : S.gauntlet ? '<div class="mu" style="font-size:12px;margin-top:6px;color:#ffd36a">You hold first place</div>' : '') + '</div>';
}
function renderOps() {
  refreshTop(); metaSave();
  const tabs = SECTORS.map((s, i) => `<button class="tab${opsSec === i ? ' on' : ''}" data-sec="${i}" ${unlockedSec(i) ? '' : 'disabled style="opacity:.35"'}>${s.name}</button>`).join('') + `<button class="tab${opsSec === 10 ? ' on' : ''}" data-sec="10" ${unlockedSec(1) ? '' : 'disabled style="opacity:.35"'}>Gauntlet</button><button class="tab${opsSec === 11 ? ' on' : ''}" data-sec="11">Daily</button>`;
  $('secTabs').innerHTML = tabs; $('opsMap').style.display = opsSec < SECTORS.length ? '' : 'none'; { const st = $('secTabs'), on = st.querySelector('.on'); if (on) st.scrollLeft = M.max(0, on.offsetLeft - st.offsetLeft - 12) } // the picked sector always shows whole
  if (opsSec === 10) { // Gauntlet (tabs 10 and 11 since 0.19.0: sectors 3 to 5 are the Sky Fleet)
    $('mList').innerHTML = `<button class="mcard boss sel" data-mi="g"><span class="tag">ENDLESS</span><h3>Gauntlet</h3><div class="ds">Endless waves · Best ${fmt(S.gauntlet || 0)}${S.gauntlet ? ' · Rank ' + rivRank() : ''}</div></button>` + (rivTick(false), rivHtml());
    opsSel = 'g';
  } else if (opsSec === 11) {
    const D = dailyPlan(), m = MISSIONS[D.sec][D.idx], best = S.daily[dayKey()] || 0, days = Object.entries(S.daily).slice(-5).reverse();
    $('mList').innerHTML = `<button class="mcard boss sel" data-mi="d"><span class="tag">TODAY</span><h3>${m.n}</h3><div class="ds">${D.mod.n} · ${D.mod.d}</div><div class="mu" style="font-size:13px">Best Today ${fmt(best)}</div></button>` +
      (days.length ? `<div class="mcard" style="pointer-events:none"><h3>Recent</h3><div class="achl">${days.map(([d, v]) => `<span class="mu">${d}</span><span>${fmt(v)}</span>`).join('')}</div></div>` : '');
    opsSel = 'd';
  } else {
    const prog = S.prog[opsSec] || 0;
    $('mList').innerHTML = MISSIONS[opsSec].map((m, i) => { const key = opsSec + '-' + i, st = S.stars[key] || 0, lock = i > prog, tr = S.terr[key];
      const tag = tr === 'contest' ? '<span class="tag def">DEFEND</span>' : tr === 'lost' ? '<span class="tag def">LOST</span>' : m.boss ? '<span class="tag">BOSS</span>' : S.elite[key] ? '<span class="tag eli">ELITE ✔</span>' : '';
      return `<button class="mcard${m.boss ? ' boss' : ''}${lock ? ' lock' : ''}${opsSel === i ? ' sel' : ''}" data-mi="${i}">${tag}<h3>${i + 1}. ${m.n}</h3><div class="st">${[0, 1, 2].map(k => k < st ? '★' : '<i>★</i>').join('')}</div></button>` }).join('');
    if (opsSel === null || opsSel === 'g' || opsSel === 'd' || opsSel > prog) opsSel = M.min(prog, MISSIONS[opsSec].length - 1);
    for (const b of $('mList').children) b.classList.toggle('sel', +b.dataset.mi === opsSel);
    renderMap();
  }
  renderBrief();
}
// the invasion map: the sector's five regions on a line of conquest. Purple = yours, red pulse = Earth counter-attack,
// grey = theirs. The figure in the corner is how much of Earth still stands against you.
function renderMap() {
  const n = MISSIONS[opsSec].length, prog = S.prog[opsSec] || 0, pts = n > 5 ? [[.08, .62], [.25, .38], [.42, .66], [.58, .36], [.75, .6], [.92, .38]] : [[.1, .62], [.3, .38], [.5, .66], [.7, .36], [.9, .55]];
  let all = 0, held = 0; for (let s = 0; s < SECTORS.length; s++) for (let i = 0; i < MISSIONS[s].length; i++) { all++; const t = S.terr[s + '-' + i]; if (t === 'held' || t === 'contest' || (!t && S.stars[s + '-' + i])) held++ }
  const W = 400, H = 118, P0 = pts.map(([x, y]) => [x * W, y * H]);
  let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><pattern id="hx" width="14" height="12" patternUnits="userSpaceOnUse"><path d="M7 0 L14 3.5 L14 8.5 L7 12 L0 8.5 L0 3.5Z" fill="none" stroke="#ffffff0c"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#hx)"/>`;
  svg += `<polyline points="${P0.map(p => p.join(',')).join(' ')}" fill="none" stroke="#ffffff22" stroke-width="2" stroke-dasharray="4 4"/>`;
  for (let i = 0; i < n; i++) { const key = opsSec + '-' + i, t = S.terr[key] || (S.stars[key] ? 'held' : i <= prog ? 'open' : 'lock'), [x, y] = P0[i];
    const col = t === 'held' ? '#b07bff' : t === 'contest' ? '#ff4f4a' : t === 'lost' ? '#8a5a5a' : t === 'open' ? '#ffb347' : '#3a4450', sel = opsSel === i;
    svg += `<g class="mapnode ${t}" data-mi="${i}"><circle class="o" cx="${x}" cy="${y}" r="${sel ? 16 : 12}" fill="${col}22" stroke="${col}" stroke-width="${sel ? 2.5 : 1.5}"/><circle cx="${x}" cy="${y}" r="5" fill="${col}"/>${MISSIONS[opsSec][i].boss ? `<path d="M${x - 6} ${y - 18} l6 -6 l6 6" fill="none" stroke="${col}" stroke-width="2"/>` : ''}</g>` }
  $('opsMap').innerHTML = svg + `</svg><div class="ctl">EARTH CONTROL <b>${M.round(100 - held / all * 100)}%</b></div>`;
}
$('opsMap').addEventListener('click', e => { const g = e.target.closest('[data-mi]'); if (!g) return; const i = +g.dataset.mi; if (i > (S.prog[opsSec] || 0)) return; opsSel = i; renderOps(); sfx('click', .3, 1.2) });
function loadoutLine() { const j = JETS[S.jet]; return `<b>${j.name}</b> · ${ARMS[S.eq.p].name}${S.eq.s ? ' · ' + ARMS[S.eq.s].name : ''}${S.eq.u ? ' · ' + ARMS[S.eq.u].name : ''} · ${S.bombs} Nova Storm${S.bombs === 1 ? '' : 's'}` }
function renderBrief() {
  let h, extra = '';
  if (opsSel === 'g') h = `<div class="tx"><b>Gauntlet</b><div class="mu">Survive 3 minutes for a bonus.</div><div style="font-size:13px;margin-top:6px">${loadoutLine()}</div></div>`;
  else if (opsSel === 'd') { const D = dailyPlan(); h = `<div class="tx"><b>Daily Run</b><div class="mu">${D.mod.n} · ${D.mod.d}</div><div style="font-size:13px;margin-top:6px">${loadoutLine()}</div></div>` }
  else { const m = MISSIONS[opsSec][opsSel], key = opsSec + '-' + opsSel, tr = S.terr[key], canElite = (S.stars[key] || 0) > 0 && tr !== 'contest';
    if (!canElite) opsElite = false;
    h = `<div class="tx"><b>${m.n}</b><div class="mu">${tr === 'contest' ? 'Earth is retaking this region' : tr === 'lost' ? 'Earth took this back' : m.boss ? 'Boss · ' + (m.bossN || SECTORS[opsSec].boss) : m.d}</div><div style="font-size:13px;margin-top:6px">⭐ ${m.obj.t}</div><div style="font-size:13px;margin-top:4px">${loadoutLine()}</div></div>`;
    if (canElite) extra = `<div class="seg" data-k="elite" style="flex:1 1 100%"><button data-el="0" class="${opsElite ? '' : 'on'}">Normal</button><button data-el="1" class="${opsElite ? 'on' : ''}">Elite · Harder, Better Loot</button></div>` }
  $('brief').innerHTML = h + extra + `<button class="btn" data-go="hangar">Hangar</button><button class="btn pri" id="launch">Launch ▶</button>`;
}
$('secTabs').addEventListener('click', e => { const b = e.target.closest('[data-sec]'); if (!b || b.disabled) return; opsSec = +b.dataset.sec; opsSel = null; renderOps(); sfx('click', .3, 1.25); stagger('ops', ['#mList > *', '#brief']) });
$('mList').addEventListener('click', e => { const b = e.target.closest('[data-mi]'); if (!b) return; opsSel = b.dataset.mi === 'g' || b.dataset.mi === 'd' ? b.dataset.mi : +b.dataset.mi; for (const c of $('mList').children) c.classList.toggle('sel', c === b); if (opsSec < SECTORS.length) renderMap(); renderBrief(); sfx('click', .3) });
$('brief').addEventListener('click', e => {
  const el = e.target.closest('[data-el]'); if (el) { opsElite = el.dataset.el === '1'; renderBrief(); sfx('click', .3, opsElite ? .8 : 1.2); return }
  if (e.target.id !== 'launch') return;
  if (opsSel === 'd') { const D = dailyPlan(); NEXT_RUN = { mod: D.mod.k }; launch('daily', D.sec, D.idx); return }
  if (opsSel !== 'g') { const key = opsSec + '-' + opsSel; NEXT_RUN = { elite: opsElite, defend: S.terr[key] === 'contest' } }
  launch(opsSel === 'g' ? 'gauntlet' : 'mission', opsSec === 10 ? 0 : opsSec, opsSel === 'g' ? 0 : opsSel) });
function unveil(ld) { const v = $('veil'); v.classList.add('on'); ld.style.transition = 'opacity .35s'; ld.classList.add('off'); setTimeout(() => { ld.classList.remove('on'); ld.style.display = ''; ld.style.transition = ''; requestAnimationFrame(() => requestAnimationFrame(() => v.classList.remove('on'))) }, 360) }
async function launch(mode, sec, idx) {
  const m = mode === 'gauntlet' ? null : MISSIONS[sec][idx];
  const ld = $('load'); ld.classList.remove('off'); ld.classList.add('on'); ld.style.display = 'flex';
  $('ldMode').style.display = 'block'; $('ldMode').textContent = mode === 'gauntlet' ? 'GAUNTLET' : mode === 'daily' ? 'DAILY RUN · ' + m.n.toUpperCase() : SECTORS[sec].name.toUpperCase() + ' · ' + m.n.toUpperCase();
  $('ldTip').textContent = pick(TIPS); $('ldBar').style.width = '30%'; $('ldPic').style.display = 'none';
  $('result').classList.remove('on'); $('pause').classList.remove('on');
  await new Promise(r => setTimeout(r, 320));
  if (m && m.real && mode === 'mission') try { await realLoad(m.real) } catch (e) { console.warn('real strip', e) } // falls back to the usual land
  if (m && SKY[m.boss]) try { await loadWarship(m.boss) } catch (e) { console.warn('warship', e) } // the warship hull, before the warm-up draws it
  startMission(sec, idx, mode); G.hold = true;
  // warm up: draw a few frames hidden behind the loading screen so the first fight doesn't hitch
  for (const s of ['boom', 'bigboom', 'cannon', 'laser']) if (!SFX[s]) await loadSfx(s);
  warmUp(); warmScenery(); renderer.compile(scene, camera); $('ldBar').style.width = '70%';
  for (let i = 0; i < 6; i++) { renderMain(); await new Promise(r => requestAnimationFrame(r)) }
  $('ldBar').style.width = '100%'; await new Promise(r => setTimeout(r, 380));
  for (const e of document.querySelectorAll('.scr')) e.classList.toggle('on', e.id === 'hud' || e.id === 'load'); SCREEN = 'hud';
  unveil(ld);
  G.hold = false; lastT = performance.now();
}

// ================= hangar =================
let hgTab = 'jets', hgJet = S.jet, hgArm = S.eq.p, hgLookCat = 'paint', hgLookTry = null, hgSalvSlot = 'core', hgSalvSel = null;
const SCRAPV = { c: 150, u: 350, r: 800, l: 2000, x: 5000 };
$('hgTabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; hgTab = b.dataset.t; hgLookTry = null; for (const t of $('hgTabs').children) t.classList.toggle('on', t === b); renderHangar(); sfx('click', .3) });
const pips = (n, m = 5) => '<div class="pips">' + Array.from({ length: m }, (_, i) => `<i class="${i < n ? 'f' : ''}"></i>`).join('') + '</div>';
const costTag = c => `<span class="cost${S.cr < c ? ' no' : ''}"><span class="cr" style="display:inline-flex"></span>${fmt(c)}</span>`;
function statRows(rows) { return rows.map(([n, v, max, nv, txt]) => `<div class="stat"><span>${n}</span><div class="sb"><i style="width:${clamp(v / max * 100, 2, 100)}%"></i>${nv > v ? `<u style="left:${v / max * 100}%;width:${(nv - v) / max * 100}%"></u>` : ''}</div><em>${txt ?? M.round(v)}</em></div>`).join('') }
// on phones the details (upgrade and buy buttons) sit below the jet: picking a jet or weapon glides down to them
function hgPeek() { // phones: the item list is a sideways strip; keep the picked item in view and the details at the top
  if (VW() > 820) return;
  try { const on = $('hgL').querySelector('.item.on'), st = on && on.parentElement; if (!st) return; const l = on.offsetLeft - st.offsetLeft, r = l + on.offsetWidth; // only nudge the strip itself, and only if the pick is cut off
    if (l < st.scrollLeft) st.scrollTo({ left: l - 8, behavior: 'smooth' }); else if (r > st.scrollLeft + st.clientWidth) st.scrollTo({ left: r - st.clientWidth + 8, behavior: 'smooth' }) } catch (e) { } }
function renderHangar() { // 0.9.8: rebuilding the lists reset their scroll, so picking a ship made the strip jump back to the start
  const L0 = $('hgL'), R0 = $('hgR'), ss = [...L0.querySelectorAll('.strip, .seg2, .tabs2')].map(e => e.scrollLeft), lt = L0.scrollTop, rt = R0.scrollTop, same = renderHangar.tab === hgTab;
  renderHangar0(); renderHangar.tab = hgTab;
  if (same) { [...L0.querySelectorAll('.strip, .seg2, .tabs2')].forEach((e, i) => { if (ss[i] !== undefined) e.scrollLeft = ss[i] }); L0.scrollTop = lt; R0.scrollTop = rt }
}
function renderHangar0() {
  refreshTop(); $('hgWrap').dataset.t = hgTab;
  const L = $('hgL'), R = $('hgR');
  if (hgTab === 'jets') {
    L.innerHTML = '<div class="sec">Ships</div><div class="strip">' + JET_ORDER.map(k => { const j = JETS[k], own = !!S.jets[k], lock = S.lv < j.lv; return `<button class="item${hgJet === k ? ' on' : ''}${lock && !own ? ' lock' : ''}" data-jet="${k}"><span class="ic jthumb"${lock && !own ? '' : ` style="background-image:url(fx/jets/${j.spr}.webp)"`}>${lock && !own ? '🔒' : ''}</span><span class="t"><b>${j.name}</b><span>${j.cls}${own ? (S.jet === k ? ' · Flying' : ' · Owned') : lock ? ' · Level ' + j.lv : ' · ' + fmt(j.price)}</span></span></button>` }).join('') + '</div>';
    const j = JETS[hgJet], own = S.jets[hgJet], up = own || { a: 0, s: 0, e: 0, r: 0 };
    const hp = j.hp * (1 + .15 * up.a), sh = j.sh * (1 + .18 * up.s), sp = j.spd * (1 + .06 * up.e), rf = 1 + .06 * up.r;
    let h = `<div class="mu" style="font-size:13px;margin-bottom:5px">${j.perk}</div><div class="stats2">` + statRows([['Hull', hp, 300], ['Shield', sh, 250], ['Speed', sp, 1.8, 0, M.round(sp * 100) + '%'], ['Fire Rate', rf, 1.5, 0, M.round(rf * 100) + '%'], ['Nova Charge', .7 + .1 * (j.bombs + perk('pay')), 1.4, 0, M.round((.7 + .1 * (j.bombs + perk('pay'))) * 100) + '%']]) + '</div>';
    if (own) {
      h += '<div class="sec">Upgrades</div><div class="upg">' + TRACKS.map(t => { const lv = up[t.k], max = lv >= 5, c = max ? 0 : trackCost(hgJet, lv + 1); return `<div class="up"><span class="ic" style="font-size:18px">${t.ic}</span><div class="t"><b>${t.name}</b><div class="mu" style="font-size:13px">${t.d}</div>${pips(lv)}</div>${max ? '<span class="mu" style="font:400 13px Audiowide">MAX</span>' : `<button class="btn sm${S.cr < c ? ' dis' : ''}" data-cost="${c}" data-up="${t.k}">${costTag(c)}</button>`}</div>` }).join('') + '</div>';
      { const sp = SPECIALS[hgJet]; h += `<div class="sec">Obliterate Special</div><div class="statl"><b>${sp.n}</b> · ${sp.d}${S.asc[hgJet] || TRACKS.every(t => up[t.k] >= 5) ? '' : ' <span class="mu">· Max all upgrades to Ascend</span>'}</div>`;
        if (S.asc[hgJet]) h += '<div class="trait"><b>Ascended</b> · +15% damage and hull, +5% crit</div>'; else if (TRACKS.every(t => up[t.k] >= 5)) h += `<button class="btn pri" style="width:100%;margin-top:8px" data-ascend="1">Ascend · ${costTag(20000)}</button>`; }
      h += S.jet === hgJet ? '<div class="mu" style="text-align:center;margin-top:8px">Flying Now</div>' : `<button class="btn pri" style="width:100%;margin-top:8px" data-fly="${hgJet}">Fly This Ship</button>`;
    } else if (S.lv < j.lv) h += `<div class="mu" style="text-align:center;margin-top:12px">Unlocks at Pilot Level ${j.lv}</div>`;
    else h += `<button class="btn pri${S.cr < j.price ? ' dis' : ''}" data-cost="${j.price}" style="width:100%;margin-top:12px" data-buyjet="${hgJet}">Buy · ${costTag(j.price)}</button>`;
    R.innerHTML = h; setHangarJet(hgJet);
  } else if (hgTab === 'arms') {
    // no scrolling: one slot at a time, picked with a segmented control (Primary / Secondary / Support)
    const slotNow = ARMS[hgArm].slot;
    L.innerHTML = `<div class="seg armseg">${['p', 's', 'u'].map(sl => `<button data-slot="${sl}" class="${sl === slotNow ? 'on' : ''}">${SLOT_NAME[sl]}</button>`).join('')}</div><div class="strip">` + [slotNow].map(sl => ARM_ORDER[sl].map(k => { const a = ARMS[k], lv = S.arms[k] || 0, lock = !lv && S.lv < a.lv, eq = S.eq[sl] === k; return `<button class="item${hgArm === k ? ' on' : ''}${lock ? ' lock' : ''}" data-arm="${k}"><span class="ic">${a.ic}</span><span class="t"><b>${a.name}</b><span>${eq ? 'Equipped' : lv ? 'Owned' : lock ? 'Level ' + a.lv : fmt(a.price)}</span>${lv ? pips(lv) : ''}</span></button>` }).join('')).join('') + '</div>';
    const a = ARMS[hgArm], lv = S.arms[hgArm] || 0, eq = S.eq[a.slot] === hgArm, lock = !lv && S.lv < a.lv;
    let h = `<div class="sec">${SLOT_NAME[a.slot]}</div><h3 style="font-size:20px">${a.ic} ${a.name}</h3><div class="mu" style="margin:6px 0 8px">${a.d}</div>` + armStats(hgArm, lv);
    if (lock) h += `<div class="mu" style="text-align:center;margin-top:10px">Unlocks at Pilot Level ${a.lv}</div>`;
    else if (!lv) h += `<button class="btn pri${S.cr < a.price ? ' dis' : ''}" data-cost="${a.price}" style="width:100%;margin-top:10px" data-buyarm="${hgArm}">Buy · ${costTag(a.price)}</button>`;
    else {
      h += `<div class="row" style="justify-content:space-between;margin-top:8px"><span>Level ${lv}${lv >= 5 ? ' (Max)' : ''}</span>${pips(lv)}</div>`;
      if (lv < 5) { const c = armUpCost(hgArm, lv); h += `<button class="btn${S.cr < c ? ' dis' : ''}" data-cost="${c}" style="width:100%;margin-top:8px" data-uparm="${hgArm}">Upgrade to Level ${lv + 1} · ${costTag(c)}</button>` }
      h += eq ? (a.slot !== 'p' ? `<button class="btn" style="width:100%;margin-top:8px" data-uneq="${a.slot}">Unequip</button>` : '<div class="mu" style="text-align:center;margin-top:8px">Equipped</div>') : `<button class="btn pri" style="width:100%;margin-top:8px" data-eq="${hgArm}">Equip</button>`;
    }
    const bmax = JETS[S.jet].bombs + perk('pay');
    h += `<div class="sec" style="margin-top:16px">Nova Storm</div><div class="up"><span class="ic" style="font-size:18px;color:rgb(${(NOVA_LOOK[hgJet] || NOVA_LOOK.talon).c.map(v => M.round(v * 255)).join(',')})">✸</span><div class="t"><b>${(NOVA_LOOK[hgJet] || NOVA_LOOK.talon).n}</b><div class="mu" style="font-size:13px">Kills fill it. When full, tap it to fire. Charge rate ${M.round((.7 + .1 * bmax) * 100)}%.</div></div></div>`;
    R.innerHTML = h; setHangarJet(S.jet);
  } else if (hgTab === 'salv') {
    // salvage: parts torn from Earth's machines. Three slots; each part has a rarity, rolled stats and, if Exotic, a trait
    metaSave(); const list = S.salv.filter(i => i.slot === hgSalvSlot).sort((a, b) => 'xlruc'.indexOf(a.r) - 'xlruc'.indexOf(b.r)), eq = S.salvEq[hgSalvSlot];
    L.innerHTML = `<div class="seg lookseg">${SALV_SLOTS.map(([k, n]) => `<button data-sslot="${k}" class="${k === hgSalvSlot ? 'on' : ''}">${n}</button>`).join('')}</div><div class="strip">` +
      (list.length ? list.map(it => `<button class="item salv rar-${it.r}${hgSalvSel === it.id ? ' on' : ''}" data-salv="${it.id}"><span class="ic"></span><span class="t"><b>${it.n}</b><span>${eq === it.id ? 'Equipped' : RAR.find(r => r.k === it.r).n}</span></span></button>`).join('') : '<div class="mu" style="padding:10px">Destroy big targets and bosses to find parts.</div>') + '</div>';
    const it = list.find(i => i.id === hgSalvSel) || list.find(i => i.id === eq) || list[0]; let h = `<div class="sec">${SALV_SLOTS.find(s => s[0] === hgSalvSlot)[1]}</div>`;
    if (it) { const R = RAR.find(r => r.k === it.r); hgSalvSel = it.id;
      h += `<h3 style="font-size:20px;color:${R.col}">${it.n}</h3><div class="mu" style="margin-bottom:6px">${R.n}</div>` + it.st.map(([k, v]) => `<div class="statl"><b>+${v}%</b> ${SALV_STATS[it.slot].find(x => x[0] === k)[1]}</div>`).join('');
      if (it.trait) { const T = TRAITS.find(t => t.k === it.trait); h += `<div class="trait"><b>${T.n}</b> · ${T.d}</div>` }
      h += eq === it.id ? `<button class="btn" style="width:100%;margin-top:10px" data-unsalv="1">Unequip</button>` : `<button class="btn pri" style="width:100%;margin-top:10px" data-eqsalv="${it.id}">Equip</button>`;
      h += `<button class="btn sm" style="width:100%;margin-top:8px" data-scrap="${it.id}">Scrap · +${fmt(SCRAPV[it.r])}</button>` }
    R.innerHTML = h; setHangarJet(S.jet);
  } else if (hgTab === 'look') {
    // the paint shop: pick a category, tap a swatch to try it on the ship, buy once, then wear it on any ship
    const LK = lookOf(S.jet), items = LOOKS[hgLookCat], cur = LK[hgLookCat], sel = hgLookTry || cur;
    const sw = it => { if (hgLookCat === 'livery') { const z = it.set, cc = k => parseInt(k.slice(1), 16); return `<span class="ic sw" style="background:url(${shaderSwatch(z.pat === 'none' ? 'fade' : z.pat, cc(z.paint), cc(z.trim), cc(z.glow))}) center/cover;box-shadow:inset 0 0 0 2px #${z.glow.slice(1)}"></span>` }
      if (hgLookCat === 'pat') { const p0 = lookItem('paint', LK.paint).c ?? 0x9aa3ab; return `<span class="ic sw" style="background:url(${shaderSwatch(it.k, p0, lookCol('trim', LK.trim, LK) ?? 0x3b434b, lookCol('glow', LK.glow, LK))}) center/cover"></span>` }
      if (hgLookCat === 'fin') return `<span class="ic sw" style="background:radial-gradient(circle at 35% 30%,#fff ${it.k === 'chrome' ? 30 : it.k === 'gloss' ? 18 : 4}%,${it.k === 'stealth' ? '#1a1c20' : '#7d8790'} 60%,#2a2f35)"></span>`;
      if (hgLookCat === 'trail') return `<span class="ic sw" style="background:${it.k === 'prism' ? 'conic-gradient(#ff4b4b,#ffd24a,#5cff8a,#46c8ff,#b07bff,#ff4b4b)' : it.k === 'embers' ? 'radial-gradient(#ffd27a,#d0461c)' : it.k === 'none' ? '#20252b' : 'linear-gradient(0deg,#46c8ff00,#46c8ff)'}"></span>`;
      const c = hgLookCat === 'glow' ? lookCol('glow', it.k, LK) : hgLookCat === 'trim' && it.k === 'hull' ? lookCol('trim', 'hull', LK) : it.c, hex = c == null ? null : '#' + new THREE.Color(c).getHexString();
      return `<span class="ic sw${hgLookCat === 'glow' ? ' gl' : ''}" style="background:${hex || 'linear-gradient(135deg,#9aa3ab 50%,#4a5158 50%)'};--g:${hex || '#fff'}"></span>` };
    L.innerHTML = `<div class="seg lookseg">${LOOK_CATS.map(([c, n]) => `<button data-lcat="${c}" class="${c === hgLookCat ? 'on' : ''}">${n}</button>`).join('')}</div><div class="strip${hgLookCat === 'livery' ? ' livgrid' : ''}">` + items.map(it => { const own = it.ach ? !!S.lookOwn[hgLookCat + ':' + it.k] : !it.price || S.lookOwn[hgLookCat + ':' + it.k], lock = !own && (it.ach || S.lv < (it.lv || 0));
      return `<button class="item${sel === it.k ? ' on' : ''}${hgLookTry === it.k && it.k !== cur ? ' try' : ''}${lock ? ' lock' : ''}" data-look="${it.k}">${sw(it)}<span class="t"><b>${it.n}</b><span>${cur === it.k ? 'Equipped' : own ? 'Owned' : it.ach ? 'Feat' : lock ? 'Level ' + it.lv : fmt(it.price)}</span></span></button>` }).join('') + '</div>';
    const it = items.find(i => i.k === sel) || items[0], own = it.ach ? !!S.lookOwn[hgLookCat + ':' + it.k] : !it.price || S.lookOwn[hgLookCat + ':' + it.k], lock = !own && (it.ach || S.lv < (it.lv || 0));
    let h = `<div class="sec">${LOOK_CATS.find(c => c[0] === hgLookCat)[1]}</div><h3 style="font-size:20px">${it.n}</h3><div class="lookbar">${LOOK_CATS.map(([c, n]) => `<span>${n} <b>${lookItem(c, LK[c]).n}</b></span>`).join('')}</div>`;
    if (it.k === cur) h += '<div class="mu" style="text-align:center;margin-top:10px">Equipped</div>';
    else if (lock) h += `<div class="mu" style="text-align:center;margin-top:10px">${it.ach ? 'Earn It · ' + ACH.find(a => a.k === it.ach).d : 'Unlocks at Pilot Level ' + it.lv}</div>`;
    else if (own) h += `<button class="btn pri" style="width:100%;margin-top:10px" data-wearlook="${it.k}">Equip</button>`;
    else h += `<button class="btn pri${S.cr < it.price ? ' dis' : ''}" data-cost="${it.price}" style="width:100%;margin-top:10px" data-buylook="${it.k}">Buy · ${costTag(it.price)}</button>`;
    h += `<button class="btn sm" style="width:100%;margin-top:8px" id="lookRand">Randomise</button>`;
    R.innerHTML = h; hgSetJet(S.jet);
  } else {
    const need = xpNeed(S.lv);
    L.innerHTML = `<div class="sec">Call Sign</div><input type="text" id="pName" maxlength="14" value="${(S.name || '').replace(/"/g, '')}"><div class="sec">Pilot Level ${S.lv}</div><div class="xpbar"><i style="width:${S.lv >= MAX_LV ? 100 : S.xp / need * 100}%"></i></div><div class="mu" style="font-size:13px;margin-top:4px">${S.lv >= MAX_LV ? 'Max Level' : fmt(S.xp) + ' / ' + fmt(need) + ' XP'}</div><div class="sec">Perk Points</div><div style="font:400 28px Audiowide;color:var(--am)">${S.pts}</div><button class="btn sm" style="margin-top:10px;width:100%" id="respec">Reset Perks</button><div class="sec">Cards · ${Object.keys(S.cards || {}).length} / ${CARDS.length}</div><div class="achl">${CARDS.filter(c => S.cards && S.cards[c.k]).map(c => `<span class="ok">◆</span><span>${c.n} · ${c.d}</span>`).join('')}<span class="no">◇</span><span class="no">${CARDS.length - Object.keys(S.cards || {}).length} more · Three-star missions to earn</span></div><div class="sec">Feats · ${ACH.filter(a => S.ach && S.ach[a.k]).length} / ${ACH.length}</div><div class="achl chips">${ACH.map(a => `<span class="${S.ach && S.ach[a.k] ? 'ok' : ''}" title="${a.d}">${a.n}</span>`).join('')}</div><div class="sec">Service Record</div><div class="mu" style="font-size:13px">Stars ${Object.values(S.stars).reduce((a, b) => a + b, 0)} / ${MISSIONS.flat().length * 3} · Gauntlet Best ${fmt(S.gauntlet || 0)}</div>`;
    $('pName').addEventListener('change', e => { S.name = e.target.value.trim().slice(0, 14) || 'Pilot'; save(); refreshTop() });
    $('respec').addEventListener('click', () => { let n = 0; for (const k in S.perks) n += S.perks[k]; S.perks = {}; S.pts += n; save(); renderHangar(); toast(n ? n + ' Points Returned' : 'No Perks to Reset') });
    R.innerHTML = '<div class="perkgrid">' + Object.entries(PERKS).map(([b, br]) => `<div class="pcol"><h4 style="color:${br.col}">${br.name} · ${branchPts(b)}</h4>` + br.list.map(p => { const r = perk(p.k), max = r >= p.max, lock = branchPts(b) < p.req, can = !max && !lock && S.pts > 0; return `<button class="perk${max ? ' max' : ''}${lock ? ' lock' : ''}${can ? ' can' : ''}" data-perk="${b}:${p.k}"><b>${p.name} ${r}/${p.max}</b><span>${p.d}${lock ? '<br>Needs ' + p.req + ' Points in ' + br.name : ''}</span></button>` }).join('') + '</div>').join('') + '</div>';
    setHangarJet(S.jet);
  }
}
function armStats(k, lv) {
  const L = M.max(1, lv), n = M.min(5, L + 1), nv = lv && lv < 5;
  const rows = {
    vulcan: [['Damage', 3.4 * [2, 3, 4, 5, 6][L - 1], 25, nv ? 3.4 * [2, 3, 4, 5, 6][n - 1] : 0, [2, 3, 4, 5, 6][L - 1] + ' guns'], ['Spread', L, 5, nv ? n : 0, '']],
    laser: [['Damage', 12 + L * 2.5, 30, nv ? 12 + n * 2.5 : 0], ['Pierce', 1 + M.floor(L / 2), 4, nv ? 1 + M.floor(n / 2) : 0]],
    scatter: [['Pellets', 4 + L, 10, nv ? 4 + n : 0], ['Spread', .5 + L * .05, 1, nv ? .5 + n * .05 : 0, '']],
    plasma: [['Damage', 16 + L * 3, 35, nv ? 16 + n * 3 : 0], ['Blast', 3 + L * .3, 5, nv ? 3 + n * .3 : 0, '']],
    homing: [['Seekers', 2 + L, 7, nv ? 2 + n : 0], ['Damage', 12 + L * 3, 30, nv ? 12 + n * 3 : 0]],
    rockets: [['Jumps', 3 + L, 8, nv ? 3 + n : 0], ['Damage', 14 + L * 4, 36, nv ? 14 + n * 4 : 0]],
    bombs: [['Damage', 60 + L * 18, 150, nv ? 60 + n * 18 : 0], ['Width', 2.4 + L * .3, 4, nv ? 2.4 + n * .3 : 0, '']],
    drones: [['Damage', 2.4 + L * .8, 7, nv ? 2.4 + n * .8 : 0, '']],
    barrier: [['Blocks', 1 + M.floor(L / 2), 3, nv ? 1 + M.floor(n / 2) : 0], ['Recharge', 11 - L, 11, 0, (11 - L) + 's']],
    magnet: [['Range', 10 + L * 2.5, 23, nv ? 10 + n * 2.5 : 0], ['Bonus', 10 + L * 2, 20, nv ? 10 + n * 2 : 0, '+' + (10 + L * 2) + '%']],
    nanites: [['Repair', .45 + L * .3, 2, nv ? .45 + n * .3 : 0, (.45 + L * .3).toFixed(1) + '/s']],
  }[k];
  return statRows(rows.map(r => [r[0], r[1], r[2], r[3], r[4] === '' ? (+r[1]).toFixed(1).replace('.0', '') : r[4]]));
}
$('hangar').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (t.classList.contains('dis')) { const need = +d.cost - S.cr; deny(t, need > 0 ? 'Need ' + fmt(need) + ' more credits' : ''); return }
  if (d.jet) { hgJet = d.jet; renderHangar(); sfx('click', .3); hgPeek() }
  else if (d.up) { const lv = S.jets[hgJet][d.up], c = trackCost(hgJet, lv + 1); if (S.cr >= c && lv < 5) { S.cr -= c; S.jets[hgJet][d.up]++; save(); sfx('pickup', .6, .9); toast(TRACKS.find(x => x.k === d.up).name + ' Level ' + (lv + 1)); renderHangar() } }
  else if (d.fly) { S.jet = d.fly; S.bombs = M.min(S.bombs, JETS[S.jet].bombs + perk('pay')); save(); sfx('boost', .4); renderHangar() }
  else if (d.buyjet) { const j = JETS[d.buyjet]; if (S.cr >= j.price) { S.cr -= j.price; S.jets[d.buyjet] = { a: 0, s: 0, e: 0, r: 0 }; S.jet = d.buyjet; save(); sfx('pickup', .7, .7); toast(j.name + ' Unlocked'); renderHangar() } }
  else if (d.arm) { hgArm = d.arm; renderHangar(); sfx('click', .3); hgPeek() }
  else if (d.sslot) { hgSalvSlot = d.sslot; hgSalvSel = null; renderHangar(); sfx('click', .3, 1.2) }
  else if (d.salv) { hgSalvSel = d.salv; renderHangar(); sfx('click', .3, 1.1) }
  else if (d.eqsalv) { S.salvEq[hgSalvSlot] = d.eqsalv; save(); renderHangar(); sfx('boost', .4, 1.2) }
  else if (d.unsalv) { delete S.salvEq[hgSalvSlot]; save(); renderHangar() }
  else if (d.scrap) { const it = S.salv.find(i => i.id === d.scrap); if (it) { S.cr += SCRAPV[it.r]; S.salv = S.salv.filter(i => i !== it); for (const k in S.salvEq) if (S.salvEq[k] === it.id) delete S.salvEq[k]; hgSalvSel = null; save(); sfx('pickup', .4, .9); renderHangar() } }
  else if (d.ascend) { const c = 20000; if (S.cr >= c) { S.cr -= c; S.asc[hgJet] = 1; save(); sfx('nuke', .5, 1.2); sfx('boost', .6, .8); toast(JETS[hgJet].name + ' Ascended'); renderHangar() } else deny(t, 'Need ' + fmt(c - S.cr) + ' more credits') }
  else if (d.lcat) { hgLookCat = d.lcat; hgLookTry = null; renderHangar(); sfx('click', .3, 1.2) }
  else if (d.look) { const it = lookItem(hgLookCat, d.look); hgLookTry = d.look; renderHangar(); sfx('click', .3, 1.1); hgSpark && HG && HG.ship && hgSpark(HG.ship.position, 14) }
  else if (d.buylook) { const it = lookItem(hgLookCat, d.buylook); if (S.cr >= it.price) { S.cr -= it.price; S.lookOwn[hgLookCat + ':' + it.k] = 1; wearLook(hgLookCat, it.k); sfx('pickup', .6, 1.1); toast(it.n + ' Equipped') } }
  else if (d.wearlook) { wearLook(hgLookCat, d.wearlook); sfx('boost', .35, 1.3) }
  else if (t.id === 'lookRand') { const o = S.look[S.jet] || (S.look[S.jet] = {}), tr = o.trail; Object.assign(o, genLivery(Math.random, pick(Object.keys(LIV_FAM)))); o.livery = 'rand'; if (tr) o.trail = tr; save(); hgLookTry = null; renderHangar(); sfx('uiswoosh', .3, 1.2) }
  else if (d.slot) { hgArm = S.eq[d.slot] || ARM_ORDER[d.slot][0]; renderHangar(); sfx('click', .3) }
  else if (d.buyarm) { const a = ARMS[d.buyarm]; if (S.cr >= a.price) { S.cr -= a.price; S.arms[d.buyarm] = 1; S.eq[a.slot] = d.buyarm; save(); sfx('pickup', .7, .8); toast(a.name + ' Equipped'); renderHangar() } }
  else if (d.uparm) { const lv = S.arms[d.uparm], c = armUpCost(d.uparm, lv); if (S.cr >= c && lv < 5) { S.cr -= c; S.arms[d.uparm]++; save(); sfx('pickup', .6, .9); renderHangar() } }
  else if (d.eq) { S.eq[ARMS[d.eq].slot] = d.eq; save(); sfx('click', .4); renderHangar() }
  else if (d.uneq) { S.eq[d.uneq] = null; save(); renderHangar() }
  else if (d.bomb !== undefined) { if (S.cr >= BOMB_COST) { S.cr -= BOMB_COST; S.bombs++; save(); sfx('pickup', .5); renderHangar() } }
  else if (d.perk) { const [b, k] = d.perk.split(':'), p = PERKS[b].list.find(x => x.k === k); if (S.pts > 0 && perk(k) < p.max && branchPts(b) >= p.req) { S.perks[k] = perk(k) + 1; S.pts--; save(); sfx('pickup', .5, 1.2); renderHangar() } }
});
function setHangarJet(k) { hgSetJet(k) }
let hgOn = false;
function hangarScene(on) { hgOn = on }
function wearLook(cat, k) { const o = S.look[S.jet] || (S.look[S.jet] = {}); o[cat] = k; if (cat === 'livery') Object.assign(o, lookItem('livery', k).set); hgLookTry = null; save(); renderHangar() }

// ================= settings =================
// the controls list in Settings: action, controller, keyboard (touch: drag to fly and fire, double tap to roll, buttons on screen)
const CTL_HELP = [['Fly', 'Left Stick or D-Pad', 'WASD or Arrows'], ['Fire', 'RT, LT or X', 'Z, J or Enter'], ['Roll', 'A or RB', 'Space or Shift'],
  ['Nova Storm', 'B or LB', 'B or X'], ['Obliterate', 'Y', 'F or E'], ['Pause', 'Start', 'Esc or P'], ['Menus', 'Stick, A Pick, B Back', 'Arrows, Enter, Esc'],
  ['Turn Hangar Ship', 'Right Stick', 'Drag'], ['Sliders', 'Left and Right', 'Left and Right']];
function applyMotion() { document.body.classList.toggle('rmo', !!S.set.rmo) }
// browser full screen (computers): Settings > Display > Full Screen; Esc or the browser's own exit also leaves it
function setFull(on) { try { if (on && !document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => { }) } catch (e) { } }
document.addEventListener('fullscreenchange', () => { const g = document.querySelector('#setBox .seg[data-k="fs"]'); if (g) for (const c of g.children) c.classList.toggle('on', +c.dataset.v === (document.fullscreenElement ? 1 : 0)) });
function applyHand() { $('hud').classList.toggle('lefty', S.set.hand === 'l') }
function openSettings() {
  const s = S.set; if (s.lock === undefined) s.lock = 1; if (s.story === undefined) s.story = 1; if (s.voice === undefined) s.voice = 1; if (s.arc === undefined) s.arc = 0; if (s.hand === undefined) s.hand = 'r'; if (s.wide === undefined) s.wide = 1; s.fs = document.fullscreenElement ? 1 : 0; const seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${s[k] == v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  $('setBox').innerHTML = `<div class="grp">Sound</div><span>Music</span><input type="range" min="0" max="1" step=".05" value="${s.mus}" data-r="mus"><span>Effects</span><input type="range" min="0" max="1" step=".05" value="${s.sfx}" data-r="sfx"><span>Radio Voices</span>${seg('voice', [[1, 'On'], [0, 'Off']])}<div class="grp">Controls</div><span>Touch Speed</span><input type="range" min=".6" max="1.6" step=".05" value="${s.sens}" data-r="sens"><span>Lock-On</span>${seg('lock', [[1, 'On'], [0, 'Off']])}<span>Vibration</span>${seg('hap', [[1, 'On'], [0, 'Off']])}<span>Button Side</span>${seg('hand', [['r', 'Right'], ['l', 'Left']])}<div class="grp">Gameplay</div><span>Difficulty</span>${seg('diff', [[1, 'Easy'], [2, 'Normal'], [3, 'Hard']])}<span>Arcade Mode</span>${seg('arc', [[1, 'On'], [0, 'Off']])}<span>Story</span>${seg('story', [[1, 'On'], [0, 'Off']])}<div class="grp">Display</div><span>Quality</span>${seg('q', [['auto', 'Auto'], ['high', 'High'], ['low', 'Low']])}<span>Screen Shake</span>${seg('shake', [[1, 'On'], [0, 'Off']])}<span>Reduce Motion</span>${seg('rmo', [[1, 'On'], [0, 'Off']])}${IS_PC() ? `<span>Screen</span>${seg('wide', [[1, 'Wide'], [0, 'Column']])}` : ''}${IS_PC() && document.fullscreenEnabled ? `<span>Full Screen</span>${seg('fs', [[1, 'On'], [0, 'Off']])}` : ''}<div class="grp">How To Fly</div>${CTL_HELP.map(([a, pad, kb]) => `<span>${a}</span><span class="ckey"><b>${pad}</b><i>${kb}</i></span>`).join('')}<div class="grp">Pilot</div><span>Reset Progress</span><button class="btn sm" id="wipe">Reset</button>`;
  $('settings').classList.add('on');
}
$('setBox').addEventListener('input', e => { const k = e.target.dataset.r; if (!k) return; S.set[k] = +e.target.value; if (k === 'mus') MUS.vol(); save() });
$('setBox').addEventListener('click', e => {
  const b = e.target.closest('.seg button'); if (b) { const k = b.parentNode.dataset.k, v = b.dataset.v; S.set[k] = isNaN(+v) ? v : +v; for (const c of b.parentNode.children) c.classList.toggle('on', c === b); save(); if (k === 'q') applyQuality(); if (k === 'hand') applyHand(); if (k === 'rmo') applyMotion(); if (k === 'wide') resize(true); if (k === 'fs') setFull(S.set.fs); sfx('click', .3) }
  if (e.target.id === 'wipe') { if (e.target.dataset.sure) { const set = S.set; S = DEF_SAVE(); S.set = set; save(); toast('Progress Reset'); $('settings').classList.remove('on'); $('namer').classList.add('on') } else { e.target.dataset.sure = 1; e.target.textContent = 'Tap Again'; e.target.style.background = '#a3302a' } }
});
$('setDone').addEventListener('click', () => { $('settings').classList.remove('on'); refreshTop() });
$('nameOk').addEventListener('click', () => { S.name = $('nameIn').value.trim().slice(0, 14) || 'Maverick'; save(); $('namer').classList.remove('on'); refreshTop(); sfx('boost', .4) });

// ================= pause and results =================
function pauseGame(on) {
  if (!G.on || G.ending && on) return;
  // the boon pick holds the game paused on its own: Start or Esc there must not unpause behind the open panel
  if ($('boons').classList.contains('on')) return;
  G.paused = on; $('pause').classList.toggle('on', on);
  if (on) { $('pInfo').textContent = G.mis.n + ' · ' + fmt(G.cr) + ' Credits Earned'; MUS.duck(true) } else { MUS.duck(false); lastT = performance.now(); gpSync(); $('settings').classList.remove('on') } // Start from Settings-over-Pause resumes cleanly
}
$('pauseB').addEventListener('click', () => pauseGame(true));
$('pRes').addEventListener('click', () => pauseGame(false));
$('pSet').addEventListener('click', openSettings);
$('pQuit').addEventListener('click', () => { pauseGame(false); G.failT = 0; P.alive = false; showResult(false) });
$('rRetry').addEventListener('click', () => { NEXT_RUN = { elite: G.elite, defend: G.defend, mod: G.mod }; launch(G.mode, G.sec, G.idx) });
$('rHangar').addEventListener('click', () => { $('result').classList.remove('on'); show('hangar') });
$('rNext').addEventListener('click', () => { let s = G.sec, i = G.idx + 1; if (i >= MISSIONS[s].length) { s++; i = 0 } opsSec = s; opsSel = i; launch('mission', s, i) });
// touch buttons fire on press (no tap delay); the canvas drag keeps working under other fingers
for (const [id, k] of [['aBomb', 'bomb'], ['aRoll', 'roll'], ['aOd', 'od']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); IN[k] = true; unlockAudio() });

// ================= HUD =================
const hudC = {};
// Drive button pressed before it's charged: it shakes and tells you how far along it is
// ---- story comms: types out one short line, holds, closes. Lines queue so nothing talks over anything ----
const CQ = []; let cBusy = 0, cT = null, cLast = 0;
const SPK = { HIVE: ['HIVE', 'hive', '#c46bff'], gen: ['GEN. HALLORAN', 'gen', '#ffb347'], sgt: ['OVERWATCH', 'sgt', '#ffb347'] };
function comms(who, line, pri, spk) {
  if (S.set.story === 0 || SHOWCASE || !G.on || G.tut === 1) return; // opening tutorial: the Hive's first word is the bomb lesson
  if (!pri && (cBusy || G.t - cLast < 9)) return; // chatter waits its turn; story beats queue
  if (cBusy) { if (CQ.length < 2) CQ.push([who, line, spk]); return }
  cBusy = 1; cLast = G.t; const e = $('comms'), hive = who === 'HIVE';
  e.className = hive ? 'hive' : 'earth'; e.style.setProperty('--cc', hive ? '#c46bff' : '#ffb347');
  const sp = SPK[hive ? 'HIVE' : spk || 'sgt']; const vd = voxSay(hive ? 'hive' : spk || 'sgt', line); e.querySelector('b').textContent = sp[0]; e.querySelector('img').src = 'fx/p_' + sp[1] + '.webp'; const tx = e.querySelector('.tx'); tx.textContent = '';
  void e.offsetWidth; e.classList.add('on'); sfx('click', .18, hive ? .6 : .8); if (!hive) sfx('uiswoosh', .08, .6);
  let i = 0; clearInterval(cT); cT = setInterval(() => { i += 2; tx.textContent = line.slice(0, i);  if (i >= line.length) { clearInterval(cT); e.classList.add('done');
    setTimeout(() => { e.classList.remove('on'); setTimeout(() => { cBusy = 0; const n = CQ.shift(); if (n) comms(n[0], n[1], 1, n[2]) }, 300) }, M.max(1500 + line.length * 38, vd * 1000 - line.length * 14 + 500)) } }, 28);
}
function commsReset() { CQ.length = 0; clearInterval(cT); cBusy = 0; cLast = -99; $('comms').classList.remove('on') }
function storyBeat(k) { if (G.mode === 'gauntlet') { if (k === 's') setTimeoutG(() => comms(...pick(CHATTER.gauntlet), 1), 2.8); return } const st = STORY[G.sec] && STORY[G.sec][G.idx]; if (st && st[k]) comms(st[k][0], st[k][1], 1, k === 's' || k === 'b' ? 'gen' : 'sgt') }
function chatter(kind) { const L = CHATTER[kind]; if (L && M.random() < .55) comms(...pick(L)) }
function objShort() { const o = G.mis.obj; switch (o.k) { case 'ground': return 'Ground ' + G.ground + '/' + o.v; case 'boats': return 'Boats ' + G.boats + '/' + o.v; case 'fuel': return 'Fuel ' + G.fuel + '/' + o.v; case 'air': return 'Air ' + G.air + '/' + o.v; case 'combo': return 'Combo x' + G.best + '/' + o.v; case 'hits': return 'Hits ' + (G.hitsTaken || 0) + '/' + o.v; case 'time': return M.floor(G.t) + '/' + o.v + 's' } return o.t }
function driveNope() { const b = $('aOd'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); sfx('beep', .3, .7); buzz(1) }
function hudSet(id, v, f) { if (hudC[id] === v) return; hudC[id] = v; f($(id), v) }
// Halo-style damage: the screen edges go red as the hull takes damage and clear as it heals; shield hits flash blue
let dmgVis = -1, shVis = 0;
function damageView(dt) {
  const d = P.alive ? 1 - P.hp / P.hpMax : 0, pulse = d > .6 ? .12 * M.sin(performance.now() / 160) : 0;
  const v = M.round(M.min(1, M.pow(d, 1.15) * 1.05 + pulse) * 100) / 100;
  if (v !== dmgVis) { dmgVis = v; $('dmgV').style.opacity = M.max(0, v) }
  shVis = M.max(0, shVis - dt * 2.4); const sv = M.round(shVis * 50) / 50; $('shV').style.opacity = sv;
}
function shieldHit(broke) { shVis = broke ? 1 : M.max(shVis, .6) }
function updateHud() {
  damageView(1 / 60);
  hudSet('hpI', M.round(P.hp / P.hpMax * 200) / 200, (e, v) => e.style.transform = `scaleX(${v})`);
  hudSet('shI', M.round(P.sh / P.shMax * 200) / 200, (e, v) => e.style.transform = `scaleX(${v})`);
  hudSet('odI', M.round(P.od) / 100, (e, v) => e.style.transform = `scaleX(${v})`);
  hudSet('score', G.score, (e, v) => e.textContent = fmt(v));
  hudSet('hudCr', G.cr, (e, v) => e.textContent = fmt(v));
  hudSet('combo', G.combo, (e, v) => { $('comboT').textContent = 'Combo ×' + v; e.classList.toggle('on', v > 1) });
  hudSet('comboBar', G.combo > 1 ? M.round(M.max(0, G.comboT) / 2.4 * 50) / 50 : 0, (e, v) => e.style.transform = `scaleX(${v})`);
  hudSet('hpN', M.max(0, M.ceil(P.hp / P.hpMax * 100)), (e, v) => { e.textContent = v; e.style.color = v <= 25 ? '#ff6a4a' : '' });
  hudSet('shN', M.max(0, M.ceil(P.sh / P.shMax * 100)), (e, v) => e.textContent = v);
  hudSet('odN', M.floor(P.od), (e, v) => e.textContent = v);
  hudSet('bombN', P.nova >= 100 ? '' : M.floor(P.nova) + '%', (e, v) => e.textContent = v);
  hudSet('aBomb', P.nova >= 100 ? 1 : 0, (e, v) => { e.classList.toggle('rdy', v === 1); $('bombLb').textContent = v ? 'Ready' : 'Nova Storm' });
  hudSet('bombFill', M.round(M.min(100, P.nova)) / 100, (e, v) => $('aBomb').style.setProperty('--p', v));
  hudSet('aOd', P.odT > 0 ? 2 : P.od >= 100 ? 1 : 0, (e, v) => { e.classList.toggle('rdy', v === 1); e.classList.toggle('live', v === 2); $('odLb').textContent = v === 1 ? 'Ready' : 'Obliterate' });
  hudSet('odFill', P.odT > 0 ? M.round(P.odT / 6 * 50) / 50 : M.round(M.min(100, P.od)) / 100, (e, v) => $('aOd').style.setProperty('--od', v));
  hudSet('odPc', P.odT > 0 ? M.ceil(P.odT) + 's' : P.od >= 100 ? '' : M.floor(P.od) + '%', (e, v) => e.textContent = v);
  hudSet('rollcd', M.round(P.rollCd / P.rollMax * 40), (e, v) => $('aRoll').style.setProperty('--cd', v / 40));
  hudSet('obj', objShort() + (objDone() ? ' ✔' : ''), (e, v) => e.textContent = v);
  hudSet('side', '', (e, v) => e.textContent = v);
  if (G.boss) { const B = G.boss, hp = B.parts.reduce((a, p) => a + M.max(0, p.hp), 0) + M.max(0, B.core.hp); hudSet('bossI', M.round(hp / B.hpMax * 300) / 300, (e, v) => e.style.transform = `scaleX(${v})`) }
}

// studio tools
if (window.JSSDEV) JSSDEV.setup({
  game: 'Storm Talon', logo: '.logo',
  save: () => { save(); try { refreshTop() } catch (e) { } try { if ($('hangar') && !$('hangar').hidden) renderHangar() } catch (e) { } },
  reset: () => { DBG.god = false },
  actions: [
    { label: '+ 100,000 Credits', run: () => { S.cr += 100000 }, done: 'Added 100,000 credits.' },
    { label: '+ 1,000,000 Credits', run: () => { S.cr += 1000000 }, done: 'Added 1,000,000 credits.' },
    { label: 'Unlock All Jets', run: () => { for (const k in JETS) if (!S.jets[k]) S.jets[k] = { a: 0, s: 0, e: 0, r: 0 } }, done: 'Every jet unlocked.' },
    { label: 'Unlock All Weapons', run: () => { for (const k in ARMS) if (!S.arms[k]) S.arms[k] = 1 }, done: 'Every weapon unlocked.' },
    { label: 'Max This Jet', run: () => { const u = S.jets[S.jet]; for (const k in u) u[k] = 5; for (const k in S.arms) S.arms[k] = 5 }, done: 'Jet and weapons maxed.' },
    { label: 'Unlock All Sectors', run: () => { SECTORS.forEach((s, i) => { if ((S.prog[i] || 0) < 5) S.prog[i] = 5 }) }, done: 'Every sector open.' },
    { label: 'No Damage', toggle: { get: () => !!DBG.god, set: v => { DBG.god = !!v } } },
  ]
});

for (const n of ['hive', 'gen', 'sgt']) { const im = new Image(); im.src = 'fx/p_' + n + '.webp' }

$('boonBox').addEventListener('click', e => { const b = e.target.closest('[data-boon]'); if (b) takeBoon(b.dataset.boon) });

// ----- Jakey Snakey Control Kit (Dec 10): Storm Talon's action buttons as amber jet-HUD shields; Bomb is the hero -----
// The kit only restyles: every button keeps its id, position, size, handlers, label, counter, cooldown and Obliterate charge
// 0.13.0: Storm Talon draws its own round glass buttons with charge rings (Jacob: "The buttons are ugly"); the kit's hexagons are off here

// Shader and texture warm-up (0.9.5): every enemy type, each model variant and its hit-flash look are built and drawn once
// behind the loading screen, then removed. Before this, the first tank, walker or gunship of a mission compiled its
// shaders and uploaded its pictures mid-fight: a hitch of a tenth of a second or more on the iPad, the "choppy" feel.
let warmed = 0;
// 0.9.11 (Jacob: "only a few slight twitches in the start" on the phone): town blocks, ruins, rubble, trees, rocks and
// the explosion layers each had their shaders built and textures sent to the graphics chip the first time they showed
// up mid-fight. Every launch now draws each of them once behind the loading screen (cheap after the first time).
function warmScenery() {
  try { bldInit() } catch (e) { }
  packFill(); const set = [];
  for (const k of PK) { const tw = k.tw; set.push([tw, tw.visible, tw.count]); tw.visible = true; tw.count = M.max(1, tw.count) }
  const fx = P.z - 4; boom(0, AIR, fx, 1.6, 1); shockwave(0, AIR, fx, 8); updateFx(1 / 60);
  PKHOLD = true; renderer.compile(scene, camera); renderMain(); renderMain(); PKHOLD = false;
  for (const [tw, v, c] of set) { tw.visible = v; tw.count = c }
  clearFx();
}
function warmUp() {
  if (warmed > 2) return; warmed++;
  const keep = ENEMIES.slice(), sp = G.spawned, made = [], z0 = W.s - (P.z - 6);
  for (const t in GROUNDS) for (let i = 0; i < 3; i++) { try { made.push(spawnGround(t, rnd(-5, 5), z0 + rnd(-5, 5), { land: 1 })) } catch (e) { } }
  for (const t in FOES) { try { made.push(spawnAir(t, rnd(-5, 5), P.z - 8, null)) } catch (e) { } }
  renderer.compile(scene, camera); renderMain();
  for (const e of made) flashEnemy(e); renderMain();
  for (const e of made) { for (const [o, m] of e.mats) o.material = m; charMats(e) } renderMain(); // burnt wreck look
  for (const e of made) { e.flashT = 0; const J = e.m.userData.jet; if (J && !J.shared) { for (const k of ['main', 'sec', 'acc']) J.mats[k].emissive.setRGB(0, 0, 0) } else for (const [o, m] of e.mats) o.material = m; removeEnemy(e) }
  ENEMIES.length = 0; ENEMIES.push(...keep); G.spawned = sp;
  // this mission's boss: built once and drawn (out of sight of the player, behind the loading screen), then thrown away
  if (G.mis && G.mis.boss && !G.boss) { try { const ox = G.bossObj; spawnBoss(G.mis.boss); const B = G.boss; B.root.position.set(0, B.y || 0, P.z - 20); renderer.compile(scene, camera); renderMain(); scene.remove(B.root); G.bossObj = ox; G.boss = null; G.bossDue = false; $('boss').style.display = 'none'; ENEMIES.length = 0; ENEMIES.push(...keep); G.spawned = sp } catch (e) { console.warn('boss warm-up', e) } }
}
