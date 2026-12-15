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
  const meta = await getJson('fx/jets/jets.json');
  await Promise.all(Object.keys(meta).map(async k => {
    const t = await texL.loadAsync('fx/jets/' + k + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(1 / 7, 1);
    JSPR[k] = { tex: t, span: meta[k].span, hero: !!meta[k].hero };
    if (meta[k].hero) { const h = await texL.loadAsync('fx/jets/' + k + '_hero.webp'); h.colorSpace = THREE.SRGBColorSpace; h.repeat.set(1 / 6, 1 / 4); JSPR[k].heroTex = h }
  }));
}
// pre-rendered ground and sea units: hull strip [coast, desert, arctic] (+ turret strip for tanks), one quad each
const PSPR = {}, PVARS = ['coast', 'desert', 'arctic'];
async function loadPropSprites() {
  const meta = await getJson('fx/props/props.json');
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
  const g = cloneDeep(MODELS[name]); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g, true), c = b.getCenter(V3()), s = b.getSize(V3());
  const k = len / (axis === 'z' ? M.max(s.z, s.x) : s.y); g.position.set(-c.x * k, -b.min.y * k, -c.z * k); g.scale.setScalar(k);
  const w = new THREE.Group(); w.add(g); return PROTO[key] = { g: w, s: s.multiplyScalar(k) };
}
// ground targets: real models (Quaternius tanks, KayKit base parts, Kenney buildings), prepared in Blender
const GMOD = {
  // 0.9.6 (Jacob: "ground vehicles have bad/no textures"): tanks, trucks and mechs are textured models only
  tank: [['ms_tank', 4]], truck: [['st_pickup', 4.4], ['st_suv', 4.2]],
  // 0.20.0 (Jacob: realistic buildings, not the stylised kits): every structure is a real-world Sketchfab model (CC BY),
  // decimated to about 2,000 triangles and baked to one 512 px WebP atlas in Blender (rl_ files, credits in CREDITS.md).
  // Lengths keep the tall ones (stacks, towers, turbines) under about 6.5 units, clear of the jets at AIR = 8.
  fuel: [['rl_s_fuel', 4.4], ['rl_s_oiltank', 3.6], ['ms_fuel_silo', 2.6]],
  bunker: [['rl_s_bunker', 5.4], ['rl_s_utility', 5.6], ['ms_bunker', 5.4], ['ms_bunker', 5.4]], radar: [['rl_s_radar', 4.4]],
  factory: [['rl_s_factory', 8], ['rl_s_wh', 7.5]],
  hangar: [['rl_s_hangar', 8]], depot: [['rl_s_wh', 5.6], ['rl_s_utility', 5.4]],
  mech: [['st_evil', 3.8]], walker: [['mechA_George', 3.6], ['mechA_Leela', 3.6]],
  mammoth: [['st_mammoth', 5.2]], stealth: [['st_stealthtank', 3.8]], containers: [['rl_s_containers', 4.8]],
  generator: [['rl_s_substation', 5.4]], chimney: [['rl_s_stacks', 2.2]], lander: [['rl_s_tower', 2.3]], solar: [['rl_s_solar', 4.6]], platform: [['rl_s_helipad', 8]], silo: [['rl_s_silo', 3], ['rl_s_watertower', 2.4], ['rl_s_oiltank', 3.4]], wind: [['rl_s_wind', 3.8]],
};
// if a textured model failed to load, the older stock models stand in
const GMOD_FB = { tank: [['tank1', 3.8], ['tank2', 3.8]], truck: [['truck_q', 3.8], ['truck_k', 3.4]], mech: [['mech_George', 3.4], ['mech_Stan', 3.4]] };
const CAMO = { coast: [0x5a6640, 0x3c4630, 0x7e8a5c], desert: [0xb08f5c, 0x7c623e, 0xcdb07c], arctic: [0xcfd6dc, 0x7e8a96, 0xeef2f5] };
const CAMOMAT = {};
function camoMat(name, old) {
  const c = CAMO[W.biome] || CAMO.coast, k = W.biome + name; if (CAMOMAT[k]) return CAMOMAT[k];
  const col = name === 'Main' ? c[0] : name === 'Main_Dark' ? c[1] : name === 'Main_Light' ? c[2] : name === 'Main_Details' ? 0x3a3d40 : name === 'Wheels' ? 0x222428 : 0x555a5e;
  return CAMOMAT[k] = new THREE.MeshStandardMaterial({ color: col, roughness: .72, metalness: .25, envMapIntensity: .8, flatShading: false });
}
// Meshy models (models/meshy, Dec 12): textured in their own art, so they keep their texture (no camo, no paint, no
// triplanar skin) and get one shared lit material each; if a file failed to load the stock models are used
const MSMAT = {}, MS_BOW = -PI / 2; // patrol boat: the model's bow is its -x; this turns it to match the other boats
// the Meshy tank and SAM launcher came painted desert tan: on the coast and in the arctic the tan paint is shifted to
// the biome's camo (olive drab, winter white-grey), keeping the texture's wear, panel lines and dark metal parts
const MS_REPAINT = { ms_tank: 1, ms_sam: 1 };
function msRepaint(m, biome) {
  if (!biome) return m; const c = new THREE.Color(CAMO[biome][0]), d = new THREE.Color(CAMO[biome][1]);
  m.onBeforeCompile = sh => { sh.uniforms.uCamA = { value: c }; sh.uniforms.uCamB = { value: d };
    sh.fragmentShader = 'uniform vec3 uCamA; uniform vec3 uCamB;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 t = diffuseColor.rgb; float l = dot(t, vec3(.299, .587, .114)); float sat = max(t.r, max(t.g, t.b)) - min(t.r, min(t.g, t.b));
        float paint = smoothstep(.03, .12, sat) * smoothstep(.06, .2, l); // tan paint only: grey metal, tracks and shadows keep their colour
        vec3 cam = mix(uCamB, uCamA, smoothstep(.2, .7, l)) * (.5 + l * .9); // a shade darker than the ground so tanks still read on snow
        diffuseColor.rgb = mix(t, cam, paint * .9); }`) };
  m.customProgramCacheKey = () => 'msRepaint'; return m;
}
// the shared Meshy street-kit pickups come in plain white: their bright, low-colour body panels take the biome's camo
// (glass, lights, tyres and trim keep their own colour), the way Crumple Zone tints its parked cars
const MS_WHITE = { st_pickup: 1, st_suv: 1 };
function msWhite(m, biome) {
  const c = new THREE.Color(CAMO[biome || 'coast'][0]), d = new THREE.Color(CAMO[biome || 'coast'][1]);
  m.onBeforeCompile = sh => { sh.uniforms.uCamA = { value: c }; sh.uniforms.uCamB = { value: d };
    sh.fragmentShader = 'uniform vec3 uCamA; uniform vec3 uCamB;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 t = diffuseColor.rgb; float l = dot(t, vec3(.299, .587, .114)); float sat = max(t.r, max(t.g, t.b)) - min(t.r, min(t.g, t.b));
        float body = smoothstep(.35, .6, l) * (1. - smoothstep(.06, .16, sat));
        diffuseColor.rgb = mix(t, mix(uCamB, uCamA, smoothstep(.5, .9, l)) * (.55 + l * .6), body); }`) };
  m.customProgramCacheKey = () => 'msWhite'; return m;
}
function meshyLook(g, name, kind) {
  g.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true;
    const repaint = MS_REPAINT[name] && W.biome !== 'desert' ? W.biome : '', old = o.material, k = name + old.uuid + repaint;
    o.material = MSMAT[k] || (MSMAT[k] = MS_WHITE[name] ? msWhite(new THREE.MeshStandardMaterial({ map: old.map, color: 0xffffff, roughness: .55, metalness: .25, envMapIntensity: .7 }), W.biome) : msRepaint(new THREE.MeshStandardMaterial({ map: old.map, normalMap: old.normalMap || null, roughnessMap: old.roughnessMap || null, metalnessMap: old.metalnessMap || null, emissiveMap: old.emissiveMap || null, emissive: old.emissiveMap ? 0xffffff : 0x000000, color: name === 'st_evil' ? new THREE.Color(2.2, 2.1, 2) : /^st_/.test(name) ? 0xffffff : 0xd8d8d0, roughness: old.roughnessMap ? 1 : kind === 'veh' ? .62 : .8, metalness: old.metalnessMap ? 1 : kind === 'veh' ? .3 : .1, envMapIntensity: .7 }), repaint));
  });
  return g;
}
function gmodel(type) {
  const opts = GMOD[type].filter(([n]) => !/^(ms|st|rl)_/.test(n) || MODELS['g_' + n]);
  const [name, len] = pick(opts.length ? opts : GMOD_FB[type] || GMOD[type]);
  if (/^(ms|st)_/.test(name)) return meshyLook(propProto('g_' + name, len).g.clone(true), name, SKINKIND[type] || 'bld');
  if (PSPR[name]) return spriteProp(name, len);
  const p = propProto('g_' + name, len); const g = cloneDeep(p.g); if (ANIMS['models/ground/' + name + '.json']) g.userData.clips = 'models/ground/' + name + '.json';
  if (type === 'tank') g.traverse(o => { if (o.isMesh) o.material = camoMat(o.material.name, o.material) });
  // KayKit space-base pieces read sci-fi in their stock blues and whites: repaint them in military tones
  if (/^kk_|^ks_/.test(name)) milPaint(g);
  if (/^rl_/.test(name)) return realModel(g, type);
  return skinModel(g, SKINKIND[type] || 'bld');
}
// realistic structures keep their baked photo colours (one shared material per model); shipping containers get a
// paint colour per stack so a yard isn't one colour
const CONT = [0x9c4a32, 0x3f5f7a, 0x5c6b3c, 0xb08a3e, 0x8a8f94], CONTM = {};
function realModel(g, type) {
  skinModel(g, 'real');
  if (type === 'containers') { const c = pick(CONT); g.traverse(o => { if (!o.isMesh) return; const k = o.material.uuid + c; o.material = CONTM[k] || (CONTM[k] = (() => { const m = o.material.clone(); m.onBeforeCompile = o.material.onBeforeCompile; m.customProgramCacheKey = o.material.customProgramCacheKey; m.color.setHex(c).lerp(new THREE.Color(1, 1, 1), .35); return m })()) }) }
  return g;
}
// repainted materials are cached per stock material, so every copy of a model shares them (fewer draw calls, no build-up)
const MILC = {};
function milPaint(g) { const MIL = [new THREE.Color(0x6b6a55), new THREE.Color(0x7d7869), new THREE.Color(0x55574a)]; g.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; const nm = ms.map((m, i) => { const ck = m.uuid + ':' + (i % 3); if (MILC[ck]) return MILC[ck]; const c = MILC[ck] = m.clone(); if (c.color) { const hsl = {}; c.color.getHSL(hsl); c.color.lerp(MIL[i % 3], hsl.s > .25 ? .85 : .7) } if (c.emissive) c.emissive.multiplyScalar(.3); return c }); o.material = Array.isArray(o.material) ? nm : nm[0] }); return g }
// a tank's turret at the tank's own scale, ready to sit on a gun pit or a bunker roof
function tankTurret() { const tk = gmodel('tank'); tk.updateMatrixWorld(true); const tt = tk.getObjectByName('turret'); if (!tt) return null; const c = tt.clone(true), sc = V3(); tt.matrixWorld.decompose(V3(), new THREE.Quaternion(), sc); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.copy(sc); const w = new THREE.Group(); w.add(c); return w }
const SKINKIND = { tank: 'veh', truck: 'veh', mech: 'veh', walker: 'veh', containers: 'bld', generator: 'bld', chimney: 'bld', lander: 'bld', solar: 'pad', platform: 'bld', fuel: 'veh', bunker: 'bld', radar: 'bld', factory: 'bld', hangar: 'roof', depot: 'bld', silo: 'bld', wind: 'pad' };
const PAD = {};
// 0.17.0 new ground units
// tiny soldiers: one merged mesh coloured per vertex (one draw call each, no shadow), so a squad costs almost nothing
let SOLDIER = null;
function soldierProto() {
  if (SOLDIER) return SOLDIER; const p = propProto('g_soldier', 1.25, 'y'); p.g.updateMatrixWorld(true); const gs = [];
  p.g.traverse(o => { if (!o.isMesh) return; const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); q.applyMatrix4(o.matrixWorld);
    for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal') q.deleteAttribute(a);
    const c = (o.material.color || new THREE.Color(1, 1, 1)).clone(), n = q.attributes.position.count, cs = new Float32Array(n * 3); for (let i = 0; i < n; i++) { cs[i * 3] = c.r; cs[i * 3 + 1] = c.g; cs[i * 3 + 2] = c.b }
    q.setAttribute('color', new THREE.BufferAttribute(cs, 3)); gs.push(q) });
  return SOLDIER = { geo: mergeGeometries(gs), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: .05 }) };
}
// battle train: armoured cars in the ground's camouflage; gun cars carry a tank turret on the roof
function laserTurret(k, w) { const M0 = MODELS[k]; if (!M0) return null; const q = M0.clone(true); const bb = new THREE.Box3().setFromObject(q), sz = bb.getSize(V3()), c = bb.getCenter(V3()), s = w / M.max(sz.x, sz.z);
  q.scale.setScalar(s); q.position.set(-c.x * s, -bb.min.y * s, -c.z * s); skinModel(q, 'veh'); const t = new THREE.Group(); t.add(q); return t }
const TRAINP = { Outside: 0x4b5038, Top: 0x34372b, Windows: 0x15191c, Black: 0x111214 };
function trainCar(type) {
  const g = new THREE.Group(), P0 = propProto('g_train', 7.6), body = P0.g.clone(true), h = P0.s.y;
  body.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
    const nm = ms.map(m => { const c = m.clone(); const k = Object.keys(TRAINP).find(n => (m.name || '').startsWith(n)); c.color = new THREE.Color(k ? TRAINP[k] : 0x4b5038); if (W.biome === 'desert' && k === 'Outside') c.color.setHex(0x8a7650); if (W.biome === 'arctic' && k === 'Outside') c.color.setHex(0x9aa3a8); return c });
    o.material = Array.isArray(o.material) ? nm : nm[0] });
  skinModel(body, 'veh'); g.add(body); let top = null;
  if (type === 'gcar') { top = laserTurret('turret_Laser_Doble', 2.1); if (top) { top.position.y = h - .05; g.add(top) } }
  else { const q = laserTurret('turret_Laser_Quad', 1.8); if (q) { q.position.set(0, h - .05, 2.2); g.add(q) } }
  return { g, top };
}
// rail lines: a strip of track laid across the whole field, following the ground; scrolls with the world
const RAILS = [];
function layRail(tz) {
  const X = FIELD.vw / FIELD.k / 2 + 3, nx = 40, geo = new THREE.PlaneGeometry(X * 2, 2.6, nx, 1).rotateX(-PI / 2), pa = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pa.count; i++) { pa.setY(i, M.max(.35, groundY(pa.getX(i), tz - pa.getZ(i))) + .06); uv.setXY(i, uv.getY(i), uv.getX(i) * X * 2 / 2.6) }
  geo.computeVertexNormals();
  const t = TEX.p_Rails001; if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping } const tn = TEX.pn_Rails001;
  const m = new THREE.Mesh(geo, RAILS.mat || (RAILS.mat = new THREE.MeshStandardMaterial({ map: t || null, normalMap: tn || null, color: t ? 0xffffff : 0x4a443c, roughness: .9, metalness: .2 })));
  m.receiveShadow = true; m.position.z = W.s - tz; scene.add(m); RAILS.push({ m, tz }); return m;
}
function railTick() { for (let i = RAILS.length - 1; i >= 0; i--) { const r = RAILS[i]; r.m.position.z = W.s - r.tz; if (r.m.position.z > gZ(FIELD.hz) + 12) { scene.remove(r.m); r.m.geometry.dispose(); RAILS.splice(i, 1) } } }
function railClear() { for (const r of RAILS) { scene.remove(r.m); r.m.geometry.dispose() } RAILS.length = 0 }
function buildGround(type) {
  const g = new THREE.Group(); let top = null;
  if (type === 'loco' || type === 'gcar') { const c = trainCar(type); return { g: c.g, top: c.top } }
  if (type === 'soldier') { const P0 = soldierProto(), m = new THREE.Mesh(P0.geo, P0.mat); g.add(m); return { g, top: null } }
  if (type === 'cruiser') { const h = gmodelOf('destroyer', 17, 'ship'); g.add(h); const T = tankTurret(); if (T) { top = new THREE.Group(); const bb = new THREE.Box3().setFromObject(T), cc = bb.getCenter(V3()); T.position.sub(V3(cc.x, bb.min.y, cc.z)); top.add(T); top.scale.setScalar(1.5); top.position.set(0, 1.9, 3.2); g.add(top) } return { g, top } }
  if (type === 'aa' && MODELS.g_ms_sam_launcher && M.random() < .4) {
    // mobile SAM launcher (Meshy) parked in the open, instead of a gun pit
    g.add(meshyLook(propProto('g_ms_sam_launcher', 4.4).g.clone(true), 'ms_sam', 'veh')); g.rotation.y = rnd(TAU);
  } else if (type === 'aa' || type === 'quad') {
    // gun pit: a sunken concrete revetment with a tracked gun turret in it (the tank models' turrets, re-used)
    const R = type === 'aa' ? 1.9 : 2.4, wall = new THREE.LatheGeometry([new THREE.Vector2(R * .7, 0), new THREE.Vector2(R, 0), new THREE.Vector2(R * .92, .75), new THREE.Vector2(R * .78, .75), new THREE.Vector2(R * .74, .1)], 14);
    const pit = new THREE.Mesh(wall, new THREE.MeshStandardMaterial({ color: 0x8b8478, roughness: .95 })), floor = new THREE.Mesh(new THREE.CircleGeometry(R * .75, 14).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: 0x4e4a40, roughness: 1 }));
    floor.position.y = .1; pit.castShadow = true; pit.receiveShadow = floor.receiveShadow = true; g.add(skinModel(pit, 'pad'), floor);
    const tt = tankTurret();
    if (tt) { top = new THREE.Group(); const c = tt; const b = new THREE.Box3().setFromObject(c), ctr = b.getCenter(V3()); c.position.sub(V3(ctr.x, b.min.y, ctr.z)); top.add(c); top.scale.setScalar(type === 'aa' ? 1.1 : 1.4); top.position.y = .2; top.traverse(o => { if (o.isMesh) o.castShadow = true }); g.add(top) }
  } else if (type === 'boat' || type === 'gunboat' || type === 'cargo') {
    const [k, len] = type === 'boat' ? ['boat_speed', 3.6] : type === 'gunboat' ? (MODELS.g_ms_patrol_boat ? ['g_ms_patrol_boat', 5.4] : ['boat_tug', 5]) : ['ship_cargo', 10];
    if (k === 'g_ms_patrol_boat') { const pb = meshyLook(propProto(k, len).g.clone(true), 'ms_boat', 'veh'); pb.rotation.y = MS_BOW; g.add(pb) } else g.add(PSPR[k] ? spriteProp(k, len, .7) : skinModel(propProto(k, len).g.clone(true), 'ship'));
  }
  else {
    const m = gmodel(type); g.add(m);
    if (type === 'tank') top = m.getObjectByName('turret');
    if (type === 'radar') top = m;
    if (type === 'bunker') { const tt = tankTurret(); top = new THREE.Group(); if (tt) { const c = tt, bb = new THREE.Box3().setFromObject(c), cc = bb.getCenter(V3()); c.position.sub(V3(cc.x, bb.min.y, cc.z)); top.add(c) } top.traverse(o => { if (o.isMesh) o.castShadow = true }); const b = new THREE.Box3().setFromObject(m); top.position.y = b.max.y - .1; g.add(top) }
    if (type === 'mammoth' || type === 'stealth') m.rotation.y = PI; // Sketchfab tanks face the other way
    if (type === 'walker') top = m;
    if (!['tank', 'truck', 'mech', 'walker', 'mammoth', 'stealth', 'soldier'].includes(type)) g.rotation.y = rint(0, 3) * PI / 2;
  }
  return { g, top };
}
// ================= player =================
const P = { m: null, x: 0, z: 18, vx: 0, vz: 0, hp: 100, hpMax: 100, sh: 60, shMax: 60, shT: 0, roll: 0, rollCd: 0, rollMax: 3, rollDir: 0, od: 0, odT: 0, bombs: 3, bombMax: 3, alive: true, inv: 0, fireT: 0, secT: 0, supT: 0, drones: [], barrier: 0, barT: 0, pow: 0, st: null, bank: 0, flashT: 0, mats: null };
function calcStats() { return metaStats(calcStats0()) }
function calcStats0() {
  const j = JETS[S.jet], up = S.jets[S.jet] || { a: 0, s: 0, e: 0, r: 0 };
  const lvOf = k => S.arms[k] || 0;
  return {
    hp: j.hp * (1 + .15 * up.a) * (1 + .08 * perk('hull')), sh: j.sh * (1 + .18 * up.s), shRate: (7 + up.s * 2.2) * (1 + .2 * perk('rech')),
    spd: 30 * j.spd * (1 + .06 * up.e) * (1 + .05 * perk('aft')), rof: (1 + .06 * up.r) * (1 + .06 * perk('rof')),
    // guns hit softer (Jacob, Dec 9): enemies take longer to bring down, so fights last and the fire looks busier
    pdmg: .85 * (j.priK || 1) * (1 + .06 * perk('dmg')), sdmg: .75 * (j.secK || 1) * (1 + .15 * perk('war')), crit: perk('crit') ? .12 : 0,
    roll: 4 * (j.rollK || 1) * (1 - .12 * perk('eva')), odK: (j.odK || 1), graze: perk('graze'), ghost: perk('ghost'),
    cr: (1 + .08 * perk('salv')) * (S.eq.u === 'magnet' ? 1.1 + .02 * lvOf('magnet') : 1),
    bombs: j.bombs + perk('pay'),
    p: S.eq.p, pl: lvOf(S.eq.p), s: S.eq.s, sl: S.eq.s ? lvOf(S.eq.s) : 0, u: S.eq.u, ul: S.eq.u ? lvOf(S.eq.u) : 0,
  };
}
function jetMesh(key) { const j = JETS[key]; return j.spr && J3[j.spr] ? jet3D(j.spr, j.len) : shipMesh(j.model, j.len, j.tex) }
function spawnPlayer() {
  if (P.m) scene.remove(P.m);
  P.st = calcStats(); const st = P.st;
  P.pcol = null; G.wave = null; G.waveCd = 0; dropWingmen(); P.aegis = 0; G.dry = 0; G.hitsTaken = 0; P.m = new THREE.Group(); const body = shipBuild(S.jet, kitOf(S.jet)); body.rotation.y = PI; P.m.add(body); P.body = body; scene.add(P.m);
  P.mats = []; body.traverse(o => { if (o.isMesh && !o.userData.noFlash) P.mats.push([o, o.material]) });
  P.x = 0; P.z = FIELD.hz * .55; P.tx = P.x; P.tz = P.z; P.vx = P.vz = 0; P.hpMax = P.hp = st.hp; P.shMax = P.sh = st.sh; P.shT = 0; P.roll = 0; P.rollCd = 0; P.rollMax = st.roll; P.od = 0; P.odT = 0; P.odCue = 0;
  P.bombMax = st.bombs; P.bombs = 1; P.nova = 30; P.novaFull = 0; P.alive = true; P.inv = 1.5; P.fireT = P.secT = 0; P.pow = 0; P.lowHp = false; document.body.classList.remove('lowhp'); P.pup = 0; P.sc = 1; P.pulse = 0; P.barrier = 0; P.barT = 3; P.bank = 0; P.flashT = 0;
  for (const d of P.drones) scene.remove(d.m); P.drones = [];
  if (st.u === 'drones') for (const s of [-1, 1]) { const m = J3.t38 ? jet3D('t38', 2.3) : shipMesh('Dispatcher', 1.9, 'dispatcher_purple'); m.rotation.y = PI; scene.add(m); P.drones.push({ m, s, x: P.x + s * 3, z: P.z + 1.5, t: 0 }) }
  P.m.position.set(P.x, AIR, P.z);
}
function playerFlash(on) { } // 0.13.0: no white flash; the red edge glow and shake show the hit

// ================= shots =================
// player fire: gold tracers (Sky Force / Raptor cannon streams), violet-white beams, plasma bolts; never pink or cyan
const PCOL = { round: [1, .85, .6], vulcan: [1, .82, .48], laser: [.7, .85, 1], scatter: [1, .7, .35], plasma: [.55, .8, 1], drone: [1, .82, .48], rocket: [1, .85, .55], homing: [1, .9, .65] };
const PVIS = { pulse: [0, 1.25, .12], round: [0, .8, .11], vulcan: [0, 1.25, .1], laser: [3, 1.1, .22], scatter: [0, 1, .16], plasma: [1, .8, .55], drone: [0, 1.25, .08], rocket: [2, .55, .5], homing: [2, .5, .5] }; // [bullet cell, length k, width]; missiles are 3D, see MISS
function pShot(x, z, ang, spd, dmg, o = {}) {
  const c = o.col || PCOL[o.w] || PCOL.vulcan, s = o.s || 1;
  const vx = M.sin(ang) * spd, vz = -M.cos(ang) * spd;
  const v = PVIS[o.w] || PVIS.vulcan, hd = !o.w || o.w === 'vulcan' || o.w === 'round' || o.w === 'drone' || o.w === 'pulse';
  return PSH.add({ hd, x, y: AIR + .3, z, vx, vz, rot: M.atan2(vx, -vz), life: o.life || 1.4, s0: (o.len || 1.6) * s * v[1], s1: (o.len1 || o.len || 1.6) * s * v[1], sx: v[2] * (o.wk || 1), hv: o.hv || 0, seed: M.random() * 100, f0: o.kind === 'bomb' ? 0 : v[0], r: c[0], g: c[1], b: c[2], a0: o.w === 'round' ? .4 : .85, a1: o.w === 'round' ? .4 : .85, dmg, pierce: o.pierce || 0, splash: o.splash || 0, sdmg: o.sdmg || 0, hr: o.hr || .7, kind: o.kind || 'gun', hit: null, tgt: null, turn: o.turn || 0, acc: o.acc || 0, bomb: o.bomb || 0, fast: o.fast || 0, w: o.w, bounced: 0 });
}
// alien pulse rifle (think the pulse rifles in Aliens): crazy-fast energy rounds in the ship's engine colour,
// star-shaped muzzle flashes and a hard electric chatter
function alienCol() { const h = lookCol('glow', lookOf(S.jet).glow, lookOf(S.jet)), c = new THREE.Color(h); return [M.min(1, c.r * .85 + .15), M.min(1, c.g * .85 + .15), M.min(1, c.b * .85 + .15)] }
function pulseFlash(x, y, z, c, hv) {
  // barrel end: a forked tongue of plasma thrown forward, a hard glint, and a small arc that jumps sideways off the gun
  const k = hv ? 1.5 : 1;
  FXA.add({ x, y, z: z - .5 * k, life: .05, s0: 2.1 * k, s1: 2.9 * k, sx: .6, f0: pick(PX.muzzle), rot: rnd(-.12, .12), r: c[0], g: c[1], b: c[2], a0: 1, a1: .2 });
  FXA.add({ x, y: y + .02, z: z - .1, life: .045, s0: 1.9 * k, s1: .8, f0: PX.flare, rot: rnd(TAU), r: 1, g: 1, b: 1, a0: 1, a1: 0 });
  if (M.random() < .4) FXA.add({ x: x + rnd(-.5, .5), y, z: z - .2, life: .06, s0: rnd(1.2, 2), s1: rnd(1.6, 2.4), f0: pick(PX.spark), rot: rnd(TAU), r: c[0], g: c[1], b: c[2], a0: .9, a1: 0 });
  // an overcharged round kicks a shock ring off the nose and leaves a streak of light down its lane
  if (hv) { if (M.random() < .2) FXA.add({ x, y, z: z - 1.4, life: .1, s0: .8, s1: 2.6, sx: 1.6, f0: PX.ring, r: c[0], g: c[1], b: c[2], a0: .35, a1: 0 });
    FXA.add({ x, y, z: z - 9, life: .12, s0: 18, s1: 22, sx: .035, f0: PX.streak, r: c[0], g: c[1], b: c[2], a0: .5, a1: 0 }) }
}
// a pulse round landing: a splash of the ship's own colour, so hits read as alien energy and not as cannon shells
function pulseHit(x, z, p, hv) {
  const k = hv ? 1.5 : 1, c = [p.r, p.g, p.b];
  FXA.add({ x, y: AIR + .7, z, life: .09, s0: 2.2 * k, s1: 3.4 * k, f0: PX.flare, rot: rnd(TAU), r: 1, g: 1, b: 1, a0: 1, a1: 0 });
  FXA.add({ x, y: AIR + .7, z, life: .14, s0: .8, s1: 3.6 * k, f0: PX.ring, r: c[0], g: c[1], b: c[2], a0: .85, a1: 0 });
  for (let i = 0; i < 2 + (hv ? 2 : 0); i++) { const a = rnd(TAU), v = rnd(10, 24); FXA.add({ x, y: AIR + .7, z, vx: M.sin(a) * v, vz: -M.cos(a) * v, rot: a, life: rnd(.1, .22), s0: rnd(1.2, 2), s1: .2, sx: .16, f0: PX.streak, r: c[0], g: c[1], b: c[2], a0: 1, a1: 0, drag: 6 }) }
}
// Hitscan (0.9.6): march the ray once, take the first thing it meets (enemy, boss part, enemy missile), hit it now.
// The tracer is one thin streak from the muzzle to the hit, alive for 3 frames, its tail sliding to the head.
const HSP = { dmg: 0, kind: 'gun', fast: 1, w: 'pulse', hv: 0, r: 1, g: 1, b: 1, hr: .5, x: 0, z: 0, dead: false, pierce: 0, splash: 0 };
function hitscan(x, z, ang, dmg, hv, c) {
  const dx = M.sin(ang), dz = -M.cos(ang), top = -FIELD.hz - 2; let L = (z - top) / M.max(.2, -dz), best = null, kind = 0;
  const over = P.lock && P.lock.air; // rounds converging on an aircraft fly over the rooftops; with no air lock they chew into buildings
  for (const e of ENEMIES) { if (!e.alive || e.dis || e.sz < -FIELD.hz + 2.5 || over && e.bld) continue; const ex = e.sx - x, ez = e.sz - z, t = ex * dx + ez * dz; if (t < 0 || t > L) continue; const qx = ex - dx * t, qz = ez - dz * t, r = e.r + .55; if (qx * qx + qz * qz < r * r) { L = t; best = e; kind = 1 } }
  for (const m of EMIS) { if (m.dead) continue; const ex = m.x - x, ez = m.z - z, t = ex * dx + ez * dz; if (t < 0 || t > L) continue; const qx = ex - dx * t, qz = ez - dz * t; if (qx * qx + qz * qz < 1.4) { L = t; best = m; kind = 2 } }
  HSP.dmg = dmg; HSP.hv = hv; HSP.r = c[0]; HSP.g = c[1]; HSP.b = c[2]; HSP.dead = false;
  if (G.boss && !G.boss.dead) for (let t = 2; t < L; t += 1.2) { HSP.x = x + dx * t; HSP.z = z + dz * t; bossShotTest(HSP); if (HSP.dead) { L = t; kind = 3; break } }
  const hx = x + dx * L, hz = z + dz * L;
  if (kind === 1) { hitEnemy(best, dmg, hx, hz, true); G.hits++; metaHit(best, HSP); pulseHit(hx, hz, HSP, hv); armourHit(hx, hz, HSP, best) }
  else if (kind === 2) { best.dead = true; boom(best.x, AIR + .6, best.z, .5); G.score += 50 }
  else if (kind === 3) pulseHit(hx, hz, HSP, hv);
  // the tracer: a hot white core and a thin coloured sheath, drawn as long sprites between the muzzle and the hit
  const mx = (x + hx) / 2, mz = (z + hz) / 2, rot = ang, w = hv ? 1.5 : 1, sl = L * .42;
  TRCR.add({ x: mx, y: AIR + .5, z: mz, vx: dx * sl / .07, vz: dz * sl / .07, life: .07, s0: L, s1: L * .15, sx: .5 * w / L, f0: 0, rot, r: c[0], g: c[1], b: c[2], a0: 1, a1: .5 });
  FXA.add({ must: 1, x: mx, y: AIR + .45, z: mz, vx: dx * sl / .07, vz: dz * sl / .07, life: .07, s0: L, s1: L * .15, sx: 1.6 * w / L, f0: PX.soft, rot, r: c[0], g: c[1], b: c[2], a0: .4, a1: 0 });
}
// rounds biting into armour (Major Invasion's impact recipe): hot sparks thrown back toward the gun, dark plating chips
// tumbling away, a puff of smoke, a metal clank now and then, and the lock bracket blinks white so every hit registers
function armourHit(x, z, p, e) {
  const n = FXK > .7 ? 3 : 2;
  for (let i = 0; i < n; i++) { const a = rnd(-1.1, 1.1) + (p.vz > 0 ? 0 : PI), v = rnd(14, 30); FXA.add({ x, y: AIR + .8, z, vx: M.sin(a) * v, vz: -M.cos(a) * v, rot: a, life: rnd(.08, .18), s0: rnd(.9, 1.5), s1: .15, sx: .12, f0: PX.streak, r: 1, g: rnd(.7, .85), b: .4, a0: 1, a1: 0, drag: 5 }) }
  if (M.random() < .35 * FXK) { const a = rnd(TAU), v = rnd(5, 11); SOFT.add({ x, y: AIR + .6, z, vx: M.sin(a) * v, vz: M.cos(a) * v, life: rnd(.4, .7), s0: rnd(.25, .45), s1: .2, f0: pick(PX.dirt), rot: rnd(TAU), vr: rnd(-14, 14), r: .16, g: .15, b: .14, a0: 1, a1: 0, drag: 3 }) }
  if (M.random() < .25 * FXK) SOFT.add({ x, y: AIR + .5, z, vz: W.spd * .3, life: .6, s0: .6, s1: 1.8, f0: pick(PX.smoke), rot: rnd(TAU), r: .45, g: .44, b: .42, a0: .35, a1: 0 });
  sfx('thud', e.r > 2.3 ? .16 : .1, rnd(.8, 1), .13); // 0.9.8: a dull recorded impact (the pitched-up iron hit rang like a bell: Jacob's "ting ting")
  if (e === P.lock) P.lockHit = .06;
}
// ---- auto lock-on: a narrow window straight ahead. The nearest target inside it gets a bracket and every barrel
// toes in on it, so the fire converges into one focused stream. Outside the window the guns fire straight.
const LOCK = { win: .26, keep: .34, max: .3, win2: .62, max2: .62 }; // 0.9.7: wider assist so what's roughly ahead gets hit (Sky Force-style forgiveness)
function lockList() { const a = []; for (const e of ENEMIES) if (e.alive && !e.dis && !e.bld) a.push(e); const B = G.boss; if (B) { for (const pt of B.parts || []) if (pt.alive && pt.on !== false && pt.sx !== undefined) a.push(pt); if (B.core && B.core.alive && B.core.on !== false && B.core.sx !== undefined) a.push(B.core) } return a }
function lockScan(dt) {
  if (S.set.lock === 0) { P.lock = P.lock2 = null; return }
  const x = P.x, z = P.z - 1.8, top = -FIELD.hz + 3; let best = null, bs = 1e9;
  for (const e of lockList()) {
    const dx = e.sx - x, dz = z - e.sz; if (dz < 3 || e.sz < top) continue;
    const an = M.abs(M.atan2(dx, dz)), lim = e === P.lock ? LOCK.keep : LOCK.win; if (an > lim + (e.r || 1) / dz * .5) continue;
    const sc = dz * (1 + an * 6) - (e === P.lock ? 6 : 0); if (sc < bs) { bs = sc; best = e }
  }
  if (best !== P.lock) { P.lock = best; P.lockT = 0; if (best && G.t - (P.lockS || 0) > .35) { P.lockS = G.t; sfx('click', .12, 1.1) } }
  // Twin lock (Jacob: "as they get more powerful, they gain the ability to target 2 enemies at once"): a main gun at
  // level 3+ (Pulse Cannon, Pulse Laser, Plasma Lance) also locks the next target in a wider window; the barrels on
  // its side of the ship turn onto it, so the fire splits into two streams
  let b2 = null;
  if (best && P.st && P.st.pl >= 3 && P.st.p !== 'scatter') { let s2 = 1e9;
    for (const e of lockList()) { if (e === best) continue; const dx = e.sx - x, dz = z - e.sz; if (dz < 3 || e.sz < top) continue;
      const an = M.abs(M.atan2(dx, dz)); if (an > LOCK.win2 + (e.r || 1) / dz * .5) continue;
      const sc = dz * (1 + an * 3) - (e === P.lock2 ? 6 : 0); if (sc < s2) { s2 = sc; b2 = e } } }
  if (b2 !== P.lock2) { P.lock2 = b2; P.lock2T = 0 }
  if (b2) { P.lock2T += dt; const c = P.pcol || (P.pcol = alienCol()), k = M.min(1, P.lock2T / .12), R = ((b2.r || 1.2) + .7) * (1.9 - .9 * ease(k)), rot = -G.t * 1.8;
    for (let i = 0; i < 4; i++) { const a = rot + i * PI / 2 + PI / 4; FXA.once({ x: b2.sx + M.cos(a) * R, y: AIR + .4, z: b2.sz + M.sin(a) * R, s: 2, sx: .26, f: PX.streak, rot: a + PI / 2, r: c[0], g: c[1], b: c[2], a: .55 + .3 * k }) } }
  if (!best) return; P.lockT += dt;
  // bracket: four corner ticks that snap in, in the ship's colour
  P.lockHit = M.max(0, (P.lockHit || 0) - dt); const c = P.lockHit > 0 ? [1, 1, 1] : P.pcol || (P.pcol = alienCol()), k = M.min(1, P.lockT / .12), R = ((best.r || 1.2) + .9) * (1.9 - .9 * ease(k)), rot = G.t * 1.4;
  for (let i = 0; i < 4; i++) { const a = rot + i * PI / 2; FXA.once({ x: best.sx + M.cos(a) * R, y: AIR + .4, z: best.sz + M.sin(a) * R, s: 2.4, sx: .3, f: PX.streak, rot: a + PI / 2, r: c[0], g: c[1], b: c[2], a: .7 + .3 * k }) }
  FXA.once({ x: best.sx, y: AIR + .35, z: best.sz, s: R * 2.5, f: PX.ring, r: c[0], g: c[1], b: c[2], a: .22 + .2 * k });
}
function lockAim(ox, z) { let e = P.lock; if (!e || !e.alive) return 0;
  // twin lock: barrels left of centre take whichever target is further left, right ones the other; the centre barrel keeps the main lock
  const e2 = P.lock2, two = e2 && e2.alive && M.abs(ox - P.x) > .05; let mx = LOCK.max;
  if (two) { const L2 = e2.sx < e.sx; if ((ox < P.x) === L2) { e = e2; mx = LOCK.max2 } }
  const dz = z - e.sz; if (dz < 2) return 0; return clamp(M.atan2(e.sx - ox, dz), -mx, mx) }
function fireWeapons(dt) {
  const st = P.st, od = P.odT > 0 && (P.dsp === 'over' || !P.dsp), pw = P.pow > 0 || G.brkT > 0, rofK = st.rof * (od ? 2 : 1) * (pw ? 1.35 : 1), dK = st.pdmg * (od ? 1.3 : 1) * (pw ? 1.5 : 1);
  const L = M.min(6, st.pl + (P.pup || 0) + (P.pow > 0 ? 1 : 0)), x = P.x, z = P.z - 1.8;
  P.fireT -= dt;
  if (P.fireT <= 0) {
    let snd = 'laser';
    if (st.p === 'vulcan') {
      // high-velocity cannon: long thin tracer streaks at about twice the old speed, barrels firing in turn so the
      // fire reads as solid streams, not rows of dots. Same damage per second as before.
      P.fireT += .0425 / rofK; snd = 'cannon';
      const lanes = [[[-.45, -.03], [.45, .03]], [[-.6, 0], [0, 0], [.6, 0]], [[-.4, 0], [.4, 0], [-1, -.02], [1, .02]], [[-.4, 0], [.4, 0], [0, 0], [-1.1, -.035], [1.1, .035]], [[-.4, 0], [.4, 0], [-1, -.02], [1, .02], [-1.4, -.06], [1.4, .06]], [[-.4, 0], [.4, 0], [0, 0], [-1, -.02], [1, .02], [-1.4, -.06], [1.4, .06]]][L - 1];
      P.rnd = (P.rnd || 0) + 1; const half = P.rnd % 2, pc = P.pcol || (P.pcol = alienCol());
      lanes.forEach(([ox, a], i) => { if (i % 2 !== half && lanes.length > 1) return;
        // every round is a little different, and every few an overcharged one goes out: the stream never looks stamped
        const hv = pw || (P.rnd + i * 3) % 7 === 0 ? 1 : 0;
        // spread bloom: sustained fire walks the stream open a little; the lock-on keeps it tight
        // 0.9.6, Major Invasion's gun: hitscan. The round lands the instant it's fired; what you see is a tracer flicking
        // from the barrel to whatever it hit, a muzzle flash and the impact. No projectile travels up the screen.
        const spr = .003 + (P.bloom || 0) * (P.lock ? .0008 : .0016);
        hitscan(x + ox, z - .6, (P.lock ? lockAim(x + ox, z) : a) + rnd(-spr, spr), 3.4 * dK, hv, pc);
        muzzle(x + ox * .6, AIR + .6, z - .9, 0, hv ? 1.15 : .8, M.min(1, pc[0] + .3), M.min(1, pc[1] + .3), M.min(1, pc[2] + .3)); if (hv) { sfx('hvshot', .2, rnd(1.15, 1.3), .12); camKick(.05) } });
      P.bloom = M.min(6, (P.bloom || 0) + .5); camKick(.018);
      snd = 'pulse'; P.recoil = .22;    } else if (st.p === 'laser') {
      P.fireT += .3 / rofK;
      const n = L >= 5 ? 3 : L >= 3 ? 2 : 1, w = .32 + L * .05;
      for (let i = 0; i < n; i++) pShot(x + (i - (n - 1) / 2) * .9, z, lockAim(x + (i - (n - 1) / 2) * .9, z), 90, (12 + L * 2.5) * dK, { w: 'laser', len: 4 + w * 2, f: SH.laser, pierce: 1 + M.floor(L / 2), hr: 1 });
    } else if (st.p === 'scatter') {
      P.fireT += .26 / rofK; snd = 'cannon';
      const n = 4 + L, spr = .5 + L * .05;
      for (let i = 0; i < n; i++) { const a = -spr / 2 + spr * i / (n - 1); pShot(x + a * 2, z, a + rnd(-.03, .03), rnd(48, 56), 4.4 * dK, { w: 'scatter', len: 1.3, f: pick(SH.sand), life: .7 }) }
    } else if (st.p === 'plasma') {
      P.fireT += .44 / rofK; snd = 'elaser';
      const n = L >= 5 ? 3 : L >= 3 ? 2 : 1;
      for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .12; pShot(x + a * 4, z, P.lock ? lockAim(x + a * 4, z) : a, 44, (16 + L * 3) * dK, { w: 'plasma', len: 2.4 + L * .15, f: SH.plasma, splash: 3 + L * .3, sdmg: (7 + L * 2) * dK, hr: 1.2 }) }
    }
    // recorded sound, layered like Major Invasion's rifle: an energy shot (two takes, alternating), with a hall tail now and then
    if (snd === 'pulse') { sfx(P.rnd % 2 ? 'pshot' : 'pshot2', .3, rnd(.95, 1.12), .03); if (P.rnd % 5 === 0) sfx('ptail', .22, rnd(.95, 1.05), .3) }
    else sfx(snd, snd === 'cannon' ? .3 : .38, st.p === 'scatter' ? .8 : 1, .05);
    if (st.p !== 'vulcan') { camKick(st.p === 'plasma' ? .08 : .05); P.recoil = .3; P.bloom = M.min(6, (P.bloom || 0) + 1.5) }
    if (st.p !== 'vulcan') for (const sx of [-.45, .45]) muzzle(x + sx, AIR + .5, z - .5, 0, 1.3, st.p === 'laser' || st.p === 'plasma' ? .5 : 1, st.p === 'laser' || st.p === 'plasma' ? .8 : .78, st.p === 'laser' || st.p === 'plasma' ? 1 : .4);
  }
  // secondary
  if (st.s) {
    P.secT -= dt;
    if (P.secT <= 0) {
      const sl = st.sl, sk = st.sdmg * (od ? 1.3 : 1);
      if (st.s === 'homing') { P.secT += (1.05 - sl * .08) / st.rof; const n = 2 + sl; for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1; pShot(x + side * 1.4, z + 1, side * (.5 + i * .12), 18, (12 + sl * 3) * sk, { w: 'homing', kind: 'mis', f: SH.mis[1], len: 1.8, life: 3, turn: 6 + sl * .6, acc: 46, hr: 1, col: alienCol() }) } sfx('missile', .25, 1.4, .1) }
      else if (st.s === 'rockets') { P.secT += (1 - sl * .07) / st.rof; arcCast(x, z, 3 + sl, (14 + sl * 4) * sk) }
      else if (st.s === 'bombs') { P.secT += (2.4 - sl * .15) / st.rof; P.lanceT = .75; P.lanceW = 2.4 + sl * .3; P.lanceD = (60 + sl * 18) * sk / 7; P.lanceTick = 0; sfx('laser', .5, .55); camKick(.12) }
    }
  }
  if (P.lanceT > 0) lanceTick(dt, x, z); else if (P.lance) P.lance.visible = false;
  // drones
  for (const d of P.drones) { d.t -= dt; if (d.t <= 0) { d.t = .28 / st.rof; pShot(d.x, d.z - 1, 0, 150, (2.4 + st.ul * .8) * st.pdmg, { w: 'drone', len: 2.8, f: SH.drone, life: .55, fast: 1 }) } }
}
// engine trails, from the Trail customisation. Laid down per distance flown and per time, in the ship's glow colour
const TRV = new THREE.Vector3();
function shipTrail(dt) {
  const tr = lookOf(S.jet).trail; if (tr === 'none' || !P.alive) return; const J = P.body.userData.jet; if (!J) return;
  const c = P.pcol || (P.pcol = alienCol()); P.trT = (P.trT || 0) + dt;
  for (const n of J.nozzles) { TRV.copy(n.p); TRV.z += .06; J.flames[0].parent.localToWorld(TRV); const x = TRV.x, z = TRV.z, y = AIR - .1;
    if (tr === 'ion') { FXA.add({ x, y, z, vz: 26, life: .32, s0: 2.4, s1: .4, sx: .1, f0: PX.soft, r: c[0], g: c[1], b: c[2], a0: .9, a1: 0 }) }
    else if (tr === 'comet') { FXA.add({ x: x + rnd(-.15, .15), y, z, vz: 18, vx: rnd(-1, 1), life: .5, s0: 1.8, s1: .2, f0: PX.soft, r: c[0], g: c[1], b: c[2], a0: .7, a1: 0 }); if (M.random() < .4) FXA.add({ x, y, z, vz: 22, life: .25, s0: 1, s1: .2, f0: PX.flare, rot: rnd(TAU), r: 1, g: 1, b: 1, a0: .9, a1: 0 }) }
    else if (tr === 'embers') { if (M.random() < dt * 40) FXA.add({ x: x + rnd(-.3, .3), y, z, vz: rnd(10, 18), vx: rnd(-3, 3), life: rnd(.4, .8), s0: rnd(.4, .8), s1: 0, f0: pick(PX.star), rot: rnd(TAU), vr: rnd(-6, 6), r: 1, g: rnd(.45, .7), b: .2, a0: 1, a1: 0, drag: 1.5 }) }
    else if (tr === 'prism') { const h = new THREE.Color().setHSL((P.trT * .6 + n.p.x) % 1, 1, .6); FXA.add({ x, y, z, vz: 24, life: .45, s0: 2.2, s1: .5, sx: .18, f0: PX.soft, r: h.r, g: h.g, b: h.b, a0: .9, a1: 0 }) }
  }
}
function updatePlayer(dt) {
  const st = P.st; if (!P.alive) return;
  // movement: finger delta (relative) or keys/stick
  // smooth flight: the finger moves a target, the jet glides after it (critically damped, a little weight, never snaps)
  if (P.tx === undefined) { P.tx = P.x; P.tz = P.z }
  // the stick runs on real time: slow motion (Nova Storm, Drive, boss kills) slows the world, never your hands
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
  if (IN.roll) { IN.roll = false; if (P.rollCd <= 0 && P.roll <= 0) { P.roll = .55; P.rollCd = P.rollMax; P.rollDir = M.abs(P.vx) > 2 ? M.sign(P.vx) : (P.x > 0 ? -1 : 1); sfx('uiswoosh', .5, 1.3); buzz(1); shockwave(P.x, AIR, P.z, 8, .5, .8, 1); camPunch(.18); rollBlast(st) } }
  if (P.roll > 0) { P.roll -= dt; // afterimages and wingtip streaks while rolling
    FXA.add({ x: P.x, y: AIR - .1, z: P.z, life: .22, s0: 3.6, s1: 2.6, f0: PX.soft, r: .35, g: .65, b: 1, a0: .55, a1: 0 });
    for (const s of [-1, 1]) FXA.add({ x: P.x + s * 2, y: AIR, z: P.z + .5, vz: 18, life: .25, s0: 1.6, s1: .4, sx: .12, rot: PI, f0: PX.soft, r: .7, g: .85, b: 1, a0: .8, a1: 0 }) }
  // Drive: speed lines rushing past
  if (P.odT > 0 && !S.set.rmo) for (let i = 0; i < 2; i++) FXA.add({ x: rnd(-FIELD.vw / 2, FIELD.vw / 2), y: AIR + 2, z: -FIELD.hz - 2, vz: 95, life: .7, s0: rnd(3, 6), s1: rnd(3, 6), sx: .05, rot: PI, f0: PX.soft, r: 1, g: .85, b: .55, a0: .45, a1: .2 });
  const spin = P.roll > 0 ? (1 - P.roll / .55) * TAU * P.rollDir : 0;
  P.m.position.set(P.x, AIR, P.z); P.body.rotation.z = -(P.bank + spin);
  // battle damage: smoke under half hull, fire and sparks under a quarter, a red pulse and alarm when it's bad
  { const hr = P.hp / P.hpMax, tx = P.x + rnd(-.4, .4), tz = P.z + 1.4;
    if (hr < .5 && M.random() < (hr < .25 ? .9 : .5)) SOFT.add({ x: tx, y: AIR - .1, z: tz, vz: 8 + rnd(3), vx: rnd(-1, 1), life: rnd(.6, 1.1), s0: .5, s1: 2.2, f0: pick(PX.smoke), rot: rnd(TAU), vr: rnd(-1, 1), r: .2, g: .19, b: .18, a0: hr < .25 ? .55 : .35, a1: 0, drag: 1 });
    if (hr < .25) { if (M.random() < .7) FXA.add({ x: tx, y: AIR, z: tz - .2, vz: 6, life: .22, s0: .9, s1: .3, f0: pick(PX.flame), rot: rnd(TAU), r: 1, g: .6, b: .25, a0: .9, a1: 0 }); if (M.random() < .06) sparks(tx, AIR, tz, 3, 10) }
    const low = hr < .25 && P.alive; if (low !== P.lowHp) { P.lowHp = low; if (low) chatter('hurt'); document.body.classList.toggle('lowhp', low) }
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
  if (P.odT > 0) { P.odT -= dt; if (P.odT <= 0) { P.od = 0; P.odCue = 0; MUS.duck(false); endPhantom() } }
  if (P.od >= 100 && P.odT <= 0 && !P.odCue) { P.odCue = 1; sfx('pickup', .5, 1.5); buzz(2) }
  if (IN.od) { IN.od = false; if (P.odT <= 0 && P.od < 100) driveNope(); if (P.od >= 100 && P.odT <= 0) { P.odT = 6; driveSpecial(); sfx('boost', .6); buzz(2); shockwave(P.x, AIR, P.z, 14, .8, .4, 1); shockwave(P.x, AIR, P.z, 26, 1, .75, .3); screenFlash(.3, '#ffd27a'); camPunch(.55); slowMo(.45, .3); sparks(P.x, AIR, P.z, 18, 26, 1, .8, .4) } }
  if (IN.bomb) { IN.bomb = false; if (G.tut === 3) tutBomb(); else if (!G.tut) { if (P.nova >= 100) megaBomb(); else novaNope() } } // tutorial: no bomb until the Hive shows it
  if (!G.tut) novaTick(dt)
  if (P.pow > 0) P.pow -= dt;
  // flight controls: surfaces follow the stick, burner lights up when pushing forward or in Drive
  const od = P.odT > 0, pz = (P.z - (P.pz ?? P.z)) / M.max(dt, 1e-3); P.pz = P.z;
  P.pitch = lerp(P.pitch || 0, clamp(-pz / 40, -.35, .35), M.min(1, dt * 8));
  P.body.rotation.x = -P.pitch * .5; P.recoil = M.max(0, (P.recoil || 0) - dt * 2); P.bloom = M.max(0, (P.bloom || 0) - dt * 4); P.body.position.z = P.recoil * (M.random() * .6 + .4); // cannon kick
  kitAnim(P.body.userData.jet, dt, P.firing); shipTrail(dt);
  animJet(P.body, dt, clamp(-P.vx / 25, -1, 1), clamp(-pz / 30, -1, 1), clamp(-P.vx / 40, -1, 1), od ? 1.6 : pz < -4 ? 1.25 : .75);
  jetVapour(P.body, P.x, AIR, P.z, M.max(0, M.abs(P.bank) - .35) * 2.2 + (od ? .5 : 0));
  if (od && M.random() < .5) FXA.add({ x: P.x + rnd(-1, 1), y: AIR, z: P.z + 1, vz: 16, life: .35, s0: 1.4, s1: .2, f0: 0, r: 1, g: .55, b: .25, a0: .5, a1: 0 });
  shadowOf(P.x, P.z, 3.2);
  // contrast halo: a soft dark pool right under your jet so it reads on snow, sand and bright cloud
  SOFT.once({ x: gX(P.x), y: .25, z: gZ(P.z + .2), s: 5.4 / FIELD.k, sx: .9, f: 0, r: 0, g: .02, b: .07, a: .36 });
  // drones follow in formation
  for (const d of P.drones) { d.x = lerp(d.x, P.x + d.s * 3.2, M.min(1, dt * 7)); d.z = lerp(d.z, P.z + 1.4, M.min(1, dt * 7)); d.m.position.set(d.x, AIR, d.z); d.m.rotation.z = -P.bank * .8; FXA.once({ x: d.x, y: AIR, z: d.z + .9, s: .9, f: 0, r: .6, g: 1, b: .6, a: .8 }) }
  // guns fire only while you're on the stick: finger or mouse held down, Z / J / Enter held, or a gamepad trigger (Sky Force-style)
  const firing = IN.drag || IN.fire || KEY.KeyZ || KEY.KeyJ || KEY.Enter || IN.gpFire;
  P.firing = firing; updateBuffs(dt);
  if (firing) fireWeapons(P.dsp === 'chrono' ? M.min(.05, G.rdt || dt) : dt); else { P.fireT = M.max(P.fireT - dt, 0); P.secT = M.max(P.secT - dt, 0) }
}
// air units' shadows on the ground, offset by the sun
function shadowOf(x, z, s) { if (sun.castShadow) return; const k = 1 / FIELD.k; SOFT.once({ x: gX(x + SUN_OFF.x * 3), y: .2, z: gZ(z + SUN_OFF.z * 3), s: s * 1.15, sx: .8, f: 0, r: 0, g: 0, b: 0, a: .38 }) }

function damagePlayer(d, x, z) {
  if (!P.alive || P.inv > 0 || P.roll > 0 || DBG.god || P.cloak) return false;
  if (S.set.arc) d *= .5; if (G.mod === 'glass') d *= 2;
  if (P.barrier > 0) { P.barrier--; shockwave(P.x, AIR, P.z, 7, .4, .8, 1); sfx('shield', .5, 1.3); if (P.barrier <= 0) P.barT = 11 - P.st.ul; return true }
  d *= ([0, .6, 1, 1.45][S.set.diff] || 1) * (1 - .3 * (G.help || 0)); // quiet helper (0.9.9)
  P.shT = 2.6;
  if (P.sh > 0) { const a = M.min(P.sh, d); P.sh -= a; d -= a; sfx('shield', .45); shockwave(P.x, AIR, P.z, 5, .3, .7, 1); shieldHit(P.sh <= 0); if (P.sh <= 0) sfx('alert', .3, 1.4) }
  P.hurtT = 3.5; // hull heals after a few seconds without a hit
  helpHit(d > 0);
  if (d > 0) { P.hp -= d; sfx('hull', .6); addTrauma(.35); buzz(2); hitVignette(); sparks(P.x, AIR, P.z, 8, 14) }
  P.flashing = true; P.flashT = .06; playerFlash(true);
  G.tookDmg = true; G.hitsTaken = (G.hitsTaken || 0) + 1; P.inv = .25;
  if (P.hp <= 0) killPlayer();
  return true;
}
function killPlayer() {
  P.lowHp = false; document.body.classList.remove('lowhp');
  P.alive = false; P.hp = 0; boom(P.x, AIR, P.z, 2); boom(P.x + 1, AIR, P.z - 1, 1.4); shockwave(P.x, AIR, P.z, 18); addTrauma(1); sfx('bigboom', .9); buzz(3);
  P.m.visible = false; for (const d of P.drones) d.m.visible = false; dropWingmen(); P.aegis = 0;
  G.failT = 2.2;
}
function clearShots(x, z, r, all) {
  let n = 0;
  for (const p of ESH.list) { if (all || (p.x - x) ** 2 + (p.z - z) ** 2 < r * r) { p.dead = true; n++; FXA.add({ x: p.x, y: AIR + 1, z: p.z, life: .3, s0: 1, s1: .1, f0: 4, r: 1, g: .9, b: .4, a0: 1, a1: 0 }) } }
  return n;
}
// Nova Storm, in four beats:
//  1. light is pulled into the ship;
//  2. a lance of light cracks the sky from the nose to the top of the screen;
//  3. an arrowhead of plasma tears off the lance and fans out to the full width as it surges forward, forks of lightning
//     leaping ahead of it to every target it is about to reach, pillars of light erupting along its lip, the ground
//     scorched and thrown up behind it, two aftershock crests rolling in its wake;
//  4. it breaks on the horizon.
// Everything it passes over is struck as the crest reaches it, so the destruction travels with the wave.
const MW = { CY: [.35, .9, 1], VI: [.75, .4, 1], WH: [1, 1, 1] };
function megaBomb() {
  if (!P.alive) return;
  if (G.wave || G.t < (G.waveCd || 0)) return; G.waveCd = G.t + .6;
  P.nova = 0; P.novaFull = 0;
  { const L = NOVA_LOOK[S.jet] || NOVA_LOOK.talon; MW.CY = L.c; MW.VI = L.v } // this ship's own colours
  const n = clearShots(0, 0, 0, true); G.score += n * 10;
  const x0 = P.x, z0 = P.z, Y = AIR + 1, { CY, VI, WH } = MW;
  const fx = (o, c) => FXA.add(Object.assign({ r: c[0], g: c[1], b: c[2] }, o));
  slowMo(.3, .5); camPunch(.6); sfx('shield', .8, .5); buzz(2);
  for (let i = 0; i < 46; i++) { const a = rnd(TAU), d = rnd(14, 34), v = d / .3;
    fx({ x: x0 + M.sin(a) * d, y: Y, z: z0 + M.cos(a) * d, vx: -M.sin(a) * v, vz: -M.cos(a) * v, life: .3, s0: rnd(2.5, 4.5), s1: .6, sx: .12, rot: M.atan2(-M.sin(a), M.cos(a)), f0: PX.soft, a0: .2, a1: 1 }, i % 2 ? CY : VI) }
  fx({ x: x0, y: Y, z: z0, life: .32, s0: 36, s1: 4, f0: pick(PX.ring2), a0: .2, a1: 1, vr: 5 }, VI);
  fx({ x: x0, y: Y, z: z0, life: .34, s0: 2, s1: 9, f0: PX.soft, a0: .6, a1: 1 }, CY);
  setTimeoutG(() => {
    if (!P.alive) return; const px = P.x, pz = P.z, top = -FIELD.hz - 6, len = pz - top;
    screenFlash(.6, '#e8fbff'); camPunch(1); addTrauma(1); sfx('mega', 1); sfx('nuke', .8, .8); sfx('elaser', .7, .45); buzz(3); slowMo(.42, 1.5);
    // the lance
    fx({ x: px, y: Y + .3, z: pz - len / 2, life: .3, s0: len * 2.4, s1: len * 2.4, sx: .012, f0: PX.soft, a0: 1, a1: 0 }, WH);
    fx({ x: px, y: Y + .2, z: pz - len / 2, life: .45, s0: len * 2.4, s1: len * 2.4, sx: .05, f0: PX.soft, a0: .9, a1: 0 }, CY);
    fx({ x: px, y: Y + .1, z: pz - len / 2, life: .7, s0: len * 2.4, s1: len * 2.6, sx: .14, f0: PX.soft, a0: .5, a1: 0 }, VI);
    for (let i = 0; i < 9; i++) fx({ x: px + rnd(-.8, .8), y: Y, z: pz - len * (i + .5) / 9, t: -i * .012, life: .2, s0: rnd(5, 8), s1: rnd(7, 10), f0: pick(PX.spark), rot: rnd(TAU), a0: 1, a1: 0 }, i % 2 ? CY : WH);
    // the break at the nose
    fx({ x: px, y: Y, z: pz, life: .35, s0: 8, s1: 60, f0: PX.soft, a0: .7, a1: 0 }, WH);
    fx({ x: px, y: Y, z: pz, life: .5, s0: 4, s1: 34, f0: PX.ring, a0: 1, a1: 0 }, CY);
    fx({ x: px, y: Y, z: pz, life: .7, s0: 6, s1: 46, f0: pick(PX.ring2), vr: 3, a0: .9, a1: 0 }, VI);
    P.tz = M.min(P.tz + 2.5, FIELD.hz - 2.2); // recoil
    const w = G.wave = { x0: px, z0: pz + 2, z: pz + 2, spd: 58, acc: 70, t: 0, d1: 0, d2: 0, punch: 0, snd: 0, rum: 0, hit: new Set(), hit2: new Set(), zap: new Set() };
    // anything already beside or behind the ship is caught by the break itself
    for (const e of ENEMIES) if (e.alive && e.sz > pz - 3 && onScreen(e)) { w.hit.add(e); waveStrike(w, e, e.sx, e.sz, e.boss); hitEnemy(e, e.boss ? 0 : 70, e.sx, e.sz, true) }
  }, .3);
}
// the crest is an arrowhead: it leads on the ship's column, sweeps back toward the edges, and ripples as it runs
function waveZ(w, x) { const d = M.abs(x - w.x0); return w.z + d * .24 + d * d * .009 + M.sin(x * .45 + w.t * 11) * .9 + M.sin(x * .17 - w.t * 6) * .7 }
function waveStrike(w, e, tx, tz, big) {
  const Y = AIR + 1, { CY, VI } = MW, k = big ? 1.6 : 1;
  FXA.add({ x: tx, y: Y, z: tz - 3 * k, life: .22, s0: 16 * k, s1: 22 * k, sx: .1, f0: PX.streak, r: 1, g: 1, b: 1, a0: 1, a1: 0 });
  FXA.add({ x: tx, y: Y, z: tz - 3 * k, life: .3, s0: 14 * k, s1: 20 * k, sx: .35, f0: PX.soft, r: CY[0], g: CY[1], b: CY[2], a0: .8, a1: 0 });
  FXA.add({ x: tx, y: Y, z: tz, life: .45, s0: 2, s1: 13 * k, f0: pick(PX.ring2), r: VI[0], g: VI[1], b: VI[2], a0: 1, a1: 0 });
  FXA.add({ x: tx, y: Y, z: tz, life: .16, s0: 7 * k, s1: 3, f0: PX.flare, rot: rnd(TAU), r: 1, g: 1, b: 1, a0: 1, a1: 0 });
  for (let i = 0; i < 3; i++) FXA.add({ x: tx + rnd(-1.5, 1.5), y: Y, z: tz + rnd(-1.5, 1.5), life: rnd(.1, .2), t: -i * .03, s0: rnd(3, 5) * k, s1: rnd(4, 6) * k, f0: pick(PX.spark), rot: rnd(TAU), r: CY[0], g: CY[1], b: CY[2], a0: 1, a1: 0 });
  // wreckage is carried forward on the wave
  for (let i = 0; i < 4; i++) FXA.add({ x: tx, y: Y, z: tz, vx: rnd(-9, 9), vz: -rnd(20, 46), life: rnd(.25, .5), s0: rnd(1.6, 3), s1: .3, sx: .16, rot: 0, f0: PX.streak, r: 1, g: .8, b: .5, a0: 1, a1: 0, drag: 2 });
  if (e) boom(e.air ? tx : e.x, e.air ? AIR : e.y + .5, e.air ? tz : e.z, 1.1, e.air ? 0 : 1);
  if (G.t - w.snd > .05) { w.snd = G.t; sfx('elaser', .28, rnd(.6, 1.1), .02); buzz(1) }
}
function waveCrest(w, off, k, x1, x2) {
  // one crest: white-hot lip, cyan body, violet skirt, built from heavily overlapped soft bars so it reads as a wall
  const { CY, VI } = MW, Y = AIR + 1, N = M.max(4, M.ceil((x2 - x1) / 1.4)), seg = (x2 - x1) / N, S6 = seg * 6.5, pulse = .85 + .15 * M.sin(w.t * 40 + off);
  for (let i = 0; i <= N; i++) {
    const x = x1 + i * seg, z = waveZ(w, x) + off, rot = M.atan2(waveZ(w, x + seg) - waveZ(w, x), seg) + PI / 2, ed = M.min(1, M.min(i, N - i) / 2 + .35);
    FXA.once({ x, y: Y + .2, z, s: S6, sx: .2, rot, f: PX.soft, r: 1, g: 1, b: 1, a: .8 * pulse * k * ed });
    FXA.once({ x, y: Y + .1, z: z + 1.3, s: S6, sx: .85, rot, f: PX.soft, r: CY[0], g: CY[1], b: CY[2], a: .5 * k * ed });
    if (k < 1) continue;
    FXA.once({ x, y: Y, z: z + 4.5, s: S6 * 1.2, sx: 2.2, rot, f: PX.soft, r: VI[0], g: VI[1], b: VI[2], a: .26 * ed });
    // tongues of plasma leaping off the lip, a different tongue every frame
    const fl = PX.flame[(i * 5 + ((w.t * 22) | 0)) % PX.flame.length], h = 4.5 + 2.5 * M.sin(w.t * 26 + i * 1.9);
    FXA.once({ x: x + M.sin(w.t * 17 + i) * .4, y: Y + .25, z: z - h * .32, s: h, sx: .8, rot: rot - PI / 2, f: fl, r: i % 3 ? CY[0] : 1, g: i % 3 ? CY[1] : 1, b: 1, a: .85 * ed });
    if (i % 3 === 0) FXA.once({ x, y: Y + .3, z: z - .2, s: 2.6 + 1.4 * M.sin(w.t * 30 + i), f: PX.flare, rot: w.t * 8 + i, r: 1, g: 1, b: 1, a: .9 });
  }
}
function updateWave(dt) {
  const w = G.wave; if (!w) return;
  const { CY, VI, WH } = MW, Y = AIR + 1, hw = FIELD.vw / 2 + 4, zPrev = w.z;
  w.t += dt; w.spd += w.acc * dt; w.z -= w.spd * (1 + .3 * M.sin(w.t * 13)) * dt; // it surges
  const dist = w.z0 - w.z, half = M.min(hw * 2, 3 + dist * 1.25), x1 = M.max(-hw, w.x0 - half), x2 = M.min(hw, w.x0 + half), inW = x => x > x1 - 1 && x < x2 + 1;
  waveCrest(w, 0, 1, x1, x2);
  if (dist > 10) waveCrest(w, 9, .5, x1, x2);
  if (dist > 19) waveCrest(w, 18, .3, x1, x2);
  // the spearhead on the ship's column
  { const z = waveZ(w, w.x0); FXA.once({ x: w.x0, y: Y + .4, z: z - 1, s: 8 + 2 * M.sin(w.t * 35), f: PX.flare, rot: w.t * 5, r: 1, g: 1, b: 1, a: 1 });
    FXA.once({ x: w.x0, y: Y + .3, z: z - 5, s: 14, sx: .12, f: PX.streak, r: 1, g: 1, b: 1, a: .9 }); FXA.once({ x: w.x0, y: Y + .3, z: z - 1, s: 12, f: PX.soft, r: CY[0], g: CY[1], b: CY[2], a: .6 }) }
  // what it throws off, laid down per unit of ground covered so slow motion never thins it out
  const rx = () => rnd(x1, x2);
  w.d1 += zPrev - w.z;
  while (w.d1 > 1) { w.d1 -= 1;
    { const x = rx(), z = waveZ(w, x); FXA.add({ x, y: Y, z: z - 1, vz: -w.spd * rnd(.5, .9), vx: rnd(-6, 6), life: rnd(.12, .25), s0: rnd(3, 6), s1: 1, sx: .1, f0: PX.streak, r: 1, g: 1, b: 1, a0: 1, a1: 0, drag: 3 }) }
    { const x = rx(), c = M.random() < .5 ? CY : VI; FXA.add({ x, y: Y + .2, z: waveZ(w, x) + rnd(0, 2), life: rnd(.08, .16), s0: rnd(4, 7), s1: rnd(5, 8), f0: pick(PX.spark), rot: rnd(TAU), r: c[0], g: c[1], b: c[2], a0: 1, a1: 0 }) }
    { const x = rx(), c = M.random() < .5 ? CY : VI; FXA.add({ x, y: Y - .2, z: waveZ(w, x) + rnd(3, 7), vz: -w.spd * .18, life: rnd(.5, .9), s0: rnd(12, 18), s1: rnd(20, 28), f0: PX.soft, r: c[0], g: c[1], b: c[2], a0: .2, a1: 0, drag: 1.5 }) }
    if (M.random() < .5) { const x = rx(); FXA.add({ x, y: Y, z: waveZ(w, x) + rnd(1, 6), vx: rnd(-2, 2), vz: rnd(-8, -2), life: rnd(.7, 1.5), s0: rnd(.7, 1.5), s1: 0, f0: pick(PX.star), rot: rnd(TAU), vr: rnd(-3, 3), r: CY[0], g: CY[1], b: CY[2], a0: 1, a1: 0 }) }
    // the ground under it: a scorch line, smoke, and dirt thrown forward
    { const x = rx(), z = waveZ(w, x) + 2; SOFT.add({ x: gX(x), y: .3, z: gZ(z), life: 5, s0: rnd(4, 7), s1: rnd(4, 7), f0: pick(PX.scorch), rot: rnd(TAU), r: .05, g: .05, b: .07, a0: .55, a1: 0, gs: 1 });
      SOFT.add({ x: gX(x), y: .5, z: gZ(z), vz: -rnd(6, 14), vx: rnd(-3, 3), life: rnd(.4, .8), s0: rnd(.5, 1), s1: .2, f0: pick(PX.dirt), rot: rnd(TAU), vr: rnd(-10, 10), r: .16, g: .14, b: .12, a0: 1, a1: 0, drag: 2, gs: 1 });
      if (M.random() < .4) SOFT.add({ x: gX(x), y: .4, z: gZ(z + 2), life: rnd(.8, 1.4), s0: 3, s1: 9, f0: pick(PX.smoke), rot: rnd(TAU), vr: rnd(-1, 1), r: .55, g: .62, b: .7, a0: .3, a1: 0, gs: 1 }) }
  }
  // pillars of light erupting along the lip
  w.d2 += zPrev - w.z;
  while (w.d2 > 2.2) { w.d2 -= 2.2; const x = rx(), z = waveZ(w, x), h = rnd(14, 30), c = M.random() < .5 ? CY : WH;
    FXA.add({ x, y: Y + .3, z: z - h * .35, vz: -w.spd * .7, life: rnd(.16, .28), s0: h, s1: h * 1.4, sx: .05, f0: PX.streak, r: c[0], g: c[1], b: c[2], a0: 1, a1: 0 });
    FXA.add({ x, y: Y + .3, z, vz: -w.spd * .7, life: .2, s0: 5, s1: 2, f0: PX.flare, rot: rnd(TAU), r: 1, g: 1, b: 1, a0: 1, a1: 0 }) }
  addTrauma(dt * 1.8);
  if (dist > w.punch) { w.punch += 13; camPunch(.3) }
  if (G.t > w.rum) { w.rum = G.t + .1; sfx('boom', .3, rnd(.5, .75), .02) }
  // forks of lightning leap ahead to whatever the crest is about to reach
  for (const e of ENEMIES) { if (!e.alive || w.zap.has(e) || w.hit.has(e) || !inW(e.sx)) continue; const cz = waveZ(w, e.sx), gap = cz - e.sz; if (gap < 2 || gap > 15 || e.sz < -FIELD.hz - 2) continue;
    w.zap.add(e); zap(e.sx + rnd(-4, 4), cz, e.sx, e.sz, M.random() < .5 ? CY : VI); flashEnemy(e); FXA.add({ x: e.sx, y: Y, z: e.sz, life: .2, s0: 4, s1: 1.5, f0: PX.flare, rot: rnd(TAU), r: 1, g: 1, b: 1, a0: 1, a1: 0 }) }
  // destruction travels with the crest; the first aftershock hits whatever survived it
  for (const e of ENEMIES) { if (!e.alive || e.sz < -FIELD.hz - 3 || !inW(e.sx)) continue; const cz = waveZ(w, e.sx);
    if (!w.hit.has(e) && e.sz >= cz) { w.hit.add(e); const tx = e.sx, tz = e.sz; waveStrike(w, e, tx, tz, e.boss); hitEnemy(e, e.boss ? 0 : 70, tx, tz, true); if (e.alive && e.air && !e.mini) e.z -= 2.5 }
    else if (w.hit.has(e) && !w.hit2.has(e) && e.sz >= cz + 9) { w.hit2.add(e); waveStrike(w, null, e.sx, e.sz, 0); hitEnemy(e, e.boss ? 0 : 30, e.sx, e.sz, true) } }
  const B = G.boss; if (B && !B.dead) for (const pt of [...B.parts, B.core]) { if (!pt.alive || w.hit.has(pt) || pt.sx === undefined || !inW(pt.sx) || pt.sz < waveZ(w, pt.sx)) continue;
    w.hit.add(pt); waveStrike(w, null, pt.sx, pt.sz, 1); hitPart(B, pt, pt.hpMax * (pt === B.core ? .05 : .12)) }
  for (const p of ESH.list) if (!p.dead && inW(p.x) && p.z > waveZ(w, p.x) && p.z < w.z0 + 6) { p.dead = true; G.score += 10 }
  // it runs off the top of the screen and breaks on the horizon
  if (waveZ(w, hw) + 18 < -FIELD.hz - 4) { G.wave = null; screenFlash(.3, '#b9a6ff'); addTrauma(.5); sfx('bigboom', .5, .6);
    FXA.add({ x: 0, y: Y, z: -FIELD.hz, life: .6, s0: hw * 6, s1: hw * 7, sx: .25, rot: PI / 2, f0: PX.soft, r: 1, g: 1, b: 1, a0: .9, a1: 0 });
    for (let i = 0; i < 40; i++) { const x = rnd(-hw, hw), c = M.random() < .5 ? CY : VI; FXA.add({ x, y: Y, z: rnd(-FIELD.hz, FIELD.hz), vx: rnd(-2, 2), vz: rnd(-6, -1), t: -rnd(0, .6), life: rnd(.8, 1.6), s0: rnd(.6, 1.4), s1: 0, f0: pick(PX.star), rot: rnd(TAU), vr: rnd(-3, 3), r: c[0], g: c[1], b: c[2], a0: 1, a1: 0 }) } }
}
function zap(x0, z0, x1, z1, c) {
  const d = M.hypot(x1 - x0, z1 - z0), n = M.max(4, M.round(d / 3)), nx = -(z1 - z0) / (d || 1), nz = (x1 - x0) / (d || 1);
  let px = x0, pz = z0;
  for (let i = 1; i <= n; i++) {
    const k = i / n, j = i < n ? rnd(-1.6, 1.6) : 0, qx = x0 + (x1 - x0) * k + nx * j, qz = z0 + (z1 - z0) * k + nz * j;
    const mx = (px + qx) / 2, mz = (pz + qz) / 2, L = M.hypot(qx - px, qz - pz);
    FXA.add({ x: mx, y: AIR + 1.2, z: mz, life: .22, s0: L * 1.25, s1: L * 1.25, sx: .07, rot: M.atan2(qx - px, -(qz - pz)), f0: PX.soft, r: c[0], g: c[1], b: c[2], a0: 1, a1: 0 });
    FXA.add({ x: mx, y: AIR + 1.2, z: mz, life: .16, s0: L * 1.2, s1: L * 1.2, sx: .025, rot: M.atan2(qx - px, -(qz - pz)), f0: PX.soft, r: 1, g: 1, b: 1, a0: 1, a1: 0 });
    px = qx; pz = qz;
  }
}

// ================= enemies (air and ground) =================
const ENEMIES = [];
function onScreen(e) { return e.sz > -FIELD.hz - 2 && e.sz < FIELD.hz + 2 && M.abs(e.sx) < FIELD.vw / 2 }
function spawnAir(type, x, z, path, o = {}) {
  const f = FOES[type], dK = G.diff;
  const m = f.spr && J3[f.spr] ? jet3D(f.spr, f.len, null, true) : shipMesh(f.model, f.len, f.tex); if (m.userData.jet) { bakeStill(m, null); m.traverse(c => { if (c.isMesh && !c.userData.noFlash) c.userData.flashMat = litCopy(c.material) }); let big = null; m.traverse(c => { if (c.isMesh && c.castShadow && (!big || c.geometry.attributes.position.count > big.geometry.attributes.position.count)) big = c }); m.traverse(c => { if (c.isMesh && c !== big) c.castShadow = false }) } scene.add(m); // enemy jets: control surfaces are too small to see from up here, so the body is one mesh per paint, and only the airframe casts the shadow
  if (o.sc) m.scale.multiplyScalar(o.sc);
  const mats = []; m.traverse(c => { if (c.isMesh && !c.userData.noFlash) mats.push([c, c.material]) });
  const hp = f.hp * toughK(f.hp) * (.75 + dK * .35) * (o.hpK || 1) * helpHp() * (1 + 1.2 * (G.kit || 0)); // tougher as your kit grows (up to 2.2x)
  const e = { air: true, type, f, m, mats, x, z, y: AIR + .4, sx: x, sz: z, vx: 0, vz: 0, hp, hpMax: hp, r: f.r * (o.sc || 1), t: 0, fireT: rnd(.3, .9) / M.sqrt(dK), alive: true, path, o, bank: 0, flashT: 0, val: f.val, xp: f.xp, ph: 0, ang: 0 };
  m.position.set(x, e.y, z); if (m.userData.jet) instTag(m); ENEMIES.push(e); G.spawned++;
  if (type !== 'drone' && type !== 'dart' && !SHOWCASE && M.random() < [.22, .32, .42, .46, .5, .54][G.sec] + .15 * (G.kit || 0)) giveShield(e);
  return e;
}
// Shared planes (0.9.9, iPad mini draw calls): every enemy jet of one type and paint is drawn as one InstancedMesh per
// part, and every engine flame of one colour as one more. Each jet keeps its own (hidden) meshes, so movement, banking,
// flame flicker and hits work as before; just before each frame their places are copied into the shared batches.
// A jet whose part is flashing from a hit or charred as a wreck shows that part on its own until it is back to normal.
const IB = new Map(), IBL = 30;
function instTag(m) {
  const list = []; m.traverse(c => {
    if (!c.isMesh) return; const k = c.geometry.uuid + c.material.uuid + (c.castShadow ? 's' : '');
    let b = IB.get(k); if (!b) IB.set(k, b = { geo: c.geometry, mat: c.material, shadow: c.castShadow, ro: c.renderOrder, im: null, cap: 0, a: [] });
    list.push({ o: c, base: c.material, b }); c.layers.set(IBL);
  });
  m.userData.inst = list;
}
function instShown(o) { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p === scene) return true } return false }
function instGrow(b, n) {
  let cap = 8; while (cap < n) cap *= 2;
  if (b.im) { scene.remove(b.im); b.im.dispose() }
  const im = new THREE.InstancedMesh(b.geo, b.mat, cap); im.frustumCulled = false; im.castShadow = b.shadow; im.receiveShadow = true; im.renderOrder = b.ro;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.userData.noFlash = true; scene.add(im); b.im = im; b.cap = cap;
}
function instPass(m) {
  const L = m.userData.inst; if (!L || m.parent !== scene) return; m.updateMatrixWorld(true);
  for (const it of L) { const o = it.o; if (!instShown(o)) continue; if (o.material !== it.base) { o.layers.set(0); continue } o.layers.set(IBL); it.b.a.push(o) }
}
function instFill() {
  if (!IB.size) return;
  for (const b of IB.values()) b.a.length = 0;
  for (const e of ENEMIES) if (e.alive && e.m) instPass(e.m);
  for (const w of WRECKS) instPass(w.m);
  for (const b of IB.values()) {
    const n = b.a.length; if (!n && !b.im) continue;
    if (n > b.cap) instGrow(b, n);
    const im = b.im; im.count = n;
    for (let i = 0; i < n; i++) im.setMatrixAt(i, b.a[i].matrixWorld);
    if (n) im.instanceMatrix.needsUpdate = true;
  }
}
// Scenery packing (0.9.10, Jacob: "sluggish on the pc"). Trees, rocks, town blocks, ruins and rubble keep one instance
// slot per possible copy (72 per building type and state), and every slot was drawn every frame, empty or not, on
// screen or far up the track: about 2.8 million triangles a frame, which an Intel laptop chip can't keep up with.
// Each such batch now keeps its slots off screen (layer 30) and a twin draws only the copies in use and near the view,
// packed together. The twin only re-uploads when that set changes; the world scrolling moves the twin as a whole.
const PK = [], _pkF = new THREE.Frustum(), _pkM = new THREE.Matrix4(), _pkV = new THREE.Vector3(), _pkS = new THREE.Sphere();
function packTag(src) {
  if (src.userData.pk) return; src.geometry.computeBoundingSphere();
  const tw = new THREE.InstancedMesh(src.geometry, src.material, src.instanceMatrix.count);
  tw.frustumCulled = false; tw.matrixAutoUpdate = false; tw.castShadow = src.castShadow; tw.receiveShadow = src.receiveShadow; tw.renderOrder = src.renderOrder;
  tw.customDepthMaterial = src.customDepthMaterial; tw.userData.noFlash = true; tw.instanceMatrix.setUsage(THREE.DynamicDrawUsage); tw.count = 0; tw.visible = false;
  if (src.instanceColor) tw.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(src.instanceMatrix.count * 3), 3);
  scene.add(tw); src.layers.set(IBL); src.userData.pk = tw;
  PK.push({ src, tw, r: src.geometry.boundingSphere.radius, key: '', mv: -1, cv: -1 });
}
let PKHOLD = false;
function packFill() {
  if (PKHOLD || (!PK.length && !NATG.root)) return;
  if (NATG.root) for (const c of NATG.root.children) if (c.isInstancedMesh) packTag(c);
  if (typeof BLD !== 'undefined' && BLD.root) for (const c of BLD.root.children) if (c.isInstancedMesh) packTag(c);
  camera.updateMatrixWorld(); _pkF.setFromProjectionMatrix(_pkM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const k of PK) {
    const { src, tw } = k; let on = src.visible; for (let p = src.parent; on && p && p !== scene; p = p.parent) on = p.visible;
    if (!on) { tw.visible = false; continue }
    if (src.instanceColor && !tw.instanceColor) { tw.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(src.instanceMatrix.count * 3), 3); k.cv = -1 }
    src.updateMatrixWorld(); tw.matrix.copy(src.matrixWorld); tw.matrixWorld.copy(src.matrixWorld); // the twin hangs off the scene: its own matrix must carry the move too, or the render's matrix pass puts it back at the origin
    const a = src.instanceMatrix.array, n = src.count, sw = src.matrixWorld.elements, idx = [];
    for (let i = 0; i < n; i++) {
      const o = i * 16, sx = a[o] * a[o] + a[o + 1] * a[o + 1] + a[o + 2] * a[o + 2]; if (sx < 1e-8) continue; // an empty slot
      const sc = M.sqrt(M.max(sx, a[o + 4] * a[o + 4] + a[o + 5] * a[o + 5] + a[o + 6] * a[o + 6]));
      _pkV.set(a[o + 12], a[o + 13], a[o + 14]); _pkV.set(_pkV.x + sw[12], _pkV.y + sw[13], _pkV.z + sw[14]);
      _pkS.center.copy(_pkV); _pkS.radius = k.r * sc + 8; // margin: shadows of tall blocks just off screen still fall on screen
      if (_pkF.intersectsSphere(_pkS)) idx.push(i);
    }
    const key = idx.join(','), mv = src.instanceMatrix.version, cv = src.instanceColor ? src.instanceColor.version : 0;
    tw.visible = idx.length > 0; tw.count = idx.length;
    if (key === k.key && mv === k.mv && cv === k.cv) continue;
    k.key = key; k.mv = mv; k.cv = cv;
    const d = tw.instanceMatrix.array; for (let j = 0; j < idx.length; j++) { const o = idx[j] * 16; for (let e = 0; e < 16; e++) d[j * 16 + e] = a[o + e] }
    tw.instanceMatrix.needsUpdate = true;
    if (src.instanceColor) { const ca = src.instanceColor.array, dc = tw.instanceColor.array; for (let j = 0; j < idx.length; j++) { const o = idx[j] * 3; dc[j * 3] = ca[o]; dc[j * 3 + 1] = ca[o + 1]; dc[j * 3 + 2] = ca[o + 2] } tw.instanceColor.needsUpdate = true }
  }
}
// draw-call saver (iPad mini): the still parts of a ground unit that share one material are joined into one mesh.
// Moving parts (turrets, dishes, engine flames) stay separate. Joined shapes are cached, so each model is joined only once.
const BAKE = new Map();
function bakeStill(root, keep) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), groups = new Map();
  const walk = o => { if (o !== root && keep && o === keep) return; for (const c of o.children) walk(c);
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && !o.morphTargetInfluences && o.material.isMeshStandardMaterial) { const k = o.material.uuid + (o.castShadow ? 's' : ''); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o) } };
  walk(root);
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const mats = list.map(o => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const key = list.map((o, i) => o.geometry.uuid + mats[i].elements.map(v => v.toFixed(3)).join(',')).join('|');
    let geo = BAKE.get(key);
    if (geo === undefined) {
      const gs = list.map((o, i) => { const g = o.geometry.clone().applyMatrix4(mats[i]); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) g.deleteAttribute(n); return g });
      const names = gs.map(g => Object.keys(g.attributes).sort().join()); const idx = gs.some(g => g.index), allIdx = gs.every(g => g.index);
      geo = names.every(n => n === names[0]) ? mergeGeometries(idx && !allIdx ? gs.map(g => g.index ? g.toNonIndexed() : g) : gs) : null;
      for (const g of gs) g.dispose(); BAKE.set(key, geo);
    }
    if (!geo) continue;
    const one = new THREE.Mesh(geo, list[0].material); one.castShadow = list[0].castShadow; one.receiveShadow = list[0].receiveShadow; one.userData = list[0].userData;
    for (const o of list) o.parent.remove(o); root.add(one);
  }
  return root;
}
function spawnGround(type, x, tz, o = {}) {
  if (type === 'bld') return spawnBuilding(x, tz, o.rot);
  const gd = GROUNDS[type], b = buildGround(type), m = b.g; if (!m.userData.spr) bakeStill(m, b.top); scene.add(m);
  const mats = []; m.traverse(c => { if (c.isMesh) mats.push([c, c.material]) });
  const hp = gd.hp * M.max(1.4, toughK(gd.hp) * .8) * (.8 + G.diff * .3) * helpHp() * (1 + (G.kit || 0)); // up to 2x with a maxed kit
  const e = { air: false, type, f: gd, m, top: b.top, mats, x, tz, y: groundY(x, tz), z: W.s - tz, sx: 0, sz: 0, hp, hpMax: hp, r: gd.r, t: 0, fireT: rnd(.6, 1.5), alive: true, o, flashT: 0, val: gd.val, xp: gd.xp, mv: o.mv || 0, dir: o.dir || 0, water: type === 'boat' || type === 'gunboat' || type === 'cargo' || type === 'cruiser' };
  if (e.water) e.y = 0; if (type === 'truck' || type === 'tank' || type === 'stealth' || type === 'mammoth' || type === 'loco' || type === 'gcar' || type === 'soldier') e.m.rotation.y = e.dir; if ((type === 'mech' || type === 'walker') && o.land) e.m.rotation.y = PI - e.dir;
  // walker robots are animated (Quaternius rigs): walk while moving, idle and turn to aim while parked
  let ck = null; m.traverse(c => { if (c.userData.clips) ck = c });
  if (ck) { e.mix = new THREE.AnimationMixer(ck); const cl = ANIMS[ck.userData.clips], by = n => cl.find(c => c.name.endsWith('|' + n)); e.aW = by('Walk') && e.mix.clipAction(by('Walk')); e.aI = by('Idle') && e.mix.clipAction(by('Idle')); const a0 = e.mv ? e.aW : e.aI; if (a0) { a0.play(); a0.time = rnd(0, 2) } e.mix.update(0) }
  m.position.set(x, e.y, e.z); ENEMIES.push(e); G.spawned++; return e;
}
function removeEnemy(e) { e.alive = false; scene.remove(e.m); if (e.bld) bldFree(e) }
function clearEnemies() { for (const e of SHIELDS) { scene.remove(e.shm); e.shm.material.dispose() } SHIELDS.length = 0; for (const e of ENEMIES) scene.remove(e.m); ENEMIES.length = 0; railClear(); bldClear(); for (const w of WRECKS) scene.remove(w.m); WRECKS.length = 0; for (const h of HUSKS) scene.remove(h.m); HUSKS.length = 0; for (const m of EMIS) dropMiss(m); EMIS.length = 0; DSMK.length = 0 }
// shot-down jets don't vanish: they roll over trailing fire and smoke and fall to the ground, where they blow up
const WRECKS = [], HUSKS = [], CHAR = new THREE.MeshStandardMaterial({ color: 0x1d1b19, roughness: .95, metalness: .1 });
function wreck(e) {
  WRECKS.push({ s: e.r > 2.5 || e.mini ? M.max(1.3, e.r / 2) : 1, m: e.m, x: e.sx, y: e.y, z: e.z, vx: e.vx * .4 + rnd(-3, 3), vz: (e.pz !== undefined ? 6 : 4), vy: rnd(1, 3), roll: e.bank, rs: rnd(4, 8) * (M.random() < .5 ? -1 : 1), t: 0 });
  charMats(e);
}
// big structures and vehicles don't just vanish: they collapse, keep burning, cook off in secondary blasts and smoke
// for a long time; debris is thrown out and a crater is left. Small ones burn briefly.
const BIGHUSK = { loco: 1, gcar: 1, bld: 1, factory: 1, hangar: 1, bunker: 1, depot: 1, silo: 1, radar: 1, quad: 1, cargo: 1, wind: 1, fuel: 1, mammoth: 1, containers: 1, generator: 1, chimney: 1, lander: 1, platform: 1 };
function husk(e) {
  charMats(e); const big = BIGHUSK[e.type] ? 1 : 0, s = M.max(1, e.r / 1.8); if (big && e.r > 2.3) chatter('boom');
  HUSKS.push({ m: e.m, tz: e.tz, x: e.x, y: e.y, t: 0, big, s, burn: big ? 11 : 4, smk: big ? 20 : 8, cook: big ? 4 : 0, nx: .4, rot0: e.m.rotation.z, tilt: rnd(-.25, .25), sink: big ? .9 * s : .15 });
  SOFT.add({ x: e.x, y: e.y + .06, z: e.z, life: 40, s0: 7 * s, s1: 7 * s, f0: pick(PX.scorch), rot: rnd(TAU), r: .04, g: .035, b: .03, a0: .85, a1: .5, gs: 1 });
  for (let i = 0; i < (big ? 14 : 5); i++) { const a = rnd(TAU), v = rnd(4, 14) * s; SOFT.add({ x: e.x, y: e.y + 1, z: e.z, vx: M.sin(a) * v, vz: M.cos(a) * v, life: rnd(.5, 1.1), s0: rnd(.4, .9), s1: .3, f0: pick(PX.dirt), rot: rnd(TAU), vr: rnd(-12, 12), r: .1, g: .09, b: .08, a0: 1, a1: 0, drag: 2.5, gs: 1 }) }
}
// burnt: keep each part's own texture, darkened and soot-rough (not a flat black blob)
const LITM = new WeakMap(); function litCopy(m) { let c = LITM.get(m); if (!c) { c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; if (c.emissive) c.emissive.setRGB(.55, .3, .12); LITM.set(m, c) } return c }
const CHARM = new WeakMap(); // one burnt copy per source material, shared by every wreck (was a new material per kill)
function charMats(e) { for (const [o, m0] of e.mats) { const src = m0 || o.material; let m = CHARM.get(src); if (!m) { m = src.clone(); m.onBeforeCompile = src.onBeforeCompile; if (m.color) m.color.multiplyScalar(.32).lerp(new THREE.Color(.09, .08, .07), .35); if ('roughness' in m) m.roughness = .95; if (m.emissive) m.emissive.setRGB(0, 0, 0); CHARM.set(src, m) } o.material = m } }
function updateWrecks(dt) {
  for (let i = WRECKS.length - 1; i >= 0; i--) {
    const w = WRECKS[i]; w.t += dt; w.vy -= 16 * dt; w.x += w.vx * dt; w.z += (w.vz + W.spd * w.t * .6) * dt; w.y += w.vy * dt;
    w.roll += w.rs * dt; w.m.position.set(w.x, w.y, w.z); w.m.rotation.z = w.roll; w.m.rotation.x = M.min(.9, w.t * .8);
    const ws = w.s || 1;
    if (M.random() < dt * 50 * FXK) FXA.add({ x: w.x + rnd(-.3, .3) * ws, y: w.y + .3, z: w.z, life: .25, s0: 1.6 * ws, s1: .4, f0: pick(PX.flame), rot: rnd(TAU), r: 1, g: .6, b: .25, a0: .9, a1: 0 });
    if (M.random() < dt * 40 * FXK) SOFT.add({ x: w.x, y: w.y, z: w.z, vz: -1, life: 1.6, s0: .8 * ws, s1: 3.2 * ws, f0: pick(PX.smoke), rot: rnd(TAU), r: .22, g: .21, b: .2, a0: .6, a1: 0 });
    if (ws > 1.2 && w.t > (w.nx || .2)) { w.nx = w.t + rnd(.22, .45); boom(w.x + rnd(-1.5, 1.5) * ws, w.y, w.z + rnd(-1.5, 1.5) * ws, rnd(.7, 1.1) * ws); sfx('boom', .3, rnd(.8, 1.1), .06);
      for (let j = 0; j < 3; j++) { const a = rnd(TAU), v = rnd(6, 16); SOFT.add({ x: w.x, y: w.y, z: w.z, vx: M.sin(a) * v, vz: M.cos(a) * v, life: rnd(.6, 1.1), s0: rnd(.5, 1), s1: .3, f0: pick(PX.dirt), rot: rnd(TAU), vr: rnd(-12, 12), r: .12, g: .1, b: .09, a0: 1, a1: 0, drag: 2 }) } }
    if (w.y < .6 || w.t > 3) { boom(w.x, .8, w.z, 1.2 * ws, 1); if (ws > 1.2) { SOFT.add({ x: w.x, y: .1, z: w.z, life: 30, s0: 8 * ws, s1: 8 * ws, f0: pick(PX.scorch), rot: rnd(TAU), r: .04, g: .035, b: .03, a0: .85, a1: .4, gs: 1 }); HUSKS.push({ m: new THREE.Group(), tz: W.s - w.z, x: w.x, y: 0, t: 0, big: 1, s: ws, burn: 8, smk: 14, cook: 1.5, nx: .3, rot0: 0, tilt: 0, sink: 0 }) } smoke(w.x, .8, w.z, 3, 2.4, 1); sfx('boom', .35, rnd(.7, .9), .05); addTrauma(.05); scene.remove(w.m); WRECKS.splice(i, 1) }
  }
  for (let i = DSMK.length - 1; i >= 0; i--) { const e = DSMK[i]; if (!e.alive || e.bld) { DSMK.splice(i, 1); continue } // damaged structures keep smoking
    if (M.random() < dt * 3 * FXK) { const s = M.max(1, e.r / 1.8); SOFT.add({ x: e.x + rnd(-.8, .8) * s, y: e.y + 2 * s, z: W.s - e.tz, vx: .6, vz: -1.4, life: 2.4, s0: 1 * s, s1: 4.2 * s, f0: pick(PX.smoke), rot: rnd(TAU), vr: rnd(-.4, .4), r: .24, g: .23, b: .22, a0: .45, a1: 0, gs: 1 }) } }
  for (let i = HUSKS.length - 1; i >= 0; i--) {
    const h = HUSKS[i]; h.t += dt; const z = W.s - h.tz, s = h.s; h.m.position.z = z;
    // collapse: the shell sags and leans over its first second and a half
    if (h.t < 1.6) { const k = ease(h.t / 1.6); h.m.position.y = h.y - h.sink * k; h.m.rotation.z = h.rot0 + h.tilt * k; h.m.scale.y = 1 - (h.big ? .35 : .1) * k }
    // smoke column, thinning out
    if (h.t < h.smk && M.random() < dt * (h.big ? 7 : 4) * FXK) SOFT.add({ x: h.x + rnd(-.6, .6) * s, y: h.y + 1, z, vx: .8, vz: -1.6, life: 2.8, s0: 1.2 * s, s1: 5 * s, f0: pick(PX.smoke), rot: rnd(TAU), vr: rnd(-.4, .4), r: .2, g: .19, b: .18, a0: .5 * (1 - h.t / h.smk), a1: 0, gs: 1 });
    // fire, dying down
    if (h.t < h.burn && M.random() < dt * (h.big ? 14 : 8) * (1 - h.t / h.burn) * FXK) FXA.add({ x: h.x + rnd(-.8, .8) * s, y: h.y + .8, z: z + rnd(-.5, .5) * s, life: .35, s0: rnd(1.2, 2.2) * s, s1: .3, f0: pick(PX.flame), rot: rnd(-.3, .3), r: 1, g: .55, b: .2, a0: .85, a1: 0, gs: 1 });
    // embers drifting up
    if (h.big && h.t < h.burn && M.random() < dt * 5 * FXK) FXA.add({ x: h.x + rnd(-1, 1) * s, y: h.y + 1.5, z, vx: rnd(-1, 1), vz: -rnd(2, 5), life: rnd(.8, 1.6), s0: rnd(.3, .6), s1: 0, f0: pick(PX.star), r: 1, g: .6, b: .25, a0: 1, a1: 0, gs: 1 });
    // cook-off: secondary blasts for the first few seconds
    if (h.t < h.cook && h.t > h.nx) { h.nx = h.t + rnd(.35, .9); boom(h.x + rnd(-1.4, 1.4) * s, h.y + .6, z + rnd(-1.4, 1.4) * s, rnd(.6, 1) * s, 1); sfx('boom', .25, rnd(.75, 1), .06); addTrauma(.04) }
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
    FXA.once({ x: p.x - p.vx * .06, y: AIR + .6, z: p.z - p.vz * .06, s: 1.1, f: PX.soft, r: 1, g: .5, b: .2, a: .9 });
    SOFT.add({ x: p.x - p.vx * .08, y: AIR + .5, z: p.z - p.vz * .08, life: .9, s0: .4, s1: 1.6, f0: pick(PX.smoke), rot: rnd(TAU), r: .75, g: .74, b: .72, a0: .45, a1: 0 });
    // your fire can shoot it down
    for (const q of PSH.list) if (!q.dead && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 1.4) { q.dead = true; p.dead = true; boom(p.x, AIR + .6, p.z, .5); G.score += 50; break }
  }
}
// enemy shot shapes (Cave / modern danmaku): round orbs for slow spreads, rice grains and needles that point where they fly,
// a white-hot core, a hot pink or cyan halo (style guide: only enemy fire uses those two colours)
// enemy fire: cannon tracers (slugs) and heavy shells, red and amber, never toy colours
const ESHAPE = [[0, 1.5, .34], [0, 1.9, .34], [0, 2.2, .3], [0, 1.7, .4], [0, 2, .4], [0, 2.2, .3], [0, 1.5, .34], [0, 1.9, .4], [0, 1.7, .4]]; // 0.9.6: no round orb cells (Jacob: "balls for bullets") // [bullet cell, size, width]
const EAMBER = [0, 0, 1, 1, 0, 0, 1, 1, 0];
// Enemy fire is fast and loud, but most of it is for show: each shot is either "real" (aimed, can hit) or a near miss
// that is bent to whip past the jet by a jet-width or two. Only real shots collide. Real ones fly a little slower so
// they can still be dodged.
const realChance = () => M.min(.4, .23 + G.diff * .04); // 0.9.7: enemies die faster, so a few more of their rounds are real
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
// enemies are built to last long enough to fight back: small craft gain the most, big ones less (they were already tough)
const toughK = hp => clamp(.8 + hp / 90, 1, 2.2); // 0.9.7: popcorn (drones, trucks, boats) pops in a few rounds again; big ones stay events // 0.9.6: was 1.5–2.6x; with every round landing (hitscan) kills were too slow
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
  if (e.z > -FIELD.hz - 1 && e.z < FIELD.hz * .55 && P.alive && !e.dis) {
    e.pewT = (e.pewT ?? rnd(.2, .8)) - dt * helpFire(); if (e.pewT <= 0) { pewBurst(e, rint(2, 4)); e.pewT = rnd(1, 1.8) / M.sqrt(dK) }
    e.fireT -= dt * (.65 + dK * .35) * helpFire();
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
    if (e.o.rf && W.real) { // driving the real streets: look ahead along a few headings and keep to the road (turns round at a dead end)
      let bd = e.dir, bs = -1; for (let k = -4; k <= 4; k++) { const a = e.dir + k * .3, v = realRoad(e.x + M.sin(a) * 2.2, e.tz - M.cos(a) * 2.2) - M.abs(k) * .04; if (v > bs) { bs = v; bd = a } }
      if (bs < .25) bd = e.dir + PI;
      e.dir += M.atan2(M.sin(bd - e.dir), M.cos(bd - e.dir)) * M.min(1, dt * 6); e.m.rotation.y = e.dir;
      e.x += M.sin(e.dir) * e.mv * dt; e.tz -= M.cos(e.dir) * e.mv * dt;
    }
    else if (e.water && !(isWater(nx + M.sin(e.dir) * 3, nz - M.cos(e.dir) * 3) && isWater(nx, nz))) { e.dir += PI + rnd(-.5, .5); e.wT = (e.wT || 0) + 1; if (e.wT > 40 && !isWater(e.x, e.tz)) e.mv = 0 }
    else if (e.o.rail) { e.x = nx; if (M.abs(e.x) > FIELD.vw / FIELD.k / 2 + 38) { removeEnemy(e); return } }
    else if (!e.water && isWater(nx + M.sin(e.dir) * 2.5, nz - M.cos(e.dir) * 2.5)) { e.dir += PI * .6 + rnd(-.4, .4); e.m.rotation.y = e.type === 'mech' || e.type === 'walker' ? PI - e.dir : e.dir }
    else { e.tz = nz; e.x = nx }
    if (!e.water) e.y = e.o.rail ? M.max(.35, groundY(e.x, e.tz)) : groundY(e.x, e.tz)
  }
  e.z = W.s - e.tz;
  proj(e.x, e.y, e.z); e.sx = PJ.sx; e.sz = PJ.sz;
  const bob = !e.mix && (e.type === 'mech' || e.type === 'walker') && e.mv, run = e.type === 'soldier' && e.mv;
  if (run) { e.m.children[0].position.y = M.abs(M.sin(e.t * 11 + e.x)) * .12; e.m.children[0].rotation.x = .18 }
  e.m.position.set(e.x, e.y + (bob ? M.abs(M.sin(e.t * 5)) * .25 : 0), e.z);
  if (bob) e.m.rotation.z = M.sin(e.t * 5) * .06;
  if (e.mix && onScreen(e)) e.mix.update(dt * (e.mv ? M.min(1.6, e.mv / 1.1) : 1));
  if (e.water) { e.m.rotation.y = PI - e.dir; e.m.position.y = M.sin(e.t * 2 + e.x) * .08; if (e.mv && M.random() < .4) SOFT.add({ x: e.x + rnd(-.5, .5), y: .1, z: e.z + 1.5, life: 1.2, s0: 1, s1: 2.6, f0: 7, r: .9, g: .95, b: 1, a0: .5, a1: 0, gs: 1 }) }
  if (e.type === 'factory' && M.random() < dt * 3) SOFT.add({ x: e.x + rnd(-1, 1), y: e.y + 5, z: e.z - 1, vx: 1.2, vz: -1.5, life: 3, s0: 1.6, s1: 5, f0: 7, r: .55, g: .55, b: .55, a0: .45, a1: 0, gs: 1, rot: rnd(TAU) });
  if (e.top && P.alive && !(e.mix && e.mv)) { if (e.type === 'radar') e.top.rotation.y += dt * .8; else { const a = M.atan2(gX(P.x) - e.x, gZ(P.z) - e.z); e.top.rotation.y = a - e.m.rotation.y } }
  if (e.z > gZ(FIELD.hz) + 12) { removeEnemy(e); return }
  if (e.sz > -FIELD.hz + 1 && e.sz < FIELD.hz * .6 && M.abs(e.sx) < FIELD.hx && P.alive) {
    if (e.top) { e.pewT = (e.pewT ?? rnd(.3, 1)) - dt * helpFire(); if (e.pewT <= 0) { pewBurst(e, rint(2, 3)); e.pewT = rnd(1.6, 2.6) } }
    e.fireT -= dt * (.6 + G.diff * .4) * helpFire();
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
        case 'walker': fan(x, z, 3, .3, 13, 1, 1.15); e.fireT = rnd(1.4, 2); break;
        case 'stealth': fan(x, z, 1, 0, 15, 8, 1.2); e.fireT = rnd(1.8, 2.6); break;
        case 'mammoth': for (const s of [-1, 1]) fan(x + s * .8, z, 2, .12, 14, 8, 1.3); e.fireT = rnd(2, 2.6); break;
        case 'lander': ring(x, z, 8, 10, 3, 1.15, e.t); e.fireT = 2.8; break;
        case 'loco': for (const s of [-1, 1]) fan(x + s * .6, z, 2, .3, 13, 1, 1.15); e.fireT = rnd(1.8, 2.4); break;
        case 'gcar': fan(x, z, 3, .35, 12, 8, 1.2); e.fireT = rnd(2, 2.8); break;
        case 'cruiser': ring(x, z, 10, 9, 3, 1.15, e.t * .6); for (const s of [-1, 1]) fan(x + s * 1.2, z, 2, .2, 13, 8, 1.25); e.fireT = rnd(2.2, 2.8); break;
        case 'soldier': if (M.random() < .3) fan(x, z, 1, 0, 10, 1, .9); e.fireT = rnd(2.5, 4.5); break;
        case 'platform': ring(x, z, 10, 9, 6, 1.2, e.t * .5); fan(x, z, 3, .4, 13, 1, 1.15); e.fireT = 2.4; break;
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
function flashEnemy(e) { if (e.flashT > 0) return; e.flashT = .05; const J = e.m.userData.jet; if (J && !J.shared) { for (const k of ['main', 'sec', 'acc']) J.mats[k].emissive.setRGB(.22, .1, .04) } } // 0.13.0: no white flash (Jacob: "I hate the flashing white model on hit"); sparks and impacts show the hit
function unflash(e, dt) { if (e.flashT > 0) { e.flashT -= dt; if (e.flashT <= 0) { const J = e.m.userData.jet; if (J && !J.shared) { for (const k of ['main', 'sec', 'acc']) J.mats[k].emissive.setRGB(0, 0, 0) } else for (const [o, m] of e.mats) o.material = m } } }
// ================= energy shields =================
// Jacob: "give some enemies shields to add some nice graphics to the impacts to them". Gunships, bombers, discs, aces and
// heavies sometimes fly under a hex-cell energy bubble that soaks damage before the hull. Every hit lights the cells where
// it lands and sends a ripple round the bubble; when it gives out it bursts into shards. More shields deeper into the war.
const SHGEO = new THREE.SphereGeometry(1, 28, 18), SHIELDS = [], SHV = new THREE.Vector3();
const SHVS = `varying vec3 vP;varying vec3 vN;varying vec3 vV;void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`;
const SHFS = `uniform vec3 col;uniform vec3 hd;uniform float hit;uniform float t;uniform float al;varying vec3 vP;varying vec3 vN;varying vec3 vV;
float hx(vec2 p){p=abs(p);return max(dot(p,vec2(.866,.5)),p.y);}
vec2 cell(vec2 u){vec2 r=vec2(1.,1.732),h=r*.5;vec2 a=mod(u,r)-h,b=mod(u-h,r)-h;return dot(a,a)<dot(b,b)?a:b;}
void main(){vec3 n=normalize(vP);float fr=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2);
vec2 u=vec2(atan(n.z,n.x)*2.55,n.y*4.2);float e=smoothstep(.38,.47,hx(cell(u)));
float d=acos(clamp(dot(n,hd),-1.,1.)),spot=exp(-d*d*7.)*hit,ring=smoothstep(.3,0.,abs(d-(1.-hit)*2.2))*hit;
float sh=.5+.5*sin(n.y*9.-t*3.+n.x*4.);
float a=(.05+fr*.55)*(.75+.25*sh)+e*(.05+fr*.3+spot*1.6+ring*.9)+spot*.55+ring*.25;
gl_FragColor=vec4(mix(col,vec3(1.),spot*.6)*a*al,1.);}`;
function giveShield(e) {
  const mat = new THREE.ShaderMaterial({ vertexShader: SHVS, fragmentShader: SHFS, uniforms: { col: { value: new THREE.Color(.25, .7, 1.4) }, hd: { value: new THREE.Vector3(0, 0, 1) }, hit: { value: 0 }, t: { value: rnd(9) }, al: { value: 0 } },
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const m = new THREE.Mesh(SHGEO, mat); m.renderOrder = 7; m.frustumCulled = false; scene.add(m);
  e.shd = e.shdMax = e.hpMax * .7; e.shm = m; e.shR = e.r * 1.25; SHIELDS.push(e);
}
function shieldTick(dt) {
  let j = 0;
  for (const e of SHIELDS) {
    const m = e.shm, u = m.material.uniforms;
    if (!e.alive && !e.shPop) e.shPop = .001; // the ship died with its shield up: let it fade
    if (e.shPop) { e.shPop += dt; const k = e.shPop / .3; if (k >= 1) { scene.remove(m); m.material.dispose(); continue } m.scale.setScalar(e.shR * (1 + k * .5)); u.al.value = 1 - k; u.hit.value = 1; SHIELDS[j++] = e; continue }
    m.position.copy(e.m.position); m.scale.set(e.shR, e.shR * .55, e.shR);
    u.t.value += dt; u.hit.value = M.max(0, u.hit.value - dt * 2.6); u.al.value = M.min(1, u.al.value + dt * 3) * (.55 + .45 * e.shd / e.shdMax);
    SHIELDS[j++] = e;
  }
  SHIELDS.length = j;
}
function eShieldHit(e, d, x, z) { // true if the shield took it
  const m = e.shm, u = m.material.uniforms, c = m.position;
  SHV.set(x - c.x, 0, z - c.z); if (SHV.lengthSq() < .01) SHV.set(0, 0, 1); SHV.normalize(); u.hd.value.set(SHV.x, .25, SHV.z).normalize(); u.hit.value = 1;
  const px = c.x + SHV.x * e.shR * .95, pz = c.z + SHV.z * e.shR * .95, py = c.y + .2, col = [.45, .85, 1];
  if (M.random() < .5 * FXK) for (let i = 0; i < 2; i++) { const a = M.atan2(SHV.x, SHV.z) + rnd(-1, 1), v = rnd(5, 12); FXA.add({ x: px, y: py, z: pz, vx: M.sin(a) * v, vz: M.cos(a) * v, life: rnd(.15, .3), s0: rnd(.4, .8), s1: 0, f0: pick(PX.spark), rot: a, r: col[0], g: col[1], b: col[2], a0: 1, a1: 0 }) }
  FXA.add({ x: px, y: py, z: pz, life: .16, s0: .6, s1: 2.4, f0: PX.ring, r: .6, g: .9, b: 1, a0: .9, a1: 0 });
  if (G.t - (e.shS || 0) > .09) { e.shS = G.t; sfx('shield', .1, rnd(1.1, 1.35), .05) }
  e.shd -= d; e.z -= .03 * M.min(4, d / 3);
  if (e.shd <= 0) { // the bubble bursts: a flash, a ring and a spray of cell shards; what's left of the hit carries into the hull
    const over = -e.shd; e.shd = 0; e.shPop = .001;
    FXA.add({ x: c.x, y: py, z: c.z, life: .35, s0: e.shR * 1.6, s1: e.shR * 4.2, f0: pick(PX.ring2), r: .5, g: .85, b: 1, a0: 1, a1: 0 });
    FXA.add({ x: c.x, y: py, z: c.z, life: .22, s0: e.shR * 2, s1: e.shR * 3, f0: PX.soft, r: .4, g: .75, b: 1, a0: .8, a1: 0 });
    for (let i = 0; i < 18 * FXK + 6; i++) { const a = rnd(TAU), v = rnd(8, 20); FXA.add({ x: c.x + M.sin(a) * e.shR, y: py, z: c.z + M.cos(a) * e.shR, vx: M.sin(a) * v, vz: M.cos(a) * v, life: rnd(.3, .6), s0: rnd(.5, 1.1), s1: 0, f0: pick(PX.star), rot: rnd(TAU), vr: rnd(-8, 8), r: .55, g: .9, b: 1, a0: 1, a1: 0, drag: 2 }) }
    sfx('shield', .45, .7); camKick(.06); addTrauma(.08);
    if (over > 0) { e.hp -= over; flashEnemy(e) }
  }
  return true;
}
function hitEnemy(e, d, x, z, noFx) {
  if (!e.alive || e.dis) return;
  if (e.sz < -FIELD.hz + 2.5) return;
  if (e.onT === undefined) e.onT = G.t; d *= M.min(1, .6 + (G.t - e.onT) * 1.2);
  if (P.st.crit && M.random() < P.st.crit) d *= P.cloak ? 3 : 2;
  if (e.shd > 0) { if (G.wave && noFx) eShieldHit(e, e.shd, x, z); /* Nova Storm tears shields off and still hits the hull */ else { if (e.onT === undefined) e.onT = G.t; eShieldHit(e, d, x, z); if (e.hp <= 0 && !metaPreKill(e)) killEnemy(e); return } }
  e.hp -= d; flashEnemy(e); if (e.bld) bldDamage(e); else if (GSTRUCT[e.type] && !e.dmgd && e.hp < e.hpMax * .5 && e.hp > 0) gDamage(e);
  if (!noFx) { if (e.air) { hitFx(x, AIR + .6, z, d > 8 ? 1.4 : 1); e.z -= .08 * M.min(4, d / 3) } else hitFx(gX(x), e.y + 1, gZ(z), d > 8 ? 1.4 : 1, 1); sfx('hit', .16, rnd(.9, 1.2), .07) }
  if (e.hp <= 0 && !metaPreKill(e)) killEnemy(e);
}
function chainKill(n, o) {
  G.chainN = M.max(G.chainN || 1, n + 1); G.chainT = 1.2; const b = 100 * G.chainN; G.score += b;
  if (G.chainN >= 2) { popAt(o.x, o.y + 1, o.z, 'Chain ×' + G.chainN, 'ch'); sfx('bigboom', .35, rnd(.8, .95), .12); buzz(1) }
}
function killEnemy(e) {
  if (!e.alive) return; e.alive = false;
  if (e.type === 'soldier') { scene.remove(e.m); for (let i = 0; i < 5; i++) SOFT.add({ x: e.x, y: e.y + .3, z: e.z, vx: rnd(-2, 2), vz: rnd(-2, 2), vy: rnd(1, 3), life: rnd(.4, .8), s0: .5, s1: 1.2, f0: pick(PX.dirt), rot: rnd(TAU), r: .3, g: .27, b: .22, a0: .9, a1: 0, drag: 2, gs: 1 }); boom(e.x, e.y + .3, e.z, .45, 1); onKill(e); return }
  if (e.bld) { // buildings: their own blast variant, then the blast reaches the neighbours (Raptor chain reactions; fuel tanks reach further)
    bldDestroy(e); const R = (e.fuelB ? 8.5 : 5.2) * (e.bs || 1), D = e.fuelB ? 40 : 14, cd = (e.chainD || 0) + 1;
    if (cd <= 10) for (const o of ENEMIES) if (o.alive && !o.air && o !== e && (o.x - e.x) ** 2 + (o.z - e.z) ** 2 < R * R)
      setTimeoutG(() => { if (!o.alive) return; o.chainD = cd; hitEnemy(o, o.bld ? D : D * .6, o.sx, o.sz); if (!o.alive) chainKill(cd, o) }, .14 + rnd(.2) + .05 * cd);
    onKill(e); return }
  if (e.air && e.m.userData.jet) wreck(e); else if (!e.air && !e.water) husk(e); else scene.remove(e.m);
  // bigger blasts (Jacob's son asks for this in every game); big kills also get a short hit-stop and a low thump
  const big = e.air ? (e.r > 2.5 ? 2.1 : e.r > 1.8 ? 1.4 : 1.05) : (e.r > 2.4 ? 1.9 : 1.25);
  if (e.air) { boom(e.x, AIR + 1, e.z, big); smoke(e.x, AIR, e.z, 2, 2) }
  else { boom(e.x, e.y + .5, e.z, big, 1); smoke(e.x, e.y + .5, e.z, 3, 2.4, 1); if (e.water) for (let i = 0; i < 8; i++) SOFT.add({ x: e.x + rnd(-2, 2), y: .2, z: e.z + rnd(-2, 2), vz: 0, life: 1.4, s0: 1, s1: 4, f0: 7, r: .9, g: .95, b: 1, a0: .7, a1: 0, gs: 1 }) }
  sfx(big > 1.4 ? 'bigboom' : (!e.air && (e.type === 'tank' || e.type === 'truck' || e.water)) ? 'carboom' : 'boom', big > 1.4 ? .75 : .5, rnd(.9, 1.12), .05); addTrauma(big > 1.4 ? .3 : .08); sfx('blastsub', big > 1.4 ? .7 : .35, rnd(.92, 1.05), .12); if (big > 1.4) { buzz(2); hitStop(.05); sfx('sub', .5, rnd(.95, 1.05), .15) } else if (big > 1.2) hitStop(.025)
  // Raptor's chain reactions: ground kills throw blast damage at their neighbours; fuel and depots go up big
  if (!e.air) { const big = e.type === 'fuel' || e.type === 'depot', R = big ? 7.5 : 3.8, D = big ? 60 : 16, cd = (e.chainD || 0) + 1;
    if (big) { shockwave(e.x, e.y, e.z, 14, 1, .6, .2); addTrauma(.22); hitStop(.06); setTimeoutG(() => { boom(e.x + rnd(-1.5, 1.5), e.y + .8, e.z + rnd(-1.5, 1.5), 1.5, 1); sfx('bigboom', .45, rnd(.8, .9), .05) }, .16) } // fuel and depots go up in a second, larger fireball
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
      if (!e.alive || e.dis || (p.hit && p.hit.includes(e)) || e.sz < -FIELD.hz + 2.5) continue; // not on screen yet: shots fly past
      const r = e.r + p.hr; if ((p.fast ? segD2(e.sx, e.sz, p) : (e.sx - p.x) ** 2 + (e.sz - p.z) ** 2) > r * r) continue;
      hitEnemy(e, p.dmg, p.x, p.z); G.hits++; metaHit(e, p);
      if (p.fast) { const hx = e.sx + rnd(-.5, .5) * e.r, hz = e.sz + rnd(.2, .9) * e.r; pulseHit(hx, hz, p, p.hv); armourHit(hx, hz, p, e) }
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
    if (!p.gr && d2 < 6.5 && P.roll <= 0) { p.gr = 1; sfx('flyby', .14, rnd(1.4, 1.9), .7); metaGraze(p.fake); if (gz) P.od = M.min(100, P.od + (p.fake ? .5 : 1.4) * gz); FXA.add({ x: p.x, y: AIR + 1, z: p.z, life: .25, s0: .9, s1: .1, f0: 4, r: .8, g: .5, b: 1, a0: 1, a1: 0 }) }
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
  PICKS.push({ type, x, z, vx: M.sin(a) * s, vz: M.cos(a) * s - 6, v, t: 0, seed: rnd(TAU) });
  if (type !== 'cr') { const c = CRATECOL[type] || [1, 1, 1];
    FXA.add({ x, y: AIR + 1, z, life: .45, s0: 1, s1: 9, f0: PX.ring, r: c[0], g: c[1], b: c[2], a0: 1, a1: 0 });
    FXA.add({ x, y: AIR + 1, z, life: .25, s0: 6, s1: 2, f0: PX.flare, rot: rnd(TAU), r: 1, g: 1, b: 1, a0: 1, a1: 0 });
    sfx('coin', .3, 1, .1) }
}
function updatePicks(dt) {
  const mr = P.st && P.st.u === 'magnet' ? 12 + P.st.ul * 2.5 : 7.5;
  for (let i = PICKS.length - 1; i >= 0; i--) {
    const k = PICKS[i]; k.t += dt; const dx = P.x - k.x, dz = P.z - k.z, d = M.hypot(dx, dz);
    if (P.alive && (d < mr || G.ending)) { const sp = 28 + k.t * 6; k.vx = dx / d * sp; k.vz = dz / d * sp }
    else if (k.type === 'cr') { k.vx *= M.max(0, 1 - 2.5 * dt); k.vz = lerp(k.vz, W.spd * .8, M.min(1, dt * 2)) }
    else { // power-ups glide down the screen toward the ship with a gentle sway, never rushing past it
      const tx = P.alive ? P.x : 0, sway = M.sin(k.t * 1.6 + k.seed) * 2.2, wantX = clamp((tx - k.x) * .55 + sway, -6, 6), wantZ = k.z < P.z - 2 ? 5.5 : 2;
      k.vx = lerp(k.vx, wantX, M.min(1, dt * 1.6)); k.vz = lerp(k.vz, wantZ, M.min(1, dt * 1.6)) }
    k.x += k.vx * dt; k.z += k.vz * dt;
    if (P.alive && d < 1.6) { collect(k); dropCrate(k); PICKS.splice(i, 1); continue }
    if (k.z > FIELD.hz + 3 || k.t > 22) { dropCrate(k); PICKS.splice(i, 1); continue }
    // energy core: a glowing crystal in its colour inside a spinning ring, with a halo, a beam of light above it,
    // sparks orbiting it, a marker on the ground below, and a streak behind it when it's being pulled in
    if (!k.m) k.m = crateMesh(k.type, k);
    const bc = k.item ? (k.bc || (k.bc = new THREE.Color(RAR.find(r => r.k === k.item.r).col).toArray())) : CRATECOL[k.type] || [1, 1, 1], pul = .5 + .5 * M.sin(k.t * 6), fade = k.t > 19 ? (M.sin(k.t * 22) > 0 ? 1 : .25) : 1, X = k.x, Z = k.z, Yc = AIR + 1.2 + M.sin(k.t * 2.2) * .2;
    k.m.visible = fade > .5; k.m.position.set(X, Yc, Z); k.m.children[0].rotation.set(k.t * 1.6, k.t * 2.1, 0); k.m.children[1].rotation.set(PI / 2 + M.sin(k.t * 1.7) * .5, k.t * 2.6, 0); k.m.scale.setScalar(1 + pul * .12 + M.max(0, .5 - k.t) * 1.2);
    FXA.once({ x: X, y: Yc - .4, z: Z, s: 4.5 + pul, f: PX.soft, r: bc[0] * .8, g: bc[1] * .8, b: bc[2] * .8, a: (.16 + pul * .08) * fade }); // 0.9.7: smaller halo
    FXA.once({ x: X, y: Yc - .1, z: Z, s: 6, f: PX.ring, rot: k.t * 2, r: bc[0], g: bc[1], b: bc[2], a: .85 * fade });
    FXA.once({ x: X, y: Yc + .9, z: Z, s: 2.4 + pul * 1.6, f: PX.flare, rot: -k.t * 3, r: bc[0], g: bc[1], b: bc[2], a: (.35 + pul * .4) * fade });
    FXA.once({ x: X, y: Yc - .3, z: Z - 3.2, s: 7, sx: .09, f: PX.soft, r: bc[0], g: bc[1], b: bc[2], a: .5 * fade });
    for (let j = 0; j < 3; j++) { const oa = k.t * 3 + j * TAU / 3; FXA.once({ x: X + M.sin(oa) * 2.1, y: Yc, z: Z + M.cos(oa) * 1.4, s: 1.1, f: PX.flare, rot: oa, r: bc[0], g: bc[1], b: bc[2], a: .9 * fade }) }
    if (((k.t * 1.25) % 1) < dt * 1.25) FXA.add({ x: X, y: Yc - .2, z: Z, life: .6, s0: 2, s1: 8, f0: PX.ring, r: bc[0], g: bc[1], b: bc[2], a0: .7, a1: 0 });
    SOFT.once({ x: gX(X + .9), y: .3, z: gZ(Z + 1.1), s: 3, f: PX.soft, r: 0, g: 0, b: 0, a: .3 });
    if (P.alive && d < mr) FXA.once({ x: X - k.vx * .05, y: Yc, z: Z - k.vz * .05, s: M.hypot(k.vx, k.vz) * .12 + 1, sx: .2, rot: M.atan2(k.vx, -k.vz), f: PX.soft, r: bc[0], g: bc[1], b: bc[2], a: .7 });
  }
}
const CRATECOL = { shield: [.2, .65, 1], hull: [.3, 1, .45], power: [1, .6, .1], bomb: [1, .22, .2] };
const CRATES = { live: [], geo: null };
function crateMesh(type, k) {
  const c = k && k.item ? new THREE.Color(RAR.find(r => r.k === k.item.r).col) : new THREE.Color(...(CRATECOL[type] || [1, 1, 1]));
  const geo = CRATES[type] || (CRATES[type] = type === 'power' ? new THREE.OctahedronGeometry(1.25) : type === 'shield' ? new THREE.IcosahedronGeometry(1.1) : type === 'bomb' ? new THREE.DodecahedronGeometry(1.05) : type === 'loot' ? new THREE.TorusKnotGeometry(.65, .22, 48, 8) : new THREE.TetrahedronGeometry(1.35));
  if (!CRATES.ring) CRATES.ring = new THREE.TorusGeometry(1.35, .07, 6, 28);
  const g = new THREE.Group();
  const core = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .9, roughness: .3, metalness: .2, flatShading: true }));
  const ring = new THREE.Mesh(CRATES.ring, new THREE.MeshBasicMaterial({ color: c.clone().lerp(new THREE.Color(1, 1, 1), .45) }));
  g.add(core, ring); scene.add(g); return g;
}
function dropCrate(k) { if (k.m) { scene.remove(k.m); k.m = null } }
function pickMsg(t, col) { hint(t); const e = $('hint'); e.style.color = col; clearTimeout(pickMsg.t); pickMsg.t = setTimeout(() => { e.style.color = '' }, 2300) }
// wingmen: small copies of your own ship that hold formation, aim with your lock and peel away when their time is up
function callWingmen(t) {
  P.wingT = t; if (P.wing && P.wing.length) return; P.wing = [];
  for (const s of [-1, 1]) { const m = shipBuild(S.jet, null); m.rotation.y = PI; m.scale.multiplyScalar(.5); scene.add(m); P.wing.push({ m, s, x: P.x + s * 14, z: P.z + 12, t: rnd(.1) }) }
}
function dropWingmen() { for (const d of P.wing || []) scene.remove(d.m); P.wing = []; P.wingT = 0 }
function updateBuffs(dt) {
  const c = P.pcol || (P.pcol = alienCol());
  // Aegis: a curved wall of plates ahead of the nose. Each shot that strikes it lights the plate it hit, sends a
  // ripple along the arc, pushes the wall in for a moment, throws sparks, and is thrown back the way it came.
  if (P.aegis > 0) { P.aegis -= dt; const A = P.ag || (P.ag = { hits: [], push: 0, snd: 0 }), R0 = 4.8, ARC = 1.2, N = 13;
    const fade = P.aegis < 1.5 ? (M.sin(G.t * 30) > 0 ? 1 : .3) : M.min(1, (8 - P.aegis) * 5);
    A.push = M.max(0, A.push - dt * 6); A.hits = A.hits.filter(h => G.t - h.t < .7); const R = R0 - A.push * .7;
    for (const p of ESH.list) { if (p.dead) continue; const dx = p.x - P.x, dz = p.z - P.z, d = M.hypot(dx, dz); if (d > R + p.hr + 1.2 || dz > 0) continue; const an = M.atan2(dx, -dz); if (M.abs(an) > ARC + .06) continue;
      p.dead = true; P.od = M.min(100, P.od + 1.2); G.score += 5; A.hits.push({ a: an, t: G.t }); if (A.hits.length > 8) A.hits.shift(); A.push = M.min(1, A.push + .45);
      const ix = P.x + M.sin(an) * R, iz = P.z - M.cos(an) * R, back = M.atan2(-p.vx, p.vz) + rnd(-.25, .25);
      FXA.add({ x: ix, y: AIR + .7, z: iz, life: .14, s0: 3.4, s1: .8, f0: PX.flare, rot: rnd(TAU), r: 1, g: 1, b: 1, a0: 1, a1: 0 });
      FXA.add({ x: ix, y: AIR + .7, z: iz, life: .22, s0: .8, s1: 4.5, f0: PX.ring, r: .5, g: .9, b: 1, a0: .9, a1: 0 });
      for (let i = 0; i < 3; i++) { const sa = an + rnd(-.9, .9), v = rnd(10, 24); FXA.add({ x: ix, y: AIR + .7, z: iz, vx: M.sin(sa) * v, vz: -M.cos(sa) * v, rot: sa, life: rnd(.12, .25), s0: rnd(1.2, 2.2), s1: .2, sx: .16, f0: PX.streak, r: .6, g: .95, b: 1, a0: 1, a1: 0, drag: 5 }) }
      pShot(ix, iz, back, 220, 5 * P.st.pdmg, { w: 'pulse', len: 1.6, len1: 6, f: SH.vulcan, life: .3, fast: 1, col: [.5, .9, 1] });
      if (G.t - A.snd > .07) { A.snd = G.t; sfx('shield', .3, rnd(1.3, 1.8), .02); buzz(1) } }
    for (let i = 0; i < N; i++) { const an = -ARC + 2 * ARC * i / (N - 1); let en = 0; for (const h of A.hits) { const age = G.t - h.t, wd = .16 + age * 2.2; en += M.exp(-age * 5) * M.exp(-(((an - h.a) / wd) ** 2)) }
      en = M.min(1.4, en); const sh = .5 + .5 * M.sin(G.t * 7 - M.abs(an) * 5), r = R - en * .35 + (i % 2 ? .12 : 0), x = P.x + M.sin(an) * r, z = P.z - M.cos(an) * r, ed = M.min(1, M.min(i, N - 1 - i) / 1.5 + .4);
      FXA.once({ x, y: AIR + .6, z, s: 5.2, sx: .16 + en * .12, rot: an + PI / 2, f: PX.soft, r: .35 + en * .65, g: .8 + en * .2, b: 1, a: (.28 + .16 * sh + en * .7) * fade * ed });
      FXA.once({ x: P.x + M.sin(an) * (r + .28), y: AIR + .62, z: P.z - M.cos(an) * (r + .28), s: 4.6, sx: .05, rot: an + PI / 2, f: PX.soft, r: 1, g: 1, b: 1, a: (.35 + en * .65) * fade * ed });
      FXA.once({ x: P.x + M.sin(an) * (r - .9), y: AIR + .55, z: P.z - M.cos(an) * (r - .9), s: 5.5, sx: .5, rot: an + PI / 2, f: PX.soft, r: .3, g: .55, b: 1, a: (.07 + en * .2) * fade * ed }) }
    if (P.aegis <= 0) { P.ag = null; shockwave(P.x, AIR, P.z - 3, 10, .4, .8, 1); sfx('shield', .4, .8) } }
  // Wingmen
  if (P.wing && P.wing.length) { P.wingT -= dt; const leave = P.wingT <= 0;
    for (const d of P.wing) { const tx = leave ? d.x + d.s * 30 : P.x + d.s * 5.2, tz = leave ? d.z - 40 : P.z + 2.2;
      d.x = lerp(d.x, tx, M.min(1, dt * (leave ? 1.5 : 6))); d.z = lerp(d.z, tz, M.min(1, dt * (leave ? 1.5 : 6))); d.m.position.set(d.x, AIR, d.z); d.m.rotation.z = -P.bank * .8 - (leave ? d.s * .9 : 0);
      FXA.once({ x: d.x, y: AIR, z: d.z + 1.1, s: 1.2, f: PX.soft, r: c[0], g: c[1], b: c[2], a: .8 });
      if (leave || !P.firing) continue; d.t -= dt;
      if (d.t <= 0) { d.t = .11; pShot(d.x, d.z - 1.2, lockAim(d.x, d.z - 1.2) + rnd(-.006, .006), 330, 3 * P.st.pdmg, { w: 'pulse', len: rnd(1.6, 2.2), len1: rnd(7, 10), f: SH.vulcan, life: .3, fast: 1, col: c }); pulseFlash(d.x, AIR + .5, d.z - 1, c, 0) } }
    if (P.wingT < -1.6) dropWingmen() }
  // Overcharge: the ship burns in its own colour while it lasts
  if (P.pow > 0) { FXA.once({ x: P.x, y: AIR + .2, z: P.z, s: 7 + M.sin(G.t * 18) * .8, f: PX.soft, r: c[0], g: c[1], b: c[2], a: .35 });
    if (M.random() < dt * 30) FXA.add({ x: P.x + rnd(-1.6, 1.6), y: AIR + .4, z: P.z + rnd(-1, 1.5), vz: 14, life: .3, s0: rnd(1.4, 2.4), s1: .3, sx: .14, f0: PX.streak, r: c[0], g: c[1], b: c[2], a0: .9, a1: 0 }) }
}
function collect(k) {
  if (k.type === 'loot') { collectLoot(k); return }
  if (k.type === 'cr') { G.cr += k.v; sfx('coin', .3, rnd(.92, 1.08), .04) }
  // every crate changes the fight the moment you touch it, and you can see it working
  else if (k.type === 'shield') { // Aegis: a bubble that eats every shot that touches it and turns it into Drive
    P.sh = P.shMax; P.aegis = 8; P.ag = null; sfx('shield', .7, 1.2); shockwave(P.x, AIR, P.z - 3, 12, .4, .8, 1); camPunch(.2); pickMsg('Aegis', '#62d6ff') }
  else if (k.type === 'hull') { // Wingmen: two escorts form up and fire with you
    P.hp = M.min(P.hpMax, P.hp + P.hpMax * .3); P.hurtT = 0; callWingmen(16); sfx('boost', .5, .9); camPunch(.2); pickMsg('Wingmen', '#74f29b') }
  else if (k.type === 'power') { // Overcharge: another barrel for the rest of the mission, and for a while every round is a heavy one
    P.pow = 12; P.pulse = .45; shockwave(P.x, AIR, P.z, 10, 1, .8, .35); sparks(P.x, AIR, P.z, 14, 20, 1, .85, .45); camPunch(.25); if ((P.pup || 0) < 3) P.pup = (P.pup || 0) + 1;
    pickMsg('Overcharge', '#ffb347'); sfx('boost', .5, 1.2) }
  else if (k.type === 'bomb') { // a full rack doesn't waste it: the spare goes off on the spot
    if (P.nova < 100) { novaAdd(45); pickMsg('+45% Nova Storm', '#ff6a5a') } else { P.od = M.min(100, P.od + 35); pickMsg('Nova Full · +35% Obliterate', '#ff6a5a') } sfx('pickup', .6, 1) }
  if (k.type === 'cr') FXA.add({ x: k.x, y: AIR + 1, z: k.z, life: .25, s0: 1, s1: 3, f0: 2, r: 1, g: .9, b: .5, a0: 1, a1: 0 });
  else { const c = CRATECOL[k.type] || [1, 1, 1]; screenFlash(.12, '#' + new THREE.Color(...c).getHexString()); buzz(2);
    FXA.add({ x: P.x, y: AIR + 1, z: P.z, life: .5, s0: 2, s1: 16, f0: PX.ring, r: c[0], g: c[1], b: c[2], a0: 1, a1: 0 });
    FXA.add({ x: P.x, y: AIR + 1, z: P.z, life: .3, s0: 9, s1: 3, f0: PX.flare, rot: rnd(TAU), r: 1, g: 1, b: 1, a0: 1, a1: 0 });
    for (let i = 0; i < 10; i++) { const a = rnd(TAU), v = rnd(10, 24); FXA.add({ x: P.x, y: AIR + 1, z: P.z, vx: M.sin(a) * v, vz: M.cos(a) * v, rot: M.atan2(M.sin(a), -M.cos(a)), life: rnd(.2, .4), s0: rnd(1.5, 2.5), s1: .2, sx: .15, f0: PX.streak, r: c[0], g: c[1], b: c[2], a0: 1, a1: 0, drag: 4 }) } }
}

// ================= destructible town blocks (0.9.8) =================
// Jacob: "needs more buildings to destroy. we talked about methods for destructible objects before, use them here."
// The studio's XCOM 2 method (Major Invasion 0.15): every building has hand-made states that are swapped, never broken
// at runtime: intact, damaged (charred, slumped and smoking, below half health) and destroyed (a rubble heap, scorch,
// fire and dust). All copies of one model in one state are a single instanced draw, so a whole town costs a handful of
// draw calls on the iPad mini. Buildings are ground targets: guns, bombs, the Nova Storm and chain blasts all hurt them.
const BLD = { root: null, T: [], rub: null, CAP: 72 }; // 0.9.8: twice the town (instanced, so quantity is nearly free)
// each biome's towns get their own paint (0.9.8): the kit's grey blocks tinted per building, so a street isn't one colour
// 0.20.0: realistic photo-textured houses now, so the per-building paint is only a faint shade, not a colour
const BCOL = { w: new THREE.Color(1, 1, 1) }, BPAL = { coast: [0xffffff, 0xf4f0ea, 0xe8ecf0, 0xf0eae4, 0xe6e6e2], desert: [0xffffff, 0xfaf0e2, 0xf2e8da, 0xfff6ea, 0xeee4d6], arctic: [0xffffff, 0xeef2f6, 0xe6ebf0, 0xf4f0ec, 0xe2e6ea] };
// 0.20.0 (Jacob: realistic buildings): each biome has its own set of real-world houses (Sketchfab CC BY, one 512 px
// atlas each, about 2,000 triangles), so a desert town is mudbrick and adobe, an arctic town wooden houses and an old
// apartment block, a coast town city rows. The last of each set is the fuel tank. Only the set in play is built; the
// last biome's set is let go (its geometry and textures leave graphics memory) when the biome changes.
const BLD_SETS = {
  coast: [['rl_c_chicago_a', 7.5], ['rl_c_chicago_b', 7.5], ['rl_c_oldapt', 7.5], ['rl_c_london', 7], ['rl_a_blue', 6.5], ['rl_s_fuel', 4.2, 1]],
  desert: [['rl_d_mud', 7], ['rl_d_adobe_a', 6.5], ['rl_d_adobe_b', 5], ['rl_d_concrete', 6.5], ['rl_d_house', 6.5], ['rl_s_oiltank', 3.8, 1]],
  arctic: [['rl_a_russian', 7], ['rl_a_cabin', 6.5], ['rl_a_blue', 7], ['rl_a_shed', 5.5], ['rl_c_oldapt', 7.5], ['rl_s_fuel', 4.2, 1]],
};
function bldDrop() { // free the last biome's town from graphics memory
  if (!BLD.root) return; scene.remove(BLD.root);
  for (const c of BLD.root.children) { if (c.userData.pk) { scene.remove(c.userData.pk); const i = PK.findIndex(k => k.src === c); if (i >= 0) PK.splice(i, 1) } if (c !== BLD.rub) c.geometry.dispose(); c.dispose() }
  for (const T of BLD.T) for (const m of [T.ok.material, T.dmg.material]) if (m.map) m.map.dispose();
  BLD.root = null; BLD.T = []; BLD.rub = null; BLD.rubN = -1;
}
function bldInit() {
  const bio = BLD_SETS[W.biome] ? W.biome : 'coast', KEYS = BLD_SETS[bio];
  if (BLD.root && BLD.bio === bio) return true; if (!MODELS['g_' + KEYS[0][0]]) return false;
  bldDrop(); BLD.bio = bio;
  BLD.root = new THREE.Group(); scene.add(BLD.root);
  const mk = (geo, mats, shadow) => { const im = new THREE.InstancedMesh(geo, mats, BLD.CAP); im.frustumCulled = false; im.castShadow = shadow; im.receiveShadow = true; for (let i = 0; i < BLD.CAP; i++) im.setMatrixAt(i, ZEROM); im.visible = false; BLD.root.add(im); return im };
  for (const [key, len, fuel] of KEYS) {
    const g = skinModel(propProto('g_' + key, len).g.clone(true), 'real'); g.updateMatrixWorld(true); let mesh = null; g.traverse(o => { if (o.isMesh && !mesh) mesh = o });
    const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld); geo.computeBoundingBox();
    const char = CHARM.get(mesh.material) || (() => { const m = mesh.material.clone(); m.onBeforeCompile = mesh.material.onBeforeCompile; m.customProgramCacheKey = mesh.material.customProgramCacheKey; m.color.multiplyScalar(.3).lerp(new THREE.Color(.08, .07, .06), .4); m.roughness = .95; CHARM.set(mesh.material, m); return m })();
    const okM = mk(geo, mesh.material, true); for (let i = 0; i < BLD.CAP; i++) okM.setColorAt(i, BCOL.w);
    BLD.T.push({ fuel: !!fuel, key, h: geo.boundingBox.max.y, ok: okM, dmg: mk(geo, char, false), ruin: mk(geo, char, false), used: new Array(BLD.CAP).fill(null) });
  }
  const rk = NAT['rock-medium-1'] || NAT['rock-medium-2'];
  const rubM = skinShader(new THREE.MeshStandardMaterial({ color: 0x4a4641, roughness: .95 }), 'pad'); // charred rubble, not pale boulders
  BLD.CAP *= 3; BLD.rub = mk(rk ? rk.geo : new THREE.IcosahedronGeometry(1, 1), rubM, false); BLD.CAP /= 3; // three rubble heaps per ruin
  return true;
}
const _bc = new THREE.Color(), _bq = new THREE.Quaternion(), _bs = new THREE.Vector3(), _bp = new THREE.Vector3(), _be = new THREE.Euler();
function bldShow(e) {
  const T = BLD.T[e.bt], i = e.bslot, zl = -e.tz;
  _bq.setFromEuler(_be.set(0, e.brot, 0));
  const sc = e.bs || 1; _mx.compose(_bp.set(e.x, e.y, zl), _bq, _bs.set(sc, sc * (e.bh || 1), sc)); T.ok.setMatrixAt(i, e.bst === 0 ? _mx : ZEROM); if (e.bst === 0) { T.ok.setColorAt(i, _bc.setHex(e.bcol)); T.ok.instanceColor.needsUpdate = true }
  _bq.setFromEuler(_be.set(e.btx, e.brot, e.btz)); _mx.compose(_bp.set(e.x, e.y - .4 * sc, zl), _bq, _bs.set(sc, .62 * sc * (e.bh || 1), sc)); T.dmg.setMatrixAt(i, e.bst === 1 ? _mx : ZEROM);
  if (e.bst === 2 && e.rslot === undefined) { // a ruin: the burnt shell knocked down to a stump, with heaps of rubble round it (ring buffer, oldest goes first)
    const r = e.rslot = BLD.rubN = ((BLD.rubN ?? -1) + 1) % BLD.CAP;
    for (const U of BLD.T) { U.ruin.setMatrixAt(r, ZEROM); U.ruin.instanceMatrix.needsUpdate = true }
    _bq.setFromEuler(_be.set(e.btx * 2, e.brot, e.btz * 2)); _mx.compose(_bp.set(e.x, e.y - .2, zl), _bq, _bs.set(1.04 * sc, .2 * sc, 1.04 * sc)); T.ruin.setMatrixAt(r, _mx); T.ruin.visible = true;
    for (let k = 0; k < 3; k++) { const a = e.brot + k * 2.1 + .4, d = (1.6 + k * .5) * sc, s = (3.6 - k * .6) * sc; _bq.setFromEuler(_be.set(0, a * 3, 0)); _mx.compose(_bp.set(e.x + M.sin(a) * d, e.y - .25, zl + M.cos(a) * d), _bq, _bs.set(s, s * .45, s)); BLD.rub.setMatrixAt(r * 3 + k, _mx) }
  }
  T.ok.instanceMatrix.needsUpdate = T.dmg.instanceMatrix.needsUpdate = T.ruin.instanceMatrix.needsUpdate = BLD.rub.instanceMatrix.needsUpdate = true;
  T.ok.visible = T.dmg.visible = BLD.rub.visible = true;
}
function spawnBuilding(x, tz, rot, o = {}) {
  if (!bldInit()) return null;
  const pickT = BLD.T.map((T, k) => k).filter(k => !!BLD.T[k].fuel === !!o.fuel), bt = pick(pickT.length ? pickT : [0]), T = BLD.T[bt], i = T.used.indexOf(null); if (i < 0) return null;
  // small sheds and outbuildings are the same kit scaled down and squat: detail traded for numbers (Jacob, Dec 12)
  const gd = GROUNDS.bld, bs = o.fuel ? rnd(.9, 1.1) : o.small ? rnd(.5, .7) : rnd(.85, 1.05), bh = o.small ? rnd(.7, 1) : rnd(.85, 1.2), hp = gd.hp * (.8 + G.diff * .3) * (o.small ? .45 : o.fuel ? .6 : 1);
  const m = new THREE.Group(); scene.add(m); // no mesh of its own: the instanced town draws it
  const e = { air: false, type: 'bld', bld: 1, f: gd, m, top: null, mats: [], x, tz, y: groundY(x, tz), z: W.s - tz, sx: 0, sz: 0, hp, hpMax: hp, r: gd.r * bs, t: 0, fireT: 1e9, alive: true, o: {}, flashT: 0, val: M.round(gd.val * (o.small ? .5 : 1)), xp: gd.xp, mv: 0, dir: 0, water: false,
    bt, bslot: i, bst: 0, bs, bh, fuelB: !!T.fuel, bcol: pick(BPAL[W.biome] || BPAL.coast), brot: rot ?? rint(0, 3) * PI / 2, btx: rnd(-.08, .08), btz: rnd(-.08, .08) };
  T.used[i] = e; bldShow(e); ENEMIES.push(e); G.spawned++; return e;
}
function bldDamage(e) { // called after every hit on a building
  if (e.bst === 0 && e.hp < e.hpMax * .5 && e.alive) { e.bst = 1; bldShow(e); const s = 1.3; boom(e.x, e.y + 3, e.z, 1, 1); for (let k = 0; k < 6; k++) SOFT.add({ x: e.x + rnd(-2, 2), y: e.y + 2, z: e.z + rnd(-2, 2), vz: -2, life: 2.2, s0: 2, s1: 6, f0: pick(PX.smoke), rot: rnd(TAU), r: .55, g: .53, b: .5, a0: .6, a1: 0, gs: 1 }); sfx('debris', .35, rnd(.9, 1.1), .2); addTrauma(.06) }
}
// 0.20.0: structures get the damaged look too (intact, damaged, ruined): below half health they scorch (their own
// texture darkened and sooted, one shared copy per material), slump a little and keep smoking until destroyed
const DMGM = new WeakMap(), DSMK = [], GSTRUCT = { factory: 1, hangar: 1, bunker: 1, depot: 1, silo: 1, radar: 1, wind: 1, fuel: 1, containers: 1, generator: 1, chimney: 1, lander: 1, platform: 1, solar: 1 };
function gDamage(e) {
  e.dmgd = 1; DSMK.push(e);
  for (const pr of e.mats) { const [o, m0] = pr, src = m0 || o.material; let m = DMGM.get(src);
    if (!m) { m = src.clone(); m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey; if (m.color) m.color.multiplyScalar(.55).lerp(new THREE.Color(.12, .1, .09), .25); if ('roughness' in m) m.roughness = .95; DMGM.set(src, m) }
    o.material = pr[1] = m } // the hit flash puts back pr[1], so the scorch stays
  if (!e.mv) { e.m.rotation.z += rnd(-.05, .05); e.y -= .15; e.m.position.y = e.y }
  const s = M.max(1, e.r / 1.8); boom(e.x, e.y + 2 * s, e.z, .8 * s, 1); sfx('debris', .3, rnd(.9, 1.1), .2); addTrauma(.04);
  for (let k = 0; k < 5; k++) SOFT.add({ x: e.x + rnd(-1.5, 1.5) * s, y: e.y + 2, z: e.z + rnd(-1.5, 1.5) * s, vz: -2, life: 2.4, s0: 1.8 * s, s1: 6 * s, f0: pick(PX.smoke), rot: rnd(TAU), r: .3, g: .29, b: .28, a0: .55, a1: 0, gs: 1 });
}
function bldDestroy(e) {
  e.bst = 2; bldShow(e); BLD.T[e.bt].used[e.bslot] = null; e.bslot = -1; // the rubble stays (ring buffer); the slot is free again
  // 0.9.8: every building goes up its own way. Fuel tanks fireball; others blow their roof, go off in a string of charges,
  // implode in a dust column, or gut with fire before falling in. Particle counts follow the FX budget (FXK).
  const sc = e.bs || 1, x = e.x, y = e.y, z = e.z, f = FXK, v = e.fuelB ? -1 : rint(0, 3), dust = (n, sp, a) => { for (let k = 0; k < M.round(n * f); k++) { const q = rnd(TAU), w = rnd(sp * .4, sp) * sc; SOFT.add({ x: x + rnd(-1, 1) * sc, y: y + 1.5 * sc, z: z + rnd(-1, 1) * sc, vx: M.sin(q) * w, vz: M.cos(q) * w, life: rnd(1.4, 2.4), s0: 2.5 * sc, s1: 8 * sc, f0: pick(PX.smoke), rot: rnd(TAU), r: .62, g: .59, b: .55, a0: a, a1: 0, drag: 1.5, gs: 1 }) } },
    chunks = n => { for (let k = 0; k < M.round(n * f); k++) { const q = rnd(TAU), w = rnd(6, 15) * sc; SOFT.add({ x, y: y + 2 * sc, z, vx: M.sin(q) * w, vz: M.cos(q) * w, life: rnd(.5, .9), s0: rnd(.5, .9) * sc, s1: .3, f0: pick(PX.dirt), rot: rnd(TAU), vr: rnd(-9, 9), r: .2, g: .19, b: .18, a0: 1, a1: .6, drag: 2 }) } };
  if (v < 0) { // fuel tank: a rolling fireball, a pressure ring and a second burst
    boom(x, y + .8, z, 1.9 * sc, 1); shockwave(x, y, z, 16 * sc, 1, .6, .2); sfx('bigboom', .55, rnd(.85, 1), .05); addTrauma(.16); hitStop(.04);
    setTimeoutG(() => { boom(x + rnd(-1.5, 1.5), y + 1.4, z + rnd(-1.5, 1.5), 1.3 * sc, 1); sfx('boom', .4, rnd(.8, .9), .05) }, rnd(.14, .22));
  } else if (v === 0) { // roof blows: one fireball high on the building, debris thrown wide
    boom(x, y + 1.4 * sc, z, 1.35 * sc, 1); chunks(10); dust(5, 6, .5); sfx('boom', .45, rnd(.85, 1.05), .05); sfx('debris', .3, rnd(.9, 1.1), .1);
  } else if (v === 1) { // a string of charges across the footprint
    const n = 2 + rint(0, 2); for (let i = 0; i < n; i++) setTimeoutG(() => { boom(x + rnd(-2.2, 2.2) * sc, y + rnd(.6, 2) * sc, z + rnd(-2.2, 2.2) * sc, rnd(.75, 1.05) * sc, 1); sfx('boom', .3, rnd(.95, 1.25), .05) }, i * rnd(.08, .15));
    dust(4, 5, .45);
  } else if (v === 2) { // implosion: little fire, the floors drop and a dust wall rolls out
    boom(x, y + .4, z, .75 * sc, 1); dust(12, 9, .7); sfx('collapse', .5, rnd(.85, 1), .2); shockwave(x, y, z, 11 * sc, .75, .7, .62);
  } else { // gutted: fire bursts out of the windows, then it falls in
    fireball(x, y + 1.6 * sc, z, 1.1 * sc, M.round(6 * f) + 2, 1); flash(x, y + 1, z, 4, 1, .6, .3, .2);
    setTimeoutG(() => { dust(8, 7, .6); chunks(5); sfx('collapse', .45, rnd(.9, 1.1), .2) }, rnd(.3, .45));
  }
  if (v !== 2 && v !== 3) sfx('collapse', .3, rnd(.95, 1.15), .25);
  addTrauma(.05 * sc);
}
function bldFree(e) { if (!e.bld || e.bslot < 0 || e.bst >= 2) return; e.bst = 3; bldShow(e); BLD.T[e.bt].used[e.bslot] = null; e.bslot = -1 }
function bldClear() { if (!BLD.root) return; for (const T of BLD.T) { for (let i = 0; i < BLD.CAP; i++) { T.ok.setMatrixAt(i, ZEROM); T.dmg.setMatrixAt(i, ZEROM); T.ruin.setMatrixAt(i, ZEROM); T.used[i] = null } T.ok.instanceMatrix.needsUpdate = T.dmg.instanceMatrix.needsUpdate = T.ruin.instanceMatrix.needsUpdate = true } for (let i = 0; i < BLD.CAP * 3; i++) BLD.rub.setMatrixAt(i, ZEROM); BLD.rub.instanceMatrix.needsUpdate = true; BLD.rubN = -1 }
function bldTick() { if (BLD.root) BLD.root.position.z = W.s }

// ----- Nova Storm charge (0.13.0, Jacob: "I never push the button ... can we make it timed or a charged and auto release ability?") -----
// No stock to hoard: one charge meter fills from kills and slowly on its own (faster on ships with a bigger Nova rating).
// Full, it waits for a crowd: it fires itself when the sky is busy, a boss is in reach, the hull is low, or after 4 s.
// A tap fires it the moment it's full.
function novaRate() { return .7 + .1 * (P.bombMax || 3) }
function novaAdd(v) { if (!P.alive) return; const was = P.nova; P.nova = M.min(100, P.nova + v); if (was < 100 && P.nova >= 100) { P.novaFull = 0; sfx('pickup', .5, .8); buzz(1) } }
function novaCrowd() { let n = 0; const hz = FIELD.hz;
  for (const e of ENEMIES) if (e.alive && e.air && !e.boss && M.abs(e.z) < hz * .95 && M.abs(e.x) < FIELD.hx) n++;
  if (G.boss && G.boss.parts) for (const pt of G.boss.parts) if (pt.alive !== false && !pt.dead && pt.hp > 0 && M.abs(pt.sz != null ? pt.sz : -99) < hz * .9) n += 2;
  return n }
function novaTick(dt) {
  if (!G.on || !P.alive) return;
  if (P.nova < 100) { novaAdd(dt * .9 * novaRate()); return }
  P.novaFull += dt } // 0.16.1 (Jacob: "leave it on a charge but don't make it auto fire"): it charges, then waits for your press
function novaNope() { const b = $('aBomb'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); sfx('beep', .3, .7) }

// ----- 0.13.0 secondaries, energy weapons (Jacob: "the ground bomb is useless rework the secondary weapons",
// "more sci fi beam and energy magic stuff"). Old save keys are kept: homing = Seeker Swarm, rockets = Arc Caster, bombs = Ion Lance.
function secTargets() { const L = []; for (const e of ENEMIES) if (e.alive && !e.dis && e.sz > -FIELD.hz + 2.5 && e.sz < FIELD.hz && M.abs(e.sx) < FIELD.hx + 1) L.push(e); return L }
// Arc Caster: a bolt jumps from the ship to the nearest enemy ahead, then on to the next nearest, hitting each
function arcCast(x, z, jumps, dmg) {
  const c = alienCol(), L = secTargets(); let px = x, pz = z - 1, n = 0; const hit = new Set();
  const B = G.boss; if (B && !B.dead) for (const pt of [...B.parts, B.core]) if (pt.alive && !(pt === B.core && !pt.on) && pt.sz > -FIELD.hz && pt.sz < FIELD.hz) L.push({ part: pt, sx: pt.sx, sz: pt.sz, alive: true });
  for (; n < jumps; n++) {
    let best = null, bd = n ? 15 * 15 : 30 * 30;
    for (const e of L) { if (hit.has(e) || !e.alive) continue; if (!n && e.sz > z) continue; const d = (e.sx - px) ** 2 + (e.sz - pz) ** 2; if (d < bd) { bd = d; best = e } }
    if (!best) break; hit.add(best);
    zap(px, pz, best.sx, best.sz, c); sparks(best.sx, AIR + .5, best.sz, 4, 14, c[0], c[1], c[2]);
    if (best.part) hitPart(B, best.part, dmg); else hitEnemy(best, dmg, best.sx, best.sz);
    px = best.sx; pz = best.sz }
  if (n) sfx('elaser', .3, rnd(1.3, 1.6), .05)
}
// Ion Lance: a white-hot beam straight up the screen for 0.75 s, hitting everything in its column, air and ground
function lanceTick(dt, x, z) {
  P.lanceT -= dt;
  if (!P.lance || !P.lance.parent) { P.lance = mkBeam(); const c = alienCol(); P.lance.material.uniforms.col.value.setRGB(c[0], c[1], c[2]) }
  const m = P.lance, u = m.material.uniforms, w = P.lanceW * (P.lanceT > .6 ? (.75 - P.lanceT) / .15 : P.lanceT < .15 ? P.lanceT / .15 : 1);
  m.visible = true; m.position.set(x, AIR + .3, z - 1.5); m.rotation.y = PI; m.scale.set(M.max(.05, w), 1, 90); u.mode.value = 1; u.t.value = G.t; u.al.value = 1;
  P.lanceTick -= dt; if (P.lanceTick > 0) return; P.lanceTick = .1;
  const hw = P.lanceW / 2 + .8, c = alienCol();
  for (const e of secTargets()) if (e.sz < z && M.abs(e.sx - x) < hw + (e.r || 1)) { hitEnemy(e, P.lanceD, e.sx, e.sz); if (M.random() < .5) sparks(e.sx, AIR + .5, e.sz, 3, 12, c[0], c[1], c[2]) }
  const B = G.boss; if (B && !B.dead) for (const pt of [...B.parts, B.core]) if (pt.alive && !(pt === B.core && !pt.on) && pt.sz < z && pt.sz > -FIELD.hz && M.abs(pt.sx - x) < hw + pt.r) hitPart(B, pt, P.lanceD);

}

// 0.13.0 Phase Roll (Jacob: "roll is useless"): the roll is now a phase blast. It wipes enemy fire around you, a ring of
// energy hits everything close (air and ground) and pushes the guns' heat back: a panic button that also kills
function rollBlast(st) {
  const c = alienCol(), R = st.ghost ? 12 : 10;
  const n = clearShots(P.x, P.z, R, false); G.score += (n || 0) * 10;
  FXA.add({ x: P.x, y: AIR + .5, z: P.z, life: .35, s0: 2, s1: R * 2.4, f0: pick(PX.ring2), r: c[0], g: c[1], b: c[2], a0: 1, a1: 0 });
  FXA.add({ x: P.x, y: AIR + .5, z: P.z, life: .2, s0: 6, s1: R * 1.4, f0: PX.soft, r: c[0], g: c[1], b: c[2], a0: .8, a1: 0 });
  const dmg = (30 + 8 * (st.pl || 1)) * (st.pdmg || 1);
  for (const e of secTargets()) { const d = M.hypot(e.sx - P.x, e.sz - P.z); if (d < R + (e.r || 1)) { hitEnemy(e, dmg, e.sx, e.sz); zap(P.x, P.z, e.sx, e.sz, c) } }
  const B = G.boss; if (B && !B.dead) for (const pt of [...B.parts, B.core]) if (pt.alive && !(pt === B.core && !pt.on) && M.hypot(pt.sx - P.x, pt.sz - P.z) < R + pt.r) hitPart(B, pt, dmg * 2);
  P.inv = M.max(P.inv, .8); sfx('shield', .5, 1.5);
}
