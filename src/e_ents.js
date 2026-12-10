// ================= models =================
const SHIPMAT = {};
// ship paint, panel normals and rim light: the same look as Nova Lanes' fighters
function detailMaps(img) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.drawImage(img, 0, 0, S, S);
  const src = x.getImageData(0, 0, S, S).data, L = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) L[i] = (src[i * 4] * .3 + src[i * 4 + 1] * .59 + src[i * 4 + 2] * .11) / 255;
  const n = x.createImageData(S, S), r = x.createImageData(S, S), k = 2.6;
  for (let y = 0; y < S; y++) for (let X = 0; X < S; X++) {
    const at = (a, b) => L[((y + b + S) % S) * S + ((X + a + S) % S)];
    const dx = (at(1, -1) + 2 * at(1, 0) + at(1, 1)) - (at(-1, -1) + 2 * at(-1, 0) + at(-1, 1)), dy = (at(-1, 1) + 2 * at(0, 1) + at(1, 1)) - (at(-1, -1) + 2 * at(0, -1) + at(1, -1));
    let nx = -dx * k, ny = dy * k, nz = 1; const l = M.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * S + X) * 4; n.data[i] = (nx * .5 + .5) * 255; n.data[i + 1] = (ny * .5 + .5) * 255; n.data[i + 2] = (nz * .5 + .5) * 255; n.data[i + 3] = 255;
    const lum = L[y * S + X], ro = clamp(.78 - lum * .55 + (M.abs(dx) + M.abs(dy)) * .4, .18, .95) * 255; r.data[i] = r.data[i + 1] = r.data[i + 2] = ro; r.data[i + 3] = 255;
  }
  const mk = d => { const cc = document.createElement('canvas'); cc.width = cc.height = S; cc.getContext('2d').putImageData(d, 0, 0); const t = new THREE.CanvasTexture(cc); t.flipY = false; t.anisotropy = 4; return t };
  return { n: mk(n), r: mk(r) };
}
const RIM = { value: new THREE.Color(.55, .75, 1) };
function shipMat(tex) {
  if (SHIPMAT[tex]) return SHIPMAT[tex];
  const t = TEX[tex], dm = t.image ? detailMaps(t.image) : null;
  const m = new THREE.MeshStandardMaterial({ map: t, metalness: .42, roughness: 1, roughnessMap: dm && dm.r, normalMap: dm && dm.n, normalScale: new THREE.Vector2(.9, .9), envMapIntensity: 1.1 });
  m.onBeforeCompile = sh => { sh.uniforms.rimCol = RIM; sh.fragmentShader = 'uniform vec3 rimCol;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float rimF = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);\n totalEmissiveRadiance += rimCol * rimF * .22;') };
  return SHIPMAT[tex] = m;
}
const FLASHMAT = new THREE.MeshBasicMaterial({ color: 0xffffff });
// ================= pre-rendered jets =================
// Raptor's trick done with Cycles: each jet is rendered offline (smoothed, bevelled, painted, lit by the game's sun)
// into 7 bank frames; in game it is one flat quad that casts a real shadow and swaps frames as it banks.
const JSPR = {};
async function loadJetSprites() {
  const meta = await (await fetch('fx/jets/jets.json')).json();
  await Promise.all(Object.keys(meta).map(async k => {
    const t = await texL.loadAsync('fx/jets/' + k + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(1 / 7, 1);
    JSPR[k] = { tex: t, span: meta[k].span, hero: !!meta[k].hero };
    if (meta[k].hero) { const h = await texL.loadAsync('fx/jets/' + k + '_hero.webp'); h.colorSpace = THREE.SRGBColorSpace; h.repeat.set(1 / 6, 1 / 4); JSPR[k].heroTex = h }
  }));
}
// pre-rendered ground and sea units: hull strip [coast, desert, arctic] (+ turret strip for tanks), one quad each
const PSPR = {}, PVARS = ['coast', 'desert', 'arctic'];
async function loadPropSprites() {
  const meta = await (await fetch('fx/props/props.json')).json();
  await Promise.all(Object.keys(meta).map(async k => {
    const ld = async n => { const t = await texL.loadAsync('fx/props/' + n + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t };
    const n = meta[k].n || 1, hull = await ld(k); hull.repeat.set(1 / n, 1);
    PSPR[k] = { hull, n, turret: meta[k].turret, tt: meta[k].turret ? await ld(k + '_t') : null };
    if (PSPR[k].tt) PSPR[k].tt.repeat.set(1 / n, 1);
  }));
}
function spriteQuad(tex, size, y, vi, n) {
  const t = tex.clone(); t.needsUpdate = true; t.offset.x = vi / n;
  const geo = new THREE.PlaneGeometry(size, size).rotateX(-PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .35 }), m = new THREE.Mesh(geo, mat);
  m.position.y = y; m.castShadow = true; m.userData.flashMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .35, color: new THREE.Color(2.6, 2.6, 2.6) });
  return m;
}
function spriteProp(key, len, h = 1) {
  const S0 = PSPR[key], size = len * 1.08, vi = S0.n > 1 ? M.max(0, PVARS.indexOf(W.biome)) : 0, g = new THREE.Group();
  g.add(spriteQuad(S0.hull, size, h * .9, vi, S0.n));
  let top = null;
  if (S0.tt) { top = new THREE.Group(); top.name = 'turret'; top.position.set(S0.turret[0] * size, 0, S0.turret[1] * size); top.add(spriteQuad(S0.tt, size, h * 1.5, vi, S0.n)); g.add(top) }
  g.userData.spr = true; return g;
}
const BANK_MAX = M.sin(40 * PI / 180);
function spriteJet(key, len) {
  const J = JSPR[key], size = len * J.span;
  const geo = new THREE.PlaneGeometry(size, size).rotateX(-PI / 2).rotateY(PI); // nose toward +z, like the 3D ship models
  const tex = J.tex.clone(); tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .35 });
  const m = new THREE.Mesh(geo, mat); m.castShadow = true;
  m.userData.flashMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .35, color: new THREE.Color(2.6, 2.6, 2.6) });
  const inner = new THREE.Group(); inner.add(m); inner.userData.spr = true;
  // banking: catch rotation.z and show the matching rendered bank frame instead of tilting a flat card
  const setBank = b => { const s = M.sin(b), f = clamp(M.round(3 - s / BANK_MAX * 3), 0, 6); tex.offset.x = f / 7; m.scale.x = M.abs(b) > 1.2 ? M.max(.25, M.abs(M.cos(b))) : 1 };
  inner.rotation._onChange(() => { const b = inner.rotation._z; if (b !== 0) { inner.rotation._z = 0; setBank(b) } inner.quaternion.setFromEuler(inner.rotation, false) });
  setBank(0); return inner;
}
const PROTO = {};
// a ship model centred, nose along +z, length = len
function shipProto(model, len) {
  const key = model + len; if (PROTO[key]) return PROTO[key];
  const g = MODELS['ship_' + model].clone(true); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(V3()), s = b.getSize(V3());
  const k = len / s.z; g.position.sub(c).multiplyScalar(k); g.scale.setScalar(k);
  const w = new THREE.Group(); w.add(g); return PROTO[key] = { g: w, w: s.x * k };
}
function shipMesh(model, len, tex) {
  const p = shipProto(model, len), m = p.g.clone(true), mat = shipMat(tex);
  m.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = true } });
  const inner = new THREE.Group(); inner.add(m); return inner;
}
function propProto(name, len, axis = 'z') {
  const key = name + len; if (PROTO[key]) return PROTO[key];
  const g = MODELS[name].clone(true); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(V3()), s = b.getSize(V3());
  const k = len / (axis === 'z' ? M.max(s.z, s.x) : s.y); g.position.set(-c.x * k, -b.min.y * k, -c.z * k); g.scale.setScalar(k);
  const w = new THREE.Group(); w.add(g); return PROTO[key] = { g: w, s: s.multiplyScalar(k) };
}
// ground targets: real models (Quaternius tanks, KayKit base parts, Kenney buildings), prepared in Blender
const GMOD = {
  tank: [['tank1', 3.8], ['tank2', 3.8], ['tank3', 3.6], ['tank4', 3.9]], truck: [['truck_q', 3.8], ['truck_k', 3.4], ['truckflat_k', 3.6]],
  fuel: [['ki_detail-tank', 3.4]],
  bunker: [['kk_basemodule_A', 5.2], ['kk_basemodule_C', 5.2], ['kk_basemodule_garage', 5.2]], radar: [['ks_satelliteDish_detailed', 4.4], ['ks_satelliteDish_large', 4]],
  factory: [['ki_building-a', 8], ['ki_building-c', 7.5], ['ki_building-e', 7.5], ['ki_building-g', 7.5], ['ki_building-p', 7.5]],
  hangar: [['ks_hangar_largeA', 8], ['ks_hangar_roundA', 7]], depot: [['kk_cargodepot_A', 5.2], ['kk_cargodepot_C', 5.2], ['kk_roofmodule_cargo_A', 4.6]],
  mech: [['mech_George', 3.4], ['mech_Stan', 3.4]], silo: [['kk_drill_structure', 5.5], ['kk_structure_low', 5]], wind: [['kk_windturbine_low', 4.5]],
};
const CAMO = { coast: [0x5a6640, 0x3c4630, 0x7e8a5c], desert: [0xb08f5c, 0x7c623e, 0xcdb07c], arctic: [0xcfd6dc, 0x7e8a96, 0xeef2f5] };
const CAMOMAT = {};
function camoMat(name, old) {
  const c = CAMO[W.biome] || CAMO.coast, k = W.biome + name; if (CAMOMAT[k]) return CAMOMAT[k];
  const col = name === 'Main' ? c[0] : name === 'Main_Dark' ? c[1] : name === 'Main_Light' ? c[2] : name === 'Main_Details' ? 0x3a3d40 : name === 'Wheels' ? 0x222428 : 0x555a5e;
  return CAMOMAT[k] = new THREE.MeshStandardMaterial({ color: col, roughness: .72, metalness: .25, envMapIntensity: .8, flatShading: false });
}
function gmodel(type) {
  const [name, len] = pick(GMOD[type]);
  if (PSPR[name]) return spriteProp(name, len);
  const p = propProto('g_' + name, len); const g = p.g.clone(true);
  if (type === 'tank') g.traverse(o => { if (o.isMesh) o.material = camoMat(o.material.name, o.material) });
  // KayKit space-base pieces read sci-fi in their stock blues and whites: repaint them in military tones
  if (/^kk_|^ks_/.test(name)) milPaint(g);
  return skinModel(g, SKINKIND[type] || 'bld');
}
function milPaint(g) { const MIL = [new THREE.Color(0x6b6a55), new THREE.Color(0x7d7869), new THREE.Color(0x55574a)]; g.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; const nm = ms.map((m, i) => { const c = m.clone(); if (c.color) { const hsl = {}; c.color.getHSL(hsl); c.color.lerp(MIL[i % 3], hsl.s > .25 ? .85 : .7) } if (c.emissive) c.emissive.multiplyScalar(.3); return c }); o.material = Array.isArray(o.material) ? nm : nm[0] }); return g }
// a tank's turret at the tank's own scale, ready to sit on a gun pit or a bunker roof
function tankTurret() { const tk = gmodel('tank'); tk.updateMatrixWorld(true); const tt = tk.getObjectByName('turret'); if (!tt) return null; const c = tt.clone(true), sc = V3(); tt.matrixWorld.decompose(V3(), new THREE.Quaternion(), sc); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.copy(sc); const w = new THREE.Group(); w.add(c); return w }
const SKINKIND = { tank: 'veh', truck: 'veh', mech: 'veh', fuel: 'veh', bunker: 'bld', radar: 'bld', factory: 'bld', hangar: 'roof', depot: 'bld', silo: 'bld', wind: 'pad' };
const PAD = {};
function buildGround(type) {
  const g = new THREE.Group(); let top = null;
  if (type === 'aa' || type === 'quad') {
    // gun pit: a sunken concrete revetment with a tracked gun turret in it (the tank models' turrets, re-used)
    const R = type === 'aa' ? 1.9 : 2.4, wall = new THREE.LatheGeometry([new THREE.Vector2(R * .7, 0), new THREE.Vector2(R, 0), new THREE.Vector2(R * .92, .75), new THREE.Vector2(R * .78, .75), new THREE.Vector2(R * .74, .1)], 14);
    const pit = new THREE.Mesh(wall, new THREE.MeshStandardMaterial({ color: 0x8b8478, roughness: .95 })), floor = new THREE.Mesh(new THREE.CircleGeometry(R * .75, 14).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: 0x4e4a40, roughness: 1 }));
    floor.position.y = .1; pit.castShadow = true; pit.receiveShadow = floor.receiveShadow = true; g.add(skinModel(pit, 'pad'), floor);
    const tt = tankTurret();
    if (tt) { top = new THREE.Group(); const c = tt; const b = new THREE.Box3().setFromObject(c), ctr = b.getCenter(V3()); c.position.sub(V3(ctr.x, b.min.y, ctr.z)); top.add(c); top.scale.setScalar(type === 'aa' ? 1.1 : 1.4); top.position.y = .2; top.traverse(o => { if (o.isMesh) o.castShadow = true }); g.add(top) }
  } else if (type === 'boat' || type === 'gunboat' || type === 'cargo') {
    const [k, len] = type === 'boat' ? ['boat_speed', 3.6] : type === 'gunboat' ? ['boat_tug', 5] : ['ship_cargo', 10];
    g.add(PSPR[k] ? spriteProp(k, len, .7) : skinModel(propProto(k, len).g.clone(true), 'ship'));
  }
  else {
    const m = gmodel(type); g.add(m);
    if (type === 'tank') top = m.getObjectByName('turret');
    if (type === 'radar') top = m;
    if (type === 'bunker') { const tt = tankTurret(); top = new THREE.Group(); if (tt) { const c = tt, bb = new THREE.Box3().setFromObject(c), cc = bb.getCenter(V3()); c.position.sub(V3(cc.x, bb.min.y, cc.z)); top.add(c) } top.traverse(o => { if (o.isMesh) o.castShadow = true }); const b = new THREE.Box3().setFromObject(m); top.position.y = b.max.y - .1; g.add(top) }
    if (type !== 'tank' && type !== 'truck' && type !== 'mech') g.rotation.y = rint(0, 3) * PI / 2;
  }
  return { g, top };
}
// ================= player =================
const P = { m: null, x: 0, z: 18, vx: 0, vz: 0, hp: 100, hpMax: 100, sh: 60, shMax: 60, shT: 0, roll: 0, rollCd: 0, rollMax: 3, rollDir: 0, od: 0, odT: 0, bombs: 3, bombMax: 3, alive: true, inv: 0, fireT: 0, secT: 0, supT: 0, drones: [], barrier: 0, barT: 0, pow: 0, st: null, bank: 0, flashT: 0, mats: null };
function calcStats() {
  const j = JETS[S.jet], up = S.jets[S.jet] || { a: 0, s: 0, e: 0, r: 0 };
  const lvOf = k => S.arms[k] || 0;
  return {
    hp: j.hp * (1 + .15 * up.a) * (1 + .08 * perk('hull')), sh: j.sh * (1 + .18 * up.s), shRate: (7 + up.s * 2.2) * (1 + .2 * perk('rech')),
    spd: 30 * j.spd * (1 + .06 * up.e) * (1 + .05 * perk('aft')), rof: (1 + .06 * up.r) * (1 + .06 * perk('rof')),
    // guns hit softer (Jacob, Dec 9): enemies take longer to bring down, so fights last and the fire looks busier
    pdmg: .6 * (j.priK || 1) * (1 + .06 * perk('dmg')), sdmg: .75 * (j.secK || 1) * (1 + .15 * perk('war')), crit: perk('crit') ? .12 : 0,
    roll: 3.2 * (j.rollK || 1) * (1 - .12 * perk('eva')), odK: (j.odK || 1), graze: perk('graze'), ghost: perk('ghost'),
    cr: (1 + .08 * perk('salv')) * (S.eq.u === 'magnet' ? 1.1 + .02 * lvOf('magnet') : 1),
    bombs: j.bombs + perk('pay'),
    p: S.eq.p, pl: lvOf(S.eq.p), s: S.eq.s, sl: S.eq.s ? lvOf(S.eq.s) : 0, u: S.eq.u, ul: S.eq.u ? lvOf(S.eq.u) : 0,
  };
}
function jetMesh(key) { const j = JETS[key]; return j.spr && J3[j.spr] ? jet3D(j.spr, j.len) : shipMesh(j.model, j.len, j.tex) }
function spawnPlayer() {
  if (P.m) scene.remove(P.m);
  P.st = calcStats(); const st = P.st;
  P.pcol = null; P.m = new THREE.Group(); const body = jetMesh(S.jet); addKit(body, kitOf(S.jet)); body.rotation.y = PI; P.m.add(body); P.body = body; scene.add(P.m);
  P.mats = []; body.traverse(o => { if (o.isMesh && !o.userData.noFlash) P.mats.push([o, o.material]) });
  P.x = 0; P.z = FIELD.hz * .55; P.tx = P.x; P.tz = P.z; P.vx = P.vz = 0; P.hpMax = P.hp = st.hp; P.shMax = P.sh = st.sh; P.shT = 0; P.roll = 0; P.rollCd = 0; P.rollMax = st.roll; P.od = 0; P.odT = 0;
  P.bombMax = st.bombs; P.bombs = M.min(S.bombs, st.bombs); P.alive = true; P.inv = 1.5; P.fireT = P.secT = 0; P.pow = 0; P.lowHp = false; document.body.classList.remove('lowhp'); P.pup = 0; P.sc = 1; P.pulse = 0; P.barrier = 0; P.barT = 3; P.bank = 0; P.flashT = 0;
  for (const d of P.drones) scene.remove(d.m); P.drones = [];
  if (st.u === 'drones') for (const s of [-1, 1]) { const m = J3.t38 ? jet3D('t38', 2.3) : shipMesh('Dispatcher', 1.9, 'dispatcher_purple'); m.rotation.y = PI; scene.add(m); P.drones.push({ m, s, x: P.x + s * 3, z: P.z + 1.5, t: 0 }) }
  P.m.position.set(P.x, AIR, P.z);
}
function playerFlash(on) { if (!P.mats) return; for (const [o, m] of P.mats) o.material = on ? (o.userData.flashMat || FLASHMAT) : m }

// ================= shots =================
// player fire: gold tracers (Sky Force / Raptor cannon streams), violet-white beams, plasma bolts; never pink or cyan
const PCOL = { round: [1, .85, .6], vulcan: [1, .82, .48], laser: [.7, .85, 1], scatter: [1, .7, .35], plasma: [.55, .8, 1], drone: [1, .82, .48], rocket: [1, .85, .55], homing: [1, .9, .65] };
const PVIS = { pulse: [0, 1.25, .09], round: [0, .8, .11], vulcan: [0, 1.25, .1], laser: [3, 1.1, .22], scatter: [0, 1, .16], plasma: [1, .8, .55], drone: [0, 1.25, .08], rocket: [2, .55, .5], homing: [2, .5, .5] }; // [bullet cell, length k, width]; missiles are 3D, see MISS
function pShot(x, z, ang, spd, dmg, o = {}) {
  const c = o.col || PCOL[o.w] || PCOL.vulcan, s = o.s || 1;
  const vx = M.sin(ang) * spd, vz = -M.cos(ang) * spd;
  const v = PVIS[o.w] || PVIS.vulcan, hd = !o.w || o.w === 'vulcan' || o.w === 'round' || o.w === 'drone' || o.w === 'pulse';
  return PSH.add({ hd, x, y: AIR + .3, z, vx, vz, rot: M.atan2(vx, -vz), life: o.life || 1.4, s0: (o.len || 1.6) * s * v[1], s1: (o.len || 1.6) * s * v[1], sx: v[2], f0: o.kind === 'bomb' ? 0 : v[0], r: c[0], g: c[1], b: c[2], a0: o.w === 'round' ? .4 : .85, a1: o.w === 'round' ? .4 : .85, dmg, pierce: o.pierce || 0, splash: o.splash || 0, sdmg: o.sdmg || 0, hr: o.hr || .7, kind: o.kind || 'gun', hit: null, tgt: null, turn: o.turn || 0, acc: o.acc || 0, bomb: o.bomb || 0, fast: o.fast || 0 });
}
// alien pulse rifle (think the pulse rifles in Aliens): crazy-fast energy rounds in the ship's engine colour,
// star-shaped muzzle flashes and a hard electric chatter
function alienCol() { const J = J3[JETS[S.jet].spr], h = J && J.glow ? J.glow : 0x46c8ff, c = new THREE.Color(h); return [M.min(1, c.r * .85 + .15), M.min(1, c.g * .85 + .15), M.min(1, c.b * .85 + .15)] }
function pulseFlash(x, y, z, c) {
  FXA.add({ x, y, z: z - .4, life: .05, s0: 2.6, s1: 3.2, f0: pick(PX.star), rot: rnd(TAU), r: c[0], g: c[1], b: c[2], a0: 1, a1: .3 });
  FXA.add({ x, y, z: z - 1.3, life: .04, s0: 3.2, s1: 3.6, sx: .16, f0: PX.streak, rot: 0, r: 1, g: 1, b: 1, a0: .9, a1: 0 });
  FXA.add({ x, y: y + .1, z, life: .07, s0: 2.4, s1: 3.2, f0: PX.glow, r: c[0], g: c[1], b: c[2], a0: .6, a1: 0 });
}
// ---- auto lock-on: a narrow window straight ahead. The nearest target inside it gets a bracket and every barrel
// toes in on it, so the fire converges into one focused stream. Outside the window the guns fire straight.
const LOCK = { win: .15, keep: .22, max: .2 };
function lockList() { const a = []; for (const e of ENEMIES) if (e.alive) a.push(e); const B = G.boss; if (B) { for (const pt of B.parts || []) if (pt.alive && pt.on !== false && pt.sx !== undefined) a.push(pt); if (B.core && B.core.alive && B.core.on !== false && B.core.sx !== undefined) a.push(B.core) } return a }
function lockScan(dt) {
  if (S.set.lock === 0) { P.lock = null; return }
  const x = P.x, z = P.z - 1.8, top = -FIELD.hz - 1; let best = null, bs = 1e9;
  for (const e of lockList()) {
    const dx = e.sx - x, dz = z - e.sz; if (dz < 3 || e.sz < top) continue;
    const an = M.abs(M.atan2(dx, dz)), lim = e === P.lock ? LOCK.keep : LOCK.win; if (an > lim + (e.r || 1) / dz * .5) continue;
    const sc = dz * (1 + an * 6) - (e === P.lock ? 6 : 0); if (sc < bs) { bs = sc; best = e }
  }
  if (best !== P.lock) { P.lock = best; P.lockT = 0; if (best && G.t - (P.lockS || 0) > .35) { P.lockS = G.t; sfx('click', .16, 2.1) } }
  if (!best) return; P.lockT += dt;
  // bracket: four corner ticks that snap in, in the ship's colour
  const c = P.pcol || (P.pcol = alienCol()), k = M.min(1, P.lockT / .12), R = ((best.r || 1.2) + .9) * (1.9 - .9 * ease(k)), rot = G.t * 1.4;
  for (let i = 0; i < 4; i++) { const a = rot + i * PI / 2; FXA.once({ x: best.sx + M.cos(a) * R, y: AIR + .4, z: best.sz + M.sin(a) * R, s: 2.4, sx: .3, f: PX.streak, rot: a + PI / 2, r: c[0], g: c[1], b: c[2], a: .7 + .3 * k }) }
  FXA.once({ x: best.sx, y: AIR + .35, z: best.sz, s: R * 2.5, f: PX.ring, r: c[0], g: c[1], b: c[2], a: .22 + .2 * k });
}
function lockAim(ox, z) { const e = P.lock; if (!e || !e.alive) return 0; const dz = z - e.sz; if (dz < 2) return 0; return clamp(M.atan2(e.sx - ox, dz), -LOCK.max, LOCK.max) }
function fireWeapons(dt) {
  const st = P.st, od = P.odT > 0, rofK = st.rof * (od ? 2 : 1), dK = st.pdmg * (od ? 1.3 : 1);
  const L = M.min(6, st.pl + (P.pup || 0) + (P.pow > 0 ? 1 : 0)), x = P.x, z = P.z - 1.8;
  P.fireT -= dt;
  if (P.fireT <= 0) {
    let snd = 'laser';
    if (st.p === 'vulcan') {
      // high-velocity cannon: long thin tracer streaks at about twice the old speed, barrels firing in turn so the
      // fire reads as solid streams, not rows of dots. Same damage per second as before.
      P.fireT += .0425 / rofK; snd = 'cannon';
      const lanes = [[[-.45, 0], [.45, 0]], [[-.6, 0], [0, 0], [.6, 0]], [[-.4, 0], [.4, 0], [-1, -.02], [1, .02]], [[-.4, 0], [.4, 0], [0, 0], [-1.1, -.035], [1.1, .035]], [[-.4, 0], [.4, 0], [-1, -.02], [1, .02], [-1.4, -.06], [1.4, .06]], [[-.4, 0], [.4, 0], [0, 0], [-1, -.02], [1, .02], [-1.4, -.06], [1.4, .06]]][L - 1];
      P.rnd = (P.rnd || 0) + 1; const half = P.rnd % 2, pc = P.pcol || (P.pcol = alienCol());
      lanes.forEach(([ox, a], i) => { if (i % 2 !== half && lanes.length > 1) return;
        pShot(x + ox, z - rnd(0, 2), (P.lock ? lockAim(x + ox, z) : a) + rnd(-.004, .004), 330, 3.4 * dK, { w: 'pulse', len: 4.2, f: SH.vulcan, life: .3, fast: 1, col: pc });
        pulseFlash(x + ox * .6, AIR + .6, z - .7, pc) });
      snd = 'pulse'; P.recoil = .16;    } else if (st.p === 'laser') {
      P.fireT += .3 / rofK;
      const n = L >= 5 ? 3 : L >= 3 ? 2 : 1, w = .32 + L * .05;
      for (let i = 0; i < n; i++) pShot(x + (i - (n - 1) / 2) * .9, z, lockAim(x + (i - (n - 1) / 2) * .9, z), 90, (12 + L * 2.5) * dK, { w: 'laser', len: 4 + w * 2, f: SH.laser, pierce: 1 + M.floor(L / 2), hr: 1 });
    } else if (st.p === 'scatter') {
      P.fireT += .26 / rofK; snd = 'cannon';
      const n = 4 + L, spr = .5 + L * .05;
      for (let i = 0; i < n; i++) { const a = -spr / 2 + spr * i / (n - 1); pShot(x + a * 2, z, a + rnd(-.03, .03), rnd(48, 56), 3.2 * dK, { w: 'scatter', len: 1.3, f: pick(SH.sand), life: .7 }) }
    } else if (st.p === 'plasma') {
      P.fireT += .44 / rofK; snd = 'elaser';
      const n = L >= 5 ? 3 : L >= 3 ? 2 : 1;
      for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .12; pShot(x + a * 4, z, P.lock ? lockAim(x + a * 4, z) : a, 44, (16 + L * 3) * dK, { w: 'plasma', len: 2.4 + L * .15, f: SH.plasma, splash: 3 + L * .3, sdmg: (7 + L * 2) * dK, hr: 1.2 }) }
    }
    if (snd === 'pulse') { sfx('gun', .22, rnd(1.35, 1.5), .05); sfx('elaser', .07, rnd(2.2, 2.6), .07) }
    else sfx(snd, snd === 'cannon' ? .3 : .38, st.p === 'scatter' ? .8 : 1, .05);
    if (st.p !== 'vulcan') for (const sx of [-.45, .45]) muzzle(x + sx, AIR + .5, z - .5, 0, 1.3, st.p === 'laser' || st.p === 'plasma' ? .5 : 1, st.p === 'laser' || st.p === 'plasma' ? .8 : .78, st.p === 'laser' || st.p === 'plasma' ? 1 : .4);
  }
  // secondary
  if (st.s) {
    P.secT -= dt;
    if (P.secT <= 0) {
      const sl = st.sl, sk = st.sdmg * (od ? 1.3 : 1);
      if (st.s === 'homing') { P.secT += (1.25 - sl * .1) / st.rof; const n = sl >= 5 ? 4 : sl >= 3 ? 3 : 2; for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1; pShot(x + side * 1.4, z + 1, side * (.5 + i * .15), 16, (10 + sl * 2.5) * sk, { w: 'homing', kind: 'mis', f: SH.mis[1], len: 1.8, life: 3, turn: 5 + sl * .5, acc: 40, hr: .9 }) } sfx('missile', .25, 1.2, .1) }
      else if (st.s === 'rockets') { P.secT += (1.45 - sl * .1) / st.rof; const n = 2 + M.floor(sl / 2); for (let i = 0; i < n; i++) pShot(x + (i - (n - 1) / 2) * 1.1, z + .5, 0, 26, (8 + sl * 2) * sk, { w: 'rocket', kind: 'rkt', f: SH.mis[0], len: 1.9, life: 1.8, acc: 30, splash: 2.6 + sl * .2, sdmg: (7 + sl * 2) * sk }); sfx('missile', .22, 1, .1) }
      else if (st.s === 'bombs') { P.secT += (1.3 - sl * .09) / st.rof; const n = sl >= 4 ? 2 : 1; for (let i = 0; i < n; i++) pShot(x + (n > 1 ? (i ? .8 : -.8) : 0), z + .5, 0, 9, (30 + sl * 8) * sk, { w: 'rocket', kind: 'bomb', f: SH.bomb, len: 1.5, life: .85, bomb: 1, splash: 3.4 + sl * .3, sdmg: (30 + sl * 8) * sk }) }
    }
  }
  // drones
  for (const d of P.drones) { d.t -= dt; if (d.t <= 0) { d.t = .28 / st.rof; pShot(d.x, d.z - 1, 0, 150, (2.4 + st.ul * .8) * st.pdmg, { w: 'drone', len: 2.8, f: SH.drone, life: .55, fast: 1 }) } }
}
function updatePlayer(dt) {
  const st = P.st; if (!P.alive) return;
  // movement: finger delta (relative) or keys/stick
  // smooth flight: the finger moves a target, the jet glides after it (critically damped, a little weight, never snaps)
  if (P.tx === undefined) { P.tx = P.x; P.tz = P.z }
  // the stick runs on real time: slow motion (Mega Bomb, Drive, boss kills) slows the world, never your hands
  const gdt = dt; dt = M.min(.05, G.rdt || dt);
  P.tx += IN.dx; P.tz += IN.dz; IN.dx = IN.dz = 0;
  if (IN.kx || IN.kz) { P.tx += IN.kx * st.spd * dt; P.tz += IN.kz * st.spd * dt }
  if (P.roll > 0) P.tx += P.rollDir * 26 * dt;
  // short leash: the target can never run far ahead of the jet, so reversing your finger answers at once
  { const lx = P.tx - P.x, lz = P.tz - P.z, ll = M.hypot(lx, lz); if (ll > 7) { P.tx = P.x + lx * 7 / ll; P.tz = P.z + lz * 7 / ll } }
  const edX = FIELD.hwAt(P.z) - 1.2, ez0 = -FIELD.hz + 3, ez1 = FIELD.hz - 2.2;
  P.tx = clamp(P.tx, -edX - .6, edX + .6); P.tz = clamp(P.tz, ez0 - .6, ez1 + .6);
  const follow = 1 - M.exp(-dt * 20), maxStep = st.spd * 3 * dt;
  let dx = (P.tx - P.x) * follow, dz = (P.tz - P.z) * follow; const dl = M.hypot(dx, dz); if (dl > maxStep) { dx *= maxStep / dl; dz *= maxStep / dl }
  const ox = P.x; P.x += dx; P.z += dz;
  // soft cushion at the edges instead of a wall
  const cush = (v, a, b) => v < a ? lerp(v, a, M.min(1, dt * 14)) : v > b ? lerp(v, b, M.min(1, dt * 14)) : v;
  P.x = cush(P.x, -edX, edX); P.z = cush(P.z, ez0, ez1);
  P.vx = (P.x - ox) / M.max(dt, 1e-3);
  P.bank = lerp(P.bank, clamp(-P.vx / 30, -.7, .7), M.min(1, dt * 10));
  dt = gdt; lockScan(dt);
  // roll (dodge)
  P.rollCd = M.max(0, P.rollCd - dt);
  if (IN.roll) { IN.roll = false; if (P.rollCd <= 0 && P.roll <= 0) { P.roll = .55; P.rollCd = P.rollMax; P.rollDir = M.abs(P.vx) > 2 ? M.sign(P.vx) : (P.x > 0 ? -1 : 1); sfx('uiswoosh', .5, 1.3); buzz(1); shockwave(P.x, AIR, P.z, 8, .5, .8, 1); camPunch(.18); if (st.ghost) clearShots(P.x, P.z, 6, false) } }
  if (P.roll > 0) { P.roll -= dt; // afterimages and wingtip streaks while rolling
    FXA.add({ x: P.x, y: AIR - .1, z: P.z, life: .22, s0: 3.6, s1: 2.6, f0: PX.glow, r: .35, g: .65, b: 1, a0: .55, a1: 0 });
    for (const s of [-1, 1]) FXA.add({ x: P.x + s * 2, y: AIR, z: P.z + .5, vz: 18, life: .25, s0: 1.6, s1: .4, sx: .12, rot: PI, f0: PX.glow, r: .7, g: .85, b: 1, a0: .8, a1: 0 }) }
  // Drive: speed lines rushing past
  if (P.odT > 0 && !S.set.rmo) for (let i = 0; i < 2; i++) FXA.add({ x: rnd(-FIELD.vw / 2, FIELD.vw / 2), y: AIR + 2, z: -FIELD.hz - 2, vz: 95, life: .7, s0: rnd(3, 6), s1: rnd(3, 6), sx: .05, rot: PI, f0: PX.glow, r: 1, g: .85, b: .55, a0: .45, a1: .2 });
  const spin = P.roll > 0 ? (1 - P.roll / .55) * TAU * P.rollDir : 0;
  P.m.position.set(P.x, AIR, P.z); P.body.rotation.z = -(P.bank + spin);
  // battle damage: smoke under half hull, fire and sparks under a quarter, a red pulse and alarm when it's bad
  { const hr = P.hp / P.hpMax, tx = P.x + rnd(-.4, .4), tz = P.z + 1.4;
    if (hr < .5 && M.random() < (hr < .25 ? .9 : .5)) SOFT.add({ x: tx, y: AIR - .1, z: tz, vz: 8 + rnd(3), vx: rnd(-1, 1), life: rnd(.6, 1.1), s0: .5, s1: 2.2, f0: pick(PX.smoke), rot: rnd(TAU), vr: rnd(-1, 1), r: .2, g: .19, b: .18, a0: hr < .25 ? .55 : .35, a1: 0, drag: 1 });
    if (hr < .25) { if (M.random() < .7) FXA.add({ x: tx, y: AIR, z: tz - .2, vz: 6, life: .22, s0: .9, s1: .3, f0: pick(PX.flame), rot: rnd(TAU), r: 1, g: .6, b: .25, a0: .9, a1: 0 }); if (M.random() < .06) sparks(tx, AIR, tz, 3, 10) }
    const low = hr < .25 && P.alive; if (low !== P.lowHp) { P.lowHp = low; document.body.classList.toggle('lowhp', low) }
    if (low) { P.alarmT = (P.alarmT || 0) - dt; if (P.alarmT <= 0) { P.alarmT = 3; sfx('alert', .35) } } }
  // the jet grows with every power level picked up this mission, with a swell on each pickup
  P.pulse = M.max(0, (P.pulse || 0) - dt); P.sc = lerp(P.sc || 1, 1 + .1 * (P.pup || 0) + (P.pow > 0 ? .04 : 0), M.min(1, dt * 6)); P.m.scale.setScalar(P.sc + M.sin(M.min(1, P.pulse / .45) * PI) * .18);
  P.inv = M.max(0, P.inv - dt); P.flashT -= dt; if (P.flashT <= 0 && P.flashing) { P.flashing = false; playerFlash(false) }
  P.m.visible = true; // no blinking: a soft shield bubble shows the safe time instead
  if (P.inv > .05 && P.roll <= 0) FXA.once({ x: P.x, y: AIR + .9, z: P.z, s: 5.2 + M.sin(G.t * 9) * .15, f: PX.ring2[0], r: .55, g: .8, b: 1, a: M.min(.5, P.inv * .6) });
  // shield recharge, nanites
  P.shT -= dt; if (P.shT <= 0 && P.sh < P.shMax) P.sh = M.min(P.shMax, P.sh + st.shRate * dt);
  P.hurtT = (P.hurtT || 0) - dt; if (P.alive && P.hurtT <= 0 && P.hp < P.hpMax) P.hp = M.min(P.hpMax, P.hp + P.hpMax * .16 * dt);
  if (st.u === 'nanites' && P.hp < P.hpMax) P.hp = M.min(P.hpMax, P.hp + (.45 + st.ul * .3) * dt);
  // barrier bubble
  if (st.u === 'barrier') { if (P.barrier <= 0) { P.barT -= dt; if (P.barT <= 0) { P.barrier = 1 + M.floor(st.ul / 2); P.barT = 11 - st.ul } } else FXA.once({ x: P.x, y: AIR + .5, z: P.z, s: 6.5, f: 6, r: .4, g: .8, b: 1, a: .7 }) }
  // overdrive
  if (P.odT > 0) { P.odT -= dt; if (P.odT <= 0) { P.od = 0; MUS.duck(false) } }
  if (IN.od) { IN.od = false; if (P.od >= 100 && P.odT <= 0) { P.odT = 6; sfx('boost', .6); buzz(2); msg('DRIVE', 'Double fire rate', 1.2); shockwave(P.x, AIR, P.z, 14, .8, .4, 1); shockwave(P.x, AIR, P.z, 26, 1, .75, .3); screenFlash(.3, '#ffd27a'); camPunch(.55); slowMo(.45, .3); sparks(P.x, AIR, P.z, 18, 26, 1, .8, .4) } }
  if (IN.bomb) { IN.bomb = false; megaBomb() }
  if (P.pow > 0) P.pow -= dt;
  // flight controls: surfaces follow the stick, burner lights up when pushing forward or in Drive
  const od = P.odT > 0, pz = (P.z - (P.pz ?? P.z)) / M.max(dt, 1e-3); P.pz = P.z;
  P.pitch = lerp(P.pitch || 0, clamp(-pz / 40, -.35, .35), M.min(1, dt * 8));
  P.body.rotation.x = -P.pitch * .5; P.recoil = M.max(0, (P.recoil || 0) - dt * 2); P.body.position.z = P.recoil * (M.random() * .6 + .4); // cannon kick
  animJet(P.body, dt, clamp(-P.vx / 25, -1, 1), clamp(-pz / 30, -1, 1), clamp(-P.vx / 40, -1, 1), od ? 1.6 : pz < -4 ? 1.25 : .75);
  jetVapour(P.body, P.x, AIR, P.z, M.max(0, M.abs(P.bank) - .35) * 2.2 + (od ? .5 : 0));
  if (od && M.random() < .5) FXA.add({ x: P.x + rnd(-1, 1), y: AIR, z: P.z + 1, vz: 16, life: .35, s0: 1.4, s1: .2, f0: 0, r: 1, g: .55, b: .25, a0: .5, a1: 0 });
  shadowOf(P.x, P.z, 3.2);
  // drones follow in formation
  for (const d of P.drones) { d.x = lerp(d.x, P.x + d.s * 3.2, M.min(1, dt * 7)); d.z = lerp(d.z, P.z + 1.4, M.min(1, dt * 7)); d.m.position.set(d.x, AIR, d.z); d.m.rotation.z = -P.bank * .8; FXA.once({ x: d.x, y: AIR, z: d.z + .9, s: .9, f: 0, r: .6, g: 1, b: .6, a: .8 }) }
  // guns fire only while you're on the stick: finger or mouse held down, Z / J / Enter held, or a gamepad trigger (Sky Force-style)
  const firing = IN.drag || IN.fire || KEY.KeyZ || KEY.KeyJ || KEY.Enter || IN.gpFire;
  if (firing) fireWeapons(dt); else { P.fireT = M.max(P.fireT - dt, 0); P.secT = M.max(P.secT - dt, 0) }
}
// air units' shadows on the ground, offset by the sun
function shadowOf(x, z, s) { if (sun.castShadow) return; const k = 1 / FIELD.k; SOFT.once({ x: gX(x + SUN_OFF.x * 3), y: .2, z: gZ(z + SUN_OFF.z * 3), s: s * 1.15, sx: .8, f: 0, r: 0, g: 0, b: 0, a: .38 }) }

function damagePlayer(d, x, z) {
  if (!P.alive || P.inv > 0 || P.roll > 0 || DBG.god) return false;
  if (P.barrier > 0) { P.barrier--; shockwave(P.x, AIR, P.z, 7, .4, .8, 1); sfx('shield', .5, 1.3); if (P.barrier <= 0) P.barT = 11 - P.st.ul; return true }
  d *= [0, .6, 1, 1.45][S.set.diff] || 1;
  P.shT = 2.6;
  if (P.sh > 0) { const a = M.min(P.sh, d); P.sh -= a; d -= a; sfx('shield', .45); shockwave(P.x, AIR, P.z, 5, .3, .7, 1); shieldHit(P.sh <= 0); if (P.sh <= 0) sfx('alert', .3, 1.4) }
  P.hurtT = 3.5; // hull heals after a few seconds without a hit
  if (d > 0) { P.hp -= d; sfx('hull', .6); addTrauma(.35); buzz(2); hitVignette(); sparks(P.x, AIR, P.z, 8, 14) }
  P.flashing = true; P.flashT = .06; playerFlash(true);
  G.tookDmg = true; P.inv = .25;
  if (P.hp <= 0) killPlayer();
  return true;
}
function killPlayer() {
  P.lowHp = false; document.body.classList.remove('lowhp');
  P.alive = false; P.hp = 0; boom(P.x, AIR, P.z, 2); boom(P.x + 1, AIR, P.z - 1, 1.4); shockwave(P.x, AIR, P.z, 18); addTrauma(1); sfx('bigboom', .9); buzz(3);
  P.m.visible = false; for (const d of P.drones) d.m.visible = false;
  G.failT = 2.2;
}
function clearShots(x, z, r, all) {
  let n = 0;
  for (const p of ESH.list) { if (all || (p.x - x) ** 2 + (p.z - z) ** 2 < r * r) { p.dead = true; n++; FXA.add({ x: p.x, y: AIR + 1, z: p.z, life: .3, s0: 1, s1: .1, f0: 4, r: 1, g: .9, b: .4, a0: 1, a1: 0 }) } }
  return n;
}
// Mega Bomb: an alien singularity. Light is sucked into the ship, then it detonates as a huge cyan-violet energy
// dome with spinning rune rings, chain lightning to every enemy on screen and a slow rain of sparks.
function megaBomb() {
  if (P.bombs <= 0 || !P.alive) { if (P.bombs <= 0) sfx('beep', .4, .7); return }
  P.bombs--; S.bombs = P.bombs;
  const n = clearShots(0, 0, 0, true); G.score += n * 10;
  const x0 = P.x, z0 = P.z, Y = AIR + 1, CY = [.35, .9, 1], VI = [.75, .4, 1], WH = [1, 1, 1];
  const fx = (o, c) => FXA.add(Object.assign({ r: c[0], g: c[1], b: c[2] }, o));
  slowMo(.22, 1.1); camPunch(.6); sfx('shield', .8, .5); buzz(2);
  // 1. charge: streaks of light pulled into the ship, a tightening ring
  for (let i = 0; i < 46; i++) { const a = rnd(TAU), d = rnd(14, 34), v = d / .38;
    fx({ x: x0 + M.sin(a) * d, y: Y, z: z0 + M.cos(a) * d, vx: -M.sin(a) * v, vz: -M.cos(a) * v, life: .38, s0: rnd(2.5, 4.5), s1: .6, sx: .12, rot: M.atan2(-M.sin(a), M.cos(a)), f0: PX.glow, a0: .2, a1: 1 }, i % 2 ? CY : VI) }
  fx({ x: x0, y: Y, z: z0, life: .4, s0: 36, s1: 4, f0: pick(PX.ring2), a0: .2, a1: 1, vr: 5 }, VI);
  fx({ x: x0, y: Y, z: z0, life: .42, s0: 2, s1: 9, f0: PX.glow, a0: .6, a1: 1 }, CY);
  // 2. detonation
  setTimeoutG(() => {
    screenFlash(.55, '#cdf4ff'); camPunch(1); addTrauma(1); sfx('mega', 1); sfx('nuke', .8, .8); buzz(3);
    fx({ x: x0, y: Y, z: z0, life: .5, s0: 10, s1: 90, f0: PX.glow, a0: .55, a1: 0 }, WH);
    fx({ x: x0, y: Y, z: z0, life: 1.1, s0: 20, s1: 110, f0: PX.glow, a0: .45, a1: 0 }, CY);
    fx({ x: x0, y: Y, z: z0, life: 1.4, s0: 30, s1: 95, f0: PX.glow, a0: .4, a1: 0 }, VI);
    // rune rings: several spinning circles expanding at different speeds
    for (let i = 0; i < 6; i++) fx({ x: x0, y: Y, z: z0, t: -i * .07, life: .9 + i * .12, s0: 6, s1: 60 + i * 22, f0: i % 2 ? pick(PX.ring2) : PX.ring, rot: rnd(TAU), vr: (i % 2 ? -1 : 1) * rnd(1.5, 3.5), a0: 1, a1: 0 }, i % 3 === 0 ? WH : i % 3 === 1 ? CY : VI);
    for (let i = 0; i < 3; i++) fx({ x: x0, y: Y + .5, z: z0, t: -.1 - i * .15, life: 1.6, s0: 14, s1: 40, f0: pick(PX.magic), rot: rnd(TAU), vr: (i % 2 ? -2 : 2), a0: .9, a1: 0 }, i ? VI : CY);
    for (let i = 0; i < 2; i++) fx({ x: x0, y: Y + .5, z: z0, t: -.2 - i * .2, life: 1.4, s0: 10, s1: 55, f0: pick(PX.twirl), rot: rnd(TAU), vr: 3 * (i ? -1 : 1), a0: .8, a1: 0 }, CY);
    // a plasma wave rolling across the whole screen
    [10, 20, 32, 46].forEach((r, i) => setTimeoutG(() => {
      const m = M.round(10 + r * .5);
      for (let j = 0; j < m; j++) { const a = TAU * j / m + rnd(-.08, .08), x = x0 + M.sin(a) * r, z = z0 + M.cos(a) * r;
        if (M.abs(x) > FIELD.vw / 2 + 6 || z < -FIELD.hz - 8 || z > FIELD.hz + 8) continue;
        fx({ x, y: Y, z, vx: M.sin(a) * 18, vz: M.cos(a) * 18, life: .55, s0: 7 - i, s1: 2, f0: PX.glow, a0: .9, a1: 0, drag: 2 }, j % 2 ? CY : VI);
        if (j % 3 === 0) fx({ x, y: Y, z, life: .45, s0: 3, s1: 6, f0: pick(PX.spark), rot: rnd(TAU), a0: 1, a1: 0 }, WH) }
      addTrauma(.18);
    }, i * .1));
    // chain lightning to everything on screen, nearest first; each hit target bursts in plasma
    const targets = ENEMIES.filter(e => e.alive && onScreen(e)).sort((a, b) => ((a.sx - x0) ** 2 + (a.sz - z0) ** 2) - ((b.sx - x0) ** 2 + (b.sz - z0) ** 2));
    targets.forEach((e, i) => setTimeoutG(() => {
      const tx = e.sx, tz = e.sz; zap(x0, z0, tx, tz, i % 2 ? CY : VI);
      if (e.alive) hitEnemy(e, e.boss ? 0 : 70, tx, tz, true);
      fx({ x: tx, y: Y, z: tz, life: .5, s0: 4, s1: 16, f0: PX.glow, a0: 1, a1: 0 }, CY); fx({ x: tx, y: Y, z: tz, life: .6, s0: 2, s1: 12, f0: pick(PX.ring2), a0: 1, a1: 0 }, VI);
      boom(e.air ? tx : e.x, e.air ? AIR : e.y + .5, e.air ? tz : e.z, 1.1, e.air ? 0 : 1); sfx('elaser', .25, rnd(.7, 1), .03);
    }, .12 + i * .045));
    if (G.boss) { const B = G.boss; setTimeoutG(() => { for (const pt of B.parts) if (pt.alive) { zap(x0, z0, pt.sx ?? B.x, pt.sz ?? B.z, CY); hitPart(B, pt, pt.hpMax * .12) } if (B.core.alive) hitPart(B, B.core, B.core.hpMax * .05) }, .3) }
    // afterglow: sparks drifting and fading for a couple of seconds
    for (let i = 0; i < 60; i++) { const a = rnd(TAU), d = rnd(2, 40); fx({ x: x0 + M.sin(a) * d, y: Y, z: z0 + M.cos(a) * d, vx: rnd(-2, 2), vz: rnd(-6, -1), t: -rnd(.2, 1), life: rnd(.8, 1.8), s0: rnd(.6, 1.4), s1: 0, f0: pick(PX.star), rot: rnd(TAU), vr: rnd(-3, 3), a0: 1, a1: 0 }, M.random() < .5 ? CY : VI) }
  }, .4);
}
// a jagged lightning bolt from (x0,z0) to (x1,z1), drawn as short glowing segments
function zap(x0, z0, x1, z1, c) {
  const d = M.hypot(x1 - x0, z1 - z0), n = M.max(4, M.round(d / 3)), nx = -(z1 - z0) / (d || 1), nz = (x1 - x0) / (d || 1);
  let px = x0, pz = z0;
  for (let i = 1; i <= n; i++) {
    const k = i / n, j = i < n ? rnd(-1.6, 1.6) : 0, qx = x0 + (x1 - x0) * k + nx * j, qz = z0 + (z1 - z0) * k + nz * j;
    const mx = (px + qx) / 2, mz = (pz + qz) / 2, L = M.hypot(qx - px, qz - pz);
    FXA.add({ x: mx, y: AIR + 1.2, z: mz, life: .22, s0: L * 1.25, s1: L * 1.25, sx: .07, rot: M.atan2(qx - px, -(qz - pz)), f0: PX.glow, r: c[0], g: c[1], b: c[2], a0: 1, a1: 0 });
    FXA.add({ x: mx, y: AIR + 1.2, z: mz, life: .16, s0: L * 1.2, s1: L * 1.2, sx: .025, rot: M.atan2(qx - px, -(qz - pz)), f0: PX.glow, r: 1, g: 1, b: 1, a0: 1, a1: 0 });
    px = qx; pz = qz;
  }
}

// ================= enemies (air and ground) =================
const ENEMIES = [];
function onScreen(e) { return e.sz > -FIELD.hz - 2 && e.sz < FIELD.hz + 2 && M.abs(e.sx) < FIELD.vw / 2 }
function spawnAir(type, x, z, path, o = {}) {
  const f = FOES[type], dK = G.diff;
  const m = f.spr && J3[f.spr] ? jet3D(f.spr, f.len) : shipMesh(f.model, f.len, f.tex); scene.add(m);
  const mats = []; m.traverse(c => { if (c.isMesh && !c.userData.noFlash) mats.push([c, c.material]) });
  const hp = f.hp * (.75 + dK * .35) * (o.hpK || 1);
  const e = { air: true, type, f, m, mats, x, z, y: AIR + .4, sx: x, sz: z, vx: 0, vz: 0, hp, hpMax: hp, r: f.r, t: 0, fireT: rnd(.6, 1.6) / M.sqrt(dK), alive: true, path, o, bank: 0, flashT: 0, val: f.val, xp: f.xp, ph: 0, ang: 0 };
  m.position.set(x, e.y, z); ENEMIES.push(e); G.spawned++; return e;
}
function spawnGround(type, x, tz, o = {}) {
  const gd = GROUNDS[type], b = buildGround(type), m = b.g; scene.add(m);
  const mats = []; m.traverse(c => { if (c.isMesh) mats.push([c, c.material]) });
  const hp = gd.hp * (.8 + G.diff * .3);
  const e = { air: false, type, f: gd, m, top: b.top, mats, x, tz, y: groundY(x, tz), z: W.s - tz, sx: 0, sz: 0, hp, hpMax: hp, r: gd.r, t: 0, fireT: rnd(1, 2.5), alive: true, o, flashT: 0, val: gd.val, xp: gd.xp, mv: o.mv || 0, dir: o.dir || 0, water: type === 'boat' || type === 'gunboat' || type === 'cargo' };
  if (e.water) e.y = 0; if (type === 'truck' || type === 'tank') e.m.rotation.y = e.dir;
  m.position.set(x, e.y, e.z); ENEMIES.push(e); G.spawned++; return e;
}
function removeEnemy(e) { e.alive = false; scene.remove(e.m) }
function clearEnemies() { for (const e of ENEMIES) scene.remove(e.m); ENEMIES.length = 0; for (const w of WRECKS) scene.remove(w.m); WRECKS.length = 0; for (const h of HUSKS) scene.remove(h.m); HUSKS.length = 0; for (const m of EMIS) dropMiss(m); EMIS.length = 0 }
// shot-down jets don't vanish: they roll over trailing fire and smoke and fall to the ground, where they blow up
const WRECKS = [], HUSKS = [], CHAR = new THREE.MeshStandardMaterial({ color: 0x1d1b19, roughness: .95, metalness: .1 });
function wreck(e) {
  WRECKS.push({ m: e.m, x: e.sx, y: e.y, z: e.z, vx: e.vx * .4 + rnd(-3, 3), vz: (e.pz !== undefined ? 6 : 4), vy: rnd(1, 3), roll: e.bank, rs: rnd(4, 8) * (M.random() < .5 ? -1 : 1), t: 0 });
  charMats(e);
}
function husk(e) { charMats(e); HUSKS.push({ m: e.m, tz: e.tz, x: e.x, y: e.y, t: 0 }) }
// burnt: keep each part's own texture, darkened and soot-rough (not a flat black blob)
function charMats(e) { for (const [o, m0] of e.mats) { const m = (m0 || o.material).clone(); if (m.color) m.color.multiplyScalar(.32).lerp(new THREE.Color(.09, .08, .07), .35); if ('roughness' in m) m.roughness = .95; if (m.emissive) m.emissive.setRGB(0, 0, 0); o.material = m } }
function updateWrecks(dt) {
  for (let i = WRECKS.length - 1; i >= 0; i--) {
    const w = WRECKS[i]; w.t += dt; w.vy -= 16 * dt; w.x += w.vx * dt; w.z += (w.vz + W.spd * w.t * .6) * dt; w.y += w.vy * dt;
    w.roll += w.rs * dt; w.m.position.set(w.x, w.y, w.z); w.m.rotation.z = w.roll; w.m.rotation.x = M.min(.9, w.t * .8);
    if (M.random() < .8) FXA.add({ x: w.x + rnd(-.3, .3), y: w.y + .3, z: w.z, life: .25, s0: 1.6, s1: .4, f0: pick(PX.flame), rot: rnd(TAU), r: 1, g: .6, b: .25, a0: .9, a1: 0 });
    SOFT.add({ x: w.x, y: w.y, z: w.z, vz: -1, life: 1.6, s0: .8, s1: 3.2, f0: pick(PX.smoke), rot: rnd(TAU), r: .22, g: .21, b: .2, a0: .6, a1: 0 });
    if (w.y < .6 || w.t > 3) { boom(w.x, .8, w.z, 1.2, 1); smoke(w.x, .8, w.z, 3, 2.4, 1); sfx('boom', .35, rnd(.7, .9), .05); addTrauma(.05); scene.remove(w.m); WRECKS.splice(i, 1) }
  }
  for (let i = HUSKS.length - 1; i >= 0; i--) {
    const h = HUSKS[i]; h.t += dt; const z = W.s - h.tz; h.m.position.z = z;
    if (h.t < 7 && M.random() < dt * 6) SOFT.add({ x: h.x + rnd(-.5, .5), y: h.y + 1, z, vx: .8, vz: -1.5, life: 2.4, s0: 1, s1: 4, f0: pick(PX.smoke), rot: rnd(TAU), r: .25, g: .24, b: .23, a0: .45 * (1 - h.t / 7), a1: 0, gs: 1 });
    if (h.t < 2.5 && M.random() < dt * 10) FXA.add({ x: h.x + rnd(-.6, .6), y: h.y + .8, z, life: .3, s0: 1.4, s1: .3, f0: pick(PX.flame), rot: rnd(TAU), r: 1, g: .55, b: .2, a0: .8, a1: 0, gs: 1 });
    if (z > gZ(FIELD.hz) + 14) { scene.remove(h.m); HUSKS.splice(i, 1) }
  }
  updateEMis(dt);
}
// enemy missiles: slow, they turn toward you for a second and a half, then fly straight. Shoot them or roll.
const EMIS = [];
function eMissile(x, z) {
  const a = aimAt(x, z), p = ESH.add({ x, y: AIR + .6, z, vx: M.sin(a) * 9, vz: M.cos(a) * 9, rot: M.atan2(M.sin(a), -M.cos(a)), life: 6, s0: .1, s1: .1, f0: 0, sx: .1, a0: 0, a1: 0, r: 1, g: .3, b: .1, hc: [1, .4, .1], hr: .5, dmg: 16, gr: 0, acc: 0, emis: 1 });
  if (!p) return; p.mesh = missMesh(); p.mesh.material = EMISMAT; EMIS.push(p); sfx('missile', .2, .8, .1);
}
const EMISMAT = new THREE.MeshStandardMaterial({ color: 0x6b5a4a, roughness: .5, metalness: .4 });
function updateEMis(dt) {
  for (let i = EMIS.length - 1; i >= 0; i--) {
    const p = EMIS[i]; if (p.dead || p.t >= p.life || !p.mesh) { if (p.mesh) dropMiss(p); EMIS.splice(i, 1); continue }
    if (p.t < 1.5 && P.alive) { const sp = M.hypot(p.vx, p.vz) + dt * 6, a = M.atan2(p.vx, p.vz), want = M.atan2(P.x - p.x, P.z - p.z); let da = want - a; while (da > PI) da -= TAU; while (da < -PI) da += TAU; const na = a + clamp(da, -2.2 * dt, 2.2 * dt); p.vx = M.sin(na) * sp; p.vz = M.cos(na) * sp }
    p.rot = M.atan2(p.vx, -p.vz); p.mesh.position.set(p.x, AIR + .6, p.z); p.mesh.rotation.set(0, -p.rot, 0);
    FXA.once({ x: p.x - p.vx * .06, y: AIR + .6, z: p.z - p.vz * .06, s: 1.1, f: PX.glow, r: 1, g: .5, b: .2, a: .9 });
    SOFT.add({ x: p.x - p.vx * .08, y: AIR + .5, z: p.z - p.vz * .08, life: .9, s0: .4, s1: 1.6, f0: pick(PX.smoke), rot: rnd(TAU), r: .75, g: .74, b: .72, a0: .45, a1: 0 });
    // your fire can shoot it down
    for (const q of PSH.list) if (!q.dead && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 1.4) { q.dead = true; p.dead = true; boom(p.x, AIR + .6, p.z, .5); G.score += 50; break }
  }
}
// enemy shot shapes (Cave / modern danmaku): round orbs for slow spreads, rice grains and needles that point where they fly,
// a white-hot core, a hot pink or cyan halo (style guide: only enemy fire uses those two colours)
// enemy fire: cannon tracers (slugs) and heavy shells, red and amber, never toy colours
const ESHAPE = [[0, 1.5, .42], [0, 1.9, .42], [0, 2.2, .34], [1, 1.5, .62], [1, 1.8, .62], [0, 2.2, .34], [0, 1.5, .42], [1, 1.9, .62], [1, 1.5, .62]]; // [bullet cell, size, width]
const EAMBER = [0, 0, 1, 1, 0, 0, 1, 1, 0];
// Enemy fire is fast and loud, but most of it is for show: each shot is either "real" (aimed, can hit) or a near miss
// that is bent to whip past the jet by a jet-width or two. Only real shots collide. Real ones fly a little slower so
// they can still be dodged.
const realChance = () => M.min(.38, .2 + G.diff * .04);
function eShot(x, z, ang, spd, f = 0, s = 1.1, o = {}) {
  const real = o.real ?? (M.random() < realChance());
  const base = spd * G.bspd;
  // so fast you barely see them: a crack of light across the screen, a whip-crack as they pass, dirt kicked up beside you
  spd = real ? M.max(base * 5, 75) : M.max(base * 8, 115);
  if (!real && P.alive) {
    const dx = P.x - x, dz = P.z - z, d = M.hypot(dx, dz), aim = M.atan2(dx, dz);
    let da = ang - aim; while (da > PI) da -= TAU; while (da < -PI) da += TAU;
    if (M.abs(da) < .45 && d > 3) { const miss = rnd(1.5, 4.2) * (M.random() < .5 ? -1 : 1), px = dz / d, pz = -dx / d; ang = M.atan2(dx + px * miss, dz + pz * miss);
      // where it lands: rounds that miss kick up dirt or spray beside the jet's shadow a moment later
      if (M.random() < .35) { const ix = P.x + px * miss + rnd(-1, 1), iz = P.z + pz * miss + rnd(2, 6), tt = d / M.max(base * 8, 115); setTimeoutG(() => { if (!G.on) return; const gx = gX(ix), gz = gZ(iz), wet = isWater(gx, W.s - gz); SOFT.add({ x: gx, y: .3, z: gz, vz: -2, life: .7, s0: .6, s1: 2.4, f0: wet ? 7 : pick(PX.smoke), rot: rnd(TAU), r: wet ? .85 : .5, g: wet ? .9 : .45, b: wet ? .95 : .38, a0: .7, a1: 0, gs: 1 }); sparks(gx, .4, gz, 3, 8, 1, .8, .4, 1) }, tt) }
      // the crack of a round passing close
      if (M.abs(miss) < 2.6 && M.random() < .5) setTimeoutG(() => { if (G.on) sfx('uiswoosh', .09, rnd(2.2, 2.8), .06) }, d / M.max(base * 8, 115)) }
  }
  const vx = M.sin(ang) * spd, vz = M.cos(ang) * spd;
  const sh = ESHAPE[f] || ESHAPE[0], tc = EAMBER[f] ? [1, .42, .08] : [1, .2, .12], k = s / 1.1;
  if (M.random() < .6) muzzle(x, AIR + .7, z, M.atan2(vx, -vz), .8, tc[0], tc[1], tc[2]);
  pewSound();
  // fast shots are long tracer streaks; real ones a touch fatter and brighter
  const L = real ? 4.2 : 5.5, Wd = real ? .42 : .28;
  return ESH.add({ x, y: AIR + .6, z, vx, vz, rot: M.atan2(vx, -vz), vr: 0, life: o.life || 1.2, s0: sh[1] * k * L, s1: sh[1] * k * L, f0: sh[0], sx: sh[2] * Wd, a0: real ? .95 : .7, a1: real ? .95 : .7,
    r: tc[0], g: tc[1], b: tc[2], hc: tc, hr: s * .26, dmg: o.dmg || 10, gr: 0, acc: o.acc || 0, fake: !real });
}
let pewLast = 0;
function pewSound() { const t = performance.now(); if (t - pewLast < 55) return; pewLast = t; sfx('cannon', .1, rnd(1.35, 1.7), .04) }
// a quick "pew pew pew" burst of near misses from an enemy, on top of its real attack pattern
function pewBurst(e, n) {
  for (let i = 0; i < n; i++) setTimeoutG(() => { if (!e.alive || !P.alive) return; const x = e.sx, z = e.air ? e.z + e.r * .6 : e.sz; eShot(x, z, aimAt(x, z) + rnd(-.12, .12), 14, e.air ? 0 : 3, 1.05, { real: false }) }, i * .06);
}
const aimAt = (x, z) => M.atan2(P.x - x, P.z - z);
function fan(x, z, n, spread, spd, f, s, base) { const a0 = base ?? aimAt(x, z); for (let i = 0; i < n; i++) eShot(x, z, a0 + (n > 1 ? -spread / 2 + spread * i / (n - 1) : 0), spd, f, s) }
function ring(x, z, n, spd, f, s, off = 0) { for (let i = 0; i < n; i++) eShot(x, z, off + TAU * i / n, spd, f, s) }
function updateAir(e, dt) {
  const dK = G.diff, o = e.o; e.t += dt; const t = e.t; const ox = e.x, oz = e.z;
  switch (e.path) {
    case 'line': e.z += (o.v || 11) * dt; break;
    case 'sine': e.z += (o.v || 10) * dt; e.x = o.x0 + M.sin(t * (o.w || 1.6) + (o.ph || 0)) * (o.amp || 8); break;
    case 'swoop': { const k = M.min(1, t / 2.6); e.x = lerp(o.x0, o.x1, ease(k)); e.z += (o.v || 12) * dt * (1 - k * .5); break }
    case 'dive': if (t < .7) e.z += 8 * dt; else { if (!o.locked) { o.locked = 1; o.ax = clamp((P.x - e.x) / 1.2, -14, 14) } e.x += o.ax * dt; e.z += (20 + dK * 4) * dt } break;
    case 'hover': { const y0 = o.stop ?? -FIELD.hz * .45; if (!o.leave) { e.z = lerp(e.z, y0, M.min(1, dt * 1.4)); e.x = lerp(e.x, o.x0 + M.sin(t * .7) * (o.amp ?? 4), M.min(1, dt * 1.2)); if (t > (o.stay || 6)) o.leave = 1 } else { e.z += 13 * dt; e.x += (e.x > 0 ? 1 : -1) * 4 * dt } break }
    case 'strafe': { const y0 = o.stop ?? -FIELD.hz * .35; e.z = t < (o.stay || 7) ? lerp(e.z, y0, M.min(1, dt * 1.5)) : e.z + 16 * dt; e.x = M.sin(t * .9 + (o.ph || 0)) * (FIELD.hx - 4); break }
  }
  // pilots jink away from your tracers (once every so often, so they stay hittable), then drift back to their line
  if (e.jcd === undefined) { e.jo = 0; e.jt = 0; e.jcd = rnd(1, 2) }
  e.jcd -= dt;
  if (e.jcd <= 0 && e.t > .8 && e.type !== 'heavy' && e.type !== 'bomber') {
    for (const p of PSH.list) { if (p.dead || p.kind !== 'gun') continue; const dz = e.z - p.z, dx = (e.x + e.jo) - p.x; if (dz < 0 && dz > -9 && M.abs(dx) < 1.8) { e.jt = (dx >= 0 ? 1 : -1) * rnd(2.5, 4.5); e.jcd = rnd(1.4, 2.6) / M.sqrt(G.diff); break } }
  }
  e.jt = lerp(e.jt, 0, M.min(1, dt * .8)); e.jo = lerp(e.jo, e.jt, M.min(1, dt * 5));
  const xx = e.x + e.jo;
  e.vx = (xx - (e.px ?? xx)) / M.max(dt, 1e-3); e.px = xx;
  e.bank = lerp(e.bank, clamp(e.vx / 22, -.9, .9), M.min(1, dt * 6));
  e.sx = xx; e.sz = e.z; e.m.position.set(xx, e.y, e.z); e.m.rotation.z = e.bank;
  if (e.hp < e.hpMax * .5 && M.random() < dt * 30) SOFT.add({ x: xx + rnd(-.3, .3), y: e.y, z: e.z - 1, vz: -4, life: .9, s0: .5, s1: 2.2, f0: pick(PX.smoke), rot: rnd(TAU), r: .3, g: .3, b: .3, a0: .55, a1: 0 });
  const evz = (e.z - (e.pz ?? e.z)) / M.max(dt, 1e-3); e.pz = e.z; e.m.rotation.x = clamp((evz - 10) / 60, -.25, .25);
  animJet(e.m, dt, clamp(e.vx / 20, -1, 1), clamp((evz - 10) / 20, -1, 1), 0, evz > 16 ? 1.3 : .8);
  shadowOf(e.x, e.z, e.r * 1.6);
  // shooting: only while on screen and not too close to the bottom
  if (e.z > -FIELD.hz + 2 && e.z < FIELD.hz * .55 && P.alive) {
    e.pewT = (e.pewT ?? rnd(.3, 1)) - dt; if (e.pewT <= 0) { pewBurst(e, rint(3, 5)); e.pewT = rnd(.7, 1.4) / M.sqrt(dK) }
    e.fireT -= dt * (.65 + dK * .35);
    if (e.fireT <= 0) {
      const x = e.sx, z = e.z + e.r * .6;
      if ((e.type === 'ace' || e.type === 'gunship') && M.random() < .22 + G.diff * .06) { eMissile(x, z); e.fireT = rnd(1.6, 2.4); }
      else switch (e.type) {
        case 'drone': if (M.random() < .45 + dK * .1) fan(x, z, 1, 0, 13, 0, 1.1); e.fireT = rnd(2.4, 3.6); break;
        case 'dart': e.fireT = 99; if (dK > 1.5) fan(x, z, 2, .3, 15, 4, 1.2); break;
        case 'gunship': fan(x, z, dK > 2 ? 5 : 3, .6, 14, 1, 1.15); e.fireT = rnd(1.5, 2.1); break;
        case 'bomber': ring(x, e.z, 12 + M.round(dK * 3), 10, 2, 1.25, e.t); e.fireT = 2.4; break;
        case 'disc': e.ph++; for (let i = 0; i < 3; i++) eShot(x, e.z, e.ph * .42 + i * TAU / 3, 12, 1, 1.1); e.fireT = .16; if (e.ph % 22 === 0) e.fireT = 1.6; break;
        case 'ace': { const a = aimAt(x, z); for (let i = 0; i < 3; i++) setTimeoutG(() => { if (e.alive) eShot(e.x, e.z + 1, a, 20, 4, 1.25) }, i * .09); e.fireT = rnd(1.2, 1.8); break }
        case 'heavy': { e.ph++; const k = e.ph % 3; if (k === 0) fan(x, z, 7, 1, 13, 1, 1.2); else if (k === 1) ring(x, e.z, 18, 9, 6, 1.4, e.t); else for (let i = 0; i < 4; i++) setTimeoutG(() => { if (e.alive) fan(e.x, e.z + 2, 3, .25, 18, 4, 1.2) }, i * .14); e.fireT = 1.3; break }
      }
    }
  }
  if (e.z > FIELD.hz + 10 || M.abs(e.x) > FIELD.vw / 2 + 20 || (e.t > 2 && e.z < -FIELD.hz - 30)) { removeEnemy(e); G.escaped++ }
}
function updateGround(e, dt) {
  e.t += dt;
  if (e.mv) {
    const nz = e.tz - M.cos(e.dir) * e.mv * dt, nx = e.x + M.sin(e.dir) * e.mv * dt;
    // boats stay on the water: about to touch the shore (checked a hull length ahead), they turn round
    if (e.water && !(isWater(nx + M.sin(e.dir) * 3, nz - M.cos(e.dir) * 3) && isWater(nx, nz))) { e.dir += PI + rnd(-.5, .5); e.wT = (e.wT || 0) + 1; if (e.wT > 40 && !isWater(e.x, e.tz)) e.mv = 0 }
    else { e.tz = nz; e.x = nx }
    if (!e.water) e.y = groundY(e.x, e.tz)
  }
  e.z = W.s - e.tz;
  proj(e.x, e.y, e.z); e.sx = PJ.sx; e.sz = PJ.sz;
  e.m.position.set(e.x, e.y, e.z);
  if (e.water) { e.m.rotation.y = PI - e.dir; e.m.position.y = M.sin(e.t * 2 + e.x) * .08; if (e.mv && M.random() < .4) SOFT.add({ x: e.x + rnd(-.5, .5), y: .1, z: e.z + 1.5, life: 1.2, s0: 1, s1: 2.6, f0: 7, r: .9, g: .95, b: 1, a0: .5, a1: 0, gs: 1 }) }
  if (e.type === 'factory' && M.random() < dt * 3) SOFT.add({ x: e.x + rnd(-1, 1), y: e.y + 5, z: e.z - 1, vx: 1.2, vz: -1.5, life: 3, s0: 1.6, s1: 5, f0: 7, r: .55, g: .55, b: .55, a0: .45, a1: 0, gs: 1, rot: rnd(TAU) });
  if (e.top && P.alive) { if (e.type === 'radar') e.top.rotation.y += dt * .8; else { const a = M.atan2(gX(P.x) - e.x, gZ(P.z) - e.z); e.top.rotation.y = a - e.m.rotation.y } }
  if (e.z > gZ(FIELD.hz) + 12) { removeEnemy(e); return }
  if (e.sz > -FIELD.hz + 1 && e.sz < FIELD.hz * .6 && M.abs(e.sx) < FIELD.hx && P.alive) {
    if (e.top) { e.pewT = (e.pewT ?? rnd(.4, 1.2)) - dt; if (e.pewT <= 0) { pewBurst(e, rint(2, 4)); e.pewT = rnd(.9, 1.8) } }
    e.fireT -= dt * (.6 + G.diff * .4);
    if (e.fireT <= 0) {
      const x = e.sx, z = e.sz;
      switch (e.type) {
        case 'aa': fan(x, z, 2, .12, 13, 0, 1.1); e.fireT = rnd(1.8, 2.6); flash(x, AIR, z, 2); break;
        case 'quad': ring(x, z, 4 + (G.diff > 2 ? 4 : 0), 10, 3, 1.1, e.t * .7); e.fireT = 2.4; break;
        case 'tank': if (M.random() < .6) fan(x, z, 1, 0, 12, 8, 1.2); e.fireT = rnd(2.4, 3.4); break;
        case 'bunker': fan(x, z, 3, .5, 12, 8, 1.2); e.fireT = 2.6; break;
        case 'boat': if (M.random() < .5) fan(x, z, 1, 0, 12, 2, 1.1); e.fireT = rnd(2.2, 3.2); break;
        case 'gunboat': fan(x, z, 3, .4, 12, 2, 1.15); e.fireT = 2.2; break;
        case 'mech': fan(x, z, 2, .25, 13, 1, 1.15); e.fireT = rnd(1.6, 2.4); break;
        default: e.fireT = 99;
      }
    }
  }
}
// small timer list that pauses with the game
const TIMERS = [];
function setTimeoutG(f, t) { TIMERS.push({ f, t }) }
function updateTimers(dt) { for (let i = TIMERS.length - 1; i >= 0; i--) { TIMERS[i].t -= dt; if (TIMERS[i].t <= 0) { const f = TIMERS[i].f; TIMERS.splice(i, 1); f() } } }

// hits: jets glow hot for a frame (their own paint, lit from inside) instead of turning into a white cut-out
function flashEnemy(e) { if (e.flashT > 0) return; e.flashT = .05; const J = e.m.userData.jet; if (J) { for (const k of ['main', 'sec', 'acc']) J.mats[k].emissive.setRGB(.55, .3, .12) } else for (const [o] of e.mats) o.material = o.userData.flashMat || FLASHMAT }
function unflash(e, dt) { if (e.flashT > 0) { e.flashT -= dt; if (e.flashT <= 0) { const J = e.m.userData.jet; if (J) { for (const k of ['main', 'sec', 'acc']) J.mats[k].emissive.setRGB(0, 0, 0) } else for (const [o, m] of e.mats) o.material = m } } }
function hitEnemy(e, d, x, z, noFx) {
  if (!e.alive) return;
  if (P.st.crit && M.random() < P.st.crit) d *= 2;
  e.hp -= d; flashEnemy(e);
  if (!noFx) { if (e.air) { hitFx(x, AIR + .6, z, d > 8 ? 1.4 : 1); e.z -= .08 * M.min(4, d / 3) } else hitFx(gX(x), e.y + 1, gZ(z), d > 8 ? 1.4 : 1, 1); sfx('hit', .16, rnd(.9, 1.2), .07) }
  if (e.hp <= 0) killEnemy(e);
}
function chainKill(n, o) {
  G.chainN = M.max(G.chainN || 1, n + 1); G.chainT = 1.2; const b = 100 * G.chainN; G.score += b;
  if (G.chainN >= 2) { popAt(o.x, o.y + 1, o.z, 'Chain ×' + G.chainN, 'ch'); sfx('bigboom', .35, rnd(.8, .95), .12); buzz(1) }
}
function killEnemy(e) {
  if (!e.alive) return; e.alive = false;
  if (e.air && e.m.userData.jet) wreck(e); else if (!e.air && !e.water) husk(e); else scene.remove(e.m);
  const big = e.air ? (e.r > 2.5 ? 1.8 : e.r > 1.8 ? 1.2 : .9) : (e.r > 2.4 ? 1.6 : 1.05);
  if (e.air) { boom(e.x, AIR + 1, e.z, big); smoke(e.x, AIR, e.z, 2, 2) }
  else { boom(e.x, e.y + .5, e.z, big, 1); smoke(e.x, e.y + .5, e.z, 3, 2.4, 1); if (e.water) for (let i = 0; i < 8; i++) SOFT.add({ x: e.x + rnd(-2, 2), y: .2, z: e.z + rnd(-2, 2), vz: 0, life: 1.4, s0: 1, s1: 4, f0: 7, r: .9, g: .95, b: 1, a0: .7, a1: 0, gs: 1 }) }
  sfx(big > 1.4 ? 'bigboom' : (!e.air && (e.type === 'tank' || e.type === 'truck' || e.water)) ? 'carboom' : 'boom', big > 1.4 ? .75 : .5, rnd(.9, 1.12), .05); addTrauma(big > 1.4 ? .3 : .08); if (big > 1.4) buzz(2);
  // Raptor's chain reactions: ground kills throw blast damage at their neighbours; fuel and depots go up big
  if (!e.air) { const big = e.type === 'fuel' || e.type === 'depot', R = big ? 7.5 : 3.8, D = big ? 60 : 16, cd = (e.chainD || 0) + 1;
    if (big) { shockwave(e.x, e.y, e.z, 12, 1, .6, .2); addTrauma(.18) }
    if (cd <= 8) for (const o of ENEMIES) if (o.alive && !o.air && o !== e && (o.x - e.x) ** 2 + (o.z - e.z) ** 2 < R * R)
      setTimeoutG(() => { if (!o.alive) return; o.chainD = cd; hitEnemy(o, D, o.sx, o.sz); if (!o.alive) chainKill(cd, o) }, .1 + rnd(.12) + .05 * cd) }
  onKill(e);
}
// missiles and rockets are real little 3D missiles (body, nose, fins), leaving a smoke trail
const MISS = { pool: [], geo: null, mat: null };
function missMesh() {
  if (!MISS.geo) {
    const parts = [new THREE.CylinderGeometry(.09, .09, 1, 8).rotateX(PI / 2), new THREE.ConeGeometry(.09, .3, 8).rotateX(-PI / 2).translate(0, 0, -.65)];
    for (const sd of [0, 1]) parts.push(new THREE.BoxGeometry(sd ? .02 : .42, sd ? .42 : .02, .22).translate(0, 0, .4));
    MISS.geo = mergeGeometries(parts); MISS.mat = new THREE.MeshStandardMaterial({ color: 0xc9cdd1, roughness: .4, metalness: .5 });
  }
  const m = MISS.pool.pop() || new THREE.Mesh(MISS.geo, MISS.mat); m.castShadow = true; m.visible = true; scene.add(m); return m;
}
function dropMiss(p) { if (p.mesh) { scene.remove(p.mesh); p.mesh.material = MISS.mat; MISS.pool.push(p.mesh); p.mesh = null } }
// a player shot hits anything it touches: air units at the air plane, ground units where the camera sees them
// fast rounds travel ~3 units a frame: test the whole stretch they covered, not just where they ended up
function segD2(cx, cz, p) { const h = 1 / 50, ax = p.x - p.vx * h, az = p.z - p.vz * h, dx = p.x - ax, dz = p.z - az, L = dx * dx + dz * dz || 1, k = M.max(0, M.min(1, ((cx - ax) * dx + (cz - az) * dz) / L)), qx = ax + dx * k - cx, qz = az + dz * k - cz; return qx * qx + qz * qz }
function shotsVsEnemies() {
  for (const p of PSH.list) {
    if ((p.kind === 'mis' || p.kind === 'rkt') && !p.mesh && !p.dead) { p.mesh = missMesh(); p.a0 = p.a1 = 0 }
    if (p.mesh) { if (p.dead) { dropMiss(p); continue } p.mesh.position.set(p.x, AIR + .3, p.z); p.mesh.rotation.set(0, -p.rot, 0) }
    if (p.dead || p.kind === 'bomb') continue;
    if (p.kind === 'mis' && p.t > .25) steerMissile(p);
    if (p.acc) { const sp = M.hypot(p.vx, p.vz), ns = M.min(sp + p.acc * (1 / 60), 60); p.vx *= ns / sp; p.vz *= ns / sp; if (p.kind !== 'gun') { const bx = -p.vx / ns, bz = -p.vz / ns; FXA.once({ x: p.x + bx * 1.1, y: AIR + .2, z: p.z + bz * 1.1, s: 1.05, sx: .5, f: pick(PX.flame), rot: p.rot + PI, r: 1, g: .82, b: .4, a: .9 }); SOFT.add({ x: p.x + bx * 1.4, y: AIR, z: p.z + bz * 1.4, life: .7, s0: .6, s1: 1.8, f0: pick(PX.smoke), rot: rnd(TAU), r: .8, g: .8, b: .8, a0: .5, a1: 0 }) } }
    if (p.z < -FIELD.hz - 4 || p.z > FIELD.hz + 4 || M.abs(p.x) > FIELD.vw / 2) { p.dead = true; dropMiss(p); continue }
    for (const e of ENEMIES) {
      if (!e.alive || (p.hit && p.hit.includes(e))) continue;
      const r = e.r + p.hr; if ((p.fast ? segD2(e.sx, e.sz, p) : (e.sx - p.x) ** 2 + (e.sz - p.z) ** 2) > r * r) continue;
      hitEnemy(e, p.dmg, p.x, p.z); G.hits++;
      if (p.splash) splash(p.x, p.z, p.splash, p.sdmg, e);
      if (p.pierce > 0) { p.pierce--; (p.hit || (p.hit = [])).push(e) } else { p.dead = true; dropMiss(p); break }
    }
    if (!p.dead && G.boss) { bossShotTest(p); if (p.fast && !p.dead) { const x0 = p.x, z0 = p.z; p.x -= p.vx * .01; p.z -= p.vz * .01; bossShotTest(p); if (!p.dead) { p.x = x0; p.z = z0 } } }
  }
  // bombs land where they fall
  for (const p of PSH.list) if (p.kind === 'bomb' && !p.dead && p.t > p.life - .04) { p.dead = true; groundBlast(p.x, p.z, p.splash, p.sdmg) }
}
function steerMissile(p) {
  if (!p.tgt || !p.tgt.alive) { let best = null, bd = 1e9; for (const e of ENEMIES) { if (!e.alive || !onScreen(e) || e.sz > p.z + 4) continue; const d = (e.sx - p.x) ** 2 + (e.sz - p.z) ** 2; if (d < bd) { bd = d; best = e } } if (!best && G.boss) best = bossTarget(); p.tgt = best }
  if (!p.tgt) return;
  const sp = M.hypot(p.vx, p.vz), a = M.atan2(p.vx, -p.vz), want = M.atan2(p.tgt.sx - p.x, -(p.tgt.sz - p.z));
  let da = want - a; while (da > PI) da -= TAU; while (da < -PI) da += TAU; const na = a + clamp(da, -p.turn / 60, p.turn / 60);
  p.vx = M.sin(na) * sp; p.vz = -M.cos(na) * sp; p.rot = na;
}
function splash(x, z, r, d, skip) {
  flash(x, AIR, z, r * 2, 1, .6, .9, .2); shockwave(x, AIR, z, r * 2.2, 1, .6, .9);
  for (const e of ENEMIES) if (e.alive && e !== skip && (e.sx - x) ** 2 + (e.sz - z) ** 2 < (r + e.r) ** 2) hitEnemy(e, d, e.sx, e.sz, true);
}
function groundBlast(x, z, r, d) {
  boom(gX(x), .5, gZ(z), .9, 1); sfx('boom', .35, 1.2, .05); addTrauma(.06);
  for (const e of ENEMIES) if (e.alive && !e.air && (e.sx - x) ** 2 + (e.sz - z) ** 2 < (r + e.r) ** 2) hitEnemy(e, d, e.sx, e.sz, true);
  if (G.boss && G.boss.ground) for (const pt of [...G.boss.parts, G.boss.core]) if (pt.alive && pt.on && (pt.sx - x) ** 2 + (pt.sz - z) ** 2 < (r + pt.r) ** 2) hitPart(G.boss, pt, d * .6);
}
// enemy shots vs the player (tiny hitbox), with graze
function shotsVsPlayer() {
  if (!P.alive) return;
  const gz = P.st.graze;
  for (const p of ESH.list) {
    if (p.dead) continue;
    if (p.z > FIELD.hz + 3 || p.z < -FIELD.hz - 6 || M.abs(p.x) > FIELD.vw / 2 + 3) { p.dead = true; continue }
    const d2 = segD2(P.x, P.z, p), hr = .55 + p.hr; // fast rounds: test the stretch they covered this frame
    if (d2 < hr * hr) { if (p.fake) continue; if (damagePlayer(p.dmg * (G.dmgK || 1))) { p.dead = true; boom(p.x, AIR + .6, p.z, .35) } continue }
    if (gz && !p.gr && d2 < 6.5 && P.roll <= 0) { p.gr = 1; P.od = M.min(100, P.od + (p.fake ? .5 : 1.4) * gz); FXA.add({ x: p.x, y: AIR + 1, z: p.z, life: .25, s0: .9, s1: .1, f0: 4, r: .8, g: .5, b: 1, a0: 1, a1: 0 }) }
  }
  // ramming air units hurts
  for (const e of ENEMIES) if (e.alive && e.air && (e.x - P.x) ** 2 + (e.z - P.z) ** 2 < (e.r * .8 + .8) ** 2) { if (damagePlayer(22)) hitEnemy(e, 40, e.x, e.z) }
}

// ================= pickups =================
const PICK = { cr: { f: 0, c: [1, 1, 1], s: 1.15 }, shield: { f: 1, c: [1, 1, 1], s: 2.4 }, power: { f: 2, c: [1, 1, 1], s: 2.4 }, bomb: { f: 3, c: [1, 1, 1], s: 2.4 }, hull: { f: 4, c: [1, 1, 1], s: 2.4 } };
const PICKS = [];
function dropPick(type, x, z, v = 0) {
  if (PICKS.length > 90) return;
  const a = rnd(TAU), s = type === 'cr' ? rnd(4, 9) : 3;
  PICKS.push({ type, x, z, vx: M.sin(a) * s, vz: M.cos(a) * s - 4, v, t: 0 });
}
function updatePicks(dt) {
  const mr = P.st && P.st.u === 'magnet' ? 10 + P.st.ul * 2.5 : 4.5;
  for (let i = PICKS.length - 1; i >= 0; i--) {
    const k = PICKS[i]; k.t += dt; const dx = P.x - k.x, dz = P.z - k.z, d = M.hypot(dx, dz);
    if (P.alive && (d < mr || G.ending)) { const sp = 28 + k.t * 6; k.vx = dx / d * sp; k.vz = dz / d * sp }
    else { k.vx *= M.max(0, 1 - 2.5 * dt); k.vz = lerp(k.vz, W.spd * .8, M.min(1, dt * 2)) }
    k.x += k.vx * dt; k.z += k.vz * dt;
    if (P.alive && d < 1.6) { collect(k); dropCrate(k); PICKS.splice(i, 1); continue }
    if (k.z > FIELD.hz + 3 || k.t > 14) { dropCrate(k); PICKS.splice(i, 1); continue }
    // supply crate: an olive case with a coloured band, tumbling slowly, beacon blinking
    if (!k.m) k.m = crateMesh(k.type);
    k.m.position.set(k.x, AIR + .9 + M.sin(k.t * 2.2) * .15, k.z); k.m.rotation.set(.35, k.t * 1.3, .2);
    const bc = CRATECOL[k.type] || [1, 1, 1];
    if ((k.t * 2.5 | 0) % 2 === 0) FXA.once({ x: k.x, y: AIR + 1.7, z: k.z, s: 1.4, f: PX.glow, r: bc[0], g: bc[1], b: bc[2], a: .9 });
  }
}
const CRATECOL = { shield: [.35, .7, 1], hull: [.9, .95, 1], power: [1, .7, .2], bomb: [1, .3, .2] };
const CRATES = { live: [], geo: null };
function crateMesh(type) {
  if (!CRATES.geo) CRATES.geo = new THREE.BoxGeometry(1.5, .9, 1.1);
  const c = CRATECOL[type] || [1, 1, 1];
  const g = new THREE.Group(), body = new THREE.Mesh(CRATES.geo, new THREE.MeshStandardMaterial({ color: 0x4d5236, roughness: .8, metalness: .1 }));
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.54, .22, 1.14), new THREE.MeshStandardMaterial({ color: new THREE.Color(c[0], c[1], c[2]), emissive: new THREE.Color(c[0] * .35, c[1] * .35, c[2] * .35), roughness: .5 }));
  body.castShadow = true; g.add(body, band); scene.add(g); return g;
}
function dropCrate(k) { if (k.m) { scene.remove(k.m); k.m = null } }
function collect(k) {
  if (k.type === 'cr') { G.cr += k.v; sfx('pickup', .25, 1.6, .04) }
  else if (k.type === 'shield') { P.sh = P.shMax; sfx('shield', .6, 1.2); hint('Shield Restored') }
  else if (k.type === 'hull') { P.hp = M.min(P.hpMax, P.hp + P.hpMax * .3); sfx('pickup', .6, .8); hint('Hull Repaired') }
  else if (k.type === 'power') { P.pow = 14; P.pulse = .45; shockwave(P.x, AIR, P.z, 10, 1, .8, .35); sparks(P.x, AIR, P.z, 14, 20, 1, .85, .45); camPunch(.2); if ((P.pup || 0) < 3) { P.pup = (P.pup || 0) + 1; hint('Power Level ' + (P.pup + 1)) } else hint('Weapon Overcharged'); sfx('boost', .5, 1.2) }  // each power-up adds a gun level for the mission and the jet grows
  else if (k.type === 'bomb') { if (P.bombs < P.bombMax) { P.bombs++; S.bombs = P.bombs } else G.cr += 150; sfx('pickup', .6, 1); hint('Mega Bomb') }
  FXA.add({ x: k.x, y: AIR + 1, z: k.z, life: .25, s0: 1, s1: 3, f0: 2, r: 1, g: .9, b: .5, a0: 1, a1: 0 });
}
