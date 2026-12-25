// ================= quality =================
let perfAvg = 16, perfN = 0;
function applyQuality() {
  const dpr = window.devicePixelRatio || 1, q = S.set.q;
  // phones and iPads have 2-3x screens: rendering at 1.25x looks the same in motion and roughly halves the pixel work
  PR_CAP = q === 'high' ? M.min(dpr, 2) : q === 'low' ? M.min(dpr, 1) : window.JSS_DEV && JSS_DEV.lock ? M.min(JSS_DEV.dpr, 1.4) : M.min(dpr, 1.25);   /* 0.21.6 speed pass: computers 1.25x too (was 1.6x); High still allows 2x */   // family devices: fixed for the session
  // 0.20.1: phones and tablets draw at most ~1.8 million pixels, whatever the setting (High on an iPad mini drew 3.4 million,
  // and each screen-size buffer of the post stack grew with it, nearly 500 MB in all on the Device Bench)
  if (IS_TOUCH) PR_CAP = M.min(PR_CAP, M.max(1, M.sqrt(1.8e6 / M.max(1, window.innerWidth * window.innerHeight))));
  PR = PR_CAP;
  // low quality: no post stack, smaller shadow map (iPad mini safety valve)
  POST = q !== 'low'; const ms = q === 'low' || IS_TOUCH ? 1024 : 2048; // phones and tablets (High too, since 0.20.1): a quarter of the shadow pixels
  if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null } }
  resize();
}
function adaptQuality(dt) {
  // Never changes the resolution during play: a mid-fight change showed as a flicker and a blurrier picture.
  // If the game runs slow, the lower resolution is saved and used from the next mission (applied on the
  // loading screen). Phones and iPads never go below 1x, so the picture stays sharp.
  if (G.on && !G.hold && !G.paused) { const ms = M.min(dt, .1) * 1000; fxMs = lerp(fxMs, ms, .08); FXK = clamp(FXK + (fxMs > 19 ? -1.2 : fxMs < 16.2 ? .5 : 0) * M.min(dt, .1), .45, 1) }
  if (S.set.q !== 'auto' || (window.JSS_DEV && JSS_DEV.lock)) return;
  if (G.on && !G.hold && !G.paused) {
    perfAvg = lerp(perfAvg, M.min(dt, .05) * 1000, .03); if (++perfN < 600) return; perfN = 0;
    const floor = IS_TOUCH ? 1 : .8;
    if (perfAvg > 26 && PR > floor) PR_NEXT = M.max(floor, PR - .25);
  } else if (PR_NEXT && G.hold) { PR = PR_NEXT; PR_NEXT = 0; resize(); perfAvg = 16; perfN = 0 }
  else if (SCREEN === 'title' && !IS_TOUCH && document.visibilityState === 'visible' && dt < .1) {
    // 0.9.10 (Jacob: "sluggish on the pc"): computers with a weak graphics chip used to play a whole slow mission
    // before the resolution came down. The title screen now tunes it first: every 2 s of frames that run under
    // ~45 fps step the picture down (to 0.8 at the lowest), then it measures again. No fight to flicker.
    titleT += dt; if (titleT < 0) return; titleMs += dt; titleN++; if (titleT < 2) return;
    const avg = titleMs / titleN * 1000; titleT = titleMs = titleN = 0;
    if (avg > 22 && PR > .8) { PR = M.max(.8, PR - .25); resize(); titleT = -1 } // give the new size a second to settle
  }
}
let titleT = -2, titleMs = 0, titleN = 0; // the first 2 s are skipped: shaders are still warming up
let PR_NEXT = 0, fxMs = 16;

// ================= title backdrop =================
function titleScene() {
  G.on = false; document.body.classList.remove('lowhp'); clearEnemies(); clearFx(); for (const k of PICKS) dropCrate(k); PICKS.length = 0; TIMERS.length = 0;
  if (G.bossObj) { scene.remove(G.bossObj); G.bossObj = null } G.boss = null; $('boss').style.display = 'none';
  W.spd = 7; W.seaT = 1e9; W.bias = .04; W.landT = 1e9; // a little more land under the title
  resetWorld(['coast', 'desert', 'arctic'][M.min(2, M.max(0, ...Object.keys(S.prog).map(Number).filter(k => unlockedSec(k))))] || 'coast', 5, 0);
  spawnPlayer(); P.z = FIELD.hz * .62; P.inv = 0; titleSpot();
}
// The title ship flies in clear sky (0.9.4): under the menu when there is room, beside the column on a computer's
// Wide Stage when there isn't, never behind a button. Measured from layout offsets, so menu animations don't move it.
const TSPOT = { x: 0, z: 0, amp: 4 }, TRC = new THREE.Raycaster(), TPL = new THREE.Plane(new THREE.Vector3(0, 1, 0), -AIR), TV = new THREE.Vector3();
function titleSpot() {
  const t = $('title'), mn = t && t.querySelector('.menu'); if (!mn || !P.m) return;
  const H = window.innerHeight, ppu = H / FIELD.vh, need = 5.5 * ppu, menuBot = mn.offsetTop + mn.offsetHeight, colW = VW();
  const cr = renderer.domElement.getBoundingClientRect(), bl = document.body.classList.contains('col') ? document.body.getBoundingClientRect().left : 0;
  let x = colW / 2, y, amp = 4, side = (cr.width - colW) / 2;
  if (H - menuBot - 20 >= 2 * need) y = M.max(menuBot + need + 6, menuBot + 10 + (H - menuBot - 10) * .45); // clear sky under the menu
  else if (side > need * 2.4) { x = colW + M.min(side / 2, 240); y = H * .55; amp = 1.5 }                 // beside the column
  else y = H - need * .9;                                                                                  // last resort: low on the screen
  camera.updateMatrixWorld();
  TRC.setFromCamera({ x: (bl + x - cr.left) / cr.width * 2 - 1, y: 1 - (y - cr.top) / cr.height * 2 }, camera);
  if (!TRC.ray.intersectPlane(TPL, TV)) return;
  TSPOT.x = TV.x; TSPOT.z = TV.z; TSPOT.amp = amp; P.z = TV.z;
}
function idle(dt) {
  updateWorld(dt);
  if (P.m) { const t = performance.now() / 1000; P.x = TSPOT.x + M.sin(t * .5) * TSPOT.amp; P.bank = -M.cos(t * .5) * .25; P.m.position.set(P.x, AIR, P.z); P.body.rotation.z = -P.bank; P.m.visible = true;
    for (const sx of [-.5, .5]) FXA.once({ x: P.x + sx, y: AIR + .2, z: P.z + 2.7, s: 1.9, sx: .55, f: PX.flame[3], rot: PI, r: .45, g: .75, b: 1, a: 1 }); shadowOf(P.x, P.z, 3.2) }
  updateFx(dt);
}

// ================= showcase mode (#showcase) =================
// Used by the studio's Game Showcase page. An arcade-style attract demo: the computer flies a scripted run that shows
// every jet, gun, missile, support system, power-up, Barrel Roll, Drive, Nova Storm and a boss, captioning each one.
const SHOWCASE = /showcase/.test(location.hash), BENCH = /bench/.test(location.hash);
const scCap = (t, s = '') => { try { if (parent !== window) parent.postMessage({ jssCap: { t, s } }, '*') } catch (e) { } };
let scWeave = 0, scI = 0;
function scLoad(jet, p, s, u) {
  S.jet = jet; S.eq = { p, s, u }; S.arms = Object.assign({}, S.arms, { [p]: 5, [s]: 3, [u]: 3 }); S.jets[jet] = { a: 3, s: 3, e: 2, r: 3 };
  const x = P.x, z = P.z; spawnPlayer(); P.x = P.tx = x; P.z = P.tz = z; P.nova = 30; P.inv = 1.2;
  shockwave(P.x, AIR, P.z, 9, .5, .8, 1); sfx('shield', .4, 1.4);
}
function scWave(kind) {
  const top = -FIELD.hz - 5, hx = FIELD.hx - 3;
  if (kind === 'vline') { const x0 = rnd(-hx + 4, hx - 4); for (let i = 0; i < 7; i++) spawnAir('drone', x0 + (i % 2 ? 1 : -1) * M.ceil(i / 2) * 2.2, top - M.ceil(i / 2) * 2.6, 'line', { v: 11 }) }
  if (kind === 'sine') { const x0 = rnd(-hx + 8, hx - 8); for (let i = 0; i < 8; i++) setTimeoutG(() => spawnAir('drone', x0, top, 'sine', { x0, amp: 7, w: 1.6, ph: 0, v: 10 }), i * .3) }
  if (kind === 'swoop') { const s = M.random() < .5 ? -1 : 1; for (let i = 0; i < 7; i++) setTimeoutG(() => spawnAir(i % 3 === 0 ? 'dart' : 'drone', s * (hx + 6), top + 6, 'swoop', { x0: s * (hx + 6), x1: -s * rnd(0, hx), v: 13 }), i * .28) }
  if (kind === 'darts') for (let i = 0; i < 5; i++) setTimeoutG(() => spawnAir('dart', rnd(-hx, hx), top, 'dive', {}), i * .4);
  if (kind === 'gunships') for (let i = 0; i < 3; i++) { const x0 = (i - 1) * 11; spawnAir('gunship', x0, top - i * 2, 'hover', { x0, stay: 6, stop: -FIELD.hz * rnd(.35, .5) }) }
  if (kind === 'bomber') { spawnAir('bomber', 0, top - 2, 'hover', { x0: 0, stay: 8, stop: -FIELD.hz * .5, amp: 6 }) }
}
const SC_SCRIPT = [
  [0.1, () => { scLoad('talon', 'vulcan', 'homing', 'drones'); scCap('Pulse Cannon', 'Talon Scout · Seeker Swarm · Wing Drones'); scWave('vline') }],
  [3.5, () => scWave('sine')],
  [6, () => { dropPick('power', 0, -FIELD.hz * .15); dropPick('shield', -8, -FIELD.hz * .25); scCap('Power-Ups', 'Overcharge, Aegis, Wingmen and Nova Storms') }],
  [9.5, () => { scWave('gunships'); scCap('Gunships', 'Heavy Fire Incoming') }],
  [12, () => { IN.roll = true; scCap('Roll', 'Nothing Can Hit You Mid-Roll') }],
  [15, () => { scLoad('hornet', 'scatter', 'rockets', 'barrier'); scCap('Scatter Gun', 'Hornet Interceptor · Arc Caster · Phase Barrier'); scWave('swoop') }],
  [18, () => scWave('darts')],
  [20.5, () => { P.od = 100; IN.od = true; scCap('Obliterate', 'Double Fire Rate for Six Seconds'); scWave('vline'); scWave('sine') }],
  [26.5, () => { scLoad('rhino', 'laser', 'bombs', 'nanites'); scCap('Pulse Laser', 'Rhino Destroyer · Ion Lance · Repair Nanites'); scWave('bomber') }],
  [31, () => { scWave('sine'); scWave('vline'); scWave('swoop') }],
  [33.5, () => { P.nova = 100; megaBomb(); scCap('Nova Storm', 'A Wave That Wrecks Everything Ahead') }],
  [36, () => { scLoad('wraith', 'plasma', 'homing', 'magnet'); scCap('Plasma Lance', 'Wraith Phantom · Salvage Magnet'); scWave('gunships') }],
  [40, () => { msg('WARNING', 'The Black Talon', 3); sfx('alarm', .7); $('warn').style.opacity = 1; setTimeoutG(() => $('warn').style.opacity = 0, 3); scCap('Boss Fight', 'The Black Talon'); MUS.play('thrash-metal'); setTimeoutG(() => { if (!G.boss) spawnBoss('vex') }, 3) }],
  [47, () => { P.od = 100; IN.od = true; scCap('Obliterate', 'Unload on the Boss') }],
  [52, () => { P.nova = 100; megaBomb(); scCap('Nova Storm', 'Tears Chunks off the Boss') }],
];
function showcasePilot(dt) {
  if (!P.alive) return;
  while (scI < SC_SCRIPT.length && G.t >= SC_SCRIPT[scI][0]) SC_SCRIPT[scI++][1]();
  G.nextWave = M.max(G.nextWave, 2); // the script sends the waves
  if (P.hp < P.hpMax * .45) P.hp = M.min(P.hpMax, P.hp + dt * 25); // the demo pilot never goes down
  scWeave += dt;
  const hw = FIELD.hwAt(P.z);
  let tx = M.sin(scWeave * .9) * hw * .6, tz = FIELD.hz * (.32 + .2 * M.sin(scWeave * .45)), best = 1e9;
  // targets: the boss's live parts, else the nearest enemy above
  if (G.boss) { const pts = G.boss.parts.filter(p => p.alive); const t = pts.length ? pts[(M.floor(scWeave / 3)) % pts.length] : G.boss.core; if (t) tx = t.sx + M.sin(scWeave * 2) * 2 }
  else for (const e of ENEMIES) { if (!e.alive || e.sz > P.z - 3) continue; const d = (P.z - e.sz) * .35 + M.abs(e.sx - P.x) + (e.air ? 0 : 5); if (d < best) { best = d; tx = e.sx } }
  // pickups win when close
  for (const k of PICKS) if (k.type !== 'cr' && k.z < P.z + 4 && k.z > P.z - 20 && M.abs(k.x - P.x) < 18) { tx = k.x; tz = M.max(-FIELD.hz * .2, k.z + 1); break }
  // dodge shots and rammers
  let push = 0, close = 0;
  for (const p of ESH.list) { if (p.dead || p.fake) continue; const dz = P.z - p.z, dx = p.x - P.x; if (dz > -1 && dz < 8 && M.abs(dx) < 2.4) { push -= M.sign(dx || 1) * (2.4 - M.abs(dx)) * (1 - dz / 9); if (dz < 2.2) close++ } }
  for (const e of ENEMIES) if (e.alive && e.air && M.abs(e.sx - P.x) < e.r + 2 && P.z - e.sz < 6 && P.z - e.sz > -2) push -= M.sign(e.sx - P.x || 1) * 3;
  if (close >= 2 && P.rollCd <= 0) IN.roll = true;
  tx += push * 3.2;
  IN.kx = clamp((tx - P.x) / 2.2, -1, 1); IN.kz = clamp((tz - P.z) / 2.5, -1, 1); IN.fire = true;
}
function showcaseStart() {
  document.documentElement.classList.add('showcase');
  const st = document.createElement('style'); st.textContent = '#touch,#pauseB,#acts,#hint{display:none!important}'; document.head.appendChild(st);
  S.set.diff = 1;
  const go = () => { scI = 0; launch('gauntlet', 1, 0); const w = setInterval(() => { if (G.on && !G.hold) { clearInterval(w); G.dmgK *= .35 } }, 200) };
  go();
  setInterval(() => { if (!G.on && SCREEN !== 'load' && !showcaseStart.wait) { showcaseStart.wait = 1; setTimeout(() => { showcaseStart.wait = 0; $('result').classList.remove('on'); go() }, 3000) } }, 500);
}

// ================= one game step =================
function step(dt) {
  G.t += dt; updateTimers(dt); updateWorld(dt); waveDirector(dt); popTick(); railTick(); if (G.tut) tutTick(G.rdt || dt);
  if (G.ending) { G.endT += dt; IN.dx = IN.dz = 0 }
  if (G.ending && G.endT > 1.2) { P.z -= (G.endT - 1.2) * 45 * dt; P.m.position.z = P.z; P.body.rotation.z = lerp(P.body.rotation.z, 0, dt * 4); FXA.once({ x: P.x, y: AIR, z: P.z + 2.2, s: 3, f: 0, r: .6, g: .8, b: 1, a: 1 }) }
  else { if (SHOWCASE || BENCH) showcasePilot(dt); updatePlayer(dt) }
  for (const e of ENEMIES) if (e.alive) { e.air ? updateAir(e, dt) : updateGround(e, dt); unflash(e, dt) }
  let j = 0; for (let i = 0; i < ENEMIES.length; i++) if (ENEMIES[i].alive) ENEMIES[j++] = ENEMIES[i]; ENEMIES.length = j;
  updateBoss(dt); shieldTick(dt); updateWave(dt); updatePicks(dt); metaStep(dt); updateCombo(dt); updateWrecks(dt);
  updateFx(dt);
  shotsVsEnemies(); shotsVsPlayer();
  updateHud();
  helpTick(dt);
  if (G.failT > 0) { G.failT -= dt; if (G.failT <= 0) showResult(false) }
}

// ================= main loop =================
let lastT = performance.now(), opsDrawn = 0;
// slow motion for the big moments (Nova Storm, Drive, boss kills)
const TS = { k: 1, t: 0 };
function slowMo(k, d) { if (S.set.rmo) return; TS.k = k; TS.t = M.max(TS.t, d) }
// hit-stop: the game all but freezes for a few hundredths of a second when something big blows up, so the blast lands.
// Spaced out so a chain of kills doesn't stutter; off with Reduce Motion.
const HS = { t: 0, last: -9 };
function hitStop(d) { if (S.set.rmo || G.t - HS.last < .4) return; HS.t = M.max(HS.t, d); HS.last = G.t }
let jcpOn = false;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = M.min(.05, M.max(0, (now - lastT) / 1000)); lastT = now;
  pollInput();
  { const jcp = !!(G.on && !G.paused && !G.hold && SCREEN === 'hud' && !hgOn); if (jcp !== jcpOn) { jcpOn = jcp; window.jssCursor && jssCursor.play(jcp) } }
  if (IN.pause) { IN.pause = false; if (G.on && SCREEN === 'hud') pauseGame(!G.paused) }
  if (hgOn) { renderHangar3D(dt); return }
  if (SCREEN === 'ops' && !G.on) { if (opsDrawn++ > 2) return } else opsDrawn = 0; // menu covers the world: stop drawing it
  if (!(G.on && !G.paused && !G.hold)) IN.dx = IN.dz = 0;
  if (G.on && !G.paused && !G.hold) { let sd = dt; G.rdt = dt; if (TS.t > 0) { TS.t -= dt; sd = dt * lerp(1, TS.k, M.min(1, TS.t / .15)) } if (HS.t > 0) { HS.t -= dt; sd *= .06 } step(sd) }
  else if (!G.on && SCREEN !== 'load') idle(dt);
  fieldTween(dt); FLAMEMAT.uniforms.uT.value = now / 1000;
  if (!G.paused) applyShake(dt);
  renderMain();
  adaptQuality(dt);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && G.on && !G.paused && SCREEN === 'hud') pauseGame(true) });

// ================= boot =================
async function boot() {
  applyQuality(); applyHand(); if (S.set.rmo === undefined) S.set.rmo = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0; applyMotion();
  const bar = $('ldBar'), setP = p => bar.style.width = (p * 100) + '%';
  $('ldTip').textContent = pick(TIPS);
  const ships = ['Striker', 'Bob', 'Spitfire', 'Zenith', 'Dispatcher', 'Challenger', 'Omen', 'Pancake', 'Insurgent', 'Imperial'];
  const texs = ['striker_blue', 'bob_orange', 'spitfire_red', 'zenith_red', 'dispatcher_purple', 'challenger_green', 'omen_orange', 'pancake_orange', 'insurgent_red', 'imperial_red', 'imperial_orange'];
  const jobs = [
    ...texs.map(t => () => loadTex(t)),
    ...ships.map(k => () => loadShip('ship_' + k).then(g => MODELS['ship_' + k] = g)),
    ...['turret_Laser_Doble', 'turret_Laser_Quad'].map(k => () => loadShip(k).then(g => MODELS[k] = g)),
    () => loadGlb('models/water/boat-speed-a.glb').then(g => MODELS.boat_speed = g),
    () => loadGlb('models/water/boat-tug-a.glb').then(g => MODELS.boat_tug = g),
    () => loadGlb('models/water/ship-cargo-a.glb').then(g => MODELS.ship_cargo = g),
    () => loadGlb('models/water/ship-large.glb').then(g => MODELS.ship_large = g),
    () => loadGlb('models/boats/destroyer.glb').then(g => { g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true } }); MODELS.destroyer = g }).catch(e => console.warn('destroyer', e)), // the capital warship and Sea Titan hulls
    ...['train', 'soldier', 'tank1', 'tank2', 'tank3', 'tank4', 'truck_q', 'truck_k', 'truckflat_k', 'mech_George', 'mech_Stan', 'mechA_George', 'mechA_Leela'].map(n => () => loadJsonGlb('models/ground/' + n + '.json').then(g => MODELS['g_' + n] = g)),
    // 0.20.0 realistic buildings (Sketchfab CC BY, one 512 px WebP atlas each): town sets per biome and every structure
    ...['c_chicago_a', 'c_chicago_b', 'c_oldapt', 'c_london', 'd_mud', 'd_adobe_a', 'd_adobe_b', 'd_concrete', 'd_house', 'a_russian', 'a_cabin', 'a_blue', 'a_shed', 's_fuel', 's_oiltank', 's_factory', 's_utility', 's_hangar', 's_wh', 's_containers', 's_radar', 's_substation', 's_stacks', 's_silo', 's_watertower', 's_wind', 's_solar', 's_tower', 's_helipad', 's_bunker'].map(n => () => loadJsonGlb('models/ground/rl_' + n + '.json').then(g => MODELS['g_rl_' + n] = rlShrink(g, n))),
    ...['tree_oak', 'tree_fat', 'tree_palm', 'tree_palmTall', 'tree_pineRoundA', 'tree_pineDefaultA', 'rock_largeA', 'rock_largeC'].map(n => () => loadJsonGlb('models/nature/' + n + '.json').then(g => MODELS['n_' + n] = g)),
    ...['Grass004', 'Grass005', 'Ground031', 'Ground037', 'Ground111', 'Gravel043', 'Road007', 'RoofingTiles014A', 'CorrugatedSteel005', 'Concrete034', 'MetalPlates006', 'Rust009', 'Rails001'].map(n => () => loadPbr(n)),
    ...['sunset', 'sky'].map(n => () => loadEnv(n)),
    ...['rad_r1', 'rad_r2', 'rad_r3', 'rad_r4', 'rad_r5', 'rad_r6', 'click', 'cannon', 'gun', 'hit', 'carboom', 'nuke', 'mega', 'laser', 'boom', 'bigboom', 'pickup', 'coin', 'shield', 'hull', 'missile', 'elaser', 'uiswoosh', 'boost', 'alarm', 'alert', 'beep', 'pshot', 'pshot2', 'hvshot', 'ptail', 'thud', 'collapse', 'debris', 'sub', 'blastsub', 'impact', 'flyby'].map(n => () => loadSfx(n)),
  ];
  jobs.push(() => loadJets3D().catch(e => console.warn('jets', e)));
  jobs.push(() => loadAliens3D().catch(e => console.warn('aliens', e)));
  // 0.9.6 textured ground units: Sketchfab mechs (AJF-12 Dvergr, N-Gen Mech, Heavy Evil Mech; CC BY) and the studio's Meshy pickups
  for (const [f, k] of [['evil_mech', 'evil'], ['car_pickup', 'pickup'], ['car_suv', 'suv']]) jobs.push(() => loadGlb('models/st/' + f + '.glb').then(g => { g.traverse(o => { if (o.isMesh) { o.castShadow = true; if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals() } }); MODELS['g_st_' + k] = g }).catch(e => console.warn(f, e)));
  for (const n of ['mammoth', 'stealthtank']) jobs.push(() => loadGlb('models/st/' + n + '.glb').then(g => { g.traverse(o => { if (o.isMesh) { o.castShadow = true; for (const m of [].concat(o.material)) { if ('roughness' in m) m.roughness = M.max(m.roughness ?? 1, .45); if ('envMapIntensity' in m) m.envMapIntensity = .5 } } }); MODELS['g_st_' + n] = g }).catch(e => console.warn(n, e)));
  jobs.push(() => loadNature().catch(e => console.warn('nature', e)));
  for (const n of ['tank', 'bunker', 'fuel_silo', 'sam_launcher', 'patrol_boat']) jobs.push(() => loadGlb('models/meshy/' + n + '.glb').then(g => MODELS['g_ms_' + n] = g).catch(e => console.warn('meshy ' + n, e)));
  // six at a time: starting all ~90 downloads at once (many are big base64 model files) spiked memory on the iPad mini
  let n = 0, nx = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (nx < jobs.length) { const j = jobs[nx++]; await j(); setP(.05 + ++n / jobs.length * .85) } }));
  for (const k of ['turret_Laser_Doble', 'turret_Laser_Quad']) MODELS[k].traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.metalness = .6; o.material.roughness = .45 } });
  if (window.JSS_NOTE) JSS_NOTE('Pictures ' + PIC.kept + ' kept, ' + PIC.shared + ' shared, ' + PIC.shrunk + ' shrunk');
  prepProps(); initFx(); initClouds();
  titleScene(); setHangarJet(S.jet);
  renderer.compile(scene, camera); for (let i = 0; i < 3; i++) { updateWorld(1 / 60); renderMain(); await new Promise(r => requestAnimationFrame(r)) }
  setP(1);
  await new Promise(r => setTimeout(r, 250));
  unveil($('load'));
  show('title');
  if (BENCH) benchStart(); else if (SHOWCASE) { showcaseStart(); } else if (!S.name) setTimeout(() => $('namer').classList.add('on'), 400);
  lastT = performance.now(); requestAnimationFrame(frame);
}
window.onField = () => { if (P.m && !G.on) { P.z = FIELD.hz * .62; if (SCREEN === 'title' || SCREEN === 'load') titleSpot() } };
// test hook
window.__scene = scene; window.__dbg = { camera, renderMain, get post() { return POST }, set post(v) { POST = v }, get FXA() { return FXA }, get ESH() { return ESH }, get PSH() { return PSH }, get SOFT() { return SOFT }, sun, TERR, waterMat, terrMat, bloom, GRADE, composer }; window.__st = { IN, G, P, hitPart, spawnCrawl, midBoss, beamsClear, get BEAMS() { return BEAMS }, get SHIELDS() { return SHIELDS }, get S() { return S }, W, ENEMIES, boom, updateFx, get EXF() { return EXF }, FIELD, DBG, startMission, show, launch, showResult, spawnAir, spawnBoss, megaBomb, renderer, dropPick, killEnemy, spawnGround, shipBuild, lookOf, openSettings, slowMo, get SCREEN() { return SCREEN }, sim(n, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt) }, step, renderMain, get POST() { return POST }, scene, camera, placeTown, populate, BLD, bldDamage, killEnemy, bldInit, get REAL() { return REAL }, realY, realRoad, realStreet, launch, gZ, layRail, isWater, groundY };
boot().catch(e => { $('ldTip').textContent = 'Could not load: ' + e.message; console.error(e) });

// ================= on-device Benchmark (#bench, 0.9.6) =================
// Phone and iPad performance only counts when measured on the device itself (studio rule). Open the game with #bench
// on the iPad: it flies the opening 45 s of Harbour Raid on autopilot (ship can't die), then shows a results card.
function benchStart() {
  S.set.diff = 2; DBG.god = true;
  launch('mission', 0, 1).then(() => {
    const fr = [], t0 = performance.now(); let last = t0, peak = 0;
    const f = now => { fr.push([now - t0, now - last]); last = now; peak = M.max(peak, renderer.info.render.calls); if (now - t0 < 45000 && G.on) requestAnimationFrame(f); else benchCard(fr, peak) };
    requestAnimationFrame(f);
  });
}
function benchCard(fr, peak) {
  const all = fr.map(v => v[1]).slice(5).sort((a, b) => a - b), q = p => all[M.min(all.length - 1, M.floor(all.length * p))] || 0;
  const seg = [0, 5, 10, 20, 45].slice(0, -1).map((a, i, A) => { const b = [5, 10, 20, 45][i], x = fr.filter(v => v[0] >= a * 1000 && v[0] < b * 1000).map(v => v[1]); return `${a}–${b} s: ${M.round(x.length / (b - a))} fps, ${x.filter(v => v > 33).length} hitches` });
  const txt = [`Storm Talon ${VERSION} Benchmark`, `Average ${M.round(fr.length / 45)} fps · median frame ${q(.5).toFixed(1)} ms · slowest 5% ${q(.95).toFixed(1)} ms · worst ${M.round(all[all.length - 1] || 0)} ms`, `Frames over 33 ms: ${all.filter(v => v > 33).length}`, ...seg, `Resolution ${renderer.getPixelRatio().toFixed(2)}x · screen ${innerWidth}x${innerHeight} · effects ${M.round(FXK * 100)}%`, navigator.userAgent].join('\n');
  G.on = false; const d = document.createElement('div'); d.className = 'ov on'; d.style.zIndex = 99;
  d.innerHTML = `<div class="card"><h2>Benchmark</h2><pre style="white-space:pre-wrap;font:600 14px Rajdhani;color:var(--tx);margin:0">${txt.replace(/</g, '&lt;')}</pre><div class="btns"><button class="btn pri" id="bCopy">Copy Results</button></div></div>`;
  document.body.appendChild(d); $('bCopy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(txt); $('bCopy').textContent = 'Copied' };
}
