// ================= meta: everything that makes a run worth replaying =================
// Salvage loot, ship ascension, mid-mission boons, medal chains, Break mode, captured escorts, secret pods and cards,
// boss shield generators and beams, per-ship Drive specials, dynamic music, HIVE sass, Arcade mode, Elite and Defend
// missions, the Daily Run, the invasion map's counter-attacks and achievement shaders.

// ---------- data ----------
const RAR = [
  { k: 'c', n: 'Common', col: '#c9d1d9', w: 50, rolls: 1, mag: 1 },
  { k: 'u', n: 'Uncommon', col: '#5fe08a', w: 30, rolls: 2, mag: 1.2 },
  { k: 'r', n: 'Rare', col: '#4fa8ff', w: 14, rolls: 2, mag: 1.5 },
  { k: 'l', n: 'Legendary', col: '#b07bff', w: 5, rolls: 3, mag: 1.8 },
  { k: 'x', n: 'Exotic', col: '#ffc23a', w: 1, rolls: 3, mag: 2.2, trait: 1 },
];
const SALV_SLOTS = [['core', 'Core'], ['plate', 'Plating'], ['emit', 'Emitter']];
const SALV_NAMES = { core: ['Reactor Core', 'Fusion Heart', 'Singularity Cell', 'Void Battery'], plate: ['Hull Plating', 'Bio-Carapace', 'Phase Armour', 'Shard Mail'], emit: ['Beam Emitter', 'Pulse Coil', 'Lattice Focus', 'Nova Lens'] };
// stat rolls: [key, label, base %]
const SALV_STATS = { core: [['dmg', 'Damage', 4], ['rof', 'Fire Rate', 4], ['drv', 'Obliterate Charge', 8]], plate: [['hp', 'Hull', 6], ['heal', 'Repair', 10], ['cr', 'Credits', 5]], emit: [['dmg', 'Damage', 3], ['crit', 'Crit', 2], ['mag', 'Pickup Range', 15]] };
const TRAITS = [
  { k: 'chain', n: 'Arc Chain', d: 'Hits can arc to a nearby enemy' },
  { k: 'leech', n: 'Siphon', d: 'Kills repair your hull' },
  { k: 'nova', n: 'Death Nova', d: 'Kills can burst and hurt others' },
  { k: 'split', n: 'Splinter', d: 'Missiles split in two' },
  { k: 'echo', n: 'Echo Rounds', d: 'Every fifth round is heavy' },
];
const BOONS = [
  { k: 'dmg', n: 'Fury', d: '+30% damage', ic: '✦' }, { k: 'rof', n: 'Frenzy', d: '+30% fire rate', ic: '⚡' },
  { k: 'pierce', n: 'Lancer', d: 'Bolts pierce one target', ic: '➶' }, { k: 'blast', n: 'Volatile', d: 'Kills explode', ic: '✸' },
  { k: 'wing', n: 'Wing Pair', d: 'Wingmen for the rest of the run', ic: '◈' }, { k: 'aegis', n: 'Ward', d: 'Aegis every 15 s', ic: '◎' },
  { k: 'drive', n: 'Surge', d: 'Obliterate charges twice as fast', ic: '⟳' }, { k: 'medal', n: 'Midas', d: 'Medals worth double', ic: '◆' },
  { k: 'magnet', n: 'Tractor', d: 'Huge pickup range', ic: '⊕' }, { k: 'heal', n: 'Regrowth', d: 'Hull heals while firing', ic: '✚' },
  { k: 'barrel', n: 'Extra Barrel', d: '+1 gun level', ic: '⁞' }, { k: 'chain', n: 'Storm', d: 'Hits arc to nearby enemies', ic: 'ϟ' },
];
// cards: earned the first time you three-star a mission; each is a small permanent bonus
const CARDS = [
  { k: 'c_dmg', n: 'Old Wounds', d: '+5% damage' }, { k: 'c_rof', n: 'Quick Hands', d: '+5% fire rate' }, { k: 'c_hp', n: 'Thick Shell', d: '+10% hull' },
  { k: 'c_cr', n: 'Scavenger', d: '+8% credits' }, { k: 'c_drv', n: 'Live Wire', d: '+15% Obliterate charge' }, { k: 'c_mag', n: 'Long Reach', d: '+25% pickup range' },
  { k: 'c_brk', n: 'Edge Runner', d: 'Break fills 25% faster' }, { k: 'c_med', n: 'Collector', d: 'Medals start at 200' }, { k: 'c_crit', n: 'Killer Instinct', d: '+4% crit' },
  { k: 'c_bomb', n: 'Spare Payload', d: 'Start with 60% Nova Storm' }, { k: 'c_heal', n: 'Regenerator', d: 'Hull heals 20% faster' }, { k: 'c_luck', n: 'Lucky Find', d: 'Better salvage' },
  { k: 'c_aegis', n: 'Guardian', d: 'Aegis lasts 3 s longer' }, { k: 'c_wing', n: 'Old Friends', d: 'Wingmen last 6 s longer' }, { k: 'c_elite', n: 'Veteran', d: '+10% Elite rewards' },
];
// per-ship Drive specials
const SPECIALS = {
  talon: { k: 'over', n: 'Overdrive', d: 'Double fire rate and damage' },
  hornet: { k: 'swarm', n: 'Swarm', d: 'Streams of seeking micro-missiles' },
  rhino: { k: 'lance', n: 'Siege Lance', d: 'A continuous beam that melts anything ahead' },
  wraith: { k: 'phantom', n: 'Phantom', d: 'Untouchable, triple crits' },
  mantis: { k: 'storm', n: 'Rotor Storm', d: 'Rings of bolts in every direction' },
  viper: { k: 'chrono', n: 'Chrono', d: 'Time slows for everything but you' },
  corsair: { k: 'broadside', n: 'Broadside', d: 'Side cannons rake the flanks' },
  juggernaut: { k: 'orbital', n: 'Orbital Strike', d: 'Beams from orbit hit enemies on screen' },
};
// achievements: feats that unlock shaders nobody can buy
const ACH = [
  { k: 'untouched', n: 'Untouched', d: 'Beat a boss without being hit', pat: 'untouched' },
  { k: 'overload', n: 'Overload', d: 'Reach a x100 combo', pat: 'overload' },
  { k: 'sovereign', n: 'Sovereign', d: 'Beat an Elite boss', pat: 'sovereign' },
  { k: 'rescuer', n: 'Shepherd', d: 'Collect 5 cards', pat: 'shepherd' },
  { k: 'breaker', n: 'Breakpoint', d: 'Break three times in one mission', pat: 'fracture' },
  { k: 'goldchain', n: 'Gilded', d: 'Collect a 10,000 medal', pat: 'gilded' },
];
const DAILY_MODS = [
  { k: 'glass', n: 'Glass Cannon', d: 'Double damage, both ways' }, { k: 'swarm', n: 'Swarm', d: 'Twice the enemies' },
  { k: 'rich', n: 'Gold Rush', d: 'Medals everywhere' }, { k: 'fast', n: 'Overclock', d: 'Everything is faster' },
  { k: 'brk', n: 'Live Wire', d: 'Break charges three times as fast' },
];

// ---------- save defaults (old saves gain these) ----------
function metaSave() { for (const [k, v] of [['salv', []], ['salvEq', {}], ['asc', {}], ['cards', {}], ['ach', {}], ['elite', {}], ['daily', {}], ['terr', {}], ['rescued', 0]]) if (S[k] === undefined) S[k] = JSON.parse(JSON.stringify(v)) }
const card = k => !!(S.cards && S.cards[k]);

// ---------- stats: salvage, cards, ascension and boons on top of the ship ----------
function metaStats(st) {
  metaSave(); const add = { dmg: 0, rof: 0, drv: 0, hp: 0, heal: 0, cr: 0, crit: 0, mag: 0 }, traits = {};
  for (const [slot] of SALV_SLOTS) { const it = S.salv.find(i => i.id === S.salvEq[slot]); if (!it) continue; for (const [k, v] of it.st) add[k] += v; if (it.trait) traits[it.trait] = 1 }
  if (card('c_dmg')) add.dmg += 5; if (card('c_rof')) add.rof += 5; if (card('c_hp')) add.hp += 10; if (card('c_cr')) add.cr += 8; if (card('c_drv')) add.drv += 15; if (card('c_mag')) add.mag += 25; if (card('c_crit')) add.crit += 4; if (card('c_heal')) add.heal += 20;
  const asc = S.asc[S.jet] ? 1.15 : 1, B = (G && G.boon) || {};
  st.pdmg *= (1 + add.dmg / 100) * asc * (B.dmg ? 1.3 : 1); st.sdmg *= (1 + add.dmg / 100) * asc;
  st.rof *= (1 + add.rof / 100) * (B.rof ? 1.3 : 1); st.hp *= (1 + add.hp / 100) * asc; st.cr *= 1 + add.cr / 100; st.crit = (st.crit || 0) + add.crit / 100 + (S.asc[S.jet] ? .05 : 0);
  st.drvK = (1 + add.drv / 100) * (B.drive ? 2 : 1); st.healK = 1 + add.heal / 100 + (B.heal ? .5 : 0); st.magK = 1 + add.mag / 100 + (B.magnet ? 1.5 : 0);
  st.traits = Object.assign(traits, B.chain ? { chain: 1 } : {}); if (B.barrel) st.pl = M.min(6, st.pl + 1);
  if (G && G.mod === 'glass') st.pdmg *= 2;
  return st;
}

// ---------- start of a mission ----------
let NEXT_RUN = {};
function metaStart() {
  metaSave(); const N = NEXT_RUN; NEXT_RUN = {};
  G.elite = !!N.elite; G.defend = !!N.defend; G.mod = N.mod || null; G.boon = {}; G.boonAt = G.mode === 'gauntlet' ? [60, 140, 240] : [G.len * .33, G.len * .66]; G.boonI = 0;
  G.medal = card('c_med') ? 1 : 0; G.medBest = 0; G.brk = 0; G.brkT = 0; G.brkN = 0; G.esc = []; G.secret = null; G.secretDone = false; G.metaRows = []; G.loot = []; G.beamT = 6;
  G.sass = { t: 0, nohit: 0 }; MEDALS.length = 0;
  if (G.elite) { G.diff += 1; G.dmgK *= 1.3 }
  if (G.defend) { G.diff += .5 }
  if (G.mod === 'swarm') G.swarm = 1; else G.swarm = 0;
  if (card('c_bomb')) novaAdd(60);
  // the secret: a downed alien scout somewhere in this mission; hover over it to bring it home
  G.secretAt = undefined; // the downed-scout rescue was removed (Jacob, Dec 9)
  applyMusicRate(1);
}

// ---------- medals: kill-chains drop medals that grow in value; miss one and the chain resets ----------
const MEDALS = [], MED_V = [100, 200, 500, 1000, 2000, 5000, 10000];
function dropMedal(x, z) { MEDALS.push({ x, z, vz: -6, t: 0 }) }
function updateMedals(dt) {
  const mr = 4.5 * (P.st.magK || 1);
  for (let i = MEDALS.length - 1; i >= 0; i--) { const m = MEDALS[i]; m.t += dt; m.vz = lerp(m.vz, 9, dt * 1.5); m.z += m.vz * dt;
    const dx = P.x - m.x, dz = P.z - m.z, d = M.hypot(dx, dz);
    if (P.alive && d < mr) { m.x += dx / d * 30 * dt; m.z += dz / d * 30 * dt }
    if (P.alive && d < 1.6) { const v = MED_V[M.min(G.medal, MED_V.length - 1)] * (G.boon.medal ? 2 : 1) * (G.brkT > 0 ? 3 : 1); G.score += v; G.medBest = M.max(G.medBest, v);
      popAt(m.x, AIR + .5, m.z, fmt(v), v >= 5000 ? 'big' : ''); sfx('click', .12, .85 + G.medal * .03, .09); G.medal = M.min(G.medal + 1, MED_V.length - 1); G.brk = M.min(100, G.brk + 2); if (v >= 10000) unlockAch('goldchain'); MEDALS.splice(i, 1); continue }
    if (m.z > FIELD.hz + 2) { MEDALS.splice(i, 1); if (G.medal > (card('c_med') ? 1 : 0)) { G.medal = card('c_med') ? 1 : 0; hint('Chain Lost') } continue }
    const tier = M.min(G.medal, 6), c = ['#c98a4a', '#d9dde2', '#ffd24a', '#5fe08a', '#4fa8ff', '#b07bff', '#ffffff'][tier], col = new THREE.Color(c), s = 1.3 + tier * .15;
    FXA.once({ x: m.x, y: AIR + .5, z: m.z, s: s * .9, f: PX.soft, r: col.r, g: col.g, b: col.b, a: .22 }); // 0.9.7: a faint sheen, not a glowing ball
    FXA.once({ x: m.x, y: AIR + .6, z: m.z, s: s * .85, sx: .2 + .8 * M.abs(M.cos(m.t * 6)), f: PX.flare, rot: PI / 4, r: col.r, g: col.g, b: col.b, a: 1 });
  }
}

// ---------- Break: near misses fill it; when full the guns go wild and every score triples ----------
function metaGraze(fake) { if (G.brkT > 0) return; G.brk = M.min(100, G.brk + (fake ? 1.5 : 4) * (card('c_brk') ? 1.25 : 1) * (G.mod === 'brk' ? 3 : 1)) }
function updateBreak(dt) {
  if (G.brkT > 0) { G.brkT -= dt; G.brk = M.max(0, G.brkT / 8 * 100);
    if (M.random() < dt * 20) FXA.add({ x: rnd(-FIELD.vw / 2, FIELD.vw / 2), y: AIR + 2, z: -FIELD.hz - 2, vz: 110, life: .6, s0: rnd(5, 9), s1: 2, sx: .06, f0: PX.streak, r: 1, g: .4, b: .9, a0: .5, a1: 0 });
    if (G.brkT <= 0) { applyMusicRate(1); document.body.classList.remove('brk') } return }
  if (G.brk >= 100 && P.alive) { G.brkT = 8; G.brkN++; if (G.brkN >= 3) unlockAch('breaker'); hint('Break'); sfx('boost', .7, 1.5); sfx('nova', .4, 1.3); screenFlash(.25, '#ff5ad6'); camPunch(.5); slowMo(.4, .3); applyMusicRate(1.08); document.body.classList.add('brk');
    shockwave(P.x, AIR, P.z, 30, 1, .4, .9); clearShots(P.x, P.z, 14) }
}

// ---------- mid-mission boons: pick one of three at a few checkpoints ----------
function boonCheck() {
  if (G.boonI >= G.boonAt.length || G.t < G.boonAt[G.boonI] || G.ending || G.boss || !P.alive) return; G.boonI++;
  const pool = BOONS.filter(b => !G.boon[b.k]), pickN = []; while (pickN.length < 3 && pool.length) pickN.push(pool.splice(rint(0, pool.length - 1), 1)[0]);
  G.paused = true; MUS.duck(true); sfx('uiswoosh', .4, 1.1);
  $('boonBox').innerHTML = pickN.map(b => `<button class="boon" data-boon="${b.k}"><span class="bi">${b.ic}</span><b>${b.n}</b><span>${b.d}</span></button>`).join('');
  $('boons').classList.add('on'); comms('HIVE', pick(['Choose your gift.', 'Evolve. Quickly.', 'Take what you need.']), 1);
}
function takeBoon(k) {
  G.boon[k] = 1; $('boons').classList.remove('on'); G.paused = false; MUS.duck(false); lastT = performance.now(); gpSync(); P.st = calcStats(); sfx('boost', .5, 1.2); buzz(2);
  shockwave(P.x, AIR, P.z, 16, .8, .5, 1); hint(BOONS.find(b => b.k === k).n);
  if (k === 'wing') callWingmen(9999); if (k === 'aegis') P.wardT = 0;
}

// ---------- captured escorts: a crippled Earth jet can be tagged and turned ----------
function cripple(e) { e.dis = 1; e.disT = 0; e.hp = M.max(e.hp, 1); e.o.v = 4; e.path = 'line'; hint('Capture') }
function updateEscorts(dt) {
  for (const e of ENEMIES) { if (!e.alive || !e.dis) continue; e.disT += dt;
    if (M.random() < dt * 14) sparks(e.x + rnd(-1, 1), AIR, e.z, 1, 6, .6, .9, 1);
    const k = .5 + .5 * M.sin(G.t * 8); FXA.once({ x: e.x, y: AIR + .4, z: e.z, s: 6 + k * 1.5, f: PX.ring, rot: G.t, r: .75, g: .45, b: 1, a: .8 });
    if (P.alive && (e.x - P.x) ** 2 + (e.z - P.z) ** 2 < 12) { e.capT = (e.capT || 0) + dt; if (e.capT > .45) captureIt(e) } }
  for (const s of G.esc) { s.t -= dt; const tx = P.x + s.s * 7.5, tz = P.z + 4; s.x = lerp(s.x, tx, M.min(1, dt * 4)); s.z = lerp(s.z, tz, M.min(1, dt * 4)); s.m.position.set(s.x, AIR, s.z); s.m.rotation.z = -P.bank * .7;
    if (P.firing && s.t <= 0) { s.t = .16; pShot(s.x, s.z - 1.5, lockAim(s.x, s.z - 1.5), 300, 2.6 * P.st.pdmg, { w: 'vulcan', len: 3, f: SH.vulcan, life: .3, fast: 1 }); muzzle(s.x, AIR + .5, s.z - 1.6, 0, .9) } }
}
function captureIt(e) {
  if (G.esc.length >= 2) { killEnemy(e); return }
  e.alive = false; removeIdx(e); const m = e.m; m.rotation.set(0, 0, 0); if (m.userData.jet) m.rotation.y = 0;
  G.esc.push({ m, s: G.esc.length ? 1 : -1, x: e.x, z: e.z, t: 0 }); G.score += 2500; sfx('shield', .6, 1.4); buzz(2); hint('Captured');
  shockwave(e.x, AIR, e.z, 10, .75, .45, 1); comms('EARTH', pick(['It took one of our jets.', 'Lost control of Eagle Two. It is theirs.', 'It is flying one of ours now.']), 0, 'sgt');
}
function removeIdx(e) { const i = ENEMIES.indexOf(e); if (i >= 0) ENEMIES.splice(i, 1) }
function clearEscorts() { for (const s of G.esc || []) scene.remove(s.m); G.esc = [] }

// ---------- secret: a downed scout ----------
function updateSecret(dt) {
  if (G.secretDone || G.secretAt === undefined || G.ending) return;
  if (!G.secret && G.t >= G.secretAt) G.secret = { x: G.secretX, z: -FIELD.hz - 4, t: 0, hold: 0 };
  const s = G.secret; if (!s) return; s.t += dt; s.z += W.spd * .9 * dt;
  const k = .5 + .5 * M.sin(s.t * 3);
  FXA.once({ x: s.x, y: .6, z: s.z, s: 3 + k * .6, f: PX.soft, r: .7, g: .45, b: 1, a: .25 + k * .15 }); // faint: you have to spot it
  FXA.once({ x: s.x, y: .7, z: s.z, s: 1.2, f: PX.flare, rot: s.t, r: .85, g: .7, b: 1, a: .6 * k });
  const near = P.alive && (s.x - P.x) ** 2 + (s.z - P.z) ** 2 < 14;
  if (near) { s.hold += dt; FXA.once({ x: s.x, y: .8, z: s.z, s: 4 + s.hold * 3, f: PX.ring, rot: -s.t * 2, r: .8, g: .6, b: 1, a: .8 });
    for (let i = 0; i < 2; i++) FXA.add({ x: s.x + rnd(-1, 1), y: .6, z: s.z, vz: (P.z - s.z) * 2, vx: (P.x - s.x) * 2, life: .4, s0: .8, s1: .2, f0: PX.flare, r: .8, g: .6, b: 1, a0: 1, a1: 0 });
    if (s.hold > 1.2) rescue(s) } else s.hold = M.max(0, s.hold - dt);
  if (s.z > FIELD.hz + 4) { G.secret = null; G.secretDone = true }
}
function rescue(s) {
  G.secretDone = true; G.secret = null; S.rescued = (S.rescued || 0) + 1; if (S.rescued >= 5) unlockAch('rescuer');
  sfx('pickup', .7, .8); sfx('shield', .5, 1.6); buzz(3); shockwave(s.x, AIR, s.z, 14, .8, .6, 1);
  const own = CARDS.filter(c => !S.cards[c.k]); let got = null;
  if (own.length) { got = own[(G.sec * 5 + G.idx + S.rescued) % own.length]; S.cards[got.k] = 1; G.metaRows.push(['Card', got.n]); hint('Card · ' + got.n) } else { G.cr += 1500; hint('Scout Rescued') }
  comms('HIVE', 'One of ours. You brought them home.', 1); save(); P.st = calcStats();
}

// ---------- salvage: loot from big kills and bosses ----------
function rollSalvage(boost = 0) {
  const luck = (card('c_luck') ? 1 : 0) + boost + (G.elite ? 1 : 0), tot = RAR.reduce((a, r, i) => a + r.w * (1 + luck * i * .5), 0); let q = M.random() * tot, ri = 0;
  for (let i = 0; i < RAR.length; i++) { q -= RAR[i].w * (1 + luck * i * .5); if (q <= 0) { ri = i; break } }
  const R = RAR[ri], slot = pick(SALV_SLOTS)[0], pool = SALV_STATS[slot].slice(), st = [];
  for (let i = 0; i < R.rolls && pool.length; i++) { const [k, n, b] = pool.splice(rint(0, pool.length - 1), 1)[0]; st.push([k, M.round(b * R.mag * rnd(.8, 1.25))]) }
  return { id: Date.now().toString(36) + rint(0, 9999), slot, r: R.k, n: pick(SALV_NAMES[slot]), st, trait: R.trait ? pick(TRAITS).k : null };
}
function dropLoot(x, z, boost = 0) { const it = rollSalvage(boost); PICKS.push({ type: 'loot', item: it, x, z, vx: rnd(-3, 3), vz: -6, v: 0, t: 0, seed: rnd(TAU) });
  const c = new THREE.Color(RAR.find(r => r.k === it.r).col); FXA.add({ x, y: AIR + 1, z, life: .6, s0: 2, s1: 14, f0: PX.ring, r: c.r, g: c.g, b: c.b, a0: 1, a1: 0 }) }
function collectLoot(k) { const it = k.item; S.salv.push(it); if (S.salv.length > 60) { S.salv.sort((a, b) => 'cur lx'.indexOf(a.r) - 'cur lx'.indexOf(b.r)); S.salv = S.salv.filter(i => Object.values(S.salvEq).includes(i.id) || S.salv.indexOf(i) > 10) }
  G.loot.push(it); const R = RAR.find(r => r.k === it.r); hint(R.n + ' ' + it.n); sfx('pickup', .6, R.k === 'x' ? .7 : 1.2); if (R.k === 'x' || R.k === 'l') { screenFlash(.2, R.col); buzz(3) } save() }

// ---------- kill hook ----------
function metaKill(e) {
  if (M.random() < .33 || G.mod === 'rich') dropMedal(e.sx ?? e.x, e.sz ?? e.z);
  const big = e.r > 2.3 || e.mini; if (big && M.random() < (e.mini ? 1 : .18)) dropLoot(e.sx ?? e.x, e.sz ?? e.z, e.mini ? 1 : 0);
  const tr = P.st.traits || {};
  if (tr.leech) P.hp = M.min(P.hpMax, P.hp + P.hpMax * .02);
  if ((tr.nova && M.random() < .15) || G.boon.blast) { const x = e.sx ?? e.x, z = e.sz ?? e.z; shockwave(x, AIR, z, 9, 1, .5, .9); for (const o of ENEMIES) if (o.alive && o !== e && (o.sx - x) ** 2 + (o.sz - z) ** 2 < 36) hitEnemy(o, 12 * P.st.pdmg, o.sx, o.sz, true) }
  if (G.combo === 100) unlockAch('overload');
  if (G.combo === 25 || G.combo === 50 || G.combo === 100) sass('combo');
}
// a crippled jet instead of a kill, now and then
function metaPreKill(e) { return false } // captures removed (Jacob, Dec 9)
// hit hook: arcs, echo rounds
function metaHit(e, p) { gunHit(e, p); const tr = P.st.traits || {}; if (tr.chain && M.random() < .2) { let best = null, bd = 64; for (const o of ENEMIES) if (o.alive && o !== e) { const d = (o.sx - e.sx) ** 2 + (o.sz - e.sz) ** 2; if (d < bd) { bd = d; best = o } } if (best) { zap(e.sx, e.sz, best.sx, best.sz, P.pcol || [.5, .9, 1]); hitEnemy(best, p.dmg * .5, best.sx, best.sz, true) } } }

// ---------- per-ship Drive specials ----------
function driveSpecial() { const sp = (SPECIALS[S.jet] || SPECIALS.talon).k; P.dsp = sp; if (sp === 'phantom') P.cloak = 1; if (sp === 'chrono') slowMo(.4, 6); hint((SPECIALS[S.jet] || SPECIALS.talon).n) }
function updateSpecial(dt) {
  if (P.odT <= 0) { P.dsp = null; P.cloak = 0; return }
  const c = P.pcol || (P.pcol = alienCol());
  if (P.dsp === 'swarm') { P.swT = (P.swT || 0) - dt; if (P.swT <= 0) { P.swT = .09; for (const s of [-1, 1]) pShot(P.x + s * 1.2, P.z, s * rnd(.3, .9), 34, 6 * P.st.sdmg, { w: 'homing', kind: 'mis', f: SH.mis[0], len: 1.2, life: 1.6, turn: 7, acc: 40 }) } }
  if (P.dsp === 'lance') { const top = -FIELD.hz - 2, len = P.z - 2 - top, mz = (P.z - 2 + top) / 2, fl = .8 + .2 * M.sin(G.t * 50);
    FXA.once({ x: P.x, y: AIR + .5, z: mz, s: len * 2.4, sx: .03 * fl, f: PX.soft, r: 1, g: 1, b: 1, a: 1 }); FXA.once({ x: P.x, y: AIR + .45, z: mz, s: len * 2.4, sx: .09 * fl, f: PX.soft, r: c[0], g: c[1], b: c[2], a: .8 }); FXA.once({ x: P.x, y: AIR + .5, z: P.z - 2.4, s: 5 * fl, f: PX.flare, rot: G.t * 9, r: 1, g: 1, b: 1, a: 1 });
    P.lzT = (P.lzT || 0) - dt; if (P.lzT <= 0) { P.lzT = .08; for (const e of ENEMIES) if (e.alive && M.abs(e.sx - P.x) < e.r + 1.2 && e.sz < P.z) { hitEnemy(e, 9 * P.st.pdmg, e.sx, e.sz); if (M.random() < .5) sparks(e.sx, AIR, e.sz, 3, 14, c[0], c[1], c[2]) }
      const B = G.boss; if (B && !B.dead) for (const pt of [...B.parts, B.core]) if (pt.alive && M.abs(pt.sx - P.x) < pt.r + 1.2 && pt.sz < P.z) hitPart(B, pt, 7 * P.st.pdmg) }
    clearShots(P.x, (P.z + top) / 2, 0); for (const p of ESH.list) if (!p.dead && M.abs(p.x - P.x) < 1.4 && p.z < P.z) p.dead = true }
  if (P.dsp === 'storm') { P.swT = (P.swT || 0) - dt; if (P.swT <= 0) { P.swT = .22; const o = G.t * 2; for (let i = 0; i < 14; i++) { const a = o + i * TAU / 14; pShot(P.x, P.z, a, 120, 2.6 * P.st.pdmg, { w: 'pulse', len: 1.4, len1: 4, f: SH.vulcan, life: .5, fast: 1, col: c }) } sfx('elaser', .12, 1.6, .05) } }
  if (P.dsp === 'broadside') { P.swT = (P.swT || 0) - dt; if (P.swT <= 0) { P.swT = .14; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = s * (.35 + i * .22); pShot(P.x + s * 2, P.z, a, 280, 3 * P.st.pdmg, { w: 'pulse', len: 1.8, len1: 7, f: SH.vulcan, life: .35, fast: 1, col: c }); } muzzle(P.x - 2.2, AIR + .5, P.z, -.6, 1.2); muzzle(P.x + 2.2, AIR + .5, P.z, .6, 1.2); sfx('cannon', .2, 1.3, .05) } }
  if (P.dsp === 'orbital') { P.swT = (P.swT || 0) - dt; if (P.swT <= 0) { P.swT = .45; const T = ENEMIES.filter(e => e.alive && !e.dis && onScreen(e) && e.sz > -FIELD.hz + 2.5); const B = G.boss; const tgt = T.length ? pick(T) : B && !B.dead ? (B.parts.find(p => p.alive) || B.core) : null;
      if (tgt) { const x = tgt.sx, z = tgt.sz; FXA.add({ x, y: AIR + .4, z, life: .3, s0: 1, s1: 7, f0: PX.ring, r: c[0], g: c[1], b: c[2], a0: 1, a1: 0 });
        setTimeoutG(() => { FXA.add({ x, y: AIR + .6, z: z - 30, life: .25, s0: 64, s1: 64, sx: .05, f0: PX.soft, r: 1, g: 1, b: 1, a0: 1, a1: 0 }); FXA.add({ x, y: AIR + .5, z: z - 30, life: .35, s0: 64, s1: 64, sx: .14, f0: PX.soft, r: c[0], g: c[1], b: c[2], a0: .8, a1: 0 }); boom(x, AIR + .5, z, 1.3); shockwave(x, AIR, z, 10, c[0], c[1], c[2]); addTrauma(.12); sfx('bigboom', .35, 1.2, .05);
          for (const e of ENEMIES) if (e.alive && !e.dis && (e.sx - x) ** 2 + (e.sz - z) ** 2 < 25) hitEnemy(e, 40 * P.st.pdmg, e.sx, e.sz, true); if (B && !B.dead && tgt.hpMax && B.parts.concat(B.core).includes(tgt)) hitPart(B, tgt, 60 * P.st.pdmg) }, .35) } } }
  if (P.dsp === 'phantom') { FXA.once({ x: P.x, y: AIR + .2, z: P.z, s: 8, f: PX.soft, r: .6, g: .5, b: 1, a: .25 + .1 * M.sin(G.t * 20) }); if (P.m) P.m.traverse(o => { if (o.isMesh && o.material && !o.userData.noFlash) { o.material.transparent = true; o.material.opacity = .45 } }) }
}
function endPhantom() { if (P.m) P.m.traverse(o => { if (o.isMesh && o.material && !o.userData.noFlash && o.material.opacity < 1) { o.material.opacity = 1; o.material.transparent = false } }) }

// ---------- bosses: a shield generator to break first, and a giant beam to dodge ----------
function metaBossSpawn(B, root) {
  const gm = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 1), new THREE.MeshStandardMaterial({ color: 0x223040, emissive: 0x46c8ff, emissiveIntensity: 2.4, roughness: .3, flatShading: true }));
  const lz = B.kind === 'vex' ? 6 : B.kind === 'levi' ? 6 : 5, ly = B.kind === 'crown' ? 6 : B.kind === 'levi' ? 4 : 1; gm.position.set(0, ly, lz); root.add(gm);
  const pt = mkPart({ lx: 0, lz, y: (B.y || 0) + ly, hp: 600 * (.8 + G.diff * .35) * 2.4, hpMax: 600 * (.8 + G.diff * .35) * 2.4, r: 2.6, m: gm, gen: 1 }); pt.mats.push([gm, gm.material]); B.parts.push(pt); B.gen = pt;
  B.hpMax += pt.hpMax;
}
function updateBossMeta(B, dt) {
  if (!B || B.dead) return;
  // generator: shields the core while it stands
  if (B.gen && B.gen.alive) { B.gen.m.rotation.y += dt * 1.5; B.gen.m.rotation.x += dt * .7; if (B.core.on) { FXA.once({ x: B.core.sx, y: AIR + 1, z: B.core.sz, s: B.core.r * 3.4, f: PX.bubble, r: .3, g: .7, b: 1, a: .45 + .1 * M.sin(G.t * 6) }) }
    if (M.random() < dt * 8) zap(B.gen.sx, B.gen.sz, B.core.sx + rnd(-2, 2), B.core.sz + rnd(-2, 2), [.35, .8, 1]) }
  // the beam: a thin aiming line, then a long sweep of white light down the screen
  if (!B.core.on && B.ph < 1) return;
  G.beamT -= dt;
  if (!B.beam && G.beamT <= 0) { B.beam = { t: 0, x: P.x, sw: (P.x > 0 ? -1 : 1) * rnd(6, 10) }; sfx('alarm', .35, 1.6); comms('EARTH', pick(['Main gun charging. Fire on my mark.', 'Beam ready. Fire.', 'Charging the main gun. Hold it there.']), 0, 'gen') }
  const b = B.beam; if (!b) return; b.t += dt; const sx = B.core.sx, sz = B.core.sz, tel = 1.1, dur = 1.6;
  const bx = b.t < tel ? b.x : b.x + b.sw * M.min(1, (b.t - tel) / dur), ang = M.atan2(bx - sx, P.z + 30 - sz), len = 90, mx = sx + M.sin(ang) * len / 2, mz = sz + M.cos(ang) * len / 2, rot = M.atan2(M.sin(ang), -M.cos(ang));
  if (b.t < tel) { const k = b.t / tel; FXA.once({ x: mx, y: AIR + .6, z: mz, s: len, sx: .01 + k * .01, rot, f: PX.soft, r: 1, g: .3, b: .3, a: .5 + .5 * M.sin(b.t * 40) * k }); FXA.once({ x: sx, y: AIR + 1, z: sz, s: 3 + k * 8, f: PX.flare, rot: b.t * 6, r: 1, g: .5, b: .4, a: k }) }
  else if (b.t < tel + dur) { const fl = .85 + .15 * M.sin(b.t * 60);
    FXA.once({ x: mx, y: AIR + .7, z: mz, s: len, sx: .035 * fl, rot, f: PX.soft, r: 1, g: 1, b: 1, a: 1 }); FXA.once({ x: mx, y: AIR + .6, z: mz, s: len, sx: .11 * fl, rot, f: PX.soft, r: 1, g: .35, b: .3, a: .75 }); FXA.once({ x: sx, y: AIR + 1, z: sz, s: 12 * fl, f: PX.flare, rot: b.t * 4, r: 1, g: .8, b: .7, a: 1 }); addTrauma(dt * 2);
    if (M.random() < dt * 30) { const d = rnd(8, len), px = sx + M.sin(ang) * d, pz = sz + M.cos(ang) * d; SOFT.add({ x: gX(px), y: .3, z: gZ(pz), life: 6, s0: 3, s1: 3, f0: pick(PX.scorch), rot: rnd(TAU), r: .05, g: .04, b: .04, a0: .7, a1: 0, gs: 1 }) }
    // hit test: distance from the player to the beam line
    const dx = P.x - sx, dz = P.z - sz, along = dx * M.sin(ang) + dz * M.cos(ang), off = M.abs(dx * M.cos(ang) - dz * M.sin(ang));
    if (along > 0 && off < 2.3 && P.alive && damagePlayer(14 * (G.dmgK || 1))) sparks(P.x, AIR, P.z, 6, 14, 1, .4, .3) }
  else { B.beam = null; G.beamT = B.ph >= 2 ? rnd(5, 7) : rnd(8, 11) }
}

// ---------- music follows the fight ----------
function applyMusicRate(r) { if (MUS.el) { MUS.el.preservesPitch = true; MUS.el.playbackRate = r } }
function updateMusicMeta() { if (!MUS.el || G.brkT > 0) return; const r = 1 + M.min(.06, G.combo * .0012); if (M.abs(MUS.el.playbackRate - r) > .005) applyMusicRate(r);
  const low = P.alive && P.hp / P.hpMax < .3; if (low !== G.lowMus) { G.lowMus = low; if (MUS.el) MUS.el.volume = .55 * S.set.mus * (low ? .45 : 1) } }

// ---------- HIVE has opinions ----------
const SASS = {
  combo: ['Efficient.', 'They break so easily.', 'Continue. Do not slow.', 'Good. Again.'],
  nohit: ['Untouched. Their aim fails them.', 'Not a mark on you.', 'They cannot touch you.'],
  close: ['Careless. Do not do that again.', 'You nearly fell. Stay sharp.', 'Your shell will not hold forever.'],
  boss: ['Its generator. Strike there.', 'Find the core. It is shielded.', 'Slow. Heavy. Break its guns.'],
};
function sass(k) { if (G.t - G.sass.t < 14) return; G.sass.t = G.t; comms('HIVE', pick(SASS[k])) }
function updateSass(dt) {
  if (!P.alive) return; G.sass.nohit = (G.lastHits === G.hitsTaken) ? G.sass.nohit + dt : 0; G.lastHits = G.hitsTaken;
  if (G.sass.nohit > 45) { G.sass.nohit = 0; sass('nohit') }
  if (P.hp / P.hpMax < .15) G.sass.low = 1; else if (G.sass.low && P.hp / P.hpMax > .6) { G.sass.low = 0; sass('close') }
}

// ---------- every frame ----------
function metaStep(dt) {
  updateMedals(dt); updateBreak(dt); updateEscorts(dt); updateSecret(dt); updateSpecial(dt); updateSass(dt); updateMusicMeta(); boonCheck();
  if (G.boss) updateBossMeta(G.boss, dt);
  if (G.boon.aegis) { P.wardT = (P.wardT || 0) - dt; if (P.wardT <= 0 && P.aegis <= 0) { P.wardT = 15; P.aegis = 5 + (card('c_aegis') ? 3 : 0); P.ag = null } }
  if (G.boon.heal && P.firing) P.hp = M.min(P.hpMax, P.hp + P.hpMax * .02 * dt);
  // Break bar
  hudSet('brkI', M.round(G.brk) / 100, (e, v) => e.style.transform = `scaleX(${v})`); hudSet('brkW', G.brkT > 0 ? 2 : G.brk >= 99 ? 1 : 0, (e, v) => e.classList.toggle('hot', v > 0));
}

// ---------- end of a mission ----------
function metaResult(won) {
  const rows = G.metaRows.slice(), key = G.sec + '-' + G.idx;
  if (G.loot.length) rows.push(['Salvage', G.loot.length + ' Part' + (G.loot.length > 1 ? 's' : '')]);
  if (G.medBest) rows.push(['Top Medal', fmt(G.medBest)]);
  if (won && G.elite) { S.elite[key] = 1; const bonus = M.round(G.cr * (.5 + (card('c_elite') ? .1 : 0))); S.cr += bonus; rows.push(['Elite Bonus', '+' + fmt(bonus)]); if (G.mis.boss) unlockAch('sovereign'); dropLootDirect(2) }
  if (won && G.mis && G.mis.boss) { if (!G.hitsTaken) unlockAch('untouched'); dropLootDirect(1) }
  if (G.mode === 'daily') { const d = dayKey(); S.daily[d] = M.max(S.daily[d] || 0, G.score); rows.push(['Daily Best', fmt(S.daily[d])]) }
  // the invasion: winning takes ground; Earth hits back somewhere you already hold
  if (won && G.mode === 'mission' && (S.stars[key] || 0) >= 3 && !S.cardFrom?.[key]) { (S.cardFrom || (S.cardFrom = {}))[key] = 1; const own = CARDS.filter(c => !S.cards[c.k]); if (own.length) { const c = own[0]; S.cards[c.k] = 1; rows.push(['Card', c.n]); if (Object.keys(S.cards).length >= 5) unlockAch('rescuer') } }
  if (won && G.mode === 'mission') {
    S.terr[key] = 'held'; if (G.defend) { rows.push(['Region', 'Defended']); S.cr += 800 }
    for (const k in S.terr) if (S.terr[k] === 'contest' && k !== key) { S.terr[k + '_n'] = (S.terr[k + '_n'] || 0) + 1; if (S.terr[k + '_n'] >= 2) { S.terr[k] = 'lost'; delete S.terr[k + '_n']; rows.push(['Region Lost', regionName(k)]) } }
    const held = Object.keys(S.terr).filter(k => S.terr[k] === 'held' && k !== key);
    if (held.length && M.random() < .35 && !Object.values(S.terr).includes('contest')) { const k = pick(held); S.terr[k] = 'contest'; rows.push(['Counter-Attack', regionName(k)]) }
  }
  for (const r of rows) $('rRes').insertAdjacentHTML('beforeend', '<span>' + r[0] + '</span><b>' + r[1] + '</b>');
  if (G.mode === 'daily') $('rT').textContent = 'Daily Run';
  clearEscorts(); endPhantom(); document.body.classList.remove('brk'); applyMusicRate(1); save();
}
function dropLootDirect(boost) { const it = rollSalvage(boost); S.salv.push(it); G.loot.push(it) }
const regionName = k => { const [s, i] = k.split('-').map(Number); return MISSIONS[s] && MISSIONS[s][i] ? MISSIONS[s][i].n : k };
const dayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() };
function dailyPlan() { const d = dayKey(), r = RNG(d.split('-').reduce((a, b) => a * 31 + +b, 7)); const sec = M.floor(r() * 3), idx = M.floor(r() * 4), mod = DAILY_MODS[M.floor(r() * DAILY_MODS.length)]; return { sec, idx, mod } }
function unlockAch(k) { metaSave(); if (S.ach[k]) return; S.ach[k] = 1; const a = ACH.find(x => x.k === k); S.lookOwn['pat:' + a.pat] = 1; save(); toast('Shader Unlocked · ' + a.n); sfx('pickup', .6, .7) }

// 0.13.0 main guns rework (Jacob: "just rework them", "funner and more dynamic and going off constantly"): every gun keeps
// its feel and adds energy on the hit. Pulse Cannon overcharged rounds arc to a second target, Pulse Laser bolts arc now
// and then, Plasma Lance orbs throw lightning to two more, and Scatter Gun pellets ricochet into the next enemy.
function gunNear(e, R, skip) { let best = null, bd = R * R; for (const o of ENEMIES) if (o.alive && o !== e && o !== skip && !o.dis && o.sz > -FIELD.hz + 2.5 && o.sz < FIELD.hz) { const d = (o.sx - e.sx) ** 2 + (o.sz - e.sz) ** 2; if (d < bd) { bd = d; best = o } } return best }
function gunArc(e, d, R, skip) { const o = gunNear(e, R, skip); if (!o) return null; const c = P.pcol || (P.pcol = alienCol()); zap(e.sx, e.sz, o.sx, o.sz, c); sparks(o.sx, AIR + .5, o.sz, 3, 12, c[0], c[1], c[2]); hitEnemy(o, d, o.sx, o.sz); return o }
function gunHit(e, p) {
  if (!p || p.fake) return; const w = p.w;
  if (w === 'pulse') { if (p.hv && M.random() < .6) gunArc(e, p.dmg * 3, 10) }
  else if (w === 'laser') { if (M.random() < .35) gunArc(e, p.dmg * .7, 11) }
  else if (w === 'plasma') { const a = gunArc(e, p.dmg * .5, 13); if (a) gunArc(e, p.dmg * .5, 13, a); sfx('elaser', .12, rnd(1.4, 1.7), .08) }
  else if (w === 'scatter' && !p.bounced && M.random() < .45) { const o = gunNear(e, 14); if (o) { const a = M.atan2(o.sx - e.sx, -(o.sz - e.sz)); const q = pShot(e.sx, e.sz, a, 60, p.dmg, { w: 'scatter', len: 1.3, f: pick(SH.sand), life: .5 }); if (q) q.bounced = 1; sparks(e.sx, AIR + .5, e.sz, 2, 14, 1, .8, .4) } }
}
