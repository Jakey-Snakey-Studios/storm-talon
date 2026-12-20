// ================= mission state =================
const G = { on: false, paused: false, mode: 'mission', sec: 0, idx: 0, mis: null, t: 0, len: 120, diff: 1, bspd: 1, dmgK: 1, score: 0, cr: 0, xp: 0, kills: 0, air: 0, ground: 0, boats: 0, fuel: 0, spawned: 0, escaped: 0, hits: 0, combo: 0, comboT: 0, best: 0, tookDmg: false, nextWave: 2, boss: null, bossDue: false, ending: false, endT: 0, failT: 0, won: false, waveN: 0, gDens: 1 };
const DBG = { god: false };
function startMission(sec, idx, mode = 'mission') {
  G.mode = mode; G.sec = sec; G.idx = idx;
  const m = mode === 'gauntlet' ? { n: 'Gauntlet', d: 'Survive as long as you can.', len: 1e9, diff: 1.2, obj: { k: 'time', v: 180, t: 'Survive 3 minutes' } } : MISSIONS[sec][idx];
  G.mis = m; G.len = m.len; G.diff = m.diff; G.t = 0; helpStart();
  // Jacob: "make enemies hard? or more to hit?" More to hit: the sky fills up as your kit grows (ship upgrades and the
  // levels of the guns you fly with), up to 1.6x the planes. A new pilot with a stock Talon sees the same waves as before.
  { const up = S.jets[S.jet] || {}, pw = ['a', 's', 'e', 'r'].reduce((a, k) => a + (up[k] || 0), 0) + ['p', 's', 'u'].reduce((a, sl) => a + (S.eq[sl] ? S.arms[S.eq[sl]] || 0 : 0), 0) - 1;
    G.kit = clamp(pw / 34, 0, 1); G.more = 1 + .6 * G.kit }
  G.score = 0; G.cr = 0; G.xp = 0; G.kills = G.air = G.ground = G.boats = G.fuel = G.spawned = G.escaped = G.hits = 0;
  G.combo = 0; G.comboT = 0; G.best = 0; G.tookDmg = false; G.nextWave = 2.5; G.boss = null; G.bossDue = false; G.ending = false; G.endT = 0; G.failT = 0; G.won = false; G.waveN = 0; G.finale = false;
  G.bspd = [0, .82, 1, 1.12][S.set.diff] * (1 + (G.diff - 1) * .08); G.dmgK = .9 + G.diff * .15;
  clearEnemies(); clearFx(); beamsClear(); breakClear(); for (const k of PICKS) dropCrate(k); PICKS.length = 0; TIMERS.length = 0; if (G.bossObj) { scene.remove(G.bossObj); G.bossObj = null }
  if (mode !== 'gauntlet' && SKY[m.boss]) loadWarship(m.boss).catch(e => console.warn('warship', e)); // a sky warship mission: fetch the hull while you fly
  const biome = mode === 'gauntlet' ? ['coast', 'desert', 'arctic'][rint(0, 2)] : m.biome || SECTORS[sec].biome; // Sky Fleet missions each have their own zone
  W.spd = 7; W.seaT = m.boss === 'levi' ? m.len * 7 - 80 : 1e9; W.bias = m.obj.k === 'boats' ? -.12 : 0; W.landT = m.boss === 'crown' ? m.len * 7 - 60 : 1e9;
  resetWorld(biome, 11 + sec * 7 + idx * 3 + (mode === 'gauntlet' ? rint(0, 999) : 0), mode === 'mission' && m.real && REAL.cache[m.real] ? M.ceil(M.max(0, gZ(FIELD.hz)) + 8) : 0, mode === 'mission' && m.real ? REAL.cache[m.real] || null : null); // real land starts below the screen's bottom edge (Jacob: "the stage start terrain is cut off")
  // 0.9.6: only the strips near the start get targets now; the rest arrive as each new strip is built, so the opening
  // screen isn't carrying the whole mission's bases at once (it ran slow at the start and smoothed out as they scrolled away)
  POPQ.length = 0; for (const ch of [...W.chunks].sort((a, b) => a.t0 - b.t0)) if (ch.t0 < W.s - gZ(-FIELD.hz) + 14) populate(ch.t0); else POPQ.push(ch.t0);
  spawnPlayer();
  G.on = true; G.paused = false; gpSync(); metaStart();
  MUS.play(idx % 2 ? 'retribution' : 'assault');
  msg(m.n.toUpperCase(), (mode === 'gauntlet' ? 'Endless' : SECTORS[sec].name + ' · Mission ' + (idx + 1)), 2.4);
  commsReset(); G.midSaid = 0; setTimeoutG(() => storyBeat('s'), 2.8);
  if (!S.tut && IS_TOUCH) setTimeoutG(() => hint('Drag to Fly · Double Tap to Roll'), 6.5);
  else if (!S.tut && IN.gp && !SHOWCASE) setTimeoutG(() => hint('RT or X Fire · A Roll · B Nova Storm · Y Obliterate'), 6.5);
  tutStart(!SHOWCASE && mode === 'mission' && sec === 0 && idx === 0 && (!S.tutB || /[?&]tut\b/.test(location.search)));
  $('obj').textContent = m.obj.t;
}
// ================= opening bomb tutorial =================
// Jacob: "it is hard to kill things in the beginning before upgrades, so hide the bomb button and play for 25-30 seconds
// until the first message you hear from the Hive appears ... then it slows down and focuses the player on bomb, and then
// launches it and wipes everyone out, starting the full gameplay." First Light, first time only (?tut replays it).
// G.tut: 1 = flying without the bomb, the Hive stays quiet; 2 = Hive speaks; 3 = slowed, bomb lit, waiting for the press
const TUT_AT = 27;
function tutUi(on, tip) {
  let ring = $('tutRing'), t = $('tutTip');
  if (!ring) { ring = document.createElement('div'); ring.id = 'tutRing'; t = document.createElement('div'); t.id = 'tutTip'; $('hud').append(ring, t) }
  ring.classList.toggle('on', !!on); t.classList.toggle('on', !!on); if (tip) t.textContent = tip;
  if (on) { const r = $('aBomb').getBoundingClientRect(), h = $('hud').getBoundingClientRect(), cx = r.left + r.width / 2 - h.left, cy = r.top + r.height / 2 - h.top;
    ring.style.left = cx + 'px'; ring.style.top = cy + 'px'; t.style.top = (cy - 80) + 'px'; t.style.left = ''; t.style.right = ''; if (cx > h.width / 2) t.style.right = (h.width - r.left + h.left + 14) + 'px'; else t.style.left = (r.right - h.left + 14) + 'px' } // up and to the side of the button: clear of the Hive's message box and the Roll button
}
function tutStart(on) {
  G.tut = on ? 1 : 0; G.tutR = 0; G.tutBurst = 0; TS.t = 0; tutUi(false);
  $('aBomb').classList.toggle('tutHide', !!on); $('aBomb').classList.remove('tutGo');
}
function tutTick(rdt) {
  if (!G.tut || !P.alive) return;
  if (G.tut === 1) {
    // fill the sky just before the Hive speaks, so the bomb has a crowd to clear
    if (!G.tutBurst && G.t > TUT_AT - 3.5) { G.tutBurst = 1; const top = -FIELD.hz - 5, hx = FIELD.hx - 3;
      for (let w = 0; w < 3; w++) { const x0 = (w - 1) * hx * .55; for (let i = 0; i < 6; i++) setTimeoutG(() => spawnAir('drone', x0 + (i % 2 ? 1 : -1) * M.ceil(i / 2) * 2, top - M.ceil(i / 2) * 2.4, 'line', { v: 9 }), w * .5) }
      setTimeoutG(() => spawnAir('gunship', 0, top - 2, 'hover', { x0: 0, stay: 9, stop: -FIELD.hz * .45 }), 1) }
    if (G.t > TUT_AT) { G.tut = 2; G.tutR = 0; comms('HIVE', 'They send numbers. Numbers are not enough.', 1) }
  } else if (G.tut === 2) {
    G.tutR += rdt; if (G.tutR < 2.4) return;
    G.tut = 3; G.tutR = 0; P.nova = 100;
    if (!S.set.rmo) { TS.k = .12; TS.t = 60 } // the world nearly stops; your ship still answers at full speed
    $('aBomb').classList.remove('tutHide'); $('aBomb').classList.add('tutGo'); sfx('uiswoosh', .3, .7);
    tutUi(true, IS_TOUCH ? 'Tap Nova Storm' : 'Press B');
  } else if (G.tut === 3) {
    G.tutR += rdt; if (G.tutR > 7) tutBomb(); else tutUi(true);
  }
}
function tutBomb() { // the press (or, after a few seconds, the Hive fires it for you)
  G.tut = 0; TS.t = 0; tutUi(false); $('aBomb').classList.remove('tutGo'); G.waveCd = 0;
  megaBomb(); P.nova = 30; // the first one is on the Hive
  S.tutB = 1; save(); setTimeoutG(() => comms('HIVE', 'They break so easily.', 1), 2.6);
}
// ground targets are placed with each new strip of terrain
// 0.13.0 (Jacob: "are you wasting game memory spawning outside of the viewable area"): a new strip's ground targets wait
// until the strip is about to scroll onto the screen, instead of being placed the moment the land is built far ahead
const POPQ = [];
W.onChunk = t0 => { if (G.on && !G.ending && !G.bossDue) POPQ.push(t0) };
function popTick() { if (!POPQ.length) return; const top = W.s - gZ(-FIELD.hz) + 14; while (POPQ.length && POPQ[0] < top) { const t0 = POPQ.shift(); if (G.on && !G.ending && !G.bossDue) populate(t0) } }
// 0.9.8 towns: blocks of buildings line the road, two rows facing it, so there is always something to level.
// Placed with each strip (and the opening strips), skipping water; the far side of a block can sit off screen.
function placeTown(t0, r) {
  // 0.9.8: towns on every stage. Two or three blocks a strip: a row of buildings each side of the road (or a farm
  // cluster in the fields when the road is off screen), small sheds behind them, and now and then a fuel tank.
  if (!G.mis || t0 < 30) return;
  if (W.real && t0 < W.real.len) return; // the real town went in first (populate)
  const lim = FIELD.vw / 2 / FIELD.k, blocks = 2 + (r() < .45 ? 1 : 0) + (W.B.town || 0), road = W.biome !== 'arctic';
  const near = []; for (const e of ENEMIES) if (e.alive && !e.air && M.abs(e.tz - t0 - CL / 2) < CL) near.push(e); // no building on top of another, or on a base
  const ok = (x, tz, rr = 5.6) => !isWater(x, tz) && !isWater(x + 3, tz) && !isWater(x - 3, tz) && M.abs(x) < lim + 5 && !near.some(e => (e.x - x) ** 2 + (e.tz - tz) ** 2 < (e.bld ? rr * (e.bs || 1) : 4.5) ** 2);
  const put = (x, tz, rot, o) => { const e = spawnBuilding(x, tz, rot, o); if (e) near.push(e) };
  for (let b = 0; b < blocks; b++) {
    const tc = t0 + 5 + (b + r() * .7) * (CL - 10) / blocks, n = 3 + M.floor(r() * 3), rx = roadX(tc), onRoad = road && M.abs(rx) < lim - 4, cx = onRoad ? rx : (r() - .5) * lim * 1.5;
    for (const sd of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const tz = tc + (i - (n - 1) / 2) * 7, x = (onRoad ? roadX(tz) : cx) + sd * (7.5 + r() * 1.5); if (!ok(x, tz) || r() < .1) continue;
        const fuel = r() < .1, small = !fuel && r() < .3; put(x, tz, sd > 0 ? -PI / 2 : PI / 2, { fuel, small });
      }
      for (let k = 0, m = 1 + M.floor(r() * 3); k < m; k++) { const tz = tc + (r() - .5) * n * 7, x = (onRoad ? roadX(tz) : cx) + sd * (13 + r() * 4); if (ok(x, tz, 4.5)) put(x, tz, null, { small: r() < .8, fuel: r() < .12 }) }
    }
  }
}
// a real strip's town: kit buildings on the real building spots (the biggest first), up to 22 a strip
const REALT = t => !!(W.real && t < W.real.len - 4);
function realTown(t0) { // every lot painted on the ground gets its block, before anything else claims the spot
  for (const b of W.real.b) { if (b[1] < t0) continue; if (b[1] >= t0 + CL) break; spawnBuilding(b[0], b[1], b[2], { small: !!b[3] }) }
  // oil missions: fuel tanks on the real storage tanks and well pads (Black Gold)
  if (G.mis && G.mis.obj.k === 'fuel' && W.real.f) { let n = 0; for (const f of W.real.f) if (f[1] >= t0 && f[1] < t0 + CL && !isWater(f[0], f[1]) && n++ < 6) spawnGround('fuel', f[0], f[1]) }
}
// on a real strip vehicles go on the map's streets and drive along them; everything else stands clear of streets and
// houses, squared to the nearest street like real lots
const RVEH = { tank: 1.8, truck: 2.6, stealth: 1.8, mammoth: 1.1, quad: 1.6 };
function realPut(type, x, t, o = {}) {
  if (RVEH[type] !== undefined) {
    const st = realStreet(x, t, 10); if (!st) return null;
    const back = M.random() < .5 ? -1 : 1, hx = st[2] * back, ht = st[3] * back;
    return spawnGround(type, st[0], st[1], { ...o, mv: o.park ? 0 : RVEH[type], dir: M.atan2(hx, -ht), rf: !o.park });
  }
  for (const [dx, dt] of [[0, 0], [-2.5, 0], [2.5, 0], [0, -2.5], [0, 2.5]]) if (realHouse(x + dx, t + dt) || realRoad(x + dx, t + dt) > .3 || isWater(x + dx, t + dt)) return null;
  if (realNearB(x, t, 6)) return null;
  const e = spawnGround(type, x, t, o), st = realStreet(x, t, 14);
  if (e && st && !e.mv) e.m.rotation.y = M.atan2(st[3], st[2]);
  return e;
}
function populate(t0) {
  if (W.real && t0 < W.real.len) realTown(t0);
  if (!G.mis || t0 < 40) return; // keep the first screen calm
  if (t0 > G.len * W.spd - 30 && G.mis.boss) return;
  const r = RNG((t0 * 13 + G.sec * 101 + G.idx * 7) | 0), dK = G.diff, B = W.biome;
  const want = M.round((2 + dK * 1.1) * (G.mode === 'gauntlet' ? M.min(2, 1 + G.t / 240) : 1) * (B === 'desert' || G.sec === 2 ? 1.8 : 1)); // Frostline too (Jacob: "more destructive buildings in zone 3") // 0.13.0 (Jacob: "need more destruction in the desert ... ground buildings and vehicles")
  if (B === 'desert' && r() < .55) for (let i = 0, d = r() < .5 ? 0 : PI, tz = t0 + r() * CL; i < 4; i++) { const tt = tz + i * 5 * (d ? -1 : 1); if (!isWater(roadX(tt), tt)) spawnGround(i % 2 ? 'tank' : 'truck', roadX(tt), tt, { mv: 2.2, dir: d }) } // armour convoys on the road
  let placed = 0;
  for (let k = 0; k < 30 && placed < want; k++) {
    const x = (r() - .5) * (FIELD.vw + 20) / FIELD.k * .9, tz = t0 + r() * CL;
    if (isWater(x, tz)) {
      if (W.B.lava) continue; // the Black Site's lava carries no boats
      if (M.abs(x) > FIELD.vw / 2 / FIELD.k + 2) continue;
      if (!isWater(x, tz + 6) || !isWater(x, tz - 6)) continue;
      const q = r(); const type = q < .15 && dK > 1.2 ? 'cargo' : q < .5 ? 'gunboat' : 'boat';
      spawnGround(type, x, tz, { mv: type === 'boat' ? 3 : type === 'cargo' ? 1 : 1.8, dir: (r() < .5 ? 0 : PI) + rnd(-.4, .4) }); placed++;
    } else {
      if (M.abs(x) > FIELD.vw / 2 / FIELD.k + 4) continue;
      if (G.mis.obj.k === 'fuel' && r() < .3) { spawnGround('fuel', x, tz); placed++; continue }
      if (G.sec === 2 && r() < .45) { const bq = r(), type = bq < .3 ? 'bunker' : bq < .5 ? 'depot' : bq < .7 ? 'radar' : bq < .85 ? 'containers' : 'fuel'; if (REALT(tz) ? realPut(type, x, tz) : spawnGround(type, x, tz)) placed++; continue }
      if (REALT(tz)) { const q = r(), type = q < .3 ? 'aa' : q < .5 ? 'tank' : q < .58 ? 'truck' : q < .66 ? 'stealth' : q < .74 ? 'radar' : q < .82 ? 'depot' : q < .9 ? 'containers' : 'bunker'; if (realPut(type, x, tz, { park: r() < .35 })) placed++; continue }
      const q = r(); let type = q < .24 ? 'aa' : q < .36 ? 'tank' : q < .44 ? 'bunker' : q < .5 ? 'radar' : q < .6 ? 'fuel' : q < .66 ? 'depot' : q < .73 ? 'containers' : q < .79 ? 'stealth' : q < .84 ? 'walker' : q < .88 ? 'chimney' : q < .92 ? 'solar' : q < .95 ? 'generator' : 'quad';
      if (type === 'quad' && dK < 1.3) type = 'aa';
      spawnGround(type, x, tz); placed++;
    }
  }
  // a base: a few buildings grouped on flat land, guarded (Raptor's bases, silos and refineries)
  if (r() < .55 + dK * .1) {
    for (let k = 0; k < 10; k++) {
      const cx = (r() - .5) * (FIELD.vw - 6) / FIELD.k, ct = t0 + 6 + r() * (CL - 12);
      const RB = REALT(ct), st = RB && realStreet(cx, ct, 18), ca = st ? st[2] : 1, sa = st ? -st[3] : 0, rot = st ? M.atan2(st[3], st[2]) : 0;
      let ok = true; for (const [ox, ot] of [[-7, -7], [7, -7], [-7, 7], [7, 7], [0, 0], [-7, 0], [7, 0], [0, -7], [0, 7]]) { const px = cx + ox, pt = ct + ot;
        if (isWater(px, pt) || M.abs(px - roadX(pt)) < 4 || (RB && (realHouse(px, pt) || realRoad(px, pt) > .3 || realNearB(px, pt, 5) || M.abs(realY(px, pt) - realY(cx, ct)) > 1))) { ok = false; break } }
      if (!ok) continue;
      const kind = pick(W.biome === 'desert' ? ['refinery', 'refinery', 'outpost', 'armor', 'power', 'lz', 'heavy', 'fortress', 'fortress'] : W.biome === 'arctic' ? ['outpost', 'airbase', 'armor', 'lz', 'citadel', 'heavy', 'fortress', 'fortress'] : ['airbase', 'outpost', 'refinery', 'armor', 'port', 'power', 'lz', 'citadel', 'fortress']);
      const at = (t, dx, dt) => { const e = spawnGround(t, cx + dx * ca - dt * sa, ct + dx * sa + dt * ca); if (RB && !e.mv) e.m.rotation.y += rot; return e };
      if (kind === 'airbase') { at('hangar', 0, 0); at('aa', -6, 4); at('aa', 6, -4); at('fuel', 6, 4); at('truck', -5, -5).m.rotation.y = PI / 2 }
      else if (kind === 'refinery') { at('factory', -2, 0); at('fuel', 5.5, 3); at('fuel', 5.5, -3); at('silo', -7, -5); if (dK > 1.3) at('quad', 3, 7); else at('aa', 3, 7) }
      else if (kind === 'outpost') { at('bunker', 0, 0); at('depot', -6, 2); at('radar', 6, 3); at('aa', 0, -6) }
      else if (kind === 'port') { for (let i = 0; i < 4; i++) at('containers', -6 + (i % 2) * 5, -4 + (i >> 1) * 5); at('depot', 6, 0); at('aa', 6, -6); at('truck', 1, 6).m.rotation.y = PI / 2 }
      else if (kind === 'power') { at('generator', 0, 0); at('chimney', -6, -3); at('chimney', -6, 3); at('solar', 6, -4); at('solar', 6, 4); at(dK > 1.3 ? 'quad' : 'aa', 0, -7) }
      else if (kind === 'lz') { at('lander', 0, 0); at('radar', 7, -3); at('aa', -7, -4); at('aa', -7, 4); at('walker', 6, 5) }
      else if (kind === 'citadel') { at('platform', 0, 0); at('walker', -6, 5); at('walker', 6, 5); at('aa', 0, -7) }
      else if (kind === 'fortress') { // 0.17.0: a walled fort, heavy guns on each corner, a bunker keep, mechs and a garrison of soldiers
        for (const [dx, dt] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) at('quad', dx, dt);
        for (const [dx, dt, rot] of [[0, -7.5, 0], [0, 7.5, 0], [-7.5, 0, PI / 2], [7.5, 0, PI / 2]]) at('containers', dx, dt).m.rotation.y = rot;
        at('bunker', 0, 0); at('walker', -3.5, 3.5); if (dK > 1.2) at('walker', 3.5, -3.5);
        for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; at('soldier', M.sin(a) * 4.2, M.cos(a) * 4.2).m.rotation.y = a } }
      else if (kind === 'heavy') { at('mammoth', 0, 0); at('stealth', -5, 4); at('stealth', 5, 4); at('truck', 0, -6) }
      else { for (let i = 0; i < 3; i++) at('tank', (i - 1) * 4.5, (i % 2) * 3); at('truck', 0, -5) }
      break;
    }
  }
  if (r() < .25) { const x = (r() - .5) * (FIELD.vw + 10) / FIELD.k, tz = t0 + r() * CL; if (!isWater(x, tz) && M.abs(x - roadX(tz)) > 4) { const k = W.biome === 'desert' ? 'silo' : 'wind'; if (REALT(tz)) realPut(k, x, tz); else spawnGround(k, x, tz) } }
  // patrols: squads of small vehicles and mechs crossing open ground, lots of little things to blow up
  if (ENEMIES.length < 55) for (let s = 0, sq = 1 + (r() < .45 + dK * .15 ? 1 : 0); s < sq; s++) for (let k = 0; k < 12; k++) {
    const cx = (r() - .5) * (FIELD.vw - 4) / FIELD.k, ct = t0 + 4 + r() * (CL - 8);
    if (isWater(cx, ct) || isWater(cx + 5, ct) || isWater(cx - 5, ct)) continue;
    const kind = r(), dir = r() * TAU, n = 3 + M.floor(r() * (2 + dK));
    for (let i = 0; i < n; i++) { const a = dir + PI + (i - (n - 1) / 2) * .55, d = 2.6 + (i % 2) * 2.2, x = cx + M.sin(a) * d, tt = ct - M.cos(a) * d; if (isWater(x, tt)) continue;
      const type = kind < .3 ? (i === 0 && dK > 1.2 ? 'tank' : 'truck') : kind < .55 ? (i % 3 === 2 ? 'tank' : 'mech') : kind < .8 ? (i === 0 ? 'walker' : 'mech') : (i === 0 && dK > 1.5 ? 'mammoth' : 'stealth');
      if (REALT(tt) && (realHouse(x, tt) || realNearB(x, tt, 5) || RVEH[type] !== undefined)) { if (RVEH[type] !== undefined) realPut(type, x, tt); continue }
      spawnGround(type, x, tt, { mv: type === 'mech' || type === 'walker' ? 1.3 : type === 'mammoth' ? 1.1 : type === 'tank' || type === 'stealth' ? 1.8 : 2.6, dir, land: 1 }) }
    break;
  }
  // boat missions: make sure there are boats wherever there is open water
  if (G.mis.obj.k === 'boats') for (let k = 0, n = 0; k < 24 && n < 3; k++) {
    const x = (r() - .5) * FIELD.vw * .9 / FIELD.k, tz = t0 + r() * CL;
    if (isWater(x, tz) && isWater(x + 3, tz) && isWater(x - 3, tz)) { spawnGround(r() < .35 ? 'gunboat' : 'boat', x, tz, { mv: 2.2, dir: (r() < .5 ? 0 : PI) + rnd(-.5, .5) }); n++ }
  }
  // 0.17.0 battle trains: a rail line across the whole field and an armoured train rolling along it
  if (B !== 'arctic' || r() < .5) if (t0 > 40 && r() < .22 + dK * .06) {
    const X = FIELD.vw / FIELD.k / 2 + 4; let tz = 0, best = 99;
    for (let k = 0; k < 8; k++) { const t = t0 + 8 + r() * (CL - 16); let wet = 0; for (let j = 0; j <= 12; j++) { const x = -X + j * X / 6; if (isWater(x, t)) wet++ } if (wet < best) { best = wet; tz = t } }
    const dry = best <= 3; // a few wet stretches are fine: the line runs over them on a causeway
    if (dry) { layRail(tz); const dir = r() < .5 ? PI / 2 : -PI / 2, sgn = M.sin(dir), n = 3 + M.floor(r() * (1 + dK)), x0 = -sgn * (X + 6);
      for (let i = 0; i < n; i++) { const t = i === 0 ? 'loco' : (i % 2 ? 'gcar' : (r() < .5 ? 'gcar' : 'loco')); spawnGround(t, x0 - sgn * i * 8, tz, { mv: 3.4, dir, rail: 1 }) } }
  }
  // 0.17.0 warships: a destroyer patrolling wherever the water is wide open
  if (t0 > 30 && r() < .3 + dK * .05) for (let k = 0; k < 14; k++) {
    const x = (r() - .5) * FIELD.vw * .7 / FIELD.k, tz = t0 + 6 + r() * (CL - 12); let open = true;
    for (const [dx, dt] of [[0, 0], [-6, 0], [6, 0], [0, -10], [0, 10], [-5, -8], [5, 8], [-5, 8], [5, -8]]) if (!isWater(x + dx, tz + dt)) { open = false; break }
    if (open) { spawnGround('cruiser', x, tz, { mv: 1.3, dir: r() < .5 ? 0 : PI }); break }
  }
  // 0.17.0 infantry: squads of tiny soldiers running across open ground
  if (ENEMIES.length < 60) for (let s = 0, sq = 1 + (r() < .5 ? 1 : 0); s < sq; s++) for (let k = 0; k < 10; k++) {
    const cx = (r() - .5) * (FIELD.vw - 4) / FIELD.k, ct = t0 + 4 + r() * (CL - 8); if (isWater(cx, ct) || (REALT(ct) && realNearB(cx, ct, 4))) continue;
    const dir = r() * TAU, n = 5 + M.floor(r() * 4);
    for (let i = 0; i < n; i++) { const x = cx + (i % 3 - 1) * 1.1 + rnd(-.3, .3), tt = ct - M.floor(i / 3) * 1.2 + rnd(-.3, .3); if (isWater(x, tt)) continue; spawnGround('soldier', x, tt, { mv: 1.2, dir, land: 1 }) }
    break;
  }
  // a convoy on the road
  if (B !== 'arctic' && r() < .4 + dK * .1) {
    const tz = t0 + r() * CL, rx = roadX(tz); if (!isWater(rx, tz) && M.abs(rx) < FIELD.vw / 2 / FIELD.k + 6) {
      const dir = r() < .5 ? 0 : PI, n = 2 + M.floor(r() * 3);
      for (let i = 0; i < n; i++) { const tt = tz + i * 5 * (dir ? -1 : 1); if (isWater(roadX(tt), tt)) continue; spawnGround(i % 2 && dK > 1.4 ? 'tank' : 'truck', roadX(tt), tt, { mv: 2.2, dir, rf: REALT(tt) }) }
    }
  }
  placeTown(t0, RNG((t0 * 31 + G.sec * 17 + G.idx * 5) | 0)); // last, so the town fills in round the bases
}
// waves: a director picks patterns as the mission goes on
function waveDirector(dt) {
  if (G.boss || G.bossDue) { bossEscort(dt); return }
  if (G.ending) return;
  G.nextWave -= dt;
  if (!G.midSaid && G.mode !== 'gauntlet' && G.t > G.len * .5) { G.midSaid = 1; storyBeat('m') }
  const late = G.mode !== 'gauntlet' && G.t > G.len - 8;
  if (G.mode !== 'gauntlet' && G.t >= G.len && !G.finale) {
    G.finale = true; G.finT = 0; setTimeoutG(() => storyBeat('b'), G.mis.boss ? 3.4 : .3);
    if (G.mis.boss) { G.bossDue = true; warnBoss() }
    else if (G.idx > 0 && G.mode !== 'gauntlet') midBoss();
    else if (G.idx > 0) heavyGunship();
    else for (let i = 0; i < 3; i++) setTimeoutG(() => spawnAir('gunship', (i - 1) * 10, -FIELD.hz - 6, 'hover', { x0: (i - 1) * 10, stay: 9 }), i * .6 + 1.5);
    return;
  }
  if (G.finale) { G.finT += dt; if (G.finT > 5 && !G.mis.boss && !ENEMIES.some(e => e.alive && e.air && e.z < FIELD.hz)) missionWon(); return }
  // 0.9.7: no dead air. When the sky is nearly empty the next wave comes at once (review: 15 s stretches with 0-5 enemies)
  if (G.nextWave > .6 && !late) { let n = 0; for (const e of ENEMIES) if (e.alive && e.air && e.sz > -FIELD.hz && e.sz < FIELD.hz) n++; if (n < 4) G.nextWave = .6 }
  if (G.nextWave > 0 || late) return;
  G.waveN++; const dK = G.mode === 'gauntlet' ? 1 + G.t / 120 : G.diff; G.diff = dK;
  const top = -FIELD.hz - 5, hx = FIELD.hx - 3;
  const pool = [['vline', 3], ['sine', 3], ['swoop', 3], ['darts', dK > 1.1 ? 2 : 0], ['gunships', dK > 1.1 ? 2 : 1], ['bomber', dK > 1.4 ? 1.5 : 0], ['disc', dK > 1.7 ? 1.2 : 0], ['aces', dK > 2 ? 1.5 : 0], ['heavy', dK > 2.3 && G.waveN % 9 === 0 ? 3 : 0]];
  const tot = pool.reduce((a, p) => a + p[1], 0); let q = rnd(tot), kind = 'vline'; for (const [k, w] of pool) { if ((q -= w) < 0) { kind = k; break } }
  switch (kind) {
    case 'vline': { const x0 = rnd(-hx + 4, hx - 4), n = M.round((5 + dK) * G.more); for (let i = 0; i < n; i++) spawnAir('drone', x0 + (i % 2 ? 1 : -1) * M.ceil(i / 2) * 2.2, top - M.ceil(i / 2) * 2.6, 'line', { v: 10 + dK }); break }
    case 'sine': { const x0 = rnd(-hx + 8, hx - 8), n = M.round((6 + dK) * G.more); for (let i = 0; i < n; i++) setTimeoutG(() => spawnAir('drone', x0, top, 'sine', { x0, amp: 7, w: 1.6, ph: 0, v: 10 }), i * .35); break }
    case 'swoop': { const s = M.random() < .5 ? -1 : 1, n = M.round(6 * G.more); for (let i = 0; i < n; i++) setTimeoutG(() => spawnAir(dK > 1.6 && i % 3 === 0 ? 'dart' : 'drone', s * (hx + 6), top + 6, 'swoop', { x0: s * (hx + 6), x1: -s * rnd(0, hx), v: 13 }), i * .3); break }
    case 'darts': { for (let i = 0; i < M.round((3 + dK) * G.more); i++) setTimeoutG(() => spawnAir('dart', rnd(-hx, hx), top, 'dive', {}), i * .45); break }
    case 'gunships': { const n = (dK > 2 ? 3 : 2) + (G.more > 1.4 ? 1 : 0); for (let i = 0; i < n; i++) { const x0 = (i - (n - 1) / 2) * 11; spawnAir('gunship', x0, top - i * 2, 'hover', { x0, stay: 5 + rnd(2), stop: -FIELD.hz * rnd(.35, .55) }) } break }
    case 'bomber': spawnAir('bomber', rnd(-6, 6), top - 2, 'hover', { x0: rnd(-6, 6), stay: 9, stop: -FIELD.hz * .5, amp: 6 }); for (let i = 0; i < 4; i++) setTimeoutG(() => spawnAir('drone', (i % 2 ? 1 : -1) * 9, top, 'line', { v: 9 }), .5 + i * .4); break;
    case 'disc': spawnAir('disc', rnd(-8, 8), top, 'hover', { x0: rnd(-8, 8), stay: 7, stop: -FIELD.hz * .4, amp: 7 }); break;
    case 'aces': { for (let i = 0; i < 2; i++) spawnAir('ace', 0, top - i * 4, 'strafe', { ph: i * PI, stay: 8 }); break }
    case 'heavy': spawnAir('heavy', 0, top - 4, 'hover', { x0: 0, stay: 14, stop: -FIELD.hz * .5, amp: 8 }); break;
  }
  G.nextWave = M.max(1.2, rnd(2.6, 3.8) - dK * .4) * (G.swarm ? .5 : 1) / M.sqrt(G.more || 1);
}
// ================= kills, combo, credits =================
function onKill(e) {
  G.kills++; if (e.air) G.air++; else if (e.bld) G.blds = (G.blds || 0) + 1; else { G.ground++; if (e.water) G.boats++; if (e.type === 'fuel') G.fuel++ }
  G.combo++; G.comboT = 2.4; G.best = M.max(G.best, G.combo);
  const cm = 1 + M.min(G.combo, 50) * .02, val = e.val * .35 * (1 + G.sec * .5) * P.st.cr * [0, .8, 1, 1.25][S.set.diff] * cm;
  const pts = M.round(e.val * (1 + G.combo * .1)); G.score += pts; G.xp += e.xp * .6; popAt(e.x, e.air ? AIR + .5 : e.y + 1, e.z, '+' + pts.toLocaleString(), e.r > 2.3 ? 'big' : '');
  G.cr += M.round(val); // kills pay straight into the account: no coins to chase
  // crates: about one kill in eight drops one (big targets three times as often), and never more than ten kills without
  const q = M.random(), rare = e.bld ? .35 : e.r > 2.3 ? 3 : 1; G.dry = (G.dry || 0) + (e.bld ? 0 : 1); let drop = null; // buildings rarely drop crates: a town would carpet the screen
  if (q < .045 * rare) drop = 'power'; else if (q < .075 * rare) drop = 'shield'; else if (q < .1 * rare) drop = 'hull'; else if (q < .12 * rare) drop = 'bomb';
  else if (G.dry >= 22) drop = ['power', 'hull', 'shield', 'power', 'bomb'][(G.dropN = (G.dropN || 0) + 1) % 5];
  // 0.9.7: kills come about twice as fast now, so power-ups are spaced in time (one every 6 s at most, Sky Force-style)
  if (drop && G.t - (G.lastDrop ?? -9) < 6) drop = null;
  if (drop) { G.dry = 0; G.lastDrop = G.t; dropPick(drop, e.sx, e.sz) }
  P.od = M.min(100, P.od + (2 + e.val / 60) * P.st.odK * (P.st.drvK || 1)); if (!G.tut) novaAdd((1.6 + e.val / 70) * novaRate()); metaKill(e);
  if (e.mini) { G.cr += 400; G.score += 5000 }
}
function updateCombo(dt) { if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0 } }

// ================= boss fights =================
function warnBoss() {
  msg('WARNING', G.mis.bossN ? G.mis.bossN : G.mis.boss === 'levi' ? 'Leviathan Battleship' : G.mis.boss === 'vex' ? 'The Black Talon' : 'The Iron Crown', 3);
  sfx('alarm', .7); $('warn').style.opacity = 1; setTimeoutG(() => $('warn').style.opacity = 0, 3);
  MUS.play(bossMus(0)); setTimeoutG(() => spawnBoss(G.mis.boss), 3);
}
function mkPart(o) { return Object.assign({ alive: true, hp: 100, hpMax: 100, r: 2, lx: 0, lz: 0, sx: 0, sz: 0, fireT: rnd(1, 2), on: true, m: null, flashT: 0, mats: [] }, o) }
function spawnBoss(kind) {
  if (kind === 'levi') return spawnCrawl('warship'); if (kind === 'crown') return spawnCrawl('fortress'); if (SKY[kind]) return spawnSky(kind);
  const B = { kind, t: 0, x: 0, z: -FIELD.hz - 30, parts: [], core: null, ground: kind !== 'vex', name: SECTORS[G.sec].boss, ph: 0, dead: false };
  const root = new THREE.Group(); scene.add(root); G.bossObj = root; B.root = root;
  // Jacob: "the boss needs to have way more hp he went down in 4 seconds" (maxed kit). Bosses now grow with your kit:
  // a stock ship fights the same boss as before, a fully upgraded one up to 5x the health, so it stays a long fight
  const hpK = (.8 + G.diff * .35) * 2.4 * (1 + 4 * (G.kit || 0));
  const turret = (lx, lz, model, hp, s = 3) => { const m = tankTurret() || new THREE.Group(); m.scale.multiplyScalar(s / 1.6); m.traverse(o => { if (o.isMesh) o.castShadow = true }); m.position.set(lx, 0, lz); root.add(m); const pt = mkPart({ lx, lz, m, hp: hp * hpK, hpMax: hp * hpK, r: 1.8 }); m.traverse(o => { if (o.isMesh) pt.mats.push([o, o.material]) }); B.parts.push(pt); return pt };
  if (kind === 'levi') {
    const hull = skinModel(propProto('ship_large', 34).g.clone(true), 'ship'); hull.rotation.y = PI; root.add(hull); const hy = propProto('ship_large', 34).s.y * .55;
    for (const [lx, lz] of [[-2.6, -9], [2.6, -9], [-2.6, 3], [2.6, 3], [0, 10]]) { const t = turret(lx, lz, lz === 10 ? 'turret_Laser_Quad' : 'turret_Laser_Doble', 160); t.m.position.y = hy; t.y = hy; if (lz === 10) t.ringer = 1 }
    B.core = mkPart({ lx: 0, lz: -3, hp: 900 * hpK, hpMax: 900 * hpK, r: 3.5, on: false, m: hull }); hull.traverse(o => { if (o.isMesh) B.core.mats.push([o, o.material]) }); B.y = 0;
  } else if (kind === 'vex') {
    const hull = J3.f22 ? jet3D('f22', 24, 'dark') : shipMesh('Imperial', 26, 'imperial_red'); root.add(hull);
    const wl = mkPart({ lx: -8, lz: 0, hp: 900 * hpK, hpMax: 900 * hpK, r: 2.8 }), wr = mkPart({ lx: 8, lz: 0, hp: 900 * hpK, hpMax: 900 * hpK, r: 2.8 }); // 0.13.0: was 380 and 1300 (Jacob: "he took 5 seconds to blow up")
    wl.beam = wr.beam = 1; wl.bw = wr.bw = .8; // the Black Talon's wing cannons are beams now
    B.parts.push(wl, wr); for (const lx of [-4, 4]) B.parts.push(mkPart({ lx, lz: -6, hp: 600 * hpK, hpMax: 600 * hpK, r: 2.2 })); B.parts.push(mkPart({ lx: 0, lz: -10, hp: 500 * hpK, hpMax: 500 * hpK, r: 2, ringer: 1 }));
    B.core = mkPart({ lx: 0, lz: 2, hp: 3400 * hpK, hpMax: 3400 * hpK, r: 4.2, on: false, m: hull }); hull.traverse(o => { if (o.isMesh) B.core.mats.push([o, o.material]) }); B.y = AIR + .5;
  } else {
    // the fortress (0.20.0 realistic): concrete bunkers and utility blocks in a ring around a bunker keep, a gun on every module
    const core = skinModel(propProto('g_rl_s_bunker', 12).g.clone(true), 'real'); root.add(core);
    const ch = new THREE.Box3().setFromObject(core).max.y;
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + PI / 6, lx = M.sin(a) * 11, lz = M.cos(a) * 11;
      const mod = skinModel(propProto(i % 2 ? 'g_rl_s_bunker' : 'g_rl_s_utility', 7).g.clone(true), 'real'); mod.position.set(lx, 0, lz); mod.rotation.y = a; root.add(mod);
      const my = new THREE.Box3().setFromObject(mod).max.y;
      const link = realModel(propProto('g_rl_s_containers', 4).g.clone(true), 'containers'); link.position.set(lx * .55, 0, lz * .55); link.rotation.y = a; root.add(link);
      const t = turret(lx, lz, i % 2 ? 'turret_Laser_Quad' : 'turret_Laser_Doble', 220, 3.2); t.m.position.y = my; t.y = my;
    }
    for (const [x, z] of [[-17, -4], [17, -4], [0, 17]]) { const c = skinModel(propProto('g_rl_s_fuel', 5).g.clone(true), 'real'); c.position.set(x, 0, z); root.add(c) }
    B.core = mkPart({ lx: 0, lz: 0, hp: 1500 * hpK, hpMax: 1500 * hpK, r: 4.8, on: false, m: core }); core.traverse(o => { if (o.isMesh) B.core.mats.push([o, o.material]) }); B.core.y = ch; B.y = 0;
  }
  // bosses fill the screen: the whole build is scaled up, and every gun mount, hit circle and height moves with it
  const BK = B.k = { levi: 1.65, vex: 1.6, crown: 1.32 }[kind] || 1.4; root.scale.setScalar(BK);
  for (const pt of [...B.parts, B.core]) { pt.lx *= BK; pt.lz *= BK; pt.r *= BK; if (pt.y !== undefined) pt.y *= BK }
  B.hpMax = B.parts.reduce((a, p) => a + p.hpMax, 0) + B.core.hpMax; metaBossSpawn(B, root);
  G.boss = B; G.bossDue = false;
  $('boss').style.display = 'block'; $('bossN').textContent = B.name;
}
function bossTarget() { const B = G.boss; if (!B) return null; const p = B.parts.find(p => p.alive) || (B.core.alive && B.core.on ? B.core : null); return p }
function updateBoss(dt) {
  const B = G.boss; if (!B) return; B.t += dt; const dK = G.diff;
  const stopZ = B.stopZ ?? (B.kind === 'vex' ? -FIELD.hz * .42 : -FIELD.hz * .36);
  if (B.dead && B.sky) { if (B.sink) breakTick(B, dt); else { B.root.rotation.z += dt * .04; B.root.position.y -= dt * .3 } return } // sky warships: burn, then break in two and fall
  if (B.dead && B.crawl && B.sea && B.sink && B.splitZ !== undefined) { breakTick(B, dt); return }
  if (B.dead && B.crawl) { if (B.sink) { B.root.position.y -= dt * (B.sea ? 1.6 : .4); B.root.rotation.z += dt * (B.sea ? .05 : .01); B.root.rotation.x += dt * .02 } if (B.csh) { scene.remove(B.csh); B.csh = null } for (const p of B.parts) if (p.bm) p.bm.m.visible = false; return }
  if (B.dead) { B.z += 6 * dt; B.root.rotation.z += dt * .2; if (M.random() < .35) { const x = B.x + rnd(-10, 10) * B.k, z = B.z + rnd(-8, 8) * B.k; boom(x, B.y + 1, z, rnd(.8, 1.6) * B.k, B.ground ? 1 : 0); sfx('boom', .4, rnd(.8, 1.2), .08) } return }
  if (B.crawl) crawlMove(B, dt); else B.z = lerp(B.z, stopZ, M.min(1, dt * .5));
  if (B.kind === 'crown') W.spd = lerp(W.spd, B.z > stopZ - 4 ? 0 : 7, M.min(1, dt));
  if (B.kind === 'levi') { W.spd = lerp(W.spd, 3, M.min(1, dt)); B.x = M.sin(B.t * .25) * 5 }
  if (B.sky) { B.x = M.sin(B.t * .21) * FIELD.hx * .22; B.root.rotation.z = -M.cos(B.t * .21) * .035;
    if (M.random() < dt * 6) { const d = B.parts.filter(p => !p.alive); if (d.length) { const p = pick(d); smoke(p.sx, AIR - .5, p.sz, 1, 2) } } } // broken gun mounts keep burning
  if (B.kind === 'vex') B.x = M.sin(B.t * .4) * (FIELD.hx - 10) * (B.ph >= 1 ? 1 : .6);
  const bx = B.ground ? gX(B.x) : B.x, bz = B.ground ? gZ(B.z) : B.z;
  B.root.position.set(bx, B.y, bz);
  if (B.kind === 'vex') B.root.rotation.z = -M.cos(B.t * .4) * .12;
  if (B.ground) SOFT.once({ x: bx, y: .15, z: bz + 2, s: 30 * B.k, sx: .6, f: 0, r: 0, g: 0, b: 0, a: .3 }); else shadowOf(B.x, B.z, B.shw || 22 * B.k);
  const alive = B.parts.filter(p => p.alive).length;
  if (!B.core.on && (B.crawl ? !B.parts.some(p => p.alive && p.gen) && B.z >= B.zEnd - 1 && alive <= (B.mini ? 2 : 4) : alive <= (B.kind === 'crown' ? 2 : B.kind === 'levi' ? 2 : B.sky ? 1 : 0))) { B.core.on = true; B.ph = 1; if (B.crawl && B.kind !== 'tank') crewRadio('r1', .8); msg('CORE EXPOSED', 'Hit the Centre', 1.6); sfx('alert', .6) }
  if (B.core.on && B.core.hp < B.core.hpMax * .45 && B.ph < 2) { B.ph = 2; if (B.kind === 'vex') { const nb = mkPart({ lx: 0, lz: 9, hp: 700 * (B.core.hpMax / 3400), hpMax: 700 * (B.core.hpMax / 3400), r: 2.4, beam: 1, bw: 1.1 }); B.parts.push(nb); msg('NOSE CANNON', 'Shoot the nose', 1.6) } msg('ENRAGED', '', 1.2); setTimeoutG(() => comms(...pick(CHATTER.boss), 1), 1.4); if (B.kind !== 'levi') for (let i = 0; i < 4; i++) setTimeoutG(() => spawnAir('drone', (i - 1.5) * 7, -FIELD.hz - 4, 'line', { v: 9 }), i * .3) }
  for (const pt of [...B.parts, B.core]) {
    const py = pt.y ?? B.y; if (B.ground) { proj(bx + pt.lx, py, bz + pt.lz); pt.sx = PJ.sx; pt.sz = PJ.sz } else { pt.sx = bx + pt.lx; pt.sz = bz + pt.lz }
    if (pt.flashT > 0) { pt.flashT -= dt; if (pt.flashT <= 0) for (const [o, m] of pt.mats) o.material = m }
    if (pt.m && pt !== B.core && pt.alive) pt.m.rotation.y = M.atan2((B.ground ? gX(P.x) : P.x) - (bx + pt.lx), (B.ground ? gZ(P.z) : P.z) - (bz + pt.lz));
    if (pt.beam) { beamTick(B, pt, dt); continue }
    if (!pt.alive || !P.alive || B.z < -FIELD.hz - (B.front || 0) * FIELD.k) continue;
    if (pt.gen || pt.sz < -FIELD.hz || pt.sz > FIELD.hz - 3) continue;
    if (pt === B.core && !pt.on) continue;
    pt.fireT -= dt * (.7 + dK * .25) * helpFire() * (B.crawl ? 1.9 : 1.4);
    if (pt.fireT > 0) continue;
    const x = pt.sx, z = pt.sz;
    if (pt === B.core) {
      B.cs = (B.cs || 0) + 1;
      if (B.ph >= 2) { ring(x, z, 22, 9, B.cs % 2 ? 1 : 6, 1.3, B.t); if (B.cs % 2) fan(x, z + 2, 5, .5, 16, 4, 1.3); pt.fireT = 1 }
      else { if (B.cs % 3 === 0) ring(x, z, 16, 10, 2, 1.25, B.t); else fan(x, z + 2, 5, .7, 14, 1, 1.25); pt.fireT = 1.3 }
      if (B.kind === 'vex' && B.ph >= 1) for (let i = 0; i < 6; i++) setTimeoutG(() => { if (G.boss) eShot(x, z, B.t * 2.4 + i * .5, 11, 5, 1.15) }, i * .08);
    } else {
      if (pt.hangar) { hangarLaunch(B, pt); pt.fireT = B.ph >= 1 ? 3.6 : 5 }
      else if (B.kind === 'vex') { const a = aimAt(x, z); for (let i = 0; i < 3; i++) setTimeoutG(() => { if (pt.alive) fan(pt.sx, pt.sz, 3, .35, 17, 4, 1.2, a) }, i * .12); pt.fireT = 1.6 }
      else if (pt.main) { const a = aimAt(x, z); for (let i = 0; i < 3; i++) setTimeoutG(() => { if (!pt.alive) return; fan(pt.sx, pt.sz, 3, .32, 12, 2, 1.9, a + rnd(-.05, .05)); muzzle(pt.sx, AIR + .5, pt.sz + 2, 0, 3, 1, .7, .3); sfx('cannon', .55, .7, .05); camKick(.06) }, i * .22); pt.fireT = 2.6 }
      else if (pt.ringer || (B.kind === 'crown' && B.parts.indexOf(pt) % 2)) { ring(x, z, 8, 9, 3, 1.15, B.t); pt.fireT = 2.2 }
      else { fan(x, z, 2, .15, 14, 0, 1.15); pt.fireT = rnd(1.4, 2.2) }
    }
  }
  // boss body ramming
  if (!B.ground && !B.sky && P.alive && M.abs(P.x - B.x) < 9 && M.abs(P.z - B.z) < 5) damagePlayer(25);
}
function bossShotTest(p) {
  const B = G.boss; if (!B || B.dead) return;
  for (const pt of [...B.parts, B.core]) {
    if (!pt.alive) continue; const r = pt.r + p.hr;
    if ((pt.sx - p.x) ** 2 + (pt.sz - p.z) ** 2 > r * r) continue;
    if (pt === B.core && !pt.on) { sparks(p.x, AIR + .5, p.z, 1, 8, .7, .8, 1); if (B.csh) { const u = B.csh.material.uniforms; u.hd.value.set(p.x - pt.sx, .3, p.z - pt.sz).normalize(); u.hit.value = 1 } p.dead = true; return } // armoured until exposed
    hitPart(B, pt, p.dmg); sparks(p.x, AIR + .5, p.z, 2, 10); G.hits++;
    if (p.splash) splash(p.x, p.z, p.splash, p.sdmg);
    if (p.pierce > 0) p.pierce--; else p.dead = true; return;
  }
}
function hitPart(B, pt, d) {
  if (!pt.alive || B.dead) return; if (pt === B.core && !pt.on) return;
  if (pt === B.core && B.gen && B.gen.alive) d *= .25;
  pt.hp -= d;
  if (pt.hp <= 0) {
    pt.alive = false; pt.hp = 0;
    const wx = (B.ground ? gX(B.x) : B.x) + pt.lx, wz = (B.ground ? gZ(B.z) : B.z) + pt.lz;
    if (pt === B.core) { bossDown(); return }
    boom(wx, (pt.y ?? B.y) + 1, wz, 1.5, B.ground ? 1 : 0); smoke(wx, (pt.y ?? B.y) + 1, wz, 4, 2.6); sfx('bigboom', .6); addTrauma(.3); buzz(2);
    if (pt.m) { if (pt.m.parent) pt.m.parent.remove(pt.m) }
    G.score += 1500; G.cr += M.round(350 * P.st.cr); G.xp += 40;
    G.cr += M.round(240 * P.st.cr);
  }
}
function bossDown() {
  const B = G.boss; B.dead = true; $('boss').style.display = 'none';
  msg('TARGET DESTROYED', B.name, 2.4); sfx('nuke', 1); sfx('impact', .8); sfx('sub', .7, .8, .2); addTrauma(1); buzz(3); slowMo(.25, 1.1); screenFlash(.9, '#fff0cc'); camPunch(1);
  if (B.crawl || B.sky) crawlDown(B); else for (let i = 0; i < 14; i++) setTimeoutG(() => { boom((B.ground ? gX(B.x) : B.x) + rnd(-10, 10), B.y + 1, (B.ground ? gZ(B.z) : B.z) + rnd(-8, 8), rnd(1, 2.2), B.ground ? 1 : 0); sfx('boom', .5, rnd(.7, 1.1), .02); addTrauma(.2) }, i * .14);
  const rk = B.mini ? .4 : 1; G.score += M.round(20000 * rk); G.cr += M.round(2500 * P.st.cr * (1 + G.sec * .5) * rk); G.xp += M.round((400 + G.sec * 200) * rk);
  G.cr += M.round(1280 * P.st.cr * rk);
  clearShots(0, 0, 0, true);
  setTimeoutG(() => { if (G.bossObj) { scene.remove(G.bossObj); G.bossObj = null } beamsClear(); G.boss = null; W.spd = 7; missionWon() }, B.sky ? 8 : B.crawl ? (B.sea ? 8.5 : 5.6) : 3.4); // sea giants: time to watch the ship break up
}
// ================= results =================
function missionWon() {
  if (G.ending) return; G.ending = true; G.won = true; G.endT = 0;
  if (!G.boss) msg('MISSION COMPLETE', '', 2.2);
  setTimeoutG(() => storyBeat('w'), .8);
  clearShots(0, 0, 0, true); sfx('alert', .5, 1.2);
  setTimeoutG(() => showResult(true), 3);
}
function objDone() {
  const o = G.mis.obj;
  switch (o.k) { case 'ground': return G.ground >= o.v; case 'boats': return G.boats >= o.v; case 'fuel': return G.fuel >= o.v; case 'combo': return G.best >= o.v; case 'air': return G.air >= o.v; case 'hits': return (G.hitsTaken || 0) <= o.v; case 'hull': return P.hp / P.hpMax * 100 >= o.v; case 'time': return G.t >= o.v }
  return false;
}
function objProgress() {
  const o = G.mis.obj;
  switch (o.k) { case 'ground': return G.ground + '/' + o.v; case 'boats': return G.boats + '/' + o.v; case 'fuel': return G.fuel + '/' + o.v; case 'combo': return 'Best x' + G.best; case 'hits': return (G.hitsTaken || 0) + ' Taken'; case 'air': return G.air + '/' + o.v; case 'hull': return M.round(P.hp / P.hpMax * 100) + '%'; case 'time': return M.floor(G.t) + 's' }
}
function showResult(won) {
  helpEnd(won);
  G.on = false; document.body.classList.remove('lowhp'); commsReset();
  const key = G.sec + '-' + G.idx, gauntlet = G.mode === 'gauntlet' || G.mode === 'daily';
  let stars = 0;
  if (won) { stars = 1 + (objDone() ? 1 : 0) + (G.kills >= M.max(10, G.spawned * .7) || !G.tookDmg ? 1 : 0) }
  else if (gauntlet && objDone()) stars = 1;
  const prev = S.stars[key] || 0, newStars = gauntlet ? 0 : M.max(0, stars - prev);
  const starBonus = newStars * 500 * (1 + G.sec * .5);
  const keepK = won ? 1 : (gauntlet ? 1 : .5);
  const crGot = M.round(G.cr * keepK + starBonus + (won ? 300 + G.idx * 120 + G.sec * 300 : 0));
  const xpGot = M.round(G.xp * keepK + (won ? 120 + G.sec * 80 : 0));
  S.cr += crGot;
  if (!gauntlet && won) { S.stars[key] = M.max(prev, stars); const nx = G.idx + 1; if (nx < MISSIONS[G.sec].length) S.prog[G.sec] = M.max(S.prog[G.sec] || 0, nx); else { S.prog[G.sec] = M.max(S.prog[G.sec] || 0, nx); if (G.sec < SECTORS.length - 1) S.prog[G.sec + 1] = M.max(S.prog[G.sec + 1] || 0, 0) } }
  const rk0 = gauntlet ? rivRank() : 0; if (gauntlet) S.gauntlet = M.max(S.gauntlet || 0, G.score);
  const rivMsg = gauntlet ? rivTick(true) : '', rk1 = gauntlet ? rivRank() : 0;
  S.tut = 1;
  const lv0 = S.lv, xp0 = S.xp; S.xp += xpGot; while (S.lv < MAX_LV && S.xp >= xpNeed(S.lv)) { S.xp -= xpNeed(S.lv); S.lv++; S.pts++ }
  save();
  $('rT').textContent = won ? 'Mission Complete' : gauntlet ? 'Gauntlet Over' : 'Ship Destroyed';
  $('rStars').innerHTML = gauntlet ? '' : [0, 1, 2].map(i => i < stars ? '<b style="--i:' + i + '">★</b>' : '<i>★</i>').join('');
  if (!gauntlet && !S.set.rmo) for (let i = 0; i < stars; i++) setTimeout(() => { if ($('result').classList.contains('on')) { sfx('pickup', .5, 1 + i * .16); buzz(i === 2 ? 3 : 2) } }, 350 + i * 240 + 180);
  const acc = G.hits && G.shots ? M.round(G.hits / G.shots * 100) : null;
  const rows = [['Score', fmt(G.score)], ['Kills', G.kills + ' · ' + G.air + ' Air · ' + G.ground + ' Ground'], ['Best Combo', 'x' + G.best], ['Bonus: ' + G.mis.obj.t, objDone() ? '✔' : '✘ ' + objProgress()]];
  if (newStars) rows.push(['New Star Bonus', '+' + fmt(starBonus)]);
  if (!won && !gauntlet) rows.push(['Salvage Kept', '50%']);
  if (gauntlet) rows.push(['Rival Board', '#' + rk1 + (rk1 < rk0 ? ' · Up ' + (rk0 - rk1) : '')]);
  if (rivMsg) setTimeout(() => toast(rivMsg), 1600);
  rows.push(['Credits Earned', '<span class="cost"><span class="cr chip" style="padding:2px 8px">+<span id="rCr">0</span></span></span>'], ['XP', '+' + fmt(xpGot)]);
  $('rRes').innerHTML = rows.map((r, i) => '<span style="--r:' + i + '">' + r[0] + '</span><b style="--r:' + i + '">' + r[1] + '</b>').join('');
  metaResult(won);
  if (S.set.rmo) countUp($('rCr'), crGot); else setTimeout(() => countUp($('rCr'), crGot), 500 + (rows.length - 2) * 70);
  $('rLv').textContent = 'Level ' + S.lv; $('rXp').textContent = S.lv >= MAX_LV ? 'Max Level' : fmt(S.xp) + ' / ' + fmt(xpNeed(S.lv)) + ' XP';
  { const bar = $('rXpI'), to = (S.lv >= MAX_LV ? 100 : S.xp / xpNeed(S.lv) * 100) + '%';
    // the bar starts where you were and fills to where you are, so the XP you earned is something you watch arrive
    bar.style.transition = 'none'; bar.style.width = (S.lv > lv0 ? 0 : lv0 >= MAX_LV ? 100 : xp0 / xpNeed(lv0) * 100) + '%'; void bar.offsetWidth; bar.style.transition = '';
    setTimeout(() => { bar.style.width = to }, S.set.rmo ? 0 : 900); }
  $('rLvUp').style.display = S.lv > lv0 ? 'block' : 'none'; if (S.lv > lv0) $('rLvUp').textContent = 'Level ' + S.lv + ' · ' + (S.lv - lv0 > 1 ? (S.lv - lv0) + ' Perk Points' : 'Perk Point') + ' Earned';
  const canNext = won && !gauntlet && (G.idx < MISSIONS[G.sec].length - 1 || G.sec < SECTORS.length - 1);
  $('rNext').style.display = canNext ? '' : 'none';
  $('result').classList.add('on'); $('hud').classList.remove('on');
  MUS.play('shiny-tech');
}
function countUp(el, v) { let t = 0; const f = () => { t = M.min(1, t + .03); el.textContent = fmt(v * ease(t)); if (t < 1) requestAnimationFrame(f) }; f() }

// ================= Quiet Difficulty Helper (0.9.9) =================
// Jacob: "so Jakey can finish missions on his own". Like Panzer Dragoon Zwei's hidden difficulty, the game watches how a
// run is going and eases off for a player who is struggling, with no menu and no message. Hull hits (and, more gently,
// shield hits) raise G.help (0..1); ten seconds without a hit lets it drift back down. Failing the same mission makes the
// next try start a little gentler (up to 0.6 after three fails); winning it clears that. At full help enemies fire about a
// third less often, their shots do 30% less damage and newly arriving enemies are 25% less tough.
// Off on Hard, in the Gauntlet and Daily score modes and in the #bench run, so scores and the benchmark stay comparable.
function helpOn() { return S.set.diff < 3 && G.mode === 'mission' && !BENCH }
function helpStart() { S.fails = S.fails || {}; G.helpT = 0; G.helpMin = helpOn() ? M.min(.6, (S.fails[G.sec + '-' + G.idx] || 0) * .2) : 0; G.help = G.helpMin }
function helpHit(hull) { if (!helpOn()) return; G.help = M.min(1, (G.help || 0) + (hull ? .07 : .025)); G.helpT = 0 }
function helpTick(dt) { if (!G.help) return; G.helpT += dt; if (G.helpT > 10) G.help = M.max(G.helpMin || 0, G.help - dt * .012) }
function helpEnd(won) { if (G.mode !== 'mission' || BENCH) return; S.fails = S.fails || {}; const k = G.sec + '-' + G.idx; if (won) delete S.fails[k]; else S.fails[k] = M.min(5, (S.fails[k] || 0) + 1) }
function helpFire() { return 1 - .35 * (G.help || 0) }
function helpHp() { return 1 - .25 * (G.help || 0) }

// ================= giant bosses (0.12.0) =================
// Jacob: "Super Giant Tanks and Boats, An epic fortress crawl, Beams and Warships". Crawl bosses are longer than the
// screen: they slide in from the top section by section and hold while a section still has guns, so you fight your
// way along them (bow guns, then beam cannons and shield generators, then the core). The core stays under a hex shield
// until every generator is down. Beam cannons (after Void Ace's warship beams) show a red warning line, then fire a
// white-hot beam that sweeps across you: move, roll through it, or shoot the cannon first.
const BEAMS = [], BEAMGEO = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2).translate(0, 0, .5);
const BEAMFS = `uniform float mode;uniform float t;uniform float al;uniform vec3 col;varying vec2 vU;
void main(){float x=abs(vU.x-.5)*2.,g=1.-vU.y;float fade=smoothstep(1.,.85,g)*smoothstep(0.,.02,g);
if(mode<.5){float a=(1.-smoothstep(0.,1.,x))*(.45+.4*sin(t*34.));gl_FragColor=vec4(vec3(1.,.12,.08)*a*al*fade,1.);}
else{float core=1.-smoothstep(0.,.28,x),glow=pow(1.-x,2.2),rip=.82+.18*sin(g*70.-t*46.);
gl_FragColor=vec4((vec3(1.)*core*1.7+col*glow*1.3*rip)*al*fade,1.);}}`;
function mkBeam() {
  const m = new THREE.Mesh(BEAMGEO, new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: BEAMFS,
    uniforms: { mode: { value: 0 }, t: { value: 0 }, al: { value: 1 }, col: { value: new THREE.Color(1, .38, .22) } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.renderOrder = 8; m.frustumCulled = false; m.visible = false; scene.add(m); BEAMS.push(m); return m;
}
function beamsClear() { for (const m of BEAMS) { scene.remove(m); m.material.dispose() } BEAMS.length = 0 }
function beamTick(B, pt, dt) {
  const b = pt.bm || (pt.bm = { st: 0, t: rnd(1.5, 3.5), m: mkBeam(), a: 0, s: 1 }), m = b.m, u = m.material.uniforms, x = pt.sx, z = pt.sz, W0 = 3.2 * (pt.bw || 1);
  u.t.value += dt;
  if (!pt.alive || B.dead || !P.alive || G.ending) { m.visible = false; b.st = 0; return }
  const onS = z > -FIELD.hz + 1 && z < FIELD.hz * .55; b.t -= dt * helpFire();
  let w = 0;
  if (b.st === 0) { if (b.t <= 0 && onS) { b.st = 1; b.t = 1.5; b.a = aimAt(x, z); sfx('alarm', .22, 1.4, .3) } }
  else if (b.st === 1) { b.a += (aimAt(x, z) - b.a) * M.min(1, dt * 2.2); w = .4; FXA.once({ x, y: AIR + .4, z, s: 3 + M.sin(u.t.value * 30) * .8, f: PX.glow, r: 1, g: .2, b: .1, a: .9 });
    if (b.t <= 0) { b.st = 2; b.t = 2.1; b.s = M.sign(aimAt(x, z) - b.a) || (M.random() < .5 ? -1 : 1); b.a0 = b.a - b.s * .42; sfx('elaser', .9, .45, .1); sfx('mega', .45, 1.5, .2); addTrauma(.22); camKick(.06) } }
  else {
    const k = 1 - b.t / 2.1; let da = aimAt(x, z) - b.a; da = M.atan2(M.sin(da), M.cos(da)); b.a += clamp(da, -1.1 * dt, 1.1 * dt) + M.sin(u.t.value * 3) * .12 * dt; w = W0 * M.min(1, k * 8) * M.min(1, b.t * 5); // 0.14.0: tracks you while it fires (Jacob: "these beams are harmless, i am sitting still")
    FXA.once({ x, y: AIR + .45, z, s: w * 2.6, f: PX.glow, r: 1, g: .55, b: .4, a: 1 }); if (M.random() < .5) sparks(x, AIR + .4, z, 1, 14, 1, .6, .4);
    const dx = P.x - x, dz = P.z - z, al = dx * M.sin(b.a) + dz * M.cos(b.a), pp = M.abs(dx * M.cos(b.a) - dz * M.sin(b.a));
    if (al > 0 && pp < w * .5 + .6 && G.t - (b.hT || 0) > .15) { b.hT = G.t; if (damagePlayer(10 * G.dmgK, P.x, P.z)) sparks(P.x, AIR + .5, P.z, 6, 16, 1, .6, .4) }
    if (b.t <= 0) { b.st = 0; b.t = rnd(3.4, 5.2) }
  }
  if (pt.m) pt.m.rotation.y = b.a;
  m.visible = w > 0; if (w > 0) { m.position.set(x, AIR + .25, z); m.rotation.y = b.a; m.scale.set(w, 1, 90); u.mode.value = b.st === 2 ? 1 : 0 }
}
// crawl movement: hold while a section on screen still has guns (at most 14 s), slide on when it's clear
function crawlMove(B, dt) {
  const hz = FIELD.hz;
  for (const pt of B.parts) if (pt.alive && pt.sz > hz + 3 && B.zv > 0) { pt.alive = false; if (pt.m && pt.m.parent) pt.m.parent.remove(pt.m) } // a section that slid past is gone
  const hold = B.parts.some(p => p.alive && p.sz > -hz * .98 && p.sz < hz * .2) && B.holdT < 6;
  if (B.core.sz < -FIELD.hz) B.coreSeen = 1; if (B.coreSeen && B.core.sz > -FIELD.hz * .44 && B.z < B.zEnd) B.zEnd = B.z; // stop with the core well on screen (Jacob: "the fight is off screen")
  B.holdT = hold ? B.holdT + dt : (B.z < B.zEnd ? 0 : B.holdT);
  const want = !hold && B.z < B.zEnd ? B.v : 0, z0 = B.z; B.zv = lerp(B.zv || 0, want, M.min(1, dt * 1.6)); B.z = M.min(B.zEnd, B.z + B.zv * dt); if (B.z >= B.zEnd) B.zv = 0;
  if (B.fixedW) W.spd = dt > 0 ? (B.z - z0) / dt / FIELD.k : 0; // the land moves exactly as far as the fortress did (it used to coast on after the fortress stopped: Jacob "the whole structure floated")
  else W.spd = lerp(W.spd, B.fA !== undefined && crawlOff(B, 3) > crawlOff(B, 0) ? 0 : B.sea ? 2.5 : 3, M.min(1, dt * (W.spd > 1.5 ? 1 : 3)));
  if (B.kind === 'tank') { B.x = (B.bx || 0) + M.sin(B.t * .3) * 3; const y = groundY(gX(B.x), W.s - gZ(B.z)); B.y = lerp(B.y, y, M.min(1, dt * 3)) }
  if (B.sea) B.x = (B.bx || 0) + M.sin(B.t * .2) * 2;
  // the core's shield: a hex bubble until every generator is down
  if (B.csh) {
    const c = B.csh, u = c.material.uniforms, gens = B.parts.some(p => p.alive && p.gen); u.t.value += dt; u.hit.value = M.max(0, u.hit.value - dt * 2.6);
    c.position.set(B.core.sx, AIR - 1.2, B.core.sz); const r = B.core.r * 1.7; c.scale.set(r, r * .5, r);
    if (!gens && !B.cshPop) { B.cshPop = .001; msg('SHIELD DOWN', 'The Core Is Open', 1.6); sfx('shield', .7, .6); const x = B.core.sx, z = B.core.sz;
      FXA.add({ x, y: AIR, z, life: .45, s0: r * 2, s1: r * 6, f0: pick(PX.ring2), r: .5, g: .85, b: 1, a0: 1, a1: 0 }); for (let i = 0; i < 30; i++) { const a = rnd(TAU), v = rnd(8, 22); FXA.add({ x: x + M.sin(a) * r, y: AIR, z: z + M.cos(a) * r, vx: M.sin(a) * v, vz: M.cos(a) * v, life: rnd(.4, .8), s0: rnd(.6, 1.2), s1: 0, f0: pick(PX.star), rot: rnd(TAU), r: .55, g: .9, b: 1, a0: 1, a1: 0, drag: 2 }) } }
    if (B.cshPop) { B.cshPop += dt; const k = B.cshPop / .35; if (k >= 1) { scene.remove(c); c.material.dispose(); B.csh = null } else { c.scale.multiplyScalar(1 + k * .6); u.al.value = 1 - k; u.hit.value = 1 } }
    else u.al.value = M.min(1, u.al.value + dt * 2);
  }
  for (const pt of B.parts) if (pt.alive && pt.gen) FXA.once({ x: pt.sx, y: AIR - .5, z: pt.sz, s: 4.5 + M.sin(B.t * 5 + pt.lx) * .8, f: PX.glow, r: .3, g: .7, b: 1, a: .55 });
}
// ---- 0.19.0 sky warships (Jacob: "make more levels for them"): the three Void Ace hulls Meshy made on Dec 13 (Requiem,
// the Ash drone warship, the pirate carrier), each the boss of a new sixth mission in its sector. They fly low, just under
// you, nose toward you, and fight like the Black Talon: break the guns, then the core; then the hull breaks in two and falls.
// Parts sit on the hull in hull units: u runs stern (-1) to nose (+1), v across (1 = half a hull length). [type, v, u, hp, ringer]
const SKY = {
  carrier: { f: 'pircarrier', L: 52, parts: [['hangar', 0, .84, 900], ['gun', -.2, .46, 380, 1], ['gun', .2, .46, 380], ['gun', -.2, -.1, 380], ['gun', .2, -.1, 380, 1], ['ring', 0, .26, 420], ['beam', -.14, -.84, 650], ['beam', .14, -.84, 650]], core: [-.3, 2800] },
  requiem: { f: 'requiem', L: 60, parts: [['main', 0, .42, 520], ['main', 0, .22, 520], ['main', 0, .03, 520], ['main', 0, -.15, 520], ['ring', 0, -.47, 450], ['gun', 0, .76, 380], ['beam', -.12, -.86, 700], ['beam', .12, -.86, 700]], core: [-.32, 3200] },
  ash: { f: 'ashwar', L: 46, parts: [['beam', -.48, -.2, 750], ['beam', .48, -.2, 750], ['ring', 0, .3, 450], ['ring', 0, -.52, 450], ['main', 0, .78, 520], ['gun', -.28, .16, 400], ['gun', .28, .16, 400]], core: [-.05, 3600] },
};
const WSHIP = {};
function loadWarship(k) {
  const D = SKY[k]; if (WSHIP[D.f]) return WSHIP[D.f];
  return WSHIP[D.f] = loadGlb('models/warships/' + D.f + '.glb').then(g => {
    const seen = new Set();
    g.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true;
      // phones and tablets: the 1024 px maps drawn down to 512 (studio rule: phone textures 512 px or less)
      if (IS_TOUCH) for (const key of ['map', 'normalMap', 'metalnessMap', 'roughnessMap']) { const t = o.material[key]; if (!t || seen.has(t) || !t.image || t.image.width <= 512) continue; seen.add(t);
        const c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(t.image, 0, 0, 512, 512); t.image = c; t.needsUpdate = true } });
    D.g = g; return g });
}
function spawnSky(kind) {
  const D = SKY[kind];
  if (!D.g) { G.bossDue = true; loadWarship(kind).then(() => { if (G.on && !G.boss) spawnSky(kind) }).catch(e => { console.warn('warship', e); if (G.on && !G.boss) spawnBoss('vex') }); return }
  const L = M.min(D.L, FIELD.h * .78), root = new THREE.Group(); scene.add(root); G.bossObj = root;
  const hull = D.g.clone(true); hull.scale.setScalar(L / 1.9); root.add(hull); hull.updateMatrixWorld(true);
  // flattened to 2.4 units deep (the camera looks straight down, so it doesn't show): at full depth the hull sank into hills and snow
  let bb = new THREE.Box3().setFromObject(hull); hull.scale.y *= M.min(1, 2.4 / (bb.max.y - bb.min.y)); hull.updateMatrixWorld(true); bb = new THREE.Box3().setFromObject(hull);
  hull.position.y = -bb.max.y; // the deck top sits at the root, just under your flight level
  const B = { kind, sky: 1, t: 0, x: 0, z: -FIELD.hz - L / 2 - 6, parts: [], core: null, ground: false, name: (G.mis && G.mis.bossN) || SECTORS[G.sec].boss, ph: 0, dead: false,
    k: 1, y: AIR - .4, root, hullL: L, splitZ: 0, front: L / 2, stopZ: -FIELD.hz + L / 2 + 1.5, shw: L * .45 };
  const hpK = (.8 + G.diff * .35) * 2.4 * (1 + 4 * (G.kit || 0));
  for (const [t, v, u, hp, rg] of D.parts) B.parts.push(mkPart({ lx: v * L / 2, lz: u * L / 2, hp: hp * hpK, hpMax: hp * hpK, r: t === 'hangar' ? 3.4 : t === 'main' ? 2.6 : t === 'beam' ? 2.4 : 2,
    main: t === 'main' ? 1 : 0, beam: t === 'beam' ? 1 : 0, bw: .9, ringer: t === 'ring' || rg ? 1 : 0, hangar: t === 'hangar' ? 1 : 0 }));
  B.core = mkPart({ lx: 0, lz: D.core[0] * L / 2, hp: D.core[1] * hpK, hpMax: D.core[1] * hpK, r: 4.4, on: false, m: hull }); hull.traverse(o => { if (o.isMesh) B.core.mats.push([o, o.material]) });
  B.hpMax = B.parts.reduce((a, p) => a + p.hpMax, 0) + B.core.hpMax; metaBossSpawn(B, root);
  G.boss = B; G.bossDue = false; $('boss').style.display = 'block'; $('bossN').textContent = B.name;
}
// the carrier's bow hangar launches a flight of fighters at you until you shut it
function hangarLaunch(B, pt) {
  const n = B.ph >= 1 ? 4 : 3; FXA.add({ x: pt.sx, y: AIR, z: pt.sz, life: .35, s0: 2, s1: 9, f0: pick(PX.ring2), r: 1, g: .7, b: .35, a0: .9, a1: 0 }); sfx('uiswoosh', .4, .6);
  for (let i = 0; i < n; i++) setTimeoutG(() => { if (pt.alive && G.boss === B && !B.dead) spawnAir(i % 2 ? 'dart' : 'drone', pt.sx + (i - (n - 1) / 2) * 2.4, pt.sz + 1, 'line', { v: 12 }) }, i * .22);
}
function gmodelOf(k, len, kind = 'bld') { return skinModel(propProto(k, len).g.clone(true), kind) }
function spawnCrawl(kind, mini) {
  const B = { kind, t: 0, x: 0, z: 0, parts: [], core: null, ground: true, name: '', ph: 0, dead: false, crawl: true, mini: !!mini, k: 1, holdT: 0, zv: 0, y: 0 };
  const root = new THREE.Group(); scene.add(root); G.bossObj = root; B.root = root;
  const hpK = (.8 + G.diff * .35) * 2.4 * (1 + 4 * (G.kit || 0)) * (mini ? .45 : 1);
  const part = (lx, lz, y, hp, o = {}) => { const p = mkPart(Object.assign({ lx, lz, y, hp: hp * hpK, hpMax: hp * hpK, r: 2.2 }, o)); B.parts.push(p); return p };
  const gun = (lx, lz, y, hp, s = 3.2, o = {}) => { const m = tankTurret() || new THREE.Group(); m.scale.multiplyScalar(s / 1.6); m.traverse(c => { if (c.isMesh) c.castShadow = true }); m.position.set(lx, y, lz); root.add(m); const p = part(lx, lz, y, hp, Object.assign({ m, r: 1.9 * s / 3.2 }, o)); m.traverse(c => { if (c.isMesh) p.mats.push([c, c.material]) }); return p };
  const beam = (lx, lz, y, hp) => gun(lx, lz, y, hp, 4.6, { beam: 1, r: 2.6 });
  // main battery (Jacob: "an invisible giant gun, that should be an elaborate mechanical gun"): a generator plant base with
  // the quad laser turret on top, sized to the gun, so it reads as a heavy gun emplacement
  const mainGun = (lx, lz, y, hp, s = 7.5) => {
    const g = new THREE.Group(); let by = 0;
    try { const base = gmodelOf('g_rl_s_substation', s * .9, 'real'); g.add(base); by = new THREE.Box3().setFromObject(base).max.y * .85 } catch (e) { }
    const src = MODELS.turret_Laser_Quad || MODELS.turret_Laser_Doble; const top = src ? src.clone(true) : tankTurret();
    if (top) { const bb = new THREE.Box3().setFromObject(top), sz = bb.getSize(V3()), k = s / M.max(sz.x, sz.z, .01); top.scale.multiplyScalar(k); top.position.y = by - bb.min.y * k; g.add(top) }
    g.traverse(c => { if (c.isMesh) c.castShadow = true }); g.position.set(lx, y, lz); root.add(g);
    const p = part(lx, lz, y + by, hp, { m: g, main: 1, r: s * .55 }); g.traverse(c => { if (c.isMesh) p.mats.push([c, c.material]) }); return p };
  const gen = (lx, lz, y, hp) => { const m = gmodelOf('g_rl_s_oiltank', 4.2, 'real'); m.traverse(c => { if (c.isMesh) { c.material = c.material.clone(); c.material.emissive = new THREE.Color(0x2a8cff); c.material.emissiveIntensity = .9 } }); m.position.set(lx, y, lz); root.add(m); const p = part(lx, lz, y + 1, hp, { m, gen: 1, r: 2.4 }); m.traverse(c => { if (c.isMesh) p.mats.push([c, c.material]) }); return p };
  const hull = (k, len, ys, sink, rot = 0, lz = 0) => { const h = gmodelOf(k, len, kind === 'tank' ? 'veh' : 'ship'); h.scale.y *= ys; h.position.set(0, -sink, lz); h.rotation.y = rot; root.add(h); return h };
  let F = 0, coreM = null, coreR = 4.5, coreHp = 1100, coreY = 2;
  if (kind === 'warship' || kind === 'titan') {
    // capital warship: a destroyer hull far longer than the screen, bow toward you, reactor in the stern
    const L = kind === 'warship' ? 104 : 70, c0 = L * .35; coreM = hull('destroyer', L, .3, L * .061 * .3, 0, c0); B.sea = 1; B.splitZ = c0; B.hullL = L; F = c0 + L / 2;
    const yd = 1.6, f = L / 104;
    if (kind === 'warship') {
      gun(-4, 76, yd, 200); gun(4, 76, yd, 200); gun(0, 82, yd, 240, 3.4, { ringer: 1 });
      mainGun(0, 68, yd, 520, 7.5); // main battery (Jacob: "no main gun?"): two huge turrets that fire heavy salvos
      beam(0, 58, yd + .6, 420); mainGun(0, 40, yd, 520, 7.5); gun(-5.5, 50, yd, 220); gun(5.5, 50, yd, 220);
      gen(-5.5, 32, yd, 360); gen(5.5, 32, yd, 360); gun(-6, 22, yd, 230); gun(6, 22, yd, 230, 3.2, { ringer: 1 });
      beam(-5.5, 11, yd + .6, 420); beam(5.5, 11, yd + .6, 420);
      B.name = SECTORS[G.sec].boss; coreHp = 1400;
    } else {
      gun(-3.5, 48 * f + 8, yd, 180); gun(3.5, 48 * f + 8, yd, 180); mainGun(0, 44, yd, 400, 6.5); beam(0, 30, yd + .6, 360); gen(-4.5, 20, yd, 300); gen(4.5, 20, yd, 300); gun(-5, 9, yd, 200, 3.2, { ringer: 1 }); gun(5, 9, yd, 200);
      B.name = ['Sea Titan', 'River Titan', 'Ice Titan', 'Ocean Titan', 'River Titan', 'Ash Titan'][G.sec]; coreHp = 900;
    }
    coreR = 4.2; coreY = 2.4;
  } else if (kind === 'tank') {
    // super giant tank: the Mammoth, thirty units of armour rolling up the road at you
    coreM = hull('g_st_mammoth', 30, .55, 0, PI, 0); F = 16;
    beam(0, 6, 4.2, 380); gun(-6.5, 9, 3, 200); gun(6.5, 9, 3, 200); gun(-6.5, -6, 3, 200, 3.2, { ringer: 1 }); gun(6.5, -6, 3, 200, 3.2, { ringer: 1 }); gen(-3.5, -2, 4, 260); gen(3.5, -2, 4, 260);
    B.name = G.sec === 2 ? 'Frost Behemoth' : 'Behemoth'; coreHp = 900; coreR = 4.2; coreY = 4; B.y = 0;
  } else { // 'fortress': the Iron Crown at the end of a long crawl: an outer wall, a courtyard of beam towers, then the crown
    B.fixedW = 1; B.name = SECTORS[G.sec].boss; F = 60;
    const bz0 = gZ(-FIELD.hz - (F + 10) * FIELD.k), yAt = (lx, lz) => groundY(lx, W.s - (bz0 + lz)), wet = (lx, lz) => isWater(lx, W.s - (bz0 + lz));
    const put = (m, lx, lz, rot = 0) => { m.position.set(lx, yAt(lx, lz), lz); m.rotation.y = rot; root.add(m); return m };
    for (let i = -3; i <= 3; i++) if (!wet(i * 6, 54)) put(realModel(propProto('g_rl_s_containers', 6).g.clone(true), 'containers'), i * 6, 54);
    for (const sx of [-1, 1]) { const t = put(gmodelOf('g_rl_s_bunker', 7, 'real'), sx * 10, 50); const my = new THREE.Box3().setFromObject(t).max.y; gun(sx * 10, 50, my, 260, 3.4); gen(sx * 4, 46, yAt(sx * 4, 46), 380) }
    for (const sx of [-1, 1]) { const t = put(gmodelOf('g_rl_s_utility', 7, 'real'), sx * 8, 28); const my = new THREE.Box3().setFromObject(t).max.y; beam(sx * 8, 28, my, 420) }
    mainGun(0, 40, yAt(0, 40), 520, 7.5); for (const sx of [-1, 1]) mainGun(sx * 13, 18, yAt(sx * 13, 18), 480, 7); // main battery, as on Leviathan (Jacob: "iron crown same as leviathan")
    for (const [x, z] of [[-14, 34], [14, 34], [0, 38]]) if (!wet(x, z)) put(realModel(propProto('g_rl_s_containers', 5).g.clone(true), 'containers'), x, z, rnd(-.3, .3));
    const core = put(gmodelOf('g_rl_s_bunker', 12, 'real'), 0, 0); coreM = core; coreY = new THREE.Box3().setFromObject(core).max.y;
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + PI / 6, lx = M.sin(a) * 11, lz = M.cos(a) * 11;
      const mod = put(gmodelOf(i % 2 ? 'g_rl_s_bunker' : 'g_rl_s_utility', 7, 'real'), lx, lz, a); const my = new THREE.Box3().setFromObject(mod).max.y;
      put(realModel(propProto('g_rl_s_containers', 4).g.clone(true), 'containers'), lx * .55, lz * .55, a);
      gun(lx, lz, my, 220, 3.2, { ringer: i % 2 });
    }
    // fuel tanks only on dry ground, sitting on it (0.11 had them floating over the fjord)
    for (const [x, z] of [[-17, -4], [17, -4], [0, -17]]) if (!wet(x, z)) put(skinModel(propProto('g_rl_s_fuel', 5).g.clone(true), 'real'), x, z);
    coreHp = 1500; coreR = 4.8;
  }
  B.core = mkPart({ lx: 0, lz: 0, y: coreY, hp: coreHp * hpK, hpMax: coreHp * hpK, r: coreR, on: false, m: coreM }); if (coreM) coreM.traverse(o => { if (o.isMesh) B.core.mats.push([o, o.material]) });
  if (B.parts.some(p => p.gen)) {
    const c = new THREE.Mesh(SHGEO, new THREE.ShaderMaterial({ vertexShader: SHVS, fragmentShader: SHFS, uniforms: { col: { value: new THREE.Color(.25, .7, 1.4) }, hd: { value: new THREE.Vector3(0, 0, 1) }, hit: { value: 0 }, t: { value: 0 }, al: { value: 0 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    c.renderOrder = 7; c.frustumCulled = false; scene.add(c); B.csh = c;
  }
  B.front = F; B.z = -FIELD.hz - (F + 10) * FIELD.k; B.zEnd = -FIELD.hz * .36; if (kind === 'tank') { B.fA = -17; B.fB = 17 } else if (kind === 'titan') { B.fA = -14; B.fB = 60 } B.v = mini ? 8.5 : 7.5; // 0.13.0: was 3.6, long quiet slide-ins (Jacob: "sitting right now not touching a control")
  B.hpMax = B.parts.reduce((a, p) => a + p.hpMax, 0) + B.core.hpMax; metaBossSpawn(B, root);
  G.boss = B; G.bossDue = false; $('boss').style.display = 'block'; $('bossN').textContent = B.name;
}
// the end-of-mission giant on normal missions (was a heavy gunship): a Sea Titan where there's water ahead, a Behemoth on land
// 0.21.1 (Jacob: "giant tank drives over water and land effortlessly. Use enemies on the right terrain"): the giant is
// picked from the ground it will actually sit on through the fight, not a short look ahead. Solid land gets the Behemoth,
// open water the Sea Titan; a coast that is both waits a moment for a clean stretch, then sends the Heavy Gunship (it flies).
// Its footprint (ground units, along the hull) is checked against the water map; crawlOff gives the share on the wrong ground.
function crawlOff(B, ahead, kind = B.kind, gz = gZ(B.z), gx = gX(B.x), s = W.s) {
  const sea = kind === 'titan', fA = sea ? -14 : -17, fB = sea ? 60 : 17; let bad = 0, n = 0;
  for (let lz = fA; lz <= fB; lz += 4) for (const dx of sea ? [-3, 0, 3] : [-7, 0, 7]) { n++; const w = isWater(gx + dx, s + ahead - (gz + lz)); if (sea ? !w : w) bad++ }
  return bad / n;
}
function midBoss(tries = 0) {
  if (G.ending || !G.on) return; G.bossDue = true; // holds the mission open (and brings escorts) while it waits for clean ground;
  // where it will sit: the end of its slide-in (a quarter up the screen), from when it arrives to well into the fight
  // it arrives about 30-60 units of travel from now; after that the land stops under it rather than carry it onto the
  // wrong ground (crawlMove), so the Behemoth halts at the water's edge and a Titan at the shore. It may sit off centre.
  const gz = gZ(-FIELD.hz * .36), off = (k, gx) => { let w = 0; for (let a = 30; a <= 60; a += 5) w = M.max(w, crawlOff(null, a, k, gz, gx)); return w };
  let kind = null, gx = 0;
  for (const x of [0, -4, 4, -8, 8, -12, 12, -16, 16]) { for (const k of W.B.lava ? ['tank'] : G.mis.obj.k === 'boats' ? ['titan', 'tank'] : ['tank', 'titan']) if (off(k, x) === 0) { kind = k; gx = x; break } if (kind) break }
  if (!kind) { if (tries < 10) return setTimeoutG(() => midBoss(tries + 1), 1.5); G.bossDue = false; G.finT = 0; return heavyGunship() }
  const nm = kind === 'titan' ? ['Sea Titan', 'River Titan', 'Ice Titan', 'Ocean Titan', 'River Titan', 'Ash Titan'][G.sec] : G.sec === 2 ? 'Frost Behemoth' : 'Behemoth';
  G.bossDue = true; msg('WARNING', nm, 3); sfx('alarm', .7); $('warn').style.opacity = 1; setTimeoutG(() => $('warn').style.opacity = 0, 3);
  MUS.play(bossMus(1)); setTimeoutG(() => { spawnCrawl(kind, 1); if (G.boss) G.boss.bx = gx * FIELD.k }, 3);
}
function heavyGunship() { setTimeoutG(() => { const e = spawnAir('heavy', 0, -FIELD.hz - 8, 'hover', { x0: 0, stay: 999, stop: -FIELD.hz * .45, amp: 6, hpK: (1 + G.sec * .4) * (1 + 3 * (G.kit || 0)), sc: 1.8 }); e.mini = true; msg('HEAVY GUNSHIP', 'Bring It Down', 2); MUS.play('destiny') }, 2) }

// Void Ace's capital-ship death, scaled to this game: explosions march down the hull, then a flash, a ring of fire that
// clears every small ship on screen, and the wreck breaks up and sinks (or burns where it stands)
// 0.17.0 Void Ace polish: a dying warship breaks its back. The hull is copied into a bow half and a stern half, each cut
// at the midship by a clipping plane that rides with it; the halves tip up in opposite directions as they go down, hull
// plates are thrown out and settle on the water, and the break burns.
const WPLATE = [];
function breakShip(B) {
  B.root.updateMatrixWorld(true);
  // break where you can see it: the middle of the screen, kept inside the hull
  const want = B.root.worldToLocal(V3(0, 0, B.sky ? 0 : gZ(FIELD.hz * .22))).z, L2 = (B.hullL || 80) / 2; B.splitZ = M.min(B.splitZ + L2 * .8, M.max(B.splitZ - L2 * .8, want));
  const cont = new THREE.Group(); scene.add(cont); const bp = B.root.localToWorld(V3(0, 0, B.splitZ)); B.halves = [];
  const inv = B.root.matrixWorld.clone().invert(), tmp = new THREE.Matrix4(), v = V3();
  for (const sgn of [-1, 1]) {
    const h = B.root.clone(true); h.updateMatrixWorld(true); const hinv = h.matrixWorld.clone().invert(), drop = [];
    // keep only this half: triangles whose centre is on this side of the break (cut once, on the CPU)
    h.traverse(o => { if (!o.isMesh || !o.geometry.attributes.position) return; tmp.multiplyMatrices(hinv, o.matrixWorld);
      const g0 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, pa = g0.attributes.position, n = pa.count / 3, keep = [];
      for (let t = 0; t < n; t++) { let cz = 0; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pa, t * 3 + k).applyMatrix4(tmp); cz += v.z } cz /= 3; if (sgn < 0 ? cz >= B.splitZ : cz <= B.splitZ) keep.push(t) }
      if (keep.length === n) return; if (!keep.length) { drop.push(o); return }
      const g = new THREE.BufferGeometry(); for (const [nm, at] of Object.entries(g0.attributes)) { const sz = at.itemSize, src = at.array, out = new src.constructor(keep.length * 3 * sz); keep.forEach((t, i) => out.set(src.subarray(t * 3 * sz, t * 3 * sz + 3 * sz), i * 3 * sz)); g.setAttribute(nm, new THREE.BufferAttribute(out, sz, at.normalized)) }
      if (g0.groups && g0.groups.length) { // carry each triangle's material group across (kept order is ascending, so runs stay together)
        const gi = t => { for (const G0 of g0.groups) if (t * 3 >= G0.start && t * 3 < G0.start + G0.count) return G0.materialIndex; return 0 };
        let cur = -1, st = 0; keep.forEach((t, i) => { const mi = gi(t); if (mi !== cur) { if (cur >= 0) g.addGroup(st * 3, (i - st) * 3, cur); cur = mi; st = i } }); if (cur >= 0) g.addGroup(st * 3, (keep.length - st) * 3, cur) }
      o.geometry = g });
    for (const o of drop) o.parent && o.parent.remove(o);
    const pv = new THREE.Group(); pv.position.copy(bp); cont.add(pv); pv.updateMatrixWorld(true); pv.attach(h);
    B.halves.push({ pv, h, sgn, rx: 0 }) }
  scene.remove(B.root); if (G.bossObj === B.root) G.bossObj = cont; B.wreckC = cont;
  // hull plates thrown out of the break
  const mat = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: .7, metalness: .55 });
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(rnd(1.2, 3.4), .12, rnd(.8, 2.4)), mat); m.position.copy(bp).add(V3(rnd(-3, 3), rnd(1, 3), rnd(-3, 3))); m.castShadow = true; cont.add(m);
    WPLATE.push({ m, vx: rnd(-9, 9), vy: rnd(6, 14), vz: rnd(-9, 9), sx: rnd(-6, 6), sz: rnd(-6, 6), t: 0, float: rnd(2, 4) }) }
  for (let i = 0; i < 6; i++) boom(bp.x + rnd(-3, 3), 1.5, bp.z + rnd(-3, 3), rnd(1.6, 2.8), 1);
  sfx('collapse', .9, .8); sfx('debris', .8, .9); addTrauma(.5);
}
function breakTick(B, dt) {
  if (!B.halves) breakShip(B); B.bt = (B.bt || 0) + dt; const t = B.bt;
  for (const H of B.halves) { // each half tips up to ~35 degrees, rolls a little and slides under
    H.rx = M.min(.32, H.rx + dt * .25); H.pv.rotation.x = H.sgn * H.rx; H.pv.rotation.z += dt * .03 * H.sgn; H.pv.position.y -= dt * (t < 2.5 ? .3 : .9) * (H.sgn > 0 ? 1.15 : 1) * (B.sky ? 3 : 1);
    H.pv.position.z -= dt * H.sgn * (t < 1.2 ? 5 : 1.2) } // the halves drift apart: open water shows through the break
  for (let i = WPLATE.length - 1; i >= 0; i--) { const p = WPLATE[i]; p.t += dt;
    if (p.m.position.y > .1 || p.vy > 0) { p.vy -= 22 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.rotation.x += p.sx * dt; p.m.rotation.z += p.sz * dt; if (p.m.position.y < .1 && p.vy < 0) { p.vy = 0; p.m.position.y = .1; SOFT.add({ x: p.m.position.x, y: .2, z: p.m.position.z, life: 1, s0: 1, s1: 3, f0: 7, r: .9, g: .95, b: 1, a0: .6, a1: 0, gs: 1 }) } }
    else { p.m.rotation.x *= .96; p.m.rotation.z *= .96; if (p.t > p.float) p.m.position.y -= dt * .25 } }
  if (M.random() < .5) { const H = B.halves[M.random() < .5 ? 0 : 1], q = H.pv.position; smoke(q.x + rnd(-2, 2), M.max(.5, q.y + 1), q.z + rnd(-2, 2), 2, 2.4, 1) }
  if (M.random() < dt * 4) { const q = B.halves[0].pv.position; boom(q.x + rnd(-4, 4), M.max(.5, q.y + 1), q.z + rnd(-4, 4), rnd(.8, 1.4), 1) }
}
function breakClear() { WPLATE.length = 0 }
function crawlDown(B) {
  if (B.kind === 'warship' || B.kind === 'titan' || B.sky) { crewRadio('r2', .3); crewRadio('r5', 2.4); crewRadio('r6', 4.3) }
  else { crewRadio('r3', .3); crewRadio('r4', 2.4) }
  const bx = B.ground ? gX(B.x) : B.x, bz = B.ground ? gZ(B.z) : B.z, n = B.mini ? 10 : 18;
  for (let i = 0; i < n; i++) setTimeoutG(() => { const lz = B.front * (1 - i / n) - 6; boom(bx + rnd(-7, 7), (B.y || 0) + 2, bz + lz, rnd(1.2, 2.4), 1); smoke(bx + rnd(-6, 6), 2, bz + lz, 3, 3); sfx('bigboom', .45, rnd(.75, 1), .05); addTrauma(.18); camKick(.04) }, i * .13);
  setTimeoutG(() => {
    screenFlash(1, '#fff3d6'); sfx('nuke', 1, .8); sfx('mega', .8, .7); addTrauma(1); camPunch(1); buzz(3);
    for (const [s, l, c] of [[90, .7, [1, .8, .5]], [60, .5, [1, .5, .25]], [130, 1, [.6, .8, 1]]]) FXA.add({ x: B.core.sx, y: AIR - .5, z: B.core.sz, life: l, s0: 6, s1: s, f0: pick(PX.ring2), r: c[0], g: c[1], b: c[2], a0: 1, a1: 0 });
    boom(bx, (B.y || 0) + 3, bz, 4.5, 1); boom(bx, (B.y || 0) + 2, bz + B.front * .5, 3.5, 1);
    for (const e of ENEMIES) if (e.alive && e.air && onScreen(e)) setTimeoutG(() => { if (e.alive) killEnemy(e) }, rnd(.05, .4)); // the blast takes the escorts with it
    B.sink = 1;
  }, n * .13 + .1);
}

// boss music: the studio's licensed metal tracks (Jacob: "the boss music is ass use the metal songs")
function bossMus(mid) { const L = mid ? ['fast-and-strong', 'battle', 'burning-up'] : ['thrash-metal', 'burning-up', 'thrash-metal']; return L[(G.sec || 0) % 3] }

// 0.13.0 (Jacob: "not nearly enough guns and explosions. I'm literally sitting right now not touching a control"): boss fights
// used to stop the waves, so a giant sliding in left an empty sky. Escorts keep coming: small waves whenever the sky thins out.
function bossEscort(dt) {
  if (G.ending || !P.alive) return;
  G.escT = (G.escT || 0) - dt; if (G.escT > 0) return;
  let n = 0; for (const e of ENEMIES) if (e.alive && e.air && !e.boss && e.sz > -FIELD.hz && e.sz < FIELD.hz) n++;
  if (n > 15) { G.escT = .8; return }
  G.escT = rnd(1.5, 2.5); const top = -FIELD.hz - 5, hx = FIELD.hx - 3, r = M.random(), k = G.more || 1;
  if (r < .35) { const x0 = rnd(-hx + 4, hx - 4); for (let i = 0; i < M.round(6 * k); i++) spawnAir('drone', x0 + (i % 2 ? 1 : -1) * M.ceil(i / 2) * 2.2, top - M.ceil(i / 2) * 2.6, 'line', { v: 11 }) }
  else if (r < .6) { const s = M.random() < .5 ? -1 : 1; for (let i = 0; i < M.round(6 * k); i++) setTimeoutG(() => spawnAir(i % 3 ? 'drone' : 'dart', s * (hx + 6), top + 6, 'swoop', { x0: s * (hx + 6), x1: -s * rnd(0, hx), v: 13 }), i * .3) }
  else if (r < .8) { for (let i = 0; i < M.round(4 * k); i++) setTimeoutG(() => spawnAir('dart', rnd(-hx, hx), top, 'dive', {}), i * .4) }
  else { const x0 = rnd(-8, 8); spawnAir('gunship', x0, top, 'hover', { x0, stay: 5, stop: -FIELD.hz * .5 }) }
}

// Panicked radio calls from the dying giant's crew (Jacob: "use the same cries for help over the radio here"): Void Ace's
// crew calls, through their radio filter, with red-labelled subtitles in the comms box
const RAD_T = { r1: ['Bridge', 'Reactor containment is failing! All decks, report!'], r2: ['Engineering', "Engineering is gone! We've lost the whole aft section!"],
  r3: ['Deck Four', "Fire on deck four! I can't seal the bulkheads! It's spreading!"], r4: ['Bridge', 'Abandon ship! All hands, abandon ship!'],
  r5: ['Hangar Deck', "The pods won't launch! They won't launch! Somebody open the bay!"], r6: ['Bridge', "Command, we're not going to make it! Tell them we—"] };
function crewRadio(k, at) { setTimeoutG(() => {
  if (!G.on || SHOWCASE) return; sfx('rad_' + k, 1.1); sfx('click', .2, .5);
  const e = $('comms'), [who, line] = RAD_T[k]; clearInterval(cT); CQ.length = 0; cBusy = 1; cLast = G.t;
  e.className = 'earth crew'; e.style.setProperty('--cc', '#ff4a3a'); e.querySelector('b').textContent = ((G.boss && G.boss.name) || 'Enemy') + ' · ' + who;
  e.querySelector('img').src = 'fx/p_sgt.webp'; const tx = e.querySelector('.tx'); tx.textContent = line; void e.offsetWidth; e.classList.add('on', 'done');
  clearTimeout(crewRadio.t); crewRadio.t = setTimeout(() => { e.classList.remove('on', 'crew'); cBusy = 0 }, 2300) }, at) }
